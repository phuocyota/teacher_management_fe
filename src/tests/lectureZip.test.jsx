import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../app/router';
import { api } from '../services/api';
import { authSession } from '../services/authSession';
import { uploadLargeFile } from '../services/upload';

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const realAdapter = api.defaults.adapter;
const zipPath = 'uploads/lectures/bai-a.zip';
const initUrl = '/upload/init';
const chunkUrl = '/upload/chunk/upload-a/0';
const completeUrl = '/upload/complete';
const lectureUrl = '/lecture/lecture-a';
const classroom = { id: 'class-a', code: 'A', name: 'Lớp A' };
const course = { id: 'course-a', code: '2', name: 'Khóa A' };
const lecture = { id: 'lecture-a', code: '001', title: 'Bài giảng A' };
const zip = new File(['zip'], 'bai-a.ZIP');

HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
HTMLDialogElement.prototype.close ??= function () { this.open = false; };

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  api.defaults.adapter = realAdapter;
  vi.useRealTimers();
});

function mockApi(routes = {}) {
  const handlers = {
    [`POST ${initUrl}`]: { success: true, data: { uploadId: 'upload-a' } },
    [`POST ${chunkUrl}`]: { received: 1, total: 1 },
    [`POST ${completeUrl}`]: { success: true, path: zipPath },
    ...routes,
  };
  const adapter = vi.fn(async (config) => {
    const key = `${config.method.toUpperCase()} ${config.url}`;
    if (!Object.hasOwn(handlers, key)) throw new Error(`Request ngoài dự kiến ${key}`);
    const handler = handlers[key];
    const data = typeof handler === 'function' ? await handler(config) : handler;
    return { config, status: 200, data };
  });
  api.defaults.adapter = adapter;
  return adapter;
}

function requestOrder(adapter) {
  return adapter.mock.calls.map(([config]) => `${config.method.toUpperCase()} ${config.url}`);
}

function httpError(config, status) {
  return new AxiosError('Lỗi HTTP', undefined, config, undefined, { status, config });
}

async function openLectureZip(routes) {
  authSession.save({ userId: 'admin', userType: 'ADMIN', accessToken: 'test-token' });
  const adapter = mockApi({
    'GET /classes': [classroom],
    'GET /courses': { data: [course], total: 1 },
    'GET /lecture': { data: [lecture], total: 1 },
    ...routes,
  });
  render(<MemoryRouter initialEntries={['/bai-giang']}><AppRoutes /></MemoryRouter>);
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: classroom.code }));
  await user.click(await screen.findByRole('button', { name: course.code }));
  const zipAction = await screen.findByRole('button', { name: `Tải lên ZIP ${lecture.title}` });
  expect(screen.getAllByRole('button', { name: /^Tải lên ZIP/ })).toEqual([zipAction]);
  await user.click(zipAction);
  const dialog = screen.getByRole('dialog', { name: 'Tải lên giáo án / bài giảng (.zip)' });
  return { adapter, user, dialog, form: within(dialog) };
}

describe('tải tệp ZIP theo từng phần', () => {
  it('gửi các phần 5 MB tuần tự và đọc đường dẫn từ response trực tiếp', async () => {
    const file = new File([new Uint8Array(5 * 1024 * 1024 + 7)], 'bai-a.ZIP');
    const firstChunk = Promise.withResolvers();
    const onProgress = vi.fn();
    const adapter = mockApi({
      [`POST ${chunkUrl}`]: () => firstChunk.promise,
      'POST /upload/chunk/upload-a/1': { received: 2, total: 2 },
    });
    const controller = new AbortController();
    const upload = uploadLargeFile(file, { signal: controller.signal, onProgress });
    await waitFor(() => expect(requestOrder(adapter)).toEqual([`POST ${initUrl}`, `POST ${chunkUrl}`]));
    firstChunk.resolve({ received: 1, total: 2 });
    await expect(upload).resolves.toBe(zipPath);
    expect(requestOrder(adapter)).toEqual([
      `POST ${initUrl}`, `POST ${chunkUrl}`, 'POST /upload/chunk/upload-a/1', `POST ${completeUrl}`,
    ]);
    const [init, first, second, complete] = adapter.mock.calls.map(([config]) => config);
    expect(JSON.parse(init.data)).toEqual({
      fileName: file.name, fileSize: file.size, totalChunks: 2, mimeType: 'application/zip', fileType: 'LECTURE',
    });
    expect(init.signal).toBe(controller.signal);
    for (const [config, size] of [[first, 5 * 1024 * 1024], [second, 7]]) {
      expect(config.timeout).toBe(120000);
      expect(config.signal).toBe(controller.signal);
      expect([...config.data.keys()]).toEqual(['chunk']);
      expect(config.data.get('chunk')).toMatchObject({ name: 'chunk.bin', size });
    }
    expect(JSON.parse(complete.data)).toEqual({ uploadId: 'upload-a' });
    expect(complete.timeout).toBe(300000);
    expect(complete.signal).toBeUndefined();
    expect(onProgress).toHaveBeenLastCalledWith({ phase: 'complete', percent: 100 });
  });

  it('thử lại phần lỗi 5xx, mạng và timeout sau lần lượt 1, 2 và 3 giây', async () => {
    vi.useFakeTimers();
    const start = Date.now();
    const times = [];
    const adapter = mockApi({ [`POST ${chunkUrl}`]: (config) => {
      times.push(Date.now() - start);
      if (times.length === 1) throw httpError(config, 503);
      if (times.length === 2) throw new AxiosError('Lỗi mạng', 'ERR_NETWORK', config);
      if (times.length === 3) throw new AxiosError('Quá thời gian', 'ECONNABORTED', config);
      return { received: 1, total: 1 };
    } });
    const upload = uploadLargeFile(zip);
    await vi.advanceTimersByTimeAsync(6000);
    await expect(upload).resolves.toBe(zipPath);
    expect(times).toEqual([0, 1000, 3000, 6000]);
    expect(requestOrder(adapter)).toEqual([
      `POST ${initUrl}`, ...Array(4).fill(`POST ${chunkUrl}`), `POST ${completeUrl}`,
    ]);
  });

  it('dừng ngay khi máy chủ trả 4xx cho một phần', async () => {
    vi.useFakeTimers();
    const adapter = mockApi({ [`POST ${chunkUrl}`]: (config) => { throw httpError(config, 400); } });
    const result = expect(uploadLargeFile(zip)).rejects.toMatchObject({ response: { status: 400 } });
    await vi.runAllTimersAsync();
    await result;
    expect(requestOrder(adapter)).toEqual([`POST ${initUrl}`, `POST ${chunkUrl}`]);
  });

  it('dừng sau ba lần thử lại nếu phần tải lên tiếp tục lỗi 5xx', async () => {
    vi.useFakeTimers();
    const adapter = mockApi({ [`POST ${chunkUrl}`]: (config) => { throw httpError(config, 503); } });
    const result = expect(uploadLargeFile(zip)).rejects.toMatchObject({ response: { status: 503 } });
    await vi.advanceTimersByTimeAsync(7000);
    expect(requestOrder(adapter)).toEqual([`POST ${initUrl}`, ...Array(4).fill(`POST ${chunkUrl}`)]);
    expect(vi.getTimerCount()).toBe(0);
    await result;
  });

  it('huỷ trong thời gian chờ thử lại và dừng gửi request', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const adapter = mockApi({ [`POST ${chunkUrl}`]: (config) => { throw httpError(config, 503); } });
    const result = expect(uploadLargeFile(zip, { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(1);
    controller.abort();
    await result;
    expect(vi.getTimerCount()).toBe(0);
    expect(requestOrder(adapter)).toEqual([`POST ${initUrl}`, `POST ${chunkUrl}`]);
  });

  it.each([
    ['máy chủ lỗi', (config) => { throw httpError(config, 503); }, 'Lỗi HTTP'],
    ['thiếu đường dẫn', { success: true }, 'Máy chủ không trả về đường dẫn tệp ZIP.'],
  ])('gọi complete một lần khi %s', async (_case, response, message) => {
    vi.useFakeTimers();
    const adapter = mockApi({ [`POST ${completeUrl}`]: response });
    const result = expect(uploadLargeFile(zip)).rejects.toThrow(message);
    await vi.runAllTimersAsync();
    await result;
    expect(requestOrder(adapter)).toEqual([`POST ${initUrl}`, `POST ${chunkUrl}`, `POST ${completeUrl}`]);
  });

  it.each([
    [new File(['data'], 'bai.pdf'), 'Vui lòng chọn tệp .zip.'],
    [new File([], 'bai.zip'), 'Tệp ZIP trống.'],
    [new File(['data'], 'bai#giang.zip'), 'Vui lòng đổi tên tệp ZIP'],
    [new File(['data'], 'bai?giang.zip'), 'Vui lòng đổi tên tệp ZIP'],
    [new File(['data'], 'bai%giang.zip'), 'Vui lòng đổi tên tệp ZIP'],
  ])('chặn tệp sai trước khi gửi request', async (file, message) => {
    const adapter = mockApi();
    await expect(uploadLargeFile(file)).rejects.toThrow(message);
    expect(adapter).not.toHaveBeenCalled();
  });
});

it('tải lên ZIP từ Giáo án cho bài chưa có tài nguyên và làm mới liên kết tải về', async () => {
  authSession.save({ userId: 'admin', userType: 'ADMIN', accessToken: 'test-token' });
  let resources = [];
  const adapter = mockApi({
    'GET /courses/course-a': course,
    'GET /lecture': () => ({ data: [{ ...lecture, resources }], total: 1 }),
    [`GET ${lectureUrl}`]: { ...lecture, courseId: course.id, resources: [] },
    [`PUT ${lectureUrl}`]: ({ data }) => {
      ({ resources } = JSON.parse(data));
      return { success: true };
    },
  });
  render(<MemoryRouter initialEntries={['/giao-an/class-a/khoa/course-a']}><AppRoutes /></MemoryRouter>);
  const user = userEvent.setup();
  const upload = await screen.findByRole('button', { name: `Tải lên giáo án .zip ${lecture.title}` });
  expect(screen.queryByRole('link', { name: 'Tải zip về' })).toBeNull();
  await user.click(upload);
  const form = within(screen.getByRole('dialog', { name: 'Tải lên giáo án / bài giảng (.zip)' }));
  expect(form.getByText('Một file ZIP gồm giáo án PDF, video và bài E-Learning của bài học.')).toBeVisible();
  await user.upload(form.getByLabelText('Tệp ZIP'), zip);
  await user.click(form.getByRole('button', { name: 'Tải lên' }));

  expect(await screen.findByRole('link', { name: 'Tải zip về' })).toHaveAttribute('href', expect.stringContaining(`/${zipPath}`));
  expect(screen.queryByRole('dialog')).toBeNull();
  const put = adapter.mock.calls.map(([config]) => config).find(({ method }) => method === 'put');
  expect(JSON.parse(put.data).resources).toEqual([
    { type: 'PDF', source: 'OFFLINE', url: zipPath },
    { type: 'VIDEO', source: 'OFFLINE', url: zipPath },
    { type: 'LESSON', source: 'OFFLINE', url: zipPath },
  ]);
  expect(requestOrder(adapter)).toEqual([
    'GET /courses/course-a', 'GET /lecture', `POST ${initUrl}`, `POST ${chunkUrl}`, `POST ${completeUrl}`,
    `GET ${lectureUrl}`, `PUT ${lectureUrl}`, 'GET /courses/course-a', 'GET /lecture',
  ]);
});

describe('tải ZIP từ trang bài giảng', () => {
  it('giữ modal khi PUT lỗi và chỉ GET rồi PUT lại với cùng đường dẫn ZIP', async () => {
    const merging = Promise.withResolvers();
    const saving = Promise.withResolvers();
    const online = { type: 'VIDEO', source: 'ONLINE', url: 'uploads/video.mp4' };
    const extra = { type: 'PDF', source: 'OTHER', url: 'uploads/tailieu.pdf' };
    const newOnline = { type: 'LESSON', source: 'ONLINE', url: 'uploads/story.html' };
    const fields = { code: '007', title: 'Tiêu đề mới', note: 'Ghi chú', orderColumn: 7, avatar: 'uploads/a.png', courseId: course.id };
    let reads = 0;
    const { adapter, user, dialog, form } = await openLectureZip({
      [`POST ${completeUrl}`]: () => merging.promise,
      [`GET ${lectureUrl}`]: () => ({ success: true, data: {
        ...fields, resources: [
          { ...online, id: 'online-old' }, extra,
          { type: 'VIDEO', source: 'OFFLINE', url: 'uploads/cu.zip' },
          ...(reads++ ? [newOnline] : []),
        ],
      } }),
      [`PUT ${lectureUrl}`]: () => reads === 1 ? saving.promise : { success: true },
    });
    expect(form.getByText(lecture.title)).toBeTruthy();
    expect(form.getByText(/liên kết offline hiện tại/)).toBeTruthy();
    await user.upload(form.getByLabelText('Tệp ZIP'), zip);
    expect(form.getByText('bai-a.ZIP (< 0,01 MB)')).toBeTruthy();
    expect(requestOrder(adapter)).toEqual(['GET /classes', 'GET /courses', 'GET /lecture']);
    await user.click(form.getByRole('button', { name: 'Tải lên' }));

    expect(await form.findByText('Máy chủ đang ghép tệp ZIP… 100%')).toBeTruthy();
    expect(form.getByRole('progressbar').value).toBe(100);
    expect(form.queryByRole('button', { name: 'Huỷ tải lên' })).toBeNull();
    expect(form.getByRole('button', { name: 'Đóng' }).disabled).toBe(true);
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(fireEvent(window, new Event('beforeunload', { cancelable: true }))).toBe(false);
    merging.resolve({ success: true, path: zipPath });

    expect(await form.findByText('Đang cập nhật bài giảng… 100%')).toBeTruthy();
    expect(form.queryByRole('button', { name: 'Huỷ tải lên' })).toBeNull();
    saving.reject(new Error('Không lưu được bài giảng.'));
    expect(await form.findByRole('alert')).toHaveTextContent('Tệp ZIP đã được tải lên, nhưng bài giảng chưa được cập nhật.');
    expect(fireEvent(window, new Event('beforeunload', { cancelable: true }))).toBe(true);
    await user.click(form.getByRole('button', { name: 'Cập nhật lại bài giảng' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await screen.findByText(lecture.title);

    expect(toast.success).toHaveBeenCalledWith('Đã tải ZIP và cập nhật bài giảng.');
    expect(requestOrder(adapter)).toEqual([
      'GET /classes', 'GET /courses', 'GET /lecture', `POST ${initUrl}`, `POST ${chunkUrl}`, `POST ${completeUrl}`,
      `GET ${lectureUrl}`, `PUT ${lectureUrl}`, `GET ${lectureUrl}`, `PUT ${lectureUrl}`, 'GET /lecture',
    ]);
    const [firstPut, secondPut] = adapter.mock.calls.map(([config]) => config).filter(({ method }) => method === 'put');
    const offline = ['PDF', 'VIDEO', 'LESSON'].map((type) => ({ type, source: 'OFFLINE', url: zipPath }));
    expect(JSON.parse(firstPut.data)).toEqual({ ...fields, resources: [online, extra, ...offline] });
    expect(JSON.parse(secondPut.data)).toEqual({ ...fields, resources: [online, extra, newOnline, ...offline] });
  });

  it('huỷ phần đang tải và cho phép đóng modal sau khi request dừng', async () => {
    const chunk = vi.fn(({ signal }) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    }));
    const { adapter, user, form } = await openLectureZip({ [`POST ${chunkUrl}`]: chunk });
    await user.upload(form.getByLabelText('Tệp ZIP'), zip);
    await user.click(form.getByRole('button', { name: 'Tải lên' }));
    await waitFor(() => expect(chunk).toHaveBeenCalledOnce());
    await user.click(form.getByRole('button', { name: 'Huỷ tải lên' }));
    expect(await form.findByRole('alert')).toHaveTextContent('Đã huỷ tải tệp ZIP lên.');
    expect(chunk.mock.calls[0][0].signal.aborted).toBe(true);
    expect(requestOrder(adapter)).toEqual(['GET /classes', 'GET /courses', 'GET /lecture', `POST ${initUrl}`, `POST ${chunkUrl}`]);
    await user.click(form.getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('yêu cầu đổi tên ZIP có ký tự cấm và dừng trước request tải lên', async () => {
    const { adapter, user, form } = await openLectureZip();
    await user.upload(form.getByLabelText('Tệp ZIP'), new File(['zip'], 'bai#giang.zip'));
    await user.click(form.getByRole('button', { name: 'Tải lên' }));
    expect(await form.findByRole('alert')).toHaveTextContent('Vui lòng đổi tên tệp ZIP');
    expect(requestOrder(adapter)).toEqual(['GET /classes', 'GET /courses', 'GET /lecture']);
  });
});

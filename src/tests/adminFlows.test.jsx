import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../app/router';
import { api } from '../services/api';
import { authSession } from '../services/authSession';

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const realAdapter = api.defaults.adapter;
const session = { userId: 'admin', userType: 'ADMIN', accessToken: 'test-token' };
const group = { id: 'g1', code: '01', name: 'Nhóm Sáng tạo' };
const account = { id: 'u1', userName: 'giaovien', fullName: 'Giáo viên mẫu' };
const classroom = { id: 'class-a', code: 'A', name: 'Lớp A' };
const course = { id: 'course-a', code: '2', name: 'Khóa A' };
const lecture = { id: 'lecture-a', code: '001', title: 'Bài giảng A' };

// jsdom chỉ mô phỏng trạng thái mở của dialog, không có API top layer.
HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
HTMLDialogElement.prototype.close ??= function () { this.open = false; };

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  api.defaults.adapter = realAdapter;
});

function open(path, routes, signIn = true) {
  if (signIn) authSession.save(session);
  const adapter = vi.fn(async (config) => {
    const key = `${config.method.toUpperCase()} ${config.url}`;
    if (!Object.hasOwn(routes, key)) throw new Error(`Request ngoài dự kiến ${key}`);
    const handler = routes[key];
    const data = typeof handler === 'function' ? await handler(config) : handler;
    return { status: 200, config, data: { success: true, data } };
  });
  api.defaults.adapter = adapter;
  render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>);
  return { adapter, user: userEvent.setup() };
}

describe('luồng admin qua router và API client', () => {
  it('đăng nhập từ route được bảo vệ và quay về login khi API trả 401', async () => {
    const { user, adapter } = open('/tai-khoan', {
      'POST /auth/login/admin': session,
      'GET /users/admin': (config) => {
        throw new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, undefined, { status: 401, config });
      },
    }, false);

    await user.type(await screen.findByLabelText('Tài khoản'), 'admin');
    await user.type(screen.getByLabelText('Mật khẩu', { exact: true }), 'secret');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    await waitFor(() => expect(adapter.mock.calls).toHaveLength(2));
    const [loginCall, accountCall] = adapter.mock.calls.map(([config]) => config);
    expect(JSON.parse(loginCall.data)).toEqual({ username: 'admin', password: 'secret', deviceId: 'web-browser' });
    expect(accountCall.headers.get('Authorization')).toBe('Bearer test-token');
    expect(await screen.findByRole('heading', { name: 'Đăng nhập quản trị' })).toBeTruthy();
    expect(authSession.read()).toBeNull();
  });

  it('xem bài có resource từ một request danh sách, không tải chi tiết từng bài', async () => {
    const { user, adapter } = open('/giao-an/class-a/khoa/course-a', {
      'GET /courses/course-a': course,
      'GET /lecture': {
        data: [{ ...lecture, resources: [
          { type: 'LESSON', source: 'ONLINE', url: 'uploads/bai-a/story.html' },
          { type: 'LESSON', source: 'OFFLINE', url: 'uploads/bai-a.zip' },
        ] }], total: 1, page: 1, size: 1000,
      },
    });
    const view = await screen.findByRole('button', { name: 'Bài giảng E-Learning' });
    expect(screen.getByRole('link', { name: 'Tải zip' }).getAttribute('href')).toContain('/uploads/bai-a.zip');
    await user.click(view);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByTitle('Bài giảng A · Bài giảng E-Learning').getAttribute('src')).toContain('/uploads/bai-a/story.html');
    const request = adapter.mock.calls.find(([config]) => config.url === '/lecture')[0];
    expect(request.params).toMatchObject({ classId: 'class-a', courseId: 'course-a', size: 1000, isGetResource: true });
    expect(adapter.mock.calls).toHaveLength(2);
  });

  it('giao bài theo lớp và khóa đã chọn bằng ID, gửi đúng body bulk', async () => {
    const { user, adapter } = open('/giao-bai?tab=nhom', {
      'GET /groups': [group],
      'GET /classes': [classroom],
      'GET /courses': { data: [course], total: 1 },
      'GET /lecture': { data: [lecture], total: 1 },
      'POST /lecture/group/bulk': undefined,
    });

    await user.click(await screen.findByRole('checkbox', { name: 'Chọn Nhóm Sáng tạo' }));
    await user.selectOptions(screen.getByLabelText('Lớp học'), classroom.id);
    const courseOption = await screen.findByRole('option', { name: '2 · Khóa A' });
    await user.selectOptions(screen.getByLabelText('Khóa học'), courseOption);
    await user.click(await screen.findByRole('checkbox', { name: 'Chọn Bài giảng A' }));
    await user.click(screen.getByRole('button', { name: 'Áp dụng' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Áp dụng' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    const configs = adapter.mock.calls.map(([config]) => config);
    expect(configs.find((config) => config.url === '/courses').params).toMatchObject({ classId: classroom.id, size: 1000 });
    expect(configs.find((config) => config.url === '/lecture').params.courseId).toBe(course.id);
    expect(JSON.parse(configs.find((config) => config.method === 'post').data))
      .toEqual({ groupIds: [group.id], lectureIds: [lecture.id] });
    expect(screen.getByRole('checkbox', { name: 'Chọn Nhóm Sáng tạo' }).checked).toBe(false);
  });

  it('sửa tài khoản và gửi đủ các cờ quyền độc lập', async () => {
    const { user, adapter } = open('/quan-ly-tai-khoan', {
      'GET /groups': [group],
      'GET /users': { items: [account], total: 1, page: 1, limit: 20 },
      'GET /users/u1': { ...account, userType: 'ADMIN', canUpdateLesson: true, isLinkedAccount: true },
      'GET /user-groups/user/u1': [group],
      'PUT /users/u1': account,
    });
    await user.click(await screen.findByRole('button', { name: 'Sửa Giáo viên mẫu' }));
    const dialog = screen.getByRole('dialog');
    const update = await within(dialog).findByRole('checkbox', { name: 'Cập nhật bài giảng' });
    const manage = within(dialog).getByRole('checkbox', { name: 'Quản lý bài giảng' });
    expect(update.checked).toBe(true);
    expect(manage.checked).toBe(false);
    await user.click(manage);
    await user.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    const put = adapter.mock.calls.map(([config]) => config).find((config) => config.method === 'put');
    const body = JSON.parse(put.data);
    expect(body).toMatchObject({
      canCreateTeacherCode: false,
      canCreateAdminCode: false,
      canAddLesson: false,
      canUpdateLesson: true,
      canManageLesson: true,
      canManageAccount: false,
      isLinkedAccount: true,
      isDisabled: false,
      groupIds: [group.id],
    });
    expect(body).not.toHaveProperty('gender');
    expect(body).not.toHaveProperty('password');
  });

  it('tải tài khoản ngay và gỡ nhóm bằng endpoint thành viên', async () => {
    let assigned = [group];
    const { user, adapter } = open('/quan-ly-tai-khoan', {
      'GET /groups': [group],
      'GET /users': { items: [account], total: 1, page: 1, limit: 20 },
      'GET /user-groups/user/u1': () => assigned,
      'DELETE /user-groups/group/g1/member': () => { assigned = []; },
    });
    const row = (await screen.findByText(account.fullName)).closest('tr');
    await user.click(within(row).getByRole('button', { name: '1' }));
    await user.click(await screen.findByRole('button', { name: 'Gỡ Nhóm Sáng tạo' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Gỡ khỏi nhóm' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Gỡ Nhóm Sáng tạo' })).toBeNull());
    const configs = adapter.mock.calls.map(([config]) => config);
    expect(JSON.parse(configs.find((config) => config.method === 'delete').data)).toEqual({ userId: account.id });
    expect(configs.some((config) => config.method === 'put')).toBe(false);
  });
});

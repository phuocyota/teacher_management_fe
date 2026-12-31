import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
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
  vi.unstubAllGlobals();
});

function open(path, routes, signIn = true) {
  if (signIn) authSession.save(session);
  const adapter = vi.fn(async (config) => {
    const key = `${config.method.toUpperCase()} ${config.url}`;
    if (!Object.hasOwn(routes, key)) throw new Error(`Request ngoài dự kiến ${key}`);
    const handler = routes[key];
    const data = typeof handler === 'function' ? await handler(config) : handler;
    if (config.responseType === 'blob') {
      return { status: 200, config, data, headers: { 'content-disposition': 'attachment; filename="bao-cao.xlsx"' } };
    }
    return { status: 200, config, data: { success: true, data } };
  });
  api.defaults.adapter = adapter;
  render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>);
  return { adapter, user: userEvent.setup() };
}

async function openAccountEditor(routes = {}) {
  const { user, adapter } = open('/quan-ly-tai-khoan', {
    'GET /groups': [group],
    'GET /users': { items: [account], total: 1, page: 1, limit: 20 },
    'GET /users/u1': account,
    'GET /user-groups/user/u1': [group],
    'PUT /users/u1': account,
    ...routes,
  });
  await user.click(await screen.findByRole('button', { name: 'Sửa Giáo viên mẫu' }));
  const dialog = within(screen.getByRole('dialog'));
  const password = await dialog.findByLabelText('Mật khẩu mới');
  return { user, adapter, dialog, password };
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

  it('xem lịch sử đăng nhập, phân trang và lọc theo từ khóa cùng khoảng ngày', async () => {
    const log = {
      id: 'login-a', userId: account.id, user: { ...account, userType: 'TEACHER' },
      createdAt: '2026-01-01T18:05:00Z', ip: '192.0.2.1',
    };
    const { user, adapter } = open('/lich-su-dang-nhap', {
      'GET /groups': [group],
      'GET /login-log': ({ params }) => ({
        data: [params.page === 1 ? log : { ...log, id: 'login-b', user: null, ip: null }],
        total: 21, page: params.page, size: params.size,
      }),
    });
    const requests = () => adapter.mock.calls.filter(([config]) => config.url === '/login-log')
      .map(([config]) => config.params);
    const row = within(await screen.findByRole('row', { name: /192\.0\.2\.1/ }));
    for (const value of ['02/01/2026 01:05', account.fullName, account.userName, 'Giáo viên', log.ip]) {
      expect(row.getByText(value)).toBeTruthy();
    }
    expect(requests()).toEqual([{ page: 1, size: 20 }]);

    await user.click(screen.getByRole('button', { name: 'Trang sau' }));
    await screen.findByText('Trang 2/2');
    expect(screen.getAllByText('—')).toHaveLength(3);
    expect(requests().at(-1)).toEqual({ page: 2, size: 20 });

    await user.type(screen.getByRole('searchbox'), ' giaovien ');
    await screen.findByText('Trang 1/2');
    const filters = { page: 1, size: 20, search: 'giaovien' };
    expect(requests().at(-1)).toEqual(filters);
    await user.click(screen.getByRole('button', { name: 'Trang sau' }));
    await screen.findByText('Trang 2/2');
    fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2026-01-01' } });
    await screen.findByText('Trang 1/2');
    expect(requests().at(-1)).toEqual({ ...filters, fromDate: '2026-01-01' });
    fireEvent.change(screen.getByLabelText('Đến ngày'), { target: { value: '2026-01-02' } });
    const range = { ...filters, fromDate: '2026-01-01', toDate: '2026-01-02' };
    await waitFor(() => expect(requests().at(-1)).toEqual(range));
    await user.click(screen.getByRole('button', { name: 'Làm mới' }));
    await waitFor(() => expect(requests().slice(-2)).toEqual([range, range]));

    const role = screen.getByLabelText('Loại tài khoản');
    const groupSelect = screen.getByLabelText('Nhóm');
    await user.click(screen.getByRole('button', { name: 'Trang sau' }));
    await screen.findByText('Trang 2/2');
    await user.selectOptions(role, 'Giáo viên');
    await screen.findByText('Trang 1/2');
    const teachers = { ...range, userType: 'TEACHER' };
    expect(requests().at(-1)).toStrictEqual(teachers);

    await user.click(screen.getByRole('button', { name: 'Trang sau' }));
    await screen.findByText('Trang 2/2');
    await user.selectOptions(groupSelect, group.id);
    await screen.findByText('Trang 1/2');
    expect(requests().at(-1)).toStrictEqual({ ...teachers, groupId: group.id });

    await user.selectOptions(role, 'Tất cả');
    await waitFor(() => expect(requests().at(-1)).toStrictEqual({ ...range, groupId: group.id }));
    await user.selectOptions(groupSelect, 'Tất cả');
    await waitFor(() => expect(requests().at(-1)).toStrictEqual(range));
  });

  it('xem lịch sử tải, phân trang và lọc theo giáo viên cùng từ khóa', async () => {
    const log = {
      id: 'log-a', createdAt: '2026-01-02T01:05:00Z', user: account, lecture,
      type: 'PDF', path: 'uploads/bai-a.pdf',
    };
    const { user, adapter } = open('/lich-su-tai', {
      'GET /users': { items: [account], total: 1, page: 1, limit: 1000 },
      'GET /groups': [group],
      'GET /lecture/download-log': ({ params }) => ({
        data: [log], total: 21, page: params.page, size: params.size,
      }),
    });
    const requests = () => adapter.mock.calls.map(([config]) => config)
      .filter((config) => config.url === '/lecture/download-log').map((config) => config.params);

    const row = within(await screen.findByRole('row', { name: /Bài giảng A/ }));
    for (const value of ['02/01/2026 08:05', account.fullName, account.userName, lecture.code, lecture.title, log.type]) {
      expect(row.getByText(value)).toBeTruthy();
    }
    expect(row.getByRole('link', { name: log.path }).getAttribute('href')).toContain('/uploads/bai-a.pdf');
    expect(requests()).toEqual([{ page: 1, size: 20 }]);

    await user.click(screen.getByRole('button', { name: 'Trang sau' }));
    await screen.findByText('Trang 2/2');
    expect(requests().at(-1)).toEqual({ page: 2, size: 20 });
    const teacher = screen.getByRole('combobox', { name: 'Giáo viên' });
    await user.selectOptions(teacher, account.id);
    await screen.findByText('Trang 1/2');
    expect(requests().at(-1)).toEqual({ page: 1, size: 20, userId: account.id });

    await user.click(screen.getByRole('button', { name: 'Trang sau' }));
    await screen.findByText('Trang 2/2');
    await user.type(screen.getByRole('searchbox'), 'Bài giảng');
    await screen.findByText('Trang 1/2');
    expect(requests().at(-1)).toEqual({ page: 1, size: 20, userId: account.id, search: 'Bài giảng' });
    await user.selectOptions(teacher, '');
    await waitFor(() => expect(requests().at(-1)).toEqual({ page: 1, size: 20, search: 'Bài giảng' }));

    await user.selectOptions(await screen.findByRole('combobox', { name: 'Nhóm' }), group.id);
    await waitFor(() => expect(requests().at(-1)).toEqual({ page: 1, size: 20, search: 'Bài giảng', groupId: group.id }));
    const userCalls = adapter.mock.calls.filter(([config]) => config.url === '/users');
    expect(userCalls.at(-1)[0].params).toEqual({ page: 1, limit: 50, userType: 'TEACHER', groupId: group.id });
  });

  it('hiển thị thay đổi thông tin và chỉ liên kết file mới khi thay PDF', async () => {
    const entry = {
      createdAt: '2026-01-02T01:05:00Z', user: account, lectureCode: lecture.code, lectureTitle: lecture.title,
    };
    const resource = { change: 'REPLACE', type: 'PDF', source: 'ONLINE', from: 'uploads/old.pdf', to: 'uploads/new.pdf' };
    const { user, adapter } = open('/lich-su-tai', {
      'GET /users': { items: [account], total: 1, page: 1, limit: 1000 },
      'GET /groups': [group],
      'GET /lecture/download-log': { data: [], total: 0, page: 1, size: 20 },
      'GET /lecture/history': {
        data: [
          { ...entry, id: 'edit', action: 'UPDATE', changes: { fields: {
            title: { from: 'Cũ', to: 'Mới' }, orderColumn: { from: null, to: 0 },
          } } },
          { ...entry, id: 'file', action: 'UPLOAD', changes: { resources: [resource] } },
        ], total: 2, page: 1, size: 20,
      },
    });
    await user.click(screen.getByRole('button', { name: 'Tải lên & chỉnh sửa' }));
    const edit = within(await screen.findByRole('row', { name: /Chỉnh sửa/ }));
    for (const value of ['02/01/2026 08:05', account.fullName, account.userName, lecture.code, lecture.title,
      'Tên bài: Cũ → Mới', 'STT: — → 0']) {
      expect(edit.getByText(value)).toBeTruthy();
    }
    const upload = screen.getByRole('row', { name: /Thay PDF/ });
    expect(upload.textContent).toContain('Thay PDF: old.pdf → new.pdf');
    expect(within(upload).getByTitle(resource.from).closest('a')).toBeNull();
    expect(within(upload).getByTitle(resource.to).getAttribute('href')).toContain('/uploads/new.pdf');
    const userCalls = adapter.mock.calls.filter(([config]) => config.url === '/users');
    expect(userCalls.map(([config]) => config.params)).toEqual([
      { page: 1, limit: 50, userType: 'TEACHER' }, { page: 1, limit: 50 },
    ]);
  });

  it('lọc lịch sử theo thao tác và quay về trang đầu', async () => {
    const { user, adapter } = open('/lich-su-tai?tab=tai-len', {
      'GET /users': { items: [account], total: 1, page: 1, limit: 1000 },
      'GET /lecture/history': ({ params }) => ({
        data: [{ id: 'create', action: 'CREATE', user: null, changes: { resources: [] } }],
        total: 21, page: params.page, size: params.size,
      }),
    });
    await user.click(await screen.findByRole('button', { name: 'Trang sau' }));
    await screen.findByText('Trang 2/2');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Thao tác' }), 'CREATE');
    await screen.findByText('Trang 1/2');
    const calls = adapter.mock.calls.filter(([config]) => config.url === '/lecture/history');
    expect(calls.at(-1)[0].params).toEqual({ page: 1, size: 20, action: 'CREATE' });

    await user.click(screen.getByRole('button', { name: 'Trang sau' }));
    await screen.findByText('Trang 2/2');
    fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('Đến ngày'), { target: { value: '2026-12-15' } });
    await screen.findByText('Trang 1/2');
    await waitFor(() => expect(adapter.mock.calls.filter(([config]) => config.url === '/lecture/history').at(-1)[0].params)
      .toEqual({ page: 1, size: 20, action: 'CREATE', fromDate: '2026-12-01', toDate: '2026-12-15' }));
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
    expect(screen.getByRole('link', { name: 'Tải zip về' }).getAttribute('href')).toContain('/uploads/bai-a.zip');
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
      'GET /subject': paged([]),
      'GET /classes': [classroom],
      'GET /courses': { data: [course], total: 1 },
      'GET /lecture': { data: [lecture], total: 1 },
      'POST /lecture/group/bulk': undefined,
    });

    await user.click(await screen.findByRole('checkbox', { name: 'Chọn Nhóm Sáng tạo' }));
    await user.click(screen.getByRole('button', { name: 'Theo lớp và khóa' }));
    await user.selectOptions(await screen.findByLabelText('Lớp học'), classroom.id);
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

  it('giao bài theo môn và tháng, giữ nhóm khi đổi tháng và chỉ gửi bài còn chọn', async () => {
    const other = { id: 'lecture-b', code: '002', title: 'Bài giảng B' };
    const { user, adapter } = open('/giao-bai?tab=nhom', {
      'GET /groups': [group],
      'GET /subject': paged([{ id: 'math', name: 'Toán' }]),
      'GET /classes': [
        { ...classroom, subjectId: 'math' },
        { id: 'b', name: 'Lớp B', subjectId: 'english' },
        { id: 'c', name: 'Lớp C', subjectId: 'math' },
        { id: 'd', name: 'Lớp D', subjectId: 'math' },
      ],
      'GET /courses': ({ params }) => paged(params.page === 1 ? [
        { id: 'b2', classId: 'b', name: 'Tháng 2' },
        { id: 'c10', classId: 'c', code: '2', name: 'Tháng 10' },
      ] : [
        { ...course, classId: classroom.id, code: '8', name: 'Tháng  2' },
        { id: 'd2', classId: 'd', name: 'Tháng   2' },
      ], { page: params.page, size: 2, total: 4 }),
      'GET /lecture': ({ params }) => paged(params.courseId === course.id
        ? [lecture, other] : [{ id: 'lecture-d', title: 'Bài giảng D' }]),
      'POST /lecture/group/bulk': undefined,
    });

    const target = await screen.findByLabelText('Chọn Nhóm Sáng tạo');
    await user.click(target);
    await user.selectOptions(await screen.findByLabelText('Môn'), 'math');
    const month = screen.getByLabelText('Tháng');
    await user.selectOptions(month, '2');
    const first = await screen.findByLabelText('Lớp A (2 bài)');
    expect(first.checked).toBe(false);
    expect(screen.getByLabelText('Lớp D (1 bài)').checked).toBe(false);
    expect(screen.queryByLabelText(/Lớp B|Lớp C/)).toBeNull();
    expect(requests(adapter, 'get').filter((config) => config.url === '/lecture')
      .map((config) => config.params.courseId)).toEqual([course.id, 'd2']);

    await user.click(screen.getByRole('button', { name: 'Chọn tất cả' }));
    expect(screen.getByLabelText('Chọn Bài giảng D').checked).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Bỏ chọn tất cả' }));
    await user.click(first);
    await user.selectOptions(month, '1');
    expect(await screen.findByText(/Không có lớp nào/)).toBeTruthy();
    expect(target.checked).toBe(true);
    const apply = screen.getByRole('button', { name: 'Áp dụng' });
    expect(apply.disabled).toBe(true);

    await user.selectOptions(month, '2');
    const row = await screen.findByLabelText('Lớp A (2 bài)');
    expect(row.checked).toBe(false);
    await user.click(row);
    const a = screen.getByLabelText('Chọn Bài giảng A');
    const b = screen.getByLabelText('Chọn Bài giảng B');
    expect(a.checked).toBe(true);
    expect(b.checked).toBe(true);
    await user.click(a);
    await user.click(b);
    expect(row.checked).toBe(true);
    expect(apply.disabled).toBe(true);
    await user.click(b);
    await user.click(apply);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Áp dụng' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const [post] = requests(adapter, 'post');
    expect(post.url).toBe('/lecture/group/bulk');
    expect(JSON.parse(post.data)).toEqual({ groupIds: [group.id], lectureIds: [other.id] });
    expect(target.checked).toBe(false);
    expect(row.checked).toBe(false);
    expect(screen.queryByLabelText('Chọn Bài giảng B')).toBeNull();
  });

  it('giữ nhóm đã chọn khi lọc và chỉ tạo tài khoản khi bấm nút lưu', async () => {
    const otherGroup = { id: 'g2', code: '02', name: 'Nhóm Khám phá' };
    const { user, adapter } = open('/quan-ly-tai-khoan', {
      'GET /groups': [group, otherGroup],
      'GET /users': { items: [], total: 0, page: 1, limit: 20 },
      'POST /users': account,
    });

    await user.click(await screen.findByRole('button', { name: 'Thêm tài khoản' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.type(await dialog.findByLabelText('Tài khoản', { exact: true }), account.userName);
    await user.type(dialog.getByLabelText('Mật khẩu'), 'secret');
    await user.type(dialog.getByLabelText('Họ và tên'), account.fullName);
    await user.click(dialog.getByRole('checkbox', { name: '01 · Nhóm Sáng tạo' }));

    const search = dialog.getByRole('searchbox', { name: 'Tìm mã hoặc tên nhóm' });
    await user.type(search, otherGroup.code);
    expect(dialog.queryByRole('checkbox', { name: '01 · Nhóm Sáng tạo' })).toBeNull();
    await user.click(dialog.getByRole('checkbox', { name: '02 · Nhóm Khám phá' }));
    await user.click(search);
    await user.keyboard('{Enter}');
    expect(requests(adapter, 'post')).toHaveLength(0);

    await user.click(dialog.getByRole('button', { name: 'Tạo tài khoản' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const posts = requests(adapter, 'post');
    expect(posts).toHaveLength(1);
    expect(posts[0].url).toBe('/users');
    const body = JSON.parse(posts[0].data);
    expect(body.groupIds).toEqual([group.id, otherGroup.id]);
    expect(body).not.toHaveProperty('groupKeyword');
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

  it('lưu tài khoản trước rồi gửi nguyên văn mật khẩu mới qua PATCH', async () => {
    const { user, adapter, dialog, password } = await openAccountEditor({
      'PATCH /users/u1/reset-password': undefined,
    });
    const newPassword = ' abcd ';
    expect(password.type).toBe('password');
    await user.type(password, newPassword);
    await user.click(dialog.getByRole('button', { name: 'Hiện mật khẩu' }));
    expect(password.type).toBe('text');
    await user.click(dialog.getByRole('button', { name: 'Ẩn mật khẩu' }));
    expect(password.type).toBe('password');

    await user.click(dialog.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const writes = adapter.mock.calls.map(([config]) => config).filter((config) => config.method !== 'get');
    expect(writes.map(({ method, url }) => [method, url])).toEqual([
      ['put', '/users/u1'],
      ['patch', '/users/u1/reset-password'],
    ]);
    const [put, patch] = writes;
    expect(JSON.parse(put.data)).not.toHaveProperty('password');
    expect(JSON.parse(put.data)).not.toHaveProperty('newPassword');
    expect(JSON.parse(patch.data)).toEqual({ newPassword });
  });

  it('chỉ cập nhật tài khoản khi để trống mật khẩu mới', async () => {
    const { user, adapter, dialog, password } = await openAccountEditor();
    expect(password.value).toBe('');
    await user.click(dialog.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(requests(adapter, 'put')).toHaveLength(1);
    expect(requests(adapter, 'patch')).toHaveLength(0);
  });

  it('báo lỗi mật khẩu mới quá ngắn và không gửi yêu cầu lưu', async () => {
    const { user, adapter, dialog, password } = await openAccountEditor();
    await user.type(password, '12345');
    await user.click(dialog.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await dialog.findByText('Mật khẩu mới phải có từ 6 đến 72 ký tự.')).toBeTruthy();
    expect(adapter.mock.calls.every(([config]) => config.method === 'get')).toBe(true);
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

const zone = { id: 'zone-a', code: 'KV01', name: 'Đức Hòa' };
const school = { id: 'school-a', code: 'TH01', name: 'Trường Mẫu', zoneId: zone.id, zoneName: zone.name, address: 'Đường A' };
const paged = (data, { page = 1, size = 100, total = data.length } = {}) => ({ data, page, size, total });

function requests(adapter, method) {
  return adapter.mock.calls.map(([config]) => config).filter((config) => config.method === method);
}

function mockDownload() {
  const filenames = [];
  const createObjectURL = vi.fn(() => 'blob:excel');
  const revokeObjectURL = vi.fn();
  vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL, revokeObjectURL }));
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
    expect(this.isConnected).toBe(true);
    filenames.push(this.download);
  });
  return { filenames, createObjectURL, revokeObjectURL };
}

describe('quản lý bài thi', () => {
  afterEach(() => vi.restoreAllMocks());

  const other = { id: 'school-b', name: 'Trường An' };
  const attempt = {
    attemptId: 'a', studentName: 'Nguyễn An', studentCode: 'HS/01', examSetName: 'Toán',
    questionBankName: 'Đại số: 1?', status: 'SUBMITTED',
  };
  const routes = {
    'GET /school': paged([school, other]),
    'GET /student-group/subjects': [{ ...classroom, subjects: [] }],
    'GET /report/attempt/student': ({ params }) => ({
      page: params.page, limit: 20, total: 21, summary: { totalAttempts: 21 },
      attempts: [
        attempt,
        { ...attempt, attemptId: 'b', studentName: 'Bình', status: 'EXPIRED' },
        { ...attempt, attemptId: 'c', studentName: 'Chi', status: 'DOING' },
      ],
    }),
  };

  it('thử lại khi tải danh sách trường thất bại và giữ trường trong URL', async () => {
    const { user } = open('/bai-thi?truong=school-a', {
      ...routes,
      'GET /school': vi.fn().mockRejectedValueOnce(new Error('Lỗi tải trường')).mockResolvedValue(paged([school])),
    });
    expect((await screen.findByRole('alert')).textContent).toBe('Lỗi tải trường');
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));
    await screen.findByText('Trang 1/2');
    expect(screen.getByLabelText('Trường').value).toBe(school.id);
  });

  it('đọc đủ các trang trường, chỉ tải bài thi sau khi chọn và đặt lại bộ lọc khi đổi trường', async () => {
    const { user, adapter } = open('/bai-thi', {
      ...routes,
      'GET /school': ({ params }) => paged([params.page === 1 ? school : other], { page: params.page, size: 1, total: 2 }),
    });
    await screen.findByText('Chọn trường để xem bài thi.');
    const select = screen.getByLabelText('Trường');
    expect([...select.options].map(({ text }) => text)).toEqual(['Chọn trường', other.name, school.name]);
    expect(requests(adapter, 'get').map(({ url, params }) => [url, params.page, params.size]))
      .toEqual([['/school', 1, 100], ['/school', 2, 100]]);
    const latest = () => requests(adapter, 'get').filter(({ url }) => url === '/report/attempt/student').at(-1).params;
    await user.selectOptions(select, other.id);
    await screen.findByText('Trang 1/2');
    expect(latest()).toStrictEqual({ schoolId: other.id, page: 1, limit: 20 });
    await user.selectOptions(screen.getByLabelText('Lọc theo lớp'), classroom.id);
    fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2026-12-01' } });
    await user.click(await screen.findByRole('button', { name: 'Trang sau' }));
    await screen.findByText('Trang 2/2');
    expect(latest()).toMatchObject({ groupId: classroom.id, fromDate: '2026-12-01', page: 2 });
    await user.selectOptions(select, school.id);
    await screen.findByText('Trang 1/2');
    expect(latest()).toStrictEqual({ schoolId: school.id, page: 1, limit: 20 });
    expect(screen.getByLabelText('Lọc theo lớp').value).toBe('');
    expect(screen.getByLabelText('Từ ngày').value).toBe('');
  });

  it('xem lựa chọn, câu bỏ trống và bài nhập chữ, đóng vẫn giữ trang và bộ lọc', async () => {
    const { user } = open('/bai-thi?truong=school-a', {
      ...routes,
      'GET /attempt/a/review': vi.fn().mockResolvedValueOnce({ questions: null }).mockResolvedValue({
        score: 1,
        questions: [
          { id: 'q2', orderNo: 2, type: 'SINGLE_CHOICE', isCorrect: false, studentAnswerId: null, answers: [] },
          { id: 'q1', orderNo: 1, type: 'SINGLE_CHOICE', studentAnswerId: 's1', isCorrect: false,
            selectedAnswerIds: ['b'], points: 1, pointsEarned: 0, answers: [
              { id: 'b', content: 'Ba', meta: { importOptionLabel: 'C' }, isSelected: true, isCorrect: false },
              { id: 'a', content: 'Hai', meta: { importOptionLabel: 'A' }, isCorrect: true },
            ] },
          { id: 'q3', orderNo: 3, type: 'TEXT_INPUT', studentAnswerId: 's3', textValue: '4', isCorrect: true,
            answers: [{ id: 'four', content: 'Bốn' }] },
          { id: 'q4', orderNo: 4, type: 'MATCHING', studentAnswerId: 's4', textValue: '1-B', isCorrect: null },
          { id: 'q5', orderNo: 5, type: 'ORDERING', studentAnswerId: 's5', textValue: ' ', selectedAnswerIds: [] },
        ],
      }),
    });
    await screen.findByText('Trang 1/2');
    expect(screen.getByRole('button', { name: 'Xem bài Toán của Chi' }).disabled).toBe(true);
    await user.selectOptions(screen.getByLabelText('Lọc theo lớp'), classroom.id);
    fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2026-12-01' } });
    await user.click(await screen.findByRole('button', { name: 'Trang sau' }));
    await screen.findByText('Trang 2/2');
    await user.click(screen.getByRole('button', { name: 'Xem bài Toán của Nguyễn An' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Bài làm của Nguyễn An' }));
    await dialog.findByText('Dữ liệu bài làm từ máy chủ không hợp lệ.');
    await user.click(dialog.getByRole('button', { name: 'Thử lại' }));
    await dialog.findByText('Đúng 1 · Sai 1 · Chưa trả lời 2 · Chưa chấm 1');
    const option = (text) => within(dialog.getByText(text).closest('li'));
    expect(option('Câu 1').getByText('Sai')).toBeTruthy();
    expect(option('Ba').getByText('C.')).toBeTruthy();
    expect(option('Ba').getByText('Học sinh chọn')).toBeTruthy();
    expect(option('Ba').queryByText('Đáp án đúng')).toBeNull();
    expect(option('Hai').getByText('Đáp án đúng')).toBeTruthy();
    expect(option('Hai').queryByText('Học sinh chọn')).toBeNull();
    expect(option('Câu 2').getByText('Chưa trả lời')).toBeTruthy();
    expect(dialog.getByText('Học sinh trả lời: 4')).toBeTruthy();
    expect(option('Bốn').getByText('Đáp án đúng')).toBeTruthy();
    expect(option('Bốn').queryByText('A.')).toBeNull();
    expect(dialog.getByText('Học sinh trả lời: 1-B')).toBeTruthy();
    await user.click(dialog.getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Trang 2/2')).toBeTruthy();
    expect(screen.getByLabelText('Lọc theo lớp').value).toBe(classroom.id);
    expect(screen.getByLabelText('Từ ngày').value).toBe('2026-12-01');
  });

  it('mở trường từ URL, khóa các nút khi xuất và tải PDF với tên dễ đọc', async () => {
    const { filenames, createObjectURL } = mockDownload();
    const file = new Blob(['PDF'], { type: 'application/pdf' });
    const pending = Promise.withResolvers();
    const { user, adapter } = open('/bai-thi?truong=school-a', {
      ...routes,
      'GET /attempt/a/export-pdf': () => pending.promise,
    });
    const print = await screen.findByRole('button', { name: 'In PDF bài Toán của Nguyễn An' });
    const expired = screen.getByRole('button', { name: 'In PDF bài Toán của Bình' });
    expect(screen.getByRole('button', { name: 'In PDF bài Toán của Chi' }).disabled).toBe(true);
    expect(expired.disabled).toBe(false);
    await user.click(print);
    expect(print.textContent).toBe('Đang xuất…');
    expect(expired.disabled).toBe(true);
    expect(requests(adapter, 'get').at(-1)).toMatchObject({ url: '/attempt/a/export-pdf', responseType: 'blob' });
    pending.resolve(file);
    await waitFor(() => expect(expired.disabled).toBe(false));
    expect(createObjectURL).toHaveBeenCalledWith(file);
    expect(filenames).toEqual(['bai-thi-HS-01-Đại số- 1-.pdf']);
  });

  it('hiện lỗi JSON trong Blob khi xuất PDF bài hết giờ', async () => {
    const { user } = open('/bai-thi?truong=school-a', {
      ...routes,
      'GET /attempt/b/export-pdf': (config) => {
        throw new AxiosError('Bad Request', 'ERR_BAD_REQUEST', config, undefined, {
          status: 400, config, data: new Blob([JSON.stringify({ message: 'Không thể xuất bài thi' })], {
            type: 'application/json',
          }),
        });
      },
    });
    await user.click(await screen.findByRole('button', { name: 'In PDF bài Toán của Bình' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Không thể xuất bài thi');
  });
});

describe('quản lý trường học', () => {
  afterEach(() => vi.restoreAllMocks());

  it('tạo trường, sửa thông tin và chỉ gửi khu vực hoặc địa chỉ khi thay đổi', async () => {
    const { user, adapter } = open('/truong-hoc?tab=truong', {
      'GET /zone': paged([zone]),
      'GET /school': paged([school], { size: 10 }),
      'POST /school': school,
      'PATCH /school/school-a': school,
    });

    const create = await screen.findByRole('button', { name: 'Tạo trường' });
    await waitFor(() => expect(create.disabled).toBe(false));
    await user.click(create);
    let dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByLabelText('Mã trường'), ' TH02 ');
    await user.type(dialog.getByLabelText('Tên trường'), ' Trường mới ');
    await user.selectOptions(dialog.getByLabelText('Khu vực'), zone.id);
    await user.type(dialog.getByLabelText('Địa chỉ'), ' Đường B ');
    await user.click(dialog.getByRole('button', { name: 'Tạo trường' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(JSON.parse(requests(adapter, 'post')[0].data))
      .toEqual({ code: 'TH02', name: 'Trường mới', address: 'Đường B', zoneId: zone.id });

    await user.click(await screen.findByRole('button', { name: 'Sửa Trường Mẫu' }));
    dialog = within(screen.getByRole('dialog'));
    await user.selectOptions(dialog.getByLabelText('Khu vực'), '');
    await user.click(dialog.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(JSON.parse(requests(adapter, 'patch')[0].data))
      .toEqual({ code: school.code, name: school.name, zoneId: null });

    await user.click(await screen.findByRole('button', { name: 'Sửa Trường Mẫu' }));
    dialog = within(screen.getByRole('dialog'));
    await user.clear(dialog.getByLabelText('Địa chỉ'));
    await user.click(dialog.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(JSON.parse(requests(adapter, 'patch')[1].data))
      .toEqual({ code: school.code, name: school.name, address: '' });
  });

  it('huỷ request danh sách cũ khi tìm trường và gửi bộ lọc về máy chủ', async () => {
    let resolveOld;
    const old = new Promise((resolve) => { resolveOld = resolve; });
    const { user, adapter } = open('/truong-hoc?tab=truong', {
      'GET /zone': paged([zone]),
      'GET /school': ({ params }) => params.search || params.zoneId ? paged([school], { size: 10 }) : old,
    });

    await waitFor(() => expect(requests(adapter, 'get').some(({ url }) => url === '/school')).toBe(true));
    const first = requests(adapter, 'get').find(({ url }) => url === '/school');
    await user.type(screen.getByRole('searchbox'), 'Mẫu');
    expect(await screen.findByText(school.name)).toBeTruthy();
    expect(first.signal.aborted).toBe(true);
    resolveOld(paged([{ ...school, name: 'Kết quả cũ' }], { size: 10 }));

    await user.selectOptions(screen.getByLabelText('Lọc theo khu vực'), zone.id);
    await waitFor(() => expect(requests(adapter, 'get').at(-1).params)
      .toMatchObject({ page: 1, size: 10, search: 'Mẫu', zoneId: zone.id }));
    expect(await screen.findByText(school.name)).toBeTruthy();
    expect(screen.queryByText('Kết quả cũ')).toBeNull();
  });

  it('lọc và phân trang học sinh ở máy chủ, huỷ request cũ và xuất toàn trường', async () => {
    let resolveOld;
    const old = new Promise((resolve) => { resolveOld = resolve; });
    let resolveExport;
    const file = new Blob(['Excel']);
    const { filenames, createObjectURL, revokeObjectURL } = mockDownload();
    const studentsPath = '/school/school-a/students';
    const student = { id: 'student-a', fullName: 'Nguyễn An', userName: 'an01', className: classroom.name, code: 'HS01' };
    const { user, adapter } = open('/truong-hoc?tab=truong', {
      'GET /zone': paged([zone]),
      'GET /school': paged([school], { size: 10 }),
      'GET /student-group/subjects': [{ ...classroom, subjects: [] }],
      [`GET ${studentsPath}`]: ({ params }) => params.search
        ? paged([student], { page: params.page, total: 41, size: 20 })
        : old,
      'GET /school/school-a/export-student-accounts': () => new Promise((resolve) => { resolveExport = resolve; }),
    });
    const studentsRequests = () => requests(adapter, 'get').filter(({ url }) => url === studentsPath);

    await user.click(await screen.findByRole('button', { name: 'Học sinh Trường Mẫu' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Học sinh của Trường Mẫu' }));
    await waitFor(() => expect(studentsRequests()).toHaveLength(1));
    await user.type(dialog.getByRole('searchbox', { name: 'Tìm theo tên, tài khoản hoặc mã' }), 'An');
    expect(studentsRequests()[0].signal.aborted).toBe(true);
    expect(studentsRequests()).toHaveLength(1);
    expect(await dialog.findByText('Nguyễn An')).toBeTruthy();
    expect(studentsRequests().at(-1).params).toMatchObject({ page: 1, size: 20, search: 'An' });
    resolveOld(paged([{ ...student, fullName: 'Học sinh cũ' }], { size: 20 }));

    await user.click(dialog.getByRole('button', { name: 'Trang sau' }));
    expect(await dialog.findByText('Trang 2/3')).toBeTruthy();
    expect(dialog.getByRole('cell', { name: '21' })).toBeTruthy();
    expect(studentsRequests().at(-1).params).toMatchObject({ page: 2, size: 20, search: 'An' });

    await user.selectOptions(dialog.getByLabelText('Lọc theo lớp'), classroom.id);
    expect(await dialog.findByText('Trang 1/3')).toBeTruthy();
    expect(studentsRequests().at(-1).params)
      .toEqual({ page: 1, size: 20, search: 'An', studentGroupId: classroom.id });
    expect(dialog.getByText('41 kết quả')).toBeTruthy();
    expect(dialog.queryByText('Học sinh cũ')).toBeNull();

    await user.click(dialog.getByRole('button', { name: 'Trang sau' }));
    await dialog.findByText('Trang 2/3');
    await user.type(dialog.getByRole('searchbox'), 'h');
    expect(await dialog.findByText('Trang 1/3')).toBeTruthy();
    expect(studentsRequests().at(-1).params)
      .toEqual({ page: 1, size: 20, search: 'Anh', studentGroupId: classroom.id });

    await user.click(dialog.getByRole('button', { name: 'Xuất Excel' }));
    expect(dialog.getByRole('button', { name: 'Đang xuất…' }).disabled).toBe(true);
    expect(dialog.getByText(/Xuất toàn trường.*mật khẩu mặc định/)).toBeTruthy();
    const request = requests(adapter, 'get').at(-1);
    expect(request.url).toBe('/school/school-a/export-student-accounts');
    expect(request.params).toBeUndefined();
    expect(request).toMatchObject({ responseType: 'blob', timeout: 120000 });
    resolveExport(file);
    await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith('blob:excel'));
    expect(createObjectURL).toHaveBeenCalledWith(file);
    expect(filenames).toEqual(['bao-cao.xlsx']);
    expect(document.querySelector('a[download]')).toBeNull();
  });

  it('xem điểm thi của trường, phân trang và về trang đầu khi lọc lớp hoặc ngày', async () => {
    const path = '/report/attempt/student';
    const attempt = {
      studentName: 'Nguyễn An', studentCode: 'HS01', className: classroom.name, examSetName: 'Toán',
      questionBankName: 'Đại số', startedAt: '2026-12-01T18:00:00Z', submittedAt: null,
    };
    const { user, adapter } = open('/truong-hoc?tab=truong', {
      'GET /zone': paged([zone]),
      'GET /school': paged([school], { size: 10 }),
      'GET /student-group/subjects': [{ ...classroom, subjects: [] }],
      'GET /attempt/a/review': { questions: [] },
      [`GET ${path}`]: ({ params }) => ({
        page: params.page, limit: 20, total: 21,
        summary: { totalAttempts: 21, averageScore: 4.125, highestScore: 8.5 },
        attempts: [
          { ...attempt, attemptId: 'a', status: 'SUBMITTED', score: 8.5, submittedAt: '2026-12-01T18:30:00Z' },
          { ...attempt, attemptId: 'b', status: 'EXPIRED', score: 0 },
          { ...attempt, attemptId: 'c', status: 'DOING', score: null },
        ],
      }),
    });
    const params = () => requests(adapter, 'get').filter(({ url }) => url === path).at(-1).params;
    const initial = { schoolId: school.id, page: 1, limit: 20 };
    await user.click(await screen.findByRole('button', { name: 'Điểm thi Trường Mẫu' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Điểm thi của Trường Mẫu' }));
    await dialog.findByText('Số lượt làm bài: 21 · Điểm trung bình: 4,13 · Điểm cao nhất: 8,5');
    expect(params()).toStrictEqual(initial);
    const submitted = within(dialog.getByRole('row', { name: /Đã nộp/ }));
    expect(submitted.getByText('8,5')).toBeTruthy();
    expect(submitted.getByText('02/12/2026 01:30')).toBeTruthy();
    expect(within(dialog.getByRole('row', { name: /Hết giờ/ })).getByText('0')).toBeTruthy();
    const doing = within(dialog.getByRole('row', { name: /Đang làm/ }));
    expect(doing.getByText('—')).toBeTruthy();
    expect(doing.getByText('02/12/2026 01:00')).toBeTruthy();

    await user.click(submitted.getByText('Xem bài'));
    const review = dialog.getByRole('dialog', { name: 'Bài làm của Nguyễn An' });
    await within(review).findByText('Đúng 0 · Sai 0 · Chưa trả lời 0');
    fireEvent(review, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog', { name: 'Bài làm của Nguyễn An' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Điểm thi của Trường Mẫu' })).toBeTruthy();

    const nextPage = async () => {
      await user.click(dialog.getByRole('button', { name: 'Trang sau' }));
      await dialog.findByText('Trang 2/2');
    };
    await nextPage();
    expect(params()).toStrictEqual({ ...initial, page: 2 });
    await user.selectOptions(dialog.getByLabelText('Lọc theo lớp'), classroom.id);
    await dialog.findByText('Trang 1/2');
    const filtered = { ...initial, groupId: classroom.id };
    expect(params()).toStrictEqual(filtered);

    await nextPage();
    const fromDate = '2026-12-01';
    const toDate = '2026-12-03';
    fireEvent.change(dialog.getByLabelText('Từ ngày'), { target: { value: fromDate } });
    await dialog.findByText('Trang 1/2');
    expect(params()).toStrictEqual({ ...filtered, fromDate });
    await nextPage();
    fireEvent.change(dialog.getByLabelText('Đến ngày'), { target: { value: toDate } });
    await dialog.findByText('Trang 1/2');
    expect(params()).toStrictEqual({ ...filtered, fromDate, toDate });
  });

  async function openHomeroom(routes) {
    const { user, adapter } = open('/truong-hoc?tab=truong', {
      'GET /zone': paged([zone]),
      'GET /school': paged([school], { size: 10 }),
      'GET /student-group/homeroom-teachers': [{ ...classroom, teachers: [account] }],
      ...routes,
    });
    await user.click(await screen.findByRole('button', { name: 'Chủ nhiệm Trường Mẫu' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Giáo viên chủ nhiệm của Trường Mẫu' }));
    await dialog.findByText(classroom.name);
    return { user, adapter, dialog };
  }

  it('lọc lớp, tìm giáo viên và thêm chủ nhiệm mà vẫn giữ giáo viên cũ', async () => {
    const teacher = { id: 'u2', userName: 'mai', fullName: null };
    let teachers = [account];
    let finish;
    const { user, adapter, dialog } = await openHomeroom({
      'GET /student-group/homeroom-teachers': () => [
        { ...classroom, teachers }, { id: 'class-b', code: 'B', name: 'Lớp B', teachers: [] },
      ],
      'GET /users': ({ params }) => ({
        items: params.search === 'mai' ? [teacher] : [account], total: 1, page: 1, size: 10,
      }),
      'POST /student-group/class-a/homeroom-teachers': () => new Promise((resolve) => {
        finish = () => {
          teachers = [account, teacher];
          resolve();
        };
      }),
    });
    const loads = () => requests(adapter, 'get').filter(({ url }) => url === '/student-group/homeroom-teachers');
    expect(loads()[0].params).toEqual({ schoolId: school.id });
    expect(dialog.getByText('Chưa có chủ nhiệm')).toBeTruthy();
    expect(dialog.getByText(account.userName)).toBeTruthy();
    await user.type(dialog.getByLabelText('Tìm lớp'), 'lớp a');
    expect(dialog.queryByText('Lớp B')).toBeNull();
    await user.click(dialog.getByLabelText('Thêm chủ nhiệm lớp Lớp A'));
    expect((await dialog.findByText('Đã là chủ nhiệm')).disabled).toBe(true);
    await user.type(dialog.getByLabelText('Tìm giáo viên'), 'mai');
    const choose = await dialog.findByLabelText('Chọn mai');
    expect(requests(adapter, 'get').at(-1)).toMatchObject({
      url: '/users', params: { page: 1, limit: 10, search: 'mai', userType: 'TEACHER' },
    });
    await user.click(choose);
    const [post] = requests(adapter, 'post');
    expect(post.url).toBe('/student-group/class-a/homeroom-teachers');
    expect(JSON.parse(post.data)).toEqual({ userId: teacher.id });
    expect(choose.disabled).toBe(true);
    expect(dialog.getByLabelText('Đóng').disabled).toBe(true);
    expect(dialog.getByLabelText('Gỡ Giáo viên mẫu khỏi lớp Lớp A').disabled).toBe(true);
    finish();
    await dialog.findByLabelText('Gỡ mai khỏi lớp Lớp A');
    expect(loads()).toHaveLength(2);
    expect(dialog.getByLabelText('Gỡ Giáo viên mẫu khỏi lớp Lớp A')).toBeTruthy();
    expect(dialog.queryByLabelText('Tìm giáo viên')).toBeNull();
    expect(dialog.getByLabelText('Tìm lớp').value).toBe('lớp a');
    expect(toast.success).toHaveBeenCalledWith('Thêm giáo viên chủ nhiệm thành công.');
  });

  it('chỉ gỡ chủ nhiệm khi xác nhận và tải lại lớp', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    let teachers = [account];
    const { user, adapter, dialog } = await openHomeroom({
      'GET /student-group/homeroom-teachers': () => [{ ...classroom, teachers }],
      'DELETE /student-group/class-a/homeroom-teachers/u1': () => { teachers = []; },
    });
    const remove = dialog.getByLabelText('Gỡ Giáo viên mẫu khỏi lớp Lớp A');
    await user.click(remove);
    expect(requests(adapter, 'delete')).toHaveLength(0);
    await user.click(remove);
    await dialog.findByText('Chưa có chủ nhiệm');
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(requests(adapter, 'delete').map(({ url }) => url)).toEqual(['/student-group/class-a/homeroom-teachers/u1']);
  });

  it('hiển thị lỗi thêm chủ nhiệm ngay trong lớp và cho phép thử lại', async () => {
    const { user, dialog } = await openHomeroom({
      'GET /users': { items: [{ id: 'u2', userName: 'mai' }], total: 1 },
      'POST /student-group/class-a/homeroom-teachers': (config) => {
        throw new AxiosError('404', 'ERR_BAD_REQUEST', config, undefined, {
          status: 404, data: { message: 'Không tìm thấy tài khoản giáo viên.' },
        });
      },
    });
    await user.click(dialog.getByLabelText('Thêm chủ nhiệm lớp Lớp A'));
    await user.click(await dialog.findByLabelText('Chọn mai'));
    expect((await dialog.findByRole('alert')).textContent).toBe('Không tìm thấy tài khoản giáo viên.');
    expect(dialog.getByLabelText('Chọn mai').disabled).toBe(false);
  });

  it('gửi toàn bộ môn, xác nhận khi đóng có thay đổi hoặc gỡ hết môn', async () => {
    const math = { id: 'math', name: 'Toán', code: 'T' };
    const english = { id: 'english', name: 'Tiếng Anh', code: 'A' };
    const row = { ...classroom, subjects: [math] };
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    let finishSave;
    const { user, adapter } = open('/truong-hoc?tab=truong', {
      'GET /zone': paged([zone]),
      'GET /school': paged([school], { size: 10 }),
      'GET /student-group/subjects': [row],
      'GET /subject': paged([math, english]),
      'PUT /student-group/class-a/subjects': ({ data }) => {
        const { subjectIds } = JSON.parse(data);
        return subjectIds.length ? { ...row, subjects: [math, english] }
          : new Promise((resolve) => { finishSave = () => resolve({ ...row, subjects: [] }); });
      },
    });

    await user.click(await screen.findByRole('button', { name: 'Lớp & môn Trường Mẫu' }));
    const dialog = within(screen.getByRole('dialog'));
    const edit = await dialog.findByRole('button', { name: 'Sửa môn lớp Lớp A' });
    await user.click(edit);
    await user.click(await dialog.findByRole('checkbox', { name: 'Tiếng Anh (A)' }));
    await user.click(dialog.getByRole('button', { name: 'Đóng' }));
    expect(confirm).toHaveBeenLastCalledWith(expect.stringContaining('thay đổi chưa lưu'));
    expect(dialog.getByRole('checkbox', { name: 'Tiếng Anh (A)' }).checked).toBe(true);
    await user.click(dialog.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(edit.disabled).toBe(false));
    expect(JSON.parse(requests(adapter, 'put')[0].data)).toEqual({ subjectIds: ['math', 'english'] });

    await user.click(edit);
    await user.click(dialog.getByRole('button', { name: 'Lưu' }));
    expect(requests(adapter, 'put')).toHaveLength(1);
    await user.click(edit);
    await user.click(dialog.getByRole('checkbox', { name: 'Toán (T)' }));
    await user.click(dialog.getByRole('checkbox', { name: 'Tiếng Anh (A)' }));
    await user.click(dialog.getByRole('button', { name: 'Lưu' }));
    expect(confirm).toHaveBeenLastCalledWith(expect.stringContaining('Gỡ tất cả môn'));
    expect(requests(adapter, 'put')).toHaveLength(1);

    confirm.mockReturnValue(true);
    await user.click(dialog.getByRole('button', { name: 'Lưu' }));
    expect(dialog.getByRole('button', { name: 'Đóng' }).disabled).toBe(true);
    expect(JSON.parse(requests(adapter, 'put')[1].data)).toEqual({ subjectIds: [] });
    finishSave();
    expect(await dialog.findByText('Chưa gắn môn – học sinh thấy tất cả môn')).toBeTruthy();
  });
});

const bank = { id: 'bank-a', title: 'Đề số 1', totalQuestions: 1 };
const examSet = { id: 'exam-a', name: 'Bộ đề A', status: 'published', questionBanks: [bank] };
const question = {
  id: 'question-a', difficulty: 'EASY', orderNo: 1,
  chain: [
    { id: 'question-a', contentType: 'TEXT', content: 'Câu hỏi gốc' },
    { id: 'question-img', contentType: 'IMAGE', content: 'uploads/hinh.png' },
  ],
  answers: [
    { id: 'answer-a', contentType: 'TEXT', content: 'Đáp án gốc', isCorrect: true, nextContent: 'answer-audio' },
    { id: 'answer-audio', contentType: 'AUDIO', content: 'uploads/am-thanh.mp3' },
  ],
};
const examDetailRoutes = {
  'GET /exam-set/exam-a': examSet,
  'GET /question-bank/bank-a/questions': { questions: [question] },
};

describe('quản lý đề thi', () => {
  afterEach(() => vi.restoreAllMocks());

  const year = { id: 'b8b41af9-7355-48cf-a540-3757eb83b648', code: '2026-2027', name: 'Năm 2026–2027', isCurrent: true };
  const assignedExam = { id: 'assigned', title: 'Đọc hiểu', schoolYearId: year.id };
  const missingExam = { id: 'missing', title: 'Đề thiếu trong danh sách', schoolYearId: year.id };
  const unassignedExam = { id: 'free', name: 'Đề ôn tập', schoolYearId: null };
  const assignedOther = { id: 'other', name: 'Đề nâng cao', schoolYearId: year.id };
  const gradeList = [
    { grade: { id: 'g1', name: 'Khối 1' }, subjects: [{ id: 's1', name: 'Tiếng Việt', examSets: [assignedExam] }] },
    { grade: { id: 'g2', name: 'Khối 2' }, subjects: [
      { id: 's2', name: 'Toán', examSets: [missingExam] },
      { id: 's3', name: 'Tiếng Việt', examSets: [assignedExam] },
    ] },
  ];
  const yearRoutes = {
    'GET /grade': paged(gradeList),
    'GET /exam-set': paged([assignedExam, unassignedExam, assignedOther]),
    'GET /school-year': paged([year]),
  };

  it('kết hợp tìm kiếm và niên khóa; đề thiếu trong danh sách được xem là chưa gán', async () => {
    const { user } = open('/de-thi', yearRoutes);
    const filter = screen.getByLabelText('Niên khóa', { exact: true });
    await screen.findByText('2 đề không nằm trong khối/môn nào');
    expect(within(filter).getByRole('option', { name: `${year.name} (hiện tại)` })).toBeTruthy();
    await user.selectOptions(filter, year.id);
    expect(screen.getByText('2 khối · 2 đề')).toBeTruthy();
    expect(screen.getAllByRole('link', { name: 'Xem Đọc hiểu' })).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Xem Đề nâng cao' })).toBeTruthy();
    expect(screen.queryByText('Toán')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Xem Đề ôn tập' })).toBeNull();

    await user.selectOptions(filter, 'none');
    expect(screen.queryByText(/^Khối 1$/)).toBeNull();
    expect(screen.getByText('1 khối · 1 đề')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Xem Đề thiếu trong danh sách' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Xem Đề ôn tập' })).toBeTruthy();
    await user.type(screen.getByRole('searchbox'), 'on tap');
    expect(screen.queryByText(/^Khối 2$/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Xem Đề ôn tập' })).toBeTruthy();
  });

  it('đồng bộ các dòng khi gán niên khóa, giữ nhóm đang mở và rollback khi PATCH lỗi', async () => {
    let finishPatch;
    let rejectPatch;
    const { user, adapter } = open('/de-thi', {
      ...yearRoutes,
      'PATCH /exam-set/assigned': () => new Promise((resolve, reject) => {
        finishPatch = resolve;
        rejectPatch = reject;
      }),
    });
    await screen.findByText('2 đề không nằm trong khối/môn nào');
    const grades = await Promise.all(['Khối 1', 'Khối 2'].map((name) => screen.findByText(name)));
    for (const grade of grades) await user.click(grade);
    const rows = screen.getAllByLabelText('Niên khóa của Đọc hiểu');
    await user.selectOptions(rows[0], '');
    expect(rows.map((row) => [row.value, row.disabled])).toEqual([['', true], ['', true]]);
    expect(JSON.parse(requests(adapter, 'patch')[0].data)).toEqual({ schoolYearId: null });
    finishPatch();
    await waitFor(() => expect(rows.map((row) => [row.value, row.disabled])).toEqual([['', false], ['', false]]));

    await user.selectOptions(rows[1], year.id);
    expect(rows.map((row) => [row.value, row.disabled])).toEqual([[year.id, true], [year.id, true]]);
    expect(JSON.parse(requests(adapter, 'patch')[1].data)).toEqual({ schoolYearId: year.id });
    rejectPatch(new Error('Không lưu được niên khóa'));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Không lưu được niên khóa'));
    expect(rows.map((row) => [row.value, row.disabled])).toEqual([['', false], ['', false]]);
    expect(grades.every((grade) => grade.closest('details').open)).toBe(true);
    expect(requests(adapter, 'get')).toHaveLength(3);
  });

  it('tạo niên khóa, hiện lỗi 409 và xác nhận số bộ đề bị gỡ trước khi xóa', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const added = { id: 'new-year', code: '2027-2028', name: 'Năm 2027–2028' };
    let years = [year];
    const { user, adapter } = open('/de-thi', {
      ...yearRoutes,
      'GET /school-year': () => paged(years),
      'GET /exam-set': () => paged([assignedExam, unassignedExam, assignedOther].map((exam) =>
        years.includes(year) ? exam : { ...exam, schoolYearId: null })),
      'POST /school-year': (config) => {
        if (years.includes(added)) throw new AxiosError('Trùng mã', 'ERR_BAD_REQUEST', config, undefined, {
          status: 409, config, data: { message: 'Mã niên khóa đã tồn tại' },
        });
        years = [added, ...years];
        return added;
      },
      [`DELETE /school-year/${year.id}`]: () => { years = [added]; },
    });
    await screen.findByText('2 đề không nằm trong khối/môn nào');
    await user.selectOptions(screen.getByLabelText('Niên khóa', { exact: true }), year.id);
    await user.click(screen.getByRole('button', { name: 'Niên khóa', exact: true }));
    const dialog = within(screen.getByRole('dialog', { name: 'Niên khóa' }));
    expect(dialog.queryByLabelText(/đặt.*hiện tại/i)).toBeNull();
    const form = async () => {
      await user.type(dialog.getByLabelText('Mã'), added.code);
      await user.type(dialog.getByLabelText('Tên'), added.name);
      await user.click(dialog.getByRole('button', { name: 'Thêm niên khóa' }));
    };
    await form();
    expect(await dialog.findByRole('heading', { name: added.name })).toBeTruthy();
    expect(JSON.parse(requests(adapter, 'post')[0].data)).toEqual({ code: added.code, name: added.name });
    await form();
    expect(await dialog.findByText('Mã niên khóa đã tồn tại')).toBeTruthy();

    const remove = dialog.getByRole('button', { name: `Xóa niên khóa ${year.name}` });
    await user.click(remove);
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('2 bộ đề sẽ chuyển sang trạng thái chưa gán niên khóa'));
    expect(requests(adapter, 'delete')).toHaveLength(0);
    confirm.mockReturnValue(true);
    await user.click(remove);
    await waitFor(() => expect(dialog.queryByRole('button', { name: `Xóa niên khóa ${year.name}` })).toBeNull());
    expect(requests(adapter, 'delete')[0].url).toBe(`/school-year/${year.id}`);
    await waitFor(() => expect(requests(adapter, 'get').filter(({ url }) => url === '/exam-set')).toHaveLength(2));
    await user.click(dialog.getByRole('button', { name: 'Đóng' }));
    const filter = screen.getByLabelText('Niên khóa', { exact: true });
    expect(filter.value).toBe('');
    await user.selectOptions(filter, 'none');
    expect(await screen.findAllByRole('link', { name: 'Xem Đọc hiểu' })).toHaveLength(2);
  });

  it('xuất Excel theo tất cả, UUID hoặc chưa gán và hiển thị lỗi JSON trong blob', async () => {
    const { createObjectURL } = mockDownload();
    const { user, adapter } = open('/de-thi', {
      ...yearRoutes,
      'GET /exam-set/export-excel': (config) => {
        if (config.params?.schoolYearId === 'none') throw new AxiosError('Lỗi xuất', 'ERR_BAD_REQUEST', config, undefined, {
          status: 400, config, data: new Blob([JSON.stringify({ message: 'Không có dữ liệu để xuất' })], {
            type: 'application/json',
          }),
        });
        return new Blob(['Excel']);
      },
    });
    await screen.findByText('2 đề không nằm trong khối/môn nào');
    await user.type(screen.getByRole('searchbox'), 'từ khóa');
    expect(screen.getByText('File Excel chỉ lọc theo niên khóa.')).toBeTruthy();
    const filter = screen.getByLabelText('Niên khóa', { exact: true });
    const exportButton = () => screen.getByRole('button', { name: 'Xuất Excel' });
    await user.click(exportButton());
    await waitFor(() => expect(createObjectURL).toHaveBeenCalledTimes(1));
    await user.selectOptions(filter, year.id);
    await user.click(exportButton());
    await waitFor(() => expect(createObjectURL).toHaveBeenCalledTimes(2));
    await user.selectOptions(filter, 'none');
    await user.click(exportButton());
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Không có dữ liệu để xuất');
    const exports = requests(adapter, 'get').filter(({ url }) => url === '/exam-set/export-excel');
    expect(exports.map(({ params }) => params)).toEqual([undefined, { schoolYearId: year.id }, { schoolYearId: 'none' }]);
    expect(exports.every(({ responseType, timeout }) => responseType === 'blob' && timeout === 120000)).toBe(true);
  });

  it('tìm theo tên đề hoặc môn không dấu và phân loại từ toàn bộ trang', async () => {
    const classifiedA = { id: 'exam-a', title: 'Đọc hiểu' };
    const classifiedB = { id: 'exam-b', title: 'Bài tập số học' };
    const other = { id: 'exam-c', name: 'Đề ôn tập', status: 'draft' };
    const { user, adapter } = open('/de-thi', {
      'GET /school-year': paged([]),
      'GET /grade': ({ params }) => params.page === 2
        ? paged([{ grade: { id: 'g2', name: 'Khối 2' }, subjects: [{ id: 's2', name: 'Toán', examSets: [classifiedB] }] }],
          { page: 2, total: 101 })
        : paged([{ grade: { id: 'g1', name: 'Khối 1' }, subjects: [{ id: 's1', name: 'Tiếng Việt', examSets: [classifiedA] }] }],
          { total: 101 }),
      'GET /exam-set': ({ params }) => params.page === 2
        ? paged([other], { page: 2, total: 101 })
        : paged([classifiedA, classifiedB], { total: 101 }),
    });
    expect(await screen.findByText('1 đề không nằm trong khối/môn nào')).toBeTruthy();
    const summary = screen.getByText('Chưa phân loại');
    await user.click(summary);
    const unclassified = within(summary.closest('details'));
    expect(unclassified.getByRole('link', { name: 'Xem Đề ôn tập' }).getAttribute('href')).toBe('/de-thi/exam-c');
    expect(unclassified.queryByRole('link', { name: 'Xem Bài tập số học' })).toBeNull();

    const search = screen.getByRole('searchbox');
    await user.type(search, 'tieng viet');
    expect(screen.getByRole('link', { name: 'Xem Đọc hiểu' })).toBeTruthy();
    await user.clear(search);
    await user.type(search, 'bai tap');
    expect(screen.getByRole('link', { name: 'Xem Bài tập số học' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Xem Đọc hiểu' })).toBeNull();
    expect(requests(adapter, 'get').find(({ url }) => url === '/grade').params.isGetAllDetail).toBe(true);
  });

  it('cập nhật độ khó ngay và rollback khi PATCH thất bại', async () => {
    let rejectPatch;
    const { user, adapter } = open('/de-thi/exam-a', {
      ...examDetailRoutes,
      'PATCH /question/question-a': () => new Promise((_, reject) => { rejectPatch = reject; }),
    });
    const hard = await screen.findByRole('button', { name: 'Khó' });
    const easy = screen.getByRole('button', { name: 'Dễ' });
    await user.click(hard);
    expect(hard.getAttribute('aria-pressed')).toBe('true');
    expect(JSON.parse(requests(adapter, 'patch')[0].data)).toEqual({ difficulty: 'HARD' });
    rejectPatch(new Error('Không thể cập nhật'));
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Không thể cập nhật');
    expect(easy.getAttribute('aria-pressed')).toBe('true');
  });

  it('giữ bản nháp khi lưu một phần thất bại, thử lại chỉ phần chưa lưu', async () => {
    let attempts = 0;
    const { user, adapter } = open('/de-thi/exam-a', {
      ...examDetailRoutes,
      'PATCH /question/question-a': undefined,
      'PATCH /answer/answer-a': () => {
        if (++attempts === 1) throw new Error('Lỗi lưu đáp án');
      },
    });

    await user.click(await screen.findByRole('button', { name: 'Sửa chữ' }));
    const questionText = screen.getByLabelText('Câu 1 · Phần 1');
    const answerText = screen.getByLabelText('Câu 1 · Đáp án A · Phần 1');
    await user.clear(answerText);
    await user.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Nội dung không được để trống hoặc chỉ chứa khoảng trắng.');
    expect(requests(adapter, 'patch')).toHaveLength(0);

    await user.clear(questionText);
    await user.type(questionText, 'Câu đã sửa');
    await user.type(answerText, 'Đáp án đã sửa');
    await user.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText('Lỗi lưu đáp án')).toBeTruthy();
    expect(answerText.value).toBe('Đáp án đã sửa');
    await user.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText('Câu đã sửa')).toBeTruthy();
    expect(screen.getByText('Đáp án đã sửa')).toBeTruthy();
    expect(requests(adapter, 'patch').map(({ url, data }) => [url, JSON.parse(data)])).toEqual([
      ['/question/question-a', { content: 'Câu đã sửa' }],
      ['/answer/answer-a', { content: 'Đáp án đã sửa' }],
      ['/answer/answer-a', { content: 'Đáp án đã sửa' }],
    ]);
  });

  it('hiện phần đã lưu sau khi huỷ, giữ nguyên nội dung ảnh và âm thanh', async () => {
    const { user } = open('/de-thi/exam-a', {
      ...examDetailRoutes,
      'PATCH /question/question-a': undefined,
      'PATCH /answer/answer-a': () => { throw new Error('Lỗi lưu đáp án'); },
    });
    const correct = await screen.findByRole('img', { name: 'Đáp án đúng' });
    const card = correct.closest('.question-card');
    const image = card.querySelector('img');
    expect(image.getAttribute('src')).toContain('/uploads/hinh.png');
    expect(card.querySelector('audio').getAttribute('src')).toContain('/uploads/am-thanh.mp3');
    fireEvent.error(image);
    expect(image.hidden).toBe(true);
    expect(image.getAttribute('src')).toContain('/uploads/hinh.png');
    await user.click(within(card).getByRole('button', { name: 'Sửa chữ' }));
    await user.type(within(card).getByLabelText('Câu 1 · Phần 1'), ' đã sửa');
    await user.type(within(card).getByLabelText('Câu 1 · Đáp án A · Phần 1'), ' chưa lưu');
    await user.click(within(card).getByRole('button', { name: 'Lưu' }));
    expect(await within(card).findByText('Lỗi lưu đáp án')).toBeTruthy();
    await user.click(within(card).getByRole('button', { name: 'Huỷ' }));
    expect(within(card).getByText('Câu hỏi gốc đã sửa')).toBeTruthy();
    expect(within(card).getByText('Đáp án gốc')).toBeTruthy();
  });

  it('xác nhận trước khi ghi đè và tải PDF bằng FormData với timeout 5 phút', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { user, adapter } = open('/de-thi/exam-a', {
      ...examDetailRoutes,
      'POST /question-bank/bank-a/import-pdf-replace': { questions: [{ id: 'new-question' }], totalQuestions: 1 },
    });
    const replace = await screen.findByRole('button', { name: 'Tải đề PDF (ghi đè)' });
    const file = new File(['%PDF'], 'de-thi.pdf', { type: 'application/pdf' });
    await user.click(replace);
    await user.upload(screen.getByLabelText('File đề PDF'), file);
    expect(confirm).toHaveBeenLastCalledWith(expect.stringContaining('GHI ĐÈ'));
    expect(requests(adapter, 'post')).toHaveLength(0);

    confirm.mockReturnValue(true);
    await user.click(replace);
    await user.upload(screen.getByLabelText('File đề PDF'), file);
    expect(await screen.findByText('Đã import 1 câu. Đề hiện có 1 câu.')).toBeTruthy();
    const [upload] = requests(adapter, 'post');
    expect(upload.url).toBe('/question-bank/bank-a/import-pdf-replace');
    expect(upload.timeout).toBe(300000);
    expect(upload.data.get('file')).toBe(file);
    await waitFor(() => expect(requests(adapter, 'get').filter(({ url }) => url === '/question-bank/bank-a/questions'))
      .toHaveLength(2));
  });

  it('xác nhận trước khi thêm câu vào đề có sẵn và trước khi xoá tài nguyên', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { user, adapter } = open('/de-thi/exam-a', {
      ...examDetailRoutes,
      'POST /question-bank/bank-a/import-pdf': { questions: [{ id: 'new-question' }], totalQuestions: 2 },
      'DELETE /question-bank/bank-a/resource': undefined,
    });
    const file = new File(['%PDF'], 'de-thi.pdf', { type: 'application/pdf' });
    const append = await screen.findByRole('button', { name: 'Tải đề PDF (thêm câu)' });
    await user.click(append);
    await user.upload(screen.getByLabelText('File đề PDF'), file);
    expect(confirm).toHaveBeenLastCalledWith(expect.stringContaining('THÊM VÀO'));
    expect(requests(adapter, 'post')).toHaveLength(0);

    const remove = screen.getByRole('button', { name: 'Xoá tài nguyên' });
    await user.click(remove);
    expect(confirm).toHaveBeenLastCalledWith(expect.stringContaining('Xoá TOÀN BỘ'));
    expect(requests(adapter, 'delete')).toHaveLength(0);

    confirm.mockReturnValue(true);
    await user.click(append);
    await user.upload(screen.getByLabelText('File đề PDF'), file);
    expect(await screen.findByText('Đã import 1 câu. Đề hiện có 2 câu.')).toBeTruthy();
    expect(requests(adapter, 'post')[0]).toMatchObject({ url: '/question-bank/bank-a/import-pdf', timeout: 300000 });
    await user.click(screen.getByRole('button', { name: 'Xoá tài nguyên' }));
    expect(await screen.findByText('Đã xoá tài nguyên đề thi.')).toBeTruthy();
    expect(requests(adapter, 'delete')[0].url).toBe('/question-bank/bank-a/resource');
  });
});

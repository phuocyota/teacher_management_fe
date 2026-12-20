import { useState } from 'react';
import { DataTable } from '../../components/DataTable';
import { Pagination } from '../../components/Pagination';
import { AsyncContent, Field, PageHeader, Panel, SearchInput, Tabs } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { resourceUrl } from '../../services/assetUrl';
import { downloadLogs } from '../../services/downloadLogs';
import { lectureHistory } from '../../services/lectureHistory';
import { HistoryDetails } from './HistoryDetails';
import { users } from '../../services/users';

const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh',
});
const timeFormat = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Ho_Chi_Minh',
});

function historyTime(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return '—';
  return <span className="whitespace-nowrap">{dateFormat.format(date)} {timeFormat.format(date)}</span>;
}

function downloadFile(path) {
  if (!path) return '—';
  const url = resourceUrl(path);
  return <span className="block max-w-64 truncate" title={path}>
    {url ? <a href={url} target="_blank" rel="noopener noreferrer" className="underline">{path}</a> : path}
  </span>;
}

const tabs = [['tai-xuong', 'Tải xuống'], ['tai-len', 'Tải lên & chỉnh sửa']];
const actions = {
  CREATE: 'Tạo mới', UPDATE: 'Chỉnh sửa', UPLOAD: 'Tải lên', DELETE: 'Xóa',
};
const timeColumn = { key: 'createdAt', label: 'Thời gian', render: (row) => historyTime(row.createdAt) };

function renderUser({ user }) {
  return <>
    {user?.fullName || user?.userName || '—'}
    {user?.fullName && user.userName && <small className="muted block">{user.userName}</small>}
  </>;
}

const downloadColumns = [
  timeColumn,
  { key: 'user', label: 'Người tải', render: renderUser },
  { key: 'code', label: 'Mã bài giảng', render: (row) => row.lecture?.code || '—' },
  { key: 'title', label: 'Tên bài giảng', render: (row) => row.lecture?.title || '—' },
  { key: 'type', label: 'Loại file' },
  { key: 'path', label: 'File', render: (row) => downloadFile(row.path) },
];

const historyColumns = [
  timeColumn,
  { key: 'user', label: 'Người thực hiện', render: renderUser },
  { key: 'lecture', label: 'Bài giảng', render: ({ lectureCode, lectureTitle }) => <>
    {lectureCode || '—'}
    <span className="block">{lectureTitle || '—'}</span>
  </> },
  { key: 'action', label: 'Thao tác', render: ({ action }) =>
    <span className="whitespace-nowrap rounded-full bg-sky-100 px-2 py-1 text-xs font-medium text-sky-900">
      {actions[action] || '—'}
    </span> },
  { key: 'changes', label: 'Chi tiết', render: (row) => <HistoryDetails changes={row.changes} /> },
];

function LogTable({ history, search, userId, action, revision }) {
  const [page, setPage] = useState(1);
  const service = history ? lectureHistory : downloadLogs;
  const logs = useAsync((signal) => service.list({
    page, size: 20, search: search || undefined, userId: userId || undefined,
    ...(action && { action }),
  }, signal), [page, history, search, userId, action, revision]);

  return <AsyncContent query={logs}>{(result) => <>
    <DataTable rows={result.data} columns={history ? historyColumns : downloadColumns}
      empty={history ? 'Không có lịch sử tải lên và chỉnh sửa.' : 'Không có lượt tải giáo án.'} />
    <Pagination page={result.page} size={result.size} total={result.total} onPage={setPage} />
  </>}</AsyncContent>;
}

function LogsTab({ history }) {
  const [keyword, setKeyword] = useState('');
  const [userId, setUserId] = useState('');
  const [action, setAction] = useState('');
  const [revision, setRevision] = useState(0);
  const search = useDebounce(keyword.trim(), 400);
  const accounts = useAsync((signal) => users.all(history ? {} : { userType: 'TEACHER' }, signal), [history]);

  return <Panel title={history ? 'Danh sách thao tác' : 'Danh sách lượt tải'}>
    <div className="toolbar">
      <SearchInput value={keyword} onChange={setKeyword}
        label={history ? 'Tìm bài giảng hoặc người thực hiện' : 'Tìm bài giảng hoặc người tải'} />
      <AsyncContent query={accounts}>{(rows) => <Field label={history ? 'Người thực hiện' : 'Giáo viên'}>
        <select value={userId} onChange={(event) => setUserId(event.target.value)}>
          <option value="">Tất cả</option>
          {rows.map((row) => <option key={row.id} value={row.id}>{row.fullName || row.userName}</option>)}
        </select>
      </Field>}</AsyncContent>
      {history && <Field label="Thao tác">
        <select value={action} onChange={(event) => setAction(event.target.value)}>
          <option value="">Tất cả</option>
          {Object.entries(actions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </Field>}
      <button type="button" onClick={() => setRevision((value) => value + 1)}>Làm mới</button>
    </div>
    <LogTable key={`${userId}:${action}:${search}`} history={history}
      search={search} userId={userId} action={action} revision={revision} />
  </Panel>;
}

export function DownloadLogsPage() {
  return <>
    <PageHeader title="Lịch sử giáo án" />
    <Tabs options={tabs} label="Lịch sử giáo án">{(tab) => <LogsTab key={tab} history={tab === 'tai-len'} />}</Tabs>
  </>;
}

import { useState } from 'react';
import { DataTable } from '../../components/DataTable';
import { renderUser, timeColumn } from '../../components/historyColumns';
import { Pagination } from '../../components/Pagination';
import { AsyncContent, Field, PageHeader, Panel, SearchInput } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { loginLogs } from '../../services/loginLogs';

const userTypes = {
  ADMIN: 'Quản trị viên',
  ADMIN_LONG_AN: 'Quản trị Long An',
  TEACHER: 'Giáo viên',
  STUDENT: 'Học sinh',
  KINH_DOANH: 'Kinh doanh',
};

const columns = [
  timeColumn,
  { key: 'user', label: 'Người dùng', render: renderUser },
  { key: 'userType', label: 'Loại tài khoản', render: ({ user }) => userTypes[user?.userType] || '—' },
  { key: 'ip', label: 'IP' },
];

function LoginLogTable({ search, fromDate, toDate, revision }) {
  const [page, setPage] = useState(1);
  const logs = useAsync((signal) => loginLogs.list({
    page, size: 20, ...(search && { search }), ...(fromDate && { fromDate }), ...(toDate && { toDate }),
  }, signal), [page, search, fromDate, toDate, revision]);

  return <AsyncContent query={logs}>{(result) => <>
    <DataTable rows={result.data} columns={columns} empty="Không có lịch sử đăng nhập." />
    <Pagination page={result.page} size={result.size} total={result.total} onPage={setPage} />
  </>}</AsyncContent>;
}

export function LoginLogsPage() {
  const [keyword, setKeyword] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [revision, setRevision] = useState(0);
  const search = useDebounce(keyword.trim(), 400);

  return <>
    <PageHeader title="Lịch sử đăng nhập" />
    <Panel title="Danh sách lượt đăng nhập">
      <div className="toolbar">
        <SearchInput value={keyword} onChange={setKeyword} label="Tìm tên đăng nhập, họ tên hoặc IP" />
        <Field label="Từ ngày">
          <input type="date" value={fromDate} max={toDate || undefined} onChange={(event) => setFromDate(event.target.value)} />
        </Field>
        <Field label="Đến ngày">
          <input type="date" value={toDate} min={fromDate || undefined} onChange={(event) => setToDate(event.target.value)} />
        </Field>
        <button type="button" onClick={() => setRevision((value) => value + 1)}>Làm mới</button>
      </div>
      <LoginLogTable key={`${search}:${fromDate}:${toDate}`} search={search} fromDate={fromDate} toDate={toDate}
        revision={revision} />
    </Panel>
  </>;
}

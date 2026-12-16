import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { DataTable } from '../../components/DataTable';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { AsyncContent, ErrorText, Field, SearchInput, Spinner } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { useMutation } from '../../hooks/useMutation';
import { exportStudentAccounts, schoolClasses, schoolStudents } from '../../services/schools';

const size = 20;

export function SchoolStudentsDialog({ school, onClose }) {
  const [page, setPage] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [studentGroupId, setStudentGroupId] = useState('');
  const search = useDebounce(keyword.trim(), 300);
  const searching = search !== keyword.trim();
  const classes = useAsync((signal) => schoolClasses(school.id, signal), [school.id]);
  const students = useAsync((signal) => schoolStudents(school.id, { page, size, search, studentGroupId }, signal),
    [school.id, page, search, studentGroupId], !searching);
  const download = useMutation();
  const lastPage = students.data ? Math.max(1, Math.ceil(students.data.total / size)) : page;

  useEffect(() => {
    if (page > lastPage) setPage(lastPage);
  }, [page, lastPage]);

  const columns = [
    { key: 'index', label: 'STT', render: (_, index) => (page - 1) * size + index + 1 },
    { key: 'fullName', label: 'Họ tên' },
    { key: 'className', label: 'Lớp' },
    { key: 'userName', label: 'Tài khoản' },
    { key: 'code', label: 'Mã học sinh' },
  ];

  return <Modal title={`Học sinh của ${school.name}`} size="large" onClose={onClose}>
    <div className="toolbar student-toolbar">
      <SearchInput value={keyword} label="Tìm theo tên, tài khoản hoặc mã" onChange={(value) => {
        setKeyword(value);
        setPage(1);
      }} />
      <Field label="Lọc theo lớp">
        <select value={studentGroupId} disabled={!classes.data} onChange={(event) => {
          setStudentGroupId(event.target.value);
          setPage(1);
        }}>
          <option value="">{classes.loading ? 'Đang tải lớp…' : 'Tất cả lớp'}</option>
          {classes.data?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </Field>
      <button type="button" disabled={download.busy} onClick={() =>
        download.run(() => exportStudentAccounts(school.id), undefined, '')}>
        <Download size={16} aria-hidden="true" /> {download.busy ? 'Đang xuất…' : 'Xuất Excel'}
      </button>
      <p className="muted export-note">Xuất toàn trường. File chứa tài khoản đăng nhập và cột mật khẩu mặc định.</p>
    </div>
    <ErrorText>{download.error}</ErrorText>
    {classes.error && <AsyncContent query={classes} />}
    {searching || page > lastPage ? <Spinner /> : <AsyncContent query={students}>{(result) => <>
      <DataTable rows={result.data} columns={columns} empty="Không tìm thấy học sinh." />
      <Pagination page={page} size={size} total={result.total} onPage={setPage} />
    </>}</AsyncContent>}
  </Modal>;
}

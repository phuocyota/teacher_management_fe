import { useState } from 'react';
import { DataTable } from '../../components/DataTable';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { AsyncContent, EmptyState, ErrorText, SearchInput, Spinner } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { useMutation } from '../../hooks/useMutation';
import { addHomeroomTeacher, homeroomTeachers, removeHomeroomTeacher } from '../../services/schools';
import { users } from '../../services/users';

const teacherName = (teacher) => teacher.fullName || teacher.userName;

function TeacherPicker({ row, busy, onChoose, onClose }) {
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const search = useDebounce(keyword.trim(), 300);
  const waiting = search !== keyword.trim();
  const teachers = useAsync((signal) => users.list({
    page, limit: 10, search: search || undefined, userType: 'TEACHER',
  }, signal), [page, search], !waiting);

  const columns = [
    { key: 'fullName', label: 'Giáo viên', render: teacherName },
    { key: 'userName', label: 'Tài khoản' },
    { key: 'actions', label: 'Thao tác', render: (teacher) => {
      const assigned = row.teachers.some(({ id }) => id === teacher.id);
      return <button type="button" disabled={busy || assigned} aria-label={`Chọn ${teacherName(teacher)}`}
        onClick={() => onChoose(teacher.id)}>{assigned ? 'Đã là chủ nhiệm' : 'Chọn'}</button>;
    } },
  ];

  return <fieldset className="school-subject-form" disabled={busy}>
    <div className="toolbar">
      <SearchInput label="Tìm giáo viên" value={keyword} onChange={(value) => {
        setKeyword(value);
        setPage(1);
      }} />
      <button type="button" disabled={busy} onClick={onClose}>Đóng</button>
    </div>
    {waiting ? <Spinner /> : <AsyncContent query={teachers}>{({ items, size, total }) => <>
      <DataTable rows={items} columns={columns} empty="Không tìm thấy giáo viên." />
      <Pagination page={page} size={size} total={total} onPage={setPage} />
    </>}</AsyncContent>}
  </fieldset>;
}

export function HomeroomTeachersDialog({ school, onClose }) {
  const classes = useAsync((signal) => homeroomTeachers(school.id, signal), [school.id]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [errorClass, setErrorClass] = useState(null);
  const mutation = useMutation();

  function refresh() {
    setEditing(null);
    classes.reload();
  }

  function add(row, userId) {
    setErrorClass(row.id);
    mutation.run(() => addHomeroomTeacher(row.id, userId), refresh, 'Thêm giáo viên chủ nhiệm thành công.');
  }

  function remove(row, teacher) {
    if (!window.confirm(`Gỡ ${teacherName(teacher)} khỏi lớp ${row.name}?`)) return;
    setErrorClass(row.id);
    mutation.run(() => removeHomeroomTeacher(row.id, teacher.id), refresh, 'Gỡ giáo viên chủ nhiệm thành công.');
  }

  return <Modal title={`Giáo viên chủ nhiệm của ${school.name}`} size="large" onClose={onClose} busy={mutation.busy}>
    <fieldset disabled={mutation.busy}>
      <SearchInput label="Tìm lớp" value={search} onChange={setSearch} />
    </fieldset>
    <AsyncContent query={classes}>{(rows) => {
      if (!rows.length) return <EmptyState>Trường này chưa có lớp.</EmptyState>;
      const keyword = search.trim().toLowerCase();
      const filtered = rows.filter((row) => row.name.toLowerCase().includes(keyword));
      if (!filtered.length) return <EmptyState>Không tìm thấy lớp.</EmptyState>;
      return <ul className="school-classes">{filtered.map((row) => <li key={row.id}>
        <div className="school-class-heading">
          <div>
            <h3>{row.name}</h3>
            {row.teachers.length ? <ul className="admin-chips">
              {row.teachers.map((teacher) => <li className="admin-chip" key={teacher.id}>
                <span>{teacherName(teacher)}<small className="muted block">{teacher.userName}</small></span>
                <button type="button" className="danger-quiet" disabled={mutation.busy}
                  aria-label={`Gỡ ${teacherName(teacher)} khỏi lớp ${row.name}`} onClick={() => remove(row, teacher)}>Gỡ</button>
              </li>)}
            </ul> : <p className="admin-chip warning">Chưa có chủ nhiệm</p>}
          </div>
          <button type="button" aria-label={`Thêm chủ nhiệm lớp ${row.name}`} aria-expanded={editing === row.id}
            disabled={mutation.busy || editing === row.id} onClick={() => {
              setErrorClass(null);
              setEditing(row.id);
            }}>Thêm chủ nhiệm</button>
        </div>
        {editing === row.id && <TeacherPicker row={row} busy={mutation.busy}
          onChoose={(userId) => add(row, userId)} onClose={() => setEditing(null)} />}
        <ErrorText>{errorClass === row.id && mutation.error}</ErrorText>
      </li>)}</ul>;
    }}</AsyncContent>
  </Modal>;
}

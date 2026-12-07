import { useState } from 'react';
import { rowActions } from '../../components/DataTable';
import { ConfirmDialog } from '../../components/Modal';
import { AsyncContent, displayDate, Panel } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { groups } from '../../services/groups';
import { userGroups } from '../../services/userGroups';
import { users } from '../../services/users';
import { UserFormModal } from './UserFormModal';
import { UserGroupsPanel } from './UserGroupsPanel';
import { DirectoryFilters, DirectoryTable, identityColumns, useUserDirectory } from './userDirectory';

const userColumns = [
  ...identityColumns,
  { key: 'email', label: 'Email' },
  { key: 'birthday', label: 'Ngày sinh', render: (row) => displayDate(row.birthday) },
  { key: 'gender', label: 'Giới tính', render: (row) => ({ MALE: 'Nam', FEMALE: 'Nữ' })[row.gender] ?? '—' },
  { key: 'address', label: 'Địa chỉ' },
  { key: 'phoneNumber', label: 'Số điện thoại' },
  { key: 'isDisabled', label: 'Ngưng dùng', render: (row) => row.isDisabled || row.status === 'INACTIVE' ? 'Có' : '—' },
  { key: 'activatedDate', label: 'Ngày kích hoạt', render: (row) => displayDate(row.activatedDate) },
  { key: 'expiredDate', label: 'Ngày hết hạn', render: (row) => displayDate(row.expiredDate) },
];

export function UsersTab() {
  const directory = useUserDirectory();
  const availableGroups = useAsync(groups.list);
  const [selected, setSelected] = useState(null);
  const [edit, setEdit] = useState(null);
  const [remove, setRemove] = useState(null);
  const assigned = useAsync((signal) => userGroups.forUser(selected.id, signal), [selected?.id], !!selected);
  const columns = [
    { key: 'index', label: 'STT', render: (_, index) => (directory.page - 1) * directory.limit + index + 1 },
    ...userColumns,
    rowActions([['Sửa', (row) => setEdit({ id: row.id })], ['Xóa', setRemove, true]]),
  ];

  function refresh() {
    directory.query.reload();
    availableGroups.reload();
    assigned.reload();
  }

  const selectedRow = directory.query.data?.items.find((row) => row.id === selected?.id) ?? selected;

  return <>
    <div className="panels account-panels">
      <Panel title="Danh sách tài khoản" actions={<div className="toolbar-actions">
        <button type="button" onClick={refresh}>Làm mới</button>
        <button type="button" className="primary" onClick={() => setEdit({})}>Thêm tài khoản</button>
      </div>}>
        <AsyncContent query={availableGroups}>{(data) => <DirectoryFilters directory={directory} groups={data} />}</AsyncContent>
        <DirectoryTable directory={directory} columns={columns} selectedId={selected?.id} onSelect={setSelected} />
      </Panel>
      <UserGroupsPanel key={selected?.id ?? 'none'} user={selectedRow} query={assigned} onChange={directory.query.reload} />
    </div>
    {edit && <UserFormModal id={edit.id} onClose={() => setEdit(null)} onSaved={() => {
      refresh();
      setEdit(null);
    }} />}
    {remove && <ConfirmDialog description={`Xóa tài khoản “${remove.fullName || remove.userName}”?`}
      action={() => users.remove(remove.id)} onClose={() => setRemove(null)} onSuccess={() => {
        if (remove.id === selected?.id) setSelected(null);
        directory.query.reload();
        setRemove(null);
      }} />}
  </>;
}

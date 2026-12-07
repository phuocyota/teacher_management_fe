import { useState } from 'react';
import { DataTable, rowActions } from '../../components/DataTable';
import { ConfirmDialog } from '../../components/Modal';
import { AsyncContent, EmptyState, matches, Panel, SearchInput } from '../../components/ui';
import { useDebounce } from '../../hooks/useDebounce';
import { userGroups } from '../../services/userGroups';
import { AssignGroupsModal } from './MembershipModals';
import { groupColumns, groupKeys } from './userDirectory';

export function UserGroupsPanel({ user, query, selectedId, onSelect, onChange }) {
  const [keyword, setKeyword] = useState('');
  const [open, setOpen] = useState(false);
  const [remove, setRemove] = useState(null);
  const search = useDebounce(keyword, 300);

  function finish(groupId) {
    setOpen(false);
    setRemove(null);
    query.reload();
    onChange(groupId);
  }

  return <Panel title={user ? `Nhóm của ${user.fullName || user.userName}` : 'Nhóm của tài khoản'}
    actions={<div className="toolbar-actions">
      <button type="button" disabled={!user} onClick={() => finish()}>Làm mới</button>
      <button type="button" className="primary" disabled={!user} onClick={() => setOpen(true)}>Gán nhóm</button>
    </div>}>
    {!user ? <EmptyState>Chọn một tài khoản để xem nhóm.</EmptyState> : <>
      <div className="toolbar"><SearchInput value={keyword} onChange={setKeyword} label="Tìm mã hoặc tên nhóm" /></div>
      <AsyncContent query={query}>{(rows) => <DataTable
        rows={rows.filter((row) => matches(row, search, groupKeys))}
        columns={[...groupColumns, rowActions([['Gỡ', setRemove, true]])]}
        selectedId={selectedId} onSelect={onSelect} />}</AsyncContent>
      {open && <AssignGroupsModal user={user} onClose={() => finish()} onSaved={() => finish()} />}
      {remove && <ConfirmDialog title="Gỡ khỏi nhóm"
        description={`Gỡ “${user.fullName || user.userName}” khỏi nhóm “${remove.name}”?`}
        action={() => userGroups.remove(remove.id, user.id)}
        onClose={() => setRemove(null)} onSuccess={() => finish(remove.id)} label="Gỡ khỏi nhóm" />}
    </>}
  </Panel>;
}

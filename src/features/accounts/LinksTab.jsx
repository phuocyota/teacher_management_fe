import { useState } from 'react';
import { DataTable, rowActions } from '../../components/DataTable';
import { ConfirmDialog } from '../../components/Modal';
import { AsyncContent, EmptyState, matches, Panel, SearchInput } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { userGroups } from '../../services/userGroups';
import { users } from '../../services/users';
import { AddMembersModal } from './MembershipModals';
import { UserGroupsPanel } from './UserGroupsPanel';
import { identityColumns, identityKeys } from './userDirectory';

function LinkedMembers({ group, query }) {
  const [keyword, setKeyword] = useState('');
  const search = useDebounce(keyword, 300);
  const [add, setAdd] = useState(false);
  const [remove, setRemove] = useState(null);

  return <Panel title={group ? `Tài khoản · ${group.name}` : 'Giáo viên và quản lý'}
    actions={<div className="toolbar-actions">
      <button type="button" disabled={!group} onClick={query.reload}>Làm mới</button>
      <button type="button" className="primary" disabled={!group} onClick={() => setAdd(true)}>Thêm thành viên</button>
    </div>}>
    {!group ? <EmptyState>Chọn nhóm của quản lý để xem tài khoản liên kết.</EmptyState> : <>
      <div className="toolbar"><SearchInput value={keyword} onChange={setKeyword} label="Tìm giáo viên hoặc quản lý" /></div>
      <AsyncContent query={query}>{(rows) => <DataTable rows={rows.filter((row) => matches(row, search, identityKeys))}
        columns={[...identityColumns, rowActions([['Gỡ', setRemove, true]])]} />}</AsyncContent>
      {add && <AddMembersModal group={group} onClose={() => setAdd(false)} onSaved={() => {
        query.reload();
        setAdd(false);
      }} />}
      {remove && <ConfirmDialog title="Gỡ khỏi nhóm"
        description={`Gỡ “${remove.fullName || remove.userName}” khỏi nhóm “${group.name}”?`}
        action={() => userGroups.remove(group.id, remove.id)} onClose={() => setRemove(null)} label="Gỡ khỏi nhóm"
        onSuccess={() => {
          query.reload();
          setRemove(null);
        }} />}
    </>}
  </Panel>;
}

export function LinksTab() {
  const [admin, setAdmin] = useState(null);
  const [group, setGroup] = useState(null);
  const [keyword, setKeyword] = useState('');
  const search = useDebounce(keyword, 300);
  const admins = useAsync((signal) => users.all({ userType: 'ADMIN' }, signal));
  const assigned = useAsync((signal) => userGroups.forUser(admin.id, signal), [admin?.id], !!admin);
  const groupIsMissing = assigned.data && !assigned.data.some((row) => row.id === group?.id);
  const activeGroup = groupIsMissing ? null : group;
  const linked = useAsync(async (signal) => {
    const rows = await users.all({ groupId: activeGroup.id }, signal);
    return rows.filter((row) => ['ADMIN', 'TEACHER'].includes(row.userType));
  }, [activeGroup?.id], !!activeGroup);

  return <div className="panels thirds">
    <Panel title="Quản lý" actions={<button type="button" onClick={admins.reload}>Làm mới</button>}>
      <div className="toolbar"><SearchInput value={keyword} onChange={setKeyword} label="Tìm quản lý" /></div>
      <AsyncContent query={admins}>{(rows) => <DataTable
        rows={rows.filter((row) => matches(row, search, identityKeys))} selectedId={admin?.id}
        onSelect={(row) => {
          if (row.id !== admin?.id) setGroup(null);
          setAdmin(row);
        }} columns={identityColumns} />}</AsyncContent>
    </Panel>
    <UserGroupsPanel key={admin?.id ?? 'none'} user={admin} query={assigned}
      selectedId={activeGroup?.id} onSelect={setGroup} onChange={(removedId) => {
        if (removedId && removedId === group?.id) setGroup(null);
        linked.reload();
      }} />
    <LinkedMembers key={activeGroup?.id ?? 'none'} group={activeGroup} query={linked} />
  </div>;
}

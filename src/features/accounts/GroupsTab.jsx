import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { DataTable, rowActions } from '../../components/DataTable';
import { ConfirmDialog, FormActions, Modal } from '../../components/Modal';
import { AsyncContent, EmptyState, ErrorText, Field, matches, Panel, SearchInput } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { useMutation } from '../../hooks/useMutation';
import { groups } from '../../services/groups';
import { userGroups } from '../../services/userGroups';
import { AddMembersModal } from './MembershipModals';
import { groupColumns, groupKeys, identityColumns, identityKeys } from './userDirectory';

function GroupFormModal({ row, onClose, onSaved }) {
  const mutation = useMutation();
  const { register, handleSubmit, formState: { errors } } = useForm({ defaultValues: { name: row.name ?? '' } });
  return <Modal title={row.id ? 'Sửa nhóm' : 'Thêm nhóm'} busy={mutation.busy} onClose={onClose}>
    <form onSubmit={handleSubmit(({ name }) => {
      const body = { name: name.trim() };
      return mutation.run(() => row.id ? groups.update(row.id, body) : groups.create(body), onSaved);
    })}>
      <Field label="Tên nhóm" error={errors.name?.message}>
        <input disabled={mutation.busy} {...register('name', { validate: (value) => !!value.trim() || 'Vui lòng nhập tên nhóm.' })} />
      </Field>
      <ErrorText>{mutation.error}</ErrorText>
      <FormActions busy={mutation.busy} onClose={onClose} label={row.id ? 'Lưu thay đổi' : 'Tạo nhóm'} />
    </form>
  </Modal>;
}

export function GroupsTab() {
  const directory = useAsync(groups.list);
  const [selected, setSelected] = useState(null);
  const [edit, setEdit] = useState(null);
  const [remove, setRemove] = useState(null);
  const [addMembers, setAddMembers] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [memberKeyword, setMemberKeyword] = useState('');
  const search = useDebounce(keyword, 300);
  const memberSearch = useDebounce(memberKeyword, 300);
  const members = useAsync((signal) => userGroups.members(selected.id, signal), [selected?.id], !!selected);
  const group = directory.data?.find((row) => row.id === selected?.id) ?? selected;

  return <>
    <div className="panels halves">
      <Panel title="Danh sách nhóm" actions={<div className="toolbar-actions">
        <button type="button" onClick={directory.reload}>Làm mới</button>
        <button type="button" className="primary" onClick={() => setEdit({})}>Thêm nhóm</button>
      </div>}>
        <div className="toolbar"><SearchInput value={keyword} onChange={setKeyword} label="Tìm mã hoặc tên nhóm" /></div>
        <AsyncContent query={directory}>{(rows) => <DataTable
          rows={rows.filter((row) => matches(row, search, groupKeys))} selectedId={group?.id}
          onSelect={(row) => {
            setSelected(row);
            setMemberKeyword('');
          }}
          columns={[...groupColumns, rowActions([['Sửa', setEdit], ['Xóa', (row) => setRemove({
            name: row.name, action: () => groups.remove(row.id), refresh: () => {
              if (row.id === group?.id) setSelected(null);
              directory.reload();
            },
          }), true]])]} />}</AsyncContent>
      </Panel>
      <Panel title={group ? `Thành viên · ${group.name}` : 'Thành viên'} actions={<div className="toolbar-actions">
        <button type="button" disabled={!group} onClick={members.reload}>Làm mới</button>
        <button type="button" className="primary" disabled={!group} onClick={() => setAddMembers(true)}>Thêm thành viên</button>
      </div>}>
        {!group ? <EmptyState>Chọn nhóm để xem thành viên.</EmptyState> : <>
          <div className="toolbar"><SearchInput value={memberKeyword} onChange={setMemberKeyword} label="Tìm thành viên" /></div>
          <AsyncContent query={members}>{(rows) => <DataTable
            rows={rows.filter((row) => matches(row, memberSearch, identityKeys))}
            columns={[...identityColumns, rowActions([['Gỡ', (row) => setRemove({
              name: row.fullName || row.userName, groupName: group.name,
              action: () => userGroups.removeMany(group.id, [row.id]), refresh: members.reload,
            }), true]])]} />}</AsyncContent>
        </>}
      </Panel>
    </div>
    {edit && <GroupFormModal row={edit} onClose={() => setEdit(null)} onSaved={() => {
      directory.reload();
      setEdit(null);
    }} />}
    {remove && <ConfirmDialog description={remove.groupName
      ? `Gỡ “${remove.name}” khỏi nhóm “${remove.groupName}”?` : `Xóa nhóm “${remove.name}”?`}
      label={remove.groupName ? 'Gỡ khỏi nhóm' : 'Xóa'} action={remove.action} onClose={() => setRemove(null)}
      onSuccess={() => {
        remove.refresh();
        setRemove(null);
      }} />}
    {addMembers && <AddMembersModal group={group} onClose={() => setAddMembers(false)} onSaved={() => {
      members.reload();
      setAddMembers(false);
    }} />}
  </>;
}

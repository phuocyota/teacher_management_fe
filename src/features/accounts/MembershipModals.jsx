import { useState } from 'react';
import { DataTable, selectionColumn } from '../../components/DataTable';
import { FormActions, Modal } from '../../components/Modal';
import { AsyncContent, ErrorText, matches, SearchInput } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { useMutation } from '../../hooks/useMutation';
import { errorMessage } from '../../services/api';
import { groups } from '../../services/groups';
import { userGroups } from '../../services/userGroups';
import { DirectoryFilters, DirectoryTable, groupColumns, groupKeys, identityColumns, toggleId, useUserDirectory } from './userDirectory';

function GroupChoices({ available, current, user, onClose, onSaved, mutation }) {
  const [baseline, setBaseline] = useState(() => current.map((group) => group.id));
  const [selected, setSelected] = useState(baseline);
  const [keyword, setKeyword] = useState('');
  const search = useDebounce(keyword, 300);
  const rows = [...new Map([...available, ...current].map((row) => [row.id, row])).values()];
  const added = selected.filter((id) => !baseline.includes(id));
  const removed = baseline.filter((id) => !selected.includes(id));

  async function apply() {
    // Ghi nhận từng thay đổi đã thành công để lần thử lại chỉ gửi các nhóm còn lỗi.
    const operations = [
      ...added.map((id) => ({ id, add: true, run: () => userGroups.add(id, [user.id]) })),
      ...removed.map((id) => ({ id, add: false, run: () => userGroups.remove(id, user.id) })),
    ];
    const results = await Promise.allSettled(operations.map((operation) => operation.run()));
    const confirmed = new Set(baseline);
    const failed = [];
    results.forEach((result, index) => {
      const { id, add } = operations[index];
      if (result.status === 'fulfilled') {
        if (add) confirmed.add(id);
        else confirmed.delete(id);
      } else {
        const group = rows.find((item) => item.id === id);
        failed.push(`${group?.name ?? id} — ${errorMessage(result.reason)}`);
      }
    });
    setBaseline([...confirmed]);
    if (failed.length) throw new Error(failed.join(' · '));
  }

  return <form onSubmit={(event) => {
    event.preventDefault();
    if (added.length || removed.length) mutation.run(apply, onSaved);
  }}>
    <div className="toolbar"><SearchInput value={keyword} onChange={setKeyword} label="Tìm mã hoặc tên nhóm" /></div>
    <DataTable rows={rows.filter((row) => matches(row, search, groupKeys))} columns={[
      selectionColumn(selected, (id) => setSelected((ids) => toggleId(ids, id)), () => mutation.busy),
      ...groupColumns,
    ]} />
    <ErrorText>{mutation.error}</ErrorText>
    <FormActions busy={mutation.busy} onClose={onClose} disabled={!added.length && !removed.length} />
  </form>;
}

export function AssignGroupsModal({ user, onClose, onSaved }) {
  const query = useAsync(async (signal) => {
    const [available, current] = await Promise.all([groups.list(signal), userGroups.forUser(user.id, signal)]);
    return { available, current };
  }, [user.id]);
  const mutation = useMutation();
  return <Modal title={`Nhóm của ${user.fullName || user.userName}`} onClose={onClose} busy={mutation.busy}>
    <AsyncContent query={query}>{(data) => <GroupChoices {...data} user={user} onClose={onClose}
      onSaved={onSaved} mutation={mutation} />}</AsyncContent>
  </Modal>;
}

export function AddMembersModal({ group, onClose, onSaved }) {
  const directory = useUserDirectory({ excludeGroupId: group.id, delay: 300 });
  const [selected, setSelected] = useState([]);
  const mutation = useMutation();

  return <Modal title={`Thêm thành viên vào ${group.name}`} onClose={onClose} busy={mutation.busy}>
    <form onSubmit={(event) => {
      event.preventDefault();
      if (selected.length) mutation.run(() => userGroups.add(group.id, selected), onSaved, 'Đã thêm thành viên.');
    }}>
      <DirectoryFilters directory={directory} />
      <DirectoryTable directory={directory} columns={[
        selectionColumn(selected, (id) => setSelected((ids) => toggleId(ids, id)), () => mutation.busy),
        ...identityColumns,
      ]} />
      <p className="selection-count">Đã chọn {selected.length} tài khoản</p>
      <ErrorText>{mutation.error}</ErrorText>
      <FormActions busy={mutation.busy} onClose={onClose} label="Thêm thành viên" disabled={!selected.length} />
    </form>
  </Modal>;
}

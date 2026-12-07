import { useEffect, useState } from 'react';
import { DataTable } from '../../components/DataTable';
import { Pagination } from '../../components/Pagination';
import { AsyncContent, Field, SearchInput } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { users } from '../../services/users';

export const identityColumns = [
  { key: 'id', label: 'Mã tài khoản' },
  { key: 'userName', label: 'Tài khoản' },
  { key: 'fullName', label: 'Họ và tên' },
];
export const groupColumns = [{ key: 'code', label: 'Mã nhóm' }, { key: 'name', label: 'Tên nhóm' }];
export const identityKeys = ['id', 'userName', 'fullName', 'email'];
export const groupKeys = ['code', 'name'];

export function toggleId(ids, id) {
  return ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id];
}

export function useUserDirectory({ excludeGroupId, delay = 400 } = {}) {
  const [keyword, setKeyword] = useState('');
  const [groupId, setGroupId] = useState('');
  const [limit, setLimit] = useState(20);
  const [requestedPage, setRequestedPage] = useState({ number: 1, search: '', groupId: '', limit: 20 });
  const search = useDebounce(keyword.trim(), delay);
  const page = requestedPage.search === search && requestedPage.groupId === groupId && requestedPage.limit === limit
    ? requestedPage.number : 1;
  const query = useAsync((signal) => users.list({
    page, limit, search: search || undefined, groupId: groupId || undefined, excludeGroupId,
  }, signal), [page, limit, search, groupId, excludeGroupId]);
  const lastPage = query.data ? Math.max(1, Math.ceil(query.data.total / query.data.size)) : page;

  function goto(number) {
    setRequestedPage({ number, search, groupId, limit });
  }

  useEffect(() => {
    if (page > lastPage) setRequestedPage({ number: lastPage, search, groupId, limit });
  }, [page, lastPage, search, groupId, limit]);

  return {
    query, page, limit, keyword, groupId, goto,
    search: (value) => {
      if (value.trim() !== keyword.trim()) setRequestedPage({ number: 1, search, groupId, limit });
      setKeyword(value);
    },
    filter: (id) => {
      setRequestedPage({ number: 1, search, groupId: id, limit });
      setGroupId(id);
    },
    resize: (size) => {
      setRequestedPage({ number: 1, search, groupId, limit: size });
      setLimit(size);
    },
  };
}

export function DirectoryFilters({ directory, groups }) {
  return <div className="toolbar">
    {groups && <Field label="Nhóm">
      <select value={directory.groupId} onChange={(event) => directory.filter(event.target.value)}>
        <option value="">Tất cả nhóm</option>
        {groups.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
      </select>
    </Field>}
    <SearchInput value={directory.keyword} onChange={directory.search} label="Tìm tài khoản, tên hoặc email" />
  </div>;
}

export function DirectoryTable({ directory, columns, selectedId, onSelect }) {
  return <AsyncContent query={directory.query}>{(page) => <>
    <DataTable rows={page.items} columns={columns} selectedId={selectedId} onSelect={onSelect} />
    <Pagination page={directory.page} size={page.size} total={page.total}
      onPage={directory.goto} onSize={directory.resize} />
  </>}</AsyncContent>;
}

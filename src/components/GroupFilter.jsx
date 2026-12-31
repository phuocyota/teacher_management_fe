import { useAsync } from '../hooks/useAsync';
import { groups } from '../services/groups';
import { Field } from './ui';

export function GroupFilter({ value, onChange }) {
  const query = useAsync(groups.list);
  return <Field label="Nhóm">
    <select value={value} disabled={query.loading} onChange={(event) => onChange(event.target.value)}>
      <option value="">Tất cả</option>
      {(query.data ?? []).map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
    </select>
  </Field>;
}

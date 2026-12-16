import { EmptyState } from './ui';

export function DataTable({ rows = [], columns, selectedId, onSelect, empty }) {
  if (!rows.length) return <EmptyState>{empty}</EmptyState>;
  return <div className="table-scroll">
    <table>
      <thead><tr>{columns.map(({ key, label }) => <th key={key} scope="col">{label}</th>)}</tr></thead>
      <tbody>{rows.map((row, index) => (
        <tr key={row.id} className={selectedId === row.id ? 'selected' : undefined}
          data-selectable={Boolean(onSelect)} onClick={(event) => {
            if (onSelect && !event.target.closest('button, a, input, label')) onSelect(row);
          }}>
          {columns.map(({ key, render }, columnIndex) => {
            const content = render ? render(row, index) : (row[key] === '' ? '—' : row[key] ?? '—');
            return <td key={key}>{onSelect && columnIndex === 0
              ? <button type="button" className="row-button" aria-pressed={selectedId === row.id}
                onClick={() => onSelect(row)}>{content}</button>
              : content}</td>;
          })}
        </tr>
      ))}</tbody>
    </table>
  </div>;
}

export function rowActions(entries) {
  return {
    key: 'actions',
    label: 'Thao tác',
    render: (row) => <div className="row-actions">{entries.map(([label, onClick, danger, disabled]) => (
      <button type="button" className={danger ? 'danger-quiet' : 'quiet'}
        key={label} disabled={disabled} aria-label={`${label} ${row.title || row.name || row.fullName || row.userName || row.id}`}
        onClick={() => onClick(row)}>{label}</button>
    ))}</div>,
  };
}

export function selectionColumn(selected, onToggle, disabled = () => false) {
  return {
    key: 'selection',
    label: 'Chọn',
    render: (row) => <input type="checkbox" aria-label={`Chọn ${row.title || row.name || row.userName || row.id}`}
      checked={selected.includes(row.id)} disabled={disabled(row)} onChange={() => onToggle(row.id)} />,
  };
}

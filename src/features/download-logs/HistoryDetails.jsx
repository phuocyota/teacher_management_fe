import { resourceUrl } from '../../services/assetUrl';

const labels = { code: 'Mã', title: 'Tên bài', note: 'Ghi chú', orderColumn: 'STT', avatar: 'Ảnh đại diện' };
const verbs = { ADD: 'Thêm', REPLACE: 'Thay', REMOVE: 'Gỡ' };

function fileName(path, link = false) {
  if (!path) return '—';
  const name = path.split(/[?#]/, 1)[0].split(/[/\\]/).pop() || path;
  const url = link && resourceUrl(path);
  return url
    ? <a href={url} title={path} target="_blank" rel="noopener noreferrer" className="underline">{name}</a>
    : <span title={path}>{name}</span>;
}

function fieldValue(field, value, link) {
  if (field === 'avatar') return fileName(value, link);
  return String(value ?? '').trim() || '—';
}

export function HistoryDetails({ changes }) {
  const fields = Object.entries(changes?.fields ?? {});
  const resources = changes?.resources ?? [];
  if (!fields.length && !resources.length) return '—';

  return <div className="min-w-48 wrap-anywhere">
    {fields.map(([field, { from, to }]) => <div key={field}>
      {labels[field] || field}: {fieldValue(field, from)} → {fieldValue(field, to, true)}
    </div>)}
    {resources.map(({ change, type, source, from, to }, index) => <div key={index}>
      <span title={source}>{verbs[change]} {type}</span>:{' '}
      {change !== 'ADD' && fileName(from)}
      {change === 'REPLACE' && ' → '}
      {change !== 'REMOVE' && fileName(to, true)}
    </div>)}
  </div>;
}

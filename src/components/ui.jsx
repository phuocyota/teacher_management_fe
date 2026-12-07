import { LoaderCircle, Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { errorMessage } from '../services/api';

export function PageHeader({ title, children }) {
  return <header className="page-heading"><h1>{title}</h1>{children}</header>;
}

export function Panel({ title, actions, children }) {
  return <section className="panel">
    <div className="panel-heading"><h2>{title}</h2>{actions}</div>
    {children}
  </section>;
}

export function SearchInput({ value, onChange, label = 'Tìm kiếm' }) {
  return <label className="search"><Search size={16} aria-hidden="true" />
    <input type="search" aria-label={label} placeholder={label} value={value}
      onChange={(event) => onChange(event.target.value)} />
  </label>;
}

export function EmptyState({ children = 'Không có dữ liệu.' }) {
  return <p className="empty">{children}</p>;
}

export function Spinner() {
  return <p className="empty inline-status" role="status"><LoaderCircle className="spin" size={17} /> Đang tải…</p>;
}

export function ErrorText({ children }) {
  return children ? <p className="error" role="alert">{children}</p> : null;
}

export function AsyncContent({ query, children }) {
  if (query.loading) return <Spinner />;
  if (query.error) return <div className="load-error">
    <ErrorText>{errorMessage(query.error)}</ErrorText>
    <button type="button" onClick={query.reload}>Thử lại</button>
  </div>;
  return children(query.data);
}

export function Field({ label, children, error, wide = false }) {
  return <label className={wide ? 'field wide' : 'field'}>
    <span>{label}</span>
    {children}
    {error && <span className="field-error" role="alert">{error}</span>}
  </label>;
}

export function Tabs({ options, label, children }) {
  const [params, setParams] = useSearchParams();
  const active = options.find(([value]) => value === params.get('tab'))?.[0] ?? options[0][0];
  return <>
    <nav className="tabs" aria-label={label}>
      {options.map(([value, name]) => (
        <button key={value} type="button" aria-current={value === active ? 'page' : undefined}
          onClick={() => setParams({ tab: value })}>{name}</button>
      ))}
    </nav>
    <div key={active}>{children(active)}</div>
  </>;
}

export function matches(item, term, keys) {
  const search = term.trim().toLocaleLowerCase('vi');
  return keys.some((key) => String(item[key] ?? '').toLocaleLowerCase('vi').includes(search));
}

export function displayDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}

const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh',
});
const timeFormat = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Ho_Chi_Minh',
});

export function historyTime(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return '—';
  return <span className="whitespace-nowrap">{dateFormat.format(date)} {timeFormat.format(date)}</span>;
}

export const timeColumn = { key: 'createdAt', label: 'Thời gian', render: (row) => historyTime(row.createdAt) };

export function renderUser({ user }) {
  return <>
    {user?.fullName || user?.userName || '—'}
    {user?.fullName && user.userName && <small className="muted block">{user.userName}</small>}
  </>;
}

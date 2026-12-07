import { useSession } from '../../app/session';
import { AsyncContent, displayDate, PageHeader, Panel } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { users } from '../../services/users';

export function MyAccountPage() {
  const { userId } = useSession();
  const profile = useAsync((signal) => users.get(userId, signal), [userId]);
  return <>
    <PageHeader title="Tài khoản của tôi" />
    <Panel title="Thông tin tài khoản">
      <AsyncContent query={profile}>{(user) => <dl className="details">
        {[
          ['Mã tài khoản', user.id], ['Tài khoản', user.userName],
          ['Họ và tên', user.fullName], ['Email', user.email],
          ['Loại tài khoản', user.userType === 'ADMIN_LONG_AN' ? 'Quản trị Long An' : 'Quản trị viên'],
          ['Ngày kích hoạt', displayDate(user.activatedDate)],
          ['Ngày hết hạn', displayDate(user.expiredDate)],
        ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}
      </dl>}</AsyncContent>
    </Panel>
  </>;
}

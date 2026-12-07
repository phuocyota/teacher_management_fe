import { PageHeader, Tabs } from '../../components/ui';
import { GroupsTab } from './GroupsTab';
import { LinksTab } from './LinksTab';
import { UsersTab } from './UsersTab';

const tabs = [['tai-khoan', 'Tài khoản'], ['nhom', 'Nhóm'], ['lien-ket', 'Liên kết']];
const views = { 'tai-khoan': UsersTab, nhom: GroupsTab, 'lien-ket': LinksTab };

export function AccountsPage() {
  return <>
    <PageHeader title="Quản lý tài khoản" />
    <Tabs options={tabs} label="Mục quản lý tài khoản">{(tab) => {
      const View = views[tab];
      return <View />;
    }}</Tabs>
  </>;
}

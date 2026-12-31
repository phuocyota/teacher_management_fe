import { BookOpen, ClipboardList, Download, FileCheck, Files, History, House, LogOut, Menu, School, Send, UserRound, Users } from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { authSession } from '../services/authSession';
import { useSession } from './session';

const menu = [
  ['/gioi-thieu', 'Giới thiệu', House],
  ['/tai-khoan', 'Tài khoản của tôi', UserRound],
  ['/giao-an', 'Giáo án', BookOpen],
  ['/bai-giang', 'Bài giảng', Files],
  ['/lich-su-tai', 'Lịch sử giáo án', Download],
  ['/quan-ly-tai-khoan', 'Quản lý tài khoản', Users],
  ['/lich-su-dang-nhap', 'Lịch sử đăng nhập', History],
  ['/truong-hoc', 'Trường học', School],
  ['/de-thi', 'Đề thi', ClipboardList],
  ['/bai-thi', 'Quản lý bài thi', FileCheck],
  ['/giao-bai', 'Giao bài', Send],
];

export function AdminLayout() {
  const session = useSession();
  const [open, setOpen] = useState(false);

  return <div className="shell">
    <aside id="sidebar" className={open ? 'sidebar open' : 'sidebar'}>
      <NavLink className="brand" to="/gioi-thieu" onClick={() => setOpen(false)}>
        <img src="/media/logo_ichi.png" alt="" />
        <span>ICHI Skill <small>Quản trị hệ thống</small></span>
      </NavLink>
      <nav aria-label="Điều hướng chính">
        {menu.map(([to, label, Icon]) => <NavLink key={to} to={to} onClick={() => setOpen(false)}>
          <Icon size={19} aria-hidden="true" /> {label}
        </NavLink>)}
      </nav>
      <div className="sidebar-footer">
        <button type="button" onClick={authSession.clear}><LogOut size={18} /> Đăng xuất</button>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <button type="button" className="icon-button mobile-menu" aria-label="Menu" aria-expanded={open}
          aria-controls="sidebar" onClick={() => setOpen(!open)}><Menu size={22} /></button>
        <span>ICHI Skill Admin</span>
        <span className="role"><UserRound size={15} /> {session?.userType === 'ADMIN_LONG_AN' ? 'Quản trị Long An' : 'Quản trị viên'}</span>
      </header>
      <main className="main"><Outlet /></main>
    </div>
  </div>;
}

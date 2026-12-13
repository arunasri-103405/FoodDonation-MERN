import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Sprout, LayoutDashboard, Search, PlusCircle, ClipboardList, Inbox, LogOut, Menu, X, Leaf } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useState } from 'react';
export default function Shell() {
  const { user, logout } = useAuth(); const navigate = useNavigate(); const [open, setOpen] = useState(false);
  const links = [{to:'/',label:'Overview',icon:LayoutDashboard},{to:'/discover',label:'Discover food',icon:Search},
    ...(user?.role === 'donor' ? [{to:'/donations/new',label:'Add donation',icon:PlusCircle},{to:'/requests',label:'Requests',icon:Inbox}] : [{to:'/my-requests',label:'My requests',icon:ClipboardList}])];
  const leave = () => { logout(); navigate('/login'); };
  return <div className="app-shell">
    <aside className={`sidebar ${open?'sidebar-open':''}`}>
      <div className="brand"><span className="brand-icon"><Sprout size={22}/></span><span>food<span className="brand-light">donation</span><small>SHARE MORE. WASTE LESS.</small></span><button className="mobile-close" onClick={()=>setOpen(false)}><X/></button></div>
      <div className="side-label">WORKSPACE</div>
      <nav>{links.map(({to,label,icon:Icon})=><NavLink key={to} to={to} end={to==='/'} onClick={()=>setOpen(false)} className={({isActive})=>`nav-link ${isActive?'active':''}`}><Icon size={18}/>{label}</NavLink>)}</nav>
      <div className="sidebar-bottom"><div className="impact-mini"><Leaf size={18}/><div><b>Small acts, big impact</b><span>Every meal matters.</span></div></div><button className="nav-link logout" onClick={leave}><LogOut size={18}/>Sign out</button></div>
    </aside>
    {open && <div className="scrim" onClick={()=>setOpen(false)}/>}
    <main className="main-area"><header className="topbar"><button className="menu-toggle" onClick={()=>setOpen(true)}><Menu/></button><div className="breadcrumb">Community <span>/</span> Workspace</div><div className="user-chip"><div className="avatar">{user?.name?.[0]?.toUpperCase()}</div><div><b>{user?.name}</b><span>{user?.role==='donor'?'Food donor':'Food recipient'}</span></div></div></header><div className="page-content"><Outlet/></div></main>
  </div>;
}

import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { House, UtensilsCrossed, Sparkles, Gift, User, Leaf } from 'lucide-react';
import { useSite } from '../context/SiteContext';
import './AppLayout.css';

// Five places, always at the bottom: Home, Plan, the AI day planner in the middle, Referral, Account.
// Calendar, Plans, Wallet, Help and the legal pages are reached from Home and Account.
const TABS = [
  { to: '/', label: 'Home', Icon: House, end: true },
  { to: '/planner', label: 'Plan', Icon: UtensilsCrossed },
  { to: '/ai', label: 'AI plan', Icon: Sparkles, centre: true },
  { to: '/wallet', label: 'Referral', Icon: Gift },
  { to: '/account', label: 'Account', Icon: User }
];

export default function AppLayout() {
  const site = useSite();
  const { pathname } = useLocation();
  // A page you open always starts at the top, not where the last page was scrolled to
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="shell">
      <div className="side-brand" aria-hidden="true"><span className="brand-mark"><Leaf size={18} /></span><span>{site.appName}</span></div>
      <main className="shell-main"><Outlet /></main>
      <nav className="tabbar" aria-label="Main">
        {TABS.map(({ to, label, Icon, end, centre }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `tab${centre ? ' centre' : ''}${isActive ? ' active' : ''}`}>
            <span className="tab-ico"><Icon size={centre ? 24 : 21} strokeWidth={2.2} aria-hidden="true" /></span>
            <span className="tab-label">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

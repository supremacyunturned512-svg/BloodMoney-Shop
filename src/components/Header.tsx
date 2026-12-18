import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  Copy,
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptText,
  Shield,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import Logo from './Logo';
import LogoutModal from './LogoutModal';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useSite } from '../context/SiteContext';
import { useToast } from '../context/ToastContext';
import { initials, roleLabel } from '../lib/format';

const NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/shop', label: 'Shop' },
  { to: '/about', label: 'About' },
  { to: '/staff', label: 'Staff' },
  { to: '/rules', label: 'Rules' },
  { to: '/getting-started', label: 'Guide' },
];

export default function Header() {
  const { user, logout } = useAuth();
  const { count, openCart } = useCart();
  const { config } = useSite();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [copied, setCopied] = useState<'ip' | 'port' | null>(null);
  const accountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!accountOpen) return;
    const onDown = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) setAccountOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAccountOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [accountOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const copy = async (value: string, field: 'ip' | 'port') => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard API can be blocked; show feedback only if it works.
      toast.error('Could not copy automatically. Select and copy the text instead.');
      return;
    }
    setCopied(field);
    toast.info(`${field === 'ip' ? 'IP address' : 'Port'} copied.`);
    window.setTimeout(() => setCopied((current) => (current === field ? null : current)), 1800);
  };

  const requestLogout = () => {
    setAccountOpen(false);
    setMobileOpen(false);
    setLogoutOpen(true);
  };

  const confirmLogout = async () => {
    setLoggingOut(true);
    navigate('/', { replace: true });
    try {
      await logout();
      toast.success('You have been logged out.');
      setLogoutOpen(false);
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <>
      <div className="topbar">
        <div className="container topbar-inner">
          <span className="topbar-status">
            <span className="status-dot" aria-hidden="true" />
            {config.status}
          </span>
          <span className="topbar-server">
            <span className="topbar-label">Server</span>
            <button type="button" className="chip-btn" onClick={() => copy(config.serverIp, 'ip')} title="Copy server IP">
              <span className="chip-key">IP</span>
              <span className="chip-val">{config.serverIp}</span>
              {copied === 'ip' ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
              <span className="sr-only">Copy server IP</span>
            </button>
            <button type="button" className="chip-btn" onClick={() => copy(config.serverPort, 'port')} title="Copy server port">
              <span className="chip-key">Port</span>
              <span className="chip-val">{config.serverPort}</span>
              {copied === 'port' ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
              <span className="sr-only">Copy server port</span>
            </button>
          </span>
          <a className="topbar-discord" href={config.discordUrl} target="_blank" rel="noopener noreferrer">
            Join the Discord
          </a>
        </div>
      </div>

      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand" aria-label="BloodMoney RP home">
            <Logo />
          </Link>

          <nav className="desktop-nav" aria-label="Main navigation">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="header-actions">
            <button type="button" className="icon-btn cart-btn" onClick={openCart} aria-label={`Open cart, ${count} items`}>
              <ShoppingBag size={19} aria-hidden="true" />
              {count > 0 && (
                <span className="cart-count" key={count}>
                  {count}
                </span>
              )}
            </button>

            {user ? (
              <div className="account-menu" ref={accountRef}>
                <button
                  type="button"
                  className="account-trigger"
                  onClick={() => setAccountOpen((open) => !open)}
                  aria-haspopup="menu"
                  aria-expanded={accountOpen}
                >
                  <span className="avatar avatar-sm">{initials(user.username)}</span>
                  <span className="account-trigger-name">{user.username}</span>
                  <ChevronDown size={15} aria-hidden="true" className={accountOpen ? 'chevron-up' : ''} />
                </button>
                {accountOpen && (
                  <div className="account-dropdown" role="menu">
                    <div className="account-dropdown-head">
                      <span className="account-dropdown-name">{user.username}</span>
                      <span className="account-dropdown-meta">
                        {roleLabel(user.role)} · {user.email}
                      </span>
                    </div>
                    <Link to="/account" role="menuitem" className="dropdown-item">
                      <UserIcon size={16} aria-hidden="true" /> Account
                    </Link>
                    <Link to="/account?tab=orders" role="menuitem" className="dropdown-item">
                      <ReceiptText size={16} aria-hidden="true" /> My orders
                    </Link>
                    {user.role >= 2 && (
                      <Link to="/admin" role="menuitem" className="dropdown-item">
                        <Shield size={16} aria-hidden="true" /> Admin panel
                      </Link>
                    )}
                    <div className="dropdown-sep" />
                    <button type="button" role="menuitem" className="dropdown-item dropdown-danger" onClick={requestLogout}>
                      <LogOut size={16} aria-hidden="true" /> Log out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/login" className="btn btn-primary btn-sm header-signin">
                Sign in
              </Link>
            )}

            <button
              type="button"
              className="icon-btn menu-btn"
              onClick={() => setMobileOpen((open) => !open)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="mobile-nav" id="mobile-nav">
            <nav className="container" aria-label="Mobile navigation">
              {NAV_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) => `mobile-link ${isActive ? 'is-active' : ''}`}
                >
                  {link.label}
                </NavLink>
              ))}
              <div className="mobile-nav-sep" />
              {user ? (
                <>
                  <Link to="/account" className="mobile-link">
                    <UserIcon size={17} aria-hidden="true" /> Account
                  </Link>
                  {user.role >= 2 && (
                    <Link to="/admin" className="mobile-link">
                      <LayoutDashboard size={17} aria-hidden="true" /> Admin panel
                    </Link>
                  )}
                  <button type="button" className="mobile-link mobile-logout" onClick={requestLogout}>
                    <LogOut size={17} aria-hidden="true" /> Log out
                  </button>
                </>
              ) : (
                <div className="mobile-auth">
                  <Link to="/login" className="btn btn-primary btn-full">
                    Sign in
                  </Link>
                  <Link to="/register" className="btn btn-secondary btn-full">
                    Create account
                  </Link>
                </div>
              )}
            </nav>
          </div>
        )}
      </header>
      <LogoutModal
        open={logoutOpen}
        username={user?.username}
        busy={loggingOut}
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => void confirmLogout()}
      />
    </>
  );
}

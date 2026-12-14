import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import Icon from './Icon';
import Logo from './Logo';
import Footer from './Footer';
import { humanize } from '../lib/format';

const displayName = (user) =>
  [user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.email || '';

const initialsOf = (user) =>
  displayName(user)
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || '?';

export default function Layout() {
  const { user, logout, isCustomer, isStaffOrAdmin, isAdmin } = useAuth();
  const { itemCount } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  // Staff and admins working in the back office get the sidebar layout.
  if (user && isStaffOrAdmin && location.pathname.startsWith('/admin')) {
    return <AdminShell user={user} isAdmin={isAdmin} onLogout={handleLogout} />;
  }

  return (
    <>
      <header className="topbar">
        <div className="container topbar-inner">
          <Link to="/" className="brand-link" aria-label="Swadghar home">
            <Logo />
          </Link>

          <nav className="nav-links">
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/menu">Menu</NavLink>
            {isCustomer && <NavLink to="/orders">My orders</NavLink>}
            {isStaffOrAdmin && <NavLink to="/admin/orders">Kitchen</NavLink>}
          </nav>

          <div className="nav-actions">
            {isCustomer && (
              <Link to="/cart" className="icon-btn" aria-label={`Cart, ${itemCount} items`}>
                <Icon name="cart" size={19} />
                {itemCount > 0 && <span className="count">{itemCount}</span>}
              </Link>
            )}

            {user ? (
              <div className="user-menu">
                <Link to="/profile" className="user-link" title="My profile">
                  <span className="avatar" aria-hidden="true">{initialsOf(user)}</span>
                  <span className="user-name">{displayName(user)}</span>
                </Link>
                <button type="button" className="icon-btn" onClick={handleLogout} aria-label="Log out" title="Log out">
                  <Icon name="logout" size={18} />
                </button>
              </div>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost">Log in</Link>
                <Link to="/register" className="btn btn-primary">Sign up</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="container page">
        <Outlet />
      </main>

      <Footer />
    </>
  );
}

function AdminShell({ user, isAdmin, onLogout }) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link to="/admin" className="brand-link" aria-label="Back-office home">
          <Logo />
        </Link>

        <nav className="side-nav">
          {isAdmin && (
            <SideGroup title="Overview">
              <SideLink to="/admin" icon="grid" end>Dashboard</SideLink>
              <SideLink to="/admin/reports" icon="trend">Sales report</SideLink>
            </SideGroup>
          )}
          <SideGroup title="Operations">
            <SideLink to="/admin/orders" icon="kitchen">Orders</SideLink>
            {isAdmin && <SideLink to="/admin/payments" icon="wallet">Payments</SideLink>}
            {isAdmin && <SideLink to="/admin/tables" icon="table">Tables</SideLink>}
          </SideGroup>
          {isAdmin && (
            <SideGroup title="Catalog">
              <SideLink to="/admin/categories" icon="tag">Categories</SideLink>
              <SideLink to="/admin/menu" icon="utensils">Food items</SideLink>
            </SideGroup>
          )}
          {isAdmin && (
            <SideGroup title="People">
              <SideLink to="/admin/users" icon="users">Customers and staff</SideLink>
            </SideGroup>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="user-row">
            <span className="avatar" aria-hidden="true">{initialsOf(user)}</span>
            <div style={{ minWidth: 0 }}>
              <div className="user-name">{displayName(user)}</div>
              <div className="user-role">{humanize(user.role)}</div>
            </div>
          </div>
          <Link to="/" className="side-link">
            <Icon name="compass" size={18} />
            Storefront
          </Link>
          <button type="button" className="side-button" onClick={onLogout}>
            <Icon name="logout" size={18} />
            Log out
          </button>
        </div>
      </aside>

      <div className="app-main">
        <main className="page">
          <Outlet />
        </main>
        <Footer compact />
      </div>
    </div>
  );
}

function SideGroup({ title, children }) {
  return (
    <div className="side-group">
      <div className="side-title">{title}</div>
      {children}
    </div>
  );
}

function SideLink({ to, icon, end = false, children }) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => `side-link${isActive ? ' active' : ''}`}>
      <Icon name={icon} size={18} />
      {children}
    </NavLink>
  );
}

import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './Sidebar.css';

function Sidebar() {
  const { user, logout, storeName } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const displayName = user?.role === 'admin' 
    ? 'Billing System' 
    : (storeName || 'Store');

  const menuItems = user?.role === 'admin'
    ? [{ label: 'Admin Dashboard', to: '/admin/dashboard' }]
    : [
      { label: 'Dashboard', to: '/dashboard' },
      { label: 'Customers', to: '/customers' },
      { label: 'Products', to: '/products' },
      { label: 'Invoices', to: '/invoices' },
      { label: 'Payments', to: '/payments' },
      { label: 'Daily Sales', to: '/sales' },
      { label: 'Reports', to: '/reports' },
      { label: 'Settings', to: '/settings' },
      { label: 'Subscription', to: '/subscription' }
    ];

  const isActive = (path) => {
    if (path === '/dashboard') {
      return location.pathname === '/dashboard' || location.pathname === '/';
    }
    if (path === '/admin/dashboard') {
      return location.pathname === '/admin/dashboard';
    }
    return location.pathname.startsWith(path);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside className="app-sidebar">
      <Link to={user?.role === 'admin' ? '/admin/dashboard' : '/dashboard'} className="sidebar-brand">
        <div>
          <strong>{displayName}</strong>
          <em>{user?.role === 'admin' ? 'Admin Console' : 'Store Management'}</em>
          <span>{user?.username || 'User'}</span>
        </div>
      </Link>
      <nav className="sidebar-menu">
        {menuItems.map((item) => (
          <Link
            key={item.label}
            to={item.to}
            className={`sidebar-link ${isActive(item.to) ? 'active' : ''}`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <button type="button" className="sidebar-link logout" onClick={handleLogout}>
        Logout
      </button>
    </aside>
  );
}

export default Sidebar;

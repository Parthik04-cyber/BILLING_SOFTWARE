import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import '../Layout/Sidebar.css';
import './AdminLayout.css';

function AdminLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const menuItems = [
    { label: 'Dashboard', to: '/admin/dashboard', icon: '📊' },
    { label: 'Stores', to: '/admin/stores', icon: '🏪' },
    { label: 'Analytics', to: '/admin/analytics', icon: '📈' },
    { label: 'Subscription Requests', to: '/admin/subscriptions', icon: '📝' },
    { label: 'Settings', to: '/admin/settings', icon: '⚙️' }
  ];

  const isActive = (path) => {
    if (path === '/admin/dashboard') {
      return location.pathname === '/admin/dashboard' || location.pathname === '/';
    }
    return location.pathname.startsWith(path);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside className="app-sidebar admin-sidebar">
      <Link to="/admin/dashboard" className="sidebar-brand">
        <div>
          <strong>Admin Dashboard</strong>
          <span className="admin-tag">admin</span>
        </div>
      </Link>
      <nav className="sidebar-menu">
        {menuItems.map((item) => (
          <Link
            key={item.label}
            to={item.to}
            className={`sidebar-link ${isActive(item.to) ? 'active' : ''}`}
          >
            <span className="sidebar-icon">{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>
      <button type="button" className="sidebar-link logout" onClick={handleLogout}>
        <span className="sidebar-icon">🚪</span>
        Logout
      </button>
    </aside>
  );
}

export default AdminLayout;

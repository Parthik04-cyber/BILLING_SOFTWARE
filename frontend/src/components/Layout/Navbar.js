import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './Navbar.css';

function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [showDropdown, setShowDropdown] = useState(false);

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="navbar">
      <div className="nav-container">
        <Link to="/dashboard" className="nav-logo">
          <span className="logo-icon">💼</span>
          <span className="logo-text">Billing System</span>
        </Link>
        
        <ul className="nav-menu">
          <li className="nav-item">
            <Link to="/dashboard" className={`nav-link ${isActive('/dashboard') ? 'active' : ''}`}>
              Dashboard
            </Link>
          </li>
          <li className="nav-item">
            <Link to="/customers" className={`nav-link ${isActive('/customers') ? 'active' : ''}`}>
              Customers
            </Link>
          </li>
          <li className="nav-item">
            <Link to="/products" className={`nav-link ${isActive('/products') ? 'active' : ''}`}>
              Products
            </Link>
          </li>
          <li className="nav-item">
            <Link to="/invoices" className={`nav-link ${isActive('/invoices') || isActive('/invoices/create') ? 'active' : ''}`}>
              Invoices
            </Link>
          </li>
        </ul>

        <div className="nav-right">
          <div className="user-profile" onClick={() => setShowDropdown(!showDropdown)}>
            <div className="user-avatar">
              {user?.username?.charAt(0).toUpperCase() || 'P'}
            </div>
            <span className="user-name">{user?.username || 'Parthik'}</span>
            <span className="dropdown-arrow">▼</span>
            
            {showDropdown && (
              <div className="user-dropdown">
                <div className="dropdown-item">Profile</div>
                <div className="dropdown-item">Settings</div>
                <div className="dropdown-divider"></div>
                <div className="dropdown-item logout" onClick={logout}>
                  <span className="logout-icon">⚡</span>
                  Logout
                </div>
              </div>
            )}
          </div>
          
          <button onClick={logout} className="nav-logout" title="Logout">
            <span className="logout-icon">⚡</span>
          </button>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;

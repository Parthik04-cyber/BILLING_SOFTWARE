import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './Auth.css';

const resolveStoreDestination = (subscription, storeId) => {
  if (!subscription) {
    return '/subscription';
  }

  if (subscription.status === 'expired') {
    return `/trial-expired/${storeId}`;
  }

  if (subscription.status === 'awaiting_approval' || subscription.approvalStatus === 'pending') {
    return `/waiting-for-approval/${storeId}`;
  }

  if (subscription.status === 'rejected' || subscription.approvalStatus === 'rejected') {
    return `/approval-rejected/${storeId}`;
  }

  if (subscription.status === 'active') {
    return '/dashboard';
  }

  return '/subscription';
};

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [stores, setStores] = useState([]);
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [requiresStore, setRequiresStore] = useState(false);
  const [loginType, setLoginType] = useState('store'); // 'admin' or 'store'
  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const message = sessionStorage.getItem('approvalMessage');
    if (message) {
      setSuccessMessage(message);
      sessionStorage.removeItem('approvalMessage');
    }
  }, []);

  const resolveDestination = (role) => (role === 'admin' ? '/admin/dashboard' : '/dashboard');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!email || !password) {
      setError('Please enter both email and password');
      return;
    }
    
    setLoading(true);

    try {
      const response = await login(email, password, selectedStoreId || undefined);
      if (response.status === 200) {
        const role = response.data?.user?.role;
        const subscription = response.data?.subscription;
        const activeStoreId = response.data?.storeId;

        if (role !== 'admin') {
          navigate(resolveStoreDestination(subscription, activeStoreId));
          return;
        }

        navigate(resolveDestination(role));
        return;
      }
      if (response.status === 300 && response.data?.stores) {
        setStores(response.data.stores);
        setSelectedStoreId(response.data.stores[0]?.id || '');
        setRequiresStore(false);
        setError('Select a store to continue.');
        return;
      }
      if (response.status === 409 && response.data?.requiresStore) {
        setRequiresStore(true);
        setError(response.data?.message || 'Store setup required.');
        return;
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-bg-orb orb-one" aria-hidden="true"></div>
      <div className="auth-bg-orb orb-two" aria-hidden="true"></div>
      <div className="auth-card login-split-card">
        <section className="login-left-pane">
          <div className="brand login-brand">
            <svg className="brand-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M7 3H14L19 8V21H7V3Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M14 3V8H19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M10 12H16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
              <path d="M10 16H16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
            </svg>
            <div className="brand-title">BILLING SYSTEM</div>
            <div className="brand-subtitle">Sign in to your account</div>
          </div>
          <h2 className="auth-title login-pane-title">Welcome Back</h2>
          <p className="auth-caption login-pane-caption">Select your login type</p>

          <div className="login-type-selector">
            <button
              type="button"
              className={`login-type-option ${loginType === 'admin' ? 'active' : ''}`}
              onClick={() => setLoginType('admin')}
              aria-pressed={loginType === 'admin'}
            >
              <span className="option-icon" aria-hidden="true">
                <svg className="option-icon-svg" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M12 2L20 6V12C20 17.5 16.5 20.5 12 22C7.5 20.5 4 17.5 4 12V6L12 2Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M12 8V14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                  <path d="M9.5 11H14.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                </svg>
              </span>
              <div className="option-title">Admin Login</div>
              <div className="option-description">Access admin console</div>
              <div className="option-destination">→ Admin Dashboard</div>
            </button>

            <button
              type="button"
              className={`login-type-option ${loginType === 'store' ? 'active' : ''}`}
              onClick={() => setLoginType('store')}
              aria-pressed={loginType === 'store'}
            >
              <span className="option-icon" aria-hidden="true">
                <svg className="option-icon-svg" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M3 10L5 5H19L21 10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M4 10H20V19C20 20.1 19.1 21 18 21H6C4.9 21 4 20.1 4 19V10Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
                  <path d="M9 14H15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                </svg>
              </span>
              <div className="option-title">Store Owner Login</div>
              <div className="option-description">Manage your store</div>
              <div className="option-destination">→ Store Dashboard</div>
            </button>
          </div>
        </section>

        <section className="login-right-pane">
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Email Address</label>
              <div className="input-with-icon">
                <svg className="input-icon-left" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M4 4H20C21.1 4 22 4.9 22 6V18C22 19.1 21.1 20 20 20H4C2.9 20 2 19.1 2 18V6C2 4.9 2.9 4 4 4Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M22 6L12 13L2 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>Password</label>
              <div className="password-input-wrapper">
                <svg className="input-icon-left" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M8 10V7.5C8 5.01 10.01 3 12.5 3C14.99 3 17 5.01 17 7.5V10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                  <rect x="5" y="10" width="15" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.8"/>
                  <circle cx="12.5" cy="15.5" r="1.4" fill="currentColor"/>
                </svg>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={loading}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                      <path d="M3 3L21 21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                      <path d="M10.6 10.7C10.2 11.1 10 11.53 10 12C10 13.1 10.9 14 12 14C12.47 14 12.9 13.8 13.3 13.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                      <path d="M9.9 4.2C10.58 4.07 11.28 4 12 4C16.8 4 20.5 7.33 22 12C21.5 13.56 20.68 14.93 19.6 16.05" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                      <path d="M6.1 7.95C4.98 9.07 4.12 10.44 3.62 12C5.12 16.67 8.82 20 13.62 20C14.34 20 15.03 19.93 15.7 19.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                      <path d="M2 12C3.7 7.6 7.5 4.5 12 4.5C16.5 4.5 20.3 7.6 22 12C20.3 16.4 16.5 19.5 12 19.5C7.5 19.5 3.7 16.4 2 12Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8"/>
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <div className="form-row">
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Remember me</span>
              </label>
              <Link to="/forgot-password" className="text-link">
                Forgot password?
              </Link>
            </div>

            {stores.length > 0 && (
              <div className="form-group">
                <label>Select Store</label>
                <select
                  className="select-field"
                  value={selectedStoreId}
                  onChange={(e) => setSelectedStoreId(e.target.value)}
                  required
                >
                  {stores.map((store) => (
                    <option key={store.id} value={store.id}>
                      {store.name} ({store.status})
                    </option>
                  ))}
                </select>
                <p className="helper-text">Your token will be scoped to the selected store.</p>
              </div>
            )}

            {error && (
              <div className="error-message show">
                {error}
              </div>
            )}

            {successMessage && (
              <div className="success-message show">
                {successMessage}
              </div>
            )}

            <button type="submit" className="btn-primary login-submit" disabled={loading}>
              <span>{loading ? 'Logging in...' : stores.length > 0 ? 'Continue' : 'Login'}</span>
              {!loading && <span className="login-submit-arrow" aria-hidden="true">→</span>}
            </button>

            <div className="auth-link login-footer-link">
              {loginType === 'admin' ? (
                <span>
                  Contact support for admin account creation
                </span>
              ) : requiresStore ? (
                <span>
                  Need a store? <Link to="/register">Create one</Link>
                </span>
              ) : (
                <span>
                  New store owner? <Link to="/register">Register your store</Link>
                </span>
              )}
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}

export default Login;

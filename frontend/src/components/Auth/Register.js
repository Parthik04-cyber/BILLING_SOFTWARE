import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './Auth.css';

function Register() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [storeName, setStoreName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!storeName || !username || !email || !password) {
      setError('Please fill in all fields');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError('Please enter a valid email address');
      return;
    }
    
    setLoading(true);

    try {
      await register(username, email, password, storeName);
      // After registration the user is automatically logged in.
      // Redirect to subscription plan selection.
      navigate('/subscription');
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container register-container">
      <div className="auth-bg-orb orb-one" aria-hidden="true"></div>
      <div className="auth-bg-orb orb-two" aria-hidden="true"></div>
      
      <div className="register-card">
        {/* Header */}
        <div className="register-header">
          <h1 className="register-title">Register Your Store</h1>
          <p className="register-subtitle">Create your store account to get started. You will choose a subscription plan after login.</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>
          {/* Store Details Section */}
          <div className="register-section">
            <h2 className="section-title">Store Details</h2>

            {/* Store Name */}
            <div className="form-group-register">
              <label>Store Name</label>
              <div className="input-with-icon-register">
                <span className="input-icon-left-register">
                  <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                    <path d="M21 3H3v3.6l2 6H7v8h10v-8h2l2-6V3zm-2 2v1H5V5h14zM7 17v-5h10v5H7zm11.25-7H5.75l-1.2-3.6h17l-1.2 3.6z"/>
                  </svg>
                </span>
                <input
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="Enter your store name"
                  required
                />
              </div>
            </div>

            {/* Full Name */}
            <div className="form-group-register">
              <label>Full Name</label>
              <div className="input-with-icon-register">
                <span className="input-icon-left-register">
                  <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                    <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                  </svg>
                </span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your full name"
                  required
                />
              </div>
            </div>

            {/* Email Address */}
            <div className="form-group-register">
              <label>Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                required
              />
            </div>

            {/* Password */}
            <div className="form-group-register">
              <label>Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </div>
          </div>

          {/* Terms */}
          <div className="register-terms">
            By registering, you agree to the <Link to="/terms" className="terms-link">Terms of Service</Link>.
          </div>

          {/* Error Message */}
          {error && (
            <div className="error-message show">
              {error}
            </div>
          )}

          {/* Register Button */}
          <button type="submit" className="btn-register" disabled={loading}>
            {loading ? 'Creating account...' : 'Register'}
          </button>

          {/* Login Link */}
          <div className="auth-link">
            Already have an account? <Link to="/login">Login</Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default Register;

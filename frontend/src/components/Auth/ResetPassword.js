import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import api from '../../services/api';
import './Auth.css';

function ResetPassword() {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    // Get email and otp from navigation state
    const state = location.state;
    if (state?.email && state?.otp && state?.verified) {
      setEmail(state.email);
      setOtp(state.otp);
    } else {
      // If no verified OTP from state, redirect to forgot password
      navigate('/forgot-password');
    }
  }, [location, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    // Validation
    if (!newPassword || !confirmPassword) {
      setError('Please fill in all fields');
      return;
    }

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    // Check password strength (optional but recommended)
    const hasUpperCase = /[A-Z]/.test(newPassword);
    const hasLowerCase = /[a-z]/.test(newPassword);
    const hasNumbers = /\d/.test(newPassword);
    const hasSpecialChar = /[!@#$%^&*]/.test(newPassword);
    
    if (!hasUpperCase || !hasLowerCase || !hasNumbers) {
      setError('Password should contain uppercase, lowercase, and numbers');
      return;
    }

    if (!email || !otp) {
      setError('Invalid session. Please start over.');
      navigate('/forgot-password');
      return;
    }

    setLoading(true);

    try {
      const response = await api.post('/auth/reset-password-with-otp', {
        email,
        otp,
        newPassword
      });

      if (response.status === 200) {
        setSuccess('Password has been reset successfully! Redirecting to login...');
        setTimeout(() => {
          navigate('/login');
        }, 2000);
      }
    } catch (err) {
      console.error('Password reset error:', err);
      setError(err.response?.data?.message || 'Failed to reset password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-bg-orb orb-one" aria-hidden="true"></div>
      <div className="auth-bg-orb orb-two" aria-hidden="true"></div>
      <div className="auth-card">
        <div className="brand">
          <div className="brand-title">BILLING SYSTEM</div>
          <div className="brand-subtitle">Create a new password</div>
        </div>

        <h2 className="auth-title">Set New Password</h2>
        <p className="auth-caption">
          Your verification code has been confirmed. Now set a secure new password.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>New Password</label>
            <div className="password-input-wrapper">
              <input
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                required
                disabled={loading}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                disabled={loading}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            <p className="helper-text">At least 8 characters with uppercase, lowercase, and numbers</p>
          </div>

          <div className="form-group">
            <label>Confirm Password</label>
            <input
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              required
              disabled={loading}
            />
          </div>

          {error && (
            <div className="error-message show">
              {error}
            </div>
          )}

          {success && (
            <div className="success-message show">
              {success}
            </div>
          )}

          <button 
            type="submit" 
            className="btn-primary" 
            disabled={loading}
          >
            {loading ? 'Resetting...' : 'Reset Password'}
          </button>

          <div className="auth-link">
            <Link to="/login" className="text-link">
              Back to Login
            </Link>
          </div>
        </form>

        <div className="password-requirements">
          <p><strong>💡 Password Requirements:</strong></p>
          <ul>
            <li>At least <strong>8 characters</strong> long</li>
            <li>Contains <strong>uppercase</strong> letters (A-Z)</li>
            <li>Contains <strong>lowercase</strong> letters (a-z)</li>
            <li>Contains <strong>numbers</strong> (0-9)</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default ResetPassword;

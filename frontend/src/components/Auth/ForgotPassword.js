import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import './Auth.css';

function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email) {
      setError('Please enter your email');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address');
      return;
    }

    setLoading(true);

    try {
      const response = await api.post('/auth/forgot-password', { email });
      
      if (response.status === 200) {
        setSubmitted(true);
        // Navigate to verify OTP page after 2 seconds
        setTimeout(() => {
          navigate('/verify-otp', { state: { email } });
        }, 2000);
      }
    } catch (err) {
      console.error('Forgot password error:', err);
      setError(err.response?.data?.message || 'Unable to send OTP right now. Please check email settings and try again.');
      setSubmitted(false);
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
          <div className="brand-subtitle">Reset your password</div>
        </div>

        {submitted ? (
          <div className="reset-confirmation">
            <div className="success-icon">✓</div>
            <h2 className="auth-title">Code Sent!</h2>
            <p className="auth-caption">
              We've sent a 6-digit verification code to <strong>{email}</strong>
            </p>
            
            <div className="reset-steps">
              <h3>What to do next:</h3>
              <ol>
                <li>Check your email for a message from us</li>
                <li>Look for a <strong>6-digit code</strong></li>
                <li>Enter it on the next screen to verify your identity</li>
                <li>Then set your new password</li>
                <li>Log in with your new password</li>
              </ol>
            </div>

            <div className="reset-tips">
              <p><strong>💡 Tips:</strong></p>
              <ul>
                <li>Check your <strong>spam/junk</strong> folder if you don't see the email</li>
                <li>The code <strong>expires in 1 minute</strong></li>
                <li>You have <strong>3 attempts</strong> to enter the correct code</li>
                <li>Your email: <strong>{email}</strong></li>
              </ul>
            </div>
            
            <p className="reset-note">
              Redirecting you to enter your code...
            </p>
          </div>
        ) : (
          <>
            <h2 className="auth-title">Reset Password</h2>
            <p className="auth-caption">
              Enter your email address and we'll send you a verification code.
            </p>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                  disabled={loading}
                />
              </div>

              {error && (
                <div className="error-message show">
                  {error}
                </div>
              )}

              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? 'Sending...' : 'Send Code'}
              </button>

              <div className="auth-link">
                <Link to="/login" className="text-link">
                  Back to Login
                </Link>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export default ForgotPassword;

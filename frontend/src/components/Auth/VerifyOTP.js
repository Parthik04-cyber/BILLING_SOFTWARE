import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import api from '../../services/api';
import './Auth.css';

function VerifyOTP() {
  const [otp, setOtp] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60); // 1 minute in seconds
  const [isExpired, setIsExpired] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // Get email from navigation state
  useEffect(() => {
    const state = location.state;
    if (state?.email) {
      setEmail(state.email);
    } else {
      // If no email from state, redirect to forgot password
      navigate('/forgot-password');
    }
  }, [location, navigate]);

  // Countdown timer
  useEffect(() => {
    if (timeLeft <= 0) {
      setIsExpired(true);
      return;
    }

    const interval = setInterval(() => {
      setTimeLeft(prev => prev - 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [timeLeft]);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const timeDisplay = `${minutes}:${seconds.toString().padStart(2, '0')}`;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!otp || otp.length !== 6) {
      setError('Please enter a 6-digit code');
      return;
    }

    if (!/^\d{6}$/.test(otp)) {
      setError('OTP must contain only digits');
      return;
    }

    if (isExpired) {
      setError('OTP has expired. Please request a new one.');
      return;
    }

    setLoading(true);

    try {
      const response = await api.post('/auth/verify-otp', {
        email,
        otp
      });

      if (response.data?.verified) {
        setSuccess('OTP verified! Redirecting to password reset...');
        setTimeout(() => {
          navigate('/reset-password', { 
            state: { email, otp, verified: true } 
          });
        }, 1500);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to verify OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    setLoading(true);
    setError('');

    try {
      await api.post('/auth/forgot-password', { email });
      setTimeLeft(60); // Reset timer to 1 minute
      setIsExpired(false);
      setOtp('');
      setSuccess('New OTP sent to your email!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError('Failed to resend OTP. Please try again.');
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
          <div className="brand-subtitle">Verify your code</div>
        </div>

        <h2 className="auth-title">Enter Verification Code</h2>
        <p className="auth-caption">
          We've sent a 6-digit code to <strong>{email}</strong>
        </p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Verification Code</label>
            <div className="otp-input-container">
              <input
                type="text"
                value={otp}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                  setOtp(value);
                }}
                placeholder="000000"
                maxLength="6"
                required
                disabled={loading || isExpired}
                className="otp-input"
              />
            </div>
            <p className="helper-text">
              Enter the 6-digit code from your email
            </p>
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

          <div className="otp-timer">
            <span className={isExpired ? 'expired' : ''}>
              Time remaining: <strong>{timeDisplay}</strong>
              {isExpired && ' (Expired)'}
            </span>
          </div>

          <button 
            type="submit" 
            className="btn-primary" 
            disabled={loading || isExpired || otp.length !== 6}
          >
            {loading ? 'Verifying...' : 'Verify Code'}
          </button>

          <div className="auth-link">
            {isExpired ? (
              <button 
                type="button"
                className="text-link"
                onClick={handleResendOTP}
                disabled={loading}
              >
                {loading ? 'Sending...' : 'Request new code'}
              </button>
            ) : (
              <>
                <span className="separator">•</span>
                <button 
                  type="button"
                  className="text-link"
                  onClick={handleResendOTP}
                  disabled={loading}
                >
                  Didn't receive the code? Resend
                </button>
              </>
            )}
          </div>

          <div className="auth-link" style={{ marginTop: '12px' }}>
            <Link to="/login" className="text-link">
              Back to Login
            </Link>
          </div>
        </form>

        <div className="otp-tips">
          <p><strong>💡 Tips:</strong></p>
          <ul>
            <li>Check your <strong>spam/junk</strong> folder if you don't see the email</li>
            <li>Code expires in <strong>1 minute</strong></li>
            <li>Make sure you enter all <strong>6 digits</strong></li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default VerifyOTP;

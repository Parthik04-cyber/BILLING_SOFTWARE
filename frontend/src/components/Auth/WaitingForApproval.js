/**
 * Waiting for Approval Page
 * Shown to users whose store subscription is pending admin approval
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import Footer from '../Footer/Footer';
import './ApprovalStatus.css';

const WaitingForApproval = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { storeId } = useParams();
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const intervalRef = useRef(null);

  const clearPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const redirectToLoginOnApproval = useCallback(async () => {
    sessionStorage.setItem('approvalMessage', 'Your payment has been approved. Please login to continue.');
    await logout();
    navigate('/login', { replace: true });
  }, [logout, navigate]);

  const isApprovedStatus = useCallback((status) => {
    if (!status) return false;
    const state = String(status.status || '').toLowerCase();
    const approvalSnake = String(status.approval_status || '').toLowerCase();
    const approvalCamel = String(status.approvalStatus || '').toLowerCase();
    return (state === 'active' && Boolean(status.canAccess)) || approvalSnake === 'approved' || approvalCamel === 'approved';
  }, []);

  const fetchSubscriptionStatus = useCallback(async () => {
    try {
      if (!storeId) return;

      const response = await api.get(`/subscriptions/${storeId}/status`);
      const status = response.data?.data;

      if (status) {
        setSubscription(status);

        // If approved/active, force re-login and redirect to login page.
        if (isApprovedStatus(status)) {
          clearPolling();
          await redirectToLoginOnApproval();
          return;
        }

        // If rejected, redirect to rejected page
        if (String(status.status || '').toLowerCase() === 'rejected') {
          clearPolling();
          navigate(`/approval-rejected/${storeId}`, {
            state: { reason: status.reason }
          });
          return;
        }
      }
      setError('');
    } catch (err) {
      console.error('Error fetching subscription status:', err);
      setError('Failed to fetch subscription status. Please try again later.');
    } finally {
      setLoading(false);
    }
  }, [clearPolling, isApprovedStatus, navigate, redirectToLoginOnApproval, storeId]);

  useEffect(() => {
    fetchSubscriptionStatus();

    // Check status periodically
    intervalRef.current = setInterval(() => {
      fetchSubscriptionStatus();
    }, 10000);

    // Re-check immediately when tab becomes active/focused
    const handleFocus = () => {
      fetchSubscriptionStatus();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchSubscriptionStatus();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearPolling();
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [clearPolling, fetchSubscriptionStatus]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="approval-status-container">
        <div className="approval-card">
          <div className="spinner"></div>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="approval-status-container">
      <div className="approval-bg" aria-hidden="true">
        <div className="approval-orb orb-one"></div>
        <div className="approval-orb orb-two"></div>
      </div>

      <div className="approval-card waiting">
        <div className="approval-icon waiting-icon">
          <svg
            width="80"
            height="80"
            viewBox="0 0 80 80"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="40" cy="40" r="38" stroke="currentColor" strokeWidth="2" />
            <circle cx="40" cy="40" r="30" stroke="currentColor" strokeWidth="1" opacity="0.3" />
            <g transform="translate(40, 40)">
              <line x1="0" y1="0" x2="0" y2="-20" stroke="currentColor" strokeWidth="2" />
              <line x1="0" y1="0" x2="15" y2="15" stroke="currentColor" strokeWidth="2" opacity="0.5" />
            </g>
          </svg>
        </div>

        <h1>Waiting for Admin Approval</h1>

        <div className="approval-details">
          <div className="detail-item">
            <span className="label">Plan:</span>
            <span className="value">
              {subscription?.plan_type === 'medium'
                ? 'Medium Plan'
                : subscription?.plan_type === 'pro'
                  ? 'Pro Plan'
                  : 'Standard Plan'}
            </span>
          </div>

          <div className="detail-item">
            <span className="label">Billing Cycle:</span>
            <span className="value">
              {subscription?.billing_cycle === 'monthly' ? 'Monthly' : 'Yearly'}
            </span>
          </div>

          <div className="detail-item">
            <span className="label">Status:</span>
            <span className="value status-badge pending">
              {String(subscription?.status || 'pending').replace(/_/g, ' ')}
            </span>
          </div>
        </div>

        <div className="approval-message">
          <p>
            Thank you for registering! Your store subscription is currently under review by our
            admin team.
          </p>
          <p>
            We'll review your submission and notify you once your store has been <strong>approved</strong>.
          </p>
          <p>
            Status updates are checked automatically every 10 seconds.
          </p>
        </div>

        {error && (
          <div className="approval-error">
            <strong>⚠️ Error:</strong> {error}
          </div>
        )}

        <div className="approval-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleLogout}
          >
            Logout
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={fetchSubscriptionStatus}
          >
            Check Status Now
          </button>
        </div>

        <div className="approval-help">
          <p>
            Need help? <a href="mailto:support@billing.com">Contact support</a>
          </p>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default WaitingForApproval;

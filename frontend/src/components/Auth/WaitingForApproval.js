/**
 * Waiting for Approval Page
 * Shown to users whose store subscription is pending admin approval
 */

import React, { useEffect, useState } from 'react';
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
  const [checkInterval, setCheckInterval] = useState(null);

  useEffect(() => {
    fetchSubscriptionStatus();

    // Check status every 10 seconds
    const interval = setInterval(fetchSubscriptionStatus, 10000);
    setCheckInterval(interval);

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [storeId]);

  const fetchSubscriptionStatus = async () => {
    try {
      if (!storeId) return;

      const response = await api.get(`/subscriptions/${storeId}/status`);
      const status = response.data?.data;

      if (status) {
        setSubscription(status);

        // If approved, redirect to dashboard
        if (status.status === 'active' && status.canAccess) {
          if (checkInterval) clearInterval(checkInterval);
          navigate(`/dashboard/${storeId}`);
        }

        // If rejected, redirect to rejected page
        if (status.status === 'rejected') {
          if (checkInterval) clearInterval(checkInterval);
          navigate(`/approval-rejected/${storeId}`, {
            state: { reason: status.reason }
          });
        }
      }
    } catch (err) {
      console.error('Error fetching subscription status:', err);
      setError('Failed to fetch subscription status. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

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
            <span className="value status-badge pending">Pending Review</span>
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

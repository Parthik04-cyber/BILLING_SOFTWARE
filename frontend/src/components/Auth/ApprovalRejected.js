/**
 * Approval Rejected Page
 * Shown to users whose store subscription was rejected by admin
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import Footer from '../Footer/Footer';
import './ApprovalStatus.css';

const ApprovalRejected = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { storeId } = useParams();
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(true);
  const [retryLoading, setRetryLoading] = useState(false);

  useEffect(() => {
    fetchSubscriptionStatus();
  }, [storeId]);

  const fetchSubscriptionStatus = async () => {
    try {
      if (!storeId) return;

      const response = await api.get(`/subscriptions/${storeId}/status`);
      const status = response.data?.data;
      setSubscription(status);
    } catch (err) {
      console.error('Error fetching subscription status:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRetryApplication = async () => {
    setRetryLoading(true);
    try {
      // Navigate to pricing page to allow user to try again
      navigate('/subscription');
    } finally {
      setRetryLoading(false);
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

  const rejectionReason =
    location.state?.reason ||
    subscription?.reason ||
    'Your subscription request did not meet our approval criteria.';

  return (
    <div className="approval-status-container">
      <div className="approval-bg" aria-hidden="true">
        <div className="approval-orb orb-one"></div>
        <div className="approval-orb orb-two"></div>
      </div>

      <div className="approval-card rejected">
        <div className="approval-icon rejected-icon">
          <svg
            width="80"
            height="80"
            viewBox="0 0 80 80"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="40" cy="40" r="38" stroke="currentColor" strokeWidth="2" />
            <path
              d="M30 30L50 50M50 30L30 50"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <h1>Application Rejected</h1>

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
            <span className="label">Status:</span>
            <span className="value status-badge rejected">Rejected</span>
          </div>
        </div>

        <div className="rejection-section">
          <h3>Reason for Rejection</h3>
          <div className="rejection-reason">
            <p>{rejectionReason}</p>
          </div>
        </div>

        <div className="approval-message">
          <p>
            We appreciate your interest in our platform. If you believe this decision was made in error,
            please feel free to contact our support team.
          </p>
        </div>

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
            onClick={handleRetryApplication}
            disabled={retryLoading}
          >
            {retryLoading ? 'Loading...' : 'Try Again with Different Plan'}
          </button>
        </div>

        <div className="approval-help">
          <p>
            Questions? <a href="mailto:support@billing.com">Contact our support team</a>
          </p>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default ApprovalRejected;

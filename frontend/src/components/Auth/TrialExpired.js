/**
 * Trial Expired Page
 * Shown when free trial period has expired
 */

import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import Footer from '../Footer/Footer';
import './TrialExpired.css';

const TrialExpired = () => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { storeId } = useParams();
  const [upgradeLoading, setUpgradeLoading] = useState(false);

  const handleUpgradeNow = () => {
    setUpgradeLoading(true);
    navigate(`/subscription?storeId=${storeId}`);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="trial-expired-container">
      <div className="trial-bg" aria-hidden="true">
        <div className="trial-orb orb-one"></div>
        <div className="trial-orb orb-two"></div>
      </div>

      <div className="trial-expired-card">
        <div className="trial-icon">
          <svg
            width="80"
            height="80"
            viewBox="0 0 80 80"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Hourglass icon */}
            <path
              d="M25 15H55M25 65H55M28 15V25C28 35 35 40 40 40C45 40 52 35 52 25V15M28 65V55C28 45 35 40 40 40C45 40 52 45 52 55V65"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Sand in hourglass */}
            <ellipse cx="40" cy="42" rx="8" ry="4" fill="currentColor" opacity="0.3" />
          </svg>
        </div>

        <h1>Trial Period Expired</h1>

        <div className="trial-message">
          <p>Your 10-minute free trial has ended. To continue using the platform, you'll need to upgrade to a paid plan.</p>
        </div>

        <div className="trial-features">
          <h3>Upgrade to unlock:</h3>
          <ul>
            <li>✅ Full read & write access</li>
            <li>✅ Invoice generation & GST billing</li>
            <li>✅ Customer & product management</li>
            <li>✅ Advanced analytics & reports</li>
            <li>✅ Priority support</li>
            <li>✅ And much more...</li>
          </ul>
        </div>

        <div className="trial-pricing-preview">
          <div className="pricing-option">
            <h4>Medium</h4>
            <p className="price">₹1 <span>/month</span></p>
            <p className="desc">Great for small businesses</p>
          </div>
          <div className="pricing-option highlight">
            <h4>Pro</h4>
            <p className="price">₹3 <span>/month</span></p>
            <p className="desc">Most Popular</p>
          </div>
        </div>

        <div className="trial-actions">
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
            onClick={handleUpgradeNow}
            disabled={upgradeLoading}
          >
            {upgradeLoading ? 'Loading...' : 'Upgrade Now'}
          </button>
        </div>

        <div className="trial-note">
          <p>Questions about pricing? <a href="mailto:support@billing.com">We're here to help</a></p>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default TrialExpired;

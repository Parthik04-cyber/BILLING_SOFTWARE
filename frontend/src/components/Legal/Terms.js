import React from 'react';
import { Link } from 'react-router-dom';
import './Terms.css';

function Terms() {
  return (
    <div className="terms-page">
      <div className="terms-card">
        <h1>Terms of Service</h1>
        <p className="updated">Last updated: March 30, 2026</p>

        <section>
          <h2>1. Usage</h2>
          <p>
            This billing platform is provided for managing invoices, products, payments, and
            subscription workflows. You agree to provide accurate account and business details.
          </p>
        </section>

        <section>
          <h2>2. Account Responsibility</h2>
          <p>
            You are responsible for safeguarding login credentials and all activity performed under
            your account.
          </p>
        </section>

        <section>
          <h2>3. Billing and Subscriptions</h2>
          <p>
            Paid plans are activated after successful payment verification and approval, where
            applicable. Plan access may be limited if payment is pending or expired.
          </p>
        </section>

        <section>
          <h2>4. Data and Compliance</h2>
          <p>
            You are responsible for ensuring your invoices and tax details comply with applicable
            local regulations, including GST requirements.
          </p>
        </section>

        <section>
          <h2>5. Contact</h2>
          <p>
            For support or legal requests, contact the platform administrator through the support
            email listed in the application.
          </p>
        </section>

        <div className="terms-actions">
          <Link to="/register" className="terms-back-link">Back to Register</Link>
        </div>
      </div>
    </div>
  );
}

export default Terms;

import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { UPI_CONFIG } from '../../config/upiConfig';
import API from '../../services/api';
import './Auth.css';

function Payment() {
  const navigate = useNavigate();
  const location = useLocation();
  const [transactionId, setTransactionId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState('');

  // Get plan details from navigation state
  const { plan, amount, storeId, storeName, billingCycle } = location.state || {};

  useEffect(() => {
    if (!plan || !amount || !storeId) {
      setError('Invalid payment details. Please register again.');
    }
  }, [plan, amount, storeId]);

  // Extract numeric amount from string like "₹199" or "₹399"
  const getNumericAmount = (amountStr) => {
    if (!amountStr) return '0';
    const numericValue = amountStr.replace(/[^0-9]/g, '');
    return numericValue || '0';
  };

  // Generate UPI payment URL
  const generateUpiUrl = () => {
    const numericAmount = getNumericAmount(amount);
    return `upi://pay?pa=${UPI_CONFIG.upiId}&pn=${encodeURIComponent(UPI_CONFIG.merchantName)}&am=${numericAmount}&cu=${UPI_CONFIG.currency}`;
  };

  const getPlanName = () => {
    if (plan === 'plus') return 'Medium';
    if (plan === 'pro') return 'Pro';
    return plan;
  };

  const getPlanType = () => {
    if (plan === 'plus') return 'medium';
    return plan;
  };

  const getBillingCycle = () => {
    return billingCycle || 'monthly';
  };

  const handleConfirmPayment = async (e) => {
    e.preventDefault();
    setError('');
    setPaymentMessage('');

    if (!transactionId.trim()) {
      setError('Please enter transaction ID');
      return;
    }

    if (!storeId) {
      setError('Store ID is missing. Please register again.');
      return;
    }

    setSubmitting(true);

    try {
      const numericAmount = getNumericAmount(amount);
      const response = await API.post('/auth/subscription-payment/complete', {
        storeId,  // Include storeId
        transactionId: transactionId.trim(),
        paymentStatus: 'success', // User entered transaction ID = payment was successful
        planType: getPlanType(),
        billingCycle: getBillingCycle(),
        amount: parseFloat(numericAmount)
      });

      if (response.data.success) {
        setPaymentMessage(response.data.message);
        
        // Show success for 3 seconds then redirect to login
        setTimeout(() => {
          navigate('/login', {
            state: {
              message: `Payment successful! ${response.data.message}`
            }
          });
        }, 3000);
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Failed to process payment. Please try again.';
      setError(errorMsg);
      console.error('Payment completion error:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const upiUrl = generateUpiUrl();

  return (
    <div className="auth-container register-container">
      <div className="auth-bg-orb orb-one" aria-hidden="true"></div>
      <div className="auth-bg-orb orb-two" aria-hidden="true"></div>
      
      <div className="register-card payment-card">
        <div className="register-header">
          <h1 className="register-title">Complete Payment</h1>
          <p className="register-subtitle">Scan QR code to pay via UPI</p>
        </div>

        {error && (
          <div className="error-message show">
            {error}
          </div>
        )}

        {paymentMessage && (
          <div className="success-message show">
            {paymentMessage}
          </div>
        )}

        {plan && amount && storeId && (
          <>
            <div className="payment-details">
              <div className="detail-row">
                <span className="detail-label">Store Name:</span>
                <span className="detail-value">{storeName || 'Your Store'}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Selected Plan:</span>
                <span className="detail-value">{getPlanName()}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Amount:</span>
                <span className="detail-value amount-highlight">{amount}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Payment Method:</span>
                <span className="detail-value">UPI</span>
              </div>
            </div>

            <div className="qr-code-section">
              <div className="qr-code-container">
                <QRCodeSVG 
                  value={upiUrl}
                  size={150}
                  level="H"
                  includeMargin={true}
                  bgColor="#ffffff"
                  fgColor="#000000"
                />
              </div>
              <p className="qr-instruction">
                Scan this QR code with any UPI app
              </p>
              <div className="upi-apps">
                <span>Pay with</span>
                <div className="upi-icons">
                  GPay • PhonePe • Paytm • BHIM
                </div>
              </div>
            </div>

            <form onSubmit={handleConfirmPayment} className="payment-form">
              <div className="form-group-register">
                <label>Transaction ID / UTR Number</label>
                <input
                  type="text"
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder="Enter transaction ID after payment"
                  required
                  disabled={submitting}
                />
                <p className="helper-text">
                  Enter the transaction ID you received after completing the payment
                </p>
              </div>

              <button 
                type="submit" 
                className="btn-register" 
                disabled={submitting || loading}
              >
                {submitting ? 'Processing Payment...' : 'Confirm Payment'}
              </button>
            </form>

            <div className="payment-footer">
              <Link to="/register" className="back-link">← Back to Registration</Link>
            </div>
          </>
        )}

        {(!plan || !amount || !storeId) && (
          <div className="payment-error">
            <p>Unable to load payment details. Please register again.</p>
            <Link to="/register" className="btn-register">
              Go to Registration
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default Payment;

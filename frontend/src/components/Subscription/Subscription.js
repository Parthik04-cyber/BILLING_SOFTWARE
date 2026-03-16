import React, { useMemo, useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { UPI_CONFIG } from '../../config/upiConfig';
import { getPlanAmount, getPlanCatalog } from '../../constants/plans';
import Footer from '../Footer/Footer';
import './Subscription.css';

function Subscription() {
  const { user, subscription, storeId, updateSubscription, logout } = useAuth();
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [billingCycle, setBillingCycle] = useState('monthly'); // 'monthly' | 'yearly'
  const [error, setError] = useState('');
  const [toast, setToast] = useState({
    open: false,
    title: '',
    description: '',
    type: 'info'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isActivatingFree, setIsActivatingFree] = useState(false);
  const [showComparison, setShowComparison] = useState(false);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [assistantQuestion, setAssistantQuestion] = useState('');
  const [assistantReply, setAssistantReply] = useState('');
  const [request, setRequest] = useState(null);
  const [transactionId, setTransactionId] = useState('');
  const [payerName, setPayerName] = useState('');
  const [payerEmail, setPayerEmail] = useState('');
  const [screenshotDataUrl, setScreenshotDataUrl] = useState('');
  const [screenshotName, setScreenshotName] = useState('');
  const [screenshotMimeType, setScreenshotMimeType] = useState('');
  const [paymentStep, setPaymentStep] = useState('confirm'); // confirm, payment, success
  const navigate = useNavigate();

  useEffect(() => {
    setPayerName(user?.username || '');
    setPayerEmail(user?.email || '');
  }, [user]);

  useEffect(() => {
    document.body.classList.add('subscription-page-active');
    const storedMessage = sessionStorage.getItem('subscriptionMessage');
    if (storedMessage) {
      setToast({
        open: true,
        title: 'Payment submitted successfully.',
        description: storedMessage,
        type: 'success'
      });
      sessionStorage.removeItem('subscriptionMessage');
    }

    return () => {
      document.body.classList.remove('subscription-page-active');
    };
  }, []);

  useEffect(() => {
    if (!toast.open) return;

    const timer = setTimeout(() => {
      setToast((prev) => ({ ...prev, open: false }));
    }, 3500);

    return () => clearTimeout(timer);
  }, [toast.open, toast.title, toast.description, toast.type]);

  useEffect(() => {
    const fetchRequest = async () => {
      if (!user || !storeId) return;
      try {
        const response = await api.get(`/subscriptions/${storeId}/pending-request`);
        setRequest(response.data?.subscription || null);
      } catch (err) {
        console.error('Failed to load subscription request:', err);
      }
    };

    fetchRequest();
  }, [user, storeId]);

  const handleSelectPlan = (planId) => {
    if (!user) {
      setError('Please login to choose a plan.');
      return;
    }

    if (planId === 'free') {
      return;
    }

    setSelectedPlan(planId);
    setError('');
    setTransactionId('');
    setPayerName(user?.username || '');
    setPayerEmail(user?.email || '');
    setScreenshotDataUrl('');
    setScreenshotName('');
    setScreenshotMimeType('');
    setPaymentStep('confirm');
  };

  const handleActivateFreeTrial = async () => {
    if (!user) {
      setError('Please login to activate a plan.');
      return;
    }

    if (subscription) {
      setError('A subscription already exists for this store.');
      return;
    }

    setError('');
    setIsActivatingFree(true);

    try {
      const response = await api.post('/auth/subscription/free-trial');
      if (response.data?.subscription) {
        updateSubscription(response.data.subscription);
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to activate free trial. Please try again.');
    } finally {
      setIsActivatingFree(false);
    }
  };

  const handleScreenshotChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      setScreenshotDataUrl('');
      setScreenshotName('');
      setScreenshotMimeType('');
      return;
    }

    const maxSizeBytes = 1024 * 1024;
    if (file.size > maxSizeBytes) {
      setError('Screenshot must be 1MB or smaller.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      setScreenshotDataUrl(result);
      setScreenshotName(file.name);
      setScreenshotMimeType(file.type || 'image/png');
    };
    reader.onerror = () => {
      setError('Failed to read screenshot file. Please try another image.');
    };
    reader.readAsDataURL(file);
  };

  const handleActivate = async () => {
    if (!user) {
      setError('Please login to activate a plan.');
      return;
    }

    if (!selectedPlan || selectedPlan === 'free') {
      setError('Select a paid plan to continue.');
      return;
    }

    // Move to payment step
    setPaymentStep('payment');
  };

  const handleConfirmPayment = async (e) => {
    if (e) e.preventDefault();
    
    setError('');

    if (!transactionId.trim()) {
      setError('Please enter transaction ID');
      return;
    }

    if (!payerName.trim()) {
      setError('Please enter your name');
      return;
    }

    if (!payerEmail.trim()) {
      setError('Please enter your email');
      return;
    }

    setIsSubmitting(true);

    try {
      if (!storeId) {
        setError('Store ID is missing. Please try logging in again.');
        return;
      }

      const amount = getPlanAmount(selectedPlan, billingCycle);
      const response = await api.post('/auth/subscription-payment/complete', {
        storeId: storeId,
        transactionId: transactionId.trim(),
        paymentStatus: 'success',
        planType: selectedPlan,
        planId: selectedPlan,
        userId: user?.id,
        billingCycle,
        amount,
        paymentConfirmation: {
          name: payerName.trim(),
          email: payerEmail.trim(),
          screenshotDataUrl: screenshotDataUrl || null,
          screenshotName: screenshotName || null,
          screenshotMimeType: screenshotMimeType || null
        }
      });

      if (response.data.success) {
        setRequest(response.data.subscription || null);
        setPaymentStep('success');
        setToast({
          open: true,
          title: 'Payment submitted successfully.',
          description: 'Your subscription is pending admin approval.',
          type: 'success'
        });
        
        // Reset modal after 2 seconds
        setTimeout(() => {
          setSelectedPlan(null);
          setTransactionId('');
          setScreenshotDataUrl('');
          setScreenshotName('');
          setScreenshotMimeType('');
          setPaymentStep('confirm');
        }, 2000);
      }
    } catch (err) {
      const backendDetails = err.response?.data?.details;
      const detailsText = backendDetails ? ` (${JSON.stringify(backendDetails)})` : '';
      const errorMsg = (err.response?.data?.message || 'Failed to process payment. Please try again.') + detailsText;
      setError(errorMsg);
      console.error('Payment completion error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const trialTimeLeft = useMemo(() => {
    if (!subscription || subscription.planType !== 'free' || !subscription.endDate) return null;
    const diff = new Date(subscription.endDate).getTime() - Date.now();
    if (!Number.isFinite(diff) || diff <= 0) return 'Expired';
    const minutes = Math.ceil(diff / (60 * 1000));
    return `${minutes} min left`;
  }, [subscription]);

  // Generate UPI payment URL for dynamic QR code
  const generateUpiUrl = (planId) => {
    const amount = getPlanAmount(planId, billingCycle);
    return `upi://pay?pa=${UPI_CONFIG.upiId}&pn=${encodeURIComponent(UPI_CONFIG.merchantName)}&am=${amount}&cu=${UPI_CONFIG.currency}`;
  };

  const getAssistantReply = (questionText) => {
    const question = questionText.toLowerCase();
    if (question.includes('2 store') || question.includes('two store') || question.includes('multiple')) {
      return 'Choose Medium or Pro. Free is best for trial use, while Medium supports growing operations and Pro is ideal for multi-user scaling.';
    }
    if (question.includes('report') || question.includes('analytics')) {
      return 'Free offers preview reports, Medium includes standard reports, and Pro unlocks advanced analytics with AI insights.';
    }
    if (question.includes('gst') || question.includes('invoice') || question.includes('billing')) {
      return 'GST billing and invoice generation are available in Medium and Pro plans.';
    }
    if (question.includes('support')) {
      return 'Support levels: Free has self-serve onboarding, Medium has email support, and Pro gets priority support.';
    }
    return 'Free is great for evaluation, Medium is best for daily billing operations, and Pro is ideal for advanced analytics and scaling teams.';
  };

  const handleAskAssistant = () => {
    const trimmedQuestion = assistantQuestion.trim();
    if (!trimmedQuestion) return;
    setAssistantReply(getAssistantReply(trimmedQuestion));
  };

  const currentPlans = getPlanCatalog({ billingCycle, currentPlanType: subscription?.planType || null });
  const compactPlans = currentPlans.map((plan) => ({
    ...plan,
    displayFeatures: plan.features.filter((feature) => feature.included).slice(0, 5)
  }));

  return (
    <div className="subscription-page">
      <div className="subscription-bg" aria-hidden="true">
        <div className="sub-orb orb-one"></div>
        <div className="sub-orb orb-two"></div>
      </div>

      <header className="subscription-header">
        <Link to={user ? '/dashboard' : '/'} className="subscription-brand">
          <span>💼</span>
          <span>BILLING SYSTEM</span>
        </Link>
        <div className="subscription-actions">
          {user ? (
            subscription?.status === 'active' ? (
              <button type="button" className="header-btn" onClick={() => navigate('/dashboard')}>
                Back to dashboard
              </button>
            ) : (
              <button type="button" className="header-btn" onClick={logout}>
                Logout
              </button>
            )
          ) : (
            <Link to="/login" className="header-btn">Login</Link>
          )}
        </div>
      </header>

      <main className="subscription-main">
        <div className="pricing-hero">
          <h1>Choose Your Plan</h1>
          <p>Select the perfect plan for your billing needs</p>
          <div className="billing-toggle" role="group" aria-label="Billing cycle toggle">
            <button
              type="button"
              className={billingCycle === 'monthly' ? 'active' : ''}
              onClick={() => setBillingCycle('monthly')}
            >
              Monthly
            </button>
            <button
              type="button"
              className={billingCycle === 'yearly' ? 'active' : ''}
              onClick={() => setBillingCycle('yearly')}
            >
              Yearly
              <span className="discount-badge">Save 3%</span>
            </button>
          </div>
        </div>

        {subscription && (
          <div className="current-plan-badge">
            <span>Current Plan:</span>
            <strong>{subscription.planType.toUpperCase()}</strong>
            {trialTimeLeft && <span className="time-left">{trialTimeLeft}</span>}
          </div>
        )}

        <div className="pricing-cards-container">
          {compactPlans.map((plan) => (
            <div key={plan.id} className={`pricing-card ${plan.id === 'pro' ? 'highlight' : ''} ${plan.id === subscription?.planType ? 'active' : ''}`}>
              {plan.badge && <div className="badge">{plan.badge}</div>}

              <div className="card-header">
                <h2>{plan.name}</h2>
                <p className="card-description">{plan.description}</p>
              </div>

              <div className="price-section">
                <span className="price">{plan.price}</span>
                <span className="cycle">{plan.cycle}</span>
              </div>

              <h3 className="plan-section-title">Plan Includes</h3>
              <div className="features-list compact">
                {plan.displayFeatures.map((feature) => (
                  <div key={`${plan.id}-${feature.name}`} className="feature-item included">
                    <span className="icon">✓</span>
                    <span className="text">{feature.name}</span>
                  </div>
                ))}
              </div>

              <button
                className={`upgrade-btn ${plan.id === 'pro' ? 'pro' : ''}`}
                onClick={() => (plan.id === 'free' ? handleActivateFreeTrial() : handleSelectPlan(plan.id))}
                disabled={plan.buttonDisabled || isSubmitting || isActivatingFree}
              >
                {plan.id === 'free' && isActivatingFree
                  ? 'Activating...'
                  : (plan.buttonDisabled && plan.id === 'free' ? 'Current Plan' : `Choose ${plan.name}`)}
              </button>
            </div>
          ))}
        </div>

        <div className="pricing-extra-actions">
          <button
            type="button"
            className="compare-btn"
            onClick={() => setShowComparison((prev) => !prev)}
          >
            Compare All Plans
          </button>
        </div>

        {showComparison && (
          <div className="comparison-panel" aria-live="polite">
            <h3>Full Plan Comparison</h3>
            <div className="comparison-grid">
              {currentPlans.map((plan) => (
                <div key={`compare-${plan.id}`} className="comparison-col">
                  <h4>{plan.name}</h4>
                  <ul>
                    {plan.features.map((feature) => (
                      <li key={`${plan.id}-${feature.name}`} className={feature.included ? 'included' : 'excluded'}>
                        {feature.included ? '✓' : '✕'} {feature.name}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="trust-indicators">
          <div className="trust-item">✓ Secure billing</div>
          <div className="trust-item">✓ Cancel anytime</div>
          <div className="trust-item">✓ No hidden fees</div>
        </div>

        {selectedPlan && selectedPlan !== 'free' && (
          <div className="payment-modal-overlay" onClick={() => setSelectedPlan(null)}>
            <div className={`payment-modal ${paymentStep === 'payment' ? 'payment-modal--form' : ''}`} onClick={(e) => e.stopPropagation()}>
              <button className="close-btn" onClick={() => setSelectedPlan(null)}>✕</button>
              
              {paymentStep === 'confirm' && (
                <>
                  <h2>Confirm Your Upgrade</h2>
                  <div className="modal-details">
                    <div className="detail-row">
                      <span>Plan:</span>
                      <strong>{currentPlans.find(p => p.id === selectedPlan)?.name}</strong>
                    </div>
                    <div className="detail-row">
                      <span>Price:</span>
                      <strong>
                        {currentPlans.find(p => p.id === selectedPlan)?.price}
                      </strong>
                    </div>
                  </div>

                  <div className="modal-qr">
                    <p>Scan the QR code to proceed with payment:</p>
                    <div className="qr-code-wrapper">
                      <QRCodeSVG 
                        value={generateUpiUrl(selectedPlan)}
                        size={120}
                        level="H"
                        includeMargin={true}
                        bgColor="#ffffff"
                        fgColor="#000000"
                      />
                    </div>
                    <div className="upi-payment-info">
                      <p className="upi-apps-list">Pay with GPay • PhonePe • Paytm • BHIM</p>
                    </div>
                  </div>

                  <div className="modal-actions">
                    <button className="cancel-btn" onClick={() => setSelectedPlan(null)}>Cancel</button>
                    <button
                      className="confirm-btn"
                      onClick={handleActivate}
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? 'Processing...' : 'Next: Enter Transaction ID'}
                    </button>
                  </div>
                </>
              )}

              {paymentStep === 'payment' && (
                <>
                  <h2>Enter Transaction Details</h2>
                  {error && <div className="modal-error">{error}</div>}
                  
                  <form onSubmit={handleConfirmPayment} className="payment-form">
                    <div className="form-row two-cols">
                      <div className="form-group">
                        <label>Name</label>
                        <input
                          type="text"
                          value={payerName}
                          onChange={(e) => setPayerName(e.target.value)}
                          placeholder="Enter your name"
                          required
                          disabled={isSubmitting}
                        />
                      </div>

                      <div className="form-group">
                        <label>Email</label>
                        <input
                          type="email"
                          value={payerEmail}
                          onChange={(e) => setPayerEmail(e.target.value)}
                          placeholder="Enter your email"
                          required
                          disabled={isSubmitting}
                        />
                      </div>
                    </div>

                    <div className="form-row two-cols">
                      <div className="form-group">
                        <label>Selected Plan</label>
                        <input
                          type="text"
                          value={currentPlans.find((p) => p.id === selectedPlan)?.name || selectedPlan}
                          readOnly
                          disabled
                        />
                      </div>

                      <div className="form-group">
                        <label>Transaction ID / UTR Number</label>
                        <input
                          type="text"
                          value={transactionId}
                          onChange={(e) => setTransactionId(e.target.value)}
                          placeholder="Enter transaction ID"
                          required
                          disabled={isSubmitting}
                        />
                      </div>
                    </div>

                    <p className="helper-text helper-text-inline">
                      Enter the transaction ID you received after completing the UPI payment.
                    </p>

                    <div className="form-row">
                      <div className="form-group form-group-full">
                        <label>Upload Screenshot (Optional)</label>
                        <input
                          id="payment-screenshot"
                          className="upload-input"
                          type="file"
                          accept="image/*"
                          onChange={handleScreenshotChange}
                          disabled={isSubmitting}
                        />
                        <div className="upload-control">
                          <label htmlFor="payment-screenshot" className="upload-btn">
                            Upload screenshot
                          </label>
                          <span className="upload-file-name">{screenshotName || 'No file selected'}</span>
                        </div>
                        <p className="helper-text">PNG/JPG, max 1MB</p>
                      </div>
                    </div>

                    <div className="modal-actions">
                      <button 
                        type="button"
                        className="cancel-btn" 
                        onClick={() => setPaymentStep('confirm')}
                        disabled={isSubmitting}
                      >
                        Back
                      </button>
                      <button
                        type="submit"
                        className="confirm-btn"
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? 'Processing Payment...' : 'Confirm Payment'}
                      </button>
                    </div>
                  </form>
                </>
              )}

              {paymentStep === 'success' && (
                <>
                  <div style={{ textAlign: 'center', padding: '20px' }}>
                    <div style={{ fontSize: '48px', marginBottom: '16px' }}>✓</div>
                    <h2>Payment Successful!</h2>
                    <p style={{ color: '#666', marginTop: '12px' }}>
                      Your subscription request is under admin review. You'll be notified once it's approved.
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </main>

      {toast.open && (
        <div className={`subscription-toast ${toast.type}`} role="status" aria-live="polite">
          <div className="subscription-toast-body">
            <p className="subscription-toast-title">{toast.title}</p>
            {toast.description && (
              <p className="subscription-toast-desc">{toast.description}</p>
            )}
          </div>
          <button
            type="button"
            className="subscription-toast-btn"
            onClick={() => setToast((prev) => ({ ...prev, open: false }))}
          >
            OK
          </button>
        </div>
      )}

      <div className="chat-widget" aria-label="Plan assistant">
        {isAssistantOpen && (
          <aside className="chat-panel" aria-live="polite">
            <div className="chat-header">
              <div className="assistant-title">Ask about our plans</div>
              <button
                type="button"
                className="chat-close-btn"
                onClick={() => setIsAssistantOpen(false)}
                aria-label="Close chat"
              >
                ✕
              </button>
            </div>
            <input
              type="text"
              value={assistantQuestion}
              onChange={(e) => setAssistantQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAskAssistant();
                }
              }}
              placeholder="Which plan is best for 2 stores?"
            />
            <button type="button" className="chat-send-btn" onClick={handleAskAssistant}>Ask</button>
            {assistantReply && <p className="assistant-reply">{assistantReply}</p>}
          </aside>
        )}

        <button
          type="button"
          className="chat-trigger-btn"
          onClick={() => setIsAssistantOpen((prev) => !prev)}
          aria-expanded={isAssistantOpen}
          aria-label="Toggle plan chat"
        >
          💬 Chat
        </button>
      </div>

      <Footer />
    </div>
  );
}

export default Subscription;

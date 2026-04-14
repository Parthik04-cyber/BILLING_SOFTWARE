import React from 'react';
import { Link } from 'react-router-dom';
import heroMockup from './hero-dashboard.svg';
import Footer from '../Footer/Footer';
import './Landing.css';

const features = [
  {
    title: 'GST Ready Billing',
    points: ['Auto GST calculation', 'PDF invoice download', 'HSN/SAC support'],
    icon: (
      <svg viewBox="0 0 24 24" role="img" aria-hidden="true">
        <path d="M6.75 3.75h10.5A2.25 2.25 0 0 1 19.5 6v12a2.25 2.25 0 0 1-2.25 2.25H6.75A2.25 2.25 0 0 1 4.5 18V6a2.25 2.25 0 0 1 2.25-2.25Zm0 1.5A.75.75 0 0 0 6 6v12c0 .41.34.75.75.75h10.5A.75.75 0 0 0 18 18V6a.75.75 0 0 0-.75-.75H6.75Zm2.5 3.5h5.5a.75.75 0 0 1 0 1.5h-5.5a.75.75 0 0 1 0-1.5Zm0 3.5h7.5a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1 0-1.5Z" />
      </svg>
    )
  },
  {
    title: 'Inventory Management',
    points: ['Auto stock deduction', 'Low stock alerts', 'Purchase tracking'],
    icon: (
      <svg viewBox="0 0 24 24" role="img" aria-hidden="true">
        <path d="M4.5 7.5 12 3l7.5 4.5v9L12 21l-7.5-4.5v-9Zm7.5-2.7-5.7 3.4L12 11.4l5.7-3.2L12 4.8Zm-6 5.8v4.8l5.25 3.15v-4.8L6 10.6Zm6.75 8.05 5.25-3.15v-4.8l-5.25 3.15v4.8Z" />
      </svg>
    )
  },
  {
    title: 'Smart Payments',
    points: ['Partial payments', 'Balance tracking', 'Payment reminders'],
    icon: (
      <svg viewBox="0 0 24 24" role="img" aria-hidden="true">
        <path d="M4.5 6.75h15A2.25 2.25 0 0 1 21.75 9v6A2.25 2.25 0 0 1 19.5 17.25h-15A2.25 2.25 0 0 1 2.25 15V9A2.25 2.25 0 0 1 4.5 6.75Zm0 1.5A.75.75 0 0 0 3.75 9v.75h16.5V9a.75.75 0 0 0-.75-.75h-15Zm15 7.5a.75.75 0 0 0 .75-.75v-3.75H3.75V15c0 .41.34.75.75.75h15Zm-9.75-2.5h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1 0-1.5Z" />
      </svg>
    )
  },
  {
    title: 'Real-time Analytics',
    points: ['Revenue trends', 'Top products', 'Customer insights'],
    icon: (
      <svg viewBox="0 0 24 24" role="img" aria-hidden="true">
        <path d="M5 5.25A.75.75 0 0 1 5.75 6v11.25h12.5a.75.75 0 0 1 0 1.5H5.75A.75.75 0 0 1 5 18V6a.75.75 0 0 1 .75-.75Zm3.5 9a.75.75 0 0 1-.75-.75V9a.75.75 0 0 1 1.5 0v4.5a.75.75 0 0 1-.75.75Zm4 0a.75.75 0 0 1-.75-.75V7a.75.75 0 0 1 1.5 0v6.5a.75.75 0 0 1-.75.75Zm4 0a.75.75 0 0 1-.75-.75V10a.75.75 0 0 1 1.5 0v3.5a.75.75 0 0 1-.75.75Z" />
      </svg>
    )
  }
];

const pricingPlans = [
  {
    name: 'Free',
    tone: 'dark',
    price: '₹0',
    period: '/ trial',
    description: 'Read-only dashboard for getting started.',
    cta: 'Start Trial',
    ctaClass: 'lp-button lp-button-outline lp-price-cta lp-price-cta-subtle',
    features: [
      { label: 'Read-only dashboard', type: 'check' },
      { label: 'View products & customers', type: 'check' },
      { label: 'Reports preview', type: 'check' },
      { label: 'No add/edit/delete', type: 'check' },
      { label: 'No invoice generation', type: 'cross' },
      { label: 'No GST billing', type: 'cross' },
      { label: 'No export', type: 'cross' },
      { label: 'No multi-user', type: 'cross' }
    ]
  },
  {
    name: 'Medium',
    tone: 'standard',
    price: '₹1',
    period: '/ month (incl. GST)',
    description: 'Built for small teams that need core billing tools.',
    cta: 'Get Started',
    ctaClass: 'lp-button lp-button-outline lp-price-cta lp-price-cta-light',
    features: [
      { label: 'GST billing', type: 'check' },
      { label: 'Customer management', type: 'check' },
      { label: 'Product management', type: 'check' },
      { label: 'PDF export', type: 'check' },
      { label: 'Partial payments', type: 'check' },
      { label: 'Limited invoices (1000/month)', type: 'check' },
      { label: 'Email support', type: 'check' },
      { label: 'No AI insights', type: 'cross' },
      { label: 'No advanced analytics', type: 'cross' }
    ]
  },
  {
    name: 'Pro',
    tone: 'highlight',
    price: '₹3',
    period: '/ month (incl. GST)',
    description: 'For growing stores that need automation and deeper control.',
    cta: 'Upgrade Now',
    ctaClass: 'lp-button lp-button-gradient lp-price-cta lp-price-cta-solid',
    badge: 'Most Popular',
    features: [
      { label: 'Everything in Medium', type: 'check' },
      { label: 'Unlimited invoices', type: 'check' },
      { label: 'Advanced analytics', type: 'check' },
      { label: 'Multi-user roles', type: 'check' },
      { label: 'Auto backup', type: 'check' },
      { label: 'Payment aging reports', type: 'check' },
      { label: 'Priority support', type: 'check' },
      { label: 'Advanced export', type: 'check' }
    ]
  }
];

const renderFeatureIcon = (type) => {
  if (type === 'cross') {
    return (
      <span className="lp-cross" aria-hidden="true">
        <svg viewBox="0 0 20 20" role="img" aria-hidden="true">
          <path d="M5.3 4.3a1 1 0 0 0-1.4 1.4L8.6 10l-4.7 4.3a1 1 0 0 0 1.4 1.4L10 11.4l4.7 4.3a1 1 0 0 0 1.4-1.4L11.4 10l4.7-4.3a1 1 0 0 0-1.4-1.4L10 8.6 5.3 4.3Z" />
        </svg>
      </span>
    );
  }

  return (
    <span className="lp-check" aria-hidden="true">
      <svg viewBox="0 0 20 20" role="img" aria-hidden="true">
        <path d="m8.4 13.4-3-3a1 1 0 0 0-1.4 1.4l3.7 3.7a1 1 0 0 0 1.4 0l7.2-7.2a1 1 0 0 0-1.4-1.4l-6.5 6.5Z" />
      </svg>
    </span>
  );
};

function Landing() {
  return (
    <div className="landing-page">
      <div className="landing-bg" aria-hidden="true">
        <span className="orb orb-one"></span>
        <span className="orb orb-two"></span>
        <span className="orb orb-three"></span>
      </div>

      <header className="lp-header">
        <div className="lp-container lp-header-inner">
          <div className="lp-logo">
            <span className="lp-logo-mark"></span>
            <span className="lp-logo-text">KRISHAN Billing</span>
          </div>
          <nav className="lp-nav">
            <a href="#features">Features</a>
            <a href="#pricing">Pricing</a>
            <a href="#cta">Demo</a>
          </nav>
          <div className="lp-actions">
            <Link className="lp-link" to="/login">Login</Link>
            <Link className="lp-button lp-button-solid" to="/login">Get Started</Link>
          </div>
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-container lp-hero-grid">
          <div className="lp-hero-copy">
            <span className="lp-badge">Built for Indian retailers</span>
            <h1>Smart GST Billing &amp; Inventory for Modern Stores</h1>
            <p>
              GST billing, stock management, and real-time analytics built for Indian retailers.
            </p>
            <div className="lp-hero-actions">
              <Link className="lp-button lp-button-gradient" to="/login">Start Free Trial</Link>
              <Link className="lp-button lp-button-outline" to="/login">Watch Demo</Link>
            </div>
          </div>
          <div className="lp-hero-visual">
            <figure className="lp-mockup">
              <img
                className="lp-hero-image"
                src={heroMockup}
                alt="KRISHAN Billing dashboard preview"
                loading="lazy"
              />
            </figure>
          </div>
        </div>
      </section>

      <section id="features" className="lp-section">
        <div className="lp-container">
          <div className="lp-section-heading">
            <h2>Everything you need to run your store</h2>
            <p>Four focused modules that remove manual work and keep your team aligned.</p>
          </div>
          <div className="lp-grid">
            {features.map((feature) => (
              <div key={feature.title} className="lp-card">
                <div className="lp-card-icon">{feature.icon}</div>
                <h3>{feature.title}</h3>
                <ul>
                  {feature.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="lp-section lp-section-muted">
        <div className="lp-container">
          <div className="lp-section-heading">
            <h2>Simple &amp; Transparent Pricing</h2>
            <p>Choose a plan that fits your business needs.</p>
          </div>

          <div className="lp-pricing" aria-label="Pricing and subscription plans">
            {pricingPlans.map((plan) => (
              <article
                key={plan.name}
                className={`lp-price-card ${plan.tone} ${plan.tone === 'highlight' ? 'highlight' : ''}`}
              >
                {plan.badge ? <span className="lp-tag">{plan.badge}</span> : null}

                <div className="lp-price-header">
                  <h3>{plan.name}</h3>
                  <div className="lp-price" aria-label={`${plan.price} ${plan.period}`}>
                    <span className="lp-currency">{plan.price}</span>
                    <span className="lp-period">{plan.period}</span>
                  </div>
                  <p className="lp-plan-desc">{plan.description}</p>
                </div>

                <ul className="lp-features-list">
                  {plan.features.map((feature) => (
                    <li key={feature.label} className={feature.type === 'cross' ? 'excluded' : ''}>
                      {renderFeatureIcon(feature.type)}
                      <span>{feature.label}</span>
                    </li>
                  ))}
                </ul>

                <Link className={plan.ctaClass} to="/login">
                  {plan.cta}
                </Link>
              </article>
            ))}
          </div>

          <div className="lp-pricing-note" aria-label="Pricing assurances">
            <span>✔ No hidden charges</span>
            <span>✔ Cancel anytime</span>
            <span>✔ 7-day free trial</span>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

export default Landing;

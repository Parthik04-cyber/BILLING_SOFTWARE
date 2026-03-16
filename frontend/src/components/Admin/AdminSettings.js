import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import './AdminSettings.css';

function AdminSettings() {
  const [activeTab, setActiveTab] = useState('general');
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [logo, setLogo] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');

  const [settings, setSettings] = useState({
    platformName: 'Krishna Billing',
    supportEmail: 'support@krishnabilling.com',
    contactNumber: '+91 1234567890',
    defaultCurrency: '₹',
    gstPercentage: '18',
    // Payments tab
    upiEnabled: true,
    cardPaymentEnabled: true,
    minimumAmount: '100',
    maximumAmount: '100000',
    paymentGateway: 'razorpay',
    // Subscriptions tab
    trialDays: '14',
    autoRenewal: true,
    cancellationAllowed: true,
    // Security tab
    sessionTimeout: '30',
    passwordExpiry: '90',
    twoFactorEnabled: false,
    // Advanced tab
    maintenanceMode: false,
    maintenanceMessage: 'We are currently undergoing maintenance',
    logLevel: 'info',
  });

  // Fetch settings if they exist
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await api.get('/admin/settings');
        if (response.data) {
          setSettings((prev) => ({ ...prev, ...response.data }));
        }
      } catch (err) {
        console.error('Failed to load settings:', err);
      }
    };
    fetchSettings();
  }, []);

  const handleInputChange = (field, value) => {
    setSettings((prev) => ({
      ...prev,
      [field]: value,
    }));
    setSaved(false);
  };

  const handleLogoChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      setLogo(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoPreview(reader.result);
      };
      reader.readAsDataURL(file);
      setSaved(false);
    }
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const formData = new FormData();
      Object.keys(settings).forEach((key) => {
        formData.append(key, settings[key]);
      });
      if (logo) {
        formData.append('logo', logo);
      }

      await api.post('/admin/settings', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error('Failed to save settings:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    if (window.confirm('Are you sure you want to reset all changes?')) {
      setLogo(null);
      setLogoPreview('');
      setSaved(false);
    }
  };

  return (
    <div className="admin-section">
      {/* Header */}
      <div className="settings-header">
        <div className="settings-title">
          <h1>System Settings</h1>
          <p>Configure system-wide controls, platform options</p>
        </div>
        <div className="settings-actions">
          <button className="btn-outline" onClick={handleReset}>
            Reset
          </button>
          <button className="btn-primary" onClick={handleSave} disabled={loading}>
            {loading ? 'Saving...' : 'Save Changes'}
          </button>
          {saved && <span className="saved-indicator">✓ Saved</span>}
        </div>
      </div>

      {/* Tabs */}
      <div className="settings-tabs">
        <button
          className={`tab ${activeTab === 'general' ? 'active' : ''}`}
          onClick={() => setActiveTab('general')}
        >
          General
        </button>
        <button
          className={`tab ${activeTab === 'payments' ? 'active' : ''}`}
          onClick={() => setActiveTab('payments')}
        >
          Payments
        </button>
        <button
          className={`tab ${activeTab === 'subscriptions' ? 'active' : ''}`}
          onClick={() => setActiveTab('subscriptions')}
        >
          Subscriptions
        </button>
        <button
          className={`tab ${activeTab === 'security' ? 'active' : ''}`}
          onClick={() => setActiveTab('security')}
        >
          Security
        </button>
        <button
          className={`tab ${activeTab === 'advanced' ? 'active' : ''}`}
          onClick={() => setActiveTab('advanced')}
        >
          Advanced
        </button>
      </div>

      {/* Content */}
      <div className="settings-content">
        {/* General Tab */}
        {activeTab === 'general' && (
          <div className="settings-card">
            <div className="settings-section">
              <h2>Platform Information</h2>

              {/* Platform Name */}
              <div className="settings-group">
                <label className="setting-label">Platform Name</label>
                <input
                  type="text"
                  className="setting-input"
                  value={settings.platformName}
                  onChange={(e) => handleInputChange('platformName', e.target.value)}
                  placeholder="Enter platform name"
                />
              </div>

              {/* Logo Upload */}
              <div className="settings-group">
                <label className="setting-label">Logo Upload</label>
                <div className="logo-section">
                  {logoPreview ? (
                    <img src={logoPreview} alt="Logo Preview" className="logo-preview" />
                  ) : (
                    <div className="logo-display">
                      <div className="logo-icon">K</div>
                      <span>Krishna Billing</span>
                    </div>
                  )}
                  <div className="logo-controls">
                    <input
                      type="file"
                      id="logo-upload"
                      accept="image/*"
                      onChange={handleLogoChange}
                      style={{ display: 'none' }}
                    />
                    <button
                      className="btn-secondary"
                      onClick={() => document.getElementById('logo-upload').click()}
                    >
                      Upload New Logo
                    </button>
                    <p className="file-help">JPG, PNG, GIF. Max 2MB</p>
                  </div>
                </div>
              </div>

              {/* Support Email */}
              <div className="settings-group">
                <label className="setting-label">Support Email</label>
                <input
                  type="email"
                  className="setting-input"
                  value={settings.supportEmail}
                  onChange={(e) => handleInputChange('supportEmail', e.target.value)}
                  placeholder="support@example.com"
                />
              </div>

              {/* Contact Number */}
              <div className="settings-group">
                <label className="setting-label">Contact Number</label>
                <input
                  type="tel"
                  className="setting-input"
                  value={settings.contactNumber}
                  onChange={(e) => handleInputChange('contactNumber', e.target.value)}
                  placeholder="+91 1234567890"
                />
              </div>

              {/* Default Currency */}
              <div className="settings-group">
                <label className="setting-label">Default Currency</label>
                <select
                  className="setting-input"
                  value={settings.defaultCurrency}
                  onChange={(e) => handleInputChange('defaultCurrency', e.target.value)}
                >
                  <option value="₹">INR (₹)</option>
                  <option value="$">USD ($)</option>
                  <option value="€">EUR (€)</option>
                  <option value="£">GBP (£)</option>
                </select>
              </div>

              {/* GST Percentage */}
              <div className="settings-group">
                <label className="setting-label">GST %</label>
                <input
                  type="number"
                  className="setting-input"
                  value={settings.gstPercentage}
                  onChange={(e) => handleInputChange('gstPercentage', e.target.value)}
                  placeholder="18"
                  min="0"
                  max="100"
                />
              </div>
            </div>

            <div className="settings-footer">
              <button className="btn-primary" onClick={handleSave} disabled={loading}>
                {loading ? 'Saving...' : 'Save General Settings'}
              </button>
            </div>
          </div>
        )}

        {/* Payments Tab */}
        {activeTab === 'payments' && (
          <div className="settings-card">
            <div className="settings-section">
              <h2>Payment Configuration</h2>

              <div className="settings-group">
                <label className="setting-label">Payment Gateway</label>
                <select
                  className="setting-input"
                  value={settings.paymentGateway}
                  onChange={(e) => handleInputChange('paymentGateway', e.target.value)}
                >
                  <option value="razorpay">Razorpay</option>
                  <option value="stripe">Stripe</option>
                  <option value="paypal">PayPal</option>
                </select>
              </div>

              <div className="settings-group">
                <label className="setting-label">Minimum Amount</label>
                <input
                  type="number"
                  className="setting-input"
                  value={settings.minimumAmount}
                  onChange={(e) => handleInputChange('minimumAmount', e.target.value)}
                  placeholder="100"
                />
              </div>

              <div className="settings-group">
                <label className="setting-label">Maximum Amount</label>
                <input
                  type="number"
                  className="setting-input"
                  value={settings.maximumAmount}
                  onChange={(e) => handleInputChange('maximumAmount', e.target.value)}
                  placeholder="100000"
                />
              </div>

              <div className="settings-group">
                <label className="setting-checkbox">
                  <input
                    type="checkbox"
                    checked={settings.upiEnabled}
                    onChange={(e) => handleInputChange('upiEnabled', e.target.checked)}
                  />
                  <span>Enable UPI Payments</span>
                </label>
              </div>

              <div className="settings-group">
                <label className="setting-checkbox">
                  <input
                    type="checkbox"
                    checked={settings.cardPaymentEnabled}
                    onChange={(e) => handleInputChange('cardPaymentEnabled', e.target.checked)}
                  />
                  <span>Enable Card Payments</span>
                </label>
              </div>
            </div>

            <div className="settings-footer">
              <button className="btn-primary" onClick={handleSave} disabled={loading}>
                {loading ? 'Saving...' : 'Save Payment Settings'}
              </button>
            </div>
          </div>
        )}

        {/* Subscriptions Tab */}
        {activeTab === 'subscriptions' && (
          <div className="settings-card">
            <div className="settings-section">
              <h2>Subscription Settings</h2>

              <div className="settings-group">
                <label className="setting-label">Trial Period (Days)</label>
                <input
                  type="number"
                  className="setting-input"
                  value={settings.trialDays}
                  onChange={(e) => handleInputChange('trialDays', e.target.value)}
                  placeholder="14"
                  min="0"
                />
              </div>

              <div className="settings-group">
                <label className="setting-checkbox">
                  <input
                    type="checkbox"
                    checked={settings.autoRenewal}
                    onChange={(e) => handleInputChange('autoRenewal', e.target.checked)}
                  />
                  <span>Enable Auto-Renewal</span>
                </label>
              </div>

              <div className="settings-group">
                <label className="setting-checkbox">
                  <input
                    type="checkbox"
                    checked={settings.cancellationAllowed}
                    onChange={(e) => handleInputChange('cancellationAllowed', e.target.checked)}
                  />
                  <span>Allow User Cancellation</span>
                </label>
              </div>
            </div>

            <div className="settings-footer">
              <button className="btn-primary" onClick={handleSave} disabled={loading}>
                {loading ? 'Saving...' : 'Save Subscription Settings'}
              </button>
            </div>
          </div>
        )}

        {/* Security Tab */}
        {activeTab === 'security' && (
          <div className="settings-card">
            <div className="settings-section">
              <h2>Security Settings</h2>

              <div className="settings-group">
                <label className="setting-label">Session Timeout (Minutes)</label>
                <input
                  type="number"
                  className="setting-input"
                  value={settings.sessionTimeout}
                  onChange={(e) => handleInputChange('sessionTimeout', e.target.value)}
                  placeholder="30"
                  min="5"
                />
              </div>

              <div className="settings-group">
                <label className="setting-label">Password Expiry (Days)</label>
                <input
                  type="number"
                  className="setting-input"
                  value={settings.passwordExpiry}
                  onChange={(e) => handleInputChange('passwordExpiry', e.target.value)}
                  placeholder="90"
                  min="0"
                />
              </div>

              <div className="settings-group">
                <label className="setting-checkbox">
                  <input
                    type="checkbox"
                    checked={settings.twoFactorEnabled}
                    onChange={(e) => handleInputChange('twoFactorEnabled', e.target.checked)}
                  />
                  <span>Require Two-Factor Authentication</span>
                </label>
              </div>
            </div>

            <div className="settings-footer">
              <button className="btn-primary" onClick={handleSave} disabled={loading}>
                {loading ? 'Saving...' : 'Save Security Settings'}
              </button>
            </div>
          </div>
        )}

        {/* Advanced Tab */}
        {activeTab === 'advanced' && (
          <div className="settings-card">
            <div className="settings-section">
              <h2>Advanced Settings</h2>

              <div className="settings-group">
                <label className="setting-label">Log Level</label>
                <select
                  className="setting-input"
                  value={settings.logLevel}
                  onChange={(e) => handleInputChange('logLevel', e.target.value)}
                >
                  <option value="debug">Debug</option>
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                  <option value="error">Error</option>
                </select>
              </div>

              <div className="settings-group">
                <label className="setting-checkbox">
                  <input
                    type="checkbox"
                    checked={settings.maintenanceMode}
                    onChange={(e) => handleInputChange('maintenanceMode', e.target.checked)}
                  />
                  <span>Enable Maintenance Mode</span>
                </label>
              </div>

              {settings.maintenanceMode && (
                <div className="settings-group">
                  <label className="setting-label">Maintenance Message</label>
                  <textarea
                    className="setting-input"
                    value={settings.maintenanceMessage}
                    onChange={(e) => handleInputChange('maintenanceMessage', e.target.value)}
                    placeholder="We are currently undergoing maintenance"
                    rows="3"
                  />
                </div>
              )}
            </div>

            <div className="settings-footer">
              <button className="btn-primary" onClick={handleSave} disabled={loading}>
                {loading ? 'Saving...' : 'Save Advanced Settings'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminSettings;

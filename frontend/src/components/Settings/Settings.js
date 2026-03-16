import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import './Settings.css';

const DEFAULT_COMPANY = {
  name: 'Shree Enterprises',
  phone: '+91 98765 43210',
  email: 'admin@shreeenterprises.com',
  address: '101, Sardar Patel Road, Ahmedabad, India',
  gst: '24ABCDE1234F1Z5'
};

const DEFAULT_BILLING = {
  gstRate: 18,
  invoicePrefix: 'INV-',
  paymentMethod: 'cash',
  currency: 'INR'
};

const DEFAULT_USERS = [
  { id: 1, name: 'Rahul Mehta', email: 'rahul@example.com', role: 'admin', status: 'active' },
  { id: 2, name: 'Sweta Desai', email: 'sweta@example.com', role: 'staff', status: 'active' },
  { id: 3, name: 'Rakesh Agarwal', email: 'rakesh@example.com', role: 'staff', status: 'active' }
];

const DEFAULT_PREFERENCES = {
  theme: 'light',
  dateFormat: 'DD/MM/YYYY',
  language: 'English'
};

function Settings() {
  const [activeTab, setActiveTab] = useState('company');
  const [company, setCompany] = useState(DEFAULT_COMPANY);
  const [billing, setBilling] = useState(DEFAULT_BILLING);
  const [users, setUsers] = useState(DEFAULT_USERS);
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [saveStatus, setSaveStatus] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadSettings = async () => {
      try {
        const response = await api.get('/settings/me');
        if (!isMounted) return;

        const data = response?.data || {};
        setCompany(data.company || DEFAULT_COMPANY);
        setBilling(data.billing || DEFAULT_BILLING);
        setPreferences(data.preferences || DEFAULT_PREFERENCES);
      } catch (error) {
        if (isMounted) {
          setSaveStatus('Unable to load settings');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    loadSettings();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    setSaveStatus('');

    try {
      const response = await api.put('/settings/me', {
        company,
        billing: {
          ...billing,
          gstRate: Number(billing.gstRate)
        },
        preferences
      });

      const data = response?.data || {};
      setCompany(data.company || company);
      setBilling(data.billing || billing);
      setPreferences(data.preferences || preferences);
      setSaveStatus('Changes saved');
    } catch (error) {
      setSaveStatus('Failed to save changes');
    } finally {
      setIsSaving(false);
      setTimeout(() => setSaveStatus(''), 2500);
    }
  };

  const updateUser = (id, updates) => {
    setUsers((prev) => prev.map((user) => (user.id === id ? { ...user, ...updates } : user)));
  };

  return (
    <div className="settings-shell">
      <div className="settings-container">
        <header className="settings-hero">
          <h1 className="settings-title">Settings</h1>
        </header>

        <div className="settings-tabs">
          <button type="button" className={activeTab === 'company' ? 'active' : ''} onClick={() => setActiveTab('company')}>
            Company Details
          </button>
          <button type="button" className={activeTab === 'billing' ? 'active' : ''} onClick={() => setActiveTab('billing')}>
            Billing & Tax
          </button>
          <button type="button" className={activeTab === 'users' ? 'active' : ''} onClick={() => setActiveTab('users')}>
            Users & Roles
          </button>
          <button type="button" className={activeTab === 'preferences' ? 'active' : ''} onClick={() => setActiveTab('preferences')}>
            Preferences
          </button>
        </div>

        {activeTab === 'company' && (
          <section className="settings-grid">
            <div className="settings-card">
              <div className="card-header">
                <div>
                  <h2>Company Information</h2>
                  <p>Keep your business details updated.</p>
                </div>
              </div>
              <div className="form-grid">
                <label>
                  Company Name
                  <input
                    type="text"
                    value={company.name}
                    onChange={(event) => setCompany({ ...company, name: event.target.value })}
                  />
                </label>
                <label>
                  Phone Number
                  <input
                    type="text"
                    value={company.phone}
                    onChange={(event) => setCompany({ ...company, phone: event.target.value })}
                  />
                </label>
                <label>
                  Email Address
                  <input
                    type="email"
                    value={company.email}
                    onChange={(event) => setCompany({ ...company, email: event.target.value })}
                  />
                </label>
                <label className="full">
                  Company Address
                  <input
                    type="text"
                    value={company.address}
                    onChange={(event) => setCompany({ ...company, address: event.target.value })}
                  />
                </label>
                <label>
                  GST Number
                  <input
                    type="text"
                    value={company.gst}
                    onChange={(event) => setCompany({ ...company, gst: event.target.value })}
                  />
                </label>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'billing' && (
          <section className="settings-grid">
            <div className="settings-card">
              <div className="card-header">
                <div>
                  <h2>Billing & Tax Settings</h2>
                  <p>Configure defaults for billing and tax calculations.</p>
                </div>
              </div>
              <div className="form-grid">
                <label>
                  GST (%)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={billing.gstRate}
                    onChange={(event) => setBilling({ ...billing, gstRate: event.target.value })}
                  />
                </label>
                <label>
                  Invoice Prefix
                  <input
                    type="text"
                    value={billing.invoicePrefix}
                    onChange={(event) => setBilling({ ...billing, invoicePrefix: event.target.value })}
                  />
                </label>
                <label>
                  Default Payment Method
                  <select
                    value={billing.paymentMethod}
                    onChange={(event) => setBilling({ ...billing, paymentMethod: event.target.value })}
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="card">Card</option>
                  </select>
                </label>
                <label>
                  Currency
                  <select
                    value={billing.currency}
                    onChange={(event) => setBilling({ ...billing, currency: event.target.value })}
                  >
                    <option value="INR">₹ INR</option>
                  </select>
                </label>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'users' && (
          <section className="settings-grid">
            <div className="settings-card">
              <div className="card-header">
                <div>
                  <h2>User & Access Settings</h2>
                  <p>Manage team access and permissions.</p>
                </div>
                <button type="button" className="primary">+ Add User</button>
              </div>
              <div className="table">
                <div className="table-head">
                  <span>Name</span>
                  <span>Email</span>
                  <span>Role</span>
                  <span>Status</span>
                  <span>Action</span>
                </div>
                {users.map((user) => (
                  <div key={user.id} className="table-row">
                    <strong>{user.name}</strong>
                    <span>{user.email}</span>
                    <select
                      value={user.role}
                      onChange={(event) => updateUser(user.id, { role: event.target.value })}
                    >
                      <option value="admin">Admin</option>
                      <option value="staff">Staff</option>
                    </select>
                    <select
                      value={user.status}
                      onChange={(event) => updateUser(user.id, { status: event.target.value })}
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                    <button type="button" className="ghost">Edit</button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'preferences' && (
          <section className="settings-grid">
            <div className="settings-card">
              <div className="card-header">
                <div>
                  <h2>App Preferences</h2>
                  <p>Customize how the app appears and behaves.</p>
                </div>
              </div>
              <div className="form-grid">
                <div className="toggle-group">
                  <span>Theme</span>
                  <div className="toggle-buttons">
                    <button
                      type="button"
                      className={preferences.theme === 'light' ? 'active' : ''}
                      onClick={() => setPreferences({ ...preferences, theme: 'light' })}
                    >
                      Light
                    </button>
                    <button
                      type="button"
                      className={preferences.theme === 'dark' ? 'active' : ''}
                      onClick={() => setPreferences({ ...preferences, theme: 'dark' })}
                    >
                      Dark
                    </button>
                  </div>
                </div>
                <label>
                  Date Format
                  <select
                    value={preferences.dateFormat}
                    onChange={(event) => setPreferences({ ...preferences, dateFormat: event.target.value })}
                  >
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  </select>
                </label>
                <label>
                  Language
                  <select
                    value={preferences.language}
                    onChange={(event) => setPreferences({ ...preferences, language: event.target.value })}
                  >
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Gujarati">Gujarati</option>
                  </select>
                </label>
              </div>
            </div>
          </section>
        )}

        <div className="settings-footer">
          {saveStatus && <span className="save-status">{saveStatus}</span>}
          <button type="button" className="primary" onClick={handleSave} disabled={isSaving || isLoading}>
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default Settings;

import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import './Customers.css';

const defaultFormData = {
  name: '',
  email: '',
  phone: '',
  customerType: 'regular',
  creditLimit: '',
  gstType: 'unregistered',
  gstNumber: '',
  address: { street: '', city: '', state: '', zipCode: '', country: '' }
};

function Customers() {
  const [customers, setCustomers] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [formData, setFormData] = useState(defaultFormData);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeType, setActiveType] = useState('all');

  useEffect(() => {
    fetchCustomers();
    fetchInvoices();
  }, []);

  const fetchCustomers = async () => {
    try {
      const response = await api.get('/customers');
      setCustomers(response.data);
    } catch (error) {
      console.error('Error fetching customers:', error);
      setError('Failed to load customers');
    }
  };

  const fetchInvoices = async () => {
    try {
      const response = await api.get('/invoices');
      setInvoices(response.data);
    } catch (error) {
      console.error('Error fetching invoices:', error);
    }
  };

  const normalizeCustomerForm = (customer = {}) => ({
    name: customer.name || '',
    email: customer.email || '',
    phone: customer.phone || '',
    customerType: customer.customerType || 'regular',
    creditLimit: customer.creditLimit ?? '',
    gstType: customer.gstType || 'unregistered',
    gstNumber: customer.gstNumber || '',
    address: {
      street: customer.address?.street || '',
      city: customer.address?.city || '',
      state: customer.address?.state || '',
      zipCode: customer.address?.zipCode || '',
      country: customer.address?.country || ''
    }
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.customerType === 'credit' && !String(formData.creditLimit).trim()) {
      setError('Credit limit is required for credit customers.');
      return;
    }

    const payload = {
      ...formData,
      creditLimit: formData.customerType === 'credit' ? Number(formData.creditLimit) : 0
    };
    
    try {
      if (editingId) {
        await api.put(`/customers/${editingId}`, payload);
      } else {
        await api.post('/customers', payload);
      }
      fetchCustomers();
      resetForm();
    } catch (error) {
      console.error('Error saving customer:', error);
      setError(error.response?.data?.message || 'Failed to save customer');
    }
  };

  const handleEdit = (customer) => {
    setFormData(normalizeCustomerForm(customer));
    setEditingId(customer._id);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this customer?')) {
      try {
        await api.delete(`/customers/${id}`);
        fetchCustomers();
        if (editingId === id) {
          resetForm();
        }
      } catch (error) {
        console.error('Error deleting customer:', error);
      }
    }
  };

  const resetForm = () => {
    setFormData(defaultFormData);
    setEditingId(null);
  };

  const totalCustomers = customers.length;
  const cityCount = new Set(
    customers
      .map((customer) => customer.address?.city)
      .filter((city) => Boolean(city))
  ).size;
  const profilesReady = customers.filter((customer) => (
    customer.name && customer.phone && customer.address?.city && customer.address?.state
  )).length;

  const normalizedInvoices = useMemo(() => {
    return invoices.map((invoice) => ({
      ...invoice,
      normalizedEmail: invoice.customerEmail?.toLowerCase().trim() || '',
      normalizedPhone: String(invoice.customerPhone || '').replace(/\D/g, ''),
      normalizedName: invoice.customerName?.toLowerCase().trim() || ''
    }));
  }, [invoices]);

  const getCustomerMatchKeys = (customer) => ({
    email: customer.email?.toLowerCase().trim() || '',
    phone: String(customer.phone || '').replace(/\D/g, ''),
    name: customer.name?.toLowerCase().trim() || ''
  });

  const getCustomerInvoices = (customer) => {
    const keys = getCustomerMatchKeys(customer);
    return normalizedInvoices.filter((invoice) => (
      (keys.email && invoice.normalizedEmail === keys.email)
      || (keys.phone && invoice.normalizedPhone === keys.phone)
      || (keys.name && invoice.normalizedName === keys.name)
    ));
  };

  const getOutstandingBalance = (customer) => {
    const customerInvoices = getCustomerInvoices(customer);
    return customerInvoices.reduce((sum, invoice) => {
      const total = Number(invoice.total || 0);
      const paid = invoice.status === 'paid' && !Number.isFinite(Number(invoice.paidAmount))
        ? total
        : Number(invoice.paidAmount || 0);
      const remaining = Math.max(total - paid, 0);
      return sum + remaining;
    }, 0);
  };

  const getLastPurchaseDate = (customer) => {
    const customerInvoices = getCustomerInvoices(customer);
    if (customerInvoices.length === 0) {
      return null;
    }
    const latest = customerInvoices.reduce((latestInvoice, invoice) => {
      const latestTime = new Date(latestInvoice.invoiceDate || latestInvoice.createdAt).getTime();
      const currentTime = new Date(invoice.invoiceDate || invoice.createdAt).getTime();
      return currentTime > latestTime ? invoice : latestInvoice;
    }, customerInvoices[0]);
    return latest.invoiceDate || latest.createdAt;
  };

  const filteredCustomers = customers.filter((customer) => {
    const search = searchTerm.trim().toLowerCase();
    const matchesSearch = !search || [customer.name, customer.phone, customer.email]
      .some((value) => String(value || '').toLowerCase().includes(search));
    const matchesType = activeType === 'all' || (customer.customerType || 'regular') === activeType;
    return matchesSearch && matchesType;
  });

  return (
    <div className="customers-shell">
      <header className="customers-hero">
        <div>
          <p className="customers-kicker">Customer Studio</p>
          <h1 className="customers-title">Customers</h1>
          <p className="customers-subtitle">Curate relationships and keep every profile up to date.</p>
        </div>
        <div className="customers-metrics">
          <div className="metric-card">
            <p>Total Customers</p>
            <h3>{totalCustomers}</h3>
          </div>
          <div className="metric-card">
            <p>Cities Covered</p>
            <h3>{cityCount}</h3>
          </div>
          <div className="metric-card">
            <p>Profiles Ready</p>
            <h3>{profilesReady}</h3>
          </div>
        </div>
      </header>

      <div className="customers-layout">
        <section className="customers-form-panel">
          <div className="customers-form-card">
            <div className="form-card-header">
              <div>
                <h2 className="card-title">Add Customer</h2>
              </div>
              {editingId && (
                <button type="button" onClick={resetForm} className="btn-secondary">Cancel</button>
              )}
            </div>
            {error && <div className="error-message">{error}</div>}
            <form onSubmit={handleSubmit} className="customer-form">
              <div className="form-grid">
                <div className="form-group">
                  <label>Customer Name</label>
                  <input
                    type="text"
                    placeholder="Customer Name"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Phone Number</label>
                  <input
                    type="text"
                    placeholder="+91 XXXXX XXXXX"
                    value={formData.phone}
                    onChange={(e) => setFormData({...formData, phone: e.target.value})}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Customer Type</label>
                  <select
                    value={formData.customerType}
                    onChange={(e) => setFormData({ ...formData, customerType: e.target.value })}
                  >
                    <option value="regular">Regular</option>
                    <option value="credit">Credit</option>
                    <option value="wholesale">Wholesale</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Email <span className="optional">(Optional)</span></label>
                  <input
                    type="email"
                    placeholder="customer@example.com"
                    value={formData.email}
                    onChange={(e) => setFormData({...formData, email: e.target.value})}
                  />
                </div>
                <div className="form-group full-span">
                  <label>GST Type</label>
                  <select
                    value={formData.gstType}
                    onChange={(e) => setFormData({ ...formData, gstType: e.target.value })}
                  >
                    <option value="unregistered">Unregistered</option>
                    <option value="registered">Registered</option>
                  </select>
                </div>
                {formData.gstType === 'registered' && (
                  <div className="form-group full-span">
                    <label>GST Number</label>
                    <input
                      type="text"
                      placeholder="22BBBUF5055K1Z0"
                      value={formData.gstNumber}
                      onChange={(e) => setFormData({ ...formData, gstNumber: e.target.value })}
                    />
                  </div>
                )}
              </div>
              <div className="form-actions">
                <button type="submit" className="btn-primary btn-large">{editingId ? 'Save Changes' : 'Save Customer'}</button>
                {editingId && (
                  <button
                    type="button"
                    className="btn-danger"
                    onClick={() => handleDelete(editingId)}
                  >
                    Delete
                  </button>
                )}
              </div>
            </form>
          </div>
        </section>

        <section className="customers-list-panel">
          <div className="customers-list-card">
            <div className="customers-list-header">
              <div>
                <h2 className="card-title">Customer Directory</h2>
                <p className="card-subtitle">Quick view of key contact details.</p>
              </div>
              <span className="customers-count">{totalCustomers} total</span>
            </div>
            <div className="customers-toolbar">
              <div className="search-field">
                <input
                  type="text"
                  placeholder="Search customers..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div className="filter-pills">
                {['all', 'credit', 'wholesale', 'regular'].map((type) => (
                  <button
                    key={type}
                    type="button"
                    className={`filter-pill ${activeType === type ? 'active' : ''}`}
                    onClick={() => setActiveType(type)}
                  >
                    {type === 'all' ? `All (${totalCustomers})` : type}
                  </button>
                ))}
              </div>
            </div>
            <div className="customers-grid">
              {filteredCustomers.length === 0 ? (
                <div className="no-data">No customers found. Add your first customer to get started.</div>
              ) : (
                filteredCustomers.map(customer => {
                  const outstanding = getOutstandingBalance(customer);
                  const lastPurchaseDate = getLastPurchaseDate(customer);
                  return (
                  <div
                    key={customer._id}
                    className={`customer-card ${customer.customerType === 'credit' ? 'customer-card-credit' : ''}`}
                  >
                    <div className="customer-card-header">
                      <div>
                        <p className="customer-name">{customer.name}</p>
                        <p className="customer-meta">{customer.phone}</p>
                      </div>
                      <span className={`customer-type ${customer.customerType || 'regular'}`}>
                        {(customer.customerType || 'regular').toUpperCase()}
                      </span>
                    </div>
                    <div className="customer-details">
                      <div>
                        <span>Outstanding</span>
                        <strong className={outstanding > 0 ? 'balance due' : 'balance'}>
                          {outstanding > 0 ? `₹${outstanding.toFixed(2)}` : 'No balance'}
                        </strong>
                      </div>
                      <div>
                        <span>Last Purchase</span>
                        <strong>
                          {lastPurchaseDate ? new Date(lastPurchaseDate).toLocaleDateString() : '—'}
                        </strong>
                      </div>
                      <div>
                        <span>City</span>
                        <strong>{customer.address?.city || 'Not set'}</strong>
                      </div>
                    </div>
                    <div className="action-buttons">
                      <Link to="/invoices" className="btn-outline">View Bills</Link>
                      <button
                        onClick={() => handleEdit(customer)}
                        className="btn-secondary"
                        type="button"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                );
                })
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Customers;

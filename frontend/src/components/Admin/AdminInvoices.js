import React, { useEffect, useState } from 'react';
import api from '../../services/api';

function AdminInvoices() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadInvoices = async () => {
      try {
        const response = await api.get('/admin/invoices');
        setInvoices(response.data || []);
      } catch (err) {
        console.error('Failed to load admin invoices:', err);
        setError('Failed to load invoices');
      } finally {
        setLoading(false);
      }
    };

    loadInvoices();
  }, []);

  const formatMoney = (value = 0) =>
    `₹${Number(value || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;

  const formatDate = (value) => (value ? new Date(value).toLocaleDateString('en-IN') : 'N/A');

  return (
    <div className="admin-section">
      <header className="section-header">
        <h1>All Invoices</h1>
        <p>System-wide invoice monitoring</p>
      </header>

      {loading ? <div className="loading-state">Loading invoices...</div> : null}
      {error ? <div className="error-state">{error}</div> : null}

      {!loading && !error ? (
        <div className="users-table">
          <div className="table-head">
            <span>Invoice #</span>
            <span>Customer</span>
            <span>Status</span>
            <span>Total</span>
            <span>Created</span>
          </div>
          {invoices.length === 0 ? (
            <div className="empty-state">No invoices found</div>
          ) : (
            invoices.map((invoice) => (
              <div key={invoice._id || invoice.id} className="table-row">
                <strong>{invoice.invoiceNumber || 'N/A'}</strong>
                <span>{invoice.customerName || 'Customer'}</span>
                <span className={`status-badge ${invoice.status || 'pending'}`}>{invoice.status || 'pending'}</span>
                <span>{formatMoney(invoice.total)}</span>
                <span>{formatDate(invoice.createdAt)}</span>
              </div>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}

export default AdminInvoices;

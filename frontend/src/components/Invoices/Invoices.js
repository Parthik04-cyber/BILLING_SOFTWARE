import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import './Invoices.css';

function Invoices() {
  const [invoices, setInvoices] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchInvoices();
  }, []);

  const fetchInvoices = async () => {
    try {
      const response = await api.get('/invoices');
      setInvoices(response.data);
    } catch (error) {
      console.error('Error fetching invoices:', error);
      setError('Failed to load invoices');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this invoice?')) {
      try {
        await api.delete(`/invoices/${id}`);
        fetchInvoices();
      } catch (error) {
        console.error('Error deleting invoice:', error);
        setError('Failed to delete invoice');
      }
    }
  };

  const downloadPDF = async (id, invoiceNumber) => {
    try {
      const response = await api.get(`/invoices/${id}/pdf`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `invoice-${invoiceNumber}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading PDF:', error);
      setError('Failed to download invoice PDF');
    }
  };

  const getStatusClass = (status) => {
    const classes = {
      draft: 'status-draft',
      sent: 'status-sent',
      pending: 'status-pending',
      overdue: 'status-overdue',
      paid: 'status-paid',
      cancelled: 'status-cancelled'
    };
    return classes[status] || '';
  };

  const formatStatusLabel = (status) => ({
    draft: 'Draft',
    sent: 'Sent',
    pending: 'Pending',
    overdue: 'Overdue',
    paid: 'Paid',
    cancelled: 'Cancelled'
  }[status] || status);

  const totalInvoices = invoices.length;
  const totalAmount = invoices.reduce((sum, invoice) => sum + Number(invoice.total || 0), 0);
  const paidCount = invoices.filter((invoice) => invoice.status === 'paid').length;

  return (
    <div className="invoices-shell">
      <header className="invoices-hero">
        <div>
          <p className="invoices-kicker">Billing Desk</p>
          <h1 className="invoices-title">Invoices</h1>
          <p className="invoices-subtitle">Stay ahead of payments and delivery schedules.</p>
        </div>
        <div className="invoices-actions">
          <Link to="/invoices/create" className="primary invoices-create">
            Create Invoice
          </Link>
          <div className="invoices-metrics">
            <div className="metric-card">
              <span>Total Invoices</span>
              <strong>{totalInvoices}</strong>
            </div>
            <div className="metric-card">
              <span>Paid</span>
              <strong>{paidCount}</strong>
            </div>
            <div className="metric-card">
              <span>Volume</span>
              <strong>₹{totalAmount.toFixed(2)}</strong>
            </div>
          </div>
        </div>
      </header>

      {error && <div className="invoice-alert">{error}</div>}

      <div className="invoice-board">
        <div className="invoice-board-header">
          <div>
            <h2>Invoice Timeline</h2>
            <p>Review status, download PDFs, and clear invoices.</p>
          </div>
          <div className="invoice-filters">
            <button type="button" className="filter-chip active">All</button>
            <button type="button" className="filter-chip">Draft</button>
            <button type="button" className="filter-chip">Sent</button>
            <button type="button" className="filter-chip">Paid</button>
          </div>
        </div>
        <div className="invoice-list">
          {invoices.length === 0 ? (
            <div className="no-data">No invoices yet. Create your first invoice to get started.</div>
          ) : (
            invoices.map(invoice => (
              <div key={invoice._id} className="invoice-card">
                <div className="invoice-card-header">
                  <div>
                    <p className="invoice-number">#{invoice.invoiceNumber}</p>
                    <p className="invoice-customer">{invoice.customerName}</p>
                  </div>
                  <span className={`status-badge ${getStatusClass(invoice.status)}`}>
                    {formatStatusLabel(invoice.status)}
                  </span>
                </div>
                <div className="invoice-card-body">
                  <div>
                    <span>Date</span>
                    <strong>{new Date(invoice.invoiceDate).toLocaleDateString()}</strong>
                  </div>
                  <div>
                    <span>Total</span>
                    <strong>₹{invoice.total.toFixed(2)}</strong>
                  </div>
                </div>
                <div className="invoice-actions">
                  <Link
                    to={`/invoices/${invoice._id}`}
                    className="invoice-action"
                  >
                    View
                  </Link>
                  <button
                    onClick={() => downloadPDF(invoice._id, invoice.invoiceNumber)}
                    className="invoice-action primary"
                  >
                    PDF
                  </button>
                  <button
                    onClick={() => handleDelete(invoice._id)}
                    className="invoice-action danger"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default Invoices;

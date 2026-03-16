import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import './InvoiceBill.css';

function InvoiceBill() {
  const { id } = useParams();
  const { storeName } = useAuth();
  const navigate = useNavigate();
  const [invoice, setInvoice] = useState(null);
  const [storeInfo, setStoreInfo] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchInvoice = async () => {
      try {
        const [invoiceRes, settingsRes] = await Promise.all([
          api.get(`/invoices/${id}`),
          api.get('/settings/me').catch(() => ({ data: { company: {} } }))
        ]);
        setInvoice(invoiceRes.data);
        setStoreInfo(settingsRes.data?.company || {});
      } catch (fetchError) {
        console.error('Error fetching invoice:', fetchError);
        setError('Failed to load invoice');
      } finally {
        setLoading(false);
      }
    };

    fetchInvoice();
  }, [id]);

  const downloadPDF = async () => {
    if (!invoice) {
      return;
    }
    try {
      const response = await api.get(`/invoices/${invoice._id}/pdf`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `invoice-${invoice.invoiceNumber}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (downloadError) {
      console.error('Error downloading PDF:', downloadError);
      setError('Failed to download invoice PDF');
    }
  };

  const formatMoney = (value = 0) => `₹${Number(value || 0).toFixed(2)}`;
  const formatDate = (value) => (value ? new Date(value).toLocaleDateString() : '-');
  const paymentMethodLabel = (method) => ({
    cash: 'Cash',
    upi: 'UPI',
    card: 'Card'
  }[method] || 'N/A');
  const customerTypeLabel = (type) => ({
    regular: 'Regular',
    wholesale: 'Wholesaler',
    credit: 'Credit Customer'
  }[type] || 'Regular');

  const getPaidAmount = (invoiceData) => {
    if (invoiceData.status === 'paid' && !Number.isFinite(Number(invoiceData.paidAmount))) {
      return Number(invoiceData.total || 0);
    }
    return Number(invoiceData.paidAmount || 0);
  };

  const getPaymentState = (invoiceData) => {
    const total = Number(invoiceData.total || 0);
    const paid = getPaidAmount(invoiceData);
    const dueDate = invoiceData.dueDate ? new Date(invoiceData.dueDate) : null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isOverdue = dueDate && paid < total && dueDate < today;

    if (invoiceData.status === 'paid' || paid >= total) {
      return {
        label: 'Paid',
        className: 'paid',
        amountLabel: 'Amount Paid',
        amountValue: paid,
        methodLabel: paymentMethodLabel(invoiceData.paymentMethod),
        showPaymentDetails: true
      };
    }

    if (invoiceData.status === 'overdue' || isOverdue) {
      return {
        label: 'Overdue',
        className: 'overdue',
        amountLabel: 'Amount Due',
        amountValue: Math.max(total - paid, 0),
        methodLabel: 'Pending',
        showPaymentDetails: false
      };
    }

    return {
      label: 'Pending',
      className: 'pending',
      amountLabel: 'Amount Due',
      amountValue: Math.max(total - paid, 0),
      methodLabel: 'Pending',
      showPaymentDetails: false
    };
  };

  if (loading) {
    return (
      <div className="invoice-bill-shell">
        <div className="bill-loader">Loading bill...</div>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="invoice-bill-shell">
        <div className="bill-error">{error || 'Invoice not found'}</div>
      </div>
    );
  }

  const paymentState = getPaymentState(invoice);

  return (
    <div className="invoice-bill-shell">
      <div className="bill-actions">
        <button type="button" className="btn-primary" onClick={() => window.print()}>
          Print Bill
        </button>
        <button type="button" className="btn-secondary" onClick={downloadPDF}>
          Download PDF
        </button>
        <button type="button" className="btn-ghost" onClick={() => navigate('/invoices')}>
          Back to Invoices
        </button>
      </div>

      <section className="bill-card" id="printable-bill">
        <header className="bill-header">
          <div>
            <p className="bill-brand">{storeInfo?.name || storeName || 'Business Name'}</p>
            <p className="bill-tagline">{storeInfo?.tagline || 'Your trusted service provider'}</p>
          </div>
          <div className="bill-title">BILL</div>
        </header>

        <div className="bill-contact">
          <div>
            <span>Email</span>
            <strong>{storeInfo?.email || 'contact@business.com'}</strong>
          </div>
          <div>
            <span>Phone</span>
            <strong>{storeInfo?.phone || '+91 XXXXXXXXXX'}</strong>
          </div>
          <div>
            <span>Address</span>
            <strong>{storeInfo?.address || 'Business Address'}</strong>
          </div>
        </div>

        <div className="bill-meta">
          <div>
            <p>Bill No: <strong>{invoice.invoiceNumber}</strong></p>
            <p>Issue Date: <strong>{formatDate(invoice.invoiceDate)}</strong></p>
            <p>Due Date: <strong>{formatDate(invoice.dueDate)}</strong></p>
            {invoice.dueDate && (
              <span className="due-date-note">Payment must be completed on or before this date.</span>
            )}
          </div>
          <div>
            <p>Billed To:</p>
            <strong>{invoice.customerName}</strong>
            <span>Type: {customerTypeLabel(invoice.customerType)}</span>
            {invoice.customerPhone && <span>{invoice.customerPhone}</span>}
            {invoice.customerEmail && <span>{invoice.customerEmail}</span>}
          </div>
        </div>

        <div className={`bill-status ${paymentState.className}`}>
          <span className={`status-pill ${paymentState.className}`}>{paymentState.label}</span>
          <strong>{formatMoney(paymentState.amountValue)}</strong>
          <span>
            {paymentState.label === 'Paid'
              ? `Paid via ${paymentState.methodLabel}`
              : 'Payment pending'}
          </span>
        </div>

        <div className="bill-layout">
          <div className="bill-summary">
            <h3>Bill Summary</h3>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Description</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {invoice.items.map((item, index) => {
                  const base = Number(item.price) * Number(item.quantity);
                  const gst = (base * Number(item.gstRate || 0)) / 100;
                  const total = base + gst;
                  return (
                    <tr key={`${item.product}-${index}`}>
                      <td>{index + 1}</td>
                      <td>{item.product?.name || item.description || 'Item'}</td>
                      <td>{item.quantity}</td>
                      <td>{formatMoney(item.price)}</td>
                      <td>{formatMoney(total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="bill-totals">
              <div>
                <span>Subtotal</span>
                <strong>{formatMoney(invoice.subtotal)}</strong>
              </div>
              <div>
                <span>GST</span>
                <strong>{formatMoney(invoice.gstAmount)}</strong>
              </div>
              {Number(invoice.makingCharge || 0) > 0 && (
                <div>
                  <span>Additional Charges</span>
                  <strong>{formatMoney(invoice.makingCharge)}</strong>
                </div>
              )}
              <div className="bill-total-amount">
                <span>Total Amount</span>
                <strong>{formatMoney(invoice.total)}</strong>
              </div>
            </div>

            <div className="bill-payment-info">
              <h4>Payment Information</h4>
              <p>Payment Status: <strong>{paymentState.label}</strong></p>
              {paymentState.showPaymentDetails ? (
                <>
                  <p>Payment Method: <strong>{paymentMethodLabel(invoice.paymentMethod)}</strong></p>
                  <p>Payment Date: <strong>{formatDate(invoice.paymentDate)}</strong></p>
                  <p>Amount Paid: <strong>{formatMoney(invoice.paidAmount || invoice.total)}</strong></p>
                  {invoice.paymentMethod === 'upi' && invoice.upiTransactionId && (
                    <p>Transaction ID: <strong>{invoice.upiTransactionId}</strong></p>
                  )}
                </>
              ) : (
                <>
                  <p>Amount Due: <strong>{formatMoney(paymentState.amountValue)}</strong></p>
                  <p>Due Date: <strong>{formatDate(invoice.dueDate)}</strong></p>
                </>
              )}
            </div>
          </div>

          <aside className="bill-payment-panel">
            <div className="payment-box">
              <h4>Payment Information</h4>
              <div className={`payment-chip ${paymentState.className}`}>
                <span className="status-dot" />
                {paymentState.label === 'Paid'
                  ? `Paid via ${paymentMethodLabel(invoice.paymentMethod)}`
                  : `${paymentState.label} payment`}
              </div>
              <div className="payment-details">
                {paymentState.showPaymentDetails ? (
                  <>
                    <p>Transaction ID: <strong>{invoice.upiTransactionId || '—'}</strong></p>
                    <p>Payment Date: <strong>{formatDate(invoice.paymentDate)}</strong></p>
                    <p>Amount Paid: <strong>{formatMoney(invoice.paidAmount || invoice.total)}</strong></p>
                  </>
                ) : (
                  <>
                    <p>Amount Due: <strong>{formatMoney(paymentState.amountValue)}</strong></p>
                    <p>Due Date: <strong>{formatDate(invoice.dueDate)}</strong></p>
                  </>
                )}
              </div>
            </div>

            {paymentState.showPaymentDetails && invoice.paymentMethod === 'upi' && (
              <div className="payment-box qr-box">
                <h4>Scan to Pay</h4>
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(`upi://pay?amount=${Number(invoice.paidAmount || invoice.total).toFixed(2)}&currency=INR&ref=${invoice.invoiceNumber}`)}`}
                  alt="UPI QR"
                />
                <p>Thank you for shopping with us.</p>
              </div>
            )}
          </aside>
        </div>

        <footer className="bill-footer">
          Thank you for shopping with <strong>{storeInfo?.name || storeName || 'us'}</strong>.
        </footer>
      </section>
    </div>
  );
}

export default InvoiceBill;

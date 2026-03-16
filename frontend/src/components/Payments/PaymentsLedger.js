import React, { useMemo, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import './PaymentsLedger.css';

function PaymentsLedger() {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [summaryRange, setSummaryRange] = useState('month');
  const [filters, setFilters] = useState({
    customer: '',
    from: '',
    to: '',
    product: '',
    overdueOnly: false,
    search: ''
  });
  const [appliedFilters, setAppliedFilters] = useState(filters);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [invoicesRes, customersRes] = await Promise.all([
        api.get('/invoices'),
        api.get('/customers')
      ]);
      setInvoices(invoicesRes.data || []);
      setCustomers(customersRes.data || []);
      setError('');
    } catch (fetchError) {
      console.error('Error loading payments ledger:', fetchError);
      setError('Failed to load payments ledger');
    } finally {
      setLoading(false);
    }
  };

  const normalizeText = (value) => String(value || '').trim().toLowerCase();
  const normalizePhone = (value) => String(value || '').replace(/\D/g, '');

  const customerIndex = useMemo(() => {
    const index = {
      email: new Map(),
      phone: new Map(),
      name: new Map()
    };
    customers.forEach((customer) => {
      if (customer.email) {
        index.email.set(normalizeText(customer.email), customer);
      }
      if (customer.phone) {
        index.phone.set(normalizePhone(customer.phone), customer);
      }
      if (customer.name) {
        index.name.set(normalizeText(customer.name), customer);
      }
    });
    return index;
  }, [customers]);

  const resolveCustomerType = (invoice) => {
    const emailKey = normalizeText(invoice.customerEmail);
    const phoneKey = normalizePhone(invoice.customerPhone);
    const nameKey = normalizeText(invoice.customerName);
    const byEmail = emailKey ? customerIndex.email.get(emailKey) : null;
    const byPhone = phoneKey ? customerIndex.phone.get(phoneKey) : null;
    const byName = nameKey ? customerIndex.name.get(nameKey) : null;
    const customer = byEmail || byPhone || byName;
    return customer?.customerType === 'wholesale' ? 'Wholesale' : 'Retail';
  };

  const getPaidAmount = (invoice) => {
    if (invoice.status === 'paid' && !Number.isFinite(Number(invoice.paidAmount))) {
      return Number(invoice.total || 0);
    }
    return Number(invoice.paidAmount || 0);
  };

  const getInvoicePending = (invoice) => {
    const total = Number(invoice.total || 0);
    const paid = getPaidAmount(invoice);
    return Math.max(total - paid, 0);
  };

  const isOverdue = (invoice) => {
    if (!invoice.dueDate) {
      return false;
    }
    const due = new Date(invoice.dueDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return getInvoicePending(invoice) > 0 && due < today;
  };

  const ledgerRows = useMemo(() => {
    const rows = [];
    invoices.forEach((invoice) => {
      const items = Array.isArray(invoice.items) && invoice.items.length > 0
        ? invoice.items
        : [{ product: { name: 'Invoice Total' }, quantity: 1, price: invoice.total || 0, gstRate: 0 }];
      const invoiceTotal = Number(invoice.total || 0);
      const invoicePaid = getPaidAmount(invoice);
      const invoicePending = Math.max(invoiceTotal - invoicePaid, 0);
      const status = invoicePending === 0 ? 'Paid' : isOverdue(invoice) ? 'Overdue' : 'Pending';

      items.forEach((item) => {
        const base = Number(item.price || 0) * Number(item.quantity || 0);
        const gst = (base * Number(item.gstRate || 0)) / 100;
        const lineTotal = base + gst;
        const share = invoiceTotal > 0 ? lineTotal / invoiceTotal : 0;
        const linePaid = invoicePaid * share;
        const linePending = invoicePending * share;

        rows.push({
          id: `${invoice._id}-${item.product?._id || item.product?.name || item.description || 'item'}`,
          invoiceId: invoice._id,
          customerName: invoice.customerName || 'Customer',
          customerType: resolveCustomerType(invoice),
          date: invoice.invoiceDate || invoice.createdAt,
          invoiceNumber: invoice.invoiceNumber || '—',
          productName: item.product?.name || item.description || 'Item',
          quantity: Number(item.quantity || 0),
          totalAmount: lineTotal,
          paidAmount: linePaid,
          pendingAmount: linePending,
          dueDate: invoice.dueDate,
          status,
          paymentMethod: invoice.paymentMethod || 'cash'
        });
      });
    });
    return rows;
  }, [invoices, customerIndex]);

  const filteredRows = useMemo(() => {
    const fromDate = appliedFilters.from ? new Date(appliedFilters.from) : null;
    const toDate = appliedFilters.to ? new Date(appliedFilters.to) : null;
    if (toDate) {
      toDate.setHours(23, 59, 59, 999);
    }

    return ledgerRows.filter((row) => {
      if (appliedFilters.customer && normalizeText(row.customerName) !== normalizeText(appliedFilters.customer)) {
        return false;
      }
      if (appliedFilters.product && normalizeText(row.productName) !== normalizeText(appliedFilters.product)) {
        return false;
      }
      if (fromDate && new Date(row.date) < fromDate) {
        return false;
      }
      if (toDate && new Date(row.date) > toDate) {
        return false;
      }
      if (appliedFilters.overdueOnly && row.status !== 'Overdue') {
        return false;
      }
      if (appliedFilters.search) {
        const haystack = [row.customerName, row.invoiceNumber, row.productName]
          .map((value) => normalizeText(value))
          .join(' ');
        if (!haystack.includes(normalizeText(appliedFilters.search))) {
          return false;
        }
      }
      return true;
    });
  }, [ledgerRows, appliedFilters]);

  const customersWithPending = useMemo(() => {
    const pendingKeys = new Set();
    invoices.forEach((invoice) => {
      if (getInvoicePending(invoice) > 0) {
        const key = normalizeText(invoice.customerEmail) || normalizePhone(invoice.customerPhone) || normalizeText(invoice.customerName);
        pendingKeys.add(key);
      }
    });
    return pendingKeys.size;
  }, [invoices]);

  const summaryInvoices = useMemo(() => {
    const today = new Date();
    if (summaryRange === 'today') {
      return invoices.filter((invoice) => {
        const date = new Date(invoice.invoiceDate || invoice.createdAt);
        return date.toDateString() === today.toDateString();
      });
    }
    return invoices.filter((invoice) => {
      const date = new Date(invoice.invoiceDate || invoice.createdAt);
      return date.getMonth() === today.getMonth() && date.getFullYear() === today.getFullYear();
    });
  }, [invoices, summaryRange]);

  const summaryTotals = useMemo(() => {
    const totalPending = summaryInvoices.reduce((sum, invoice) => sum + getInvoicePending(invoice), 0);
    const overdue = summaryInvoices.reduce((sum, invoice) => {
      return sum + (isOverdue(invoice) ? getInvoicePending(invoice) : 0);
    }, 0);
    return { totalPending, overdue };
  }, [summaryInvoices]);

  const filteredTotals = useMemo(() => {
    return filteredRows.reduce((acc, row) => {
      acc.billed += row.totalAmount;
      acc.paid += row.paidAmount;
      acc.pending += row.pendingAmount;
      return acc;
    }, { billed: 0, paid: 0, pending: 0 });
  }, [filteredRows]);

  const topPendingCustomers = useMemo(() => {
    const map = new Map();
    filteredRows.forEach((row) => {
      if (row.pendingAmount <= 0) {
        return;
      }
      const existing = map.get(row.customerName) || 0;
      map.set(row.customerName, existing + row.pendingAmount);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [filteredRows]);

  const chartRangeDates = useMemo(() => {
    const from = appliedFilters.from ? new Date(appliedFilters.from) : null;
    const to = appliedFilters.to ? new Date(appliedFilters.to) : null;
    const series = [];
    const end = to || new Date();
    end.setHours(0, 0, 0, 0);
    const start = from || new Date(end);
    if (!from) {
      start.setDate(end.getDate() - 12);
    }
    const current = new Date(start);
    while (current <= end) {
      series.push(new Date(current));
      current.setDate(current.getDate() + 1);
    }
    return series;
  }, [appliedFilters]);

  const getDateKey = (value) => {
    const date = new Date(value);
    date.setHours(0, 0, 0, 0);
    return date.toISOString().slice(0, 10);
  };

  const paymentBreakdown = useMemo(() => {
    const map = new Map();
    chartRangeDates.forEach((date) => {
      map.set(getDateKey(date), { cash: 0, upi: 0, card: 0, pending: 0 });
    });
    filteredRows.forEach((row) => {
      const key = getDateKey(row.date);
      if (!map.has(key)) {
        return;
      }
      const entry = map.get(key);
      const method = row.paymentMethod || 'cash';
      if (row.paidAmount > 0) {
        if (method === 'upi') {
          entry.upi += row.paidAmount;
        } else if (method === 'card') {
          entry.card += row.paidAmount;
        } else {
          entry.cash += row.paidAmount;
        }
      }
      entry.pending += row.pendingAmount;
    });
    return map;
  }, [filteredRows, chartRangeDates]);

  const paymentSeries = useMemo(() => {
    return chartRangeDates.map((date) => {
      const key = getDateKey(date);
      const entry = paymentBreakdown.get(key) || { cash: 0, upi: 0, card: 0, pending: 0 };
      return {
        label: date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
        ...entry,
        total: entry.cash + entry.upi + entry.card + entry.pending
      };
    });
  }, [chartRangeDates, paymentBreakdown]);

  const maxPayment = Math.max(...paymentSeries.map((entry) => entry.total), 1);

  const formatMoney = (value) => `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

  const handleExport = () => {
    const headers = [
      'Customer Name',
      'Date',
      'Invoice Number',
      'Product Name',
      'Quantity',
      'Total Amount',
      'Paid Amount',
      'Pending Amount',
      'Due Date',
      'Status'
    ];
    const rows = filteredRows.map((row) => [
      row.customerName,
      row.date ? new Date(row.date).toLocaleDateString() : '',
      row.invoiceNumber,
      row.productName,
      row.quantity,
      row.totalAmount.toFixed(2),
      row.paidAmount.toFixed(2),
      row.pendingAmount.toFixed(2),
      row.dueDate ? new Date(row.dueDate).toLocaleDateString() : '',
      row.status
    ]);
    const csv = [headers, ...rows].map((line) => line.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `payments-ledger-${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleReceivePayment = async (invoiceId, total) => {
    if (!window.confirm('Mark this invoice as fully paid?')) {
      return;
    }
    try {
      await api.put(`/invoices/${invoiceId}`, {
        status: 'paid',
        paidAmount: Number(total || 0),
        paymentMethod: 'cash',
        paymentDate: new Date().toISOString()
      });
      fetchData();
    } catch (updateError) {
      console.error('Failed to update payment:', updateError);
      setError('Failed to receive payment');
    }
  };

  return (
    <div className="payments-ledger">
      <header className="ledger-header">
        <div>
          <h1>Payments Ledger</h1>
          <p>Track received and pending payments like a smart ledger.</p>
        </div>
        <div className="header-actions">
          <div className="range-toggle">
            <button type="button" className={summaryRange === 'today' ? 'active' : ''} onClick={() => setSummaryRange('today')}>
              Today
            </button>
            <button type="button" className={summaryRange === 'month' ? 'active' : ''} onClick={() => setSummaryRange('month')}>
              This Month
            </button>
          </div>
          <button type="button" className="btn-export" onClick={handleExport}>
            Export Excel
          </button>
        </div>
      </header>

      <section className="summary-cards">
        <div className="summary-card">
          <p>Total Pending Amount</p>
          <h3>{formatMoney(summaryTotals.totalPending)}</h3>
        </div>
        <div className="summary-card">
          <p>Overdue Payment Amount</p>
          <h3 className="danger">{formatMoney(summaryTotals.overdue)}</h3>
        </div>
        <div className="summary-card">
          <p>Total Customers with Pending</p>
          <h3>{customersWithPending}</h3>
        </div>
      </section>

      <section className="filters">
        <select value={filters.customer} onChange={(e) => setFilters({ ...filters, customer: e.target.value })}>
          <option value="">Customer</option>
          {customers.map((customer) => (
            <option key={customer._id} value={customer.name}>
              {customer.name}
            </option>
          ))}
        </select>
        <input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
        <input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
        <select value={filters.product} onChange={(e) => setFilters({ ...filters, product: e.target.value })}>
          <option value="">Product</option>
          {Array.from(new Set(ledgerRows.map((row) => row.productName))).map((product) => (
            <option key={product} value={product}>{product}</option>
          ))}
        </select>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={filters.overdueOnly}
            onChange={(e) => setFilters({ ...filters, overdueOnly: e.target.checked })}
          />
          Overdue Only
        </label>
        <input
          type="text"
          placeholder="Search invoice / customer / product"
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
        />
        <button type="button" className="btn-search" onClick={() => setAppliedFilters(filters)}>
          Search
        </button>
      </section>

      {error && <div className="error-banner">{error}</div>}

      <section className="ledger-grid">
        <div className="ledger-table">
          <div className="table-header">
            <h2>Customer Pending Ledger</h2>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={filters.overdueOnly}
                onChange={(e) => {
                  const next = { ...filters, overdueOnly: e.target.checked };
                  setFilters(next);
                  setAppliedFilters(next);
                }}
              />
              Overdue Only
            </label>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Date</th>
                  <th>Invoice</th>
                  <th>Product</th>
                  <th>Qty</th>
                  <th>Total</th>
                  <th>Paid</th>
                  <th>Pending</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="11" className="table-empty">Loading ledger...</td>
                  </tr>
                ) : filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan="11" className="table-empty">No ledger entries found.</td>
                  </tr>
                ) : (
                  filteredRows.map((row) => (
                    <tr key={row.id} onClick={() => navigate(`/invoices/${row.invoiceId}`)}>
                      <td>
                        <div className="customer-cell">
                          <strong>{row.customerName}</strong>
                          <span>{row.customerType}</span>
                        </div>
                      </td>
                      <td>{row.date ? new Date(row.date).toLocaleDateString() : '—'}</td>
                      <td>{row.invoiceNumber}</td>
                      <td>{row.productName}</td>
                      <td>{row.quantity}</td>
                      <td>{formatMoney(row.totalAmount)}</td>
                      <td>{formatMoney(row.paidAmount)}</td>
                      <td className="pending">{formatMoney(row.pendingAmount)}</td>
                      <td>{row.dueDate ? new Date(row.dueDate).toLocaleDateString() : '—'}</td>
                      <td>
                        <span className={`status ${row.status.toLowerCase()}`}>
                          {row.status}
                        </span>
                      </td>
                      <td>
                        {row.status !== 'Paid' ? (
                          <button
                            type="button"
                            className="btn-receive"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleReceivePayment(row.invoiceId, row.totalAmount + row.pendingAmount);
                            }}
                          >
                            Receive
                          </button>
                        ) : (
                          <span className="status paid">Paid</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="ledger-summary">
          <div className="summary-panel">
            <h3>Pending Payments</h3>
            <div className="summary-metrics">
              <div>
                <span>Total Billed</span>
                <strong>{formatMoney(filteredTotals.billed)}</strong>
              </div>
              <div>
                <span>Total Paid</span>
                <strong>{formatMoney(filteredTotals.paid)}</strong>
              </div>
              <div>
                <span>Total Pending</span>
                <strong className="danger">{formatMoney(filteredTotals.pending)}</strong>
              </div>
            </div>
          </div>
          <div className="summary-panel">
            <h3>Top Pending Customers</h3>
            {topPendingCustomers.length === 0 ? (
              <p className="muted">No pending customers.</p>
            ) : (
              <ul>
                {topPendingCustomers.map(([name, amount]) => (
                  <li key={name}>
                    <span>{name}</span>
                    <strong>{formatMoney(amount)}</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </section>

      <section className="chart-card">
        <div className="card-header">
          <div>
            <h2>Payments Breakdown</h2>
            <p>Cash, UPI, card, and pending split by date.</p>
          </div>
        </div>
        <div className="payments-chart">
          {paymentSeries.map((entry) => (
            <div key={entry.label} className="chart-column">
              <div className="stack">
                <span className="segment cash" style={{ height: `${(entry.cash / maxPayment) * 100}%` }} />
                <span className="segment upi" style={{ height: `${(entry.upi / maxPayment) * 100}%` }} />
                <span className="segment card" style={{ height: `${(entry.card / maxPayment) * 100}%` }} />
                <span className="segment pending" style={{ height: `${(entry.pending / maxPayment) * 100}%` }} />
              </div>
              <span className="chart-label">{entry.label}</span>
            </div>
          ))}
        </div>
        <div className="chart-legend">
          <span><i className="legend-dot cash" />Cash</span>
          <span><i className="legend-dot upi" />UPI</span>
          <span><i className="legend-dot card" />Card</span>
          <span><i className="legend-dot pending" />Pending</span>
        </div>
      </section>
    </div>
  );
}

export default PaymentsLedger;

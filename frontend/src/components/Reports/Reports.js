import React, { useEffect, useMemo, useState } from 'react';
import api from '../../services/api';
import './Reports.css';

function Reports() {
  const [products, setProducts] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeChartIndex, setActiveChartIndex] = useState(null);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [sortKey, setSortKey] = useState('date');
  const [sortDir, setSortDir] = useState('desc');

  const fetchData = async () => {
    try {
      setLoading(true);
      const [productsRes, invoicesRes] = await Promise.all([
        api.get('/products'),
        api.get('/invoices')
      ]);
      setProducts(productsRes.data || []);
      setInvoices(invoicesRes.data || []);
    } catch (error) {
      console.error('Error fetching reports data:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatMoney = (value) => `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

  const normalizeText = (value) => String(value || '').trim().toLowerCase();
  const normalizePhone = (value) => String(value || '').replace(/\D/g, '');
  const normalizePaymentMethod = (value) => String(value || '').trim().toLowerCase();

  const formatDateInput = (date) => {
    const next = new Date(date);
    next.setHours(0, 0, 0, 0);
    return next.toISOString().slice(0, 10);
  };

  const formatUnit = (value) => {
    const unit = normalizeText(value);
    if (!unit) {
      return 'pcs';
    }
    if (unit === 'piece' || unit === 'pieces' || unit === 'pcs') {
      return 'pcs';
    }
    if (unit === 'kilogram' || unit === 'kilograms' || unit === 'kg' || unit === 'kgs') {
      return 'kg';
    }
    if (unit === 'liter' || unit === 'litre' || unit === 'l' || unit === 'ltr') {
      return 'L';
    }
    return value;
  };

  const productIndex = useMemo(() => {
    const index = new Map();
    products.forEach((product) => {
      if (product._id) {
        index.set(String(product._id), product);
      }
      if (product.name) {
        index.set(normalizeText(product.name), product);
      }
    });
    return index;
  }, [products]);

  useEffect(() => {
    const today = new Date();
    const start = new Date();
    start.setDate(today.getDate() - 19);
    setFromDate(formatDateInput(start));
    setToDate(formatDateInput(today));
  }, []);

  useEffect(() => {
    fetchData();
  }, []);

  const parseInputDate = (value) => {
    if (!value) {
      return null;
    }
    const date = new Date(value);
    date.setHours(0, 0, 0, 0);
    return date;
  };

  const getPaidAmount = (invoice) => {
    if (invoice.status === 'paid' && !Number.isFinite(Number(invoice.paidAmount))) {
      return Number(invoice.total || 0);
    }
    return Number(invoice.paidAmount || 0);
  };

  const rangeDates = useMemo(() => {
    const start = parseInputDate(fromDate);
    const end = parseInputDate(toDate);
    if (!start || !end || start > end) {
      return [];
    }
    const series = [];
    for (let cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
      series.push(new Date(cursor));
    }
    return series;
  }, [fromDate, toDate]);

  const rangeKeySet = useMemo(() => {
    return new Set(rangeDates.map((date) => date.toISOString().slice(0, 10)));
  }, [rangeDates]);

  const dateRangeLabel = useMemo(() => {
    if (!fromDate || !toDate) {
      return '';
    }
    const start = new Date(fromDate);
    const end = new Date(toDate);
    return `${start.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })} - ${end.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  }, [fromDate, toDate]);

  const salesByDate = useMemo(() => {
    const map = new Map();
    rangeDates.forEach((date) => {
      const key = date.toISOString().slice(0, 10);
      map.set(key, { sales: 0, payments: 0 });
    });
    invoices.forEach((invoice) => {
      const dateKey = new Date(invoice.invoiceDate || invoice.createdAt).toISOString().slice(0, 10);
      if (!map.has(dateKey)) {
        return;
      }
      const entry = map.get(dateKey);
      entry.sales += Number(invoice.total || 0);
      entry.payments += getPaidAmount(invoice);
    });
    return map;
  }, [invoices, rangeDates]);

  const chartSeries = useMemo(() => {
    return rangeDates.map((date) => {
      const key = date.toISOString().slice(0, 10);
      const entry = salesByDate.get(key) || { sales: 0, payments: 0 };
      return {
        key,
        label: date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
        sales: entry.sales,
        payments: entry.payments
      };
    });
  }, [rangeDates, salesByDate]);

  const maxChartValue = Math.max(
    ...chartSeries.map((entry) => Math.max(entry.sales, entry.payments)),
    1
  );

  const totals = useMemo(() => {
    return invoices.reduce((acc, invoice) => {
      const dateKey = new Date(invoice.invoiceDate || invoice.createdAt).toISOString().slice(0, 10);
      if (!rangeKeySet.has(dateKey)) {
        return acc;
      }
      const total = Number(invoice.total || 0);
      const paid = getPaidAmount(invoice);
      acc.sales += total;
      acc.payments += paid;
      acc.pending += Math.max(total - paid, 0);
      acc.cost += Number(invoice.subtotal || 0);
      return acc;
    }, { sales: 0, payments: 0, pending: 0, cost: 0 });
  }, [invoices, rangeKeySet]);

  const profit = totals.sales - totals.cost;

  const previousRangeTotals = useMemo(() => {
    if (rangeDates.length === 0) {
      return { sales: 0, cost: 0 };
    }
    const days = rangeDates.length;
    const start = new Date(rangeDates[0]);
    const end = new Date(rangeDates[rangeDates.length - 1]);
    const prevEnd = new Date(start);
    prevEnd.setDate(prevEnd.getDate() - 1);
    const prevStart = new Date(prevEnd);
    prevStart.setDate(prevStart.getDate() - (days - 1));

    return invoices.reduce((acc, invoice) => {
      const date = new Date(invoice.invoiceDate || invoice.createdAt);
      if (date < prevStart || date > prevEnd) {
        return acc;
      }
      acc.sales += Number(invoice.total || 0);
      acc.cost += Number(invoice.subtotal || 0);
      return acc;
    }, { sales: 0, cost: 0 });
  }, [invoices, rangeDates]);

  const profitChange = previousRangeTotals.sales > 0
    ? ((profit - (previousRangeTotals.sales - previousRangeTotals.cost)) / previousRangeTotals.sales) * 100
    : 0;

  const paymentSplit = useMemo(() => {
    const split = { cash: 0, upi: 0, card: 0, pending: totals.pending };
    invoices.forEach((invoice) => {
      const dateKey = new Date(invoice.invoiceDate || invoice.createdAt).toISOString().slice(0, 10);
      if (!rangeKeySet.has(dateKey)) {
        return;
      }
      const method = normalizePaymentMethod(invoice.paymentMethod);
      const paid = getPaidAmount(invoice);
      if (paid <= 0) {
        return;
      }
      if (method === 'cash' || method === 'upi' || method === 'card') {
        split[method] += paid;
      }
    });
    return split;
  }, [invoices, rangeKeySet, totals.pending]);

  const totalForPercent = Math.max(totals.sales, 1);

  const topCustomers = useMemo(() => {
    const map = new Map();
    invoices.forEach((invoice) => {
      const dateKey = new Date(invoice.invoiceDate || invoice.createdAt).toISOString().slice(0, 10);
      if (!rangeKeySet.has(dateKey)) {
        return;
      }
      const key = normalizeText(invoice.customerEmail)
        || normalizePhone(invoice.customerPhone)
        || normalizeText(invoice.customerName);
      const existing = map.get(key) || { name: invoice.customerName || 'Customer', total: 0 };
      existing.total += Number(invoice.total || 0);
      map.set(key, existing);
    });
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [invoices, rangeKeySet]);

  const topProducts = useMemo(() => {
    const map = new Map();
    invoices.forEach((invoice) => {
      const dateKey = new Date(invoice.invoiceDate || invoice.createdAt).toISOString().slice(0, 10);
      if (!rangeKeySet.has(dateKey)) {
        return;
      }
      if (!Array.isArray(invoice.items)) {
        return;
      }
      invoice.items.forEach((item) => {
        const name = item.productName || 'Product';
        const product = productIndex.get(String(item.product)) || productIndex.get(normalizeText(name));
        const unit = formatUnit(product?.unit || 'pcs');
        const existing = map.get(name) || { name, quantity: 0, unit };
        const quantity = Number(item.quantity || 0);
        existing.quantity += quantity;
        map.set(name, existing);
      });
    });
    return Array.from(map.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);
  }, [invoices, rangeKeySet, productIndex]);

  const reportRows = useMemo(() => {
    const rows = [];
    invoices.forEach((invoice) => {
      const dateKey = new Date(invoice.invoiceDate || invoice.createdAt).toISOString().slice(0, 10);
      if (!rangeKeySet.has(dateKey)) {
        return;
      }
      const paid = getPaidAmount(invoice);
      const pending = Math.max(Number(invoice.total || 0) - paid, 0);
      const method = normalizePaymentMethod(invoice.paymentMethod) || (pending > 0 ? 'pending' : 'cash');
      if (!Array.isArray(invoice.items) || invoice.items.length === 0) {
        rows.push({
          id: `${invoice._id}-0`,
          date: dateKey,
          invoiceNumber: invoice.invoiceNumber || '-',
          customer: invoice.customerName || 'Customer',
          product: '-',
          quantity: 0,
          salesAmount: Number(invoice.total || 0),
          paidAmount: paid,
          pendingAmount: pending,
          method
        });
        return;
      }
      invoice.items.forEach((item, index) => {
        const salesAmount = Number(item.price || 0) * Number(item.quantity || 0);
        rows.push({
          id: `${invoice._id}-${index}`,
          date: dateKey,
          invoiceNumber: invoice.invoiceNumber || '-',
          customer: invoice.customerName || 'Customer',
          product: item.productName || 'Product',
          quantity: Number(item.quantity || 0),
          salesAmount,
          paidAmount: paid,
          pendingAmount: pending,
          method
        });
      });
    });
    return rows;
  }, [invoices, rangeKeySet]);

  const filteredRows = useMemo(() => {
    const search = normalizeText(searchTerm);
    return reportRows.filter((row) => {
      const matchesPayment = paymentFilter === 'all'
        || (paymentFilter === 'pending' && row.pendingAmount > 0)
        || row.method === paymentFilter;
      if (!matchesPayment) {
        return false;
      }
      if (!search) {
        return true;
      }
      return [row.invoiceNumber, row.customer, row.product].some((value) =>
        normalizeText(value).includes(search)
      );
    });
  }, [reportRows, searchTerm, paymentFilter]);

  const sortedRows = useMemo(() => {
    const sorted = [...filteredRows];
    const dir = sortDir === 'asc' ? 1 : -1;
    sorted.sort((a, b) => {
      const aValue = a[sortKey];
      const bValue = b[sortKey];
      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return (aValue - bValue) * dir;
      }
      return String(aValue).localeCompare(String(bValue)) * dir;
    });
    return sorted;
  }, [filteredRows, sortKey, sortDir]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortKey(key);
    setSortDir('desc');
  };

  const exportRows = (type) => {
    if (type === 'pdf') {
      window.print();
      return;
    }
    const headers = [
      'Date',
      'Invoice',
      'Customer',
      'Product',
      'Quantity',
      'Sales Amount',
      'Paid Amount',
      'Pending Amount',
      'Payment Method'
    ];
    const csv = [headers.join(',')].concat(
      sortedRows.map((row) => [
        row.date,
        row.invoiceNumber,
        row.customer,
        row.product,
        row.quantity,
        row.salesAmount,
        row.paidAmount,
        row.pendingAmount,
        row.method
      ].map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
    ).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'reports-export.csv');
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="reports-shell">
      <div className="reports-container">
        <header className="reports-hero">
          <div>
            <h1 className="reports-title">Reports</h1>
          </div>
          <div className="reports-controls">
            <div className="date-range">
              <input
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
              />
              <span>–</span>
              <input
                type="date"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
              />
            </div>
            <div className="export-select">
              <select onChange={(event) => exportRows(event.target.value)} defaultValue="">
                <option value="" disabled>Export</option>
                <option value="excel">Excel</option>
                <option value="pdf">PDF</option>
              </select>
            </div>
          </div>
        </header>

        <section className="reports-summary">
          <div className="summary-card total">
            <div className="summary-label">Total Sales</div>
            {loading ? <strong>Loading...</strong> : <strong>{formatMoney(totals.sales)}</strong>}
          </div>
          <div className="summary-card payments">
            <div className="summary-label">Total Payments Received</div>
            {loading ? <strong>Loading...</strong> : <strong>{formatMoney(totals.payments)}</strong>}
          </div>
          <div className="summary-card pending">
            <div className="summary-label">Total Pending Amount</div>
            {loading ? <strong>Loading...</strong> : <strong>{formatMoney(totals.pending)}</strong>}
          </div>
          <div className="summary-card profit">
            <div className="summary-label">Profit</div>
            {loading ? <strong>Loading...</strong> : <strong>{formatMoney(profit)}</strong>}
            <small className={profitChange >= 0 ? 'trend up' : 'trend down'}>
              {profitChange >= 0 ? '+' : ''}{profitChange.toFixed(1)}%
            </small>
          </div>
        </section>

        <section className="reports-layout">
          <div className="reports-main">
            <div className="reports-card chart-card">
              <div className="card-header">
                <div>
                  <h2>Sales vs Payments Trend</h2>
                  <p>{dateRangeLabel}</p>
                </div>
              </div>
              <div className="reports-chart">
                {chartSeries.map((entry, index) => (
                  <div
                    key={entry.key}
                    className="chart-column"
                    onMouseEnter={() => setActiveChartIndex(index)}
                    onMouseLeave={() => setActiveChartIndex(null)}
                  >
                    <div className="bar sales" style={{ height: `${(entry.sales / maxChartValue) * 100}%` }} />
                    <div className="line-point" style={{ bottom: `${(entry.payments / maxChartValue) * 100}%` }} />
                    <span className="chart-label">{entry.label}</span>
                    {activeChartIndex === index && (
                      <div className="chart-tooltip">
                        <strong>{entry.label}</strong>
                        <span>Sales: {formatMoney(entry.sales)}</span>
                        <span>Payments: {formatMoney(entry.payments)}</span>
                      </div>
                    )}
                  </div>
                ))}
                <svg className="chart-line" viewBox={`0 0 ${Math.max(chartSeries.length - 1, 1) * 100} 100`} preserveAspectRatio="none">
                  <polyline
                    points={chartSeries.map((entry, index) => {
                      const x = index * 100;
                      const y = 100 - (entry.payments / maxChartValue) * 100;
                      return `${x},${y}`;
                    }).join(' ')}
                  />
                </svg>
              </div>
              <div className="chart-legend">
                <span><i className="legend-dot sales" />Sales</span>
                <span><i className="legend-dot payments" />Payments</span>
              </div>
            </div>

            <div className="reports-card table-card">
              <div className="card-header">
                <div>
                  <h2>Detailed Report</h2>
                </div>
                <div className="table-actions">
                  <input
                    type="text"
                    placeholder="Search customer, product, invoice"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                  />
                  <select value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value)}>
                    <option value="all">All</option>
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="card">Card</option>
                    <option value="pending">Pending</option>
                  </select>
                  <button type="button" onClick={() => exportRows('excel')}>
                    Export Excel
                  </button>
                </div>
              </div>
              <div className="report-table">
                <div className="table-head">
                  <button type="button" onClick={() => handleSort('date')}>Date</button>
                  <button type="button" onClick={() => handleSort('invoiceNumber')}>Invoice</button>
                  <button type="button" onClick={() => handleSort('customer')}>Customer</button>
                  <button type="button" onClick={() => handleSort('product')}>Product</button>
                  <button type="button" onClick={() => handleSort('quantity')}>Qty</button>
                  <button type="button" onClick={() => handleSort('salesAmount')}>Sales Amount</button>
                  <button type="button" onClick={() => handleSort('paidAmount')}>Paid</button>
                  <button type="button" onClick={() => handleSort('pendingAmount')}>Pending</button>
                  <button type="button" onClick={() => handleSort('method')}>Method</button>
                </div>
                {sortedRows.length === 0 ? (
                  <div className="table-empty">No report data for this range.</div>
                ) : (
                  sortedRows.map((row) => (
                    <div key={row.id} className="table-row">
                      <span>{row.date}</span>
                      <span>{row.invoiceNumber}</span>
                      <span>{row.customer}</span>
                      <span>{row.product}</span>
                      <span>{row.quantity}</span>
                      <span>{formatMoney(row.salesAmount)}</span>
                      <span>{formatMoney(row.paidAmount)}</span>
                      <span>{formatMoney(row.pendingAmount)}</span>
                      <span className={`method-tag ${row.method}`}>{row.method}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <aside className="reports-side">
            <div className="reports-card split-card">
              <div className="card-header">
                <div>
                  <h2>Payment Method Split</h2>
                </div>
              </div>
              <div className="split-list">
                <div className="split-row cash">
                  <span>Cash</span>
                  <div>
                    <strong>{(paymentSplit.cash / totalForPercent * 100).toFixed(1)}%</strong>
                    <small>{formatMoney(paymentSplit.cash)}</small>
                  </div>
                </div>
                <div className="split-row upi">
                  <span>UPI</span>
                  <div>
                    <strong>{(paymentSplit.upi / totalForPercent * 100).toFixed(1)}%</strong>
                    <small>{formatMoney(paymentSplit.upi)}</small>
                  </div>
                </div>
                <div className="split-row card">
                  <span>Card</span>
                  <div>
                    <strong>{(paymentSplit.card / totalForPercent * 100).toFixed(1)}%</strong>
                    <small>{formatMoney(paymentSplit.card)}</small>
                  </div>
                </div>
                <div className="split-row pending">
                  <span>Pending</span>
                  <div>
                    <strong>{(paymentSplit.pending / totalForPercent * 100).toFixed(1)}%</strong>
                    <small>{formatMoney(paymentSplit.pending)}</small>
                  </div>
                </div>
              </div>
            </div>

            <div className="reports-card side-card">
              <div className="card-header">
                <div>
                  <h2>Top Customers</h2>
                </div>
              </div>
              <div className="side-list">
                {topCustomers.length === 0 ? (
                  <div className="table-empty">No data available.</div>
                ) : (
                  topCustomers.map((customer, index) => (
                    <div key={`${customer.name}-${index}`} className="side-row">
                      <span className="rank">{index + 1}</span>
                      <span className="label">{customer.name}</span>
                      <span className="value">{formatMoney(customer.total)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="reports-card side-card">
              <div className="card-header">
                <div>
                  <h2>Top Products</h2>
                </div>
              </div>
              <div className="side-list">
                {topProducts.length === 0 ? (
                  <div className="table-empty">No data available.</div>
                ) : (
                  topProducts.map((product, index) => (
                    <div key={`${product.name}-${index}`} className="side-row">
                      <span className="rank">{index + 1}</span>
                      <span className="label">{product.name}</span>
                      <span className="value">{product.quantity} {product.unit}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </aside>
        </section>
      </div>
    </div>
  );
}

export default Reports;

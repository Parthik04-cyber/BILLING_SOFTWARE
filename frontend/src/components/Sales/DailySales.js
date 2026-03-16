import React, { useEffect, useMemo, useState } from 'react';
import api from '../../services/api';
import './DailySales.css';

function DailySales() {
  const [products, setProducts] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState('today');
  const [activeChartIndex, setActiveChartIndex] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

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
      console.error('Error fetching daily sales data:', error);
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

  const getPaidAmount = (invoice) => {
    if (invoice.status === 'paid' && !Number.isFinite(Number(invoice.paidAmount))) {
      return Number(invoice.total || 0);
    }
    return Number(invoice.paidAmount || 0);
  };

  const buildDateSeries = (value, offset = 0) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (value === 'today') {
      const date = new Date(today);
      date.setDate(today.getDate() + offset);
      return [date];
    }
    const start = new Date(today.getFullYear(), today.getMonth() + offset, 1);
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + offset + 1, 0);
    const maxDay = Math.min(today.getDate(), endOfMonth.getDate());
    const series = [];
    for (let day = 1; day <= maxDay; day += 1) {
      series.push(new Date(start.getFullYear(), start.getMonth(), day));
    }
    return series;
  };

  const getDateKey = (value) => {
    const date = new Date(value);
    date.setHours(0, 0, 0, 0);
    return date.toISOString().slice(0, 10);
  };

  const rangeDates = useMemo(() => buildDateSeries(range, 0), [range]);
  const previousRangeDates = useMemo(() => buildDateSeries(range, range === 'today' ? -1 : -1), [range]);
  const rangeKeySet = useMemo(() => new Set(rangeDates.map((date) => getDateKey(date))), [rangeDates]);

  const salesByDate = useMemo(() => {
    const map = new Map();
    rangeDates.forEach((date) => {
      map.set(getDateKey(date), {
        cash: 0,
        upi: 0,
        card: 0,
        total: 0,
        invoices: 0,
        items: 0
      });
    });

    invoices.forEach((invoice) => {
      if (invoice.status !== 'paid') {
        return;
      }
      const key = getDateKey(invoice.invoiceDate || invoice.createdAt);
      if (!map.has(key)) {
        return;
      }
      const method = normalizePaymentMethod(invoice.paymentMethod);
      const paidAmount = getPaidAmount(invoice);
      if (!paidAmount || !['cash', 'upi', 'card'].includes(method)) {
        return;
      }
      const items = Array.isArray(invoice.items)
        ? invoice.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
        : 0;
      const entry = map.get(key);
      entry[method] += paidAmount;
      entry.total += paidAmount;
      entry.invoices += 1;
      entry.items += items;
    });

    return map;
  }, [invoices, rangeDates]);

  const chartSeries = useMemo(() => {
    return rangeDates.map((date) => {
      const key = getDateKey(date);
      const entry = salesByDate.get(key);
      const revenue = entry?.total || 0;
      const profit = revenue * 0.18;
      return {
        label: date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
        revenue,
        profit,
        ...entry
      };
    });
  }, [rangeDates, salesByDate]);

  const maxChartValue = Math.max(...chartSeries.map((entry) => Math.max(entry.revenue || 0, entry.profit || 0)), 1);

  const buildYAxisTicks = (maxValue, tickCount = 5) => {
    if (!Number.isFinite(maxValue) || maxValue <= 0) {
      return [0];
    }
    const roughStep = maxValue / (tickCount - 1);
    const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const normalized = roughStep / magnitude;
    let niceStep = 1;
    if (normalized <= 1) {
      niceStep = 1;
    } else if (normalized <= 2) {
      niceStep = 2;
    } else if (normalized <= 5) {
      niceStep = 5;
    } else {
      niceStep = 10;
    }
    niceStep *= magnitude;
    const maxTick = Math.ceil(maxValue / niceStep) * niceStep;
    const ticks = [];
    for (let value = 0; value <= maxTick; value += niceStep) {
      ticks.push(value);
    }
    return ticks;
  };

  const formatAxisValue = (value) => `₹${Number(value || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 0
  })}`;

  const yAxisTicks = useMemo(() => buildYAxisTicks(maxChartValue, 5), [maxChartValue]);

  const paymentSummary = useMemo(() => {
    return chartSeries.reduce((acc, entry) => {
      acc.cash += entry.cash || 0;
      acc.upi += entry.upi || 0;
      acc.card += entry.card || 0;
      acc.total += entry.total || 0;
      acc.invoices += entry.invoices || 0;
      acc.items += entry.items || 0;
      return acc;
    }, { cash: 0, upi: 0, card: 0, total: 0, invoices: 0, items: 0 });
  }, [chartSeries]);

  const previousSummary = useMemo(() => {
    const keySet = new Set(previousRangeDates.map((date) => getDateKey(date)));
    return invoices.reduce((acc, invoice) => {
      if (invoice.status !== 'paid') {
        return acc;
      }
      const key = getDateKey(invoice.invoiceDate || invoice.createdAt);
      if (!keySet.has(key)) {
        return acc;
      }
      const method = normalizePaymentMethod(invoice.paymentMethod);
      const paidAmount = getPaidAmount(invoice);
      if (!paidAmount || !['cash', 'upi', 'card'].includes(method)) {
        return acc;
      }
      acc[method] += paidAmount;
      acc.total += paidAmount;
      return acc;
    }, { cash: 0, upi: 0, card: 0, total: 0 });
  }, [invoices, previousRangeDates]);

  const formatChange = (current, previous) => {
    if (!previous) {
      return { value: 0, label: '0.0%' };
    }
    const value = ((current - previous) / previous) * 100;
    return { value, label: `${value >= 0 ? '+' : ''}${value.toFixed(1)}%` };
  };

  const summaryChanges = useMemo(() => ({
    total: formatChange(paymentSummary.total, previousSummary.total),
    cash: formatChange(paymentSummary.cash, previousSummary.cash),
    upi: formatChange(paymentSummary.upi, previousSummary.upi),
    card: formatChange(paymentSummary.card, previousSummary.card)
  }), [paymentSummary, previousSummary]);

  const topProducts = useMemo(() => {
    const map = new Map();
    invoices.forEach((invoice) => {
      if (invoice.status !== 'paid') {
        return;
      }
      const key = getDateKey(invoice.invoiceDate || invoice.createdAt);
      if (!rangeKeySet.has(key)) {
        return;
      }
      if (!Array.isArray(invoice.items)) {
        return;
      }
      invoice.items.forEach((item) => {
        const name = item.productName || 'Product';
        const product = productIndex.get(String(item.product)) || productIndex.get(normalizeText(name));
        const unit = formatUnit(product?.unit || 'pcs');
        const existing = map.get(name) || { name, quantity: 0, revenue: 0, unit };
        const quantity = Number(item.quantity || 0);
        const revenue = Number(item.price || 0) * quantity;
        existing.quantity += quantity;
        existing.revenue += revenue;
        map.set(name, existing);
      });
    });
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [invoices, rangeKeySet, productIndex]);

  const topCustomers = useMemo(() => {
    const map = new Map();
    invoices.forEach((invoice) => {
      if (invoice.status !== 'paid') {
        return;
      }
      const key = getDateKey(invoice.invoiceDate || invoice.createdAt);
      if (!rangeKeySet.has(key)) {
        return;
      }
      const customerKey = normalizeText(invoice.customerEmail) || normalizePhone(invoice.customerPhone) || normalizeText(invoice.customerName);
      const existing = map.get(customerKey) || { name: invoice.customerName || 'Customer', total: 0 };
      existing.total += getPaidAmount(invoice);
      map.set(customerKey, existing);
    });
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [invoices, rangeKeySet]);

  const dateRangeLabel = useMemo(() => {
    if (rangeDates.length === 0) {
      return '';
    }
    const format = (date) => date.toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
    const start = rangeDates[0];
    const end = rangeDates[rangeDates.length - 1];
    return `${format(start)} - ${format(end)}`;
  }, [rangeDates]);

  const getMonthRange = (offset) => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const end = new Date(now.getFullYear(), now.getMonth() + offset + 1, 0, 23, 59, 59, 999);
    return { start, end };
  };

  const lastMonthTotal = useMemo(() => {
    const { start, end } = getMonthRange(-1);
    return invoices.reduce((sum, invoice) => {
      if (invoice.status !== 'paid') {
        return sum;
      }
      const date = new Date(invoice.invoiceDate || invoice.createdAt);
      if (date < start || date > end) {
        return sum;
      }
      return sum + getPaidAmount(invoice);
    }, 0);
  }, [invoices]);

  const prevMonthTotal = useMemo(() => {
    const { start, end } = getMonthRange(-2);
    return invoices.reduce((sum, invoice) => {
      if (invoice.status !== 'paid') {
        return sum;
      }
      const date = new Date(invoice.invoiceDate || invoice.createdAt);
      if (date < start || date > end) {
        return sum;
      }
      return sum + getPaidAmount(invoice);
    }, 0);
  }, [invoices]);

  const lastMonthChange = prevMonthTotal > 0
    ? ((lastMonthTotal - prevMonthTotal) / prevMonthTotal) * 100
    : 0;

  const todayTotal = useMemo(() => {
    const todayKey = getDateKey(new Date());
    return salesByDate.get(todayKey)?.total || 0;
  }, [salesByDate]);

  const bestDay = useMemo(() => {
    return chartSeries.reduce((best, entry) => {
      if (!best || entry.total > best.total) {
        return { label: entry.label, total: entry.total };
      }
      return best;
    }, null);
  }, [chartSeries]);

  const chartLinePath = useMemo(() => {
    if (chartSeries.length === 0) {
      return '';
    }
    const points = chartSeries.map((entry, index) => {
      const x = (index / Math.max(chartSeries.length - 1, 1)) * 100;
      const y = 100 - (entry.profit / maxChartValue) * 100;
      return { x, y };
    });
    const [first, ...rest] = points;
    let path = `M ${first.x},${first.y}`;
    rest.forEach((point, index) => {
      const prev = points[index];
      const midX = (prev.x + point.x) / 2;
      path += ` Q ${midX},${prev.y} ${point.x},${point.y}`;
    });
    return path;
  }, [chartSeries, maxChartValue]);

  return (
    <div className="daily-sales-shell">
      <div className="daily-sales-container">
        <header className="daily-sales-hero">
          <div>
            <h1 className="daily-sales-title">Daily Sales</h1>
          </div>
          <div className="daily-sales-controls">
            <div className="daily-range-toggle">
              <button type="button" className={range === 'today' ? 'active' : ''} onClick={() => setRange('today')}>Today</button>
              <button type="button" className={range === 'month' ? 'active' : ''} onClick={() => setRange('month')}>This Month</button>
            </div>
            <button type="button" className="date-selector">
              <span>{dateRangeLabel}</span>
              <span className="caret">▾</span>
            </button>
          </div>
        </header>

        <section className="daily-sales-summary">
          <div className="summary-card total">
            <div className="summary-label">Total Sales</div>
            {loading ? <strong>Loading...</strong> : <strong>{formatMoney(paymentSummary.total)}</strong>}
            <small className={summaryChanges.total.value >= 0 ? 'trend up' : 'trend down'}>
              {summaryChanges.total.label}
            </small>
          </div>
          <div className="summary-card cash">
            <div className="summary-label">Cash</div>
            {loading ? <strong>Loading...</strong> : <strong>{formatMoney(paymentSummary.cash)}</strong>}
            <small className={summaryChanges.cash.value >= 0 ? 'trend up' : 'trend down'}>
              {summaryChanges.cash.label}
            </small>
          </div>
          <div className="summary-card upi">
            <div className="summary-label">UPI</div>
            {loading ? <strong>Loading...</strong> : <strong>{formatMoney(paymentSummary.upi)}</strong>}
            <small className={summaryChanges.upi.value >= 0 ? 'trend up' : 'trend down'}>
              {summaryChanges.upi.label}
            </small>
          </div>
          <div className="summary-card card">
            <div className="summary-label">Card</div>
            {loading ? <strong>Loading...</strong> : <strong>{formatMoney(paymentSummary.card)}</strong>}
            <small className={summaryChanges.card.value >= 0 ? 'trend up' : 'trend down'}>
              {summaryChanges.card.label}
            </small>
          </div>
        </section>

        <div className="daily-sales-layout">
          <section className="daily-sales-main">
            <div className="daily-sales-card chart-card">
              <div className="card-header">
                <div>
                  <h2>Sales Breakdown</h2>
                </div>
              </div>
              <div className="daily-sales-legend">
                <span className="legend-item revenue">Revenue</span>
                <span className="legend-item profit">Profit</span>
              </div>
              <div className="daily-sales-chart-panel">
                <div className="daily-sales-y-axis">
                  {yAxisTicks.slice().reverse().map((tick) => (
                    <span key={`tick-${tick}`}>{formatAxisValue(tick)}</span>
                  ))}
                </div>
                <div className="daily-sales-chart-area">
                  <div className="daily-sales-chart-grid">
                    {yAxisTicks.map((tick) => (
                      <span
                        key={`grid-${tick}`}
                        className="daily-sales-grid-line"
                        style={{ bottom: `${(tick / maxChartValue) * 100}%` }}
                      />
                    ))}
                  </div>
                  <svg className="daily-sales-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                    <path d={chartLinePath} />
                  </svg>
                  <div className="daily-sales-chart-bars">
                    {chartSeries.map((entry, index) => (
                      <div
                        key={entry.label}
                        className="daily-sales-column"
                        onMouseEnter={() => setActiveChartIndex(index)}
                        onMouseLeave={() => setActiveChartIndex(null)}
                      >
                        <div
                          className="daily-sales-bar"
                          style={{ height: `${(entry.revenue / maxChartValue) * 100}%` }}
                        />
                        {activeChartIndex === index && (
                          <div className="daily-sales-tooltip">
                            <strong>{entry.label}</strong>
                            <span>Revenue: {formatMoney(entry.revenue)}</span>
                            <span>Profit: {formatMoney(entry.profit)}</span>
                          </div>
                        )}
                        <span className="daily-sales-label">{entry.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="daily-sales-card overview-card">
              <div className="card-header">
                <div>
                  <h2>Sales Overview</h2>
                </div>
              </div>
              <div className="overview-grid">
                <div className="overview-item">
                  <div>
                    <span>Sales Today</span>
                    <strong>{formatMoney(todayTotal)}</strong>
                  </div>
                  <span className="overview-icon">↗</span>
                </div>
                <div className="overview-item">
                  <div>
                    <span>Last Month</span>
                    <strong>{formatMoney(lastMonthTotal)}</strong>
                    <small className={lastMonthChange >= 0 ? 'trend up' : 'trend down'}>
                      {lastMonthChange >= 0 ? '+' : ''}{lastMonthChange.toFixed(1)}%
                    </small>
                  </div>
                </div>
                <div className="overview-item highlight">
                  <div>
                    <span>Best Day</span>
                    <strong>{bestDay ? formatMoney(bestDay.total) : formatMoney(0)}</strong>
                    <small>{bestDay ? bestDay.label : 'No data'}</small>
                  </div>
                  <span className="overview-icon">★</span>
                </div>
              </div>
            </div>
          </section>

          <aside className="daily-sales-side">
            <div className="daily-sales-card side-card">
              <div className="card-header">
                <div>
                  <h2>Top 5 Products</h2>
                </div>
              </div>
              <div className="daily-sales-list">
                {topProducts.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-state-illustration" aria-hidden="true"></div>
                    <p>No data available</p>
                  </div>
                ) : (
                  topProducts.map((product, index) => (
                    <div key={product.name} className="daily-sales-list-row compact">
                      <span className="rank">{index + 1}</span>
                      <div>
                        <strong>{product.name}</strong>
                      </div>
                      <span className="amount">{product.quantity} {product.unit}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="daily-sales-card side-card">
              <div className="card-header">
                <div>
                  <h2>Top 5 Customers</h2>
                </div>
              </div>
              <div className="daily-sales-list">
                {topCustomers.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-state-illustration" aria-hidden="true"></div>
                    <p>No data available</p>
                  </div>
                ) : (
                  topCustomers.map((customer, index) => (
                    <div key={`${customer.name}-${index}`} className="daily-sales-list-row compact">
                      <span className="rank">{index + 1}</span>
                      <div>
                        <strong>{customer.name}</strong>
                      </div>
                      <span className="amount">{formatMoney(customer.total)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default DailySales;

import React, { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import './Dashboard.css';

function Dashboard() {
  const { storeName } = useAuth();
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState('7d');
  const [activeChartIndex, setActiveChartIndex] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [customersRes, productsRes, invoicesRes] = await Promise.all([
        api.get('/customers'),
        api.get('/products'),
        api.get('/invoices')
      ]);
      setCustomers(customersRes.data || []);
      setProducts(productsRes.data || []);
      setInvoices(invoicesRes.data || []);
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatMoney = (value) => `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

  const formatCompactMoney = (value) => {
    const formatted = Number(value || 0).toLocaleString('en-IN', {
      notation: 'compact',
      maximumFractionDigits: 1
    });
    return `₹${formatted}`;
  };

  const normalizeText = (value) => String(value || '').trim().toLowerCase();
  const normalizePhone = (value) => String(value || '').replace(/\D/g, '');
  const normalizePaymentMethod = (value) => String(value || '').trim().toLowerCase();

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
    return customer?.customerType || 'regular';
  };

  const getPaidAmount = (invoice) => {
    if (invoice.status === 'paid' && !Number.isFinite(Number(invoice.paidAmount))) {
      return Number(invoice.total || 0);
    }
    return Number(invoice.paidAmount || 0);
  };

  const getPaymentAmount = (invoice) => {
    if (invoice.status !== 'paid') {
      return 0;
    }
    return getPaidAmount(invoice);
  };

  const totals = useMemo(() => {
    const revenue = invoices.reduce((sum, invoice) => sum + Number(invoice.total || 0), 0);
    const cost = invoices.reduce((sum, invoice) => sum + Number(invoice.subtotal || 0), 0);
    const profit = revenue - cost;
    return { revenue, cost, profit };
  }, [invoices]);

  const lowStockThreshold = 5;
  const lowStockProducts = products.filter((product) => Number(product.quantity || 0) <= lowStockThreshold);

  const retailCount = customers.filter((customer) => customer.customerType !== 'wholesale').length;
  const wholesaleCount = customers.filter((customer) => customer.customerType === 'wholesale').length;

  const revenueByType = useMemo(() => {
    return invoices.reduce((acc, invoice) => {
      const type = resolveCustomerType(invoice);
      const bucket = type === 'wholesale' ? 'wholesale' : 'retail';
      acc[bucket] += Number(invoice.total || 0);
      return acc;
    }, { retail: 0, wholesale: 0 });
  }, [invoices, customerIndex]);

  const getRangeDays = (value) => ({ today: 1, '7d': 7, '30d': 30 }[value] || 7);

  const buildDateSeries = (days) => {
    const series = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = days - 1; i >= 0; i -= 1) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      series.push(date);
    }
    return series;
  };

  const getDateKey = (value) => {
    const date = new Date(value);
    date.setHours(0, 0, 0, 0);
    return date.toISOString().slice(0, 10);
  };

  const rangeDates = useMemo(() => buildDateSeries(getRangeDays(range)), [range]);

  const salesByDate = useMemo(() => {
    const map = new Map();
    rangeDates.forEach((date) => {
      map.set(getDateKey(date), {
        revenue: 0,
        cost: 0,
        profit: 0,
        items: 0,
        cash: 0,
        upi: 0,
        card: 0,
        customers: new Set()
      });
    });
    invoices.forEach((invoice) => {
      const key = getDateKey(invoice.invoiceDate || invoice.createdAt);
      if (!map.has(key)) {
        return;
      }
      const total = Number(invoice.total || 0);
      const subtotal = Number(invoice.subtotal || 0);
      const items = Array.isArray(invoice.items)
        ? invoice.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
        : 0;
      const entry = map.get(key);
      entry.revenue += total;
      entry.cost += subtotal;
      entry.items += items;
      entry.profit = entry.revenue - entry.cost;

      const customerKey = normalizeText(invoice.customerEmail)
        || normalizePhone(invoice.customerPhone)
        || normalizeText(invoice.customerName)
        || invoice._id;
      entry.customers.add(customerKey);

      const method = normalizePaymentMethod(invoice.paymentMethod);
      const paidAmount = getPaymentAmount(invoice);
      if (paidAmount > 0 && (method === 'cash' || method === 'upi' || method === 'card')) {
        entry[method] += paidAmount;
      }
    });
    return map;
  }, [invoices, rangeDates]);

  const chartSeries = useMemo(() => {
    return rangeDates.map((date) => {
      const key = getDateKey(date);
      const entry = salesByDate.get(key);
      const cash = entry?.cash || 0;
      const upi = entry?.upi || 0;
      const card = entry?.card || 0;
      const totalPayments = cash + upi + card;
      const customers = entry?.customers ? entry.customers.size : 0;
      return {
        label: date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
        ...entry,
        cash,
        upi,
        card,
        totalPayments,
        customers
      };
    });
  }, [rangeDates, salesByDate]);

  const maxChartValue = Math.max(
    ...chartSeries.map((entry) => entry.totalPayments || 0),
    1
  );

  const paymentSummary = useMemo(() => {
    return chartSeries.reduce((acc, entry) => {
      acc.cash += entry.cash || 0;
      acc.upi += entry.upi || 0;
      acc.card += entry.card || 0;
      acc.total += entry.totalPayments || 0;
      return acc;
    }, { cash: 0, upi: 0, card: 0, total: 0 });
  }, [chartSeries]);



  const topCustomers = useMemo(() => {
    const map = new Map();
    invoices.forEach((invoice) => {
      const key = normalizeText(invoice.customerEmail) || normalizePhone(invoice.customerPhone) || normalizeText(invoice.customerName);
      const existing = map.get(key) || {
        name: invoice.customerName || 'Customer',
        total: 0
      };
      existing.total += Number(invoice.total || 0);
      map.set(key, existing);
    });
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 3);
  }, [invoices]);

  const todayKey = useMemo(() => getDateKey(new Date()), []);

  const todayCollection = useMemo(() => {
    return invoices.reduce((sum, invoice) => {
      const key = getDateKey(invoice.invoiceDate || invoice.createdAt);
      if (key !== todayKey) {
        return sum;
      }
      return sum + getPaymentAmount(invoice);
    }, 0);
  }, [invoices, todayKey]);

  const stockValue = useMemo(() => {
    return products.reduce((sum, product) => {
      return sum + Number(product.price || 0) * Number(product.quantity || 0);
    }, 0);
  }, [products]);

  const activeCustomerCount = useMemo(() => {
    const keys = new Set();
    invoices.forEach((invoice) => {
      const key = normalizeText(invoice.customerEmail)
        || normalizePhone(invoice.customerPhone)
        || normalizeText(invoice.customerName);
      if (key) {
        keys.add(key);
      }
    });
    return keys.size;
  }, [invoices]);

  const creditCount = customers.filter((customer) => customer.customerType === 'credit').length;
  const totalCustomerBase = Math.max(customers.length, 1);
  const retailPercent = Math.round((retailCount / totalCustomerBase) * 100);
  const wholesalePercent = Math.round((wholesaleCount / totalCustomerBase) * 100);
  const creditPercent = Math.round((creditCount / totalCustomerBase) * 100);

  const donutPercentages = useMemo(() => {
    const total = Math.max(retailCount + wholesaleCount + creditCount, 1);
    const retail = Math.round((retailCount / total) * 100);
    const wholesale = Math.round((wholesaleCount / total) * 100);
    const credit = Math.max(100 - retail - wholesale, 0);
    return { retail, wholesale, credit };
  }, [retailCount, wholesaleCount, creditCount]);

  const recentTransactions = useMemo(() => {
    return [...invoices]
      .sort((a, b) => new Date(b.invoiceDate || b.createdAt) - new Date(a.invoiceDate || a.createdAt))
      .slice(0, 5);
  }, [invoices]);

  const monthlySeries = useMemo(() => {
    const series = [];
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = date.getFullYear();
      const month = date.getMonth();
      const revenue = invoices.reduce((sum, invoice) => {
        const invoiceDate = new Date(invoice.invoiceDate || invoice.createdAt);
        if (invoiceDate.getFullYear() === year && invoiceDate.getMonth() === month) {
          return sum + Number(invoice.total || 0);
        }
        return sum;
      }, 0);
      const cost = invoices.reduce((sum, invoice) => {
        const invoiceDate = new Date(invoice.invoiceDate || invoice.createdAt);
        if (invoiceDate.getFullYear() === year && invoiceDate.getMonth() === month) {
          return sum + Number(invoice.subtotal || 0);
        }
        return sum;
      }, 0);
      const profit = revenue - cost;
      const profitPercent = revenue > 0 ? (profit / revenue) * 100 : 0;
      series.push({
        key: `${year}-${String(month + 1).padStart(2, '0')}`,
        label: date.toLocaleDateString('en-IN', { month: 'short' }),
        revenue,
        profit,
        profitPercent
      });
    }
    return series;
  }, [invoices]);

  const maxMonthlyRevenue = Math.max(
    ...monthlySeries.map((entry) => entry.revenue || 0),
    1
  );

  const maxProfitPercent = Math.max(
    ...monthlySeries.map((entry) => Math.max(entry.profitPercent || 0, 0)),
    1
  );

  const fixedMaxMonthlyRevenue = useMemo(() => {
    const raw = Math.max(maxMonthlyRevenue, 1);
    const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
    const normalized = raw / magnitude;
    let nice = 1;
    if (normalized <= 1) {
      nice = 1;
    } else if (normalized <= 2) {
      nice = 2;
    } else if (normalized <= 5) {
      nice = 5;
    } else {
      nice = 10;
    }
    return nice * magnitude;
  }, [maxMonthlyRevenue]);

  const fixedMaxProfitPercent = 10;

  const clampChartY = (value) => Math.min(98, Math.max(2, value));

  const buildSmoothPath = (points) => {
    if (points.length === 0) {
      return '';
    }
    if (points.length === 1) {
      const { x, y } = points[0];
      return `M ${x} ${y}`;
    }
    let path = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i += 1) {
      const prev = points[i - 1];
      const curr = points[i];
      const next = points[i + 1] || curr;
      const cp1x = prev.x + (curr.x - prev.x) / 2;
      const cp1y = clampChartY(prev.y + (curr.y - prev.y) / 2);
      const cp2x = curr.x - (next.x - prev.x) / 6;
      const cp2y = clampChartY(curr.y - (next.y - prev.y) / 6);
      path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${curr.x} ${curr.y}`;
    }
    return path;
  };

  const dailyLinePath = useMemo(() => {
    if (chartSeries.length === 0) {
      return '';
    }
    return chartSeries.map((entry, index) => {
      const x = chartSeries.length === 1 ? 50 : (index / (chartSeries.length - 1)) * 100;
      const y = 100 - (entry.totalPayments / maxChartValue) * 100;
      return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
    }).join(' ');
  }, [chartSeries, maxChartValue]);

  const revenueAxisLabels = useMemo(() => {
    const top = maxChartValue;
    const mid = top / 2;
    return [top, mid, 0].map((value) => formatMoney(value));
  }, [maxChartValue]);

  const monthlyRevenuePoints = useMemo(() => {
    if (monthlySeries.length === 0) {
      return [];
    }
    return monthlySeries.map((entry, index) => {
      const x = monthlySeries.length === 1 ? 50 : (index / (monthlySeries.length - 1)) * 100;
      const revenueValue = Math.max(entry.revenue || 0, 0);
      const yRaw = 100 - (revenueValue / fixedMaxMonthlyRevenue) * 100;
      return { x, y: clampChartY(yRaw) };
    });
  }, [monthlySeries, fixedMaxMonthlyRevenue]);

  const monthlyRevenuePath = useMemo(() => {
    return buildSmoothPath(monthlyRevenuePoints);
  }, [monthlyRevenuePoints]);

  const monthlyRevenueAreaPath = useMemo(() => {
    if (monthlyRevenuePoints.length === 0) {
      return '';
    }
    const linePath = buildSmoothPath(monthlyRevenuePoints);
    const lastPoint = monthlyRevenuePoints[monthlyRevenuePoints.length - 1];
    const firstPoint = monthlyRevenuePoints[0];
    return `${linePath} L ${lastPoint.x} 100 L ${firstPoint.x} 100 Z`;
  }, [monthlyRevenuePoints]);

  const monthlyProfitPath = useMemo(() => {
    if (monthlySeries.length === 0) {
      return '';
    }
    const points = monthlySeries.map((entry, index) => {
      const x = monthlySeries.length === 1 ? 50 : (index / (monthlySeries.length - 1)) * 100;
      const profitValue = Math.max(entry.profitPercent || 0, 0);
      const yRaw = 100 - (profitValue / fixedMaxProfitPercent) * 100;
      return { x, y: clampChartY(yRaw) };
    });
    return buildSmoothPath(points);
  }, [monthlySeries, fixedMaxProfitPercent]);

  const monthlyRevenueAxis = useMemo(() => {
    const top = fixedMaxMonthlyRevenue;
    const mid = top / 2;
    return [top, mid, 0].map((value) => formatCompactMoney(value));
  }, [fixedMaxMonthlyRevenue]);

  const monthlyProfitAxis = useMemo(() => {
    const top = fixedMaxProfitPercent;
    const mid = top / 2;
    return [top, mid, 0].map((value) => `${Math.round(value)}%`);
  }, []);

  const monthlyProfitPoints = useMemo(() => {
    if (monthlySeries.length === 0) {
      return [];
    }
    return monthlySeries.map((entry, index) => {
      const x = monthlySeries.length === 1 ? 50 : (index / (monthlySeries.length - 1)) * 100;
      const profitValue = Math.max(entry.profitPercent || 0, 0);
      const yRaw = 100 - (profitValue / fixedMaxProfitPercent) * 100;
      const y = clampChartY(yRaw);
      return {
        x,
        y,
        label: `${Math.round(profitValue)}%`
      };
    });
  }, [monthlySeries, fixedMaxProfitPercent]);

  const metrics = [
    {
      label: 'Total Revenue',
      value: formatMoney(totals.revenue),
      helper: 'All invoices'
    },
    {
      label: "Today's Collection",
      value: formatMoney(todayCollection),
      helper: 'Cash + UPI + Card'
    },
    {
      label: 'Total Expenses',
      value: formatMoney(totals.cost),
      helper: 'This month'
    },
    {
      label: 'Stock Value',
      value: formatMoney(stockValue),
      helper: 'Available inventory'
    }
  ];

  const quickActions = [
    {
      title: 'Create Invoice',
      link: '/invoices/create',
      description: 'Generate a new bill quickly.'
    },
    {
      title: 'Add Product',
      link: '/products',
      description: 'Update inventory records.'
    },
    {
      title: 'Add Customer',
      link: '/customers',
      description: 'Create a new customer profile.'
    },
    {
      title: 'View Reports',
      link: '/reports',
      description: 'Review performance insights.'
    }
  ];

  return (
    <div className="dashboard-shell">
      <div className="dashboard-wrap">
        <header className="dashboard-topbar">
          <div className="topbar-search">
            <span className="search-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </span>
            <input type="text" placeholder="Search sales, products, or customers..." />
          </div>
          <div className="topbar-actions">
            <button type="button" className="icon-button" aria-label="Notifications">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </button>
            <button type="button" className="icon-button" aria-label="Messages">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </button>
            <div className="date-chip">
              <span>Today's Date</span>
              <strong>{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</strong>
            </div>
            <div className="profile-chip">
              <div className="avatar">{(storeName || 'S').charAt(0).toUpperCase()}</div>
              <div>
                <span>Store</span>
                <strong>{storeName || 'Store'}</strong>
              </div>
            </div>
          </div>
        </header>

        <section className="metrics-grid">
          {metrics.map((card) => (
            <div key={card.label} className="metric-card">
              <span>{card.label}</span>
              {loading ? <strong>Loading...</strong> : <strong>{card.value}</strong>}
              <small>{card.helper}</small>
            </div>
          ))}
        </section>

        <section className="dashboard-grid grid-12">
          <div className="dashboard-card span-12">
            <div className="card-header">
              <div>
                <h2>Daily Sales Overview</h2>
                <p>Cash, UPI, and card collection trends.</p>
              </div>
              <div className="range-filters">
                <button type="button" className={range === 'today' ? 'active' : ''} onClick={() => setRange('today')}>Today</button>
                <button type="button" className={range === '7d' ? 'active' : ''} onClick={() => setRange('7d')}>Last 7 Days</button>
                <button type="button" className={range === '30d' ? 'active' : ''} onClick={() => setRange('30d')}>Last 30 Days</button>
              </div>
            </div>
            <div className="chart-canvas">
              <div className="chart-axis left">
                <span>{revenueAxisLabels[0]}</span>
                <span>{revenueAxisLabels[1]}</span>
                <span>{revenueAxisLabels[2]}</span>
              </div>
              <svg className="chart-line" viewBox="0 0 100 100" preserveAspectRatio="none">
                <path className="chart-line-path" d={dailyLinePath} />
              </svg>
              <div className="chart">
                {chartSeries.map((entry, index) => (
                  <div
                    key={entry.label}
                    className="chart-column"
                    onMouseEnter={() => setActiveChartIndex(index)}
                    onMouseLeave={() => setActiveChartIndex(null)}
                  >
                    <div className="bar-group stacked">
                      <span className="bar cash" style={{ height: `${(entry.cash / maxChartValue) * 100}%` }} />
                      <span className="bar upi" style={{ height: `${(entry.upi / maxChartValue) * 100}%` }} />
                      <span className="bar card" style={{ height: `${(entry.card / maxChartValue) * 100}%` }} />
                    </div>
                    {activeChartIndex === index && (
                      <div className="chart-tooltip">
                        <strong>{entry.label}</strong>
                        <span>Total: {formatMoney(entry.totalPayments)}</span>
                        <span>Cash: {formatMoney(entry.cash)}</span>
                        <span>UPI: {formatMoney(entry.upi)}</span>
                        <span>Card: {formatMoney(entry.card)}</span>
                        <span>Customers: {entry.customers}</span>
                      </div>
                    )}
                    <span className="chart-label">{entry.label}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="chart-legend">
              <span><i className="legend-dot cash" />Cash {formatMoney(paymentSummary.cash)}</span>
              <span><i className="legend-dot upi" />UPI {formatMoney(paymentSummary.upi)}</span>
              <span><i className="legend-dot card" />Card {formatMoney(paymentSummary.card)}</span>
              <span><i className="legend-dot total" />Total Sales {formatMoney(paymentSummary.total)}</span>
            </div>
          </div>

          <div className="dashboard-card span-4 profit-card">
            <div className="profit-header">
              <div>
                <h3>Profit / Loss</h3>
                <p>Net performance snapshot</p>
              </div>
              <span className="pill">Monthly</span>
            </div>
            <div className="profit-amount">
              <strong>{formatMoney(totals.profit)}</strong>
              <span className={totals.profit >= 0 ? 'trend up' : 'trend down'}>
                {totals.profit >= 0 ? '▲' : '▼'} {Math.round((Math.abs(totals.profit) / Math.max(totals.revenue, 1)) * 100)}%
              </span>
            </div>
            <div className="profit-bar">
              <span style={{ width: `${Math.min(Math.abs(totals.profit) / Math.max(totals.revenue, 1), 1) * 100}%` }} />
            </div>
            <div className="profit-breakdown">
              <div>
                <span>Total Revenue</span>
                <strong>{formatMoney(totals.revenue)}</strong>
              </div>
              <div>
                <span>Total Expenses</span>
                <strong>{formatMoney(totals.cost)}</strong>
              </div>
              <div>
                <span>Today's Collection</span>
                <strong>{formatMoney(todayCollection)}</strong>
              </div>
            </div>
          </div>

          <div className="dashboard-card span-4">
            <div className="card-header compact">
              <div>
                <h2>Customer Breakdown</h2>
                <p>Based on last 30 days</p>
              </div>
            </div>
            <div className="breakdown-body">
              <div className="donut-card">
                <div
                  className="donut-chart"
                  style={{
                    background: `conic-gradient(#7bb6ff 0 ${donutPercentages.retail}%, #9f95ff ${donutPercentages.retail}% ${donutPercentages.retail + donutPercentages.wholesale}%, #f6c278 ${donutPercentages.retail + donutPercentages.wholesale}% 100%)`
                  }}
                >
                  <div className="donut-hole">
                    <span>Total</span>
                    <strong>{customers.length}</strong>
                  </div>
                </div>
                <div className="donut-legend">
                  <div><span className="dot retail" />Retail <strong>{retailPercent}%</strong></div>
                  <div><span className="dot wholesale" />Wholesale <strong>{wholesalePercent}%</strong></div>
                  <div><span className="dot credit" />Credit <strong>{creditPercent}%</strong></div>
                </div>
              </div>
              <div className="breakdown-stats">
                <div>
                  <span>Total Customers</span>
                  <strong>{customers.length}</strong>
                </div>
                <div>
                  <span>Active Customers</span>
                  <strong>{activeCustomerCount}</strong>
                </div>
                <div>
                  <span>Retail</span>
                  <strong>{retailCount}</strong>
                </div>
                <div>
                  <span>Wholesale</span>
                  <strong>{wholesaleCount}</strong>
                </div>
                <div>
                  <span>Credit</span>
                  <strong>{creditCount}</strong>
                </div>
              </div>
            </div>
            <div className="compare-bar">
              <span
                className="compare-fill retail"
                style={{ width: `${(revenueByType.retail / Math.max(revenueByType.retail + revenueByType.wholesale, 1)) * 100}%` }}
              />
              <span
                className="compare-fill wholesale"
                style={{ width: `${(revenueByType.wholesale / Math.max(revenueByType.retail + revenueByType.wholesale, 1)) * 100}%` }}
              />
            </div>
          </div>

          <div className="dashboard-card span-4">
            <div className="card-header compact">
              <div>
                <h2>Low Stock Alerts</h2>
                <p>Items needing attention</p>
              </div>
            </div>
            <div className="stock-grid">
              {lowStockProducts.slice(0, 4).map((product) => (
                <div key={product._id} className="stock-card">
                  <strong>{Number(product.quantity || 0)}</strong>
                  <span>{product.name}</span>
                </div>
              ))}
              {lowStockProducts.length === 0 && (
                <div className="stock-empty">No low stock alerts.</div>
              )}
            </div>
            <Link to="/products" className="ghost-button">View All Products</Link>
          </div>

          <div className="dashboard-card span-4">
            <div className="card-header compact">
              <div>
                <h2>Quick Actions</h2>
                <p>Jump back into work</p>
              </div>
            </div>
            <div className="action-grid">
              {quickActions.map((action) => (
                <Link key={action.title} to={action.link} className="action-tile">
                  <strong>{action.title}</strong>
                  <span>{action.description}</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="dashboard-card span-8">
            <div className="card-header">
              <div>
                <h2>Recent Transactions</h2>
                <p>Latest invoices across the store.</p>
              </div>
              <Link to="/invoices" className="ghost-button">View All Transactions</Link>
            </div>
            <div className="table">
              <div className="table-head">
                <span>Invoice</span>
                <span>Customer</span>
                <span>Amount</span>
                <span>Status</span>
                <span>Age</span>
              </div>
              {recentTransactions.length === 0 ? (
                <div className="table-empty">No transactions yet.</div>
              ) : (
                recentTransactions.map((invoice) => (
                  <div key={invoice._id} className="table-row">
                    <strong>{invoice.invoiceNumber}</strong>
                    <span>{invoice.customerName}</span>
                    <span>{formatMoney(invoice.total)}</span>
                    <span className={`status-tag ${invoice.status}`}>
                      {invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1)}
                    </span>
                    <span>{new Date(invoice.invoiceDate || invoice.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</span>
                  </div>
                ))
              )}
            </div>
          </div>

        </section>
      </div>
    </div>
  );
}

export default Dashboard;

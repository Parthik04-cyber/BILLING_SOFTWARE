import React, { useEffect, useMemo, useState } from 'react';
import api from '../../services/api';

function AdminAnalytics() {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadAnalytics = async () => {
      try {
        const response = await api.get('/admin/dashboard');
        setMetrics(response.data || null);
      } catch (err) {
        console.error('Failed to load admin analytics:', err);
        setError('Failed to load analytics');
      } finally {
        setLoading(false);
      }
    };

    loadAnalytics();
  }, []);

  const topStores = useMemo(() => (metrics?.storeWise || []).slice(0, 5), [metrics]);

  const formatMoney = (value = 0) =>
    `₹${Number(value || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;

  return (
    <div className="admin-section">
      <header className="section-header">
        <h1>System Analytics</h1>
        <p>Revenue and store performance overview</p>
      </header>

      {loading ? <div className="loading-state">Loading analytics...</div> : null}
      {error ? <div className="error-state">{error}</div> : null}

      {!loading && !error && metrics ? (
        <>
          <section className="metrics-grid">
            <div className="metric-card total">
              <div className="metric-content">
                <strong>{metrics.totalStores || 0}</strong>
                <span>Total Stores</span>
              </div>
            </div>
            <div className="metric-card profit">
              <div className="metric-content">
                <strong>{metrics.totalUsers || 0}</strong>
                <span>Total Users</span>
              </div>
            </div>
            <div className="metric-card revenue">
              <div className="metric-content">
                <strong>{formatMoney(metrics.totalRevenue || 0)}</strong>
                <span>Total Revenue</span>
              </div>
            </div>
            <div className="metric-card loss">
              <div className="metric-content">
                <strong>{metrics.totalInvoices || 0}</strong>
                <span>Total Invoices</span>
              </div>
            </div>
          </section>

          <div className="users-table" style={{ marginTop: '1rem' }}>
            <div className="table-head">
              <span>Store</span>
              <span>Status</span>
              <span>Invoices</span>
              <span>Revenue</span>
            </div>
            {topStores.length === 0 ? (
              <div className="empty-state">No store analytics available</div>
            ) : (
              topStores.map((store) => (
                <div key={store.storeId} className="table-row">
                  <strong>{store.storeName}</strong>
                  <span>{store.status || 'active'}</span>
                  <span>{store.totalInvoices || 0}</span>
                  <span>{formatMoney(store.totalRevenue || 0)}</span>
                </div>
              ))
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

export default AdminAnalytics;

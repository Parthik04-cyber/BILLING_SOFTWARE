import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import './AdminDashboard.css';

function AdminDashboard() {
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [storesPage, setStoresPage] = useState(1);
  const itemsPerPage = 10;

  const fetchData = async () => {
    try {
      const storesRes = await api.get('/admin/stores').catch(() => ({ data: [] }));
      setStores(storesRes.data || []);
    } catch (err) {
      console.error('Failed to load admin data:', err);
      setError('Failed to load admin dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const formatMoney = (value = 0) =>
    `₹${Number(value || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    })}`;

  const getStoreOwner = (store) =>
    store.ownerName ||
    store.owner?.name ||
    store.owner?.username ||
    store.ownerEmail?.split('@')[0] ||
    'N/A';

  const getStoreSubscription = (store) =>
    store.subscriptionPlan ||
    store.subscription?.plan ||
    store.plan ||
    'Basic';

  const getStoreStatus = (store) => {
    const explicitStatus = (store.status || store.subscriptionStatus || '').toLowerCase();
    if (['active', 'expired', 'trial', 'suspended', 'pending'].includes(explicitStatus)) {
      return explicitStatus;
    }

    const revenue = store.totalRevenue || 0;
    const expense = store.totalExpense || 0;
    if (revenue > expense) {
      return 'active';
    }
    if (explicitStatus === 'inactive') {
      return 'expired';
    }
    return 'trial';
  };

  const getStatusLabel = (status) => {
    if (status === 'active') return 'Active';
    if (status === 'expired') return 'Expired';
    if (status === 'suspended') return 'Suspended';
    if (status === 'pending') return 'Pending';
    return 'Trial';
  };

  // Filter stores based on search and status
  const filteredStores = stores.filter((store) => {
    const storeName = (store.name || '').toLowerCase();
    const owner = getStoreOwner(store).toLowerCase();
    const matchesSearch =
      storeName.includes(searchTerm.toLowerCase()) || owner.includes(searchTerm.toLowerCase());
    const status = getStoreStatus(store);

    if (statusFilter === 'all') return matchesSearch;
    return matchesSearch && status === statusFilter;
  });

  // Pagination for stores
  const storesStartIndex = (storesPage - 1) * itemsPerPage;
  const storesEndIndex = storesStartIndex + itemsPerPage;
  const paginatedStores = filteredStores.slice(storesStartIndex, storesEndIndex);
  const storesTotalPages = Math.ceil(filteredStores.length / itemsPerPage);

  if (loading) {
    return (
      <div className="admin-dashboard">
        <div className="loading-state">Loading admin dashboard...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-dashboard">
        <div className="error-state">{error}</div>
      </div>
    );
  }

  const totalStores = stores.length;
  const profitStores = stores.filter(
    (store) => (store.totalRevenue || 0) > (store.totalExpense || 0)
  ).length;
  const lossStores = stores.filter(
    (store) => (store.totalRevenue || 0) < (store.totalExpense || 0)
  ).length;
  const totalRevenue = stores.reduce((sum, store) => sum + (store.totalRevenue || 0), 0);

  return (
    <div className="admin-dashboard">
      <header className="admin-header">
        <h1>Admin Dashboard</h1>
      </header>

      <section className="metrics-grid">
        <div className="metric-card total">
          <div className="metric-content" role="presentation">
            <strong>{totalStores}</strong>
            <span>Total Stores</span>
          </div>
          <span className="metric-dot" aria-hidden="true" />
        </div>
        <div className="metric-card profit">
          <div className="metric-content">
            <strong>{profitStores}</strong>
            <span>Profit Stores</span>
          </div>
          <span className="metric-dot" aria-hidden="true" />
        </div>
        <div className="metric-card loss">
          <div className="metric-content">
            <strong>{lossStores}</strong>
            <span>Loss Stores</span>
          </div>
          <span className="metric-dot" aria-hidden="true" />
        </div>
        <div className="metric-card revenue">
          <div className="metric-content">
            <strong>{formatMoney(totalRevenue)}</strong>
            <span>Total Revenue</span>
          </div>
          <span className="metric-dot" aria-hidden="true" />
        </div>
      </section>

      <section className="admin-section">
        <div className="section-header">
          <h2>Store List</h2>
          <p>Manage all stores and monitor their performance</p>
        </div>

        <div className="performance-filters">
          <input
            type="text"
            placeholder="Search stores..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setStoresPage(1);
            }}
            className="search-box"
          />
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setStoresPage(1);
            }}
            className="status-select"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="trial">Trial</option>
            <option value="expired">Expired</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>

        <div className="stores-table-new">
          {paginatedStores.length === 0 ? (
            <div className="table-empty">
              {filteredStores.length === 0 ? 'No stores found' : 'No stores on this page'}
            </div>
          ) : (
            <>
              <div className="table-head-new">
                <span>Store Name</span>
                <span>Owner</span>
                <span>Subscription</span>
                <span>Status</span>
                <span>Revenue</span>
              </div>
              {paginatedStores.map((store) => {
                const revenue = store.totalRevenue || 0;
                const status = getStoreStatus(store);
                return (
                  <div key={store._id} className="table-row-new">
                    <strong>{store.name}</strong>
                    <span>{getStoreOwner(store)}</span>
                    <span>{getStoreSubscription(store)}</span>
                    <div className="status-cell">
                      <span className={`status-badge-new ${status}`}>
                        {getStatusLabel(status)}
                      </span>
                    </div>
                    <span className="revenue-cell">{formatMoney(revenue)}</span>
                  </div>
                );
              })}
            </>
          )}
        </div>

        {storesTotalPages > 1 && (
          <div className="pagination-container">
            <span className="pagination-info">
              Page {storesPage} of {storesTotalPages}
            </span>
            <button
              className="pagination-btn"
              disabled={storesPage === 1}
              onClick={() => setStoresPage(1)}
            >
              {'<<'}
            </button>
            <button
              className="pagination-btn"
              disabled={storesPage === 1}
              onClick={() => setStoresPage(storesPage - 1)}
            >
              {'<'}
            </button>
            {Array.from({ length: storesTotalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                className={`pagination-number ${storesPage === page ? 'active' : ''}`}
                onClick={() => setStoresPage(page)}
              >
                {page}
              </button>
            ))}
            <button
              className="pagination-btn"
              disabled={storesPage === storesTotalPages}
              onClick={() => setStoresPage(storesPage + 1)}
            >
              {'>'}
            </button>
            <button
              className="pagination-btn"
              disabled={storesPage === storesTotalPages}
              onClick={() => setStoresPage(storesTotalPages)}
            >
              {'>>'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

export default AdminDashboard;

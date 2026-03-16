import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import './AdminStores.css';

function AdminStores() {
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, storeId: null, storeName: '' });
  const [deleting, setDeleting] = useState(false);

  const fetchStores = async () => {
    try {
      const response = await api.get('/admin/stores');
      setStores(response.data || []);
    } catch (err) {
      console.error('Failed to load stores:', err);
      setError('Failed to load stores');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStores();
  }, []);

  const formatMoney = (value = 0) => `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

  const handleDeleteClick = (storeId, storeName) => {
    setDeleteModal({ isOpen: true, storeId, storeName });
  };

  const handleDeleteCancel = () => {
    setDeleteModal({ isOpen: false, storeId: null, storeName: '' });
  };

  const handleDeleteConfirm = async () => {
    const { storeId } = deleteModal;
    setDeleting(true);

    try {
      await api.delete(`/admin/stores/${storeId}`);
      
      // Remove store from list
      setStores((currentStores) => currentStores.filter((store) => (store.id || store._id) !== storeId));
      
      // Close modal
      setDeleteModal({ isOpen: false, storeId: null, storeName: '' });
      
      // Show success message
      console.log('Store deleted successfully');
    } catch (err) {
      console.error('Failed to delete store:', err);
      setError(err.response?.data?.message || 'Failed to delete store');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <div className="admin-section"><div className="loading-state">Loading stores...</div></div>;
  }

  if (error) {
    return <div className="admin-section"><div className="error-state">{error}</div></div>;
  }

  return (
    <div className="admin-section">
      <header className="section-header">
        <h1>All Stores</h1>
        <p>Manage all stores in the system</p>
      </header>

      <div className="stores-grid">
        {stores.length === 0 ? (
          <div className="empty-state">No stores found</div>
        ) : (
          stores.map((store) => {
            const storeId = store.id || store._id;

            return (
            <div key={storeId} className="store-card">
              <div className="store-header">
                <h3>{store.name}</h3>
                <span className={`status-badge ${store.status}`}>{store.status}</span>
              </div>
              <div className="store-stats">
                <div>
                  <span>Revenue</span>
                  <strong>{formatMoney(store.totalRevenue)}</strong>
                </div>
                <div>
                  <span>Invoices</span>
                  <strong>{store.totalInvoices}</strong>
                </div>
              </div>
              <div className="store-owner">
                <span>Owner</span>
                <small>{store.ownerEmail}</small>
              </div>
              <div className="store-actions">
                <button 
                  className="delete-btn"
                  onClick={() => handleDeleteClick(storeId, store.name)}
                  title="Delete this store permanently"
                >
                  Delete
                </button>
              </div>
            </div>
          )})
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteModal.isOpen && (
        <div className="modal-overlay" onClick={handleDeleteCancel}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Delete Store?</h2>
            <p className="modal-warning">
              Are you sure you want to permanently delete this store?
            </p>
            <p className="store-name-display">
              <strong>{deleteModal.storeName}</strong>
            </p>
            <div className="modal-danger-text">
              <p>This action will also delete all associated data including:</p>
              <ul>
                <li>All subscription records for this store</li>
                <li>All invoices</li>
                <li>All customers</li>
                <li>All products</li>
                <li>All payments and sales records</li>
                <li>All other store data</li>
              </ul>
              <p><strong>This cannot be undone.</strong></p>
            </div>
            <div className="modal-actions">
              <button 
                className="btn-cancel" 
                onClick={handleDeleteCancel}
                disabled={deleting}
              >
                Cancel
              </button>
              <button 
                className="btn-delete" 
                onClick={handleDeleteConfirm}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Permanently Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminStores;

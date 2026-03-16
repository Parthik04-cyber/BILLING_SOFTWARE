/**
 * Admin Subscriptions Panel
 * Displays pending subscriptions and allows approval/rejection
 */

import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import './AdminSubscriptions.css';

const AdminSubscriptions = () => {
  const [pendingSubscriptions, setPendingSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [processingId, setProcessingId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(null);

  useEffect(() => {
    fetchPendingSubscriptions();
    // Refresh every 30 seconds
    const interval = setInterval(fetchPendingSubscriptions, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchPendingSubscriptions = async () => {
    try {
      setLoading(true);
      const response = await api.get('/subscriptions/admin/subscriptions/pending');
      setPendingSubscriptions(response.data?.data || []);
      setError('');
    } catch (err) {
      console.error('Error fetching pending subscriptions:', err);
      setError('Failed to load pending subscriptions');
      setPendingSubscriptions([]);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (subscriptionId) => {
    setProcessingId(subscriptionId);
    try {
      const response = await api.post(`/subscriptions/admin/subscriptions/${subscriptionId}/approve`);
      
      if (response.data?.success) {
        // Remove from pending list
        setPendingSubscriptions(
          pendingSubscriptions.filter(sub => sub.id !== subscriptionId)
        );
        setError('');
      }
    } catch (err) {
      console.error('Error approving subscription:', err);
      setError(`Failed to approve subscription: ${err.response?.data?.message || err.message}`);
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectClick = (subscriptionId) => {
    setShowRejectModal(subscriptionId);
    setRejectionReason('');
  };

  const handleConfirmReject = async () => {
    if (!showRejectModal) return;

    setRejectingId(showRejectModal);
    try {
      const response = await api.post(
        `/subscriptions/admin/subscriptions/${showRejectModal}/reject`,
        { reason: rejectionReason || null }
      );

      if (response.data?.success) {
        setPendingSubscriptions(
          pendingSubscriptions.filter(sub => sub.id !== showRejectModal)
        );
        setShowRejectModal(null);
        setRejectionReason('');
        setError('');
      }
    } catch (err) {
      console.error('Error rejecting subscription:', err);
      setError(`Failed to reject subscription: ${err.response?.data?.message || err.message}`);
    } finally {
      setRejectingId(null);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const formatAmount = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR'
    }).format(amount);
  };

  if (loading) {
    return (
      <div className="admin-subscriptions">
        <div className="loading">
          <div className="spinner"></div>
          <p>Loading subscriptions...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-subscriptions">
      <div className="subscriptions-header">
        <h2>Pending Subscriptions</h2>
        <span className="badge">{pendingSubscriptions.length}</span>
        <button
          type="button"
          className="btn btn-sm btn-refresh"
          onClick={fetchPendingSubscriptions}
          disabled={loading}
        >
          🔄 Refresh
        </button>
      </div>

      {error && (
        <div className="alert alert-error">
          {error}
          <button
            type="button"
            className="alert-close"
            onClick={() => setError('')}
          >
            ×
          </button>
        </div>
      )}

      {pendingSubscriptions.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">✅</div>
          <p>No pending subscriptions</p>
          <p className="empty-subtitle">All subscription requests have been reviewed</p>
        </div>
      ) : (
        <div className="subscriptions-table-wrapper">
          <table className="subscriptions-table">
            <thead>
              <tr>
                <th>Store Name</th>
                <th>Plan</th>
                <th>Billing</th>
                <th>Amount</th>
                <th>Payment Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pendingSubscriptions.map((subscription) => (
                <tr key={subscription.id} className="subscription-row">
                  <td className="store-name">
                    <div>
                      <strong>{subscription.store?.name}</strong>
                      {/* <small>{subscription.store?.owner_id}</small> */}
                    </div>
                  </td>
                  <td className="plan-type">
                    <span className={`plan-badge ${subscription.plan_type}`}>
                      {subscription.plan_type === 'medium' ? 'Medium' : subscription.plan_type === 'pro' ? 'Pro' : 'Free'}
                    </span>
                  </td>
                  <td>
                    {subscription.billing_cycle === 'monthly' ? 'Monthly' : subscription.billing_cycle === 'yearly' ? 'Yearly' : '-'}
                  </td>
                  <td className="amount">
                    {subscription.payment ? formatAmount(subscription.payment.amount) : 'N/A'}
                  </td>
                  <td className="date">
                    {subscription.payment?.created_at 
                      ? formatDate(subscription.payment.created_at)
                      : '-'}
                  </td>
                  <td className="actions">
                    <button
                      type="button"
                      className="btn btn-sm btn-approve"
                      onClick={() => handleApprove(subscription.id)}
                      disabled={processingId === subscription.id}
                    >
                      {processingId === subscription.id ? '...' : '✓ Approve'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-reject"
                      onClick={() => handleRejectClick(subscription.id)}
                      disabled={rejectingId === subscription.id}
                    >
                      {rejectingId === subscription.id ? '...' : '✕ Reject'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="modal-overlay" onClick={() => setShowRejectModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Reject Subscription</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowRejectModal(null)}
              >
                ×
              </button>
            </div>

            <div className="modal-body">
              <p>Are you sure you want to reject this subscription?</p>
              <p className="modal-subtitle">
                The user will be notified and may try again with a different plan.
              </p>

              <div className="form-group">
                <label htmlFor="rejection-reason">Rejection Reason (Optional)</label>
                <textarea
                  id="rejection-reason"
                  className="form-control"
                  placeholder="Example: Duplicate account detected, suspicious activity, etc."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  rows="4"
                />
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowRejectModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmReject}
                disabled={rejectingId === showRejectModal}
              >
                {rejectingId === showRejectModal ? 'Rejecting...' : 'Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminSubscriptions;

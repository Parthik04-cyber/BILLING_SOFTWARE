import React, { useEffect, useState, useMemo } from 'react';
import api from '../../services/api';
import './AdminSubscriptionRequests.css';

function AdminSubscriptionRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionId, setActionId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('pending');
  const [currentPage, setCurrentPage] = useState(1);
  const [rejectModal, setRejectModal] = useState({ isOpen: false, requestId: null, userName: '', actionType: '' });
  const itemsPerPage = 10;

  const fetchRequests = async () => {
    try {
      const response = await api.get('/admin/subscription-requests');
      setRequests(response.data || []);
    } catch (err) {
      console.error('Failed to load subscription requests:', err);
      setError('Failed to load subscription requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const formatDateOnly = (date) => (date ? new Date(date).toLocaleDateString('en-IN') : '-');

  // Filter requests based on search and status
  const filteredRequests = useMemo(() => {
    return requests.filter((request) => {
      const matchesSearch =
        request.user?.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        request.user?.email?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus =
        statusFilter === 'all' ||
        request.approvalStatus === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [requests, searchTerm, statusFilter]);

  // Calculate summary stats
  const summaryStats = useMemo(() => {
    const total = requests.length;
    const pending = requests.filter((r) => r.approvalStatus === 'pending').length;
    const approvedToday = requests.filter((r) => {
      const today = new Date().toDateString();
      const reqDate = new Date(r.requestDate).toDateString();
      return reqDate === today && r.approvalStatus === 'approved';
    }).length;

    return { total, pending, approvedToday };
  }, [requests]);

  // Pagination
  const totalPages = Math.ceil(filteredRequests.length / itemsPerPage);
  const paginatedRequests = useMemo(() => {
    const startIdx = (currentPage - 1) * itemsPerPage;
    return filteredRequests.slice(startIdx, startIdx + itemsPerPage);
  }, [filteredRequests, currentPage]);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter]);

  const handleApproveClick = (requestId, userName) => {
    setRejectModal({ isOpen: true, requestId, userName, actionType: 'approve' });
  };

  const handleApproveConfirm = async () => {
    const { requestId } = rejectModal;
    setActionId(requestId);
    setRejectModal({ isOpen: false, requestId: null, userName: '', actionType: '' });

    try {
      const response = await api.patch(`/admin/subscription-requests/${requestId}/approve`);
      const updated = response.data?.request;
      if (updated) {
        setRequests((prev) => prev.map((item) => (item.id === requestId ? updated : item)));
      }
      setError('');
    } catch (err) {
      console.error('Failed to approve request:', err);
      setError(err.response?.data?.message || 'Failed to approve request');
    } finally {
      setActionId(null);
    }
  };

  const handleRejectClick = (requestId, userName) => {
    setRejectModal({ isOpen: true, requestId, userName, actionType: 'reject' });
  };

  const handleRejectConfirm = async () => {
    const { requestId } = rejectModal;
    setActionId(requestId);
    setRejectModal({ isOpen: false, requestId: null, userName: '', actionType: '' });

    try {
      const response = await api.patch(`/admin/subscription-requests/${requestId}/reject`);
      const updated = response.data?.request;
      if (updated) {
        setRequests((prev) => prev.map((item) => (item.id === requestId ? updated : item)));
      }
      setError('');
    } catch (err) {
      console.error('Failed to reject request:', err);
      setError(err.response?.data?.message || 'Failed to reject request');
    } finally {
      setActionId(null);
    }
  };

  const handleRejectCancel = () => {
    setRejectModal({ isOpen: false, requestId: null, userName: '', actionType: '' });
  };


  if (loading) {
    return <div className="admin-section"><div className="loading-state">Loading requests...</div></div>;
  }

  if (error) {
    return <div className="admin-section"><div className="error-state">{error}</div></div>;
  }

  return (
    <div className="admin-section">
      <header className="section-header">
        <h1>Subscription Requests</h1>
        <p>Approve payment and activate subscriptions</p>
      </header>

      {/* Summary Cards */}
      <div className="summary-cards">
        <div className="summary-card">
          <div className="summary-label">Total Requests</div>
          <div className="summary-value">{summaryStats.total}</div>
        </div>
        <div className="summary-card">
          <div className="summary-label">Pending Requests</div>
          <div className="summary-value">{summaryStats.pending}</div>
        </div>
        <div className="summary-card">
          <div className="summary-label">Approved Today</div>
          <div className="summary-value">{summaryStats.approvedToday}</div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="requests-filters-row">
        <div className="requests-search-wrap">
          <input
            type="text"
            placeholder="Search by name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="requests-search-input"
          />
        </div>
        <div className="requests-filter-wrap">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="requests-status-select">
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="requests-table">
        {paginatedRequests.length === 0 ? (
          <div className="table-empty">
            {filteredRequests.length === 0 ? 'No subscription requests found' : 'No data on this page'}
          </div>
        ) : (
          <>
            <div className="table-head">
              <span>User</span>
              <span>Email</span>
              <span>Plan</span>
              <span>UTR</span>
              <span>Screenshot</span>
              <span>Status</span>
              <span>Requested</span>
              <span>Actions</span>
            </div>
            {paginatedRequests.map((request) => (
              <div key={request.id} className="table-row">
                <strong>{request.user?.username || 'Unknown'}</strong>
                <span>{request.user?.email || '-'}</span>
                <span className="plan-pill">{request.planType}</span>
                <span>{request.utr || request.transactionId || '-'}</span>
                <span>
                  {request.screenshotDataUrl ? (
                    <a href={request.screenshotDataUrl} target="_blank" rel="noreferrer">View</a>
                  ) : (
                    '-'
                  )}
                </span>
                <span className={`status-pill ${request.approvalStatus}`}>{request.approvalStatus}</span>
                <span>{formatDateOnly(request.requestDate)}</span>
                <div className="actions">
                  {request.approvalStatus === 'pending' && (
                    <button
                      type="button"
                      className="success"
                      onClick={() => handleApproveClick(request.id, request.user?.username)}
                      disabled={actionId === request.id}
                    >
                      Approve
                    </button>
                  )}
                  <button
                    type="button"
                    className="ghost"
                    onClick={() => handleRejectClick(request.id, request.user?.username)}
                    disabled={actionId === request.id || request.approvalStatus !== 'pending'}
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="pagination">
          <button
            className="pagination-btn"
            onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
          >
            Previous
          </button>
          <div className="pagination-info">
            Page {currentPage} of {totalPages} ({filteredRequests.length} requests)
          </div>
          <button
            className="pagination-btn"
            onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages}
          >
            Next
          </button>
        </div>
      )}

      {/* Action Confirmation Modal */}
      {rejectModal.isOpen && (
        <div className="modal-overlay" onClick={handleRejectCancel}>
          <div className="confirmation-modal" onClick={(e) => e.stopPropagation()}>
            <h2>
              {rejectModal.actionType === 'approve' ? 'Confirm Approval' : 'Confirm Rejection'}
            </h2>
            <p>
              {rejectModal.actionType === 'approve'
                ? `Are you sure you want to approve this subscription request from ${rejectModal.userName}?`
                : `Are you sure you want to reject this subscription request from ${rejectModal.userName}?`}
            </p>
            <div className="modal-actions">
              <button className="modal-btn cancel" onClick={handleRejectCancel}>
                Cancel
              </button>
              <button
                className={`modal-btn ${rejectModal.actionType === 'approve' ? 'approve' : 'reject'}`}
                onClick={rejectModal.actionType === 'approve' ? handleApproveConfirm : handleRejectConfirm}
              >
                {rejectModal.actionType === 'approve' ? 'Approve Request' : 'Reject Request'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminSubscriptionRequests;

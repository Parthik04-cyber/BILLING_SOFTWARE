import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import './AdminUsers.css';

function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actioningId, setActioningId] = useState(null);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const response = await api.get('/admin/users');
        setUsers(response.data || []);
      } catch (err) {
        console.error('Failed to load users:', err);
        setError('Failed to load users');
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, []);

  const getUserId = (user) => user._id || user.id;

  const formatDate = (date) => (date ? new Date(date).toLocaleDateString('en-IN') : 'N/A');

  const handleSuspendUser = async (userId) => {
    if (!window.confirm('Are you sure you want to suspend this user?')) {
      return;
    }

    setActioningId(userId);
    try {
      await api.patch(`/admin/users/${userId}/suspend`);
      
      // Update user in list
      setUsers(users.map(user =>
        getUserId(user) === userId ? { ...user, status: 'suspended' } : user
      ));
      
      setError('');
    } catch (err) {
      console.error('Failed to suspend user:', err);
      setError(err.response?.data?.message || 'Failed to suspend user');
    } finally {
      setActioningId(null);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Are you sure you want to delete this user and all associated data? This cannot be undone.')) {
      return;
    }

    setActioningId(userId);
    try {
      await api.delete(`/admin/users/${userId}`);
      
      // Remove user from list
      setUsers(users.filter(user => getUserId(user) !== userId));
      
      setError('');
    } catch (err) {
      console.error('Failed to delete user:', err);
      setError(err.response?.data?.message || 'Failed to delete user');
    } finally {
      setActioningId(null);
    }
  };

  if (loading) {
    return <div className="admin-section"><div className="loading-state">Loading users...</div></div>;
  }

  if (error) {
    return <div className="admin-section"><div className="error-state">{error}</div></div>;
  }

  const adminUsers = users.filter(u => u.role === 'admin');
  const storeUsers = users.filter(u => u.role === 'store');

  return (
    <div className="admin-section">
      <header className="section-header">
        <h1>User Management</h1>
        <p>All users in the system</p>
      </header>

      {/* Admin Users */}
      <div className="users-list">
        <h2>Admin Users ({adminUsers.length})</h2>
        {adminUsers.length === 0 ? (
          <div className="empty-state">No admin users</div>
        ) : (
          <div className="users-table">
            <div className="table-head">
              <span>Username</span>
              <span>Email</span>
              <span>Role</span>
              <span>Status</span>
              <span>Created</span>
            </div>
            {adminUsers.map((user) => (
              <div key={getUserId(user)} className="table-row">
                <strong>{user.username}</strong>
                <span>{user.email}</span>
                <span className="role-badge admin">Admin</span>
                <span className={`status-badge ${user.status || 'active'}`}>{user.status || 'active'}</span>
                <span>{formatDate(user.createdAt || user.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Store Users */}
      <div className="users-list">
        <h2>Store Users ({storeUsers.length})</h2>
        {storeUsers.length === 0 ? (
          <div className="empty-state">No store users</div>
        ) : (
          <div className="users-table">
            <div className="table-head">
              <span>Username</span>
              <span>Email</span>
              <span>Role</span>
              <span>Status</span>
              <span>Created</span>
              <span>Actions</span>
            </div>
            {storeUsers.map((user) => {
              const userId = getUserId(user);
              return (
              <div key={userId} className="table-row">
                <strong>{user.username}</strong>
                <span>{user.email}</span>
                <span className="role-badge store">Store</span>
                <span className={`status-badge ${user.status || 'active'}`}>{user.status || 'active'}</span>
                <span>{formatDate(user.createdAt || user.created_at)}</span>
                <div className="quick-actions">
                  {(user.status || 'active') !== 'suspended' && (
                    <button
                      className="action-btn suspend"
                      onClick={() => handleSuspendUser(userId)}
                      disabled={actioningId === userId}
                    >
                      {actioningId === userId ? '...' : 'Suspend'}
                    </button>
                  )}
                  <button
                    className="action-btn delete"
                    onClick={() => handleDeleteUser(userId)}
                    disabled={actioningId === userId}
                  >
                    {actioningId === userId ? '...' : 'Delete'}
                  </button>
                </div>
              </div>
            )})}
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminUsers;

import React, { createContext, useState, useContext, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [storeId, setStoreId] = useState(null);
  const [storeName, setStoreName] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [trialTimeoutId, setTrialTimeoutId] = useState(null);
  const [loading, setLoading] = useState(true);

  const getStoredValue = (key) => sessionStorage.getItem(key) || localStorage.getItem(key);

  const setAuthStorage = (key, value) => {
    if (value === null || value === undefined || value === '') {
      sessionStorage.removeItem(key);
      localStorage.removeItem(key);
      return;
    }
    sessionStorage.setItem(key, value);
    localStorage.setItem(key, value);
  };

  const clearAuthStorage = (keys) => {
    keys.forEach((key) => {
      sessionStorage.removeItem(key);
      localStorage.removeItem(key);
    });
  };

  const clearTrialTimer = () => {
    if (trialTimeoutId) {
      clearTimeout(trialTimeoutId);
      setTrialTimeoutId(null);
    }
  };

  const isSubscriptionExpired = (nextSubscription) => {
    if (!nextSubscription) return false;
    if (nextSubscription.status && nextSubscription.status !== 'active') return true;
    if (!nextSubscription.endDate) return false;
    const endTime = new Date(nextSubscription.endDate).getTime();
    return Number.isFinite(endTime) && endTime <= Date.now();
  };

  const handleSubscriptionExpired = (message) => {
    sessionStorage.setItem(
      'subscriptionMessage',
      message || 'Your subscription has expired. Please upgrade to continue.'
    );
    logout();
    window.location.href = '/subscription';
  };

  /**
   * Check subscription status and determine if user can access dashboard
   * Returns null if user can access, or a redirect path if they cannot
   */
  const getSubscriptionRedirectPath = (subscriptionStatus, storeId) => {
    if (!subscriptionStatus) {
      return null; // No subscription status available
    }

    switch (subscriptionStatus.status) {
      case 'expired':
        return `/trial-expired/${storeId}`;
      case 'awaiting_approval':
        return `/waiting-for-approval/${storeId}`;
      case 'rejected':
        return `/approval-rejected/${storeId}`;
      case 'payment_pending':
      case 'payment_failed':
      case 'inactive':
        return `/subscription?storeId=${storeId}`;
      case 'active':
        return null; // User can access dashboard
      default:
        return null;
    }
  };

  /**
   * Fetch current subscription status from server
   */
  const fetchSubscriptionStatus = async (checkStoreId) => {
    try {
      if (!checkStoreId) return null;
      const response = await api.get(`/subscriptions/${checkStoreId}/status`);
      return response.data?.data || null;
    } catch (error) {
      console.error('Error fetching subscription status:', error);
      return null;
    }
  };

  const scheduleTrialExpiration = (nextSubscription) => {
    clearTrialTimer();
    if (!nextSubscription || nextSubscription.planType !== 'free' || nextSubscription.status !== 'active') {
      return;
    }
    if (!nextSubscription.endDate) return;

    const endTime = new Date(nextSubscription.endDate).getTime();
    if (!Number.isFinite(endTime)) return;

    sessionStorage.setItem('subscriptionEndAt', String(endTime));
    const remaining = endTime - Date.now();

    if (remaining <= 0) {
      handleSubscriptionExpired('Your free trial has expired. Please upgrade to continue.');
      return;
    }

    const timeoutId = setTimeout(() => {
      handleSubscriptionExpired('Your free trial has expired. Please upgrade to continue.');
    }, remaining);
    setTrialTimeoutId(timeoutId);
  };

  const applySubscription = (nextSubscription) => {
    if (nextSubscription) {
      sessionStorage.setItem('subscription', JSON.stringify(nextSubscription));
    } else {
      sessionStorage.removeItem('subscription');
      sessionStorage.removeItem('subscriptionEndAt');
    }

    setSubscription(nextSubscription || null);

    if (!nextSubscription) {
      clearTrialTimer();
      return;
    }

    if (isSubscriptionExpired(nextSubscription)) {
      const message = nextSubscription.planType === 'free'
        ? 'Your free trial has expired. Please upgrade to continue.'
        : 'Your subscription has expired. Please upgrade to continue.';
      handleSubscriptionExpired(message);
      return;
    }

    scheduleTrialExpiration(nextSubscription);
  };

  useEffect(() => {
    const token = getStoredValue('token');
    const userData = getStoredValue('user');
    const storedStoreId = getStoredValue('storeId');
    const storedStoreName = getStoredValue('storeName');
    const storedSubscription = getStoredValue('subscription');
    
    if (token && userData) {
      try {
        setUser(JSON.parse(userData));
        setStoreId(storedStoreId || null);
        setStoreName(storedStoreName || null);
        api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        if (storedSubscription) {
          applySubscription(JSON.parse(storedSubscription));
        }
      } catch (err) {
        console.error('Error parsing user data:', err);
        clearAuthStorage(['token', 'user', 'storeId', 'storeName', 'subscription', 'subscriptionEndAt']);
      }
    }
    setLoading(false);
  }, []);

  const login = async (email, password, selectedStoreId) => {
    const response = await api.post(
      '/auth/login',
      { email, password, storeId: selectedStoreId },
      { validateStatus: (status) => status < 500 }
    );

    if (response.status === 200) {
      const {
        token,
        user: userData,
        storeId: activeStoreId,
        storeName: activeStoreName,
        subscription: subscriptionData
      } = response.data;
      setAuthStorage('token', token);
      setAuthStorage('user', JSON.stringify(userData));
      setAuthStorage('storeId', activeStoreId);
      setAuthStorage('storeName', activeStoreName);
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      setUser(userData);
      setStoreId(activeStoreId || null);
      setStoreName(activeStoreName || null);
      if (subscriptionData) {
        applySubscription(subscriptionData);
      } else {
        applySubscription(null);
      }
    }

    if (response.status >= 400) {
      const message = response.data?.message || 'Login failed. Please try again.';
      throw new Error(message);
    }

    return { status: response.status, data: response.data };
  };

  const register = async (username, email, password, storeName) => {
    const payload = { username, email, password, storeName };
    const response = await api.post('/auth/register', payload);
    const {
      token,
      user: userData,
      storeId: activeStoreId,
      storeName: activeStoreName,
      subscription: subscriptionData
    } = response.data;

    setAuthStorage('token', token);
    setAuthStorage('user', JSON.stringify(userData));
    setAuthStorage('storeId', activeStoreId);
    setAuthStorage('storeName', activeStoreName);
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    setUser(userData);
    setStoreId(activeStoreId || null);
    setStoreName(activeStoreName || null);
    if (subscriptionData) {
      applySubscription(subscriptionData);
    } else {
      applySubscription(null);
    }

    return response.data;
  };

  const switchStore = async (newStoreId) => {
    const response = await api.post('/auth/switch-store', { storeId: newStoreId });
    const { token, storeId: activeStoreId, storeName: activeStoreName } = response.data;

    setAuthStorage('token', token);
    setAuthStorage('storeId', activeStoreId);
    setAuthStorage('storeName', activeStoreName);
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    setStoreId(activeStoreId || null);
    setStoreName(activeStoreName || null);

    return response.data;
  };

  const logout = () => {
    clearTrialTimer();
    clearAuthStorage([
      'token',
      'user',
      'storeId',
      'storeName',
      'subscription',
      'subscriptionEndAt',
      'subscriptionMessage'
    ]);
    delete api.defaults.headers.common['Authorization'];
    setUser(null);
    setStoreId(null);
    setStoreName(null);
    setSubscription(null);
  };

  const updateSubscription = (nextSubscription) => {
    applySubscription(nextSubscription);
  };

  const value = {
    user,
    storeId,
    storeName,
    subscription,
    login,
    register,
    switchStore,
    updateSubscription,
    logout,
    loading,
    getSubscriptionRedirectPath,
    fetchSubscriptionStatus
  };

  return <AuthContext.Provider value={value}>{!loading && children}</AuthContext.Provider>;
}

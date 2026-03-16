import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL
});

// Add request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem('token') || localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Add response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 402) {
      const message = error.response?.data?.message || 'Your subscription has expired. Please upgrade to continue.';
      sessionStorage.setItem('subscriptionMessage', message);
      localStorage.setItem('subscriptionMessage', message);
      sessionStorage.removeItem('token');
      localStorage.removeItem('token');
      sessionStorage.removeItem('user');
      localStorage.removeItem('user');
      sessionStorage.removeItem('storeId');
      localStorage.removeItem('storeId');
      sessionStorage.removeItem('storeName');
      localStorage.removeItem('storeName');
      sessionStorage.removeItem('subscription');
      localStorage.removeItem('subscription');
      sessionStorage.removeItem('subscriptionEndAt');
      localStorage.removeItem('subscriptionEndAt');
      if (window.location.pathname !== '/subscription') {
        window.location.href = '/subscription';
      }
      return Promise.reject(error);
    }
    if (error.response?.status === 401) {
      sessionStorage.removeItem('token');
      localStorage.removeItem('token');
      sessionStorage.removeItem('user');
      localStorage.removeItem('user');
      sessionStorage.removeItem('storeId');
      localStorage.removeItem('storeId');
      sessionStorage.removeItem('storeName');
      localStorage.removeItem('storeName');
      sessionStorage.removeItem('subscription');
      localStorage.removeItem('subscription');
      sessionStorage.removeItem('subscriptionEndAt');
      localStorage.removeItem('subscriptionEndAt');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;

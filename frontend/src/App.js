import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import Login from './components/Auth/Login';
import Register from './components/Auth/Register';
import Payment from './components/Auth/Payment';
import ForgotPassword from './components/Auth/ForgotPassword';
import VerifyOTP from './components/Auth/VerifyOTP';
import ResetPassword from './components/Auth/ResetPassword';
import Dashboard from './components/Dashboard/Dashboard';
import AdminDashboard from './components/Admin/AdminDashboard';
import AdminStores from './components/Admin/AdminStores';
import AdminUsers from './components/Admin/AdminUsers';
import AdminInvoices from './components/Admin/AdminInvoices';
import AdminAnalytics from './components/Admin/AdminAnalytics';
import AdminSettings from './components/Admin/AdminSettings';
import AdminSubscriptionRequests from './components/Admin/AdminSubscriptionRequests';
import Customers from './components/Customers/Customers';
import Products from './components/Products/Products';
import Invoices from './components/Invoices/Invoices';
import CreateInvoice from './components/Invoices/CreateInvoice';
import InvoiceBill from './components/Invoices/InvoiceBill';
import PaymentsLedger from './components/Payments/PaymentsLedger';
import DailySales from './components/Sales/DailySales';
import Reports from './components/Reports/Reports';
import Settings from './components/Settings/Settings';
import AdminLayout from './components/Layout/AdminLayout';
import StoreLayout from './components/Layout/StoreLayout';
import Footer from './components/Footer/Footer';
import Landing from './components/Landing/Landing';
import Subscription from './components/Subscription/Subscription';
import WaitingForApproval from './components/Auth/WaitingForApproval';
import ApprovalRejected from './components/Auth/ApprovalRejected';
import TrialExpired from './components/Auth/TrialExpired';
import Terms from './components/Legal/Terms';
import { AuthProvider, useAuth } from './context/AuthContext';

function getStoreEntryPath(subscription, storeId) {
  if (!subscription) {
    return '/subscription';
  }

  if (subscription.status === 'expired') {
    return `/trial-expired/${storeId}`;
  }

  if (subscription.status === 'awaiting_approval' || subscription.approvalStatus === 'pending') {
    return `/waiting-for-approval/${storeId}`;
  }

  if (subscription.status === 'rejected' || subscription.approvalStatus === 'rejected') {
    return `/approval-rejected/${storeId}`;
  }

  if (subscription.status === 'active') {
    return '/dashboard';
  }

  return '/subscription';
}

function RequireAuth({ children }) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" />;
  }

  return children;
}

function PrivateRoute({ children }) {
  const { user, subscription, storeId } = useAuth();

  if (!user) {
    return <Navigate to="/login" />;
  }

  if (user.role !== 'admin') {
    const destination = getStoreEntryPath(subscription, storeId);
    if (destination !== '/dashboard') {
      return <Navigate to={destination} replace />;
    }
  }

  return children;
}

function AppShell() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  return (
    <div className="app-layout">
      {isAdmin ? <AdminLayout /> : <StoreLayout />}
      <main className={`app-main ${isAdmin ? 'admin-main' : ''}`}>
        <div className={`app-content-wrapper ${isAdmin ? 'admin-content-wrapper' : ''}`}>
          <Outlet />
        </div>
        <Footer />
      </main>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <div className="App">
          <AppRoutes />
        </div>
      </Router>
    </AuthProvider>
  );
}

function AppRoutes() {
  const { user, subscription, storeId } = useAuth();

  const homePath = user?.role === 'admin'
    ? '/admin/dashboard'
    : getStoreEntryPath(subscription, storeId);

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={user ? <Navigate to={homePath} /> : <Register />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/payment" element={<Payment />} />
      <Route path="/forgot-password" element={user ? <Navigate to={homePath} /> : <ForgotPassword />} />
      <Route path="/verify-otp" element={user ? <Navigate to={homePath} /> : <VerifyOTP />} />
      <Route path="/reset-password" element={user ? <Navigate to={homePath} /> : <ResetPassword />} />
      <Route path="/subscription" element={<RequireAuth><Subscription /></RequireAuth>} />
      
      {/* Subscription Status Pages - shown when subscription is not active */}
      <Route path="/waiting-for-approval/:storeId" element={<WaitingForApproval />} />
      <Route path="/approval-rejected/:storeId" element={<ApprovalRejected />} />
      <Route path="/trial-expired/:storeId" element={<TrialExpired />} />
      
      <Route element={<PrivateRoute><AppShell /></PrivateRoute>}>
        {user?.role === 'admin' ? (
          <>
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/admin/stores" element={<AdminStores />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/invoices" element={<AdminInvoices />} />
            <Route path="/admin/analytics" element={<AdminAnalytics />} />
            <Route path="/admin/subscriptions" element={<AdminSubscriptionRequests />} />
            <Route path="/admin/settings" element={<AdminSettings />} />
            <Route path="/dashboard" element={<Navigate to="/admin/dashboard" />} />
          </>
        ) : (
          <>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/customers" element={<Customers />} />
            <Route path="/products" element={<Products />} />
            <Route path="/invoices" element={<Invoices />} />
            <Route path="/payments" element={<PaymentsLedger />} />
            <Route path="/sales" element={<DailySales />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/invoices/create" element={<CreateInvoice />} />
            <Route path="/invoices/:id" element={<InvoiceBill />} />
          </>
        )}
        <Route path="*" element={<Navigate to={homePath} />} />
      </Route>
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}

export default App;

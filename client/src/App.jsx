import { BrowserRouter, Navigate, Route, Routes, Link } from 'react-router-dom';
import { Bell, X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider, useSocket } from './context/SocketContext';
import Navbar from './components/common/Navbar';
import Footer from './components/common/Footer';
import ProtectedRoute from './components/common/ProtectedRoute';
import Loader from './components/common/Loader';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DonorDashboard from './pages/DonorDashboard';
import RecipientDashboard from './pages/RecipientDashboard';
import FindDonorsPage from './pages/FindDonorsPage';
import RequestDetailsPage from './pages/RequestDetailsPage';
import DonationHistoryPage from './pages/DonationHistoryPage';
import AdminDashboard from './pages/AdminDashboard';

const HomeRedirect = () => {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) return <Loader label="Loading..." />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  const target =
    user.role === 'admin'
      ? '/admin'
      : user.role === 'donor'
      ? '/donor/dashboard'
      : '/recipient/dashboard';
  return <Navigate to={target} replace />;
};

const LiveNotificationToast = () => {
  const { liveToast, dismissToast } = useSocket();
  if (!liveToast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 max-w-sm bg-white border border-red-200 shadow-xl rounded-2xl p-4 flex items-start gap-3"
    >
      <span className="p-2 rounded-xl bg-red-600 text-white shrink-0">
        <Bell className="w-4 h-4" />
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-slate-900">Real-Time BloodLink Alert</p>
        <p className="text-xs text-slate-600 mt-0.5">{liveToast.message}</p>
        {liveToast.requestId && (
          <Link
            to={`/requests/${liveToast.requestId}`}
            onClick={dismissToast}
            className="inline-block mt-1.5 text-xs font-semibold text-red-600 hover:underline"
          >
            View Request &rarr;
          </Link>
        )}
      </div>
      <button
        type="button"
        onClick={dismissToast}
        aria-label="Dismiss notification"
        className="text-slate-400 hover:text-slate-600"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <div className="min-h-screen flex flex-col bg-slate-50">
            <Navbar />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<HomeRedirect />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                <Route
                  path="/donor/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['donor']}>
                      <DonorDashboard />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/recipient/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['recipient']}>
                      <RecipientDashboard />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/donors"
                  element={
                    <ProtectedRoute allowedRoles={['recipient', 'donor', 'admin']}>
                      <FindDonorsPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/requests/:id"
                  element={
                    <ProtectedRoute allowedRoles={['recipient', 'donor', 'admin']}>
                      <RequestDetailsPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/donations"
                  element={
                    <ProtectedRoute allowedRoles={['recipient', 'donor', 'admin']}>
                      <DonationHistoryPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <Footer />
            <LiveNotificationToast />
          </div>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;

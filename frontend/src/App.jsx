
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import { ToastProvider } from './context/ToastContext';

import AppLayout from './components/layout/AppLayout';

import LoginPage from './pages/LoginPage';
import Reigter from './pages/Reigter';

import DashboardPage from './pages/DashboardPage';
import NewRentalPage from './pages/NewRentalPage';
import RoomsPage from './pages/RoomsPage';
import BookingsPage from './pages/BookingsPage';
import GuestsPage from './pages/GuestsPage';
import InvoicesPage from './pages/InvoicesPage';
import ServicesPage from './pages/ServicesPage';
import HousekeepingPage from './pages/HousekeepingPage';
import StaffPage from './pages/StaffPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';
import ProfilePage from './pages/ProfilePage';

function ProtectedRoute({ children, roles }) {
  const { user, loading, hasRole } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B1120] text-slate-500 text-sm">
        Loading...
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (roles && !hasRole(...roles)) {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>

                {/* Public Routes */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<Reigter />} />

                {/* Protected Routes */}
                <Route
                  path="/"
                  element={
                    <ProtectedRoute>
                      <AppLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<DashboardPage />} />

                  <Route
                    path="new-rental"
                    element={
                      <ProtectedRoute roles={['admin', 'manager', 'receptionist']}>
                        <NewRentalPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route path="rooms" element={<RoomsPage />} />

                  <Route
                    path="bookings"
                    element={
                      <ProtectedRoute roles={['admin', 'manager', 'receptionist']}>
                        <BookingsPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="guests"
                    element={
                      <ProtectedRoute roles={['admin', 'manager', 'receptionist']}>
                        <GuestsPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="invoices"
                    element={
                      <ProtectedRoute roles={['admin', 'manager', 'receptionist']}>
                        <InvoicesPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="services"
                    element={
                      <ProtectedRoute roles={['admin', 'manager', 'receptionist']}>
                        <ServicesPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route path="housekeeping" element={<HousekeepingPage />} />

                  <Route
                    path="staff"
                    element={
                      <ProtectedRoute roles={['admin', 'manager']}>
                        <StaffPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="reports"
                    element={
                      <ProtectedRoute roles={['admin', 'manager']}>
                        <ReportsPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="settings"
                    element={
                      <ProtectedRoute roles={['admin', 'manager']}>
                        <SettingsPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route path="profile" element={<ProfilePage />} />

                </Route>

                {/* 404 */}
                <Route path="*" element={<Navigate to="/" replace />} />

              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

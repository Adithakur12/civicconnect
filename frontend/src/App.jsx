import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { LanguageProvider } from '@/context/LanguageContext';
import Navbar from '@/components/Navbar';
import AiSupportChat from '@/components/AiSupportChat';
import { lazy, Suspense } from 'react';
import Landing from '@/pages/Landing';
import Login from '@/pages/Login';
import { Skeleton } from '@/components/ui/skeleton';

const ReportComplaint = lazy(() => import('@/pages/ReportComplaint'));
const MyComplaints = lazy(() => import('@/pages/MyComplaints'));
const OfficerDashboard = lazy(() => import('@/pages/OfficerDashboard'));
const MapPage = lazy(() => import('@/pages/MapPage'));
const Transparency = lazy(() => import('@/pages/Transparency'));
const Leaderboard = lazy(() => import('@/pages/Leaderboard'));
const Departments = lazy(() => import('@/pages/Departments'));

function PageFallback() {
  return (
    <div className="mx-auto max-w-lg space-y-3 p-8">
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

function Protected({ children, roles }) {
  const { user, booting } = useAuth();
  if (booting) {
    return (
      <div className="mx-auto max-w-lg space-y-3 p-8">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={user.role === 'officer' ? '/officer' : '/report'} replace />;
  }
  return children;
}

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.22 }}
      >
        <Suspense fallback={<PageFallback />}>
          <Routes location={location}>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/transparency" element={<Transparency />} />
            <Route path="/contacts" element={<Departments />} />
            <Route
              path="/report"
              element={
                <Protected roles={['citizen', 'admin']}>
                  <ReportComplaint />
                </Protected>
              }
            />
            <Route
              path="/my-complaints"
              element={
                <Protected roles={['citizen', 'admin']}>
                  <MyComplaints />
                </Protected>
              }
            />
            <Route
              path="/officer"
              element={
                <Protected roles={['officer', 'admin']}>
                  <OfficerDashboard />
                </Protected>
              }
            />
            <Route
              path="/map"
              element={
                <Protected>
                  <MapPage />
                </Protected>
              }
            />
            <Route
              path="/leaderboard"
              element={
                <Protected>
                  <Leaderboard />
                </Protected>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </motion.div>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <BrowserRouter>
            <div className="min-h-screen bg-sand text-ink dark:bg-[#0a1210] dark:text-sand">
              <Navbar />
              <AnimatedRoutes />
              <AiSupportChat />
            </div>
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

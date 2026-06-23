import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ToastProvider } from './components/Toast';
import { Layout } from './components/Layout';
import { LoadingState } from './components/common';
import { useConnection } from './api/hooks';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ObjectPage } from './pages/ObjectPage';
import { TabbedPage } from './pages/TabbedPage';

function AuthGate({ children }: { children: React.ReactNode }) {
  const { data, isLoading } = useConnection();
  const location = useLocation();
  if (isLoading) return <LoadingState label="Verbindung wird geprueft…" />;
  if (!data?.connected) return <Navigate to="/login" replace state={{ from: location }} />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ToastProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/*"
          element={
            <AuthGate>
              <Layout>
                <Routes>
                  <Route path="/" element={<DashboardPage />} />
                  <Route path="/section/:id" element={<TabbedPage />} />
                  <Route path="/cmdb/:path/:name" element={<ObjectPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Layout>
            </AuthGate>
          }
        />
      </Routes>
    </ToastProvider>
  );
}

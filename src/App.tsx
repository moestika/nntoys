import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './components/AdminLayout';
import { AuthProvider } from './contexts/AuthContext';
import { StoreProvider } from './contexts/StoreContext';
import { CatalogPage } from './pages/CatalogPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { DashboardPage } from './pages/admin/DashboardPage';
import { OrdersPage } from './pages/admin/OrdersPage';
import { ProductsPage } from './pages/admin/ProductsPage';
import { SettingsPage } from './pages/admin/SettingsPage';
import { StockLogsPage } from './pages/admin/StockLogsPage';

export function App() {
  return (
    <AuthProvider>
      <StoreProvider>
        <HashRouter>
          <Routes>
            {/* Halaman Katalog Publik (Default: Ready Stock) */}
            <Route path="/" element={<CatalogPage />} />

            {/* Login Admin */}
            <Route path="/admin/login" element={<AdminLoginPage />} />

            {/* Area Admin Terproteksi */}
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="products" element={<ProductsPage />} />
              <Route path="orders" element={<OrdersPage />} />
              <Route path="stock-logs" element={<StockLogsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
      </StoreProvider>
    </AuthProvider>
  );
}

export default App;

import { Link, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import RequireAuth from './components/RequireAuth';
import { EmptyState } from './components/ui';
import HomePage from './pages/HomePage';
import MenuPage from './pages/MenuPage';
import FoodDetailPage from './pages/FoodDetailPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ProfilePage from './pages/ProfilePage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import OrdersPage from './pages/OrdersPage';
import OrderDetailPage from './pages/OrderDetailPage';
import PaymentResultPage from './pages/PaymentResultPage';
import DashboardPage from './pages/admin/DashboardPage';
import OrdersAdminPage from './pages/admin/OrdersAdminPage';
import PaymentsAdminPage from './pages/admin/PaymentsAdminPage';
import ReportsPage from './pages/admin/ReportsPage';
import CategoriesAdminPage from './pages/admin/CategoriesAdminPage';
import MenuAdminPage from './pages/admin/MenuAdminPage';
import TablesAdminPage from './pages/admin/TablesAdminPage';
import UsersAdminPage from './pages/admin/UsersAdminPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="menu" element={<MenuPage />} />
        <Route path="menu/:id" element={<FoodDetailPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />

        <Route element={<RequireAuth roles={['CUSTOMER']} />}>
          <Route path="cart" element={<CartPage />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="orders" element={<OrdersPage />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route path="orders/:id" element={<OrderDetailPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        {/* Backend redirects here after SSLCommerz (see payments/views.py) */}
        <Route path="/payment/success" element={<PaymentResultPage mode="success" />} />
        <Route path="payment/failed" element={<PaymentResultPage mode="failed" />} />

        <Route element={<RequireAuth roles={['ADMIN', 'STAFF']} />}>
          <Route path="admin/orders" element={<OrdersAdminPage />} />
        </Route>

        <Route element={<RequireAuth roles={['ADMIN']} />}>
          <Route path="admin" element={<DashboardPage />} />
          <Route path="admin/reports" element={<ReportsPage />} />
          <Route path="admin/payments" element={<PaymentsAdminPage />} />
          <Route path="admin/tables" element={<TablesAdminPage />} />
          <Route path="admin/categories" element={<CategoriesAdminPage />} />
          <Route path="admin/menu" element={<MenuAdminPage />} />
          <Route path="admin/users" element={<UsersAdminPage />} />
        </Route>

        <Route
          path="*"
          element={
            <EmptyState icon="compass" title="Page not found">
              <Link className="btn btn-primary" to="/">Back to home</Link>
            </EmptyState>
          }
        />
      </Route>
    </Routes>
  );
}

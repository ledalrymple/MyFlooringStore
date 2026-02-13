// src/App.jsx
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Home from './pages/Home';
import About from './pages/About';
import Products from './pages/Products';
import Contact from './pages/Contact';
import SalesSpecials from './pages/SalesSpecials';
import UserRegister from './pages/auth/UserRegister';
import CustomerRegister from './pages/auth/CustomerRegister';
import CustomerQuickSignup from './pages/customer/CustomerQuickSignup';
import CustomerThankYou from './pages/customer/CustomerThankYou';
import CustomerWelcomeBack from './pages/customer/CustomerWelcomeBack';
import CustomerPortal from './pages/customer/CustomerPortal';
import ForgotPassword from './pages/auth/ForgotPassword';
import UserLogin from './pages/auth/UserLogin';
import CustomerLogin from './pages/customers/CustomerLogin';
import Dashboard from './pages/Dashboard';
import ProtectedRoute from './components/routing/ProtectedRoute.jsx';
import CustomerProtectedRoute from './components/routing/CustomerProtectedRoute.jsx';
import Profile from './pages/Profile';
import Scheduler from './pages/Scheduler';
import OrdersPage from './pages/OrdersPage';
import QuotesPage from './pages/QuotesPage';
import TodosPage from './pages/TodosPage';
import InventoryPage from './pages/InventoryPage';
import MarketplacePage from './pages/MarketplacePage';
import NotesPage from './pages/NotesPage';
import VendorsPage from './pages/VendorsPage';
import StaffListPage from './pages/StaffListPage';
import PurchaseOrdersPage from './pages/PurchaseOrdersPage';
import SpecialOrdersPage from './pages/SpecialOrdersPage';
import MeasurementsPage from './pages/MeasurementsPage';
import OwnerControlPanel from './pages/OwnerControlPanel';
import OrdersQuotesSettings from './pages/OrdersQuotesSettings';
import CustomerSettings from './pages/CustomerSettings';
import AppearanceSettings from './pages/AppearanceSettings';
import PageNotesReview from './pages/PageNotesReview';
import PublicLayout from './layouts/PublicLayout';
import AppLayout from './layouts/AppLayout';
import CustomerLayout from './layouts/CustomerLayout';

export default function App() {
  return (
    <Router>
      <Routes>
        <Route element={<PublicLayout />}>
          {/* Public site */}
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/sales-specials" element={<SalesSpecials />} />
          <Route path="/products" element={<Products />} />
          <Route path="/contact" element={<Contact />} />

          {/* Auth pages */}
          <Route path="/login" element={<UserLogin />} />
          <Route path="/customer/login" element={<CustomerLogin />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          {/* Legacy/alternate routes */}
          <Route path="/user-login" element={<Navigate to="/login" replace />} />

          {/* Other public/legacy routes */}
          <Route path="/register" element={<UserRegister />} />
          <Route path="/customer/register" element={<CustomerRegister />} />
          <Route path="/customer-signup" element={<CustomerQuickSignup />} />
          <Route path="/customer-thank-you" element={<CustomerThankYou />} />
          <Route path="/customer-welcome-back" element={<CustomerWelcomeBack />} />
        </Route>

        <Route
          element={
            <ProtectedRoute allowedRoles={['owner', 'admin', 'sales', 'warehouse']}>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          {/* Staff dashboard routes */}
          <Route path="/dashboard/*" element={<Dashboard />} />
          <Route path="/dashboard/scheduler" element={<Scheduler />} />
          <Route path="/dashboard/todos" element={<TodosPage />} />
          <Route path="/dashboard/inventory" element={<InventoryPage />} />
          <Route
            path="/dashboard/marketplace"
            element={
              <ProtectedRoute allowedRoles={['owner', 'admin']}>
                <MarketplacePage />
              </ProtectedRoute>
            }
          />
          <Route path="/dashboard/orders" element={<OrdersPage />} />
          <Route path="/dashboard/quotes" element={<QuotesPage />} />
          <Route path="/dashboard/notes" element={<NotesPage />} />
          <Route
            path="/dashboard/settings/owner"
            element={
              <ProtectedRoute allowedRoles={['owner']}>
                <OwnerControlPanel />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/settings/orders"
            element={
              <ProtectedRoute allowedRoles={['owner']}>
                <OrdersQuotesSettings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/settings/customers"
            element={
              <ProtectedRoute allowedRoles={['owner']}>
                <CustomerSettings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/settings/appearance"
            element={
              <ProtectedRoute allowedRoles={['owner', 'admin']}>
                <AppearanceSettings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/page-notes"
            element={
              <ProtectedRoute allowedRoles={['owner', 'admin']}>
                <PageNotesReview />
              </ProtectedRoute>
            }
          />
          <Route path="/dashboard/vendors" element={<VendorsPage />} />
          <Route
            path="/dashboard/partners/staff"
            element={
              <ProtectedRoute allowedRoles={['owner']}>
                <StaffListPage />
              </ProtectedRoute>
            }
          />
          <Route path="/dashboard/purchase-orders" element={<PurchaseOrdersPage />} />
          <Route path="/dashboard/special-orders" element={<SpecialOrdersPage />} />
          <Route path="/dashboard/measurements" element={<MeasurementsPage />} />
          <Route path="/profile" element={<Profile />} />
        </Route>

        <Route
          element={
            <CustomerProtectedRoute>
              <CustomerLayout />
            </CustomerProtectedRoute>
          }
        >
          <Route path="/customer/portal" element={<CustomerPortal />} />
        </Route>
      </Routes>
    </Router>
  );
}

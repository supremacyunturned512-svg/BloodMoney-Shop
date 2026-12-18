import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { SiteProvider } from './context/SiteContext';
import { ToastProvider } from './context/ToastContext';
import Layout from './components/Layout';
import { RequireAuth, RequireRole } from './components/ProtectedRoute';
import Home from './pages/Home';
import Shop from './pages/Shop';
import About from './pages/About';
import Staff from './pages/Staff';
import Rules from './pages/Rules';
import GettingStarted from './pages/GettingStarted';
import Login from './pages/Login';
import Register from './pages/Register';
import Checkout from './pages/Checkout';
import Account from './pages/Account';
import OrderDetail from './pages/OrderDetail';
import Admin from './pages/Admin';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <SiteProvider>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <BrowserRouter>
              <Routes>
                <Route element={<Layout />}>
                  <Route index element={<Home />} />
                  <Route path="shop" element={<Shop />} />
                  <Route path="about" element={<About />} />
                  <Route path="staff" element={<Staff />} />
                  <Route path="rules" element={<Rules />} />
                  <Route path="getting-started" element={<GettingStarted />} />
                  <Route path="login" element={<Login />} />
                  <Route path="register" element={<Register />} />
                  <Route
                    path="checkout"
                    element={
                      <RequireAuth>
                        <Checkout />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="account"
                    element={
                      <RequireAuth>
                        <Account />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="orders/:code"
                    element={
                      <RequireAuth>
                        <OrderDetail />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="admin"
                    element={
                      <RequireRole minRole={2}>
                        <Admin />
                      </RequireRole>
                    }
                  />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </SiteProvider>
  );
}

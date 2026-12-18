import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import CartDrawer from './CartDrawer';
import ToastViewport from './ToastViewport';
import { useCart } from '../context/CartContext';
import { countVisit } from '../lib/visits';

export default function Layout() {
  const location = useLocation();
  const { closeCart } = useCart();

  useEffect(() => {
    closeCart();
  }, [location.pathname, closeCart]);

  // Count one visit per browser tab session.
  useEffect(() => {
    void countVisit();
  }, []);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main" className="site-main">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
      <ToastViewport />
    </div>
  );
}

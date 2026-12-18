import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { HandHeart, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatMoney } from '../lib/format';

export default function CartDrawer() {
  const { lines, isOpen, closeCart, removeLine, totalCents } = useCart();
  const toast = useToast();
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => closeRef.current?.focus(), 30);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeCart();
        return;
      }
      if (event.key === 'Tab' && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [isOpen, closeCart]);

  if (!isOpen) return null;

  return (
    <div
      className="drawer-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeCart();
      }}
    >
      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-label="Shopping cart" ref={panelRef}>
        <div className="drawer-head">
          <div>
            <p className="eyebrow">Your cart</p>
            <h2>{lines.length === 0 ? 'Cart is empty' : `${lines.length} ${lines.length === 1 ? 'item' : 'items'}`}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={closeCart} aria-label="Close cart" ref={closeRef}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="drawer-body">
          {lines.length === 0 ? (
            <div className="empty-state empty-state-compact">
              <div className="empty-icon">
                <ShoppingBag size={24} aria-hidden="true" />
              </div>
              <h3>Nothing here yet</h3>
              <p>Ranks, upgrades, and vault tiers you add will show up here.</p>
              <Link to="/shop" className="btn btn-primary" onClick={closeCart}>
                Browse the store
              </Link>
            </div>
          ) : (
            <ul className="cart-lines">
              {lines.map((line) => (
                <li key={line.lineId} className="cart-line">
                  <span className={`cart-line-icon ${line.kind === 'donation' ? 'is-donation' : ''}`}>
                    {line.kind === 'donation' ? (
                      <HandHeart size={17} aria-hidden="true" />
                    ) : (
                      <ShoppingBag size={17} aria-hidden="true" />
                    )}
                  </span>
                  <span className="cart-line-main">
                    <span className="cart-line-name">{line.name}</span>
                    <span className="cart-line-meta">
                      {line.kind === 'donation' ? 'One-time donation' : 'One-time purchase'}
                    </span>
                  </span>
                  <span className="cart-line-price">{formatMoney(line.price_cents)}</span>
                  <button
                    type="button"
                    className="icon-btn icon-btn-sm"
                    onClick={() => {
                      removeLine(line.lineId);
                      toast.info(`${line.name} removed from cart.`);
                    }}
                    aria-label={`Remove ${line.name} from cart`}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {lines.length > 0 && (
          <div className="drawer-foot">
            <div className="summary-row summary-total">
              <span>Total</span>
              <span className="price">{formatMoney(totalCents)}</span>
            </div>
            <p className="drawer-note">No card is charged online. Staff confirm your payment through Discord.</p>
            <Link to="/checkout" className="btn btn-primary btn-full" onClick={closeCart}>
              Go to checkout
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}

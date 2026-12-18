import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Gift, HandHeart, Info, ShoppingBag, UserRound } from 'lucide-react';
import Spinner from '../components/Spinner';
import { TextInput, TextArea } from '../components/Field';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { apiFetch, errorFields, errorMessage } from '../lib/api';
import { formatMoney } from '../lib/format';
import type { Order } from '../lib/types';
import { steamError } from '../lib/validation';

export default function Checkout() {
  const { user } = useAuth();
  const { lines, totalCents, clearCart } = useCart();
  const toast = useToast();
  const navigate = useNavigate();

  const [purchaseType, setPurchaseType] = useState<'self' | 'gift'>('self');
  const [giftSteam, setGiftSteam] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError('');
    const nextErrors: Record<string, string> = {};
    if (purchaseType === 'gift') {
      const err = steamError(giftSteam, true);
      if (err) nextErrors.gift_steam64 = err;
    }
    if (notes.trim().length > 500) nextErrors.notes = 'Notes must be 500 characters or fewer.';
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        items: lines.map((line) =>
          line.kind === 'donation'
            ? { kind: 'donation', amount_cents: line.amount_cents ?? line.price_cents }
            : { kind: 'product', key: line.productKey },
        ),
        is_gift: purchaseType === 'gift',
        gift_steam64: purchaseType === 'gift' ? giftSteam.trim() : undefined,
        notes: notes.trim(),
      };
      const data = await apiFetch<{ order: Order }>('/api/orders', { method: 'POST', body: payload });
      clearCart();
      toast.success('Order placed. Staff will confirm your payment on Discord.');
      navigate(`/orders/${data.order.code}?new=1`, { replace: true });
    } catch (error) {
      setErrors(errorFields(error));
      setSubmitError(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  if (lines.length === 0) {
    return (
      <div className="container section">
        <div className="empty-state empty-state-panel">
          <div className="empty-icon">
            <ShoppingBag size={26} aria-hidden="true" />
          </div>
          <h1>Your cart is empty</h1>
          <p>Add a rank, upgrade, or donation before checking out.</p>
          <Link to="/shop" className="btn btn-primary">
            Browse the store
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container section">
      <header className="page-header page-header-sm">
        <p className="eyebrow">Checkout</p>
        <h1>Review your order</h1>
        <p className="page-lead">
          Placing an order does not charge you online. Staff will contact you through Discord to confirm payment,
          then deliver your items to your account.
        </p>
      </header>

      <form className="checkout-layout" onSubmit={onSubmit} noValidate>
        <div className="checkout-main">
          <section className="panel">
            <h2 className="panel-title">
              <UserRound size={18} aria-hidden="true" /> Delivery
            </h2>
            <div className="segmented" role="radiogroup" aria-label="Who is this order for?">
              <button
                type="button"
                role="radio"
                aria-checked={purchaseType === 'self'}
                className={`segment ${purchaseType === 'self' ? 'is-active' : ''}`}
                onClick={() => setPurchaseType('self')}
              >
                <UserRound size={16} aria-hidden="true" /> For myself
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={purchaseType === 'gift'}
                className={`segment ${purchaseType === 'gift' ? 'is-active' : ''}`}
                onClick={() => setPurchaseType('gift')}
              >
                <Gift size={16} aria-hidden="true" /> As a gift
              </button>
            </div>

            {purchaseType === 'self' ? (
              <div className="delivery-box">
                <div>
                  <strong>{user?.username}</strong>
                  <span className="muted"> · {user?.email}</span>
                </div>
                <div className="delivery-steam">
                  {user?.steam64 ? (
                    <span>
                      Steam64 on file: <code>{user.steam64}</code>
                    </span>
                  ) : (
                    <span className="inline-warning">
                      <AlertTriangle size={14} aria-hidden="true" /> No Steam64 ID on your account yet. You can add
                      it in <Link to="/account">your account</Link> so delivery is faster.
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="form-stack">
                <TextInput
                  id="gift-steam"
                  label="Recipient's Steam64 ID"
                  placeholder="76561198000000000"
                  inputMode="numeric"
                  maxLength={17}
                  value={giftSteam}
                  error={errors.gift_steam64}
                  hint="17 digits, starting with 7656119. If they have an account here, items are added to it automatically."
                  onChange={(event) => {
                    setGiftSteam(event.target.value.replace(/\s/g, ''));
                    if (errors.gift_steam64) setErrors((prev) => ({ ...prev, gift_steam64: '' }));
                  }}
                  onBlur={() => {
                    const err = steamError(giftSteam, true);
                    setErrors((prev) => ({ ...prev, gift_steam64: err }));
                  }}
                />
              </div>
            )}
          </section>

          <section className="panel">
            <h2 className="panel-title">Order note</h2>
            <TextArea
              id="order-notes"
              label="Anything staff should know?"
              optional
              maxLength={500}
              rows={3}
              placeholder="For example: my in-game name, or who the gift is for."
              value={notes}
              error={errors.notes}
              hint={`${notes.length}/500 characters`}
              onChange={(event) => {
                setNotes(event.target.value);
                if (errors.notes) setErrors((prev) => ({ ...prev, notes: '' }));
              }}
            />
          </section>

          <section className="panel panel-info">
            <h2 className="panel-title">
              <Info size={18} aria-hidden="true" /> How payment works
            </h2>
            <ol className="how-list">
              <li>
                <span className="how-step">1</span>
                <div>
                  <strong>Place your order.</strong> No card is charged on this website.
                </div>
              </li>
              <li>
                <span className="how-step">2</span>
                <div>
                  <strong>Staff confirm payment with you on Discord.</strong> Your order stays at &ldquo;Awaiting
                  Payment&rdquo; until then.
                </div>
              </li>
              <li>
                <span className="how-step">3</span>
                <div>
                  <strong>Items are delivered to your account.</strong> Ranks and upgrades unlock automatically in the
                  store once the order is marked complete.
                </div>
              </li>
            </ol>
          </section>
        </div>

        <aside className="checkout-side">
          <div className="panel summary-card">
            <h2 className="panel-title">Order summary</h2>
            <ul className="summary-lines">
              {lines.map((line) => (
                <li key={line.lineId}>
                  <span className="summary-line-name">
                    {line.kind === 'donation' && <HandHeart size={15} aria-hidden="true" />}
                    {line.kind === 'donation' ? 'Donation' : line.name}
                  </span>
                  <span>{formatMoney(line.price_cents)}</span>
                </li>
              ))}
            </ul>
            <div className="summary-row summary-total">
              <span>Total due</span>
              <span className="price">{formatMoney(totalCents)}</span>
            </div>
            {submitError && (
              <div className="notice notice-error" role="alert">
                <div>
                  {submitError}
                  {/available|own|requires/i.test(submitError) && (
                    <>
                      {' '}
                      <Link to="/shop">Update your cart in the store</Link>.
                    </>
                  )}
                </div>
              </div>
            )}
            <button type="submit" className="btn btn-primary btn-full btn-lg" disabled={submitting}>
              {submitting ? <Spinner label="Placing order…" small /> : `Place order · ${formatMoney(totalCents)}`}
            </button>
            <Link to="/shop" className="btn btn-ghost btn-full">
              Back to the store
            </Link>
            <p className="fine-print small">Payment method: manual confirmation by staff. No card required online.</p>
          </div>
        </aside>
      </form>
    </div>
  );
}

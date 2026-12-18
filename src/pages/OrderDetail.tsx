import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, CircleAlert, Clock, Gift, HandHeart, RefreshCw } from 'lucide-react';
import Spinner, { PageLoader } from '../components/Spinner';
import StatusPill from '../components/StatusPill';
import { useAuth } from '../context/AuthContext';
import { apiFetch, errorMessage } from '../lib/api';
import {
  deliveryStatusTone,
  formatDateTime,
  formatMoney,
  orderStatusTone,
  paymentStatusTone,
} from '../lib/format';
import type { Order } from '../lib/types';

export default function OrderDetail() {
  const { code } = useParams();
  const [searchParams] = useSearchParams();
  const isNew = searchParams.get('new') === '1';
  const { user } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!code) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{ order: Order }>(`/api/orders/${encodeURIComponent(code)}`);
      setOrder(data.order);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <PageLoader label="Loading order…" />;

  if (error || !order) {
    return (
      <div className="container section">
        <div className="empty-state empty-state-panel">
          <div className="empty-icon">
            <CircleAlert size={26} aria-hidden="true" />
          </div>
          <h1>Order not available</h1>
          <p>{error || 'We could not find that order.'}</p>
          <div className="empty-actions">
            <button type="button" className="btn btn-secondary" onClick={() => void load()}>
              <RefreshCw size={15} aria-hidden="true" /> Try again
            </button>
            <Link to="/account?tab=orders" className="btn btn-primary">
              My orders
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isStaff = !!user && user.role >= 2;
  const paid = order.payment_status === 'Paid';
  const inProgress = order.order_status === 'Processing' || order.order_status === 'Completed';
  const delivered = order.delivery_status === 'Delivered';
  const manual = order.delivery_status === 'Manual Required';
  const closedBad = order.order_status === 'Failed' || order.order_status === 'Refunded';

  const steps = [
    { label: 'Order placed', detail: formatDateTime(order.created_at), done: true },
    {
      label: 'Payment confirmed',
      detail: paid ? 'Payment recorded by staff' : 'Waiting for staff to confirm payment on Discord',
      done: paid,
    },
    {
      label: 'In progress',
      detail: inProgress ? 'Staff are preparing your items' : 'Starts after payment is confirmed',
      done: inProgress,
    },
    {
      label: 'Delivered',
      detail: delivered
        ? 'Items added to the account'
        : manual
          ? 'Staff will deliver these items manually in-game'
          : 'Pending delivery',
      done: delivered,
    },
  ];

  return (
    <div className="container section">
      <Link to={isStaff && !isNew ? '/admin?tab=orders' : '/account?tab=orders'} className="btn btn-ghost btn-sm back-btn">
        <ArrowLeft size={16} aria-hidden="true" /> {isStaff && !isNew ? 'Back to admin orders' : 'Back to my orders'}
      </Link>

      {isNew && (
        <div className="notice notice-success order-success" role="status">
          <span className="success-check" aria-hidden="true">
            <Check size={18} />
          </span>
          <div>
            <strong>Order placed.</strong> It is saved as &ldquo;Awaiting Payment&rdquo;. No card was charged online —
            staff will confirm payment with you on Discord, then mark the order complete.
          </div>
        </div>
      )}

      <div className="order-head">
        <div>
          <p className="eyebrow">Order</p>
          <h1>{order.code}</h1>
          <p className="muted">Placed {formatDateTime(order.created_at)}</p>
        </div>
        <div className="pill-row">
          <StatusPill tone={paymentStatusTone(order.payment_status)}>{order.payment_status}</StatusPill>
          <StatusPill tone={orderStatusTone(order.order_status)}>{order.order_status}</StatusPill>
          <StatusPill tone={deliveryStatusTone(order.delivery_status)}>{order.delivery_status}</StatusPill>
        </div>
      </div>

      {closedBad && (
        <div className="notice notice-error" role="alert">
          <div>
            <strong>This order is {order.order_status.toLowerCase()}.</strong> Contact staff on Discord if you have
            questions.
          </div>
        </div>
      )}

      <div className="order-layout">
        <div className="order-main">
          <section className="panel">
            <h2 className="panel-title">Progress</h2>
            <ol className="timeline">
              {steps.map((step) => (
                <li key={step.label} className={`timeline-step ${step.done ? 'is-done' : ''}`}>
                  <span className="timeline-dot" aria-hidden="true">
                    {step.done ? <Check size={13} /> : <Clock size={13} />}
                  </span>
                  <div>
                    <strong>{step.label}</strong>
                    <span>{step.detail}</span>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="panel">
            <h2 className="panel-title">Items</h2>
            <ul className="summary-lines">
              {order.items.map((item, index) => (
                <li key={`${item.key ?? 'donation'}-${index}`}>
                  <span className="summary-line-name">
                    {item.kind === 'donation' && <HandHeart size={15} aria-hidden="true" />}
                    {item.name}
                  </span>
                  <span>{formatMoney(item.price_cents)}</span>
                </li>
              ))}
            </ul>
            <div className="summary-row summary-total">
              <span>Total</span>
              <span className="price">{formatMoney(order.total_cents)}</span>
            </div>
          </section>
        </div>

        <aside className="order-side">
          <section className="panel">
            <h2 className="panel-title">Details</h2>
            <dl className="detail-list">
              <div>
                <dt>Payment</dt>
                <dd>{order.payment_status}</dd>
              </div>
              <div>
                <dt>Delivery</dt>
                <dd>{order.delivery_status}</dd>
              </div>
              <div>
                <dt>Type</dt>
                <dd>
                  {order.is_gift ? (
                    <span className="inline-icon">
                      <Gift size={14} aria-hidden="true" /> Gift
                    </span>
                  ) : (
                    'Personal'
                  )}
                </dd>
              </div>
              {order.is_gift ? (
                <div>
                  <dt>Recipient Steam64</dt>
                  <dd>
                    <code>{order.gift_steam64}</code>
                  </dd>
                </div>
              ) : order.steam64 ? (
                <div>
                  <dt>Delivery Steam64</dt>
                  <dd>
                    <code>{order.steam64}</code>
                  </dd>
                </div>
              ) : null}
              {order.buyer && isStaff && (
                <div>
                  <dt>Buyer</dt>
                  <dd>
                    {order.buyer.username} <span className="muted">({order.buyer.email})</span>
                  </dd>
                </div>
              )}
              {order.completed_at && (
                <div>
                  <dt>Completed</dt>
                  <dd>{formatDateTime(order.completed_at)}</dd>
                </div>
              )}
            </dl>
            {order.notes && (
              <>
                <h3 className="sub-title">Your note</h3>
                <p className="note-text">{order.notes}</p>
              </>
            )}
            {isStaff && order.admin_notes && (
              <>
                <h3 className="sub-title">Staff notes</h3>
                <p className="note-text note-text-staff">{order.admin_notes}</p>
              </>
            )}
          </section>
          <div className="order-help">
            <p>
              <strong>Need help with this order?</strong> Open a ticket in the Discord #support channel and share the
              order code <code>{order.code}</code>.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

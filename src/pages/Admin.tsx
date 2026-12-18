import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Copy,
  Gift,
  MessageSquareText,
  PackageCheck,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Users,
  XCircle,
  ReceiptText,
} from 'lucide-react';
import Spinner from '../components/Spinner';
import StatusPill from '../components/StatusPill';
import Modal from '../components/Modal';
import { SelectInput, TextArea, TextInput } from '../components/Field';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch, errorFields, errorMessage } from '../lib/api';
import {
  categoryLabel,
  deliveryStatusTone,
  formatDate,
  formatDateTime,
  formatMoney,
  orderStatusTone,
  paymentStatusTone,
  roleLabel,
  ROLE_OPTIONS,
  suggestionStatusTone,
} from '../lib/format';
import type {
  AdminStats,
  AdminUser,
  GiftCode,
  Order,
  Product,
  Suggestion,
} from '../lib/types';

type TabKey = 'orders' | 'feedback' | 'giftcodes' | 'products' | 'users';

const ORDER_STATUSES = ['Pending', 'Processing', 'Completed', 'Failed', 'Refunded'];
const FEEDBACK_STATUSES = ['Pending', 'Planned', 'Done', 'Dismissed'];

// ---------------------------------------------------------------------------
// Order detail modal
// ---------------------------------------------------------------------------

type OrderActionKey = 'confirm_payment' | 'processing' | 'complete' | 'fail' | 'refund' | 'reopen';

function OrderModal({
  order,
  onClose,
  onAction,
}: {
  order: Order;
  onClose: () => void;
  onAction: (action: OrderActionKey, adminNotes: string) => Promise<void>;
}) {
  const [notes, setNotes] = useState(order.admin_notes);
  const [busy, setBusy] = useState<OrderActionKey | null>(null);

  const canConfirm = order.payment_status === 'Awaiting Payment' && (order.order_status === 'Pending' || order.order_status === 'Failed');
  const canProcessing = order.payment_status === 'Paid' && (order.order_status === 'Pending' || order.order_status === 'Processing');
  const canComplete = order.payment_status === 'Paid' && (order.order_status === 'Pending' || order.order_status === 'Processing');
  const canFail = order.order_status === 'Pending' || order.order_status === 'Processing';
  const canRefund = order.payment_status === 'Paid' && order.order_status !== 'Refunded';
  const canReopen = order.order_status === 'Failed';

  const run = async (action: OrderActionKey) => {
    setBusy(action);
    try {
      await onAction(action, notes);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal open onClose={onClose} title={order.code} eyebrow="Order details" wide>
      <div className="detail-grid">
        <div className="detail-box">
          <span className="detail-label">Buyer</span>
          <strong>{order.buyer?.username ?? '—'}</strong>
          <span className="muted">{order.buyer?.email}</span>
        </div>
        <div className="detail-box">
          <span className="detail-label">Total</span>
          <strong>{formatMoney(order.total_cents)}</strong>
          <span className="muted">{order.is_gift ? 'Gift order' : 'Personal order'}</span>
        </div>
        <div className="detail-box">
          <span className="detail-label">Placed</span>
          <strong>{formatDate(order.created_at)}</strong>
          <span className="muted">{formatDateTime(order.created_at)}</span>
        </div>
        <div className="detail-box">
          <span className="detail-label">Delivery target</span>
          <strong className="mono">{order.is_gift ? order.gift_steam64 : order.steam64 || '—'}</strong>
          <span className="muted">{order.is_gift ? 'Gift recipient Steam64' : 'Buyer Steam64'}</span>
        </div>
      </div>

      <div className="pill-row pill-row-spaced">
        <StatusPill tone={paymentStatusTone(order.payment_status)}>{order.payment_status}</StatusPill>
        <StatusPill tone={orderStatusTone(order.order_status)}>{order.order_status}</StatusPill>
        <StatusPill tone={deliveryStatusTone(order.delivery_status)}>{order.delivery_status}</StatusPill>
      </div>

      <div className="modal-section">
        <h3 className="sub-title">Items</h3>
        <ul className="summary-lines">
          {order.items.map((item, index) => (
            <li key={`${item.key ?? 'donation'}-${index}`}>
              <span className="summary-line-name">
                {item.name} {item.kind === 'donation' && <span className="muted">(donation)</span>}
              </span>
              <span>{formatMoney(item.price_cents)}</span>
            </li>
          ))}
        </ul>
        <div className="summary-row summary-total">
          <span>Total</span>
          <span className="price">{formatMoney(order.total_cents)}</span>
        </div>
      </div>

      {order.notes && (
        <div className="modal-section">
          <h3 className="sub-title">Buyer note</h3>
          <p className="note-text">{order.notes}</p>
        </div>
      )}

      <div className="modal-section">
        <TextArea
          id="admin-notes"
          label="Staff notes"
          rows={3}
          maxLength={500}
          placeholder="Internal notes for this order. Saved with the next action."
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          hint="Saved together with the next status action. Not shown to the buyer."
        />
      </div>

      <div className="modal-section">
        <h3 className="sub-title">Actions</h3>
        <div className="action-row">
          {canConfirm && (
            <button type="button" className="btn btn-primary btn-sm" disabled={!!busy} onClick={() => void run('confirm_payment')}>
              {busy === 'confirm_payment' ? <Spinner label="Saving…" small /> : <><CheckCircle2 size={15} aria-hidden="true" /> Confirm payment</>}
            </button>
          )}
          {canProcessing && (
            <button type="button" className="btn btn-secondary btn-sm" disabled={!!busy} onClick={() => void run('processing')}>
              <RefreshCw size={15} aria-hidden="true" /> Mark processing
            </button>
          )}
          {canComplete && (
            <button type="button" className="btn btn-primary btn-sm" disabled={!!busy} onClick={() => void run('complete')}>
              {busy === 'complete' ? <Spinner label="Delivering…" small /> : <><PackageCheck size={15} aria-hidden="true" /> Complete &amp; deliver</>}
            </button>
          )}
          {canFail && (
            <button type="button" className="btn btn-danger btn-sm" disabled={!!busy} onClick={() => void run('fail')}>
              <XCircle size={15} aria-hidden="true" /> Mark failed
            </button>
          )}
          {canRefund && (
            <button type="button" className="btn btn-danger btn-sm" disabled={!!busy} onClick={() => void run('refund')}>
              <RotateCcw size={15} aria-hidden="true" /> Mark refunded
            </button>
          )}
          {canReopen && (
            <button type="button" className="btn btn-secondary btn-sm" disabled={!!busy} onClick={() => void run('reopen')}>
              <RotateCcw size={15} aria-hidden="true" /> Reopen order
            </button>
          )}
          {!canConfirm && !canProcessing && !canComplete && !canFail && !canRefund && !canReopen && (
            <p className="muted">No actions are available for this order state.</p>
          )}
        </div>
        {order.admin_notes && (
          <div className="admin-notes-box">
            <span className="detail-label">Current staff notes</span>
            <pre>{order.admin_notes}</pre>
          </div>
        )}
        <Link to={`/orders/${order.code}`} className="inline-link">
          Open buyer-facing order page
        </Link>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Product editor (super admin)
// ---------------------------------------------------------------------------

function ProductEditor({
  product,
  onSave,
}: {
  product: Product;
  onSave: (id: string, payload: Record<string, unknown>) => Promise<boolean>;
}) {
  const [name, setName] = useState(product.name);
  const [price, setPrice] = useState((product.price_cents / 100).toFixed(2));
  const [description, setDescription] = useState(product.description);
  const [active, setActive] = useState(product.active);
  const [locked, setLocked] = useState(product.locked);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setError('');
    const priceValue = Number(price);
    if (!name.trim()) return setError('Name is required.');
    if (name.trim().length > 60) return setError('Name must be 60 characters or fewer.');
    if (!Number.isFinite(priceValue) || priceValue < 0.01 || priceValue > 1000) {
      return setError('Price must be between $0.01 and $1,000.');
    }
    if (description.trim().length > 300) return setError('Description must be 300 characters or fewer.');
    setSaving(true);
    const ok = await onSave(product.id, {
      name: name.trim(),
      price_cents: Math.round(priceValue * 100),
      description: description.trim(),
      active,
      locked,
    });
    setSaving(false);
    if (ok) setError('');
  };

  return (
    <article className={`admin-product ${!product.active ? 'is-inactive' : ''}`}>
      <div className="admin-product-head">
        <div>
          <strong>{product.name}</strong>
          <span className="muted">
            {product.id} · {categoryLabel(product.category)}
            {product.requires_key ? ` · requires ${product.requires_key}` : ''}
          </span>
        </div>
        <StatusPill tone={product.active ? 'green' : 'neutral'}>{product.active ? 'Active' : 'Hidden'}</StatusPill>
        {product.locked && <StatusPill tone="neutral">Locked</StatusPill>}
      </div>
      <div className="admin-product-grid">
        <TextInput
          id={`prod-name-${product.id}`}
          label="Name"
          value={name}
          maxLength={60}
          onChange={(event) => setName(event.target.value)}
        />
        <TextInput
          id={`prod-price-${product.id}`}
          label="Price (USD)"
          type="number"
          min={0.01}
          step={0.5}
          value={price}
          onChange={(event) => setPrice(event.target.value)}
        />
      </div>
      <TextArea
        id={`prod-desc-${product.id}`}
        label="Description"
        rows={2}
        maxLength={300}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      <div className="admin-product-foot">
        <label className="checkbox">
          <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
          Visible in the store
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={locked} onChange={(event) => setLocked(event.target.checked)} />
          Locked (visible, but cannot be purchased)
        </label>
        {error && <span className="field-error">{error}</span>}
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void save()} disabled={saving}>
          {saving ? <Spinner label="Saving…" small /> : 'Save changes'}
        </button>
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// Admin page
// ---------------------------------------------------------------------------

export default function Admin() {
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  // Owner (8) and Co-Owner (9) have the same full permissions.
  const isSuper = (user?.role ?? 0) >= 8;

  const tabParam = searchParams.get('tab');
  const allowedTabs: TabKey[] = isSuper
    ? ['orders', 'feedback', 'giftcodes', 'products', 'users']
    : ['orders', 'feedback', 'giftcodes'];
  const tab: TabKey = allowedTabs.includes(tabParam as TabKey) ? (tabParam as TabKey) : 'orders';

  const [stats, setStats] = useState<AdminStats | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [fbLoading, setFbLoading] = useState(false);

  const [giftCodes, setGiftCodes] = useState<GiftCode[]>([]);
  const [codesLoading, setCodesLoading] = useState(false);
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [giftProduct, setGiftProduct] = useState('vip');
  const [giftCount, setGiftCount] = useState('1');
  const [lastCodes, setLastCodes] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [updatingUser, setUpdatingUser] = useState<number | null>(null);

  const loadStats = useCallback(async () => {
    try {
      setStats(await apiFetch<AdminStats>('/api/admin/stats'));
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }, [toast]);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError('');
    try {
      const params = new URLSearchParams();
      if (searchTerm.trim()) params.set('search', searchTerm.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);
      const qs = params.toString();
      const data = await apiFetch<{ orders: Order[] }>(`/api/admin/orders${qs ? `?${qs}` : ''}`);
      setOrders(data.orders);
    } catch (error) {
      setOrdersError(errorMessage(error));
    } finally {
      setOrdersLoading(false);
    }
  }, [searchTerm, statusFilter]);

  const loadSuggestions = useCallback(async () => {
    setFbLoading(true);
    try {
      const data = await apiFetch<{ suggestions: Suggestion[] }>('/api/admin/suggestions');
      setSuggestions(data.suggestions);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setFbLoading(false);
    }
  }, [toast]);

  const loadGiftCodes = useCallback(async () => {
    setCodesLoading(true);
    try {
      const data = await apiFetch<{ giftCodes: GiftCode[] }>('/api/admin/gift-codes');
      setGiftCodes(data.giftCodes);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setCodesLoading(false);
    }
  }, [toast]);

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    try {
      const data = await apiFetch<{ products: Product[] }>('/api/admin/products');
      setProducts(data.products);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setProductsLoading(false);
    }
  }, [toast]);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const data = await apiFetch<{ users: AdminUser[] }>('/api/admin/users');
      setUsers(data.users);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setUsersLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadStats();
    apiFetch<{ products: Product[] }>('/api/products')
      .then((data) => {
        setCatalog(data.products);
        if (data.products.length > 0) setGiftProduct((current) => current || data.products[0].id);
      })
      .catch(() => {
        // Gift code form will be empty if the catalog fails to load.
      });
  }, [loadStats]);

  useEffect(() => {
    if (tab === 'orders') void loadOrders();
    if (tab === 'feedback') void loadSuggestions();
    if (tab === 'giftcodes') void loadGiftCodes();
    if (tab === 'products' && isSuper) void loadProducts();
    if (tab === 'users' && isSuper) void loadUsers();
  }, [tab, isSuper, loadOrders, loadSuggestions, loadGiftCodes, loadProducts, loadUsers]);

  const setTab = (next: TabKey) => {
    const params = new URLSearchParams(searchParams);
    if (next === 'orders') params.delete('tab');
    else params.set('tab', next);
    setSearchParams(params, { replace: true });
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setSearchTerm(searchInput);
  };

  const handleOrderAction = async (action: OrderActionKey, adminNotes: string) => {
    if (!selectedOrder) return;
    try {
      const data = await apiFetch<{ order: Order }>(`/api/admin/orders/${selectedOrder.code}`, {
        method: 'PATCH',
        body: { action, admin_notes: adminNotes },
      });
      setSelectedOrder(data.order);
      toast.success(`Order ${data.order.code} updated: ${data.order.order_status}.`);
      await Promise.all([loadOrders(), loadStats()]);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const updateSuggestion = async (id: number, status: string) => {
    try {
      const data = await apiFetch<{ suggestion: Suggestion }>(`/api/admin/suggestions/${id}`, {
        method: 'PATCH',
        body: { status },
      });
      setSuggestions((prev) => prev.map((s) => (s.id === id ? data.suggestion : s)));
      toast.success(`Feedback marked as ${status}.`);
      void loadStats();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const generateCodes = async (event: FormEvent) => {
    event.preventDefault();
    setGenerating(true);
    try {
      const data = await apiFetch<{ codes: string[] }>('/api/admin/gift-codes', {
        method: 'POST',
        body: { product_id: giftProduct, count: Number(giftCount) },
      });
      setLastCodes(data.codes);
      toast.success(`${data.codes.length} gift ${data.codes.length === 1 ? 'code' : 'codes'} created.`);
      await loadGiftCodes();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setGenerating(false);
    }
  };

  const deleteCode = async (code: GiftCode) => {
    try {
      await apiFetch(`/api/admin/gift-codes/${code.id}`, { method: 'DELETE' });
      toast.success('Gift code deleted.');
      await loadGiftCodes();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const copyCode = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success('Code copied.');
    } catch {
      toast.error('Could not copy. Select the code and copy it manually.');
    }
  };

  const saveProduct = async (id: string, payload: Record<string, unknown>): Promise<boolean> => {
    try {
      const data = await apiFetch<{ product: Product }>(`/api/admin/products/${id}`, {
        method: 'PATCH',
        body: payload,
      });
      setProducts((prev) => prev.map((p) => (p.id === id ? data.product : p)));
      toast.success(`${data.product.name} updated.`);
      return true;
    } catch (error) {
      const fields = errorFields(error);
      const firstField = Object.values(fields)[0];
      toast.error(firstField || errorMessage(error));
      return false;
    }
  };

  const updateRole = async (target: AdminUser, role: number) => {
    setUpdatingUser(target.id);
    try {
      const data = await apiFetch<{ user: AdminUser }>(`/api/admin/users/${target.id}/role`, {
        method: 'PATCH',
        body: { role },
      });
      setUsers((prev) => prev.map((u) => (u.id === target.id ? data.user : u)));
      toast.success(`${target.username} is now ${roleLabel(data.user.role)}.`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setUpdatingUser(null);
    }
  };

  const viewUserOrders = (row: AdminUser) => {
    setStatusFilter('all');
    setSearchInput(row.username);
    setSearchTerm(row.username);
    setTab('orders');
  };

  const giftOptions = useMemo(() => catalog, [catalog]);

  return (
    <div className="container section">
      <header className="page-header page-header-sm">
        <p className="eyebrow">Staff panel</p>
        <h1>Admin dashboard</h1>
        <p className="page-lead">
          Signed in as <strong>{user?.username}</strong> ({roleLabel(user?.role)}).{' '}
          {isSuper
            ? 'You have full access: every order and purchase history, refunds, feedback, gift codes, products, and roles.'
            : 'You can manage orders, feedback, and gift codes.'}
        </p>
      </header>

      <div className="admin-stats">
        <div className="stat-card">
          <span className="stat-card-label">Orders</span>
          <span className="stat-card-value">{stats ? stats.orders.toLocaleString() : '—'}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card-label">Revenue (completed)</span>
          <span className="stat-card-value">{stats ? formatMoney(stats.revenue_cents) : '—'}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card-label">Pending orders</span>
          <span className="stat-card-value">{stats ? stats.pending.toLocaleString() : '—'}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card-label">Members</span>
          <span className="stat-card-value">{stats ? stats.members.toLocaleString() : '—'}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card-label">Open feedback</span>
          <span className="stat-card-value">{stats ? stats.open_feedback.toLocaleString() : '—'}</span>
        </div>
      </div>

      <div className="tabs admin-tabs" role="tablist" aria-label="Admin sections">
        <button type="button" role="tab" aria-selected={tab === 'orders'} className={`tab ${tab === 'orders' ? 'is-active' : ''}`} onClick={() => setTab('orders')}>
          <ShoppingBag size={16} aria-hidden="true" /> Orders
        </button>
        <button type="button" role="tab" aria-selected={tab === 'feedback'} className={`tab ${tab === 'feedback' ? 'is-active' : ''}`} onClick={() => setTab('feedback')}>
          <MessageSquareText size={16} aria-hidden="true" /> Feedback
        </button>
        <button type="button" role="tab" aria-selected={tab === 'giftcodes'} className={`tab ${tab === 'giftcodes' ? 'is-active' : ''}`} onClick={() => setTab('giftcodes')}>
          <Gift size={16} aria-hidden="true" /> Gift codes
        </button>
        {isSuper && (
          <>
            <button type="button" role="tab" aria-selected={tab === 'products'} className={`tab ${tab === 'products' ? 'is-active' : ''}`} onClick={() => setTab('products')}>
              <Package size={16} aria-hidden="true" /> Products
            </button>
            <button type="button" role="tab" aria-selected={tab === 'users'} className={`tab ${tab === 'users' ? 'is-active' : ''}`} onClick={() => setTab('users')}>
              <Users size={16} aria-hidden="true" /> Users
            </button>
          </>
        )}
      </div>

      {tab === 'orders' && (
        <section className="panel">
          <form className="admin-toolbar" onSubmit={submitSearch}>
            <div className="search-box admin-search">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                placeholder="Search code, username, email, Steam64…"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                aria-label="Search orders"
              />
            </div>
            <select
              className="input select admin-filter"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter by order status"
            >
              <option value="all">All statuses</option>
              {ORDER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
            <button type="submit" className="btn btn-secondary btn-sm">
              Search
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void loadOrders()} disabled={ordersLoading}>
              <RefreshCw size={14} aria-hidden="true" /> Refresh
            </button>
          </form>

          {ordersError && (
            <div className="notice notice-error" role="alert">
              <span>{ordersError}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void loadOrders()}>
                Try again
              </button>
            </div>
          )}

          {ordersLoading ? (
            <div className="skeleton-stack">
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line" />
            </div>
          ) : orders.length === 0 ? (
            <div className="empty-state empty-state-compact">
              <div className="empty-icon">
                <ReceiptText size={24} aria-hidden="true" />
              </div>
              <h3>No orders found</h3>
              <p>Try another search or status filter.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Buyer</th>
                    <th>Total</th>
                    <th>Order status</th>
                    <th>Payment</th>
                    <th>Delivery</th>
                    <th>Placed</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.code}>
                      <td>
                        <button type="button" className="link-btn mono" onClick={() => setSelectedOrder(order)}>
                          {order.code}
                        </button>
                      </td>
                      <td>{order.buyer?.username ?? '—'}</td>
                      <td className="cell-price">{formatMoney(order.total_cents)}</td>
                      <td>
                        <StatusPill tone={orderStatusTone(order.order_status)}>{order.order_status}</StatusPill>
                      </td>
                      <td>
                        <StatusPill tone={paymentStatusTone(order.payment_status)}>{order.payment_status}</StatusPill>
                      </td>
                      <td>
                        <StatusPill tone={deliveryStatusTone(order.delivery_status)}>{order.delivery_status}</StatusPill>
                      </td>
                      <td className="cell-muted">{formatDate(order.created_at)}</td>
                      <td>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedOrder(order)}>
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'feedback' && (
        <section className="panel">
          <div className="panel-head-row">
            <h2 className="panel-title">Community feedback</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void loadSuggestions()} disabled={fbLoading}>
              <RefreshCw size={14} aria-hidden="true" /> Refresh
            </button>
          </div>
          {fbLoading ? (
            <div className="skeleton-stack">
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line" />
            </div>
          ) : suggestions.length === 0 ? (
            <p className="muted">No feedback has been submitted yet.</p>
          ) : (
            <ul className="admin-feedback-list">
              {suggestions.map((item) => (
                <li key={item.id} className="admin-feedback-item">
                  <div className="admin-feedback-head">
                    <span className="type-chip">{item.type}</span>
                    <strong>{item.username}</strong>
                    <span className="muted">{formatDate(item.created_at)}</span>
                    <StatusPill tone={suggestionStatusTone(item.status)}>{item.status}</StatusPill>
                  </div>
                  <p>{item.text}</p>
                  <div className="action-row">
                    {FEEDBACK_STATUSES.filter((s) => s !== item.status).map((status) => (
                      <button
                        key={status}
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={() => void updateSuggestion(item.id, status)}
                      >
                        Mark {status.toLowerCase()}
                      </button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tab === 'giftcodes' && (
        <div className="admin-two-col">
          <section className="panel">
            <h2 className="panel-title">
              <Gift size={18} aria-hidden="true" /> Create gift codes
            </h2>
            <p className="muted panel-lead">
              Gift codes give one free item to the player who redeems them. Each code works once and is hidden from
              players until you share it.
            </p>
            <form className="form-stack" onSubmit={generateCodes}>
              <SelectInput
                id="gift-product"
                label="Item"
                value={giftProduct}
                onChange={(event) => setGiftProduct(event.target.value)}
              >
                {giftOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatMoney(p.price_cents)}
                  </option>
                ))}
              </SelectInput>
              <TextInput
                id="gift-count"
                label="How many codes?"
                type="number"
                min={1}
                max={10}
                value={giftCount}
                onChange={(event) => setGiftCount(event.target.value)}
                hint="Between 1 and 10."
              />
              <div>
                <button type="submit" className="btn btn-primary" disabled={generating}>
                  {generating ? <Spinner label="Generating…" small /> : 'Generate codes'}
                </button>
              </div>
            </form>
            {lastCodes.length > 0 && (
              <div className="generated-codes">
                <h3 className="sub-title">New codes</h3>
                {lastCodes.map((code) => (
                  <div key={code} className="code-row">
                    <code>{code}</code>
                    <button type="button" className="icon-btn icon-btn-sm" onClick={() => void copyCode(code)} aria-label={`Copy ${code}`}>
                      <Copy size={15} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="panel">
            <div className="panel-head-row">
              <h2 className="panel-title">All gift codes</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void loadGiftCodes()} disabled={codesLoading}>
                <RefreshCw size={14} aria-hidden="true" /> Refresh
              </button>
            </div>
            {codesLoading ? (
              <div className="skeleton skeleton-line" />
            ) : giftCodes.length === 0 ? (
              <p className="muted">No gift codes have been created yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Item</th>
                      <th>Status</th>
                      <th>Created</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {giftCodes.map((code) => (
                      <tr key={code.id}>
                        <td>
                          <code>{code.code}</code>
                        </td>
                        <td>{code.item_name ?? code.item_key}</td>
                        <td>
                          {code.used_at ? (
                            <StatusPill tone="neutral">Used by {code.used_by_username || 'player'}</StatusPill>
                          ) : (
                            <StatusPill tone="green">Unused</StatusPill>
                          )}
                        </td>
                        <td className="cell-muted">{formatDate(code.created_at)}</td>
                        <td>
                          <div className="row-actions">
                            {!code.used_at && (
                              <>
                                <button
                                  type="button"
                                  className="icon-btn icon-btn-sm"
                                  onClick={() => void copyCode(code.code)}
                                  aria-label={`Copy ${code.code}`}
                                >
                                  <Copy size={15} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  className="icon-btn icon-btn-sm icon-btn-danger"
                                  onClick={() => void deleteCode(code)}
                                  aria-label={`Delete ${code.code}`}
                                >
                                  <Trash2 size={15} aria-hidden="true" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'products' && isSuper && (
        <section className="panel">
          <div className="panel-head-row">
            <div>
              <h2 className="panel-title">
                <ShieldCheck size={18} aria-hidden="true" /> Product catalog
              </h2>
              <p className="muted panel-lead">Owner and Co-Owner area. Changes apply to the store immediately.</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void loadProducts()} disabled={productsLoading}>
              <RefreshCw size={14} aria-hidden="true" /> Refresh
            </button>
          </div>
          {productsLoading ? (
            <div className="skeleton-stack">
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line" />
            </div>
          ) : (
            <div className="admin-product-list">
              {products.map((product) => (
                <ProductEditor key={product.id} product={product} onSave={saveProduct} />
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'users' && isSuper && (
        <section className="panel">
          <div className="panel-head-row">
            <div>
              <h2 className="panel-title">
                <Users size={18} aria-hidden="true" /> Registered users
              </h2>
              <p className="muted panel-lead">
                Owner and Co-Owner area. Both accounts have the same full access to purchase histories and refunds.
              </p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void loadUsers()} disabled={usersLoading}>
              <RefreshCw size={14} aria-hidden="true" /> Refresh
            </button>
          </div>
          {usersLoading ? (
            <div className="skeleton-stack">
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line" />
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Email</th>
                    <th>In-game name</th>
                    <th>Steam64</th>
                    <th>Items</th>
                    <th>Orders</th>
                    <th>Total paid</th>
                    <th>Role</th>
                    <th>Joined</th>
                    <th aria-label="Purchase history" />
                  </tr>
                </thead>
                <tbody>
                  {users.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <strong>{row.username}</strong>
                        {row.id === user?.id && <span className="muted"> (you)</span>}
                      </td>
                      <td className="cell-muted">{row.email}</td>
                      <td>{row.ingame_name || '—'}</td>
                      <td className="cell-muted mono">{row.steam64 || '—'}</td>
                      <td>{row.owned_count}</td>
                      <td>{row.orders_count}</td>
                      <td className="cell-price">{formatMoney(row.spent_cents)}</td>
                      <td>
                        <select
                          className="input select table-select"
                          value={row.role}
                          disabled={row.id === user?.id || updatingUser === row.id}
                          onChange={(event) => void updateRole(row, Number(event.target.value))}
                          aria-label={`Role for ${row.username}`}
                        >
                          {ROLE_OPTIONS.map((role) => (
                            <option key={role} value={role}>
                              {roleLabel(role)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="cell-muted">{formatDate(row.created_at)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => viewUserOrders(row)}
                        >
                          View orders
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {selectedOrder && (
        <OrderModal
          key={selectedOrder.code}
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onAction={handleOrderAction}
        />
      )}
    </div>
  );
}

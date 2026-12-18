import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Gift,
  KeyRound,
  LogOut,
  MessageSquareText,
  Package,
  ReceiptText,
  RefreshCw,
  Save,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import Spinner from '../components/Spinner';
import StatusPill from '../components/StatusPill';
import { SelectInput, TextArea, TextInput } from '../components/Field';
import LogoutModal from '../components/LogoutModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch, errorFields, errorMessage } from '../lib/api';
import {
  formatDate,
  formatDateTime,
  formatMoney,
  initials,
  orderStatusTone,
  paymentStatusTone,
  roleLabel,
  suggestionStatusTone,
} from '../lib/format';
import { steamError } from '../lib/validation';
import type { MeResponse, Order, OwnedItem, Suggestion } from '../lib/types';

const TABS = [
  { key: 'overview', label: 'Overview', icon: UserRound },
  { key: 'orders', label: 'Orders', icon: ReceiptText },
  { key: 'feedback', label: 'Feedback', icon: MessageSquareText },
  { key: 'security', label: 'Security', icon: ShieldCheck },
] as const;

type TabKey = (typeof TABS)[number]['key'];

export default function Account() {
  const { user, refresh, setOwnedItems, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab: TabKey = TABS.some((t) => t.key === tabParam) ? (tabParam as TabKey) : 'overview';

  const [items, setItems] = useState<OwnedItem[]>([]);
  const [accountLoading, setAccountLoading] = useState(true);

  // Profile form
  const [ingame, setIngame] = useState(user?.ingame_name ?? '');
  const [steam, setSteam] = useState(user?.steam64 ?? '');
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [savingProfile, setSavingProfile] = useState(false);

  // Gift code
  const [giftCode, setGiftCode] = useState('');
  const [giftError, setGiftError] = useState('');
  const [redeeming, setRedeeming] = useState(false);

  // Orders
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState('');

  // Feedback
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [fbLoading, setFbLoading] = useState(false);
  const [fbType, setFbType] = useState('suggestion');
  const [fbText, setFbText] = useState('');
  const [fbError, setFbError] = useState('');
  const [fbSubmitting, setFbSubmitting] = useState(false);

  // Password
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({});
  const [savingPw, setSavingPw] = useState(false);

  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setIngame(user?.ingame_name ?? '');
    setSteam(user?.steam64 ?? '');
  }, [user?.ingame_name, user?.steam64]);

  const loadAccount = useCallback(async () => {
    setAccountLoading(true);
    try {
      const data = await apiFetch<MeResponse>('/api/account');
      setItems(data.items ?? []);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setAccountLoading(false);
    }
  }, [toast]);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError('');
    try {
      const data = await apiFetch<{ orders: Order[] }>('/api/account/orders');
      setOrders(data.orders);
    } catch (error) {
      setOrdersError(errorMessage(error));
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  const loadSuggestions = useCallback(async () => {
    setFbLoading(true);
    try {
      const data = await apiFetch<{ suggestions: Suggestion[] }>('/api/account/suggestions');
      setSuggestions(data.suggestions);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setFbLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadAccount();
  }, [loadAccount]);

  useEffect(() => {
    if (tab === 'orders') void loadOrders();
    if (tab === 'feedback') void loadSuggestions();
  }, [tab, loadOrders, loadSuggestions]);

  if (!user) return null;

  const setTab = (next: TabKey) => {
    const params = new URLSearchParams(searchParams);
    if (next === 'overview') params.delete('tab');
    else params.set('tab', next);
    setSearchParams(params, { replace: true });
  };

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    const errs: Record<string, string> = {};
    const steamErr = steamError(steam, false);
    if (steamErr) errs.steam64 = steamErr;
    if (ingame.trim().length > 32) errs.ingame_name = 'In-game name must be 32 characters or fewer.';
    if (Object.keys(errs).length > 0) {
      setProfileErrors(errs);
      return;
    }
    setSavingProfile(true);
    try {
      await apiFetch('/api/account/profile', {
        method: 'PATCH',
        body: { ingame_name: ingame.trim(), steam64: steam.trim() },
      });
      await refresh();
      toast.success('Profile saved.');
      setProfileErrors({});
    } catch (error) {
      setProfileErrors(errorFields(error));
      toast.error(errorMessage(error));
    } finally {
      setSavingProfile(false);
    }
  };

  const redeemCode = async (event: FormEvent) => {
    event.preventDefault();
    if (!giftCode.trim()) {
      setGiftError('Enter a gift code.');
      return;
    }
    setRedeeming(true);
    setGiftError('');
    try {
      const data = await apiFetch<{ message: string; owned_items: string[] }>('/api/account/gift-codes/redeem', {
        method: 'POST',
        body: { code: giftCode.trim() },
      });
      setOwnedItems(data.owned_items);
      setGiftCode('');
      toast.success(data.message);
      await Promise.all([loadAccount(), refresh()]);
    } catch (error) {
      setGiftError(errorFields(error).code || errorMessage(error));
    } finally {
      setRedeeming(false);
    }
  };

  const submitFeedback = async (event: FormEvent) => {
    event.preventDefault();
    if (fbText.trim().length < 5) {
      setFbError('Please write at least 5 characters.');
      return;
    }
    setFbSubmitting(true);
    setFbError('');
    try {
      const data = await apiFetch<{ suggestion: Suggestion }>('/api/account/suggestions', {
        method: 'POST',
        body: { type: fbType, text: fbText.trim() },
      });
      setSuggestions((prev) => [data.suggestion, ...prev]);
      setFbText('');
      toast.success('Feedback sent. Thank you!');
    } catch (error) {
      setFbError(errorFields(error).text || errorMessage(error));
    } finally {
      setFbSubmitting(false);
    }
  };

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    const errs: Record<string, string> = {};
    if (!currentPw) errs.current_password = 'Enter your current password.';
    if (newPw.length < 8) errs.new_password = 'Password must be at least 8 characters.';
    if (newPw !== confirmPw) errs.confirm = 'Passwords do not match.';
    if (Object.keys(errs).length > 0) {
      setPwErrors(errs);
      return;
    }
    setSavingPw(true);
    try {
      await apiFetch('/api/account/password', {
        method: 'POST',
        body: { current_password: currentPw, new_password: newPw },
      });
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      setPwErrors({});
      toast.success('Password updated. Other devices have been signed out.');
    } catch (error) {
      const serverFields = errorFields(error);
      if (Object.keys(serverFields).length > 0) setPwErrors(serverFields);
      else toast.error(errorMessage(error));
    } finally {
      setSavingPw(false);
    }
  };

  const confirmLogout = async () => {
    setLoggingOut(true);
    navigate('/', { replace: true });
    try {
      await logout();
      toast.success('You have been logged out.');
      setLogoutOpen(false);
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="container section">
      <header className="account-head">
        <span className="avatar avatar-xl">{initials(user.username)}</span>
        <div className="account-head-main">
          <p className="eyebrow">Account</p>
          <h1>{user.username}</h1>
          <div className="account-head-meta">
            <StatusPill tone={user.role >= 2 ? 'crimson' : 'neutral'} dot={false}>
              {roleLabel(user.role)}
            </StatusPill>
            <span className="muted">Member since {formatDate(user.created_at)}</span>
          </div>
        </div>
        <Link to="/shop" className="btn btn-primary">
          Visit the store <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </header>

      <div className="tabs account-tabs" role="tablist" aria-label="Account sections">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`tab ${tab === key ? 'is-active' : ''}`}
            onClick={() => setTab(key)}
          >
            <Icon size={16} aria-hidden="true" /> {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="account-grid">
          <section className="panel">
            <h2 className="panel-title">Profile</h2>
            <form className="form-stack" onSubmit={saveProfile} noValidate>
              <TextInput
                id="acct-ingame"
                label="In-game name"
                placeholder="Your character name"
                optional
                value={ingame}
                error={profileErrors.ingame_name}
                onChange={(event) => {
                  setIngame(event.target.value);
                  if (profileErrors.ingame_name) setProfileErrors((prev) => ({ ...prev, ingame_name: '' }));
                }}
              />
              <TextInput
                id="acct-steam"
                label="Steam64 ID"
                placeholder="76561198000000000"
                inputMode="numeric"
                maxLength={17}
                value={steam}
                error={profileErrors.steam64}
                hint="17 digits starting with 7656119. Used to match gift deliveries to your account."
                onChange={(event) => {
                  setSteam(event.target.value.replace(/\s/g, ''));
                  if (profileErrors.steam64) setProfileErrors((prev) => ({ ...prev, steam64: '' }));
                }}
              />
              <div>
                <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                  {savingProfile ? <Spinner label="Saving…" small /> : <><Save size={16} aria-hidden="true" /> Save profile</>}
                </button>
              </div>
            </form>
          </section>

          <div className="account-side">
            <section className="panel">
              <h2 className="panel-title">
                <Package size={18} aria-hidden="true" /> Owned items
              </h2>
              {accountLoading ? (
                <div className="skeleton skeleton-line" />
              ) : items.length === 0 ? (
                <p className="muted">
                  You do not own any store items yet. <Link to="/shop">Browse the store</Link>.
                </p>
              ) : (
                <ul className="owned-list">
                  {items.map((item) => (
                    <li key={item.key}>
                      <span className="owned-icon">
                        <BadgeCheck size={16} aria-hidden="true" />
                      </span>
                      <span className="owned-main">
                        <strong>{item.name}</strong>
                        <span className="muted">Added {formatDate(item.granted_at)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="panel">
              <h2 className="panel-title">
                <Gift size={18} aria-hidden="true" /> Redeem a gift code
              </h2>
              <form className="inline-form" onSubmit={redeemCode} noValidate>
                <TextInput
                  id="gift-code"
                  label="Gift code"
                  placeholder="BMRP-XXXX-XXXX"
                  value={giftCode}
                  error={giftError}
                  onChange={(event) => {
                    setGiftCode(event.target.value.toUpperCase());
                    if (giftError) setGiftError('');
                  }}
                />
                <button type="submit" className="btn btn-secondary" disabled={redeeming}>
                  {redeeming ? <Spinner label="Redeeming…" small /> : 'Redeem'}
                </button>
              </form>
              <p className="fine-print small">Each code can be used once. Codes are case-insensitive.</p>
            </section>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <section className="panel">
          <div className="panel-head-row">
            <h2 className="panel-title">Order history</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void loadOrders()} disabled={ordersLoading}>
              <RefreshCw size={14} aria-hidden="true" /> Refresh
            </button>
          </div>
          {ordersLoading ? (
            <div className="skeleton-stack">
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line" />
            </div>
          ) : ordersError ? (
            <div className="notice notice-error" role="alert">
              <span>{ordersError}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void loadOrders()}>
                Try again
              </button>
            </div>
          ) : orders.length === 0 ? (
            <div className="empty-state empty-state-compact">
              <div className="empty-icon">
                <ReceiptText size={24} aria-hidden="true" />
              </div>
              <h3>No orders yet</h3>
              <p>When you place an order in the store, it will appear here with its live status.</p>
              <Link to="/shop" className="btn btn-primary">
                Browse the store
              </Link>
            </div>
          ) : (
            <ul className="order-list">
              {orders.map((order) => (
                <li key={order.code}>
                  <Link to={`/orders/${order.code}`} className="order-card">
                    <span className="order-card-main">
                      <strong>{order.code}</strong>
                      <span className="muted">
                        {formatDateTime(order.created_at)} ·{' '}
                        {order.items.map((item) => item.name).join(', ')}
                      </span>
                    </span>
                    <span className="pill-row">
                      <StatusPill tone={paymentStatusTone(order.payment_status)}>{order.payment_status}</StatusPill>
                      <StatusPill tone={orderStatusTone(order.order_status)}>{order.order_status}</StatusPill>
                    </span>
                    <span className="order-card-total">{formatMoney(order.total_cents)}</span>
                    <ArrowRight size={16} aria-hidden="true" className="order-card-arrow" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tab === 'feedback' && (
        <div className="account-grid">
          <section className="panel">
            <h2 className="panel-title">Send feedback</h2>
            <p className="muted panel-lead">
              Found a bug or have an idea? Tell us. Staff review every message and update its status.
            </p>
            <form className="form-stack" onSubmit={submitFeedback} noValidate>
              <SelectInput
                id="fb-type"
                label="Type"
                value={fbType}
                onChange={(event) => setFbType(event.target.value)}
              >
                <option value="suggestion">Suggestion</option>
                <option value="bug">Bug report</option>
                <option value="feedback">General feedback</option>
              </SelectInput>
              <TextArea
                id="fb-text"
                label="Message"
                rows={5}
                maxLength={1000}
                placeholder="Describe your idea or the issue you found…"
                value={fbText}
                error={fbError}
                hint={`${fbText.length}/1000 characters`}
                onChange={(event) => {
                  setFbText(event.target.value);
                  if (fbError) setFbError('');
                }}
              />
              <div>
                <button type="submit" className="btn btn-primary" disabled={fbSubmitting}>
                  {fbSubmitting ? <Spinner label="Sending…" small /> : 'Send feedback'}
                </button>
              </div>
            </form>
          </section>

          <section className="panel">
            <div className="panel-head-row">
              <h2 className="panel-title">Your feedback</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void loadSuggestions()} disabled={fbLoading}>
                <RefreshCw size={14} aria-hidden="true" /> Refresh
              </button>
            </div>
            {fbLoading ? (
              <div className="skeleton skeleton-line" />
            ) : suggestions.length === 0 ? (
              <p className="muted">You have not sent any feedback yet.</p>
            ) : (
              <ul className="feedback-list">
                {suggestions.map((item) => (
                  <li key={item.id} className="feedback-item">
                    <div className="feedback-meta">
                      <span className="type-chip">{item.type}</span>
                      <StatusPill tone={suggestionStatusTone(item.status)}>{item.status}</StatusPill>
                      <span className="muted">{formatDate(item.created_at)}</span>
                    </div>
                    <p>{item.text}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {tab === 'security' && (
        <div className="account-grid">
          <section className="panel">
            <h2 className="panel-title">
              <KeyRound size={18} aria-hidden="true" /> Change password
            </h2>
            <form className="form-stack" onSubmit={changePassword} noValidate>
              <TextInput
                id="pw-current"
                label="Current password"
                type="password"
                autoComplete="current-password"
                value={currentPw}
                error={pwErrors.current_password}
                onChange={(event) => {
                  setCurrentPw(event.target.value);
                  if (pwErrors.current_password) setPwErrors((prev) => ({ ...prev, current_password: '' }));
                }}
              />
              <TextInput
                id="pw-new"
                label="New password"
                type="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={newPw}
                error={pwErrors.new_password}
                onChange={(event) => {
                  setNewPw(event.target.value);
                  if (pwErrors.new_password) setPwErrors((prev) => ({ ...prev, new_password: '' }));
                }}
              />
              <TextInput
                id="pw-confirm"
                label="Confirm new password"
                type="password"
                autoComplete="new-password"
                value={confirmPw}
                error={pwErrors.confirm}
                onChange={(event) => {
                  setConfirmPw(event.target.value);
                  if (pwErrors.confirm) setPwErrors((prev) => ({ ...prev, confirm: '' }));
                }}
              />
              <div>
                <button type="submit" className="btn btn-primary" disabled={savingPw}>
                  {savingPw ? <Spinner label="Updating…" small /> : 'Update password'}
                </button>
              </div>
              <p className="fine-print small">Changing your password signs out all other sessions.</p>
            </form>
          </section>

          <section className="panel">
            <h2 className="panel-title">Session</h2>
            <dl className="detail-list">
              <div>
                <dt>Signed in as</dt>
                <dd>{user.username}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{user.email}</dd>
              </div>
              <div>
                <dt>Role</dt>
                <dd>{roleLabel(user.role)}</dd>
              </div>
            </dl>
            <div className="panel-spacer" />
            <button type="button" className="btn btn-danger" onClick={() => setLogoutOpen(true)}>
              <LogOut size={16} aria-hidden="true" /> Log out
            </button>
          </section>
        </div>
      )}

      <LogoutModal
        open={logoutOpen}
        username={user.username}
        busy={loggingOut}
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => void confirmLogout()}
      />
    </div>
  );
}

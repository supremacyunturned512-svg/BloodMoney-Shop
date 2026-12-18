import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  BadgeDollarSign,
  Crown,
  HandHeart,
  Package,
  RefreshCw,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import StatusPill from '../components/StatusPill';
import Spinner from '../components/Spinner';
import { ProductCard, ProductRow } from '../components/ProductCard';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { useProductActions } from '../hooks/useProductActions';
import { apiFetch, errorMessage } from '../lib/api';
import { formatDate, formatMoney, initials } from '../lib/format';
import type { Product, ShopOverview } from '../lib/types';

const TABS = [
  { key: 'ranks', label: 'Rank packages', icon: Crown },
  { key: 'upgrades', label: 'Upgrades', icon: TrendingUp },
  { key: 'vault', label: 'Vault upgrades', icon: Package },
  { key: 'donate', label: 'Donate', icon: HandHeart },
] as const;

type TabKey = (typeof TABS)[number]['key'];

const PRESETS = [5, 10, 25, 50, 100];
const MAX_DONATION = 100;

export default function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addDonation, openCart } = useCart();
  const toast = useToast();

  const tabParam = searchParams.get('tab');
  const tab: TabKey = TABS.some((t) => t.key === tabParam) ? (tabParam as TabKey) : 'ranks';

  const [products, setProducts] = useState<Product[]>([]);
  const [overview, setOverview] = useState<ShopOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [donation, setDonation] = useState('');
  const [donationError, setDonationError] = useState('');

  const { propsFor } = useProductActions(products);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [productData, overviewData] = await Promise.all([
        apiFetch<{ products: Product[] }>('/api/products'),
        apiFetch<ShopOverview>('/api/shop/overview'),
      ]);
      setProducts(productData.products);
      setOverview(overviewData);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const setTab = (next: TabKey) => {
    const params = new URLSearchParams(searchParams);
    if (next === 'ranks') params.delete('tab');
    else params.set('tab', next);
    setSearchParams(params, { replace: true });
  };

  const counts = useMemo(() => {
    const out: Record<string, number> = { ranks: 0, upgrades: 0, vault: 0 };
    for (const p of products) out[p.category] = (out[p.category] ?? 0) + 1;
    return out;
  }, [products]);

  const searching = query.trim().length > 0;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      // A search looks through the whole store, not only the open tab.
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.tagline.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q)
        );
      }
      return p.category === tab;
    });
  }, [products, tab, query]);

  const searchGroups = useMemo(() => {
    if (!searching) return [];
    const order: Array<Product['category']> = ['ranks', 'upgrades', 'vault'];
    return order
      .map((category) => ({
        category,
        label: category === 'ranks' ? 'Rank packages' : category === 'upgrades' ? 'Upgrades' : 'Vault upgrades',
        items: filtered.filter((p) => p.category === category),
      }))
      .filter((group) => group.items.length > 0);
  }, [filtered, searching]);

  const handleDonation = () => {
    const value = Number(donation);
    if (!Number.isFinite(value) || value < 1) {
      setDonationError('Enter at least $1.');
      return;
    }
    if (value > MAX_DONATION) {
      setDonationError(`The maximum online donation is $${MAX_DONATION}.`);
      return;
    }
    const cents = Math.round(value * 100);
    setDonationError('');
    const result = addDonation(cents);
    if (result === 'full') {
      toast.error('Your cart is full. Remove an item before adding another.');
      return;
    }
    setDonation('');
    openCart();
    toast.success(`${formatMoney(cents)} donation added to your cart.`);
  };

  const top = overview?.topSupporter ?? null;
  const recent = overview?.recentSupporters ?? [];

  return (
    <div className="container section">
      <PageHeader
        eyebrow="Store"
        title={
          <>
            Support the server. <span className="text-crimson">Look the part.</span>
          </>
        }
        lead="One-time packages and upgrades. After you place an order, staff confirm your payment with you on Discord — then everything is delivered to your account."
      />

      {!user && (
        <div className="notice notice-info shop-signin">
          <div>
            <strong>Sign in to buy.</strong> You need an account so we know where to deliver your items and which
            upgrades you already own.
          </div>
          <div className="notice-actions">
            <Link to="/login?next=%2Fshop" className="btn btn-primary btn-sm">
              Sign in
            </Link>
            <Link to="/register" className="btn btn-secondary btn-sm">
              Create account
            </Link>
          </div>
        </div>
      )}

      {error && (
        <div className="notice notice-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>
            <RefreshCw size={14} aria-hidden="true" /> Try again
          </button>
        </div>
      )}

      <div className="leaderboard-row">
        <div className="leaderboard-card leaderboard-top">
          <div className="leaderboard-label">
            <Crown size={15} aria-hidden="true" /> Top supporter
          </div>
          {top ? (
            <>
              <div className="leaderboard-user">
                <span className="avatar">{initials(top.username)}</span>
                <div>
                  <strong>{top.username}</strong>
                  <span className="muted">
                    {top.orders ?? 1} {top.orders === 1 ? 'order' : 'orders'}
                  </span>
                </div>
              </div>
              <div className="leaderboard-amount">{formatMoney(top.total_cents ?? 0)}</div>
            </>
          ) : (
            <p className="muted leaderboard-empty">No supporters yet. Be the first.</p>
          )}
        </div>
        <div className="leaderboard-card leaderboard-recent">
          <div className="leaderboard-label">
            <Sparkles size={15} aria-hidden="true" /> Recent supporters
          </div>
          {recent.length > 0 ? (
            <ul className="recent-list">
              {recent.map((entry, index) => (
                <li key={`${entry.username}-${entry.code ?? index}`}>
                  <span className="avatar avatar-xs">{initials(entry.username)}</span>
                  <span className="recent-name">{entry.username}</span>
                  <span className="recent-date">{formatDate(entry.date)}</span>
                  <span className="recent-amount">{formatMoney(entry.amount_cents ?? 0, false)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted leaderboard-empty">Completed purchases will appear here.</p>
          )}
        </div>
      </div>

      <div className="shop-toolbar">
        <div className="tabs" role="tablist" aria-label="Store categories">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key && !searching}
              className={`tab ${tab === key && !searching ? 'is-active' : ''}`}
              onClick={() => {
                setQuery('');
                setTab(key);
              }}
            >
              <Icon size={16} aria-hidden="true" />
              {label}
              {key !== 'donate' && <span className="tab-count">{counts[key] ?? 0}</span>}
            </button>
          ))}
        </div>
        {tab !== 'donate' && (
          <form
            className="search-box"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              void load();
            }}
          >
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search the whole store…"
              aria-label="Search products"
            />
            <button type="submit" className="btn btn-secondary btn-xs search-submit">
              Search
            </button>
          </form>
        )}
      </div>

      {tab !== 'donate' && (
        <div className="tab-panel" role="tabpanel">
          {loading ? (
            <div className="grid-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="skeleton skeleton-card" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-state empty-state-panel">
              <div className="empty-icon">
                <Search size={24} aria-hidden="true" />
              </div>
              <h3>No items match</h3>
              <p>
                {searching
                  ? 'Try a different search or clear it to see the whole store.'
                  : 'There are no items in this category right now.'}
              </p>
              {searching && (
                <button type="button" className="btn btn-secondary" onClick={() => setQuery('')}>
                  Clear search
                </button>
              )}
            </div>
          ) : searching ? (
            <div className="search-results">
              <p className="search-results-note">
                {filtered.length} {filtered.length === 1 ? 'result' : 'results'} for “{query.trim()}”
              </p>
              {searchGroups.map((group) => (
                <div key={group.category} className="search-group">
                  <h2 className="sub-title">{group.label}</h2>
                  {group.category === 'ranks' ? (
                    <div className="grid-4 product-grid">
                      {group.items.map((product) => (
                        <ProductCard key={product.id} {...propsFor(product)} />
                      ))}
                    </div>
                  ) : (
                    <div className="product-rows">
                      {group.items.map((product) => (
                        <ProductRow key={product.id} {...propsFor(product)} />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : tab === 'ranks' ? (
            <div className="grid-4 product-grid">
              {filtered.map((product) => (
                <ProductCard key={product.id} {...propsFor(product)} />
              ))}
            </div>
          ) : (
            <div className="product-rows">
              {filtered.map((product) => (
                <ProductRow key={product.id} {...propsFor(product)} />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'donate' && (
        <div className="tab-panel donate-layout" role="tabpanel">
          <div className="donate-card">
            <span className="icon-tile icon-tile-lg">
              <BadgeDollarSign size={24} aria-hidden="true" />
            </span>
            <h2>Support BloodMoney RP</h2>
            <p>
              Any amount helps keep the server running and funds new development. Donations do not include specific
              perks — they are a direct way to support the project.
            </p>
            <div className="donate-presets">
              {PRESETS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  className={`preset-chip ${donation === String(amount) ? 'is-active' : ''}`}
                  onClick={() => {
                    setDonation(String(amount));
                    setDonationError('');
                  }}
                >
                  ${amount}
                </button>
              ))}
            </div>
            <div className="donate-input-row">
              <span className="donate-currency">$</span>
              <input
                type="number"
                min={1}
                max={MAX_DONATION}
                step="1"
                inputMode="decimal"
                placeholder="Custom amount"
                className="input donate-input"
                value={donation}
                onChange={(event) => {
                  setDonation(event.target.value);
                  if (donationError) setDonationError('');
                }}
                aria-label="Donation amount in US dollars"
                aria-invalid={donationError ? true : undefined}
              />
            </div>
            {donationError && (
              <p className="field-error" role="alert">
                {donationError}
              </p>
            )}
            <button type="button" className="btn btn-primary btn-full" onClick={handleDonation}>
              Add donation to cart
            </button>
            <p className="donate-hint">Minimum $1 · Maximum ${MAX_DONATION} · One-time</p>
          </div>
          <div className="donate-side">
            <h3>Where your money goes</h3>
            <ul className="check-list">
              <li>Server hosting and uptime</li>
              <li>Custom plugin development</li>
              <li>Events and community rewards</li>
              <li>Ongoing maintenance and updates</li>
            </ul>
            <div className="notice notice-neutral">
              Want a specific perk instead? Ranks, upgrades, and vault tiers are in the other tabs.
            </div>
            {!user && (
              <button type="button" className="btn btn-secondary btn-full" onClick={() => navigate('/login?next=%2Fshop%3Ftab%3Ddonate')}>
                Sign in to donate
              </button>
            )}
          </div>
        </div>
      )}

      {loading && !overview && (
        <div className="section-foot-note">
          <Spinner label="Loading the store…" small />
        </div>
      )}

      {user && overview && (
        <div className="section-foot-note">
          <StatusPill tone="neutral" dot={false}>
            Signed in as {user.username}
          </StatusPill>
        </div>
      )}
    </div>
  );
}

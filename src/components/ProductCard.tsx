import { Check, Crown, Gem, Lock, Package, Sparkles, Star } from 'lucide-react';
import type { Product } from '../lib/types';
import { categoryLabel, formatMoney } from '../lib/format';

interface ProductProps {
  product: Product;
  owned: boolean;
  locked: boolean;
  requiredName: string | null;
  signedIn: boolean;
  onAdd: (product: Product) => void;
  onRequireLogin: () => void;
}

function productIcon(product: Product) {
  switch (product.id) {
    case 'vip':
      return Star;
    case 'vip-plus':
      return Sparkles;
    case 'mvp':
      return Gem;
    case 'mvp-plus':
      return Crown;
    default:
      return product.category === 'vault' ? Package : Sparkles;
  }
}

function accentFor(product: Product): string {
  switch (product.id) {
    case 'vip':
      return 'silver';
    case 'vip-plus':
      return 'teal';
    case 'mvp':
      return 'violet';
    case 'mvp-plus':
      return 'gold';
    case 'vault-30':
      return 'gold';
    default:
      return product.category === 'vault' ? 'blue' : 'crimson';
  }
}

function ActionButton({
  product,
  owned,
  locked,
  requiredName,
  signedIn,
  onAdd,
  onRequireLogin,
  small = false,
}: ProductProps & { small?: boolean }) {
  if (owned) {
    return (
      <button type="button" className={`btn btn-secondary ${small ? 'btn-sm' : ''}`} disabled>
        <Check size={16} aria-hidden="true" /> Owned
      </button>
    );
  }
  if (!signedIn) {
    return (
      <button type="button" className={`btn btn-primary ${small ? 'btn-sm' : ''}`} onClick={onRequireLogin}>
        Sign in to buy
      </button>
    );
  }
  if (locked) {
    return (
      <div className="product-locked">
        <button type="button" className={`btn btn-secondary ${small ? 'btn-sm' : ''}`} disabled>
          <Lock size={15} aria-hidden="true" /> Locked
        </button>
        {requiredName && <span className="product-locked-note">Requires {requiredName}</span>}
      </div>
    );
  }
  return (
    <button
      type="button"
      className={`btn btn-primary ${small ? 'btn-sm' : ''}`}
      onClick={() => onAdd(product)}
      aria-label={`Add ${product.name} to cart`}
    >
      Add to cart
    </button>
  );
}

export function ProductCard(props: ProductProps) {
  const { product } = props;
  const Icon = productIcon(product);
  const accent = accentFor(product);
  return (
    <article className={`product-card accent-${accent} ${product.badge ? 'is-featured' : ''}`}>
      <div className="product-card-top">
        <span className={`product-icon accent-bg-${accent}`}>
          <Icon size={20} aria-hidden="true" />
        </span>
        {product.badge ? <span className="product-badge">{product.badge}</span> : <span className="product-kicker">{categoryLabel(product.category)}</span>}
      </div>
      <div className="product-head">
        <h3>{product.name}</h3>
        <p className="product-tagline">{product.tagline}</p>
      </div>
      <div className="product-price">
        <span className="price">{formatMoney(product.price_cents, product.price_cents % 100 !== 0)}</span>
        <span className="price-note">/ one-time</span>
      </div>
      <p className="product-desc">{product.description}</p>
      <ul className="product-list">
        {product.highlights.map((item) => (
          <li key={item}>
            <Check size={15} aria-hidden="true" /> {item}
          </li>
        ))}
      </ul>
      <div className="product-foot">
        <ActionButton {...props} />
      </div>
    </article>
  );
}

export function ProductRow(props: ProductProps) {
  const { product } = props;
  const Icon = productIcon(product);
  const accent = accentFor(product);
  return (
    <article className={`product-row accent-${accent}`}>
      <span className={`product-icon accent-bg-${accent}`}>
        <Icon size={19} aria-hidden="true" />
      </span>
      <div className="product-row-main">
        <div className="product-row-title">
          <h3>{product.name}</h3>
          {product.badge && <span className="product-badge">{product.badge}</span>}
        </div>
        <p>{product.description}</p>
        <ul className="product-row-highlights">
          {product.highlights.slice(0, 3).map((item) => (
            <li key={item}>
              <Check size={14} aria-hidden="true" /> {item}
            </li>
          ))}
        </ul>
      </div>
      <div className="product-row-side">
        <div className="product-price">
          <span className="price">{formatMoney(product.price_cents)}</span>
          <span className="price-note">/ one-time</span>
        </div>
        <ActionButton {...props} small />
      </div>
    </article>
  );
}

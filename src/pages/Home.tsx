import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Coins,
  ExternalLink,
  Map,
  Megaphone,
  Scale,
  ShieldCheck,
  Swords,
  Users,
  Wrench,
} from 'lucide-react';
import Reveal from '../components/Reveal';
import { ProductCard } from '../components/ProductCard';
import { useSite } from '../context/SiteContext';
import { useProductActions } from '../hooks/useProductActions';
import { usePrefersReducedMotion } from '../hooks/useReveal';
import { apiFetch } from '../lib/api';
import { countVisit } from '../lib/visits';
import type { Product, ShopOverview } from '../lib/types';

function CountUp({ value, duration = 900 }: { value: number; duration?: number }) {
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);
  const started = useRef(false);
  const ref = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduced || typeof IntersectionObserver === 'undefined') {
      setShown(value);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting) || started.current) return;
        started.current = true;
        const start = performance.now();
        const tick = (now: number) => {
          const progress = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - progress, 3);
          setShown(Math.round(value * eased));
          if (progress < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        observer.disconnect();
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [value, duration, reduced]);

  return (
    <span ref={ref}>{shown.toLocaleString('en-US')}</span>
  );
}

const VALUES = [
  {
    icon: ShieldCheck,
    title: 'Built from experience',
    text: 'Our leadership has worked on recognised Unturned servers. We know what works and what destroys a community.',
  },
  {
    icon: Users,
    title: 'Community first',
    text: 'Every decision runs through one question: does this make the player experience better?',
  },
  {
    icon: Wrench,
    title: 'Custom everything',
    text: 'A lot of custom items.',
  },
  {
    icon: Scale,
    title: 'Fair staff. Always.',
    text: 'Our staff culture is built on accountability, transparency, and player trust.',
  },
];

const BUILDING = [
  { icon: Map, title: 'Open world RP', text: 'Full map immersion with faction territory, economy zones, and dynamic events.' },
  { icon: Coins, title: 'Custom economy', text: 'Trade, loot, hustle. A player-driven market where every transaction matters.' },
  { icon: Swords, title: 'Faction wars', text: 'Form or join factions, claim turf, wage war, and build your empire.' },
  { icon: Scale, title: 'Law & order', text: 'Police and criminal factions with real consequences.' },
  { icon: Wrench, title: 'Original plugins', text: 'Developed in-house. Every system made specifically for BMRP.' },
  { icon: Megaphone, title: 'Active staff', text: "A team that's actually online, responsive, and genuinely cares." },
];

export default function Home() {
  const { config } = useSite();
  const [products, setProducts] = useState<Product[]>([]);
  const [overview, setOverview] = useState<ShopOverview | null>(null);
  const { propsFor } = useProductActions(products);

  useEffect(() => {
    let cancelled = false;
    // Count this visit and wait for it, so the first view already shows the new total.
    const visit = countVisit();
    Promise.all([
      apiFetch<{ products: Product[] }>('/api/products'),
      apiFetch<ShopOverview>('/api/shop/overview'),
      visit,
    ])
      .then(([productData, overviewData, visited]) => {
        if (cancelled) return;
        if (visited !== null && visited > overviewData.stats.visitors) {
          overviewData.stats.visitors = visited;
        }
        setProducts(productData.products);
        setOverview(overviewData);
      })
      .catch(() => {
        // Home page still renders without live stats.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const featured = ['vip', 'vip-plus', 'mvp-plus']
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => !!p);

  return (
    <>
      <section className="hero">
        <div className="hero-bg" style={{ backgroundImage: 'url(/images/hero.jpg)' }} aria-hidden="true" />
        <div className="hero-overlay" aria-hidden="true" />
        <div className="container hero-inner">
          <div className="hero-content">
            <p className="eyebrow hero-eyebrow">
              <span className="status-dot" aria-hidden="true" /> Unturned roleplay · {config.status}
            </p>
            <h1>
              Survive. Grind.
              <br />
              <span className="text-crimson">Dominate.</span>
            </h1>
            <p className="hero-lead">
              BloodMoney RP is a community-first Unturned roleplay server built by people who have seen what breaks
              communities — and decided to do it right.
            </p>
            <div className="hero-actions">
              <Link to="/shop" className="btn btn-primary btn-lg">
                Visit the store <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <a href={config.discordUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-lg">
                Join the Discord <ExternalLink size={16} aria-hidden="true" />
              </a>
            </div>
            <div className="hero-meta">
              <span className="hero-chip">Game: Unturned</span>
              <span className="hero-chip">Launch target: {config.launchDate}</span>
              <span className="hero-chip">Server: {config.serverIp}:{config.serverPort}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="stats-band" aria-label="Community numbers">
        <div className="container stats-grid">
          <div className="stat">
            <span className="stat-value">
              <CountUp value={overview?.stats.visitors ?? 0} />
            </span>
            <span className="stat-label">Website visits</span>
          </div>
          <div className="stat">
            <span className="stat-value">
              <CountUp value={overview?.stats.members ?? 0} />
            </span>
            <span className="stat-label">Registered players</span>
          </div>
          <div className="stat">
            <span className="stat-value">Unturned</span>
            <span className="stat-label">Game platform</span>
          </div>
          <div className="stat">
            <span className="stat-value">{config.launchDate}</span>
            <span className="stat-label">Launch target</span>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head split-head">
            <div>
              <p className="eyebrow">Why BloodMoney</p>
              <h2>
                We&apos;ve seen what doesn&apos;t work.
                <br />
                Now we&apos;re fixing it.
              </h2>
            </div>
            <p className="section-lead">
              BloodMoney RP was built by people with real experience — and real frustration. We&apos;ve seen bad
              management, admin abuse, and communities that never came first. We&apos;re doing it differently.
            </p>
          </div>
          <div className="grid-4">
            {VALUES.map((item, index) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delay={index * 60}>
                  <article className="info-card">
                    <span className="icon-tile">
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section section-alt">
        <div className="container">
          <div className="section-head">
            <p className="eyebrow">The store</p>
            <h2>Support the server. Get real perks.</h2>
            <p className="section-lead">
              Rank packages, upgrade paths that only charge the difference, and vault tiers. No pay-to-win — just
              cosmetics, convenience, and gratitude.
            </p>
          </div>
          {featured.length > 0 ? (
            <div className="grid-3 featured-grid">
              {featured.map((product, index) => (
                <Reveal key={product.id} delay={index * 70}>
                  <ProductCard {...propsFor(product)} />
                </Reveal>
              ))}
            </div>
          ) : (
            <div className="grid-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="skeleton skeleton-card" />
              ))}
            </div>
          )}
          <div className="center-action">
            <Link to="/shop" className="btn btn-secondary">
              Open the full store <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <p className="eyebrow">What we&apos;re building</p>
            <h2>Features at launch and beyond</h2>
          </div>
          <div className="grid-2 feature-grid">
            {BUILDING.map((item, index) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delay={(index % 3) * 60}>
                  <article className="feature-row">
                    <span className="icon-tile">
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <div>
                      <h3>{item.title}</h3>
                      <p>{item.text}</p>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section section-alt">
        <div className="container">
          <div className="cta-panel">
            <div>
              <p className="eyebrow">Ready to jump in?</p>
              <h2>Be part of something different.</h2>
              <p>Join the Discord, read the rules, and help shape BloodMoney RP before launch.</p>
            </div>
            <div className="cta-actions">
              <a href={config.discordUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-lg">
                Join our Discord <ExternalLink size={16} aria-hidden="true" />
              </a>
              <Link to="/getting-started" className="btn btn-secondary btn-lg">
                Getting started
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import Logo from './Logo';
import { useSite } from '../context/SiteContext';

export default function Footer() {
  const { config } = useSite();
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Link to="/" className="brand" aria-label="BloodMoney RP home">
            <Logo />
          </Link>
          <p className="footer-blurb">
            A fair, community-first Unturned roleplay server built from experience. Survive. Grind. Dominate.
          </p>
          <a className="btn btn-secondary btn-sm" href={config.discordUrl} target="_blank" rel="noopener noreferrer">
            Join the Discord <ExternalLink size={14} aria-hidden="true" />
          </a>
        </div>
        <div className="footer-col">
          <h3>Explore</h3>
          <Link to="/">Home</Link>
          <Link to="/about">About</Link>
          <Link to="/staff">Staff</Link>
        </div>
        <div className="footer-col">
          <h3>Play</h3>
          <Link to="/getting-started">Getting started</Link>
          <Link to="/rules">Server rules</Link>
          <Link to="/account">Your account</Link>
        </div>
        <div className="footer-col">
          <h3>Store</h3>
          <Link to="/shop">Ranks &amp; upgrades</Link>
          <Link to="/shop?tab=vault">Vault upgrades</Link>
          <Link to="/shop?tab=donate">Donate</Link>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} BloodMoney RP. All rights reserved.</span>
        <span className="footer-status">
          <span className="status-dot" aria-hidden="true" /> {config.status}
        </span>
      </div>
    </footer>
  );
}

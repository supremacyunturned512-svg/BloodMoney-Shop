import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="container section">
      <div className="empty-state empty-state-panel not-found">
        <p className="eyebrow">404</p>
        <h1>This page went dark</h1>
        <p>The page you are looking for does not exist, or it moved.</p>
        <div className="empty-actions">
          <Link to="/" className="btn btn-primary">
            <Compass size={16} aria-hidden="true" /> Back to home
          </Link>
          <Link to="/shop" className="btn btn-secondary">
            Visit the store
          </Link>
        </div>
      </div>
    </div>
  );
}

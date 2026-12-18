import { LoaderCircle } from 'lucide-react';

export default function Spinner({ label = 'Loading…', small = false }: { label?: string; small?: boolean }) {
  return (
    <span className={`spinner-wrap ${small ? 'spinner-small' : ''}`} role="status" aria-live="polite">
      <LoaderCircle className="spin" size={small ? 16 : 22} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function PageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="page-loader">
      <Spinner label={label} />
    </div>
  );
}

import type { ReactNode } from 'react';
import type { PillTone } from '../lib/format';

export default function StatusPill({
  tone = 'neutral',
  children,
  dot = true,
}: {
  tone?: PillTone;
  children: ReactNode;
  dot?: boolean;
}) {
  return (
    <span className={`pill pill-${tone}`}>
      {dot && <span className="pill-dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

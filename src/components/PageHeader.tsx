import type { ReactNode } from 'react';

export default function PageHeader({
  eyebrow,
  title,
  lead,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="page-header">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {lead && <p className="page-lead">{lead}</p>}
      {children && <div className="page-header-extra">{children}</div>}
    </header>
  );
}

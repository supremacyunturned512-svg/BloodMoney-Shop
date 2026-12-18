export function formatMoney(cents: number, withCents = true): string {
  const value = (Number(cents) || 0) / 100;
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: withCents ? 2 : 0,
    maximumFractionDigits: withCents ? 2 : 0,
  });
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const ROLE_LABELS: Record<number, string> = {
  0: 'Player',
  1: 'Admin',
  2: 'Head Admin',
  8: 'Owner',
  9: 'Co-Owner',
};

export const ROLE_OPTIONS = [0, 1, 2, 8, 9];

export function roleLabel(role: number | undefined): string {
  return ROLE_LABELS[role ?? 0] ?? 'Player';
}

export type PillTone = 'neutral' | 'gold' | 'blue' | 'green' | 'crimson' | 'violet';

export function orderStatusTone(status: string): PillTone {
  switch (status) {
    case 'Completed':
      return 'green';
    case 'Processing':
      return 'blue';
    case 'Pending':
      return 'gold';
    case 'Failed':
    case 'Refunded':
      return 'crimson';
    default:
      return 'neutral';
  }
}

export function paymentStatusTone(status: string): PillTone {
  switch (status) {
    case 'Paid':
      return 'green';
    case 'Awaiting Payment':
      return 'gold';
    case 'Refunded':
      return 'crimson';
    default:
      return 'neutral';
  }
}

export function deliveryStatusTone(status: string): PillTone {
  switch (status) {
    case 'Delivered':
      return 'green';
    case 'Queued':
      return 'blue';
    case 'Manual Required':
      return 'gold';
    case 'Failed':
      return 'crimson';
    default:
      return 'neutral';
  }
}

export function suggestionStatusTone(status: string): PillTone {
  switch (status) {
    case 'Done':
      return 'green';
    case 'Planned':
      return 'blue';
    case 'Pending':
      return 'gold';
    case 'Dismissed':
      return 'neutral';
    default:
      return 'neutral';
  }
}

export function initials(name: string): string {
  const clean = name.replace(/[^A-Za-z0-9 ]/g, ' ').trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function categoryLabel(category: string): string {
  switch (category) {
    case 'ranks':
      return 'Rank package';
    case 'upgrades':
      return 'Upgrade';
    case 'vault':
      return 'Vault upgrade';
    default:
      return category;
  }
}

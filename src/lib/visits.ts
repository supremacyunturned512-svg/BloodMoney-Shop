import { apiFetch } from './api';

let visitPromise: Promise<number | null> | null = null;

/**
 * Count one visit per browser tab session. Returns the new visitor total,
 * or null when this tab session was already counted.
 */
export function countVisit(): Promise<number | null> {
  if (visitPromise) return visitPromise;
  try {
    if (sessionStorage.getItem('bmrp_visited') === '1') {
      visitPromise = Promise.resolve(null);
      return visitPromise;
    }
    sessionStorage.setItem('bmrp_visited', '1');
  } catch {
    // Storage blocked: still count the visit once per page load.
  }
  visitPromise = apiFetch<{ visitors: number }>('/api/visit', { method: 'POST' })
    .then((data) => (typeof data.visitors === 'number' ? data.visitors : null))
    .catch(() => null);
  return visitPromise;
}

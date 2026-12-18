export const ROLES = {
  PLAYER: 0,
  ADMIN: 1,
  HEAD_ADMIN: 2,
  OWNER: 8,
  CO_OWNER: 9,
} as const;

export const ROLE_LABELS: Record<number, string> = {
  0: 'Player',
  1: 'Admin',
  2: 'Head Admin',
  8: 'Owner',
  9: 'Co-Owner',
};

export const ALLOWED_ROLES = [0, 1, 2, 8, 9];

export const STAFF_MIN_ROLE = ROLES.HEAD_ADMIN;
// The Owner (8) and Co-Owner (9) have the same full admin permissions.
export const SUPER_ADMIN_ROLE = ROLES.OWNER;

export const SUGGESTION_TYPES = ['suggestion', 'bug', 'feedback'] as const;
export const SUGGESTION_STATUSES = ['Pending', 'Planned', 'Done', 'Dismissed'] as const;

export const MAX_CART_LINES = 20;
export const DONATION_MIN_CENTS = 100;
export const DONATION_MAX_CENTS = 10000;
export const MAX_PRODUCT_PRICE_CENTS = 100000;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;

// Words that may not appear in a username or in-game name (case/separator insensitive).
const BLOCKED_NAME_WORDS = [
  'fuck', 'fucking', 'fucked', 'fucker', 'motherfucker',
  'shit', 'shitty', 'bullshit',
  'bitch', 'bitches',
  'asshole', 'assholes',
  'dick', 'dicks', 'dickhead',
  'cunt', 'cunts',
  'piss', 'pissed',
  'bastard', 'bastards',
  'whore', 'whores', 'slut', 'sluts',
  'retard', 'retarded', 'retards',
  'fag', 'faggot', 'faggots', 'fags',
  'nigger', 'niggers', 'nigga', 'niggas',
  'chink', 'chinks',
  'spic', 'spics',
  'kike', 'kikes',
  'tranny', 'trannies',
  'coon', 'coons',
  'gook', 'gooks',
  'wetback', 'wetbacks',
  'beaner', 'beaners',
  'dyke', 'dykes',
  'cripple', 'crippled',
  'rape', 'rapist', 'rapists',
  'nazi', 'nazis',
  'hitler',
  'porn', 'porno', 'xxx',
  'sex',
];

function normalizeNameForFilter(value: string): string {
  // Lowercase, apply common leet substitutions, then drop every non-alphanumeric
  // character so spaced/underscored/leet variants collapse to one token.
  const leet = value
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's');
  return leet.replace(/[^a-z0-9]/g, '');
}

export function containsBlockedName(value: string): boolean {
  const normalized = normalizeNameForFilter(value);
  if (!normalized) return false;
  return BLOCKED_NAME_WORDS.some((word) => normalized.includes(word));
}
export const STEAM64_RE = /^7656119\d{10}$/;

export interface FieldErrors {
  [field: string]: string;
}

export function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function validateEmail(email: string): string | null {
  if (!email) return 'Email is required.';
  if (email.length > 254 || !EMAIL_RE.test(email)) return 'Enter a valid email address.';
  return null;
}

export function validateUsername(username: string): string | null {
  if (!username) return 'Username is required.';
  if (!USERNAME_RE.test(username)) return 'Use 3–20 letters, numbers, or underscores.';
  if (containsBlockedName(username)) return 'That username is not allowed.';
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Password is required.';
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (password.length > 128) return 'Password must be 128 characters or fewer.';
  return null;
}

export function validateIngameName(name: string): string | null {
  if (name.length > 32) return 'In-game name must be 32 characters or fewer.';
  if (name && containsBlockedName(name)) return 'That in-game name is not allowed.';
  return null;
}

export function validateSteam64(value: string): string | null {
  if (value && !STEAM64_RE.test(value)) return 'Use a 17-digit Steam64 ID that starts with 7656119.';
  return null;
}

export function validateNotes(value: string): string | null {
  if (value.length > 500) return 'Notes must be 500 characters or fewer.';
  return null;
}

export function validateFeedbackText(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length < 5) return 'Please write at least 5 characters.';
  if (trimmed.length > 1000) return 'Please keep feedback under 1000 characters.';
  return null;
}

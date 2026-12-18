export const STEAM64_RE = /^7656119\d{10}$/;
const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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

export function steamError(value: string, required = false): string {
  const trimmed = value.trim();
  if (!trimmed) return required ? 'Steam64 ID is required for a gift.' : '';
  if (!STEAM64_RE.test(trimmed)) return 'Use a 17-digit Steam64 ID that starts with 7656119.';
  return '';
}

export function emailError(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return 'Email is required.';
  if (!EMAIL_RE.test(trimmed)) return 'Enter a valid email address.';
  return '';
}

export function usernameError(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return 'Username is required.';
  if (!USERNAME_RE.test(trimmed)) return 'Use 3–20 letters, numbers, or underscores.';
  if (containsBlockedName(trimmed)) return 'That username is not allowed.';
  return '';
}

export function passwordError(value: string): string {
  if (!value) return 'Password is required.';
  if (value.length < 8) return 'Password must be at least 8 characters.';
  if (value.length > 128) return 'Password must be 128 characters or fewer.';
  return '';
}

export function ingameNameError(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length > 32) return 'In-game name must be 32 characters or fewer.';
  if (trimmed && containsBlockedName(trimmed)) return 'That in-game name is not allowed.';
  return '';
}

import path from 'node:path';
import fs from 'node:fs';

export interface AppConfig {
  port: number;
  nodeEnv: string;
  dbPath: string;
  cookieSecure: boolean;
  seed: {
    ownerEmail: string;
    ownerPassword: string;
    ownerUsername: string;
    ownerIngame: string;
    coOwnerEmail: string;
    coOwnerPassword: string;
    coOwnerUsername: string;
    coOwnerIngame: string;
    playerEmail: string;
    playerPassword: string;
  };
}

export function loadEnvFile(rootDir: string): void {
  const envPath = path.join(rootDir, '.env');
  if (!fs.existsSync(envPath)) return;
  const loader = (process as unknown as { loadEnvFile?: (p: string) => void }).loadEnvFile;
  if (typeof loader === 'function') {
    try {
      loader.call(process, envPath);
    } catch {
      // Ignore malformed .env files; explicit environment variables still apply.
    }
  }
}

function email(value: string | undefined, fallback: string): string {
  return (value || fallback).trim().toLowerCase();
}

export function loadConfig(rootDir: string): AppConfig {
  const env = process.env;
  const rawDb = env.DB_PATH || 'data/bloodmoney.db';
  const dbPath = rawDb === ':memory:' ? rawDb : path.resolve(rootDir, rawDb);
  return {
    port: Number(env.PORT) || 8787,
    nodeEnv: env.NODE_ENV || 'development',
    dbPath,
    cookieSecure: env.COOKIE_SECURE === '1',
    seed: {
      ownerEmail: email(env.SEED_OWNER_EMAIL, 'blood@bloodmoney.local'),
      ownerPassword: env.SEED_OWNER_PASSWORD || 'BloodPass123!',
      ownerUsername: env.SEED_OWNER_USERNAME || 'blood',
      ownerIngame: env.SEED_OWNER_INGAME || 'Blood',
      coOwnerEmail: email(env.SEED_COOWNER_EMAIL, 'opz_winston@bloodmoney.local'),
      coOwnerPassword: env.SEED_COOWNER_PASSWORD || 'OpzWinstonPass123!',
      coOwnerUsername: env.SEED_COOWNER_USERNAME || 'opz_winston',
      coOwnerIngame: env.SEED_COOWNER_INGAME || 'Opz_Winston',
      playerEmail: email(env.SEED_PLAYER_EMAIL, 'player@bloodmoney.local'),
      playerPassword: env.SEED_PLAYER_PASSWORD || 'PlayerPass123!',
    },
  };
}

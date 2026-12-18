import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { loadConfig, loadEnvFile } from './config.js';
import { openDb } from './db.js';
import { pruneExpiredSessions } from './security.js';
import { seedDatabase } from './seed.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
loadEnvFile(rootDir);
const config = loadConfig(rootDir);

const db = openDb(config.dbPath);
seedDatabase(db, config);
pruneExpiredSessions(db);

const publicConfig = {
  discordUrl: process.env.VITE_DISCORD_URL || 'https://discord.gg/A6a7XcfP9P',
  serverIp: process.env.VITE_SERVER_IP || '0.0.0.0',
  serverPort: process.env.VITE_SERVER_PORT || '00000',
  launchDate: process.env.VITE_LAUNCH_DATE || 'To be announced',
  status: 'In development',
};

const app = createApp({
  db,
  config,
  publicConfig,
  distDir: path.join(rootDir, 'dist'),
});

const server = app.listen(config.port, '127.0.0.1', () => {
  console.log(`[server] BloodMoney API listening on http://127.0.0.1:${config.port} (${config.nodeEnv})`);
});

function shutdown() {
  server.close(() => {
    try {
      db.close();
    } catch {
      // ignore
    }
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

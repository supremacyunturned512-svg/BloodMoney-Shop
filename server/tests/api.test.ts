import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, test } from 'node:test';
import { createApp } from '../app.js';
import type { AppConfig } from '../config.js';
import { openDb, type Db } from '../db.js';
import { seedDatabase } from '../seed.js';

const config: AppConfig = {
  port: 0,
  nodeEnv: 'test',
  dbPath: ':memory:',
  cookieSecure: false,
  seed: {
    ownerEmail: 'blood@bloodmoney.local',
    ownerPassword: 'BloodPass123!',
    ownerUsername: 'blood',
    ownerIngame: 'Blood',
    coOwnerEmail: 'opz_winston@bloodmoney.local',
    coOwnerPassword: 'OpzWinstonPass123!',
    coOwnerUsername: 'opz_winston',
    coOwnerIngame: 'Opz_Winston',
    playerEmail: 'player@bloodmoney.local',
    playerPassword: 'PlayerPass123!',
  },
};

const publicConfig = {
  discordUrl: 'https://discord.gg/A6a7XcfP9P',
  serverIp: '0.0.0.0',
  serverPort: '00000',
  launchDate: 'To be announced',
  status: 'In development',
};

let db: Db;
let server: http.Server;
let baseUrl = '';
let userSeq = 0;

before(async () => {
  db = openDb(':memory:');
  seedDatabase(db, config);
  const app = createApp({ db, config, publicConfig });
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Server did not bind');
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  db.close();
});

interface ApiResponse<T = any> {
  status: number;
  data: T;
  headers: Headers;
}

function createClient() {
  let cookie = '';
  async function request<T = any>(method: string, path: string, body?: unknown): Promise<ApiResponse<T>> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (cookie) headers.cookie = cookie;
    const res = await fetch(baseUrl + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const setCookies = res.headers.getSetCookie();
    for (const sc of setCookies) {
      const pair = sc.split(';')[0];
      if (pair.startsWith('bmrp_session=')) cookie = pair;
    }
    const text = await res.text();
    let data: any = text;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      // keep text
    }
    return { status: res.status, data, headers: res.headers };
  }
  return {
    get: <T = any>(path: string) => request<T>('GET', path),
    post: <T = any>(path: string, body?: unknown) => request<T>('POST', path, body),
    patch: <T = any>(path: string, body?: unknown) => request<T>('PATCH', path, body),
    del: <T = any>(path: string) => request<T>('DELETE', path),
    get cookie() {
      return cookie;
    },
    set cookie(value: string) {
      cookie = value;
    },
  };
}

type Client = ReturnType<typeof createClient>;

async function login(email: string, password: string): Promise<Client> {
  const client = createClient();
  const res = await client.post('/api/auth/login', { email, password });
  assert.equal(res.status, 200, `login failed for ${email}: ${JSON.stringify(res.data)}`);
  return client;
}

async function register(prefix = 'user'): Promise<{ client: Client; user: any; email: string; password: string }> {
  userSeq += 1;
  const client = createClient();
  const email = `${prefix}${userSeq}@test.local`;
  const username = `${prefix}_${userSeq}`;
  const password = 'TestPass123!';
  const res = await client.post('/api/auth/register', { email, username, password, ingame_name: 'Test Player' });
  assert.equal(res.status, 201, `register failed: ${JSON.stringify(res.data)}`);
  return { client, user: res.data.user, email, password };
}

async function placeOrder(client: Client, items: unknown[], extra: Record<string, unknown> = {}) {
  return client.post('/api/orders', { items, ...extra });
}

// ---------------------------------------------------------------------------

test('health, public config and seeded catalog', async () => {
  const client = createClient();
  const health = await client.get('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);

  const cfg = await client.get('/api/config');
  assert.equal(cfg.status, 200);
  assert.equal(cfg.data.discordUrl, 'https://discord.gg/A6a7XcfP9P');

  const products = await client.get('/api/products');
  assert.equal(products.status, 200);
  assert.equal(products.data.products.length, 11);
  const byId = Object.fromEntries(products.data.products.map((p: any) => [p.id, p]));
  assert.equal(byId.vip.price_cents, 500);
  assert.equal(byId['vip-plus'].price_cents, 1000);
  assert.equal(byId.mvp.price_cents, 1500);
  assert.equal(byId.mvp.requires_key, null);
  assert.equal(byId['mvp-plus'].price_cents, 2000);
  assert.equal(byId['mvp-plus'].requires_key, null);
  assert.equal(byId['upg-vip-vipp'].category, 'upgrades');
  assert.equal(byId['vault-30'].price_cents, 2500);
  assert.equal(byId['vault-30'].requires_key, null);
  assert.ok(products.data.products.every((p: any) => p.requires_key === null), 'no shop item is locked');
  assert.ok(Array.isArray(byId.vip.highlights) && byId.vip.highlights.length === 5);
  assert.ok(products.data.products.every((p: any) => typeof p.price_cents === 'number' && p.price_cents > 0));
  assert.ok(products.data.products.every((p: any) => p.requires_key !== undefined));
});

test('fresh shop starts at zero: no supporters, zero visits, visits and accounts increment for real', async () => {
  const client = createClient();
  const overview = await client.get('/api/shop/overview');
  assert.equal(overview.status, 200);
  assert.equal(overview.data.topSupporter, null);
  assert.deepEqual(overview.data.recentSupporters, []);
  assert.equal(overview.data.stats.visitors, 0);
  assert.equal(overview.data.stats.members, 3);

  const visit = await client.post('/api/visit');
  assert.equal(visit.status, 200);
  assert.equal(visit.data.visitors, 1);
  const again = await client.post('/api/visit');
  assert.equal(again.data.visitors, 2);

  // A new account raises the registered-player count.
  const before = (await client.get('/api/shop/overview')).data.stats.members;
  const res = await createClient().post('/api/auth/register', {
    email: 'counter@test.local',
    username: 'counter_user',
    password: 'TestPass123!',
  });
  assert.equal(res.status, 201);
  const after = (await client.get('/api/shop/overview')).data.stats.members;
  assert.equal(after, before + 1);
});

test('registration validation, duplicate checks, session and logout', async () => {
  const client = createClient();
  const bad = await client.post('/api/auth/register', { email: 'nope', username: 'a', password: '123' });
  assert.equal(bad.status, 400);
  assert.ok(bad.data.fields.email);
  assert.ok(bad.data.fields.username);
  assert.ok(bad.data.fields.password);

  const ok = await client.post('/api/auth/register', {
    email: 'Tester.One@Example.com',
    username: 'Tester_One',
    password: 'TestPass123!',
    ingame_name: 'Tester',
  });
  assert.equal(ok.status, 201);
  assert.equal(ok.data.user.email, 'tester.one@example.com');
  assert.equal(ok.data.user.role, 0);
  assert.ok(client.cookie.startsWith('bmrp_session='));

  const me = await client.get('/api/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.data.user.username, 'Tester_One');
  assert.deepEqual(me.data.owned_items, []);

  const dupEmail = await createClient().post('/api/auth/register', {
    email: 'tester.one@example.com',
    username: 'Other_Name',
    password: 'TestPass123!',
  });
  assert.equal(dupEmail.status, 409);
  assert.ok(dupEmail.data.fields.email);

  const dupUsername = await createClient().post('/api/auth/register', {
    email: 'other@example.com',
    username: 'tester_one',
    password: 'TestPass123!',
  });
  assert.equal(dupUsername.status, 409);
  assert.ok(dupUsername.data.fields.username);

  const out = await client.post('/api/auth/logout');
  assert.equal(out.status, 200);
  const afterLogout = await client.get('/api/auth/me');
  assert.equal(afterLogout.status, 401);
});

test('login errors do not reveal whether the email exists', async () => {
  const unknown = await createClient().post('/api/auth/login', {
    email: 'nobody@example.com',
    password: 'wrong-password',
  });
  const wrong = await createClient().post('/api/auth/login', {
    email: 'player@bloodmoney.local',
    password: 'wrong-password',
  });
  assert.equal(unknown.status, 401);
  assert.equal(wrong.status, 401);
  assert.equal(unknown.data.error, wrong.data.error);
  assert.equal(unknown.data.error, 'Incorrect email or password.');
});

test('seeded player can sign in; admin API is blocked for players', async () => {
  const client = await login('player@bloodmoney.local', 'PlayerPass123!');
  const me = await client.get('/api/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.data.user.username, 'demo_player');
  assert.deepEqual(me.data.owned_items, []);

  assert.equal((await client.get('/api/admin/stats')).status, 403);
  assert.equal((await client.get('/api/admin/orders')).status, 403);
  assert.equal((await client.get('/api/admin/users')).status, 403);

  // Profile update must ignore privileged fields.
  const patched = await client.patch('/api/account/profile', { role: 9, steam64: '76561198000000001' });
  assert.equal(patched.status, 200);
  assert.equal(patched.data.user.role, 0);
});

test('order validation: no locked items, donation limits, tampering and duplicates', async () => {
  const { client } = await register('buyer');
  const admin = await login('blood@bloodmoney.local', 'BloodPass123!');

  const notStaff = await client.get('/api/admin/stats');
  assert.equal(notStaff.status, 403);

  const empty = await placeOrder(client, []);
  assert.equal(empty.status, 400);

  // High ranks can be bought directly with no prior purchase.
  const mvpDirect = await placeOrder(client, [{ kind: 'product', key: 'mvp' }]);
  assert.equal(mvpDirect.status, 201);
  assert.equal(mvpDirect.data.order.total_cents, 1500);
  const mvpPlusDirect = await placeOrder(client, [{ kind: 'product', key: 'mvp-plus' }]);
  assert.equal(mvpPlusDirect.status, 201);
  assert.equal(mvpPlusDirect.data.order.total_cents, 2000);

  const lowDonation = await placeOrder(client, [{ kind: 'donation', amount_cents: 50 }]);
  assert.equal(lowDonation.status, 400);
  const highDonation = await placeOrder(client, [{ kind: 'donation', amount_cents: 10001 }]);
  assert.equal(highDonation.status, 400);
  const maxDonation = await placeOrder(client, [{ kind: 'donation', amount_cents: 10000 }]);
  assert.equal(maxDonation.status, 201);
  assert.equal(maxDonation.data.order.total_cents, 10000);
  const donation = await placeOrder(client, [{ kind: 'donation', amount_cents: 250 }]);
  assert.equal(donation.status, 201);
  assert.equal(donation.data.order.total_cents, 250);
  assert.equal(donation.data.order.payment_status, 'Awaiting Payment');

  const unknownProduct = await placeOrder(client, [{ kind: 'product', key: 'does-not-exist' }]);
  assert.equal(unknownProduct.status, 400);

  const duplicate = await placeOrder(client, [
    { kind: 'product', key: 'vip' },
    { kind: 'product', key: 'vip' },
  ]);
  assert.equal(duplicate.status, 400);

  // Client-sent price and name must be ignored; server recalculates from the catalog.
  const tampered = await placeOrder(client, [
    { kind: 'product', key: 'vip', price_cents: 1, name: 'Hacked' },
    { kind: 'donation', amount_cents: 500, price_cents: 999999 },
  ]);
  assert.equal(tampered.status, 201);
  assert.equal(tampered.data.order.total_cents, 1000);
  assert.equal(tampered.data.order.items[0].price_cents, 500);
  assert.equal(tampered.data.order.items[0].name, 'VIP');
  assert.equal(tampered.data.order.payment_status, 'Awaiting Payment');
  assert.equal(tampered.data.order.order_status, 'Pending');
  assert.equal(tampered.data.order.delivery_status, 'Queued');

  // Client cannot complete its own order through the admin API.
  const selfComplete = await client.patch(`/api/admin/orders/${tampered.data.order.code}`, { action: 'complete' });
  assert.equal(selfComplete.status, 403);

  // Admin completes the flow and grants the entitlement.
  const code = tampered.data.order.code;
  const confirm = await admin.patch(`/api/admin/orders/${code}`, { action: 'confirm_payment' });
  assert.equal(confirm.status, 200);
  assert.equal(confirm.data.order.payment_status, 'Paid');
  assert.equal(confirm.data.order.order_status, 'Processing');
  const complete = await admin.patch(`/api/admin/orders/${code}`, { action: 'complete' });
  assert.equal(complete.status, 200);
  assert.equal(complete.data.order.order_status, 'Completed');
  assert.equal(complete.data.order.delivery_status, 'Delivered');
  assert.ok(complete.data.order.completed_at);

  const me = await client.get('/api/auth/me');
  assert.ok(me.data.owned_items.includes('vip'));
  assert.ok(!me.data.owned_items.includes('vault-15'), 'donations must not grant items');

  const ownAgain = await placeOrder(client, [{ kind: 'product', key: 'vip' }]);
  assert.equal(ownAgain.status, 400);
  assert.match(ownAgain.data.error, /already own/i);

  const again = await admin.patch(`/api/admin/orders/${code}`, { action: 'complete' });
  assert.equal(again.status, 409);
});

test('upgrade chain, complete→refund, fail→reopen lifecycle and supporter totals', async () => {
  const { client, user } = await register('chain');
  const admin = await login('blood@bloodmoney.local', 'BloodPass123!');

  async function buyAndFulfil(key: string) {
    const order = await placeOrder(client, [{ kind: 'product', key }]);
    assert.equal(order.status, 201, `order ${key}: ${JSON.stringify(order.data)}`);
    const code = order.data.order.code;
    const confirm = await admin.patch(`/api/admin/orders/${code}`, { action: 'confirm_payment' });
    assert.equal(confirm.status, 200);
    const complete = await admin.patch(`/api/admin/orders/${code}`, { action: 'complete' });
    assert.equal(complete.status, 200);
    return code;
  }

  await buyAndFulfil('vip');
  await buyAndFulfil('upg-vip-vipp');
  let me = await client.get('/api/auth/me');
  assert.ok(me.data.owned_items.includes('vip-plus'));

  await buyAndFulfil('mvp');
  const lastCode = await buyAndFulfil('upg-mvp-mvpp');
  me = await client.get('/api/auth/me');
  assert.ok(me.data.owned_items.includes('mvp'));
  assert.ok(me.data.owned_items.includes('mvp-plus'));

  // Complete on unpaid order is rejected.
  const unpaid = await placeOrder(client, [{ kind: 'donation', amount_cents: 700 }]);
  assert.equal(unpaid.status, 201);
  const completeUnpaid = await admin.patch(`/api/admin/orders/${unpaid.data.order.code}`, { action: 'complete' });
  assert.equal(completeUnpaid.status, 409);

  // Fail → reopen → confirm → complete
  const failed = await admin.patch(`/api/admin/orders/${unpaid.data.order.code}`, { action: 'fail' });
  assert.equal(failed.status, 200);
  assert.equal(failed.data.order.order_status, 'Failed');
  assert.equal(failed.data.order.delivery_status, 'Failed');
  const reopened = await admin.patch(`/api/admin/orders/${unpaid.data.order.code}`, { action: 'reopen' });
  assert.equal(reopened.status, 200);
  assert.equal(reopened.data.order.order_status, 'Pending');
  assert.equal((await admin.patch(`/api/admin/orders/${unpaid.data.order.code}`, { action: 'confirm_payment' })).status, 200);
  assert.equal((await admin.patch(`/api/admin/orders/${unpaid.data.order.code}`, { action: 'complete' })).status, 200);

  // Refund the last upgrade; refunded orders cannot be reopened.
  const refund = await admin.patch(`/api/admin/orders/${lastCode}`, { action: 'refund' });
  assert.equal(refund.status, 200);
  assert.equal(refund.data.order.payment_status, 'Refunded');
  assert.equal(refund.data.order.order_status, 'Refunded');
  const reopenRefund = await admin.patch(`/api/admin/orders/${lastCode}`, { action: 'reopen' });
  assert.equal(reopenRefund.status, 409);

  // Leaderboard is derived from paid + completed orders only.
  // Completed paid: 500 + 500 + 1500 + 700 = 3200; refunded 500 is excluded; failed-then-completed donation counts once.
  const overview = await createClient().get('/api/shop/overview');
  assert.equal(overview.data.topSupporter.username, user.username);
  assert.equal(overview.data.topSupporter.total_cents, 3200);

  // Order list for the buyer, with access control on detail.
  const own = await client.get('/api/account/orders');
  assert.equal(own.status, 200);
  assert.ok(own.data.orders.length >= 5);
  const stranger = await register('stranger');
  assert.equal((await stranger.client.get(`/api/orders/${unpaid.data.order.code}`)).status, 404);
  assert.equal((await client.get(`/api/orders/${unpaid.data.order.code}`)).status, 200);
  assert.equal((await admin.get(`/api/orders/${unpaid.data.order.code}`)).status, 200);

  // Admin search and filter.
  const search = await admin.get(`/api/admin/orders?search=${encodeURIComponent(user.username)}&status=Completed`);
  assert.equal(search.status, 200);
  assert.ok(search.data.orders.length >= 3);
  assert.ok(search.data.orders.every((o: any) => o.order_status === 'Completed'));
  assert.ok(search.data.orders.every((o: any) => o.buyer.username === user.username));
});

test('gift orders: validation, recipient fulfilment and manual delivery fallback', async () => {
  const buyer = await register('giver');
  const recipient = await register('receiver');
  const admin = await login('blood@bloodmoney.local', 'BloodPass123!');

  const noSteam = await placeOrder(buyer.client, [{ kind: 'product', key: 'vip' }], { is_gift: true });
  assert.equal(noSteam.status, 400);
  assert.ok(noSteam.data.fields.gift_steam64);

  const badSteam = await placeOrder(buyer.client, [{ kind: 'product', key: 'vip' }], {
    is_gift: true,
    gift_steam64: '12345',
  });
  assert.equal(badSteam.status, 400);
  assert.ok(badSteam.data.fields.gift_steam64);

  const patched = await recipient.client.patch('/api/account/profile', { steam64: '76561198000000123' });
  assert.equal(patched.status, 200);

  const gift = await placeOrder(buyer.client, [{ kind: 'product', key: 'vip' }], {
    is_gift: true,
    gift_steam64: '76561198000000123',
  });
  assert.equal(gift.status, 201);
  assert.equal(gift.data.order.is_gift, true);
  assert.equal(gift.data.order.gift_steam64, '76561198000000123');
  assert.equal(gift.data.order.steam64, '');

  await admin.patch(`/api/admin/orders/${gift.data.order.code}`, { action: 'confirm_payment' });
  const done = await admin.patch(`/api/admin/orders/${gift.data.order.code}`, { action: 'complete' });
  assert.equal(done.status, 200);
  assert.equal(done.data.order.delivery_status, 'Delivered');

  const recMe = await recipient.client.get('/api/auth/me');
  assert.ok(recMe.data.owned_items.includes('vip'));
  const buyerMe = await buyer.client.get('/api/auth/me');
  assert.ok(!buyerMe.data.owned_items.includes('vip'), 'gift buyer must not receive the item');

  // Gift to a friend who owns VIP must be rejected.
  const alreadyOwns = await placeOrder(buyer.client, [{ kind: 'product', key: 'vip' }], {
    is_gift: true,
    gift_steam64: '76561198000000123',
  });
  assert.equal(alreadyOwns.status, 400);
  assert.match(alreadyOwns.data.error, /recipient already owns/i);

  // Gift to an unknown Steam64: allowed, but delivery becomes Manual Required.
  const manual = await placeOrder(buyer.client, [{ kind: 'product', key: 'vip' }], {
    is_gift: true,
    gift_steam64: '76561198999999999',
  });
  assert.equal(manual.status, 201);
  await admin.patch(`/api/admin/orders/${manual.data.order.code}`, { action: 'confirm_payment' });
  const manualDone = await admin.patch(`/api/admin/orders/${manual.data.order.code}`, { action: 'complete' });
  assert.equal(manualDone.status, 200);
  assert.equal(manualDone.data.order.delivery_status, 'Manual Required');
  assert.match(manualDone.data.order.admin_notes, /No account is linked/i);
});

test('account profile, password change and session rotation', async () => {
  const { client, email, password } = await register('profile');
  const badSteam = await client.patch('/api/account/profile', { steam64: '123' });
  assert.equal(badSteam.status, 400);
  assert.ok(badSteam.data.fields.steam64);

  const good = await client.patch('/api/account/profile', {
    ingame_name: 'New Name',
    steam64: '76561198000000555',
  });
  assert.equal(good.status, 200);
  assert.equal(good.data.user.ingame_name, 'New Name');
  assert.equal(good.data.user.steam64, '76561198000000555');

  const oldCookie = client.cookie;
  const wrong = await client.post('/api/account/password', {
    current_password: 'nope',
    new_password: 'NewPass123!',
  });
  assert.equal(wrong.status, 400);
  assert.ok(wrong.data.fields.current_password);

  const weak = await client.post('/api/account/password', {
    current_password: password,
    new_password: 'short',
  });
  assert.equal(weak.status, 400);
  assert.ok(weak.data.fields.new_password);

  const changed = await client.post('/api/account/password', {
    current_password: password,
    new_password: 'NewPass123!',
  });
  assert.equal(changed.status, 200);
  assert.notEqual(client.cookie, oldCookie);

  // Old session token no longer works.
  const stale = createClient();
  stale.cookie = oldCookie;
  assert.equal((await stale.get('/api/auth/me')).status, 401);

  assert.equal((await createClient().post('/api/auth/login', { email, password })).status, 401);
  assert.equal((await createClient().post('/api/auth/login', { email, password: 'NewPass123!' })).status, 200);
});

test('feedback: player submission, validation, own list and admin status workflow', async () => {
  const { client } = await register('fb');
  const admin = await login('blood@bloodmoney.local', 'BloodPass123!');

  const badType = await client.post('/api/account/suggestions', { type: 'spam', text: 'Something useful here' });
  assert.equal(badType.status, 400);
  const tooShort = await client.post('/api/account/suggestions', { type: 'bug', text: 'hi' });
  assert.equal(tooShort.status, 400);

  const created = await client.post('/api/account/suggestions', {
    type: 'bug',
    text: 'The shop filter resets when I change tabs.',
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.suggestion.status, 'Pending');

  const own = await client.get('/api/account/suggestions');
  assert.equal(own.status, 200);
  assert.equal(own.data.suggestions.length, 1);

  assert.equal((await client.get('/api/admin/suggestions')).status, 403);
  const all = await admin.get('/api/admin/suggestions');
  assert.equal(all.status, 200);
  assert.ok(all.data.suggestions.some((s: any) => s.id === created.data.suggestion.id));

  const badStatus = await admin.patch(`/api/admin/suggestions/${created.data.suggestion.id}`, { status: 'Whatever' });
  assert.equal(badStatus.status, 400);
  const updated = await admin.patch(`/api/admin/suggestions/${created.data.suggestion.id}`, { status: 'Planned' });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.suggestion.status, 'Planned');
  assert.equal((await admin.patch('/api/admin/suggestions/999999', { status: 'Done' })).status, 404);
});

test('roles: staff vs super-admin permissions and self-protection', async () => {
  const admin = await login('blood@bloodmoney.local', 'BloodPass123!');
  const coOwner = await login('opz_winston@bloodmoney.local', 'OpzWinstonPass123!');
  const staffUser = await register('staff');
  const player = await register('plain');

  assert.equal((await staffUser.client.get('/api/admin/orders')).status, 403);

  const promote = await admin.patch(`/api/admin/users/${staffUser.user.id}/role`, { role: 2 });
  assert.equal(promote.status, 200);
  assert.equal(promote.data.user.role, 2);

  // Staff (role 2) can work orders and feedback, but not super-admin areas.
  assert.equal((await staffUser.client.get('/api/admin/orders')).status, 200);
  assert.equal((await staffUser.client.get('/api/admin/suggestions')).status, 200);
  assert.equal((await staffUser.client.get('/api/admin/products')).status, 403);
  assert.equal((await staffUser.client.get('/api/admin/users')).status, 403);
  assert.equal(
    (await staffUser.client.patch(`/api/admin/users/${player.user.id}/role`, { role: 9 })).status,
    403,
  );
  assert.equal(
    (await staffUser.client.patch('/api/admin/products/vip', { price_cents: 1 })).status,
    403,
  );

  // Super admin safety checks.
  assert.equal((await admin.patch(`/api/admin/users/${staffUser.user.id}/role`, { role: 5 })).status, 400);
  const ownRole = await admin.patch(`/api/admin/users/${admin.get ? 1 : 1}/role`, { role: 0 });
  assert.equal(ownRole.status, 400);

  const users = await admin.get('/api/admin/users');
  assert.equal(users.status, 200);
  assert.ok(users.data.users.length >= 6);
  const ownerRow = users.data.users.find((u: any) => u.username === 'blood');
  assert.equal(ownerRow.role, 8);
  const coOwnerRow = users.data.users.find((u: any) => u.username === 'opz_winston');
  assert.equal(coOwnerRow.role, 9);
  assert.ok(typeof ownerRow.orders_count === 'number' && typeof ownerRow.spent_cents === 'number');

  // Owner and Co-Owner have the same permissions: purchase histories, refunds, feedback, products, roles.
  const coOwnerUsers = await coOwner.get('/api/admin/users');
  assert.equal(coOwnerUsers.status, 200);
  assert.equal((await coOwner.get('/api/admin/orders')).status, 200);
  assert.equal((await coOwner.get('/api/admin/suggestions')).status, 200);
  assert.equal((await coOwner.get('/api/admin/products')).status, 200);
  assert.equal((await admin.get('/api/admin/products')).status, 200);
  const ownerMe = await admin.get('/api/auth/me');
  assert.equal(ownerMe.data.user.role, 8);
  const coOwnerMe = await coOwner.get('/api/auth/me');
  assert.equal(coOwnerMe.data.user.role, 9);
  assert.equal((await coOwner.patch(`/api/admin/users/${player.user.id}/role`, { role: 2 })).status, 200);
  assert.equal((await coOwner.patch(`/api/admin/users/${player.user.id}/role`, { role: 0 })).status, 200);

  // Demote the promoted staff back to player.
  const demote = await admin.patch(`/api/admin/users/${staffUser.user.id}/role`, { role: 0 });
  assert.equal(demote.status, 200);
  assert.equal((await staffUser.client.get('/api/admin/orders')).status, 403);
});

test('gift codes: staff generation, single use, ownership checks and deletion rules', async () => {
  const staffUser = await register('codes');
  const admin = await login('blood@bloodmoney.local', 'BloodPass123!');
  assert.equal((await admin.patch(`/api/admin/users/${staffUser.user.id}/role`, { role: 2 })).status, 200);

  const invalidCount = await staffUser.client.post('/api/admin/gift-codes', { product_id: 'vault-15', count: 11 });
  assert.equal(invalidCount.status, 400);
  const invalidProduct = await staffUser.client.post('/api/admin/gift-codes', { product_id: 'nope' });
  assert.equal(invalidProduct.status, 400);

  const created = await staffUser.client.post('/api/admin/gift-codes', { product_id: 'vault-15', count: 2 });
  assert.equal(created.status, 201);
  assert.equal(created.data.codes.length, 2);
  assert.notEqual(created.data.codes[0], created.data.codes[1]);
  for (const code of created.data.codes) assert.match(code, /^BMRP-[A-Z2-9]{4}-[A-Z2-9]{4}$/);

  const listed = await staffUser.client.get('/api/admin/gift-codes');
  assert.equal(listed.status, 200);
  const entry = listed.data.giftCodes.find((g: any) => g.code === created.data.codes[0]);
  assert.equal(entry.item_name, 'Vault — 15 Slots');
  assert.equal(entry.used_at, null);

  const player = await register('redeem');
  assert.equal((await player.client.get('/api/admin/gift-codes')).status, 403);

  const invalid = await player.client.post('/api/account/gift-codes/redeem', { code: 'BMRP-NOPE-NOPE' });
  assert.equal(invalid.status, 404);

  const redeemed = await player.client.post('/api/account/gift-codes/redeem', {
    code: created.data.codes[0].toLowerCase(),
  });
  assert.equal(redeemed.status, 200);
  assert.equal(redeemed.data.item.key, 'vault-15');
  assert.ok(redeemed.data.owned_items.includes('vault-15'));

  const reuse = await player.client.post('/api/account/gift-codes/redeem', { code: created.data.codes[0] });
  assert.equal(reuse.status, 409);

  const usedDelete = await staffUser.client.del(`/api/admin/gift-codes/${entry.id}`);
  assert.equal(usedDelete.status, 409);

  const unused = listed.data.giftCodes.find((g: any) => g.code === created.data.codes[1]);
  assert.equal((await staffUser.client.del(`/api/admin/gift-codes/${unused.id}`)).status, 200);
  assert.equal((await staffUser.client.del(`/api/admin/gift-codes/${unused.id}`)).status, 404);

  // Code for an item the user already owns is rejected without consuming the code.
  const vipCodeRes = await staffUser.client.post('/api/admin/gift-codes', { product_id: 'vip', count: 1 });
  const vipCode = vipCodeRes.data.codes[0];
  const player2 = await register('owner2');
  await player2.client.post('/api/account/gift-codes/redeem', { code: vipCode });
  const sameCodeAgain = await player2.client.post('/api/account/gift-codes/redeem', { code: vipCode });
  assert.equal(sameCodeAgain.status, 409);
});

test('product management: price edits, availability toggle and validation', async () => {
  const admin = await login('opz_winston@bloodmoney.local', 'OpzWinstonPass123!');
  const all = await admin.get('/api/admin/products');
  assert.equal(all.status, 200);
  assert.equal(all.data.products.length, 11);

  assert.equal((await admin.patch('/api/admin/products/vip', { price_cents: 0 })).status, 400);
  assert.equal((await admin.patch('/api/admin/products/vip', { name: '' })).status, 400);
  assert.equal((await admin.patch('/api/admin/products/nope', { price_cents: 100 })).status, 404);

  const updated = await admin.patch('/api/admin/products/vip', {
    price_cents: 600,
    name: 'VIP',
    description: 'Updated description for testing.',
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.product.price_cents, 600);

  const pub = await createClient().get('/api/products');
  const vip = pub.data.products.find((p: any) => p.id === 'vip');
  assert.equal(vip.price_cents, 600);

  const { client } = await register('price');
  const order = await placeOrder(client, [{ kind: 'product', key: 'vip' }]);
  assert.equal(order.status, 201);
  assert.equal(order.data.order.total_cents, 600);

  // Deactivate VIP: hidden from the public catalog and rejected at checkout.
  assert.equal((await admin.patch('/api/admin/products/vip', { active: false })).status, 200);
  const pubAfter = await createClient().get('/api/products');
  assert.ok(!pubAfter.data.products.some((p: any) => p.id === 'vip'));
  const buyer2 = await register('hidden');
  const blocked = await placeOrder(buyer2.client, [{ kind: 'product', key: 'vip' }]);
  assert.equal(blocked.status, 400);
  assert.match(blocked.data.error, /no longer available/i);

  // Restore.
  const restored = await admin.patch('/api/admin/products/vip', { active: true, price_cents: 500 });
  assert.equal(restored.status, 200);
  assert.equal(restored.data.product.active, true);
  assert.equal(restored.data.product.price_cents, 500);
});

test('login rate limit returns 429 after repeated failures', async () => {
  const client = createClient();
  for (let i = 0; i < 10; i += 1) {
    const res = await client.post('/api/auth/login', { email: 'ratelimit@test.local', password: 'nope' });
    assert.equal(res.status, 401);
  }
  const limited = await client.post('/api/auth/login', { email: 'ratelimit@test.local', password: 'nope' });
  assert.equal(limited.status, 429);
});

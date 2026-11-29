const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const ejs = require('ejs');

const store = require('../data/store');
const auth = require('../lib/auth');

describe('Password hashing', () => {
  it('hashes and verifies matching passwords', () => {
    const hash = store.hashPassword('secret-pass-123');
    assert.ok(hash.includes(':'));
    assert.equal(store.verifyPassword('secret-pass-123', hash), true);
    assert.equal(store.verifyPassword('wrong-pass', hash), false);
    assert.equal(store.verifyPassword('secret-pass-123', 'malformed'), false);
  });
});

describe('Box code normalization & generation', () => {
  it('normalizes valid 16-character codes with or without dashes', () => {
    assert.equal(store.normalizeCode('k7mx4qpd92tbh3wz'), 'K7MX-4QPD-92TB-H3WZ');
    assert.equal(store.normalizeCode(' k7mx-4qpd-92tb-h3wz '), 'K7MX-4QPD-92TB-H3WZ');
  });

  it('rejects invalid code lengths', () => {
    assert.equal(store.normalizeCode('SHORT'), null);
    assert.equal(store.normalizeCode(''), null);
    assert.equal(store.normalizeCode('K7MX-4QPD-92TB-H3WZ-EXTRA'), null);
  });

  it('generates unique formatted 16-character codes', () => {
    const seen = new Set();
    for (let i = 0; i < 100; i++) {
      const code = store.generateCode(seen);
      assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    }
    assert.equal(seen.size, 100);
  });
});

describe('Session cookie signing & verification', () => {
  it('sets, reads, and clears signed cookies while rejecting tampered tokens', () => {
    let setHeaderVal = '';
    const mockRes = {
      setHeader(name, val) {
        if (name === 'Set-Cookie') setHeaderVal = val;
      }
    };

    auth.setSessionCookie(mockRes, 'customer_session', { userId: 'c-1' });
    const cookiePair = setHeaderVal.split(';')[0];
    const parsed = auth.getSession({ headers: { cookie: cookiePair } }, 'customer_session');
    assert.deepEqual(parsed, { userId: 'c-1' });

    const tampered = cookiePair.replace(/.$/, (ch) => (ch === 'a' ? 'b' : 'a'));
    assert.equal(auth.getSession({ headers: { cookie: tampered } }, 'customer_session'), null);

    auth.clearSessionCookie(mockRes, 'customer_session');
    assert.ok(setHeaderVal.includes('Max-Age=0'));
  });
});

describe('Seeded database integrity', () => {
  it('loads seeded customers, admin, rewards, batches, and test code', () => {
    const db = store.loadDB();
    assert.ok(db.admins.length >= 1);
    assert.ok(db.customers.length >= 3);
    assert.ok(db.rewards.length >= 4);
    assert.ok(db.batches.length >= 3);
    const demoCode = db.codes.find(c => c.code === 'K7MX-4QPD-92TB-H3WZ');
    assert.ok(demoCode, 'Expected demo code K7MX-4QPD-92TB-H3WZ to exist');
    assert.equal(demoCode.points, 20);
  });
});

describe('EJS view rendering', () => {
  it('renders all 13 templates cleanly including edge cases', async () => {
    const db = store.loadDB();
    const views = [
      ['index', { title: 'Home', area: 'public', active: '/', msg: null }],
      ['login', { title: 'Sign in', area: 'public', active: '/login', msg: { ok: false, text: 'Err' } }],
      ['register', { title: 'Create account', area: 'public', active: '/register', msg: null }],
      ['dashboard', { title: 'My points', area: 'customer', active: '/dashboard', d: { customer: { ...db.customers[0], points: 1000, nextAt: 500, nextName: 'Top reward' }, history: [] }, msg: null }],
      ['redeem', { title: 'Enter a code', area: 'customer', active: '/redeem', msg: { ok: true, text: 'Added +20 points' } }],
      ['rewards', { title: 'Rewards', area: 'customer', active: '/rewards', d: { customer: db.customers[0], rewards: db.rewards }, msg: null }],
      ['history', { title: 'History', area: 'customer', active: '/history', d: { history: [] }, msg: null }],
      ['admin/login', { title: 'Owner sign in', area: 'public', active: '/admin/login', msg: null }],
      ['admin/dashboard', { title: 'Overview', area: 'admin', active: '/admin', d: { stats: { issued: 0, redeemed: 0, customers: 0, flagged: 0 }, recent: [] }, msg: null }],
      ['admin/batches', { title: 'Code batches', area: 'admin', active: '/admin/batches', d: { batches: db.batches, products: Object.keys(store.PRODUCT_POINTS) }, msg: null }],
      ['admin/rewards', { title: 'Manage rewards', area: 'admin', active: '/admin/rewards', d: { rewards: db.rewards }, editReward: db.rewards[0], msg: null }],
      ['admin/customers', { title: 'Customers', area: 'admin', active: '/admin/customers', d: { customers: db.customers }, msg: null }],
      ['admin/flags', { title: 'Fraud flags', area: 'admin', active: '/admin/flags', d: { flags: [] }, msg: null }]
    ];

    for (const [view, data] of views) {
      const html = await ejs.renderFile(path.join(__dirname, '..', 'views', `${view}.ejs`), data);
      assert.ok(html.includes('<!doctype html>'), `Expected HTML output for ${view}`);
    }
  });
});

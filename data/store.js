const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DB_PATH = path.join(__dirname, 'db.json');
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const PRODUCT_POINTS = {
  'Classic Biscuits 400g': 20,
  'Masala Crackers 250g': 15
};

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function generateCode(existingSet) {
  while (true) {
    let raw = '';
    const bytes = crypto.randomBytes(16);
    for (let i = 0; i < 16; i++) {
      raw += CODE_CHARS[bytes[i] % CODE_CHARS.length];
    }
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
    if (!existingSet || !existingSet.has(formatted)) {
      if (existingSet) existingSet.add(formatted);
      return formatted;
    }
  }
}

function normalizeCode(input) {
  const clean = String(input || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length !== 16) return null;
  return `${clean.slice(0, 4)}-${clean.slice(4, 8)}-${clean.slice(8, 12)}-${clean.slice(12, 16)}`;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function nowTime() {
  const d = new Date();
  return d.toTimeString().slice(0, 5);
}

function nowTimestamp() {
  const d = new Date();
  return `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 5)}`;
}

function createSeedData() {
  const usedCodes = new Set(['K7MX-4QPD-92TB-H3WZ']);
  const codes = [
    { code: 'K7MX-4QPD-92TB-H3WZ', batchId: 'B-014', product: 'Classic Biscuits 400g', points: 20, redeemedBy: null, redeemedAt: null }
  ];

  // Add a few ready-to-test codes for each seeded batch
  for (let i = 0; i < 10; i++) {
    codes.push({
      code: generateCode(usedCodes),
      batchId: 'B-014',
      product: 'Classic Biscuits 400g',
      points: 20,
      redeemedBy: null,
      redeemedAt: null
    });
  }
  codes.push({
    code: 'USED-CODE-1111-2222',
    batchId: 'B-014',
    product: 'Classic Biscuits 400g',
    points: 20,
    redeemedBy: 'c-1',
    redeemedAt: '2026-11-27'
  });
  for (let i = 0; i < 5; i++) {
    codes.push({
      code: generateCode(usedCodes),
      batchId: 'B-015',
      product: 'Masala Crackers 250g',
      points: 15,
      redeemedBy: null,
      redeemedAt: null
    });
  }
  for (let i = 0; i < 3; i++) {
    codes.push({
      code: generateCode(usedCodes),
      batchId: 'B-011',
      product: 'Classic Biscuits 400g',
      points: 20,
      redeemedBy: null,
      redeemedAt: null
    });
  }

  return {
    admins: [
      { id: 'a-1', name: 'Factory Owner', email: 'owner@boxback.local', passwordHash: hashPassword('admin123') }
    ],
    customers: [
      { id: 'c-1', name: 'Asha Patel', email: 'asha@example.com', phone: '9876543210', passwordHash: hashPassword('password123'), points: 240, redemptions: 12, joined: '2026-08-14', blocked: false },
      { id: 'c-2', name: 'Ravi Shah', email: 'ravi@example.com', phone: '9876543211', passwordHash: hashPassword('password123'), points: 85, redemptions: 5, joined: '2026-09-02', blocked: false },
      { id: 'c-3', name: 'Meena Joshi', email: 'meena@example.com', phone: '9876543212', passwordHash: hashPassword('password123'), points: 610, redemptions: 31, joined: '2026-07-19', blocked: false }
    ],
    history: [
      { id: 'h-1', customerId: 'c-1', date: '2026-11-27', what: 'Code redeemed: Classic Biscuits 400g', pts: 20 },
      { id: 'h-2', customerId: 'c-1', date: '2026-11-20', what: 'Code redeemed: Masala Crackers 250g', pts: 15 },
      { id: 'h-3', customerId: 'c-1', date: '2026-11-14', what: 'Reward claimed: Tote bag', pts: -120 },
      { id: 'h-4', customerId: 'c-1', date: '2026-11-02', what: 'Code redeemed: Classic Biscuits 400g', pts: 20 },
      { id: 'h-5', customerId: 'c-2', date: '2026-11-22', what: 'Code redeemed: Masala Crackers 250g', pts: 15 },
      { id: 'h-6', customerId: 'c-3', date: '2026-11-25', what: 'Code redeemed: Classic Biscuits 400g', pts: 20 }
    ],
    rewards: [
      { id: 1, name: 'Tote bag', cost: 120, stock: 40, active: true },
      { id: 2, name: 'Free box of 12', cost: 300, stock: 25, active: true },
      { id: 3, name: 'Steel lunch box', cost: 500, stock: 10, active: true },
      { id: 4, name: 'Factory tour for two', cost: 900, stock: 4, active: false }
    ],
    batches: [
      { id: 'B-014', product: 'Classic Biscuits 400g', qty: 10000, redeemed: 4120, status: 'Active', created: '2026-11-01' },
      { id: 'B-015', product: 'Masala Crackers 250g', qty: 5000, redeemed: 0, status: 'Not yet shipped', created: '2026-11-24' },
      { id: 'B-011', product: 'Classic Biscuits 400g', qty: 10000, redeemed: 9870, status: 'Deactivated', created: '2026-08-10' }
    ],
    codes,
    recent: [
      { time: '10:42', customer: 'Asha Patel', product: 'Classic Biscuits 400g', result: 'Accepted' },
      { time: '10:39', customer: 'Ravi Shah', product: 'Masala Crackers 250g', result: 'Accepted' },
      { time: '10:31', customer: 'Unknown device', product: '-', result: 'Rejected: already used' },
      { time: '10:12', customer: 'Meena Joshi', product: 'Classic Biscuits 400g', result: 'Accepted' }
    ],
    flags: [
      { id: 'f-1', when: '2026-11-29 10:31', who: 'Unknown device', reason: 'Used code tried again (3 times in 2 min)', level: 'Medium', status: 'open' },
      { id: 'f-2', when: '2026-11-28 18:05', who: 'ravi@example.com', reason: '14 codes redeemed within 10 minutes', level: 'High', status: 'open' },
      { id: 'f-3', when: '2026-11-27 09:50', who: 'IP 103.x.x.x', reason: '40 wrong codes in an hour', level: 'High', status: 'open' }
    ],
    blockedIdentifiers: []
  };
}

let db = null;

function loadDB() {
  if (db) return db;
  if (fs.existsSync(DB_PATH)) {
    db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  } else {
    db = createSeedData();
    saveDB();
  }
  return db;
}

function saveDB() {
  if (!db) return;
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

module.exports = {
  PRODUCT_POINTS,
  loadDB,
  saveDB,
  hashPassword,
  verifyPassword,
  generateCode,
  normalizeCode,
  todayISO,
  nowTime,
  nowTimestamp
};

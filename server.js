const express = require('express');
const path = require('path');
const {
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
} = require('./data/store');
const { setSessionCookie, clearSessionCookie, getSession } = require('./lib/auth');

const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false }));

// In-memory rate-limit & velocity trackers for fraud protection
const failedAttempts = new Map(); // customerId -> [timestamps]
const lockouts = new Map(); // customerId -> unlockTimestamp
const recentRedemptions = new Map(); // customerId -> [timestamps]

function getFlash(req) {
  if (!req.query.msg) return null;
  return { ok: req.query.ok === '1', text: String(req.query.msg) };
}

function flashUrl(base, ok, text) {
  return `${base}?ok=${ok ? '1' : '0'}&msg=${encodeURIComponent(text)}`;
}

function getCustomerViewData(db, customer) {
  const activeRewards = db.rewards
    .filter(r => r.active && r.stock > 0)
    .sort((a, b) => a.cost - b.cost);
  const nextReward = activeRewards.find(r => r.cost > customer.points)
    || activeRewards[activeRewards.length - 1]
    || { cost: Math.max(100, customer.points), name: 'a reward' };
  const history = db.history.filter(h => h.customerId === customer.id);

  return {
    customer: {
      ...customer,
      nextAt: nextReward.cost,
      nextName: nextReward.name
    },
    history,
    rewards: db.rewards
  };
}

function requireCustomer(req, res, next) {
  const session = getSession(req, 'customer_session');
  if (!session || !session.userId) return res.redirect('/login');
  const db = loadDB();
  const customer = db.customers.find(c => c.id === session.userId);
  if (!customer || customer.blocked) {
    clearSessionCookie(res, 'customer_session');
    return res.redirect(flashUrl('/login', false, customer && customer.blocked ? 'Your account has been blocked.' : 'Please sign in again.'));
  }
  req.db = db;
  req.customer = customer;
  next();
}

function requireAdmin(req, res, next) {
  const session = getSession(req, 'admin_session');
  if (!session || !session.adminId) return res.redirect('/admin/login');
  const db = loadDB();
  const admin = db.admins.find(a => a.id === session.adminId);
  if (!admin) {
    clearSessionCookie(res, 'admin_session');
    return res.redirect('/admin/login');
  }
  req.db = db;
  req.admin = admin;
  next();
}

// ---------------- Public ----------------
app.get('/', (req, res) => {
  res.render('index', { title: 'Home', area: 'public', active: '/', msg: getFlash(req) });
});

app.get('/login', (req, res) => {
  const session = getSession(req, 'customer_session');
  if (session && session.userId) {
    const db = loadDB();
    const c = db.customers.find(u => u.id === session.userId && !u.blocked);
    if (c) return res.redirect('/dashboard');
  }
  res.render('login', { title: 'Sign in', area: 'public', active: '/login', msg: getFlash(req) });
});

app.post('/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const db = loadDB();
  const customer = db.customers.find(c => c.email.toLowerCase() === email);

  if (!customer || !verifyPassword(password, customer.passwordHash)) {
    return res.render('login', {
      title: 'Sign in',
      area: 'public',
      active: '/login',
      msg: { ok: false, text: 'Invalid email or password.' }
    });
  }
  if (customer.blocked) {
    return res.render('login', {
      title: 'Sign in',
      area: 'public',
      active: '/login',
      msg: { ok: false, text: 'This account has been blocked due to suspicious activity.' }
    });
  }

  setSessionCookie(res, 'customer_session', { userId: customer.id });
  res.redirect('/dashboard');
});

app.get('/register', (req, res) => {
  res.render('register', { title: 'Create account', area: 'public', active: '/register', msg: getFlash(req) });
});

app.post('/register', (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim();
  const password = String(req.body.password || '');

  if (!name || !email || !phone || password.length < 8) {
    return res.render('register', {
      title: 'Create account',
      area: 'public',
      active: '/register',
      msg: { ok: false, text: 'Please fill in all fields (password must be at least 8 characters).' }
    });
  }

  const db = loadDB();
  if (db.customers.some(c => c.email.toLowerCase() === email)) {
    return res.render('register', {
      title: 'Create account',
      area: 'public',
      active: '/register',
      msg: { ok: false, text: 'An account with this email already exists.' }
    });
  }

  const newCustomer = {
    id: 'c-' + Date.now(),
    name,
    email,
    phone,
    passwordHash: hashPassword(password),
    points: 0,
    redemptions: 0,
    joined: todayISO(),
    blocked: false
  };
  db.customers.push(newCustomer);
  saveDB();

  setSessionCookie(res, 'customer_session', { userId: newCustomer.id });
  res.redirect('/dashboard');
});

app.get('/logout', (req, res) => {
  clearSessionCookie(res, 'customer_session');
  res.redirect('/login');
});

// ---------------- Customer ----------------
app.get('/dashboard', requireCustomer, (req, res) => {
  const d = getCustomerViewData(req.db, req.customer);
  res.render('dashboard', { title: 'My points', area: 'customer', active: '/dashboard', d, msg: getFlash(req) });
});

app.get('/redeem', requireCustomer, (req, res) => {
  res.render('redeem', { title: 'Enter a code', area: 'customer', active: '/redeem', msg: getFlash(req) });
});

app.post('/redeem', requireCustomer, (req, res) => {
  const db = req.db;
  const customer = req.customer;
  const now = Date.now();

  const lockedUntil = lockouts.get(customer.id);
  if (lockedUntil && now < lockedUntil) {
    const secs = Math.ceil((lockedUntil - now) / 1000);
    return res.render('redeem', {
      title: 'Enter a code',
      area: 'customer',
      active: '/redeem',
      msg: { ok: false, text: `Too many wrong attempts. Please wait ${secs} seconds before trying again.` }
    });
  }

  const recordFailedAttempt = (reason, product = '-') => {
    db.recent.unshift({ time: nowTime(), customer: customer.name, product, result: reason });
    if (db.recent.length > 25) db.recent.length = 25;

    const list = (failedAttempts.get(customer.id) || []).filter(t => now - t < 5 * 60 * 1000);
    list.push(now);
    failedAttempts.set(customer.id, list);

    if (list.length >= 5) {
      lockouts.set(customer.id, now + 2 * 60 * 1000);
      failedAttempts.delete(customer.id);
      db.flags.unshift({
        id: 'f-' + Date.now(),
        when: nowTimestamp(),
        who: customer.email,
        reason: '5 failed code attempts within 5 minutes',
        level: 'High',
        status: 'open'
      });
    }
    saveDB();
  };

  const normalized = normalizeCode(req.body.code);
  if (!normalized) {
    recordFailedAttempt('Rejected: invalid format');
    return res.render('redeem', {
      title: 'Enter a code',
      area: 'customer',
      active: '/redeem',
      msg: { ok: false, text: 'Code must be 16 letters or numbers (dashes optional).' }
    });
  }

  const codeObj = db.codes.find(c => c.code === normalized);
  if (!codeObj) {
    recordFailedAttempt('Rejected: unknown code');
    return res.render('redeem', {
      title: 'Enter a code',
      area: 'customer',
      active: '/redeem',
      msg: { ok: false, text: 'That code was not found. Double-check the characters under the flap.' }
    });
  }

  const batch = db.batches.find(b => b.id === codeObj.batchId);
  if (!batch || batch.status === 'Not yet shipped') {
    recordFailedAttempt('Rejected: batch not shipped', codeObj.product);
    return res.render('redeem', {
      title: 'Enter a code',
      area: 'customer',
      active: '/redeem',
      msg: { ok: false, text: 'This batch has not been activated yet.' }
    });
  }
  if (batch.status === 'Deactivated') {
    recordFailedAttempt('Rejected: batch deactivated', codeObj.product);
    return res.render('redeem', {
      title: 'Enter a code',
      area: 'customer',
      active: '/redeem',
      msg: { ok: false, text: 'This code batch has been deactivated.' }
    });
  }

  if (codeObj.redeemedBy) {
    recordFailedAttempt('Rejected: already used', codeObj.product);
    return res.render('redeem', {
      title: 'Enter a code',
      area: 'customer',
      active: '/redeem',
      msg: { ok: false, text: 'This code has already been redeemed.' }
    });
  }

  // Valid code: redeem it
  codeObj.redeemedBy = customer.id;
  codeObj.redeemedAt = todayISO();
  batch.redeemed += 1;
  customer.points += codeObj.points;
  customer.redemptions += 1;

  db.history.unshift({
    id: 'h-' + Date.now(),
    customerId: customer.id,
    date: todayISO(),
    what: `Code redeemed: ${codeObj.product}`,
    pts: codeObj.points
  });
  db.recent.unshift({
    time: nowTime(),
    customer: customer.name,
    product: codeObj.product,
    result: 'Accepted'
  });
  if (db.recent.length > 25) db.recent.length = 25;

  // Check rapid redemption velocity
  const vel = (recentRedemptions.get(customer.id) || []).filter(t => now - t < 10 * 60 * 1000);
  vel.push(now);
  recentRedemptions.set(customer.id, vel);
  if (vel.length === 6) {
    db.flags.unshift({
      id: 'f-' + Date.now(),
      when: nowTimestamp(),
      who: customer.email,
      reason: '6+ codes redeemed within 10 minutes',
      level: 'High',
      status: 'open'
    });
  }

  saveDB();
  res.render('redeem', {
    title: 'Enter a code',
    area: 'customer',
    active: '/redeem',
    msg: { ok: true, text: `Added +${codeObj.points} points for ${codeObj.product}! You now have ${customer.points} points.` }
  });
});

app.get('/rewards', requireCustomer, (req, res) => {
  const d = getCustomerViewData(req.db, req.customer);
  res.render('rewards', { title: 'Rewards', area: 'customer', active: '/rewards', d, msg: getFlash(req) });
});

app.post('/rewards/claim', requireCustomer, (req, res) => {
  const db = req.db;
  const customer = req.customer;
  const rewardId = Number(req.body.rewardId);
  const reward = db.rewards.find(r => r.id === rewardId && r.active);

  if (!reward) {
    return res.redirect(flashUrl('/rewards', false, 'Reward not found or unavailable.'));
  }
  if (reward.stock <= 0) {
    return res.redirect(flashUrl('/rewards', false, `${reward.name} is currently out of stock.`));
  }
  if (customer.points < reward.cost) {
    return res.redirect(flashUrl('/rewards', false, `You need ${reward.cost - customer.points} more points for ${reward.name}.`));
  }

  customer.points -= reward.cost;
  reward.stock -= 1;
  db.history.unshift({
    id: 'h-' + Date.now(),
    customerId: customer.id,
    date: todayISO(),
    what: `Reward claimed: ${reward.name}`,
    pts: -reward.cost
  });
  saveDB();

  res.redirect(flashUrl('/rewards', true, `Claimed "${reward.name}" for ${reward.cost} points!`));
});

app.get('/history', requireCustomer, (req, res) => {
  const d = getCustomerViewData(req.db, req.customer);
  res.render('history', { title: 'History', area: 'customer', active: '/history', d, msg: getFlash(req) });
});

// ---------------- Owner / Admin ----------------
app.get('/admin/login', (req, res) => {
  const session = getSession(req, 'admin_session');
  if (session && session.adminId) {
    const db = loadDB();
    if (db.admins.some(a => a.id === session.adminId)) return res.redirect('/admin');
  }
  res.render('admin/login', { title: 'Owner sign in', area: 'public', active: '/admin/login', msg: getFlash(req) });
});

app.post('/admin/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const db = loadDB();
  const admin = db.admins.find(a => a.email.toLowerCase() === email);

  if (!admin || !verifyPassword(password, admin.passwordHash)) {
    return res.render('admin/login', {
      title: 'Owner sign in',
      area: 'public',
      active: '/admin/login',
      msg: { ok: false, text: 'Invalid owner credentials.' }
    });
  }

  setSessionCookie(res, 'admin_session', { adminId: admin.id });
  res.redirect('/admin');
});

app.get('/admin/logout', (req, res) => {
  clearSessionCookie(res, 'admin_session');
  res.redirect('/admin/login');
});

app.get('/admin', requireAdmin, (req, res) => {
  const db = req.db;
  const stats = {
    issued: db.batches.reduce((sum, b) => sum + b.qty, 0),
    redeemed: db.batches.reduce((sum, b) => sum + b.redeemed, 0),
    customers: db.customers.length,
    flagged: db.flags.filter(f => f.status === 'open').length
  };
  res.render('admin/dashboard', {
    title: 'Overview',
    area: 'admin',
    active: '/admin',
    d: { stats, recent: db.recent.slice(0, 15) },
    msg: getFlash(req)
  });
});

app.get('/admin/batches', requireAdmin, (req, res) => {
  res.render('admin/batches', {
    title: 'Code batches',
    area: 'admin',
    active: '/admin/batches',
    d: { batches: req.db.batches, products: Object.keys(PRODUCT_POINTS) },
    msg: getFlash(req)
  });
});

app.post('/admin/batches/new', requireAdmin, (req, res) => {
  const db = req.db;
  const product = String(req.body.product || '');
  const qty = parseInt(req.body.qty, 10);

  if (!PRODUCT_POINTS[product]) {
    return res.redirect(flashUrl('/admin/batches', false, 'Unknown product selected.'));
  }
  if (!Number.isInteger(qty) || qty < 100 || qty > 50000) {
    return res.redirect(flashUrl('/admin/batches', false, 'Batch quantity must be between 100 and 50,000.'));
  }

  const maxNum = db.batches.reduce((max, b) => {
    const n = parseInt(b.id.replace(/\D/g, ''), 10);
    return Number.isNaN(n) ? max : Math.max(max, n);
  }, 0);
  const batchId = 'B-' + String(maxNum + 1).padStart(3, '0');
  const points = PRODUCT_POINTS[product];

  const existingSet = new Set(db.codes.map(c => c.code));
  for (let i = 0; i < qty; i++) {
    db.codes.push({
      code: generateCode(existingSet),
      batchId,
      product,
      points,
      redeemedBy: null,
      redeemedAt: null
    });
  }

  db.batches.unshift({
    id: batchId,
    product,
    qty,
    redeemed: 0,
    status: 'Not yet shipped',
    created: todayISO()
  });
  saveDB();

  res.redirect(flashUrl('/admin/batches', true, `Generated batch ${batchId} with ${qty.toLocaleString('en-IN')} codes.`));
});

app.get('/admin/batches/:id/export', requireAdmin, (req, res) => {
  const db = req.db;
  const batch = db.batches.find(b => b.id === req.params.id);
  if (!batch) return res.status(404).send('Batch not found');

  const codes = db.codes.filter(c => c.batchId === batch.id);
  const lines = ['code,batch_id,product,points,status,redeemed_at'];
  for (const c of codes) {
    const status = c.redeemedBy ? 'redeemed' : batch.status.toLowerCase().replace(/\s+/g, '_');
    lines.push(`${c.code},${c.batchId},"${c.product}",${c.points},${status},${c.redeemedAt || ''}`);
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="batch-${batch.id}.csv"`);
  res.send(lines.join('\n'));
});

app.post('/admin/batches/:id/status', requireAdmin, (req, res) => {
  const db = req.db;
  const batch = db.batches.find(b => b.id === req.params.id);
  if (!batch) {
    return res.redirect(flashUrl('/admin/batches', false, 'Batch not found.'));
  }

  if (batch.status === 'Not yet shipped') {
    batch.status = 'Active';
  } else if (batch.status === 'Active') {
    batch.status = 'Deactivated';
  } else {
    return res.redirect(flashUrl('/admin/batches', false, `Batch ${batch.id} is already deactivated.`));
  }
  saveDB();

  res.redirect(flashUrl('/admin/batches', true, `Batch ${batch.id} marked as ${batch.status}.`));
});

app.get('/admin/rewards', requireAdmin, (req, res) => {
  const editId = Number(req.query.edit);
  const editReward = editId ? req.db.rewards.find(r => r.id === editId) : null;
  res.render('admin/rewards', {
    title: 'Manage rewards',
    area: 'admin',
    active: '/admin/rewards',
    d: { rewards: req.db.rewards },
    editReward,
    msg: getFlash(req)
  });
});

app.post('/admin/rewards/add', requireAdmin, (req, res) => {
  const db = req.db;
  const name = String(req.body.name || '').trim();
  const cost = parseInt(req.body.cost, 10);
  const stock = parseInt(req.body.stock, 10);

  if (!name || !Number.isInteger(cost) || cost < 1 || !Number.isInteger(stock) || stock < 0) {
    return res.redirect(flashUrl('/admin/rewards', false, 'Provide a valid reward name, points (>= 1), and stock (>= 0).'));
  }

  const nextId = db.rewards.reduce((m, r) => Math.max(m, r.id), 0) + 1;
  db.rewards.push({ id: nextId, name, cost, stock, active: true });
  saveDB();

  res.redirect(flashUrl('/admin/rewards', true, `Added reward "${name}".`));
});

app.post('/admin/rewards/:id/edit', requireAdmin, (req, res) => {
  const db = req.db;
  const reward = db.rewards.find(r => r.id === Number(req.params.id));
  if (!reward) return res.redirect(flashUrl('/admin/rewards', false, 'Reward not found.'));

  const name = String(req.body.name || '').trim();
  const cost = parseInt(req.body.cost, 10);
  const stock = parseInt(req.body.stock, 10);

  if (!name || !Number.isInteger(cost) || cost < 1 || !Number.isInteger(stock) || stock < 0) {
    return res.redirect(flashUrl('/admin/rewards', false, 'Invalid reward details.'));
  }

  reward.name = name;
  reward.cost = cost;
  reward.stock = stock;
  saveDB();

  res.redirect(flashUrl('/admin/rewards', true, `Updated "${name}".`));
});

app.post('/admin/rewards/:id/toggle', requireAdmin, (req, res) => {
  const db = req.db;
  const reward = db.rewards.find(r => r.id === Number(req.params.id));
  if (!reward) return res.redirect(flashUrl('/admin/rewards', false, 'Reward not found.'));

  reward.active = !reward.active;
  saveDB();

  res.redirect(flashUrl('/admin/rewards', true, `"${reward.name}" is now ${reward.active ? 'Visible' : 'Hidden'}.`));
});

app.get('/admin/customers', requireAdmin, (req, res) => {
  res.render('admin/customers', {
    title: 'Customers',
    area: 'admin',
    active: '/admin/customers',
    d: { customers: req.db.customers },
    msg: getFlash(req)
  });
});

app.get('/admin/flags', requireAdmin, (req, res) => {
  const openFlags = req.db.flags.filter(f => f.status === 'open');
  res.render('admin/flags', {
    title: 'Fraud flags',
    area: 'admin',
    active: '/admin/flags',
    d: { flags: openFlags },
    msg: getFlash(req)
  });
});

app.post('/admin/flags/:id/block', requireAdmin, (req, res) => {
  const db = req.db;
  const flag = db.flags.find(f => f.id === req.params.id);
  if (!flag) return res.redirect(flashUrl('/admin/flags', false, 'Flag not found.'));

  flag.status = 'blocked';
  if (!db.blockedIdentifiers.includes(flag.who)) {
    db.blockedIdentifiers.push(flag.who);
  }
  const customer = db.customers.find(c => c.email.toLowerCase() === flag.who.toLowerCase());
  if (customer) customer.blocked = true;
  saveDB();

  res.redirect(flashUrl('/admin/flags', true, `Blocked ${flag.who}.`));
});

app.post('/admin/flags/:id/dismiss', requireAdmin, (req, res) => {
  const db = req.db;
  const flag = db.flags.find(f => f.id === req.params.id);
  if (!flag) return res.redirect(flashUrl('/admin/flags', false, 'Flag not found.'));

  flag.status = 'dismissed';
  saveDB();

  res.redirect(flashUrl('/admin/flags', true, `Dismissed flag for ${flag.who}.`));
});

app.use((req, res) => {
  res.status(404).render('index', { title: 'Not found', area: 'public', active: '', msg: null });
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Loyalty app on http://localhost:${port}`));

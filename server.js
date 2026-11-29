const express = require('express');
const path = require('path');
const d = require('./data/mock');

const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false }));

const page = (view, title, area) => (req, res) =>
  res.render(view, { title, area, active: req.path, d, msg: null });

// Public
app.get('/', page('index', 'Home', 'public'));
app.get('/login', page('login', 'Sign in', 'public'));
app.get('/register', page('register', 'Create account', 'public'));
app.post('/login', (req, res) => res.redirect('/dashboard'));
app.post('/register', (req, res) => res.redirect('/dashboard'));

// Customer
app.get('/dashboard', page('dashboard', 'My points', 'customer'));
app.get('/redeem', page('redeem', 'Enter a code', 'customer'));
app.post('/redeem', (req, res) =>
  res.render('redeem', { title: 'Enter a code', area: 'customer', active: '/redeem', d,
    msg: { ok: false, text: 'Redemption is not connected yet. This page only shows the layout.' } }));
app.get('/rewards', page('rewards', 'Rewards', 'customer'));
app.get('/history', page('history', 'History', 'customer'));

// Owner
app.get('/admin/login', page('admin/login', 'Owner sign in', 'public'));
app.post('/admin/login', (req, res) => res.redirect('/admin'));
app.get('/admin', page('admin/dashboard', 'Overview', 'admin'));
app.get('/admin/batches', page('admin/batches', 'Code batches', 'admin'));
app.get('/admin/rewards', page('admin/rewards', 'Manage rewards', 'admin'));
app.get('/admin/customers', page('admin/customers', 'Customers', 'admin'));
app.get('/admin/flags', page('admin/flags', 'Fraud flags', 'admin'));
app.post('/admin/*', (req, res) => res.redirect(req.path.replace(/\/(new|add)$/, '')));

app.use((req, res) => res.status(404).render('index', { title: 'Not found', area: 'public', active: '', d, msg: null }));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Loyalty app on http://localhost:${port}`));

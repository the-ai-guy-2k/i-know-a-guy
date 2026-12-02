// I Know A Guy — server (ACI-002: sign-up front door).
// Express + static public/ folder + auth endpoints. No real auth:
// test accounts only, per the GVCA. Real password integrity is a
// production item, not part of this test build.
const express = require('express');
const path = require('path');
const crypto = require('crypto');
const store = require('./src/services/ikagStore');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Sessions: simple in-memory token map (token -> user id).
const tokens = new Map();

function publicUser(u) {
  return {
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    phone: u.phone,
    dob: u.dob || null,
    address: u.address || null,
    role: u.role,
    createdAt: u.createdAt,
  };
}

function nextUserId(db) {
  return 'u-' + String(db.users.length + 1).padStart(4, '0');
}

function newToken(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  tokens.set(token, userId);
  return token;
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

// POST /api/signup — creates a user (role: guy | client) and returns a token.
// Body: { firstName, lastName, email, phone, password, confirm, role, dob?, address? }
app.post('/api/signup', (req, res) => {
  const body = req.body || {};
  const { firstName, lastName, email, phone, password, confirm, role, dob, address } = body;
  if (!firstName || !lastName || !email || !phone || !password || !confirm) {
    return res.status(400).json({ error: 'First name, last name, email, phone, password and confirm password are required.' });
  }
  if (password !== confirm) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }
  if (!isEmail(email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }
  if (role !== 'guy' && role !== 'client') {
    return res.status(400).json({ error: 'Choose a role: Guy or Client.' });
  }
  const db = store.load();
  if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
    return res.status(409).json({ error: 'An account with that email already exists.' });
  }
  const user = {
    id: nextUserId(db),
    firstName,
    lastName,
    email,
    phone,
    // Stored as-is: test accounts ONLY. Real password integrity is a production item (GVCA).
    password,
    dob: dob || null,
    address: address || null,
    role,
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  store.save(db);
  return res.status(201).json({ token: newToken(user.id), user: publicUser(user) });
});

// POST /api/login — email + password check, returns a token.
app.post('/api/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const db = store.load();
  const user = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (!user || user.password !== password) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  return res.json({ token: newToken(user.id), user: publicUser(user) });
});

// GET /api/me — Authorization: Bearer <token> -> user, no password in response.
app.get('/api/me', (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token || !tokens.has(token)) {
    return res.status(401).json({ error: 'Not signed in.' });
  }
  const db = store.load();
  const user = db.users.find((u) => u.id === tokens.get(token));
  if (!user) {
    return res.status(401).json({ error: 'Not signed in.' });
  }
  return res.json({ user: publicUser(user) });
});

app.listen(PORT, () => {
  console.log(`I Know A Guy listening on port ${PORT}`);
});

// I Know A Guy — server (ACI-005: complete + client confirm).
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

// ---------- jobs (ACI-003) ----------

function nextJobId(db) {
  return 'j-' + String(db.jobs.length + 1).padStart(4, '0');
}

// Auth: Authorization: Bearer <token> -> req.user. 401 when missing/invalid.
function requireAuth(req, res, next) {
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
  req.user = user;
  next();
}

// POST /api/jobs — signed-in Client only. Creates a job with status "open".
// Body: { car, service (interior|exterior|full), location, when, notes? }
app.post('/api/jobs', requireAuth, (req, res) => {
  if (req.user.role !== 'client') {
    return res.status(403).json({ error: 'Only clients can post jobs.' });
  }
  const body = req.body || {};
  const car = typeof body.car === 'string' ? body.car.trim() : '';
  const service = typeof body.service === 'string' ? body.service.trim().toLowerCase() : '';
  const location = typeof body.location === 'string' ? body.location.trim() : '';
  const when = typeof body.when === 'string' ? body.when.trim() : '';
  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
  if (!car || !location || !when) {
    return res.status(400).json({ error: 'Car, location and when are required.' });
  }
  // Accept the form's package labels ("Interior Detail") or the short forms
  // ("interior"); store the display label so the confirmation reads cleanly.
  const serviceKey = service.replace(/\s+detail$/, '');
  const SERVICE_LABELS = { interior: 'Interior Detail', exterior: 'Exterior Detail', full: 'Full Detail' };
  if (!Object.prototype.hasOwnProperty.call(SERVICE_LABELS, serviceKey)) {
    return res.status(400).json({ error: 'Choose a service: interior, exterior, or full detail.' });
  }
  const serviceLabel = SERVICE_LABELS[serviceKey];
  const db = store.load();
  const job = {
    id: nextJobId(db),
    clientId: req.user.id,
    car,
    service: serviceLabel,
    location,
    when,
    notes,
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  db.jobs.push(job);
  store.save(db);
  return res.status(201).json({ job });
});

// GET /api/jobs/mine — signed-in Client only. Lists only that client's jobs.
app.get('/api/jobs/mine', requireAuth, (req, res) => {
  if (req.user.role !== 'client') {
    return res.status(403).json({ error: 'Only clients can list their jobs.' });
  }
  const db = store.load();
  const jobs = db.jobs.filter((j) => j.clientId === req.user.id);
  return res.json({ jobs });
});

// ---------- browse + pickup (ACI-004) ----------

// GET /api/jobs/open — signed-in Guy only. Lists jobs with status "open", newest first.
app.get('/api/jobs/open', requireAuth, (req, res) => {
  if (req.user.role !== 'guy') {
    return res.status(403).json({ error: 'Only guys can browse open jobs.' });
  }
  const db = store.load();
  const jobs = db.jobs
    .filter((j) => j.status === 'open')
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  return res.json({ jobs });
});

// GET /api/jobs/accepted — signed-in Guy only. Lists jobs that Guy accepted.
app.get('/api/jobs/accepted', requireAuth, (req, res) => {
  if (req.user.role !== 'guy') {
    return res.status(403).json({ error: 'Only guys can list accepted jobs.' });
  }
  const db = store.load();
  const jobs = db.jobs
    .filter((j) => j.status === 'accepted' && j.workerId === req.user.id)
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  return res.json({ jobs });
});

// POST /api/jobs/:id/pickup — signed-in Guy only. An open job becomes
// "accepted", with workerId set to the Guy and an acceptedAt timestamp.
app.post('/api/jobs/:id/pickup', requireAuth, (req, res) => {
  if (req.user.role !== 'guy') {
    return res.status(403).json({ error: 'Only guys can pick up jobs.' });
  }
  const db = store.load();
  const job = db.jobs.find((j) => j.id === req.params.id);
  if (!job) {
    return res.status(404).json({ error: 'Job not found.' });
  }
  if (job.status !== 'open') {
    return res.status(409).json({ error: 'That job is no longer open.' });
  }
  job.status = 'accepted';
  job.workerId = req.user.id;
  job.acceptedAt = new Date().toISOString();
  store.save(db);
  return res.json({ job });
});

// ---------- complete + confirm (ACI-005) ----------

// POST /api/jobs/:id/complete — signed-in Guy only. An accepted job becomes
// "completed", with a completedAt timestamp. Check order: status first, then
// worker — an open job has no workerId, so completing it must be a 409
// (not accepted yet), not a 403.
app.post('/api/jobs/:id/complete', requireAuth, (req, res) => {
  if (req.user.role !== 'guy') {
    return res.status(403).json({ error: 'Only guys can mark jobs done.' });
  }
  const db = store.load();
  const job = db.jobs.find((j) => j.id === req.params.id);
  if (!job) {
    return res.status(404).json({ error: 'Job not found.' });
  }
  if (job.status !== 'accepted') {
    return res.status(409).json({ error: 'That job is not accepted yet.' });
  }
  if (job.workerId !== req.user.id) {
    return res.status(403).json({ error: 'Only the guy who picked up this job can mark it done.' });
  }
  job.status = 'completed';
  job.completedAt = new Date().toISOString();
  store.save(db);
  return res.json({ job });
});

// POST /api/jobs/:id/confirm — signed-in Client only. A completed job becomes
// "confirmed", with a confirmedAt timestamp.
app.post('/api/jobs/:id/confirm', requireAuth, (req, res) => {
  if (req.user.role !== 'client') {
    return res.status(403).json({ error: 'Only clients can confirm jobs.' });
  }
  const db = store.load();
  const job = db.jobs.find((j) => j.id === req.params.id);
  if (!job) {
    return res.status(404).json({ error: 'Job not found.' });
  }
  if (job.clientId !== req.user.id) {
    return res.status(403).json({ error: 'That job is not yours.' });
  }
  if (job.status !== 'completed') {
    return res.status(409).json({ error: 'That job is not completed yet.' });
  }
  job.status = 'confirmed';
  job.confirmedAt = new Date().toISOString();
  store.save(db);
  return res.json({ job });
});

// GET /api/jobs/:id — signed-in user, own job only.
// A Guy requesting a client's job gets 403; a Client requesting another client's job gets 403.
app.get('/api/jobs/:id', requireAuth, (req, res) => {
  const db = store.load();
  const job = db.jobs.find((j) => j.id === req.params.id);
  if (!job) {
    return res.status(404).json({ error: 'Job not found.' });
  }
  if (job.clientId !== req.user.id) {
    return res.status(403).json({ error: 'That job is not yours.' });
  }
  return res.json({ job });
});

app.listen(PORT, () => {
  console.log(`I Know A Guy listening on port ${PORT}`);
});

// I Know A Guy — server (ACI-006: simulated payment — hold + release).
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

// POST /api/i-know-a-guy/signup — creates a user (role: guy | client) and returns a token.
// Body: { firstName, lastName, email?, phone, password, confirm, role, dob?, address? }
// ACI-010: email is optional (phone-only signup) — a pro's card may have no
// email. Phone is required and must be unique across users (login by phone
// needs it).
app.post('/api/i-know-a-guy/signup', (req, res) => {
  const body = req.body || {};
  const { firstName, lastName, email, phone, password, confirm, role, dob, address } = body;
  if (!firstName || !lastName || !phone || !password || !confirm) {
    return res.status(400).json({ error: 'First name, last name, phone, password and confirm password are required.' });
  }
  if (password !== confirm) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }
  if (email && !isEmail(email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }
  if (role !== 'guy' && role !== 'client') {
    return res.status(400).json({ error: 'Choose a role: Guy or Client.' });
  }
  const db = store.load();
  if (email && db.users.some((u) => u.email && u.email.toLowerCase() === email.toLowerCase())) {
    return res.status(409).json({ error: 'An account with that email already exists.' });
  }
  if (db.users.some((u) => u.phone === phone)) {
    return res.status(409).json({ error: 'An account with that phone number already exists.' });
  }
  const user = {
    id: nextUserId(db),
    firstName,
    lastName,
    email: email || null,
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

// POST /api/i-know-a-guy/login — email or phone + password check, returns a token.
// ACI-010: accepts { email, password } or { phone, password }. Email wins if
// both are given.
app.post('/api/i-know-a-guy/login', (req, res) => {
  const { email, phone, password } = req.body || {};
  if ((!email && !phone) || !password) {
    return res.status(400).json({ error: 'Email or phone, and password are required.' });
  }
  const db = store.load();
  const user = email
    ? db.users.find((u) => u.email && u.email.toLowerCase() === email.toLowerCase())
    : db.users.find((u) => u.phone === phone);
  if (!user || user.password !== password) {
    return res.status(401).json({ error: 'Invalid email, phone or password.' });
  }
  return res.json({ token: newToken(user.id), user: publicUser(user) });
});

// GET /api/i-know-a-guy/me — Authorization: Bearer <token> -> user, no password in response.
app.get('/api/i-know-a-guy/me', (req, res) => {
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

// ---------- pro directory (ACI-010) ----------
// Public — it is a directory. No token needed.

// GET /api/i-know-a-guy/categories — all services with lane + test price, so
// the pages (find-a-pro filter, post-job picker) never hardcode the list.
app.get('/api/i-know-a-guy/categories', (req, res) => {
  return res.json({
    categories: store.CATEGORIES.map((c) => ({
      name: c.name,
      lane: c.lane,
      price: store.SERVICE_PRICES[c.name],
    })),
  });
});

// GET /api/i-know-a-guy/pros — lists pros. ?trade=<category name> filters to
// pros whose trades include it (exact match); unknown trade -> empty list, 200.
app.get('/api/i-know-a-guy/pros', (req, res) => {
  const db = store.load();
  const trade = typeof req.query.trade === 'string' ? req.query.trade : '';
  const pros = trade
    ? db.pros.filter((p) => Array.isArray(p.trades) && p.trades.includes(trade))
    : db.pros;
  return res.json({ pros: pros.map(store.publicPro) });
});

// GET /api/i-know-a-guy/pros/:id — one pro. Missing -> 404.
app.get('/api/i-know-a-guy/pros/:id', (req, res) => {
  const db = store.load();
  const pro = db.pros.find((p) => p.id === req.params.id);
  if (!pro) {
    return res.status(404).json({ error: 'Pro not found.' });
  }
  return res.json({ pro: store.publicPro(pro) });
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

// POST /api/i-know-a-guy/jobs — signed-in Client only. Creates a job with status "open".
// Body: { car, service (any category name, or short form interior|exterior|full), location, when, notes? }
app.post('/api/i-know-a-guy/jobs', requireAuth, (req, res) => {
  if (req.user.role !== 'client') {
    return res.status(403).json({ error: 'Only clients can post jobs.' });
  }
  const body = req.body || {};
  const car = typeof body.car === 'string' ? body.car.trim() : '';
  const service = typeof body.service === 'string' ? body.service.trim() : '';
  const location = typeof body.location === 'string' ? body.location.trim() : '';
  const when = typeof body.when === 'string' ? body.when.trim() : '';
  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
  if (!car || !location || !when) {
    return res.status(400).json({ error: 'Car, location and when are required.' });
  }
  // Accept any category name (exact, case-insensitive) — detailing or
  // handyman (ACI-011) — or the short forms ("interior") for backward
  // compat; store the display label so the confirmation reads cleanly.
  // The pickup hold uses SERVICE_PRICES[service], so the exact category
  // name is what makes the handyman hold work.
  const serviceLower = service.toLowerCase();
  const category = store.CATEGORIES.find((c) => c.name.toLowerCase() === serviceLower);
  let serviceLabel;
  if (category) {
    serviceLabel = category.name;
  } else {
    const serviceKey = serviceLower.replace(/\s+detail$/, '');
    const SERVICE_LABELS = { interior: 'Interior Detail', exterior: 'Exterior Detail', full: 'Full Detail' };
    if (!Object.prototype.hasOwnProperty.call(SERVICE_LABELS, serviceKey)) {
      return res.status(400).json({ error: 'Choose a service from the list.' });
    }
    serviceLabel = SERVICE_LABELS[serviceKey];
  }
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

// GET /api/i-know-a-guy/jobs/mine — signed-in Client only. Lists only that client's jobs.
app.get('/api/i-know-a-guy/jobs/mine', requireAuth, (req, res) => {
  if (req.user.role !== 'client') {
    return res.status(403).json({ error: 'Only clients can list their jobs.' });
  }
  const db = store.load();
  const jobs = db.jobs.filter((j) => j.clientId === req.user.id);
  return res.json({ jobs });
});

// ---------- browse + pickup (ACI-004) ----------

// GET /api/i-know-a-guy/jobs/open — signed-in Guy only. Lists jobs with status "open", newest first.
app.get('/api/i-know-a-guy/jobs/open', requireAuth, (req, res) => {
  if (req.user.role !== 'guy') {
    return res.status(403).json({ error: 'Only guys can browse open jobs.' });
  }
  const db = store.load();
  const jobs = db.jobs
    .filter((j) => j.status === 'open')
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  return res.json({ jobs });
});

// GET /api/i-know-a-guy/jobs/accepted — signed-in Guy only. Lists jobs that Guy accepted.
app.get('/api/i-know-a-guy/jobs/accepted', requireAuth, (req, res) => {
  if (req.user.role !== 'guy') {
    return res.status(403).json({ error: 'Only guys can list accepted jobs.' });
  }
  const db = store.load();
  const jobs = db.jobs
    .filter((j) => j.status === 'accepted' && j.workerId === req.user.id)
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  return res.json({ jobs });
});

// POST /api/i-know-a-guy/jobs/:id/pickup — signed-in Guy only. An open job becomes
// "accepted", with workerId set to the Guy and an acceptedAt timestamp.
app.post('/api/i-know-a-guy/jobs/:id/pickup', requireAuth, (req, res) => {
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
  // ACI-006: a hold is authorized at accept. The client must have a payment
  // method on file; otherwise pickup is refused (402) — realistic behavior,
  // and the GVCA's end-to-end requires a hold at accept. Checked before the
  // job is mutated, so a 402 leaves the job open.
  const methods = db.paymentMethods.filter((m) => m.userId === job.clientId);
  const method = methods.find((m) => m.isDefault) || methods[0];
  if (!method) {
    return res.status(402).json({ error: 'Add a payment method before booking.' });
  }
  job.status = 'accepted';
  job.workerId = req.user.id;
  job.acceptedAt = new Date().toISOString();
  const payment = {
    id: store.nextPaymentId(db),
    jobId: job.id,
    clientId: job.clientId,
    workerId: req.user.id,
    methodId: method.id,
    methodBrand: method.brand,
    methodLast4: method.last4,
    amount: store.SERVICE_PRICES[job.service],
    currency: store.SERVICE_PRICE_CURRENCY,
    status: 'held',
    heldAt: new Date().toISOString(),
    releasedAt: null,
    createdAt: new Date().toISOString(),
  };
  db.payments.push(payment);
  store.save(db);
  return res.json({ job, payment: store.publicPayment(payment) });
});

// ---------- complete + confirm (ACI-005) ----------

// POST /api/i-know-a-guy/jobs/:id/complete — signed-in Guy only. An accepted job becomes
// "completed", with a completedAt timestamp. Check order: status first, then
// worker — an open job has no workerId, so completing it must be a 409
// (not accepted yet), not a 403.
app.post('/api/i-know-a-guy/jobs/:id/complete', requireAuth, (req, res) => {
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

// POST /api/i-know-a-guy/jobs/:id/confirm — signed-in Client only. A completed job becomes
// "confirmed", with a confirmedAt timestamp.
app.post('/api/i-know-a-guy/jobs/:id/confirm', requireAuth, (req, res) => {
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
  // ACI-006: release the hold at confirm (capture). If no held payment
  // exists the job still confirms — that case is recorded, not fatal.
  const payment = db.payments.find((p) => p.jobId === job.id && p.status === 'held');
  if (payment) {
    payment.status = 'released';
    payment.releasedAt = new Date().toISOString();
  }
  store.save(db);
  return res.json({ job, payment: payment ? store.publicPayment(payment) : null });
});

// GET /api/i-know-a-guy/jobs/:id — signed-in user, own job only.
// A Guy requesting a client's job gets 403; a Client requesting another client's job gets 403.
app.get('/api/i-know-a-guy/jobs/:id', requireAuth, (req, res) => {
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

// ---------- simulated payments (ACI-006) ----------
// Pretend money only. Test cards only. The full number and CVC never reach
// the store — the sim tokenizes on success (pm_test_… + last4 + brand).

// POST /api/i-know-a-guy/payments/methods — signed-in Client only. Adds a test card.
// Body: { number, expiry "MM/YY", cvc, name }. First method becomes default.
app.post('/api/i-know-a-guy/payments/methods', requireAuth, (req, res) => {
  if (req.user.role !== 'client') {
    return res.status(403).json({ error: 'Only clients can add a payment method.' });
  }
  const body = req.body || {};
  const number = store.digitsOnly(body.number);
  const expiry = typeof body.expiry === 'string' ? body.expiry.trim() : '';
  const cvc = typeof body.cvc === 'string' ? body.cvc.trim() : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!number || !expiry || !cvc || !name) {
    return res.status(400).json({ error: 'Card number, expiry, CVC and name on card are required.' });
  }
  if (number.length < 13 || number.length > 19) {
    return res.status(400).json({ error: 'Enter a valid card number.' });
  }
  if (number === store.DECLINE_CARD_NUMBER) {
    return res.status(402).json({ error: 'Your card was declined.', code: 'card_declined' });
  }
  if (!store.luhnCheck(number)) {
    return res.status(400).json({ error: 'Enter a valid card number.' });
  }
  if (!store.expiryValid(expiry)) {
    return res.status(400).json({ error: 'Enter a valid expiry date (MM/YY).' });
  }
  if (!store.cvcValid(cvc)) {
    return res.status(400).json({ error: 'Enter a valid CVC.' });
  }
  const db = store.load();
  const method = {
    id: store.nextMethodId(),
    userId: req.user.id,
    brand: store.detectBrand(number),
    last4: number.slice(-4),
    expiry,
    name,
    isDefault: !db.paymentMethods.some((m) => m.userId === req.user.id),
    createdAt: new Date().toISOString(),
  };
  db.paymentMethods.push(method);
  store.save(db);
  return res.status(201).json({ method: store.publicMethod(method) });
});

// GET /api/i-know-a-guy/payments/methods — signed-in Client only. Lists only their methods.
app.get('/api/i-know-a-guy/payments/methods', requireAuth, (req, res) => {
  if (req.user.role !== 'client') {
    return res.status(403).json({ error: 'Only clients can list payment methods.' });
  }
  const db = store.load();
  const methods = db.paymentMethods
    .filter((m) => m.userId === req.user.id)
    .map(store.publicMethod);
  return res.json({ methods });
});

// GET /api/i-know-a-guy/payments/job/:id — the job's client or worker. Shows the payment
// record (status held/released, amount, method last4 + brand, timestamps).
app.get('/api/i-know-a-guy/payments/job/:id', requireAuth, (req, res) => {
  const db = store.load();
  const job = db.jobs.find((j) => j.id === req.params.id);
  if (!job) {
    return res.status(404).json({ error: 'Job not found.' });
  }
  if (job.clientId !== req.user.id && job.workerId !== req.user.id) {
    return res.status(403).json({ error: 'That payment is not yours.' });
  }
  const payment = db.payments.find((p) => p.jobId === job.id);
  if (!payment) {
    return res.status(404).json({ error: 'No payment for this job yet.' });
  }
  return res.json({ payment: store.publicPayment(payment) });
});

// ---------- ratings + minimal admin view (ACI-007) ----------

// POST /api/i-know-a-guy/jobs/:id/rating — signed-in Client only, must be the job's
// client, job must be "confirmed". One rating per job.
// Body: { stars: 1-5 integer, comment?: string }.
app.post('/api/i-know-a-guy/jobs/:id/rating', requireAuth, (req, res) => {
  if (req.user.role !== 'client') {
    return res.status(403).json({ error: 'Only clients can rate jobs.' });
  }
  const db = store.load();
  const job = db.jobs.find((j) => j.id === req.params.id);
  if (!job) {
    return res.status(404).json({ error: 'Job not found.' });
  }
  if (job.clientId !== req.user.id) {
    return res.status(403).json({ error: 'That job is not yours.' });
  }
  const body = req.body || {};
  const stars = body.stars;
  if (typeof stars !== 'number' || !Number.isInteger(stars) || stars < 1 || stars > 5) {
    return res.status(400).json({ error: 'Stars must be a whole number from 1 to 5.' });
  }
  if (job.status !== 'confirmed') {
    return res.status(409).json({ error: 'That job is not confirmed yet.' });
  }
  if (db.ratings.some((r) => r.jobId === job.id)) {
    return res.status(409).json({ error: 'That job already has a rating.' });
  }
  const comment = typeof body.comment === 'string' ? body.comment.trim() : '';
  const rating = {
    id: store.nextRatingId(db),
    jobId: job.id,
    clientId: job.clientId,
    workerId: job.workerId || null,
    stars,
    comment,
    createdAt: new Date().toISOString(),
  };
  db.ratings.push(rating);
  store.save(db);
  return res.status(201).json({ rating: store.publicRating(rating) });
});

// GET /api/i-know-a-guy/ratings/worker/:workerId — any signed-in user. The worker's
// ratings + average stars (1 decimal) + count. Unknown worker -> 404.
app.get('/api/i-know-a-guy/ratings/worker/:workerId', requireAuth, (req, res) => {
  const db = store.load();
  const worker = db.users.find((u) => u.id === req.params.workerId);
  if (!worker) {
    return res.status(404).json({ error: 'Worker not found.' });
  }
  const ratings = db.ratings
    .filter((r) => r.workerId === req.params.workerId)
    .map(store.publicRating);
  const count = ratings.length;
  const average = count
    ? Math.round((ratings.reduce((sum, r) => sum + r.stars, 0) / count) * 10) / 10
    : null;
  return res.json({
    worker: { id: worker.id, firstName: worker.firstName, lastName: worker.lastName, role: worker.role },
    ratings,
    average,
    count,
  });
});

// GET /api/i-know-a-guy/admin/overview — any signed-in user (test build, no admin role).
// Read-only counts: users, jobs, payments, ratings.
app.get('/api/i-know-a-guy/admin/overview', requireAuth, (req, res) => {
  const db = store.load();
  const jobsByStatus = { open: 0, accepted: 0, completed: 0, confirmed: 0 };
  db.jobs.forEach((j) => {
    if (Object.prototype.hasOwnProperty.call(jobsByStatus, j.status)) {
      jobsByStatus[j.status] += 1;
    }
  });
  const heldPayments = db.payments.filter((p) => p.status === 'held');
  const releasedPayments = db.payments.filter((p) => p.status === 'released');
  const totalReleasedAmount = releasedPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
  const ratingCount = db.ratings.length;
  const ratingsAverage = ratingCount
    ? Math.round((db.ratings.reduce((sum, r) => sum + r.stars, 0) / ratingCount) * 10) / 10
    : null;
  return res.json({
    users: {
      total: db.users.length,
      clients: db.users.filter((u) => u.role === 'client').length,
      guys: db.users.filter((u) => u.role === 'guy').length,
    },
    jobs: {
      total: db.jobs.length,
      byStatus: jobsByStatus,
    },
    payments: {
      total: db.payments.length,
      held: heldPayments.length,
      released: releasedPayments.length,
      totalReleasedAmount,
      currency: store.SERVICE_PRICE_CURRENCY,
    },
    ratings: {
      total: ratingCount,
      average: ratingsAverage,
    },
  });
});

app.listen(PORT, () => {
  console.log(`I Know A Guy listening on port ${PORT}`);
});

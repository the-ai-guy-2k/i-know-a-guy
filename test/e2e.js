// ACI-008 — end-to-end test for I Know A Guy.
// Plain Node, no dependencies. Starts the real server on a test port against
// a FRESH db (empty collections + the committed Abel seed pro, ACI-010), runs
// the full GVCA flow plus the main error cases, and restores data/db.json
// afterwards. Exits 0 on pass, 1 on any failure.
//
// Run: npm test
'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DB_PATH = path.join(ROOT, 'data', 'db.json');
const PORT = 3456;
const BASE = `http://127.0.0.1:${PORT}`;
// ACI-010: the fresh store carries the committed Abel seed pro (the seed is
// committed data, not test data), and nothing else.
const ABEL_SEED = {
  id: 'p-0001',
  name: 'Abel Rodriquez',
  phone: '(904) 525-0954',
  tagline: 'All yuo Need in Quality and Service Guaranteed',
  trades: ['A/C Repair & Installation', 'Remodeling', 'Plumbing', 'Electrical', 'Welding', 'Granite', 'Fences', 'Floors', 'Concrete', 'Pavers', 'Bathroom Remodeling', 'Kitchen Remodeling'],
  freeEstimates: true,
  createdAt: '2026-12-05T00:00:00.000Z',
};
const EMPTY_SCHEMA = JSON.stringify({ jobs: [], payments: [], ratings: [], users: [], pros: [ABEL_SEED] }) + '\n';

let passed = 0;
let failed = 0;
const failures = [];

function check(name, cond, detail) {
  if (cond) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`  FAIL  ${name}${detail !== undefined ? ` — ${detail}` : ''}`);
  }
}

async function req(method, p, token, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + p, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

async function waitForServer(child, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      const res = await fetch(BASE + '/');
      if (res.status === 200) return true;
    } catch {
      // not up yet
    }
    if (Date.now() > deadline) return false;
    if (child.exitCode !== null) return false;
    await new Promise((r) => setTimeout(r, 250));
  }
}

async function main() {
  const originalDb = fs.readFileSync(DB_PATH, 'utf8');
  fs.writeFileSync(DB_PATH, EMPTY_SCHEMA, 'utf8');

  const child = spawn('node', ['server.js'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  child.stdout.on('data', (d) => { serverLog += d; });
  child.stderr.on('data', (d) => { serverLog += d; });

  try {
    const up = await waitForServer(child, 15000);
    check('server starts and serves /', up, serverLog.slice(-500));

    console.log('— signup —');
    const client = await req('POST', '/api/i-know-a-guy/signup', null, {
      firstName: 'Test', lastName: 'Client', email: 'e2e-client@test.local',
      phone: '9045550800', password: '1234', confirm: '1234', role: 'client',
    });
    check('client signup → 201', client.status === 201, `got ${client.status}`);
    const clientToken = client.json && client.json.token;
    check('client signup returns a token', typeof clientToken === 'string' && clientToken.length > 0);

    const guy = await req('POST', '/api/i-know-a-guy/signup', null, {
      firstName: 'Test', lastName: 'Guy', email: 'e2e-guy@test.local',
      phone: '9045550801', password: '1234', confirm: '1234', role: 'guy',
    });
    check('guy signup → 201', guy.status === 201, `got ${guy.status}`);
    const guyToken = guy.json && guy.json.token;
    const guyId = guy.json && guy.json.user && guy.json.user.id;

    const client2 = await req('POST', '/api/i-know-a-guy/signup', null, {
      firstName: 'Test', lastName: 'Client2', email: 'e2e-client2@test.local',
      phone: '9045550802', password: '1234', confirm: '1234', role: 'client',
    });
    check('second client signup → 201', client2.status === 201, `got ${client2.status}`);
    const client2Token = client2.json && client2.json.token;

    console.log('— phone-only signup + login (ACI-010) —');
    const phoneOnly = await req('POST', '/api/i-know-a-guy/signup', null, {
      firstName: 'Phone', lastName: 'Only',
      phone: '9045550803', password: '1234', confirm: '1234', role: 'client',
    });
    check('phone-only signup → 201, email null', phoneOnly.status === 201 && phoneOnly.json && phoneOnly.json.user
      && phoneOnly.json.user.email === null && phoneOnly.json.user.phone === '9045550803',
      `got ${phoneOnly.status} ${JSON.stringify(phoneOnly.json)}`);

    const phoneLogin = await req('POST', '/api/i-know-a-guy/login', null, {
      phone: '9045550803', password: '1234',
    });
    check('login by phone → 200 with token', phoneLogin.status === 200 && phoneLogin.json
      && typeof phoneLogin.json.token === 'string' && phoneLogin.json.token.length > 0,
      `got ${phoneLogin.status} ${JSON.stringify(phoneLogin.json)}`);

    const dupPhone = await req('POST', '/api/i-know-a-guy/signup', null, {
      firstName: 'Dup', lastName: 'Phone', email: 'dup-phone@test.local',
      phone: '9045550803', password: '1234', confirm: '1234', role: 'client',
    });
    check('duplicate phone signup → 409', dupPhone.status === 409, `got ${dupPhone.status}`);

    const badPhoneLogin = await req('POST', '/api/i-know-a-guy/login', null, {
      phone: '9045550803', password: 'wrong',
    });
    check('login by phone, wrong password → 401', badPhoneLogin.status === 401,
      `got ${badPhoneLogin.status}`);

    const emailLogin = await req('POST', '/api/i-know-a-guy/login', null, {
      email: 'e2e-client@test.local', password: '1234',
    });
    check('email login still works → 200 with token', emailLogin.status === 200 && emailLogin.json
      && typeof emailLogin.json.token === 'string' && emailLogin.json.token.length > 0,
      `got ${emailLogin.status} ${JSON.stringify(emailLogin.json)}`);

    console.log('— pro directory (ACI-010) —');
    const pros = await req('GET', '/api/i-know-a-guy/pros', null);
    check('GET /api/pros lists Abel with verbatim tagline', pros.status === 200 && pros.json && pros.json.pros
      && pros.json.pros.length === 1 && pros.json.pros[0].name === 'Abel Rodriquez'
      && pros.json.pros[0].phone === '(904) 525-0954'
      && pros.json.pros[0].tagline === 'All yuo Need in Quality and Service Guaranteed'
      && pros.json.pros[0].freeEstimates === true
      && JSON.stringify(pros.json.pros[0].trades) === JSON.stringify(ABEL_SEED.trades),
      `got ${pros.status} ${JSON.stringify(pros.json)}`);

    const plumbing = await req('GET', '/api/i-know-a-guy/pros?trade=Plumbing', null);
    check('?trade=Plumbing returns Abel', plumbing.status === 200 && plumbing.json && plumbing.json.pros
      && plumbing.json.pros.length === 1 && plumbing.json.pros[0].id === 'p-0001',
      `got ${plumbing.status} ${JSON.stringify(plumbing.json)}`);

    const roofing = await req('GET', '/api/i-know-a-guy/pros?trade=Roofing', null);
    check('?trade=Roofing returns empty', roofing.status === 200 && roofing.json && roofing.json.pros
      && roofing.json.pros.length === 0,
      `got ${roofing.status} ${JSON.stringify(roofing.json)}`);

    const onePro = await req('GET', '/api/i-know-a-guy/pros/p-0001', null);
    check('GET /api/pros/p-0001 → 200 Abel', onePro.status === 200 && onePro.json && onePro.json.pro
      && onePro.json.pro.id === 'p-0001' && onePro.json.pro.name === 'Abel Rodriquez',
      `got ${onePro.status} ${JSON.stringify(onePro.json)}`);

    const missingPro = await req('GET', '/api/i-know-a-guy/pros/p-9999', null);
    check('missing pro → 404', missingPro.status === 404, `got ${missingPro.status}`);

    console.log('— error cases: roles + cards —');
    const guyPosts = await req('POST', '/api/i-know-a-guy/jobs', guyToken, {
      car: '2021 Honda Accord', service: 'Full Detail', location: '3403 Peach Dr', when: '2026-12-05T10:30',
    });
    check('guy posting a job → 403', guyPosts.status === 403, `got ${guyPosts.status}`);

    const badLuhn = await req('POST', '/api/i-know-a-guy/payments/methods', clientToken, {
      number: '4242424242424241', expiry: '12/28', cvc: '123', name: 'Test Client',
    });
    check('bad-Luhn card → 400', badLuhn.status === 400, `got ${badLuhn.status}`);

    const decline = await req('POST', '/api/i-know-a-guy/payments/methods', clientToken, {
      number: '4000000000000002', expiry: '12/28', cvc: '123', name: 'Test Client',
    });
    check('test-decline card → 402 card_declined', decline.status === 402 && decline.json && decline.json.code === 'card_declined',
      `got ${decline.status} ${JSON.stringify(decline.json)}`);

    console.log('— payment method + jobs —');
    const card = await req('POST', '/api/i-know-a-guy/payments/methods', clientToken, {
      number: '4242 4242 4242 4242', expiry: '12/28', cvc: '123', name: 'Test Client',
    });
    check('valid test card → 201, tokenized', card.status === 201 && card.json && card.json.method
      && String(card.json.method.id).startsWith('pm_test_') && card.json.method.last4 === '4242',
      `got ${card.status} ${JSON.stringify(card.json)}`);

    const job1 = await req('POST', '/api/i-know-a-guy/jobs', clientToken, {
      car: '2021 Honda Accord', service: 'Full Detail', location: '3403 Peach Dr',
      when: '2026-12-05T10:30', notes: 'Dog hair in the back seat.',
    });
    check('client posts Full Detail job → 201 open', job1.status === 201 && job1.json && job1.json.job
      && job1.json.job.status === 'open' && job1.json.job.service === 'Full Detail',
      `got ${job1.status} ${JSON.stringify(job1.json)}`);
    const jobId = job1.json && job1.json.job && job1.json.job.id;

    const job2 = await req('POST', '/api/i-know-a-guy/jobs', client2Token, {
      car: '2018 Toyota Camry', service: 'Interior Detail', location: '500 Riverside Ave',
      when: '2026-12-07T14:00',
    });
    check('second client posts Interior job → 201 open', job2.status === 201 && job2.json && job2.json.job
      && job2.json.job.status === 'open', `got ${job2.status}`);
    const job2Id = job2.json && job2.json.job && job2.json.job.id;

    console.log('— browse + pickup (hold) —');
    const open = await req('GET', '/api/i-know-a-guy/jobs/open', guyToken);
    check('guy lists open jobs → 2 jobs', open.status === 200 && open.json && open.json.jobs
      && open.json.jobs.length === 2, `got ${open.status} ${JSON.stringify(open.json)}`);

    const pickupNoMethod = await req('POST', `/api/i-know-a-guy/jobs/${job2Id}/pickup`, guyToken);
    check('pickup without a payment method → 402', pickupNoMethod.status === 402,
      `got ${pickupNoMethod.status}`);
    const openAfter402 = await req('GET', '/api/i-know-a-guy/jobs/open', guyToken);
    check('job stays open after 402 pickup', openAfter402.json && openAfter402.json.jobs
      .some((j) => j.id === job2Id && j.status === 'open'));

    const pickup = await req('POST', `/api/i-know-a-guy/jobs/${jobId}/pickup`, guyToken);
    check('guy picks up job → 200 accepted', pickup.status === 200 && pickup.json && pickup.json.job
      && pickup.json.job.status === 'accepted', `got ${pickup.status} ${JSON.stringify(pickup.json)}`);
    check('hold created at accept: amount 149, status held', pickup.json && pickup.json.payment
      && pickup.json.payment.status === 'held' && pickup.json.payment.amount === 149,
      `got ${JSON.stringify(pickup.json && pickup.json.payment)}`);

    console.log('— complete + confirm (release) —');
    const done = await req('POST', `/api/i-know-a-guy/jobs/${jobId}/complete`, guyToken);
    check('guy marks done → 200 completed', done.status === 200 && done.json && done.json.job
      && done.json.job.status === 'completed', `got ${done.status}`);

    const confirmed = await req('POST', `/api/i-know-a-guy/jobs/${jobId}/confirm`, clientToken);
    check('client confirms → 200 confirmed', confirmed.status === 200 && confirmed.json && confirmed.json.job
      && confirmed.json.job.status === 'confirmed', `got ${confirmed.status}`);
    check('hold released at confirm', confirmed.json && confirmed.json.payment
      && confirmed.json.payment.status === 'released' && !!confirmed.json.payment.releasedAt,
      `got ${JSON.stringify(confirmed.json && confirmed.json.payment)}`);

    console.log('— rating + worker average + admin —');
    const rating = await req('POST', `/api/i-know-a-guy/jobs/${jobId}/rating`, clientToken, {
      stars: 5, comment: 'Great detail, car looks brand new.',
    });
    check('client rates confirmed job → 201, 5 stars', rating.status === 201 && rating.json && rating.json.rating
      && rating.json.rating.stars === 5, `got ${rating.status} ${JSON.stringify(rating.json)}`);

    const workerRatings = await req('GET', `/api/i-know-a-guy/ratings/worker/${guyId}`, clientToken);
    check('worker average is 5 across 1 rating', workerRatings.status === 200 && workerRatings.json
      && workerRatings.json.average === 5 && workerRatings.json.count === 1,
      `got ${workerRatings.status} ${JSON.stringify(workerRatings.json)}`);

    const overview = await req('GET', '/api/i-know-a-guy/admin/overview', clientToken);
    const o = overview.json || {};
    check('admin overview: 4 users (3 clients, 1 guy)', overview.status === 200 && o.users
      && o.users.total === 4 && o.users.clients === 3 && o.users.guys === 1,
      `got ${JSON.stringify(o.users)}`);
    check('admin overview: 2 jobs (1 open, 1 confirmed)', o.jobs && o.jobs.total === 2
      && o.jobs.byStatus && o.jobs.byStatus.open === 1 && o.jobs.byStatus.confirmed === 1,
      `got ${JSON.stringify(o.jobs)}`);
    check('admin overview: 1 payment released, total $149', o.payments && o.payments.total === 1
      && o.payments.released === 1 && o.payments.held === 0 && o.payments.totalReleasedAmount === 149,
      `got ${JSON.stringify(o.payments)}`);
    check('admin overview: 1 rating, average 5', o.ratings && o.ratings.total === 1 && o.ratings.average === 5,
      `got ${JSON.stringify(o.ratings)}`);

    console.log('— categories + handyman lane (ACI-011) —');
    const cats = await req('GET', '/api/i-know-a-guy/categories', null);
    check('GET /api/categories → 44 with lane + price', cats.status === 200 && cats.json && cats.json.categories
      && cats.json.categories.length === 44
      && cats.json.categories.every((c) => typeof c.name === 'string'
        && (c.lane === 'detailing' || c.lane === 'handyman') && typeof c.price === 'number')
      && cats.json.categories.filter((c) => c.lane === 'detailing').length === 3
      && cats.json.categories.filter((c) => c.lane === 'handyman').length === 41,
      `got ${cats.status} ${JSON.stringify(cats.json && cats.json.categories && cats.json.categories.length)}`);

    const badService = await req('POST', '/api/i-know-a-guy/jobs', clientToken, {
      car: '2021 Honda Accord', service: 'Moon Landscaping', location: '3403 Peach Dr',
      when: '2026-12-08T10:00',
    });
    check('invalid service → 400', badService.status === 400, `got ${badService.status}`);

    const plumbJob = await req('POST', '/api/i-know-a-guy/jobs', clientToken, {
      car: 'House — kitchen sink', service: 'Plumbing', location: '3403 Peach Dr',
      when: '2026-12-08T10:00', notes: 'Leaky kitchen sink.',
    });
    check('client posts Plumbing job → 201 open', plumbJob.status === 201 && plumbJob.json && plumbJob.json.job
      && plumbJob.json.job.status === 'open' && plumbJob.json.job.service === 'Plumbing',
      `got ${plumbJob.status} ${JSON.stringify(plumbJob.json)}`);
    const plumbId = plumbJob.json && plumbJob.json.job && plumbJob.json.job.id;

    const plumbPickup = await req('POST', `/api/i-know-a-guy/jobs/${plumbId}/pickup`, guyToken);
    check('guy picks up Plumbing job → 200, hold $99', plumbPickup.status === 200 && plumbPickup.json && plumbPickup.json.job
      && plumbPickup.json.job.status === 'accepted' && plumbPickup.json.payment
      && plumbPickup.json.payment.status === 'held' && plumbPickup.json.payment.amount === 99,
      `got ${plumbPickup.status} ${JSON.stringify(plumbPickup.json && plumbPickup.json.payment)}`);

    const plumbDone = await req('POST', `/api/i-know-a-guy/jobs/${plumbId}/complete`, guyToken);
    check('guy marks Plumbing job done → 200 completed', plumbDone.status === 200 && plumbDone.json && plumbDone.json.job
      && plumbDone.json.job.status === 'completed', `got ${plumbDone.status}`);

    const plumbConfirmed = await req('POST', `/api/i-know-a-guy/jobs/${plumbId}/confirm`, clientToken);
    check('client confirms Plumbing job → 200 confirmed', plumbConfirmed.status === 200 && plumbConfirmed.json && plumbConfirmed.json.job
      && plumbConfirmed.json.job.status === 'confirmed' && plumbConfirmed.json.payment
      && plumbConfirmed.json.payment.status === 'released' && !!plumbConfirmed.json.payment.releasedAt,
      `got ${plumbConfirmed.status} ${JSON.stringify(plumbConfirmed.json && plumbConfirmed.json.payment)}`);
    const plumbPayment = await req('GET', `/api/i-know-a-guy/payments/job/${plumbId}`, clientToken);
    check('Plumbing payment released $99', plumbPayment.status === 200 && plumbPayment.json && plumbPayment.json.payment
      && plumbPayment.json.payment.status === 'released' && plumbPayment.json.payment.amount === 99,
      `got ${plumbPayment.status} ${JSON.stringify(plumbPayment.json)}`);

    const roofJob = await req('POST', '/api/i-know-a-guy/jobs', clientToken, {
      car: 'House — roof', service: 'Roofing', location: '3403 Peach Dr',
      when: '2026-12-09T09:00', notes: 'Missing shingles.',
    });
    check('client posts Roofing job → 201 open', roofJob.status === 201 && roofJob.json && roofJob.json.job
      && roofJob.json.job.status === 'open' && roofJob.json.job.service === 'Roofing',
      `got ${roofJob.status} ${JSON.stringify(roofJob.json)}`);
    const roofId = roofJob.json && roofJob.json.job && roofJob.json.job.id;

    const roofPickup = await req('POST', `/api/i-know-a-guy/jobs/${roofId}/pickup`, guyToken);
    check('guy picks up Roofing job → 200, hold $149', roofPickup.status === 200 && roofPickup.json && roofPickup.json.job
      && roofPickup.json.job.status === 'accepted' && roofPickup.json.payment
      && roofPickup.json.payment.status === 'held' && roofPickup.json.payment.amount === 149,
      `got ${roofPickup.status} ${JSON.stringify(roofPickup.json && roofPickup.json.payment)}`);

    console.log('— pages load —');
    for (const page of ['/', '/signup.html', '/post-job.html', '/browse.html', '/my-jobs.html', '/payment.html', '/admin.html', '/find-a-pro.html']) {
      const res = await fetch(BASE + page);
      check(`GET ${page} → 200`, res.status === 200, `got ${res.status}`);
    }

    console.log('— store hygiene —');
    const dbRaw = fs.readFileSync(DB_PATH, 'utf8');
    check('no full card number stored', !dbRaw.includes('4242424242424242'));
    check('no CVC stored', !dbRaw.includes('"cvc"'));
  } finally {
    if (child.exitCode === null) {
      child.kill('SIGTERM');
      await new Promise((resolve) => {
        const t = setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* already dead */ } resolve(); }, 3000);
        child.once('exit', () => { clearTimeout(t); resolve(); });
      });
    }
    fs.writeFileSync(DB_PATH, originalDb, 'utf8');
  }

  console.log(`\n${passed} passed, ${failed} failed${failures.length ? ` — failures: ${failures.join(', ')}` : ''}`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('TEST RUNNER ERROR:', err);
  // data/db.json is only ever written inside main()'s try/finally, which
  // restores the original bytes — nothing to repair here.
  process.exit(1);
});

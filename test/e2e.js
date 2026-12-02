// ACI-008 — end-to-end test for I Know A Guy.
// Plain Node, no dependencies. Starts the real server on a test port against
// a FRESH empty db, runs the full GVCA flow plus the main error cases, and
// restores data/db.json afterwards. Exits 0 on pass, 1 on any failure.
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
const EMPTY_SCHEMA = '{"jobs":[],"payments":[],"ratings":[],"users":[]}\n';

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
    check('admin overview: 3 users (2 clients, 1 guy)', overview.status === 200 && o.users
      && o.users.total === 3 && o.users.clients === 2 && o.users.guys === 1,
      `got ${JSON.stringify(o.users)}`);
    check('admin overview: 2 jobs (1 open, 1 confirmed)', o.jobs && o.jobs.total === 2
      && o.jobs.byStatus && o.jobs.byStatus.open === 1 && o.jobs.byStatus.confirmed === 1,
      `got ${JSON.stringify(o.jobs)}`);
    check('admin overview: 1 payment released, total $149', o.payments && o.payments.total === 1
      && o.payments.released === 1 && o.payments.held === 0 && o.payments.totalReleasedAmount === 149,
      `got ${JSON.stringify(o.payments)}`);
    check('admin overview: 1 rating, average 5', o.ratings && o.ratings.total === 1 && o.ratings.average === 5,
      `got ${JSON.stringify(o.ratings)}`);

    console.log('— pages load —');
    for (const page of ['/', '/signup.html', '/post-job.html', '/browse.html', '/my-jobs.html', '/payment.html', '/admin.html']) {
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

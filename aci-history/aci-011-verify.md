# ACI-011 — Verify

**Branch:** `aci-011-find-a-pro`
**PR:** https://github.com/the-ai-guy-2k/i-know-a-guy/pull/10 (open, not merged)

## 1. node --check (changed files)

```
node --check server.js && node --check test/e2e.js && node --check src/services/ikagStore.js
node --check: all OK
```

## 2. npm test — full output (exit 0)

```
> i-know-a-guy@0.1.0 test
> node test/e2e.js

  PASS  server starts and serves /
— signup —
  PASS  client signup → 201
  PASS  client signup returns a token
  PASS  guy signup → 201
  PASS  second client signup → 201
— phone-only signup + login (ACI-010) —
  PASS  phone-only signup → 201, email null
  PASS  login by phone → 200 with token
  PASS  duplicate phone signup → 409
  PASS  login by phone, wrong password → 401
  PASS  email login still works → 200 with token
— pro directory (ACI-010) —
  PASS  GET /api/pros lists Abel with verbatim tagline
  PASS  ?trade=Plumbing returns Abel
  PASS  ?trade=Roofing returns empty
  PASS  GET /api/pros/p-0001 → 200 Abel
  PASS  missing pro → 404
— error cases: roles + cards —
  PASS  guy posting a job → 403
  PASS  bad-Luhn card → 400
  PASS  test-decline card → 402 card_declined
— payment method + jobs —
  PASS  valid test card → 201, tokenized
  PASS  client posts Full Detail job → 201 open
  PASS  second client posts Interior job → 201 open
— browse + pickup (hold) —
  PASS  guy lists open jobs → 2 jobs
  PASS  pickup without a payment method → 402
  PASS  job stays open after 402 pickup
  PASS  guy picks up job → 200 accepted
  PASS  hold created at accept: amount 149, status held
— complete + confirm (release) —
  PASS  guy marks done → 200 completed
  PASS  client confirms → 200 confirmed
  PASS  hold released at confirm
— rating + worker average + admin —
  PASS  client rates confirmed job → 201, 5 stars
  PASS  worker average is 5 across 1 rating
  PASS  admin overview: 4 users (3 clients, 1 guy)
  PASS  admin overview: 2 jobs (1 open, 1 confirmed)
  PASS  admin overview: 1 payment released, total $149
  PASS  admin overview: 1 rating, average 5
— categories + handyman lane (ACI-011) —
  PASS  GET /api/categories → 44 with lane + price
  PASS  invalid service → 400
  PASS  client posts Plumbing job → 201 open
  PASS  guy picks up Plumbing job → 200, hold $99
  PASS  guy marks Plumbing job done → 200 completed
  PASS  client confirms Plumbing job → 200 confirmed
  PASS  Plumbing payment released $99
  PASS  client posts Roofing job → 201 open
  PASS  guy picks up Roofing job → 200, hold $149
— pages load —
  PASS  GET / → 200
  PASS  GET /signup.html → 200
  PASS  GET /post-job.html → 200
  PASS  GET /browse.html → 200
  PASS  GET /my-jobs.html → 200
  PASS  GET /payment.html → 200
  PASS  GET /admin.html → 200
  PASS  GET /find-a-pro.html → 200
— store hygiene —
  PASS  no full card number stored
  PASS  no CVC stored

54 passed, 0 failed
EXIT=0
```

## 3. curl verification (live server, port 3459, absolute path start, killed by PID)

Server started: `PORT=3459 node /home/hatch/workspace/your_files/i-know-a-guy-build/repo/server.js`, `GET / -> 200` (waitForServer equivalent — curls below all answered).

```
--- 1. GET /api/i-know-a-guy/categories
count 44 | Plumbing [{'name': 'Plumbing', 'lane': 'handyman', 'price': 99}] | Roofing [{'name': 'Roofing', 'lane': 'handyman', 'price': 149}] | lanes {'detailing': 3, 'handyman': 41}
--- 2. GET /find-a-pro.html
200
All trades / Find a Pro / No pros listed for this trade yet.
--- 3. GET /api/i-know-a-guy/pros?trade=Plumbing
count 1 name Abel Rodriquez
--- 4. signup client + guy
tokens: client 6500622d... guy 31113c04...
--- 5. add card (4242...)
201
--- 6. invalid service (Moon Landscaping)
400
--- 7. post Plumbing job
{"job":{"id":"j-0001","clientId":"u-0001","car":"House — kitchen sink","service":"Plumbing","location":"3403 Peach Dr","when":"2026-12-08T10:00","notes":"Leaky sink.","status":"open","createdAt":"2026-12-05T18:06:49.845Z"}}
job id: j-0001
--- 8. pickup Plumbing (hold)
job accepted payment held 99
--- 9. complete + confirm
complete 200
confirm job confirmed payment released 99 releasedAt set: True
--- 10. post Roofing + pickup hold
roof job accepted payment held 149
--- 11. post-job picker renders from API (page HTML)
  /api/i-know-a-guy/categories
  loadServices
  pkg-price
```

Server killed by PID; port 3459 confirmed free afterwards (`ss` clean).

## 4. find-a-pro.html static checks (exported file, 13,776 bytes)

- `var API = '/api/i-know-a-guy'`; fetches `API + '/pros'` and `API + '/categories'`.
- Filter: `<select id="trade-filter">` with `<option value="">All trades</option>`; options built from categories.
- `url += '?trade=' + encodeURIComponent(trade)` on filter change.
- Empty state: `No pros listed for this trade yet.`; detail view + `Back to all pros` button.
- `phone.href = 'tel:' + String(pro.phone).replace(/[^+\d]/g, '')`.
- "Free estimates" badge; navy `--navy: #182941`; DM Sans font-family.

## 5. Artifact build verification (builder's own audit, returned with the build)

- Audit passed with no fix-before-attesting items and no layout overflow on desktop or mobile.
- The audit sandbox blocks the `/api/i-know-a-guy/*` routes and Google Fonts by egress lockdown, so the audit captures show the page's error state — which rendered correctly ("The directory couldn't be reached. Please try again later.").
- Full behavior verified separately by the builder: served the exact page locally with a mock API in headless Chromium and drove every flow — dropdown built as All trades + category names in order; both mock pros rendered with name, tagline, chips, and the Free estimates badge only on the pro with freeEstimates true; filtering to a trade re-fetched and showed only matching pros; filtering to an empty trade showed "No pros listed for this trade yet."; clicking a card opened the detail view with all trades and a tel: href normalized to digits; "Back to all pros" returned to the full list; API down → error line appeared.
- DM Sans loads from Google Fonts on the real deployment (blocked only in the audit sandbox).

## 6. db.json state after tests (committed seed — test data never commits)

```
{"jobs":[],"payments":[],"pros":[{"createdAt":"2026-12-05T00:00:00.000Z","freeEstimates":true,"id":"p-0001","name":"Abel Rodriquez","phone":"(904) 525-0954","tagline":"All yuo Need in Quality and Service Guaranteed","trades":["A/C Repair & Installation","Remodeling","Plumbing","Electrical","Welding","Granite","Fences","Floors","Concrete","Pavers","Bathroom Remodeling","Kitchen Remodeling"]}],"ratings":[],"users":[]}
```

Verified: users 0, jobs 0, pros 1 (Abel seed). The e2e run restores this exact file afterwards; the curl run's db was reset with `git checkout -- data/db.json`.

## 7. Git state at report time

```
 M README.md
 M public/index.html
 M public/post-job.html
 M server.js
 M test/e2e.js
?? aci-history/aci-011.md
?? public/find-a-pro.html
```

(All committed on `aci-011-find-a-pro`, pushed; PR #10 open.)

## 8. Flags / notes

- No execution-risk flag fired on this ACI (no approval cards appeared during the work).
- One grep false alarm during verification: `grep -c "api/i-know-a-guy/pros"` returned 0 because the page builds the URL as `API + '/pros'` with `var API = '/api/i-know-a-guy'` — the fetches are present, confirmed by the §4 checks.
- No workflow files touched. No Droplet work. No new dependencies.

# ACI-002 Verify — Sign-up front door

## Method

Local server: `node server.js` on port 3000 ("I Know A Guy listening on
port 3000"). `node --check server.js` passed before starting. All curls
below ran against the local server. Tokens are 64-hex-char random values;
shown truncated as `<token>` in this record (full values were in the live
terminal output). After verification the server was stopped (port 3000
free) and `data/db.json` was reset to the committed empty schema.

## Page loads

```
== 1. GET / ==
HTTP 200

== 2. GET /signup.html ==
HTTP 200
href="/signup.html"        (found in the served index page)
```

## Signup — Guy (password 1234)

```
== 3. POST /api/signup Guy ==
{"token":"<token>","user":{"id":"u-0001","firstName":"Marcus","lastName":"Test","email":"marcus.guy@test.local","phone":"9045550101","dob":null,"address":null,"role":"guy","createdAt":"2026-12-02T14:41:06.030Z"}}
HTTP 201
```

## Signup — Client (password 1234, optional DOB + address filled)

```
== 4. POST /api/signup Client ==
{"token":"<token>","user":{"id":"u-0002","firstName":"Dana","lastName":"Test","email":"dana.client@test.local","phone":"9045550102","dob":"1982-02-05","address":"3403 Peach Dr","role":"client","createdAt":"2026-12-02T14:41:06.044Z"}}
HTTP 201
```

## Login

```
== 5. POST /api/login Guy ==
{"token":"<token>","user":{"id":"u-0001","firstName":"Marcus","lastName":"Test","email":"marcus.guy@test.local","phone":"9045550101","dob":null,"address":null,"role":"guy","createdAt":"2026-12-02T14:41:06.030Z"}}
HTTP 200

== 6. POST /api/login wrong password ==
{"error":"Invalid email or password."}
HTTP 401
```

## /api/me

Note: tokens live in the server's in-memory map, so tokens issued by an
earlier (killed) server process return 401 on a restarted process. The
first attempt below used a token from the killed first process and
correctly returned 401; the re-test with fresh in-process tokens passed.

```
== 7. GET /api/me Guy token (stale token, previous process) ==
{"error":"Not signed in."}
HTTP 401

== 8. GET /api/me no token ==
{"error":"Not signed in."}
HTTP 401

== 7a. GET /api/me with fresh signup token (Guy) ==
{"user":{"id":"u-0003","firstName":"Eddie","lastName":"Test","email":"eddie.guy@test.local","phone":"9045550111","dob":null,"address":null,"role":"guy","createdAt":"2026-12-02T14:41:26.849Z"}}
HTTP 200

== 7b. GET /api/me with fresh login token (Client) ==
{"user":{"id":"u-0002","firstName":"Dana","lastName":"Test","email":"dana.client@test.local","phone":"9045550102","dob":"1982-02-05","address":"3403 Peach Dr","role":"client","createdAt":"2026-12-02T14:41:06.044Z"}}
HTTP 200

== 12b. password field count in /api/me body ==
0
```

## Validation / error cases

```
== 9. POST /api/signup duplicate email ==
{"error":"An account with that email already exists."}
HTTP 409

== 10. POST /api/signup password mismatch ==
{"error":"Passwords do not match."}
HTTP 400
```

## db.json during verification (before reset)

```
== 11b. db.json users ==
users: 3
u-0001 Marcus guy
u-0002 Dana client
u-0003 Eddie guy
```

jobs, payments, ratings all `[]`. After verification, `data/db.json` was
reset with `git checkout -- data/db.json` (committed empty schema) and is
NOT part of this branch's diff.

## Artifact audit (page build)

- Artifact slug `i-know-a-guy-sign-up`: build status success, audit passed
  with no findings (no console errors, no mobile overflow, no broken
  assets). The audit could not exercise the success/token/confirmation
  path end-to-end (its sandbox blocks egress to the Express API), but the
  fetch target, payload shape, `ikag_token` storage, and confirmation
  rendering follow the brief in code — and the live local curl tests above
  prove the endpoints the page calls.
- Exported file placed at `public/signup.html` (26,875 bytes); contains
  `api/signup`, `api/login`, `ikag_token` references (grep count 3 for the
  combined pattern).

## Look check

- Sign-up page: navy #182941 / gold #CDA140 brand header, "Mobile car
  detailing, on demand." tagline, white card on light background,
  mobile-first, large touch targets. Desktop + mobile screenshots in the
  artifact audit matched the brief's polished-app look. Final eyeball
  judgement is the Operator's, not the AIW's.

## Verdict

ACI-002 deliverables complete: sign-up page (both roles, role step
second, optional DOB/address never blocking), three endpoints, token
sessions, both roles verified end-to-end by curl, users in db.json with
correct roles, pages load, no scope creep (no jobs, payment, or ratings).
Branch `aci-002-signup`, PR opened, NOT merged.

## QEN verification (Dec 2, 2026 — independent re-test on branch aci-002-signup)

- PR #1 confirmed OPEN before merge: head `aci-002-signup`, 6 files as listed. `node --check server.js` passed.
- QEN re-ran the flows live on port 3000: GET / 200; GET /signup.html 200 (contains "Choose your role", Guy/Client cards, firstName fields); signup Guy → user u-0001, role guy, dob/address null; signup Client → user u-0002, role client, dob 1982-02-05 + address stored; login → token; GET /api/me with token → 200, no password field in body; wrong password → 401; duplicate email → 409; no token → 401. Results match the AIW's record exactly.
- Server stopped after test; port 3000 free; db.json reset to committed empty schema (test users not committed).
- Look: navy/gold, mobile-first, artifact audit passed (desktop + mobile screenshots matched brief). Final eyeball is the Operator's.
- PR #1 merged by QEN (`1d467fd`), branch deleted.
- **VERDICT: ACI-002 VERIFIED.** Next: ACI-003.

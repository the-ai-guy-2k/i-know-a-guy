# ACI-010 — Verify

**Branch:** `aci-010-pro-profiles` — commit `03ec1d8`
**PR:** https://github.com/the-ai-guy-2k/i-know-a-guy/pull/9 (open, not merged)

## 1. node --check (changed files)

```
node --check server.js && node --check src/services/ikagStore.js && node --check test/e2e.js
node --check: all OK
```

## 2. Category / price coverage (node, against the store module)

```
categories: 44 | prices: 44
categories without price: []
prices without category: []
lanes: {"detailing":3,"handyman":41}
dup category names: 0
db pros: [{"createdAt":"2026-12-05T00:00:00.000Z","freeEstimates":true,"id":"p-0001","name":"Abel Rodriquez","phone":"(904) 525-0954","tagline":"All yuo Need in Quality and Service Guaranteed","trades":["A/C Repair & Installation","Remodeling","Plumbing","Electrical","Welding","Granite","Fences","Floors","Concrete","Pavers","Bathroom Remodeling","Kitchen Remodeling"]}]
abel trades all in CATEGORIES: true
```

## 3. npm test — full output (exit 0)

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
— pages load —
  PASS  GET / → 200
  PASS  GET /signup.html → 200
  PASS  GET /post-job.html → 200
  PASS  GET /browse.html → 200
  PASS  GET /my-jobs.html → 200
  PASS  GET /payment.html → 200
  PASS  GET /admin.html → 200
— store hygiene —
  PASS  no full card number stored
  PASS  no CVC stored

44 passed, 0 failed
EXIT=0
```

Re-run after the db.json re-seed fix: 44 passed, 0 failed (tail output recorded; full run above is the same suite).

## 4. curl verification (live server, port 3457, absolute path start, killed by PID 4676)

Server started: `PORT=3457 node /home/hatch/workspace/your_files/i-know-a-guy-build/repo/server.js`, `GET / -> 200`.

```
--- 1. GET /pros
{"pros":[{"id":"p-0001","name":"Abel Rodriquez","phone":"(904) 525-0954","tagline":"All yuo Need in Quality and Service Guaranteed","trades":["A/C Repair & Installation","Remodeling","Plumbing","Electrical","Welding","Granite","Fences","Floors","Concrete","Pavers","Bathroom Remodeling","Kitchen Remodeling"],"freeEstimates":true,"createdAt":"2026-12-05T00:00:00.000Z"}]}
HTTP 200
--- 2. GET /pros?trade=Plumbing
{"pros":[{...Abel, same record...}]}
HTTP 200
--- 3. GET /pros?trade=Roofing
{"pros":[]}
HTTP 200
--- 4. GET /pros/p-0001
{"pro":{"id":"p-0001","name":"Abel Rodriquez","phone":"(904) 525-0954","tagline":"All yuo Need in Quality and Service Guaranteed","trades":[...12 trades...],"freeEstimates":true,"createdAt":"2026-12-05T00:00:00.000Z"}}
HTTP 200
--- 5. GET /pros/p-9999
{"error":"Pro not found."}
HTTP 404
--- 6. phone-only signup
{"token":"0ae017d4e53879b3872987c3b453cf9ddeff38bc84f29dd664c642f623434f19","user":{"id":"u-0001","firstName":"Curl","lastName":"Phone","email":null,"phone":"9045550900","dob":null,"address":null,"role":"client","createdAt":"2026-12-05T18:00:10.281Z"}}
HTTP 201
--- 7. login by phone
{"token":"0408d3a05b5d36b0dd3c9832dc1b5e2410d5c825168472deda570f2cd03d253e","user":{"id":"u-0001","firstName":"Curl","lastName":"Phone","email":null,"phone":"9045550900","dob":null,"address":null,"role":"client","createdAt":"2026-12-05T18:00:10.281Z"}}
HTTP 200
--- 8. duplicate phone signup
{"error":"An account with that phone number already exists."}
HTTP 409
--- 9. login by phone, wrong password
{"error":"Invalid email, phone or password."}
HTTP 401
--- 10. email signup still works
{"token":"f8e071c52b60e3d056c3c22d32202e0273cf2262fc26662d524a116e0a379608","user":{"id":"u-0002","firstName":"Curl","lastName":"Email","email":"curl-email@test.local","phone":"9045550901","dob":null,"address":null,"role":"guy","createdAt":"2026-12-05T18:00:10.338Z"}}
HTTP 201
--- 11. email login still works
{"token":"415e059aa1f07b7f69884bc977e24b961dff7e1e95338461eac6b18d30cc3a73","user":{"id":"u-0002","firstName":"Curl","lastName":"Email","email":"curl-email@test.local","phone":"9045550901","dob":null,"address":null,"role":"guy","createdAt":"2026-12-05T18:00:10.338Z"}}
HTTP 200
--- 12. duplicate email still 409
{"error":"An account with that email already exists."}
HTTP 409
--- 13. invalid email still 400
{"error":"Enter a valid email address."}
HTTP 400
```

Server killed by PID (4676, the node process — the pidfile held the wrapper shell PID 4673, corrected in-loop). Port 3457 confirmed free afterwards (`ss` + `ps` clean).

## 5. db.json state after tests (committed seed — test data never commits)

```
{"jobs":[],"payments":[],"pros":[{"createdAt":"2026-12-05T00:00:00.000Z","freeEstimates":true,"id":"p-0001","name":"Abel Rodriquez","phone":"(904) 525-0954","tagline":"All yuo Need in Quality and Service Guaranteed","trades":["A/C Repair & Installation","Remodeling","Plumbing","Electrical","Welding","Granite","Fences","Floors","Concrete","Pavers","Bathroom Remodeling","Kitchen Remodeling"]}],"ratings":[],"users":[]}
```

Verified: `node -e` — users: 0, jobs: 0, pros: 1, seed id p-0001 Abel Rodriquez. The e2e run restores this exact file afterwards.

## 6. Git state at report time

```
M  README.md
M  data/db.json
M  server.js
M  src/services/ikagStore.js
M  test/e2e.js
?? aci-history/aci-010.md
```

(all committed as `03ec1d8` on `aci-010-pro-profiles`, pushed; PR #9 open.)

## 7. Flags / notes

- Execution-risk flag fired on the `test/e2e.js` read during this ACI. Work proceeded under Tee's standing approval for git/npm/server on this repo (same pattern as ACIs 001–009).
- Name reconciliation: brief's $149 list says "Deck Building"; category name is "Decks" (price key "Decks", $149).
- README "Deploy (Replit)" section is stale (says live home is Replit; GVCA v3 says Drippy) — NOT fixed here, out of this ACI's scope; flagged for the QEN.
- No workflow files touched. No Droplet work. No new dependencies.

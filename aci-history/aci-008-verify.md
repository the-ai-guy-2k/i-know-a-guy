# ACI-008 Verify — Tests + pipeline + Replit deploy

Branch: `aci-008-tests-deploy`. Server run locally on ports 3456 (test
suite) and 3000 (page-load checks). Test accounts in the suite
(password `1234`): e2e-client@test.local (Client), e2e-guy@test.local
(Guy), e2e-client2@test.local (Client, no payment method).

## T1 — `npm test`: full run, 34 passed, 0 failed, exit 0

```
> i-know-a-guy@0.1.0 test
> node test/e2e.js

  PASS  server starts and serves /
— signup —
  PASS  client signup → 201
  PASS  client signup returns a token
  PASS  guy signup → 201
  PASS  second client signup → 201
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
  PASS  admin overview: 3 users (2 clients, 1 guy)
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

34 passed, 0 failed
```

Run twice from a clean state: both runs `34 passed, 0 failed`, exit 0.
`data/db.json` after each run is the committed empty schema
(`{"jobs":[],"payments":[],"ratings":[],"users":[]}`) — the suite restores
the original bytes in a `finally` block, so no test data survives.

## T2 — Syntax checks

- `node --check server.js` → OK
- `node --check src/services/ikagStore.js` → OK
- `node --check test/e2e.js` → OK

## T3 — `.replit` present (unchanged, already in the repo)

```
run = "npm start"
language = "nodejs"
```

package.json has `"start": "node server.js"` and the new
`"test": "node test/e2e.js"`. No `engines` field exists in the repo and
none was added.

## T4 — `ci.yml` valid YAML (local only)

`python3 -c "import yaml; yaml.safe_load(open('.github/workflows/ci.yml'))"`
→ `ci.yml parses as valid YAML`. The file is gitignored (gh token lacks
`workflow` scope) and was NOT pushed. README.md documents the manual
add-via-web-UI step.

## T5 — README deploy section present

README.md has a `Deploy (Replit)` section (3-step import:
Create Repl → Import from GitHub
`https://github.com/the-ai-guy-2k/i-know-a-guy` → Run) and a `CI` section
with the manual web-UI steps, plus a `Tests` section (`npm test`).

## T6 — Pages load (separate server run, port 3000)

- `/` → 200, `/signup.html` → 200, `/post-job.html` → 200,
  `/browse.html` → 200, `/my-jobs.html` → 200, `/payment.html` → 200,
  `/admin.html` → 200. Server stopped; port 3000 free after the run.

## T7 — Replit deploy: no automated path (fact, not a failure)

- `/opt/hatch/bin/replit status` →
  `{"auth_status":"not_connected","authenticated":false,"endpoint":"https://replit-mcp.com/server/mcp","ok":true,"provider":"replit"}`
- `/opt/hatch/bin/replit list-tools` →
  `{"connection_required":true,"ok":false}` + "connector is not connected;
  reconnect required".
- No OAuth authorization was started, no credentials created, nothing
  signed up. There is NO live Replit URL from this ACI. The manual import
  step (README.md) is what produces it; the live-URL check is a separate
  step after this ACI.

## D1 — db.json

Reset to the committed empty schema before committing. Test data never
committed. Working tree after the test runs: only the intended changes
(README.md, package.json, aci-history/aci-008.md, test/).

## QEN verification (Dec 2, 2026 — independent re-test on branch aci-008-tests-deploy)

- PR #7 confirmed OPEN before merge: head `aci-008-tests-deploy`, 6 files as listed.
- QEN ran `npm test` on the branch: 34 passed, 0 failed, exit 0 — matches the AIW's record exactly. `node --check` passed on server.js, ikagStore.js, and test/e2e.js. `.replit` present (`run = "npm start"`, `language = "nodejs"`). ci.yml parses as valid YAML (local only, not pushed). README has the Deploy (Replit) and Tests sections. db.json was the committed empty schema after the run. All 7 pages returned 200 on port 3000.
- Server stopped after test; port 3000 free; db.json clean; back on main, tree clean.
- PR #7 merged by QEN (`af122a9`), branch deleted.
- **VERDICT: ACI-008 VERIFIED.** All 8 ACIs verified and merged.
- Open after this ACI (not part of ACI-008): no live Replit URL yet — Replit is not connected in this environment, so the live URL needs the manual 3-step import in README.md (Tee's call). The GVCA end-to-end verify on the live URL and Tee's look check are the two remaining steps for the whole build.

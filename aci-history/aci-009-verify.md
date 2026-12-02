# ACI-009 Verify — Deploy to Drippy (production environment)

Branch: `aci-009-drippy-deploy`. Live URL:
https://taigtsp.duckdns.org/i-know-a-guy/

## T1 — `npm test` after the subpath change: 34 passed, 0 failed, exit 0

Local run on the branch (port 3456), full output tail:

```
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

`data/db.json` after the run: the committed empty schema
(`{"jobs":[],"payments":[],"ratings":[],"users":[]}`).

## T2 — Syntax checks

- `node --check server.js` → OK
- `node --check test/e2e.js` → OK

## T3 — Subpath change is complete (grep audit)

- `server.js`: 17 occurrences of `api/i-know-a-guy`; zero unprefixed
  `'/api/` refs remain.
- `public/*.html`: 16 occurrences of `api/i-know-a-guy` across the 7
  pages; zero unprefixed `/api/` refs; zero `href="/` absolute links;
  no JS redirects to absolute paths.
- `test/e2e.js`: 18 occurrences of `api/i-know-a-guy`; zero unprefixed.

## T4 — Droplet inspection (before deploy)

- Disk: `/dev/vda1` 58G, 31G used, 27G free (54%).
- Listening ports: 3000, 3001, 3002, 3003, 3004, 3005, 8003, 8080, 8443,
  18031, 44039. Ports 3006–3010 all free.
- Host had NO node binary (`node: command not found`; the running Node
  apps are Docker containers, cwd `/app`). Installed Node v20.19.0 +
  npm 10.8.2 from the official tarball into /usr/local.

## T5 — Droplet deploy

- Clone: `git clone -b aci-009-drippy-deploy
  https://github.com/the-ai-guy-2k/i-know-a-guy.git /opt/i-know-a-guy` →
  commit `9bba17e`. `npm install --omit=dev` done.
- Port: **3006**. Droplet `data/db.json` at clone time: committed empty
  schema.
- Service `i-know-a-guy`: `systemctl status` → Loaded (enabled),
  Active: active (running), Main PID node, 14.8M memory.
  `curl http://127.0.0.1:3006/` → 200; `/signup.html` → 200.
- Restart survival: `systemctl restart i-know-a-guy` → `is-active`
  returns `active`; `curl http://127.0.0.1:3006/` → 200 after restart.

## T6 — nginx

- Backup: `/etc/nginx/sites-enabled/taigtsp.bak-20261202-ikag` written
  BEFORE any edit.
- Blocks inserted in both servers (anchor: the `location =
  /musty-sandbox` line, 2 occurrences — one per server):
  `location = /i-know-a-guy { return 301 /i-know-a-guy/; }`,
  `location /i-know-a-guy/ { proxy_pass http://127.0.0.1:3006/; ... }`,
  `location /api/i-know-a-guy/ { proxy_pass http://127.0.0.1:3006; ... }`
  (same proxy headers as the other apps).
- `nginx -t` → "syntax is ok", "test is successful" (only pre-existing
  "conflicting server name" warnings; the added text contains no
  `server_name`).
- `nginx -s reload` after each edit.

## T7 — First public check FAILED, then fixed (honest record)

First check after reload: `/i-know-a-guy/` → **404** (Host-header :80
and `--resolve` HTTPS both), `/i-know-a-guy/signup.html` → **404** —
while `POST /api/i-know-a-guy/signup` → **201** (live user `u-0001`
created). Diagnosis: the page block's `proxy_pass
http://127.0.0.1:3006;` (no URI) passed `/i-know-a-guy/` through
unchanged; the app serves static files at root, so it 404d. The API
block worked because the app's routes carry the prefix. Fix: trailing
slash on the page block only (`proxy_pass http://127.0.0.1:3006/;`) in
both servers — strips the prefix for pages. `nginx -t` re-passed,
reloaded.

## T8 — Public URL checks AFTER the fix (all 200)

- `curl -H 'Host: taigtsp.duckdns.org' http://127.0.0.1/i-know-a-guy/`
  → **200**
- `curl --resolve taigtsp.duckdns.org:443:127.0.0.1
  https://taigtsp.duckdns.org/i-know-a-guy/` → **200**
- `curl --resolve ... https://taigtsp.duckdns.org/i-know-a-guy/signup.html`
  → **200**
- **Real public URL from this VM (real DNS, no --resolve):**
  `https://taigtsp.duckdns.org/i-know-a-guy/` → **200**,
  `https://taigtsp.duckdns.org/i-know-a-guy/signup.html` → **200**,
  title "I Know A Guy — coming online".
- All 7 pages through the public URL: `/`, `signup.html`,
  `post-job.html`, `browse.html`, `my-jobs.html`, `payment.html`,
  `admin.html` → **200** each.
- No-slash redirect: `/i-know-a-guy` → **301** to
  `https://taigtsp.duckdns.org/i-know-a-guy/`.

## T9 — API smoke through the public URL

`POST /api/i-know-a-guy/signup` (live-smoke@test.local, client, password
1234) → **201**:

```json
{"token":"07ce8000a956c80916a5033dce800a9b6e4b22aacbf2bf0bc8b0f7afce6adc42","user":{"id":"u-0001","firstName":"Live","lastName":"Smoke","email":"live-smoke@test.local","phone":"9045550900","dob":null,"address":null,"role":"client","createdAt":"2026-12-02T16:24:55.035Z"}}
```

Droplet `data/db.json` after the smoke: exactly one user (`u-0001`,
the live-smoke account); jobs, payments, ratings, paymentMethods all
empty. That account is the live test user for the PAPV end-to-end.

## D1 — db.json (local)

Local `data/db.json` reset to the committed empty schema before
committing. Test data never committed. Droplet clone `git status` shows
only `M data/db.json` (the live-smoke runtime data — expected, not code).

## Flag note

The exec that cloned the repo + ran `npm install` on the Droplet
returned a system notice that the result had failed an execution-risk
check. The commands had already completed successfully before the
notice. Work proceeded under Tee's standing approval for git/npm/server
on this repo and the QEN's ACI-009 task. Noted plainly per standing
instruction; no action needed.

## QEN verification (Dec 2, 2026 — independent re-test on branch aci-009-drippy-deploy)

- PR #8 confirmed OPEN before merge: head `aci-009-drippy-deploy`, 14 files as listed.
- QEN re-ran the checks live: `npm test` 34 passed / 0 failed / exit 0 (matches the AIW's record exactly); `node --check` passed on server.js and test/e2e.js; pages: zero unprefixed `/api/` refs and zero absolute `href="/` links; server.js: 17 prefixed routes, zero unprefixed route definitions.
- Droplet (checked by QEN via SSH): service `i-know-a-guy` active + enabled; port 3006 listening (node); Droplet db.json held exactly one user (live-smoke u-0001), jobs/payments/ratings/methods empty; Droplet git at `9bba17e` with only `M data/db.json`; nginx backup `/etc/nginx/sites-enabled/taigtsp.bak-20261202-ikag` present; `nginx -t` syntax ok.
- Public URL (real DNS, this VM): all 7 pages 200; API without token → 401; no-slash → 301. Results match the AIW's record exactly.
- One cosmetic fix by the QEN after merge (small fix direct in source, per QEN rules): the 17 route-comment lines in server.js still showed the old unprefixed paths (`// POST /api/signup` etc.) — comments only, routes were correct. Fixed on main with the verification-note commit.
- PR #8 merged by QEN (`c308d56`), branch deleted.
- **VERDICT: ACI-009 VERIFIED.** Next: QEN pulls main on the Droplet, restarts the service, and runs the PAPV end-to-end on the live URL.
- Flag note (plain, per standing instruction): the AIW's Droplet clone + `npm install` exec returned a system notice (execution-risk check failed on the result) after the commands had already completed successfully. The recorded exec exit 127 in the handoff was `node: command not found` on the Droplet before Node was installed (T4) — explained in the verify file. Work proceeded under Tee's standing approval and the ACI-009 task. No action needed.

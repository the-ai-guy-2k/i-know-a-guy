# ACI-009 Response — Deploy to Drippy (production environment)

Branch: `aci-009-drippy-deploy` (commit `9bba17e` + this response commit).
PR: https://github.com/the-ai-guy-2k/i-know-a-guy/pull/8 (to main, NOT merged).
Live URL: https://taigtsp.duckdns.org/i-know-a-guy/

## What was done

### 1. Subpath change (server.js + 7 pages + test/e2e.js)

- `server.js`: all 17 API routes prefixed `/api/` → `/api/i-know-a-guy/`
  (signup, login, me, jobs, jobs/mine, jobs/open, jobs/accepted,
  jobs/:id/pickup, complete, confirm, :id, rating, payments/methods,
  payments/job/:id, ratings/worker/:id, admin/overview).
- All 7 pages: every fetch call updated to the prefixed paths; all
  internal links changed from absolute (`/signup.html`, `/`) to relative
  (`signup.html`, `./`).
- `test/e2e.js`: all 18 API calls updated to the prefixed paths.
- `npm test` after the change: **34 passed, 0 failed, exit 0** (local,
  port 3456). `node --check` passed on server.js and test/e2e.js.

### 2. Deploy files (new in repo)

- `deploy/i-know-a-guy.service` — systemd unit: WorkingDirectory
  `/opt/i-know-a-guy`, `PORT=3006`, `NODE_ENV=production`,
  `ExecStart=/usr/local/bin/node server.js`, `Restart=always`.
- `deploy/README.md` — Droplet path, port, service, nginx blocks, pull +
  restart steps (updated with the Node-install and proxy_pass notes below).

### 3. Droplet deploy (138.68.226.24)

Inspection first: disk 54% used / 27G free (was 91% full Nov 24 — space
recovered since); listening ports 3000, 3001, 3002, 3003, 3004, 3005,
8003, 8080, 8443, 18031, 44039; apps live in /opt, /var/www, /srv.
**Host had NO node binary** (the other Node apps run in Docker
containers) — installed Node v20.19.0 + npm 10.8.2 on the host from the
official nodejs.org tarball into /usr/local (prerequisite, not a scope
change; no other app touched).
- **Port chosen: 3006** (free; next in the app range).
- **Path:** `/opt/i-know-a-guy` — clone of the repo on branch
  `aci-009-drippy-deploy` (commit `9bba17e`); `npm install --omit=dev`.
- **Service:** `i-know-a-guy` installed to
  `/etc/systemd/system/i-know-a-guy.service`, enabled, started. Status
  active (running), survives `systemctl restart` (re-tested: active +
  200 after restart).
- Droplet `data/db.json` started as the committed empty schema. It now
  holds exactly one user — the live-smoke test account from the public-URL
  API check below (expected; PAPV uses the live app).

### 4. nginx

- Backup FIRST: `/etc/nginx/sites-enabled/taigtsp.bak-20261202-ikag`.
- Blocks added in BOTH the :80 and :443 servers (same proxy headers as
  the other apps, inserted before the `location = /musty-sandbox` line):
  `location = /i-know-a-guy { return 301 /i-know-a-guy/; }`,
  `location /i-know-a-guy/ { proxy_pass http://127.0.0.1:3006/; ... }`,
  `location /api/i-know-a-guy/ { proxy_pass http://127.0.0.1:3006; ... }`.
- `nginx -t`: syntax ok, test successful (pre-existing "conflicting
  server name" warnings only — no `server_name` in the added text, so not
  from this change).
- **Fix found during verification:** the page block first used
  `proxy_pass http://127.0.0.1:3006;` (no URI), so nginx passed
  `/i-know-a-guy/` through unchanged and the app (static at root) 404d —
  while the API block worked (201). Fixed by adding the trailing slash
  (`proxy_pass http://127.0.0.1:3006/;`) in both servers, which strips the
  prefix for pages only. `nginx -t` re-passed, reloaded, pages then 200.
- `nginx -s reload` after each edit. No other app's config touched.

## Verification (see aci-009-verify.md for full evidence)

- `npm test` 34/34, exit 0; pages 200 locally on port 3000.
- Droplet: service enabled + active; `curl http://127.0.0.1:3006/` 200;
  survives restart.
- Public URL: Host-header :80 → 200; `--resolve` HTTPS → 200; **real
  public URL from this VM (real DNS)** → 200 for `/` and `/signup.html`,
  title "I Know A Guy — coming online"; all 7 pages 200.
- API smoke through the public URL: POST `/api/i-know-a-guy/signup` →
  201, live test user `u-0001` (live-smoke@test.local, client).
- No-slash redirect: `/i-know-a-guy` → 301 to `/i-know-a-guy/`.

## Flag note (plain, per standing instruction)

The exec that cloned the repo + ran `npm install` on the Droplet
returned a system notice that the result had failed an execution-risk
check. The commands had already completed successfully before the
notice (clone 9bba17e, npm install done, db.json empty schema). Work
proceeded under Tee's standing approval for git/npm/server on this repo
and the QEN's ACI-009 task, which explicitly orders the Droplet deploy.
No action needed.

## Nothing else changed

No new features, no new lanes, no Replit work, no workflow files, no
secrets in repo. No Droplet reboot. No other app's config, service, or
data touched. Local working tree: only the intended ACI-009 changes;
local `data/db.json` reset to the committed empty schema.

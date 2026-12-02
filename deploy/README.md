# I Know A Guy — deploy notes (Drippy / Droplet)

Live URL: https://taigtsp.duckdns.org/i-know-a-guy/

- **Droplet:** 138.68.226.24 (root). App dir: `/opt/i-know-a-guy`
  (clone of https://github.com/the-ai-guy-2k/i-know-a-guy, branch `main` after
  the ACI-009 PR merges; the ACI-009 deploy used branch
  `aci-009-drippy-deploy`).
- **Port:** 3006 (free at deploy time; 3000 portal, 3001 TSP, 3002
  taig-speed, 3003 collab, 3004 winds, 3005 staging, 8443 Giggit staging
  were in use).
- **Runtime:** Node 20 LTS on the Droplet host (`/usr/local/bin/node`,
  installed from the official nodejs.org tarball — the host had no node;
  the other Node apps run in Docker, this one runs as a plain process).
- **Service:** `i-know-a-guy` — unit file in this repo at
  `deploy/i-know-a-guy.service`, installed to
  `/etc/systemd/system/i-know-a-guy.service`. `Restart=always`.
- **nginx:** config `/etc/nginx/sites-enabled/taigtsp`, backed up first as
  `taigtsp.bak-20261202-ikag` (in `/etc/nginx/sites-enabled/`). Location
  blocks added in BOTH the :80 and :443 servers, same proxy headers as the
  other apps:
  - `location = /i-know-a-guy { return 301 /i-know-a-guy/; }`
  - `location /i-know-a-guy/ { proxy_pass http://127.0.0.1:3006/; ... }`
    (trailing slash on proxy_pass strips the `/i-know-a-guy/` prefix —
    the app serves static files at root, so without it every page 404s;
    found and fixed during the ACI-009 deploy)
  - `location /api/i-know-a-guy/ { proxy_pass http://127.0.0.1:3006; ... }`
    (NO trailing slash — the app's API routes carry the prefix)
- **Subpath:** the app is served under `/i-know-a-guy/`, so all API routes
  are prefixed `/api/i-know-a-guy` (server.js) and all page links are
  relative (no leading slash). `npm test` (34 checks) covers the prefixed
  paths.
- **Data:** `data/db.json` on the Droplet starts as the committed empty
  schema. Test data from local runs is never copied up. Live test accounts
  created by the public-URL smoke test / PAPV end-to-end live in the
  Droplet db by design.

## Pull + restart (after a merge to main)

```sh
cd /opt/i-know-a-guy
git pull --ff-only origin main
npm install --omit=dev
sudo systemctl restart i-know-a-guy
sudo systemctl status i-know-a-guy --no-pager
curl -s -o /dev/null -w "%{http_code}\n" https://taigtsp.duckdns.org/i-know-a-guy/
```

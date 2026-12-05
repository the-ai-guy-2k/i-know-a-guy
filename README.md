# I Know A Guy

Mobile car detailing, one lane. The US version of Giggit — same engine, same process.

## The build

Built with the QEN/ACI method. One GVCA is the single reference for the whole build:

- GVCA: `~/workspace/your_files/gvca-acice-i-know-a-guy/gvca-acice-i-know-a-guy.md`
- Audit trail: `aci-history/` — one `aci-NNN.md` + response + verify file per ACI. One ACI, one response; no ACI, no response.

## Run it

```bash
npm install
npm start
```

Then open http://localhost:3000.

## Tests

```bash
npm test
```

`test/e2e.js` (plain Node, no extra dependencies) starts the real server on
port 3456 against a fresh store (empty collections + the committed Abel seed
pro, ACI-010), runs the full GVCA flow — sign up client + guy, add test card,
post job, browse, pick up (hold $149), complete, confirm (release), rate 5
stars, worker average, admin overview — plus the main error cases (guy
posting → 403, pickup without a payment method → 402, bad card → 400,
decline card → 402), plus the ACI-010 cases (pro directory list/filter/one/
404, phone-only signup → 201 with email null, login by phone → 200,
duplicate phone → 409, email login still works), then restores `data/db.json`.
Exits 0 on pass, 1 on any failure.

## Deploy (Drippy)

Live home is Drippy: https://taigtsp.duckdns.org/i-know-a-guy/ — deployed on the Droplet at `/opt/i-know-a-guy` (branch `main`), port 3006, systemd service `i-know-a-guy` (enabled, survives restart). Node v20.19.0. nginx proxies `/i-know-a-guy/` and `/api/i-know-a-guy/` to `127.0.0.1:3006` (see `deploy/README.md`; nginx config backed up before edits). Deploy = `git pull --ff-only` on the Droplet + `systemctl restart i-know-a-guy` (ACI-009). The Replit import step is superseded — do not use it.

## CI

`.github/workflows/ci.yml` (install, `node --check`, smoke test: server
starts and `/` returns 200) exists in this repo but is **local only** — it is
gitignored because the GitHub token used by this build lacks the `workflow`
scope, so pushes containing it are rejected. To put CI on GitHub, add the
file by hand: GitHub repo → **Add file → Create new file** →
`.github/workflows/ci.yml`, paste the local copy, commit to `main`. Or run
`gh auth refresh -s workflow` and push it normally. Do not attempt to push
workflow files with the current token.

## Layout

- `server.js` — Express skeleton, serves `public/`
- `public/` — web app (placeholder until later ACIs)
- `src/services/ikagStore.js` — single engine/store file (JSON persistence to `data/db.json`)
- `data/db.json` — the store (collections: users, jobs, payments, ratings, paymentMethods, pros; pros seeded with Abel, ACI-010)
- `.replit` — Replit runs `npm start`

## Rules

- Pretend money only. No real money, no real card processing, no external services.
- No secrets or credentials in this repo.

## Prices (test only — ACI-006, handyman ACI-010)

- Interior Detail $79 · Exterior Detail $99 · Full Detail $149. Pretend money; the amount is held at accept and released at confirm. Tim's pick; Tee can change them.
- Handyman (Tim's pick, test prices): $149 for remodel/install/build jobs — A/C Repair & Installation, Remodeling, Bathroom Remodeling, Kitchen Remodeling, Addition & Remodeling, Basement Finishing, Roofing, Granite, Countertops, Cabinetry, Decks, Garage Doors. $99 for everything else (all repair/service/maintenance categories).

## Pro directory (ACI-010)

- Pros live in the `pros` collection in `data/db.json` (seeded in data — no in-app add-a-pro form). A pro is: name, phone, tagline, trades (category names), free estimates flag. No email field — a pro's card may have no email.
- Public endpoints (no token): `GET /api/i-know-a-guy/pros` (list; `?trade=<category name>` filters by trade, exact match) and `GET /api/i-know-a-guy/pros/:id`.
- First pro: Abel Rodriquez, (904) 525-0954, free estimates, tagline "All yuo Need in Quality and Service Guaranteed" (verbatim as printed). Trades: A/C Repair & Installation, Remodeling, Plumbing, Electrical, Welding, Granite, Fences, Floors, Concrete, Pavers, Bathroom Remodeling, Kitchen Remodeling.
- Categories: 44 in `CATEGORIES` (`src/services/ikagStore.js`) — 3 detailing + 12 Abel trades + 29 Angi category names (names only, no Angi copy text). Every category has a test price in `SERVICE_PRICES`.
- Phone-only signup: email is optional at signup; login accepts email or phone. Phone must be unique across users.

## Find-a-pro + handyman lane (ACI-011)

- `public/find-a-pro.html` — client-facing directory: pro cards (name, phone, verbatim tagline, trades as chips, free-estimates badge), a category filter dropdown fed by `GET /api/i-know-a-guy/categories`, click a card for the pro's full detail. Empty result: "No pros listed for this trade yet." Linked from the home page nav.
- `GET /api/i-know-a-guy/categories` (public) — all 44 services with lane (`detailing` / `handyman`) + test price. The find-a-pro filter and the post-job picker both fetch it; the list is never hardcoded in a page.
- Job posting accepts ANY category name (exact, case-insensitive) — detailing or handyman — plus the short forms interior/exterior/full for backward compat. Invalid service → 400. The hold at pickup is `SERVICE_PRICES[service]` (Plumbing $99, Roofing $149), released at confirm — same mechanism as detailing.

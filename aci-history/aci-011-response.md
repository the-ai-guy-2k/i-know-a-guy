# ACI-011 — Response

**Branch:** `aci-011-find-a-pro` — PR: https://github.com/the-ai-guy-2k/i-know-a-guy/pull/10 (open, not merged — QEN verifies first).

## What was built

- **Find-a-pro page** (`public/find-a-pro.html`, 13,776 bytes): built with
  `artifact.create_web_static` (slug `find-a-pro`) + `artifact.export`, then
  copied into `public/`. Navy #182941 / gold #CDA140, DM Sans, brand header
  with the car line-art mark, 640px card layout, light/dark support. Fetches
  `GET /api/i-know-a-guy/pros` and `/api/i-know-a-guy/categories` at runtime
  (no pro data hardcoded). Filter `<select>`: "All trades" + all 44 category
  names; change re-fetches `GET /api/pros?trade=<name>` (URL-encoded).
  Pro cards: bold name, tel: phone link, verbatim tagline, trades as chips,
  "Free estimates" badge when true. Click a card → detail view with all
  trades + "Back to all pros". Empty result: "No pros listed for this trade
  yet." Loading state + plain error line when the directory can't be reached.
  Footer Home link (./). The artifact builder verified every flow in headless
  Chromium against a mock API (see aci-011-verify.md §6).
- **Link in:** `public/index.html` — "Find a pro" added to the nav.
- **Handyman lane:** `server.js` — new public `GET /api/i-know-a-guy/categories`
  (44 services: name, lane, price). Job-post validation now accepts any
  category name (exact, case-insensitive) plus the short forms
  interior/exterior/full for backward compat; invalid service → 400 with
  "Choose a service from the list." The hold mechanism is unchanged
  (`SERVICE_PRICES[service]` at pickup).
- **Post-job picker** (`public/post-job.html`): the three static packages
  replaced by a dynamic picker rendered from `/api/categories` — grouped
  Detailing first, then Handyman, each service with its test price
  (`.pkg-price`); radio value is the exact category name; default checked
  Full Detail. Group label "Detailing package" → "Service"; confirmation
  "Package" → "Service"; error "Pick a detailing package." → "Pick a
  service."; sign-in copy "post a detailing job" → "post a job". Fetch
  failure shows "Couldn't load the service list — reload the page and try
  again." The brand sub ("Car detailing, booked in minutes") was left as-is.
- **Tests:** `test/e2e.js` — new "categories + handyman lane" section (9
  checks) + `/find-a-pro.html` in the pages-load loop. Total 44 → 54.
- **README:** new "Find-a-pro + handyman lane (ACI-011)" section.

## Files changed

- `public/find-a-pro.html` (new), `public/post-job.html`, `public/index.html`
- `server.js`, `test/e2e.js`, `README.md`
- `aci-history/aci-011.md`, `aci-011-response.md`, `aci-011-verify.md`

## Not done (out of scope)

- No in-app add-a-pro form. No signup/login/payment/ratings/admin changes.
- No category or price changes (ACI-010 data stands). No new dependencies.
- No workflow files touched. No Droplet work (deploy blocked).

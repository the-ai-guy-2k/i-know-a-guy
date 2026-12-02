# ACI-008 Response — Tests + pipeline + Replit deploy

Branch: `aci-008-tests-deploy`. PR: https://github.com/the-ai-guy-2k/i-know-a-guy/pull/7
(to main, NOT merged — the QEN verifies first, then merges).

## What was done

1. **Test suite — `test/e2e.js` (new, plain Node, no new dependencies).**
   Starts the real server on port 3456 against a fresh empty store, runs the
   full GVCA flow with assertions, restores `data/db.json` afterwards, exits
   0 on pass / 1 on any failure. Wired as `npm test` in package.json.
   Covers: server start; sign up Client + Guy + second Client; guy posting
   → 403; bad-Luhn card → 400; test-decline card → 402 `card_declined`;
   valid test card 4242 → 201 tokenized (`pm_test_…`); post Full Detail job
   → 201 open; second client posts Interior job → 201 open; guy lists open
   jobs → 2; pickup without a payment method → 402 (job stays open); pickup
   → 200 accepted with hold amount 149 status held; complete → 200;
   confirm → 200 with hold released; rate 5 stars → 201; worker average 5
   across 1 rating; admin overview counts (3 users, 2 jobs, 1 payment
   released $149, 1 rating avg 5); all 7 pages load 200; no full card
   number and no CVC in the store.
2. **Replit readiness.** `.replit` already existed in the repo
   (`run = "npm start"`, `language = "nodejs"`) — no change needed.
   package.json already had `"start": "node server.js"` — no change. The
   repo has no `engines` field — none was invented. README.md gained a
   DEPLOY section (Replit import steps) and a CI note (see below).
3. **Replit deploy — NO automated path exists, no live URL from this ACI.**
   Checked: `/opt/hatch/bin/replit` exists (Replit's official remote MCP
   server client) but `replit status` reports `auth_status: not_connected`,
   `authenticated: false`, and `list-tools` fails with "connector is not
   connected; reconnect required". Connecting would need the user to
   authorize via OAuth — not done, no credentials created, nothing signed
   up. The live URL needs the manual 3-step Replit import (in README.md):
   Create Repl → Import from GitHub with
   `https://github.com/the-ai-guy-2k/i-know-a-guy` → press Run (the
   `.replit` file handles the start command). The live-URL check is a
   separate step after this ACI, per the QEN's brief.
4. **CI.** `.github/workflows/ci.yml` verified as valid YAML (parsed with
   Python `yaml.safe_load`). It stays LOCAL ONLY (gitignored) — the gh
   token lacks `workflow` scope, so pushes containing it are rejected.
   README.md documents the exact manual step: GitHub repo → Add file →
   Create new file → `.github/workflows/ci.yml`, paste the local copy,
   commit to `main`; or `gh auth refresh -s workflow` and push normally.
   No attempt was made to push it.

## Files changed (5)

- `test/e2e.js` (new)
- `package.json` (added `"test": "node test/e2e.js"`)
- `README.md` (Tests + Deploy + CI sections)
- `aci-history/aci-008.md`, `aci-008-verify.md`, `aci-008-response.md` (new)

## Behavior changes

None. No app behavior or past endpoint was changed — tests + deploy
readiness only. No new npm dependencies. No workflow files pushed. No
secrets in the repo.

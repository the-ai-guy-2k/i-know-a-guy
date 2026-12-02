# ACI-002 Response — Sign-up front door (guys + clients, roles)

## Branch + PR

- Branch: `aci-002-signup` (from main)
- PR: https://github.com/the-ai-guy-2k/i-know-a-guy/pull/1 (opened, NOT merged — QEN verifies first)
- Repo: https://github.com/the-ai-guy-2k/i-know-a-guy

## Files changed (6)

- `server.js` — added `express.json()`, in-memory `tokens` map, `publicUser()`
  (strips password), POST `/api/signup`, POST `/api/login`, GET `/api/me`.
  Passwords stored as-is for test accounts ONLY (commented in code; real
  password integrity is a production item per GVCA).
- `public/signup.html` — built via artifact route (slug `i-know-a-guy-sign-up`),
  exported, placed in public/. Two-step sign-up: account fields (first name,
  last name, email, phone, password + confirm; DOB + address in a collapsed
  Optional section, never blocking), then role step (two cards: "I'm a Guy" /
  "I'm a Client"). Inline browser validation; POSTs to `/api/signup`;
  stores token in localStorage as `ikag_token`; shows confirmation screen
  with first name + role. "Log in" link swaps to a login form (POST
  `/api/login`, same token storage + confirmation). Navy #182941 / gold
  #CDA140, mobile-first. `node --check` n/a (HTML); page served 200.
- `public/index.html` — one-line change: added `<a href="/signup.html">Sign up</a>`
  under the placeholder heading.
- `aci-history/aci-002.md` — this ACI's text.
- `aci-history/aci-002-response.md` — this file.
- `aci-history/aci-002-verify.md` — verification evidence (exact curl outputs).

## Not changed

- `data/db.json` — reset to the committed empty schema before committing;
  test users existed only during local verification, never committed.
- `src/services/ikagStore.js` — unchanged; signup/login use its load/save.
- `.github/workflows/` — untouched (gh token lacks `workflow` scope).
- `package-lock.json` — untracked, not committed (out of scope for this ACI).
- No job posting, browsing, payment, or ratings built (later ACIs).

## Verification summary

Local server (port 3000), both roles exercised: signup 201 for a Guy
(Marcus, u-0001) and a Client (Dana, u-0002, DOB + address stored);
login 200; wrong password 401; `/api/me` 200 for both roles with fresh
tokens, 0 password fields in the response; no-token 401; duplicate email
409; password mismatch 400. Pages: GET / 200, GET /signup.html 200, index
links to /signup.html. Full exact outputs in `aci-002-verify.md`.

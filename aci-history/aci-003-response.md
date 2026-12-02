# ACI-003 Response — Client posts a job

Branch: `aci-003-post-job` (commit 8ec0cab, + response commit below).
PR: https://github.com/the-ai-guy-2k/i-know-a-guy/pull/2 (to main, NOT merged — QEN verifies first).

## What was done

1. **Post-a-job page** (`public/post-job.html`, 24,775 bytes, built via the
   artifact route — artifact slug `i-know-a-guy-post-a-job` — and exported
   into `public/`): navy #182941 / gold #CDA140 brand header with car
   mark, white card, dark mode supported. On load it reads `ikag_token`
   and checks GET /api/me: no session → sign-in message with link to
   `/signup.html`; Guy session → plain "Clients only" message; Client
   session → booking form (car free text, detailing package picker —
   Interior / Exterior / Full Detail, location, date + time, optional
   notes). Submit POSTs `{ car, service, location, when, notes }` to
   `/api/jobs` with the Bearer token and swaps to a confirmation card
   showing the created job's details, status, and reference, with a
   "Post another job" reset.
2. **Server endpoints** (`server.js`): `requireAuth` middleware
   (Bearer token → req.user, 401 otherwise); POST `/api/jobs` (Client
   only — 403 for Guy; required car/location/when, service validated,
   creates job with id, clientId, car, service, location, when, notes,
   status `"open"`, createdAt; 201 with the job); GET `/api/jobs/mine`
   (Client only — 403 for Guy; lists only that client's jobs); GET
   `/api/jobs/:id` (own job only — Guy or another client gets 403,
   missing job 404). Route order: `/mine` defined before `/:id`.
3. **Reachability** (`public/index.html`): added a "Post a job" link next
   to "Sign up".
4. **Service-label fix (small fix, direct in source):** the built page
   sends service values `"Interior Detail"` / `"Exterior Detail"` /
   `"Full Detail"`; the first server version validated against lowercase
   short forms only and would have returned 400. The server now accepts
   the package labels or the short forms (case-insensitive) and stores
   the display label (`Interior Detail`, `Exterior Detail`,
   `Full Detail`), so the confirmation reads cleanly. `node --check`
   passed after the fix.
5. **History files:** `aci-history/aci-003.md` (the ACI text),
   `aci-003-verify.md` (full curl evidence), this file.

## Files changed

- `server.js` (+86 lines: requireAuth, 3 job endpoints, service-label normalization)
- `public/post-job.html` (new, 24,775 bytes)
- `public/index.html` (1 line: Post a job link)
- `aci-history/aci-003.md` (new)
- `aci-history/aci-003-verify.md` (new)
- `aci-history/aci-003-response.md` (new, this file)

## Verification summary (full evidence in aci-003-verify.md)

Local server on port 3103. Test accounts password `1234`.
- Client posts a job → HTTP 201, job `j-0001`, status `open`.
- Guy posting → HTTP 403. No token → HTTP 401. Bad service → HTTP 400.
- Second client posts → HTTP 201, job `j-0002`.
- GET `/api/jobs/mine` as Client 1 → only `j-0001`; as Client 2 → only `j-0002`; as Guy → 403; no token → 401.
- GET `/api/jobs/j-0001`: owner → 200; Guy → 403; other client → 403; missing id → 404.
- Pages: `/post-job.html` 200 (24,775 bytes), `/signup.html` 200, `/` 200.
- db.json held both jobs with status `open` during tests; reset to the
  committed empty schema before committing. Server stopped; port 3103 closed.

## Not built (later ACIs)

Browsing/pickup, completion, payment, ratings. No workflow files touched.
No real money, no external services, no secrets in the repo.

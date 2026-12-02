# ACI-004 Response — Worker browses + picks up

Branch: `aci-004-browse-pickup` (commit 647a3e6, + response commit below).
PR: https://github.com/the-ai-guy-2k/i-know-a-guy/pull/3 (to main, NOT merged — QEN verifies first).

## What was done

1. **Browse page** (`public/browse.html`, 22,359 bytes, built via the
   artifact route — artifact slug `i-know-a-guy-browse-jobs` — and exported
   into `public/`): navy #182941 / gold #CDA140 brand header with car
   mark, DM Sans, dark mode supported. Session gate mirrors `post-job.html`:
   reads `ikag_token` and checks GET /api/me — no token or 401 → sign-in
   card with link to `/signup.html`; Client → plain "Guys only" card; Guy
   → job board. The board loads GET /api/jobs/open and renders each open
   job as a card (car, service as a gold chip, location, locally formatted
   date/time, notes when present, Open chip, reference) with a Pick Up
   button. Pick Up POSTs `/api/jobs/:id/pickup` and swaps in a "Job
   accepted" confirmation card with the job details and a "Back to open
   jobs" button. Pickup failures surface the server's error on the board.
   Refresh button at the top and in the empty state; loading spinner while
   the list loads. No placeholder jobs — the list comes only from the API.
2. **Server endpoints** (`server.js`, +49 lines): `GET /api/jobs/open`
   (Guy only — 403 for Client, 401 with no token; lists status `"open"`,
   newest first); `POST /api/jobs/:id/pickup` (Guy only — 403 for Client,
   401 with no token; missing job 404; non-open job 409; open job →
   status `"accepted"`, `workerId` set to the Guy's id, `acceptedAt`
   timestamp, returns the job); `GET /api/jobs/accepted` (Guy only — 403
   for Client, 401 with no token; lists jobs with status `"accepted"` and
   `workerId` equal to that Guy's id). Route order: `/open` and
   `/accepted` defined before `/:id`. `node --check` passed.
3. **Reachability** (`public/index.html`): added a "Browse jobs" link next
   to "Post a job".
4. **History files:** `aci-history/aci-004.md` (the ACI text),
   `aci-004-verify.md` (full curl evidence), this file.

## Files changed

- `server.js` (+49 lines: 3 browse/pickup endpoints)
- `public/browse.html` (new, 22,359 bytes)
- `public/index.html` (1 line: Browse jobs link)
- `aci-history/aci-004.md` (new)
- `aci-history/aci-004-verify.md` (new)
- `aci-history/aci-004-response.md` (new, this file)

## Verification summary (full evidence in aci-004-verify.md)

Local server on port 3104. Test accounts password `1234`: client
u-0001, Guy 1 u-0002, Guy 2 u-0003. Client posted 2 jobs (j-0001, j-0002).
- Guy lists open jobs → HTTP 200, both jobs, newest first.
- Client listing open jobs → 403; no token → 401.
- Guy 1 picks up j-0001 → HTTP 200, status `accepted`, `workerId`
  `u-0002`, `acceptedAt` set.
- Guy 2 picks up j-0001 again → 409; missing job pickup → 404.
- Guy 1 accepted list → only j-0001; Guy 2 accepted list → empty;
  Client accepted list → 403; no token → 401.
- Open list after pickup → only j-0002.
- Client pickup → 403; no token pickup → 401.
- Pages: `/browse.html` 200 (22,359 bytes), `/signup.html` 200,
  `/post-job.html` 200, `/` 200.
- db.json held j-0001 `accepted` + `workerId` `u-0002` during tests; reset
  to the committed empty schema before committing. Server stopped; port
  3104 closed.

## Note — first test run failed on a script bug, not the app

The first run of the local test script cd'd to `/tmp` (server never
started, all curls HTTP 000). Fixed the script's working directory to the
repo root and re-ran: all results above are from the second, clean run.

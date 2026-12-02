# ACI-007 Response — Ratings + minimal admin view

**Branch:** `aci-007-ratings-admin`
**PR:** https://github.com/the-ai-guy-2k/i-know-a-guy/pull/6 (to main, NOT merged)
**ACI file:** `aci-history/aci-007.md`
**Verify file:** `aci-history/aci-007-verify.md`

## What was built

- `server.js` (+~110 lines):
  - `POST /api/jobs/:id/rating` — Client only, must own the job, job must be
    `"confirmed"`. Body `{ stars: 1–5 integer, comment? }`. Creates rating
    `r-NNNN` in the `ratings` collection, 201. Second rating → 409, bad
    stars → 400, non-owner → 403, not confirmed → 409, missing → 404,
    no token → 401, Guy → 403.
  - `GET /api/ratings/worker/:workerId` — any signed-in user. Returns the
    worker's ratings list + average (1 decimal) + count. Unknown worker → 404.
  - `GET /api/admin/overview` — any signed-in user (test build, no admin
    role). Read-only counts: users total/by role, jobs total/by status,
    payments total/held/released/total released amount, ratings total/average.
- `src/services/ikagStore.js`: `nextRatingId(db)` + `publicRating(r)`
  helpers; ratings already in the empty store.
- `public/admin.html` (new, 19,905 bytes, artifact slug
  `i-know-a-guy-admin-overview`): read-only overview dashboard — navy/gold,
  DM Sans, stat cards for users, jobs by status, payments, ratings average
  with a gold star fill. Fetches `/api/admin/overview` with the stored
  `ikag_token`; no token → "Sign in needed" card with gold Sign in button
  to `/signup.html`. Loading skeletons + error box with retry (re-GET only).
  No write actions anywhere on the page.
- `public/my-jobs.html` (updated): confirmed jobs show a "Rate this job"
  button for the Client; clicking opens a 5-star picker + optional comment
  + Submit rating. After rating, the card shows the stars given and the
  comment. Ratings already given in an earlier session are shown by reading
  the worker's ratings through `/api/ratings/worker/:workerId` and matching
  by job id. No past endpoint behavior changed.
- `public/index.html` (1 line): "Admin" link added to the nav.

## Verification (local server, port 3107; full evidence in aci-007-verify.md)

- Full flow: 2 jobs through post → card → pickup → complete → confirm,
  rated 5 and 4 stars → worker average 4.5.
- Rate confirmed → 201 (`r-0001` 5 stars + comment, `r-0002` 4 stars);
  second rating → 409; rate before confirm → 409; non-owner → 403;
  stars 0 / 6 / missing / 4.5 → 400; Guy rating → 403; no token → 401;
  missing job → 404.
- Worker ratings: count 2, average 4.5; unknown worker → 404.
- Admin overview: users 3 (2 clients, 1 guy), jobs 3 (completed 1,
  confirmed 2), payments 3 (held 1, released 2, totalReleasedAmount 228 =
  149 + 79), ratings 2, average 4.5 — all matched the test data exactly.
  Admin no token → 401.
- Pages: `/` 200 (Admin link present), `/my-jobs.html` 200,
  `/admin.html` 200 (19,905 bytes). Artifact audit: no console errors, no
  mobile overflow; no-token gate renders; token-present paths verified
  19/19 via Node harness.
- `data/db.json` reset to the committed empty schema before committing.
  Server stopped; port 3107 free after the run.

## Notes

- Nothing failed. No deployment/CI built (ACI-008). No past endpoints'
  behavior changed. No workflow files touched. No secrets in repo.
- Dark mode is implemented on the admin page via prefers-color-scheme but
  was not screenshot-captured in dark by the artifact audit.

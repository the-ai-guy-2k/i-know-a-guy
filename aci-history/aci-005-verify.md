# ACI-005 Verify — Complete + client confirm

Branch: `aci-005-complete-confirm`. Server run locally on port 3105
(`PORT=3105 node server.js`). Test accounts (password `1234`):
- Client: tclient5@test.local → user `u-0001`, token `e8095fb9…`
- Guy 1: tguy5a@test.local → user `u-0002`, token `69204f2f…`
- Guy 2: tguy5b@test.local → user `u-0003`, token `9943fe36…`
- Client 2: tclient5b@test.local → user `u-0004`, token `24c256fc…`

Setup: client posted 2 jobs (both HTTP 201, status `open`):
- `j-0001` — 2021 Honda Accord, Full Detail, 3403 Peach Dr, Jacksonville, FL, 2026-12-05T10:30
- `j-0002` — 2018 Toyota Camry, Exterior Detail, 500 Riverside Ave, 2026-12-07T14:00

## H0 — Happy path, status at each step

- Post → 201, `j-0001` status `open`.
- `POST /api/jobs/j-0001/pickup` as Guy 1 → HTTP 200, status `accepted`,
  `workerId` `u-0002`, `acceptedAt` set.
- `POST /api/jobs/j-0001/complete` as Guy 1 → HTTP 200 (see H1 below),
  status `completed`, `completedAt` set.
- `POST /api/jobs/j-0001/confirm` as the Client → HTTP 200 (see H2 below),
  status `confirmed`, `confirmedAt` set.
- Full path: open → accepted → completed → confirmed.

## H1 — Guy 1 completes j-0001 → 200, status completed, completedAt set

`POST /api/jobs/j-0001/complete` as Guy 1 → HTTP 200:
```json
{"job":{"id":"j-0001","clientId":"u-0001","car":"2021 Honda Accord","service":"Full Detail","location":"3403 Peach Dr, Jacksonville, FL","when":"2026-12-05T10:30","notes":"Dog hair in the back seat.","status":"completed","createdAt":"2026-12-02T14:58:37.639Z","workerId":"u-0002","acceptedAt":"2026-12-02T14:58:37.656Z","completedAt":"2026-12-02T14:58:37.736Z"}}
```

## H2 — Client confirms j-0001 → 200, status confirmed, confirmedAt set

`POST /api/jobs/j-0001/confirm` as the Client → HTTP 200:
```json
{"job":{"id":"j-0001","clientId":"u-0001","car":"2021 Honda Accord","service":"Full Detail","location":"3403 Peach Dr, Jacksonville, FL","when":"2026-12-05T10:30","notes":"Dog hair in the back seat.","status":"confirmed","createdAt":"2026-12-02T14:58:37.639Z","workerId":"u-0002","acceptedAt":"2026-12-02T14:58:37.656Z","completedAt":"2026-12-02T14:58:37.736Z","confirmedAt":"2026-12-02T14:58:37.751Z"}}
```

## E1 — Guy who is not the worker completes → 403

`POST /api/jobs/j-0001/complete` as Guy 2 (job accepted by Guy 1) → HTTP 403:
```json
{"error":"Only the guy who picked up this job can mark it done."}
```

## E2 — Completing an open (not accepted) job → 409

`POST /api/jobs/j-0002/complete` as Guy 1 (j-0002 still open) → HTTP 409:
```json
{"error":"That job is not accepted yet."}
```
Check order note: status is checked before worker on complete — an open job
has no workerId, so completing it must be a 409, not a 403.

## E3 — Client confirms before completion → 409

`POST /api/jobs/j-0002/confirm` as the Client (j-0002 still open) → HTTP 409:
```json
{"error":"That job is not completed yet."}
```

## E4 — Non-owner Client confirms → 403

`POST /api/jobs/j-0001/confirm` as Client 2 (j-0001 completed, owned by
the first Client) → HTTP 403:
```json
{"error":"That job is not yours."}
```

## E5 — No token → 401

`POST /api/jobs/j-0001/complete` with no Authorization header → HTTP 401:
```json
{"error":"Not signed in."}
```
`POST /api/jobs/j-0001/confirm` with no Authorization header → HTTP 401:
```json
{"error":"Not signed in."}
```

## E6 — Missing job → 404

`POST /api/jobs/j-9999/complete` as Guy 1 → HTTP 404:
```json
{"error":"Job not found."}
```
`POST /api/jobs/j-9999/confirm` as the Client → HTTP 404:
```json
{"error":"Job not found."}
```

## E7 — Wrong role → 403 (extra checks)

`POST /api/jobs/j-0001/complete` as the Client → HTTP 403:
```json
{"error":"Only guys can mark jobs done."}
```
`POST /api/jobs/j-0001/confirm` as Guy 1 → HTTP 403:
```json
{"error":"Only clients can confirm jobs."}
```

## X1/X2 — Repeating a finished step → 409 (extra checks)

`POST /api/jobs/j-0001/complete` as Guy 1 after confirmation → HTTP 409:
```json
{"error":"That job is not accepted yet."}
```
`POST /api/jobs/j-0001/confirm` as the Client after confirmation → HTTP 409:
```json
{"error":"That job is not completed yet."}
```

## L1 — Client /mine after the flow

`GET /api/jobs/mine` as the Client → HTTP 200: `j-0001` status `confirmed`
(with `completedAt` and `confirmedAt`), `j-0002` status `open`.

## L2 — Guy /accepted after the flow

`GET /api/jobs/accepted` as Guy 1 → HTTP 200, `{"jobs":[]}` (j-0001 left
the accepted list when it was completed).

## P1 — Pages load

- `/` → HTTP 200 (1,361 bytes), contains the "My jobs" link.
- `/my-jobs.html` → HTTP 200 (27,609 bytes)
- `/browse.html` → HTTP 200 (22,359 bytes)
- `/signup.html` → HTTP 200 (26,875 bytes)
- `/post-job.html` → HTTP 200 (24,775 bytes)

## D1 — db.json during tests

`j-0001` held `status: "confirmed"`, `workerId: "u-0002"`,
`acceptedAt: "2026-12-02T14:58:37.656Z"`,
`completedAt: "2026-12-02T14:58:37.736Z"`,
`confirmedAt: "2026-12-02T14:58:37.751Z"`; `j-0002` held `status: "open"`.
`data/db.json` reset to the committed empty schema before committing.
Server stopped; port 3105 free after the run.

## Page behavior note

The artifact audit exercised the no-token sign-in gate live (sign-in card
with the gold Sign in button to `/signup.html` renders; no console errors,
no overflow). The token-present flows (role lists, Mark Done, Confirm,
confirmation cards, error box) could not be driven in the audit sandbox —
no backend at `/api` on the artifact origin; those endpoints only exist
when the page is served from the app's `public/` folder. Those code paths
were verified by construction and code review, and every endpoint they
call was verified live by curl above (H1, H2, L1, L2). The page file in
the repo was checked by grep: it references `/api/me`, `/api/jobs/accepted`,
`/api/jobs/mine`, builds `/api/jobs/<id>/complete` and `/api/jobs/<id>/confirm`
from the job id, reads `ikag_token`, and contains the "Mark Done", "Confirm",
"Job marked done", "Job confirmed", and "Sign in needed" strings.

## QEN verification (Dec 2, 2026 — independent re-test on branch aci-005-complete-confirm)

- PR #4 confirmed OPEN before merge: head `aci-005-complete-confirm`, 6 files as listed.
- QEN re-ran the flows live on port 3000: GET /my-jobs.html 200; happy path open → accepted → completed → confirmed (statuses shown at each step); complete open job → 409; confirm open job → 409; non-owner Client confirm → 403; re-complete / re-confirm → 409; no token → 401; missing job → 404; Client completing → 403; Guy confirming → 403; /mine showed both jobs confirmed; /accepted empty; db.json held both jobs confirmed. Results match the AIW's record exactly.
- One correction during QEN testing (my test error, not an app bug): a first targeted re-test of the non-worker-complete rule ran the server from main, where the complete endpoint does not exist yet — it returned 404. Re-ran on the branch: Guy 2 completing an ACCEPTED job he did not pick up → 403, "Only the guy who picked up this job can mark it done." — matches the AIW's E1 exactly.
- Server stopped after tests; port 3000 free; db.json reset; back on main, tree clean.
- PR #4 merged by QEN (`964e16b`), branch deleted.
- **VERDICT: ACI-005 VERIFIED.** Next: ACI-006.

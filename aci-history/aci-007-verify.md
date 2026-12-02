# ACI-007 Verify — Ratings + minimal admin view

Branch: `aci-007-ratings-admin`. Server run locally on port 3107
(`PORT=3107 node server.js`). Test accounts (password `1234`):
- Client: tclient7@test.local → user `u-0001`, token `0b2617…`
- Guy 1: tguy7a@test.local → user `u-0002`, token `0f244d…`
- Client 2: tclient7b@test.local → user `u-0003`, token `f39798…`

Setup: client added a Visa test card (201), posted 3 jobs (all 201, open):
- `j-0001` — 2021 Honda Accord, Full Detail, 3403 Peach Dr, 2026-12-05T10:30
- `j-0002` — 2018 Toyota Camry, Interior Detail, 3403 Peach Dr, 2026-12-05T10:30
- `j-0003` — 2020 Ford F-150, Exterior Detail, 3403 Peach Dr, 2026-12-05T10:30
Guy 1 picked up all three (200), completed all three (200). Client confirmed
j-0001 and j-0002 (200); j-0003 left completed (not confirmed) for the
rate-before-confirm case.

## R1 — Rate a confirmed job → 201, rating recorded

`POST /api/jobs/j-0001/rating` as the Client
`{"stars":5,"comment":"Great detail, car looks brand new."}` → HTTP 201:
```json
{"rating":{"id":"r-0001","jobId":"j-0001","clientId":"u-0001","workerId":"u-0002","stars":5,"comment":"Great detail, car looks brand new.","createdAt":"2026-12-02T15:07:18.462Z"}}
```
`POST /api/jobs/j-0002/rating` as the Client `{"stars":4}` → HTTP 201:
```json
{"rating":{"id":"r-0002","jobId":"j-0002","clientId":"u-0001","workerId":"u-0002","stars":4,"comment":"","createdAt":"2026-12-02T15:07:18.471Z"}}
```

## R2 — Second rating of the same job → 409

`POST /api/jobs/j-0002/rating` as the Client `{"stars":3}` → HTTP 409.

## R3 — Rate before confirm → 409

`POST /api/jobs/j-0003/rating` as the Client (j-0003 completed, not
confirmed) `{"stars":5}` → HTTP 409.

## R4 — Non-owner Client rates → 403

`POST /api/jobs/j-0001/rating` as Client 2 `{"stars":1}` → HTTP 403.

## R5 — Bad stars → 400

- `{"stars":0}` → HTTP 400.
- `{"stars":6}` → HTTP 400.
- `{"comment":"no stars"}` (stars missing) → HTTP 400.
- `{"stars":4.5}` (non-integer) → HTTP 400.

## R6 — Guy rating → 403

`POST /api/jobs/j-0001/rating` as Guy 1 `{"stars":5}` → HTTP 403.

## R7 — No token → 401; missing job → 404

`POST /api/jobs/j-0001/rating` with no Authorization header → HTTP 401.
`POST /api/jobs/j-9999/rating` as the Client → HTTP 404.

## W1 — Worker ratings: correct average across two ratings

`GET /api/ratings/worker/u-0002` as the Client → HTTP 200:
count 2, average 4.5, stars 5,4 (r-0001 5 stars, r-0002 4 stars).
`GET /api/ratings/worker/u-9999` → HTTP 404.

## A1 — Admin overview counts match the test data exactly

`GET /api/admin/overview` as the Client → HTTP 200:
```json
{"users":{"total":3,"clients":2,"guys":1},"jobs":{"total":3,"byStatus":{"open":0,"accepted":0,"completed":1,"confirmed":2}},"payments":{"total":3,"held":1,"released":2,"totalReleasedAmount":228,"currency":"USD"},"ratings":{"total":2,"average":4.5}}
```
Users 3 (2 clients, 1 guy) — matches the 3 signups. Jobs 3 (completed 1 =
j-0003, confirmed 2 = j-0001, j-0002). Payments 3 (held 1 = j-0003 $99
Exterior, released 2 = j-0001 $149 Full + j-0002 $79 Interior,
totalReleasedAmount 228 = 149 + 79). Ratings 2, average 4.5 = (5 + 4) / 2.
`GET /api/admin/overview` with no token → HTTP 401.

## D1 — db.json during tests

- `ratings`: `r-0001:j-0001:5:u-0002`, `r-0002:j-0002:4:u-0002`.
- `jobs`: `j-0001:confirmed`, `j-0002:confirmed`, `j-0003:completed`.
- `payments`: `pay-0001:released:149`, `pay-0002:released:79`,
  `pay-0003:held:99`.
- `data/db.json` reset to the committed empty schema before committing.
  Server stopped; port 3107 free after the run.

## P1 — Pages load

- `/` → HTTP 200, contains the "Admin" link.
- `/my-jobs.html` → HTTP 200.
- `/admin.html` → HTTP 200 (19,905 bytes); contains the fetch to
  `/api/admin/overview` with the Bearer header, the "Sign in needed" gate,
  and the "Overview" heading.
- Artifact audit (builder handoff): no console errors, no horizontal
  overflow on mobile, no broken assets; the no-token state renders the
  navy/gold header, "Sign in needed" card, gold Sign in button to
  `/signup.html`, and footer home link. Token-present paths verified with a
  Node harness against the page's actual script (19/19 checks passed:
  correct URL and Bearer header, all values rendered, released amount
  formatted as $745.50, star fill 92% for a 4.6 average); a 401 response
  shows the error box and keeps content hidden. Dark mode implemented via
  prefers-color-scheme but not screenshot-captured in dark by the audit.

## Page behavior note

The artifact audit exercised the no-token sign-in gate live (sign-in card
with the gold Sign in button to `/signup.html` renders; no console errors,
no overflow). The token-present flows on the admin page and the rating UI
on My Jobs (Rate button, star picker, Submit rating, stars shown after
rating) could not be driven in the audit sandbox — no backend at `/api`
on the artifact origin; those endpoints only exist when the page is served
from the app's `public/` folder. Those code paths were verified by
construction and code review, and every endpoint they call was verified
live by curl above (R1–R7, W1, A1). The page files in the repo were checked
by grep: `public/admin.html` references `/api/admin/overview`, reads
`ikag_token`, contains "Sign in needed"; `public/my-jobs.html` references
`/api/ratings/worker/`, builds `/api/jobs/<id>/rating` from the job id,
and contains "Rate this job", "Submit rating", "You rated this job".

## QEN verification (Dec 2, 2026 — independent re-test on branch aci-007-ratings-admin)

- PR #6 confirmed OPEN before merge: head `aci-007-ratings-admin`, 8 files as listed.
- QEN re-ran the flows live on port 3000: GET /admin.html 200, Admin link on /; card 201; 3 jobs posted 201; pickups + completes 200; confirms 200; rate j-0001 → 201 r-0001 5 stars with comment; rate j-0002 → 201 r-0002 4 stars; second rating → 409; rate before confirm → 409; non-owner → 403; stars 0/6/4.5/missing → 400; Guy rating → 403; no token → 401; missing job → 404; worker ratings count 2 average 4.5 stars 5,4; unknown worker → 404; admin overview users 3 (2 clients, 1 guy), jobs 3 (completed 1, confirmed 2), payments 3 (held 1, released 2, totalReleasedAmount 228), ratings 2 average 4.5; overview no token → 401; db.json matched exactly (ratings r-0001:5, r-0002:4; pay-0001:released:149, pay-0002:released:79, pay-0003:held:99). Results match the AIW's record exactly.
- Server stopped after test; port 3000 free; db.json reset; back on main, tree clean.
- PR #6 merged by QEN (`b6aab77`), branch deleted.
- **VERDICT: ACI-007 VERIFIED.** Next: ACI-008 (final).
- Flag note (plain, per standing instruction): the AIW's final exec in this ACI (git push of the response commit + `gh pr view 6`) returned a system notice that the result had failed an execution-risk check. The commands had already completed successfully before the notice (push 7638973..074889d, PR #6 confirmed OPEN). No further git actions were taken after the notice. Work proceeded under Tee's standing approval for this repo. No action needed.

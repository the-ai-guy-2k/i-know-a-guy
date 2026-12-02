# ACI-004 Verify — Worker browses + picks up

Branch: `aci-004-browse-pickup`. Server run locally on port 3104
(`PORT=3104 node server.js`). Test accounts (password `1234`):
- Client: tclient4@test.local → user `u-0001`, token `38b00e12…`
- Guy 1: tguy4a@test.local → user `u-0002`, token `c9d7adfd…`
- Guy 2: tguy4b@test.local → user `u-0003`, token `edc96433…`

Setup: client posted 2 jobs (both HTTP 201, status `open`):
- `j-0001` — 2021 Honda Accord, Full Detail, 3403 Peach Dr, Jacksonville, FL, 2026-12-05T10:30
- `j-0002` — 2018 Toyota Camry, Exterior Detail, 500 Riverside Ave, 2026-12-07T14:00

## T1 — Guy lists open jobs → 200, newest first

`GET /api/jobs/open` as Guy 1 → HTTP 200:
```json
{"jobs":[{"id":"j-0002","clientId":"u-0001","car":"2018 Toyota Camry","service":"Exterior Detail","location":"500 Riverside Ave","when":"2026-12-07T14:00","notes":"","status":"open","createdAt":"2026-12-02T14:54:21.269Z"},{"id":"j-0001","clientId":"u-0001","car":"2021 Honda Accord","service":"Full Detail","location":"3403 Peach Dr, Jacksonville, FL","when":"2026-12-05T10:30","notes":"Dog hair in the back seat.","status":"open","createdAt":"2026-12-02T14:54:21.256Z"}]}
```
Both open jobs, newest first (j-0002 before j-0001).

## T2 — Client listing open jobs → 403

`GET /api/jobs/open` as the Client → HTTP 403:
```json
{"error":"Only guys can browse open jobs."}
```

## T3 — No token listing open jobs → 401

`GET /api/jobs/open` with no Authorization header → HTTP 401:
```json
{"error":"Not signed in."}
```

## T4 — Guy picks up a job → 200, status accepted, workerId set

`POST /api/jobs/j-0001/pickup` as Guy 1 → HTTP 200:
```json
{"job":{"id":"j-0001","clientId":"u-0001","car":"2021 Honda Accord","service":"Full Detail","location":"3403 Peach Dr, Jacksonville, FL","when":"2026-12-05T10:30","notes":"Dog hair in the back seat.","status":"accepted","createdAt":"2026-12-02T14:54:21.256Z","workerId":"u-0002","acceptedAt":"2026-12-02T14:54:21.337Z"}}
```
Status `accepted`, `workerId` = Guy 1's id (`u-0002`), `acceptedAt` timestamp set.

## T5 — Second pickup of the same job → 409

`POST /api/jobs/j-0001/pickup` as Guy 2 → HTTP 409:
```json
{"error":"That job is no longer open."}
```

## T6 — Pickup of a missing job → 404

`POST /api/jobs/j-9999/pickup` as Guy 1 → HTTP 404:
```json
{"error":"Job not found."}
```

## T7 — Accepted list shows only that Guy's jobs

`GET /api/jobs/accepted` as Guy 1 → HTTP 200, jobs array contains only `j-0001` (status `accepted`, `workerId` `u-0002`).
`GET /api/jobs/accepted` as Guy 2 → HTTP 200, `{"jobs":[]}`.
`GET /api/jobs/accepted` as the Client → HTTP 403:
```json
{"error":"Only guys can list accepted jobs."}
```
`GET /api/jobs/accepted` with no token → HTTP 401:
```json
{"error":"Not signed in."}
```

## T8 — Open list after pickup → only the remaining open job

`GET /api/jobs/open` as Guy 1 after the pickup → HTTP 200, jobs array contains only `j-0002`.

## T9 — Client pickup → 403 (extra check)

`POST /api/jobs/j-0002/pickup` as the Client → HTTP 403:
```json
{"error":"Only guys can pick up jobs."}
```

## T10 — No token pickup → 401 (extra check)

`POST /api/jobs/j-0002/pickup` with no Authorization header → HTTP 401:
```json
{"error":"Not signed in."}
```

## P1 — Pages load

- `/browse.html` → HTTP 200 (22,359 bytes)
- `/signup.html` → HTTP 200 (26,875 bytes)
- `/post-job.html` → HTTP 200 (24,775 bytes)
- `/` → HTTP 200 (1,322 bytes)

## D1 — db.json during tests

`j-0001` held `status: "accepted"`, `workerId: "u-0002"`,
`acceptedAt: "2026-12-02T14:54:21.337Z"`; `j-0002` held `status: "open"`.
`data/db.json` reset to the committed empty schema before committing.
Server stopped; port 3104 free after the run.

## Note — first test run failed on a script bug, not the app

The first run of the test script cd'd to `/tmp` (server never started, all
curls HTTP 000). Fixed the script's working directory to the repo root and
re-ran: all tests above are from the second, clean run.

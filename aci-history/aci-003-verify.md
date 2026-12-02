# ACI-003 Verify — Client posts a job

Branch: `aci-003-post-job`. Server run locally on port 3103
(`PORT=3103 node server.js`). Test accounts (password `1234`):
- Client 1: tclient1@test.local → user `u-0001`, token `d142d017…`
- Guy: tguy1@test.local → user `u-0002`, token `cca1ddba…`
- Client 2: tclient2@test.local → user `u-0003`, token `01887bfa…`

## T1 — Client posts a job → 201, status open

`POST /api/jobs` as Client 1, body
`{"car":"2021 Honda Accord","service":"Full Detail","location":"3403 Peach Dr, Jacksonville, FL","when":"2026-12-05T10:30","notes":"Dog hair in the back seat."}`

Response, HTTP 201:
```json
{"job":{"id":"j-0001","clientId":"u-0001","car":"2021 Honda Accord","service":"Full Detail","location":"3403 Peach Dr, Jacksonville, FL","when":"2026-12-05T10:30","notes":"Dog hair in the back seat.","status":"open","createdAt":"2026-12-02T14:49:56.277Z"}}
```

## T2 — Guy posting → 403

`POST /api/jobs` as the Guy → HTTP 403:
```json
{"error":"Only clients can post jobs."}
```

## T3 — No token → 401

`POST /api/jobs` with no Authorization header → HTTP 401:
```json
{"error":"Not signed in."}
```

## T4 — Bad service → 400 (extra check)

`POST /api/jobs` as Client 1 with `"service":"Wax Only"` → HTTP 400:
```json
{"error":"Choose a service: interior, exterior, or full detail."}
```

## T5 — Second client posts → 201

`POST /api/jobs` as Client 2, body
`{"car":"2018 Toyota Camry","service":"Exterior Detail","location":"500 Riverside Ave","when":"2026-12-07T14:00","notes":""}`

Response, HTTP 201: job `j-0002`, clientId `u-0003`, service
`Exterior Detail`, status `open`.

## G1 — /api/jobs/mine lists only the posting client's jobs

`GET /api/jobs/mine` as Client 1 → HTTP 200, jobs array contains only
`j-0001` (clientId `u-0001`).
`GET /api/jobs/mine` as Client 2 → HTTP 200, jobs array contains only
`j-0002` (clientId `u-0003`).

## G3/G4 — /api/jobs/mine access control

As the Guy → HTTP 403 `{"error":"Only clients can list their jobs."}`.
No token → HTTP 401 `{"error":"Not signed in."}`.

## G5–G8 — GET /api/jobs/:id

- Owner (Client 1) `GET /api/jobs/j-0001` → HTTP 200, full job object.
- Guy `GET /api/jobs/j-0001` → HTTP 403 `{"error":"That job is not yours."}`.
- Other client (Client 2) `GET /api/jobs/j-0001` → HTTP 403 `{"error":"That job is not yours."}`.
- Owner `GET /api/jobs/j-9999` → HTTP 404 `{"error":"Job not found."}`.

## P1–P3 — Page loads

- `GET /post-job.html` → HTTP 200, 24,775 bytes.
- `GET /signup.html` → HTTP 200, 26,875 bytes.
- `GET /` → HTTP 200, 1,280 bytes.

## db.json — jobs landed with status open (before reset)

- `j-0001`, clientId `u-0001`, service `Full Detail`, status `open`.
- `j-0002`, clientId `u-0003`, service `Exterior Detail`, status `open`.

## Page session gate (artifact builder verification, stubbed endpoints)

The artifact builder verified the shipped page live via probe with
faithful stubs of GET /api/me and POST /api/jobs: no token → sign-in
card with working `/signup.html` link (desktop + mobile screenshots);
Guy role → "Clients only" card; Client role → full form; end-to-end
submit showed the confirmation with all details, date formatted,
`STATUS: OPEN` chip, job reference, and "Post another job" reset;
empty submit produced the inline validation alert. One audit finding
fixed mid-build: package radios were opacity-hidden and flagged
unreachable on phones — replaced with visible styled native radios and
re-audited clean. The page's network behavior against the REAL server
was verified by the curl tests above (same endpoints, same shapes); the
session-gate code paths in the shipped source call GET /api/me and branch
on `user.role` exactly as stubbed. Live-browser click-through against the
real server was not run in this ACI (no browser in this environment).

## Cleanup

- Server stopped after tests; port 3103 closed (curl returns 000).
- `data/db.json` reset to the committed empty schema
  (`{"jobs":[],"payments":[],"ratings":[],"users":[]}`) before committing.
  Test data never committed.
- `node --check server.js` passed after the service-label fix.

## QEN verification (Dec 2, 2026 — independent re-test on branch aci-003-post-job)

- PR #2 confirmed OPEN before merge: head `aci-003-post-job`, 6 files as listed.
- QEN re-ran the flows live on port 3000: GET / 200; GET /post-job.html 200 (contains "Post a job", "Full Detail", "Interior"); Client posts job → 201, job j-0001, status `open`, all fields correct; Guy posts → 403; no token → 401; bad service → 400; GET /api/jobs/mine → only the posting client's job; GET /api/jobs/j-0001 owner → 200; Guy reads it → 403; missing id → 404; db.json held j-0001:open. Results match the AIW's record exactly.
- Server stopped after test; port 3000 free; db.json reset; back on main, tree clean.
- PR #2 merged by QEN (`7fc3a51`), branch deleted.
- **VERDICT: ACI-003 VERIFIED.** Next: ACI-004.

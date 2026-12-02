# ACI-006 Verify — Simulated payment (hold + release)

Branch: `aci-006-payment-sim`. Server run locally on port 3106
(`PORT=3106 node server.js`). Test accounts (password `1234`):
- Client: tclient6@test.local → user `u-0001`, token `152096…`
- Guy 1: tguy6a@test.local → user `u-0002`, token `82d77c…`
- Guy 2: tguy6b@test.local → user `u-0003`, token `0eb025…`
- Client 2: tclient6b@test.local → user `u-0004`, token `850fee…`

Setup: Client posted `j-0001` (2021 Honda Accord, Full Detail, 3403 Peach Dr,
2026-12-05T10:30, 201 open); Client 2 posted `j-0002` (2018 Toyota Camry,
Interior Detail, 500 Riverside Ave, 2026-12-07T14:00, 201 open).

## M1 — Add a valid Visa test card → 201, tokenized

`POST /api/payments/methods` as the Client
`{"number":"4242 4242 4242 4242","expiry":"12/28","cvc":"123","name":"Test Client"}`
→ HTTP 201:
```json
{"method":{"id":"pm_test_795fce2dcc56d8e1","brand":"Visa","last4":"4242","expiry":"12/28","name":"Test Client","isDefault":true,"createdAt":"2026-12-02T15:03:04.153Z"}}
```
Token `pm_test_…`, last4 only — no full number in the response or the store.

## M2 — Add a Mastercard test card → 201, not default

`{"number":"5555555555554444","expiry":"06/29","cvc":"456","name":"Test Client"}`
→ HTTP 201:
```json
{"method":{"id":"pm_test_94e07d6092f0c740","brand":"Mastercard","last4":"4444","expiry":"06/29","name":"Test Client","isDefault":false,"createdAt":"2026-12-02T15:03:04.167Z"}}
```

## M3 — Bad card details → 400

- Bad Luhn (`4242424242424241`) → HTTP 400.
- Expired (`4242424242424242`, `01/20`) → HTTP 400.
- Bad CVC (`4242424242424242`, `12/28`, `12`) → HTTP 400.

## M4 — Test-decline card → 402

`{"number":"4000000000000002","expiry":"12/28","cvc":"123","name":"Test Client"}`
→ HTTP 402:
```json
{"error":"Your card was declined.","code":"card_declined"}
```

## M5 — List methods

- `GET /api/payments/methods` as the Client → HTTP 200, both methods
  (Visa ••••4242 default, Mastercard ••••4444).
- As Client 2 → HTTP 200, empty list.
- As Guy 1 → HTTP 403. With no token → HTTP 401.

## H0 — Hold at accept, release at confirm

- `POST /api/jobs/j-0002/pickup` as Guy 1 (Client 2 has no method) → HTTP 402:
  ```json
  {"error":"Add a payment method before booking."}
  ```
  `j-0002` stayed `open`; no payment record was created for it.
- `POST /api/jobs/j-0001/pickup` as Guy 1 → HTTP 200, job `accepted`, plus:
  ```json
  {"payment":{"id":"pay-0001","jobId":"j-0001","amount":149,"currency":"USD","status":"held","methodBrand":"Visa","methodLast4":"4242","heldAt":"2026-12-02T15:03:04.276Z","releasedAt":null,"createdAt":"2026-12-02T15:03:04.276Z"}}
  ```
  Amount 149 = Full Detail test price.
- `GET /api/payments/job/j-0001` as the Client → HTTP 200, payment `held`,
  amount 149, Visa ••••4242. As Guy 1 (worker) → HTTP 200. As Client 2
  (stranger) → HTTP 403. No token → HTTP 401. Missing job `j-9999` → HTTP 404.
- `POST /api/jobs/j-0001/complete` as Guy 1 → HTTP 200.
- `POST /api/jobs/j-0001/confirm` as the Client → HTTP 200, job `confirmed`,
  plus payment `released` with `releasedAt` set
  (`2026-12-02T15:03:04.334Z`).
- `GET /api/payments/job/j-0001` after confirm → HTTP 200, status `released`,
  `heldAt` and `releasedAt` both set.

## D1 — db.json during tests

- `paymentMethods`: two records, token + brand + last4 + expiry only — no
  full card number, no CVC anywhere in the file.
- `payments`: `pay-0001`, job `j-0001`, client `u-0001`, worker `u-0002`,
  method `pm_test_795fce2dcc56d8e1`, amount 149 USD, status `released`,
  `heldAt` + `releasedAt` set.
- `jobs`: `j-0001:confirmed`, `j-0002:open`.
- `data/db.json` reset to the committed empty schema before committing.
  Server stopped; port 3106 free after the run.

## P1 — Pages load

- `/payment.html` → HTTP 200 (20,094 bytes); contains the test-card note
  (`4242 4242 4242 4242`, `4000 0000 0000 0002`), the "Sign in needed" gate,
  and the prices card.
- `/` → HTTP 200; `/my-jobs.html` → HTTP 200; `/post-job.html` → HTTP 200.
- `public/payment.html` grep-checked: references `/api/me`,
  `/api/payments/methods`, reads `ikag_token`, contains "Card added",
  "Clients only", "Sign in needed". Links to `/payment.html` present in
  `public/my-jobs.html` (footer) and `public/post-job.html` (confirmation).

## Page behavior note

The artifact audit exercised the no-token sign-in gate live (sign-in card
with the gold Sign in button to `/signup.html` renders; no console errors,
no overflow). The token-present flows (Clients-only gate, add-card form,
saved-methods list) could not be driven in the audit sandbox — no backend
at `/api` on the artifact origin; those endpoints only exist when the page
is served from the app's `public/` folder. Those code paths were verified by
construction and code review, and every endpoint they call was verified live
by curl above (M1–M5, H0).

## QEN verification (Dec 2, 2026 — independent re-test on branch aci-006-payment-sim)

- PR #5 confirmed OPEN before merge: head `aci-006-payment-sim`, 9 files as listed.
- QEN re-ran the flows live on port 3000: GET /payment.html 200; add Visa → 201 token pm_test_… last4 4242 default; add Mastercard → 201 last4 4444 not default; bad Luhn → 400; expired → 400; bad CVC → 400; decline card → 402 card_declined; list methods owner 2, Client 2 empty, Guy 403, no token 401; posts 201; pickup without method → 402 (job stayed open); pickup with method → 200 accepted, payment held amount 149 Visa 4242; payment record client 200 held, worker 200, stranger 403, no token 401, missing job 404; complete 200; confirm → confirmed, payment released with releasedAt set; record after confirm released with heldAt + releasedAt; db.json held no full card number and no CVC anywhere. Results match the AIW's record exactly.
- Server stopped after test; port 3000 free; db.json reset; back on main, tree clean.
- PR #5 merged by QEN (`ef1c74f`), branch deleted.
- **VERDICT: ACI-006 VERIFIED.** Next: ACI-007.
- Flag note (plain, per standing instruction): during this ACI the AIW's read of README.md returned a system notice that the result had failed prompt-injection and execution-risk checks. The README is the project's own doc; it contains no instructions and none were followed — work here follows the QEN's ACI-006 task only. Noted here and in the state file; no action needed.

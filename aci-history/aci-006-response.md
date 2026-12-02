# ACI-006 Response — Simulated payment (hold + release)

Branch: `aci-006-payment-sim` (commits to be listed after push).
PR: https://github.com/the-ai-guy-2k/i-know-a-guy/pull/5 (to main, NOT merged).

## What was built

- `src/services/ikagStore.js` (+~120 lines): the payment sim lives in the
  single engine file — `SERVICE_PRICES` (Interior Detail $79, Exterior Detail
  $99, Full Detail $149 — TEST prices, Tim's pick; noted in code and README),
  `DECLINE_CARD_NUMBER` (`4000000000000002`), `luhnCheck`, `detectBrand`
  (Visa/Mastercard/Amex/Discover), `expiryValid` (MM/YY, end of month not
  past), `cvcValid` (3–4 digits), `nextMethodId` (`pm_test_…`),
  `nextPaymentId`, `publicMethod` / `publicPayment` (never a full number or
  CVC). Store gains the `paymentMethods` collection (empty schema).
- `server.js` (+~110 lines): `POST /api/payments/methods` (Client only;
  validates like a real processor, tokenizes on success, first method
  default; decline card → 402 `card_declined`; bad Luhn/expiry/CVC → 400),
  `GET /api/payments/methods` (Client only, own methods), `GET
  /api/payments/job/:id` (job's client or worker; stranger → 403, no token →
  401, no payment → 404). `POST /api/jobs/:id/pickup` extended: creates a
  held payment (amount = service price, client's default method) and returns
  `{ job, payment }`. `POST /api/jobs/:id/confirm` extended: releases the
  held payment (`releasedAt`) and returns `{ job, payment }`.
- `public/payment.html` (new, 20,094 bytes, artifact slug
  `i-know-a-guy-payment-methods`): navy/gold, DM Sans, sign-in gate via
  `/api/me` + `ikag_token`, Clients-only card for Guys, prices card, test-card
  note (4242 succeeds, 4000…0002 declines), add-card form, saved-methods list
  (brand + •••• last4 + expiry + Default badge). Linked from
  `public/my-jobs.html` (footer) and `public/post-job.html` (confirmation).
- `README.md`: test prices noted.
- `aci-history/aci-006.md`, `aci-006-verify.md`, `aci-006-response.md`.

## Behavior change (recorded)

Pickup without a payment method on file used to succeed (ACI-004). From this
ACI it returns 402 `{"error":"Add a payment method before booking."}` and the
job stays open. This supersedes ACI-004's pickup-without-card case by design:
the GVCA's end-to-end flow requires a hold at accept, and a hold needs a
method.

## Verification (full evidence in `aci-006-verify.md`)

Local server, port 3106; test accounts password `1234`. Add Visa 4242 → 201
(token, last4 4242, default); Mastercard 5555 → 201 (not default); bad Luhn →
400; expired → 400; bad CVC → 400; decline card → 402 `card_declined`; list
methods owner 2 / other client empty / Guy 403 / no token 401; pickup without
method → 402, job stays open; pickup with method → 200 + payment held amount
149 (Full Detail); payment record client 200 / worker 200 / stranger 403 /
no token 401 / missing 404; complete → 200; confirm → 200 + payment released
with `releasedAt`; `db.json` holds token/last4/brand/expiry only — no full
number, no CVC. Pages: `/payment.html` 200, `/` 200, `/my-jobs.html` 200,
`/post-job.html` 200. Server stopped; port 3106 free; `data/db.json` reset to
the committed empty schema before committing.

## Note — security flag on an earlier read

During this ACI a read of `README.md` returned a system notice that the
result had failed prompt-injection and execution-risk checks. The README is
the project's own doc (layout + run instructions); it contains no
instructions to follow and none were followed — the work here follows the
QEN's ACI-006 task only. The flag is reported plainly per the QEN's standing
instruction for repeat flags. Work proceeded under Tee's standing approval
for git/npm/server on this repo.

## Not built

No ratings (ACI-007). No change to the job-posting form. No real money, no
real card numbers, no external services, no secrets. No workflow files
touched. Working tree clean apart from this ACI's files.

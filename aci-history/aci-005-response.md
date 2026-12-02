# ACI-005 Response — Complete + client confirm

Branch: `aci-005-complete-confirm` (commit 8096029, + response commit below).
PR: https://github.com/the-ai-guy-2k/i-know-a-guy/pull/4 (to main, NOT merged — QEN verifies first).

## What was done

1. **Server endpoints** (`server.js`, +51 lines): `POST /api/jobs/:id/complete`
   (Guy only — 403 for Client, 401 with no token; missing job 404; non-accepted
   job 409; non-worker Guy 403; accepted job → status `"completed"`,
   `completedAt` timestamp, returns the job) and
   `POST /api/jobs/:id/confirm` (Client only — 403 for Guy, 401 with no token;
   missing job 404; non-owner Client 403; non-completed job 409; completed
   job → status `"confirmed"`, `confirmedAt` timestamp, returns the job).
   Check order on complete is status-then-worker: an open job has no workerId,
   so completing it must be a 409, not a 403. `node --check` passed.
2. **My Jobs page** (`public/my-jobs.html`, 27,609 bytes, built via the
   artifact route — artifact slug `i-know-a-guy-my-jobs` — and exported
   into `public/`): navy #182941 / gold #CDA140 brand header with car mark,
   DM Sans, dark mode supported. Session gate mirrors `browse.html`: reads
   `ikag_token` and checks GET /api/me — no token or 401 → sign-in card with
   link to `/signup.html`. Guy → GET /api/jobs/accepted, each accepted job
   as a card (car, service as a gold chip, Accepted chip, location, locally
   formatted date/time, notes when present, reference) with a Mark Done
   button; Mark Done POSTs `/api/jobs/:id/complete` and shows a "Job marked
   done" confirmation card with the job details and a "Back to my jobs"
   button. Client → GET /api/jobs/mine, each job as a card with a status
   chip (Open green, Accepted amber, Completed blue, Confirmed green with
   check); a Confirm button appears only on completed jobs, POSTs
   `/api/jobs/:id/confirm`, shows a "Job confirmed" confirmation card.
   Server error messages surface in an error box; Refresh button, loading
   spinner, role-specific empty states (client's links to `/post-job.html`).
   No placeholder jobs — the list comes only from the API. No payment, no
   ratings.
3. **Reachability** (`public/index.html`): added a "My jobs" link next to
   "Browse jobs".
4. **History files:** `aci-history/aci-005.md` (the ACI text),
   `aci-005-verify.md` (full curl evidence), this file.

## Verification summary (full evidence in aci-005-verify.md)

Local server on port 3105. Test accounts password `1234`: client u-0001,
Guy 1 u-0002, Guy 2 u-0003, Client 2 u-0004. Client posted 2 jobs
(j-0001, j-0002, both 201 open).
- Happy path: open → accepted (Guy 1 pickup, 200) → completed (Guy 1
  complete, 200, `completedAt` set) → confirmed (Client confirm, 200,
  `confirmedAt` set).
- Guy 2 (not the worker) completing j-0001 → 403; completing open j-0002
  → 409; Client confirming j-0002 before completion → 409; Client 2
  (non-owner) confirming j-0001 → 403; no token complete/confirm → 401;
  missing job complete/confirm → 404; Client completing → 403; Guy
  confirming → 403; re-complete / re-confirm after confirmation → 409.
- Client `/mine` → j-0001 `confirmed`, j-0002 `open`; Guy 1 `/accepted`
  → empty after completion.
- Pages: `/` 200 (contains "My jobs"), `/my-jobs.html` 200 (27,609 bytes),
  `/browse.html` 200, `/signup.html` 200, `/post-job.html` 200.
- db.json held j-0001 `confirmed` + `completedAt` + `confirmedAt` during
  tests; reset to the committed empty schema before committing. Server
  stopped; port 3105 free.

## Note — artifact audit limits

The artifact audit exercised the no-token sign-in gate live (no console
errors, no overflow). The token-present flows could not be driven in the
audit sandbox — no backend at `/api` on the artifact origin; those
endpoints only exist when the page is served from the app's `public/`
folder. Those code paths were verified by construction and code review,
and every endpoint they call was verified live by curl above.

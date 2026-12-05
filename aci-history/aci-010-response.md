# ACI-010 — Response

**Branch:** `aci-010-pro-profiles` (from main `65c45fd`)
**Commit:** `03ec1d8`
**PR:** https://github.com/the-ai-guy-2k/i-know-a-guy/pull/9 (open, NOT merged — QEN verifies first)

## What was done

1. **Categories taxonomy** — `CATEGORIES` constant in `src/services/ikagStore.js`: 44 entries, `{name, lane}`. (a) 3 detailing (Interior Detail, Exterior Detail, Full Detail); (b) 12 Abel trades; (c) 29 Angi category names (names only — no Angi copy text, descriptions, or branding). Angi's "Fencing" skipped as a duplicate of Abel's "Fences". Zero duplicate category names. Lanes: detailing 3, handyman 41.
2. **Handyman test prices** — `SERVICE_PRICES` extended in the same file: detailing unchanged (79/99/149). Handyman $149 for remodel/install/build (A/C Repair & Installation, Remodeling, Bathroom Remodeling, Kitchen Remodeling, Addition & Remodeling, Basement Finishing, Roofing, Granite, Countertops, Cabinetry, Decks, Garage Doors); $99 for the other 29 handyman categories. Labelled Tim's pick / test prices in code + README. Verified programmatically: 44 categories, 44 prices, no category without a price, no price without a category.
3. **Pros collection** — `emptyStore` gains `pros: []`; `load()` returns a pros array; `save()` persists it. `publicPro` shaping function added and exported. Abel Rodriquez seeded in the committed `data/db.json` as `p-0001`: name "Abel Rodriquez", phone "(904) 525-0954", tagline "All yuo Need in Quality and Service Guaranteed" (verbatim, typo included), trades = his 12 categories, freeEstimates true, createdAt "2026-12-05T00:00:00.000Z". No email field on the pro record; no email invented.
4. **Pro endpoints** (public, no token) in `server.js`: `GET /api/i-know-a-guy/pros` (list; `?trade=<name>` exact-match filter; unknown trade → empty list, 200) and `GET /api/i-know-a-guy/pros/:id` (missing → 404).
5. **Phone-only signup** — `POST /api/i-know-a-guy/signup`: email optional (absent → stored `email: null`, email checks skipped); phone required + unique across users (duplicate phone → 409). `POST /api/i-know-a-guy/login`: accepts `{email, password}` or `{phone, password}`; email wins if both given; wrong password → 401; unknown identifier → 401. Existing email signup/login behavior unchanged.
6. **Tests** — `test/e2e.js`: fresh store now carries the committed Abel seed (the seed is committed data, not test data). Added 10 checks: phone-only signup → 201 email null; login by phone → 200 token; duplicate phone → 409; phone login wrong password → 401; email login still → 200; GET /api/pros lists Abel (verbatim tagline, 12 trades); `?trade=Plumbing` returns Abel; `?trade=Roofing` returns empty; GET /api/pros/p-0001 → 200; missing pro → 404. Admin overview user-count assertion updated 3 users (2 clients, 1 guy) → 4 users (3 clients, 1 guy) because the phone-only signup adds a client. `npm test`: **44 passed, 0 failed, exit 0**.
7. **README** — Tests section, Layout (`data/db.json` collections), new Prices handyman block, new "Pro directory (ACI-010)" section (pros collection, public endpoints, Abel record, 44 categories, phone-only signup).

## Files changed

- `src/services/ikagStore.js` (+123 lines: pros in store, CATEGORIES, extended SERVICE_PRICES, publicPro)
- `server.js` (+58: phone-only signup, login by email/phone, public pro endpoints)
- `data/db.json` (Abel seed as the only pro; all other collections empty)
- `test/e2e.js` (+85: Abel seed fixture, phone-only + pro-directory checks, updated user count)
- `README.md` (+28: tests, layout, prices, pro directory section)
- `aci-history/aci-010.md`, `aci-010-response.md`, `aci-010-verify.md`

## Notes for the QEN

- **Name reconciliation:** the ACI brief's $149 list names "Deck Building"; the category name from the Angi list is "Decks". The price key is "Decks" ($149) — same intent, exact category name kept so every category has exactly one price. No other name mismatches.
- **Execution-risk flag:** the runtime flagged the `test/e2e.js` read (execution-risk check) during this ACI. Work proceeded under Tee's standing approval for git/npm/server on this repo, as in ACIs 001–009. Flag noted here and in the verify file.
- **Stale README section (not fixed — out of this ACI's scope):** README "Deploy (Replit)" still says "Live home is Replit". GVCA v3 says the live home is Drippy (ACI-009). Flagged for the QEN to decide; no change made here.
- **Two mistakes caught in-loop, fixed before commit:** (1) the curl verification server was started with a pidfile holding the wrapper shell's PID (4673), not the node process (4676) — killed 4676 directly, confirmed port 3457 free; (2) `git checkout -- data/db.json` after the curl run reverted the uncommitted Abel seed (it restored the committed empty schema) — re-wrote the seed file and re-ran `npm test` (44/44) to confirm the final state.
- No workflow files touched. No Droplet work (deploy blocked). No new dependencies. No find-a-pro page, no job-posting change, no add-a-pro form (ACI-011 / out of scope).

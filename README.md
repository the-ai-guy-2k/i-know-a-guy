# I Know A Guy

Mobile car detailing, one lane. The US version of Giggit — same engine, same process.

## The build

Built with the QEN/ACI method. One GVCA is the single reference for the whole build:

- GVCA: `~/workspace/your_files/gvca-acice-i-know-a-guy/gvca-acice-i-know-a-guy.md`
- Audit trail: `aci-history/` — one `aci-NNN.md` + response + verify file per ACI. One ACI, one response; no ACI, no response.

## Run it

```bash
npm install
npm start
```

Then open http://localhost:3000.

## Layout

- `server.js` — Express skeleton, serves `public/`
- `public/` — web app (placeholder until later ACIs)
- `src/services/ikagStore.js` — single engine/store file (JSON persistence to `data/db.json`)
- `data/db.json` — the store (empty schema; collections: users, jobs, payments, ratings)
- `.replit` — Replit runs `npm start`

## Rules

- Pretend money only. No real money, no real card processing, no external services.
- No secrets or credentials in this repo.

## Prices (test only — ACI-006)

- Interior Detail $79 · Exterior Detail $99 · Full Detail $149. Pretend money; the amount is held at accept and released at confirm. Tim's pick; Tee can change them.

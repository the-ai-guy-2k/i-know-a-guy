// I Know A Guy — single engine/store file skeleton (ACI-001).
// In-memory store + JSON file persistence to data/db.json.
// Empty collections only; no business logic yet. Later ACIs add it.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DB_PATH = path.join(__dirname, '..', '..', 'data', 'db.json');

function emptyStore() {
  return { users: [], jobs: [], payments: [], ratings: [], paymentMethods: [], pros: [] };
}

function load() {
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const data = JSON.parse(raw);
    return {
      users: Array.isArray(data.users) ? data.users : [],
      jobs: Array.isArray(data.jobs) ? data.jobs : [],
      payments: Array.isArray(data.payments) ? data.payments : [],
      ratings: Array.isArray(data.ratings) ? data.ratings : [],
      paymentMethods: Array.isArray(data.paymentMethods) ? data.paymentMethods : [],
      pros: Array.isArray(data.pros) ? data.pros : [],
    };
  } catch (err) {
    if (err.code === 'ENOENT') return emptyStore();
    throw err;
  }
}

function save(store) {
  fs.writeFileSync(DB_PATH, JSON.stringify(store, null, 2) + '\n', 'utf8');
  return store;
}

// ---------- categories (ACI-010) ----------
// Service taxonomy, category NAMES only. Built in order: (a) the existing
// detailing services; (b) Abel Rodriquez's trades (first pro, seeded in
// data/db.json); (c) Angi category names (names only — no Angi copy text,
// descriptions, or branding). Duplicates of (a)/(b) are skipped — e.g. Angi's
// "Fencing" is not added because Abel's trade is "Fences". A pro's trades must
// match category names exactly, so trade filtering works.
// TEST prices, Tim's pick (Dec 5, 2026). Tee can change them. Handyman rule:
// $149 for remodel/install/build jobs, $99 for everything else. Every
// category in CATEGORIES must have a price in SERVICE_PRICES.
const CATEGORIES = [
  // (a) detailing
  { name: 'Interior Detail', lane: 'detailing' },
  { name: 'Exterior Detail', lane: 'detailing' },
  { name: 'Full Detail', lane: 'detailing' },
  // (b) Abel's trades (handyman)
  { name: 'A/C Repair & Installation', lane: 'handyman' },
  { name: 'Remodeling', lane: 'handyman' },
  { name: 'Plumbing', lane: 'handyman' },
  { name: 'Electrical', lane: 'handyman' },
  { name: 'Welding', lane: 'handyman' },
  { name: 'Granite', lane: 'handyman' },
  { name: 'Fences', lane: 'handyman' },
  { name: 'Floors', lane: 'handyman' },
  { name: 'Concrete', lane: 'handyman' },
  { name: 'Pavers', lane: 'handyman' },
  { name: 'Bathroom Remodeling', lane: 'handyman' },
  { name: 'Kitchen Remodeling', lane: 'handyman' },
  // (c) Angi category names (names only)
  { name: 'Handyman', lane: 'handyman' },
  { name: 'Landscaping', lane: 'handyman' },
  { name: 'Roofing', lane: 'handyman' },
  { name: 'Painting', lane: 'handyman' },
  { name: 'Cleaning & Maid Services', lane: 'handyman' },
  { name: 'HVAC', lane: 'handyman' },
  { name: 'Windows', lane: 'handyman' },
  { name: 'Tree Service', lane: 'handyman' },
  { name: 'Air Conditioning Service & Repair', lane: 'handyman' },
  { name: 'House Cleaning', lane: 'handyman' },
  { name: 'Pest Control', lane: 'handyman' },
  { name: 'Lawn Care', lane: 'handyman' },
  { name: 'Interior Painting', lane: 'handyman' },
  { name: 'Window Cleaning', lane: 'handyman' },
  { name: 'Appliance Repair', lane: 'handyman' },
  { name: 'Carpentry', lane: 'handyman' },
  { name: 'Drywall', lane: 'handyman' },
  { name: 'Concrete Driveways', lane: 'handyman' },
  { name: 'Decks', lane: 'handyman' },
  { name: 'Siding', lane: 'handyman' },
  { name: 'Moving', lane: 'handyman' },
  { name: 'Heating & Furnace Systems', lane: 'handyman' },
  { name: 'Countertops', lane: 'handyman' },
  { name: 'Cabinetry', lane: 'handyman' },
  { name: 'Garage Doors', lane: 'handyman' },
  { name: 'Gutters', lane: 'handyman' },
  { name: 'Tile', lane: 'handyman' },
  { name: 'Basement Finishing', lane: 'handyman' },
  { name: 'Addition & Remodeling', lane: 'handyman' },
];

// ---------- simulated payments (ACI-006) ----------
// Pretend money only. The sim acts like a real card processor: it validates
// the card (Luhn, brand, expiry, CVC), declines the known test-decline card,
// and tokenizes — only a fake token, last4, brand and expiry are ever stored.
// The full number and CVC never touch the store.

// TEST prices, Tim's pick (Dec 2, 2026). Tee can change them. The hold at
// accept is the price of the job's service; the release at confirm captures it.
const SERVICE_PRICES = {
  // Detailing (ACI-006).
  'Interior Detail': 79,
  'Exterior Detail': 99,
  'Full Detail': 149,
  // Handyman $149 — remodel/install/build jobs (ACI-010, Tim's pick).
  'A/C Repair & Installation': 149,
  'Remodeling': 149,
  'Bathroom Remodeling': 149,
  'Kitchen Remodeling': 149,
  'Addition & Remodeling': 149,
  'Basement Finishing': 149,
  'Roofing': 149,
  'Granite': 149,
  'Countertops': 149,
  'Cabinetry': 149,
  'Decks': 149,
  'Garage Doors': 149,
  // Handyman $99 — repair/service/maintenance (ACI-010, Tim's pick).
  'Plumbing': 99,
  'Electrical': 99,
  'Welding': 99,
  'Fences': 99,
  'Floors': 99,
  'Concrete': 99,
  'Pavers': 99,
  'Handyman': 99,
  'Landscaping': 99,
  'Painting': 99,
  'Cleaning & Maid Services': 99,
  'HVAC': 99,
  'Windows': 99,
  'Tree Service': 99,
  'Air Conditioning Service & Repair': 99,
  'House Cleaning': 99,
  'Pest Control': 99,
  'Lawn Care': 99,
  'Interior Painting': 99,
  'Window Cleaning': 99,
  'Appliance Repair': 99,
  'Carpentry': 99,
  'Drywall': 99,
  'Concrete Driveways': 99,
  'Siding': 99,
  'Moving': 99,
  'Heating & Furnace Systems': 99,
  'Gutters': 99,
  'Tile': 99,
};
const SERVICE_PRICE_CURRENCY = 'USD';

// Stripe-style test card that the sim always declines.
const DECLINE_CARD_NUMBER = '4000000000000002';

function digitsOnly(value) {
  return String(value || '').replace(/\D/g, '');
}

function luhnCheck(number) {
  const digits = digitsOnly(number);
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let doubleIt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (doubleIt) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    doubleIt = !doubleIt;
  }
  return sum % 10 === 0;
}

function detectBrand(number) {
  const digits = digitsOnly(number);
  if (/^4/.test(digits)) return 'Visa';
  if (/^5[1-5]/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  if (/^6/.test(digits)) return 'Discover';
  return 'Card';
}

// Expiry "MM/YY" — valid when the month is 01-12 and the end of that month
// has not passed yet.
function expiryValid(expiry) {
  const m = /^(\d{2})\/(\d{2})$/.exec(String(expiry || '').trim());
  if (!m) return false;
  const month = parseInt(m[1], 10);
  const year = 2000 + parseInt(m[2], 10);
  if (month < 1 || month > 12) return false;
  const end = new Date(year, month, 0, 23, 59, 59, 999);
  return end.getTime() >= Date.now();
}

function cvcValid(cvc) {
  return /^\d{3,4}$/.test(String(cvc || '').trim());
}

function nextMethodId() {
  return 'pm_test_' + crypto.randomBytes(8).toString('hex');
}

function nextPaymentId(db) {
  return 'pay-' + String(db.payments.length + 1).padStart(4, '0');
}

function nextRatingId(db) {
  return 'r-' + String(db.ratings.length + 1).padStart(4, '0');
}

// Public shape for a pro record. A pro has no email and no password — the
// whole record is directory data (ACI-010).
function publicPro(p) {
  return {
    id: p.id,
    name: p.name,
    phone: p.phone,
    tagline: p.tagline || '',
    trades: Array.isArray(p.trades) ? p.trades.slice() : [],
    freeEstimates: !!p.freeEstimates,
    createdAt: p.createdAt,
  };
}

// Public shape for a rating record.
function publicRating(r) {
  return {
    id: r.id,
    jobId: r.jobId,
    clientId: r.clientId,
    workerId: r.workerId,
    stars: r.stars,
    comment: r.comment || '',
    createdAt: r.createdAt,
  };
}

// Public shapes: never include a full card number or CVC.
function publicMethod(m) {
  return {
    id: m.id,
    brand: m.brand,
    last4: m.last4,
    expiry: m.expiry,
    name: m.name,
    isDefault: !!m.isDefault,
    createdAt: m.createdAt,
  };
}

function publicPayment(p) {
  return {
    id: p.id,
    jobId: p.jobId,
    amount: p.amount,
    currency: p.currency,
    status: p.status,
    methodBrand: p.methodBrand,
    methodLast4: p.methodLast4,
    heldAt: p.heldAt,
    releasedAt: p.releasedAt || null,
    createdAt: p.createdAt,
  };
}

module.exports = {
  DB_PATH,
  emptyStore,
  load,
  save,
  CATEGORIES,
  SERVICE_PRICES,
  SERVICE_PRICE_CURRENCY,
  DECLINE_CARD_NUMBER,
  digitsOnly,
  luhnCheck,
  detectBrand,
  expiryValid,
  cvcValid,
  nextMethodId,
  nextPaymentId,
  nextRatingId,
  publicMethod,
  publicPayment,
  publicRating,
  publicPro,
};

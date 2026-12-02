// I Know A Guy — single engine/store file skeleton (ACI-001).
// In-memory store + JSON file persistence to data/db.json.
// Empty collections only; no business logic yet. Later ACIs add it.
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', '..', 'data', 'db.json');

function emptyStore() {
  return { users: [], jobs: [], payments: [], ratings: [] };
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

module.exports = { DB_PATH, emptyStore, load, save };

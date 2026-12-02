// I Know A Guy — server skeleton (ACI-001).
// Serves the static public/ folder only. App flows arrive in later ACIs.
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => {
  console.log(`I Know A Guy listening on port ${PORT}`);
});

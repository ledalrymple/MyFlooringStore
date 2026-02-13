const express = require('express');

const router = express.Router();

router.get('/', (req, res) => {
  const ts = new Date().toISOString();
  res.type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>CryCommander (Node App)</title>
</head>
<body>
  <h1>CryCommander (Node App)</h1>
  <p>Timestamp: ${ts}</p>
</body>
</html>`);
});

router.get('/api/cry/health', (req, res) => {
  res.json({ ok: true, app: 'crycommander', ts: new Date().toISOString() });
});

router.get('/player/:name', (req, res) => {
  const ts = new Date().toISOString();
  const name = req.params.name || '';
  res.type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>CryCommander Player</title>
</head>
<body>
  <h1>CryCommander Player</h1>
  <p>Player: ${name}</p>
  <p>Timestamp: ${ts}</p>
</body>
</html>`);
});

module.exports = router;

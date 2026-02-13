const express = require('express');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({ ok: true, app: 'fighter-clan', hostScoped: true });
});

module.exports = router;

const express = require('express');
const warAuthRoutes = require('./routes/warAuthRoutes');
const warCommanderRoutes = require('./routes/warCommanderRoutes');

const router = express.Router();
const jsonParser = express.json();

router.use('/war-auth', jsonParser, warAuthRoutes);
router.use('/auth', jsonParser, warAuthRoutes);
router.use('/war', warCommanderRoutes);

router.get('/health', (req, res) => {
  res.json({ ok: true, app: 'fighter-clan' });
});

module.exports = router;

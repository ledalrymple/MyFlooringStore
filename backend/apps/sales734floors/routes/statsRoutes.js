const express = require('express');
const { protectUser } = require('../middleware/userAuth');
const { requireRole } = require('../middleware/authz');
const {
  getOrderAnalytics,
  getQuoteAnalytics,
  getInventoryAnalytics,
} = require('../controllers/statsController');

const router = express.Router();
router.use(protectUser, requireRole('owner', 'admin', 'staff'));

router.get('/orders', getOrderAnalytics);
router.get('/quotes', getQuoteAnalytics);
router.get('/inventory', getInventoryAnalytics);

module.exports = router;

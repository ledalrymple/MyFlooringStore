const express = require('express');
const router = express.Router();
const { protectUser, protectCustomer } = require('../middleware/userAuth');
const { requireRole } = require('../middleware/authz');
const {
  createSchedule,
  listSchedules,
  getSchedule,
  updateSchedule,
  deleteSchedule,
  listCustomerSchedules,
} = require('../controllers/scheduleController');

// Staff routes (owner/admin/sales/support/warehouse can read; owner/admin/sales can write)
router.use(protectUser);

router.get('/', listSchedules);
router.post('/', requireRole('admin', 'owner', 'sales'), createSchedule);
router.get('/:id', getSchedule);
router.put('/:id', requireRole('admin', 'owner', 'sales'), updateSchedule);
router.delete('/:id', requireRole('admin', 'owner', 'sales'), deleteSchedule);

// Customer-facing schedules
router.get('/customer/me', protectCustomer, listCustomerSchedules);

module.exports = router;

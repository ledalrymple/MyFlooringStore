const express = require('express');
const { protectUser } = require('../middleware/userAuth');
const { requireRole } = require('../middleware/authz');
const {
  createVendor,
  getVendors,
  getVendor,
  updateVendor,
  deleteVendor,
} = require('../controllers/vendorController');

const router = express.Router();
router.use(protectUser, requireRole('owner', 'admin'));

router.route('/').post(createVendor).get(getVendors);
router.route('/:id').get(getVendor).put(updateVendor).delete(deleteVendor);

module.exports = router;

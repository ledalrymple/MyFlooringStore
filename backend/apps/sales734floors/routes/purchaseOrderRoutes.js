const express = require('express');
const { protectUser } = require('../middleware/userAuth');
const { requireRole } = require('../middleware/authz');
const {
  createPO,
  getPOs,
  getPO,
  updatePO,
  deletePO,
} = require('../controllers/purchaseOrderController');

const router = express.Router();
router.use(protectUser, requireRole('owner', 'admin'));

router.route('/').post(createPO).get(getPOs);
router.route('/:id').get(getPO).put(updatePO).delete(deletePO);

module.exports = router;

const express = require('express');
const { protectUser } = require('../middleware/userAuth');
const { requireRole } = require('../middleware/authz');
const {
  createRoom,
  getRoomsByQuote,
  updateRoom,
  deleteRoom,
  addRoomToQuote,
} = require('../controllers/roomMeasurementController');

const router = express.Router();
router.use(protectUser, requireRole('owner', 'admin', 'staff'));

router.post('/', createRoom);
router.get('/:quoteId', getRoomsByQuote);
router.post('/:id/line-item', addRoomToQuote);
router.put('/:id', updateRoom);
router.delete('/:id', deleteRoom);

module.exports = router;

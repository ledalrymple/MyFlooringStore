const express = require("express");
const {
  getInventoryItems,
  createInventoryItem,
  updateInventoryItem,
  adjustInventoryQuantity,
  archiveInventoryItem,
  deleteInventoryItem,
} = require("../controllers/inventoryController");

const router = express.Router();

router.route("/").get(getInventoryItems).post(createInventoryItem);
router.route("/:id").put(updateInventoryItem).delete(deleteInventoryItem);
router.patch("/:id/adjust", adjustInventoryQuantity);
router.patch("/:id/archive", archiveInventoryItem);

module.exports = router;

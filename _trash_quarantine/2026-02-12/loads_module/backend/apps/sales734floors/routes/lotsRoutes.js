const express = require("express");
const {
  createLoad,
  listLoads,
  getLoadDetail,
  updateLoad,
  deleteLoad,
  addVariant,
  updateVariant,
  addSale,
  updateSale,
  linkVariantInventory,
  receiveLoadToInventory,
  deleteSale,
  deleteVariant,
  getMetrics,
} = require("../controllers/lotsController");
const { protectUser } = require("../middleware/userAuth");
const { requireRole } = require("../middleware/authz");

const router = express.Router();

router.use(protectUser);

router.get("/", requireRole("owner", "admin", "sales"), listLoads);
router.post("/", requireRole("owner", "admin"), createLoad);
router.put("/:id", requireRole("owner", "admin"), updateLoad);
router.delete("/:id", requireRole("owner", "admin"), deleteLoad);
router.get("/:id/metrics", requireRole("owner", "admin", "sales"), getMetrics);
router.get("/:id", requireRole("owner", "admin", "sales"), getLoadDetail);
router.post("/:id/variants", requireRole("owner", "admin"), addVariant);
router.put("/:id/variants/:variantId", requireRole("owner", "admin"), updateVariant);
router.put(
  "/:id/variants/:variantId/inventory-link",
  requireRole("owner", "admin"),
  linkVariantInventory
);
router.post("/:id/receive", requireRole("owner", "admin"), receiveLoadToInventory);
router.delete("/:id/variants/:variantId", requireRole("owner", "admin"), deleteVariant);
router.post("/:id/sales", requireRole("owner", "admin", "sales"), addSale);
router.put("/:id/sales/:saleId", requireRole("owner", "admin", "sales"), updateSale);
router.delete("/:id/sales/:saleId", requireRole("owner", "admin", "sales"), deleteSale);

module.exports = router;

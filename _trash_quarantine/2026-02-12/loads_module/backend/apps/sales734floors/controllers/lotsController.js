const LotLoad = require("../models/lotLoadModel");
const LotVariant = require("../models/lotVariantModel");
const LotSale = require("../models/lotSaleModel");
const InventoryItem = require("../models/inventoryItemModel");
const {
  isValidObjectId,
  normalizeString,
  ensureNonNegativeNumber,
} = require("../utils/validationUtils");

const LOAD_STATUSES = new Set(["active", "sold_out", "archived"]);
const BUYER_TYPES = new Set(["contractor", "homeowner", "other"]);
const PAYMENT_METHODS = new Set(["cash", "zelle", "card", "invoice"]);

const parseOptionalDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const parseRequiredNonNegative = (value, label) => {
  const parsed = ensureNonNegativeNumber(value);
  if (parsed === null || parsed === undefined || parsed === "") {
    return { error: `${label} is required and must be a number >= 0` };
  }
  return { value: parsed };
};

const parseRequiredPositive = (value, label) => {
  if (value === undefined || value === null || value === "") {
    return { error: `${label} is required and must be greater than 0` };
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return { error: `${label} is required and must be greater than 0` };
  }
  return { value: parsed };
};

const parseOptionalNonNegative = (value, label) => {
  if (value === undefined || value === null || value === "") {
    return { value: null, provided: false };
  }
  const parsed = ensureNonNegativeNumber(value);
  if (parsed === null || parsed === "") {
    return { error: `${label} must be a number >= 0` };
  }
  return { value: parsed, provided: true };
};

const parseOptionalBoolean = (value) => {
  if (value === undefined) {
    return { value: false, provided: false };
  }
  const normalized =
    value === true ||
    value === "true" ||
    value === 1 ||
    value === "1";
  return { value: normalized, provided: true };
};

const sumSales = async (match) => {
  const [result] = await LotSale.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: "$sqFtSold" } } },
  ]);
  return result?.total || 0;
};

const adjustInventoryQuantity = async (inventoryItemId, delta) => {
  if (!inventoryItemId || !Number.isFinite(Number(delta)) || Number(delta) === 0) {
    return;
  }
  try {
    const inventoryItem = await InventoryItem.findById(inventoryItemId);
    if (!inventoryItem) {
      console.warn("lotsController: inventory item not found", inventoryItemId);
      return;
    }
    const current = Number.isFinite(inventoryItem.quantityOnHand)
      ? inventoryItem.quantityOnHand
      : 0;
    inventoryItem.quantityOnHand = Math.max(0, current + Number(delta));
    await inventoryItem.save();
  } catch (err) {
    console.error("lotsController: inventory adjustment failed", err);
  }
};

const parsePositiveNumber = (value, label) => {
  if (value === undefined || value === null || value === "") {
    return { error: `${label} is required and must be greater than 0` };
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return { error: `${label} is required and must be greater than 0` };
  }
  return { value: parsed };
};

const getInventoryItemQuantity = async (inventoryItemId) => {
  if (!inventoryItemId) return null;
  const inventoryItem = await InventoryItem.findById(inventoryItemId);
  if (!inventoryItem) return null;
  const current = Number.isFinite(inventoryItem.quantityOnHand)
    ? inventoryItem.quantityOnHand
    : 0;
  return { inventoryItem, current };
};

const getBoxesPerPalletValue = (inventoryItem) => {
  const value = Number(inventoryItem?.boxesPerPallet);
  return Number.isFinite(value) && value > 0 ? value : null;
};

const getBoxesOnHand = (variant, inventoryItem) => {
  if (inventoryItem) {
    const current = Number(inventoryItem.quantityOnHand);
    return Number.isFinite(current) ? Math.max(current, 0) : null;
  }
  const sqFtPerBox = Number(variant?.sqFtPerBox);
  const sqFtReceived = Number(variant?.sqFtReceived);
  if (
    Number.isFinite(sqFtPerBox) &&
    sqFtPerBox > 0 &&
    Number.isFinite(sqFtReceived)
  ) {
    return Math.floor(sqFtReceived / sqFtPerBox);
  }
  return null;
};

const getDefaultPricePerSqFt = ({
  variant,
  buyerType,
  sqFtPerBox,
  boxesPerPallet,
  palletsAvailable,
}) => {
  const isRemnant =
    Boolean(variant?.isRemnant) ||
    (Number.isFinite(palletsAvailable) && palletsAvailable < 1);
  const remnantPrice = Number(variant?.remnantPricePerSqFt);
  if (isRemnant && Number.isFinite(remnantPrice) && remnantPrice >= 0) {
    return remnantPrice;
  }
  const retailPrice = Number(variant?.retailPricePerBox);
  if (
    buyerType !== "contractor" &&
    Number.isFinite(retailPrice) &&
    retailPrice >= 0 &&
    Number.isFinite(sqFtPerBox) &&
    sqFtPerBox > 0
  ) {
    return retailPrice / sqFtPerBox;
  }
  const contractorPrice = Number(variant?.contractorPalletPrice);
  if (
    buyerType === "contractor" &&
    Number.isFinite(contractorPrice) &&
    contractorPrice >= 0 &&
    Number.isFinite(boxesPerPallet) &&
    boxesPerPallet > 0 &&
    Number.isFinite(sqFtPerBox) &&
    sqFtPerBox > 0
  ) {
    return contractorPrice / (boxesPerPallet * sqFtPerBox);
  }
  return null;
};

const buildVariantInventorySku = async (baseSku) => {
  const normalized = normalizeString(baseSku) || "LVP";
  let candidate = normalized;
  let suffix = 1;
  while (await InventoryItem.findOne({ sku: candidate })) {
    candidate = `${normalized}-${suffix}`;
    suffix += 1;
  }
  return candidate;
};

const createInventoryItemForVariant = async ({ load, colorName, sku }) => {
  const nameBase = normalizeString(load?.name) || "LVP Load";
  const colorLabel = normalizeString(colorName) || "Variant";
  const baseSku = sku || `${nameBase}-${colorLabel}`.replace(/\s+/g, "-").toUpperCase();
  const finalSku = await buildVariantInventorySku(baseSku);

  return InventoryItem.create({
    sku: finalSku,
    name: `${nameBase} - ${colorLabel}`.trim(),
    vendor: normalizeString(load?.supplier),
    unit: "box",
  });
};

const sumSalesExcluding = async (match, excludeId) => {
  const query = { ...match };
  if (excludeId) {
    query._id = { $ne: excludeId };
  }
  return sumSales(query);
};

const createLoad = async (req, res, next) => {
  try {
    const name = normalizeString(req.body.name);
    if (!name) {
      return res.status(400).json({ message: "Name is required" });
    }

    const { value: totalSqFt, error: totalError } = parseRequiredNonNegative(
      req.body.totalSqFt,
      "totalSqFt"
    );
    if (totalError) {
      return res.status(400).json({ message: totalError });
    }

    const { value: costPerSqFt, error: costError } = parseRequiredNonNegative(
      req.body.costPerSqFt,
      "costPerSqFt"
    );
    if (costError) {
      return res.status(400).json({ message: costError });
    }

    const supplier = normalizeString(req.body.supplier);
    const status = normalizeString(req.body.status) || "active";
    if (status && !LOAD_STATUSES.has(status)) {
      return res.status(400).json({ message: "Invalid status value" });
    }

    let purchaseDate;
    if (req.body.purchaseDate) {
      purchaseDate = parseOptionalDate(req.body.purchaseDate);
      if (!purchaseDate) {
        return res.status(400).json({ message: "Invalid purchaseDate" });
      }
    }

    let receivedDate;
    if (req.body.receivedDate) {
      receivedDate = parseOptionalDate(req.body.receivedDate);
      if (!receivedDate) {
        return res.status(400).json({ message: "Invalid receivedDate" });
      }
    }

    const load = await LotLoad.create({
      name,
      supplier,
      purchaseDate,
      receivedDate,
      totalSqFt,
      costPerSqFt,
      status,
    });

    res.status(201).json(load);
  } catch (err) {
    next(err);
  }
};

const listLoads = async (req, res, next) => {
  try {
    const loads = await LotLoad.find().sort({ createdAt: -1 }).lean();
    res.json(loads);
  } catch (err) {
    next(err);
  }
};

const getLoadDetail = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid load id" });
    }

    const load = await LotLoad.findById(id).lean();
    if (!load) {
      return res.status(404).json({ message: "Load not found" });
    }

    const [variants, recentSales] = await Promise.all([
      LotVariant.find({ loadId: load._id }).sort({ createdAt: 1 }).lean(),
      LotSale.find({ loadId: load._id })
        .sort({ soldAt: -1 })
        .limit(25)
        .lean(),
    ]);

    res.json({ load, variants, recentSales });
  } catch (err) {
    next(err);
  }
};

const updateLoad = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid load id" });
    }

    const load = await LotLoad.findById(id);
    if (!load) {
      return res.status(404).json({ message: "Load not found" });
    }

    if (req.body.name !== undefined) {
      const name = normalizeString(req.body.name);
      if (!name) {
        return res.status(400).json({ message: "Name is required" });
      }
      load.name = name;
    }

    if (req.body.supplier !== undefined) {
      load.supplier = normalizeString(req.body.supplier);
    }

    if (req.body.purchaseDate !== undefined) {
      if (!req.body.purchaseDate) {
        load.purchaseDate = undefined;
      } else {
        const purchaseDate = parseOptionalDate(req.body.purchaseDate);
        if (!purchaseDate) {
          return res.status(400).json({ message: "Invalid purchaseDate" });
        }
        load.purchaseDate = purchaseDate;
      }
    }

    if (req.body.receivedDate !== undefined) {
      if (!req.body.receivedDate) {
        load.receivedDate = undefined;
      } else {
        const receivedDate = parseOptionalDate(req.body.receivedDate);
        if (!receivedDate) {
          return res.status(400).json({ message: "Invalid receivedDate" });
        }
        load.receivedDate = receivedDate;
      }
    }

    if (req.body.status !== undefined) {
      const status = normalizeString(req.body.status);
      if (!status || !LOAD_STATUSES.has(status)) {
        return res.status(400).json({ message: "Invalid status value" });
      }
      load.status = status;
    }

    if (req.body.totalSqFt !== undefined) {
      const { value: totalSqFt, error } = parseRequiredNonNegative(
        req.body.totalSqFt,
        "totalSqFt"
      );
      if (error) {
        return res.status(400).json({ message: error });
      }
      const soldTotal = await sumSales({ loadId: load._id });
      if (totalSqFt < soldTotal) {
        return res.status(400).json({
          message: "totalSqFt cannot be lower than already sold sq ft",
        });
      }
      load.totalSqFt = totalSqFt;
    }

    if (req.body.costPerSqFt !== undefined) {
      const { value: costPerSqFt, error } = parseRequiredNonNegative(
        req.body.costPerSqFt,
        "costPerSqFt"
      );
      if (error) {
        return res.status(400).json({ message: error });
      }
      load.costPerSqFt = costPerSqFt;
    }

    await load.save();
    res.json(load);
  } catch (err) {
    next(err);
  }
};

const deleteLoad = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid load id" });
    }

    const load = await LotLoad.findById(id);
    if (!load) {
      return res.status(404).json({ message: "Load not found" });
    }

    const variantCount = await LotVariant.countDocuments({ loadId: load._id });
    if (variantCount > 0) {
      return res.status(400).json({
        message: "Delete variants before removing this load",
      });
    }

    const saleCount = await LotSale.countDocuments({ loadId: load._id });
    if (saleCount > 0) {
      return res.status(400).json({
        message: "Cannot delete load with recorded sales",
      });
    }

    await load.deleteOne();
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

const addVariant = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid load id" });
    }
    const load = await LotLoad.findById(id);
    if (!load) {
      return res.status(404).json({ message: "Load not found" });
    }

    const colorName = normalizeString(req.body.colorName);
    if (!colorName) {
      return res.status(400).json({ message: "colorName is required" });
    }

    const { value: sqFtReceived, error } = parseRequiredNonNegative(
      req.body.sqFtReceived,
      "sqFtReceived"
    );
    if (error) {
      return res.status(400).json({ message: error });
    }

    const {
      value: costPerSqFt,
      error: costError,
      provided: costProvided,
    } = parseOptionalNonNegative(req.body.costPerSqFt, "costPerSqFt");
    if (costError) {
      return res.status(400).json({ message: costError });
    }

    const {
      value: retailPricePerBox,
      error: retailError,
      provided: retailProvided,
    } = parseOptionalNonNegative(req.body.retailPricePerBox, "retailPricePerBox");
    if (retailError) {
      return res.status(400).json({ message: retailError });
    }

    const {
      value: contractorPalletPrice,
      error: contractorPalletError,
      provided: contractorPalletProvided,
    } = parseOptionalNonNegative(req.body.contractorPalletPrice, "contractorPalletPrice");
    if (contractorPalletError) {
      return res.status(400).json({ message: contractorPalletError });
    }

    const {
      value: contractorMinPallets,
      error: contractorMinError,
      provided: contractorMinProvided,
    } = parseOptionalNonNegative(req.body.contractorMinPallets, "contractorMinPallets");
    if (contractorMinError) {
      return res.status(400).json({ message: contractorMinError });
    }
    if (contractorMinProvided && contractorMinPallets < 1) {
      return res.status(400).json({
        message: "contractorMinPallets must be a number >= 1",
      });
    }

    const {
      value: remnantPricePerSqFt,
      error: remnantPriceError,
      provided: remnantPriceProvided,
    } = parseOptionalNonNegative(req.body.remnantPricePerSqFt, "remnantPricePerSqFt");
    if (remnantPriceError) {
      return res.status(400).json({ message: remnantPriceError });
    }

    const { value: isRemnant, provided: isRemnantProvided } = parseOptionalBoolean(
      req.body.isRemnant
    );

    const sku = normalizeString(req.body.sku);
    let inventoryItemId = null;
    let sqFtPerBox = null;
    let sqFtPerBoxProvided = false;
    if (req.body.inventoryItemId !== undefined && req.body.inventoryItemId !== null && req.body.inventoryItemId !== "") {
      if (!isValidObjectId(req.body.inventoryItemId)) {
        return res.status(400).json({ message: "Invalid inventory item id" });
      }
      const inventoryItem = await InventoryItem.findById(req.body.inventoryItemId);
      if (!inventoryItem) {
        return res.status(404).json({ message: "Inventory item not found" });
      }
      inventoryItemId = inventoryItem._id;
    }
    if (req.body.sqFtPerBox !== undefined && req.body.sqFtPerBox !== null && req.body.sqFtPerBox !== "") {
      const { value, error } = parsePositiveNumber(req.body.sqFtPerBox, "sqFtPerBox");
      if (error) {
        return res.status(400).json({ message: error });
      }
      sqFtPerBox = value;
      sqFtPerBoxProvided = true;
    }
    if (inventoryItemId && !sqFtPerBox) {
      return res.status(400).json({ message: "sqFtPerBox is required when linking inventory" });
    }
    const existingVariant = await LotVariant.findOne({
      loadId: load._id,
      colorName: new RegExp(`^${colorName}$`, "i"),
    });

    if (existingVariant) {
      existingVariant.sqFtReceived += sqFtReceived;
      if (sku) {
        existingVariant.sku = sku;
      }
      if (!existingVariant.inventoryItemId && inventoryItemId) {
        existingVariant.inventoryItemId = inventoryItemId;
      }
      if (costProvided) {
        existingVariant.costPerSqFt = costPerSqFt;
      }
      if (retailProvided) {
        existingVariant.retailPricePerBox = retailPricePerBox;
      }
      if (contractorPalletProvided) {
        existingVariant.contractorPalletPrice = contractorPalletPrice;
      }
      if (contractorMinProvided) {
        existingVariant.contractorMinPallets = contractorMinPallets;
      }
      if (remnantPriceProvided) {
        existingVariant.remnantPricePerSqFt = remnantPricePerSqFt;
      }
      if (isRemnantProvided) {
        existingVariant.isRemnant = isRemnant;
      }
      if (sqFtPerBoxProvided && sqFtPerBox) {
        existingVariant.sqFtPerBox = sqFtPerBox;
      }
      await existingVariant.save();
      if (existingVariant.inventoryItemId && existingVariant.sqFtPerBox) {
        const addedBoxes = Math.floor(sqFtReceived / existingVariant.sqFtPerBox);
        if (addedBoxes) {
          await adjustInventoryQuantity(existingVariant.inventoryItemId, addedBoxes);
        }
      }
      if (
        inventoryItemId &&
        existingVariant.inventoryItemId &&
        String(inventoryItemId) !== String(existingVariant.inventoryItemId)
      ) {
        const stillUsed = await LotVariant.exists({ inventoryItemId });
        if (!stillUsed) {
          await InventoryItem.findByIdAndDelete(inventoryItemId);
        }
      }
      return res.status(200).json(existingVariant);
    }

    if (!inventoryItemId) {
      const inventoryItem = await createInventoryItemForVariant({
        load,
        colorName,
        sku,
      });
      inventoryItemId = inventoryItem._id;
    }

    const variant = await LotVariant.create({
      loadId: load._id,
      colorName,
      sku,
      sqFtReceived,
      costPerSqFt: costProvided ? costPerSqFt : undefined,
      retailPricePerBox: retailProvided ? retailPricePerBox : undefined,
      contractorPalletPrice: contractorPalletProvided ? contractorPalletPrice : undefined,
      contractorMinPallets: contractorMinProvided ? contractorMinPallets : undefined,
      remnantPricePerSqFt: remnantPriceProvided ? remnantPricePerSqFt : undefined,
      isRemnant: isRemnantProvided ? isRemnant : undefined,
      inventoryItemId,
      sqFtPerBox,
    });

    if (inventoryItemId && sqFtPerBox) {
      const addedBoxes = Math.floor(sqFtReceived / sqFtPerBox);
      if (addedBoxes) {
        await adjustInventoryQuantity(inventoryItemId, addedBoxes);
      }
    }

    res.status(201).json(variant);
  } catch (err) {
    next(err);
  }
};

const updateVariant = async (req, res, next) => {
  try {
    const { id, variantId } = req.params;
    if (!isValidObjectId(id) || !isValidObjectId(variantId)) {
      return res.status(400).json({ message: "Invalid id" });
    }

    const load = await LotLoad.findById(id);
    if (!load) {
      return res.status(404).json({ message: "Load not found" });
    }

    const variant = await LotVariant.findOne({ _id: variantId, loadId: load._id });
    if (!variant) {
      return res.status(404).json({ message: "Variant not found" });
    }

    let costPerSqFtProvided = false;
    let costPerSqFtValue = null;
    let sqFtPerBoxProvided = false;
    let sqFtPerBoxValue = null;
    let retailPricePerBoxProvided = false;
    let retailPricePerBoxValue = null;
    let contractorPalletPriceProvided = false;
    let contractorPalletPriceValue = null;
    let contractorMinPalletsProvided = false;
    let contractorMinPalletsValue = null;
    let remnantPricePerSqFtProvided = false;
    let remnantPricePerSqFtValue = null;
    let isRemnantProvided = false;
    let isRemnantValue = false;

  if (req.body.sqFtReceived !== undefined) {
    const { value: sqFtReceived, error } = parseRequiredNonNegative(
      req.body.sqFtReceived,
      "sqFtReceived"
    );
    if (error) {
      return res.status(400).json({ message: error });
    }
    const soldTotal = await sumSales({ variantId: variant._id });
    if (sqFtReceived < soldTotal) {
      return res.status(400).json({
        message: "sqFtReceived cannot be lower than already sold sq ft",
      });
    }
    if (variant.inventoryItemId && variant.sqFtPerBox) {
      const previousBoxes = Math.floor(variant.sqFtReceived / variant.sqFtPerBox);
      const nextBoxes = Math.floor(sqFtReceived / variant.sqFtPerBox);
      const delta = nextBoxes - previousBoxes;
      if (delta) {
        await adjustInventoryQuantity(variant.inventoryItemId, delta);
      }
    }
    variant.sqFtReceived = sqFtReceived;
  }

  if (req.body.costPerSqFt !== undefined) {
    const { value: costPerSqFt, error } = parseOptionalNonNegative(
      req.body.costPerSqFt,
      "costPerSqFt"
    );
    if (error) {
      return res.status(400).json({ message: error });
    }
    if (costPerSqFt !== null) {
      variant.costPerSqFt = costPerSqFt;
      costPerSqFtProvided = true;
      costPerSqFtValue = costPerSqFt;
    }
  }

  if (req.body.retailPricePerBox !== undefined) {
    const { value: retailPricePerBox, error, provided } = parseOptionalNonNegative(
      req.body.retailPricePerBox,
      "retailPricePerBox"
    );
    if (error) {
      return res.status(400).json({ message: error });
    }
    if (provided) {
      variant.retailPricePerBox = retailPricePerBox;
      retailPricePerBoxProvided = true;
      retailPricePerBoxValue = retailPricePerBox;
    }
  }

  if (req.body.contractorPalletPrice !== undefined) {
    const {
      value: contractorPalletPrice,
      error,
      provided,
    } = parseOptionalNonNegative(req.body.contractorPalletPrice, "contractorPalletPrice");
    if (error) {
      return res.status(400).json({ message: error });
    }
    if (provided) {
      variant.contractorPalletPrice = contractorPalletPrice;
      contractorPalletPriceProvided = true;
      contractorPalletPriceValue = contractorPalletPrice;
    }
  }

  if (req.body.contractorMinPallets !== undefined) {
    const {
      value: contractorMinPallets,
      error,
      provided,
    } = parseOptionalNonNegative(req.body.contractorMinPallets, "contractorMinPallets");
    if (error) {
      return res.status(400).json({ message: error });
    }
    if (provided && contractorMinPallets < 1) {
      return res.status(400).json({
        message: "contractorMinPallets must be a number >= 1",
      });
    }
    if (provided) {
      variant.contractorMinPallets = contractorMinPallets;
      contractorMinPalletsProvided = true;
      contractorMinPalletsValue = contractorMinPallets;
    }
  }

  if (req.body.remnantPricePerSqFt !== undefined) {
    const {
      value: remnantPricePerSqFt,
      error,
      provided,
    } = parseOptionalNonNegative(req.body.remnantPricePerSqFt, "remnantPricePerSqFt");
    if (error) {
      return res.status(400).json({ message: error });
    }
    if (provided) {
      variant.remnantPricePerSqFt = remnantPricePerSqFt;
      remnantPricePerSqFtProvided = true;
      remnantPricePerSqFtValue = remnantPricePerSqFt;
    }
  }

  if (req.body.isRemnant !== undefined) {
    const { value: isRemnant } = parseOptionalBoolean(req.body.isRemnant);
    variant.isRemnant = isRemnant;
    isRemnantProvided = true;
    isRemnantValue = isRemnant;
  }

  if (req.body.sqFtPerBox !== undefined) {
    const { value: nextSqFtPerBox, error } = parsePositiveNumber(
      req.body.sqFtPerBox,
      "sqFtPerBox"
    );
    if (error) {
      return res.status(400).json({ message: error });
    }
    const saleCount = await LotSale.countDocuments({ variantId: variant._id });
    if (saleCount > 0) {
      return res.status(400).json({
        message: "Cannot change sqFtPerBox after sales are recorded",
      });
    }
    if (variant.inventoryItemId) {
      const previousBoxes = variant.sqFtPerBox
        ? Math.floor(variant.sqFtReceived / variant.sqFtPerBox)
        : 0;
      const nextBoxes = Math.floor(variant.sqFtReceived / nextSqFtPerBox);
      const delta = nextBoxes - previousBoxes;
      if (delta) {
        await adjustInventoryQuantity(variant.inventoryItemId, delta);
      }
    }
    variant.sqFtPerBox = nextSqFtPerBox;
    sqFtPerBoxProvided = true;
    sqFtPerBoxValue = nextSqFtPerBox;
  }

  if (req.body.sku !== undefined) {
    variant.sku = normalizeString(req.body.sku);
  }

    if (req.body.colorName !== undefined) {
      const colorName = normalizeString(req.body.colorName);
      if (!colorName) {
        return res.status(400).json({ message: "colorName is required" });
      }

      const existingVariant = await LotVariant.findOne({
        loadId: load._id,
        _id: { $ne: variant._id },
        colorName: new RegExp(`^${colorName}$`, "i"),
      });

      if (existingVariant) {
        const newSqFtReceived = variant.sqFtReceived;
        existingVariant.sqFtReceived += newSqFtReceived;
        if (variant.sku) {
          existingVariant.sku = variant.sku;
        }
        if (costPerSqFtProvided) {
          existingVariant.costPerSqFt = costPerSqFtValue;
        }
        if (retailPricePerBoxProvided) {
          existingVariant.retailPricePerBox = retailPricePerBoxValue;
        }
        if (contractorPalletPriceProvided) {
          existingVariant.contractorPalletPrice = contractorPalletPriceValue;
        }
        if (contractorMinPalletsProvided) {
          existingVariant.contractorMinPallets = contractorMinPalletsValue;
        }
        if (remnantPricePerSqFtProvided) {
          existingVariant.remnantPricePerSqFt = remnantPricePerSqFtValue;
        }
        if (isRemnantProvided) {
          existingVariant.isRemnant = isRemnantValue;
        }
        if (sqFtPerBoxProvided) {
          existingVariant.sqFtPerBox = sqFtPerBoxValue;
        }
        await LotSale.updateMany(
          { variantId: variant._id },
          { $set: { variantId: existingVariant._id } }
        );
        await existingVariant.save();
        await variant.deleteOne();
        if (variant.inventoryItemId) {
          const stillUsed = await LotVariant.exists({
            inventoryItemId: variant.inventoryItemId,
          });
          if (!stillUsed) {
            await InventoryItem.findByIdAndDelete(variant.inventoryItemId);
          }
        }
        return res.json(existingVariant);
      }

      variant.colorName = colorName;
    }

    await variant.save();
    res.json(variant);
  } catch (err) {
    next(err);
  }
};

const addSale = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid load id" });
    }

    const load = await LotLoad.findById(id);
    if (!load) {
      return res.status(404).json({ message: "Load not found" });
    }

    const hasVariants = await LotVariant.exists({ loadId: load._id });
    if (hasVariants && !req.body.variantId) {
      return res.status(400).json({ message: "Select a color for this sale" });
    }

    let variant = null;
    if (req.body.variantId) {
      if (!isValidObjectId(req.body.variantId)) {
        return res.status(400).json({ message: "Invalid variantId" });
      }
      variant = await LotVariant.findOne({
        _id: req.body.variantId,
        loadId: load._id,
      });
      if (!variant) {
        return res.status(404).json({ message: "Variant not found" });
      }
    }

    const buyerType = normalizeString(req.body.buyerType) || "other";
    if (!BUYER_TYPES.has(buyerType)) {
      return res.status(400).json({ message: "Invalid buyerType" });
    }

    const paymentMethod = normalizeString(req.body.paymentMethod);
    if (!paymentMethod || !PAYMENT_METHODS.has(paymentMethod)) {
      return res.status(400).json({ message: "paymentMethod is required" });
    }

    const { value: sqFtSold, error: soldError } = parseRequiredPositive(
      req.body.sqFtSold,
      "sqFtSold"
    );
    if (soldError) {
      return res.status(400).json({ message: soldError });
    }

    const {
      value: pricePerSqFtInput,
      error: priceError,
      provided: priceProvided,
    } = parseOptionalNonNegative(req.body.pricePerSqFt, "pricePerSqFt");
    if (priceError) {
      return res.status(400).json({ message: priceError });
    }

    const fees = ensureNonNegativeNumber(req.body.fees);
    if (fees === null) {
      return res.status(400).json({ message: "fees must be a number >= 0" });
    }

    let boxesSold;
    let boxesPerPallet = null;
    let palletsAvailable = null;
    let inventory = null;
    if (variant?.inventoryItemId) {
      if (!variant.sqFtPerBox || Number(variant.sqFtPerBox) <= 0) {
        return res.status(400).json({ message: "sqFtPerBox is required for linked inventory" });
      }
      boxesSold = Math.ceil(sqFtSold / variant.sqFtPerBox);
      inventory = await getInventoryItemQuantity(variant.inventoryItemId);
      if (!inventory) {
        return res.status(404).json({ message: "Inventory item not found" });
      }
      boxesPerPallet = getBoxesPerPalletValue(inventory.inventoryItem);
      if (Number.isFinite(inventory.current) && boxesPerPallet) {
        palletsAvailable = Math.floor(inventory.current / boxesPerPallet);
      }
      if (inventory.current - boxesSold < 0) {
        return res.status(400).json({ message: "Not enough boxes on hand" });
      }
    }

    if (variant?.sqFtPerBox && !boxesSold) {
      boxesSold = Math.ceil(sqFtSold / variant.sqFtPerBox);
    }

    if (buyerType === "contractor" && variant) {
      const sqFtPerBoxValue = Number(variant.sqFtPerBox);
      if (!Number.isFinite(sqFtPerBoxValue) || sqFtPerBoxValue <= 0 || !boxesPerPallet) {
        return res.status(400).json({
          message: "Contractor sales require sqFtPerBox and boxesPerPallet",
        });
      }
      const minPallets = Number.isFinite(Number(variant.contractorMinPallets))
        ? Number(variant.contractorMinPallets)
        : 1;
      const minBoxes = minPallets * boxesPerPallet;
      if (boxesSold < minBoxes) {
        return res.status(400).json({
          message: `Contractor sales require at least ${minPallets} pallet(s) (${minBoxes} boxes).`,
        });
      }
    }

    if (variant) {
      const variantSold = await sumSales({ variantId: variant._id });
      if (variantSold + sqFtSold > variant.sqFtReceived) {
        return res.status(400).json({
          message: "Sale exceeds available sq ft for this variant",
        });
      }
    } else {
      const loadSold = await sumSales({ loadId: load._id });
      if (loadSold + sqFtSold > load.totalSqFt) {
        return res.status(400).json({
          message: "Sale exceeds available sq ft for this load",
        });
      }
    }

    const boxesOnHand = getBoxesOnHand(variant, inventory?.inventoryItem);
    if (!Number.isFinite(palletsAvailable) && boxesOnHand !== null && boxesPerPallet) {
      palletsAvailable = Math.floor(boxesOnHand / boxesPerPallet);
    }

    const defaultPricePerSqFt = getDefaultPricePerSqFt({
      variant,
      buyerType,
      sqFtPerBox: variant?.sqFtPerBox,
      boxesPerPallet,
      palletsAvailable,
    });
    const pricePerSqFt =
      priceProvided && Number(pricePerSqFtInput) > 0
        ? Number(pricePerSqFtInput)
        : defaultPricePerSqFt !== null
          ? defaultPricePerSqFt
          : Number(pricePerSqFtInput) || 0;

    let soldAt;
    if (req.body.soldAt) {
      soldAt = parseOptionalDate(req.body.soldAt);
      if (!soldAt) {
        return res.status(400).json({ message: "Invalid soldAt" });
      }
      if (load.purchaseDate && soldAt < load.purchaseDate) {
        return res.status(400).json({
          message: "Sale date cannot be before purchase date",
        });
      }
    }

    const sale = await LotSale.create({
      loadId: load._id,
      variantId: variant?._id,
      buyerType,
      sqFtSold,
      pricePerSqFt,
      boxesSold,
      fees: fees === undefined || fees === "" ? 0 : fees,
      paymentMethod,
      soldAt,
    });

    if (variant?.inventoryItemId && boxesSold) {
      await adjustInventoryQuantity(variant.inventoryItemId, -boxesSold);
    }

    res.status(201).json(sale);
  } catch (err) {
    next(err);
  }
};

const updateSale = async (req, res, next) => {
  try {
    const { id, saleId } = req.params;
    if (!isValidObjectId(id) || !isValidObjectId(saleId)) {
      return res.status(400).json({ message: "Invalid id" });
    }

    const load = await LotLoad.findById(id);
    if (!load) {
      return res.status(404).json({ message: "Load not found" });
    }

    const sale = await LotSale.findOne({ _id: saleId, loadId: load._id });
    if (!sale) {
      return res.status(404).json({ message: "Sale not found" });
    }

    const previousVariantId = sale.variantId ? String(sale.variantId) : null;
    const previousQty = Number(sale.sqFtSold) || 0;
    const previousBoxes = Number(sale.boxesSold) || 0;
    const previousVariant = previousVariantId
      ? await LotVariant.findOne({ _id: previousVariantId, loadId: load._id })
      : null;

    const hasVariants = await LotVariant.exists({ loadId: load._id });
    const incomingVariantId = req.body.variantId || undefined;
    const nextVariantId = incomingVariantId ?? sale.variantId;
    if (hasVariants && !nextVariantId) {
      return res.status(400).json({ message: "Select a color for this sale" });
    }

    let variant = null;
    if (nextVariantId) {
      if (!isValidObjectId(nextVariantId)) {
        return res.status(400).json({ message: "Invalid variantId" });
      }
      variant = await LotVariant.findOne({
        _id: nextVariantId,
        loadId: load._id,
      });
      if (!variant) {
        return res.status(404).json({ message: "Variant not found" });
      }
      sale.variantId = variant._id;
    } else {
      sale.variantId = undefined;
    }

    if (req.body.buyerType !== undefined) {
      const buyerType = normalizeString(req.body.buyerType) || "other";
      if (!BUYER_TYPES.has(buyerType)) {
        return res.status(400).json({ message: "Invalid buyerType" });
      }
      sale.buyerType = buyerType;
    }

    if (req.body.paymentMethod !== undefined) {
      const paymentMethod = normalizeString(req.body.paymentMethod);
      if (!paymentMethod || !PAYMENT_METHODS.has(paymentMethod)) {
        return res.status(400).json({ message: "paymentMethod is required" });
      }
      sale.paymentMethod = paymentMethod;
    }

    if (req.body.sqFtSold !== undefined) {
      const { value: sqFtSold, error } = parseRequiredPositive(
        req.body.sqFtSold,
        "sqFtSold"
      );
      if (error) {
        return res.status(400).json({ message: error });
      }
      sale.sqFtSold = sqFtSold;
    }

    let priceProvided = false;
    let pricePerSqFtInput = null;
    if (req.body.pricePerSqFt !== undefined) {
      const { value: pricePerSqFt, error, provided } = parseOptionalNonNegative(
        req.body.pricePerSqFt,
        "pricePerSqFt"
      );
      if (error) {
        return res.status(400).json({ message: error });
      }
      priceProvided = provided;
      pricePerSqFtInput = pricePerSqFt;
      if (priceProvided && Number(pricePerSqFtInput) > 0) {
        sale.pricePerSqFt = pricePerSqFtInput;
      }
    }

    if (req.body.fees !== undefined) {
      const fees = ensureNonNegativeNumber(req.body.fees);
      if (fees === null) {
        return res.status(400).json({ message: "fees must be a number >= 0" });
      }
      sale.fees = fees === "" ? 0 : fees;
    }

    if (req.body.soldAt !== undefined) {
      if (!req.body.soldAt) {
        sale.soldAt = undefined;
      } else {
        const soldAt = parseOptionalDate(req.body.soldAt);
        if (!soldAt) {
          return res.status(400).json({ message: "Invalid soldAt" });
        }
        if (load.purchaseDate && soldAt < load.purchaseDate) {
          return res.status(400).json({
            message: "Sale date cannot be before purchase date",
          });
        }
        sale.soldAt = soldAt;
      }
    }

    let boxesPerPallet = null;
    let palletsAvailable = null;
    let inventory = null;
    if (sale.variantId) {
      if (variant?.inventoryItemId) {
        if (!variant.sqFtPerBox || Number(variant.sqFtPerBox) <= 0) {
          return res.status(400).json({ message: "sqFtPerBox is required for linked inventory" });
        }
        const nextBoxesSold = Math.ceil(sale.sqFtSold / variant.sqFtPerBox);
        inventory = await getInventoryItemQuantity(variant.inventoryItemId);
        if (!inventory) {
          return res.status(404).json({ message: "Inventory item not found" });
        }
        boxesPerPallet = getBoxesPerPalletValue(inventory.inventoryItem);
        if (Number.isFinite(inventory.current) && boxesPerPallet) {
          palletsAvailable = Math.floor(inventory.current / boxesPerPallet);
        }
        let available = inventory.current;
        if (previousVariant?.inventoryItemId && String(previousVariant.inventoryItemId) === String(variant.inventoryItemId)) {
          available += previousBoxes;
        }
        if (available - nextBoxesSold < 0) {
          return res.status(400).json({ message: "Not enough boxes on hand" });
        }
        sale.boxesSold = nextBoxesSold;
      } else {
        sale.boxesSold = undefined;
      }
      if (sale.buyerType === "contractor" && variant) {
        const sqFtPerBoxValue = Number(variant.sqFtPerBox);
        if (!Number.isFinite(sqFtPerBoxValue) || sqFtPerBoxValue <= 0 || !boxesPerPallet) {
          return res.status(400).json({
            message: "Contractor sales require sqFtPerBox and boxesPerPallet",
          });
        }
        const minPallets = Number.isFinite(Number(variant.contractorMinPallets))
          ? Number(variant.contractorMinPallets)
          : 1;
        const minBoxes = minPallets * boxesPerPallet;
        const boxesNeeded = Math.ceil(sale.sqFtSold / sqFtPerBoxValue);
        if (boxesNeeded < minBoxes) {
          return res.status(400).json({
            message: `Contractor sales require at least ${minPallets} pallet(s) (${minBoxes} boxes).`,
          });
        }
      }
      const variantSold = await sumSalesExcluding(
        { variantId: sale.variantId },
        sale._id
      );
      if (variantSold + sale.sqFtSold > variant.sqFtReceived) {
        return res.status(400).json({
          message: "Sale exceeds available sq ft for this variant",
        });
      }
    } else {
      sale.boxesSold = undefined;
      const loadSold = await sumSalesExcluding({ loadId: load._id }, sale._id);
      if (loadSold + sale.sqFtSold > load.totalSqFt) {
        return res.status(400).json({
          message: "Sale exceeds available sq ft for this load",
        });
      }
    }

    const boxesOnHand = getBoxesOnHand(variant, inventory?.inventoryItem);
    if (!Number.isFinite(palletsAvailable) && boxesOnHand !== null && boxesPerPallet) {
      palletsAvailable = Math.floor(boxesOnHand / boxesPerPallet);
    }

    if (!priceProvided || Number(pricePerSqFtInput) === 0) {
      const defaultPricePerSqFt = getDefaultPricePerSqFt({
        variant,
        buyerType: sale.buyerType,
        sqFtPerBox: variant?.sqFtPerBox,
        boxesPerPallet,
        palletsAvailable,
      });
      if (defaultPricePerSqFt !== null) {
        sale.pricePerSqFt = defaultPricePerSqFt;
      } else if (priceProvided && Number(pricePerSqFtInput) === 0) {
        sale.pricePerSqFt = 0;
      }
    }

    await sale.save();

    const nextVariantKey = sale.variantId ? String(sale.variantId) : null;
    const nextBoxes = Number(sale.boxesSold) || 0;

    if (nextVariantKey && variant?.inventoryItemId) {
      if (previousVariantId === nextVariantKey) {
        const delta = previousBoxes - nextBoxes;
        await adjustInventoryQuantity(variant.inventoryItemId, delta);
      } else {
        if (previousVariant?.inventoryItemId) {
          await adjustInventoryQuantity(previousVariant.inventoryItemId, previousBoxes);
        }
        await adjustInventoryQuantity(variant.inventoryItemId, -nextBoxes);
      }
    } else if (previousVariant?.inventoryItemId) {
      await adjustInventoryQuantity(previousVariant.inventoryItemId, previousBoxes);
    }

    res.json(sale);
  } catch (err) {
    next(err);
  }
};

const linkVariantInventory = async (req, res, next) => {
  try {
    const { id, variantId } = req.params;
    const { inventoryItemId, sqFtPerBox } = req.body || {};
    if (!isValidObjectId(id) || !isValidObjectId(variantId)) {
      return res.status(400).json({ message: "Invalid id" });
    }
    if (!inventoryItemId || !isValidObjectId(inventoryItemId)) {
      return res.status(400).json({ message: "Invalid inventory item id" });
    }
    const { value: sqFtPerBoxValue, error: sqFtPerBoxError } = parsePositiveNumber(
      sqFtPerBox,
      "sqFtPerBox"
    );
    if (sqFtPerBoxError) {
      return res.status(400).json({ message: sqFtPerBoxError });
    }

    const load = await LotLoad.findById(id);
    if (!load) {
      return res.status(404).json({ message: "Load not found" });
    }

    const variant = await LotVariant.findOne({ _id: variantId, loadId: load._id });
    if (!variant) {
      return res.status(404).json({ message: "Variant not found" });
    }

    const previousInventoryItemId = variant.inventoryItemId;
    const previousSqFtPerBox = variant.sqFtPerBox;
    const inventoryItem = await InventoryItem.findById(inventoryItemId);
    if (!inventoryItem) {
      return res.status(404).json({ message: "Inventory item not found" });
    }

    variant.inventoryItemId = inventoryItem._id;
    variant.sqFtPerBox = sqFtPerBoxValue;
    await variant.save();

    if (
      (!previousInventoryItemId ||
        String(previousInventoryItemId) !== String(variant.inventoryItemId) ||
        !previousSqFtPerBox) &&
      variant.sqFtPerBox
    ) {
      const addedBoxes = Math.floor(variant.sqFtReceived / variant.sqFtPerBox);
      if (addedBoxes) {
        await adjustInventoryQuantity(variant.inventoryItemId, addedBoxes);
      }
    }
    res.json(variant);
  } catch (err) {
    next(err);
  }
};

const receiveLoadToInventory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { items } = req.body || {};
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid load id" });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "items is required" });
    }

    const load = await LotLoad.findById(id);
    if (!load) {
      return res.status(404).json({ message: "Load not found" });
    }

    const results = [];
    let totalBoxesAdded = 0;
    const receivedAt = new Date();

    for (const item of items) {
      const { variantId, inventoryItemId, sqFtPerBox, boxesPerPallet } = item || {};

      if (!isValidObjectId(variantId)) {
        return res.status(400).json({ message: "Invalid variantId" });
      }
      if (!isValidObjectId(inventoryItemId)) {
        return res.status(400).json({ message: "Invalid inventoryItemId" });
      }

      const variant = await LotVariant.findOne({ _id: variantId, loadId: load._id });
      if (!variant) {
        return res.status(404).json({ message: "Variant not found" });
      }
      if (variant.receivedToInventoryAt) {
        return res.status(400).json({
          message: `Variant ${variant.colorName || variantId} already received`,
        });
      }

      const { value: sqFtPerBoxValue, error: sqFtPerBoxError } = parsePositiveNumber(
        sqFtPerBox,
        "sqFtPerBox"
      );
      if (sqFtPerBoxError) {
        return res.status(400).json({ message: sqFtPerBoxError });
      }

      let boxesPerPalletValue = null;
      if (boxesPerPallet !== undefined && boxesPerPallet !== null && boxesPerPallet !== "") {
        const { value, error } = parsePositiveNumber(boxesPerPallet, "boxesPerPallet");
        if (error) {
          return res.status(400).json({ message: error });
        }
        boxesPerPalletValue = value;
      }

      const inventoryItem = await InventoryItem.findById(inventoryItemId);
      if (!inventoryItem) {
        return res.status(404).json({ message: "Inventory item not found" });
      }

      const sqFtReceived = Number(variant.sqFtReceived) || 0;
      const boxesToAdd = Math.floor(sqFtReceived / sqFtPerBoxValue);

      if (boxesToAdd > 0) {
        await adjustInventoryQuantity(inventoryItem._id, boxesToAdd);
      }

      variant.inventoryItemId = inventoryItem._id;
      variant.sqFtPerBox = sqFtPerBoxValue;
      variant.boxesReceived = (Number(variant.boxesReceived) || 0) + boxesToAdd;
      variant.receivedToInventoryAt = receivedAt;
      await variant.save();

      const inventoryUpdates = { sqFtPerBox: sqFtPerBoxValue };
      if (boxesPerPalletValue) {
        inventoryUpdates.boxesPerPallet = boxesPerPalletValue;
      }
      await InventoryItem.findByIdAndUpdate(inventoryItem._id, {
        $set: inventoryUpdates,
      });

      totalBoxesAdded += boxesToAdd;
      results.push({
        variantId: variant._id,
        inventoryItemId: inventoryItem._id,
        boxesAdded: boxesToAdd,
      });
    }

    res.json({ totalBoxesAdded, results });
  } catch (err) {
    next(err);
  }
};

const deleteSale = async (req, res, next) => {
  try {
    const { id, saleId } = req.params;
    if (!isValidObjectId(id) || !isValidObjectId(saleId)) {
      return res.status(400).json({ message: "Invalid id" });
    }

    const sale = await LotSale.findOne({ _id: saleId, loadId: id });
    if (!sale) {
      return res.status(404).json({ message: "Sale not found" });
    }

    const variant =
      sale.variantId && isValidObjectId(sale.variantId)
        ? await LotVariant.findOne({ _id: sale.variantId, loadId: id })
        : null;
    const soldBoxes = Number(sale.boxesSold) || 0;

    await sale.deleteOne();

    if (variant?.inventoryItemId && soldBoxes) {
      await adjustInventoryQuantity(variant.inventoryItemId, soldBoxes);
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

const deleteVariant = async (req, res, next) => {
  try {
    const { id, variantId } = req.params;
    if (!isValidObjectId(id) || !isValidObjectId(variantId)) {
      return res.status(400).json({ message: "Invalid id" });
    }

    const variant = await LotVariant.findOne({ _id: variantId, loadId: id });
    if (!variant) {
      return res.status(404).json({ message: "Variant not found" });
    }

    const saleCount = await LotSale.countDocuments({ variantId: variant._id });
    if (saleCount > 0) {
      return res.status(400).json({
        message: "Cannot delete variant with recorded sales",
      });
    }

    await variant.deleteOne();
    if (variant.inventoryItemId) {
      const stillUsed = await LotVariant.exists({ inventoryItemId: variant.inventoryItemId });
      if (!stillUsed) {
        await InventoryItem.findByIdAndDelete(variant.inventoryItemId);
      }
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

const getMetrics = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid load id" });
    }

    const load = await LotLoad.findById(id).lean();
    if (!load) {
      return res.status(404).json({ message: "Load not found" });
    }

    const sales = await LotSale.find({ loadId: load._id }).lean();
    const variantIds = Array.from(
      new Set(
        sales
          .map((sale) => sale.variantId)
          .filter(Boolean)
          .map((id) => String(id))
      )
    );
    const variants = variantIds.length
      ? await LotVariant.find({ _id: { $in: variantIds } }).lean()
      : [];
    const variantMap = new Map(variants.map((variant) => [String(variant._id), variant]));

    const totals = sales.reduce(
      (acc, sale) => {
        const qty = Number(sale.sqFtSold) || 0;
        const price = Number(sale.pricePerSqFt) || 0;
        const fees = Number(sale.fees) || 0;
        const variant = sale.variantId ? variantMap.get(String(sale.variantId)) : null;
        const variantCost = variant?.costPerSqFt;
        const costPerSqFt =
          Number.isFinite(variantCost) && variantCost !== null
            ? Number(variantCost)
            : Number(load.costPerSqFt) || 0;
        acc.totalSqFtSold += qty;
        acc.revenue += qty * price;
        acc.cashIn += qty * price - fees;
        acc.cogs += qty * costPerSqFt;
        return acc;
      },
      { totalSqFtSold: 0, revenue: 0, cashIn: 0, cogs: 0 }
    );

    const cogs = totals.cogs;
    const grossProfit = totals.cashIn - cogs;
    const remainingSqFt = (Number(load.totalSqFt) || 0) - totals.totalSqFtSold;
    const avgSellPrice =
      totals.totalSqFtSold > 0 ? totals.revenue / totals.totalSqFtSold : 0;
    const reorderCashNeeded =
      (Number(load.totalSqFt) || 0) * (Number(load.costPerSqFt) || 0);
    const reorderProgress =
      reorderCashNeeded > 0
        ? Math.min(Math.max(totals.cashIn / reorderCashNeeded, 0), 1)
        : 0;

    res.json({
      loadId: load._id,
      cashIn: totals.cashIn,
      revenue: totals.revenue,
      cogs,
      grossProfit,
      remainingSqFt,
      avgSellPrice,
      reorderCashNeeded,
      reorderProgress,
      totalSqFtSold: totals.totalSqFtSold,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createLoad,
  listLoads,
  getLoadDetail,
  updateLoad,
  addVariant,
  updateVariant,
  addSale,
  updateSale,
  linkVariantInventory,
  receiveLoadToInventory,
  deleteSale,
  deleteVariant,
  deleteLoad,
  getMetrics,
};

const InventoryItem = require("../models/inventoryItemModel");
const Category = require("../models/categoryModel");

const {
  isValidObjectId,
  normalizeString,
  ensureNonNegativeNumber,
} = require("../utils/validationUtils");

const buildNumericFields = (payload, keys) => {
  const converted = {};
  for (const key of keys) {
    if (!(key in payload)) continue;
    const parsed = ensureNonNegativeNumber(payload[key]);
    if (parsed === null || parsed === "") {
      return { error: `Invalid ${key}: must be a number >= 0` };
    }
    if (parsed !== undefined) {
      converted[key] = parsed;
    }
  }
  return { values: converted };
};

const parseOptionalNumber = (value) => {
  if (value === undefined || value === null || value === "") {
    return { value: undefined };
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return { error: "Value must be a valid number" };
  }
  return { value: parsed };
};

const resolveCategoryPayload = async (body = {}) => {
  const labelInput =
    typeof body.categoryLabel === "string" ? normalizeString(body.categoryLabel) : undefined;
  const fallbackLabel =
    typeof body.category === "string" ? normalizeString(body.category) : "";
  const targetLabel = labelInput !== undefined ? labelInput : fallbackLabel;
  const abbrInput =
    typeof body.categoryAbbr === "string" ? normalizeString(body.categoryAbbr) : undefined;
  const categoryIdInput = typeof body.categoryId === "string" ? body.categoryId.trim() : undefined;
  const categoryId =
    categoryIdInput && isValidObjectId(categoryIdInput) ? categoryIdInput : undefined;

  let finalLabel = targetLabel || "";
  let finalAbbr = abbrInput !== undefined ? abbrInput : "";
  if (categoryId) {
    try {
      const categoryDoc = await Category.findById(categoryId).lean();
      if (categoryDoc) {
        if (!targetLabel) {
          finalLabel = categoryDoc.name || "";
        }
        if (abbrInput === undefined && categoryDoc.abbr) {
          finalAbbr = categoryDoc.abbr;
        }
      }
    } catch (err) {
      // ignore lookup errors so we preserve provided data
    }
  }

  return {
    categoryId,
    categoryLabel: finalLabel,
    categoryAbbr: finalAbbr,
    category: finalLabel,
  };
};

const hasOwnProperty = (obj, key) =>
  Object.prototype.hasOwnProperty.call(obj || {}, key);

const getInventoryItems = async (req, res, next) => {
  try {
    const { search, category, vendor, status, sort } = req.query;
    const filter = {};

    if (status) {
      switch (status) {
        case "active":
          filter.isActive = true;
          filter.archived = false;
          break;
        case "inactive":
          filter.isActive = false;
          filter.archived = false;
          break;
        case "archived":
          filter.archived = true;
          break;
        case "lowstock":
          filter.archived = false;
          filter.$expr = { $lte: ["$quantityOnHand", "$reorderLevel"] };
          break;
        default:
          filter.archived = false;
      }
    } else {
      filter.archived = false;
    }

    if (category) {
      filter.category = category;
    }
    if (vendor) {
      filter.vendor = vendor;
    }

    if (search) {
      const regex = new RegExp(search.trim(), "i");
      filter.$or = [
        { name: regex },
        { sku: regex },
        { category: regex },
        { vendor: regex },
      ];
    }

    const sortMap = {
      name: { name: 1 },
      sku: { sku: 1 },
      qty: { quantityOnHand: -1 },
      cost: { cost: 1 },
      price: { price: 1 },
      updated: { updatedAt: -1 },
    };

    const sortOption = sortMap[sort] || { name: 1 };

    const items = await InventoryItem.find(filter).sort(sortOption).lean();
    res.json(items);
  } catch (err) {
    next(err);
  }
};

const createInventoryItem = async (req, res, next) => {
  try {
    const {
      sku,
      name,
      image,
      labelImage,
      productImage,
      boxImage,
      category,
      vendor,
      unit,
      location,
      notes,
    } = req.body;

    const normalizedSku = normalizeString(sku);
    const normalizedName = normalizeString(name);

    if (!normalizedSku) {
      return res.status(400).json({ message: "SKU is required" });
    }
    if (!normalizedName) {
      return res.status(400).json({ message: "Name is required" });
    }

    const existing = await InventoryItem.findOne({ sku: normalizedSku });
    if (existing) {
      return res.status(400).json({ message: "SKU already exists" });
    }

    const numericKeys = [
      "cost",
      "price",
      "quantityOnHand",
      "palletsOnHand",
      "reorderLevel",
      "retailPricePerBox",
      "contractorPalletPrice",
      "remnantPricePerSqFt",
    ];
    const { error, values } = buildNumericFields(req.body, numericKeys);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const sqFtPerBoxResult = parseOptionalNumber(req.body.sqFtPerBox);
    if (sqFtPerBoxResult.error) {
      return res.status(400).json({ message: "sqFtPerBox must be a number > 0" });
    }
    if (sqFtPerBoxResult.value !== undefined && sqFtPerBoxResult.value <= 0) {
      return res.status(400).json({ message: "sqFtPerBox must be a number > 0" });
    }

    const boxesPerPalletResult = parseOptionalNumber(req.body.boxesPerPallet);
    if (boxesPerPalletResult.error) {
      return res.status(400).json({ message: "boxesPerPallet must be a number >= 1" });
    }
    if (boxesPerPalletResult.value !== undefined && boxesPerPalletResult.value < 1) {
      return res.status(400).json({ message: "boxesPerPallet must be a number >= 1" });
    }

    const contractorMinPalletsResult = parseOptionalNumber(req.body.contractorMinPallets);
    if (contractorMinPalletsResult.error) {
      return res.status(400).json({ message: "contractorMinPallets must be a number >= 1" });
    }
    if (
      contractorMinPalletsResult.value !== undefined &&
      contractorMinPalletsResult.value < 1
    ) {
      return res.status(400).json({ message: "contractorMinPallets must be a number >= 1" });
    }

    const vendorValue = normalizeString(vendor);
    const unitValue = normalizeString(unit) || "each";
    const locationValue = normalizeString(location);
    const notesValue = normalizeString(notes);
    const imageValue = normalizeString(image);
    const labelImageValue = normalizeString(labelImage);
    const productImageValue = normalizeString(productImage);
    const boxImageValue = normalizeString(boxImage);
    const categoryPayload = await resolveCategoryPayload(req.body);

    const item = await InventoryItem.create({
      sku: normalizedSku,
      name: normalizedName,
      image: imageValue,
      labelImage: labelImageValue,
      productImage: productImageValue,
      boxImage: boxImageValue,
      vendor: vendorValue,
      unit: unitValue,
      location: locationValue,
      notes: notesValue,
      isRemnant: Boolean(req.body.isRemnant),
      marketplaceEnabled: Boolean(req.body.marketplaceEnabled),
      ...categoryPayload,
      ...values,
      ...(sqFtPerBoxResult.value !== undefined ? { sqFtPerBox: sqFtPerBoxResult.value } : {}),
      ...(boxesPerPalletResult.value !== undefined
        ? { boxesPerPallet: boxesPerPalletResult.value }
        : {}),
      ...(contractorMinPalletsResult.value !== undefined
        ? { contractorMinPallets: contractorMinPalletsResult.value }
        : {}),
    });

    res.status(201).json(item);
  } catch (err) {
    next(err);
  }
};

const updateInventoryItem = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid inventory item id" });
    }
    const item = await InventoryItem.findById(id);
    if (!item) {
      return res.status(404).json({ message: "Inventory item not found" });
    }

    const {
      sku,
      name,
      category,
      vendor,
      unit,
      location,
      notes,
      image,
      labelImage,
      productImage,
      boxImage,
      isActive,
      archived,
    } = req.body;

    if (sku !== undefined) {
      const normalizedSkuValue = normalizeString(sku);
      if (!normalizedSkuValue) {
        return res.status(400).json({ message: "SKU cannot be empty" });
      }
      if (normalizedSkuValue !== item.sku) {
        const match = await InventoryItem.findOne({ sku: normalizedSkuValue, _id: { $ne: item._id } });
        if (match) {
          return res.status(400).json({ message: "SKU already exists" });
        }
      }
      item.sku = normalizedSkuValue;
    }

    if (name !== undefined) {
      const normalizedNameValue = normalizeString(name);
      if (!normalizedNameValue) {
        return res.status(400).json({ message: "Name cannot be empty" });
      }
      item.name = normalizedNameValue;
    }

    const numericKeys = [
      "cost",
      "price",
      "quantityOnHand",
      "palletsOnHand",
      "reorderLevel",
      "retailPricePerBox",
      "contractorPalletPrice",
      "remnantPricePerSqFt",
    ];
    const { error, values } = buildNumericFields(req.body, numericKeys);
    if (error) {
      return res.status(400).json({ message: error });
    }
    Object.assign(item, values);

    if ("sqFtPerBox" in req.body) {
      const sqFtPerBoxResult = parseOptionalNumber(req.body.sqFtPerBox);
      if (sqFtPerBoxResult.error) {
        return res.status(400).json({ message: "sqFtPerBox must be a number > 0" });
      }
      if (sqFtPerBoxResult.value !== undefined && sqFtPerBoxResult.value <= 0) {
        return res.status(400).json({ message: "sqFtPerBox must be a number > 0" });
      }
      item.sqFtPerBox = sqFtPerBoxResult.value ?? null;
    }

    if ("boxesPerPallet" in req.body) {
      const boxesPerPalletResult = parseOptionalNumber(req.body.boxesPerPallet);
      if (boxesPerPalletResult.error) {
        return res.status(400).json({ message: "boxesPerPallet must be a number >= 1" });
      }
      if (boxesPerPalletResult.value !== undefined && boxesPerPalletResult.value < 1) {
        return res.status(400).json({ message: "boxesPerPallet must be a number >= 1" });
      }
      item.boxesPerPallet = boxesPerPalletResult.value ?? null;
    }

    if ("contractorMinPallets" in req.body) {
      const contractorMinPalletsResult = parseOptionalNumber(req.body.contractorMinPallets);
      if (contractorMinPalletsResult.error) {
        return res.status(400).json({ message: "contractorMinPallets must be a number >= 1" });
      }
      if (
        contractorMinPalletsResult.value !== undefined &&
        contractorMinPalletsResult.value < 1
      ) {
        return res.status(400).json({ message: "contractorMinPallets must be a number >= 1" });
      }
      item.contractorMinPallets = contractorMinPalletsResult.value ?? null;
    }

    const categoryPayload = await resolveCategoryPayload(req.body);
    const wantsCategoryMetadata =
      hasOwnProperty(req.body, "category") ||
      hasOwnProperty(req.body, "categoryLabel") ||
      hasOwnProperty(req.body, "categoryId");
    const wantsCategoryAbbr =
      hasOwnProperty(req.body, "categoryAbbr") ||
      hasOwnProperty(req.body, "categoryId");

    if (vendor !== undefined) {
      item.vendor = normalizeString(vendor);
    }
    if (unit !== undefined) {
      item.unit = normalizeString(unit) || "each";
    }
    if (location !== undefined) {
      item.location = normalizeString(location);
    }
    if (notes !== undefined) {
      item.notes = normalizeString(notes);
    }
    if (image !== undefined) {
      item.image = normalizeString(image);
    }
    if (labelImage !== undefined) {
      item.labelImage = normalizeString(labelImage);
    }
    if (productImage !== undefined) {
      item.productImage = normalizeString(productImage);
    }
    if (boxImage !== undefined) {
      item.boxImage = normalizeString(boxImage);
    }
    if (isActive !== undefined) {
      item.isActive = Boolean(isActive);
    }
    if (archived !== undefined) {
      item.archived = Boolean(archived);
    }
    if ("isRemnant" in req.body) {
      item.isRemnant = Boolean(req.body.isRemnant);
    }
    if ("marketplaceEnabled" in req.body) {
      item.marketplaceEnabled = Boolean(req.body.marketplaceEnabled);
    }
    if (hasOwnProperty(req.body, "categoryId")) {
      item.categoryId = categoryPayload.categoryId || null;
    }
    if (wantsCategoryMetadata) {
      item.categoryLabel = categoryPayload.categoryLabel || "";
      item.category = categoryPayload.categoryLabel || "";
    }
    if (wantsCategoryAbbr) {
      item.categoryAbbr = categoryPayload.categoryAbbr || "";
    }

    await item.save();
    res.json(item);
  } catch (err) {
    next(err);
  }
};

const adjustInventoryQuantity = async (req, res, next) => {
  try {
    const { delta } = req.body;
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid inventory item id" });
    }
    if (delta === undefined) {
      return res.status(400).json({ message: "Delta is required" });
    }
    const amount = Number(delta);
    if (!Number.isFinite(amount)) {
      return res.status(400).json({ message: "Delta must be a number" });
    }

    const item = await InventoryItem.findById(id);
    if (!item) {
      return res.status(404).json({ message: "Inventory item not found" });
    }

    item.quantityOnHand = Math.max(0, item.quantityOnHand + amount);
    await item.save();
    res.json(item);
  } catch (err) {
    next(err);
  }
};

const archiveInventoryItem = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid inventory item id" });
    }
    const item = await InventoryItem.findById(id);
    if (!item) {
      return res.status(404).json({ message: "Inventory item not found" });
    }

    item.archived = true;
    item.isActive = false;
    await item.save();
    res.json(item);
  } catch (err) {
    next(err);
  }
};

const deleteInventoryItem = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid inventory item id" });
    }
    const item = await InventoryItem.findById(id);
    if (!item) {
      return res.status(404).json({ message: "Inventory item not found" });
    }

    await item.deleteOne();
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getInventoryItems,
  createInventoryItem,
  updateInventoryItem,
  adjustInventoryQuantity,
  archiveInventoryItem,
  deleteInventoryItem,
};

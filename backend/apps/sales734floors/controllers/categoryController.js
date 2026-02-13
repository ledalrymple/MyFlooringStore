const mongoose = require('mongoose');
const Category = require('../models/categoryModel');
const PurchaseOrder = require('../models/PurchaseOrder');

const MIN_ABBR_LENGTH = 2;
const MAX_ABBR_LENGTH = 6;

function escapeRegExp(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatCategoryPayload(body = {}) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const abbr = typeof body.abbr === 'string' ? body.abbr.trim() : '';
  const measurementAbbr =
    typeof body.measurementAbbr === 'string' ? body.measurementAbbr.trim() : '';
  const active = typeof body.active === 'boolean' ? body.active : undefined;
  const sortOrder =
    body.sortOrder !== undefined && !Number.isNaN(Number(body.sortOrder))
      ? Number(body.sortOrder)
      : undefined;
  return { name, abbr, measurementAbbr, active, sortOrder };
}

function validateName(name) {
  return Boolean(name && name.length);
}

function validateAbbr(abbr) {
  return Boolean(abbr && abbr.length >= MIN_ABBR_LENGTH && abbr.length <= MAX_ABBR_LENGTH);
}

async function listCategories(req, res) {
  try {
    const categories = await Category.find().sort({ sortOrder: 1, name: 1 }).lean();
    res.json(categories);
  } catch (err) {
    console.error('listCategories error:', err);
    res.status(500).json({ message: 'Failed to fetch categories' });
  }
}

async function createCategory(req, res) {
  try {
    const { name, abbr, measurementAbbr, active, sortOrder } = formatCategoryPayload(req.body);
    if (!validateName(name)) {
      return res.status(400).json({ message: 'Category name is required.' });
    }
    if (!validateAbbr(abbr)) {
      return res.status(400).json({
        message: `Abbreviation is required (between ${MIN_ABBR_LENGTH} and ${MAX_ABBR_LENGTH} characters).`,
      });
    }
    const duplicate = await Category.findOne({
      $or: [
        { name: new RegExp(`^${escapeRegExp(name)}$`, 'i') },
        { abbr: new RegExp(`^${escapeRegExp(abbr)}$`, 'i') },
      ],
    }).lean();
    if (duplicate) {
      return res.status(400).json({ message: 'Category name or abbreviation already exists.' });
    }
    const category = await Category.create({
      name,
      abbr,
      measurementAbbr,
      active: active ?? true,
      sortOrder: sortOrder ?? 0,
    });
    res.status(201).json(category);
  } catch (err) {
    console.error('createCategory error:', err);
    res.status(500).json({ message: 'Failed to create category.' });
  }
}

async function updateCategory(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid category id' });
    }
    const category = await Category.findById(id);
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }
    const payload = formatCategoryPayload(req.body);
    if (payload.name && !validateName(payload.name)) {
      return res.status(400).json({ message: 'Category name is required.' });
    }
    if (payload.abbr && !validateAbbr(payload.abbr)) {
      return res.status(400).json({
        message: `Abbreviation must be between ${MIN_ABBR_LENGTH} and ${MAX_ABBR_LENGTH} characters.`,
      });
    }
    if (payload.name || payload.abbr) {
      const duplicateQuery = [];
      if (payload.name) {
        duplicateQuery.push({ name: new RegExp(`^${escapeRegExp(payload.name)}$`, 'i') });
      }
      if (payload.abbr) {
        duplicateQuery.push({ abbr: new RegExp(`^${escapeRegExp(payload.abbr)}$`, 'i') });
      }
      if (duplicateQuery.length) {
        const duplicate = await Category.findOne({
          $or: duplicateQuery,
          _id: { $ne: category._id },
        }).lean();
        if (duplicate) {
          return res.status(400).json({ message: 'Category name or abbreviation already exists.' });
        }
      }
    }
    if (payload.name) category.name = payload.name;
    if (payload.abbr) category.abbr = payload.abbr;
    if (payload.measurementAbbr !== undefined) category.measurementAbbr = payload.measurementAbbr;
    if (payload.active !== undefined) category.active = payload.active;
    if (payload.sortOrder !== undefined) category.sortOrder = payload.sortOrder;
    if (payload.measurementUnit !== undefined) category.measurementUnit = payload.measurementUnit;
    await category.save();
    res.json(category);
  } catch (err) {
    console.error('updateCategory error:', err);
    res.status(500).json({ message: 'Failed to update category.' });
  }
}

async function categoryIsReferenced(categoryId) {
  return PurchaseOrder.exists({ 'items.categoryId': categoryId });
}

async function deleteCategory(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid category id' });
    }
    const category = await Category.findById(id);
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }
    const hasReferences = await categoryIsReferenced(category._id);
    if (hasReferences) {
      if (!category.active) {
        return res.json(category);
      }
      category.active = false;
      await category.save();
      return res.json(category);
    }
    await category.deleteOne();
    res.json({ message: 'Category removed' });
  } catch (err) {
    console.error('deleteCategory error:', err);
    res.status(500).json({ message: 'Failed to delete category.' });
  }
}

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};

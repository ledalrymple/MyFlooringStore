const mongoose = require('mongoose');
const Vendor = require('../models/Vendor');

function isValidObjectId(id) {
  if (!id) return false;
  return mongoose.Types.ObjectId.isValid(String(id));
}

function buildVendorPayload(body = {}) {
  const payload = {};
  if (body.name !== undefined) payload.name = typeof body.name === 'string' ? body.name.trim() : '';
  if (body.contact !== undefined) payload.contact = typeof body.contact === 'string' ? body.contact.trim() : '';
  if (body.phone !== undefined) payload.phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  if (body.email !== undefined) payload.email = typeof body.email === 'string' ? body.email.trim() : '';
  if (body.address !== undefined) payload.address = typeof body.address === 'string' ? body.address.trim() : '';
  if (body.notes !== undefined) payload.notes = typeof body.notes === 'string' ? body.notes.trim() : '';
  return payload;
}

async function createVendor(req, res) {
  try {
    const payload = buildVendorPayload(req.body);
    if (!payload.name) {
      return res.status(400).json({ message: 'Vendor name is required' });
    }
    const vendor = await Vendor.create(payload);
    res.status(201).json(vendor);
  } catch (err) {
    console.error('createVendor error:', err);
    res.status(500).json({ message: 'Failed to create vendor' });
  }
}

async function getVendors(req, res) {
  try {
    const vendors = await Vendor.find().sort({ name: 1 }).lean();
    res.json(vendors);
  } catch (err) {
    console.error('getVendors error:', err);
    res.status(500).json({ message: 'Failed to fetch vendors' });
  }
}

async function getVendor(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) return res.status(400).json({ message: 'Invalid vendor id' });
    const vendor = await Vendor.findById(id);
    if (!vendor) return res.status(404).json({ message: 'Vendor not found' });
    res.json(vendor);
  } catch (err) {
    console.error('getVendor error:', err);
    res.status(500).json({ message: 'Failed to fetch vendor' });
  }
}

async function updateVendor(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) return res.status(400).json({ message: 'Invalid vendor id' });
    const payload = buildVendorPayload(req.body);
    if (Object.keys(payload).length === 0) {
      return res.status(400).json({ message: 'Nothing to update' });
    }
    const vendor = await Vendor.findByIdAndUpdate(id, payload, { new: true, runValidators: true });
    if (!vendor) return res.status(404).json({ message: 'Vendor not found' });
    res.json(vendor);
  } catch (err) {
    console.error('updateVendor error:', err);
    res.status(500).json({ message: 'Failed to update vendor' });
  }
}

async function deleteVendor(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) return res.status(400).json({ message: 'Invalid vendor id' });
    const deleted = await Vendor.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ message: 'Vendor not found' });
    res.json({ message: 'Vendor deleted' });
  } catch (err) {
    console.error('deleteVendor error:', err);
    res.status(500).json({ message: 'Failed to delete vendor' });
  }
}

module.exports = {
  createVendor,
  getVendors,
  getVendor,
  updateVendor,
  deleteVendor,
};

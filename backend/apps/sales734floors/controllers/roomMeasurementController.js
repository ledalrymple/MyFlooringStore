const RoomMeasurement = require('../models/RoomMeasurement');
const Quote = require('../models/Quote');
const { convertRoomToLineItem } = require('./quoteController');
const {
  isValidObjectId,
  normalizeString,
  ensureNonNegativeNumber,
} = require('../utils/validationUtils');

const VALID_WASTE_MIN = 0;

async function ensureQuoteExists(quoteId) {
  if (!isValidObjectId(quoteId)) return null;
  return Quote.findById(quoteId).select('_id').lean();
}

function buildRoomPayload(body = {}) {
  const payload = {};
  if (body.name !== undefined) payload.name = normalizeString(body.name);
  if (body.width !== undefined) payload.width = ensureNonNegativeNumber(body.width);
  if (body.length !== undefined) payload.length = ensureNonNegativeNumber(body.length);
  if (body.wastePercent !== undefined) payload.wastePercent = ensureNonNegativeNumber(body.wastePercent);
  return payload;
}

async function createRoom(req, res) {
  try {
    const { quoteId } = req.body || {};
    if (!quoteId || !isValidObjectId(quoteId)) {
      return res.status(400).json({ message: 'quoteId is required' });
    }
    const quote = await ensureQuoteExists(quoteId);
    if (!quote) return res.status(404).json({ message: 'Quote not found' });

    const payload = buildRoomPayload(req.body);
    if (payload.width === undefined || payload.length === undefined) {
      return res.status(400).json({ message: 'Width and length are required' });
    }
    if (payload.width === null || payload.length === null) {
      return res.status(400).json({ message: 'Width and length must be numbers' });
    }
    if (payload.width <= 0 || payload.length <= 0) {
      return res.status(400).json({ message: 'Width and length must be greater than zero' });
    }
    if (payload.wastePercent === null) {
      return res.status(400).json({ message: 'Waste percent must be a number >= 0' });
    }
    if (payload.wastePercent !== undefined && payload.wastePercent < VALID_WASTE_MIN) {
      return res.status(400).json({ message: 'Waste percent cannot be negative' });
    }

    const room = await RoomMeasurement.create({
      quoteId,
      name: payload.name,
      width: payload.width,
      length: payload.length,
      wastePercent: payload.wastePercent ?? 10,
      squareFeet: 0,
      totalWithWaste: 0,
    });
    res.status(201).json(room);
  } catch (err) {
    console.error('createRoom error:', err);
    res.status(500).json({ message: 'Failed to create room measurement' });
  }
}

async function getRoomsByQuote(req, res) {
  try {
    const { quoteId } = req.params;
    if (!quoteId || !isValidObjectId(quoteId)) {
      return res.status(400).json({ message: 'Invalid quote id' });
    }
    const rooms = await RoomMeasurement.find({ quoteId }).sort({ createdAt: -1 }).lean();
    res.json(rooms);
  } catch (err) {
    console.error('getRoomsByQuote error:', err);
    res.status(500).json({ message: 'Failed to fetch room measurements' });
  }
}

async function updateRoom(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) return res.status(400).json({ message: 'Invalid room id' });
    const room = await RoomMeasurement.findById(id);
    if (!room) return res.status(404).json({ message: 'Room not found' });

    const payload = buildRoomPayload(req.body);
    if (payload.width !== undefined) {
      if (payload.width === null) {
        return res.status(400).json({ message: 'Width must be a number' });
      }
      if (payload.width <= 0) {
        return res.status(400).json({ message: 'Width must be greater than zero' });
      }
      room.width = payload.width;
    }
    if (payload.length !== undefined) {
      if (payload.length === null) {
        return res.status(400).json({ message: 'Length must be a number' });
      }
      if (payload.length <= 0) {
        return res.status(400).json({ message: 'Length must be greater than zero' });
      }
      room.length = payload.length;
    }
    if (payload.wastePercent !== undefined) {
      if (payload.wastePercent === null) {
        return res.status(400).json({ message: 'Waste percent must be a number >= 0' });
      }
      if (payload.wastePercent < VALID_WASTE_MIN) {
        return res.status(400).json({ message: 'Waste percent cannot be negative' });
      }
      room.wastePercent = payload.wastePercent;
    }
    if (payload.name !== undefined) {
      room.name = payload.name;
    }

    await room.save();
    res.json(room);
  } catch (err) {
    console.error('updateRoom error:', err);
    res.status(500).json({ message: 'Failed to update room measurement' });
  }
}

async function deleteRoom(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) return res.status(400).json({ message: 'Invalid room id' });
    const deleted = await RoomMeasurement.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ message: 'Room not found' });
    res.json({ message: 'Room removed' });
  } catch (err) {
    console.error('deleteRoom error:', err);
    res.status(500).json({ message: 'Failed to delete room measurement' });
  }
}

async function addRoomToQuote(req, res) {
  try {
    const { id } = req.params;
    const { inventoryItemId, pricePerUnit } = req.body || {};
    if (!isValidObjectId(id)) return res.status(400).json({ message: 'Invalid room id' });
    if (!inventoryItemId || !isValidObjectId(inventoryItemId)) {
      return res.status(400).json({ message: 'Inventory item is required' });
    }
    const price = ensureNonNegativeNumber(pricePerUnit);
    if (price === undefined || price === null) {
      return res.status(400).json({ message: 'Price per unit must be a number >= 0' });
    }
    const room = await RoomMeasurement.findById(id);
    if (!room) return res.status(404).json({ message: 'Room not found' });
    const quote = await Quote.findById(room.quoteId);
    if (!quote) return res.status(404).json({ message: 'Quote not found' });

    const lineItem = convertRoomToLineItem(room, inventoryItemId, price);
    quote.items = [...(quote.items || []), lineItem];
    const subtotal = (quote.items || []).reduce((sum, it) => sum + (it.quantity || 0) * (it.price || 0), 0);
    quote.subtotal = subtotal;
    quote.total = subtotal + (quote.tax || 0);
    await quote.save();

    res.json({ quote, lineItem });
  } catch (err) {
    console.error('addRoomToQuote error:', err);
    res.status(500).json({ message: 'Failed to add room to quote' });
  }
}

module.exports = {
  createRoom,
  getRoomsByQuote,
  updateRoom,
  deleteRoom,
  addRoomToQuote,
};

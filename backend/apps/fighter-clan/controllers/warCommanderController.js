const mongoose = require("mongoose");
const WarBase = require("../models/warBaseModel");
const WarEvent = require("../models/warEventModel");
const WarUser = require("../models/warUserModel");
const WarNote = require("../models/warNoteModel");
const WarActivity = require("../models/warActivityModel");
const WarSnapshot = require("../models/warBaseSnapshotModel");
const WarRecurring = require("../models/warRecurringModel");
const WarBuilding = require("../models/warBuildingModel");
const WarUserBuildingState = require("../models/warUserBuildingStateModel");
const WarUnitTemplate = require("../models/warUnitTemplateModel");
const WarUnitState = require("../models/warUnitStateModel");
const WarMonthlyEvent = require("../models/warMonthlyEventModel");
const { DateTime } = require("luxon");
const { createClientKey } = require("../utils/clientKey");

const VALID_BASE_FACTIONS = new Set(["Iron Guard", "Spartan", "Unknown"]);
const VALID_EVENT_TYPES = new Set([
  "build",
  "research",
  "upgrade",
  "attack",
  "defense",
  "resource",
  "other",
]);
const VALID_EVENT_STATUSES = new Set([
  "scheduled",
  "active",
  "completed",
  "canceled",
]);
const VALID_EVENT_PRIORITIES = new Set(["low", "normal", "high"]);
const VALID_UPGRADE_PRIORITIES = new Set(["low", "normal", "high"]);
const VALID_NOTE_SCOPES = new Set(["global", "base", "event"]);
const VALID_ACTIVITY_ENTITIES = new Set(["base", "event", "note", "recurring", "snapshot", "backup"]);
const MONTHLY_EVENT_NAMES = ["Main Event", "Skirmish", "Sector Breach", "Strike Ops"];
const MONTHLY_EVENT_DEFAULTS = {
  month: 1,
  day: 1,
  time: "13:00",
  endMonth: 1,
  endDay: 1,
  endTime: "13:00",
  timeZone: "America/New_York",
};
const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
const PLANNING_RADIUS_MS = 60 * 60 * 1000;
const PLANNING_SOON_MS = 60 * 60 * 1000;
const ACADEMY_SCOPE = "academy";
const DEFAULT_ACADEMY_UNITS = [
  { name: "Infantry", order: 1 },
  { name: "Sniper", order: 2 },
  { name: "Tank", order: 3 },
  { name: "Helicopter", order: 4 },
];

const parseId = (value) => (mongoose.isValidObjectId(value) ? value : null);

async function resolveOwnerUserId() {
  const ownerEmail = (process.env.WAR_OWNER_EMAIL || "").toLowerCase().trim();
  if (ownerEmail) {
    const owner = await WarUser.findOne({ email: ownerEmail }).select("_id").lean();
    if (owner?._id) return owner._id;
  }
  const fallback = await WarUser.findOne({ role: "owner" }).select("_id").lean();
  return fallback?._id || null;
}

async function logActivity({ owner, action, entityType, entityId, summary }) {
  try {
    await WarActivity.create({
      owner,
      action,
      entityType,
      entityId,
      summary,
    });
  } catch (err) {
    console.error("warCommander activity log failed", err);
  }
}

const ensureMonthlyEvents = async () => {
  const existing = await WarMonthlyEvent.find({}).sort({ updatedAt: -1 }).lean();
  const existingByName = new Map();
  existing.forEach((entry) => {
    if (!existingByName.has(entry.name)) {
      existingByName.set(entry.name, entry);
    }
  });
  const missing = MONTHLY_EVENT_NAMES.filter((name) => !existingByName.has(name));
  if (missing.length) {
    try {
      await WarMonthlyEvent.insertMany(
        missing.map((name) => ({ name, ...MONTHLY_EVENT_DEFAULTS })),
        { ordered: false }
      );
    } catch (error) {
      if (error?.code !== 11000) {
        throw error;
      }
    }
  }
  const updated = await WarMonthlyEvent.find({}).sort({ updatedAt: -1 }).lean();
  const updatedByName = new Map();
  updated.forEach((entry) => {
    if (!updatedByName.has(entry.name)) {
      updatedByName.set(entry.name, entry);
    }
  });
  const defaults = MONTHLY_EVENT_NAMES.map((name) => updatedByName.get(name)).filter(Boolean);
  const extras = [...updatedByName.values()].filter(
    (entry) => !MONTHLY_EVENT_NAMES.includes(entry.name)
  );
  return [...defaults, ...extras];
};

const normalizeMonthlyTime = (value) => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(11, 16);
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return new Date(value).toISOString().slice(11, 16);
  }
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (/^\d{2}:\d{2}:\d{2}$/.test(trimmed)) return trimmed.slice(0, 5);
  if (/^\d{2}:\d{2}$/.test(trimmed)) return trimmed;
  const meridiemMatch = /^(\d{1,2}):(\d{2})\s*(am|pm)$/i.exec(trimmed);
  if (meridiemMatch) {
    let hours = Number(meridiemMatch[1]);
    const minutes = meridiemMatch[2];
    const meridiem = meridiemMatch[3].toLowerCase();
    if (meridiem === "pm" && hours < 12) hours += 12;
    if (meridiem === "am" && hours === 12) hours = 0;
    return `${String(hours).padStart(2, "0")}:${minutes}`;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(11, 16);
  }
  return "";
};

const validateMonthlyEventPayload = (payload) => {
  const month = Number(payload.month);
  const day = Number(payload.day);
  const time = normalizeMonthlyTime(payload.time);
  const endMonth = Number(payload.endMonth ?? payload.month);
  const endDay = Number(payload.endDay ?? payload.day);
  const endTime = normalizeMonthlyTime(payload.endTime ?? payload.time);
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error("Month must be between 1 and 12.");
  }
  if (!Number.isInteger(day) || day < 1 || day > 31) {
    throw new Error("Day must be between 1 and 31.");
  }
  if (!Number.isInteger(endMonth) || endMonth < 1 || endMonth > 12) {
    throw new Error("End month must be between 1 and 12.");
  }
  if (!Number.isInteger(endDay) || endDay < 1 || endDay > 31) {
    throw new Error("End day must be between 1 and 31.");
  }
  let normalizedTime = time;
  if (!/^(?:[01]\\d|2[0-3]):[0-5]\\d$/.test(normalizedTime)) {
    normalizedTime = MONTHLY_EVENT_DEFAULTS.time;
  }
  let normalizedEndTime = endTime;
  if (!/^(?:[01]\\d|2[0-3]):[0-5]\\d$/.test(normalizedEndTime)) {
    normalizedEndTime = normalizedTime;
  }
  const timeZone =
    typeof payload.timeZone === "string" && payload.timeZone.trim()
      ? payload.timeZone.trim()
      : MONTHLY_EVENT_DEFAULTS.timeZone;
  return {
    month,
    day,
    time: normalizedTime,
    endMonth,
    endDay,
    endTime: normalizedEndTime,
    timeZone,
  };
};

async function safeLogActivity(payload) {
  try {
    await logActivity(payload);
  } catch (err) {
    console.error("warCommander activity log failed", err);
  }
}

function deriveEventStatus(startsAt, endsAt) {
  const now = new Date();
  if (now < startsAt) return "scheduled";
  if (now >= startsAt && now <= endsAt) return "active";
  return "completed";
}

function sanitizeTags(input) {
  if (!input) return [];
  if (Array.isArray(input)) return input.map((tag) => (typeof tag === "string" ? tag.trim() : "")).filter(Boolean);
  if (typeof input === "string") {
    return input
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
  }
  return [];
}

function mapCoords(input) {
  if (!input || typeof input !== "object") {
    return undefined;
  }
  const coords = {};
  if (typeof input.x === "number") coords.x = input.x;
  if (typeof input.y === "number") coords.y = input.y;
  return Object.keys(coords).length ? coords : undefined;
}

function normalizeHomeSector(value) {
  if (value === null || value === undefined || value === "") return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return undefined;
  return Math.min(200, Math.max(1, parsed));
}

async function ensureClientKeysForDocuments(docs, Model, owner, prefix) {
  if (!docs || !docs.length) return;
  const pending = [];
  for (const doc of docs) {
    if (!doc || doc.clientKey) continue;
    const key = createClientKey(prefix);
    doc.clientKey = key;
    if (typeof doc.save === "function") {
      pending.push(doc.save());
    } else {
      pending.push(Model.updateOne({ _id: doc._id, owner }, { clientKey: key }));
    }
  }
  if (pending.length) {
    await Promise.all(pending);
  }
}

function mapByClientKey(docs) {
  const map = new Map();
  (docs || []).forEach((doc) => {
    if (doc && doc.clientKey) {
      map.set(doc.clientKey, doc);
    }
  });
  return map;
}

function mapById(docs) {
  const map = new Map();
  (docs || []).forEach((doc) => {
    if (doc && doc._id) {
      map.set(String(doc._id), doc);
    }
  });
  return map;
}

function buildPlanningEvents(buildings, nowMs) {
  return (buildings || [])
    .map((building) => {
      if (!building?.upgradeEndsAt) return null;
      const endAt = new Date(building.upgradeEndsAt);
      if (Number.isNaN(endAt.getTime())) return null;
      const timeRemainingMs = endAt.getTime() - nowMs;
      return {
        eventId: String(building._id),
        baseId: String(building.base),
        buildingId: String(building._id),
        buildingName: building.name || "Unnamed",
        endAt: endAt.toISOString(),
        upgradeLabel: (building.upgradeLabel || "").trim(),
        level: typeof building.level === "number" ? building.level : Number(building.level) || null,
        isReady: timeRemainingMs <= 0,
        timeRemainingMs,
      };
    })
    .filter(Boolean)
    .sort((a, b) => new Date(a.endAt).getTime() - new Date(b.endAt).getTime());
}

function computePlanningWindows(events, radiusMs) {
  if (!events?.length) return [];
  const sorted = events
    .map((event) => ({ event, endMs: new Date(event.endAt).getTime() }))
    .filter((item) => !Number.isNaN(item.endMs))
    .sort((a, b) => a.endMs - b.endMs);
  const windows = [];
  let current = null;
  let lastEndMs = null;

  sorted.forEach(({ event, endMs }) => {
    if (!current || endMs - lastEndMs > radiusMs) {
      current = {
        windowId: `window-${windows.length + 1}`,
        startAt: new Date(endMs).toISOString(),
        endAt: new Date(endMs).toISOString(),
        eventIds: [],
        events: [],
      };
      windows.push(current);
    }
    current.endAt = new Date(endMs).toISOString();
    current.eventIds.push(event.eventId);
    current.events.push(event);
    lastEndMs = endMs;
  });

  return windows.map((window) => {
    const count = window.eventIds.length;
    const state = count >= 3 ? "pileup" : count === 2 ? "overlap" : "clear";
    return { ...window, eventCount: count, state };
  });
}

function summarizePlanning(events, windows, nowMs) {
  const safeEvents = events || [];
  const safeWindows = windows || [];
  const readyCount = safeEvents.filter((event) => event.timeRemainingMs <= 0).length;
  const soonCount = safeEvents.filter(
    (event) => event.timeRemainingMs > 0 && event.timeRemainingMs <= PLANNING_SOON_MS
  ).length;
  const overlapCount = safeWindows.filter((window) => window.state === "overlap" || window.state === "pileup").length;
  const nextFinish =
    safeEvents
      .filter((event) => event.timeRemainingMs > 0)
      .sort((a, b) => a.timeRemainingMs - b.timeRemainingMs)[0] || null;
  return {
    totalEvents: safeEvents.length,
    readyCount,
    soonCount,
    overlapCount,
    nextFinish,
    generatedAt: new Date(nowMs).toISOString(),
  };
}

function cleanDocForExport(doc, extras = {}) {
  if (!doc) return null;
  const { _id, __v, ...rest } = doc;
  return { ...rest, ...extras, mongoId: _id };
}

function normalizeBackupPayload(req) {
  const payload = req.body?.payload || req.body;
  if (!payload || typeof payload !== "object") {
    const error = new Error("Invalid backup payload.");
    error.statusCode = 400;
    throw error;
  }
  if (payload.version !== 1) {
    const error = new Error("Unsupported backup version.");
    error.statusCode = 400;
    throw error;
  }
  if (!payload.data || typeof payload.data !== "object") {
    const error = new Error("Backup data missing.");
    error.statusCode = 400;
    throw error;
  }
  const size = Buffer.byteLength(JSON.stringify(payload), "utf8");
  if (size > MAX_BACKUP_BYTES) {
    const error = new Error("Payload is too large.");
    error.statusCode = 413;
    throw error;
  }
  return payload;
}

async function requireBaseById(id, ownerId) {
  if (!mongoose.isValidObjectId(id)) return null;
  return WarBase.findOne({ _id: id, owner: ownerId });
}

async function requireEventById(id, ownerId) {
  if (!mongoose.isValidObjectId(id)) return null;
  return WarEvent.findOne({ _id: id, owner: ownerId });
}

exports.getBases = async (req, res, next) => {
  try {
    const archivedFlag = req.query.archived === "true";
    const filter = { owner: req.warUser._id, isArchived: archivedFlag };
    const bases = await WarBase.find(filter).sort({ isArchived: 1, name: 1 });
    res.json(bases);
  } catch (err) {
    next(err);
  }
};

exports.createBase = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const { name, server, faction, level, homeSector, tags, notes } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Base name is required." });
    }
    const base = await WarBase.create({
      owner,
      name: name.trim(),
      server: server?.trim(),
      faction: VALID_BASE_FACTIONS.has(faction) ? faction : "Unknown",
      level: typeof level === "number" ? level : 1,
      homeSector: normalizeHomeSector(homeSector),
      coords: mapCoords(req.body.coords),
      tags: sanitizeTags(tags),
      notes: notes?.trim(),
    });

    const warUser = await WarUser.findById(owner).select("mainBase").lean();
    if (!warUser?.mainBase) {
    const warUser = await WarUser.findById(owner).select("mainBase").lean();
    if (!warUser?.mainBase) {
      await WarUser.findByIdAndUpdate(owner, { mainBase: base._id }, { new: false });
    }
    }

    await logActivity({
      owner,
      action: "base.created",
      entityType: "base",
      entityId: base._id,
      summary: `Base "${base.name}" created`,
    });

    res.status(201).json(base);
  } catch (err) {
    next(err);
  }
};

exports.updateBase = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const base = await requireBaseById(req.params.id, owner);
    if (!base) {
      return res.status(404).json({ error: "Base not found." });
    }
    const { name, server, faction, level, homeSector, tags, notes } = req.body;
    if (name && name.trim()) base.name = name.trim();
    if (server) base.server = server?.trim();
    if (faction && VALID_BASE_FACTIONS.has(faction)) {
      base.faction = faction;
    }
    if (typeof level === "number" && level > 0) base.level = level;
    if (homeSector !== undefined) {
      base.homeSector = normalizeHomeSector(homeSector);
    }
    const coords = mapCoords(req.body.coords);
    if (coords) base.coords = coords;
    if (tags) base.tags = sanitizeTags(tags);
    if (notes !== undefined) base.notes = notes?.trim();

    await base.save();

    await logActivity({
      owner,
      action: "base.updated",
      entityType: "base",
      entityId: base._id,
      summary: `Base "${base.name}" updated`,
    });

    res.json(base);
  } catch (err) {
    next(err);
  }
};

exports.archiveBase = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const base = await requireBaseById(req.params.id, owner);
    if (!base) {
      return res.status(404).json({ error: "Base not found." });
    }
    const flag = req.body.isArchived;
    base.isArchived = flag === undefined ? !base.isArchived : Boolean(flag);
    await base.save();

    await logActivity({
      owner,
      action: base.isArchived ? "base.archived" : "base.unarchived",
      entityType: "base",
      entityId: base._id,
      summary: `Base "${base.name}" ${base.isArchived ? "archived" : "unarchived"}`,
    });

    res.json(base);
  } catch (err) {
    next(err);
  }
};

exports.deleteBase = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const base = await WarBase.findOneAndDelete({ _id: req.params.id, owner });
    if (!base) {
      return res.status(404).json({ error: "Base not found." });
    }
    await logActivity({
      owner,
      action: "base.deleted",
      entityType: "base",
      entityId: base._id,
      summary: `Base "${base.name}" deleted`,
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

exports.getBuildings = async (req, res, next) => {
  try {
    const baseId = req.query.baseId;
    const includeArchived = req.query.archived === "true";
    let filter = {};
    if (req.warUser.role === "owner") {
      if (!baseId) {
        return res.status(400).json({ error: "Base ID is required." });
      }
      const base = await requireBaseForWarUser(baseId, req.warUser._id);
      if (!base) {
        return res.status(404).json({ error: "Base not found." });
      }
      filter = { base: baseId };
    } else {
      const ownerId = await resolveOwnerUserId();
      if (!ownerId) {
        return res.json([]);
      }
      const ownerBases = await WarBase.find({ owner: ownerId }).select("_id").lean();
      const ownerBaseIds = ownerBases.map((base) => base._id);
      if (!ownerBaseIds.length) {
        return res.json([]);
      }
      filter = { base: { $in: ownerBaseIds } };
    }
    if (!includeArchived) {
      filter.isArchived = false;
    }
    const buildings = await WarBuilding.find(filter).sort({ name: 1, level: -1 });
    res.json(buildings);
  } catch (err) {
    next(err);
  }
};

exports.createBuilding = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const { baseId, name, level, notes } = req.body;
    if (!baseId) {
      return res.status(400).json({ error: "Base ID is required." });
    }
    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Building name is required." });
    }
    const base = await requireBaseById(baseId, owner);
    if (!base) {
      return res.status(404).json({ error: "Base not found." });
    }
    const parsedLevel = Number(level);
    if (Number.isNaN(parsedLevel) || parsedLevel < 1) {
      return res.status(400).json({ error: "Level must be a number of 1 or higher." });
    }
    const building = await WarBuilding.create({
      base: baseId,
      name: name.trim(),
      level: parsedLevel,
      notes: notes?.trim(),
    });
    await safeLogActivity({
      owner,
      action: "building.created",
      entityType: "building",
      entityId: building._id,
      summary: `Building "${building.name}" created`,
    });
    res.status(201).json(building);
  } catch (err) {
    next(err);
  }
};

exports.updateBuilding = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const building = await requireBuildingForOwner(req.params.id, owner);
    if (!building) {
      return res.status(404).json({ error: "Building not found." });
    }
    const { name, level, notes, isArchived, upgradeLabel, upgradeEndsAt, upgradePriority, upgradeNotes, upgradeStartedAt } =
      req.body;
    if (name !== undefined) {
      if (!name || !name.trim()) {
        return res.status(400).json({ error: "Building name is required." });
      }
      building.name = name.trim();
    }
    if (level !== undefined) {
      const parsedLevel = Number(level);
      if (Number.isNaN(parsedLevel) || parsedLevel < 1) {
        return res.status(400).json({ error: "Level must be a number of 1 or higher." });
      }
      building.level = parsedLevel;
    }
    if (notes !== undefined) {
      building.notes = notes?.trim() || "";
    }
    if (isArchived !== undefined) {
      building.isArchived = Boolean(isArchived);
    }
    if (upgradeLabel !== undefined) {
      building.upgradeLabel = typeof upgradeLabel === "string" ? upgradeLabel.trim() : "";
    }
    if (upgradePriority !== undefined) {
      const normalized = typeof upgradePriority === "string" ? upgradePriority.trim().toLowerCase() : "";
      building.upgradePriority = ["low", "normal", "high"].includes(normalized) ? normalized : "normal";
    }
    if (upgradeNotes !== undefined) {
      building.upgradeNotes = typeof upgradeNotes === "string" ? upgradeNotes.trim().slice(0, 240) : "";
    }
    if (upgradeStartedAt !== undefined) {
      if (upgradeStartedAt === null || upgradeStartedAt === "") {
        building.upgradeStartedAt = null;
      } else {
        const parsed = new Date(upgradeStartedAt);
        if (Number.isNaN(parsed.valueOf())) {
          return res.status(400).json({ error: "Upgrade start time is invalid." });
        }
        building.upgradeStartedAt = parsed;
      }
    }
    if (upgradeEndsAt !== undefined) {
      if (upgradeEndsAt === null || upgradeEndsAt === "") {
        building.upgradeEndsAt = null;
      } else {
        const parsed = new Date(upgradeEndsAt);
        if (Number.isNaN(parsed.valueOf())) {
          return res.status(400).json({ error: "Upgrade end time is invalid." });
        }
        building.upgradeEndsAt = parsed;
      }
    }
      await building.save();
      if (upgradeLabel !== undefined || upgradeEndsAt !== undefined || upgradeStartedAt !== undefined) {
        const reminderUpdate = {
          upgradeLabel: building.upgradeLabel,
          upgradeEndsAt: building.upgradeEndsAt,
          upgradeStartedAt: building.upgradeStartedAt,
        };
        if (upgradeEndsAt !== undefined) {
          reminderUpdate.reminderSentAt = null;
          reminderUpdate.reminderClaimedAt = null;
          reminderUpdate.reminderAttempts = 0;
          reminderUpdate.reminderLastError = null;
        }
        await WarUserBuildingState.updateOne(
          {
            warUser: owner,
            base: building.base,
            building: building._id,
            reminderEnabled: true,
          },
          { $set: reminderUpdate }
        );
      }
    await safeLogActivity({
      owner,
      action: "building.updated",
      entityType: "building",
      entityId: building._id,
      summary: `Building "${building.name}" updated`,
    });
    res.json(building);
  } catch (err) {
    next(err);
  }
};

exports.deleteBuilding = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const building = await requireBuildingForOwner(req.params.id, owner);
    if (!building) {
      return res.status(404).json({ error: "Building not found." });
    }
    await WarBuilding.deleteOne({ _id: building._id });
    await safeLogActivity({
      owner,
      action: "building.deleted",
      entityType: "building",
      entityId: building._id,
      summary: `Building "${building.name}" deleted`,
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

async function requireSnapshotById(id, owner) {
  if (!mongoose.isValidObjectId(id)) return null;
  return WarSnapshot.findOne({ _id: id, owner });
}

async function requireBuildingForOwner(id, owner) {
  if (!mongoose.isValidObjectId(id)) return null;
  const building = await WarBuilding.findById(id);
  if (!building) return null;
  const base = await requireBaseById(building.base, owner);
  if (!base) return null;
  return building;
}

async function requireBaseForWarUser(baseId, warUserId) {
  if (!mongoose.isValidObjectId(baseId)) return null;
  return WarBase.findOne({ _id: baseId, owner: warUserId });
}

async function requireBuildingForBase(baseId, buildingId, warUser) {
  if (!mongoose.isValidObjectId(buildingId)) return null;
  const building = await WarBuilding.findById(buildingId);
  if (!building) return null;
  const base = await requireBaseForWarUser(baseId, warUser._id);
  if (!base) return null;
  if (warUser?.role === "owner") {
    if (String(building.base) !== String(baseId)) return null;
    return building;
  }
  const ownerId = await resolveOwnerUserId();
  if (!ownerId) return null;
  const ownerBase = await WarBase.findOne({ _id: building.base, owner: ownerId }).select("_id").lean();
  if (!ownerBase) return null;
  return building;
}

exports.getAcademyUnitTemplates = async (req, res, next) => {
  try {
    const ownerId = await resolveOwnerUserId();
    if (!ownerId) {
      return res.json([]);
    }

    if (String(req.warUser._id) === String(ownerId)) {
      const existingCount = await WarUnitTemplate.countDocuments({
        createdBy: ownerId,
        scopeKey: ACADEMY_SCOPE,
        archived: false,
      });
      if (existingCount === 0) {
        await WarUnitTemplate.insertMany(
          DEFAULT_ACADEMY_UNITS.map((unit) => ({
            ...unit,
            createdBy: ownerId,
            scopeKey: ACADEMY_SCOPE,
          }))
        );
      }
    }

    const templates = await WarUnitTemplate.find({
      createdBy: ownerId,
      scopeKey: ACADEMY_SCOPE,
      archived: false,
    })
      .sort({ order: 1, name: 1 })
      .lean();

    res.json(templates);
  } catch (err) {
    next(err);
  }
};

exports.getAcademyUnitStates = async (req, res, next) => {
  try {
    const baseId = req.params.baseId;
    if (!mongoose.isValidObjectId(baseId)) {
      return res.status(400).json({ error: "Invalid base identifier." });
    }
    const base = await requireBaseForWarUser(baseId, req.warUser._id);
    if (!base) {
      return res.status(404).json({ error: "Base not found." });
    }
    const states = await WarUnitState.find({ base: baseId }).lean();
    res.json(states);
  } catch (err) {
    next(err);
  }
};

exports.upsertAcademyUnitState = async (req, res, next) => {
  try {
    const baseId = req.params.baseId;
    const unitTemplateId = req.params.unitTemplateId;
    if (!mongoose.isValidObjectId(baseId) || !mongoose.isValidObjectId(unitTemplateId)) {
      return res.status(400).json({ error: "Invalid base or unit identifier." });
    }

    const base = await requireBaseForWarUser(baseId, req.warUser._id);
    if (!base) {
      return res.status(404).json({ error: "Base not found." });
    }

    const ownerId = await resolveOwnerUserId();
    if (!ownerId) {
      return res.status(404).json({ error: "Owner templates not available." });
    }

    const template = await WarUnitTemplate.findOne({
      _id: unitTemplateId,
      createdBy: ownerId,
      scopeKey: ACADEMY_SCOPE,
      archived: false,
    }).lean();
    if (!template) {
      return res.status(404).json({ error: "Unit template not found." });
    }

    const update = {};
    if (req.body.level !== undefined) {
      const level = Number(req.body.level);
      if (!Number.isFinite(level) || level < 0) {
        return res.status(400).json({ error: "Level must be 0 or higher." });
      }
      update.level = level;
    }
    if (req.body.upgradeLabel !== undefined) {
      update.upgradeLabel = typeof req.body.upgradeLabel === "string" ? req.body.upgradeLabel.trim() : "";
    }
    if (req.body.upgradeEndTime !== undefined) {
      if (req.body.upgradeEndTime === null || req.body.upgradeEndTime === "") {
        update.upgradeEndTime = null;
      } else {
        const parsed = new Date(req.body.upgradeEndTime);
        if (Number.isNaN(parsed.valueOf())) {
          return res.status(400).json({ error: "Upgrade end time is invalid." });
        }
        update.upgradeEndTime = parsed;
      }
    }
    if (req.body.reminder !== undefined) {
      update.reminder = Boolean(req.body.reminder);
    }

    const state = await WarUnitState.findOneAndUpdate(
      { base: baseId, unitTemplate: unitTemplateId },
      { $set: update },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    res.json(state);
  } catch (err) {
    next(err);
  }
};

function buildBaseState(base) {
  if (!base) return {};
  return {
    name: base.name,
    server: base.server,
    faction: base.faction,
    level: base.level,
    coords: base.coords,
    tags: base.tags || [],
    notes: base.notes,
    homeSector: base.homeSector,
    isArchived: base.isArchived,
  };
}

exports.listSnapshots = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const limit = Math.min(100, Math.max(5, parseInt(req.query.limit, 10) || 50));
    const baseId = req.params.id;
    if (!mongoose.isValidObjectId(baseId)) {
      return res.status(400).json({ error: "Invalid base identifier." });
    }
    const snapshots = await WarSnapshot.find({ owner, base: baseId })
      .sort({ capturedAt: -1 })
      .limit(limit)
      .lean();
    res.json(snapshots);
  } catch (err) {
    next(err);
  }
};

exports.createSnapshot = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const base = await requireBaseById(req.params.id, owner);
    if (!base) return res.status(404).json({ error: "Base not found." });
    const { label, extra } = req.body;
    const snapshot = await WarSnapshot.create({
      owner,
      base: base._id,
      label: label?.trim().slice(0, 80) || undefined,
      baseState: buildBaseState(base),
      extra: extra || undefined,
    });
    await logActivity({
      owner,
      action: "base.snapshot.created",
      entityType: "base",
      entityId: base._id,
      summary: `Snapshot saved for ${base.name}${snapshot.label ? " - " + snapshot.label : ""}`,
    });
    res.status(201).json(snapshot);
  } catch (err) {
    next(err);
  }
};

exports.getSnapshot = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const snapshot = await requireSnapshotById(req.params.snapshotId, owner);
    if (!snapshot) return res.status(404).json({ error: "Snapshot not found." });
    res.json(snapshot);
  } catch (err) {
    next(err);
  }
};

exports.restoreSnapshot = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const snapshot = await requireSnapshotById(req.params.snapshotId, owner);
    if (!snapshot) return res.status(404).json({ error: "Snapshot not found." });
    const base = await requireBaseById(snapshot.base, owner);
    if (!base) return res.status(404).json({ error: "Linked base not found." });
    const state = snapshot.baseState || {};
    if ("name" in state) base.name = state.name;
    if ("server" in state) base.server = state.server;
    if ("faction" in state) base.faction = state.faction;
    if ("level" in state) base.level = state.level;
    if ("homeSector" in state) base.homeSector = state.homeSector;
    if ("coords" in state) base.coords = state.coords;
    if ("tags" in state) base.tags = state.tags;
    if ("notes" in state) base.notes = state.notes;
    if ("isArchived" in state) base.isArchived = state.isArchived;
    await base.save();
    await logActivity({
      owner,
      action: "base.snapshot.restored",
      entityType: "base",
      entityId: base._id,
      summary: `Restored ${base.name} from snapshot ${snapshot.label || snapshot.capturedAt}`,
    });
    res.json({ success: true, base });
  } catch (err) {
    next(err);
  }
};

exports.compareSnapshots = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const baseId = req.params.id;
    const { s1, s2 } = req.query;
    if (!mongoose.isValidObjectId(baseId) || !mongoose.isValidObjectId(s1) || !mongoose.isValidObjectId(s2)) {
      return res.status(400).json({ error: "Invalid identifiers provided." });
    }
    const [snapA, snapB] = await Promise.all([
      WarSnapshot.findOne({ _id: s1, owner, base: baseId }).lean(),
      WarSnapshot.findOne({ _id: s2, owner, base: baseId }).lean(),
    ]);
    if (!snapA || !snapB) {
      return res.status(404).json({ error: "Snapshots not found." });
    }
    const trackedFields = ["name", "server", "faction", "level", "coords", "tags", "notes", "isArchived"];
    const changes = [];
    const stateA = snapA.baseState || {};
    const stateB = snapB.baseState || {};
    for (const field of trackedFields) {
      if (field === "coords") {
        const from = stateA.coords || {};
        const to = stateB.coords || {};
        if (from.x !== to.x || from.y !== to.y) {
          changes.push({ field, from, to });
        }
        continue;
      }
      if (field === "tags") {
        const fromSet = new Set(stateA.tags || []);
        const toSet = new Set(stateB.tags || []);
        const added = [...toSet].filter((item) => !fromSet.has(item));
        const removed = [...fromSet].filter((item) => !toSet.has(item));
        if (added.length || removed.length) {
          changes.push({ field, added, removed });
        }
        continue;
      }
      const fromVal = stateA[field];
      const toVal = stateB[field];
      if (fromVal !== toVal) {
        changes.push({ field, from: fromVal, to: toVal });
      }
    }
    res.json({ changes });
  } catch (err) {
    next(err);
  }
};

exports.getEvents = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    await ensureRecurringEvents(owner);
    const filter = { owner };
    if (req.query.status) {
      const statuses = req.query.status
        .split(",")
        .map((value) => value.trim())
        .filter((value) => VALID_EVENT_STATUSES.has(value));
      if (statuses.length) {
        filter.status = { $in: statuses };
      }
    }
    if (req.query.baseId) {
      const baseId = parseId(req.query.baseId);
      if (baseId) filter.base = baseId;
    }
    const events = await WarEvent.find(filter)
      .sort({ startsAt: 1 })
      .lean();
    res.json(events);
  } catch (err) {
    next(err);
  }
};

async function hydrateBaseRef(value, owner) {
  if (value === null) return null;
  if (!value && value !== "") return undefined;
  const candidate = typeof value === "object" && "id" in value ? value.id : value;
  const baseId = parseId(candidate);
  if (!baseId) return undefined;
  const base = await WarBase.findOne({ _id: baseId, owner }).select("_id");
  return base ? base._id : undefined;
}

exports.createEvent = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const { title, type, reminderMinutes, priority, metadata } = req.body;
    const startsAt = req.body.startsAt ? new Date(req.body.startsAt) : null;
    const endsAt = req.body.endsAt ? new Date(req.body.endsAt) : null;
    if (!title || !title.trim()) return res.status(400).json({ error: "Event title is required." });
    if (!startsAt || Number.isNaN(startsAt.getTime()) || !endsAt || Number.isNaN(endsAt.getTime())) {
      return res.status(400).json({ error: "Valid start and end dates are required." });
    }
    if (endsAt <= startsAt) {
      return res.status(400).json({ error: "Event end time must be after the start time." });
    }
    const baseRef = await hydrateBaseRef(req.body.base ?? req.body.baseId, owner);
    const normalizedType = VALID_EVENT_TYPES.has(type) ? type : "other";
    const normalizedPriority = VALID_EVENT_PRIORITIES.has(priority) ? priority : "normal";
    const event = await WarEvent.create({
      owner,
      title: title.trim(),
      type: normalizedType,
      startsAt,
      endsAt,
      reminderMinutes: typeof reminderMinutes === "number" ? reminderMinutes : 30,
      priority: normalizedPriority,
      metadata: metadata || undefined,
      base: baseRef,
      status: deriveEventStatus(startsAt, endsAt),
    });

    await logActivity({
      owner,
      action: "event.created",
      entityType: "event",
      entityId: event._id,
      summary: `Event "${event.title}" created`,
    });

    res.status(201).json(event);
  } catch (err) {
    next(err);
  }
};

exports.updateEvent = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const event = await requireEventById(req.params.id, owner);
    if (!event) return res.status(404).json({ error: "Event not found." });

    const { title, type, reminderMinutes, priority, metadata } = req.body;
    const startsAt = req.body.startsAt ? new Date(req.body.startsAt) : event.startsAt;
    const endsAt = req.body.endsAt ? new Date(req.body.endsAt) : event.endsAt;
    if (startsAt && endsAt && endsAt <= startsAt) {
      return res.status(400).json({ error: "Event end time must come after start time." });
    }
    if (title && title.trim()) event.title = title.trim();
    if (type && VALID_EVENT_TYPES.has(type)) event.type = type;
    if (priority && VALID_EVENT_PRIORITIES.has(priority)) event.priority = priority;
    if (typeof reminderMinutes === "number") event.reminderMinutes = reminderMinutes;
    if (metadata !== undefined) event.metadata = metadata;
    const baseRef = await hydrateBaseRef(req.body.base ?? req.body.baseId, owner);
    if (baseRef === null) {
      event.base = undefined;
    } else if (baseRef) {
      event.base = baseRef;
    }
    event.startsAt = startsAt;
    event.endsAt = endsAt;
    event.status = deriveEventStatus(startsAt, endsAt);

    await event.save();

    await logActivity({
      owner,
      action: "event.updated",
      entityType: "event",
      entityId: event._id,
      summary: `Event "${event.title}" refreshed`,
    });

    res.json(event);
  } catch (err) {
    next(err);
  }
};

exports.setEventStatus = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const event = await requireEventById(req.params.id, owner);
    if (!event) return res.status(404).json({ error: "Event not found." });
    const { status } = req.body;
    if (!status || !VALID_EVENT_STATUSES.has(status)) {
      return res.status(400).json({ error: "Invalid status value." });
    }
    event.status = status;

    await event.save();

    await logActivity({
      owner,
      action: "event.status",
      entityType: "event",
      entityId: event._id,
      summary: `Event "${event.title}" marked ${status}`,
    });

    res.json(event);
  } catch (err) {
    next(err);
  }
};

exports.deleteEvent = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const event = await WarEvent.findOneAndDelete({ _id: req.params.id, owner });
    if (!event) return res.status(404).json({ error: "Event not found." });
    await logActivity({
      owner,
      action: "event.deleted",
      entityType: "event",
      entityId: event._id,
      summary: `Event "${event.title}" deleted`,
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

exports.getMonthlyEvents = async (req, res, next) => {
  try {
    const entries = await ensureMonthlyEvents();
    res.json(entries);
  } catch (err) {
    next(err);
  }
};

exports.updateMonthlyEvents = async (req, res, next) => {
  try {
    const payload = Array.isArray(req.body?.events) ? req.body.events : [];
    if (!payload.length) {
      return res.status(400).json({ error: "Monthly events payload is required." });
    }
    await ensureMonthlyEvents();
    for (const entry of payload) {
      const name = String(entry?.name || "").trim();
      if (!name) {
        return res.status(400).json({ error: "Monthly event name is required." });
      }
      let normalized = null;
      try {
        normalized = validateMonthlyEventPayload(entry);
      } catch (error) {
        return res.status(400).json({ error: error.message });
      }
      const { month, day, time, endMonth, endDay, endTime, timeZone } = normalized;
      await WarMonthlyEvent.updateOne(
        { name },
        { $set: { name, month, day, time, endMonth, endDay, endTime, timeZone } },
        { upsert: true }
      );
    }
    const updated = await ensureMonthlyEvents();
    res.json(updated);
  } catch (err) {
    next(err);
  }
};

exports.getActiveEvents = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    await ensureRecurringEvents(owner);
    const now = new Date();
    const recentThreshold = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
    const active = await WarEvent.find({
      owner,
      $or: [
        { status: "active" },
        { endsAt: { $gte: recentThreshold, $lte: now } },
      ],
    }).sort({ endsAt: 1 });
    const upcoming = await WarEvent.findOne({ owner, status: "scheduled" }).sort({ startsAt: 1 });
    res.json({
      active,
      next: upcoming || null,
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
};

exports.getPlanningSummary = async (req, res, next) => {
  try {
    const bases = await WarBase.find({ owner: req.warUser._id, isArchived: false })
      .select("_id name")
      .lean();
    if (!bases.length) {
      return res.json({
        generatedAt: new Date().toISOString(),
        radiusMs: PLANNING_RADIUS_MS,
        soonThresholdMs: PLANNING_SOON_MS,
        bases: [],
      });
    }
    const baseIds = bases.map((base) => base._id);
    const buildings = await WarBuilding.find({
      base: { $in: baseIds },
      isArchived: false,
      upgradeEndsAt: { $ne: null },
    })
      .select("base name level upgradeLabel upgradeEndsAt")
      .lean();
    const buildingsByBase = new Map();
    buildings.forEach((building) => {
      const baseId = String(building.base);
      if (!buildingsByBase.has(baseId)) {
        buildingsByBase.set(baseId, []);
      }
      buildingsByBase.get(baseId).push(building);
    });

    const nowMs = Date.now();
    const planningBases = bases.map((base) => {
      const buildingList = buildingsByBase.get(String(base._id)) || [];
      const events = buildPlanningEvents(buildingList, nowMs);
      const windows = computePlanningWindows(events, PLANNING_RADIUS_MS);
      const summary = summarizePlanning(events, windows, nowMs);
      return {
        baseId: String(base._id),
        baseName: base.name,
        events,
        windows,
        summary,
      };
    });

    res.json({
      generatedAt: new Date().toISOString(),
      radiusMs: PLANNING_RADIUS_MS,
      soonThresholdMs: PLANNING_SOON_MS,
      bases: planningBases,
    });
  } catch (err) {
    next(err);
  }
};

exports.getUserBuildingStates = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const baseId = req.params.baseId;
    const base = await requireBaseForWarUser(baseId, owner);
    if (!base) {
      return res.status(404).json({ error: "Base not found." });
    }
    const states = await WarUserBuildingState.find({ warUser: owner, base: base._id }).lean();
    res.json(states);
  } catch (err) {
    next(err);
  }
};

  exports.upsertUserBuildingState = async (req, res, next) => {
    try {
      const owner = req.warUser._id;
    const baseId = req.params.baseId;
    const buildingId = req.params.buildingId;
    const building = await requireBuildingForBase(baseId, buildingId, req.warUser);
    if (!building) {
      return res.status(404).json({ error: "Building not found." });
    }

    const update = {};
    let hasUpdates = false;

    if ("level" in req.body) {
      const level = req.body.level;
      if (level === null) {
        update.level = null;
        hasUpdates = true;
      } else {
        const parsedLevel = Number(level);
        if (Number.isNaN(parsedLevel) || parsedLevel < 1) {
          return res.status(400).json({ error: "Level must be a number of 1 or higher." });
        }
        update.level = parsedLevel;
        hasUpdates = true;
      }
    }

    if ("upgradeLabel" in req.body) {
      update.upgradeLabel = typeof req.body.upgradeLabel === "string" ? req.body.upgradeLabel.trim() : "";
      hasUpdates = true;
    }

      if ("upgradeEndsAt" in req.body) {
        if (req.body.upgradeEndsAt === null || req.body.upgradeEndsAt === "") {
          update.upgradeEndsAt = null;
        } else {
          const parsed = new Date(req.body.upgradeEndsAt);
          if (Number.isNaN(parsed.valueOf())) {
            return res.status(400).json({ error: "Upgrade end time is invalid." });
          }
          update.upgradeEndsAt = parsed;
        }
        update.reminderSentAt = null;
        update.reminderClaimedAt = null;
        update.reminderAttempts = 0;
        update.reminderLastError = null;
        hasUpdates = true;
      }

    if ("upgradeStartedAt" in req.body) {
      if (req.body.upgradeStartedAt === null || req.body.upgradeStartedAt === "") {
        update.upgradeStartedAt = null;
      } else {
        const parsed = new Date(req.body.upgradeStartedAt);
        if (Number.isNaN(parsed.valueOf())) {
          return res.status(400).json({ error: "Upgrade start time is invalid." });
        }
        update.upgradeStartedAt = parsed;
      }
      hasUpdates = true;
    }

    if ("upgradePriority" in req.body) {
      const priority = typeof req.body.upgradePriority === "string" ? req.body.upgradePriority.trim() : "";
      update.upgradePriority = VALID_UPGRADE_PRIORITIES.has(priority) ? priority : "normal";
      hasUpdates = true;
    }

      if ("upgradeNotes" in req.body) {
        update.upgradeNotes = typeof req.body.upgradeNotes === "string" ? req.body.upgradeNotes.trim().slice(0, 240) : "";
        hasUpdates = true;
      }

      if ("reminderEnabled" in req.body) {
        update.reminderEnabled = Boolean(req.body.reminderEnabled);
        if (!update.reminderEnabled) {
          update.reminderClaimedAt = null;
          update.reminderSentAt = null;
          update.reminderAttempts = 0;
          update.reminderLastError = null;
        }
        hasUpdates = true;
      }

    if (!hasUpdates) {
      return res.status(400).json({ error: "No fields provided to update." });
    }

    const updated = await WarUserBuildingState.findOneAndUpdate(
      { warUser: owner, base: baseId, building: buildingId },
      { $set: update },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    res.json(updated);
  } catch (err) {
    next(err);
  }
};

exports.clearUserBuildingTimer = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const baseId = req.params.baseId;
    const buildingId = req.params.buildingId;
    const building = await requireBuildingForBase(baseId, buildingId, req.warUser);
    if (!building) {
      return res.status(404).json({ error: "Building not found." });
    }
      const updated = await WarUserBuildingState.findOneAndUpdate(
        { warUser: owner, base: baseId, building: buildingId },
        {
          $set: {
            upgradeLabel: "",
            upgradeEndsAt: null,
            upgradeStartedAt: null,
            upgradePriority: "normal",
            upgradeNotes: "",
            reminderClaimedAt: null,
            reminderSentAt: null,
            reminderAttempts: 0,
            reminderLastError: null,
          },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
    res.json(updated);
  } catch (err) {
    next(err);
  }
};

exports.getNotes = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const filter = { owner };
    if (req.query.scope && VALID_NOTE_SCOPES.has(req.query.scope)) {
      filter.scope = req.query.scope;
    }
    if (req.query.baseId) {
      const baseId = parseId(req.query.baseId);
      if (baseId) filter.base = baseId;
    }
    if (req.query.eventId) {
      const eventId = parseId(req.query.eventId);
      if (eventId) filter.event = eventId;
    }
    const notes = await WarNote.find(filter).sort({ pinned: -1, createdAt: -1 });
    res.json(notes);
  } catch (err) {
    next(err);
  }
};

exports.createNote = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const { text, scope } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ error: "Note text is required." });
    }
    const normalizedScope = VALID_NOTE_SCOPES.has(scope) ? scope : "global";
    const baseId = normalizedScope === "base" ? parseId(req.body.base) : null;
    const eventId = normalizedScope === "event" ? parseId(req.body.event) : null;

    const note = await WarNote.create({
      owner,
      text: text.trim(),
      scope: normalizedScope,
      base: baseId,
      event: eventId,
    });

    await logActivity({
      owner,
      action: "note.created",
      entityType: "note",
      entityId: note._id,
      summary: `Note created (${normalizedScope})`,
    });

    res.status(201).json(note);
  } catch (err) {
    next(err);
  }
};

exports.deleteNote = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const note = await WarNote.findOneAndDelete({ _id: req.params.id, owner });
    if (!note) return res.status(404).json({ error: "Note not found." });
    await logActivity({
      owner,
      action: "note.deleted",
      entityType: "note",
      entityId: note._id,
      summary: "Note removed",
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

exports.pinNote = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const note = await requireWarNoteById(req.params.id, owner);
    if (!note) return res.status(404).json({ error: "Note not found." });
    let pinned;
    if (req.body.pinned === undefined) {
      pinned = !note.pinned;
    } else {
      pinned = Boolean(req.body.pinned);
    }
    note.pinned = pinned;
    await note.save();

    await logActivity({
      owner,
      action: "note.pinned",
      entityType: "note",
      entityId: note._id,
      summary: pinned ? "Note pinned" : "Note unpinned",
    });

    res.json(note);
  } catch (err) {
    next(err);
  }
};

async function requireWarNoteById(id, owner) {
  if (!mongoose.isValidObjectId(id)) return null;
  return WarNote.findOne({ _id: id, owner });
}

const MAX_RECURRING_LOOP = 500;

function toDateTime(value, timeZone) {
  if (!value) return null;
  let dt;
  if (value instanceof Date) {
    dt = DateTime.fromJSDate(value);
  } else if (typeof value === "number") {
    dt = DateTime.fromMillis(value);
  } else {
    dt = DateTime.fromISO(String(value));
  }
  if (!dt.isValid) {
    const fallback = new Date(value);
    if (Number.isNaN(fallback.getTime())) return null;
    dt = DateTime.fromJSDate(fallback);
  }
  return dt.setZone(timeZone);
}

async function requireRecurringById(id, owner) {
  if (!mongoose.isValidObjectId(id)) return null;
  return WarRecurring.findOne({ _id: id, owner });
}

async function ensureRecurringEvents(owner) {
  const recurrences = await WarRecurring.find({
    owner,
    isArchived: false,
    isPaused: false,
  });
  const now = new Date();
  for (const recurring of recurrences) {
    const leadDays = recurring.generation?.leadDays || 14;
    const throughDate = new Date(Date.now() + leadDays * 86400000);
    await generateRecurringInstances(recurring, owner, { throughDate });
  }
}

async function generateRecurringInstances(recurringDoc, ownerId, options = {}) {
  if (!recurringDoc) return { created: 0, through: null };
  const tz = recurringDoc.timezone || "America/Detroit";
  const now = DateTime.now().setZone(tz);
  const windowStart =
    recurringDoc.window?.startDate
      ? toDateTime(recurringDoc.window.startDate, tz)
      : now;
  const baselineStart = DateTime.max(windowStart, now);
  const lastGenerated = recurringDoc.generation?.lastGeneratedThrough
    ? toDateTime(recurringDoc.generation.lastGeneratedThrough, tz)
    : null;
  const nextStart = lastGenerated ? lastGenerated.plus({ minutes: 1 }) : baselineStart;
  const fromDateOption = options.fromDate ? toDateTime(options.fromDate, tz) : nextStart;
  const generationStart = DateTime.max(nextStart, fromDateOption);
  const leadDays = recurringDoc.generation?.leadDays || 14;
  const targetThrough =
    options.throughDate ? toDateTime(options.throughDate, tz) : now.plus({ days: leadDays });
  const windowEnd = recurringDoc.window?.endDate ? toDateTime(recurringDoc.window.endDate, tz) : null;
  const throughDate = windowEnd ? DateTime.min(targetThrough, windowEnd) : targetThrough;
  if (!throughDate || throughDate <= generationStart) {
    if (!recurringDoc.generation) recurringDoc.generation = {};
    recurringDoc.generation.lastGeneratedThrough = throughDate ? throughDate.toJSDate() : null;
    await recurringDoc.save();
    return { created: 0, through: throughDate?.toJSDate() || null };
  }

  const schedule = recurringDoc.schedule || {};
  const hour = Number.isInteger(schedule.hour) ? schedule.hour : 0;
  const minute = Number.isInteger(schedule.minute) ? schedule.minute : 0;
  const interval = Math.max(1, Math.min(30, schedule.interval || 1));
  const freq = schedule.freq || "daily";
  const baseRef = recurringDoc.window?.startDate
    ? toDateTime(recurringDoc.window.startDate, tz).startOf("day")
    : generationStart.startOf("day");
  const weekdayTargets =
    Array.isArray(schedule.byWeekday) && schedule.byWeekday.length
      ? schedule.byWeekday
      : [baseRef.weekday % 7];
  const monthdayTargets =
    Array.isArray(schedule.byMonthday) && schedule.byMonthday.length
      ? schedule.byMonthday
      : [baseRef.day];

  const occurrences = [];
  let cursor = generationStart.startOf("day");
  let iterations = 0;
  while (cursor <= throughDate && iterations++ < MAX_RECURRING_LOOP) {
    const candidate = cursor.set({ hour, minute, second: 0, millisecond: 0 });
    let matches = false;
    const dayOffset = Math.floor(cursor.diff(baseRef, "days").days) || 0;
    if (freq === "daily") {
      matches = dayOffset % interval === 0;
    } else if (freq === "weekly") {
      const weekOffset = Math.floor(cursor.diff(baseRef, "weeks").weeks) || 0;
      const weekdayIndex = cursor.weekday % 7;
      matches = weekOffset % interval === 0 && weekdayTargets.includes(weekdayIndex);
    } else if (freq === "monthly") {
      const monthOffset = Math.floor(cursor.diff(baseRef, "months").months) || 0;
      matches = monthOffset % interval === 0 && monthdayTargets.includes(cursor.day);
    }
    if (matches && candidate >= generationStart && candidate <= throughDate) {
      occurrences.push(candidate);
    }
    cursor = cursor.plus({ days: 1 });
  }

  const existingKeys = new Set(
    await WarEvent.distinct("recurringKey", {
      owner: ownerId,
      recurring: recurringDoc._id,
      startsAt: { $gte: generationStart.toJSDate(), $lte: throughDate.toJSDate() },
    })
  );

  const eventsToCreate = [];
  for (const occurrence of occurrences) {
    const recurringKey = `${recurringDoc._id}:${occurrence.toUTC().toISO()}`;
    if (existingKeys.has(recurringKey)) continue;
    const endsAt = occurrence.plus({ minutes: recurringDoc.durationMinutes || 0 });
    eventsToCreate.push({
      owner: ownerId,
      recurring: recurringDoc._id,
      recurringKey,
      title: recurringDoc.title,
      type: recurringDoc.type,
      base: recurringDoc.base,
      startsAt: occurrence.toJSDate(),
      endsAt: endsAt.toJSDate(),
      status: deriveEventStatus(occurrence.toJSDate(), endsAt.toJSDate()),
      reminderMinutes: recurringDoc.reminderMinutes,
      priority: recurringDoc.priority,
      metadata: recurringDoc.metadata,
    });
  }

  if (eventsToCreate.length) {
    await WarEvent.insertMany(eventsToCreate);
  }

  if (!recurringDoc.generation) recurringDoc.generation = {};
  recurringDoc.generation.lastGeneratedThrough = throughDate.toJSDate();
  await recurringDoc.save();
  return { created: eventsToCreate.length, through: throughDate.toJSDate() };
}

function parseNumberInput(value, fallback = 0, min = -Infinity, max = Infinity) {
  const parsed = Number(value);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function parseArrayNumbers(value, min, max) {
  if (!value && value !== 0) return [];
  const raw = Array.isArray(value)
    ? value
    : String(value)
        .split(",")
        .map((item) => item.trim());
  const numbers = [];
  raw.forEach((item) => {
    const num = Number(item);
    if (Number.isNaN(num)) return;
    const safe = Math.floor(Math.min(max, Math.max(min, num)));
    if (!numbers.includes(safe)) {
      numbers.push(safe);
    }
  });
  return numbers;
}

async function resolveBaseReference(baseId, owner) {
  if (!baseId) return null;
  const candidate = parseId(baseId);
  if (!candidate) return null;
  const base = await requireBaseById(candidate, owner);
  return base ? base._id : null;
}

function buildSchedulePayload(body) {
  const freq = ["daily", "weekly", "monthly"].includes(body.freq) ? body.freq : "daily";
  const interval = parseNumberInput(body.interval, 1, 1, 30);
  const hour = parseNumberInput(body.hour, 0, 0, 23);
  const minute = parseNumberInput(body.minute, 0, 0, 59);
  const byWeekday = parseArrayNumbers(body.byWeekday, 0, 6);
  const byMonthday = parseArrayNumbers(body.byMonthday, 1, 31);
  return { freq, interval, hour, minute, byWeekday, byMonthday };
}

function buildWindowPayload(body) {
  const window = {};
  if (body.startDate) {
    const start = new Date(body.startDate);
    if (!Number.isNaN(start.getTime())) window.startDate = start;
  }
  if (body.endDate) {
    const end = new Date(body.endDate);
    if (!Number.isNaN(end.getTime())) window.endDate = end;
  }
  if (window.startDate && window.endDate && window.endDate <= window.startDate) {
    delete window.endDate;
  }
  return window;
}

function buildGenerationPayload(body) {
  const leadDays = parseNumberInput(body.leadDays, 14, 1, 90);
  return { leadDays };
}


exports.getActivity = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));
    const activity = await WarActivity.find({ owner })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    res.json(activity);
  } catch (err) {
    next(err);
  }
};

exports.getRecurring = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const archivedFlag = req.query.archived === "true";
    const pausedFlag = req.query.paused === "true";
    const filter = { owner };
    if (req.query.active === "true") {
      filter.isPaused = false;
      filter.isArchived = false;
    }
    if (req.query.archived) {
      filter.isArchived = archivedFlag;
    }
    if (req.query.paused) {
      filter.isPaused = pausedFlag;
    }
    const recurrences = await WarRecurring.find(filter).sort({ updatedAt: -1 });
    res.json(recurrences);
  } catch (err) {
    next(err);
  }
};

exports.createRecurring = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const { title, type, durationMinutes, timezone, reminderMinutes, priority, metadata } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ error: "Recurring title is required." });
    }
    const duration = parseNumberInput(durationMinutes, 0);
    if (duration < 1 || duration > 10080) {
      return res.status(400).json({ error: "Duration must be between 1 and 10080 minutes." });
    }
    const schedule = buildSchedulePayload(req.body);
    if (schedule.freq === "weekly" && !schedule.byWeekday.length) {
      return res.status(400).json({ error: "Select at least one weekday." });
    }
    if (schedule.freq === "monthly" && !schedule.byMonthday.length) {
      return res.status(400).json({ error: "Select at least one month day." });
    }
    const baseRef = await resolveBaseReference(req.body.base, owner);
    if (req.body.base && !baseRef) {
      return res.status(400).json({ error: "Invalid base reference." });
    }
    const payload = {
      owner,
      title: title.trim(),
      type: VALID_EVENT_TYPES.has(type) ? type : "other",
      durationMinutes: duration,
      timezone: timezone?.trim() || "America/Detroit",
      schedule,
      window: buildWindowPayload(req.body),
      generation: buildGenerationPayload(req.body),
      reminderMinutes: parseNumberInput(reminderMinutes, 30, 0),
      priority: VALID_EVENT_PRIORITIES.has(priority) ? priority : "normal",
      metadata,
    };
    if (baseRef) payload.base = baseRef;
    const recurring = await WarRecurring.create(payload);
    await logActivity({
      owner,
      action: "recurring.created",
      entityType: "recurring",
      entityId: recurring._id,
      summary: `Recurring rule "${recurring.title}" created`,
    });
    res.status(201).json(recurring);
  } catch (err) {
    next(err);
  }
};

exports.updateRecurring = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const recurring = await requireRecurringById(req.params.id, owner);
    if (!recurring) return res.status(404).json({ error: "Recurring rule not found." });
    if (req.body.title && req.body.title.trim()) {
      recurring.title = req.body.title.trim();
    }
    if (req.body.type && VALID_EVENT_TYPES.has(req.body.type)) {
      recurring.type = req.body.type;
    }
    if (req.body.durationMinutes !== undefined) {
      const duration = parseNumberInput(req.body.durationMinutes, recurring.durationMinutes, 1, 10080);
      recurring.durationMinutes = duration;
    }
    if (req.body.timezone) {
      recurring.timezone = req.body.timezone.trim();
    }
    if (req.body.base) {
      const baseRef = await resolveBaseReference(req.body.base, owner);
      if (!baseRef) {
        return res.status(400).json({ error: "Invalid base reference." });
      }
      recurring.base = baseRef;
    }
    if (req.body.base === "" || req.body.base === null) {
      recurring.base = undefined;
    }
    if (req.body.reminderMinutes !== undefined) {
      recurring.reminderMinutes = parseNumberInput(req.body.reminderMinutes, recurring.reminderMinutes, 0);
    }
    if (req.body.priority && VALID_EVENT_PRIORITIES.has(req.body.priority)) {
      recurring.priority = req.body.priority;
    }
    if (req.body.schedule || req.body.freq) {
      const schedulePayload = req.body.schedule || req.body;
      const schedule = buildSchedulePayload(schedulePayload);
      if (schedule.freq === "weekly" && !schedule.byWeekday.length) {
        return res.status(400).json({ error: "Select at least one weekday." });
      }
      if (schedule.freq === "monthly" && !schedule.byMonthday.length) {
        return res.status(400).json({ error: "Select at least one month day." });
      }
      recurring.schedule = schedule;
    }
    const windowPayload = buildWindowPayload(req.body.window || req.body);
    if (Object.keys(windowPayload).length) {
      recurring.window = { ...recurring.window, ...windowPayload };
    }
    const generationSource = req.body.generation || req.body;
    if (req.body.generation || req.body.leadDays !== undefined) {
      const generationPayload = buildGenerationPayload(generationSource);
      recurring.generation = { ...recurring.generation, ...generationPayload };
    }
    recurring.metadata = req.body.metadata ?? recurring.metadata;

    await recurring.save();

    await logActivity({
      owner,
      action: "recurring.updated",
      entityType: "recurring",
      entityId: recurring._id,
      summary: `Recurring rule "${recurring.title}" updated`,
    });

    res.json(recurring);
  } catch (err) {
    next(err);
  }
};

exports.togglePauseRecurring = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const recurring = await requireRecurringById(req.params.id, owner);
    if (!recurring) return res.status(404).json({ error: "Recurring rule not found." });
    const target = req.body.isPaused === undefined ? !recurring.isPaused : Boolean(req.body.isPaused);
    recurring.isPaused = target;
    await recurring.save();
    const action = target ? "recurring.paused" : "recurring.resumed";
    await logActivity({
      owner,
      action,
      entityType: "recurring",
      entityId: recurring._id,
      summary: `Recurring rule "${recurring.title}" ${target ? "paused" : "resumed"}`,
    });
    res.json(recurring);
  } catch (err) {
    next(err);
  }
};

exports.toggleArchiveRecurring = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const recurring = await requireRecurringById(req.params.id, owner);
    if (!recurring) return res.status(404).json({ error: "Recurring rule not found." });
    const target = req.body.isArchived === undefined ? !recurring.isArchived : Boolean(req.body.isArchived);
    recurring.isArchived = target;
    await recurring.save();
    const action = target ? "recurring.archived" : "recurring.unarchived";
    await logActivity({
      owner,
      action,
      entityType: "recurring",
      entityId: recurring._id,
      summary: `Recurring rule "${recurring.title}" ${target ? "archived" : "restored"}`,
    });
    res.json(recurring);
  } catch (err) {
    next(err);
  }
};

exports.deleteRecurring = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const recurring = await WarRecurring.findOneAndDelete({ _id: req.params.id, owner });
    if (!recurring) return res.status(404).json({ error: "Recurring rule not found." });
    await logActivity({
      owner,
      action: "recurring.deleted",
      entityType: "recurring",
      entityId: recurring._id,
      summary: `Recurring rule "${recurring.title}" deleted`,
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

exports.generateRecurring = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const recurring = await requireRecurringById(req.params.id, owner);
    if (!recurring) return res.status(404).json({ error: "Recurring rule not found." });
    if (recurring.isArchived) {
      return res.status(400).json({ error: "Cannot generate events from archived rule." });
    }
    const throughDate = req.body?.throughDate ? new Date(req.body.throughDate) : undefined;
    const result = await generateRecurringInstances(recurring, owner, { throughDate });
    await logActivity({
      owner,
      action: "recurring.generated",
      entityType: "recurring",
      entityId: recurring._id,
      summary: `Generated ${result.created} instances for ${recurring.title}`,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
};

exports.exportBackup = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const includeActivity = req.query.includeActivity !== "false";
    const [
      bases,
      recurrences,
      events,
      notes,
      snapshots,
      activityEntries,
    ] = await Promise.all([
      WarBase.find({ owner }).lean(),
      WarRecurring.find({ owner }).lean(),
      WarEvent.find({ owner }).lean(),
      WarNote.find({ owner }).lean(),
      WarSnapshot.find({ owner }).lean(),
      includeActivity
        ? WarActivity.find({ owner }).sort({ createdAt: -1 }).lean()
        : Promise.resolve([]),
    ]);

    await Promise.all([
      ensureClientKeysForDocuments(bases, WarBase, owner, "base"),
      ensureClientKeysForDocuments(recurrences, WarRecurring, owner, "recurring"),
      ensureClientKeysForDocuments(events, WarEvent, owner, "event"),
      ensureClientKeysForDocuments(notes, WarNote, owner, "note"),
      ensureClientKeysForDocuments(snapshots, WarSnapshot, owner, "snapshot"),
    ]);

    const baseById = mapById(bases);
    const recurringById = mapById(recurrences);
    const eventById = mapById(events);
    const noteById = mapById(notes);
    const snapshotById = mapById(snapshots);

    const exportedBases = bases.map((doc) => cleanDocForExport(doc));
    const exportedRecurring = recurrences.map((doc) => {
      const baseRef = baseById.get(String(doc.base));
      return cleanDocForExport(doc, {
        baseClientKey: baseRef?.clientKey,
      });
    });
    const exportedEvents = events.map((doc) => {
      const baseRef = baseById.get(String(doc.base));
      const recurringRef = recurringById.get(String(doc.recurring));
      return cleanDocForExport(doc, {
        baseClientKey: baseRef?.clientKey,
        recurringClientKey: recurringRef?.clientKey,
      });
    });
    const exportedNotes = notes.map((doc) => {
      const baseRef = baseById.get(String(doc.base));
      const eventRef = eventById.get(String(doc.event));
      return cleanDocForExport(doc, {
        baseClientKey: baseRef?.clientKey,
        eventClientKey: eventRef?.clientKey,
      });
    });
    const exportedSnapshots = snapshots.map((doc) => {
      const baseRef = baseById.get(String(doc.base));
      return cleanDocForExport(doc, {
        baseClientKey: baseRef?.clientKey,
      });
    });

    const entityMaps = {
      base: baseById,
      event: eventById,
      note: noteById,
      recurring: recurringById,
      snapshot: snapshotById,
    };
    const exportedActivity = includeActivity
      ? activityEntries.map((entry) => {
          const map = entityMaps[entry.entityType];
          const reference = map?.get(String(entry.entityId));
          return cleanDocForExport(entry, {
            entityClientKey: reference?.clientKey,
          });
        })
      : undefined;

    await logActivity({
      owner,
      action: "backup.exported",
      entityType: "backup",
      entityId: owner,
      summary: "Exported War Commander backup",
    });

    res.json({
      version: 1,
      exportedAt: new Date().toISOString(),
      owner: {
        id: owner,
        name: req.warUser?.name || null,
        email: req.warUser?.email || null,
      },
      data: {
        bases: exportedBases,
        recurring: exportedRecurring,
        events: exportedEvents,
        notes: exportedNotes,
        snapshots: exportedSnapshots,
        activity: includeActivity ? exportedActivity : undefined,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.previewBackupImport = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const payload = normalizeBackupPayload(req);
    const data = payload.data || {};

    const counts = {
      bases: (data.bases || []).length,
      recurring: (data.recurring || []).length,
      events: (data.events || []).length,
      notes: (data.notes || []).length,
      snapshots: (data.snapshots || []).length,
      activity: (data.activity || []).length,
    };

    const payloadBaseKeys = new Set(
      (data.bases || [])
        .map((item) => item.clientKey)
        .filter(Boolean)
    );
    const payloadRecurringKeys = new Set(
      (data.recurring || [])
        .map((item) => item.clientKey)
        .filter(Boolean)
    );
    const payloadEventKeys = new Set(
      (data.events || [])
        .map((item) => item.clientKey)
        .filter(Boolean)
    );
    const payloadNoteKeys = new Set(
      (data.notes || [])
        .map((item) => item.clientKey)
        .filter(Boolean)
    );
    const payloadSnapshotKeys = new Set(
      (data.snapshots || [])
        .map((item) => item.clientKey)
        .filter(Boolean)
    );

    const referencedBaseKeys = new Set([
      ...payloadBaseKeys,
      ...(data.recurring || [])
        .map((rule) => rule.baseClientKey)
        .filter(Boolean),
      ...(data.events || [])
        .map((entry) => entry.baseClientKey)
        .filter(Boolean),
      ...(data.notes || [])
        .map((note) => note.baseClientKey)
        .filter(Boolean),
      ...(data.snapshots || [])
        .map((snapshot) => snapshot.baseClientKey)
        .filter(Boolean),
    ]);
    const referencedRecurringKeys = new Set([
      ...payloadRecurringKeys,
      ...(data.events || [])
        .map((entry) => entry.recurringClientKey)
        .filter(Boolean),
    ]);
    const referencedEventKeys = new Set([
      ...payloadEventKeys,
      ...(data.notes || [])
        .map((note) => note.eventClientKey)
        .filter(Boolean),
    ]);

    const [baseDocs, recurringDocs, eventDocs] = await Promise.all([
      referencedBaseKeys.size
        ? WarBase.find({ owner, clientKey: { $in: [...referencedBaseKeys] } }).lean()
        : Promise.resolve([]),
      referencedRecurringKeys.size
        ? WarRecurring.find({ owner, clientKey: { $in: [...referencedRecurringKeys] } }).lean()
        : Promise.resolve([]),
      referencedEventKeys.size
        ? WarEvent.find({ owner, clientKey: { $in: [...referencedEventKeys] } }).lean()
        : Promise.resolve([]),
    ]);

    const baseKeySet = new Set(baseDocs.map((doc) => doc.clientKey).filter(Boolean));
    const recurringKeySet = new Set(
      recurringDocs.map((doc) => doc.clientKey).filter(Boolean)
    );
    const eventKeySet = new Set(eventDocs.map((doc) => doc.clientKey).filter(Boolean));

    const baseDocsByKey = new Map(
      baseDocs.filter((doc) => doc.clientKey).map((doc) => [doc.clientKey, doc])
    );
    const recurringDocsByKey = new Map(
      recurringDocs.filter((doc) => doc.clientKey).map((doc) => [doc.clientKey, doc])
    );
    const eventDocsByKey = new Map(
      eventDocs.filter((doc) => doc.clientKey).map((doc) => [doc.clientKey, doc])
    );

    const noteDocs = payloadNoteKeys.size
      ? await WarNote.find({ owner, clientKey: { $in: [...payloadNoteKeys] } }).lean()
      : [];
    const snapshotDocs = payloadSnapshotKeys.size
      ? await WarSnapshot.find({ owner, clientKey: { $in: [...payloadSnapshotKeys] } }).lean()
      : [];

    const noteKeySet = new Set(noteDocs.map((doc) => doc.clientKey).filter(Boolean));
    const noteDocsByKey = new Map(
      noteDocs.filter((doc) => doc.clientKey).map((doc) => [doc.clientKey, doc])
    );
    const snapshotKeySet = new Set(
      snapshotDocs.map((doc) => doc.clientKey).filter(Boolean)
    );
    const snapshotDocsByKey = new Map(
      snapshotDocs.filter((doc) => doc.clientKey).map((doc) => [doc.clientKey, doc])
    );

    const conflicts = {
      bases: [],
      recurring: [],
      events: [],
      notes: [],
      snapshots: [],
    };
    const pushConflict = (key, map, bucket) => {
      if (key && map.has(key)) {
        const doc = map.get(key);
        bucket.push({ clientKey: key, existingId: doc?._id });
      }
    };

    payloadBaseKeys.forEach((key) => pushConflict(key, baseDocsByKey, conflicts.bases));
    payloadRecurringKeys.forEach((key) =>
      pushConflict(key, recurringDocsByKey, conflicts.recurring)
    );
    payloadEventKeys.forEach((key) => pushConflict(key, eventDocsByKey, conflicts.events));
    payloadNoteKeys.forEach((key) => pushConflict(key, noteDocsByKey, conflicts.notes));
    payloadSnapshotKeys.forEach((key) =>
      pushConflict(key, snapshotDocsByKey, conflicts.snapshots)
    );

    const warnings = [];

    (data.recurring || []).forEach((rule) => {
      const baseKey = rule.baseClientKey;
      if (baseKey && !baseKeySet.has(baseKey)) {
        warnings.push(`Recurring rule "${rule.title}" references unknown base ${baseKey}.`);
      }
    });
    (data.events || []).forEach((event) => {
      const baseKey = event.baseClientKey;
      if (baseKey && !baseKeySet.has(baseKey)) {
        warnings.push(`Event "${event.title}" references unknown base ${baseKey}.`);
      }
      const recurringKey = event.recurringClientKey;
      if (recurringKey && !recurringKeySet.has(recurringKey)) {
        warnings.push(`Event "${event.title}" references unknown recurring rule ${recurringKey}.`);
      }
      if (!event.startsAt || !event.endsAt) {
        warnings.push(`Event "${event.title}" is missing start or end times.`);
      }
    });
    (data.notes || []).forEach((note) => {
      const baseKey = note.baseClientKey;
      if (baseKey && !baseKeySet.has(baseKey)) {
        warnings.push(`Note references unknown base ${baseKey}.`);
      }
      const eventKey = note.eventClientKey;
      if (eventKey && !eventKeySet.has(eventKey)) {
        warnings.push(`Note references unknown event ${eventKey}.`);
      }
    });
    (data.snapshots || []).forEach((snapshot) => {
      const baseKey = snapshot.baseClientKey;
      if (baseKey && !baseKeySet.has(baseKey)) {
        const title = snapshot.label || snapshot.clientKey || "snapshot";
        warnings.push(`Snapshot "${title}" references unknown base ${baseKey}.`);
      }
    });

    res.json({
      version: payload.version,
      counts,
      conflicts,
      warnings,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
};

exports.applyBackupImport = async (req, res, next) => {
  try {
    const owner = req.warUser._id;
    const payload = normalizeBackupPayload(req);
    const data = payload.data || {};
    const mode = req.query.mode === "replace" ? "replace" : "merge";
    const includeActivity = req.query.includeActivity !== "false";

    if (mode === "replace") {
      await Promise.all([
        WarActivity.deleteMany({ owner }),
        WarEvent.deleteMany({ owner }),
        WarNote.deleteMany({ owner }),
        WarSnapshot.deleteMany({ owner }),
        WarRecurring.deleteMany({ owner }),
        WarBase.deleteMany({ owner }),
      ]);
    }

    const basePayloads = data.bases || [];
    const recurringPayloads = data.recurring || [];
    const eventPayloads = data.events || [];
    const notePayloads = data.notes || [];
    const snapshotPayloads = data.snapshots || [];
    const activityPayloads = includeActivity ? data.activity || [] : [];

    const stats = {
      bases: { created: 0, updated: 0 },
      recurring: { created: 0, updated: 0 },
      events: { created: 0, updated: 0 },
      notes: { created: 0, updated: 0 },
      snapshots: { created: 0, updated: 0 },
      activity: { created: 0 },
    };
    const warnings = [];

    const payloadBaseKeys = new Set(basePayloads.map((item) => item.clientKey).filter(Boolean));
    const payloadRecurringKeys = new Set(
      recurringPayloads.map((item) => item.clientKey).filter(Boolean)
    );
    const payloadEventKeys = new Set(eventPayloads.map((item) => item.clientKey).filter(Boolean));
    const payloadNoteKeys = new Set(notePayloads.map((item) => item.clientKey).filter(Boolean));
    const payloadSnapshotKeys = new Set(
      snapshotPayloads.map((item) => item.clientKey).filter(Boolean)
    );

    const referencedBaseKeys = new Set([
      ...payloadBaseKeys,
      ...recurringPayloads.map((rule) => rule.baseClientKey).filter(Boolean),
      ...eventPayloads.map((entry) => entry.baseClientKey).filter(Boolean),
      ...notePayloads.map((note) => note.baseClientKey).filter(Boolean),
      ...snapshotPayloads.map((snapshot) => snapshot.baseClientKey).filter(Boolean),
    ]);
    const referencedRecurringKeys = new Set([
      ...payloadRecurringKeys,
      ...eventPayloads.map((entry) => entry.recurringClientKey).filter(Boolean),
    ]);
    const referencedEventKeys = new Set([
      ...payloadEventKeys,
      ...notePayloads.map((note) => note.eventClientKey).filter(Boolean),
    ]);

    const baseDocs = referencedBaseKeys.size
      ? await WarBase.find({ owner, clientKey: { $in: [...referencedBaseKeys] } })
      : [];
    const recurringDocs = referencedRecurringKeys.size
      ? await WarRecurring.find({ owner, clientKey: { $in: [...referencedRecurringKeys] } })
      : [];
    const eventDocs = referencedEventKeys.size
      ? await WarEvent.find({ owner, clientKey: { $in: [...referencedEventKeys] } })
      : [];
    const noteDocs = payloadNoteKeys.size
      ? await WarNote.find({ owner, clientKey: { $in: [...payloadNoteKeys] } })
      : [];
    const snapshotDocs = payloadSnapshotKeys.size
      ? await WarSnapshot.find({ owner, clientKey: { $in: [...payloadSnapshotKeys] } })
      : [];

    await Promise.all([
      ensureClientKeysForDocuments(baseDocs, WarBase, owner, "base"),
      ensureClientKeysForDocuments(recurringDocs, WarRecurring, owner, "recurring"),
      ensureClientKeysForDocuments(eventDocs, WarEvent, owner, "event"),
      ensureClientKeysForDocuments(noteDocs, WarNote, owner, "note"),
      ensureClientKeysForDocuments(snapshotDocs, WarSnapshot, owner, "snapshot"),
    ]);

    const baseMap = new Map(baseDocs.map((doc) => [doc.clientKey, doc]));
    const recurringMap = new Map(recurringDocs.map((doc) => [doc.clientKey, doc]));
    const eventMap = new Map(eventDocs.map((doc) => [doc.clientKey, doc]));
    const noteMap = new Map(noteDocs.map((doc) => [doc.clientKey, doc]));
    const snapshotMap = new Map(snapshotDocs.map((doc) => [doc.clientKey, doc]));

    for (const payloadItem of basePayloads) {
      const clientKey = payloadItem.clientKey || createClientKey("base");
      let baseDoc = baseMap.get(clientKey);
      const isNew = !baseDoc;
      if (!baseDoc) {
        baseDoc = new WarBase({ owner, clientKey });
      }
      if (payloadItem.name && payloadItem.name.trim()) {
        baseDoc.name = payloadItem.name.trim();
      }
      if (payloadItem.server !== undefined) {
        baseDoc.server = typeof payloadItem.server === "string" ? payloadItem.server.trim() : baseDoc.server;
      }
      if (payloadItem.faction && VALID_BASE_FACTIONS.has(payloadItem.faction)) {
        baseDoc.faction = payloadItem.faction;
      }
      if (typeof payloadItem.level === "number") {
        baseDoc.level = payloadItem.level;
      }
      if (payloadItem.homeSector !== undefined) {
        baseDoc.homeSector = normalizeHomeSector(payloadItem.homeSector);
      }
      const coords = mapCoords(payloadItem.coords);
      if (coords) baseDoc.coords = coords;
      if (payloadItem.tags !== undefined) {
        baseDoc.tags = sanitizeTags(payloadItem.tags);
      }
      if (payloadItem.notes !== undefined) {
        baseDoc.notes = typeof payloadItem.notes === "string" ? payloadItem.notes.trim() : baseDoc.notes;
      }
      if (typeof payloadItem.isArchived === "boolean") {
        baseDoc.isArchived = payloadItem.isArchived;
      }
      await baseDoc.save();
      if (isNew) {
        stats.bases.created += 1;
      } else {
        stats.bases.updated += 1;
      }
      baseMap.set(clientKey, baseDoc);
    }

    for (const payloadItem of recurringPayloads) {
      const clientKey = payloadItem.clientKey || createClientKey("recurring");
      let doc = recurringMap.get(clientKey);
      const isNew = !doc;
      if (!doc) {
        doc = new WarRecurring({ owner, clientKey });
      }
      if (payloadItem.title && payloadItem.title.trim()) {
        doc.title = payloadItem.title.trim();
      }
      doc.type = payloadItem.type && VALID_EVENT_TYPES.has(payloadItem.type) ? payloadItem.type : doc.type || "other";
      if (typeof payloadItem.durationMinutes === "number") {
        doc.durationMinutes = Math.min(10080, Math.max(1, payloadItem.durationMinutes));
      }
      doc.timezone = payloadItem.timezone || doc.timezone || "America/Detroit";
      doc.schedule = buildSchedulePayload(payloadItem.schedule || payloadItem);
      doc.window = { ...doc.window, ...(payloadItem.window || {}) };
      if (payloadItem.window && payloadItem.window.startDate && payloadItem.window.endDate) {
        const start = new Date(payloadItem.window.startDate);
        const end = new Date(payloadItem.window.endDate);
        if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end <= start) {
          delete doc.window.endDate;
        }
      }
      if (payloadItem.generation || payloadItem.leadDays !== undefined) {
        doc.generation = {
          ...doc.generation,
          ...(buildGenerationPayload(payloadItem.generation || payloadItem)),
        };
      }
      if (typeof payloadItem.reminderMinutes === "number") {
        doc.reminderMinutes = payloadItem.reminderMinutes;
      }
      if (payloadItem.priority && VALID_EVENT_PRIORITIES.has(payloadItem.priority)) {
        doc.priority = payloadItem.priority;
      }
      if (typeof payloadItem.isPaused === "boolean") {
        doc.isPaused = payloadItem.isPaused;
      }
      if (typeof payloadItem.isArchived === "boolean") {
        doc.isArchived = payloadItem.isArchived;
      }
      doc.metadata = payloadItem.metadata ?? doc.metadata;
      if (payloadItem.baseClientKey) {
        const baseRef = baseMap.get(payloadItem.baseClientKey);
        if (baseRef) {
          doc.base = baseRef._id;
        } else {
          doc.base = undefined;
          warnings.push(
            `Recurring rule "${payloadItem.title || payloadItem.clientKey}" references unknown base ${payloadItem.baseClientKey}.`
          );
        }
      } else if (payloadItem.baseClientKey === "" || payloadItem.baseClientKey === null) {
        doc.base = undefined;
      }
      await doc.save();
      if (isNew) {
        stats.recurring.created += 1;
      } else {
        stats.recurring.updated += 1;
      }
      recurringMap.set(clientKey, doc);
    }

    for (const payloadItem of eventPayloads) {
      const clientKey = payloadItem.clientKey || createClientKey("event");
      let doc = eventMap.get(clientKey);
      const isNew = !doc;
      if (!doc) {
        doc = new WarEvent({ owner, clientKey });
      }
      if (payloadItem.title) {
        doc.title = payloadItem.title.trim();
      }
      doc.type = payloadItem.type && VALID_EVENT_TYPES.has(payloadItem.type) ? payloadItem.type : doc.type || "other";
      doc.priority =
        payloadItem.priority && VALID_EVENT_PRIORITIES.has(payloadItem.priority)
          ? payloadItem.priority
          : doc.priority || "normal";
      if (typeof payloadItem.reminderMinutes === "number") {
        doc.reminderMinutes = payloadItem.reminderMinutes;
      }
      const startsAt = payloadItem.startsAt ? new Date(payloadItem.startsAt) : null;
      const endsAt = payloadItem.endsAt ? new Date(payloadItem.endsAt) : null;
      if (!startsAt || !endsAt || Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
        warnings.push(`Event "${payloadItem.title || clientKey}" has invalid timestamps.`);
        continue;
      }
      if (endsAt <= startsAt) {
        warnings.push(`Event "${payloadItem.title || clientKey}" ends before it starts.`);
        continue;
      }
      doc.startsAt = startsAt;
      doc.endsAt = endsAt;
      if (payloadItem.status && VALID_EVENT_STATUSES.has(payloadItem.status)) {
        doc.status = payloadItem.status;
      } else {
        doc.status = deriveEventStatus(startsAt, endsAt);
      }
      doc.metadata = payloadItem.metadata ?? doc.metadata;
      if (payloadItem.baseClientKey) {
        const baseRef = baseMap.get(payloadItem.baseClientKey);
        if (baseRef) {
          doc.base = baseRef._id;
        } else {
          doc.base = undefined;
          warnings.push(`Event "${payloadItem.title || clientKey}" references unknown base ${payloadItem.baseClientKey}.`);
        }
      } else if (payloadItem.baseClientKey === "" || payloadItem.baseClientKey === null) {
        doc.base = undefined;
      }
      if (payloadItem.recurringClientKey) {
        const recurringRef = recurringMap.get(payloadItem.recurringClientKey);
        if (recurringRef) {
          doc.recurring = recurringRef._id;
        } else {
          doc.recurring = undefined;
          warnings.push(
            `Event "${payloadItem.title || clientKey}" references unknown recurring rule ${payloadItem.recurringClientKey}.`
          );
        }
      } else if (payloadItem.recurringClientKey === "" || payloadItem.recurringClientKey === null) {
        doc.recurring = undefined;
      }
      if (payloadItem.recurringKey) {
        doc.recurringKey = payloadItem.recurringKey;
      }
      await doc.save();
      if (isNew) {
        stats.events.created += 1;
      } else {
        stats.events.updated += 1;
      }
      eventMap.set(clientKey, doc);
    }

    for (const payloadItem of notePayloads) {
      const clientKey = payloadItem.clientKey || createClientKey("note");
      let doc = noteMap.get(clientKey);
      const isNew = !doc;
      if (!doc) {
        doc = new WarNote({ owner, clientKey });
      }
      if (payloadItem.text) {
        doc.text = payloadItem.text.trim();
      }
      doc.scope = VALID_NOTE_SCOPES.has(payloadItem.scope) ? payloadItem.scope : "global";
      doc.pinned = typeof payloadItem.pinned === "boolean" ? payloadItem.pinned : doc.pinned;
      if (payloadItem.baseClientKey) {
        const baseRef = baseMap.get(payloadItem.baseClientKey);
        if (baseRef) {
          doc.base = baseRef._id;
        } else {
          doc.base = undefined;
          warnings.push(`Note references unknown base ${payloadItem.baseClientKey}.`);
        }
      } else if (payloadItem.baseClientKey === "" || payloadItem.baseClientKey === null) {
        doc.base = undefined;
      }
      if (payloadItem.eventClientKey) {
        const eventRef = eventMap.get(payloadItem.eventClientKey);
        if (eventRef) {
          doc.event = eventRef._id;
        } else {
          doc.event = undefined;
          warnings.push(`Note references unknown event ${payloadItem.eventClientKey}.`);
        }
      } else if (payloadItem.eventClientKey === "" || payloadItem.eventClientKey === null) {
        doc.event = undefined;
      }
      await doc.save();
      if (isNew) {
        stats.notes.created += 1;
      } else {
        stats.notes.updated += 1;
      }
      noteMap.set(clientKey, doc);
    }

    for (const payloadItem of snapshotPayloads) {
      const clientKey = payloadItem.clientKey || createClientKey("snapshot");
      let doc = snapshotMap.get(clientKey);
      const isNew = !doc;
      if (!doc) {
        doc = new WarSnapshot({ owner, clientKey });
      }
      if (payloadItem.label !== undefined) {
        doc.label = typeof payloadItem.label === "string" ? payloadItem.label.trim() : payloadItem.label;
      }
      if (payloadItem.baseState) {
        doc.baseState = payloadItem.baseState;
      }
      if (payloadItem.extra !== undefined) {
        doc.extra = payloadItem.extra;
      }
      if (payloadItem.capturedAt) {
        const capturedAt = new Date(payloadItem.capturedAt);
        if (!Number.isNaN(capturedAt.getTime())) {
          doc.capturedAt = capturedAt;
        }
      }
      if (payloadItem.baseClientKey) {
        const baseRef = baseMap.get(payloadItem.baseClientKey);
        if (baseRef) {
          doc.base = baseRef._id;
        } else {
          doc.base = undefined;
          warnings.push(`Snapshot "${payloadItem.label || clientKey}" references unknown base ${payloadItem.baseClientKey}.`);
        }
      } else if (payloadItem.baseClientKey === "" || payloadItem.baseClientKey === null) {
        doc.base = undefined;
      }
      await doc.save();
      if (isNew) {
        stats.snapshots.created += 1;
      } else {
        stats.snapshots.updated += 1;
      }
      snapshotMap.set(clientKey, doc);
    }

    const entityLookup = {
      base: baseMap,
      event: eventMap,
      note: noteMap,
      recurring: recurringMap,
      snapshot: snapshotMap,
    };

    for (const payloadItem of activityPayloads) {
      const entityType = payloadItem.entityType || "backup";
      let entityId = payloadItem.entityId;
      if (payloadItem.entityClientKey) {
        const entityMap = entityLookup[entityType];
        const entityDoc = entityMap?.get(payloadItem.entityClientKey);
        if (entityDoc) {
          entityId = entityDoc._id;
        } else {
          warnings.push(`Activity entry ${payloadItem.action} references unknown ${entityType} ${payloadItem.entityClientKey}.`);
        }
      }
      if (!entityId) {
        entityId = owner;
      }
      const normalizedEntityType = VALID_ACTIVITY_ENTITIES.has(entityType) ? entityType : "backup";
      await WarActivity.create({
        owner,
        action: payloadItem.action || "backup.activity",
        entityType: normalizedEntityType,
        entityId,
        summary: payloadItem.summary || `Imported ${normalizedEntityType}`,
        createdAt: payloadItem.createdAt ? new Date(payloadItem.createdAt) : undefined,
        updatedAt: payloadItem.updatedAt ? new Date(payloadItem.updatedAt) : undefined,
      });
      stats.activity.created += 1;
    }

    await logActivity({
      owner,
      action: "backup.imported",
      entityType: "backup",
      entityId: owner,
      summary: `Imported War Commander backup (${mode})`,
    });

    res.json({
      mode,
      imported: stats,
      warnings,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
};


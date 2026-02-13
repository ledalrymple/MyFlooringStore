const express = require("express");
const { protectWarUser, requireWarRole } = require("../middleware/warProtectMiddleware");
const {
  getBases,
  createBase,
  updateBase,
  archiveBase,
  deleteBase,
  getBuildings,
  createBuilding,
  updateBuilding,
  deleteBuilding,
  listSnapshots,
  createSnapshot,
  getSnapshot,
  restoreSnapshot,
  compareSnapshots,
  getEvents,
  createEvent,
  updateEvent,
  setEventStatus,
  deleteEvent,
  getMonthlyEvents,
  updateMonthlyEvents,
  getActiveEvents,
  getPlanningSummary,
  getAcademyUnitTemplates,
  getAcademyUnitStates,
  upsertAcademyUnitState,
  getUserBuildingStates,
  upsertUserBuildingState,
  clearUserBuildingTimer,
  getNotes,
  createNote,
  deleteNote,
  pinNote,
  getActivity,
  getRecurring,
  createRecurring,
  updateRecurring,
  togglePauseRecurring,
  toggleArchiveRecurring,
  deleteRecurring,
  generateRecurring,
  exportBackup,
  previewBackupImport,
  applyBackupImport,
} = require("../controllers/warCommanderController");

const router = express.Router();
const requireOwner = requireWarRole("owner");

router.use(protectWarUser);

// Bases
router.get("/bases", getBases);
router.post("/bases", requireOwner, createBase);
router.put("/bases/:id", requireOwner, updateBase);
router.patch("/bases/:id/archive", requireOwner, archiveBase);
router.delete("/bases/:id", requireOwner, deleteBase);
router.get("/bases/:id/snapshots", listSnapshots);
router.post("/bases/:id/snapshots", requireOwner, createSnapshot);
router.get("/bases/:id/snapshots/compare", compareSnapshots);
router.get("/snapshots/:snapshotId", getSnapshot);
router.post("/snapshots/:snapshotId/restore", requireOwner, restoreSnapshot);

// Buildings
router.get("/buildings", getBuildings);
router.post("/buildings", requireOwner, createBuilding);
router.put("/buildings/:id", requireOwner, updateBuilding);
router.delete("/buildings/:id", requireOwner, deleteBuilding);

// User overlay state (per war user)
router.get("/user-state/bases/:baseId", getUserBuildingStates);
router.put("/user-state/bases/:baseId/buildings/:buildingId", upsertUserBuildingState);
router.delete("/user-state/bases/:baseId/buildings/:buildingId/timer", clearUserBuildingTimer);

// Events
router.get("/events/active", getActiveEvents);
router.get("/events", getEvents);
router.post("/events", requireOwner, createEvent);
router.put("/events/:id", requireOwner, updateEvent);
router.patch("/events/:id/status", requireOwner, setEventStatus);
router.delete("/events/:id", requireOwner, deleteEvent);
router.get("/monthly-events", getMonthlyEvents);
router.put("/monthly-events", requireOwner, updateMonthlyEvents);

// Planning
router.get("/planning/summary", getPlanningSummary);

// Academy units
router.get("/academy-units/templates", getAcademyUnitTemplates);
router.get("/bases/:baseId/academy-units", getAcademyUnitStates);
router.put("/bases/:baseId/academy-units/:unitTemplateId", upsertAcademyUnitState);

// Notes
router.get("/notes", getNotes);
router.post("/notes", requireOwner, createNote);
router.patch("/notes/:id/pin", requireOwner, pinNote);
router.delete("/notes/:id", requireOwner, deleteNote);

// Activity
router.get("/activity", getActivity);

// Recurring rules
router.get("/recurring", getRecurring);
router.post("/recurring", requireOwner, createRecurring);
router.put("/recurring/:id", requireOwner, updateRecurring);
router.patch("/recurring/:id/pause", requireOwner, togglePauseRecurring);
router.patch("/recurring/:id/archive", requireOwner, toggleArchiveRecurring);
router.delete("/recurring/:id", requireOwner, deleteRecurring);
router.post("/recurring/:id/generate", requireOwner, generateRecurring);

// Backup & restore
router.get("/export", exportBackup);
router.post("/import/preview", requireOwner, previewBackupImport);
router.post("/import/apply", requireOwner, applyBackupImport);

module.exports = router;

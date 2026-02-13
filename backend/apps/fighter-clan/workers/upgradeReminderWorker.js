const WarUserBuildingState = require("../models/warUserBuildingStateModel");
const { sendUpgradeCompleteEmail } = require("../services/emailService");

const WORKER_INTERVAL_MS = Number(process.env.REMINDER_WORKER_INTERVAL_MS || 30000);
const MAX_REMINDER_ATTEMPTS = Number(process.env.MAX_REMINDER_ATTEMPTS || 10);
const CLAIM_STALE_MINUTES = Number(process.env.CLAIM_STALE_MINUTES || 10);

let started = false;

const getLogIds = (reminder) => ({
  warUserId: reminder.warUser?._id || "unknown",
  baseId: reminder.base?._id || "unknown",
  buildingId: reminder.building?._id || "unknown",
});

const claimDueReminder = async (now) => {
  const staleBefore = new Date(now.getTime() - CLAIM_STALE_MINUTES * 60 * 1000);
  return WarUserBuildingState.findOneAndUpdate(
    {
      reminderEnabled: true,
      upgradeEndsAt: { $lte: now },
      reminderSentAt: null,
      reminderAttempts: { $lt: MAX_REMINDER_ATTEMPTS },
      $or: [{ reminderClaimedAt: null }, { reminderClaimedAt: { $lt: staleBefore } }],
    },
    {
      $set: { reminderClaimedAt: now },
      $inc: { reminderAttempts: 1 },
    },
    { new: true, sort: { upgradeEndsAt: 1 } }
  )
    .populate("warUser", "email name")
    .populate("base", "name tag")
    .populate("building", "name");
};

const completeReminder = async (id, now) => {
  await WarUserBuildingState.updateOne(
    { _id: id },
    { $set: { reminderSentAt: now, reminderLastError: null } }
  );
};

const failReminder = async (id, errorMessage) => {
  await WarUserBuildingState.updateOne(
    { _id: id },
    {
      $set: { reminderLastError: errorMessage },
      $unset: { reminderClaimedAt: 1 },
    }
  );
};

const startUpgradeReminderWorker = () => {
  if (started) return;
  if (process.env.EMAIL_NOTIFICATIONS_ENABLED !== "true") {
    console.log("[upgrade-reminder] disabled by EMAIL_NOTIFICATIONS_ENABLED");
    return;
  }
  console.log(
    `[upgrade-reminder] email provider=${process.env.EMAIL_PROVIDER || "smtp"} sendgridKey=${
      process.env.SENDGRID_API_KEY ? "set" : "missing"
    } appUrl=${process.env.APP_PUBLIC_URL || "missing"} dryRun=${process.env.EMAIL_DRY_RUN || "false"}`
  );
  started = true;
  console.log(`[upgrade-reminder] started (interval ${WORKER_INTERVAL_MS}ms)`);

  setInterval(async () => {
    const now = new Date();
    let reminder = null;
    try {
      reminder = await claimDueReminder(now);
      if (!reminder) return;
    } catch (error) {
      console.error("[upgrade-reminder] claim failed:", error.message);
      return;
    }

    const warUserEmail = reminder.warUser?.email;
    if (!warUserEmail) {
      await failReminder(reminder._id, "Missing war user email.");
      const ids = getLogIds(reminder);
      console.error(
        `[upgrade-reminder] failed to=unknown warUser=${ids.warUserId} base=${ids.baseId} building=${ids.buildingId} error=Missing war user email.`
      );
      return;
    }

    try {
      await sendUpgradeCompleteEmail({
        to: warUserEmail,
        buildingName: reminder.building?.name || "Building",
        baseName: reminder.base?.name || reminder.base?.tag || "Base",
        endsAt: reminder.upgradeEndsAt,
      });
      await completeReminder(reminder._id, now);
      const ids = getLogIds(reminder);
      console.log(
        `[upgrade-reminder] sent to=${warUserEmail} warUser=${ids.warUserId} base=${ids.baseId} building=${ids.buildingId}`
      );
    } catch (error) {
      await failReminder(reminder._id, error.message);
      const ids = getLogIds(reminder);
      console.error(
        `[upgrade-reminder] failed to=${warUserEmail} warUser=${ids.warUserId} base=${ids.baseId} building=${ids.buildingId} error=${error.message}`
      );
    }
  }, WORKER_INTERVAL_MS);
};

module.exports = { startUpgradeReminderWorker };

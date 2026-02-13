const nodemailer = require("nodemailer");
const sgMail = require("@sendgrid/mail");

const getEmailProvider = () => (process.env.EMAIL_PROVIDER || "smtp").toLowerCase();
const getEmailFrom = () => process.env.EMAIL_FROM || "";
const getAppPublicUrl = () => process.env.APP_PUBLIC_URL || "";

let smtpTransport = null;
let sendgridConfigured = false;

const parseWhitelist = () => {
  const raw = process.env.EMAIL_RECIPIENT_WHITELIST || "";
  if (!raw.trim()) return null;
  return new Set(
    raw
      .split(",")
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean)
  );
};

const allowRecipient = (to) => {
  const whitelist = parseWhitelist();
  if (!whitelist || process.env.NODE_ENV === "production") return true;
  const normalized = String(to || "").toLowerCase().trim();
  return whitelist.has(normalized);
};

const getSmtpTransport = () => {
  if (smtpTransport) return smtpTransport;
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 0);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !port || !user || !pass) {
    throw new Error("SMTP settings are missing.");
  }
  smtpTransport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
  return smtpTransport;
};

const getSendgridClient = () => {
  const apiKey = process.env.SENDGRID_API_KEY;
  if (!apiKey) {
    throw new Error("SENDGRID_API_KEY is required for SendGrid.");
  }
  if (!sendgridConfigured) {
    sgMail.setApiKey(apiKey);
    sendgridConfigured = true;
  }
  return sgMail;
};

const sendMail = async ({ to, subject, text, html }) => {
  const emailFrom = getEmailFrom();
  const emailProvider = getEmailProvider();
  if (!emailFrom) {
    throw new Error("EMAIL_FROM is required to send mail.");
  }
  if (!allowRecipient(to)) {
    console.log(`[email] blocked by whitelist: ${to}`);
    return { skipped: true };
  }
  if (process.env.EMAIL_DRY_RUN === "true") {
    console.log(`[email] dry run: ${to}`);
    return { skipped: true, dryRun: true };
  }

  if (emailProvider === "smtp") {
    const transport = getSmtpTransport();
    return transport.sendMail({
      from: emailFrom,
      to,
      subject,
      text,
      html,
    });
  }

  if (emailProvider === "sendgrid") {
    const client = getSendgridClient();
    return client.send({
      from: emailFrom,
      to,
      subject,
      text,
      html,
    });
  }

  throw new Error(`Unknown EMAIL_PROVIDER: ${emailProvider}`);
};

const sendUpgradeCompleteEmail = async ({ to, buildingName, baseName, endsAt, appUrl }) => {
  const safeBuilding = buildingName || "Building";
  const safeBase = baseName || "Base";
  const completion = endsAt ? new Date(endsAt).toISOString() : "Unknown";
  const baseUrl = (appUrl || getAppPublicUrl() || "").trim();
  if (!baseUrl) {
    throw new Error("APP_PUBLIC_URL is required to build reminder links.");
  }
  const link = `${baseUrl.replace(/\/$/, "")}/dashboard/war-commander/mybase#my-base`;
  const subject = `Upgrade complete: ${safeBuilding}`;
  const text = [
    `Base: ${safeBase}`,
    `Building: ${safeBuilding}`,
    `Completed at: ${completion}`,
    `View: ${link}`,
  ].join("\n");
  const html = `
    <p><strong>Base:</strong> ${safeBase}</p>
    <p><strong>Building:</strong> ${safeBuilding}</p>
    <p><strong>Completed at:</strong> ${completion}</p>
    <p><a href="${link}">Open War Commander</a></p>
  `;
  return sendMail({ to, subject, text, html });
};

module.exports = {
  sendMail,
  sendUpgradeCompleteEmail,
};

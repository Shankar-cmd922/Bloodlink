/**
 * Email channel (SMTP via nodemailer).
 * Works with Gmail (App Password), Brevo, SendGrid SMTP, Mailtrap, etc.
 */
let transporter = null;
let cachedConfigKey = '';
let nodemailer = null;

const PLACEHOLDER_VALUES = new Set([
  'your_email@gmail.com',
  'your_app_password',
  'changeme',
  'example@example.com',
]);

const cleanEnv = (val) => (val ? String(val).trim() : '');

const isPlaceholder = (val) => PLACEHOLDER_VALUES.has(cleanEnv(val).toLowerCase());

const isConfigured = () => {
  const host = cleanEnv(process.env.SMTP_HOST);
  const user = cleanEnv(process.env.SMTP_USER);
  const pass = cleanEnv(process.env.SMTP_PASS);
  return Boolean(host && user && pass && !isPlaceholder(user) && !isPlaceholder(pass));
};

const getConfigKey = () =>
  [
    cleanEnv(process.env.SMTP_HOST),
    cleanEnv(process.env.SMTP_PORT) || '587',
    cleanEnv(process.env.SMTP_SECURE),
    cleanEnv(process.env.SMTP_USER),
    cleanEnv(process.env.SMTP_PASS),
  ].join('|');

const getTransporter = () => {
  const configKey = getConfigKey();
  if (transporter && cachedConfigKey === configKey) return transporter;
  if (!nodemailer) nodemailer = require('nodemailer');

  const port = Number(process.env.SMTP_PORT) || 587;
  transporter = nodemailer.createTransport({
    host: cleanEnv(process.env.SMTP_HOST),
    port,
    secure: cleanEnv(process.env.SMTP_SECURE) === 'true' || port === 465,
    auth: {
      user: cleanEnv(process.env.SMTP_USER),
      pass: cleanEnv(process.env.SMTP_PASS),
    },
  });
  cachedConfigKey = configKey;
  return transporter;
};

const verifyConnection = async () => {
  if (!isConfigured()) {
    return { ok: false, detail: 'SMTP not configured' };
  }
  try {
    await getTransporter().verify();
    return { ok: true, detail: 'SMTP connection verified' };
  } catch (err) {
    return { ok: false, detail: err.message };
  }
};

const appUrl = () =>
  (process.env.CLIENT_URL || '').split(',')[0].trim() ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:5173');

const escapeHtml = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const buildHtml = ({ name, message, code }) => {
  const url = appUrl();
  const codeBlock = code
    ? `<div style="margin:20px 0;padding:14px 20px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;text-align:center">
        <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#991b1b;margin-bottom:6px">Verification Code</div>
        <div style="font-size:28px;font-weight:700;letter-spacing:0.25em;color:#b91c1c">${escapeHtml(code)}</div>
      </div>`
    : '';

  return `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #eee;border-radius:12px;overflow:hidden">
    <div style="background:#dc2626;color:#fff;padding:16px 24px;font-size:20px;font-weight:bold">BloodLink</div>
    <div style="padding:24px;color:#222;line-height:1.5">
      <p>Hello ${escapeHtml(name || 'there')},</p>
      <p>${escapeHtml(message)}</p>
      ${codeBlock}
      <p><a href="${escapeHtml(url)}" style="background:#dc2626;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;display:inline-block">Open BloodLink</a></p>
      <p style="font-size:12px;color:#777">BloodLink is a donor coordination platform, not a medical service. Final eligibility decisions rest with qualified healthcare professionals.</p>
    </div>
  </div>`;
};

const sendEmail = async ({ to, name, subject, message, code }) => {
  const recipient = cleanEnv(to);
  if (!recipient) return { channel: 'email', status: 'skipped', detail: 'no email address' };

  if (!isConfigured()) {
    console.warn(`[email] SMTP not configured. Could not send to=${recipient} subject="${subject}"`);
    return { channel: 'email', status: 'skipped', detail: 'SMTP not configured' };
  }

  const fromEnv = cleanEnv(process.env.EMAIL_FROM);
  const from =
    fromEnv && !isPlaceholder(fromEnv) && !fromEnv.includes('your_email@gmail.com')
      ? fromEnv
      : `BloodLink <${cleanEnv(process.env.SMTP_USER)}>`;

  try {
    const info = await getTransporter().sendMail({
      from,
      to: recipient,
      subject,
      text: `Hello ${name || 'there'},\n\n${message}\n\nOpen BloodLink: ${appUrl()}`,
      html: buildHtml({ name, message, code }),
    });
    return { channel: 'email', status: 'sent', detail: info.messageId };
  } catch (err) {
    console.error('[email] send failed:', err.message);
    return { channel: 'email', status: 'failed', detail: err.message };
  }
};

module.exports = { sendEmail, isConfigured, verifyConnection };

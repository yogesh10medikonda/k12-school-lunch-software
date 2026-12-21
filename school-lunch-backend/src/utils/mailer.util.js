import nodemailer from 'nodemailer';

let cachedKey = '';
let cachedTransporter = null;

function readSmtpConfig() {
  const host = (process.env.SMTP_HOST || 'smtp.zoho.in').trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE === 'true'
      : port === 465;
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  const fromEmail = (process.env.SMTP_FROM_EMAIL || user).trim();
  const fromName = stripCrlf(process.env.SMTP_FROM_NAME || 'NutriKitchen OS');
  return { host, port, secure, user, pass, fromEmail, fromName };
}

function stripCrlf(value) {
  return String(value || '').replace(/[\r\n]+/g, ' ').trim();
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isMailerConfigured() {
  const cfg = readSmtpConfig();
  return Boolean(cfg.host && Number.isFinite(cfg.port) && cfg.user && cfg.pass && cfg.fromEmail);
}

function getTransporter(cfg) {
  const key = `${cfg.host}|${cfg.port}|${cfg.secure}|${cfg.user}|${cfg.pass.length}`;
  if (!cachedTransporter || cachedKey !== key) {
    cachedTransporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      requireTLS: !cfg.secure,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
    cachedKey = key;
  }
  return cachedTransporter;
}

export async function sendMailSafe({ to, subject, text, html }) {
  const cfg = readSmtpConfig();
  if (!cfg.host || !cfg.user || !cfg.pass || !cfg.fromEmail) {
    return { sent: false, reason: 'smtp_not_configured' };
  }

  const transporter = getTransporter(cfg);
  await transporter.sendMail({
    from: `"${cfg.fromName}" <${cfg.fromEmail}>`,
    to: stripCrlf(to),
    subject: stripCrlf(subject),
    text,
    html,
  });
  return { sent: true };
}

export async function sendOtpEmail({ to, name, code, purpose, expiresMinutes = 15 }) {
  const safeName = escapeHtml(name || 'Team Member');
  const isVerify = purpose === 'email_verify';
  const title = isVerify ? 'Verify your email address' : 'Reset your NutriKitchen OS password';
  const subject = isVerify
    ? 'NutriKitchen OS — Email verification code'
    : 'NutriKitchen OS — Password reset code';
  const actionLine = isVerify
    ? 'Enter this 6-digit verification code in Settings to confirm your email address.'
    : 'Enter this 6-digit code on the Reset Password page to choose a new password.';

  const text = `${title}\n\nHi ${name || 'Team Member'},\n\n${actionLine}\n\nCode: ${code}\nExpires in: ${expiresMinutes} minutes\n\nIf you did not request this, you can safely ignore this email.`;
  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#0f172a;border:1px solid #e2e8f0;border-radius:16px;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#047857;">NutriKitchen OS</p>
      <h2 style="margin:0 0 12px;font-size:20px;">${escapeHtml(title)}</h2>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#334155;">Hi ${safeName},</p>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#334155;">${escapeHtml(actionLine)}</p>
      <div style="margin:20px 0;padding:16px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;text-align:center;">
        <span style="font-size:28px;font-weight:800;letter-spacing:0.25em;color:#065f46;">${escapeHtml(code)}</span>
      </div>
      <p style="margin:0 0 8px;font-size:13px;color:#475569;">This code expires in <strong>${expiresMinutes} minutes</strong> and can only be used once.</p>
      <p style="margin:0;font-size:12px;color:#64748b;">If you did not request this, ignore this email — your account remains unchanged.</p>
    </div>
  `;

  return sendMailSafe({ to, subject, text, html });
}

export async function sendOnboardingApprovalEmail({
  to,
  name,
  schoolName,
  code,
  setupUrl,
  expiresHours = 24,
}) {
  const safeName = escapeHtml(name || 'Administrator');
  const safeSchool = escapeHtml(schoolName || 'your school');
  const safeUrl = escapeHtml(setupUrl);
  const subject = `NutriKitchen OS — ${stripCrlf(schoolName || 'School')} account approved`;

  const text = `Welcome to NutriKitchen OS\n\nHi ${name || 'Administrator'},\n\nYour school setup request for ${schoolName || 'your school'} has been approved.\n\nUse this one-time setup code to set your password and sign in:\n\nWork Email: ${to}\nSetup Code: ${code}\nExpires in: ${expiresHours} hours\n\nSet your password here: ${setupUrl}\n\nIf you did not request this account, please reply to this email.`;
  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:540px;margin:0 auto;padding:24px;color:#0f172a;border:1px solid #e2e8f0;border-radius:16px;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#047857;">NutriKitchen OS</p>
      <h2 style="margin:0 0 12px;font-size:20px;">${safeSchool} is approved!</h2>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#334155;">Hi ${safeName},</p>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#334155;">Your Administrator account is ready for <strong>${escapeHtml(to)}</strong>. Enter the setup code below to choose your password and sign in.</p>
      <div style="margin:20px 0;padding:16px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;text-align:center;">
        <span style="font-size:28px;font-weight:800;letter-spacing:0.25em;color:#065f46;">${escapeHtml(code)}</span>
      </div>
      <p style="margin:0 0 20px;text-align:center;">
        <a href="${safeUrl}" style="display:inline-block;padding:12px 22px;background:#047857;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:700;font-size:14px;">Set Your Password</a>
      </p>
      <p style="margin:0 0 8px;font-size:13px;color:#475569;">This setup code expires in <strong>${expiresHours} hours</strong> and works once.</p>
      <p style="margin:0;font-size:12px;color:#64748b;">Need help? Reply to this email or contact your system administrator.</p>
    </div>
  `;

  return sendMailSafe({ to, subject, text, html });
}
import nodemailer from 'nodemailer';

let cachedKey = '';
let cachedTransporter = null;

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

export function getAdminNotifyEmail() {
  return (process.env.ADMIN_NOTIFY_EMAIL || 'care@nutrikitchen.cv').trim().toLowerCase();
}

function readResendConfig() {
  return {
    apiKey: (process.env.RESEND_API_KEY || '').trim(),
    fromEmail: (process.env.RESEND_FROM_EMAIL || '').trim(),
    fromName: stripCrlf(process.env.SMTP_FROM_NAME || 'NutriKitchen OS'),
  };
}

function readSmtpConfig() {
  const host = (process.env.SMTP_HOST || 'smtp.zoho.in').trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const rawSecure = (process.env.SMTP_SECURE || '').trim().toLowerCase();
  const secure =
    rawSecure === 'true'
      ? true
      : rawSecure === 'false'
      ? false
      : port === 465;

  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  const fromEmail = (process.env.SMTP_FROM_EMAIL || user).trim();
  const fromName = stripCrlf(process.env.SMTP_FROM_NAME || 'NutriKitchen OS');

  return { host, port, secure, user, pass, fromEmail, fromName };
}

function isResendConfigured() {
  const config = readResendConfig();
  return Boolean(config.apiKey && config.fromEmail);
}

function isSmtpConfigured() {
  const config = readSmtpConfig();
  return Boolean(
    config.host &&
      Number.isFinite(config.port) &&
      config.user &&
      config.pass &&
      config.fromEmail
  );
}

export function isMailerConfigured() {
  return isResendConfigured() || isSmtpConfigured();
}

function getTransporter(config) {
  const key = [
    config.host,
    config.port,
    config.secure,
    config.user,
    config.pass.length,
  ].join('|');

  if (!cachedTransporter || cachedKey !== key) {
    cachedTransporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      requireTLS: !config.secure,
      auth: {
        user: config.user,
        pass: config.pass,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
    cachedKey = key;
  }

  return cachedTransporter;
}

async function sendWithResend({ to, subject, text, html, replyTo }) {
  const config = readResendConfig();
  if (!config.apiKey || !config.fromEmail) {
    throw new Error('Resend is not configured');
  }

  const payload = {
    from: `${config.fromName} <${config.fromEmail}>`,
    to: [stripCrlf(to)],
    subject: stripCrlf(subject),
    text,
    html,
  };

  const cleanReplyTo = stripCrlf(replyTo);
  if (cleanReplyTo) {
    payload.reply_to = cleanReplyTo;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    console.error('Resend delivery failed:', {
      status: response.status,
      response: errorBody.slice(0, 500),
    });
    throw new Error(`Resend API returned HTTP ${response.status}`);
  }

  const result = await response.json();
  return {
    sent: true,
    provider: 'resend',
    messageId: result.id,
  };
}

async function sendWithSmtp({ to, subject, text, html, replyTo }) {
  const config = readSmtpConfig();
  if (!isSmtpConfigured()) {
    throw new Error('SMTP fallback is not configured');
  }

  const transporter = getTransporter(config);
  const mail = {
    from: `"${config.fromName}" <${config.fromEmail}>`,
    to: stripCrlf(to),
    subject: stripCrlf(subject),
    text,
    html,
  };

  const cleanReplyTo = stripCrlf(replyTo);
  if (cleanReplyTo) {
    mail.replyTo = cleanReplyTo;
  }

  const result = await transporter.sendMail(mail);
  return {
    sent: true,
    provider: 'smtp',
    messageId: result.messageId,
  };
}

export async function sendMailSafe({ to, subject, text, html, replyTo }) {
  if (isResendConfigured()) {
    try {
      return await sendWithResend({ to, subject, text, html, replyTo });
    } catch (resendError) {
      console.error('Primary email provider failed; trying SMTP fallback.');
      if (!isSmtpConfigured()) {
        throw resendError;
      }
    }
  }

  if (isSmtpConfigured()) {
    return sendWithSmtp({ to, subject, text, html, replyTo });
  }

  return {
    sent: false,
    reason: 'email_provider_not_configured',
  };
}

export async function sendOtpEmail({
  to,
  name,
  code,
  purpose,
  expiresMinutes = 15,
}) {
  const safeName = escapeHtml(name || 'Team Member');
  const isVerify = purpose === 'email_verify';

  const title = isVerify
    ? 'Verify your email address'
    : 'Reset your NutriKitchen OS password';

  const subject = isVerify
    ? 'NutriKitchen OS — Email verification code'
    : 'NutriKitchen OS — Password reset code';

  const actionLine = isVerify
    ? 'Enter this 6-digit verification code in Settings to confirm your email address.'
    : 'Enter this 6-digit code on the Reset Password page to choose a new password.';

  const text = `${title}

Hi ${name || 'Team Member'},

${actionLine}

Code: ${code}
Expires in: ${expiresMinutes} minutes

If you did not request this, you can safely ignore this email.`;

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

  return sendMailSafe({
    to,
    subject,
    text,
    html,
    replyTo: getAdminNotifyEmail(),
  });
}

export async function sendOnboardingAdminAlertEmail({
  schoolName,
  country,
  schoolType,
  gradeRange,
  approxStudents,
  mealsPerDay,
  goals,
  contactName,
  contactEmail,
  phone,
  reviewUrl,
}) {
  const adminTo = getAdminNotifyEmail();
  const safeSchool = escapeHtml(schoolName);
  const safeGoals = Array.isArray(goals) && goals.length
    ? escapeHtml(goals.join(', '))
    : 'Not specified';
  const safePhone = phone ? escapeHtml(phone) : 'Not provided';
  const safeReviewUrl = escapeHtml(reviewUrl);
  const subject = `NutriKitchen OS — New school request: ${stripCrlf(schoolName)}`;

  const text = `New school onboarding request

School: ${schoolName}
Location: ${country}
Type / Grades: ${schoolType} | ${gradeRange}
Students: ${approxStudents}
Meals per day: ${mealsPerDay}
Goals: ${Array.isArray(goals) ? goals.join(', ') : 'Not specified'}

Primary Administrator Contact
Name: ${contactName}
Work Email: ${contactEmail}
Phone: ${phone || 'Not provided'}

Review and approve in Settings (Super Admin login required):
${reviewUrl}

Reply directly to this email to contact ${contactName}.`;

  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;border:1px solid #e2e8f0;border-radius:16px;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#047857;">NutriKitchen OS · Super Admin Alert</p>
      <h2 style="margin:0 0 12px;font-size:20px;">New school setup request: ${safeSchool}</h2>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#334155;">A new school has requested activation. No setup code has been sent yet — review and approve inside your Super Admin Settings console.</p>
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin:16px 0;">
        <tr><td style="padding:6px 0;color:#64748b;width:140px;">School</td><td style="padding:6px 0;font-weight:600;">${safeSchool}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Location</td><td style="padding:6px 0;">${escapeHtml(country)}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Type / Grades</td><td style="padding:6px 0;">${escapeHtml(schoolType)} · Grades ${escapeHtml(gradeRange)}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Students</td><td style="padding:6px 0;">${escapeHtml(approxStudents)}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Meals per day</td><td style="padding:6px 0;">${escapeHtml(mealsPerDay)}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Goals</td><td style="padding:6px 0;">${safeGoals}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Admin contact</td><td style="padding:6px 0;font-weight:600;">${escapeHtml(contactName)}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Admin email</td><td style="padding:6px 0;">${escapeHtml(contactEmail)}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Phone</td><td style="padding:6px 0;">${safePhone}</td></tr>
      </table>
      <p style="margin:20px 0;text-align:center;">
        <a href="${safeReviewUrl}" style="display:inline-block;padding:12px 22px;background:#047857;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:700;font-size:14px;">Review Request in Settings</a>
      </p>
      <p style="margin:0;font-size:12px;color:#64748b;">Tip: Hit Reply in Zoho Mail to respond directly to ${escapeHtml(contactEmail)}.</p>
    </div>
  `;

  return sendMailSafe({
    to: adminTo,
    subject,
    text,
    html,
    replyTo: contactEmail,
  });
}

export async function sendOnboardingReceivedEmail({ to, name, schoolName }) {
  const safeName = escapeHtml(name || 'Administrator');
  const safeSchool = escapeHtml(schoolName || 'your school');
  const subject = `NutriKitchen OS — Setup request received for ${stripCrlf(schoolName || 'your school')}`;

  const text = `Hi ${name || 'Administrator'},

We received the NutriKitchen OS setup request for ${schoolName || 'your school'}.

Our team is reviewing your details now. No activation code has been sent yet.
Once approved, we will email your one-time setup code and password setup link to ${to}.

If you did not submit this request, you can safely ignore this email.`;

  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:540px;margin:0 auto;padding:24px;color:#0f172a;border:1px solid #e2e8f0;border-radius:16px;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#047857;">NutriKitchen OS</p>
      <h2 style="margin:0 0 12px;font-size:20px;">Setup request received</h2>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#334155;">Hi ${safeName},</p>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#334155;">We have received your registration request for <strong>${safeSchool}</strong> and alerted our review team.</p>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#334155;">Once your school is activated, we will email your one-time setup code and login instructions to <strong>${escapeHtml(to)}</strong>.</p>
      <p style="margin:0;font-size:12px;color:#64748b;">Did not submit this request? You can safely ignore this email.</p>
    </div>
  `;

  return sendMailSafe({
    to,
    subject,
    text,
    html,
    replyTo: getAdminNotifyEmail(),
  });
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

  const subject = `NutriKitchen OS — ${stripCrlf(
    schoolName || 'School'
  )} activation completed`;

  const text = `Activation completed — welcome to NutriKitchen OS

Hi ${name || 'Administrator'},

Great news! Your school workspace for ${schoolName || 'your school'} is now active.

Work Email: ${to}
One-Time Setup Code: ${code}
Expires in: ${expiresHours} hours

Set your password here: ${setupUrl}

Next steps after signing in:
1. Set your password using the setup code above.
2. Add your school's Nutritionist, Inventory Manager, and Kitchen Staff in Settings.
3. Start setting up menus, nutrition guidelines, inventory, and vendors.

Need help? Reply to this email and our team will assist you.`;

  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:540px;margin:0 auto;padding:24px;color:#0f172a;border:1px solid #e2e8f0;border-radius:16px;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#047857;">NutriKitchen OS · Activated</p>
      <h2 style="margin:0 0 12px;font-size:20px;">Activation complete for ${safeSchool}</h2>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#334155;">Hi ${safeName},</p>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#334155;">Your school Administrator account is ready for <strong>${escapeHtml(to)}</strong>. Enter the one-time setup code below to create your password and set up your school.</p>
      <div style="margin:20px 0;padding:16px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;text-align:center;">
        <span style="font-size:28px;font-weight:800;letter-spacing:0.25em;color:#065f46;">${escapeHtml(code)}</span>
      </div>
      <p style="margin:0 0 20px;text-align:center;">
        <a href="${safeUrl}" style="display:inline-block;padding:12px 22px;background:#047857;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:700;font-size:14px;">Set Password &amp; Launch School</a>
      </p>
      <div style="margin:16px 0;padding:14px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;font-size:13px;color:#334155;">
        <p style="margin:0 0 8px;font-weight:700;color:#0f172a;">Your 3-step setup:</p>
        <ol style="margin:0;padding-left:18px;line-height:1.6;">
          <li>Set your password using the 6-digit code above.</li>
          <li>Add your Nutritionist, Inventory Manager, and Kitchen Staff in Settings.</li>
          <li>Configure menus, nutrition guidelines, inventory, and vendors.</li>
        </ol>
      </div>
      <p style="margin:0 0 8px;font-size:13px;color:#475569;">This setup code expires in <strong>${expiresHours} hours</strong> and works once.</p>
      <p style="margin:0;font-size:12px;color:#64748b;">Need help? Simply reply to this email to reach our team.</p>
    </div>
  `;

  return sendMailSafe({
    to,
    subject,
    text,
    html,
    replyTo: getAdminNotifyEmail(),
  });
}
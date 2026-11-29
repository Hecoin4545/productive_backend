const nodemailer = require('nodemailer');
const crypto = require('crypto');

/**
 * Generate a cryptographically secure 6-digit OTP string.
 */
function generateOTP() {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Creates and configures the Nodemailer transporter using environment variables.
 */
function createTransporter() {
  const { EMAIL_SERVICE, EMAIL_HOST, EMAIL_PORT, EMAIL_SECURE, EMAIL_USER, EMAIL_PASS } = process.env;

  if (!EMAIL_USER || !EMAIL_PASS) {
    return null;
  }

  const user = EMAIL_USER.trim();
  const pass = EMAIL_PASS.replace(/\s+/g, '').trim();

  if (EMAIL_HOST) {
    const port = parseInt(EMAIL_PORT, 10) || 587;
    return nodemailer.createTransport({
      host: EMAIL_HOST.trim(),
      port,
      secure: EMAIL_SECURE === 'true' || port === 465,
      auth: { user, pass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000
    });
  }

  // For Gmail, using explicit host with port 587 and STARTTLS is much more reliable
  // in serverless / cloud hosts (Vercel, AWS Lambda) than nodemailer's default service: 'gmail',
  // which frequently hits greeting timeouts on port 465.
  const service = (EMAIL_SERVICE || 'gmail').toLowerCase().trim();
  if (service === 'gmail') {
    return nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false, // TLS
      auth: { user, pass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000
    });
  }

  // Default to service-based configuration for other providers
  return nodemailer.createTransport({
    service,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000
  });
}

/**
 * Safely parse and format the sender email address.
 */
function getSenderAddress(user) {
  const rawFrom = (process.env.EMAIL_FROM || '').trim();
  if (rawFrom) {
    // Strip accidental outer double/single quotes if entered in dashboard (e.g. '"Arcstep" <hets8949@gmail.com>')
    return rawFrom.replace(/^["']|["']$/g, '');
  }
  return `"Arcstep" <${user}>`;
}

/**
 * Send the 6-digit verification code to the user's email.
 * @param {string} email - Destination email address
 * @param {string} otp - 6-digit code
 * @param {string} [name] - User's name
 */
async function sendVerificationEmail(email, otp, name = '') {
  // Always log clearly to server console for testing/development
  console.log('\n======================================================');
  console.log(' [ARCSTEP EMAIL VERIFICATION]');
  console.log(` Recipient : ${email}`);
  if (name) console.log(` Name      : ${name}`);
  console.log(` Code (OTP): >>> ${otp} <<<`);
  console.log(' Valid for : 10 minutes');
  console.log('======================================================\n');

  const transporter = createTransporter();

  // If email credentials are not yet configured in .env:
  if (!transporter) {
    if (process.env.NODE_ENV === 'production') {
      const errMessage = 'Email service is not configured on production server. EMAIL_USER and EMAIL_PASS environment variables are missing or not loaded. (Note: on Vercel, you must redeploy after adding environment variables).';
      console.error(`[EMAIL SERVICE ERROR] ${errMessage}`);
      throw new Error(errMessage);
    }

    console.warn(
      '[EMAIL SERVICE WARNING] EMAIL_USER / EMAIL_PASS are not configured in .env. Email was NOT sent over network, but OTP code is printed above for local testing.'
    );
    return { success: true, simulated: true };
  }

  const senderEmail = getSenderAddress(process.env.EMAIL_USER.trim());
  const greeting = name ? `Hi ${name},` : 'Hello,';

  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your Arcstep Verification Code</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #0f1117;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #e2e8f0;
    }
    .wrapper {
      max-width: 540px;
      margin: 40px auto;
      background: #181b24;
      border: 1px solid #282d3d;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
    }
    .header {
      padding: 32px 32px 20px;
      text-align: center;
      background: linear-gradient(180deg, #1f2433 0%, #181b24 100%);
      border-bottom: 1px solid #282d3d;
    }
    .logo {
      display: inline-block;
      width: 44px;
      height: 44px;
      line-height: 44px;
      background: #2563eb;
      color: #ffffff;
      font-weight: 800;
      font-size: 22px;
      border-radius: 12px;
      margin-bottom: 12px;
      box-shadow: 0 4px 14px rgba(37, 99, 235, 0.4);
    }
    .brand-name {
      margin: 0;
      font-size: 20px;
      font-weight: 700;
      letter-spacing: 0.5px;
      color: #ffffff;
    }
    .content {
      padding: 32px;
    }
    .greeting {
      font-size: 16px;
      color: #cbd5e1;
      margin-bottom: 16px;
    }
    .lead-text {
      font-size: 15px;
      line-height: 1.6;
      color: #94a3b8;
      margin-bottom: 28px;
    }
    .code-container {
      background: #0f1117;
      border: 1px solid #334155;
      border-radius: 12px;
      padding: 24px;
      text-align: center;
      margin-bottom: 28px;
    }
    .code-label {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 1.5px;
      color: #64748b;
      margin-bottom: 10px;
    }
    .otp-code {
      font-family: 'SF Mono', Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;
      font-size: 38px;
      font-weight: 700;
      letter-spacing: 8px;
      color: #38bdf8;
      display: inline-block;
      padding: 4px 12px;
    }
    .expiry-note {
      font-size: 13px;
      color: #64748b;
      text-align: center;
      margin-bottom: 24px;
    }
    .security-notice {
      background: rgba(30, 41, 59, 0.5);
      border-left: 3px solid #38bdf8;
      padding: 12px 16px;
      border-radius: 4px;
      font-size: 13px;
      color: #94a3b8;
      line-height: 1.5;
    }
    .footer {
      padding: 20px 32px;
      text-align: center;
      border-top: 1px solid #282d3d;
      font-size: 12px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <div class="logo">A</div>
      <h1 class="brand-name">Arcstep</h1>
    </div>
    <div class="content">
      <p class="greeting">${greeting}</p>
      <p class="lead-text">
        Welcome to Arcstep! To verify your email address and complete your account creation, please enter the following 6-digit verification code:
      </p>
      <div class="code-container">
        <div class="code-label">Verification Code</div>
        <div class="otp-code">${otp}</div>
      </div>
      <p class="expiry-note">⏱ This code is valid for <strong>10 minutes</strong>.</p>
      <div class="security-notice">
        If you did not request this email, please ignore it or contact support. Never share this code with anyone.
      </div>
    </div>
    <div class="footer">
      &copy; ${new Date().getFullYear()} Arcstep. Empowering your learning workflow.
    </div>
  </div>
</body>
</html>
  `;

  const textContent = `
Arcstep - Verification Code

${greeting}

Use the following 6-digit verification code to complete your Arcstep account signup:

${otp}

This code will expire in 10 minutes.
If you did not request this verification, please safely ignore this email.
`;

  try {
    const info = await transporter.sendMail({
      from: senderEmail,
      to: email,
      subject: `${otp} is your Arcstep verification code`,
      text: textContent,
      html: htmlContent
    });
    console.log(`[EMAIL SERVICE] Verification email sent to ${email} (MessageId: ${info.messageId})`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('[EMAIL SERVICE ERROR] Failed to send email via SMTP:', error);
    throw error;
  }
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Send a structured competition/event reminder email listing remaining items & approaching timeline phases.
 */
async function sendPlanReminderEmail(email, name = '', plan, summary = {}) {
  const transporter = createTransporter();
  if (!transporter) {
    console.warn('[PLAN REMINDER EMAIL] SMTP credentials not configured; skipping email dispatch.');
    return { success: false, skipped: true, reason: 'Email service is not configured on server.' };
  }

  const senderEmail = getSenderAddress(process.env.EMAIL_USER.trim());
  const greeting = name ? `Hi ${escapeHtml(name)},` : 'Hello,';
  const title = escapeHtml(plan.title || 'Scheduled Event');
  const countdownText = escapeHtml(summary.countdownText || 'Upcoming');
  const pendingPrep = Array.isArray(summary.pendingPrep) ? summary.pendingPrep : [];
  const pendingPhases = Array.isArray(summary.pendingPhases) ? summary.pendingPhases : [];

  const prepHtml = pendingPrep.length > 0
    ? pendingPrep.slice(0, 8).map(item => `<li style="margin-bottom:6px;">☐ ${escapeHtml(item.label)}</li>`).join('')
    : '<li style="color:#64748b;">All prep checklist items completed.</li>';

  const phasesHtml = pendingPhases.length > 0
    ? pendingPhases.slice(0, 6).map(ph => `<li style="margin-bottom:6px;"><strong>${escapeHtml(ph.date || '')} ${escapeHtml(ph.startTime || '')}–${escapeHtml(ph.endTime || '')}</strong> · ${escapeHtml(ph.title)}</li>`).join('')
    : '<li style="color:#64748b;">No remaining schedule phases.</li>';

  const htmlContent = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f2eb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#141413;">
  <div style="max-width:560px;margin:32px auto;background:#ffffff;border:1px solid #e5e2da;border-radius:4px;overflow:hidden;">
    <div style="padding:20px 24px;background:#141413;color:#ffffff;">
      <div style="font-family:monospace;font-size:11px;letter-spacing:1.4px;color:#fca5a5;margin-bottom:6px;">■ ARCSTEP MISSION REMINDER</div>
      <h1 style="margin:0;font-size:20px;line-height:1.3;">${title}</h1>
      <div style="margin-top:8px;font-family:monospace;font-size:12px;color:#e2e8f0;">STATUS: ${countdownText}</div>
    </div>
    <div style="padding:24px;">
      <p style="margin:0 0 16px;font-size:14px;">${greeting}</p>
      <p style="margin:0 0 18px;font-size:14px;color:#5c5b56;line-height:1.5;">
        Here is your scheduled check-in for <strong>${title}</strong> — items still left and upcoming timeline blocks:
      </p>
      <div style="margin-bottom:18px;padding:14px 16px;background:#fafaf9;border:1px solid #e5e2da;">
        <div style="font-family:monospace;font-size:11px;font-weight:700;letter-spacing:0.8px;margin-bottom:8px;color:#e03e2d;">THINGS LEFT (${pendingPrep.length})</div>
        <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.5;">${prepHtml}</ul>
      </div>
      <div style="margin-bottom:18px;padding:14px 16px;background:#fafaf9;border:1px solid #e5e2da;">
        <div style="font-family:monospace;font-size:11px;font-weight:700;letter-spacing:0.8px;margin-bottom:8px;color:#2563eb;">REMAINING TIMELINE PHASES (${pendingPhases.length})</div>
        <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.5;">${phasesHtml}</ul>
      </div>
    </div>
    <div style="padding:14px 24px;background:#fafaf9;border-top:1px solid #e5e2da;font-family:monospace;font-size:11px;color:#8c8a82;">
      Arcstep Competition & Event Planner
    </div>
  </div>
</body>
</html>`;

  const textLines = [
    `Arcstep Mission Reminder: ${plan.title}`,
    `Status: ${summary.countdownText || 'Upcoming'}`,
    '',
    `Checklist items left (${pendingPrep.length}):`,
    ...pendingPrep.slice(0, 8).map(i => ` - [ ] ${i.label}`),
    '',
    `Remaining timeline phases (${pendingPhases.length}):`,
    ...pendingPhases.slice(0, 6).map(p => ` - ${p.date || ''} ${p.startTime || ''}–${p.endTime || ''}: ${p.title}`)
  ];

  const info = await transporter.sendMail({
    from: senderEmail,
    to: email,
    subject: `[Arcstep Reminder] ${plan.title} (${summary.countdownText || 'Upcoming'})`,
    text: textLines.join('\n'),
    html: htmlContent
  });

  return { success: true, messageId: info.messageId };
}

module.exports = {
  generateOTP,
  sendVerificationEmail,
  sendPlanReminderEmail,
  createTransporter
};

import nodemailer from 'nodemailer';
import { logger } from '../lib/logger';

// ─── Transport Priority ────────────────────────────────────────────────────────
// 1. Generic SMTP  (SMTP_HOST + SMTP_USER + SMTP_PASS)  ← primary
//    Works with any provider: Gmail, Brevo, Mailgun, SendGrid, etc.
// 2. Resend API    (RESEND_API_KEY + RESEND_FROM_EMAIL) ← fallback
// ─────────────────────────────────────────────────────────────────────────────

const DEFAULT_BRAND_EMAIL = 'admin.riskrule@gmail.com';
const DEFAULT_PUBLIC_APP_URL = 'https://www.riskrule.in';
const NON_DELIVERABLE_EXACT_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
]);
const NON_DELIVERABLE_TLDS = ['.test', '.invalid', '.localhost', '.local'];

// ── Generic / Gmail SMTP transporter (lazy-init, cached per credential tuple) ─
let smtpTransporter: ReturnType<typeof nodemailer.createTransport> | null = null;
let cachedSmtpKey = '';

function getSmtpTransporter() {
  // Read env vars at runtime (not at module import time) so dotenv always wins
  const host = (process.env.SMTP_HOST || (process.env.GMAIL_USER ? 'smtp.gmail.com' : '')).trim();
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = (process.env.SMTP_USER || process.env.GMAIL_USER || '').trim();
  const pass = (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '').trim();
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  if (!user || !pass) return null;

  const cacheKey = `${host}|${port}|${secure}|${user}|${pass}`;
  if (smtpTransporter && cachedSmtpKey === cacheKey) return smtpTransporter;

  const timeouts = {
    connectionTimeout: 4000,
    greetingTimeout: 4000,
    socketTimeout: 5000,
  };

  if (host === 'smtp.gmail.com' || (!host && user.endsWith('@gmail.com'))) {
    smtpTransporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user, pass },
      ...timeouts,
    });
  } else {
    smtpTransporter = nodemailer.createTransport({
      host: host || 'smtp.gmail.com',
      port,
      secure,
      auth: { user, pass },
      requireTLS: !secure,
      ...timeouts,
    });
  }

  cachedSmtpKey = cacheKey;
  return smtpTransporter;
}

// ── Resend client (lazy-init, cached) ─────────────────────────────────────────
let resendClient: any = null;

function getResendClient() {
  if (resendClient) return resendClient;
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Resend } = require('resend');
    resendClient = new Resend(apiKey);
    return resendClient;
  } catch {
    logger.warn('[EmailService] Failed to initialize Resend client');
    return null;
  }
}

export function resolvePublicAppUrl(rawCandidate?: string): string {
  const candidate = (rawCandidate ?? process.env.EMAIL_PUBLIC_URL ?? process.env.EXTERNAL_FRONTEND_URL ?? '').trim();
  if (!candidate) return DEFAULT_PUBLIC_APP_URL;

  try {
    const parsed = new URL(candidate);
    const isHttpsOrHttp = parsed.protocol === 'https:' || parsed.protocol === 'http:';
    const isLocalHost = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (!isHttpsOrHttp || isLocalHost) {
      return DEFAULT_PUBLIC_APP_URL;
    }
    return parsed.origin;
  } catch {
    return DEFAULT_PUBLIC_APP_URL;
  }
}

export function getSupportEmail(): string {
  return (
    process.env.SUPPORT_EMAIL ||
    process.env.SMTP_FROM_EMAIL ||
    process.env.SMTP_USER ||
    process.env.GMAIL_USER ||
    DEFAULT_BRAND_EMAIL
  ).trim();
}

export function isDeliverableRecipientEmail(
  email: string,
  options?: { isSyntheticEmail?: boolean; allowTestDomains?: boolean },
): boolean {
  if (options?.isSyntheticEmail) return false;

  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf('@');
  if (atIndex <= 0 || atIndex === normalized.length - 1) return false;

  if (options?.allowTestDomains || process.env.ALLOW_TEST_EMAIL_SEND === 'true') {
    return true;
  }

  const domain = normalized.slice(atIndex + 1);
  if (NON_DELIVERABLE_EXACT_DOMAINS.has(domain)) return false;
  if (NON_DELIVERABLE_TLDS.some((tld) => domain.endsWith(tld))) return false;
  return true;
}

function stripHeaderNewlines(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  label: string;
}): Promise<boolean> {
  const fromName = stripHeaderNewlines(process.env.EMAIL_FROM_NAME || 'RiskRule') || 'RiskRule';
  const fromEmail = stripHeaderNewlines(
    process.env.SMTP_FROM_EMAIL ||
    process.env.SMTP_USER ||
    process.env.GMAIL_USER ||
    DEFAULT_BRAND_EMAIL
  );
  const safeTo = stripHeaderNewlines(params.to);
  const safeSubject = stripHeaderNewlines(params.subject);

  // ── 1. Generic / Gmail SMTP ────────────────────────────────────────────────
  const transport = getSmtpTransporter();
  if (transport) {
    try {
      await transport.sendMail({
        from: `"${fromName}" <${fromEmail}>`,
        to: safeTo,
        subject: safeSubject,
        html: params.html,
        text: params.text,
      });
      logger.info(`[EmailService] ${params.label} sent via SMTP to ${safeTo.substring(0, 3)}***`);
      return true;
    } catch (err: any) {
      logger.error(`[EmailService] ${params.label} SMTP send failed`, { code: err?.code, message: err?.message });
    }
  }

  // ── 2. Resend API ──────────────────────────────────────────────────────────
  const resendSender = stripHeaderNewlines(process.env.RESEND_FROM_EMAIL || '');
  const resend = resendSender ? getResendClient() : null;
  if (resend) {
    try {
      const { error } = await resend.emails.send({
        from: `${fromName} <${resendSender}>`,
        to: [safeTo],
        subject: safeSubject,
        html: params.html,
        text: params.text,
      });
      if (error) {
        logger.error(`[EmailService] ${params.label} Resend send failed`, { name: error.name });
        return false;
      }
      logger.info(`[EmailService] ${params.label} sent via Resend to ${safeTo.substring(0, 3)}***`);
      return true;
    } catch (err: any) {
      logger.error(`[EmailService] ${params.label} Resend send failed`, { name: err?.name });
    }
  }

  logger.warn(`[EmailService] No active email transport delivered ${params.label}.`);
  return false;
}


export async function sendPasswordResetEmail(
  to: string,
  name: string | null,
  resetUrl: string,
  expiryMinutes: number = 5
): Promise<boolean> {
  const displayName = name || 'there';
  const html = buildResetEmailHtml(escapeHtml(displayName), escapeHtml(resetUrl), expiryMinutes);
  const text = buildResetEmailText(displayName, resetUrl, expiryMinutes);

  return sendTransactionalEmail({
    to,
    subject: 'Reset your RiskRule password',
    html,
    text,
    label: 'Password reset email',
  });
}

export interface TemporaryPasswordEmailInput {
  to: string;
  name?: string | null;
  tempPassword: string;
  expiryMinutes?: number;
  isOrgAccount?: boolean;
}

export function buildTemporaryPasswordEmailText(params: {
  firstName: string;
  tempPassword: string;
  loginUrl: string;
  expiryMinutes: number;
  supportEmail: string;
}): string {
  return `Hi ${params.firstName},

We received a request to reset your RiskRule password.

Use this one-time temporary password to sign in:
${params.tempPassword}

Next steps:
1. Sign in here: ${params.loginUrl}
2. Enter your email and the temporary password above.
3. Update your password when prompted before accessing your workspace.

This temporary password expires in ${params.expiryMinutes} minutes and can only be used once.
Your existing password remains active until you sign in with this temporary password. If you didn't request this, you can safely ignore this email.

— Team RiskRule
Need help? Contact ${params.supportEmail}`;
}

export function buildTemporaryPasswordEmailHtml(params: {
  firstName: string;
  tempPassword: string;
  loginUrl: string;
  expiryMinutes: number;
  supportEmail: string;
  appUrl: string;
}): string {
  const safeFirstName = escapeHtml(params.firstName);
  const safeTempPassword = escapeHtml(params.tempPassword);
  const safeLoginUrl = escapeHtml(params.loginUrl);
  const safeSupportEmail = escapeHtml(params.supportEmail);
  const safeAppUrl = escapeHtml(params.appUrl);
  const safeLogoUrl = escapeHtml(`${params.appUrl}/icon-192x192.png`);
  const safeDomainLabel = escapeHtml(params.appUrl.replace(/^https?:\/\//, ''));

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Your temporary RiskRule password</title>
</head>
<body style="margin:0;padding:0;background-color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F8FAFC;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:20px 28px;border-bottom:1px solid #E2E8F0;background-color:#F8FAFC;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td valign="middle">
                    <table role="presentation" cellpadding="0" cellspacing="0">
                      <tr>
                        <td valign="middle" style="padding-right:10px;">
                          <img src="${safeLogoUrl}" alt="RiskRule Logo" width="32" height="32" style="display:block;border-radius:8px;border:1px solid #E2E8F0;" />
                        </td>
                        <td valign="middle" style="font-size:18px;font-weight:700;letter-spacing:-0.02em;color:#0F172A;">
                          Risk<span style="color:#B91C1C;">Rule</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#FEF3C7;border:1px solid #FDE68A;font-size:11px;font-weight:600;color:#92400E;">
                      Expires in ${params.expiryMinutes} min
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:32px 28px 24px 28px;">
              <h1 style="margin:0 0 12px 0;font-size:22px;font-weight:700;line-height:1.25;letter-spacing:-0.02em;color:#0F172A;">
                Your temporary password
              </h1>
              <p style="margin:0 0 20px 0;font-size:15px;line-height:1.65;color:#475569;">
                Hi ${safeFirstName}, use this one-time temporary password to sign in to your RiskRule account. You will be asked to choose a new personal password right after signing in.
              </p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;margin-bottom:22px;">
                <tr>
                  <td align="center" style="padding:18px 20px;">
                    <p style="margin:0 0 6px 0;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#64748B;">
                      Temporary Password
                    </p>
                    <p style="margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:22px;font-weight:700;letter-spacing:0.08em;color:#0F172A;">
                      ${safeTempPassword}
                    </p>
                  </td>
                </tr>
              </table>

              <table role="presentation" cellpadding="0" cellspacing="0" style="margin-bottom:22px;">
                <tr>
                  <td align="center" bgcolor="#0F172A" style="border-radius:10px;">
                    <a href="${safeLoginUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 26px;font-size:14.5px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px;">
                      Sign in with Temporary Password &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:0;font-size:12.5px;line-height:1.6;color:#64748B;border-top:1px solid #E2E8F0;padding-top:16px;">
                This temporary password expires in <strong>${params.expiryMinutes} minutes</strong> and can only be used once. Your existing password remains unchanged unless you sign in with this temporary password. If you didn&apos;t request this, you can safely ignore this email.
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding:20px 28px;background-color:#F8FAFC;border-top:1px solid #E2E8F0;">
              <p style="margin:0 0 6px 0;font-size:13.5px;font-weight:600;color:#0F172A;">
                &mdash; Team RiskRule
              </p>
              <p style="margin:0 0 8px 0;font-size:12px;line-height:1.6;color:#64748B;">
                Need help? Contact
                <a href="mailto:${safeSupportEmail}" style="color:#047857;text-decoration:none;">${safeSupportEmail}</a>
                &middot;
                <a href="${safeAppUrl}/privacy" style="color:#047857;text-decoration:none;">Privacy</a>
              </p>
              <p style="margin:0;font-size:11.5px;color:#94A3B8;">
                &copy; ${new Date().getFullYear()} RiskRule &middot; ${safeDomainLabel}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Sends a one-time temporary password email for forgotten password recovery.
 */
export async function sendTemporaryPasswordEmail(input: TemporaryPasswordEmailInput): Promise<boolean> {
  const expiryMinutes = input.expiryMinutes ?? 15;
  const firstName = resolveFirstName(input.name);
  const appUrl = resolvePublicAppUrl();
  const loginPath = input.isOrgAccount ? '/org/login' : '/login';
  const loginUrl = `${appUrl}${loginPath}`;
  const supportEmail = getSupportEmail();

  const html = buildTemporaryPasswordEmailHtml({
    firstName,
    tempPassword: input.tempPassword,
    loginUrl,
    expiryMinutes,
    supportEmail,
    appUrl,
  });
  const text = buildTemporaryPasswordEmailText({
    firstName,
    tempPassword: input.tempPassword,
    loginUrl,
    expiryMinutes,
    supportEmail,
  });

  return sendTransactionalEmail({
    to: input.to,
    subject: 'Your temporary RiskRule password',
    html,
    text,
    label: 'Temporary password email',
  });
}

export interface SignupVerificationOtpEmailInput {
  to: string;
  name?: string | null;
  code: string;
  expiryMinutes?: number;
}

export function buildSignupVerificationOtpText(params: {
  firstName: string;
  code: string;
  expiryMinutes: number;
  supportEmail: string;
}): string {
  return `Hi ${params.firstName},

Use this 6-digit verification code to confirm your email address and finish creating your RiskRule account:

${params.code}

This code expires in ${params.expiryMinutes} minutes. Do not share it with anyone.
If you didn't start a RiskRule registration, you can safely ignore this email.

— Team RiskRule
Need help? Contact ${params.supportEmail}`;
}

export function buildSignupVerificationOtpHtml(params: {
  firstName: string;
  code: string;
  expiryMinutes: number;
  supportEmail: string;
  appUrl: string;
}): string {
  const safeFirstName = escapeHtml(params.firstName);
  const safeCode = escapeHtml(params.code);
  const safeSupportEmail = escapeHtml(params.supportEmail);
  const safeAppUrl = escapeHtml(params.appUrl);
  const safeLogoUrl = escapeHtml(`${params.appUrl}/icon-192x192.png`);
  const safeDomainLabel = escapeHtml(params.appUrl.replace(/^https?:\/\//, ''));

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verify your RiskRule email</title>
</head>
<body style="margin:0;padding:0;background-color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F8FAFC;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:20px 28px;border-bottom:1px solid #E2E8F0;background-color:#F8FAFC;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td valign="middle">
                    <table role="presentation" cellpadding="0" cellspacing="0">
                      <tr>
                        <td valign="middle" style="padding-right:10px;">
                          <img src="${safeLogoUrl}" alt="RiskRule Logo" width="32" height="32" style="display:block;border-radius:8px;border:1px solid #E2E8F0;" />
                        </td>
                        <td valign="middle" style="font-size:18px;font-weight:700;letter-spacing:-0.02em;color:#0F172A;">
                          Risk<span style="color:#B91C1C;">Rule</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#DCFCE7;border:1px solid #BBF7D0;font-size:11px;font-weight:600;color:#166534;">
                      Expires in ${params.expiryMinutes} min
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:32px 28px 24px 28px;">
              <h1 style="margin:0 0 12px 0;font-size:22px;font-weight:700;line-height:1.25;letter-spacing:-0.02em;color:#0F172A;">
                Confirm your email address
              </h1>
              <p style="margin:0 0 20px 0;font-size:15px;line-height:1.65;color:#475569;">
                Hi ${safeFirstName}, enter this verification code on the signup page to verify your email and activate your RiskRule account.
              </p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;margin-bottom:22px;">
                <tr>
                  <td align="center" style="padding:20px;">
                    <p style="margin:0 0 6px 0;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#64748B;">
                      Verification Code
                    </p>
                    <p style="margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:30px;font-weight:700;letter-spacing:0.22em;color:#0F172A;">
                      ${safeCode}
                    </p>
                  </td>
                </tr>
              </table>

              <p style="margin:0;font-size:12.5px;line-height:1.6;color:#64748B;border-top:1px solid #E2E8F0;padding-top:16px;">
                This verification code expires in <strong>${params.expiryMinutes} minutes</strong>. Never share this code with anyone. If you didn&apos;t request this code, you can safely ignore this email.
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding:20px 28px;background-color:#F8FAFC;border-top:1px solid #E2E8F0;">
              <p style="margin:0 0 6px 0;font-size:13.5px;font-weight:600;color:#0F172A;">
                &mdash; Team RiskRule
              </p>
              <p style="margin:0 0 8px 0;font-size:12px;line-height:1.6;color:#64748B;">
                Need help? Contact
                <a href="mailto:${safeSupportEmail}" style="color:#047857;text-decoration:none;">${safeSupportEmail}</a>
                &middot;
                <a href="${safeAppUrl}/privacy" style="color:#047857;text-decoration:none;">Privacy</a>
              </p>
              <p style="margin:0;font-size:11.5px;color:#94A3B8;">
                &copy; ${new Date().getFullYear()} RiskRule &middot; ${safeDomainLabel}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Sends a 6-digit verification OTP during trader registration so throwaway/unowned emails cannot sign up.
 */
export async function sendSignupVerificationOtpEmail(input: SignupVerificationOtpEmailInput): Promise<boolean> {
  const expiryMinutes = input.expiryMinutes ?? 10;
  const firstName = resolveFirstName(input.name);
  const appUrl = resolvePublicAppUrl();
  const supportEmail = getSupportEmail();

  if (!isDeliverableRecipientEmail(input.to)) {
    return false;
  }

  const html = buildSignupVerificationOtpHtml({
    firstName,
    code: input.code,
    expiryMinutes,
    supportEmail,
    appUrl,
  });
  const text = buildSignupVerificationOtpText({
    firstName,
    code: input.code,
    expiryMinutes,
    supportEmail,
  });

  return sendTransactionalEmail({
    to: input.to,
    subject: 'Verify your RiskRule email — verification code',
    html,
    text,
    label: 'Signup verification OTP email',
  });
}

export interface WelcomeEmailInput {
  to: string;
  name?: string | null;
  isSyntheticEmail?: boolean;
  organization?: {
    name: string;
    orgCode: string;
  } | null;
}

function resolveFirstName(name?: string | null): string {
  const trimmed = (name || '').trim();
  if (!trimmed) return 'there';
  return trimmed.split(/\s+/)[0] || 'there';
}

/**
 * Builds the branded plain-text welcome email for new registrations.
 */
export function buildWelcomeEmailText(params: {
  firstName: string;
  email: string;
  appUrl: string;
  supportEmail: string;
  organization?: { name: string; orgCode: string } | null;
}): string {
  const dashboardUrl = params.organization ? `${params.appUrl}/app/org` : `${params.appUrl}/app`;
  const accountLine = params.organization
    ? `Your RiskRule Academy workspace for "${params.organization.name}" (Org Code: ${params.organization.orgCode}) and your owner account (${params.email}) are ready on a 14-day trial.`
    : `Your RiskRule trading journal account (${params.email}) is active on the free Starter plan.`;

  return `Welcome to RiskRule, ${params.firstName}!

${accountLine}

Get started in 2 minutes:
1. Set your daily risk limits (daily loss limit and max trades per day).
2. Import fills from Dhan, Angel One, or Delta Exchange — or log trades manually.
3. Review every session with Lunar AI for clear post-market debriefs.

Open your dashboard:
${dashboardUrl}

RiskRule is a read-only trading journal and analytics workspace. We never place orders or provide investment advice.

— Team RiskRule
Need help? Contact ${params.supportEmail}
© ${new Date().getFullYear()} RiskRule · ${params.appUrl.replace(/^https?:\/\//, '')}`;
}

/**
 * Builds the branded HTML welcome email featuring the RiskRule logo and brand footer.
 */
export function buildWelcomeEmailHtml(params: {
  firstName: string;
  email: string;
  appUrl: string;
  supportEmail: string;
  organization?: { name: string; orgCode: string } | null;
}): string {
  const safeFirstName = escapeHtml(params.firstName);
  const safeEmail = escapeHtml(params.email);
  const safeAppUrl = escapeHtml(params.appUrl);
  const safeLogoUrl = escapeHtml(`${params.appUrl}/icon-192x192.png`);
  const safeSupportEmail = escapeHtml(params.supportEmail);
  const dashboardUrl = escapeHtml(params.organization ? `${params.appUrl}/app/org` : `${params.appUrl}/app`);
  const safeDomainLabel = escapeHtml(params.appUrl.replace(/^https?:\/\//, ''));
  const badgeText = params.organization ? 'Academy Trial Active' : 'Account Active';

  const introCopy = params.organization
    ? `Your RiskRule organization workspace for <strong>${escapeHtml(params.organization.name)}</strong> (Org Code: <code style="background:#F1F5F9;padding:2px 6px;border-radius:5px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#0F172A;">${escapeHtml(params.organization.orgCode)}</code>) and owner account (<strong style="color:#0F172A;">${safeEmail}</strong>) are ready on a 14-day trial.`
    : `Your trading journal account (<strong style="color:#0F172A;">${safeEmail}</strong>) is ready. RiskRule helps you see what you kept after charges, catch rule breaks early, and review every session clearly.`;

  const stepThreeCopy = params.organization
    ? '<strong style="color:#047857;">3. Onboard your traders:</strong> Create batches, set template risk rules, and review student discipline.'
    : '<strong style="color:#047857;">3. Review with Lunar AI:</strong> Run a pre-market plan or post-market debrief on your own fills.';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to RiskRule</title>
</head>
<body style="margin:0;padding:0;background-color:#F8FAFC;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F8FAFC;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:20px 28px;border-bottom:1px solid #E2E8F0;background-color:#F8FAFC;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td valign="middle">
                    <table role="presentation" cellpadding="0" cellspacing="0">
                      <tr>
                        <td valign="middle" style="padding-right:10px;">
                          <img
                            src="${safeLogoUrl}"
                            alt="RiskRule Logo"
                            width="32"
                            height="32"
                            style="display:block;border-radius:8px;border:1px solid #E2E8F0;"
                          />
                        </td>
                        <td valign="middle" style="font-size:18px;font-weight:700;letter-spacing:-0.02em;color:#0F172A;">
                          Risk<span style="color:#B91C1C;">Rule</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#ECFDF5;border:1px solid #A7F3D0;font-size:11px;font-weight:600;color:#047857;">
                      ${badgeText}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:32px 28px 24px 28px;">
              <h1 style="margin:0 0 12px 0;font-size:22px;font-weight:700;line-height:1.25;letter-spacing:-0.02em;color:#0F172A;">
                Welcome to RiskRule, ${safeFirstName}
              </h1>
              <p style="margin:0 0 22px 0;font-size:15px;line-height:1.65;color:#475569;">
                ${introCopy}
              </p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;margin-bottom:24px;">
                <tr>
                  <td style="padding:18px 20px;">
                    <p style="margin:0 0 12px 0;font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#64748B;">
                      Get started in 2 minutes
                    </p>
                    <p style="margin:0 0 10px 0;font-size:14px;line-height:1.55;color:#334155;">
                      <strong style="color:#047857;">1. Set your rules:</strong> Configure your daily loss limit and max trades per day.
                    </p>
                    <p style="margin:0 0 10px 0;font-size:14px;line-height:1.55;color:#334155;">
                      <strong style="color:#047857;">2. Import or log trades:</strong> Connect Dhan, Angel One, Delta Exchange, or enter trades manually.
                    </p>
                    <p style="margin:0;font-size:14px;line-height:1.55;color:#334155;">
                      ${stepThreeCopy}
                    </p>
                  </td>
                </tr>
              </table>

              <table role="presentation" cellpadding="0" cellspacing="0" style="margin-bottom:22px;">
                <tr>
                  <td align="center" bgcolor="#22C55E" style="border-radius:10px;">
                    <a
                      href="${dashboardUrl}"
                      target="_blank"
                      rel="noopener noreferrer"
                      style="display:inline-block;padding:12px 26px;font-size:14.5px;font-weight:700;color:#0F172A;text-decoration:none;border-radius:10px;"
                    >
                      Open Your Dashboard &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:0;font-size:12.5px;line-height:1.6;color:#64748B;border-top:1px solid #E2E8F0;padding-top:16px;">
                RiskRule is a read-only trading journal and analytics workspace. We never place orders, access broker passwords directly, or give investment advice.
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding:20px 28px;background-color:#F8FAFC;border-top:1px solid #E2E8F0;">
              <p style="margin:0 0 6px 0;font-size:13.5px;font-weight:600;color:#0F172A;">
                &mdash; Team RiskRule
              </p>
              <p style="margin:0 0 8px 0;font-size:12px;line-height:1.6;color:#64748B;">
                Need help? Contact
                <a href="mailto:${safeSupportEmail}" style="color:#047857;text-decoration:none;">${safeSupportEmail}</a>
                &middot;
                <a href="${safeAppUrl}/features" style="color:#047857;text-decoration:none;">Features</a>
                &middot;
                <a href="${safeAppUrl}/privacy" style="color:#047857;text-decoration:none;">Privacy</a>
              </p>
              <p style="margin:0;font-size:11.5px;color:#94A3B8;">
                &copy; ${new Date().getFullYear()} RiskRule &middot; ${safeDomainLabel}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Sends a branded welcome email after successful user/org registration.
 * Skips synthetic student accounts and non-deliverable test domains.
 */
export async function sendWelcomeEmail(input: WelcomeEmailInput): Promise<boolean> {
  if (process.env.NODE_ENV === 'test' && process.env.ALLOW_TEST_EMAIL_SEND !== 'true') {
    return false;
  }
  if (!isDeliverableRecipientEmail(input.to, { isSyntheticEmail: input.isSyntheticEmail })) {
    return false;
  }

  const firstName = resolveFirstName(input.name);
  const appUrl = resolvePublicAppUrl();
  const supportEmail = getSupportEmail();

  const subject = input.organization
    ? `Welcome to RiskRule, ${firstName} — your ${input.organization.name} workspace is ready`
    : 'Welcome to RiskRule — your trading journal is ready';

  const html = buildWelcomeEmailHtml({
    firstName,
    email: input.to,
    appUrl,
    supportEmail,
    organization: input.organization,
  });

  const text = buildWelcomeEmailText({
    firstName,
    email: input.to,
    appUrl,
    supportEmail,
    organization: input.organization,
  });

  return sendTransactionalEmail({
    to: input.to,
    subject,
    html,
    text,
    label: 'Welcome email',
  });
}

/**
 * Triggers the welcome email without blocking local signups, while waiting briefly
 * on serverless runtimes (Vercel) so delivery completes before function freeze.
 */
export async function dispatchWelcomeEmailOnSignup(input: WelcomeEmailInput): Promise<void> {
  try {
    const task = sendWelcomeEmail(input).catch((err: any) => {
      logger.warn('[EmailService] Non-fatal welcome email error', { message: err?.message });
      return false;
    });

    if (process.env.VERCEL === '1') {
      await Promise.race([
        task,
        new Promise<void>((resolve) => setTimeout(resolve, 2500)),
      ]);
    } else {
      void task;
    }
  } catch {
    // Welcome email failure must never break registration.
  }
}

function escapeHtml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}
// ─── Plain Text Fallback ──────────────────────────────────────────────────────

function buildResetEmailText(name: string, resetUrl: string, expiryMinutes: number): string {
  return `Hi ${name},

We received a request to reset your RiskRule password.

Reset your password by visiting this link:
${resetUrl}

This link will expire in ${expiryMinutes} minutes.

If you didn't request this, you can safely ignore this email. Your password will remain unchanged.

— RiskRule

This is an automated message. Please do not reply.
If you need help, contact admin.riskrule@gmail.com`;
}

// ─── Minimal, Professional HTML Email Template ────────────────────────────────
// Design: GitHub / Stripe / Linear style — clean, minimal, professional.
// No heavy gradients, no unnecessary graphics. Works in dark and light mode.

function buildResetEmailHtml(name: string, resetUrl: string, expiryMinutes: number): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>Reset your RiskRule password</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![endif]-->
  <style>
    :root { color-scheme: light dark; }

    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background-color: #f6f6f6;
      color: #1a1a1a;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }

    @media (prefers-color-scheme: dark) {
      body { background-color: #111111 !important; color: #e5e5e5 !important; }
      .outer-bg { background-color: #111111 !important; }
      .card { background-color: #1a1a1a !important; border-color: #2a2a2a !important; }
      .heading { color: #f0f0f0 !important; }
      .body-text { color: #b0b0b0 !important; }
      .muted-text { color: #777777 !important; }
      .divider { border-color: #2a2a2a !important; }
      .footer-text { color: #666666 !important; }
      .url-text { color: #818cf8 !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;">
  <div class="outer-bg" style="background-color:#f6f6f6;padding:48px 20px;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:520px;margin:0 auto;">

      <!-- Logo -->
      <tr>
        <td style="padding-bottom:28px;text-align:center;">
          <span class="heading" style="font-size:22px;font-weight:700;color:#1a1a1a;letter-spacing:-0.3px;">
            RiskRule
          </span>
        </td>
      </tr>

      <!-- Card -->
      <tr>
        <td>
          <div class="card" style="background-color:#ffffff;border:1px solid #e8e8e8;border-radius:12px;overflow:hidden;">
            <div style="padding:40px 36px;">

              <!-- Heading -->
              <h1 class="heading" style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 16px 0;letter-spacing:-0.2px;">
                Reset your password
              </h1>

              <!-- Body -->
              <p class="body-text" style="font-size:15px;line-height:1.7;color:#4a4a4a;margin:0 0 24px 0;">
                Hi ${name}, we received a request to reset the password for your RiskRule account. Click the button below to choose a new password.
              </p>

              <!-- CTA Button -->
              <div style="margin:0 0 24px 0;">
                <a href="${resetUrl}" target="_blank" rel="noopener noreferrer"
                   style="display:inline-block;background-color:#111111;color:#ffffff;font-size:14px;font-weight:600;padding:12px 32px;border-radius:8px;text-decoration:none;letter-spacing:0.1px;">
                  Reset Password
                </a>
              </div>

              <!-- Expiry -->
              <p class="muted-text" style="font-size:13px;color:#888888;line-height:1.6;margin:0 0 20px 0;">
                This link will expire in <strong>${expiryMinutes} minutes</strong>.
              </p>

              <!-- Divider -->
              <hr class="divider" style="border:none;border-top:1px solid #eeeeee;margin:20px 0;">

              <!-- Security Notice -->
              <p class="muted-text" style="font-size:13px;color:#888888;line-height:1.6;margin:0 0 16px 0;">
                If you didn't request this, you can safely ignore this email. Your password will not be changed.
              </p>

              <!-- Fallback URL -->
              <p class="muted-text" style="font-size:12px;color:#aaaaaa;line-height:1.5;word-break:break-all;margin:0;">
                If the button doesn't work, paste this URL into your browser:<br>
                <a href="${resetUrl}" class="url-text" style="color:#6366f1;text-decoration:none;">${resetUrl}</a>
              </p>

            </div>
          </div>
        </td>
      </tr>

      <!-- Footer -->
      <tr>
        <td style="padding-top:24px;text-align:center;">
          <p class="footer-text" style="font-size:12px;color:#999999;line-height:1.6;margin:0 0 4px 0;">
            &copy; ${new Date().getFullYear()} RiskRule &middot; Trading Risk Management
          </p>
          <p class="footer-text" style="font-size:12px;color:#999999;line-height:1.6;margin:0;">
            Need help? Contact <a href="mailto:admin.riskrule@gmail.com" style="color:#6366f1;text-decoration:none;">admin.riskrule@gmail.com</a>
          </p>
        </td>
      </tr>

    </table>
  </div>
</body>
</html>`;
}

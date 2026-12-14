import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { signAccessToken } from '../lib/jwt';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticate, authenticateAccountRecovery, AuthRequest } from '../middleware/auth';
import { lockService } from '../services/lockService';
import { config } from '../config/env';
import {
  dispatchWelcomeEmailOnSignup,
  sendSignupVerificationOtpEmail,
  sendTemporaryPasswordEmail,
} from '../services/emailService';
import { emitCrmEvent } from '../services/crmWebhook';
import { logger } from '../lib/logger';
import { cache } from '../lib/redis';
import { userAuthCache, orgScopeKey, invalidateUserAuthCache } from '../lib/runtimeCache';
import {
  isValidEmailFormat,
  isDisposableEmail,
  verifyEmailDomainDeliverable,
  findExistingUserByCanonicalEmail,
} from '../lib/disposableEmail';
import { normalizePhoneNumber, validatePhone, validatePhoneDetailed } from '../lib/phoneValidation';
import { generateReferralCode } from '../domain/affiliate';
import {
  canUseEmailPasswordReset,
  generateTemporaryPassword,
  normalizeOrgCode,
  normalizeOrgLoginId,
  validateOrgPassword,
} from '../lib/orgAuth';
import { isOrgSessionActive } from '../lib/orgScope';
import { canAccessExpiredOrgBilling, effectiveOrganizationStatus, orgEntitlementSelect } from '../lib/orgEntitlements';
import { createRateLimitMiddleware } from '../middleware/rateLimiters';

const router = Router();

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000, // L-2 fix: 7 days (reduced from 30)
};

const CLEAR_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
};

const TEMP_PASSWORD_PREFIX = 'temp:';
const TEMP_PASSWORD_EXPIRY_MINUTES = 15;
const TEMP_PASSWORD_EXPIRY_MS = TEMP_PASSWORD_EXPIRY_MINUTES * 60 * 1000;
const MAX_TEMP_PASSWORD_ATTEMPTS = 5;
const DUMMY_BCRYPT_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEeO9Q9c1gW4Y9t5U3n4o6h5Q2l8Q2x9r7K';

const forgotPasswordLimiter = createRateLimitMiddleware({
  prefix: 'forgot-pwd',
  maxRequests: 5,
  windowMs: 15 * 60_000,
  scope: 'ip',
  message: 'Too many password reset requests. Please wait 15 minutes and try again.',
});

const passwordChangeLimiter = createRateLimitMiddleware({
  prefix: 'pwd-change',
  maxRequests: 10,
  windowMs: 15 * 60_000,
  scope: 'userOrIp',
  message: 'Too many password update attempts. Please wait a moment and try again.',
});

type PasswordCheckResult =
  | { matched: false }
  | { matched: true; usedTempPassword: false }
  | { matched: true; usedTempPassword: true; tempRecordId: string; tempHash: string };

async function verifyPasswordOrTemp(
  user: { id: string; password: string; mustChangePassword: boolean },
  candidatePassword: string,
): Promise<PasswordCheckResult> {
  const matchesPermanent = await bcrypt.compare(candidatePassword, user.password);
  if (matchesPermanent) {
    if (!user.mustChangePassword) {
      await prisma.passwordResetToken.deleteMany({
        where: { userId: user.id, tokenHash: { startsWith: TEMP_PASSWORD_PREFIX } },
      }).catch(() => {});
      await cache.del(`pwd-temp-attempts:${user.id}`).catch(() => {});
  invalidateUserAuthCache(user.id);
    }
    return { matched: true, usedTempPassword: false };
  }

  const now = new Date();
  const tempRecord = await prisma.passwordResetToken.findFirst({
    where: {
      userId: user.id,
      tokenHash: { startsWith: TEMP_PASSWORD_PREFIX },
      expiresAt: { gt: now },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!tempRecord) {
    return { matched: false };
  }

  const attemptKey = `pwd-temp-attempts:${user.id}`;
  const attempts = Number((await cache.get(attemptKey)) || '0');
  if (Number.isFinite(attempts) && attempts >= MAX_TEMP_PASSWORD_ATTEMPTS) {
    await prisma.passwordResetToken.deleteMany({
      where: { userId: user.id, tokenHash: { startsWith: TEMP_PASSWORD_PREFIX } },
    }).catch(() => {});
    return { matched: false };
  }

  const tempHash = tempRecord.tokenHash.slice(TEMP_PASSWORD_PREFIX.length);
  const matchesTemp = await bcrypt.compare(candidatePassword, tempHash);
  if (!matchesTemp) {
    const nextAttempts = (Number.isFinite(attempts) ? attempts : 0) + 1;
    await cache.setex(attemptKey, TEMP_PASSWORD_EXPIRY_MINUTES * 60, String(nextAttempts)).catch(() => {});
    if (nextAttempts >= MAX_TEMP_PASSWORD_ATTEMPTS) {
      await prisma.passwordResetToken.deleteMany({
        where: { userId: user.id, tokenHash: { startsWith: TEMP_PASSWORD_PREFIX } },
      }).catch(() => {});
    }
    return { matched: false };
  }

  return { matched: true, usedTempPassword: true, tempRecordId: tempRecord.id, tempHash };
}

async function activateTempPasswordSession(params: {
  userId: string;
  tempRecordId: string;
  tempHash: string;
  ip: string;
  userAgent: string;
}) {
  const updatedUser = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${params.userId}::uuid FOR UPDATE`;
    const now = new Date();
    const claimed = await tx.passwordResetToken.deleteMany({
      where: { id: params.tempRecordId, expiresAt: { gt: now } },
    });
    if (claimed.count !== 1) return null;

    const updated = await tx.user.update({
      where: { id: params.userId },
      data: {
        password: params.tempHash,
        mustChangePassword: true,
        tokenVersion: { increment: 1 },
        updatedAt: now,
      },
    });

    await tx.passwordResetToken.deleteMany({ where: { userId: params.userId } });
    await tx.auditLog.create({
      data: {
        adminId: params.userId,
        action: 'TEMP_PASSWORD_SIGN_IN',
        targetType: 'USER',
        targetId: params.userId,
        details: JSON.stringify({ ip: params.ip, userAgent: params.userAgent.substring(0, 200) }),
      },
    });

    return updated;
  });

  if (updatedUser) {
    await cache.del(`pwd-temp-attempts:${params.userId}`).catch(() => {});
    invalidateUserAuthCache(params.userId);
  }
  return updatedUser;
}

const SIGNUP_OTP_TTL_SEC = 10 * 60;
const SIGNUP_OTP_COOLDOWN_SEC = 60;
const MAX_SIGNUP_OTP_ATTEMPTS = 5;

const signupOtpRateLimiter = createRateLimitMiddleware({
  prefix: 'signup-otp',
  maxRequests: 10,
  windowMs: 15 * 60_000,
  scope: 'ip',
  message: 'Too many verification code requests. Please wait a few minutes and try again.',
});

function signupOtpKey(normalizedEmail: string): string {
  return `signup-otp:${normalizedEmail}`;
}

function signupOtpCooldownKey(normalizedEmail: string): string {
  return `signup-otp-cd:${normalizedEmail}`;
}

function hashSignupOtp(normalizedEmail: string, code: string): string {
  return crypto
    .createHmac('sha256', config.jwtSecret)
    .update(`signup-otp:${normalizedEmail}:${code}`)
    .digest('hex');
}

function isLoopbackStagingOtpExempt(): boolean {
  if (process.env.RISK_STAGING_LOCAL !== '1') return false;
  try {
    const parsed = new URL(process.env.DATABASE_URL || '');
    return ['localhost', '127.0.0.1', '[::1]', '::1'].includes(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

const sendSignupOtpSchema = z.object({
  email: z.string()
    .min(1, 'Email is required')
    .refine((val) => isValidEmailFormat(val), {
      message: 'Please enter a valid email address',
    })
    .refine((val) => !isDisposableEmail(val), {
      message: 'Temporary or disposable email addresses are not permitted. Please use a permanent email address.',
    }),
  phoneNumber: z.string().optional(),
  fullName: z.string().trim().max(120).optional(),
});

// POST /api/auth/signup/send-otp — Verify domain/alias and dispatch a 6-digit registration code
router.post('/signup/send-otp', lockService.authRateLimit(), signupOtpRateLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = sendSignupOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message });
      return;
    }

    if (parsed.data.phoneNumber !== undefined && parsed.data.phoneNumber.trim()) {
      const phoneCheck = validatePhoneDetailed(parsed.data.phoneNumber);
      if (!phoneCheck.valid) {
        res.status(400).json({ error: phoneCheck.error || 'Please enter a valid mobile number.' });
        return;
      }
    }

    const normalizedEmail = parsed.data.email.trim().toLowerCase();
    const domainCheck = await verifyEmailDomainDeliverable(normalizedEmail);
    if (!domainCheck.ok) {
      res.status(400).json({ error: domainCheck.reason });
      return;
    }

    const existing = await findExistingUserByCanonicalEmail(prisma, normalizedEmail);
    if (existing) {
      res.status(400).json({ error: 'An account with this email already exists' });
      return;
    }

    const cdKey = signupOtpCooldownKey(normalizedEmail);
    const inCooldown = await cache.get(cdKey);
    if (inCooldown) {
      res.status(429).json({
        error: 'Please wait 60 seconds before requesting another verification code.',
        retryAfterSeconds: SIGNUP_OTP_COOLDOWN_SEC,
      });
      return;
    }

    const code = crypto.randomInt(100_000, 1_000_000).toString();
    const key = signupOtpKey(normalizedEmail);
    await cache.setex(
      key,
      SIGNUP_OTP_TTL_SEC,
      JSON.stringify({ hash: hashSignupOtp(normalizedEmail, code), attempts: 0 }),
    );

    const sent = await sendSignupVerificationOtpEmail({
      to: normalizedEmail,
      name: parsed.data.fullName || null,
      code,
      expiryMinutes: Math.round(SIGNUP_OTP_TTL_SEC / 60),
    });
    if (!sent) {
      await cache.del(key).catch(() => {});
      res.status(503).json({
        error: 'Could not send verification email right now. Check your email address and try again.',
      });
      return;
    }

    await cache.setex(cdKey, SIGNUP_OTP_COOLDOWN_SEC, '1');
    res.json({
      sent: true,
      expiresInSeconds: SIGNUP_OTP_TTL_SEC,
      resendCooldownSeconds: SIGNUP_OTP_COOLDOWN_SEC,
    });
  } catch (err: any) {
    logger.error(`[Auth] Send signup OTP error: ${err?.message || 'Unknown'}`);
    res.status(500).json({ error: 'Internal server error' });
  }
});

const signupSchema = z.object({
  email: z.string()
    .min(1, 'Email is required')
    .refine((val) => isValidEmailFormat(val), {
      message: 'Please enter a valid email address',
    })
    .refine((val) => !isDisposableEmail(val), {
      message: 'Temporary or disposable email addresses are not permitted. Please use a permanent email address.',
    }),
  phoneNumber: z.string()
    .min(1, 'Phone number is required')
    .superRefine((val, ctx) => {
      const err = validatePhone(val);
      if (err) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: err });
      }
    }),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128, 'Password must be at most 128 characters').regex(/[A-Z]/, 'Password must contain at least one uppercase letter').regex(/[0-9]/, 'Password must contain at least one number'),
  fullName: z.string().optional(),
  referralCode: z.string().optional(),
  emailOtp: z.string().trim().regex(/^\d{6}$/, 'Please enter the 6-digit email verification code.').optional(),
});

// POST /api/auth/signup & POST /api/auth/register (alias)
const handleSignup = async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message });
      return;
    }
    const { email, password, fullName, phoneNumber, referralCode, emailOtp } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = normalizePhoneNumber(phoneNumber);

    const domainCheck = await verifyEmailDomainDeliverable(normalizedEmail);
    if (!domainCheck.ok) {
      res.status(400).json({ error: domainCheck.reason });
      return;
    }

    const existing = await findExistingUserByCanonicalEmail(prisma, normalizedEmail);
    if (existing) {
      res.status(400).json({ error: 'An account with this email already exists' });
      return;
    }

    if (!isLoopbackStagingOtpExempt()) {
      if (!emailOtp) {
        res.status(400).json({
          error: 'Please verify your email address with the 6-digit code sent to your inbox.',
          code: 'EMAIL_OTP_REQUIRED',
        });
        return;
      }

      const key = signupOtpKey(normalizedEmail);
      const rawOtp = await cache.get(key);
      if (!rawOtp) {
        res.status(400).json({ error: 'Verification code has expired or was not requested. Request a new code.' });
        return;
      }

      let record: { hash: string; attempts: number };
      try {
        record = JSON.parse(rawOtp);
      } catch {
        await cache.del(key).catch(() => {});
        res.status(400).json({ error: 'Verification code is invalid. Please request a new code.' });
        return;
      }

      const expectedBuf = Buffer.from(record.hash || '', 'hex');
      const actualBuf = Buffer.from(hashSignupOtp(normalizedEmail, emailOtp), 'hex');
      const matched = expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);
      if (!matched) {
        const nextAttempts = (Number(record.attempts) || 0) + 1;
        if (nextAttempts >= MAX_SIGNUP_OTP_ATTEMPTS) {
          await cache.del(key).catch(() => {});
          res.status(400).json({ error: 'Too many incorrect verification attempts. Please request a new code.' });
          return;
        }
        await cache.setex(
          key,
          SIGNUP_OTP_TTL_SEC,
          JSON.stringify({ hash: record.hash, attempts: nextAttempts }),
        );
        res.status(400).json({ error: 'Invalid verification code. Check your email and try again.' });
        return;
      }

      await Promise.all([
        cache.del(key).catch(() => {}),
        cache.del(signupOtpCooldownKey(normalizedEmail)).catch(() => {}),
      ]);
    }

    // Check if user was referred by another trader
    let referrerId: string | null = null;
    const incomingRef = (referralCode || (req.query.ref as string) || (req.body.ref as string) || '').trim().toUpperCase();
    if (incomingRef) {
      const referrer = await (prisma as any).user.findUnique({
        where: { referralCode: incomingRef },
      });
      if (referrer) {
        referrerId = referrer.id;
      }
    }

    // Generate a fixed, unique referral code for this new user
    let userRefCode = generateReferralCode(fullName, normalizedEmail);
    let existingCode = await (prisma as any).user.findUnique({ where: { referralCode: userRefCode } });
    while (existingCode) {
      userRefCode = generateReferralCode(fullName, normalizedEmail);
      existingCode = await (prisma as any).user.findUnique({ where: { referralCode: userRefCode } });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const newUser = await (prisma as any).user.create({
      data: {
        email: normalizedEmail,
        password: hashedPassword,
        fullName: fullName || null,
        phoneNumber: normalizedPhone,
        referralCode: userRefCode,
        referredById: referrerId,
        plan: 'FREE',
      },
    });

    const token = signAccessToken(newUser);
    res.cookie('token', token, COOKIE_OPTIONS);

    await dispatchWelcomeEmailOnSignup({
      to: newUser.email,
      name: newUser.fullName,
      isSyntheticEmail: false,
    });

    void emitCrmEvent(
      {
        event: 'user.registered',
        userId: newUser.id,
        name: newUser.fullName || newUser.email,
        email: newUser.email,
        phone: newUser.phoneNumber || '',
        role: newUser.role || 'USER',
        referralCode: incomingRef || '',
      },
      `signup:${newUser.id}`,
    );

    res.status(201).json({
      user: {
        id: newUser.id,
        email: newUser.email,
        fullName: newUser.fullName,
        phoneNumber: newUser.phoneNumber,
        avatarUrl: newUser.avatarUrl,
        timezone: newUser.timezone,
        role: newUser.role,
        referralCode: newUser.referralCode,
        plan: newUser.plan || 'FREE',
      },
    });
  } catch (err: any) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

router.post('/signup', lockService.authRateLimit(), handleSignup);
router.post('/register', lockService.authRateLimit(), handleSignup);

const orgSignupSchema = z.object({
  organizationName: z.string().trim().min(2, 'Organization name must be at least 2 characters').max(80),
  orgCode: z.string().trim().min(3, 'Organization code must be 3-24 characters').max(24),
  ownerName: z.string().trim().min(2, 'Owner full name is required').max(80),
  email: z.string()
    .min(1, 'Email is required')
    .refine((val) => isValidEmailFormat(val), { message: 'Please enter a valid email address' })
    .refine((val) => !isDisposableEmail(val), {
      message: 'Temporary or disposable email addresses are not permitted.',
    }),
  phoneNumber: z.string()
    .min(1, 'Phone number is required')
    .superRefine((val, ctx) => {
      const err = validatePhone(val);
      if (err) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: err });
      }
    }),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

// POST /api/auth/org/signup — Register a new Training Organization + ORG_OWNER account
router.post('/org/signup', lockService.authRateLimit(), async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = orgSignupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message });
      return;
    }

    let normalizedCode: string;
    try {
      normalizedCode = normalizeOrgCode(parsed.data.orgCode);
    } catch (e: any) {
      res.status(400).json({ error: e.message });
      return;
    }

    const normalizedEmail = parsed.data.email.trim().toLowerCase();
    const normalizedPhone = normalizePhoneNumber(parsed.data.phoneNumber);

    const domainCheck = await verifyEmailDomainDeliverable(normalizedEmail);
    if (!domainCheck.ok) {
      res.status(400).json({ error: domainCheck.reason });
      return;
    }

    const [existingOrg, existingUser] = await Promise.all([
      prisma.organization.findUnique({ where: { orgCode: normalizedCode } }),
      findExistingUserByCanonicalEmail(prisma, normalizedEmail),
    ]);

    if (existingOrg) {
      res.status(409).json({ error: 'An organization with this Org Code already exists' });
      return;
    }
    if (existingUser) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    let userRefCode = generateReferralCode(parsed.data.ownerName, normalizedEmail);
    let existingRef = await (prisma as any).user.findUnique({ where: { referralCode: userRefCode } });
    while (existingRef) {
      userRefCode = generateReferralCode(parsed.data.ownerName, normalizedEmail);
      existingRef = await (prisma as any).user.findUnique({ where: { referralCode: userRefCode } });
    }

    const hashedPassword = await bcrypt.hash(parsed.data.password, 12);
    const trialEndsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

    const { owner, organization, member } = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          email: normalizedEmail,
          password: hashedPassword,
          fullName: parsed.data.ownerName,
          phoneNumber: normalizedPhone,
          referralCode: userRefCode,
          plan: 'FREE',
          isSyntheticEmail: false,
          mustChangePassword: false,
        },
      });

      const createdOrg = await tx.organization.create({
        data: {
          name: parsed.data.organizationName,
          orgCode: normalizedCode,
          ownerId: createdUser.id,
          status: 'TRIAL',
          planType: 'ORG_TRIAL',
          seatLimit: 5,
          staffLimit: 2,
          trialEndsAt,
        },
      });

      const createdMember = await tx.organizationMember.create({
        data: {
          organizationId: createdOrg.id,
          userId: createdUser.id,
          role: 'ORG_OWNER',
          orgLoginId: 'OWNER',
          status: 'ACTIVE',
        },
      });

      await tx.auditLog.create({
        data: {
          adminId: createdUser.id,
          action: 'ORG_CREATED',
          targetType: 'ORGANIZATION',
          targetId: createdOrg.id,
          details: JSON.stringify({ orgCode: createdOrg.orgCode, name: createdOrg.name }),
        },
      });

      return { owner: createdUser, organization: createdOrg, member: createdMember };
    });

    const token = signAccessToken({ id: owner.id, tokenVersion: owner.tokenVersion, orgId: organization.id });
    res.cookie('token', token, COOKIE_OPTIONS);

    await dispatchWelcomeEmailOnSignup({
      to: owner.email,
      name: owner.fullName,
      isSyntheticEmail: owner.isSyntheticEmail,
      organization: {
        name: organization.name,
        orgCode: organization.orgCode,
      },
    });

    void emitCrmEvent(
      {
        event: 'org.created',
        organizationId: organization.id,
        organizationName: organization.name,
        orgCode: organization.orgCode,
      },
      `org:${organization.id}`,
    );

    res.status(201).json({
      user: {
        id: owner.id,
        email: owner.email,
        fullName: owner.fullName,
        phoneNumber: owner.phoneNumber,
        avatarUrl: owner.avatarUrl,
        timezone: owner.timezone,
        role: owner.role,
        referralCode: owner.referralCode,
        plan: owner.plan || 'FREE',
        mustChangePassword: owner.mustChangePassword,
      },
      organization: {
        id: organization.id,
        name: organization.name,
        orgCode: organization.orgCode,
        status: organization.status,
        planType: organization.planType,
        seatLimit: organization.seatLimit,
        staffLimit: organization.staffLimit,
        role: member.role,
        orgLoginId: member.orgLoginId,
        assignedBatchIds: [],
      },
    });
  } catch (err: any) {
    logger.error('[Auth] Org signup error', { error: err?.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

const orgLoginSchema = z.object({
  orgCode: z.string().trim().min(3, 'Organization code is required'),
  identifier: z.string().trim().min(2, 'Login ID or email is required'),
  password: z.string().min(1, 'Password is required').max(128, 'Invalid organization credentials'),
});

// POST /api/auth/org/login — Sign in via Org Code + (Student Login ID or Staff Email)
router.post('/org/login', lockService.authRateLimit(), async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = orgLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message });
      return;
    }

    let normalizedCode: string;
    try {
      normalizedCode = normalizeOrgCode(parsed.data.orgCode);
    } catch {
      res.status(401).json({ error: 'Invalid organization credentials' });
      return;
    }

    const organization = await prisma.organization.findUnique({
      where: { orgCode: normalizedCode },
      include: { subscriptions: orgEntitlementSelect.subscriptions },
    });
    if (!organization) {
      await bcrypt.compare(parsed.data.password, DUMMY_BCRYPT_HASH);
      res.status(401).json({ error: 'Invalid organization credentials' });
      return;
    }

    const rawIdentifier = parsed.data.identifier.trim();
    let member: any = null;

    if (rawIdentifier.includes('@')) {
      const emailLower = rawIdentifier.toLowerCase();
      member = await prisma.organizationMember.findFirst({
        where: {
          organizationId: organization.id,
          user: {
            email: { equals: emailLower, mode: 'insensitive' },
            isSyntheticEmail: false,
          },
        },
        include: {
          user: true,
          teacherBatches: { select: { batchId: true } },
        },
      });
    } else {
      let normalizedLoginId: string;
      try {
        normalizedLoginId = normalizeOrgLoginId(rawIdentifier);
      } catch {
        res.status(401).json({ error: 'Invalid organization credentials' });
        return;
      }
      member = await prisma.organizationMember.findUnique({
        where: {
          unique_org_login_id: {
            organizationId: organization.id,
            orgLoginId: normalizedLoginId,
          },
        },
        include: {
          user: true,
          teacherBatches: { select: { batchId: true } },
        },
      });
    }

    if (!member || !member.user) {
      await bcrypt.compare(parsed.data.password, DUMMY_BCRYPT_HASH);
      res.status(401).json({ error: 'Invalid organization credentials' });
      return;
    }

    const pwdCheck = await verifyPasswordOrTemp(member.user, parsed.data.password);
    if (!pwdCheck.matched) {
      res.status(401).json({ error: 'Invalid organization credentials' });
      return;
    }

    const status = effectiveOrganizationStatus(organization);
    const renewal = status === 'EXPIRED' && canAccessExpiredOrgBilling(member.role);
    const sessionCheck = isOrgSessionActive(renewal ? 'ACTIVE' : status, member.status);
    if (!sessionCheck.allowed) {
      res.status(403).json({ error: sessionCheck.reason || 'Organization access suspended' });
      return;
    }

    let activeUser = member.user;
    if (pwdCheck.usedTempPassword) {
      const ip = req.ip ?? req.socket.remoteAddress ?? 'unknown';
      const userAgent = (req.headers['user-agent'] || 'unknown').substring(0, 500);
      const updatedUser = await activateTempPasswordSession({
        userId: member.user.id,
        tempRecordId: pwdCheck.tempRecordId,
        tempHash: pwdCheck.tempHash,
        ip,
        userAgent,
      });
      if (!updatedUser) {
        res.status(401).json({ error: 'Invalid organization credentials' });
        return;
      }
      activeUser = updatedUser;
    }

    const token = signAccessToken({
      id: activeUser.id,
      tokenVersion: activeUser.tokenVersion,
      orgId: organization.id,
    });
    res.cookie('token', token, COOKIE_OPTIONS);

    res.json({
      user: {
        id: activeUser.id,
        email: activeUser.isSyntheticEmail ? null : activeUser.email,
        fullName: activeUser.fullName,
        phoneNumber: activeUser.phoneNumber,
        avatarUrl: activeUser.avatarUrl,
        timezone: activeUser.timezone,
        role: activeUser.role,
        plan: activeUser.plan || 'FREE',
        mustChangePassword: Boolean(activeUser.mustChangePassword),
      },
      organization: {
        id: organization.id,
        name: organization.name,
        orgCode: organization.orgCode,
        status,
        planType: organization.planType,
        seatLimit: organization.seatLimit,
        staffLimit: organization.staffLimit,
        role: member.role,
        orgLoginId: member.orgLoginId,
        assignedBatchIds: member.teacherBatches.map((b: { batchId: string }) => b.batchId),
      },
    });
  } catch (err: any) {
    logger.error('[Auth] Org login error', { error: err?.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128, 'Current password is invalid'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128, 'New password must be at most 128 characters'),
});

async function handleAuthenticatedPasswordUpdate(
  req: AuthRequest,
  res: Response,
  options: { auditAction: 'FORCE_PASSWORD_CHANGE_COMPLETED' | 'PASSWORD_CHANGED'; samePasswordMessage: string },
): Promise<void> {
  const parsed = passwordChangeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }

  const pwdProblem = validateOrgPassword(parsed.data.newPassword);
  if (pwdProblem) {
    res.status(400).json({ error: pwdProblem });
    return;
  }

  const user = await prisma.user.findUnique({ where: { id: req.userId! } });
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const matchesCurrent = await bcrypt.compare(parsed.data.currentPassword, user.password);
  if (!matchesCurrent) {
    res.status(401).json({ error: 'Current password is incorrect' });
    return;
  }

  if (parsed.data.currentPassword === parsed.data.newPassword) {
    res.status(400).json({ error: options.samePasswordMessage });
    return;
  }

  const hashedPassword = await bcrypt.hash(parsed.data.newPassword, 12);
  const ip = req.ip ?? req.socket.remoteAddress ?? 'unknown';
  const userAgent = (req.headers['user-agent'] || 'unknown').substring(0, 500);

  const updated = await prisma.$transaction(async (tx) => {
    const now = new Date();
    const saved = await tx.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        mustChangePassword: false,
        tokenVersion: { increment: 1 },
        updatedAt: now,
      },
    });
    await tx.passwordResetToken.deleteMany({ where: { userId: user.id } });
    await tx.auditLog.create({
      data: {
        adminId: user.id,
        action: options.auditAction,
        targetType: 'USER',
        targetId: user.id,
        details: JSON.stringify({ ip, userAgent: userAgent.substring(0, 200) }),
      },
    });
    return saved;
  });

  await cache.del(`pwd-temp-attempts:${user.id}`).catch(() => {});
  invalidateUserAuthCache(user.id);

  const token = signAccessToken({
    id: updated.id,
    tokenVersion: updated.tokenVersion,
    orgId: req.orgId ?? null,
  });
  res.cookie('token', token, COOKIE_OPTIONS);

  res.json({ success: true, mustChangePassword: false });
}

// POST /api/auth/force-change-password — Required after temporary password or org-provisioned login
router.post('/force-change-password', lockService.authRateLimit(), passwordChangeLimiter, authenticateAccountRecovery, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await handleAuthenticatedPasswordUpdate(req, res, {
      auditAction: 'FORCE_PASSWORD_CHANGE_COMPLETED',
      samePasswordMessage: 'New password must differ from temporary password',
    });
  } catch (err: any) {
    logger.error('[Auth] Force change password error', { error: err?.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/change-password — Authenticated password update from account security settings
router.post('/change-password', lockService.authRateLimit(), passwordChangeLimiter, authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await handleAuthenticatedPasswordUpdate(req, res, {
      auditAction: 'PASSWORD_CHANGED',
      samePasswordMessage: 'New password must differ from your current password',
    });
  } catch (err: any) {
    logger.error('[Auth] Change password error', { error: err?.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});


const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  password: z.string().min(1, 'Password is required').max(128, 'Invalid email or password'),
});

// POST /api/auth/login
router.post('/login', lockService.authRateLimit(), async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message });
      return;
    }
    const normalizedEmail = parsed.data.email.trim().toLowerCase();
    const { password } = parsed.data;

    const user = await prisma.user.findFirst({
      where: {
        email: {
          equals: normalizedEmail,
          mode: 'insensitive',
        },
      },
      include: { orgMemberships: { take: 1, select: { id: true } } },
    });
    if (!user) {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const pwdCheck = await verifyPasswordOrTemp(user, password);
    if (!pwdCheck.matched) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }
    if (user.orgMemberships.length > 0) {
      res.status(403).json({ error: 'Use your organization sign-in.', code: 'ORG_LOGIN_REQUIRED' });
      return;
    }

    let activeUser = user;
    if (pwdCheck.usedTempPassword) {
      const ip = req.ip ?? req.socket.remoteAddress ?? 'unknown';
      const userAgent = (req.headers['user-agent'] || 'unknown').substring(0, 500);
      const updatedUser = await activateTempPasswordSession({
        userId: user.id,
        tempRecordId: pwdCheck.tempRecordId,
        tempHash: pwdCheck.tempHash,
        ip,
        userAgent,
      });
      if (!updatedUser) {
        res.status(401).json({ error: 'Invalid email or password' });
        return;
      }
      activeUser = { ...updatedUser, orgMemberships: user.orgMemberships };
    }

    const token = signAccessToken(activeUser);
    res.cookie('token', token, COOKIE_OPTIONS);

    res.json({
      user: {
        id: activeUser.id,
        email: activeUser.email,
        fullName: activeUser.fullName,
        phoneNumber: activeUser.phoneNumber,
        avatarUrl: activeUser.avatarUrl,
        timezone: activeUser.timezone,
        role: activeUser.role,
        plan: activeUser.plan || 'FREE',
        mustChangePassword: Boolean(activeUser.mustChangePassword),
      },
    });
  } catch (err: any) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/logout
router.post('/logout', (_req: Request, res: Response): void => {
  res.clearCookie('token', CLEAR_COOKIE_OPTIONS);
  res.json({ success: true, message: 'Logged out successfully' });
});

// GET /api/auth/me
router.get('/me', authenticateAccountRecovery, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const meCacheKey = `me:${orgScopeKey(req.orgId)}:${req.userId!}:${req.userRole ?? ''}:${req.userPlan ?? ''}:${req.orgStatus ?? ''}:${req.orgRole ?? ''}:${Boolean(req.mustChangePassword)}`;
    const cachedMe = userAuthCache.get(meCacheKey) as {
      tokenVersion: number;
      payload: Record<string, unknown>;
    } | undefined;
    if (cachedMe) {
      const token = signAccessToken({
        id: req.userId!,
        tokenVersion: cachedMe.tokenVersion,
        orgId: req.orgId ?? null,
      });
      res.cookie('token', token, COOKIE_OPTIONS);
      res.json(cachedMe.payload);
      return;
    }

    let user = await (prisma as any).user.findUnique({ where: { id: req.userId! } });
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // Ensure user has a fixed permanent referral code
    if (!user.referralCode) {
      let userRefCode = generateReferralCode(user.fullName, user.email);
      let existingCode = await (prisma as any).user.findUnique({ where: { referralCode: userRefCode } });
      while (existingCode) {
        userRefCode = generateReferralCode(user.fullName, user.email);
        existingCode = await (prisma as any).user.findUnique({ where: { referralCode: userRefCode } });
      }
      user = await (prisma as any).user.update({
        where: { id: user.id },
        data: { referralCode: userRefCode },
      });
    }

    const token = signAccessToken({
      id: user.id,
      tokenVersion: user.tokenVersion,
      orgId: req.orgId ?? null,
    });
    res.cookie('token', token, COOKIE_OPTIONS);

    let organizationPayload: Record<string, unknown> | null = null;
    if (req.orgId) {
      const org = await prisma.organization.findUnique({
        where: { id: req.orgId },
        select: {
          id: true,
          name: true,
          orgCode: true,
          status: true,
          planType: true,
          seatLimit: true,
          staffLimit: true,
        },
      });
      if (org) {
        organizationPayload = {
          ...org,
          status: req.orgStatus,
          role: req.orgRole,
          orgLoginId: req.orgLoginId,
          assignedBatchIds: req.assignedBatchIds ?? [],
        };
      }
    }

    const payload = {
      user: {
        id: user.id,
        email: user.isSyntheticEmail ? null : user.email,
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
        avatarUrl: user.avatarUrl,
        timezone: user.timezone,
        role: user.role,
        referralCode: user.referralCode,
        plan: user.plan || 'FREE',
        mustChangePassword: user.mustChangePassword,
      },
      ...(organizationPayload ? { organization: organizationPayload } : {}),
    };

    if (user.referralCode && !user.mustChangePassword) {
      userAuthCache.set(meCacheKey, { tokenVersion: user.tokenVersion, payload });
    }

    res.json(payload);
  } catch (err: any) {
    console.error('Me error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1, 'Full name is required').max(120).optional(),
  avatarUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (val) => !val || val.startsWith('https://'),
      'Avatar URL must start with https://',
    )
    .nullable()
    .optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
  phoneNumber: z.string().trim().max(20).nullable().optional(),
});

// PATCH /api/auth/profile
router.patch('/profile', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message });
      return;
    }
    const { fullName, avatarUrl, timezone, phoneNumber } = parsed.data;
    let normalizedPhone: string | null | undefined = undefined;

    if (phoneNumber !== undefined) {
      if (phoneNumber !== null && phoneNumber !== '') {
        const phoneCheck = validatePhoneDetailed(phoneNumber);
        if (!phoneCheck.valid || !phoneCheck.normalized) {
          res.status(400).json({ error: phoneCheck.error || 'Please enter a valid mobile number.' });
          return;
        }
        normalizedPhone = phoneCheck.normalized;
      } else {
        normalizedPhone = null;
      }
    }

    const updated = await prisma.user.update({
      where: { id: req.userId! },
      data: {
        ...(fullName !== undefined ? { fullName } : {}),
        ...(avatarUrl !== undefined ? { avatarUrl: avatarUrl || null } : {}),
        ...(timezone !== undefined ? { timezone } : {}),
        ...(normalizedPhone !== undefined ? { phoneNumber: normalizedPhone } : {}),
        updatedAt: new Date(),
      },
    });
    invalidateUserAuthCache(req.userId!);
    res.json({
      user: {
        id: updated.id,
        email: updated.email,
        fullName: updated.fullName,
        phoneNumber: updated.phoneNumber,
        avatarUrl: updated.avatarUrl,
        timezone: updated.timezone,
        role: updated.role,
      },
    });
  } catch (err: any) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

const EMAIL_COOLDOWN_SECONDS = 60;

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
});

/**
 * Hash a raw reset token with SHA-256 before database storage.
 * The raw token is sent via email; only the hash is persisted.
 */
function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

// POST /api/auth/forgot-password — Issues a one-time temporary password via email
router.post('/forgot-password', lockService.authRateLimit(), forgotPasswordLimiter, async (req: Request, res: Response): Promise<void> => {
  const GENERIC_SUCCESS = {
    success: true,
    message: 'If an account exists, a temporary password has been sent to your email.',
  };
  try {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message });
      return;
    }
    const { email } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();
    const ip = req.ip ?? req.socket.remoteAddress ?? 'unknown';
    const userAgent = (req.headers['user-agent'] || 'unknown').substring(0, 500);

    // ── Email Cooldown (60s per email address) ──────────────────────────
    const cooldownKey = `pwd-reset-cooldown:${normalizedEmail}`;
    const cooldownActive = await cache.get(cooldownKey);
    if (cooldownActive) {
      // Don't reveal the cooldown to prevent email enumeration
      res.json(GENERIC_SUCCESS);
      return;
    }

    const user = await prisma.user.findFirst({
      where: {
        email: {
          equals: normalizedEmail,
          mode: 'insensitive',
        },
      },
      include: { orgMemberships: { take: 1, select: { id: true } } },
    });
    if (!user || !canUseEmailPasswordReset(user)) {
      // H-5 fix: Anti-enumeration (also blocks reset emails for synthetic org-student accounts)
      res.json(GENERIC_SUCCESS);
      return;
    }

    // ── Generate Cryptographically Secure Temporary Password ────────────
    const tempPassword = generateTemporaryPassword(12);
    const tempHash = await bcrypt.hash(tempPassword, 12);
    const tokenHash = `${TEMP_PASSWORD_PREFIX}${tempHash}`;
    const expiresAt = new Date(Date.now() + TEMP_PASSWORD_EXPIRY_MS);

    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
      await tx.passwordResetToken.deleteMany({ where: { userId: user.id } });
      await tx.passwordResetToken.create({
        data: { userId: user.id, tokenHash, expiresAt, ipAddress: ip, userAgent },
      });
    });

    // ── Set Email Cooldown & Reset Failed-Attempt Counter ───────────────
    await cache.setex(cooldownKey, EMAIL_COOLDOWN_SECONDS, '1');
    await cache.del(`pwd-temp-attempts:${user.id}`).catch(() => {});
  invalidateUserAuthCache(user.id);

    // ── Send Temporary Password Email ───────────────────────────────────
    const sent = await sendTemporaryPasswordEmail({
      to: user.email,
      name: user.fullName,
      tempPassword,
      expiryMinutes: TEMP_PASSWORD_EXPIRY_MINUTES,
      isOrgAccount: user.orgMemberships.length > 0,
    });
    if (!sent) {
      await prisma.passwordResetToken.deleteMany({ where: { userId: user.id, tokenHash } });
      res.json(GENERIC_SUCCESS);
      return;
    }

    // ── Audit Log ───────────────────────────────────────────────────────
    await prisma.auditLog.create({
      data: {
        adminId: user.id,
        action: 'PASSWORD_RESET_REQUESTED',
        targetType: 'USER',
        targetId: user.id,
        details: JSON.stringify({ ip, userAgent: userAgent.substring(0, 200), method: 'temporary_password' }),
      },
    });

    logger.info(`[Auth] Temporary password sent for user ${user.id.substring(0, 8)}***`);
    res.json(GENERIC_SUCCESS);
  } catch (err) {
    logger.error(`[Auth] Forgot password error: ${(err as Error)?.message}`);
    res.status(500).json({ error: 'Internal server error' });
  }
});

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128, 'Password must be at most 128 characters').regex(/[A-Z]/, 'Password must contain at least one uppercase letter').regex(/[0-9]/, 'Password must contain at least one number'),
});

// POST /api/auth/reset-password
router.post('/reset-password', lockService.authRateLimit(), async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message });
      return;
    }
    const { token, password } = parsed.data;
    const ip = req.ip ?? req.socket.remoteAddress ?? 'unknown';
    const userAgent = (req.headers['user-agent'] || 'unknown').substring(0, 500);

    // ── Hash the Incoming Token ─────────────────────────────────────────
    const tokenHash = hashResetToken(token);

    // ── Find Token Record ───────────────────────────────────────────────
    const resetRecord = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!resetRecord) {
      res.status(400).json({ error: 'Invalid or expired reset token' });
      return;
    }

    // ── Validate Expiry ─────────────────────────────────────────────────
    if (new Date() >= resetRecord.expiresAt) {
      // Clean up expired token
      await prisma.passwordResetToken.delete({ where: { id: resetRecord.id } }).catch(() => { });
      res.status(400).json({ error: 'Reset token has expired. Please request a new one.' });
      return;
    }

    // ── Hash New Password ───────────────────────────────────────────────
    const hashedPassword = await bcrypt.hash(password, 12);

    const changed = await prisma.$transaction(async (tx) => {
      // Serialize issuing and consuming reset tokens for this user.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${resetRecord.userId}::uuid FOR UPDATE`;
      const now = new Date();
      const claimed = await tx.passwordResetToken.deleteMany({
        where: { id: resetRecord.id, expiresAt: { gt: now } },
      });
      if (claimed.count !== 1) return false;
      await tx.user.update({
        where: { id: resetRecord.userId },
        data: {
          password: hashedPassword,
          mustChangePassword: false,
          tokenVersion: { increment: 1 }, // Invalidates all existing JWTs
          updatedAt: now,
        },
      });
      await tx.passwordResetToken.deleteMany({
        where: { userId: resetRecord.userId }, // Delete ALL tokens for this user
      });
      await tx.auditLog.create({
        data: {
          adminId: resetRecord.userId,
          action: 'PASSWORD_RESET_COMPLETED',
          targetType: 'USER',
          targetId: resetRecord.userId,
          details: JSON.stringify({ ip, userAgent: userAgent.substring(0, 200) }),
        },
      });
      return true;
    });
    if (!changed) {
      res.status(400).json({ error: 'Invalid or expired reset token' });
      return;
    }
    invalidateUserAuthCache(resetRecord.userId);

    logger.info(`[Auth] Password reset completed for user ${resetRecord.userId.substring(0, 8)}***`);
    res.json({ success: true, message: 'Password has been successfully reset.' });
  } catch (err) {
    logger.error(`[Auth] Reset password error: ${(err as Error)?.message}`);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/auth/verify-reset-token
router.get('/verify-reset-token', lockService.authRateLimit(), async (req: Request, res: Response): Promise<void> => {
  try {
    const rawToken = req.query.token as string;
    if (!rawToken || typeof rawToken !== 'string' || rawToken.length < 10) {
      res.status(400).json({ valid: false, reason: 'invalid' });
      return;
    }

    const tokenHash = hashResetToken(rawToken);
    const resetRecord = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!resetRecord) {
      res.status(400).json({ valid: false, reason: 'invalid' });
      return;
    }

    if (new Date() > resetRecord.expiresAt) {
      res.status(400).json({ valid: false, reason: 'expired' });
      return;
    }

    res.json({ valid: true });
  } catch (err) {
    logger.error(`[Auth] Verify reset token error: ${(err as Error)?.message}`);
    res.status(500).json({ valid: false, reason: 'invalid' });
  }
});

// DELETE /api/auth/account
router.delete('/account', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await prisma.$transaction(async (tx) => {
      // Remove unverified Client ID typos before deleting, while verified bindings persist
      // (userId becomes NULL via SetNull) so separate emails cannot reuse the same Client ID.
      await tx.brokerClientBinding.deleteMany({
        where: { userId: req.userId!, isVerified: false },
      });
      await tx.user.delete({
        where: { id: req.userId! },
      });
    });
    invalidateUserAuthCache(req.userId!);
    res.clearCookie('token', CLEAR_COOKIE_OPTIONS);
    res.json({ success: true, message: 'Account deleted successfully' });
  } catch (err: any) {
    console.error('Delete account error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

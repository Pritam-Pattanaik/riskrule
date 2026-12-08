import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { signAccessToken } from '../lib/jwt';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticate, authenticateAccountRecovery, AuthRequest } from '../middleware/auth';
import { lockService } from '../services/lockService';
import { dispatchWelcomeEmailOnSignup, sendPasswordResetEmail } from '../services/emailService';
import { logger } from '../lib/logger';
import { cache } from '../lib/redis';
import { isValidEmailFormat, isDisposableEmail } from '../lib/disposableEmail';
import { isValidPhoneNumber, normalizePhoneNumber } from '../lib/phoneValidation';
import { generateReferralCode } from '../domain/affiliate';
import {
  canUseEmailPasswordReset,
  normalizeOrgCode,
  normalizeOrgLoginId,
  validateOrgPassword,
} from '../lib/orgAuth';
import { isOrgSessionActive } from '../lib/orgScope';
import { canAccessExpiredOrgBilling, effectiveOrganizationStatus, orgEntitlementSelect } from '../lib/orgEntitlements';

const router = Router();

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  maxAge: 7 * 24 * 60 * 60 * 1000, // L-2 fix: 7 days (reduced from 30)
};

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
    .refine((val) => isValidPhoneNumber(val), {
      message: 'Please enter a valid 10-15 digit phone number (optionally with country code, e.g. +91 9876543210).',
    }),
  password: z.string().min(8, 'Password must be at least 8 characters').regex(/[A-Z]/, 'Password must contain at least one uppercase letter').regex(/[0-9]/, 'Password must contain at least one number'),
  fullName: z.string().optional(),
  referralCode: z.string().optional(),
});

// POST /api/auth/signup & POST /api/auth/register (alias)
const handleSignup = async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message });
      return;
    }
    const { email, password, fullName, phoneNumber, referralCode } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = normalizePhoneNumber(phoneNumber);

    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      res.status(400).json({ error: 'An account with this email already exists' });
      return;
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
    .refine((val) => isValidPhoneNumber(val), {
      message: 'Please enter a valid 10-15 digit phone number.',
    }),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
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

    const [existingOrg, existingUser] = await Promise.all([
      prisma.organization.findUnique({ where: { orgCode: normalizedCode } }),
      prisma.user.findUnique({ where: { email: normalizedEmail } }),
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
  password: z.string().min(1, 'Password is required'),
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
      res.status(401).json({ error: 'Invalid organization credentials' });
      return;
    }

    const validPassword = await bcrypt.compare(parsed.data.password, member.user.password);
    if (!validPassword) {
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

    const token = signAccessToken({
      id: member.user.id,
      tokenVersion: member.user.tokenVersion,
      orgId: organization.id,
    });
    res.cookie('token', token, COOKIE_OPTIONS);

    res.json({
      user: {
        id: member.user.id,
        email: member.user.isSyntheticEmail ? null : member.user.email,
        fullName: member.user.fullName,
        phoneNumber: member.user.phoneNumber,
        avatarUrl: member.user.avatarUrl,
        timezone: member.user.timezone,
        role: member.user.role,
        plan: member.user.plan || 'FREE',
        mustChangePassword: member.user.mustChangePassword,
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

const forceChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

// POST /api/auth/force-change-password — Required on first login for org-provisioned accounts
router.post('/force-change-password', authenticateAccountRecovery, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const parsed = forceChangePasswordSchema.safeParse(req.body);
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
      res.status(400).json({ error: 'New password must differ from temporary password' });
      return;
    }

    const hashedPassword = await bcrypt.hash(parsed.data.newPassword, 12);
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        mustChangePassword: false,
        tokenVersion: { increment: 1 },
        updatedAt: new Date(),
      },
    });

    const token = signAccessToken({
      id: updated.id,
      tokenVersion: updated.tokenVersion,
      orgId: req.orgId ?? null,
    });
    res.cookie('token', token, COOKIE_OPTIONS);

    res.json({ success: true, mustChangePassword: false });
  } catch (err: any) {
    logger.error('[Auth] Force change password error', { error: err?.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});


const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

// POST /api/auth/login
router.post('/login', lockService.authRateLimit(), async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message });
      return;
    }
    const { email, password } = parsed.data;

    const user = await prisma.user.findUnique({
      where: { email },
      include: { orgMemberships: { take: 1, select: { id: true } } },
    });
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }
    if (user.orgMemberships.length > 0) {
      res.status(403).json({ error: 'Use your organization sign-in.', code: 'ORG_LOGIN_REQUIRED' });
      return;
    }

    const token = signAccessToken(user);
    res.cookie('token', token, COOKIE_OPTIONS);

    res.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
        avatarUrl: user.avatarUrl,
        timezone: user.timezone,
        role: user.role,
        plan: user.plan || 'FREE',
      },
    });
  } catch (err: any) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/logout
router.post('/logout', (_req: Request, res: Response): void => {
  res.clearCookie('token', COOKIE_OPTIONS);
  res.json({ success: true, message: 'Logged out successfully' });
});

// GET /api/auth/me
router.get('/me', authenticateAccountRecovery, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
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

    res.json({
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
    });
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
        if (!isValidPhoneNumber(phoneNumber)) {
          res.status(400).json({ error: 'Please enter a valid 10-15 digit phone number.' });
          return;
        }
        normalizedPhone = normalizePhoneNumber(phoneNumber);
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

const RESET_TOKEN_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const EMAIL_COOLDOWN_SECONDS = 60;

const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email address'),
});

/**
 * Hash a raw reset token with SHA-256 before database storage.
 * The raw token is sent via email; only the hash is persisted.
 */
function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

// POST /api/auth/forgot-password
router.post('/forgot-password', lockService.authRateLimit(), async (req: Request, res: Response): Promise<void> => {
  const GENERIC_SUCCESS = { success: true, message: 'If an account exists, a reset link has been sent.' };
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
    });
    if (!user || !canUseEmailPasswordReset(user)) {
      // H-5 fix: Anti-enumeration (also blocks reset emails for synthetic org-student accounts)
      res.json(GENERIC_SUCCESS);
      return;
    }

    // ── Generate Cryptographically Secure Token ─────────────────────────
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_EXPIRY_MS);

    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
      await tx.passwordResetToken.deleteMany({ where: { userId: user.id } });
      await tx.passwordResetToken.create({
        data: { userId: user.id, tokenHash, expiresAt, ipAddress: ip, userAgent },
      });
    });

    // ── Set Email Cooldown ──────────────────────────────────────────────
    await cache.setex(cooldownKey, EMAIL_COOLDOWN_SECONDS, '1');

    // ── Send Reset Email ────────────────────────────────────────────────
    const appUrl = process.env.APP_URL || 'http://localhost:5173';
    const resetUrl = `${appUrl}/reset-password?token=${rawToken}`;
    const sent = await sendPasswordResetEmail(user.email, user.fullName, resetUrl, 5);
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
        details: JSON.stringify({ ip, userAgent: userAgent.substring(0, 200) }),
      },
    });

    logger.info(`[Auth] Password reset requested for user ${user.id.substring(0, 8)}***`);
    res.json(GENERIC_SUCCESS);
  } catch (err) {
    logger.error(`[Auth] Forgot password error: ${(err as Error)?.message}`);
    res.status(500).json({ error: 'Internal server error' });
  }
});

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: z.string().min(8, 'Password must be at least 8 characters').regex(/[A-Z]/, 'Password must contain at least one uppercase letter').regex(/[0-9]/, 'Password must contain at least one number'),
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
    await prisma.user.delete({
      where: { id: req.userId! },
    });
    res.clearCookie('token', COOKIE_OPTIONS);
    res.json({ success: true, message: 'Account deleted successfully' });
  } catch (err: any) {
    console.error('Delete account error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

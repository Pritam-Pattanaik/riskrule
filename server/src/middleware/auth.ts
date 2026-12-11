import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db';
import { verifyAccessToken } from '../lib/jwt';
import { createOrganizationSessionCheck } from '../application/organizationSession';
import { findSessionMembership } from '../db/organizationMembership';

const checkOrganizationSession = createOrganizationSessionCheck(findSessionMembership);

export interface AuthRequest extends Request {
  userId?: string;
  authExpiresAt?: number;
  userRole?: string;
  userPlan?: string;
  mustChangePassword?: boolean;
  orgId?: string;
  orgRole?: string;
  orgStatus?: string;
  orgLoginId?: string;
  staffHidePnl?: boolean;
  assignedBatchIds?: string[];
}

// Middleware to authenticate JWT
async function authenticateSession(req: AuthRequest, res: Response, next: NextFunction, accountRecovery: boolean): Promise<void> {
  let token: string | undefined;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7);
  } else if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  }

  if (!token) {
    res.status(401).json({ error: 'No token provided' });
    return;
  }

  try {
    // Verifies HS256 signature, issuer, audience, expiry and the MANDATORY `v` claim.
    const decoded = verifyAccessToken(token);

    // Check token version for forced invalidation (v is always present, so this cannot be skipped)
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true, role: true, plan: true, tokenVersion: true, mustChangePassword: true,
        orgMemberships: { take: 1, select: { id: true } },
      },
    });
    if (!user || decoded.v !== user.tokenVersion) {
      res.status(401).json({ error: 'Token invalidated' });
      return;
    }
    if (!decoded.orgId && user.orgMemberships.length > 0) {
      res.status(403).json({ error: 'Use your organization sign-in.', code: 'ORG_LOGIN_REQUIRED' });
      return;
    }

    req.userId = decoded.userId;
    req.userRole = user.role;
    req.userPlan = user.plan;
    req.mustChangePassword = user.mustChangePassword;

    if (decoded.orgId) {
      const { membership, orgStatus, sessionCheck } = await checkOrganizationSession(decoded.orgId, user.id, accountRecovery);
      if (!membership || !sessionCheck.allowed) {
        res.status(403).json({
          error: sessionCheck.reason || 'Organization access suspended or revoked',
          ...(orgStatus === 'EXPIRED' ? { code: 'ORG_ACCESS_EXPIRED' } : {}),
        });
        return;
      }

      req.orgId = decoded.orgId;
      req.orgRole = membership.role;
      req.orgStatus = orgStatus;
      req.orgLoginId = membership.orgLoginId;
      req.staffHidePnl = membership.organization.staffHidePnl;
      req.assignedBatchIds = membership.teacherBatches.map((b) => b.batchId);
    }

    if (req.mustChangePassword && !accountRecovery) {
      res.status(403).json({ error: 'Change your password to continue.', code: 'PASSWORD_CHANGE_REQUIRED' });
      return;
    }

    req.authExpiresAt = decoded.expiresAt;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
}

export function authenticate(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  return authenticateSession(req, res, next, false);
}

/** Allow only explicit account recovery endpoints to operate with a restricted organization session. */
export function authenticateAccountRecovery(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  return authenticateSession(req, res, next, true);
}

export function requireRoles(allowedRoles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    // The authentication middleware loads the current role from the database for this request.
    if (!req.userId || !req.userRole || !allowedRoles.includes(req.userRole)) {
      res.status(403).json({ error: 'Forbidden: Insufficient permissions' });
      return;
    }
    next();
  };
}

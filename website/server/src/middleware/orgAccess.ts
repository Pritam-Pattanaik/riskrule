import { Response, NextFunction } from 'express';
import { prisma } from '../db';
import { AuthRequest } from './auth';
import { OrgRole, canViewStudentRecord } from '../lib/orgScope';

/**
 * Ensures the caller holds an active organization-scoped session and has completed
 * any mandatory initial password rotation.
 */
export function requireOrgContext(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.orgId || !req.orgRole) {
    res.status(403).json({ error: 'Organization workspace session required' });
    return;
  }
  if (req.mustChangePassword) {
    res.status(403).json({
      error: 'Password change required before accessing organization workspace',
      code: 'PASSWORD_CHANGE_REQUIRED',
    });
    return;
  }
  next();
}

/**
 * Restricts an organization route to specific organization roles.
 */
export function requireOrgRoles(allowedRoles: OrgRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    requireOrgContext(req, res, () => {
      if (!req.orgRole || !allowedRoles.includes(req.orgRole as OrgRole)) {
        res.status(403).json({ error: 'Forbidden: Insufficient organization permissions' });
        return;
      }
      next();
    });
  };
}

/**
 * Verifies that the authenticated org actor is permitted to read a target student's records
 * (enforcing batch isolation for TEACHER and self-only isolation for STUDENT).
 */
export function requireStudentReadScope(paramName: string = 'studentId') {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.orgId || !req.orgRole || !req.userId) {
        res.status(403).json({ error: 'Organization workspace session required' });
        return;
      }
      const targetUserId = String(req.params[paramName] || '');
      if (!targetUserId) {
        res.status(400).json({ error: 'Student ID is required' });
        return;
      }

      const targetMember = await prisma.organizationMember.findUnique({
        where: {
          unique_org_user: {
            organizationId: req.orgId,
            userId: targetUserId,
          },
        },
        select: {
          userId: true,
          studentBatches: { select: { batchId: true } },
        },
      });

      if (!targetMember) {
        res.status(404).json({ error: 'Student not found in this organization' });
        return;
      }

      const allowed = canViewStudentRecord(
        {
          userId: req.userId,
          orgRole: req.orgRole,
          assignedBatchIds: req.assignedBatchIds ?? [],
        },
        {
          studentUserId: targetMember.userId,
          studentBatchIds: targetMember.studentBatches.map((b) => b.batchId),
        },
      );

      if (!allowed) {
        res.status(403).json({ error: 'Forbidden: Student is outside your assigned batch scope' });
        return;
      }

      next();
    } catch (err) {
      res.status(500).json({ error: 'Internal server error' });
    }
  };
}

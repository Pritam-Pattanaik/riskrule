import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { prisma } from '../db';
import {
  buildSyntheticStudentEmail,
  normalizeOrgLoginId,
  validateOrgPassword,
} from '../lib/orgAuth';
import { hasAvailableStaffSeat, hasAvailableStudentSeat } from '../lib/orgBilling';
import { OrgRole, isValidOrgRole } from '../lib/orgScope';
import {
  findExistingUserByCanonicalEmail,
  isDisposableEmail,
  isValidEmailFormat,
  verifyEmailDomainDeliverable,
} from '../lib/disposableEmail';
import { validatePhoneDetailed } from '../lib/phoneValidation';

function validateAndNormalizeOptionalPhone(rawPhone?: string | null, contextLabel?: string): string | null {
  const trimmed = rawPhone?.trim();
  if (!trimmed) return null;
  const check = validatePhoneDetailed(trimmed);
  if (!check.valid || !check.normalized) {
    const reason = check.error || 'Please enter a valid mobile number.';
    throw new ProvisionError(400, contextLabel ? `${contextLabel}: ${reason}` : reason);
  }
  return check.normalized;
}

export class ProvisionError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function generateStrongTempPassword(): string {
  const random = crypto.randomBytes(6).toString('base64url').replace(/[^a-zA-Z0-9]/g, 'A');
  return `Rr${random}9!`;
}

export interface ProvisionMemberInput {
  orgId: string;
  actorUserId: string;
  role: OrgRole;
  fullName: string;
  orgLoginId: string;
  email?: string | null;
  phoneNumber?: string | null;
  password?: string;
  batchIds?: string[];
}

export interface ProvisionedCredential {
  userId: string;
  memberId: string;
  orgLoginId: string;
  fullName: string;
  role: string;
  email: string | null;
  tempPassword: string;
}

/**
 * Atomically provisions a new OrganizationMember (+ User account) while locking the Organization row
 * to prevent concurrent seat-limit overruns.
 */
export async function provisionOrgMember(input: ProvisionMemberInput): Promise<ProvisionedCredential> {
  if (!isValidOrgRole(input.role) || input.role === 'ORG_OWNER') {
    throw new ProvisionError(400, 'Invalid role for provisioning. Cannot provision ORG_OWNER.');
  }

  let normalizedLoginId: string;
  try {
    normalizedLoginId = normalizeOrgLoginId(input.orgLoginId);
  } catch (e: any) {
    throw new ProvisionError(400, e.message);
  }

  const tempPassword = input.password?.trim() || generateStrongTempPassword();
  const pwdError = validateOrgPassword(tempPassword);
  if (pwdError) {
    throw new ProvisionError(400, pwdError);
  }

  const cleanEmail = input.email?.trim().toLowerCase() || null;
  if (input.role !== 'STUDENT' && !cleanEmail) {
    throw new ProvisionError(400, 'Email is required for Teacher, Staff, and Org Admin accounts.');
  }
  if (cleanEmail) {
    if (!isValidEmailFormat(cleanEmail) || isDisposableEmail(cleanEmail)) {
      throw new ProvisionError(400, 'Temporary or disposable email addresses are not permitted.');
    }
    const domainCheck = await verifyEmailDomainDeliverable(cleanEmail);
    if (!domainCheck.ok) {
      throw new ProvisionError(400, domainCheck.reason || 'Please enter a real deliverable email address.');
    }
  }

  const normalizedPhone = validateAndNormalizeOptionalPhone(input.phoneNumber);

  const hashedPassword = await bcrypt.hash(tempPassword, 12);

  return prisma.$transaction(async (tx) => {
    // Row lock prevents concurrent seat-limit race conditions
    const orgRows = await tx.$queryRaw<
      Array<{ id: string; status: string; seat_limit: number; staff_limit: number }>
    >`
      SELECT id, status, seat_limit, staff_limit
      FROM organizations
      WHERE id = ${input.orgId}::uuid
      FOR UPDATE
    `;
    const org = orgRows[0];
    if (!org) throw new ProvisionError(404, 'Organization not found.');
    if (org.status === 'SUSPENDED') {
      throw new ProvisionError(403, 'Organization is suspended. Activate subscription before adding members.');
    }

    if (input.role === 'STUDENT') {
      const activeStudents = await tx.organizationMember.count({
        where: { organizationId: input.orgId, role: 'STUDENT', status: 'ACTIVE' },
      });
      if (!hasAvailableStudentSeat(activeStudents, org.seat_limit)) {
        throw new ProvisionError(
          402,
          `Student seat limit reached (${activeStudents}/${org.seat_limit}). Upgrade or add seats to continue.`,
        );
      }
    } else {
      const activeStaff = await tx.organizationMember.count({
        where: {
          organizationId: input.orgId,
          role: { in: ['ORG_OWNER', 'ORG_ADMIN', 'TEACHER', 'STAFF'] },
          status: 'ACTIVE',
        },
      });
      if (!hasAvailableStaffSeat(activeStaff, org.staff_limit)) {
        throw new ProvisionError(
          402,
          `Staff/Teacher seat limit reached (${activeStaff}/${org.staff_limit}). Upgrade plan to add more staff.`,
        );
      }
    }

    const existingLogin = await tx.organizationMember.findUnique({
      where: {
        unique_org_login_id: { organizationId: input.orgId, orgLoginId: normalizedLoginId },
      },
    });
    if (existingLogin) {
      throw new ProvisionError(409, `Login ID '${normalizedLoginId}' already exists in this organization.`);
    }

    const isSyntheticEmail = !cleanEmail;
    const finalEmail = cleanEmail || buildSyntheticStudentEmail(input.orgId, normalizedLoginId);

    const existingEmail = cleanEmail
      ? await findExistingUserByCanonicalEmail(tx, cleanEmail)
      : await tx.user.findUnique({ where: { email: finalEmail } });
    if (existingEmail) {
      throw new ProvisionError(409, `An account with email '${finalEmail}' already exists.`);
    }

    const createdUser = await tx.user.create({
      data: {
        email: finalEmail,
        password: hashedPassword,
        fullName: input.fullName.trim(),
        phoneNumber: normalizedPhone,
        role: 'USER',
        plan: 'FREE',
        isSyntheticEmail,
        mustChangePassword: true,
      },
    });

    const createdMember = await tx.organizationMember.create({
      data: {
        organizationId: input.orgId,
        userId: createdUser.id,
        role: input.role,
        orgLoginId: normalizedLoginId,
        status: 'ACTIVE',
      },
    });

    if (input.batchIds && input.batchIds.length > 0) {
      const validBatches = await tx.batch.findMany({
        where: { id: { in: input.batchIds }, organizationId: input.orgId },
        select: { id: true },
      });
      if (validBatches.length !== input.batchIds.length) {
        throw new ProvisionError(400, 'One or more batchIds do not belong to this organization.');
      }

      if (input.role === 'STUDENT') {
        await tx.batchStudent.createMany({
          data: validBatches.map((b) => ({ batchId: b.id, memberId: createdMember.id })),
        });
      } else if (input.role === 'TEACHER') {
        await tx.batchTeacher.createMany({
          data: validBatches.map((b) => ({ batchId: b.id, memberId: createdMember.id })),
        });
      }
    }

    await tx.auditLog.create({
      data: {
        adminId: input.actorUserId,
        action: 'ORG_MEMBER_PROVISIONED',
        targetType: 'ORGANIZATION_MEMBER',
        targetId: createdMember.id,
        details: JSON.stringify({
          organizationId: input.orgId,
          role: input.role,
          orgLoginId: normalizedLoginId,
        }),
      },
    });

    return {
      userId: createdUser.id,
      memberId: createdMember.id,
      orgLoginId: normalizedLoginId,
      fullName: createdUser.fullName || normalizedLoginId,
      role: createdMember.role,
      email: isSyntheticEmail ? null : createdUser.email,
      tempPassword,
    };
  });
}

/**
 * Bulk provisions up to 100 student accounts inside a single atomic transaction.
 */
export async function bulkProvisionOrgStudents(params: {
  orgId: string;
  actorUserId: string;
  batchId?: string | null;
  students: Array<{ fullName: string; orgLoginId: string; email?: string | null; phoneNumber?: string | null }>;
}): Promise<ProvisionedCredential[]> {
  if (params.students.length === 0 || params.students.length > 100) {
    throw new ProvisionError(400, 'Bulk provisioning supports 1 to 100 students per request.');
  }

  const seenLoginIds = new Set<string>();
  const prepared = await Promise.all(
    params.students.map(async (s) => {
      const loginId = normalizeOrgLoginId(s.orgLoginId);
      if (seenLoginIds.has(loginId)) {
        throw new ProvisionError(400, `Duplicate Login ID '${loginId}' in bulk payload.`);
      }
      seenLoginIds.add(loginId);

      const tempPassword = generateStrongTempPassword();
      const passwordHash = await bcrypt.hash(tempPassword, 12);
      const cleanEmail = s.email?.trim().toLowerCase() || null;
      if (cleanEmail) {
        if (!isValidEmailFormat(cleanEmail) || isDisposableEmail(cleanEmail)) {
          throw new ProvisionError(400, `Student '${loginId}' uses a temporary or invalid email address.`);
        }
        const domainCheck = await verifyEmailDomainDeliverable(cleanEmail);
        if (!domainCheck.ok) {
          throw new ProvisionError(400, domainCheck.reason || `Student '${loginId}' email domain cannot receive emails.`);
        }
      }

      return {
        fullName: s.fullName.trim(),
        orgLoginId: loginId,
        cleanEmail,
        phoneNumber: validateAndNormalizeOptionalPhone(s.phoneNumber, `Student '${loginId}'`),
        tempPassword,
        passwordHash,
      };
    }),
  );

  return prisma.$transaction(async (tx) => {
    const orgRows = await tx.$queryRaw<
      Array<{ id: string; status: string; seat_limit: number }>
    >`
      SELECT id, status, seat_limit
      FROM organizations
      WHERE id = ${params.orgId}::uuid
      FOR UPDATE
    `;
    const org = orgRows[0];
    if (!org) throw new ProvisionError(404, 'Organization not found.');
    if (org.status === 'SUSPENDED') {
      throw new ProvisionError(403, 'Organization is suspended.');
    }

    const activeStudents = await tx.organizationMember.count({
      where: { organizationId: params.orgId, role: 'STUDENT', status: 'ACTIVE' },
    });
    if (activeStudents + prepared.length > org.seat_limit) {
      throw new ProvisionError(
        402,
        `Not enough student seats: need ${prepared.length}, available ${Math.max(0, org.seat_limit - activeStudents)} (${activeStudents}/${org.seat_limit} used).`,
      );
    }

    if (params.batchId) {
      const batch = await tx.batch.findFirst({
        where: { id: params.batchId, organizationId: params.orgId },
        select: { id: true },
      });
      if (!batch) throw new ProvisionError(404, 'Target batch not found in this organization.');
    }

    const existingLogins = await tx.organizationMember.findMany({
      where: {
        organizationId: params.orgId,
        orgLoginId: { in: prepared.map((p) => p.orgLoginId) },
      },
      select: { orgLoginId: true },
    });
    if (existingLogins.length > 0) {
      throw new ProvisionError(
        409,
        `Login ID(s) already exist: ${existingLogins.map((e) => e.orgLoginId).join(', ')}`,
      );
    }

    const results: ProvisionedCredential[] = [];
    for (const p of prepared) {
      const isSyntheticEmail = !p.cleanEmail;
      const finalEmail = p.cleanEmail || buildSyntheticStudentEmail(params.orgId, p.orgLoginId);

      const user = await tx.user.create({
        data: {
          email: finalEmail,
          password: p.passwordHash,
          fullName: p.fullName,
          phoneNumber: p.phoneNumber,
          role: 'USER',
          plan: 'FREE',
          isSyntheticEmail,
          mustChangePassword: true,
        },
      });

      const member = await tx.organizationMember.create({
        data: {
          organizationId: params.orgId,
          userId: user.id,
          role: 'STUDENT',
          orgLoginId: p.orgLoginId,
          status: 'ACTIVE',
        },
      });

      if (params.batchId) {
        await tx.batchStudent.create({
          data: { batchId: params.batchId, memberId: member.id },
        });
      }

      results.push({
        userId: user.id,
        memberId: member.id,
        orgLoginId: p.orgLoginId,
        fullName: p.fullName,
        role: 'STUDENT',
        email: isSyntheticEmail ? null : finalEmail,
        tempPassword: p.tempPassword,
      });
    }

    await tx.auditLog.create({
      data: {
        adminId: params.actorUserId,
        action: 'ORG_BULK_STUDENTS_PROVISIONED',
        targetType: 'ORGANIZATION',
        targetId: params.orgId,
        details: JSON.stringify({ count: results.length, batchId: params.batchId || null }),
      },
    });

    return results;
  });
}

/**
 * Transitions a member's status (ACTIVE / SUSPENDED / ALUMNI), enforcing seat caps on reactivation
 * and immediately revoking active JWTs via tokenVersion increment on suspension/archiving.
 */
export async function updateOrgMemberStatus(params: {
  orgId: string;
  actorUserId: string;
  memberId: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'ALUMNI';
}) {
  return prisma.$transaction(async (tx) => {
    const orgRows = await tx.$queryRaw<
      Array<{ id: string; seat_limit: number; staff_limit: number }>
    >`
      SELECT id, seat_limit, staff_limit
      FROM organizations
      WHERE id = ${params.orgId}::uuid
      FOR UPDATE
    `;
    const org = orgRows[0];
    if (!org) throw new ProvisionError(404, 'Organization not found.');

    const member = await tx.organizationMember.findFirst({
      where: { id: params.memberId, organizationId: params.orgId },
    });
    if (!member) throw new ProvisionError(404, 'Member not found.');
    if (member.role === 'ORG_OWNER') {
      throw new ProvisionError(403, 'Cannot suspend or archive the organization owner.');
    }

    if (params.status === 'ACTIVE' && member.status !== 'ACTIVE') {
      if (member.role === 'STUDENT') {
        const activeStudents = await tx.organizationMember.count({
          where: { organizationId: params.orgId, role: 'STUDENT', status: 'ACTIVE' },
        });
        if (!hasAvailableStudentSeat(activeStudents, org.seat_limit)) {
          throw new ProvisionError(402, `Student seat limit reached (${activeStudents}/${org.seat_limit}).`);
        }
      } else {
        const activeStaff = await tx.organizationMember.count({
          where: {
            organizationId: params.orgId,
            role: { in: ['ORG_OWNER', 'ORG_ADMIN', 'TEACHER', 'STAFF'] },
            status: 'ACTIVE',
          },
        });
        if (!hasAvailableStaffSeat(activeStaff, org.staff_limit)) {
          throw new ProvisionError(402, `Staff seat limit reached (${activeStaff}/${org.staff_limit}).`);
        }
      }
    }

    const updated = await tx.organizationMember.update({
      where: { id: member.id },
      data: { status: params.status, updatedAt: new Date() },
    });

    if (params.status !== 'ACTIVE') {
      await tx.user.update({
        where: { id: member.userId },
        data: { tokenVersion: { increment: 1 } },
      });
    }

    await tx.auditLog.create({
      data: {
        adminId: params.actorUserId,
        action: 'ORG_MEMBER_STATUS_CHANGED',
        targetType: 'ORGANIZATION_MEMBER',
        targetId: member.id,
        details: JSON.stringify({ oldStatus: member.status, newStatus: params.status }),
      },
    });

    return updated;
  });
}

export async function resetOrgMemberPassword(params: {
  orgId: string;
  actorUserId: string;
  memberId: string;
  newPassword?: string;
}) {
  const member = await prisma.organizationMember.findFirst({
    where: { id: params.memberId, organizationId: params.orgId },
    include: { user: { select: { id: true, fullName: true } } },
  });
  if (!member) throw new ProvisionError(404, 'Member not found.');
  if (member.role === 'ORG_OWNER') {
    throw new ProvisionError(403, 'Organization owner must use standard password reset.');
  }

  const tempPassword = params.newPassword?.trim() || generateStrongTempPassword();
  const pwdProblem = validateOrgPassword(tempPassword);
  if (pwdProblem) throw new ProvisionError(400, pwdProblem);

  const hashedPassword = await bcrypt.hash(tempPassword, 12);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: member.userId },
      data: {
        password: hashedPassword,
        mustChangePassword: true,
        tokenVersion: { increment: 1 },
        updatedAt: new Date(),
      },
    }),
    prisma.auditLog.create({
      data: {
        adminId: params.actorUserId,
        action: 'ORG_MEMBER_PASSWORD_RESET',
        targetType: 'ORGANIZATION_MEMBER',
        targetId: member.id,
        details: JSON.stringify({ orgLoginId: member.orgLoginId }),
      },
    }),
  ]);

  return { memberId: member.id, orgLoginId: member.orgLoginId, tempPassword };
}

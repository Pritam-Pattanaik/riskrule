import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  canManageOrgBilling,
  canManageOrgMembers,
  canViewStudentRecord,
  isOrgSessionActive,
  maskTradePnlForRole,
} from '../../src/lib/orgScope';

const SRC = path.resolve(__dirname, '../../src');

test('billing management is strictly restricted to ORG_OWNER', () => {
  assert.equal(canManageOrgBilling('ORG_OWNER'), true);
  assert.equal(canManageOrgBilling('ORG_ADMIN'), false);
  assert.equal(canManageOrgBilling('TEACHER'), false);
  assert.equal(canManageOrgBilling('STAFF'), false);
  assert.equal(canManageOrgBilling('STUDENT'), false);
});

test('member management is allowed only for ORG_OWNER and ORG_ADMIN', () => {
  assert.equal(canManageOrgMembers('ORG_OWNER'), true);
  assert.equal(canManageOrgMembers('ORG_ADMIN'), true);
  assert.equal(canManageOrgMembers('TEACHER'), false);
  assert.equal(canManageOrgMembers('STAFF'), false);
  assert.equal(canManageOrgMembers('STUDENT'), false);
});

test('isOrgSessionActive blocks suspended organizations and suspended/alumni members', () => {
  assert.equal(isOrgSessionActive('ACTIVE', 'ACTIVE').allowed, true);
  assert.equal(isOrgSessionActive('TRIAL', 'ACTIVE').allowed, true);
  assert.equal(isOrgSessionActive('SUSPENDED', 'ACTIVE').allowed, false);
  assert.equal(isOrgSessionActive('ACTIVE', 'SUSPENDED').allowed, false);
  assert.equal(isOrgSessionActive('ACTIVE', 'ALUMNI').allowed, false);
});

test('TEACHER can view only students in assigned batches; STUDENT sees only self', () => {
  const teacher = { userId: 't-1', orgRole: 'TEACHER', assignedBatchIds: ['batch-a'] };

  assert.equal(
    canViewStudentRecord(teacher, { studentUserId: 's-1', studentBatchIds: ['batch-a', 'batch-c'] }),
    true,
  );
  assert.equal(
    canViewStudentRecord(teacher, { studentUserId: 's-2', studentBatchIds: ['batch-b'] }),
    false,
  );
  assert.equal(
    canViewStudentRecord(teacher, { studentUserId: 's-3', studentBatchIds: [] }),
    false,
  );

  const student = { userId: 's-1', orgRole: 'STUDENT', assignedBatchIds: [] };
  assert.equal(canViewStudentRecord(student, { studentUserId: 's-1', studentBatchIds: ['batch-a'] }), true);
  assert.equal(canViewStudentRecord(student, { studentUserId: 's-2', studentBatchIds: ['batch-a'] }), false);
});

test('STAFF PnL privacy mode masks financial PnL while keeping discipline telemetry', () => {
  const sampleTrade = {
    id: 'tr-1',
    symbol: 'NIFTY24500CE',
    status: 'LOSS',
    disciplineScore: 42,
    pnl: -4500,
    netPnl: -4620,
    charges: 120,
    entryPrice: 150,
    exitPrice: 90,
    quantity: 75,
  };

  const masked = maskTradePnlForRole(sampleTrade, 'STAFF', true);
  assert.equal(masked.pnl, null);
  assert.equal(masked.netPnl, null);
  assert.equal(masked.charges, null);
  assert.equal(masked.entryPrice, null);
  assert.equal(masked.exitPrice, null);
  assert.equal(masked.disciplineScore, 42);
  assert.equal(masked.symbol, 'NIFTY24500CE');

  const unmaskedForTeacher = maskTradePnlForRole(sampleTrade, 'TEACHER', true);
  assert.equal(unmaskedForTeacher.netPnl, -4620);
});

test('admin GET /brokers endpoint never returns raw brokerConnection rows without sanitization', () => {
  const adminSrc = fs.readFileSync(path.join(SRC, 'routes/admin.ts'), 'utf8');
  assert.match(adminSrc, /sanitizeBrokerConnection/, 'admin.ts must sanitize broker connections');
});

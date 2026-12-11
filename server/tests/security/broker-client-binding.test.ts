import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateBrokerClientClaim,
  hashOwnerEmail,
  normalizeBrokerClientId,
  requiresBrokerClientId,
} from '../../src/lib/brokers/clientBinding';

test('normalizeBrokerClientId strips spaces, normalizes case, and rejects empty values', () => {
  assert.equal(normalizeBrokerClientId(' 1111 734625 '), '1111734625');
  assert.equal(normalizeBrokerClientId(' a123456 '), 'A123456');
  assert.equal(normalizeBrokerClientId('   '), null);
  assert.equal(normalizeBrokerClientId(null), null);
});

test('requiresBrokerClientId covers real client-ID brokers and excludes alias-only exchanges', () => {
  assert.equal(requiresBrokerClientId('DHAN'), true);
  assert.equal(requiresBrokerClientId('angelone'), true);
  assert.equal(requiresBrokerClientId('zerodha'), true);
  assert.equal(requiresBrokerClientId('groww'), true);
  assert.equal(requiresBrokerClientId('5paisa'), true);
  assert.equal(requiresBrokerClientId('delta_exchange'), false);
  assert.equal(requiresBrokerClientId('bullforce'), false);
});

test('evaluateBrokerClientClaim blocks separate emails from claiming an existing Client ID', () => {
  const emailAHash = hashOwnerEmail('traderA@gmail.com');
  const emailBHash = hashOwnerEmail('traderB@gmail.com');

  const existingBinding = {
    id: 'bind-1',
    broker: 'dhan',
    normalizedClientId: '1111734625',
    userId: 'user-a',
    ownerEmailHash: emailAHash,
    isVerified: true,
  };

  // Same user can reconnect after disconnect
  const sameUser = evaluateBrokerClientClaim({
    broker: 'dhan',
    normalizedClientId: '1111734625',
    currentUserId: 'user-a',
    currentEmailHash: emailAHash,
    bindingByClientId: existingBinding,
    bindingByUserBroker: existingBinding,
  });
  assert.deepEqual(sameUser, { allowed: true, mode: 'keep' });

  // Different user / email is blocked with 409
  const otherUser = evaluateBrokerClientClaim({
    broker: 'dhan',
    normalizedClientId: '1111734625',
    currentUserId: 'user-b',
    currentEmailHash: emailBHash,
    bindingByClientId: existingBinding,
    bindingByUserBroker: null,
  });
  assert.equal(otherUser.allowed, false);
  if (!otherUser.allowed) {
    assert.equal(otherUser.status, 409);
    assert.equal(otherUser.code, 'CLIENT_ID_ALREADY_BOUND');
  }
});

test('evaluateBrokerClientClaim keeps verified lock after account deletion for separate emails', () => {
  const emailAHash = hashOwnerEmail('traderA@gmail.com');
  const emailBHash = hashOwnerEmail('traderB@gmail.com');

  const deletedAccountBinding = {
    id: 'bind-1',
    broker: 'dhan',
    normalizedClientId: '1111734625',
    userId: null,
    ownerEmailHash: emailAHash,
    isVerified: true,
  };

  const blockedOtherEmail = evaluateBrokerClientClaim({
    broker: 'dhan',
    normalizedClientId: '1111734625',
    currentUserId: 'new-user-b',
    currentEmailHash: emailBHash,
    bindingByClientId: deletedAccountBinding,
    bindingByUserBroker: null,
  });
  assert.equal(blockedOtherEmail.allowed, false);

  const allowedSameEmail = evaluateBrokerClientClaim({
    broker: 'dhan',
    normalizedClientId: '1111734625',
    currentUserId: 'reregistered-user-a',
    currentEmailHash: emailAHash,
    bindingByClientId: deletedAccountBinding,
    bindingByUserBroker: null,
  });
  assert.deepEqual(allowedSameEmail, { allowed: true, mode: 'reattach_deleted_same_email' });
});

test('evaluateBrokerClientClaim locks verified accounts to one Client ID while permitting unverified typo fixes', () => {
  const emailAHash = hashOwnerEmail('traderA@gmail.com');

  const verifiedBinding = {
    id: 'bind-1',
    broker: 'dhan',
    normalizedClientId: '1111734625',
    userId: 'user-a',
    ownerEmailHash: emailAHash,
    isVerified: true,
  };

  const blockedSwitch = evaluateBrokerClientClaim({
    broker: 'dhan',
    normalizedClientId: '9999888877',
    currentUserId: 'user-a',
    currentEmailHash: emailAHash,
    bindingByClientId: null,
    bindingByUserBroker: verifiedBinding,
  });
  assert.equal(blockedSwitch.allowed, false);
  if (!blockedSwitch.allowed) {
    assert.equal(blockedSwitch.status, 409);
    assert.equal(blockedSwitch.code, 'USER_CLIENT_ID_LOCKED');
  }

  const unverifiedBinding = { ...verifiedBinding, isVerified: false };
  const allowedTypoFix = evaluateBrokerClientClaim({
    broker: 'dhan',
    normalizedClientId: '9999888877',
    currentUserId: 'user-a',
    currentEmailHash: emailAHash,
    bindingByClientId: null,
    bindingByUserBroker: unverifiedBinding,
  });
  assert.deepEqual(allowedTypoFix, { allowed: true, mode: 'replace_unverified' });
});


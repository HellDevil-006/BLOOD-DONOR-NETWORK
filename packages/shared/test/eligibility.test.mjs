import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCompatibleDonorGroups,
  checkDonationEligibility,
  calculateDistanceKm,
  normalizePhone,
  computeDonorBadges,
} from '../dist/index.js';

test('getCompatibleDonorGroups handles universal donor and recipient correctly', () => {
  assert.deepEqual(getCompatibleDonorGroups('O-'), ['O-']);
  assert.deepEqual(getCompatibleDonorGroups('AB+'), [
    'O-',
    'O+',
    'A-',
    'A+',
    'B-',
    'B+',
    'AB-',
    'AB+',
  ]);
  assert.deepEqual(getCompatibleDonorGroups('A+'), ['O-', 'O+', 'A-', 'A+']);
});

test('checkDonationEligibility enforces 90-day gap', () => {
  const ref = new Date('2026-06-01T00:00:00Z');
  assert.equal(checkDonationEligibility(null, ref).isEligible, true);

  const recent = new Date('2026-04-15T00:00:00Z'); // 47 days ago
  const resRecent = checkDonationEligibility(recent, ref);
  assert.equal(resRecent.isEligible, false);
  assert.equal(resRecent.daysRemaining, 43);

  const older = new Date('2026-02-01T00:00:00Z'); // 120 days ago
  assert.equal(checkDonationEligibility(older, ref).isEligible, true);
});

test('normalizePhone normalizes Indian mobile numbers to +91 format', () => {
  assert.equal(normalizePhone('9876543210'), '+919876543210');
  assert.equal(normalizePhone('09876543210'), '+919876543210');
  assert.equal(normalizePhone('+919876543210'), '+919876543210');
});

test('calculateDistanceKm computes distance accurately', () => {
  const dist = calculateDistanceKm(28.6139, 77.209, 28.5355, 77.391);
  assert.ok(dist > 15 && dist < 25, `Expected ~19.8km, got ${dist}`);
});

test('computeDonorBadges unlocks milestone badges accurately', () => {
  const badges3 = computeDonorBadges(3);
  assert.equal(badges3.find((b) => b.id === 'first-drop')?.earned, true);
  assert.equal(badges3.find((b) => b.id === 'lifesaver-3')?.earned, true);
  assert.equal(badges3.find((b) => b.id === 'hero-5')?.earned, false);
});

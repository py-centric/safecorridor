import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HAPTIC_PATTERNS,
  describeHapticPattern,
  isHapticsSupported,
  triggerHaptic,
} from './haptics.ts';

test('triggerHaptic dispatches exact SOS pattern when enabled and supported', () => {
  const calls: Array<number | number[]> = [];
  const mockNav = {
    vibrate: (pattern: number | number[]) => {
      calls.push(pattern);
      return true;
    },
  };

  assert.equal(isHapticsSupported(mockNav), true);
  const res = triggerHaptic('panic', true, mockNav);
  assert.equal(res.triggered, true);
  assert.equal(res.supported, true);
  assert.deepEqual(calls[0], HAPTIC_PATTERNS.panic);
});

test('triggerHaptic respects disabled flag and does not vibrate', () => {
  let called = false;
  const mockNav = {
    vibrate: () => {
      called = true;
      return true;
    },
  };

  const res = triggerHaptic('hazard_critical', false, mockNav);
  assert.equal(res.triggered, false);
  assert.equal(called, false);
});

test('triggerHaptic gracefully no-ops when vibrate API is absent', () => {
  const unsupportedNav = {};
  assert.equal(isHapticsSupported(unsupportedNav), false);
  const res = triggerHaptic('hazard_moderate', true, unsupportedNav);
  assert.equal(res.triggered, false);
  assert.equal(res.supported, false);
  assert.ok(describeHapticPattern('panic').includes('SOS'));
});

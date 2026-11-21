import test from 'node:test';
import assert from 'node:assert/strict';
import { toLocalDateString } from './date';

test('toLocalDateString uses local calendar fields, not UTC', () => {
  const earlyMorning = new Date(2026, 10, 2, 1, 30, 0);
  assert.equal(toLocalDateString(earlyMorning), '2026-11-02');

  const lateNight = new Date(2026, 11, 31, 23, 59, 0);
  assert.equal(toLocalDateString(lateNight), '2026-12-31');
});

test('toLocalDateString pads month and day', () => {
  const date = new Date(2026, 0, 5, 12, 0, 0);
  assert.equal(toLocalDateString(date), '2026-01-05');
});

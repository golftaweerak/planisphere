import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const astro = require('../js/astronomy.js');

function assertNear(actual, expected, eps = 1e-9) {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `Expected ${actual} to be within ${eps} of ${expected}`
  );
}

test('getDayOfYear maps calendar dates across the 365-day planisphere ring', () => {
  assert.equal(astro.getDayOfYear(1, 1), 1);
  assert.equal(astro.getDayOfYear(2, 28), 59);
  assert.equal(astro.getDayOfYear(2, 29), 59.5);
  assert.equal(astro.getDayOfYear(3, 1), 60);
  assert.equal(astro.getDayOfYear(11, 20), 324);
  assert.equal(astro.getDayOfYear(12, 31), 365);
});

test('angleFromDateTime matches exact calibration formula for Northern Hemisphere', () => {
  assertNear(astro.angleFromDateTime('north', 1, 12), -0.7);
  assertNear(astro.angleFromDateTime('north', 1, 0), 179.3);

  const nov20Doy = astro.getDayOfYear(11, 20);
  const nov20Expected = 180 - 20 * 15 - (0.7 + ((nov20Doy - 1) / 365) * 360);
  assertNear(astro.angleFromDateTime('north', nov20Doy, 20), nov20Expected);

  // Verify the Nov 20 date mark lands on the 20:00 mask tick (240° clockwise from top)
  const nov20DateOnDisc = 0.7 + ((nov20Doy - 1) / 365) * 360;
  const apparentPos = astro.normalizeAngle360(nov20DateOnDisc + nov20Expected);
  assertNear(apparentPos, 240, 1e-9);
});

test('angleFromDateTime matches exact calibration formula for Southern Hemisphere', () => {
  assertNear(astro.angleFromDateTime('south', 1, 12), 255.0);
  assertNear(astro.angleFromDateTime('south', 1, 0), 75.0);

  const nov20Doy = astro.getDayOfYear(11, 20);
  const nov20Expected = 180 + 20 * 15 - (105.0 - ((nov20Doy - 1) / 365) * 360);
  assertNear(astro.angleFromDateTime('south', nov20Doy, 20), nov20Expected);
});

test('hourFromAngle inverts angleFromDateTime across both hemispheres', () => {
  const sampleDays = [1, 59, 60, 172, 265, 324, 365];
  const sampleHours = [0, 0.25, 5.5, 12, 18.75, 20, 23.95];

  for (const hemisphere of ['north', 'south']) {
    for (const doy of sampleDays) {
      for (const hour of sampleHours) {
        const angle = astro.angleFromDateTime(hemisphere, doy, hour);
        const recovered = astro.hourFromAngle(hemisphere, doy, angle);
        assertNear(recovered, hour, 1e-9);
      }
    }
  }
});

test('deltaHoursFromDeltaAngle matches rotation sign in both hemispheres', () => {
  assertNear(astro.deltaHoursFromDeltaAngle('north', 15), -1);
  assertNear(astro.deltaHoursFromDeltaAngle('north', -30), 2);
  assertNear(astro.deltaHoursFromDeltaAngle('south', 15), 1);
  assertNear(astro.deltaHoursFromDeltaAngle('south', -30), -2);
});

test('shortestAngleDelta always stays within [-180, 180)', () => {
  assertNear(astro.shortestAngleDelta(350, 10), 20);
  assertNear(astro.shortestAngleDelta(10, 350), -20);
  assertNear(astro.shortestAngleDelta(0, 180), -180);
  assertNear(astro.shortestAngleDelta(725, 365), 0);
});

test('stepDateTime rolls over midnight and year boundaries cleanly', () => {
  const nextDay = astro.stepDateTime(2026, 11, 20, 23.5, 1);
  assert.deepEqual(nextDay, {
    year: 2026,
    month: 11,
    day: 21,
    hourDecimal: 0.5
  });

  const nextYear = astro.stepDateTime(2026, 12, 31, 23.0, 2);
  assert.deepEqual(nextYear, {
    year: 2027,
    month: 1,
    day: 1,
    hourDecimal: 1.0
  });

  const prevYear = astro.stepDateTime(2026, 1, 1, 0.5, -1);
  assert.deepEqual(prevYear, {
    year: 2025,
    month: 12,
    day: 31,
    hourDecimal: 23.5
  });
});

test('formatting helpers output Thai Buddhist Era dates and 24-hour times', () => {
  assert.equal(astro.formatTimeHHMM(20.5), '20:30');
  assert.equal(astro.formatThaiTimeLabel(20.5), '20:30 น.');
  assert.equal(astro.formatThaiDateLabel(2026, 11, 20), '20 พฤศจิกายน 2569');
  assert.equal(astro.formatISODate(2026, 11, 20), '2026-11-20');
});

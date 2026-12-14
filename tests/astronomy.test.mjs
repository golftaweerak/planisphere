import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const astro = require('../js/astronomy.js');
const constellationsMod = require('../js/constellations.js');
const quizMod = require('../js/quiz.js');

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

test('getSolarEvents computes realistic sunrise, sunset, and astronomical twilight at 15°N', () => {
  const equinox = astro.getSolarEvents(astro.getDayOfYear(3, 21));
  assert.ok(equinox.sunrise > 6.0 && equinox.sunrise < 6.7, `equinox sunrise=${equinox.sunrise}`);
  assert.ok(equinox.sunset > 18.0 && equinox.sunset < 18.7, `equinox sunset=${equinox.sunset}`);
  assert.ok(equinox.astronomicalDawn < equinox.sunrise);
  assert.ok(equinox.astronomicalDusk > equinox.sunset);

  const summer = astro.getSolarEvents(astro.getDayOfYear(6, 21));
  const winter = astro.getSolarEvents(astro.getDayOfYear(12, 21));
  const summerDayLength = summer.sunset - summer.sunrise;
  const winterDayLength = winter.sunset - winter.sunrise;
  assert.ok(summerDayLength > 12.6 && summerDayLength < 13.4);
  assert.ok(winterDayLength > 11.0 && winterDayLength < 11.8);
});

test('getLocalSiderealTime advances 24h per solar day and wraps cleanly', () => {
  const lstMar21Noon = astro.getLocalSiderealTime(80, 12);
  assertNear(lstMar21Noon, 0, 1e-9);
  const lstMar21Midnight = astro.getLocalSiderealTime(80, 0);
  assertNear(lstMar21Midnight, 12, 1e-9);
});

test('parseSkyParams and serializeSkyParams round-trip cleanly and reject invalid input', () => {
  const query = astro.serializeSkyParams({
    year: 2026,
    month: 12,
    day: 14,
    hourDecimal: 21.5,
    hemisphere: 'south',
    showGrid: false
  });
  assert.equal(query, '?date=2026-12-14&time=21%3A30&hemi=south&grid=0');

  const parsed = astro.parseSkyParams(query);
  assert.deepEqual(parsed, {
    year: 2026,
    month: 12,
    day: 14,
    hourDecimal: 21.5,
    hemisphere: 'south',
    showGrid: false
  });

  const malformed = astro.parseSkyParams('?date=2026-02-31&time=29:99&hemi=west&grid=abc');
  assert.deepEqual(malformed, {});
});

test('constellations visibility and best nighttime viewing calculations work accurately', () => {
  const orion = constellationsMod.CONSTELLATIONS.find((c) => c.id === 'orion');
  const crux = constellationsMod.CONSTELLATIONS.find((c) => c.id === 'crux');
  const polaris = constellationsMod.CONSTELLATIONS.find((c) => c.id === 'ursa-minor');

  assert.ok(orion && crux && polaris);

  const nov20Doy = astro.getDayOfYear(11, 20);
  const orionAt20 = constellationsMod.getConstellationStatus(orion, nov20Doy, 20.0);
  assert.equal(orionAt20.isVisibleNow, true);
  assert.equal(orionAt20.directionLabel, 'กำลังขึ้นทางทิศตะวันออก');

  const orionBest = constellationsMod.getBestNighttimeHour(orion, nov20Doy);
  assert.equal(orionBest.isPeakNight, true);
  assert.ok(orionBest.hourDecimal >= 0 && orionBest.hourDecimal <= 4);

  const may1Doy = astro.getDayOfYear(5, 1);
  const cruxBest = constellationsMod.getBestNighttimeHour(crux, may1Doy);
  assert.equal(cruxBest.isPeakNight, true);
  assert.ok(cruxBest.hourDecimal >= 20 && cruxBest.hourDecimal <= 23.5);

  const polarisStatus = constellationsMod.getConstellationStatus(polaris, nov20Doy, 12.0);
  assert.equal(polarisStatus.circumpolar, true);
  assert.equal(polarisStatus.isVisibleNow, true);
});

test('quiz engine validates rotation challenges and multiple-choice questions', () => {
  const engine = quizMod.createQuizEngine();
  const q1 = engine.getCurrentQuestion();
  assert.equal(q1.type, 'rotate');

  // Wrong hemisphere should fail
  const wrongHemi = engine.checkRotateAnswer({ hemisphere: 'south', hourDecimal: q1.target.hourDecimal });
  assert.equal(wrongHemi.correct, false);

  // Move to next question and test choice question
  let safety = 0;
  while (engine.getCurrentQuestion().type !== 'choice' && safety < 20) {
    engine.nextQuestion();
    safety += 1;
  }
  const choiceQ = engine.getCurrentQuestion();
  assert.equal(choiceQ.type, 'choice');
  const rightChoice = engine.checkChoiceAnswer(choiceQ.correctIndex);
  assert.equal(rightChoice.correct, true);

  engine.reset();
  assert.equal(engine.getStats().score, 0);
  assert.equal(engine.getStats().answered, 0);
  assert.equal(engine.getStats().index, 0);
});

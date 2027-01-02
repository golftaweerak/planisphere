import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const astro = require('../js/astronomy.js');
const constellationsMod = require('../js/constellations.js');
const quizMod = require('../js/quiz.js');
const mathRender = require('../js/math-render.js');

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

test('quiz checkRotateAnswer grades physical displayAngle accurately regardless of local date', () => {
  const engine = quizMod.createQuizEngine();
  const q1 = engine.getCurrentQuestion(); // Nov 20 @ 20:00 North
  const nov20Doy = astro.getDayOfYear(11, 20);
  const dec15Doy = astro.getDayOfYear(12, 15);

  // User physically aligns Nov 20 on outer ring with 20:00 on mask, even while picker says Dec 15
  const physicalNov20At20 = astro.angleFromDateTime('north', nov20Doy, 20.0);
  const wrongDateClockHour = astro.hourFromAngle('north', dec15Doy, physicalNov20At20);

  const passRes = engine.checkRotateAnswer({
    hemisphere: 'north',
    hourDecimal: wrongDateClockHour,
    displayAngle: physicalNov20At20
  });
  assert.equal(passRes.correct, true);
  assertNear(passRes.diffMinutes, 0, 1e-6);

  // Inverse: user sets 20:00 on Dec 15 (misaligned physical disc for Nov 20!) -> must fail
  const engine2 = quizMod.createQuizEngine();
  const physicalDec15At20 = astro.angleFromDateTime('north', dec15Doy, 20.0);
  const failRes = engine2.checkRotateAnswer({
    hemisphere: 'north',
    hourDecimal: 20.0,
    displayAngle: physicalDec15At20
  });
  assert.equal(failRes.correct, false);
  assert.ok(failRes.diffMinutes > 90);
});

test('quiz navigation (prev/next), score cap, midnight diff, and Q2/Q6/Q7 calibrations pass', () => {
  assertNear(quizMod.circularMinutesDiff(23.833333, 0.083333), 15, 0.1);

  const engine = quizMod.createQuizEngine();
  const total = engine.getStats().total;

  // Test prevQuestion wrapping from 0 -> total - 1 -> 0
  engine.prevQuestion();
  assert.equal(engine.getStats().index, total - 1);
  engine.nextQuestion();
  assert.equal(engine.getStats().index, 0);

  // Answer every question once and verify Q2 (06:00 solar), Q6 (Vega 21:05), Q7 (Antares 20:52) pass
  for (let i = 0; i < total; i += 1) {
    const q = engine.getCurrentQuestion();
    if (q.type === 'choice') {
      const res = engine.checkChoiceAnswer(q.correctIndex);
      assert.equal(res.correct, true);
    } else if (q.id === 'equinox-sunrise') {
      const angle6am = astro.angleFromDateTime('north', astro.getDayOfYear(3, 21), 6.0);
      const res = engine.checkRotateAnswer({ hemisphere: 'north', hourDecimal: 6.0, displayAngle: angle6am });
      assert.equal(res.correct, true);
    } else if (q.id === 'vega-aug13-culmination') {
      const angleVega = astro.angleFromDateTime('north', astro.getDayOfYear(8, 13), 21.08);
      const res = engine.checkRotateAnswer({ hemisphere: 'north', hourDecimal: 21.08, displayAngle: angleVega });
      assert.equal(res.correct, true);
    } else if (q.id === 'scorpius-jul15-south') {
      const angleAntares = astro.angleFromDateTime('south', astro.getDayOfYear(7, 15), 20.87);
      const res = engine.checkRotateAnswer({ hemisphere: 'south', hourDecimal: 20.87, displayAngle: angleAntares });
      assert.equal(res.correct, true);
    } else {
      const doy = astro.getDayOfYear(q.setup.month, q.setup.day);
      const angle = astro.angleFromDateTime(q.target.hemisphere, doy, q.target.hourDecimal);
      const res = engine.checkRotateAnswer({
        hemisphere: q.target.hemisphere,
        hourDecimal: q.target.hourDecimal,
        displayAngle: angle
      });
      assert.equal(res.correct, true);
    }
    engine.nextQuestion();
  }

  // Navigating past the end and answering again must NOT inflate score beyond total
  const q0 = engine.getCurrentQuestion();
  const q0Doy = astro.getDayOfYear(q0.setup.month, q0.setup.day);
  const retryRes = engine.checkRotateAnswer({
    hemisphere: q0.target.hemisphere,
    hourDecimal: q0.target.hourDecimal,
    displayAngle: astro.angleFromDateTime(q0.target.hemisphere, q0Doy, q0.target.hourDecimal)
  });
  assert.equal(retryRes.isPracticeRetry, true);

  const stats = engine.getStats();
  assert.equal(stats.score, total);
  assert.equal(stats.answered, total);
});

test('formatLstHms, formatLstTex, and parseHmsSegments support superscript LST formatting', () => {
  assert.equal(astro.formatLstHms(14 + 25 / 60), '14h 25m');
  assert.equal(astro.formatLstTex(14 + 25 / 60), '14^{\\mathrm{h}}\\,25^{\\mathrm{m}}');
  assert.deepEqual(mathRender.parseHmsSegments('LST 14h 25m'), [
    { type: 'text', value: 'LST ' },
    { type: 'hms', h: '14', m: '25', s: null }
  ]);
});

test('reverse stepDateTime rolls back cleanly across midnight and Jan 1 boundary', () => {
  const prevNight = astro.stepDateTime(2026, 1, 1, 0.5, -1.5);
  assert.equal(prevNight.year, 2025);
  assert.equal(prevNight.month, 12);
  assert.equal(prevNight.day, 31);
  assertNear(prevNight.hourDecimal, 23.0, 1e-9);
});

test('extended parseSkyParams and serializeSkyParams handle tab and nv safely', () => {
  const qs = astro.serializeSkyParams({
    year: 2026,
    month: 12,
    day: 21,
    hourDecimal: 20.0,
    hemisphere: 'south',
    showGrid: true,
    activeTab: 'constellations',
    nightVision: true
  });
  const parsed = astro.parseSkyParams(qs);
  assert.equal(parsed.hemisphere, 'south');
  assert.equal(parsed.tab, 'constellations');
  assert.equal(parsed.nightVision, true);

  const sanitized = astro.parseSkyParams('?tab=evil&nv=yes');
  assert.equal(sanitized.tab, undefined);
  assert.equal(sanitized.nightVision, undefined);
});

test('getLongitudeOffsetInfo computes meridian, delta longitude, and minute offsets', () => {
  const bkk = astro.getLongitudeOffsetInfo(100.5, 7);
  assertNear(bkk.standardMeridianDeg, 105, 1e-9);
  assertNear(bkk.deltaLonDeg, -4.5, 1e-9);
  assertNear(bkk.offsetMinutes, -18, 1e-9);

  const ubon = astro.getLongitudeOffsetInfo(104.8, 7);
  assertNear(ubon.offsetMinutes, -0.8, 1e-9);

  const std = astro.getLongitudeOffsetInfo(105.0, 7);
  assertNear(std.offsetMinutes, 0, 1e-9);
  assert.equal(astro.formatOffsetMinutes(std.offsetMinutes), '0 นาที');
  assert.equal(astro.formatLongitudeLabel(105), '105°E');
  assert.equal(astro.formatLongitudeLabel(-75), '75°W');

  const nyEast = astro.getLongitudeOffsetInfo(-74, -5);
  assertNear(nyEast.standardMeridianDeg, -75, 1e-9);
  assertNear(nyEast.offsetMinutes, 4, 1e-9);
  assert.equal(astro.formatOffsetMinutes(nyEast.offsetMinutes), '+4 นาที');
});

test('getLocalMeanTime and getStandardTimeFromDiscHour round-trip in both modes', () => {
  const bkkLmt = astro.getLocalMeanTime(20.0, 100.5, 7, true);
  assertNear(bkkLmt, 19.7, 1e-9);
  assert.equal(astro.formatTimeHHMM(bkkLmt), '19:42');
  assertNear(astro.getStandardTimeFromDiscHour(bkkLmt, 100.5, 7, true), 20.0, 1e-9);

  const bkkUncomp = astro.getLocalMeanTime(20.0, 100.5, 7, false);
  assertNear(bkkUncomp, 20.0, 1e-9);
  assertNear(astro.getStandardTimeFromDiscHour(bkkUncomp, 100.5, 7, false), 20.0, 1e-9);
});

test('getSiderealTimeForObserver differs by ~17.2 min between Bangkok and Ubon when ON, and matches when OFF', () => {
  const bkkOn = astro.getSiderealTimeForObserver({
    year: 2026, month: 12, day: 23, hourDecimal: 20.0,
    observerLonDeg: 100.5, tzOffsetHours: 7, useLongitudeCompensation: true
  });
  const ubonOn = astro.getSiderealTimeForObserver({
    year: 2026, month: 12, day: 23, hourDecimal: 20.0,
    observerLonDeg: 104.8, tzOffsetHours: 7, useLongitudeCompensation: true
  });
  const diffMinOn = astro.normalizeHours24(ubonOn - bkkOn) * 60;
  assertNear(diffMinOn, 17.2, 1e-6);

  const bkkOff = astro.getSiderealTimeForObserver({
    year: 2026, month: 12, day: 23, hourDecimal: 20.0,
    observerLonDeg: 100.5, tzOffsetHours: 7, useLongitudeCompensation: false
  });
  const ubonOff = astro.getSiderealTimeForObserver({
    year: 2026, month: 12, day: 23, hourDecimal: 20.0,
    observerLonDeg: 104.8, tzOffsetHours: 7, useLongitudeCompensation: false
  });
  assertNear(bkkOff, ubonOff, 1e-12);
});

test('THAILAND_PROVINCES includes all 77 unique provinces with valid coordinates and lookup', () => {
  assert.equal(astro.THAILAND_PROVINCES.length, 77);
  const names = new Set(astro.THAILAND_PROVINCES.map((p) => p.name));
  assert.equal(names.size, 77);

  for (const prov of astro.THAILAND_PROVINCES) {
    assert.ok(prov.latDeg >= 5 && prov.latDeg <= 21, `invalid lat for ${prov.name}: ${prov.latDeg}`);
    assert.ok(prov.lonDeg >= 97 && prov.lonDeg <= 106, `invalid lon for ${prov.name}: ${prov.lonDeg}`);
    assert.equal(prov.tzHours, 7);
  }

  assert.equal(astro.findObserverLocation('กรุงเทพมหานคร').lonDeg, 100.5);
  assert.equal(astro.findObserverLocation('กรุงเทพฯ').name, 'กรุงเทพมหานคร');
  assert.equal(astro.findObserverLocation('อุบลราชธานี').lonDeg, 104.85);
  assert.equal(astro.findObserverLocation('แม่ฮ่องสอน').lonDeg, 97.97);
  assert.equal(astro.findObserverLocation('ภูเก็ต').lonDeg, 98.39);
  assert.equal(astro.findObserverLocation('เส้นเวลามาตรฐาน (105.0°E)').lonDeg, 105.0);
});

test('v22: sky-preview conformal projection, Polaris at 15N North, uncrossed Taurus/Gemini, zero roundRect, zero emoji, SW planisphere-v40', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const skyPreview = require('../js/sky-preview.js');

  // Polaris sits near Alt = observer latitude (~15°N) and Az ~ 0° (North)
  const pol = skyPreview.projectHorizonStar(2.53, 89.26, 20.0, 15.0, 0, 320, 180);
  assert.ok(pol.altDeg >= 13.5 && pol.altDeg <= 16.5, `Polaris altDeg=${pol.altDeg}`);
  assert.equal(pol.visible, true);

  // Conformal aspect invariance check: at Alt=45°, 1° east/west and 1° up/down project to ~equal pixel lengths
  const p0 = skyPreview.projectHorizonStar(0, 45, 0, 0, 180, 320, 186, 45);
  const pE = skyPreview.projectHorizonStar(-1 / 15, 45, 0, 0, 180, 320, 186, 45);
  const pN = skyPreview.projectHorizonStar(0, 46, 0, 0, 180, 320, 186, 45);
  const dX = Math.hypot(pE.sx - p0.sx, pE.sy - p0.sy);
  const dY = Math.hypot(pN.sx - p0.sx, pN.sy - p0.sy);
  const ratio = dX / Math.max(1e-6, dY);
  assert.ok(ratio > 0.7 && ratio < 1.35, `Expected near-conformal ratio, got ${ratio}`);

  // Taurus & Gemini verified uncrossed edges + Sagittarius & Perseus present
  const taurus = skyPreview.SKY_CONSTELLATIONS.find((c) => c.id === 'taurus');
  assert.ok(taurus && taurus.edges.some(([a, b]) => (a === 0 && b === 4) || (a === 4 && b === 0)), 'Taurus connects Aldebaran to Tianguan');
  assert.ok(skyPreview.SKY_CONSTELLATIONS.some((c) => c.id === 'sagittarius'));
  assert.ok(skyPreview.SKY_CONSTELLATIONS.some((c) => c.id === 'perseus'));

  // Sky lighting classification (continuous solar altitude)
  assert.equal(skyPreview.computeSkyLightingAtHour(324, 12.0).phase, 'day');
  assert.equal(skyPreview.computeSkyLightingAtHour(324, 22.0).phase, 'night');
  assert.equal(skyPreview.computeSkyLightingAtHour(324, 18.0).phase, 'civil');

  // Hygiene checks
  const sw = fs.readFileSync(path.join(rootDir, 'sw.js'), 'utf8');
  assert.ok(sw.includes('v65') && sw.includes('sky-preview.js') && sw.includes('glossary.js'));
  assert.ok(sw.includes('share/math-core.js'), 'planisphere sw.js must precache share/math-core.js');
  assert.ok(sw.includes('Response.error()'), 'planisphere sw.js must include Response.error() fallback');
  assert.ok(sw.includes('DEFERRED_IMAGE_URLS') && sw.includes('milkyway-gaia.jpg'), 'planisphere sw.js must defer heavy images');
  const precacheBlock = sw.match(/const\s+PRECACHE_URLS\s*=\s*\[[\s\S]*?\];/);
  assert.ok(precacheBlock && !precacheBlock[0].includes('star-map-1.webp'), 'star-map-1.webp must not block install PRECACHE_URLS');
  const spSrc = fs.readFileSync(path.join(rootDir, 'js/sky-preview.js'), 'utf8');
  const spCode = spSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert.equal(/\.roundRect\s*\(/.test(spCode), false, 'sky-preview.js must have zero roundRect pills');
  assert.equal(/createRadialGradient\(p\.sx,\s*p\.sy,\s*2,\s*p\.sx,\s*p\.sy,\s*46\)/.test(spCode), false, 'sky-preview.js must not use 46px blurry circle Milky Way');
  assert.equal(/\p{Extended_Pictographic}/gu.test(spSrc), false, 'sky-preview.js must have zero emojis');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.ok(html.includes('skyHorizonPreviewCanvas') && html.includes('sky-preview.js?v=65'));
  assert.ok(typeof skyPreview.eqToGalacticLB === 'function' && typeof skyPreview.unprojectStereographic === 'function');
  const galCenter = skyPreview.eqToGalacticLB(17.7611, -29.0078);
  assert.ok(Math.abs(galCenter.bDeg) < 2.0, `Expected Sgr A* near galactic equator, got b=${galCenter.bDeg}`);
});

test('v23: Auriga and Andromeda exist in SKY_CONSTELLATIONS and are above horizon Dec 26 20:40 N', () => {
  const skyPreview = require('../js/sky-preview.js');
  const astro = require('../js/astronomy.js');
  const byId = Object.fromEntries(skyPreview.SKY_CONSTELLATIONS.map((c) => [c.id, c]));
  assert.ok(byId.auriga, 'auriga constellation missing');
  assert.ok(byId.andromeda, 'andromeda constellation missing');
  assert.ok(byId.cassiopeia, 'cassiopeia constellation missing');
  assert.ok(byId.perseus, 'perseus constellation missing');
  assert.ok(byId.pegasus, 'pegasus constellation missing');
  const doy = 360; // Dec 26
  const lst = astro.getLocalSiderealTime(doy, 20 + 40 / 60);
  for (const id of ['auriga', 'andromeda', 'cassiopeia', 'perseus', 'pegasus', 'ursa-minor']) {
    const c = byId[id];
    const above = c.stars.some(([ra, dec]) => skyPreview.projectHorizonStar(ra, dec, lst, 13.76, 0, 320, 180).altDeg > 2);
    assert.ok(above, `${id} should be above horizon on Dec 26 20:40 at 13.76N`);
  }
});

test('Golden UX (v38): Progressive Disclosure, Fullscreen Parity, Quiz Solve Lock & Glossary Terms', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const glossary = require('../js/glossary.js');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');

  assert.match(html, /id="chkShowAllParams"/);
  assert.match(html, /class="[^"]*\bpl-advanced-details\b/);
  assert.match(html, /id="ggFullscreenBtn"/);
  assert.match(html, /id="plTermPopover"/);
  assert.match(html, /id="quizSolveBtn"/);
  assert.match(html, /id="nightVisionBtn"(?![^>]*\bhidden\b)/, 'Night-Vision must remain enabled in planisphere');
  assert.equal(/ว30162|สสวท|สอวน|IPST|POSN/.test(html), false, 'index.html must not contain banned curriculum acronyms');

  assert.equal(glossary.canUnlockMissionSolve({ attempts: 0, hintViewed: false }), false);
  assert.equal(glossary.canUnlockMissionSolve({ attempts: 1, hintViewed: false }), true);
  assert.equal(glossary.canUnlockMissionSolve({ attempts: 0, hintViewed: true }), true);
  for (const key of ['Zenith', 'Meridian', 'Ecliptic', 'AltAz', 'SiderealTime']) {
    assert.ok(glossary.GLOSSARY_TERMS[key] && glossary.GLOSSARY_TERMS[key].bodyTh, `Missing glossary term ${key}`);
  }
});

test('v43: getConstellationStatus accepts positional and options-object args with finite rise/set and multiple visible constellations on day 355 20:00', () => {
  const dayOfYear = 355;
  const hourDecimal = 20.0;
  const latDeg = 13.76;
  const lonDeg = 100.5;
  const tzHours = 7;
  let visibleCount = 0;

  for (const item of constellationsMod.CONSTELLATIONS) {
    const pos = constellationsMod.getConstellationStatus(item, dayOfYear, hourDecimal, latDeg, lonDeg, tzHours, true);
    const opt = constellationsMod.getConstellationStatus(item, dayOfYear, hourDecimal, {
      latDeg,
      observerLonDeg: lonDeg,
      tzOffsetHours: tzHours,
      useLongitudeCompensation: true
    });

    assert.deepEqual(opt, pos, `Mismatch between positional and options-object args for ${item.id}`);
    assert.ok(Number.isFinite(pos.culminationHour), `culminationHour must be finite for ${item.id}`);
    assert.ok(Number.isFinite(pos.halfSpanHours), `halfSpanHours must be finite for ${item.id}`);
    if (!pos.circumpolar && !pos.neverRises) {
      assert.ok(Number.isFinite(pos.riseHour), `riseHour must be finite (not NaN) for ${item.id}`);
      assert.ok(Number.isFinite(pos.setHour), `setHour must be finite (not NaN) for ${item.id}`);
    } else {
      assert.equal(pos.riseHour, null);
      assert.equal(pos.setHour, null);
    }
    if (pos.isVisibleNow) {
      visibleCount += 1;
    }
  }

  assert.ok(visibleCount >= 4, `Expected multiple visible constellations at 20:00 day 355, got ${visibleCount}`);
});

test('v45: getSunDeclination, getEquationOfTimeMinutes, and getSolarAltitudeDeg match getSolarEvents', () => {
  const astro = require('../js/astronomy.js');
  const skyPreview = require('../js/sky-preview.js');

  assert.equal(typeof astro.getSunDeclination, 'function');
  assert.equal(typeof astro.getEquationOfTimeMinutes, 'function');

  // Verify declination bounds at solstices and equinoxes
  const declMar = astro.getSunDeclination(80);
  const declJun = astro.getSunDeclination(172);
  const declSep = astro.getSunDeclination(266);
  const declDec = astro.getSunDeclination(355);
  assert.ok(Math.abs(declMar) < 1.5, `Expected ~0° near March equinox, got ${declMar}`);
  assert.ok(declJun > 22.5 && declJun < 24.0, `Expected ~+23.4° near June solstice, got ${declJun}`);
  assert.ok(Math.abs(declSep) < 1.5, `Expected ~0° near Sep equinox, got ${declSep}`);
  assert.ok(declDec < -22.5 && declDec > -24.0, `Expected ~-23.4° near Dec solstice, got ${declDec}`);

  // Verify equation of time stays within physical bounds [-17, +17] min across the year
  for (let d = 1; d <= 365; d += 10) {
    const eot = astro.getEquationOfTimeMinutes(d);
    assert.ok(Number.isFinite(eot) && eot >= -17 && eot <= 17, `EoT out of bounds at doy=${d}: ${eot}`);
  }

  // Verify solar altitude peaks at solarNoon and crosses ~0° near sunrise/sunset
  const testCases = [
    { doy: 80, lat: 13.76, lon: 100.5, tz: 7 },
    { doy: 172, lat: 18.79, lon: 98.99, tz: 7 },
    { doy: 355, lat: 15.0, lon: 105.0, tz: 7 }
  ];
  for (const tc of testCases) {
    const ev = astro.getSolarEvents(tc.doy, tc.lat, tc.lon, tc.tz);
    const decl = astro.getSunDeclination(tc.doy);
    const expectedPeak = 90 - Math.abs(tc.lat - decl);
    const peakAlt = skyPreview.getSolarAltitudeDeg(tc.doy, ev.solarNoon, tc.lat, tc.lon, tc.tz);
    assert.ok(
      Math.abs(peakAlt - expectedPeak) < 0.5,
      `doy=${tc.doy}: peakAlt=${peakAlt.toFixed(3)} vs expected=${expectedPeak.toFixed(3)}`
    );
    const riseAlt = skyPreview.getSolarAltitudeDeg(tc.doy, ev.sunrise, tc.lat, tc.lon, tc.tz);
    const setAlt = skyPreview.getSolarAltitudeDeg(tc.doy, ev.sunset, tc.lat, tc.lon, tc.tz);
    assert.ok(Math.abs(riseAlt + 0.833) < 0.25, `doy=${tc.doy}: riseAlt=${riseAlt.toFixed(3)} expected ~-0.833`);
    assert.ok(Math.abs(setAlt + 0.833) < 0.25, `doy=${tc.doy}: setAlt=${setAlt.toFixed(3)} expected ~-0.833`);
  }
});

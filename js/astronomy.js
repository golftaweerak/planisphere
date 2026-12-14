(function (root) {
  'use strict';

  const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  const THAI_MONTHS = [
    'มกราคม',
    'กุมภาพันธ์',
    'มีนาคม',
    'เมษายน',
    'พฤษภาคม',
    'มิถุนายน',
    'กรกฎาคม',
    'สิงหาคม',
    'กันยายน',
    'ตุลาคม',
    'พฤศจิกายน',
    'ธันวาคม'
  ];

  const THAI_MONTHS_SHORT = [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.'
  ];

  function normalizeAngle360(deg) {
    return ((deg % 360) + 360) % 360;
  }

  function normalizeHours24(hours) {
    return ((hours % 24) + 24) % 24;
  }

  function shortestAngleDelta(fromDeg, toDeg) {
    return (((toDeg - fromDeg) % 360) + 540) % 360 - 180;
  }

  function getDayOfYear(month1To12, day1To31) {
    const m = Math.max(1, Math.min(12, Math.trunc(month1To12)));
    const maxDay = m === 2 ? 29 : DAYS_IN_MONTH[m - 1];
    const d = Math.max(1, Math.min(maxDay, Math.trunc(day1To31)));

    let offset = 0;
    for (let i = 0; i < m - 1; i += 1) {
      offset += DAYS_IN_MONTH[i];
    }

    if (m === 2 && d === 29) {
      return offset + 28.5;
    }

    return offset + d;
  }

  function getDayOfYearFromDate(date) {
    return getDayOfYear(date.getMonth() + 1, date.getDate());
  }

  function getDateOffsetAngle(hemisphere, dayOfYear) {
    const annualSweep = ((dayOfYear - 1) / 365) * 360;
    if (hemisphere === 'south') {
      return 105.0 - annualSweep;
    }
    return 0.7 + annualSweep;
  }

  function angleFromDateTime(hemisphere, dayOfYear, hourDecimal) {
    const dateAngle = getDateOffsetAngle(hemisphere, dayOfYear);
    if (hemisphere === 'south') {
      return 180 + hourDecimal * 15 - dateAngle;
    }
    return 180 - hourDecimal * 15 - dateAngle;
  }

  function hourFromAngle(hemisphere, dayOfYear, angleDeg) {
    const dateAngle = getDateOffsetAngle(hemisphere, dayOfYear);
    if (hemisphere === 'south') {
      return normalizeHours24((angleDeg + dateAngle - 180) / 15);
    }
    return normalizeHours24((180 - dateAngle - angleDeg) / 15);
  }

  function deltaHoursFromDeltaAngle(hemisphere, deltaAngleDeg) {
    if (hemisphere === 'south') {
      return deltaAngleDeg / 15;
    }
    return -deltaAngleDeg / 15;
  }

  function stepDateTime(year, month, day, hourDecimal, deltaHours) {
    const totalHours = hourDecimal + deltaHours;
    const dayShift = Math.floor(totalHours / 24);
    const nextHour = normalizeHours24(totalHours);
    const dt = new Date(Date.UTC(year, month - 1, day + dayShift));

    return {
      year: dt.getUTCFullYear(),
      month: dt.getUTCMonth() + 1,
      day: dt.getUTCDate(),
      hourDecimal: nextHour
    };
  }

  function formatTimeHHMM(hourDecimal) {
    const totalMinutes = Math.round(normalizeHours24(hourDecimal) * 60) % 1440;
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }

  function formatThaiTimeLabel(hourDecimal) {
    return `${formatTimeHHMM(hourDecimal)} น.`;
  }

  function formatThaiDateLabel(year, month, day) {
    const monthName = THAI_MONTHS[month - 1] || '';
    return `${day} ${monthName} ${year + 543}`;
  }

  function formatThaiDateShortLabel(year, month, day) {
    const monthName = THAI_MONTHS_SHORT[month - 1] || '';
    return `${day} ${monthName} ${year + 543}`;
  }

  function formatISODate(year, month, day) {
    return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  const api = {
    DAYS_IN_MONTH,
    THAI_MONTHS,
    THAI_MONTHS_SHORT,
    normalizeAngle360,
    normalizeHours24,
    shortestAngleDelta,
    getDayOfYear,
    getDayOfYearFromDate,
    getDateOffsetAngle,
    angleFromDateTime,
    hourFromAngle,
    deltaHoursFromDeltaAngle,
    stepDateTime,
    formatTimeHHMM,
    formatThaiTimeLabel,
    formatThaiDateLabel,
    formatThaiDateShortLabel,
    formatISODate
  };

  root.PlanisphereAstronomy = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);

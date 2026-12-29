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

  function formatLstHms(hourDecimal) {
    const totalMinutes = Math.round(normalizeHours24(hourDecimal) * 60) % 1440;
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`;
  }

  function formatLstTex(hourDecimal) {
    const totalMinutes = Math.round(normalizeHours24(hourDecimal) * 60) % 1440;
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${String(hours).padStart(2, '0')}^{\\mathrm{h}}\\,${String(minutes).padStart(2, '0')}^{\\mathrm{m}}`;
  }

  function formatThaiDateLabel(year, month, day) {
    const monthName = THAI_MONTHS[month - 1] || '';
    return `${day} ${monthName} ${year + 543}`;
  }

  function formatThaiDateShortLabel(year, month, day) {
    const monthName = THAI_MONTHS_SHORT[month - 1] || '';
    return `${day} ${monthName} ${year + 543}`;
  }

  const THAILAND_LAT = 15.0;
  const THAILAND_LON = 100.5;
  const THAILAND_TZ = 7;
  const DEG_TO_RAD = Math.PI / 180;
  const RAD_TO_DEG = 180 / Math.PI;

  const OBSERVER_LOCATIONS = [
    { id: 'bangkok', label: 'กรุงเทพมหานคร (100.5°E)', latDeg: 13.76, lonDeg: 100.5, tzHours: 7 },
    { id: 'chiang-mai', label: 'เชียงใหม่ (98.99°E)', latDeg: 18.79, lonDeg: 98.99, tzHours: 7 },
    { id: 'nakhon-ratchasima', label: 'นครราชสีมา (102.1°E)', latDeg: 14.97, lonDeg: 102.1, tzHours: 7 },
    { id: 'ubon', label: 'อุบลราชธานี (104.85°E)', latDeg: 15.24, lonDeg: 104.85, tzHours: 7 },
    { id: 'hat-yai', label: 'สงขลา (100.6°E)', latDeg: 7.2, lonDeg: 100.6, tzHours: 7 },
    { id: 'standard-105', label: 'เส้นเวลามาตรฐาน (105.0°E)', latDeg: 15.0, lonDeg: 105.0, tzHours: 7 },
    { id: 'custom', label: 'กำหนดเอง...', latDeg: 15.0, lonDeg: 100.5, tzHours: 7 }
  ];

  const STANDARD_MERIDIAN_LOCATION = {
    name: 'เส้นเวลามาตรฐาน (105.0°E)',
    latDeg: 15.0,
    lonDeg: 105.0,
    tzHours: 7
  };

  const THAILAND_PROVINCES = [
    { name: 'กรุงเทพมหานคร', latDeg: 13.76, lonDeg: 100.5, tzHours: 7 },
    { name: 'กระบี่', latDeg: 8.09, lonDeg: 98.91, tzHours: 7 },
    { name: 'กาญจนบุรี', latDeg: 14.02, lonDeg: 99.53, tzHours: 7 },
    { name: 'กาฬสินธุ์', latDeg: 16.43, lonDeg: 103.51, tzHours: 7 },
    { name: 'กำแพงเพชร', latDeg: 16.48, lonDeg: 99.52, tzHours: 7 },
    { name: 'ขอนแก่น', latDeg: 16.43, lonDeg: 102.83, tzHours: 7 },
    { name: 'จันทบุรี', latDeg: 12.61, lonDeg: 102.1, tzHours: 7 },
    { name: 'ฉะเชิงเทรา', latDeg: 13.69, lonDeg: 101.07, tzHours: 7 },
    { name: 'ชลบุรี', latDeg: 13.36, lonDeg: 100.98, tzHours: 7 },
    { name: 'ชัยนาท', latDeg: 15.19, lonDeg: 100.13, tzHours: 7 },
    { name: 'ชัยภูมิ', latDeg: 15.81, lonDeg: 102.03, tzHours: 7 },
    { name: 'ชุมพร', latDeg: 10.49, lonDeg: 99.18, tzHours: 7 },
    { name: 'เชียงราย', latDeg: 19.91, lonDeg: 99.83, tzHours: 7 },
    { name: 'เชียงใหม่', latDeg: 18.79, lonDeg: 98.99, tzHours: 7 },
    { name: 'ตรัง', latDeg: 7.56, lonDeg: 99.61, tzHours: 7 },
    { name: 'ตราด', latDeg: 12.24, lonDeg: 102.52, tzHours: 7 },
    { name: 'ตาก', latDeg: 16.88, lonDeg: 99.13, tzHours: 7 },
    { name: 'นครนายก', latDeg: 14.21, lonDeg: 101.21, tzHours: 7 },
    { name: 'นครปฐม', latDeg: 13.82, lonDeg: 100.04, tzHours: 7 },
    { name: 'นครพนม', latDeg: 17.41, lonDeg: 104.78, tzHours: 7 },
    { name: 'นครราชสีมา', latDeg: 14.97, lonDeg: 102.1, tzHours: 7 },
    { name: 'นครศรีธรรมราช', latDeg: 8.43, lonDeg: 99.96, tzHours: 7 },
    { name: 'นครสวรรค์', latDeg: 15.7, lonDeg: 100.14, tzHours: 7 },
    { name: 'นนทบุรี', latDeg: 13.86, lonDeg: 100.51, tzHours: 7 },
    { name: 'นราธิวาส', latDeg: 6.43, lonDeg: 101.82, tzHours: 7 },
    { name: 'น่าน', latDeg: 18.78, lonDeg: 100.78, tzHours: 7 },
    { name: 'บึงกาฬ', latDeg: 18.36, lonDeg: 103.65, tzHours: 7 },
    { name: 'บุรีรัมย์', latDeg: 14.99, lonDeg: 103.1, tzHours: 7 },
    { name: 'ปทุมธานี', latDeg: 14.02, lonDeg: 100.53, tzHours: 7 },
    { name: 'ประจวบคีรีขันธ์', latDeg: 11.81, lonDeg: 99.8, tzHours: 7 },
    { name: 'ปราจีนบุรี', latDeg: 14.05, lonDeg: 101.37, tzHours: 7 },
    { name: 'ปัตตานี', latDeg: 6.87, lonDeg: 101.25, tzHours: 7 },
    { name: 'พระนครศรีอยุธยา', latDeg: 14.35, lonDeg: 100.57, tzHours: 7 },
    { name: 'พะเยา', latDeg: 19.17, lonDeg: 99.9, tzHours: 7 },
    { name: 'พังงา', latDeg: 8.45, lonDeg: 98.53, tzHours: 7 },
    { name: 'พัทลุง', latDeg: 7.62, lonDeg: 100.08, tzHours: 7 },
    { name: 'พิจิตร', latDeg: 16.44, lonDeg: 100.35, tzHours: 7 },
    { name: 'พิษณุโลก', latDeg: 16.82, lonDeg: 100.26, tzHours: 7 },
    { name: 'เพชรบุรี', latDeg: 13.11, lonDeg: 99.94, tzHours: 7 },
    { name: 'เพชรบูรณ์', latDeg: 16.42, lonDeg: 101.16, tzHours: 7 },
    { name: 'แพร่', latDeg: 18.14, lonDeg: 100.14, tzHours: 7 },
    { name: 'ภูเก็ต', latDeg: 7.88, lonDeg: 98.39, tzHours: 7 },
    { name: 'มหาสารคาม', latDeg: 16.18, lonDeg: 103.3, tzHours: 7 },
    { name: 'มุกดาหาร', latDeg: 16.54, lonDeg: 104.72, tzHours: 7 },
    { name: 'แม่ฮ่องสอน', latDeg: 19.3, lonDeg: 97.97, tzHours: 7 },
    { name: 'ยโสธร', latDeg: 15.79, lonDeg: 104.15, tzHours: 7 },
    { name: 'ยะลา', latDeg: 6.54, lonDeg: 101.28, tzHours: 7 },
    { name: 'ร้อยเอ็ด', latDeg: 16.05, lonDeg: 103.65, tzHours: 7 },
    { name: 'ระนอง', latDeg: 9.97, lonDeg: 98.64, tzHours: 7 },
    { name: 'ระยอง', latDeg: 12.68, lonDeg: 101.28, tzHours: 7 },
    { name: 'ราชบุรี', latDeg: 13.53, lonDeg: 99.81, tzHours: 7 },
    { name: 'ลพบุรี', latDeg: 14.8, lonDeg: 100.65, tzHours: 7 },
    { name: 'ลำปาง', latDeg: 18.29, lonDeg: 99.49, tzHours: 7 },
    { name: 'ลำพูน', latDeg: 18.58, lonDeg: 99.01, tzHours: 7 },
    { name: 'เลย', latDeg: 17.49, lonDeg: 101.72, tzHours: 7 },
    { name: 'ศรีสะเกษ', latDeg: 15.12, lonDeg: 104.33, tzHours: 7 },
    { name: 'สกลนคร', latDeg: 17.16, lonDeg: 104.15, tzHours: 7 },
    { name: 'สงขลา', latDeg: 7.2, lonDeg: 100.6, tzHours: 7 },
    { name: 'สตูล', latDeg: 6.62, lonDeg: 100.07, tzHours: 7 },
    { name: 'สมุทรปราการ', latDeg: 13.6, lonDeg: 100.6, tzHours: 7 },
    { name: 'สมุทรสงคราม', latDeg: 13.41, lonDeg: 100.0, tzHours: 7 },
    { name: 'สมุทรสาคร', latDeg: 13.55, lonDeg: 100.27, tzHours: 7 },
    { name: 'สระแก้ว', latDeg: 13.82, lonDeg: 102.07, tzHours: 7 },
    { name: 'สระบุรี', latDeg: 14.53, lonDeg: 100.91, tzHours: 7 },
    { name: 'สิงห์บุรี', latDeg: 14.89, lonDeg: 100.4, tzHours: 7 },
    { name: 'สุโขทัย', latDeg: 17.01, lonDeg: 99.82, tzHours: 7 },
    { name: 'สุพรรณบุรี', latDeg: 14.47, lonDeg: 100.12, tzHours: 7 },
    { name: 'สุราษฎร์ธานี', latDeg: 9.14, lonDeg: 99.33, tzHours: 7 },
    { name: 'สุรินทร์', latDeg: 14.88, lonDeg: 103.49, tzHours: 7 },
    { name: 'หนองคาย', latDeg: 17.88, lonDeg: 102.74, tzHours: 7 },
    { name: 'หนองบัวลำภู', latDeg: 17.2, lonDeg: 102.44, tzHours: 7 },
    { name: 'อ่างทอง', latDeg: 14.59, lonDeg: 100.46, tzHours: 7 },
    { name: 'อำนาจเจริญ', latDeg: 15.86, lonDeg: 104.63, tzHours: 7 },
    { name: 'อุดรธานี', latDeg: 17.41, lonDeg: 102.79, tzHours: 7 },
    { name: 'อุตรดิตถ์', latDeg: 17.62, lonDeg: 100.1, tzHours: 7 },
    { name: 'อุทัยธานี', latDeg: 15.38, lonDeg: 100.02, tzHours: 7 },
    { name: 'อุบลราชธานี', latDeg: 15.24, lonDeg: 104.85, tzHours: 7 }
  ];

  function findObserverLocation(query) {
    if (!query || typeof query !== 'string') {
      return null;
    }
    const clean = query.trim();
    if (!clean) {
      return null;
    }
    if (clean === STANDARD_MERIDIAN_LOCATION.name || clean === '105' || clean === '105.0' || clean === 'เส้นมาตรฐาน') {
      return STANDARD_MERIDIAN_LOCATION;
    }
    const baseName = clean.replace(/\s*\([^)]*\)\s*$/, '').trim();
    const aliasMap = {
      'กรุงเทพฯ': 'กรุงเทพมหานคร',
      'กทม': 'กรุงเทพมหานคร',
      'กทม.': 'กรุงเทพมหานคร',
      'อยุธยา': 'พระนครศรีอยุธยา',
      'โคราช': 'นครราชสีมา',
      'อุบล': 'อุบลราชธานี',
      'อุดร': 'อุดรธานี',
      'ขอนแก่น': 'ขอนแก่น',
      'standard-105': STANDARD_MERIDIAN_LOCATION.name
    };
    const resolvedName = aliasMap[baseName] || baseName;
    if (resolvedName === STANDARD_MERIDIAN_LOCATION.name) {
      return STANDARD_MERIDIAN_LOCATION;
    }
    const exact = THAILAND_PROVINCES.find((p) => p.name === resolvedName);
    if (exact) {
      return exact;
    }
    const partial = THAILAND_PROVINCES.filter((p) => p.name.includes(resolvedName));
    if (partial.length === 1) {
      return partial[0];
    }
    return null;
  }

  function getLongitudeOffsetInfo(observerLonDeg = THAILAND_LON, tzOffsetHours = THAILAND_TZ) {
    const standardMeridianDeg = tzOffsetHours * 15;
    const deltaLonDeg = observerLonDeg - standardMeridianDeg;
    const offsetMinutes = deltaLonDeg * 4;
    const offsetHours = offsetMinutes / 60;
    return {
      observerLonDeg,
      tzOffsetHours,
      standardMeridianDeg,
      deltaLonDeg,
      offsetMinutes,
      offsetHours
    };
  }

  function getLocalMeanTime(
    standardHourDecimal,
    observerLonDeg = THAILAND_LON,
    tzOffsetHours = THAILAND_TZ,
    useLongitudeCompensation = true
  ) {
    if (!useLongitudeCompensation) {
      return normalizeHours24(standardHourDecimal);
    }
    const { offsetHours } = getLongitudeOffsetInfo(observerLonDeg, tzOffsetHours);
    return normalizeHours24(standardHourDecimal + offsetHours);
  }

  function getStandardTimeFromDiscHour(
    discHourDecimal,
    observerLonDeg = THAILAND_LON,
    tzOffsetHours = THAILAND_TZ,
    useLongitudeCompensation = true
  ) {
    if (!useLongitudeCompensation) {
      return normalizeHours24(discHourDecimal);
    }
    const { offsetHours } = getLongitudeOffsetInfo(observerLonDeg, tzOffsetHours);
    return normalizeHours24(discHourDecimal - offsetHours);
  }

  function getJulianDateUTC(year, month, day, utcHourDecimal = 0) {
    let y = year;
    let m = month;
    if (m <= 2) {
      y -= 1;
      m += 12;
    }
    const A = Math.floor(y / 100);
    const B = 2 - A + Math.floor(A / 4);
    const dayFraction = utcHourDecimal / 24;
    return (
      Math.floor(365.25 * (y + 4716)) +
      Math.floor(30.6001 * (m + 1)) +
      day +
      dayFraction +
      B -
      1524.5
    );
  }

  function getGMSTHours(year, month, day, utcHourDecimal = 0) {
    const jd = getJulianDateUTC(year, month, day, utcHourDecimal);
    const d = jd - 2451545.0;
    const T = d / 36525.0;
    const gmstDeg =
      280.46061837 +
      360.98564736629 * d +
      0.000387933 * T * T -
      (T * T * T) / 38710000;
    return normalizeHours24(gmstDeg / 15);
  }

  function getSiderealTimeForObserver({
    year,
    month,
    day,
    hourDecimal,
    observerLonDeg = THAILAND_LON,
    tzOffsetHours = THAILAND_TZ,
    useLongitudeCompensation = true
  }) {
    const utcHourDecimal = hourDecimal - tzOffsetHours;
    const gmstHours = getGMSTHours(year, month, day, utcHourDecimal);
    const effectiveLonDeg = useLongitudeCompensation ? observerLonDeg : tzOffsetHours * 15;
    return normalizeHours24(gmstHours + effectiveLonDeg / 15);
  }

  function formatLongitudeLabel(lonDeg) {
    const rounded = Math.round(lonDeg * 10) / 10;
    if (Math.abs(rounded) < 1e-6) {
      return '0°';
    }
    const dir = rounded > 0 ? 'E' : 'W';
    const absStr = Number.isInteger(Math.abs(rounded))
      ? String(Math.abs(rounded))
      : Math.abs(rounded).toFixed(1);
    return `${absStr}°${dir}`;
  }

  function formatOffsetMinutes(offsetMinutes) {
    const rounded = Math.round(offsetMinutes);
    if (rounded === 0) {
      return '0 นาที';
    }
    const sign = rounded > 0 ? '+' : '';
    return `${sign}${rounded} นาที`;
  }

  const ASTRONOMICAL_PRESETS = [
    {
      id: 'vernal-equinox',
      label: 'วสันตวิษุวัต',
      month: 3,
      day: 21,
      hourDecimal: 6 + 22 / 60,
      hemisphere: 'north',
      note: '21 มี.ค. 06:22 น. — ดวงอาทิตย์ขึ้นตรงทิศตะวันออก'
    },
    {
      id: 'summer-solstice',
      label: 'ครีษมายัน',
      month: 6,
      day: 21,
      hourDecimal: 20.5,
      hemisphere: 'north',
      note: '21 มิ.ย. 20:30 น. — กลางวันยาวที่สุดในรอบปี'
    },
    {
      id: 'autumn-equinox',
      label: 'ศารทวิษุวัต',
      month: 9,
      day: 23,
      hourDecimal: 18.25,
      hemisphere: 'north',
      note: '23 ก.ย. 18:15 น. — ดวงอาทิตย์ตกตรงทิศตะวันตก'
    },
    {
      id: 'winter-solstice',
      label: 'เหมายัน',
      month: 12,
      day: 21,
      hourDecimal: 20.0,
      hemisphere: 'south',
      note: '21 ธ.ค. 20:00 น. — กลางคืนยาวที่สุด ดาวฤดูหนาวสว่างเด่น'
    },
    {
      id: 'geminids',
      label: 'ฝนดาวตกเจมินิดส์',
      month: 12,
      day: 14,
      hourDecimal: 22.0,
      hemisphere: 'north',
      note: '14 ธ.ค. 22:00 น. — กลุ่มดาวคนคู่ขึ้นสูง'
    },
    {
      id: 'perseids',
      label: 'ฝนดาวตกเพอร์เซอิดส์',
      month: 8,
      day: 13,
      hourDecimal: 2.0,
      hemisphere: 'north',
      note: '13 ส.ค. 02:00 น. — กลุ่มดาวเพอร์เซอุสสูงทางทิศตะวันออกเฉียงเหนือ'
    }
  ];

  function getSunRightAscension(dayOfYear) {
    return normalizeHours24(((dayOfYear - 80) / 365) * 24);
  }

  function getLocalSiderealTime(dayOfYear, hourDecimal) {
    return normalizeHours24(getSunRightAscension(dayOfYear) + hourDecimal - 12);
  }

  function getEquationOfTimeMinutes(dayOfYear) {
    const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1);
    return (
      229.18 *
      (0.000075 +
        0.001868 * Math.cos(gamma) -
        0.032077 * Math.sin(gamma) -
        0.014615 * Math.cos(2 * gamma) -
        0.040849 * Math.sin(2 * gamma))
    );
  }

  function getSunDeclination(dayOfYear) {
    const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1);
    const declRad =
      0.006918 -
      0.399912 * Math.cos(gamma) +
      0.070257 * Math.sin(gamma) -
      0.006758 * Math.cos(2 * gamma) +
      0.000907 * Math.sin(2 * gamma) -
      0.002697 * Math.cos(3 * gamma) +
      0.00148 * Math.sin(3 * gamma);
    return declRad * RAD_TO_DEG;
  }

  function getSolarEvents(dayOfYear, latDeg = THAILAND_LAT, lonDeg = THAILAND_LON, tzHours = THAILAND_TZ) {
    const eqTimeMin = getEquationOfTimeMinutes(dayOfYear);
    const declRad = getSunDeclination(dayOfYear) * DEG_TO_RAD;

    const solarNoonMin = 720 - 4 * lonDeg - eqTimeMin + tzHours * 60;
    const solarNoon = normalizeHours24(solarNoonMin / 60);
    const latRad = latDeg * DEG_TO_RAD;

    function halfSpanForAltitude(altDeg) {
      const zenithRad = (90 - altDeg) * DEG_TO_RAD;
      const rawCos =
        Math.cos(zenithRad) / (Math.cos(latRad) * Math.cos(declRad)) -
        Math.tan(latRad) * Math.tan(declRad);
      const clampedCos = Math.max(-1, Math.min(1, rawCos));
      return (Math.acos(clampedCos) * RAD_TO_DEG) / 15;
    }

    const horizonSpan = halfSpanForAltitude(-0.833);
    const astroSpan = halfSpanForAltitude(-18);

    return {
      solarNoon,
      sunrise: normalizeHours24(solarNoon - horizonSpan),
      sunset: normalizeHours24(solarNoon + horizonSpan),
      astronomicalDawn: normalizeHours24(solarNoon - astroSpan),
      astronomicalDusk: normalizeHours24(solarNoon + astroSpan)
    };
  }

  function parseSkyParams(searchString) {
    const result = {};
    if (!searchString) {
      return result;
    }
    const params = new URLSearchParams(searchString.startsWith('?') ? searchString.slice(1) : searchString);

    const dateStr = params.get('date');
    if (dateStr) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
      if (m) {
        const y = Number(m[1]);
        const mo = Number(m[2]);
        const d = Number(m[3]);
        const dt = new Date(Date.UTC(y, mo - 1, d));
        if (
          y >= 1900 &&
          y <= 2200 &&
          dt.getUTCFullYear() === y &&
          dt.getUTCMonth() + 1 === mo &&
          dt.getUTCDate() === d
        ) {
          result.year = y;
          result.month = mo;
          result.day = d;
        }
      }
    }

    const timeStr = params.get('time');
    if (timeStr) {
      const t = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
      if (t) {
        const hh = Number(t[1]);
        const mm = Number(t[2]);
        if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
          result.hourDecimal = hh + mm / 60;
        }
      }
    }

    const hemi = params.get('hemi');
    if (hemi === 'north' || hemi === 'south') {
      result.hemisphere = hemi;
    }

    const grid = params.get('grid');
    if (grid === '0' || grid === '1') {
      result.showGrid = grid === '1';
    }

    const tab = params.get('tab');
    if (tab === 'control' || tab === 'constellations' || tab === 'quiz' || tab === 'field') {
      result.tab = tab;
    }

    const nv = params.get('nv');
    if (nv === '0' || nv === '1') {
      result.nightVision = nv === '1';
    }

    return result;
  }

  function serializeSkyParams(stateObj) {
    const params = new URLSearchParams();
    params.set('date', formatISODate(stateObj.year, stateObj.month, stateObj.day));
    params.set('time', formatTimeHHMM(stateObj.hourDecimal));
    params.set('hemi', stateObj.hemisphere === 'south' ? 'south' : 'north');
    params.set('grid', stateObj.showGrid ? '1' : '0');
    const tabMap = {
      tabControl: 'control',
      tabConstellations: 'constellations',
      tabQuiz: 'quiz',
      tabField: 'field'
    };
    const tabSlug = stateObj.activeTab || tabMap[stateObj.activeTabId];
    if (tabSlug && tabSlug !== 'control' && (tabSlug === 'constellations' || tabSlug === 'quiz' || tabSlug === 'field')) {
      params.set('tab', tabSlug);
    }
    if (stateObj.nightVision === true) {
      params.set('nv', '1');
    }
    return `?${params.toString()}`;
  }

  function formatISODate(year, month, day) {
    return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  const api = {
    THAILAND_LAT,
    THAILAND_LON,
    THAILAND_TZ,
    OBSERVER_LOCATIONS,
    THAILAND_PROVINCES,
    STANDARD_MERIDIAN_LOCATION,
    findObserverLocation,
    DAYS_IN_MONTH,
    THAI_MONTHS,
    THAI_MONTHS_SHORT,
    ASTRONOMICAL_PRESETS,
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
    getSunRightAscension,
    getEquationOfTimeMinutes,
    getSunDeclination,
    getLocalSiderealTime,
    getLongitudeOffsetInfo,
    getLocalMeanTime,
    getStandardTimeFromDiscHour,
    getJulianDateUTC,
    getGMSTHours,
    getSiderealTimeForObserver,
    getSolarEvents,
    parseSkyParams,
    serializeSkyParams,
    formatTimeHHMM,
    formatThaiTimeLabel,
    formatLstHms,
    formatLstTex,
    formatLongitudeLabel,
    formatOffsetMinutes,
    formatThaiDateLabel,
    formatThaiDateShortLabel,
    formatISODate
  };

  root.PlanisphereAstronomy = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);

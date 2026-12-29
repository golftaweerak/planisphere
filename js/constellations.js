(function (root) {
  'use strict';

  const astro =
    root.PlanisphereAstronomy ||
    (typeof require === 'function' ? require('./astronomy.js') : null);

  const DEG_TO_RAD = Math.PI / 180;
  const RAD_TO_DEG = 180 / Math.PI;

  const CONSTELLATIONS = [
    {
      id: 'ursa-major',
      nameTh: 'กลุ่มดาวหมีใหญ่ (จระเข้)',
      nameEn: 'Ursa Major',
      raHours: 11.3,
      decDeg: 55.0,
      hemisphere: 'north',
      brightStar: 'อาลิออท / กระบวยใหญ่',
      highlight: '7 ดาวสว่างรูปกระบวยตักน้ำ ใช้ชี้หาดาวเหนือได้'
    },
    {
      id: 'ursa-minor',
      nameTh: 'กลุ่มดาวหมีเล็ก (ดาวเหนือ)',
      nameEn: 'Ursa Minor',
      raHours: 15.0,
      decDeg: 78.0,
      hemisphere: 'north',
      brightStar: 'ดาวเหนือ (Polaris)',
      highlight: 'ดาวเหนืออยู่สูงจากขอบฟ้าทิศเหนือ ~15° ในประเทศไทย'
    },
    {
      id: 'cassiopeia',
      nameTh: 'กลุ่มดาวค้างคาว',
      nameEn: 'Cassiopeia',
      raHours: 1.0,
      decDeg: 60.0,
      hemisphere: 'north',
      brightStar: 'เชดาร์ (Schedar)',
      highlight: 'รูปตัว W หรือ M ชัดเจนทางทิศเหนือในฤดูหนาว'
    },
    {
      id: 'lyra',
      nameTh: 'กลุ่มดาวพิณ (ดาวเวกา)',
      nameEn: 'Lyra',
      raHours: 18.8,
      decDeg: 36.0,
      hemisphere: 'north',
      brightStar: 'ดาวเวกา (Vega)',
      highlight: 'หนึ่งในสามดาวฤกษ์ยอดสามเหลี่ยมฤดูร้อน'
    },
    {
      id: 'cygnus',
      nameTh: 'กลุ่มดาวหงส์ (ดาวเดเนบ)',
      nameEn: 'Cygnus',
      raHours: 20.6,
      decDeg: 42.0,
      hemisphere: 'north',
      brightStar: 'ดาวเดเนบ (Deneb)',
      highlight: 'รูปกางเขนเหนือ พาดกลางแนวทางช้างเผือก'
    },
    {
      id: 'aquila',
      nameTh: 'กลุ่มดาวนกอินทรี (ดาวอัลแตร์)',
      nameEn: 'Aquila',
      raHours: 19.8,
      decDeg: 9.0,
      hemisphere: 'north',
      brightStar: 'ดาวอัลแตร์ (Altair)',
      highlight: 'ดาวสว่างคู่ใจในสามเหลี่ยมฤดูร้อน (ดาวนำทาง)'
    },
    {
      id: 'pegasus',
      nameTh: 'กลุ่มดาวม้าบิน',
      nameEn: 'Pegasus',
      raHours: 22.8,
      decDeg: 20.0,
      hemisphere: 'north',
      brightStar: 'จัตุรัสม้าบิน (Great Square)',
      highlight: 'รูปสี่เหลี่ยมจัตุรัสขนาดใหญ่กลางฟ้าช่วงปลายฝนต้นหนาว'
    },
    {
      id: 'taurus',
      nameTh: 'กลุ่มดาววัว (กระจุกดาวลูกไก่)',
      nameEn: 'Taurus',
      raHours: 4.5,
      decDeg: 18.0,
      hemisphere: 'north',
      brightStar: 'อัลดิบาแรน / M45 ลูกไก่',
      highlight: 'มีกระจุกดาวลูกไก่ (M45) สังเกตง่ายด้วยตาเปล่า'
    },
    {
      id: 'gemini',
      nameTh: 'กลุ่มดาวคนคู่',
      nameEn: 'Gemini',
      raHours: 7.2,
      decDeg: 24.0,
      hemisphere: 'north',
      brightStar: 'พอลลักซ์ และคาสเตอร์',
      highlight: 'ดาวแฝดสว่าง 2 ดวงคู่กัน และเป็นศูนย์กลางฝนดาวตกเจมินิดส์'
    },
    {
      id: 'leo',
      nameTh: 'กลุ่มดาวสิงโต',
      nameEn: 'Leo',
      raHours: 10.6,
      decDeg: 15.0,
      hemisphere: 'north',
      brightStar: 'ดาวหัวใจสิงห์ (Regulus)',
      highlight: 'รูปเคียวกลับหัวชัดเจนกลางฟ้าช่วงฤดูร้อนไทย'
    },
    {
      id: 'orion',
      nameTh: 'กลุ่มดาวนายพราน (เต่า)',
      nameEn: 'Orion',
      raHours: 5.5,
      decDeg: 0.0,
      hemisphere: 'south',
      brightStar: 'บีเทลจุส / ไรเจล / ดาวไถ',
      highlight: 'ดาวเรียง 3 ดวงตรงกลาง (เข็มขัดนายพราน) เด่นที่สุดในฤดูหนาว'
    },
    {
      id: 'canis-major',
      nameTh: 'กลุ่มดาวหมาใหญ่ (ดาวซิริอุส)',
      nameEn: 'Canis Major',
      raHours: 6.8,
      decDeg: -20.0,
      hemisphere: 'south',
      brightStar: 'ดาวซิริอุส (Sirius)',
      highlight: 'ดาวซิริอุสคือดาวฤกษ์ที่สว่างที่สุดบนท้องฟ้ายามค่ำคืน'
    },
    {
      id: 'crux',
      nameTh: 'กลุ่มดาวกางเขนใต้',
      nameEn: 'Crux',
      raHours: 12.4,
      decDeg: -60.0,
      hemisphere: 'south',
      brightStar: 'อาครักซ์ และมิมอซา',
      highlight: 'รูปกางเขนเล็กๆ ใช้ชี้หาทิศใต้เหนือขอบฟ้าไทยช่วงฤดูร้อน'
    },
    {
      id: 'scorpius',
      nameTh: 'กลุ่มดาวแมงป่อง',
      nameEn: 'Scorpius',
      raHours: 16.9,
      decDeg: -30.0,
      hemisphere: 'south',
      brightStar: 'ดาวแอนทาเรส (ปาริชาต)',
      highlight: 'รูปตะขอแมงป่องสวยงาม ใกล้ใจกลางทางช้างเผือก'
    },
    {
      id: 'sagittarius',
      nameTh: 'กลุ่มดาวคนยิงธนู (กาน้ำชา)',
      nameEn: 'Sagittarius',
      raHours: 19.0,
      decDeg: -28.0,
      hemisphere: 'south',
      brightStar: 'กาน้ำชา / แนวทางช้างเผือก',
      highlight: 'ทิศทางของใจกลางกาแล็กซีทางช้างเผือก'
    },
    {
      id: 'virgo',
      nameTh: 'กลุ่มดาวหญิงสาว (รวงข้าว)',
      nameEn: 'Virgo',
      raHours: 13.4,
      decDeg: -4.0,
      hemisphere: 'south',
      brightStar: 'ดาวรวงข้าว (Spica)',
      highlight: 'ดาวสไปกาแสงสีขาวอมฟ้า สังเกตได้ง่ายตามแนวหางหมีใหญ่'
    }
  ];

  function circularHourDiff(a, b) {
    return Math.abs((((a - b) % 24) + 36) % 24 - 12);
  }

  function getConstellationStatus(constellation, dayOfYear, hourDecimal, latOrOpts = 15.0, lonDegArg = 100.5, tzHoursArg = 7, useLonCompArg = true) {
    let latDeg = 15.0;
    let lonDeg = 100.5;
    let tzHours = 7;
    let useLongitudeCompensation = true;

    if (latOrOpts && typeof latOrOpts === 'object') {
      if (Number.isFinite(latOrOpts.latDeg)) latDeg = latOrOpts.latDeg;
      if (Number.isFinite(latOrOpts.lonDeg)) {
        lonDeg = latOrOpts.lonDeg;
      } else if (Number.isFinite(latOrOpts.observerLonDeg)) {
        lonDeg = latOrOpts.observerLonDeg;
      }
      if (Number.isFinite(latOrOpts.tzHours)) {
        tzHours = latOrOpts.tzHours;
      } else if (Number.isFinite(latOrOpts.tzOffsetHours)) {
        tzHours = latOrOpts.tzOffsetHours;
      }
      if (latOrOpts.useLongitudeCompensation !== undefined) {
        useLongitudeCompensation = Boolean(latOrOpts.useLongitudeCompensation);
      }
    } else {
      if (Number.isFinite(latOrOpts)) latDeg = latOrOpts;
      if (Number.isFinite(lonDegArg)) lonDeg = lonDegArg;
      if (Number.isFinite(tzHoursArg)) tzHours = tzHoursArg;
      if (useLonCompArg !== undefined) useLongitudeCompensation = Boolean(useLonCompArg);
    }

    const sunRa = astro.getSunRightAscension(dayOfYear);
    const lonOffsetHours = useLongitudeCompensation ? (lonDeg - tzHours * 15) / 15 : 0;
    const lst = astro.normalizeHours24(astro.getLocalSiderealTime(dayOfYear, hourDecimal) + lonOffsetHours);
    const culminationHour = astro.normalizeHours24(constellation.raHours - sunRa + 12);

    const tanProd = -Math.tan(latDeg * DEG_TO_RAD) * Math.tan(constellation.decDeg * DEG_TO_RAD);
    let circumpolar = false;
    let neverRises = false;
    let halfSpanHours = 0;

    if (tanProd <= -1) {
      circumpolar = true;
      halfSpanHours = 12;
    } else if (tanProd >= 1) {
      neverRises = true;
      halfSpanHours = 0;
    } else {
      halfSpanHours = (Math.acos(tanProd) * RAD_TO_DEG) / 15;
    }

    const riseHour = circumpolar || neverRises
      ? null
      : astro.normalizeHours24(culminationHour - halfSpanHours);
    const setHour = circumpolar || neverRises
      ? null
      : astro.normalizeHours24(culminationHour + halfSpanHours);

    const hourAngle = ((((lst - constellation.raHours) % 24) + 36) % 24) - 12;
    const isVisibleNow = !neverRises && (circumpolar || Math.abs(hourAngle) <= halfSpanHours);

    let directionLabel = 'อยู่ใต้ขอบฟ้า';
    if (isVisibleNow) {
      if (Math.abs(hourAngle) <= 1.25) {
        directionLabel = 'ใกล้จุดสูงสุดกลางฟ้า';
      } else if (hourAngle < 0) {
        directionLabel = 'กำลังขึ้นทางทิศตะวันออก';
      } else {
        directionLabel = 'กำลังตกทางทิศตะวันตก';
      }
    }

    return {
      culminationHour,
      riseHour,
      setHour,
      halfSpanHours,
      circumpolar,
      neverRises,
      hourAngle,
      isVisibleNow,
      directionLabel
    };
  }

  function isHourInNight(hour, dusk, dawn) {
    const h = astro.normalizeHours24(hour);
    if (dawn < dusk) {
      return h >= dusk || h <= dawn;
    }
    return h >= dusk && h <= dawn;
  }

  function getBestNighttimeHour(constellation, dayOfYear, solarEvents) {
    const events = solarEvents || astro.getSolarEvents(dayOfYear);
    const dusk = events.astronomicalDusk;
    const dawn = events.astronomicalDawn;
    const status = getConstellationStatus(constellation, dayOfYear, events.solarNoon);

    if (isHourInNight(status.culminationHour, dusk, dawn) && !status.neverRises) {
      return {
        hourDecimal: status.culminationHour,
        isPeakNight: true,
        note: 'ขึ้นสูงสุดกลางฟ้าในช่วงกลางคืน'
      };
    }

    let bestHour = dusk;
    let bestDiff = Infinity;
    let foundVisible = false;

    for (let step = 0; step <= 48; step += 1) {
      const h = astro.normalizeHours24(dusk + step * 0.25);
      if (!isHourInNight(h, dusk, dawn)) {
        continue;
      }
      const st = getConstellationStatus(constellation, dayOfYear, h);
      if (!st.isVisibleNow) {
        continue;
      }
      const diff = circularHourDiff(h, status.culminationHour);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestHour = h;
        foundVisible = true;
      }
    }

    return {
      hourDecimal: bestHour,
      isPeakNight: false,
      note: foundVisible
        ? 'สูงที่สุดในช่วงกลางคืนของวันนี้'
        : 'อยู่ใกล้ดวงอาทิตย์ในวันนี้ (แสดงเวลาพลบค่ำ)'
    };
  }

  const api = {
    CONSTELLATIONS,
    getConstellationStatus,
    getBestNighttimeHour
  };

  root.PlanisphereConstellations = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);

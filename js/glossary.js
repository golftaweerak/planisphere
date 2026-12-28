(function (root) {
  'use strict';

  const GLOSSARY_TERMS = {
    Zenith: {
      titleTh: 'Zenith — จุดเหนือศีรษะ',
      bodyTh: 'จุดบนทรงกลมท้องฟ้าที่อยู่ตรงศีรษะผู้สังเกตพอดี มีมุมเงย (Altitude) เท่ากับ 90° และอยู่บนเส้นเมอริเดียนท้องฟ้าเสมอ'
    },
    Meridian: {
      titleTh: 'Meridian — เส้นเมอริเดียนท้องฟ้า',
      bodyTh: 'วงกลมใหญ่ที่ลากจากขอบฟ้าทิศเหนือ ผ่านจุดเหนือศีรษะ (Zenith) ไปยังขอบฟ้าทิศใต้ ดาวที่เคลื่อนผ่านเส้นนี้จะอยู่ตำแหน่งสูงสุดของวัน'
    },
    Ecliptic: {
      titleTh: 'Ecliptic — เส้นสุริยวิถี',
      bodyTh: 'แนวการเคลื่อนที่ปรากฏของดวงอาทิตย์บนท้องฟ้าในรอบ 1 ปี เอียงทำมุม 23.5° กับเส้นศูนย์สูตรฟ้า ใช้หาเวลาดวงอาทิตย์ขึ้น–ตกบนแผนที่ดาวได้'
    },
    AltAz: {
      titleTh: 'Azimuth / Altitude — พิกัดขอบฟ้า',
      bodyTh: 'Azimuth (มุมทิศ) วัดตามแนวขอบฟ้าจากทิศเหนือ 0° ไปตะวันออก 90° ส่วน Altitude (มุมเงย) วัดสูงขึ้นจากขอบฟ้า 0° ถึงจุดเหนือศีรษะ 90°'
    },
    SiderealTime: {
      titleTh: 'Sidereal Time (LST) — เวลาดาราคติท้องถิ่น',
      bodyTh: 'เวลาที่นับเทียบกับดาวฤกษ์ซึ่งเร็วกว่าเวลาสุริยะประมาณ 4 นาทีต่อวัน ใช้ระบุค่าไรต์แอสเซนชัน (RA) ของดาวที่กำลังผ่านเมอริเดียน'
    }
  };

  function canUnlockMissionSolve(opts) {
    const o = opts || {};
    return Number(o.attempts) >= 1 || Boolean(o.hintViewed);
  }

  const api = {
    GLOSSARY_TERMS,
    canUnlockMissionSolve
  };

  root.PlanisphereGlossary = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);

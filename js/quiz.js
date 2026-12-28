(function (root) {
  'use strict';

  const astro =
    root.PlanisphereAstronomy ||
    (typeof require === 'function' ? require('./astronomy.js') : null);

  function circularMinutesDiff(hourA, hourB) {
    const diffHours = Math.abs((((hourA - hourB) % 24) + 36) % 24 - 12);
    return diffHours * 60;
  }

  function buildQuestions() {
    const equinoxSunrise = astro.getSolarEvents(astro.getDayOfYear(3, 21)).sunrise;
    const cruxMay1Peak = astro.normalizeHours24(12.4 - astro.getSunRightAscension(astro.getDayOfYear(5, 1)) + 12);
    const vegaAug13Peak = astro.normalizeHours24(18.62 - astro.getSunRightAscension(astro.getDayOfYear(8, 13)) + 12);
    const antaresJul15Peak = astro.normalizeHours24(16.49 - astro.getSunRightAscension(astro.getDayOfYear(7, 15)) + 12);

    return [
      {
        id: 'orion-nov20-east',
        type: 'rotate',
        title: 'ภารกิจที่ 1: หมุนหาเวลาดูดาวนายพราน',
        prompt: 'ตั้งวันที่เป็น 20 พฤศจิกายน (ซีกฟ้าเหนือ) แล้วหมุนแผนที่ดาวไปยังเวลา 20:00 น. เพื่อสังเกตกลุ่มดาวนายพรานขึ้นทางทิศตะวันออก',
        hint: 'ลากแผ่นดาวซีกฟ้าเหนือให้ขีดวันที่ 20 พ.ย. ตรงกับเลข 20 บนขอบหน้ากาก',
        setup: { year: 2026, month: 11, day: 20, hourDecimal: 14.0, hemisphere: 'north' },
        target: { hemisphere: 'north', hourDecimal: 20.0, toleranceMinutes: 20 },
        explanation: 'วันที่ 20 พฤศจิกายน เวลา 20:00 น. ขีดวันที่จะตรงกับสเกล 20:00 น. พอดี และจะเห็นกลุ่มดาวนายพรานกำลังขึ้นทางขอบฟ้าตะวันออก'
      },
      {
        id: 'equinox-sunrise',
        type: 'rotate',
        title: 'ภารกิจที่ 2: หาเวลาดวงอาทิตย์ขึ้นวันวสันตวิษุวัต',
        prompt: 'ในวันที่ 21 มีนาคม (ซีกฟ้าเหนือ) ให้หมุนแผ่นดาวไปยังเวลาที่เส้นสุริยวิถีของวันที่ 21 มี.ค. ตัดกับขอบฟ้าทิศตะวันออก (ดวงอาทิตย์ขึ้น)',
        hint: `บนแผ่นแผนที่ดาวเส้นสุริยวิถีจะตัดขอบฟ้าตะวันออก (90°) ราว 06:00 น. (เวลามาตรฐานไทยราว ${astro.formatThaiTimeLabel(equinoxSunrise)})`,
        setup: { year: 2026, month: 3, day: 21, hourDecimal: 12.0, hemisphere: 'north' },
        target: { hemisphere: 'north', hourDecimal: equinoxSunrise, toleranceMinutes: 40 },
        explanation: `วันที่ 21 มีนาคม เส้นสุริยวิถีตัดขอบฟ้าตะวันออกราว 06:00 น. (เวลามาตรฐานประเทศไทย 100.5°E คือ ${astro.formatThaiTimeLabel(equinoxSunrise)})`
      },
      {
        id: 'polaris-altitude',
        type: 'choice',
        title: 'คำถามที่ 3: ความสูงของดาวเหนือในประเทศไทย',
        prompt: 'เมื่อใช้งานแผนที่ดาวสำหรับประเทศไทย (ละติจูด 15° เหนือ) ดาวเหนือจะอยู่สูงจากขอบฟ้าทิศเหนือประมาณกี่องศา?',
        hint: 'ลองเปิด "เส้นพิกัด" แล้วเทียบตำแหน่งวงกลมสีแดงบนหน้ากากซีกฟ้าเหนือกับวงมุมเงย 15°',
        setup: { year: 2026, month: 12, day: 21, hourDecimal: 21.0, hemisphere: 'north' },
        choices: ['ประมาณ 15 องศา', 'ประมาณ 45 องศา', 'ประมาณ 75 องศา', '90 องศา (เหนือศีรษะ)'],
        correctIndex: 0,
        explanation: 'มุมเงยของดาวเหนือจะเท่ากับละติจูดของผู้สังเกต ดังนั้นในประเทศไทย (~15°N) ดาวเหนืออยู่สูงจากขอบฟ้าทิศเหนือราว 15°'
      },
      {
        id: 'crux-may1-culmination',
        type: 'rotate',
        title: 'ภารกิจที่ 4: หมุนหากลุ่มดาวกางเขนใต้กลางฟ้า',
        prompt: 'ในวันที่ 1 พฤษภาคม (ซีกฟ้าใต้) ให้หมุนแผ่นดาวหาช่วงเวลาที่กลุ่มดาวกางเขนใต้ (Crux) อยู่ใกล้เส้นเมอริเดียนมากที่สุด',
        hint: 'เปิด "เส้นพิกัด" เพื่อดูแนวเส้นเมอริเดียนกึ่งกลางท้องฟ้า แล้วหมุนให้กลุ่มดาวกางเขนใต้มาพาดบนเส้นตรงนั้น',
        setup: { year: 2026, month: 5, day: 1, hourDecimal: 18.0, hemisphere: 'south' },
        target: { hemisphere: 'south', hourDecimal: cruxMay1Peak, toleranceMinutes: 30 },
        explanation: `วันที่ 1 พฤษภาคม กลุ่มดาวกางเขนใต้ขึ้นสูงสุดกลางฟ้าทิศใต้เวลาประมาณ ${astro.formatThaiTimeLabel(cruxMay1Peak)}`
      },
      {
        id: 'meridian-direction',
        type: 'choice',
        title: 'คำถามที่ 5: การอ่านเส้นเมอริเดียน',
        prompt: 'บนแผ่นพิกัดโปร่งใส (ปุ่ม "เส้นพิกัด") เส้นตรงที่ลากผ่านกึ่งกลางหน้าต่างแผนที่ดาวเรียกว่าเส้นเมอริเดียน โดยลากเชื่อมระหว่างทิศใด?',
        hint: 'ลองเปิด "เส้นพิกัด" แล้วดูแนวเส้นตรงที่เขียนว่า "เส้นเมอริเดียน"',
        setup: { year: 2026, month: 6, day: 21, hourDecimal: 20.5, hemisphere: 'north' },
        choices: [
          'ทิศตะวันออก – ทิศตะวันตก',
          'ทิศเหนือ – ทิศใต้ (ผ่านจุดเหนือศีรษะ)',
          'ทิศตะวันออกเฉียงเหนือ – ตะวันตกเฉียงใต้',
          'แนวเส้นศูนย์สูตรโลก'
        ],
        correctIndex: 1,
        explanation: 'เส้นเมอริเดียนท้องฟ้า (Celestial Meridian) ลากจากขอบฟ้าทิศเหนือ ผ่านจุดเหนือศีรษะ (Zenith) ไปยังขอบฟ้าทิศใต้'
      },
      {
        id: 'vega-aug13-culmination',
        type: 'rotate',
        title: 'ภารกิจที่ 6: สามเหลี่ยมฤดูร้อนเดือนสิงหาคม',
        prompt: 'ในวันที่ 13 สิงหาคม (ซีกฟ้าเหนือ) หมุนแผ่นดาวไปยังเวลาที่ดาวเวกา (กลุ่มดาวพิณ) อยู่ใกล้เส้นเมอริเดียนมากที่สุด',
        hint: 'หาดาวเวกา (ดาวดวงสว่างใหญ่ในกลุ่มดาวพิณ) แล้วหมุนมาให้ตรงแนวเส้นเมอริเดียนด้านบน',
        setup: { year: 2026, month: 8, day: 13, hourDecimal: 18.0, hemisphere: 'north' },
        target: { hemisphere: 'north', hourDecimal: vegaAug13Peak, toleranceMinutes: 30 },
        explanation: `วันที่ 13 สิงหาคม ดาวเวกาในกลุ่มดาวพิณขึ้นสูงสุดใกล้จุดเหนือศีรษะเวลาประมาณ ${astro.formatThaiTimeLabel(vegaAug13Peak)}`
      },
      {
        id: 'scorpius-jul15-south',
        type: 'rotate',
        title: 'ภารกิจที่ 7: ชมกลุ่มดาวแมงป่องซีกฟ้าใต้',
        prompt: 'วันที่ 15 กรกฎาคม (ซีกฟ้าใต้) หมุนแผนที่ดาวไปยังเวลาที่กลุ่มดาวแมงป่อง (ดาวแอนทาเรส) อยู่สูงสุดกลางฟ้า',
        hint: 'หาแนวรูปตะขอแมงป่องและดาวแอนทาเรส แล้วหมุนให้มาพาดแนวเส้นเมอริเดียนกึ่งกลาง',
        setup: { year: 2026, month: 7, day: 15, hourDecimal: 17.5, hemisphere: 'south' },
        target: { hemisphere: 'south', hourDecimal: antaresJul15Peak, toleranceMinutes: 35 },
        explanation: `กลางเดือนกรกฎาคม ดาวแอนทาเรสในกลุ่มดาวแมงป่องอยู่สูงกลางฟ้าทิศใต้ช่วงหัวค่ำราว ${astro.formatThaiTimeLabel(antaresJul15Peak)}`
      },
      {
        id: 'horizon-east-west',
        type: 'choice',
        title: 'คำถามที่ 8: การเคลื่อนที่ขึ้น-ตกของกลุ่มดาว',
        prompt: 'เมื่อกดเล่นแอนิเมชัน (Time-lapse) เดินเวลาไปข้างหน้า กลุ่มดาวบนท้องฟ้าจะเคลื่อนที่อย่างไร?',
        hint: 'ลองสังเกตขอบฟ้า 90° (ตะวันออก) และ 270° (ตะวันตก) เมื่อเวลาเพิ่มขึ้น',
        setup: { year: 2026, month: 11, day: 20, hourDecimal: 20.0, hemisphere: 'north' },
        choices: [
          'ขึ้นทางทิศตะวันตก และตกทางทิศตะวันออก',
          'ขึ้นทางทิศตะวันออก และตกทางทิศตะวันตก',
          'หมุนวนรอบทิศใต้ตลอดเวลาในซีกฟ้าเหนือ',
          'หยุดนิ่งไม่เปลี่ยนตำแหน่งตามเวลา'
        ],
        correctIndex: 1,
        explanation: 'เนื่องจากการหมุนรอบตัวเองของโลกจากตะวันตกไปตะวันออก เราจึงเห็นดวงดาวและดวงอาทิตย์ขึ้นทางทิศตะวันออกและตกทางทิศตะวันตก'
      }
    ];
  }

  function createQuizEngine() {
    const questions = buildQuestions();
    const answeredMap = new Map();
    let index = 0;
    let streak = 0;

    function getCurrentQuestion() {
      return questions[index];
    }

    function checkRotateAnswer(state) {
      const q = getCurrentQuestion();
      if (!q || q.type !== 'rotate') {
        return { correct: false, explanation: '' };
      }

      const targetDoy = astro.getDayOfYear(q.setup.month, q.setup.day);
      const effectiveHour =
        typeof state.displayAngle === 'number' && Number.isFinite(state.displayAngle)
          ? astro.hourFromAngle(q.target.hemisphere, targetDoy, state.displayAngle)
          : state.hourDecimal;

      const hemiMatches = state.hemisphere === q.target.hemisphere;
      const diffMinutes = circularMinutesDiff(effectiveHour, q.target.hourDecimal);
      const timeMatches = diffMinutes <= q.target.toleranceMinutes;
      const correct = hemiMatches && timeMatches;

      const isPracticeRetry = answeredMap.has(q.id);
      if (!isPracticeRetry) {
        if (correct) {
          streak += 1;
        } else {
          streak = 0;
        }
      }

      let detail = q.explanation;
      if (!hemiMatches) {
        detail = `ซีกฟ้ายังไม่ตรง (โจทย์ต้องการ${q.target.hemisphere === 'north' ? 'ซีกฟ้าเหนือ' : 'ซีกฟ้าใต้'}) — ${q.explanation}`;
      } else if (!timeMatches) {
        detail = `คลาดเคลื่อนจากเป้าหมาย ${Math.round(diffMinutes)} นาที (เป้าหมายราว ${astro.formatThaiTimeLabel(q.target.hourDecimal)}) — ${q.explanation}`;
      } else if (isPracticeRetry) {
        detail = `${q.explanation} (ฝึกซ้ำ — นับคะแนนจากครั้งแรก)`;
      }

      if (!isPracticeRetry) {
        answeredMap.set(q.id, { correct, diffMinutes, explanation: detail });
      }

      return {
        correct,
        isPracticeRetry,
        diffMinutes,
        explanation: detail
      };
    }

    function checkChoiceAnswer(choiceIndex) {
      const q = getCurrentQuestion();
      if (!q || q.type !== 'choice') {
        return { correct: false, explanation: '' };
      }

      const correct = choiceIndex === q.correctIndex;
      if (!answeredMap.has(q.id)) {
        answeredMap.set(q.id, {
          correct,
          choiceIndex,
          correctIndex: q.correctIndex,
          explanation: q.explanation
        });
        if (correct) {
          streak += 1;
        } else {
          streak = 0;
        }
      }

      return {
        correct,
        correctIndex: q.correctIndex,
        explanation: q.explanation
      };
    }

    function prevQuestion() {
      index = (index - 1 + questions.length) % questions.length;
      return getCurrentQuestion();
    }

    function nextQuestion() {
      index = (index + 1) % questions.length;
      return getCurrentQuestion();
    }

    function getAnswerRecord(questionId) {
      return answeredMap.get(questionId) || null;
    }

    function reset() {
      index = 0;
      streak = 0;
      answeredMap.clear();
      return getCurrentQuestion();
    }

    function getStats() {
      let score = 0;
      answeredMap.forEach((rec) => {
        if (rec.correct) {
          score += 1;
        }
      });
      const current = getCurrentQuestion();
      return {
        index,
        total: questions.length,
        score,
        answered: answeredMap.size,
        streak,
        currentAnswered: Boolean(current && answeredMap.has(current.id))
      };
    }

    return {
      getCurrentQuestion,
      checkRotateAnswer,
      checkChoiceAnswer,
      prevQuestion,
      nextQuestion,
      getAnswerRecord,
      reset,
      getStats
    };
  }

  const api = {
    buildQuestions,
    createQuizEngine,
    circularMinutesDiff
  };

  root.PlanisphereQuiz = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);

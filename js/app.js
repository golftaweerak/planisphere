(function () {
  'use strict';

  const ASSETS = {
    north: {
      disc: './assets/star-map-1.webp',
      scale: './assets/scale-1.webp',
      mask: './assets/star-map-b-1.webp',
      discAlt: 'แผ่นดาวซีกฟ้าเหนือพร้อมเส้นกลุ่มดาวและวงวันที่',
      label: 'ซีกฟ้าเหนือ',
      tip: 'คำแนะนำ: หันหน้าไปทางทิศเหนือ แล้วยกแผนที่ดาวขึ้นเทียบท้องฟ้า'
    },
    south: {
      disc: './assets/star-map-2.webp',
      scale: './assets/scale-2.webp',
      mask: './assets/star-map-b-2.webp',
      discAlt: 'แผ่นดาวซีกฟ้าใต้พร้อมเส้นกลุ่มดาวและวงวันที่',
      label: 'ซีกฟ้าใต้',
      tip: 'คำแนะนำ: หันหน้าไปทางทิศใต้ แล้วยกแผนที่ดาวขึ้นเทียบท้องฟ้า'
    }
  };

  const NIGHT_VISION_KEY = 'planisphere-night-vision';
  const SHOW_GRID_KEY = 'planisphere-show-grid';
  const DIMMER_KEY = 'planisphere-dimmer';

  function readStorage(key, fallback) {
    try {
      const v = window.localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (_) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
    } catch (_) {
      // Ignore storage errors
    }
  }

  function syncRangeVisuals(inputEl, val, minVal, maxVal, valueText) {
    inputEl.value = String(val);
    inputEl.style.setProperty('--attr-min', String(minVal));
    inputEl.style.setProperty('--attr-max', String(maxVal));
    inputEl.style.setProperty('--control-value', String(val));
    if (valueText) {
      inputEl.setAttribute('aria-valuetext', valueText);
    }
  }

  function init() {
    const astro = window.PlanisphereAstronomy;
    const viewportMod = window.PlanisphereViewport;
    const constellationsMod = window.PlanisphereConstellations;
    const quizMod = window.PlanisphereQuiz;

    if (!astro || !viewportMod) {
      return;
    }

    const now = new Date();
    const urlOverrides = astro.parseSkyParams(window.location.search);

    const state = {
      hemisphere: urlOverrides.hemisphere || 'north',
      year: urlOverrides.year ?? now.getFullYear(),
      month: urlOverrides.month ?? now.getMonth() + 1,
      day: urlOverrides.day ?? now.getDate(),
      hourDecimal: urlOverrides.hourDecimal ?? now.getHours() + now.getMinutes() / 60,
      displayAngle: 0,
      isPlaying: false,
      isLive: false,
      speedHoursPerSec: 1,
      nightVision: readStorage(NIGHT_VISION_KEY, 'false') === 'true',
      showGrid:
        urlOverrides.showGrid !== undefined
          ? urlOverrides.showGrid
          : readStorage(SHOW_GRID_KEY, 'true') !== 'false',
      dimmer: Math.max(20, Math.min(100, Number(readStorage(DIMMER_KEY, '100')) || 100)),
      constellationQuery: '',
      constellationFilter: 'all',
      activeTabId: 'tabControl'
    };

    const els = {
      root: document.documentElement,
      viewport: document.getElementById('planisphereViewport'),
      camera: document.getElementById('planisphereCamera'),
      planisphereStage: document.getElementById('planisphereStage'),
      stageLoader: document.getElementById('stageLoader'),
      starDiscLayer: document.getElementById('starDiscLayer'),
      starDiscImg: document.getElementById('starDiscImg'),
      coordinateGridLayer: document.getElementById('coordinateGridLayer'),
      coordinateGridImg: document.getElementById('coordinateGridImg'),
      horizonMaskImg: document.getElementById('horizonMaskImg'),
      statusHemisphere: document.getElementById('statusHemisphere'),
      statusDateTime: document.getElementById('statusDateTime'),
      statusAngle: document.getElementById('statusAngle'),
      hemisphereTip: document.getElementById('hemisphereTip'),
      hemiNorthBtn: document.getElementById('hemiNorthBtn'),
      hemiSouthBtn: document.getElementById('hemiSouthBtn'),
      dateInput: document.getElementById('dateInput'),
      timeInput: document.getElementById('timeInput'),
      thaiDateReadout: document.getElementById('thaiDateReadout'),
      solarSunriseReadout: document.getElementById('solarSunriseReadout'),
      solarSunsetReadout: document.getElementById('solarSunsetReadout'),
      solarDuskReadout: document.getElementById('solarDuskReadout'),
      shortcutDuskBtn: document.getElementById('shortcutDuskBtn'),
      shortcutMidnightBtn: document.getElementById('shortcutMidnightBtn'),
      shortcutDawnBtn: document.getElementById('shortcutDawnBtn'),
      timeSlider: document.getElementById('timeSlider'),
      sliderTimeBadge: document.getElementById('sliderTimeBadge'),
      liveModeBtn: document.getElementById('liveModeBtn'),
      nowBtn: document.getElementById('nowBtn'),
      playPauseBtn: document.getElementById('playPauseBtn'),
      playPauseLabel: document.getElementById('playPauseLabel'),
      playIcon: document.getElementById('playIcon'),
      speedPills: Array.from(document.querySelectorAll('.speed-pill')),
      presetGrid: document.getElementById('presetGrid'),
      dayOfYearReadout: document.getElementById('dayOfYearReadout'),
      angleMetricReadout: document.getElementById('angleMetricReadout'),
      lstMetricReadout: document.getElementById('lstMetricReadout'),
      nightVisionBtn: document.getElementById('nightVisionBtn'),
      fieldNightVisionBtn: document.getElementById('fieldNightVisionBtn'),
      fullscreenBtn: document.getElementById('fullscreenBtn'),
      fieldFullscreenBtn: document.getElementById('fieldFullscreenBtn'),
      shareLinkBtn: document.getElementById('shareLinkBtn'),
      openGuideBtn: document.getElementById('openGuideBtn'),
      guideDialog: document.getElementById('guideDialog'),
      modeRotateBtn: document.getElementById('modeRotateBtn'),
      modePanBtn: document.getElementById('modePanBtn'),
      zoomOutBtn: document.getElementById('zoomOutBtn'),
      zoomInBtn: document.getElementById('zoomInBtn'),
      zoomReadout: document.getElementById('zoomReadout'),
      resetViewBtn: document.getElementById('resetViewBtn'),
      gridToggleBtn: document.getElementById('gridToggleBtn'),
      panelTabs: Array.from(document.querySelectorAll('.panel-tab')),
      tabPanels: Array.from(document.querySelectorAll('.tab-panel')),
      constellationSearch: document.getElementById('constellationSearch'),
      constellationFilterPills: Array.from(document.querySelectorAll('.filter-pill')),
      constellationList: document.getElementById('constellationList'),
      quizScoreReadout: document.getElementById('quizScoreReadout'),
      quizStreakReadout: document.getElementById('quizStreakReadout'),
      quizResetBtn: document.getElementById('quizResetBtn'),
      quizTitle: document.getElementById('quizTitle'),
      quizPrompt: document.getElementById('quizPrompt'),
      quizHint: document.getElementById('quizHint'),
      quizChoices: document.getElementById('quizChoices'),
      quizFeedback: document.getElementById('quizFeedback'),
      quizCheckRotateBtn: document.getElementById('quizCheckRotateBtn'),
      quizNextBtn: document.getElementById('quizNextBtn'),
      dimmerSlider: document.getElementById('dimmerSlider'),
      dimmerBadge: document.getElementById('dimmerBadge'),
      wakeLockBtn: document.getElementById('wakeLockBtn'),
      wakeLockNote: document.getElementById('wakeLockNote'),
      pwaStatusText: document.getElementById('pwaStatusText'),
      installAppBtn: document.getElementById('installAppBtn'),
      appToast: document.getElementById('appToast')
    };

    let toastTimer = null;
    function showToast(message) {
      if (!els.appToast) {
        return;
      }
      els.appToast.textContent = message;
      els.appToast.classList.add('is-visible');
      if (toastTimer) {
        window.clearTimeout(toastTimer);
      }
      toastTimer = window.setTimeout(() => {
        els.appToast.classList.remove('is-visible');
      }, 2800);
    }

    function getCurrentDayOfYear() {
      return astro.getDayOfYear(state.month, state.day);
    }

    // Loading State & Lazy Secondary Preload
    let loadToken = 0;
    let secondaryPreloadStarted = false;

    function waitForImageReady(img) {
      if (img.complete && img.naturalWidth > 0) {
        if (typeof img.decode === 'function') {
          return img.decode().catch(() => {});
        }
        return Promise.resolve();
      }
      return new Promise((resolve) => {
        const done = () => {
          img.removeEventListener('load', onLoad);
          img.removeEventListener('error', done);
          resolve();
        };
        const onLoad = () => {
          if (typeof img.decode === 'function') {
            img.decode().catch(() => {}).finally(done);
          } else {
            done();
          }
        };
        img.addEventListener('load', onLoad, { once: true });
        img.addEventListener('error', done, { once: true });
      });
    }

    function scheduleSecondaryPreload() {
      if (secondaryPreloadStarted) {
        return;
      }
      secondaryPreloadStarted = true;
      const otherHemi = state.hemisphere === 'north' ? 'south' : 'north';
      const runPreload = () => {
        [ASSETS[otherHemi].disc, ASSETS[otherHemi].mask, ASSETS[otherHemi].scale].forEach((src) => {
          const img = new Image();
          img.decoding = 'async';
          img.src = src;
        });
      };
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(runPreload, { timeout: 2000 });
      } else {
        window.setTimeout(runPreload, 800);
      }
    }

    function syncStageLoadingState(onReady) {
      const token = ++loadToken;
      const coreReady =
        els.starDiscImg.complete &&
        els.starDiscImg.naturalWidth > 0 &&
        els.horizonMaskImg.complete &&
        els.horizonMaskImg.naturalWidth > 0;

      if (coreReady) {
        els.planisphereStage.classList.remove('is-loading');
        els.stageLoader.classList.add('is-hidden');
        if (typeof onReady === 'function') {
          onReady();
        }
        return;
      }

      els.planisphereStage.classList.add('is-loading');
      els.stageLoader.classList.remove('is-hidden');

      Promise.all([
        waitForImageReady(els.starDiscImg),
        waitForImageReady(els.horizonMaskImg),
        waitForImageReady(els.coordinateGridImg)
      ]).then(() => {
        if (token !== loadToken) {
          return;
        }
        els.planisphereStage.classList.remove('is-loading');
        els.stageLoader.classList.add('is-hidden');
        if (typeof onReady === 'function') {
          onReady();
        }
      });
    }

    // Theme, Grid & Dimmer
    function applyNightVision(enabled) {
      state.nightVision = Boolean(enabled);
      if (state.nightVision) {
        els.root.dataset.theme = 'night-vision';
      } else {
        delete els.root.dataset.theme;
      }
      els.nightVisionBtn.setAttribute('aria-pressed', String(state.nightVision));
      if (els.fieldNightVisionBtn) {
        els.fieldNightVisionBtn.setAttribute('aria-pressed', String(state.nightVision));
        els.fieldNightVisionBtn.textContent = state.nightVision ? 'เปิดอยู่' : 'ปิดอยู่';
      }
      writeStorage(NIGHT_VISION_KEY, state.nightVision);
    }

    function applyGridVisibility(visible) {
      state.showGrid = Boolean(visible);
      els.coordinateGridLayer.classList.toggle('is-hidden', !state.showGrid);
      els.gridToggleBtn.setAttribute('aria-pressed', String(state.showGrid));
      writeStorage(SHOW_GRID_KEY, state.showGrid);
    }

    function applyDimmer(percent) {
      const clamped = Math.max(20, Math.min(100, Math.round(percent)));
      state.dimmer = clamped;
      els.root.style.setProperty('--screen-brightness', (clamped / 100).toFixed(2));
      if (clamped < 100) {
        els.root.dataset.dimmed = 'true';
      } else {
        delete els.root.dataset.dimmed;
      }
      if (els.dimmerSlider) {
        syncRangeVisuals(els.dimmerSlider, clamped, 20, 100, `${clamped}%`);
      }
      if (els.dimmerBadge) {
        els.dimmerBadge.textContent = `${clamped}%`;
      }
      writeStorage(DIMMER_KEY, clamped);
    }

    // Constellation List Rendering (throttled during fast drags/animation)
    let lastConstellationRenderTs = 0;
    let constellationTimer = null;

    function renderConstellations(forceImmediate) {
      if (!constellationsMod || !els.constellationList) {
        return;
      }
      if (!forceImmediate && state.activeTabId !== 'tabConstellations') {
        return;
      }

      const nowTs = performance.now();
      if (!forceImmediate && nowTs - lastConstellationRenderTs < 220) {
        if (!constellationTimer) {
          constellationTimer = window.setTimeout(() => {
            constellationTimer = null;
            renderConstellations(true);
          }, 220);
        }
        return;
      }
      lastConstellationRenderTs = nowTs;

      const dayOfYear = getCurrentDayOfYear();
      const solarEvents = astro.getSolarEvents(dayOfYear);
      const query = state.constellationQuery.trim().toLowerCase();

      const items = constellationsMod.CONSTELLATIONS.map((c) => ({
        item: c,
        status: constellationsMod.getConstellationStatus(c, dayOfYear, state.hourDecimal)
      })).filter(({ item, status }) => {
        if (state.constellationFilter === 'visible' && !status.isVisibleNow) {
          return false;
        }
        if (state.constellationFilter === 'north' && item.hemisphere !== 'north') {
          return false;
        }
        if (state.constellationFilter === 'south' && item.hemisphere !== 'south') {
          return false;
        }
        if (!query) {
          return true;
        }
        return (
          item.nameTh.toLowerCase().includes(query) ||
          item.nameEn.toLowerCase().includes(query) ||
          item.brightStar.toLowerCase().includes(query)
        );
      });

      els.constellationList.innerHTML = '';
      if (items.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'constellation-empty';
        empty.textContent = 'ไม่พบกลุ่มดาวที่ตรงกับเงื่อนไขการค้นหา';
        els.constellationList.appendChild(empty);
        return;
      }

      const fragment = document.createDocumentFragment();
      items.forEach(({ item, status }) => {
        const card = document.createElement('article');
        card.className = 'constellation-card';

        const top = document.createElement('div');
        top.className = 'constellation-top';

        const titleWrap = document.createElement('div');
        const h3 = document.createElement('h3');
        h3.className = 'constellation-name';
        h3.textContent = item.nameTh;
        const en = document.createElement('span');
        en.className = 'constellation-en';
        en.textContent = `${item.nameEn} • ${item.hemisphere === 'north' ? 'ซีกฟ้าเหนือ' : 'ซีกฟ้าใต้'}`;
        titleWrap.append(h3, en);

        const badge = document.createElement('span');
        badge.className = `vis-badge ${status.isVisibleNow ? 'is-visible' : 'is-below'}`;
        badge.textContent = status.directionLabel;

        top.append(titleWrap, badge);

        const meta = document.createElement('p');
        meta.className = 'constellation-meta';
        meta.textContent = `ดาวเด่น: ${item.brightStar} — ${item.highlight}`;

        const times = document.createElement('div');
        times.className = 'constellation-times';
        if (status.circumpolar) {
          times.textContent = `เห็นได้ตลอดคืน • ขึ้นสูงสุด ${astro.formatTimeHHMM(status.culminationHour)} น.`;
        } else {
          times.textContent = `ขึ้น ${astro.formatTimeHHMM(status.riseHour)} • สูงสุด ${astro.formatTimeHHMM(status.culminationHour)} • ตก ${astro.formatTimeHHMM(status.setHour)}`;
        }

        const actionBtn = document.createElement('button');
        actionBtn.type = 'button';
        actionBtn.className = 'btn btn-compact';
        actionBtn.textContent = 'หมุนไปดูชัดสุด';
        actionBtn.addEventListener('click', () => {
          stopTimelapse();
          stopLiveMode();
          const best = constellationsMod.getBestNighttimeHour(item, dayOfYear, solarEvents);
          if (state.hemisphere !== item.hemisphere) {
            setHemisphere(item.hemisphere);
          }
          state.hourDecimal = best.hourDecimal;
          syncTargetAngle(true);
          showToast(`${item.nameTh}: ${astro.formatThaiTimeLabel(best.hourDecimal)} (${best.note})`);
        });

        card.append(top, meta, times, actionBtn);
        fragment.appendChild(card);
      });

      els.constellationList.appendChild(fragment);
    }

    function renderUI(animateDisc) {
      const dayOfYear = getCurrentDayOfYear();
      const normalizedAngle = astro.normalizeAngle360(state.displayAngle);
      const timeLabel = astro.formatThaiTimeLabel(state.hourDecimal);
      const timeHHMM = astro.formatTimeHHMM(state.hourDecimal);
      const isoDate = astro.formatISODate(state.year, state.month, state.day);
      const thaiDateFull = astro.formatThaiDateLabel(state.year, state.month, state.day);
      const thaiDateShort = astro.formatThaiDateShortLabel(state.year, state.month, state.day);
      const sliderMinutes = Math.round(astro.normalizeHours24(state.hourDecimal) * 60) % 1440;
      const asset = ASSETS[state.hemisphere];
      const solar = astro.getSolarEvents(dayOfYear);
      const lst = astro.getLocalSiderealTime(dayOfYear, state.hourDecimal);

      if (animateDisc) {
        els.starDiscLayer.classList.add('is-animating');
      } else {
        els.starDiscLayer.classList.remove('is-animating');
      }
      els.starDiscLayer.style.transform = `rotate(${state.displayAngle.toFixed(3)}deg)`;

      els.statusHemisphere.textContent = asset.label;
      els.statusDateTime.textContent = `${thaiDateShort} • ${timeLabel}`;
      els.statusAngle.textContent = `${normalizedAngle.toFixed(1)}°`;

      if (els.dateInput.value !== isoDate) {
        els.dateInput.value = isoDate;
      }
      if (els.timeInput.value !== timeHHMM) {
        els.timeInput.value = timeHHMM;
      }

      els.thaiDateReadout.textContent = thaiDateFull;
      els.sliderTimeBadge.textContent = timeLabel;
      syncRangeVisuals(els.timeSlider, sliderMinutes, 0, 1440, timeLabel);

      if (els.solarSunriseReadout) {
        els.solarSunriseReadout.textContent = `${astro.formatTimeHHMM(solar.sunrise)} น.`;
        els.solarSunsetReadout.textContent = `${astro.formatTimeHHMM(solar.sunset)} น.`;
        els.solarDuskReadout.textContent = `${astro.formatTimeHHMM(solar.astronomicalDusk)} น.`;
      }

      const doyDisplay = Number.isInteger(dayOfYear) ? String(dayOfYear) : dayOfYear.toFixed(1);
      els.dayOfYearReadout.textContent = `${doyDisplay} / 365`;
      els.angleMetricReadout.textContent = `${normalizedAngle.toFixed(1)}°`;
      if (els.lstMetricReadout) {
        els.lstMetricReadout.textContent = `${astro.formatTimeHHMM(lst)}`;
      }

      renderConstellations(false);
    }

    function syncTargetAngle(animateDisc) {
      const targetAngle = astro.angleFromDateTime(
        state.hemisphere,
        getCurrentDayOfYear(),
        state.hourDecimal
      );
      if (animateDisc) {
        state.displayAngle += astro.shortestAngleDelta(state.displayAngle, targetAngle);
      } else {
        state.displayAngle = targetAngle;
      }
      renderUI(animateDisc);
    }

    function setHemisphere(nextHemisphere) {
      if (nextHemisphere !== 'north' && nextHemisphere !== 'south') {
        return;
      }
      if (state.hemisphere === nextHemisphere) {
        return;
      }
      state.hemisphere = nextHemisphere;
      const asset = ASSETS[nextHemisphere];

      els.root.dataset.hemisphere = nextHemisphere;
      els.starDiscImg.src = asset.disc;
      els.starDiscImg.alt = asset.discAlt;
      els.coordinateGridImg.src = asset.scale;
      els.horizonMaskImg.src = asset.mask;
      els.hemisphereTip.textContent = asset.tip;

      els.hemiNorthBtn.setAttribute('aria-pressed', String(nextHemisphere === 'north'));
      els.hemiSouthBtn.setAttribute('aria-pressed', String(nextHemisphere === 'south'));

      syncTargetAngle(false);
      syncStageLoadingState();
    }

    function stopTimelapse() {
      if (!state.isPlaying) {
        return;
      }
      state.isPlaying = false;
      els.playPauseBtn.setAttribute('aria-pressed', 'false');
      els.playPauseLabel.textContent = 'เล่นแอนิเมชัน';
      els.playIcon.innerHTML = '<path d="M8 5v14l11-7z"></path>';
    }

    let lastFrameTs = null;
    function tickTimelapse(ts) {
      if (!state.isPlaying) {
        lastFrameTs = null;
        return;
      }
      if (lastFrameTs !== null) {
        const dtSec = Math.min(0.1, (ts - lastFrameTs) / 1000);
        const deltaHours = dtSec * state.speedHoursPerSec;
        const stepped = astro.stepDateTime(
          state.year,
          state.month,
          state.day,
          state.hourDecimal,
          deltaHours
        );
        state.year = stepped.year;
        state.month = stepped.month;
        state.day = stepped.day;
        state.hourDecimal = stepped.hourDecimal;

        const targetAngle = astro.angleFromDateTime(
          state.hemisphere,
          getCurrentDayOfYear(),
          state.hourDecimal
        );
        state.displayAngle += astro.shortestAngleDelta(state.displayAngle, targetAngle);
        renderUI(false);
      }
      lastFrameTs = ts;
      window.requestAnimationFrame(tickTimelapse);
    }

    function startTimelapse() {
      if (state.isPlaying) {
        return;
      }
      stopLiveMode();
      state.isPlaying = true;
      lastFrameTs = null;
      els.playPauseBtn.setAttribute('aria-pressed', 'true');
      els.playPauseLabel.textContent = 'หยุดชั่วคราว';
      els.playIcon.innerHTML = '<path d="M6 5h4v14H6zm8 0h4v14h-4z"></path>';
      window.requestAnimationFrame(tickTimelapse);
    }

    // Live Real-Time Sync
    let liveTimer = null;
    function applyCurrentSystemTime(animate) {
      const current = new Date();
      state.year = current.getFullYear();
      state.month = current.getMonth() + 1;
      state.day = current.getDate();
      state.hourDecimal = current.getHours() + current.getMinutes() / 60;
      syncTargetAngle(animate);
    }

    function stopLiveMode() {
      if (!state.isLive) {
        return;
      }
      state.isLive = false;
      if (liveTimer) {
        window.clearInterval(liveTimer);
        liveTimer = null;
      }
      if (els.liveModeBtn) {
        els.liveModeBtn.setAttribute('aria-pressed', 'false');
      }
    }

    function startLiveMode() {
      stopTimelapse();
      state.isLive = true;
      if (els.liveModeBtn) {
        els.liveModeBtn.setAttribute('aria-pressed', 'true');
      }
      applyCurrentSystemTime(true);
      liveTimer = window.setInterval(() => {
        if (state.isLive) {
          applyCurrentSystemTime(false);
        }
      }, 15000);
      showToast('เปิดโหมดอัปเดตตามเวลาจริงแล้ว');
    }

    // Tabs Navigation
    function activateTab(tabBtn) {
      if (!tabBtn) {
        return;
      }
      state.activeTabId = tabBtn.id;
      const targetPanelId = tabBtn.getAttribute('aria-controls');
      els.panelTabs.forEach((btn) => {
        const selected = btn === tabBtn;
        btn.setAttribute('aria-selected', String(selected));
        btn.tabIndex = selected ? 0 : -1;
      });
      els.tabPanels.forEach((panel) => {
        panel.hidden = panel.id !== targetPanelId;
      });
      if (tabBtn.id === 'tabConstellations') {
        renderConstellations(true);
      }
    }

    els.panelTabs.forEach((btn, idx) => {
      btn.tabIndex = btn.getAttribute('aria-selected') === 'true' ? 0 : -1;
      btn.addEventListener('click', () => activateTab(btn));
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const dir = e.key === 'ArrowRight' ? 1 : -1;
          const next = els.panelTabs[(idx + dir + els.panelTabs.length) % els.panelTabs.length];
          activateTab(next);
          next.focus();
        }
      });
    });

    // Astronomical Event Presets
    if (els.presetGrid && Array.isArray(astro.ASTRONOMICAL_PRESETS)) {
      const frag = document.createDocumentFragment();
      astro.ASTRONOMICAL_PRESETS.forEach((preset) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'preset-chip';
        btn.textContent = preset.label;
        btn.title = preset.note;
        btn.addEventListener('click', () => {
          stopTimelapse();
          stopLiveMode();
          state.month = preset.month;
          state.day = preset.day;
          state.hourDecimal = preset.hourDecimal;
          if (state.hemisphere !== preset.hemisphere) {
            setHemisphere(preset.hemisphere);
          }
          syncTargetAngle(true);
          showToast(preset.note);
        });
        frag.appendChild(btn);
      });
      els.presetGrid.appendChild(frag);
    }

    // Quiz Controller
    const quizEngine = quizMod ? quizMod.createQuizEngine() : null;

    function updateQuizStatsUI() {
      if (!quizEngine) {
        return;
      }
      const stats = quizEngine.getStats();
      els.quizScoreReadout.textContent = `คะแนน: ${stats.score} / ${stats.answered}`;
      els.quizStreakReadout.textContent = `ต่อเนื่อง: ${stats.streak}`;
    }

    function applyQuestionSetup(q) {
      if (!q || !q.setup) {
        return;
      }
      stopTimelapse();
      stopLiveMode();
      state.year = q.setup.year;
      state.month = q.setup.month;
      state.day = q.setup.day;
      state.hourDecimal = q.setup.hourDecimal;
      if (state.hemisphere !== q.setup.hemisphere) {
        setHemisphere(q.setup.hemisphere);
      }
      syncTargetAngle(true);
    }

    function showQuizFeedback(isCorrect, text) {
      els.quizFeedback.hidden = false;
      els.quizFeedback.className = `quiz-feedback ${isCorrect ? 'is-correct' : 'is-wrong'}`;
      els.quizFeedback.textContent = `${isCorrect ? 'ถูกต้อง! ' : 'ยังไม่ตรง — '}${text}`;
    }

    function renderQuizQuestion(shouldApplySetup) {
      if (!quizEngine) {
        return;
      }
      const q = quizEngine.getCurrentQuestion();
      if (shouldApplySetup) {
        applyQuestionSetup(q);
      }

      els.quizTitle.textContent = q.title;
      els.quizPrompt.textContent = q.prompt;
      els.quizHint.textContent = q.hint ? `คำใบ้: ${q.hint}` : '';
      els.quizFeedback.hidden = true;
      els.quizFeedback.textContent = '';
      els.quizChoices.innerHTML = '';

      if (q.type === 'rotate') {
        els.quizCheckRotateBtn.hidden = false;
        els.quizCheckRotateBtn.disabled = false;
      } else {
        els.quizCheckRotateBtn.hidden = true;
        const frag = document.createDocumentFragment();
        q.choices.forEach((choiceText, choiceIdx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn quiz-choice-btn';
          btn.textContent = choiceText;
          btn.addEventListener('click', () => {
            const res = quizEngine.checkChoiceAnswer(choiceIdx);
            const allBtns = Array.from(els.quizChoices.querySelectorAll('.quiz-choice-btn'));
            allBtns.forEach((b, i) => {
              b.disabled = true;
              if (i === res.correctIndex) {
                b.classList.add('is-correct');
              } else if (i === choiceIdx && !res.correct) {
                b.classList.add('is-wrong');
              }
            });
            showQuizFeedback(res.correct, res.explanation);
            updateQuizStatsUI();
          });
          frag.appendChild(btn);
        });
        els.quizChoices.appendChild(frag);
      }

      updateQuizStatsUI();
    }

    if (quizEngine) {
      els.quizCheckRotateBtn.addEventListener('click', () => {
        const res = quizEngine.checkRotateAnswer(state);
        showQuizFeedback(res.correct, res.explanation);
        updateQuizStatsUI();
      });

      els.quizNextBtn.addEventListener('click', () => {
        quizEngine.nextQuestion();
        renderQuizQuestion(true);
      });

      els.quizResetBtn.addEventListener('click', () => {
        quizEngine.reset();
        renderQuizQuestion(true);
      });

      renderQuizQuestion(false);
    }

    // Viewport Controller (Drag-to-Rotate, Zoom, Pan, Keyboard)
    const viewportCtrl = viewportMod.createViewportController({
      viewportEl: els.viewport,
      cameraEl: els.camera,
      starDiscEl: els.starDiscLayer,
      onRotateStart: () => {
        stopTimelapse();
        stopLiveMode();
      },
      onRotateDelta: (deltaAngle) => {
        state.displayAngle += deltaAngle;
        const deltaHours = astro.deltaHoursFromDeltaAngle(state.hemisphere, deltaAngle);
        state.hourDecimal = astro.normalizeHours24(state.hourDecimal + deltaHours);
        renderUI(false);
      },
      onRotateEnd: () => {
        const exactHour = astro.hourFromAngle(
          state.hemisphere,
          getCurrentDayOfYear(),
          state.displayAngle
        );
        state.hourDecimal = exactHour;
        renderUI(false);
      },
      onZoomChange: (zoom) => {
        els.zoomReadout.textContent = `${Math.round(zoom * 100)}%`;
      },
      onModeChange: (mode) => {
        els.modeRotateBtn.setAttribute('aria-pressed', String(mode === 'rotate'));
        els.modePanBtn.setAttribute('aria-pressed', String(mode === 'pan'));
      }
    });

    // Core Controls Listeners
    els.hemiNorthBtn.addEventListener('click', () => setHemisphere('north'));
    els.hemiSouthBtn.addEventListener('click', () => setHemisphere('south'));

    els.dateInput.addEventListener('change', () => {
      if (!els.dateInput.value) {
        return;
      }
      const parts = els.dateInput.value.split('-').map(Number);
      if (parts.length !== 3 || parts.some(Number.isNaN)) {
        return;
      }
      stopTimelapse();
      stopLiveMode();
      state.year = parts[0];
      state.month = parts[1];
      state.day = parts[2];
      syncTargetAngle(true);
    });

    els.timeInput.addEventListener('change', () => {
      if (!els.timeInput.value) {
        return;
      }
      const parts = els.timeInput.value.split(':').map(Number);
      if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
        return;
      }
      stopTimelapse();
      stopLiveMode();
      state.hourDecimal = astro.normalizeHours24(parts[0] + parts[1] / 60);
      syncTargetAngle(true);
    });

    els.timeSlider.addEventListener('input', () => {
      stopTimelapse();
      stopLiveMode();
      const minutes = Number(els.timeSlider.value);
      state.hourDecimal = astro.normalizeHours24(minutes / 60);
      const targetAngle = astro.angleFromDateTime(
        state.hemisphere,
        getCurrentDayOfYear(),
        state.hourDecimal
      );
      state.displayAngle += astro.shortestAngleDelta(state.displayAngle, targetAngle);
      renderUI(false);
    });

    els.nowBtn.addEventListener('click', () => {
      stopTimelapse();
      stopLiveMode();
      applyCurrentSystemTime(true);
    });

    if (els.liveModeBtn) {
      els.liveModeBtn.addEventListener('click', () => {
        if (state.isLive) {
          stopLiveMode();
          showToast('หยุดโหมดตามเวลาจริงแล้ว');
        } else {
          startLiveMode();
        }
      });
    }

    if (els.shortcutDuskBtn) {
      els.shortcutDuskBtn.addEventListener('click', () => {
        stopTimelapse();
        stopLiveMode();
        const solar = astro.getSolarEvents(getCurrentDayOfYear());
        state.hourDecimal = solar.astronomicalDusk;
        syncTargetAngle(true);
      });
    }

    if (els.shortcutMidnightBtn) {
      els.shortcutMidnightBtn.addEventListener('click', () => {
        stopTimelapse();
        stopLiveMode();
        state.hourDecimal = 0;
        syncTargetAngle(true);
      });
    }

    if (els.shortcutDawnBtn) {
      els.shortcutDawnBtn.addEventListener('click', () => {
        stopTimelapse();
        stopLiveMode();
        const solar = astro.getSolarEvents(getCurrentDayOfYear());
        state.hourDecimal = solar.astronomicalDawn;
        syncTargetAngle(true);
      });
    }

    els.playPauseBtn.addEventListener('click', () => {
      if (state.isPlaying) {
        stopTimelapse();
      } else {
        startTimelapse();
      }
    });

    els.speedPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        const speed = Number(pill.dataset.speed);
        if (!Number.isFinite(speed) || speed <= 0) {
          return;
        }
        state.speedHoursPerSec = speed;
        els.speedPills.forEach((btn) => {
          btn.setAttribute('aria-pressed', String(btn === pill));
        });
      });
    });

    // Constellation Search & Filters
    if (els.constellationSearch) {
      els.constellationSearch.addEventListener('input', () => {
        state.constellationQuery = els.constellationSearch.value;
        renderConstellations(true);
      });
    }

    els.constellationFilterPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        state.constellationFilter = pill.dataset.filter || 'all';
        els.constellationFilterPills.forEach((btn) => {
          btn.setAttribute('aria-pressed', String(btn === pill));
        });
        renderConstellations(true);
      });
    });

    // Field Tools: Night Vision, Dimmer, Fullscreen, Wake Lock, Share
    els.nightVisionBtn.addEventListener('click', () => applyNightVision(!state.nightVision));
    if (els.fieldNightVisionBtn) {
      els.fieldNightVisionBtn.addEventListener('click', () => applyNightVision(!state.nightVision));
    }

    if (els.dimmerSlider) {
      els.dimmerSlider.addEventListener('input', () => {
        applyDimmer(Number(els.dimmerSlider.value));
      });
    }

    function syncFullscreenButtons() {
      const isFs = Boolean(document.fullscreenElement);
      if (els.fullscreenBtn) {
        els.fullscreenBtn.setAttribute('aria-pressed', String(isFs));
      }
      if (els.fieldFullscreenBtn) {
        els.fieldFullscreenBtn.setAttribute('aria-pressed', String(isFs));
        els.fieldFullscreenBtn.textContent = isFs ? 'ออกจากเต็มจอ' : 'เปิดเต็มจอ';
      }
    }

    function toggleFullscreen() {
      if (!document.fullscreenEnabled) {
        showToast('เบราว์เซอร์นี้ไม่รองรับโหมดเต็มจอ');
        return;
      }
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else {
        document.documentElement.requestFullscreen().catch(() => {
          showToast('ไม่สามารถเปิดโหมดเต็มจอได้');
        });
      }
    }

    if (els.fullscreenBtn) {
      els.fullscreenBtn.addEventListener('click', toggleFullscreen);
    }
    if (els.fieldFullscreenBtn) {
      els.fieldFullscreenBtn.addEventListener('click', toggleFullscreen);
    }
    document.addEventListener('fullscreenchange', syncFullscreenButtons);

    // Wake Lock
    let wakeLockSentinel = null;
    let wakeLockDesired = false;

    function updateWakeLockUI(active, noteText) {
      if (els.wakeLockBtn) {
        els.wakeLockBtn.setAttribute('aria-pressed', String(active));
        els.wakeLockBtn.textContent = active ? 'เปิดอยู่' : 'ปิดอยู่';
      }
      if (noteText && els.wakeLockNote) {
        els.wakeLockNote.textContent = noteText;
      }
    }

    async function requestWakeLock() {
      if (!('wakeLock' in navigator)) {
        updateWakeLockUI(false, 'เบราว์เซอร์นี้ไม่รองรับ Wake Lock');
        showToast('อุปกรณ์นี้ไม่รองรับการล็อกหน้าจอไม่ให้ดับ');
        return;
      }
      try {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        wakeLockSentinel.addEventListener('release', () => {
          if (!wakeLockDesired) {
            updateWakeLockUI(false, 'เปิดค้างหน้าจอไว้ระหว่างดูดาว');
          }
        });
        updateWakeLockUI(true, 'กำลังป้องกันหน้าจอดับอัตโนมัติ');
      } catch (_) {
        wakeLockDesired = false;
        updateWakeLockUI(false, 'ไม่สามารถเปิด Wake Lock ได้ในขณะนี้');
      }
    }

    if (els.wakeLockBtn) {
      els.wakeLockBtn.addEventListener('click', async () => {
        if (wakeLockDesired) {
          wakeLockDesired = false;
          if (wakeLockSentinel) {
            await wakeLockSentinel.release().catch(() => {});
            wakeLockSentinel = null;
          }
          updateWakeLockUI(false, 'เปิดค้างหน้าจอไว้ระหว่างดูดาว');
        } else {
          wakeLockDesired = true;
          await requestWakeLock();
        }
      });

      document.addEventListener('visibilitychange', () => {
        if (wakeLockDesired && document.visibilityState === 'visible') {
          requestWakeLock();
        }
      });
    }

    // Shareable URL
    if (els.shareLinkBtn) {
      els.shareLinkBtn.addEventListener('click', async () => {
        const query = astro.serializeSkyParams(state);
        const shareUrl = `${window.location.origin}${window.location.pathname}${query}`;
        try {
          window.history.replaceState(null, '', query);
        } catch (_) {
          // Ignore replaceState issues on file://
        }
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          try {
            await navigator.clipboard.writeText(shareUrl);
            showToast('คัดลอกลิงก์วัน-เวลาท้องฟ้านี้แล้ว');
            return;
          } catch (_) {
            // Fall through to prompt fallback
          }
        }
        window.prompt('คัดลอกลิงก์ด้านล่างเพื่อแชร์:', shareUrl);
      });
    }

    // Viewport Toolbar Buttons
    els.modeRotateBtn.addEventListener('click', () => viewportCtrl.setInteractionMode('rotate'));
    els.modePanBtn.addEventListener('click', () => viewportCtrl.setInteractionMode('pan'));
    els.zoomInBtn.addEventListener('click', () => viewportCtrl.zoomIn());
    els.zoomOutBtn.addEventListener('click', () => viewportCtrl.zoomOut());
    els.resetViewBtn.addEventListener('click', () => viewportCtrl.resetView());
    els.gridToggleBtn.addEventListener('click', () => applyGridVisibility(!state.showGrid));

    // Guide Modal
    els.openGuideBtn.addEventListener('click', () => {
      els.guideDialog.showModal();
    });

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutsideDialog = (e, dialog) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      els.guideDialog.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutsideDialog(e, els.guideDialog);
      });
      els.guideDialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutsideDialog(e, els.guideDialog)) {
          els.guideDialog.close();
        }
        pressedOutside = false;
      });
    }

    // PWA Service Worker & Install Prompt
    let deferredInstallPrompt = null;
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.protocol === 'http:')) {
      navigator.serviceWorker
        .register('./sw.js')
        .then(() => {
          if (els.pwaStatusText) {
            els.pwaStatusText.textContent = 'พร้อมใช้งานแบบออฟไลน์แล้ว (แคชแผนที่ดาวเรียบร้อย)';
          }
        })
        .catch(() => {
          if (els.pwaStatusText) {
            els.pwaStatusText.textContent = 'ไม่สามารถลงทะเบียนโหมดออฟไลน์ได้';
          }
        });
    } else if (els.pwaStatusText) {
      els.pwaStatusText.textContent = 'เปิดผ่าน HTTPS หรือ GitHub Pages เพื่อเปิดใช้โหมดออฟไลน์และติดตั้งเป็นแอป';
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (els.installAppBtn) {
        els.installAppBtn.hidden = false;
      }
    });

    if (els.installAppBtn) {
      els.installAppBtn.addEventListener('click', async () => {
        if (!deferredInstallPrompt) {
          return;
        }
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice.catch(() => null);
        if (choice && choice.outcome === 'accepted') {
          els.installAppBtn.hidden = true;
          showToast('ติดตั้งแอปแผนที่ดาวเรียบร้อย');
        }
        deferredInstallPrompt = null;
      });
    }

    // Initial Sync (apply URL hemisphere if overridden)
    const initialAsset = ASSETS[state.hemisphere];
    els.root.dataset.hemisphere = state.hemisphere;
    els.starDiscImg.src = initialAsset.disc;
    els.starDiscImg.alt = initialAsset.discAlt;
    els.coordinateGridImg.src = initialAsset.scale;
    els.horizonMaskImg.src = initialAsset.mask;
    els.hemisphereTip.textContent = initialAsset.tip;
    els.hemiNorthBtn.setAttribute('aria-pressed', String(state.hemisphere === 'north'));
    els.hemiSouthBtn.setAttribute('aria-pressed', String(state.hemisphere === 'south'));

    applyNightVision(state.nightVision);
    applyGridVisibility(state.showGrid);
    applyDimmer(state.dimmer);
    syncFullscreenButtons();
    syncTargetAngle(false);
    syncStageLoadingState(scheduleSecondaryPreload);
  }

  document.addEventListener('DOMContentLoaded', init);
})();

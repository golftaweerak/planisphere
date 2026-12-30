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
      disc: './assets/star-map-2.webp?v=4',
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
  const LONGITUDE_COMP_KEY = 'planisphere-longitude-comp';
  const OBSERVER_LON_KEY = 'planisphere-observer-lon';
  const OBSERVER_LOC_KEY = 'planisphere-observer-loc';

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
    const mathRender = window.PlanisphereMath || null;
    const skyPreviewMod = window.PlanisphereSkyPreview || null;

    if (!astro || !viewportMod) {
      return;
    }

    const SPEED_STEPS = [0.25, 1, 2, 4];
    const TAB_ID_TO_SLUG = {
      tabControl: 'control',
      tabConstellations: 'constellations',
      tabQuiz: 'quiz',
      tabField: 'field'
    };
    const TAB_SLUG_TO_ID = {
      control: 'tabControl',
      constellations: 'tabConstellations',
      quiz: 'tabQuiz',
      field: 'tabField'
    };

    const now = new Date();
    const urlOverrides = astro.parseSkyParams(window.location.search);

    const savedLonRaw = Number(readStorage(OBSERVER_LON_KEY, String(astro.THAILAND_LON)));
    const savedLocRaw = readStorage(OBSERVER_LOC_KEY, 'กรุงเทพมหานคร');
    const savedLocResolved = astro.findObserverLocation(savedLocRaw);
    const initialLocName = savedLocResolved ? savedLocResolved.name : savedLocRaw === 'bangkok' ? 'กรุงเทพมหานคร' : savedLocRaw;
    const initialLonDeg =
      Number.isFinite(savedLonRaw) && savedLonRaw >= -180 && savedLonRaw <= 180
        ? savedLonRaw
        : savedLocResolved
          ? savedLocResolved.lonDeg
          : astro.THAILAND_LON;
    const initialLatDeg = savedLocResolved ? savedLocResolved.latDeg : astro.THAILAND_LAT;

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
      timeDir: 1,
      useLongitudeCompensation: readStorage(LONGITUDE_COMP_KEY, 'true') === 'true',
      observerLocationName: initialLocName === 'custom' ? 'กำหนดเอง' : initialLocName,
      observerLatDeg: initialLatDeg,
      observerLonDeg: initialLonDeg,
      tzOffsetHours: astro.THAILAND_TZ,
      nightVision:
        urlOverrides.nightVision !== undefined
          ? urlOverrides.nightVision
          : readStorage(NIGHT_VISION_KEY, 'false') === 'true',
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
      workspace: document.getElementById('workspace'),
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
      solarSummaryHint: document.getElementById('solarSummaryHint'),
      timelapseSummaryHint: document.getElementById('timelapseSummaryHint'),
      calibrationSummaryHint: document.getElementById('calibrationSummaryHint'),
      shortcutDuskBtn: document.getElementById('shortcutDuskBtn'),
      shortcutMidnightBtn: document.getElementById('shortcutMidnightBtn'),
      shortcutDawnBtn: document.getElementById('shortcutDawnBtn'),
      timeSlider: document.getElementById('timeSlider'),
      sliderTimeBadge: document.getElementById('sliderTimeBadge'),
      longitudeCompToggle: document.getElementById('longitudeCompToggle'),
      observerLocationInput: document.getElementById('observerLocationInput'),
      thaiProvincesList: document.getElementById('thaiProvincesList'),
      observerLonInput: document.getElementById('observerLonInput'),
      longitudeCompReadout: document.getElementById('longitudeCompReadout'),
      liveModeBtn: document.getElementById('liveModeBtn'),
      nowBtn: document.getElementById('nowBtn'),
      playPauseBtn: document.getElementById('playPauseBtn'),
      playPauseLabel: document.getElementById('playPauseLabel'),
      playIcon: document.getElementById('playIcon'),
      playIconPath: document.getElementById('playIconPath'),
      speedPills: Array.from(document.querySelectorAll('.speed-pill')),
      stageRewindBtn: document.getElementById('stageRewindBtn'),
      stagePlayPauseBtn: document.getElementById('stagePlayPauseBtn'),
      stagePlayIconPath: document.getElementById('stagePlayIconPath'),
      stageForwardBtn: document.getElementById('stageForwardBtn'),
      stageRatePill: document.getElementById('stageRatePill'),
      stageExitFsBtn: document.getElementById('stageExitFsBtn'),
      presetGrid: document.getElementById('presetGrid'),
      dayOfYearReadout: document.getElementById('dayOfYearReadout'),
      angleMetricReadout: document.getElementById('angleMetricReadout'),
      lstMetricReadout: document.getElementById('lstMetricReadout'),
      nightVisionBtn: document.getElementById('nightVisionBtn'),
      fieldNightVisionBtn: document.getElementById('fieldNightVisionBtn'),
      fullscreenBtn: document.getElementById('fullscreenBtn'),
      fieldFullscreenBtn: document.getElementById('fieldFullscreenBtn'),
      shareLinkBtn: document.getElementById('shareLinkBtn'),
      togglePanelBtn: document.getElementById('togglePanelBtn'),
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
      quizProgressReadout: document.getElementById('quizProgressReadout'),
      quizScoreReadout: document.getElementById('quizScoreReadout'),
      quizStreakReadout: document.getElementById('quizStreakReadout'),
      quizResetBtn: document.getElementById('quizResetBtn'),
      quizTitle: document.getElementById('quizTitle'),
      quizPrompt: document.getElementById('quizPrompt'),
      quizContextNote: document.getElementById('quizContextNote'),
      quizHintDetails: document.getElementById('quizHintDetails'),
      quizHint: document.getElementById('quizHint'),
      quizChoices: document.getElementById('quizChoices'),
      quizFeedback: document.getElementById('quizFeedback'),
      quizPrevBtn: document.getElementById('quizPrevBtn'),
      quizApplySetupBtn: document.getElementById('quizApplySetupBtn'),
      quizCheckRotateBtn: document.getElementById('quizCheckRotateBtn'),
      quizNextBtn: document.getElementById('quizNextBtn'),
      dimmerSlider: document.getElementById('dimmerSlider'),
      dimmerBadge: document.getElementById('dimmerBadge'),
      wakeLockBtn: document.getElementById('wakeLockBtn'),
      wakeLockNote: document.getElementById('wakeLockNote'),
      pwaStatusText: document.getElementById('pwaStatusText'),
      pwaInstallGuide: document.getElementById('pwaInstallGuide'),
      installAppBtn: document.getElementById('installAppBtn'),
      appToast: document.getElementById('appToast'),
      appToastTitle: document.getElementById('appToastTitle'),
      appToastSub: document.getElementById('appToastSub')
    };

    let toastTimer = null;
    function showToast(title, subtitle) {
      if (!els.appToast || !els.appToastTitle) {
        return;
      }
      els.appToastTitle.textContent = title;
      if (els.appToastSub) {
        if (subtitle) {
          els.appToastSub.textContent = subtitle;
          els.appToastSub.hidden = false;
        } else {
          els.appToastSub.textContent = '';
          els.appToastSub.hidden = true;
        }
      }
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

    const preloadedHemiImages = [];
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
          preloadedHemiImages.push(img);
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
    function readPreferredColorMode() {
      try {
        const urlTheme = new URLSearchParams(window.location.search).get('theme');
        if (urlTheme === 'light' || urlTheme === 'dark') {
          return urlTheme;
        }
        for (const key of ['theme', 'gg_color_mode', 'color-theme']) {
          const val = window.localStorage.getItem(key);
          if (val === 'light' || val === 'dark') {
            return val;
          }
        }
      } catch (_) {
        // Ignore storage errors
      }
      return els.root.dataset.colorMode === 'light' ? 'light' : 'dark';
    }

    function applyColorModeAttributes(mode) {
      const next = mode === 'light' ? 'light' : 'dark';
      els.root.dataset.colorMode = next;
      els.root.classList.toggle('dark', next === 'dark');
      if (document.body) {
        document.body.classList.toggle('dark', next === 'dark');
      }
    }

    function applyNightVision(enabled) {
      els.root.classList.add('gg-theme-switching');
      try {
        state.nightVision = Boolean(enabled);
        if (state.nightVision) {
          els.root.dataset.theme = 'night-vision';
        } else {
          delete els.root.dataset.theme;
          applyColorModeAttributes(readPreferredColorMode());
        }
        els.nightVisionBtn.setAttribute('aria-pressed', String(state.nightVision));
        if (els.fieldNightVisionBtn) {
          els.fieldNightVisionBtn.setAttribute('aria-pressed', String(state.nightVision));
          els.fieldNightVisionBtn.textContent = state.nightVision ? 'เปิดอยู่' : 'ปิดอยู่';
        }
        writeStorage(NIGHT_VISION_KEY, state.nightVision);
        if (typeof renderSkyPreviewIfOpen === 'function') renderSkyPreviewIfOpen();
      } finally {
        void els.root.offsetHeight;
        requestAnimationFrame(() => requestAnimationFrame(() => els.root.classList.remove('gg-theme-switching')));
      }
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
      if (els.dimmerSlider) {
        syncRangeVisuals(els.dimmerSlider, clamped, 20, 100, `${clamped}%`);
      }
      if (els.dimmerBadge) {
        els.dimmerBadge.textContent = `${clamped}%`;
      }
      writeStorage(DIMMER_KEY, clamped);
    }

    // Constellation List Rendering (DOM nodes created once and updated in-place)
    const constellationCardMap = new Map();
    let constellationEmptyEl = null;
    let lastConstellationRenderTs = 0;
    let constellationTimer = null;

    function ensureConstellationCards() {
      if (!constellationsMod || !els.constellationList || constellationCardMap.size > 0) {
        return;
      }
      const fragment = document.createDocumentFragment();
      constellationsMod.CONSTELLATIONS.forEach((item) => {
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
        badge.className = 'vis-badge';
        top.append(titleWrap, badge);

        const meta = document.createElement('p');
        meta.className = 'constellation-meta';
        meta.textContent = `ดาวเด่น: ${item.brightStar} — ${item.highlight}`;

        const times = document.createElement('div');
        times.className = 'constellation-times';

        const actionBtn = document.createElement('button');
        actionBtn.type = 'button';
        actionBtn.className = 'btn btn-compact';
        actionBtn.textContent = 'หมุนไปดูชัดสุด';
        actionBtn.addEventListener('click', () => {
          stopTimelapse();
          stopLiveMode();
          const doy = getCurrentDayOfYear();
          const best = constellationsMod.getBestNighttimeHour(
            item,
            doy,
            astro.getSolarEvents(doy, state.observerLatDeg, state.observerLonDeg, state.tzOffsetHours)
          );
          state.hourDecimal = best.hourDecimal;
          if (state.hemisphere !== item.hemisphere) {
            setHemisphere(item.hemisphere, { deferSync: true });
          }
          syncTargetAngle(true);
          showToast(`${item.nameTh} • ${astro.formatThaiTimeLabel(best.hourDecimal)}`, best.note);
        });

        card.append(top, meta, times, actionBtn);
        fragment.appendChild(card);
        constellationCardMap.set(item.id, { item, card, badge, times });
      });

      constellationEmptyEl = document.createElement('p');
      constellationEmptyEl.className = 'constellation-empty';
      constellationEmptyEl.textContent = 'ไม่พบกลุ่มดาวที่ตรงกับเงื่อนไขการค้นหา';
      constellationEmptyEl.hidden = true;
      fragment.appendChild(constellationEmptyEl);

      els.constellationList.appendChild(fragment);
    }

    function renderConstellations(forceImmediate) {
      if (!constellationsMod || !els.constellationList) {
        return;
      }
      if (state.activeTabId !== 'tabConstellations') {
        return;
      }

      const nowTs = performance.now();
      if (!forceImmediate && nowTs - lastConstellationRenderTs < 220) {
        if (!constellationTimer) {
          constellationTimer = window.setTimeout(() => {
            constellationTimer = null;
            if (state.activeTabId === 'tabConstellations') {
              renderConstellations(true);
            }
          }, 220);
        }
        return;
      }
      lastConstellationRenderTs = nowTs;
      ensureConstellationCards();

      const dayOfYear = getCurrentDayOfYear();
      const solarEvents = astro.getSolarEvents(
        dayOfYear,
        state.observerLatDeg,
        state.observerLonDeg,
        state.tzOffsetHours
      );
      const isDaylight = state.hourDecimal >= solarEvents.sunrise && state.hourDecimal <= solarEvents.sunset;
      const query = state.constellationQuery.trim().toLowerCase();
      let visibleCount = 0;

      constellationCardMap.forEach(({ item, card, badge, times }) => {
        const status = constellationsMod.getConstellationStatus(
          item,
          dayOfYear,
          state.hourDecimal,
          state.observerLatDeg,
          state.observerLonDeg,
          state.tzOffsetHours,
          state.useLongitudeCompensation
        );
        const matchesFilter =
          (state.constellationFilter !== 'visible' || status.isVisibleNow) &&
          (state.constellationFilter !== 'north' || item.hemisphere === 'north') &&
          (state.constellationFilter !== 'south' || item.hemisphere === 'south');
        const matchesQuery =
          !query ||
          item.nameTh.toLowerCase().includes(query) ||
          item.nameEn.toLowerCase().includes(query) ||
          item.brightStar.toLowerCase().includes(query);

        const show = matchesFilter && matchesQuery;
        card.hidden = !show;
        if (!show) {
          return;
        }
        visibleCount += 1;

        if (!status.isVisibleNow) {
          badge.className = 'vis-badge is-below';
          badge.textContent = status.directionLabel;
        } else if (isDaylight) {
          badge.className = 'vis-badge is-daylight';
          badge.textContent = 'เหนือขอบฟ้า (กลางวัน)';
        } else {
          badge.className = 'vis-badge is-visible';
          badge.textContent = status.directionLabel;
        }

        if (status.neverRises) {
          times.textContent = 'ไม่ปรากฏเหนือขอบฟ้าที่ละติจูดนี้';
        } else if (status.circumpolar) {
          times.textContent = `เห็นได้ตลอดคืน • ขึ้นสูงสุด ${astro.formatTimeHHMM(status.culminationHour)} น.`;
        } else {
          times.textContent = `ขึ้น ${astro.formatTimeHHMM(status.riseHour)} • สูงสุด ${astro.formatTimeHHMM(status.culminationHour)} • ตก ${astro.formatTimeHHMM(status.setHour)}`;
        }
      });

      if (constellationEmptyEl) {
        constellationEmptyEl.hidden = visibleCount > 0;
      }
    }

    function getEffectiveDiscHour(hour = state.hourDecimal) {
      return astro.getLocalMeanTime(
        hour,
        state.observerLonDeg,
        state.tzOffsetHours,
        state.useLongitudeCompensation
      );
    }

    function renderUI(animateDisc) {
      const dayOfYear = getCurrentDayOfYear();
      const normalizedAngle = astro.normalizeAngle360(state.displayAngle);
      const timeLabel = astro.formatThaiTimeLabel(state.hourDecimal);
      const timeHHMM = astro.formatTimeHHMM(state.hourDecimal);
      const isoDate = astro.formatISODate(state.year, state.month, state.day);
      const thaiDateFull = astro.formatThaiDateLabel(state.year, state.month, state.day);
      const thaiDateShort = astro.formatThaiDateShortLabel(state.year, state.month, state.day);
      const sliderMinutes = Math.min(1439, Math.round(astro.normalizeHours24(state.hourDecimal) * 60) % 1440);
      const asset = ASSETS[state.hemisphere];
      const solar = astro.getSolarEvents(
        dayOfYear,
        state.observerLatDeg,
        state.observerLonDeg,
        state.tzOffsetHours
      );
      const lonInfo = astro.getLongitudeOffsetInfo(state.observerLonDeg, state.tzOffsetHours);
      const discHour = getEffectiveDiscHour(state.hourDecimal);
      const lst = astro.getSiderealTimeForObserver({
        year: state.year,
        month: state.month,
        day: state.day,
        hourDecimal: state.hourDecimal,
        observerLonDeg: state.observerLonDeg,
        tzOffsetHours: state.tzOffsetHours,
        useLongitudeCompensation: state.useLongitudeCompensation
      });

      if (animateDisc) {
        els.starDiscLayer.classList.add('is-animating');
      } else {
        els.starDiscLayer.classList.remove('is-animating');
      }
      els.starDiscLayer.style.transform = `rotate(${state.displayAngle.toFixed(3)}deg)`;

      els.statusHemisphere.textContent = asset.label;
      els.statusDateTime.textContent = `${thaiDateShort} • ${timeLabel}`;
      els.statusAngle.textContent = `${normalizedAngle.toFixed(1)}°`;

      if (document.activeElement !== els.dateInput && els.dateInput.value !== isoDate) {
        els.dateInput.value = isoDate;
      }
      if (document.activeElement !== els.timeInput && els.timeInput.value !== timeHHMM) {
        els.timeInput.value = timeHHMM;
      }

      els.thaiDateReadout.textContent = thaiDateFull;
      els.sliderTimeBadge.textContent = timeLabel;
      syncRangeVisuals(els.timeSlider, sliderMinutes, 0, 1439, timeLabel);

      if (els.longitudeCompToggle) {
        els.longitudeCompToggle.checked = state.useLongitudeCompensation;
      }
      if (
        els.observerLocationInput &&
        document.activeElement !== els.observerLocationInput &&
        els.observerLocationInput.value !== state.observerLocationName
      ) {
        els.observerLocationInput.value = state.observerLocationName;
      }
      if (
        els.observerLonInput &&
        document.activeElement !== els.observerLonInput &&
        Math.abs(Number(els.observerLonInput.value) - state.observerLonDeg) > 1e-6
      ) {
        els.observerLonInput.value = String(state.observerLonDeg);
      }
      if (els.longitudeCompReadout) {
        const offsetText = astro.formatOffsetMinutes(lonInfo.offsetMinutes);
        const meridianText = astro.formatLongitudeLabel(lonInfo.standardMeridianDeg);
        if (state.useLongitudeCompensation) {
          els.longitudeCompReadout.textContent = `เวลาขอบจาน (LMT): ${astro.formatThaiTimeLabel(discHour)} (${offsetText} จาก ${meridianText})`;
        } else {
          els.longitudeCompReadout.textContent = `หมุนตรงเวลานาฬิกา ${timeLabel} (ไม่ชดเชย ${offsetText})`;
        }
      }

      const sunriseText = astro.formatTimeHHMM(solar.sunrise);
      const sunsetText = astro.formatTimeHHMM(solar.sunset);
      if (els.solarSunriseReadout) {
        els.solarSunriseReadout.textContent = `${sunriseText} น.`;
        els.solarSunsetReadout.textContent = `${sunsetText} น.`;
        els.solarDuskReadout.textContent = `${astro.formatTimeHHMM(solar.astronomicalDusk)} น.`;
      }
      if (els.solarSummaryHint) {
        els.solarSummaryHint.textContent = `${sunriseText}–${sunsetText}`;
      }

      const doyDisplay = Number.isInteger(dayOfYear) ? String(dayOfYear) : dayOfYear.toFixed(1);
      const lstHms = astro.formatLstHms(lst);
      els.dayOfYearReadout.textContent = `${doyDisplay} / 365`;
      els.angleMetricReadout.textContent = `${normalizedAngle.toFixed(1)}°`;
      if (els.lstMetricReadout) {
        setHmsText(els.lstMetricReadout, lstHms);
      }
      if (els.calibrationSummaryHint) {
        setHmsText(els.calibrationSummaryHint, `LST ${lstHms}`);
      }

      if (state.activeTabId === 'tabConstellations') {
        renderConstellations(false);
      }
      if (state.activeTabId === 'tabQuiz') {
        updateQuizContextNote();
      }
      renderSkyPreviewIfOpen(dayOfYear, lst);
    }

    function syncTargetAngle(animateDisc) {
      const targetAngle = astro.angleFromDateTime(
        state.hemisphere,
        getCurrentDayOfYear(),
        getEffectiveDiscHour(state.hourDecimal)
      );
      if (animateDisc) {
        state.displayAngle += astro.shortestAngleDelta(state.displayAngle, targetAngle);
      } else {
        state.displayAngle = targetAngle;
      }
      renderUI(animateDisc);
    }

    function setHemisphere(nextHemisphere, options = {}) {
      if (nextHemisphere !== 'north' && nextHemisphere !== 'south') {
        return;
      }
      if (state.hemisphere === nextHemisphere) {
        return;
      }
      state.hemisphere = nextHemisphere;
      skyPreviewPanAzDeg = 0;
      const asset = ASSETS[nextHemisphere];

      els.root.dataset.hemisphere = nextHemisphere;
      els.starDiscImg.src = asset.disc;
      els.starDiscImg.alt = asset.discAlt;
      els.coordinateGridImg.src = asset.scale;
      els.horizonMaskImg.src = asset.mask;
      els.hemisphereTip.textContent = asset.tip;

      els.hemiNorthBtn.setAttribute('aria-pressed', String(nextHemisphere === 'north'));
      els.hemiNorthBtn.classList.toggle('is-active', nextHemisphere === 'north');
      els.hemiSouthBtn.setAttribute('aria-pressed', String(nextHemisphere === 'south'));
      els.hemiSouthBtn.classList.toggle('is-active', nextHemisphere === 'south');

      if (!els.starDiscImg.complete || els.starDiscImg.naturalWidth === 0) {
        const loaderTxt = els.stageLoader?.querySelector('.stage-loader-text');
        if (loaderTxt) loaderTxt.textContent = 'กำลังโหลดแผนที่ดาว...';
        els.planisphereStage.classList.add('is-loading');
        els.stageLoader.classList.remove('is-hidden');
      }

      if (!options.deferSync) {
        syncTargetAngle(false);
      }
      syncStageLoadingState();
    }

    function setHmsText(node, rawText) {
      if (!node) {
        return;
      }
      if (mathRender && typeof mathRender.setHmsRichText === 'function') {
        mathRender.setHmsRichText(node, rawText);
      } else {
        node.textContent = rawText;
      }
    }

    function getActiveSpeedLabel() {
      const activePill = els.speedPills.find((btn) => Number(btn.dataset.speed) === state.speedHoursPerSec);
      return activePill ? activePill.textContent.trim() : `${state.speedHoursPerSec} ชม./วิ`;
    }

    function updateTimelapseSummaryUI() {
      if (!els.timelapseSummaryHint) {
        return;
      }
      if (state.isPlaying) {
        els.timelapseSummaryHint.textContent =
          state.timeDir < 0
            ? `กำลังเล่นย้อนกลับ (${getActiveSpeedLabel()})`
            : `กำลังเล่น (${getActiveSpeedLabel()})`;
      } else {
        els.timelapseSummaryHint.textContent = 'หยุดอยู่';
      }
      els.timelapseSummaryHint.classList.toggle('is-active', state.isPlaying);
    }

    function syncTransportUI() {
      const iconD = state.isPlaying ? 'M6 5h4v14H6zm8 0h4v14h-4z' : 'M8 5v14l11-7z';
      if (els.playPauseBtn) {
        els.playPauseBtn.setAttribute('aria-pressed', String(state.isPlaying));
        els.playPauseBtn.setAttribute('data-tooltip', state.isPlaying ? 'หยุดแอนิเมชันเวลา' : 'เล่นแอนิเมชันเวลา');
      }
      if (els.playPauseLabel) {
        els.playPauseLabel.textContent = state.isPlaying ? 'หยุดชั่วคราว' : 'เล่นแอนิเมชัน';
      }
      if (els.playIconPath) {
        els.playIconPath.setAttribute('d', iconD);
      }
      if (els.stagePlayPauseBtn) {
        els.stagePlayPauseBtn.setAttribute('aria-pressed', String(state.isPlaying));
        els.stagePlayPauseBtn.setAttribute('data-tooltip', state.isPlaying ? 'หยุดแอนิเมชันเวลา' : 'เล่นแอนิเมชันเวลา');
      }
      if (els.stagePlayIconPath) {
        els.stagePlayIconPath.setAttribute('d', iconD);
      }
      if (els.stageRatePill) {
        const multTxt = state.speedHoursPerSec === 0.25 ? '¼×' : `${state.speedHoursPerSec}×`;
        els.stageRatePill.textContent = `${state.timeDir < 0 ? '−' : ''}${multTxt}`;
        els.stageRatePill.classList.toggle('is-fast', state.timeDir > 0 && state.speedHoursPerSec > 1);
        els.stageRatePill.classList.toggle('is-reverse', state.timeDir < 0);
      }
      els.speedPills.forEach((btn) => {
        btn.setAttribute('aria-pressed', String(Number(btn.dataset.speed) === state.speedHoursPerSec));
      });
      updateTimelapseSummaryUI();
    }

    let timelapseRafId = 0;
    let lastFrameTs = null;
    let lastDomUpdateTs = 0;
    let pausedTimelapseForHidden = false;
    let pausedLiveForHidden = false;

    function stopTimelapse() {
      pausedTimelapseForHidden = false;
      if (timelapseRafId) {
        window.cancelAnimationFrame(timelapseRafId);
        timelapseRafId = 0;
      }
      lastFrameTs = null;
      if (!state.isPlaying) {
        return;
      }
      state.isPlaying = false;
      renderUI(false);
      syncTransportUI();
    }

    function tickTimelapse(ts) {
      timelapseRafId = 0;
      if (!state.isPlaying) {
        lastFrameTs = null;
        return;
      }
      if (document.hidden) {
        pausedTimelapseForHidden = true;
        lastFrameTs = null;
        return;
      }
      if (lastFrameTs !== null) {
        const elapsedMs = ts - lastFrameTs;
        if (elapsedMs < 15.5) {
          timelapseRafId = window.requestAnimationFrame(tickTimelapse);
          return;
        }
        const dtSec = Math.min(0.1, elapsedMs / 1000);
        const deltaHours = dtSec * state.speedHoursPerSec * state.timeDir;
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
          getEffectiveDiscHour(state.hourDecimal)
        );
        state.displayAngle += astro.shortestAngleDelta(state.displayAngle, targetAngle);

        // Update star disc transform smoothly every rendered frame
        els.starDiscLayer.classList.remove('is-animating');
        els.starDiscLayer.style.transform = `rotate(${state.displayAngle.toFixed(3)}deg)`;

        // Throttle full DOM text/slider/constellation updates to ~80ms
        if (ts - lastDomUpdateTs >= 80) {
          lastDomUpdateTs = ts;
          renderUI(false);
        }
      }
      lastFrameTs = ts;
      timelapseRafId = window.requestAnimationFrame(tickTimelapse);
    }

    function startTimelapse() {
      if (state.isPlaying || timelapseRafId) {
        syncTransportUI();
        return;
      }
      stopLiveMode();
      state.isPlaying = true;
      lastFrameTs = null;
      lastDomUpdateTs = 0;
      pausedTimelapseForHidden = false;
      syncTransportUI();
      if (document.hidden) {
        pausedTimelapseForHidden = true;
        return;
      }
      timelapseRafId = window.requestAnimationFrame(tickTimelapse);
    }

    function stepTransportDirection(dir) {
      if (!state.isPlaying || state.timeDir !== dir) {
        state.timeDir = dir;
        if (!SPEED_STEPS.includes(state.speedHoursPerSec)) {
          state.speedHoursPerSec = 1;
        }
        startTimelapse();
        return;
      }
      const idx = SPEED_STEPS.indexOf(state.speedHoursPerSec);
      const nextIdx = idx < 0 ? 1 : (idx + 1) % SPEED_STEPS.length;
      state.speedHoursPerSec = SPEED_STEPS[nextIdx];
      syncTransportUI();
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
      pausedLiveForHidden = false;
      if (liveTimer) {
        window.clearInterval(liveTimer);
        liveTimer = null;
      }
      if (!state.isLive) {
        return;
      }
      state.isLive = false;
      if (els.liveModeBtn) {
        els.liveModeBtn.setAttribute('aria-pressed', 'false');
      }
    }

    function startLiveMode() {
      stopTimelapse();
      if (liveTimer) {
        window.clearInterval(liveTimer);
        liveTimer = null;
      }
      state.isLive = true;
      pausedLiveForHidden = false;
      if (els.liveModeBtn) {
        els.liveModeBtn.setAttribute('aria-pressed', 'true');
      }
      applyCurrentSystemTime(true);
      if (document.hidden) {
        pausedLiveForHidden = true;
      } else {
        liveTimer = window.setInterval(() => {
          if (state.isLive) {
            applyCurrentSystemTime(false);
          }
        }, 15000);
      }
      showToast('เปิดโหมดอัปเดตตามเวลาจริงแล้ว');
    }

    // Tabs Navigation
    let quizTabInitialized = false;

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
      } else if (tabBtn.id === 'tabQuiz' && quizEngine) {
        if (!quizTabInitialized) {
          quizTabInitialized = true;
          applyQuestionSetup(quizEngine.getCurrentQuestion());
          showToast('เริ่มแบบฝึกหัดข้อที่ 1', 'ตั้งค่าวันที่และซีกฟ้าตามโจทย์แล้ว');
        }
        updateQuizContextNote();
      }
    }

    els.panelTabs.forEach((btn, idx) => {
      btn.tabIndex = btn.getAttribute('aria-selected') === 'true' ? 0 : -1;
      btn.addEventListener('click', () => activateTab(btn));
      btn.addEventListener('keydown', (e) => {
        let nextIdx = null;
        if (e.key === 'ArrowRight') {
          nextIdx = (idx + 1) % els.panelTabs.length;
        } else if (e.key === 'ArrowLeft') {
          nextIdx = (idx - 1 + els.panelTabs.length) % els.panelTabs.length;
        } else if (e.key === 'Home') {
          nextIdx = 0;
        } else if (e.key === 'End') {
          nextIdx = els.panelTabs.length - 1;
        }
        if (nextIdx !== null) {
          e.preventDefault();
          const next = els.panelTabs[nextIdx];
          activateTab(next);
          next.focus();
        }
      });
    });

    // Astronomical Event Presets
    if (els.presetGrid && Array.isArray(astro.ASTRONOMICAL_PRESETS)) {
      const presetSummaryMeta = els.presetGrid.closest('details')?.querySelector('.summary-meta');
      if (presetSummaryMeta) {
        presetSummaryMeta.textContent = `${astro.ASTRONOMICAL_PRESETS.length} เหตุการณ์`;
      }
      const frag = document.createDocumentFragment();
      astro.ASTRONOMICAL_PRESETS.forEach((preset) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'preset-chip';
        btn.textContent = preset.label;
        btn.dataset.tooltip = preset.note;
        btn.addEventListener('click', () => {
          stopTimelapse();
          stopLiveMode();
          state.month = preset.month;
          state.day = preset.day;
          state.hourDecimal = preset.hourDecimal;
          if (state.hemisphere !== preset.hemisphere) {
            setHemisphere(preset.hemisphere, { deferSync: true });
          }
          syncTargetAngle(true);
          showToast(preset.label, preset.note);
        });
        frag.appendChild(btn);
      });
      els.presetGrid.appendChild(frag);
    }

    // Quiz Controller
    const quizEngine = quizMod ? quizMod.createQuizEngine() : null;

    function updateQuizContextNote() {
      if (!quizEngine || !els.quizContextNote) {
        return;
      }
      const q = quizEngine.getCurrentQuestion();
      const hemiLabel = state.hemisphere === 'north' ? 'ซีกฟ้าเหนือ' : 'ซีกฟ้าใต้';
      const dateText = astro.formatThaiDateShortLabel(state.year, state.month, state.day);
      const timeText = astro.formatThaiTimeLabel(state.hourDecimal);
      const mismatch =
        q &&
        q.setup &&
        (state.hemisphere !== q.setup.hemisphere ||
          state.month !== q.setup.month ||
          state.day !== q.setup.day);

      els.quizContextNote.classList.toggle('is-mismatch', Boolean(mismatch));
      els.quizContextNote.textContent = mismatch
        ? `แผนที่ดาวตอนนี้: ${hemiLabel} • ${dateText} • ${timeText} (กดปุ่มรีเซ็ตโจทย์หากต้องการตั้งค่าใหม่)`
        : `แผนที่ดาวตอนนี้: ${hemiLabel} • ${dateText} • ${timeText}`;
    }

    function updateQuizStatsUI() {
      if (!quizEngine) {
        return;
      }
      const stats = quizEngine.getStats();
      if (els.quizProgressReadout) {
        els.quizProgressReadout.textContent = `ข้อ ${stats.index + 1} / ${stats.total}`;
      }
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
        setHemisphere(q.setup.hemisphere, { deferSync: true });
      }
      syncTargetAngle(true);
    }

    function showQuizFeedback(isCorrect, text) {
      els.quizFeedback.hidden = false;
      els.quizFeedback.className = `quiz-feedback ${isCorrect ? 'is-correct' : 'is-wrong'}`;
      els.quizFeedback.textContent = `${isCorrect ? '✓ ถูกต้อง! ' : '✕ ยังไม่ตรง — '}${text}`;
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
      els.quizHint.textContent = q.hint || '';
      if (els.quizHintDetails) {
        els.quizHintDetails.open = false;
        els.quizHintDetails.hidden = !q.hint;
      }
      els.quizFeedback.hidden = true;
      els.quizFeedback.textContent = '';
      els.quizChoices.replaceChildren();

      const existingRecord = quizEngine.getAnswerRecord(q.id);

      if (q.type === 'rotate') {
        els.quizCheckRotateBtn.hidden = false;
        els.quizCheckRotateBtn.disabled = false;
        if (existingRecord) {
          showQuizFeedback(existingRecord.correct, existingRecord.explanation);
        }
      } else {
        els.quizCheckRotateBtn.hidden = true;
        const frag = document.createDocumentFragment();
        q.choices.forEach((choiceText, choiceIdx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn quiz-choice-btn';
          btn.textContent = choiceText;

          if (existingRecord) {
            btn.disabled = true;
            if (choiceIdx === existingRecord.correctIndex) {
              btn.classList.add('is-correct');
              btn.textContent = `✓ ${choiceText}`;
            } else if (choiceIdx === existingRecord.choiceIndex && !existingRecord.correct) {
              btn.classList.add('is-wrong');
              btn.textContent = `✕ ${choiceText}`;
            }
          }

          btn.addEventListener('click', () => {
            const res = quizEngine.checkChoiceAnswer(choiceIdx);
            const allBtns = Array.from(els.quizChoices.querySelectorAll('.quiz-choice-btn'));
            allBtns.forEach((b, i) => {
              b.disabled = true;
              const raw = q.choices[i];
              if (i === res.correctIndex) {
                b.classList.add('is-correct');
                b.textContent = `✓ ${raw}`;
              } else if (i === choiceIdx && !res.correct) {
                b.classList.add('is-wrong');
                b.textContent = `✕ ${raw}`;
              }
            });
            showQuizFeedback(res.correct, res.explanation);
            if (res.correct) {
              const gam = window.GGieSimGamification;
              gam?.recordMissionComplete('planisphere', q.id, { solvedBySelf: !gam.isMissionAssisted('planisphere', q.id) });
            }
            updateQuizStatsUI();
          });
          frag.appendChild(btn);
        });
        els.quizChoices.appendChild(frag);
        if (existingRecord) {
          showQuizFeedback(existingRecord.correct, existingRecord.explanation);
        }
      }

      updateQuizStatsUI();
      updateQuizContextNote();
    }

    if (quizEngine) {
      els.quizCheckRotateBtn.addEventListener('click', () => {
        const q = quizEngine.getCurrentQuestion();
        const res = quizEngine.checkRotateAnswer(state);
        showQuizFeedback(res.correct, res.explanation);
        if (res.correct && q) {
          const gam = window.GGieSimGamification;
          gam?.recordMissionComplete('planisphere', q.id, { solvedBySelf: !gam.isMissionAssisted('planisphere', q.id) });
        }
        if (els.quizApplySetupBtn) els.quizApplySetupBtn.disabled = false;
        updateQuizStatsUI();
      });

      if (els.quizPrevBtn) {
        els.quizPrevBtn.addEventListener('click', () => {
          quizEngine.prevQuestion();
          renderQuizQuestion(true);
        });
      }

      if (els.quizApplySetupBtn) {
        els.quizApplySetupBtn.addEventListener('click', () => {
          applyQuestionSetup(quizEngine.getCurrentQuestion());
          showToast('ตั้งค่าแผนที่ดาวตามโจทย์ข้อนี้แล้ว');
        });
      }

      els.quizNextBtn.addEventListener('click', () => {
        quizEngine.nextQuestion();
        renderQuizQuestion(true);
      });

      els.quizResetBtn.addEventListener('click', () => {
        window.GGieSimGamification?.clearMissionAssisted('planisphere');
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
        const discHour = astro.hourFromAngle(
          state.hemisphere,
          getCurrentDayOfYear(),
          state.displayAngle
        );
        state.hourDecimal = astro.getStandardTimeFromDiscHour(
          discHour,
          state.observerLonDeg,
          state.tzOffsetHours,
          state.useLongitudeCompensation
        );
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

    els.dateInput.addEventListener('focus', () => {
      stopTimelapse();
      stopLiveMode();
    });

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

    els.timeInput.addEventListener('focus', () => {
      stopTimelapse();
      stopLiveMode();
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
        getEffectiveDiscHour(state.hourDecimal)
      );
      state.displayAngle += astro.shortestAngleDelta(state.displayAngle, targetAngle);
      renderUI(false);
    });

    if (els.longitudeCompToggle) {
      els.longitudeCompToggle.addEventListener('change', () => {
        state.useLongitudeCompensation = Boolean(els.longitudeCompToggle.checked);
        writeStorage(LONGITUDE_COMP_KEY, state.useLongitudeCompensation);
        syncTargetAngle(true);
      });
    }

    if (els.thaiProvincesList && Array.isArray(astro.THAILAND_PROVINCES)) {
      const frag = document.createDocumentFragment();
      astro.THAILAND_PROVINCES.forEach((prov) => {
        const opt = document.createElement('option');
        opt.value = prov.name;
        opt.label = `${prov.name} (${astro.formatLongitudeLabel(prov.lonDeg)})`;
        frag.appendChild(opt);
      });
      if (astro.STANDARD_MERIDIAN_LOCATION) {
        const stdOpt = document.createElement('option');
        stdOpt.value = astro.STANDARD_MERIDIAN_LOCATION.name;
        frag.appendChild(stdOpt);
      }
      els.thaiProvincesList.innerHTML = '';
      els.thaiProvincesList.appendChild(frag);
    }

    if (els.observerLocationInput) {
      els.observerLocationInput.addEventListener('focus', () => {
        els.observerLocationInput.select();
      });

      const handleLocationInput = () => {
        const match = astro.findObserverLocation(els.observerLocationInput.value);
        if (!match) {
          return;
        }
        state.observerLocationName = match.name;
        state.observerLatDeg = match.latDeg;
        state.observerLonDeg = match.lonDeg;
        state.tzOffsetHours = match.tzHours;
        writeStorage(OBSERVER_LOC_KEY, state.observerLocationName);
        writeStorage(OBSERVER_LON_KEY, state.observerLonDeg);
        if (els.observerLonInput) {
          els.observerLonInput.value = String(state.observerLonDeg);
        }
        syncTargetAngle(true);
      };

      els.observerLocationInput.addEventListener('input', handleLocationInput);
      els.observerLocationInput.addEventListener('change', handleLocationInput);
      els.observerLocationInput.addEventListener('blur', () => {
        if (!els.observerLocationInput.value.trim()) {
          els.observerLocationInput.value = state.observerLocationName;
        }
      });
    }

    if (els.observerLonInput) {
      els.observerLonInput.addEventListener('input', () => {
        const val = Number(els.observerLonInput.value);
        if (!Number.isFinite(val) || val < -180 || val > 180) {
          return;
        }
        state.observerLonDeg = val;
        state.observerLocationName = 'กำหนดเอง';
        writeStorage(OBSERVER_LON_KEY, state.observerLonDeg);
        writeStorage(OBSERVER_LOC_KEY, state.observerLocationName);
        if (els.observerLocationInput) {
          els.observerLocationInput.value = state.observerLocationName;
        }
        syncTargetAngle(true);
      });
    }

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
        const solar = astro.getSolarEvents(
          getCurrentDayOfYear(),
          state.observerLatDeg,
          state.observerLonDeg,
          state.tzOffsetHours
        );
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
        const solar = astro.getSolarEvents(
          getCurrentDayOfYear(),
          state.observerLatDeg,
          state.observerLonDeg,
          state.tzOffsetHours
        );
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
        syncTransportUI();
      });
    });

    if (els.stagePlayPauseBtn) {
      els.stagePlayPauseBtn.addEventListener('click', () => {
        if (state.isPlaying) {
          stopTimelapse();
        } else {
          startTimelapse();
        }
      });
    }
    if (els.stageForwardBtn) {
      els.stageForwardBtn.addEventListener('click', () => stepTransportDirection(1));
    }
    if (els.stageRewindBtn) {
      els.stageRewindBtn.addEventListener('click', () => stepTransportDirection(-1));
    }
    if (els.stageRatePill) {
      els.stageRatePill.addEventListener('click', () => {
        state.timeDir = 1;
        state.speedHoursPerSec = 1;
        syncTransportUI();
      });
    }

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

    function isNativeFullscreen() {
      return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    }

    function isPseudoFullscreen() {
      return document.body.classList.contains('is-pseudo-fullscreen');
    }

    function isAnyFullscreen() {
      return isNativeFullscreen() || isPseudoFullscreen();
    }

    function syncFullscreenButtons() {
      const isFs = isAnyFullscreen();
      if (els.fullscreenBtn) {
        els.fullscreenBtn.setAttribute('aria-pressed', String(isFs));
      }
      const ggFs = document.getElementById('ggFullscreenBtn');
      if (ggFs) {
        ggFs.setAttribute('aria-pressed', String(isFs));
        ggFs.classList.toggle('is-active', isFs);
      }
      if (els.fieldFullscreenBtn) {
        els.fieldFullscreenBtn.setAttribute('aria-pressed', String(isFs));
        els.fieldFullscreenBtn.textContent = isFs ? 'ออกจากเต็มจอ' : 'เปิดเต็มจอ';
      }
      if (els.stageExitFsBtn) {
        els.stageExitFsBtn.setAttribute('aria-hidden', String(!isFs));
      }
    }

    function enterPseudoFullscreen() {
      document.body.classList.add('is-pseudo-fullscreen');
      syncFullscreenButtons();
      window.dispatchEvent(new Event('resize'));
    }

    function exitPseudoFullscreen() {
      if (!isPseudoFullscreen()) {
        return;
      }
      document.body.classList.remove('is-pseudo-fullscreen');
      syncFullscreenButtons();
      window.dispatchEvent(new Event('resize'));
    }

    function exitAnyFullscreen() {
      if (isNativeFullscreen()) {
        if (typeof document.exitFullscreen === 'function') {
          document.exitFullscreen().catch(() => {});
        } else if (typeof document.webkitExitFullscreen === 'function') {
          document.webkitExitFullscreen();
        }
      }
      exitPseudoFullscreen();
    }

    function toggleFullscreen() {
      if (isAnyFullscreen()) {
        exitAnyFullscreen();
        return;
      }
      if (document.fullscreenEnabled && typeof document.documentElement.requestFullscreen === 'function') {
        document.documentElement.requestFullscreen().catch(() => {
          enterPseudoFullscreen();
        });
      } else {
        enterPseudoFullscreen();
      }
    }

    if (els.fullscreenBtn) {
      els.fullscreenBtn.addEventListener('click', toggleFullscreen);
    }
    const ggFsBtn = document.getElementById('ggFullscreenBtn');
    if (ggFsBtn) {
      if (document.documentElement.classList.contains('gg-embed-mode')) {
        ggFsBtn.hidden = true;
      } else {
        ggFsBtn.addEventListener('click', toggleFullscreen);
      }
    }
    if (els.fieldFullscreenBtn) {
      els.fieldFullscreenBtn.addEventListener('click', toggleFullscreen);
    }
    if (els.stageExitFsBtn) {
      els.stageExitFsBtn.addEventListener('click', exitAnyFullscreen);
    }
    document.addEventListener('fullscreenchange', () => {
      syncFullscreenButtons();
      window.dispatchEvent(new Event('resize'));
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (els.guideDialog && els.guideDialog.open) {
          return;
        }
        if (isAnyFullscreen()) {
          e.preventDefault();
          exitAnyFullscreen();
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      const active = document.activeElement;
      const tag = active ? active.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (active && active.isContentEditable)) {
        return;
      }
      if (els.guideDialog && els.guideDialog.open) {
        return;
      }
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        if (state.isPlaying) {
          stopTimelapse();
        } else {
          startTimelapse();
        }
      }
    });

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
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (state.isPlaying) {
          pausedTimelapseForHidden = true;
          if (timelapseRafId) {
            window.cancelAnimationFrame(timelapseRafId);
            timelapseRafId = 0;
          }
          lastFrameTs = null;
        }
        if (state.isLive) {
          pausedLiveForHidden = true;
          if (liveTimer) {
            window.clearInterval(liveTimer);
            liveTimer = null;
          }
        }
        return;
      }

      if (pausedTimelapseForHidden && state.isPlaying && !timelapseRafId) {
        pausedTimelapseForHidden = false;
        lastFrameTs = null;
        timelapseRafId = window.requestAnimationFrame(tickTimelapse);
      } else {
        pausedTimelapseForHidden = false;
      }

      if (pausedLiveForHidden && state.isLive) {
        pausedLiveForHidden = false;
        applyCurrentSystemTime(false);
        if (!liveTimer) {
          liveTimer = window.setInterval(() => {
            if (state.isLive) {
              applyCurrentSystemTime(false);
            }
          }, 15000);
        }
      } else {
        pausedLiveForHidden = false;
      }

      if (wakeLockDesired && document.visibilityState === 'visible') {
        requestWakeLock();
      }
    });

    // Shareable URL
    if (els.shareLinkBtn) {
      els.shareLinkBtn.addEventListener('click', async () => {
        const query = astro.serializeSkyParams({
          ...state,
          activeTab: TAB_ID_TO_SLUG[state.activeTabId] || 'control'
        });
        const baseUrl = window.location.href.split(/[?#]/)[0];
        const shareUrl = `${baseUrl}${query}`;
        try {
          if (window.location.protocol !== 'file:') {
            window.history.replaceState(null, '', query);
          }
        } catch (_) {
          // Ignore replaceState issues
        }
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          try {
            await navigator.clipboard.writeText(shareUrl);
            showToast('คัดลอกลิงก์วัน-เวลาท้องฟ้านี้แล้ว');
            return;
          } catch (_) {
            // Fall through to hidden textarea fallback
          }
        }
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
          showToast('คัดลอกลิงก์วัน-เวลาท้องฟ้านี้แล้ว');
        } catch (_) {
          showToast('อัปเดตลิงก์บนแถบ URL แล้ว');
        } finally {
          ta.remove();
        }
      });
    }

    // Viewport Toolbar Buttons
    els.modeRotateBtn.addEventListener('click', () => viewportCtrl.setInteractionMode('rotate'));
    els.modePanBtn.addEventListener('click', () => viewportCtrl.setInteractionMode('pan'));
    els.zoomInBtn.addEventListener('click', () => viewportCtrl.zoomIn());
    els.zoomOutBtn.addEventListener('click', () => viewportCtrl.zoomOut());
    els.resetViewBtn.addEventListener('click', () => viewportCtrl.resetView());
    els.gridToggleBtn.addEventListener('click', () => applyGridVisibility(!state.showGrid));

    if (els.togglePanelBtn && els.workspace) {
      els.togglePanelBtn.addEventListener('click', () => {
        const collapsed = els.workspace.dataset.panelCollapsed === 'true';
        const nextCollapsed = !collapsed;
        if (nextCollapsed) {
          els.workspace.dataset.panelCollapsed = 'true';
        } else {
          delete els.workspace.dataset.panelCollapsed;
        }
        els.togglePanelBtn.setAttribute('aria-expanded', String(!nextCollapsed));
        const label = nextCollapsed ? 'แสดงแผงควบคุม' : 'ซ่อนแผงควบคุม';
        els.togglePanelBtn.setAttribute('aria-label', label);
        els.togglePanelBtn.setAttribute('data-tooltip', label);
        showToast(nextCollapsed ? 'ซ่อนแผงควบคุมแล้ว' : 'แสดงแผงควบคุมแล้ว');
        window.dispatchEvent(new Event('resize'));
      });
    }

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
    const isStandalone =
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    function updatePwaInstallGuide() {
      if (!els.pwaInstallGuide) {
        return;
      }
      if (isStandalone) {
        els.pwaInstallGuide.textContent = 'กำลังใช้งานในโหมดแอปที่ติดตั้งแล้ว';
      } else if (isIOS) {
        els.pwaInstallGuide.textContent = 'บน iPhone / iPad: เปิดใน Safari แล้วกดปุ่ม แชร์ (Share) → เพิ่มไปยังหน้าจอโฮม';
      } else if (deferredInstallPrompt) {
        els.pwaInstallGuide.textContent = 'พร้อมติดตั้งเป็นแอปบนอุปกรณ์นี้แล้ว';
      } else {
        els.pwaInstallGuide.textContent = 'บน Android / คอมพิวเตอร์: เปิดใน Chrome หรือ Edge แล้วกดเมนู ⋮ → ติดตั้งแอป (Install app)';
      }
    }

    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.protocol === 'http:')) {
      const hadController = Boolean(navigator.serviceWorker.controller);
      let reloadingForSw = false;

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController && !reloadingForSw) {
          reloadingForSw = true;
          window.location.reload();
        }
      });

      navigator.serviceWorker
        .register('./sw.js')
        .then((registration) => {
          registration.update().catch(() => {});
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

    updatePwaInstallGuide();

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (els.installAppBtn && !isStandalone) {
        els.installAppBtn.hidden = false;
      }
      updatePwaInstallGuide();
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      if (els.installAppBtn) {
        els.installAppBtn.hidden = true;
      }
      if (els.pwaInstallGuide) {
        els.pwaInstallGuide.textContent = 'ติดตั้งแอปลงอุปกรณ์เรียบร้อยแล้ว';
      }
    });

    if (els.installAppBtn) {
      els.installAppBtn.addEventListener('click', async () => {
        if (!deferredInstallPrompt) {
          showToast('ติดตั้งผ่านเมนูเบราว์เซอร์', isIOS ? 'ใน Safari กด แชร์ → เพิ่มไปยังหน้าจอโฮม' : 'กดเมนู ⋮ ของ Chrome แล้วเลือก "ติดตั้งแอป"');
          return;
        }
        try {
          await deferredInstallPrompt.prompt();
          const choice = await deferredInstallPrompt.userChoice.catch(() => null);
          if (choice && choice.outcome === 'accepted') {
            els.installAppBtn.hidden = true;
            showToast('ติดตั้งแอปแผนที่ดาวเรียบร้อย');
          }
        } catch (_) {
          showToast('ไม่สามารถเปิดหน้าต่างติดตั้งได้ในขณะนี้');
        }
        deferredInstallPrompt = null;
        updatePwaInstallGuide();
      });
    }

    // Live Sky Horizon Preview Card (On-Demand, Pan Azimuth ±60°)
    const skyPreviewCard = document.getElementById('skyHorizonPreviewCard');
    const skyPreviewCanvas = document.getElementById('skyHorizonPreviewCanvas');
    const skyPreviewToggleBtn = document.getElementById('skyPreviewToggleBtn');
    const skyPreviewCloseBtn = document.getElementById('skyPreviewCloseBtn');
    const skyPreviewDirLabel = document.getElementById('skyPreviewDirLabel');
    let skyPreviewOpen = false;
    let skyPreviewPanAzDeg = 0;

    function renderSkyPreviewIfOpen(dayOfYearArg, lstArg) {
      if (!skyPreviewOpen || !skyPreviewCanvas || !skyPreviewMod) return;
      const doy = dayOfYearArg !== undefined ? dayOfYearArg : getCurrentDayOfYear();
      const lst = lstArg !== undefined ? lstArg : astro.getSiderealTimeForObserver({
        year: state.year,
        month: state.month,
        day: state.day,
        hourDecimal: state.hourDecimal,
        observerLonDeg: state.observerLonDeg,
        tzOffsetHours: state.tzOffsetHours,
        useLongitudeCompensation: state.useLongitudeCompensation
      });
      const res = skyPreviewMod.renderLiveSkyHorizon(skyPreviewCanvas, {
        hemisphere: state.hemisphere,
        panAzDeg: skyPreviewPanAzDeg,
        observerLatDeg: state.observerLatDeg,
        observerLonDeg: state.observerLonDeg,
        tzOffsetHours: state.tzOffsetHours,
        year: state.year,
        month: state.month,
        day: state.day,
        dayOfYear: doy,
        hourDecimal: state.hourDecimal,
        lstHours: lst,
        useLongitudeCompensation: state.useLongitudeCompensation,
        nightVision: state.nightVision
      });
      if (skyPreviewDirLabel && res && res.drawn) {
        const dirText = res.viewDirThai || (state.hemisphere === 'south' ? 'ทิศใต้ (S)' : 'ทิศเหนือ (N)');
        skyPreviewDirLabel.textContent = `${dirText} • ${res.lightingLabelTh}`;
      }
    }

    function setSkyPreviewOpen(open) {
      skyPreviewOpen = Boolean(open);
      if (skyPreviewCard) skyPreviewCard.hidden = !skyPreviewOpen;
      if (skyPreviewToggleBtn) skyPreviewToggleBtn.setAttribute('aria-pressed', String(skyPreviewOpen));
      if (skyPreviewOpen) renderSkyPreviewIfOpen();
    }

    if (skyPreviewToggleBtn) {
      skyPreviewToggleBtn.addEventListener('click', () => setSkyPreviewOpen(!skyPreviewOpen));
    }
    if (skyPreviewCloseBtn) {
      skyPreviewCloseBtn.addEventListener('click', () => setSkyPreviewOpen(false));
    }
    if (skyPreviewCanvas) {
      let previewDragging = false;
      let previewStartX = 0;
      let previewStartPan = 0;
      skyPreviewCanvas.addEventListener('pointerdown', (e) => {
        previewDragging = true;
        previewStartX = e.clientX;
        previewStartPan = skyPreviewPanAzDeg;
        skyPreviewCanvas.setPointerCapture?.(e.pointerId);
      });
      skyPreviewCanvas.addEventListener('pointermove', (e) => {
        if (!previewDragging) return;
        const dx = e.clientX - previewStartX;
        skyPreviewPanAzDeg = ((previewStartPan - dx * 0.45) + 180) % 360;
        if (skyPreviewPanAzDeg < 0) skyPreviewPanAzDeg += 360;
        skyPreviewPanAzDeg -= 180;
        renderSkyPreviewIfOpen();
      });
      const endPrevDrag = (e) => {
        if (!previewDragging) return;
        previewDragging = false;
        skyPreviewCanvas.releasePointerCapture?.(e.pointerId);
      };
      skyPreviewCanvas.addEventListener('pointerup', endPrevDrag);
      skyPreviewCanvas.addEventListener('pointercancel', endPrevDrag);
      window.addEventListener('resize', () => renderSkyPreviewIfOpen());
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
    els.hemiNorthBtn.classList.toggle('is-active', state.hemisphere === 'north');
    els.hemiSouthBtn.setAttribute('aria-pressed', String(state.hemisphere === 'south'));
    els.hemiSouthBtn.classList.toggle('is-active', state.hemisphere === 'south');

    applyNightVision(state.nightVision);
    applyGridVisibility(state.showGrid);
    applyDimmer(state.dimmer);
    syncTransportUI();
    syncFullscreenButtons();
    if (mathRender && typeof mathRender.renderStaticMath === 'function') {
      mathRender.renderStaticMath(document);
    }
    syncTargetAngle(false);
    if (urlOverrides.tab && TAB_SLUG_TO_ID[urlOverrides.tab]) {
      const targetTabBtn = document.getElementById(TAB_SLUG_TO_ID[urlOverrides.tab]);
      if (targetTabBtn) {
        activateTab(targetTabBtn);
      }
    }
    document.fonts?.ready?.then(() => {
      syncTargetAngle(false);
    }).catch(() => {});
    window.addEventListener('gg-fonts-ready', () => {
      syncTargetAngle(false);
    }, { once: true });
    syncStageLoadingState(scheduleSecondaryPreload);

    // Round B: sim-bridge.js dynamic import (planisphere app.js is a classic IIFE)
    import('../share/sim-bridge.js?v=12').then((sb) => {
      const parsed = sb.parseSimBridgeParams(window.location.search || '', {
        validModes: ['controls', 'constellations', 'quiz', 'field'],
        fields: [
          { key: 'month', stateKey: 'month', type: 'number', min: 1, max: 12 },
          { key: 'day', stateKey: 'day', type: 'number', min: 1, max: 31 },
          { key: 'hour', stateKey: 'hour', type: 'number', min: 0, max: 24 },
          { key: 'lat', stateKey: 'lat', type: 'number', min: -90, max: 90 },
          { key: 'sky', stateKey: 'sky', type: 'bool' },
          { key: 'dir', stateKey: 'dir', type: 'enum', allowed: ['N', 'E', 'S', 'W'] }
        ]
      });
      if (parsed.isEmbed) document.documentElement.classList.add('gg-embed-mode');
      const openBtn = document.getElementById('plEmbedOpenFullBtn');
      if (openBtn) {
        const isEmb = document.documentElement.classList.contains('gg-embed-mode');
        openBtn.hidden = !isEmb;
        if (isEmb) openBtn.href = sb.stripEmbedParam(window.location.href);
      }
      if (parsed.patch.sky === true && typeof setSkyPreviewOpen === 'function') {
        setSkyPreviewOpen(true);
      }
      const copyBtn = document.getElementById('plCopyQuizLinkBtn');
      if (copyBtn) {
        copyBtn.addEventListener('click', async () => {
          const url = sb.buildQuizEmbedUrl(window.location.href, {
            lat: 15,
            sky: skyPreviewOpen ? 1 : 0
          });
          const ok = await sb.copyTextToClipboard(url);
          const span = copyBtn.querySelector('span');
          const prev = span ? span.textContent : '';
          if (span) span.textContent = ok ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกไม่สำเร็จ';
          window.setTimeout(() => {
            if (span) span.textContent = prev || 'คัดลอกลิงก์ฝังข้อสอบ';
          }, 1800);
        });
      }
      const bridge = sb.initBridgeMessenger({
        labSlug: 'planisphere',
        onTheme({ colorMode }) {
          if (colorMode === 'light' || colorMode === 'dark') {
            document.documentElement.setAttribute('data-color-mode', colorMode);
            document.documentElement.classList.toggle('dark', colorMode === 'dark');
            syncTargetAngle(false);
          }
        }
      });
      bridge.notifyReady('planisphere');
    }).catch(() => {});
  }

  document.addEventListener('DOMContentLoaded', init);
})();

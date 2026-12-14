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

  function init() {
    const astro = window.PlanisphereAstronomy;
    const viewportMod = window.PlanisphereViewport;
    if (!astro || !viewportMod) {
      return;
    }

    const now = new Date();
    const state = {
      hemisphere: 'north',
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
      hourDecimal: now.getHours() + now.getMinutes() / 60,
      displayAngle: 0,
      isPlaying: false,
      speedHoursPerSec: 1,
      nightVision: false,
      showGrid: true
    };

    try {
      state.nightVision = window.localStorage.getItem(NIGHT_VISION_KEY) === 'true';
      state.showGrid = window.localStorage.getItem(SHOW_GRID_KEY) !== 'false';
    } catch (_) {
      state.nightVision = false;
      state.showGrid = true;
    }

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
      timeSlider: document.getElementById('timeSlider'),
      sliderTimeBadge: document.getElementById('sliderTimeBadge'),
      nowBtn: document.getElementById('nowBtn'),
      playPauseBtn: document.getElementById('playPauseBtn'),
      playPauseLabel: document.getElementById('playPauseLabel'),
      playIcon: document.getElementById('playIcon'),
      speedPills: Array.from(document.querySelectorAll('.speed-pill')),
      dayOfYearReadout: document.getElementById('dayOfYearReadout'),
      angleMetricReadout: document.getElementById('angleMetricReadout'),
      nightVisionBtn: document.getElementById('nightVisionBtn'),
      openGuideBtn: document.getElementById('openGuideBtn'),
      guideDialog: document.getElementById('guideDialog'),
      modeRotateBtn: document.getElementById('modeRotateBtn'),
      modePanBtn: document.getElementById('modePanBtn'),
      zoomOutBtn: document.getElementById('zoomOutBtn'),
      zoomInBtn: document.getElementById('zoomInBtn'),
      zoomReadout: document.getElementById('zoomReadout'),
      resetViewBtn: document.getElementById('resetViewBtn'),
      gridToggleBtn: document.getElementById('gridToggleBtn')
    };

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
      const runPreload = () => {
        [ASSETS.south.disc, ASSETS.south.mask, ASSETS.south.scale].forEach((src) => {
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

    function getCurrentDayOfYear() {
      return astro.getDayOfYear(state.month, state.day);
    }

    function applyNightVision(enabled) {
      state.nightVision = Boolean(enabled);
      if (state.nightVision) {
        els.root.dataset.theme = 'night-vision';
      } else {
        delete els.root.dataset.theme;
      }
      els.nightVisionBtn.setAttribute('aria-pressed', String(state.nightVision));
      try {
        window.localStorage.setItem(NIGHT_VISION_KEY, String(state.nightVision));
      } catch (_) {
        // Ignore storage errors
      }
    }

    function applyGridVisibility(visible) {
      state.showGrid = Boolean(visible);
      els.coordinateGridLayer.classList.toggle('is-hidden', !state.showGrid);
      els.gridToggleBtn.setAttribute('aria-pressed', String(state.showGrid));
      try {
        window.localStorage.setItem(SHOW_GRID_KEY, String(state.showGrid));
      } catch (_) {
        // Ignore storage errors
      }
    }

    function syncTimeSliderVisuals(minutesVal, labelText) {
      els.timeSlider.value = String(minutesVal);
      els.timeSlider.style.setProperty('--attr-min', els.timeSlider.min || '0');
      els.timeSlider.style.setProperty('--attr-max', els.timeSlider.max || '1440');
      els.timeSlider.style.setProperty('--control-value', String(minutesVal));
      els.timeSlider.setAttribute('aria-valuetext', labelText);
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
      syncTimeSliderVisuals(sliderMinutes, timeLabel);

      const doyDisplay = Number.isInteger(dayOfYear) ? String(dayOfYear) : dayOfYear.toFixed(1);
      els.dayOfYearReadout.textContent = `${doyDisplay} / 365`;
      els.angleMetricReadout.textContent = `${normalizedAngle.toFixed(1)}°`;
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

      // Snap cleanly without spinning across hemispheres while keeping date & time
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
      state.isPlaying = true;
      lastFrameTs = null;
      els.playPauseBtn.setAttribute('aria-pressed', 'true');
      els.playPauseLabel.textContent = 'หยุดชั่วคราว';
      els.playIcon.innerHTML = '<path d="M6 5h4v14H6zm8 0h4v14h-4z"></path>';
      window.requestAnimationFrame(tickTimelapse);
    }

    // Viewport Controller (Drag-to-Rotate, Zoom, Pan, Keyboard)
    const viewportCtrl = viewportMod.createViewportController({
      viewportEl: els.viewport,
      cameraEl: els.camera,
      starDiscEl: els.starDiscLayer,
      onRotateStart: () => {
        stopTimelapse();
      },
      onRotateDelta: (deltaAngle) => {
        state.displayAngle += deltaAngle;
        const deltaHours = astro.deltaHoursFromDeltaAngle(state.hemisphere, deltaAngle);
        state.hourDecimal = astro.normalizeHours24(state.hourDecimal + deltaHours);
        renderUI(false);
      },
      onRotateEnd: () => {
        // Re-align precisely to avoid floating-point drift over long drags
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

    // Event Listeners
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
      state.hourDecimal = astro.normalizeHours24(parts[0] + parts[1] / 60);
      syncTargetAngle(true);
    });

    els.timeSlider.addEventListener('input', () => {
      stopTimelapse();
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
      const current = new Date();
      state.year = current.getFullYear();
      state.month = current.getMonth() + 1;
      state.day = current.getDate();
      state.hourDecimal = current.getHours() + current.getMinutes() / 60;
      syncTargetAngle(true);
    });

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

    els.nightVisionBtn.addEventListener('click', () => {
      applyNightVision(!state.nightVision);
    });

    els.modeRotateBtn.addEventListener('click', () => viewportCtrl.setInteractionMode('rotate'));
    els.modePanBtn.addEventListener('click', () => viewportCtrl.setInteractionMode('pan'));
    els.zoomInBtn.addEventListener('click', () => viewportCtrl.zoomIn());
    els.zoomOutBtn.addEventListener('click', () => viewportCtrl.zoomOut());
    els.resetViewBtn.addEventListener('click', () => viewportCtrl.resetView());
    els.gridToggleBtn.addEventListener('click', () => applyGridVisibility(!state.showGrid));

    // Guide Modal (Native <dialog> + Modern Web Guidance light-dismiss fallback)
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

    // Initial Render
    applyNightVision(state.nightVision);
    applyGridVisibility(state.showGrid);
    syncTargetAngle(false);
    syncStageLoadingState(scheduleSecondaryPreload);
  }

  document.addEventListener('DOMContentLoaded', init);
})();

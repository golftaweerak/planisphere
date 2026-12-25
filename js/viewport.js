(function (root) {
  'use strict';

  const MIN_ZOOM = 1.0;
  const MAX_ZOOM = 4.0;
  const ZOOM_STEP = 0.25;
  const RAD_TO_DEG = 180 / Math.PI;

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function shortestAngleDelta(fromDeg, toDeg) {
    if (root.PlanisphereAstronomy && typeof root.PlanisphereAstronomy.shortestAngleDelta === 'function') {
      return root.PlanisphereAstronomy.shortestAngleDelta(fromDeg, toDeg);
    }
    return (((toDeg - fromDeg) % 360) + 540) % 360 - 180;
  }

  function createViewportController(options) {
    const {
      viewportEl,
      cameraEl,
      starDiscEl,
      onRotateDelta,
      onRotateStart,
      onRotateEnd,
      onZoomChange,
      onModeChange
    } = options;

    let zoom = 1.0;
    let panX = 0;
    let panY = 0;
    let interactionMode = 'rotate';
    let spacePanActive = false;

    const activePointers = new Map();
    let gestureType = null; // 'rotate' | 'pan' | 'pinch' | null
    let prevPointerAngle = 0;
    let prevPanPoint = null;
    let prevPinchDist = 0;
    let prevPinchMid = null;
    let cachedDiscCenter = null;
    let cachedBaseSize = null;

    function updateLayoutCache() {
      const discRect = starDiscEl.getBoundingClientRect();
      cachedDiscCenter = {
        centerX: discRect.left + discRect.width / 2,
        centerY: discRect.top + discRect.height / 2
      };
      const vpRect = viewportEl.getBoundingClientRect();
      cachedBaseSize = {
        baseW: cameraEl.offsetWidth || vpRect.width,
        baseH: cameraEl.offsetHeight || vpRect.height
      };
    }

    function getMaxPan() {
      if (zoom <= 1.001) {
        return { maxX: 0, maxY: 0 };
      }
      if (!cachedBaseSize) {
        const rect = viewportEl.getBoundingClientRect();
        cachedBaseSize = {
          baseW: cameraEl.offsetWidth || rect.width,
          baseH: cameraEl.offsetHeight || rect.height
        };
      }
      const { baseW, baseH } = cachedBaseSize;
      const maxX = Math.max(0, (zoom - 1) * (baseW / 2) + baseW * 0.12);
      const maxY = Math.max(0, (zoom - 1) * (baseH / 2) + baseH * 0.12);
      return { maxX, maxY };
    }

    function clampPan() {
      if (zoom <= 1.001) {
        panX = 0;
        panY = 0;
        return;
      }
      const { maxX, maxY } = getMaxPan();
      panX = clamp(panX, -maxX, maxX);
      panY = clamp(panY, -maxY, maxY);
    }

    function applyCameraTransform() {
      clampPan();
      cameraEl.style.setProperty('--zoom', String(zoom));
      cameraEl.style.setProperty('--pan-x', `${panX.toFixed(2)}px`);
      cameraEl.style.setProperty('--pan-y', `${panY.toFixed(2)}px`);
      viewportEl.dataset.zoomed = zoom > 1.02 ? 'true' : 'false';
      viewportEl.dataset.panMode = (interactionMode === 'pan' || spacePanActive) ? 'true' : 'false';
    }

    function getDiscCenter(forceRefresh = false) {
      if (forceRefresh || !cachedDiscCenter) {
        const rect = starDiscEl.getBoundingClientRect();
        cachedDiscCenter = {
          centerX: rect.left + rect.width / 2,
          centerY: rect.top + rect.height / 2
        };
      }
      return cachedDiscCenter;
    }

    function getPointerAngleFromCenter(clientX, clientY, forceRefresh = false) {
      const { centerX, centerY } = getDiscCenter(forceRefresh);
      return Math.atan2(clientY - centerY, clientX - centerX) * RAD_TO_DEG;
    }

    function getPinchMetrics() {
      const pts = Array.from(activePointers.values());
      const p1 = pts[0];
      const p2 = pts[1];
      const dx = p2.clientX - p1.clientX;
      const dy = p2.clientY - p1.clientY;
      return {
        dist: Math.hypot(dx, dy),
        midX: (p1.clientX + p2.clientX) / 2,
        midY: (p1.clientY + p2.clientY) / 2
      };
    }

    function setZoom(nextZoom, resetPanWhenOne = true) {
      const clamped = clamp(Math.round(nextZoom * 100) / 100, MIN_ZOOM, MAX_ZOOM);
      if (clamped === zoom) {
        return;
      }
      const prevZoom = zoom;
      zoom = clamped;
      if (zoom <= 1.001 && resetPanWhenOne) {
        panX = 0;
        panY = 0;
      } else if (prevZoom > 0) {
        const scaleRatio = zoom / prevZoom;
        panX *= scaleRatio;
        panY *= scaleRatio;
      }
      applyCameraTransform();
      if (typeof onZoomChange === 'function') {
        onZoomChange(zoom);
      }
    }

    function zoomIn() {
      setZoom(zoom + ZOOM_STEP);
    }

    function zoomOut() {
      setZoom(zoom - ZOOM_STEP);
    }

    function resetView() {
      zoom = 1.0;
      panX = 0;
      panY = 0;
      applyCameraTransform();
      if (typeof onZoomChange === 'function') {
        onZoomChange(zoom);
      }
    }

    function setInteractionMode(nextMode) {
      const normalized = nextMode === 'pan' ? 'pan' : 'rotate';
      if (normalized === interactionMode) {
        return;
      }
      interactionMode = normalized;
      applyCameraTransform();
      if (typeof onModeChange === 'function') {
        onModeChange(interactionMode);
      }
    }

    function finishRotateIfNeeded() {
      if (gestureType === 'rotate' && typeof onRotateEnd === 'function') {
        onRotateEnd();
      }
    }

    function handlePointerDown(e) {
      if (e.button === 2) {
        return;
      }

      if (typeof viewportEl.setPointerCapture === 'function') {
        try {
          viewportEl.setPointerCapture(e.pointerId);
        } catch (_) {
          // Ignore capture errors on synthetic events
        }
      }

      activePointers.set(e.pointerId, {
        clientX: e.clientX,
        clientY: e.clientY,
        button: e.button
      });

      updateLayoutCache();

      if (activePointers.size === 1) {
        const shouldPan = e.button === 1 || spacePanActive || interactionMode === 'pan';
        if (shouldPan) {
          gestureType = 'pan';
          prevPanPoint = { x: e.clientX, y: e.clientY };
          viewportEl.classList.add('is-dragging');
        } else {
          gestureType = 'rotate';
          prevPointerAngle = getPointerAngleFromCenter(e.clientX, e.clientY, false);
          viewportEl.classList.add('is-dragging');
          if (typeof onRotateStart === 'function') {
            onRotateStart();
          }
        }
      } else if (activePointers.size === 2) {
        finishRotateIfNeeded();
        gestureType = 'pinch';
        const metrics = getPinchMetrics();
        prevPinchDist = metrics.dist;
        prevPinchMid = { x: metrics.midX, y: metrics.midY };
        viewportEl.classList.add('is-dragging');
      }
    }

    function handlePointerMove(e) {
      if (!activePointers.has(e.pointerId)) {
        return;
      }

      activePointers.set(e.pointerId, {
        clientX: e.clientX,
        clientY: e.clientY,
        button: activePointers.get(e.pointerId).button
      });

      if (gestureType === 'pinch' && activePointers.size >= 2) {
        const metrics = getPinchMetrics();
        if (prevPinchDist > 8 && metrics.dist > 8) {
          const factor = metrics.dist / prevPinchDist;
          setZoom(zoom * factor);
        }
        if (prevPinchMid) {
          panX += metrics.midX - prevPinchMid.x;
          panY += metrics.midY - prevPinchMid.y;
          applyCameraTransform();
        }
        prevPinchDist = metrics.dist;
        prevPinchMid = { x: metrics.midX, y: metrics.midY };
        return;
      }

      if (gestureType === 'pan' && prevPanPoint) {
        panX += e.clientX - prevPanPoint.x;
        panY += e.clientY - prevPanPoint.y;
        prevPanPoint = { x: e.clientX, y: e.clientY };
        applyCameraTransform();
        return;
      }

      if (gestureType === 'rotate') {
        const { centerX, centerY } = getDiscCenter(false);
        if (Math.hypot(e.clientX - centerX, e.clientY - centerY) < 8) {
          return;
        }
        const currentAngle = Math.atan2(e.clientY - centerY, e.clientX - centerX) * RAD_TO_DEG;
        const deltaAngle = shortestAngleDelta(prevPointerAngle, currentAngle);
        prevPointerAngle = currentAngle;
        if (Math.abs(deltaAngle) > 0.0001 && typeof onRotateDelta === 'function') {
          onRotateDelta(deltaAngle);
        }
      }
    }

    function handlePointerUpOrCancel(e) {
      if (!activePointers.has(e.pointerId)) {
        return;
      }
      activePointers.delete(e.pointerId);

      if (activePointers.size === 0) {
        finishRotateIfNeeded();
        gestureType = null;
        prevPanPoint = null;
        prevPinchMid = null;
        viewportEl.classList.remove('is-dragging');
      } else if (activePointers.size === 1) {
        if (gestureType === 'pinch' || gestureType === 'pinch-cooldown') {
          gestureType = 'pinch-cooldown';
          return;
        }
        const remaining = Array.from(activePointers.values())[0];
        if (interactionMode === 'pan' || spacePanActive) {
          gestureType = 'pan';
          prevPanPoint = { x: remaining.clientX, y: remaining.clientY };
        } else {
          gestureType = 'rotate';
          prevPointerAngle = getPointerAngleFromCenter(remaining.clientX, remaining.clientY, true);
          if (typeof onRotateStart === 'function') {
            onRotateStart();
          }
        }
      }
    }

    function handleWheel(e) {
      e.preventDefault();
      const direction = e.deltaY < 0 ? 1 : -1;
      const step = Math.min(0.35, Math.max(0.1, Math.abs(e.deltaY) / 400));
      setZoom(zoom + direction * step);
    }

    function handleKeyDown(e) {
      if (e.target !== viewportEl) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        spacePanActive = true;
        applyCameraTransform();
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const stepDeg = e.shiftKey ? 15 : 3.75;
        const signed = e.key === 'ArrowRight' ? stepDeg : -stepDeg;
        if (typeof onRotateStart === 'function') {
          onRotateStart();
        }
        if (typeof onRotateDelta === 'function') {
          onRotateDelta(signed);
        }
        if (typeof onRotateEnd === 'function') {
          onRotateEnd();
        }
        return;
      }

      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        zoomIn();
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        zoomOut();
      } else if (e.key === '0') {
        e.preventDefault();
        resetView();
      }
    }

    function clearSpacePan() {
      if (spacePanActive) {
        spacePanActive = false;
        applyCameraTransform();
      }
    }

    function handleKeyUp(e) {
      if (e.code === 'Space') {
        clearSpacePan();
      }
    }

    function handleWindowResize() {
      updateLayoutCache();
      applyCameraTransform();
    }

    viewportEl.addEventListener('pointerdown', handlePointerDown);
    viewportEl.addEventListener('pointermove', handlePointerMove);
    viewportEl.addEventListener('pointerup', handlePointerUpOrCancel);
    viewportEl.addEventListener('pointercancel', handlePointerUpOrCancel);
    viewportEl.addEventListener('lostpointercapture', handlePointerUpOrCancel);
    viewportEl.addEventListener('wheel', handleWheel, { passive: false });
    viewportEl.addEventListener('keydown', handleKeyDown);
    viewportEl.addEventListener('blur', clearSpacePan);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', clearSpacePan);
    window.addEventListener('resize', handleWindowResize);

    applyCameraTransform();

    return {
      zoomIn,
      zoomOut,
      setZoom,
      resetView,
      setInteractionMode,
      getState: () => ({
        zoom,
        panX,
        panY,
        interactionMode
      }),
      destroy: () => {
        viewportEl.removeEventListener('pointerdown', handlePointerDown);
        viewportEl.removeEventListener('pointermove', handlePointerMove);
        viewportEl.removeEventListener('pointerup', handlePointerUpOrCancel);
        viewportEl.removeEventListener('pointercancel', handlePointerUpOrCancel);
        viewportEl.removeEventListener('lostpointercapture', handlePointerUpOrCancel);
        viewportEl.removeEventListener('wheel', handleWheel);
        viewportEl.removeEventListener('keydown', handleKeyDown);
        viewportEl.removeEventListener('blur', clearSpacePan);
        window.removeEventListener('keyup', handleKeyUp);
        window.removeEventListener('blur', clearSpacePan);
        window.removeEventListener('resize', handleWindowResize);
      }
    };
  }

  root.PlanisphereViewport = {
    MIN_ZOOM,
    MAX_ZOOM,
    ZOOM_STEP,
    createViewportController
  };
})(typeof window !== 'undefined' ? window : globalThis);

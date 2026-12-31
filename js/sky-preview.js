(function (root) {
  'use strict';

  const astro =
    root.PlanisphereAstronomy ||
    (typeof require === 'function' ? require('./astronomy.js') : null);

  const DEG_TO_RAD = Math.PI / 180;
  const RAD_TO_DEG = 180 / Math.PI;

  // J2000 Galactic North Pole (IAU 1958) for accurate Milky Way arc sampling
  const NGP_RA = 192.85948 * DEG_TO_RAD;
  const NGP_DEC = 27.12825 * DEG_TO_RAD;
  const L_NCP = 122.93192 * DEG_TO_RAD;

  // Lazy-loaded Gaia Milky Way equirectangular pixel buffer (zero blocking install precache)
  let mwGaiaImg = null;
  let mwGaiaBuf = null; // { data: Uint8ClampedArray, w: number, h: number }
  let mwOffCanvas = null;
  let mwImgData = null;

  function ensureMilkyWayGaiaBuffer() {
    if (mwGaiaBuf) return mwGaiaBuf;
    if (typeof Image === 'undefined' || typeof document === 'undefined') return null;
    if (!mwGaiaImg) {
      mwGaiaImg = new Image();
      mwGaiaImg.decoding = 'async';
      mwGaiaImg.onload = () => {
        try {
          const bw = 256;
          const bh = 128;
          const c = document.createElement('canvas');
          c.width = bw;
          c.height = bh;
          const cctx = c.getContext('2d');
          if (!cctx) return;
          cctx.drawImage(mwGaiaImg, 0, 0, bw, bh);
          const id = cctx.getImageData(0, 0, bw, bh);
          mwGaiaBuf = { data: id.data, w: bw, h: bh };
          if (typeof window !== 'undefined') window.dispatchEvent(new Event('resize'));
        } catch {
          // fallback star-cloud band remains active
        }
      };
      mwGaiaImg.src = './assets/milkyway-gaia.jpg';
    }
    return mwGaiaBuf;
  }

  /** Converts J2000 Equatorial unit vector (eq) -> Galactic longitude lDeg, latitude bDeg. */
  function eqToGalacticLB(raHours, decDeg) {
    const ra = raHours * 15 * DEG_TO_RAD;
    const dec = decDeg * DEG_TO_RAD;
    const sinB = Math.sin(NGP_DEC) * Math.sin(dec) + Math.cos(NGP_DEC) * Math.cos(dec) * Math.cos(ra - NGP_RA);
    const bRad = Math.asin(clamp(sinB, -1, 1));
    const y = Math.cos(dec) * Math.sin(ra - NGP_RA);
    const x = Math.cos(NGP_DEC) * Math.sin(dec) - Math.sin(NGP_DEC) * Math.cos(dec) * Math.cos(ra - NGP_RA);
    const lRad = L_NCP - Math.atan2(y, x);
    return { lDeg: wrap360(lRad * RAD_TO_DEG), bDeg: bRad * RAD_TO_DEG };
  }

  /** Inverse conformal stereographic projection: screen (sx, sy) -> Horizontal unit vector (x=N, y=-E, z=Z). */
  function unprojectStereographic(sx, sy, cam) {
    const r = (sx - cam.cx) / cam.focal;
    const u = (cam.cy - sy) / cam.focal;
    const rho2 = r * r + u * u;
    const denom = 1 + rho2 * 0.25;
    const f = (1 - rho2 * 0.25) / denom;
    const k = 1 / denom;
    const vx = f * cam.fx + r * k * cam.rx + u * k * cam.ux;
    const vy = f * cam.fy + r * k * cam.ry + u * k * cam.uy;
    const vz = f * cam.fz + r * k * cam.rz + u * k * cam.uz;
    const len = Math.hypot(vx, vy, vz) || 1;
    return { x: vx / len, y: vy / len, z: vz / len };
  }

  /** Converts Horizontal unit vector (x=N, y=-E, z=Z) -> J2000 Equatorial (raHours, decDeg). */
  function horizToEqUnitVec(hv, lstHours, latDeg) {
    const lat = latDeg * DEG_TO_RAD;
    const sinLat = Math.sin(lat);
    const cosLat = Math.cos(lat);
    const sinDec = clamp(sinLat * hv.z + cosLat * hv.x, -1, 1);
    const decDeg = Math.asin(sinDec) * RAD_TO_DEG;
    const sinHa = hv.y;
    const cosHa = cosLat * hv.z - sinLat * hv.x;
    const haHours = (Math.atan2(sinHa, cosHa) * RAD_TO_DEG) / 15;
    const raHours = ((lstHours - haHours) % 24 + 24) % 24;
    return { raHours, decDeg };
  }

  function drawMilkyWayLayer(ctx, cam, w, h, lstHours, latDeg, mwAlpha, isNv) {
    if (mwAlpha <= 0.06) return;
    const buf = ensureMilkyWayGaiaBuffer();
    if (buf && typeof document !== 'undefined') {
      const ow = 144;
      const oh = 88;
      if (!mwOffCanvas) {
        mwOffCanvas = document.createElement('canvas');
        mwOffCanvas.width = ow;
        mwOffCanvas.height = oh;
      }
      const octx = mwOffCanvas.getContext('2d');
      if (octx) {
        if (!mwImgData || mwImgData.width !== ow || mwImgData.height !== oh) {
          mwImgData = octx.createImageData(ow, oh);
        }
        const out = mwImgData.data;
        const src = buf.data;
        const sw = buf.w;
        const sh = buf.h;
        for (let py = 0; py < oh; py += 1) {
          const sy = ((py + 0.5) / oh) * h;
          for (let px = 0; px < ow; px += 1) {
            const sx = ((px + 0.5) / ow) * w;
            const o = (py * ow + px) * 4;
            const hv = unprojectStereographic(sx, sy, cam);
            if (hv.z < -0.02) {
              out[o] = 0; out[o + 1] = 0; out[o + 2] = 0; out[o + 3] = 0;
              continue;
            }
            const eq = horizToEqUnitVec(hv, lstHours, latDeg);
            const gal = eqToGalacticLB(eq.raHours, eq.decDeg);
            // Center Gaia map at l=0° (u=0.5), b=+90° (v=0)
            const u = (((180 - gal.lDeg) / 360) % 1 + 1) % 1;
            const v = clamp((90 - gal.bDeg) / 180, 0, 1);
            const gx = Math.min(sw - 1, Math.round(u * (sw - 1)));
            const gy = Math.min(sh - 1, Math.round(v * (sh - 1)));
            const si = (gy * sw + gx) * 4;
            const r0 = src[si];
            const g0 = src[si + 1];
            const b0 = src[si + 2];
            const lum = 0.299 * r0 + 0.587 * g0 + 0.114 * b0;
            const bandGain = Math.exp(-(gal.bDeg * gal.bDeg) / (2 * 22 * 22));
            const alpha = clamp(((lum - 16) / 180) * bandGain * mwAlpha * (isNv ? 0.55 : 0.92), 0, 0.92);
            if (isNv) {
              // 100% scotopic red compliance: strictly G=0, B=0
              out[o] = Math.round(clamp(lum * 0.72, 0, 210));
              out[o + 1] = 0;
              out[o + 2] = 0;
              out[o + 3] = Math.round(alpha * 255);
            } else {
              out[o] = Math.round(clamp(r0 * 0.96, 0, 255));
              out[o + 1] = Math.round(clamp(g0 * 0.98, 0, 255));
              out[o + 2] = Math.round(clamp(b0 * 1.12, 0, 255));
              out[o + 3] = Math.round(alpha * 255);
            }
          }
        }
        octx.putImageData(mwImgData, 0, 0);
        ctx.save();
        ctx.globalCompositeOperation = isNv ? 'lighter' : 'screen';
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(mwOffCanvas, 0, 0, w, h);
        ctx.restore();
        return;
      }
    }

    // Crisp fallback galactic star-cloud ribbon (zero 46px blurry circles, 100% G=0 B=0 in NV)
    const bandPts = [];
    for (let lDeg = 0; lDeg <= 360; lDeg += 4) {
      const l = lDeg * DEG_TO_RAD;
      const dl = l - L_NCP;
      const sinDec = Math.cos(NGP_DEC) * Math.sin(dl);
      const dec = Math.asin(clamp(sinDec, -1, 1));
      const y = Math.cos(dl);
      const x = Math.sin(NGP_DEC) * Math.sin(dl);
      const ra = wrap360((NGP_RA + Math.atan2(y, x)) * RAD_TO_DEG) / 15;
      const hv = eqToHorizUnitVec(ra, dec * RAD_TO_DEG, lstHours, latDeg);
      if (hv.altDeg < -2) {
        bandPts.push(null);
        continue;
      }
      const p = projectVecStereographic(hv, cam, w, h);
      bandPts.push(p.inFront ? { sx: p.sx, sy: p.sy, lDeg } : null);
    }
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const strokes = isNv
      ? [[18, `rgba(120, 0, 0, ${(0.12 * mwAlpha).toFixed(3)})`], [7, `rgba(180, 0, 0, ${(0.14 * mwAlpha).toFixed(3)})`]]
      : [[20, `rgba(125, 165, 224, ${(0.09 * mwAlpha).toFixed(3)})`], [8, `rgba(218, 224, 248, ${(0.11 * mwAlpha).toFixed(3)})`]];
    for (const [lw, col] of strokes) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      let started = false;
      for (const pt of bandPts) {
        if (!pt) { started = false; continue; }
        if (!started) { ctx.moveTo(pt.sx, pt.sy); started = true; }
        else ctx.lineTo(pt.sx, pt.sy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * clamp(t, 0, 1);
  }

  function lerpRgb(a, b, t) {
    const k = clamp(t, 0, 1);
    return [
      Math.round(a[0] + (b[0] - a[0]) * k),
      Math.round(a[1] + (b[1] - a[1]) * k),
      Math.round(a[2] + (b[2] - a[2]) * k)
    ];
  }

  function rgbCss(c, alpha = 1) {
    return alpha >= 0.999 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${alpha.toFixed(3)})`;
  }

  function wrap180(deg) {
    return ((deg + 180) % 360 + 360) % 360 - 180;
  }

  function wrap360(deg) {
    return ((deg % 360) + 360) % 360;
  }

  function compassShortFromAz(azDeg) {
    const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const idx = Math.round(wrap360(azDeg) / 45) % 8;
    return names[idx];
  }

  function compassThaiFromAz(azDeg) {
    const names = [
      'ทิศเหนือ (N)',
      'ตะวันออกเฉียงเหนือ (NE)',
      'ทิศตะวันออก (E)',
      'ตะวันออกเฉียงใต้ (SE)',
      'ทิศใต้ (S)',
      'ตะวันตกเฉียงใต้ (SW)',
      'ทิศตะวันตก (W)',
      'ตะวันตกเฉียงเหนือ (NW)'
    ];
    const idx = Math.round(wrap360(azDeg) / 45) % 8;
    return names[idx];
  }

  /**
   * Authentic J2000 star vertices [raHours, decDeg, mag] + verified stick edges
   * aligned with spherical-astronomy/js/catalogs.js and IPST Thai curriculum.
   */
  const SKY_CONSTELLATIONS = [
    {
      id: 'ursa-minor', nameTh: 'หมีเล็ก', priority: 100,
      stars: [
        [2.53, 89.26, 2.0], [17.54, 86.59, 4.3], [16.77, 82.04, 4.2],
        [15.73, 77.79, 4.3], [14.85, 74.16, 2.1], [15.35, 71.83, 3.0], [16.29, 75.76, 5.0]
      ],
      edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]],
      labelStar: 0, labelText: 'ดาวเหนือ (Polaris)'
    },
    {
      id: 'ursa-major', nameTh: 'หมีใหญ่ (กระบวย)', priority: 90,
      stars: [
        [11.06, 61.75, 1.8], [11.03, 56.38, 2.4], [11.90, 53.69, 2.4],
        [12.26, 57.03, 3.3], [12.90, 55.96, 1.8], [13.40, 54.93, 2.2], [13.79, 49.31, 1.9]
      ],
      edges: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]]
    },
    {
      id: 'cassiopeia', nameTh: 'ค้างคาว', priority: 85,
      stars: [
        [0.15, 59.15, 2.3], [0.68, 56.54, 2.2], [0.95, 60.72, 2.5], [1.43, 60.24, 2.7], [1.91, 63.67, 3.4]
      ],
      edges: [[0, 1], [1, 2], [2, 3], [3, 4]]
    },
    {
      id: 'auriga', nameTh: 'สารถี (คาเพลลา)', priority: 84,
      stars: [
        // 0 Capella, 1 Menkalinan, 2 Mahasim, 3 Elnath, 4 Hassaleh, 5 Almaaz
        [5.278, 46.00, 0.08], [5.992, 44.95, 1.90], [5.995, 37.21, 2.62],
        [5.438, 28.61, 1.65], [4.950, 33.17, 2.69], [5.033, 43.82, 3.03]
      ],
      edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]]
    },
    {
      id: 'andromeda', nameTh: 'แอนโดรเมดา', priority: 75,
      stars: [
        // 0 Alpheratz, 1 Delta And, 2 Mirach, 3 Almach
        [0.140, 29.09, 2.07], [0.655, 30.86, 3.27], [1.162, 35.62, 2.07], [2.065, 42.33, 2.10]
      ],
      edges: [[0, 1], [1, 2], [2, 3]]
    },
    {
      id: 'orion', nameTh: 'นายพราน', priority: 95,
      stars: [
        // 0 Betelgeuse, 1 Bellatrix, 2 Mintaka, 3 Alnilam, 4 Alnitak, 5 Saiph, 6 Rigel, 7 Meissa
        [5.92, 7.41, 0.5], [5.42, 6.35, 1.6], [5.53, -0.30, 2.2], [5.60, -1.20, 1.7],
        [5.68, -1.94, 1.8], [5.80, -9.67, 2.1], [5.24, -8.20, 0.1], [5.59, 9.93, 3.4]
      ],
      edges: [[0, 1], [0, 7], [7, 1], [0, 4], [1, 2], [2, 3], [3, 4], [2, 6], [4, 5], [5, 6]]
    },
    {
      id: 'canis-major', nameTh: 'หมาใหญ่ (ซิริอัส)', priority: 88,
      stars: [
        // 0 Sirius, 1 Mirzam, 2 Wezen, 3 Adhara, 4 Aludra
        [6.75, -16.72, -1.46], [6.38, -17.96, 2.0], [7.14, -26.39, 1.8], [6.98, -28.97, 1.5], [7.40, -29.30, 2.5]
      ],
      edges: [[0, 1], [0, 2], [2, 3], [2, 4]]
    },
    {
      id: 'taurus', nameTh: 'วัว', priority: 86,
      stars: [
        // 0 Aldebaran, 1 gamma Tau (Hyadum I), 2 Ain (eps Tau), 3 Elnath (N horn), 4 Tianguan (S horn)
        [4.60, 16.51, 0.9], [4.33, 15.63, 3.5], [4.48, 19.18, 3.4], [5.44, 28.61, 1.7], [5.63, 21.14, 3.0]
      ],
      edges: [[0, 4], [0, 1], [1, 2], [2, 3]]
    },
    {
      id: 'gemini', nameTh: 'คนคู่', priority: 82,
      stars: [
        // 0 Castor, 1 Pollux, 2 Alhena, 3 Tejat, 4 Mekbuda
        [7.58, 31.89, 1.6], [7.76, 28.03, 1.1], [6.63, 16.40, 1.9], [6.38, 22.51, 2.9], [7.07, 20.57, 3.6]
      ],
      edges: [[0, 1], [0, 3], [1, 4], [4, 2]]
    },
    {
      id: 'leo', nameTh: 'สิงโต', priority: 80,
      stars: [
        // 0 Regulus, 1 Algieba, 2 Adhafera, 3 Zosma, 4 Denebola, 5 Rasalas
        [10.14, 11.97, 1.4], [10.33, 19.84, 2.0], [10.28, 23.42, 3.4],
        [11.24, 20.52, 2.6], [11.82, 14.57, 2.1], [9.76, 23.77, 3.9]
      ],
      edges: [[0, 1], [1, 2], [2, 5], [1, 3], [3, 4], [4, 0]]
    },
    {
      id: 'scorpius', nameTh: 'แมงป่อง', priority: 88,
      stars: [
        // 0 Dschubba, 1 Graffias, 2 Antares, 3 epsilon Sco, 4 theta Sco (Sargas), 5 Shaula, 6 kappa Sco
        [16.01, -22.62, 2.3], [16.09, -19.81, 2.6], [16.49, -26.43, 1.0],
        [16.84, -34.29, 2.3], [17.62, -42.99, 1.9], [17.56, -37.10, 1.6], [17.71, -39.03, 2.4]
      ],
      edges: [[0, 2], [1, 2], [2, 3], [3, 4], [4, 6], [6, 5]]
    },
    {
      id: 'sagittarius', nameTh: 'คนยิงธนู (กาน้ำชา)', priority: 78,
      stars: [
        // Teapot: 0 Kaus Australis, 1 Kaus Media, 2 Kaus Borealis, 3 Ascella, 4 Nunki, 5 Alnasl, 6 Phi Sgr, 7 Tau Sgr
        [18.40, -34.38, 1.8], [18.35, -29.83, 2.7], [18.47, -25.42, 2.8], [19.04, -29.88, 2.6],
        [18.92, -26.30, 2.0], [18.10, -30.42, 3.0], [18.76, -27.00, 3.2], [19.12, -27.67, 3.3]
      ],
      edges: [[5, 1], [5, 0], [0, 3], [3, 4], [4, 2], [2, 1], [1, 0], [2, 6], [6, 4], [4, 7], [7, 3]]
    },
    {
      id: 'perseus', nameTh: 'เพอร์เซอุส', priority: 76,
      stars: [
        // 0 Mirfak, 1 Algol, 2 delta Per, 3 gamma Per, 4 zeta Per, 5 epsilon Per
        [3.41, 49.86, 1.8], [3.14, 40.96, 2.1], [3.72, 47.79, 3.0], [3.08, 53.51, 2.9], [3.90, 31.88, 2.9], [3.96, 40.01, 2.9]
      ],
      edges: [[3, 0], [0, 1], [0, 2], [2, 5], [5, 4]]
    },
    {
      id: 'crux', nameTh: 'กางเขนใต้', priority: 84,
      stars: [
        [12.44, -63.10, 0.8], [12.52, -57.11, 1.6], [12.79, -59.69, 1.3], [12.25, -58.75, 2.8]
      ],
      edges: [[0, 1], [2, 3]]
    },
    {
      id: 'cygnus', nameTh: 'หงส์', priority: 75,
      stars: [
        [20.69, 45.28, 1.3], [20.37, 40.26, 2.2], [19.51, 27.96, 3.1], [19.75, 45.13, 2.9], [20.77, 33.97, 2.5]
      ],
      edges: [[0, 1], [1, 2], [3, 1], [1, 4]]
    },
    {
      id: 'lyra', nameTh: 'พิณ (เวกา)', priority: 74,
      stars: [
        // 0 Vega, 1 zeta Lyr, 2 beta Lyr (Sheliak), 3 gamma Lyr (Sulafat), 4 delta2 Lyr
        [18.62, 38.78, 0.03], [18.75, 37.60, 4.3], [18.83, 33.36, 3.5], [18.98, 32.69, 3.2], [18.91, 36.90, 4.3]
      ],
      edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1]]
    },
    {
      id: 'aquila', nameTh: 'นกอินทรี (อัลแตร์)', priority: 72,
      stars: [
        [19.85, 8.87, 0.8], [19.77, 10.61, 2.7], [19.92, 6.41, 3.7], [19.09, 13.86, 3.0]
      ],
      edges: [[1, 0], [0, 2], [1, 3]]
    },
    {
      id: 'pegasus', nameTh: 'ม้าบิน', priority: 70,
      stars: [
        [23.08, 15.21, 2.5], [23.06, 28.08, 2.4], [0.14, 29.09, 2.1], [0.22, 15.18, 2.8]
      ],
      edges: [[0, 1], [1, 2], [2, 3], [3, 0]]
    },
    {
      id: 'bootes', nameTh: 'คนเลี้ยงสัตว์ (อาร์กทูรัส)', priority: 70,
      stars: [
        [14.26, 19.18, -0.05], [14.75, 27.07, 2.4], [15.03, 40.39, 3.5], [14.53, 38.31, 3.0]
      ],
      edges: [[0, 1], [1, 2], [2, 3], [3, 0]]
    },
    {
      id: 'virgo', nameTh: 'หญิงสาว (สไปกา)', priority: 68,
      stars: [
        [13.42, -11.16, 1.0], [12.70, -1.45, 2.7], [13.04, 10.96, 2.8], [12.33, -0.67, 3.9]
      ],
      edges: [[0, 1], [1, 2], [1, 3]]
    },
    {
      id: 'piscis-austrinus', nameTh: 'ปลาทางใต้ (โฟมาลฮอต)', priority: 66,
      stars: [
        [22.96, -29.62, 1.16], [22.64, -32.35, 4.2], [22.14, -32.55, 4.2], [22.52, -27.04, 4.3]
      ],
      edges: [[0, 1], [1, 2], [2, 3], [3, 0]]
    },
    {
      id: 'aquarius', nameTh: 'คนแบกหม้อน้ำ', priority: 60,
      stars: [
        [22.10, -0.32, 2.9], [21.53, -5.57, 2.9], [22.48, -0.02, 3.8], [22.88, -7.58, 3.7], [22.91, -15.82, 3.3]
      ],
      edges: [[1, 0], [0, 2], [2, 3], [3, 4]]
    },
    {
      id: 'cetus', nameTh: 'วาฬ', priority: 58,
      stars: [
        [0.73, -17.99, 2.0], [1.40, -8.18, 3.6], [1.86, -10.33, 3.7], [2.72, 3.24, 3.5], [3.04, 4.09, 2.5]
      ],
      edges: [[0, 1], [1, 2], [2, 3], [3, 4]]
    },
    {
      id: 'grus', nameTh: 'นกกระเรียน', priority: 58,
      stars: [
        [22.14, -46.96, 1.7], [22.71, -46.88, 2.1], [22.01, -39.54, 3.0], [21.89, -37.36, 3.0]
      ],
      edges: [[3, 2], [2, 0], [0, 1]]
    },
    {
      id: 'eridanus', nameTh: 'แม่น้ำ (อาเคอร์นาร์)', priority: 60,
      stars: [
        [1.63, -57.24, 0.46], [2.97, -40.30, 2.9], [3.97, -13.51, 3.0], [5.13, -5.09, 2.8]
      ],
      edges: [[0, 1], [1, 2], [2, 3]]
    },
    {
      id: 'carina', nameTh: 'กระดูกงูเรือ (คาโนปัส)', priority: 68,
      stars: [
        [6.40, -52.70, -0.74], [8.38, -59.51, 1.9], [9.22, -69.72, 1.7]
      ],
      edges: [[0, 1], [1, 2]]
    },
    {
      id: 'centaurus', nameTh: 'คนครึ่งม้า', priority: 66,
      stars: [
        [14.66, -60.83, -0.01], [14.06, -60.37, 0.6], [13.67, -53.47, 2.3], [14.11, -36.37, 2.1]
      ],
      edges: [[0, 1], [1, 2], [2, 3]]
    }
  ];

  // Sample continuous galactic equator (b=0°, l=0°..360° step 10°) -> J2000 [raHours, decDeg]
  const MILKY_WAY_PTS = (() => {
    const pts = [];
    for (let lDeg = 0; lDeg < 360; lDeg += 10) {
      const l = lDeg * DEG_TO_RAD;
      const dl = l - L_NCP;
      const sinDec = Math.cos(NGP_DEC) * Math.sin(dl);
      const dec = Math.asin(clamp(sinDec, -1, 1));
      const y = Math.cos(dl);
      const x = Math.sin(NGP_DEC) * Math.sin(dl);
      const ra = wrap360((NGP_RA + Math.atan2(y, x)) * RAD_TO_DEG) / 15;
      pts.push([ra, dec * RAD_TO_DEG]);
    }
    return pts;
  })();

  function eqToHorizUnitVec(raHours, decDeg, lstHours, latDeg) {
    const ha = (lstHours - raHours) * 15 * DEG_TO_RAD;
    const dec = decDeg * DEG_TO_RAD;
    const lat = latDeg * DEG_TO_RAD;
    const sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(ha);
    const altRad = Math.asin(clamp(sinAlt, -1, 1));
    const yAz = -Math.cos(dec) * Math.sin(ha);
    const xAz = Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(ha);
    const azRad = Math.atan2(yAz, xAz);
    const cosAlt = Math.cos(altRad);
    // Horizontal basis: +X = North, -Y = East (right-handed Z = Zenith)
    return {
      x: cosAlt * Math.cos(azRad),
      y: -cosAlt * Math.sin(azRad),
      z: Math.sin(altRad),
      altDeg: altRad * RAD_TO_DEG,
      azDeg: wrap360(azRad * RAD_TO_DEG)
    };
  }

  function makeStereographicCamera(viewAzDeg, lookAltDeg, w, h) {
    const az = wrap360(viewAzDeg) * DEG_TO_RAD;
    const alt = clamp(lookAltDeg, 10, 75) * DEG_TO_RAD;
    const cosAlt = Math.cos(alt);
    // Forward direction looking out toward (viewAzDeg, lookAltDeg)
    const fx = cosAlt * Math.cos(az);
    const fy = -cosAlt * Math.sin(az);
    const fz = Math.sin(alt);
    // Non-mirrored observer right vector: East relative to forward
    const rx = -Math.sin(az);
    const ry = -Math.cos(az);
    const rz = 0;
    // Up = right x forward (points toward Zenith side)
    const ux = ry * fz - rz * fy;
    const uy = rz * fx - rx * fz;
    const uz = rx * fy - ry * fx;

    const horMargin = Math.min(20, h * 0.11);
    const cx = w * 0.5;
    // Place camera center so Alt=0° horizon sits cleanly near h - horMargin and Alt=90° reaches near top
    const focal = Math.min(w * 0.34, (h - horMargin) * 0.52);
    const cy = h * 0.54;

    return { fx, fy, fz, rx, ry, rz, ux, uy, uz, cx, cy, focal, horY: h - horMargin };
  }

  function projectVecStereographic(v, cam, w, h) {
    const f = v.x * cam.fx + v.y * cam.fy + v.z * cam.fz;
    const r = v.x * cam.rx + v.y * cam.ry + v.z * cam.rz;
    const u = v.x * cam.ux + v.y * cam.uy + v.z * cam.uz;
    if (f <= -0.35) {
      return { sx: NaN, sy: NaN, depth: f, inFront: false, onScreen: false };
    }
    const s = 2 / (1 + f);
    const sx = cam.cx + r * s * cam.focal;
    const sy = cam.cy - u * s * cam.focal;
    const onScreen = sx >= -4 && sx <= w + 4 && sy >= -4 && sy <= h + 4;
    return { sx, sy, depth: f, inFront: true, onScreen };
  }

  /**
   * Exact conformal non-mirrored stereographic projection (equal X/Y focal)
   * matching spherical-astronomy/js/astronomy.js projectObserverInside().
   * Covers full Alt ∈ [0°, 90°] and ±90° horizon arc with zero pancake distortion.
   */
  function projectHorizonStar(raHours, decDeg, lstHours, latDeg, viewAzDeg, w, h, lookAltDeg = 34) {
    const hv = eqToHorizUnitVec(raHours, decDeg, lstHours, latDeg);
    const cam = makeStereographicCamera(viewAzDeg, lookAltDeg, w, h);
    const p = projectVecStereographic(hv, cam, w, h);
    const dAz = wrap180(hv.azDeg - viewAzDeg);
    const visible = p.inFront && hv.altDeg >= -1.0 && p.onScreen;
    return {
      altDeg: hv.altDeg,
      azDeg: hv.azDeg,
      dAz,
      sx: p.sx,
      sy: p.sy,
      depth: p.depth,
      inFront: p.inFront,
      visible
    };
  }

  /**
   * Computes true solar altitude (degrees) at (doy, hourDecimal, latDeg, lonDeg, tzHours).
   */
  function getSolarAltitudeDeg(doy, hourDecimal, latDeg = 15, lonDeg = 100.5, tzHours = 7) {
    const h = ((hourDecimal % 24) + 24) % 24;
    const decl =
      astro && typeof astro.getSunDeclination === 'function'
        ? astro.getSunDeclination(doy)
        : 23.44 * Math.sin(((2 * Math.PI) / 365) * (doy - 81));
    const eqTimeMin =
      astro && typeof astro.getEquationOfTimeMinutes === 'function'
        ? astro.getEquationOfTimeMinutes(doy)
        : 0;
    const ha = ((h - 12) * 15 + (lonDeg - tzHours * 15) + eqTimeMin * 0.25) * DEG_TO_RAD;
    const decR = decl * DEG_TO_RAD;
    const latR = latDeg * DEG_TO_RAD;
    return Math.asin(clamp(Math.sin(decR) * Math.sin(latR) + Math.cos(decR) * Math.cos(latR) * Math.cos(ha), -1, 1)) * RAD_TO_DEG;
  }

  /**
   * Continuous solar-altitude sky lighting (0° / -6° / -12° / -18° IAU twilight thresholds).
   */
  function computeSkyLightingAtHour(doy, hourDecimal, latDeg = 15, lonDeg = 100.5, tzHours = 7) {
    const sunAlt = getSolarAltitudeDeg(doy, hourDecimal, latDeg, lonDeg, tzHours);

    const DAY_TOP = [22, 82, 162], DAY_MID = [62, 134, 212], DAY_HOR = [158, 212, 248];
    const CIV_TOP = [18, 44, 102], CIV_MID = [116, 78, 128], CIV_HOR = [238, 136, 74];
    const NAUT_TOP = [10, 20, 52], NAUT_MID = [38, 36, 82], NAUT_HOR = [122, 62, 88];
    const NIGHT_TOP = [3, 7, 18], NIGHT_MID = [8, 16, 36], NIGHT_HOR = [18, 30, 56];

    let topRgb, midRgb, horRgb, starAlpha, mwAlpha, phase, labelTh;

    if (sunAlt >= 0) {
      const t = clamp(sunAlt / 12, 0, 1);
      topRgb = lerpRgb(CIV_TOP, DAY_TOP, t);
      midRgb = lerpRgb(CIV_MID, DAY_MID, t);
      horRgb = lerpRgb(CIV_HOR, DAY_HOR, t);
      starAlpha = 0;
      mwAlpha = 0;
      phase = 'day';
      labelTh = 'กลางวัน';
    } else if (sunAlt >= -6) {
      const t = clamp(-sunAlt / 6, 0, 1);
      topRgb = lerpRgb(CIV_TOP, NAUT_TOP, t * 0.4);
      midRgb = lerpRgb(CIV_MID, NAUT_MID, t * 0.45);
      horRgb = lerpRgb(CIV_HOR, NAUT_HOR, t * 0.5);
      starAlpha = lerp(0.05, 0.35, t);
      mwAlpha = 0;
      phase = 'civil';
      labelTh = hourDecimal < 12 ? 'สนธยาเช้ามืด' : 'สนธยาพลบค่ำ';
    } else if (sunAlt >= -12) {
      const t = clamp((-sunAlt - 6) / 6, 0, 1);
      topRgb = lerpRgb(lerpRgb(CIV_TOP, NAUT_TOP, 0.4), NAUT_TOP, t);
      midRgb = lerpRgb(lerpRgb(CIV_MID, NAUT_MID, 0.45), NAUT_MID, t);
      horRgb = lerpRgb(lerpRgb(CIV_HOR, NAUT_HOR, 0.5), NAUT_HOR, t);
      starAlpha = lerp(0.35, 0.78, t);
      mwAlpha = lerp(0, 0.4, t);
      phase = 'nautical';
      labelTh = 'สนธยาเดินเรือ';
    } else if (sunAlt >= -18) {
      const t = clamp((-sunAlt - 12) / 6, 0, 1);
      topRgb = lerpRgb(NAUT_TOP, NIGHT_TOP, t);
      midRgb = lerpRgb(NAUT_MID, NIGHT_MID, t);
      horRgb = lerpRgb(NAUT_HOR, NIGHT_HOR, t);
      starAlpha = lerp(0.78, 1.0, t);
      mwAlpha = lerp(0.4, 1.0, t);
      phase = 'astronomical';
      labelTh = 'สนธยาดาราศาสตร์';
    } else {
      topRgb = NIGHT_TOP;
      midRgb = NIGHT_MID;
      horRgb = NIGHT_HOR;
      starAlpha = 1.0;
      mwAlpha = 1.0;
      phase = 'night';
      labelTh = 'กลางคืนมืด';
    }

    return { phase, labelTh, sunAltDeg: sunAlt, topRgb, midRgb, horRgb, starAlpha, mwAlpha };
  }

  function drawCleanHaloText(ctx, text, x, y, color, font, align = 'center', isNv = false, isNight = true) {
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    if (!isNv && !isNight) {
      // Single-pass crisp fill on bright daytime sky (zero ghosted double-stroke)
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
      ctx.restore();
      return;
    }
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = isNv ? 2.6 : 2.8;
    ctx.strokeStyle = isNv ? '#0a0000e6' : '#060b19d9';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function clipSegmentAboveHorizon(va, vb) {
    if (va.z < 0 && vb.z < 0) return null;
    if (va.z >= 0 && vb.z >= 0) return [va, vb];
    const t = clamp(-va.z / (vb.z - va.z), 0, 1);
    const hit = {
      x: va.x + (vb.x - va.x) * t,
      y: va.y + (vb.y - va.y) * t,
      z: 0
    };
    const norm = Math.hypot(hit.x, hit.y, hit.z) || 1;
    hit.x /= norm; hit.y /= norm; hit.z /= norm;
    return va.z >= 0 ? [va, hit] : [hit, vb];
  }

  function traceHorizonCurve(ctx, cam, viewAzDeg, w, h, altDeg = 0) {
    const pts = [];
    const altR = altDeg * DEG_TO_RAD;
    const ca = Math.cos(altR);
    const sa = Math.sin(altR);
    for (let dAz = -96; dAz <= 96; dAz += 4) {
      const az = wrap360(viewAzDeg + dAz) * DEG_TO_RAD;
      const hv = { x: ca * Math.cos(az), y: -ca * Math.sin(az), z: sa };
      const p = projectVecStereographic(hv, cam, w, h);
      if (p.inFront) pts.push(p);
    }
    return pts;
  }

  /**
   * Draws live conformal horizon sky preview synced 1:1 with the Planisphere wheel.
   */
  function renderLiveSkyHorizon(canvas, params = {}) {
    if (!canvas || typeof canvas.getContext !== 'function') return { drawn: false, visibleConstellations: 0 };
    const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { width: 320, height: 190 };
    const w = Math.max(200, Math.round(rect.width || 320));
    const h = Math.max(110, Math.round(rect.height || 190));
    const dpr = Math.max(1, Math.min(2, (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const hemi = params.hemisphere === 'south' ? 'south' : 'north';
    const baseAz = hemi === 'south' ? 180 : 0;
    const viewAzDeg = wrap360(baseAz + (params.panAzDeg || 0));
    const lookAltDeg = Number.isFinite(params.lookAltDeg) ? params.lookAltDeg : 34;
    const latDeg = Number.isFinite(params.observerLatDeg) ? params.observerLatDeg : 15;
    const lonDeg = Number.isFinite(params.observerLonDeg) ? params.observerLonDeg : 100.5;
    const tzHours = Number.isFinite(params.tzOffsetHours) ? params.tzOffsetHours : 7;
    const doy = params.dayOfYear || (astro ? astro.getDayOfYear(params.month || 11, params.day || 20) : 324);
    const hourDec = Number.isFinite(params.hourDecimal) ? params.hourDecimal : 20;
    const lstHours = Number.isFinite(params.lstHours)
      ? params.lstHours
      : (astro ? astro.getSiderealTimeForObserver({
          year: params.year || 2026,
          month: params.month || 11,
          day: params.day || 20,
          hourDecimal: hourDec,
          observerLonDeg: lonDeg,
          tzOffsetHours: tzHours,
          useLongitudeCompensation: params.useLongitudeCompensation !== false
        }) : 22);
    const isNv = Boolean(
      params.nightVision
      || (typeof document !== 'undefined' && document.documentElement?.getAttribute('data-theme') === 'night-vision')
    );
    const cam = makeStereographicCamera(viewAzDeg, lookAltDeg, w, h);
    const lighting = computeSkyLightingAtHour(doy, hourDec, latDeg, lonDeg, tzHours);

    // 1. Sky gradient (aligned along Zenith -> Horizon vertical axis)
    const zPt = projectVecStereographic({ x: 0, y: 0, z: 1 }, cam, w, h);
    const hCenterPt = projectVecStereographic({ x: Math.cos(viewAzDeg * DEG_TO_RAD), y: -Math.sin(viewAzDeg * DEG_TO_RAD), z: 0 }, cam, w, h);
    const gTopY = zPt.inFront ? clamp(zPt.sy, -h * 0.4, h * 0.25) : 0;
    const gBotY = hCenterPt.inFront ? clamp(hCenterPt.sy, h * 0.55, h * 1.15) : h;
    const skyGrad = ctx.createLinearGradient(0, gTopY, 0, gBotY);
    if (isNv) {
      skyGrad.addColorStop(0.0, '#070000');
      skyGrad.addColorStop(0.65, '#120000');
      skyGrad.addColorStop(1.0, '#220000');
    } else {
      skyGrad.addColorStop(0.0, rgbCss(lighting.topRgb));
      skyGrad.addColorStop(0.58, rgbCss(lighting.midRgb));
      skyGrad.addColorStop(1.0, rgbCss(lighting.horRgb));
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Build curved stereographic horizon clip path (sky above Alt=0°)
    const horizonCurve = traceHorizonCurve(ctx, cam, viewAzDeg, w, h, 0);
    ctx.save();
    if (horizonCurve.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(-10, -10);
      ctx.lineTo(w + 10, -10);
      ctx.lineTo(w + 10, horizonCurve[horizonCurve.length - 1].sy);
      for (let i = horizonCurve.length - 1; i >= 0; i -= 1) {
        ctx.lineTo(horizonCurve[i].sx, horizonCurve[i].sy);
      }
      ctx.lineTo(-10, horizonCurve[0].sy);
      ctx.closePath();
      ctx.clip();
    }

    // 3. Real Gaia Milky Way galactic band (Night & 100% scotopic red Night-Vision G=0,B=0)
    drawMilkyWayLayer(ctx, cam, w, h, lstHours, latDeg, isNv ? Math.max(0.75, lighting.mwAlpha) : lighting.mwAlpha, isNv);

    // 4. Curved stereographic Altitude reference arcs (15°, 30°, 60°)
    const placedBoxes = [];
    const overlapsPlaced = (box, gap = 2) => placedBoxes.some((b) => !(
      box.x1 + gap < b.x0 ||
      box.x0 - gap > b.x1 ||
      box.y1 + gap < b.y0 ||
      box.y0 - gap > b.y1
    ));

    ctx.save();
    ctx.setLineDash([3, 4]);
    ctx.lineWidth = 0.85;
    ctx.strokeStyle = isNv ? 'rgba(180, 0, 0, 0.30)' : (lighting.phase === 'day' ? 'rgba(15, 23, 42, 0.16)' : 'rgba(148, 163, 184, 0.18)');
    const tickFont = '500 8.5px Sarabun, sans-serif';
    for (const altTick of [15, 30, 60]) {
      const arc = traceHorizonCurve(ctx, cam, viewAzDeg, w, h, altTick);
      if (arc.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(arc[0].sx, arc[0].sy);
      for (let i = 1; i < arc.length; i += 1) ctx.lineTo(arc[i].sx, arc[i].sy);
      ctx.stroke();
      const lblPt = arc.find((p) => p.sx >= 14 && p.sx <= w - 24 && p.sy >= 12 && p.sy <= h - 24);
      if (lblPt) {
        const tickTxt = `${altTick}°`;
        const isDaySky = !isNv && lighting.phase === 'day';
        const tFont = isDaySky ? '600 9px Sarabun, sans-serif' : tickFont;
        ctx.font = tFont;
        const tw = ctx.measureText(tickTxt).width + 6;
        const ty = clamp(lblPt.sy - 5, 12, h - 24);
        const tickBox = { x0: 11, x1: 14 + tw, y0: ty - 8, y1: ty + 8 };
        if (!overlapsPlaced(tickBox, 2)) {
          placedBoxes.push(tickBox);
          drawCleanHaloText(
            ctx, tickTxt, 14, ty,
            isNv ? 'rgba(220, 0, 0, 0.85)' : (isDaySky ? '#1e293b' : 'rgba(148, 163, 184, 0.75)'),
            tFont, 'left', isNv, lighting.phase !== 'day'
          );
        }
      }
    }
    ctx.restore();

    // 5. Authentic Conformal Constellation Stick Figures + Stars + Priority-Sorted Halo Labels
    let visCount = 0;
    const starVis = isNv ? Math.max(0.75, lighting.starAlpha) : lighting.starAlpha;

    if (starVis > 0.05) {
      const ordered = [...SKY_CONSTELLATIONS].sort((a, b) => (b.priority || 0) - (a.priority || 0));
      const labelCandidates = [];

      for (const con of ordered) {
        const hvStars = con.stars.map(([ra, dec, mag]) => {
          const hv = eqToHorizUnitVec(ra, dec, lstHours, latDeg);
          const p = projectVecStereographic(hv, cam, w, h);
          return { ...hv, ...p, mag };
        });
        const aboveVis = hvStars.filter((s) => s.inFront && s.altDeg >= 0.4 && s.onScreen);
        if (aboveVis.length === 0) continue;
        visCount += 1;

        // Analytically horizon-clipped stick lines (zero spikes to off-screen/below-horizon stars!)
        ctx.save();
        ctx.strokeStyle = isNv
          ? `rgba(200, 0, 0, ${(0.48 * starVis).toFixed(3)})`
          : `rgba(125, 211, 252, ${(0.40 * starVis).toFixed(3)})`;
        ctx.lineWidth = 1.05;
        for (const [a, b] of con.edges) {
          const sa = hvStars[a];
          const sb = hvStars[b];
          if (!sa || !sb) continue;
          const clipped = clipSegmentAboveHorizon(sa, sb);
          if (!clipped) continue;
          const pa = projectVecStereographic(clipped[0], cam, w, h);
          const pb = projectVecStereographic(clipped[1], cam, w, h);
          if (!pa.inFront || !pb.inFront) continue;
          if (!pa.onScreen && !pb.onScreen) continue;
          if (Math.hypot(pa.sx - pb.sx, pa.sy - pb.sy) > Math.max(w, h) * 0.85) continue;
          ctx.beginPath();
          ctx.moveTo(pa.sx, pa.sy);
          ctx.lineTo(pb.sx, pb.sy);
          ctx.stroke();
        }
        ctx.restore();

        // Stars (magnitude-scaled)
        for (const st of aboveVis) {
          const r = clamp(2.8 - st.mag * 0.44, 1.05, 3.3);
          const isPolaris = con.id === 'ursa-minor' && st === hvStars[0];
          ctx.beginPath();
          ctx.arc(st.sx, st.sy, isPolaris ? r + 0.5 : r, 0, Math.PI * 2);
          ctx.fillStyle = isNv
            ? `rgba(255, 0, 0, ${(0.95 * starVis).toFixed(3)})`
            : (isPolaris ? `rgba(253, 224, 71, ${(0.98 * starVis).toFixed(3)})` : `rgba(248, 250, 252, ${(0.96 * starVis).toFixed(3)})`);
          ctx.fill();
        }

        // Queue label candidate (Polaris gets highest priority so it always shows at 15°N North)
        const hasLabelStar = con.labelStar !== undefined && hvStars[con.labelStar]?.inFront && hvStars[con.labelStar].altDeg >= 0.4 && hvStars[con.labelStar].onScreen;
        const lx = hasLabelStar
          ? hvStars[con.labelStar].sx
          : aboveVis.reduce((s, p) => s + p.sx, 0) / aboveVis.length;
        const ly = hasLabelStar
          ? hvStars[con.labelStar].sy - 11
          : aboveVis.reduce((s, p) => s + p.sy, 0) / aboveVis.length - 10;
        labelCandidates.push({
          con,
          lx,
          ly,
          txt: con.labelText || con.nameTh,
          isGold: con.labelStar === 0,
          priority: con.priority || 0
        });
      }

      const conLabelFont = '600 9.5px Sarabun, Kanit, "Noto Sans Thai", "Leelawadee UI", sans-serif';
      ctx.font = conLabelFont;
      for (const lc of labelCandidates) {
        const bw = ctx.measureText(lc.txt).width + 10;
        const bh = 16;
        const px = clamp(lc.lx, bw / 2 + 4, w - bw / 2 - 4);
        const py = clamp(lc.ly, 15, h - 24);
        const box = { x0: px - bw / 2, x1: px + bw / 2, y0: py - bh / 2, y1: py + bh / 2 };
        if (!overlapsPlaced(box, 2)) {
          placedBoxes.push(box);
          drawCleanHaloText(
            ctx, lc.txt, px, py,
            isNv ? '#ff0000' : (lighting.phase === 'day' ? '#0f172a' : (lc.isGold ? '#fde047' : '#bae6fd')),
            conLabelFont,
            'center', isNv, lighting.phase !== 'day'
          );
        }
      }
    }
    ctx.restore(); // end above-horizon clip

    // 6. Natural Distant Multi-Ridge Terrain Silhouette sitting cleanly below the curved horizon
    if (horizonCurve.length >= 2) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-10, h + 10);
      for (let i = 0; i < horizonCurve.length; i += 1) {
        const p = horizonCurve[i];
        const az = (viewAzDeg - 96 + i * 4) * DEG_TO_RAD;
        const elevPx = 2.0
          + 5.2 * Math.pow(0.5 + 0.5 * Math.sin(az * 3.0 + 0.5), 1.8)
          + 3.2 * Math.pow(0.5 + 0.5 * Math.sin(az * 8.0 - 1.2), 1.5);
        ctx.lineTo(p.sx, p.sy - elevPx);
      }
      ctx.lineTo(w + 10, h + 10);
      ctx.closePath();
      ctx.fillStyle = isNv ? '#140000' : (lighting.phase === 'day' ? '#1e293b' : '#060c18');
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(horizonCurve[0].sx, horizonCurve[0].sy);
      for (let i = 1; i < horizonCurve.length; i += 1) {
        ctx.lineTo(horizonCurve[i].sx, horizonCurve[i].sy);
      }
      ctx.strokeStyle = isNv ? 'rgba(200, 0, 0, 0.55)' : 'rgba(56, 189, 248, 0.42)';
      ctx.lineWidth = 1.0;
      ctx.stroke();
      ctx.restore();
    }

    // 7. Dynamic Compass Markers along stereographic horizon (cardinals prioritized, zero overlap)
    const dirs = [
      [0, 'N'], [90, 'E'], [180, 'S'], [270, 'W'],
      [45, 'NE'], [135, 'SE'], [225, 'SW'], [315, 'NW']
    ];
    const placedCompass = [];
    for (const [az, lbl] of dirs) {
      const d = wrap180(az - viewAzDeg);
      if (Math.abs(d) > 88) continue;
      const ar = az * DEG_TO_RAD;
      const p = projectVecStereographic({ x: Math.cos(ar), y: -Math.sin(ar), z: 0 }, cam, w, h);
      if (!p.inFront || p.sx < 12 || p.sx > w - 12) continue;
      const cFont = `${lbl.length === 1 ? '700' : '500'} 10px Sarabun, sans-serif`;
      ctx.font = cFont;
      const cw = ctx.measureText(lbl).width + 6;
      const box = { x0: p.sx - cw / 2, x1: p.sx + cw / 2 };
      const collides = placedCompass.some((b) => !(box.x1 + 6 < b.x0 || box.x0 - 6 > b.x1));
      if (collides) continue;
      placedCompass.push(box);
      drawCleanHaloText(
        ctx, lbl, p.sx, h - 9,
        isNv ? '#ff0000' : (lighting.phase === 'day' ? (lbl.length === 1 ? '#0f172a' : '#334155') : (lbl.length === 1 ? '#6ee7b7' : '#cbd5e1')),
        cFont,
        'center', isNv, lighting.phase !== 'day'
      );
    }

    ctx.restore();
    return {
      drawn: true,
      visibleConstellations: visCount,
      lightingPhase: lighting.phase,
      lightingLabelTh: lighting.labelTh,
      sunAltDeg: lighting.sunAltDeg,
      viewAzDeg: Math.round(viewAzDeg),
      viewDirShort: compassShortFromAz(viewAzDeg),
      viewDirThai: compassThaiFromAz(viewAzDeg)
    };
  }

  const api = {
    SKY_CONSTELLATIONS,
    projectHorizonStar,
    unprojectStereographic,
    horizToEqUnitVec,
    eqToGalacticLB,
    getSolarAltitudeDeg,
    computeSkyLightingAtHour,
    renderLiveSkyHorizon,
    compassShortFromAz,
    compassThaiFromAz
  };
  root.PlanisphereSkyPreview = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);

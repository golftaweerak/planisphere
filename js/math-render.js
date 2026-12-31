(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.PlanisphereMath = api;
  }
}(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  /**
   * Splits a mixed string into plain text and inline $...$ LaTeX segments.
   * Escaped `\$` becomes literal `$`, and unmatched `$` stays plain text.
   * @param {string} text
   * @returns {Array<{type: 'text' | 'math', value: string}>}
   */
  function parseMathSegments(text) {
    const src = String(text == null ? '' : text);
    const segments = [];
    let textBuf = '';
    let i = 0;

    function flushText() {
      if (textBuf.length > 0) {
        segments.push({ type: 'text', value: textBuf });
        textBuf = '';
      }
    }

    while (i < src.length) {
      const ch = src[i];
      if (ch === '\\' && i + 1 < src.length && src[i + 1] === '$') {
        textBuf += '$';
        i += 2;
        continue;
      }
      if (ch === '$') {
        let j = i + 1;
        let foundClose = -1;
        while (j < src.length) {
          if (src[j] === '\\' && j + 1 < src.length) {
            j += 2;
            continue;
          }
          if (src[j] === '$') {
            foundClose = j;
            break;
          }
          j += 1;
        }
        if (foundClose > i + 1) {
          flushText();
          segments.push({ type: 'math', value: src.slice(i + 1, foundClose) });
          i = foundClose + 1;
          continue;
        }
      }
      textBuf += ch;
      i += 1;
    }

    flushText();
    return segments;
  }

  /**
   * Converts a LaTeX math string into a clean plain-text Unicode fallback for offline rendering.
   * @param {string} tex
   * @returns {string}
   */
  function plainFallbackFromTex(tex) {
    return String(tex == null ? '' : tex)
      .replace(/\^\{\\mathrm\{h\}\}\\,/g, 'ʰ ')
      .replace(/\^\{\\mathrm\{h\}\}/g, 'ʰ')
      .replace(/\^\{\\mathrm\{m\}\}\\,/g, 'ᵐ ')
      .replace(/\^\{\\mathrm\{m\}\}/g, 'ᵐ')
      .replace(/\^\{\\mathrm\{s\}\}/g, 'ˢ')
      .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)')
      .replace(/\\(?:mathrm|text|operatorname)\{([^{}]*)\}/g, '$1')
      .replace(/\\Delta\b/g, 'Δ')
      .replace(/\\varphi\b/g, 'φ')
      .replace(/\\phi\b/g, 'φ')
      .replace(/\\circ\b/g, '°')
      .replace(/\\lambda\b/g, 'λ')
      .replace(/\\alpha\b/g, 'α')
      .replace(/\\delta\b/g, 'δ')
      .replace(/\\theta\b/g, 'θ')
      .replace(/\\approx\b/g, '≈')
      .replace(/\\pm\b/g, '±')
      .replace(/\\times\b/g, '×')
      .replace(/\\cdot\b/g, '·')
      .replace(/\\leq?\b/g, '≤')
      .replace(/\\geq?\b/g, '≥')
      .replace(/\\neq\b/g, '≠')
      .replace(/\\(?:,|;|:|quad|qquad)/g, ' ')
      .replace(/[{}]/g, '')
      .replace(/\\/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Checks whether KaTeX is loaded in the browser global scope.
   * @returns {boolean}
   */
  function isKaTeXReady() {
    return typeof window !== 'undefined' && Boolean(window.katex && typeof window.katex.render === 'function');
  }

  /**
   * Renders a pure LaTeX string into a target DOM element with caching and offline fallback.
   * @param {HTMLElement|null} el
   * @param {string} tex
   * @param {{displayMode?: boolean, fallbackText?: string}} [options]
   * @returns {boolean}
   */
  function renderTex(el, tex, options) {
    if (!el) return false;
    const opts = options || {};
    const displayMode = Boolean(opts.displayMode);
    const texStr = String(tex == null ? '' : tex);
    const fallbackText = opts.fallbackText !== undefined ? String(opts.fallbackText) : plainFallbackFromTex(texStr);
    const dispFlag = displayMode ? '1' : '0';

    if (
      el.dataset &&
      el.dataset.lastTex === texStr &&
      el.dataset.katexDone === '1' &&
      el.dataset.katexDisplay === dispFlag
    ) {
      return true;
    }

    if (isKaTeXReady()) {
      window.katex.render(texStr, el, {
        displayMode,
        throwOnError: false,
        strict: 'ignore',
        output: 'htmlAndMathml'
      });
      if (el.dataset) {
        el.dataset.lastTex = texStr;
        el.dataset.katexDone = '1';
        el.dataset.katexDisplay = dispFlag;
      }
      if (el.classList) {
        el.classList.add('has-latex');
        el.classList.toggle('is-latex-display', displayMode);
      }
      return true;
    }

    if (
      typeof window !== 'undefined' &&
      window.GGieMathCore &&
      typeof window.GGieMathCore.renderOfflineTexToHtml === 'function' &&
      typeof el.innerHTML === 'string'
    ) {
      const normalized = texStr
        .replace(/\\dfrac\{/g, '\\frac{')
        .replace(/\\geq\b/g, '\\ge')
        .replace(/\\leq\b/g, '\\le')
        .replace(/\\!/g, '');
      el.innerHTML = window.GGieMathCore.renderOfflineTexToHtml(normalized, displayMode);
      if (el.dataset) {
        el.dataset.lastTex = texStr;
        el.dataset.katexDone = '1';
        el.dataset.katexDisplay = dispFlag;
      }
      if (el.classList) {
        el.classList.add('has-offline-math');
        el.classList.toggle('is-latex-display', displayMode);
      }
      return true;
    }

    el.textContent = fallbackText;
    if (el.dataset) {
      el.dataset.lastTex = texStr;
      el.dataset.katexDone = '0';
      el.dataset.katexDisplay = dispFlag;
    }
    if (el.classList) {
      el.classList.remove('has-latex', 'is-latex-display');
    }
    return false;
  }

  /**
   * Renders all static [data-latex] elements inside a DOM root, preserving fallback text.
   * @param {Document|HTMLElement} [root]
   * @returns {number}
   */
  function renderStaticMath(root) {
    const scope = root || (typeof document !== 'undefined' ? document : null);
    if (!scope || typeof scope.querySelectorAll !== 'function') return 0;
    const nodes = scope.querySelectorAll('[data-latex]');
    let count = 0;
    nodes.forEach((node) => {
      const tex = node.getAttribute('data-latex') || '';
      if (!tex) return;
      const displayMode = node.getAttribute('data-latex-display') === 'true';
      if (node.dataset && node.dataset.fallbackText === undefined) {
        node.dataset.fallbackText = node.textContent;
      }
      const fallbackText = node.dataset && node.dataset.fallbackText !== undefined
        ? node.dataset.fallbackText
        : node.textContent;
      if (renderTex(node, tex, { displayMode, fallbackText })) {
        count += 1;
      }
    });
    return count;
  }

  /**
   * Splits a string into plain text and HMS tokens (e.g. "14h 25m", "05h 55m 10.3s").
   * @param {string} text
   * @returns {Array<{type: 'text', value: string} | {type: 'hms', h: string, m: string, s: string|null}>}
   */
  function parseHmsSegments(text) {
    const src = String(text == null ? '' : text);
    const re = /\b(\d{1,2})h\s*(\d{2})m(?:\s*(\d{1,2}(?:\.\d+)?)s)?\b/g;
    const segments = [];
    let lastIndex = 0;
    let match;
    while ((match = re.exec(src)) !== null) {
      if (match.index > lastIndex) {
        segments.push({ type: 'text', value: src.slice(lastIndex, match.index) });
      }
      segments.push({
        type: 'hms',
        h: match[1],
        m: match[2],
        s: match[3] !== undefined ? match[3] : null
      });
      lastIndex = re.lastIndex;
    }
    if (lastIndex < src.length) {
      segments.push({ type: 'text', value: src.slice(lastIndex) });
    }
    return segments;
  }

  /**
   * Safely renders HMS units (h, m, s) as superscripts without innerHTML, with change caching.
   * @param {HTMLElement|null} el
   * @param {string} rawText
   * @returns {boolean}
   */
  function setHmsRichText(el, rawText) {
    if (!el) return false;
    const str = String(rawText == null ? '' : rawText);
    if (el.dataset && el.dataset.lastHmsRaw === str) {
      return true;
    }
    if (typeof document === 'undefined') {
      el.textContent = str;
      return false;
    }

    const segments = parseHmsSegments(str);
    const hasHms = segments.some((seg) => seg.type === 'hms');
    if (!hasHms) {
      el.textContent = str;
      if (el.dataset) el.dataset.lastHmsRaw = str;
      return false;
    }

    function appendUnit(parent, valStr, unitChar) {
      parent.appendChild(document.createTextNode(valStr));
      const sup = document.createElement('sup');
      sup.className = 'hms-sup';
      sup.textContent = unitChar;
      parent.appendChild(sup);
    }

    el.replaceChildren();
    for (let i = 0; i < segments.length; i += 1) {
      const seg = segments[i];
      if (seg.type === 'text') {
        el.appendChild(document.createTextNode(seg.value));
      } else {
        const grp = document.createElement('span');
        grp.className = 'hms-group';
        appendUnit(grp, seg.h, 'h');
        grp.appendChild(document.createTextNode('\u2009'));
        appendUnit(grp, seg.m, 'm');
        if (seg.s !== null) {
          grp.appendChild(document.createTextNode('\u2009'));
          appendUnit(grp, seg.s, 's');
        }
        el.appendChild(grp);
      }
    }

    if (el.dataset) el.dataset.lastHmsRaw = str;
    return true;
  }

  return {
    parseMathSegments,
    plainFallbackFromTex,
    isKaTeXReady,
    renderTex,
    renderStaticMath,
    parseHmsSegments,
    setHmsRichText
  };
}));

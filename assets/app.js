/* TrimGuard client logic.
   No network calls unless the user verifies a license key. PDFs are read with
   pdf.js and written with pdf-lib entirely in this tab. */

(function () {
  'use strict';

  const PRODUCT_ID = 'sxgzFjgAHvcxcwRrGkIBOQ==';
  const PRODUCT_PERMALINK = 'trimguard-pro';
  const PRODUCT_URL = 'https://akinstun.gumroad.com/l/trimguard-pro';
  const PRICE = '$14';
  const LICENSE_KEY = 'trimguard.license.v1';
  const SPEC_KEY = 'trimguard.spec.v1';
  const FREE_PAGES = 3;

  const PAPERS = {
    white:   { coeff: 0.002252, min: 24, max: 828, label: 'Black ink on white paper' },
    cream:   { coeff: 0.002500, min: 24, max: 776, label: 'Black ink on cream paper' },
    std:     { coeff: 0.002252, min: 72, max: 600, label: 'Standard color on white paper' },
    premium: { coeff: 0.002347, min: 24, max: 828, label: 'Premium color on white paper' }
  };

  const TRIMS = [
    { id: '8.5x11',    w: 8.5,   h: 11,    label: '8.5 × 11 in (coloring books, workbooks)' },
    { id: '8.5x8.5',   w: 8.5,   h: 8.5,   label: '8.5 × 8.5 in (square picture books)' },
    { id: '8.5x6.5',   w: 8.5,   h: 6.5,   label: '8.5 × 6.5 in (landscape)' },
    { id: '8x10',      w: 8,     h: 10,    label: '8 × 10 in' },
    { id: '8x8',       w: 8,     h: 8,     label: '8 × 8 in (square)' },
    { id: '7.5x9.25',  w: 7.5,   h: 9.25,  label: '7.5 × 9.25 in' },
    { id: '7x10',      w: 7,     h: 10,    label: '7 × 10 in' },
    { id: '6.14x9.21', w: 6.14,  h: 9.21,  label: '6.14 × 9.21 in' },
    { id: '6x9',       w: 6,     h: 9,     label: '6 × 9 in (novels, journals)' },
    { id: '5.5x8.5',   w: 5.5,   h: 8.5,   label: '5.5 × 8.5 in (digest)' },
    { id: '5.25x8',    w: 5.25,  h: 8,     label: '5.25 × 8 in' },
    { id: '5x8',       w: 5,     h: 8,     label: '5 × 8 in (pocket)' },
    { id: '8.27x11.69', w: 8.27, h: 11.69, label: '8.27 × 11.69 in (A4)' }
  ];

  const BLEED = 0.125;
  const SAFE_COVER = 0.625;
  const SAFE_INTERIOR = 0.5;
  const SPINE_TEXT_MIN = 79;
  const SPINE_TEXT_INSET = 0.0625;
  const TOL = 0.02;

  const state = { trim: '8.5x11', pages: 52, paper: 'white', bleed: true, gutter: 'left', view: 'cover' };

  const pro = { active: false, demo: false, key: '', email: '' };

  window.__tgErrors = [];
  window.addEventListener('error', (e) => window.__tgErrors.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => window.__tgErrors.push('rejection: ' + String(e.reason)));

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* ---------- small helpers ---------- */

  const inFmt = (v) => v.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
  const in2 = (v) => v.toFixed(2);
  const mm = (v) => (v * 25.4).toFixed(1);
  const px = (v) => Math.round(v * 300).toLocaleString('en-US');
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const trimById = (id) => TRIMS.find((t) => t.id === id) || TRIMS[0];

  function gutterFor(pages) {
    if (pages <= 150) return 0.375;
    if (pages <= 300) return 0.5;
    if (pages <= 500) return 0.625;
    if (pages <= 700) return 0.75;
    return 0.875;
  }

  function spec() {
    const t = trimById(state.trim);
    const paper = PAPERS[state.paper];
    const pages = clamp(Math.round(state.pages) || 24, 4, 1000);
    const b = state.bleed ? BLEED : 0;
    const spine = pages * paper.coeff;
    const coverW = t.w * 2 + spine + b * 2;
    const coverH = t.h + b * 2;
    const intW = t.w + b;
    const intH = t.h + b * 2;
    return {
      trim: t, paper, pages, bleed: state.bleed, gutterSide: state.gutter,
      spine, coverW, coverH, intW, intH,
      trimW: t.w, trimH: t.h,
      gutter: gutterFor(pages),
      outside: state.bleed ? 0.375 : 0.25
    };
  }

  /* ---------- spec form ---------- */

  const els = {};

  function cacheEls() {
    els.trim = $('#trim');
    els.pages = $('#pages');
    els.paper = $('#paper');
    els.bleedYes = $('#bleedYes');
    els.bleedNo = $('#bleedNo');
    els.gutterSide = $('#gutterSide');
    els.gutterField = $('#gutterField');
    els.diagram = $('#diagram');
    els.figureList = $('#figureList');
    els.warnings = $('#warnings');
    els.sheetMeta = $('#sheetMeta');
    els.legend = $('#legend');
    els.tabCover = $('#tabCover');
    els.tabPage = $('#tabPage');
    els.pagesHint = $('#pagesHint');
  }

  function fillTrimSelect() {
    els.trim.innerHTML = TRIMS
      .map((t) => '<option value="' + t.id + '">' + t.label + '</option>')
      .join('');
  }

  function readSpecIntoForm() {
    els.trim.value = state.trim;
    els.pages.value = String(state.pages);
    els.paper.value = state.paper;
    (state.bleed ? els.bleedYes : els.bleedNo).checked = true;
    els.gutterSide.value = state.gutter;
  }

  function persistSpec() {
    try { localStorage.setItem(SPEC_KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }

  function restoreSpec() {
    try {
      const raw = localStorage.getItem(SPEC_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && typeof saved === 'object') {
        if (TRIMS.some((t) => t.id === saved.trim)) state.trim = saved.trim;
        if (Number.isFinite(saved.pages)) state.pages = saved.pages;
        if (PAPERS[saved.paper]) state.paper = saved.paper;
        if (typeof saved.bleed === 'boolean') state.bleed = saved.bleed;
        if (saved.gutter === 'left' || saved.gutter === 'right') state.gutter = saved.gutter;
        if (saved.view === 'cover' || saved.view === 'page') state.view = saved.view;
      }
    } catch (e) { /* ignore a broken value */ }
  }

  function onSpecChange() {
    state.trim = els.trim.value;
    state.pages = clamp(Number(els.pages.value) || 24, 4, 1000);
    state.paper = els.paper.value;
    state.bleed = els.bleedYes.checked;
    state.gutter = els.gutterSide.value;
    persistSpec();
    renderSpec();
    refreshPreflight();
  }

  function refreshPreflight() {
    if (!pf.doc) return;
    pf.spec = spec();
    pf.mode = detectMode();
    buildReport();
    drawOverlay();
    updateCaption();
    measureInk(pf.current, pf.token);
  }

  function setView(view) {
    state.view = view;
    persistSpec();
    els.tabCover.setAttribute('aria-pressed', String(view === 'cover'));
    els.tabPage.setAttribute('aria-pressed', String(view === 'page'));
    els.tabCover.classList.toggle('is-active', view === 'cover');
    els.tabPage.classList.toggle('is-active', view === 'page');
    renderSpec();
    refreshPreflight();
  }

  /* ---------- figures ---------- */

  function figureRow(label, value, sub, flag) {
    return '<div' + (flag ? ' class="is-flag"' : '') + '>'
      + '<dt>' + label + '</dt>'
      + '<dd>' + value + '</dd>'
      + (sub ? '<dd class="sub">' + sub + '</dd>' : '')
      + '</div>';
  }

  function renderFigures(s) {
    const rows = [];
    if (state.view === 'cover') {
      rows.push(figureRow('Spine width', inFmt(s.spine) + ' in',
        mm(s.spine) + ' mm · ' + s.pages + ' × ' + s.paper.coeff + ' in'));
      rows.push(figureRow('Full cover', in2(s.coverW) + ' × ' + in2(s.coverH) + ' in',
        px(s.coverW) + ' × ' + px(s.coverH) + ' px at 300 DPI'));
      rows.push(figureRow('Front cover (trim)', in2(s.trimW) + ' × ' + in2(s.trimH) + ' in',
        px(s.trimW) + ' × ' + px(s.trimH) + ' px at 300 DPI'));
      rows.push(figureRow('Text safe zone', SAFE_COVER + ' in inside trim',
        'KDP asks for 0.25 in. This tool recommends 0.625 in'));
      rows.push(figureRow('Barcode zone', '2 × 1.2 in',
        '0.25 in above the bottom trim, 0.25 in left of the spine'));
      rows.push(figureRow('Spine text', s.pages >= SPINE_TEXT_MIN ? 'Allowed' : 'Not allowed',
        s.pages >= SPINE_TEXT_MIN
          ? '0.0625 in clear of each fold'
          : 'KDP prints spine text from 79 pages up', s.pages < SPINE_TEXT_MIN));
    } else {
      rows.push(figureRow(s.bleed ? 'Page with bleed' : 'Page, no bleed',
        inFmt(s.intW) + ' × ' + inFmt(s.intH) + ' in',
        px(s.intW) + ' × ' + px(s.intH) + ' px at 300 DPI'));
      rows.push(figureRow('Inside (gutter) margin', inFmt(s.gutter) + ' in',
        'Required for ' + gutterRange(s.pages) + ' pages'));
      rows.push(figureRow('Outside margin', inFmt(s.outside) + ' in',
        s.bleed ? 'Minimum 0.375 in when the page bleeds' : 'Minimum 0.25 in without bleed'));
      rows.push(figureRow('Text safe zone', SAFE_INTERIOR + ' in inside trim',
        'TrimGuard recommendation, keeps art off the cut'));
      rows.push(figureRow('Trim size', in2(s.trimW) + ' × ' + in2(s.trimH) + ' in',
        s.bleed ? 'Page is ' + BLEED + ' in wider and 0.25 in taller' : 'Page box equals the trim'));
    }
    els.figureList.innerHTML = rows.join('');
  }

  function gutterRange(pages) {
    if (pages <= 150) return '24 to 150';
    if (pages <= 300) return '151 to 300';
    if (pages <= 500) return '301 to 500';
    if (pages <= 700) return '501 to 700';
    return '701 to 828';
  }

  function renderWarnings(s) {
    const out = [];
    const p = s.paper;
    if (s.pages < p.min || s.pages > p.max) {
      out.push(['warn', p.label + ' runs from ' + p.min + ' to ' + p.max + ' pages. KDP will not accept ' + s.pages + '.']);
    }
    if (s.pages % 2) {
      out.push(['info', 'KDP prints an even page count, so ' + s.pages + ' pages becomes ' + (s.pages + 1) + '. The figures above use ' + s.pages + '.']);
    }
    if (!s.bleed) {
      out.push(['warn', 'Every KDP cover needs 0.125 in bleed. Without it the cover figures here are 0.25 in short in each direction.']);
    }
    if (s.pages < SPINE_TEXT_MIN) {
      out.push(['info', 'Leave the spine blank: spine text is only printed from 79 pages up. At ' + s.pages + ' pages the spine is ' + inFmt(s.spine) + ' in.']);
    }
    if (s.spine < 0.25) {
      out.push(['info', 'A spine under 0.25 in is thin enough that fold variance of 0.0625 in a side matters. Keep the spine clear of text and art.']);
    }
    els.warnings.innerHTML = out.map((w) => '<li class="kind-' + w[0] + '">' + w[1] + '</li>').join('');
  }

  /* ---------- diagram ---------- */

  function svgText(x, y, text, opts) {
    const o = opts || {};
    return '<text x="' + x + '" y="' + y + '" text-anchor="' + (o.anchor || 'middle') + '"'
      + ' font-family="IBM Plex Mono, monospace" font-size="' + (o.size || 0.44) + '"'
      + ' fill="' + (o.fill || '#5d6560') + '"'
      + (o.rotate ? ' transform="rotate(' + o.rotate + ' ' + x + ' ' + y + ')"' : '')
      + '>' + text + '</text>';
  }

  function cropMarks(x, y, w, h, ext) {
    const e = ext;
    const arm = 0.09;
    const seg = [];
    const corners = [[x, y, -1, -1], [x + w, y, 1, -1], [x, y + h, -1, 1], [x + w, y + h, 1, 1]];
    corners.forEach((c) => {
      seg.push('<path d="M' + (c[0] + c[2] * arm) + ' ' + c[1] + 'H' + (c[0] + c[2] * e)
        + 'M' + c[0] + ' ' + (c[1] + c[3] * arm) + 'V' + (c[1] + c[3] * e) + '"'
        + ' stroke="#1a1f20" stroke-width="0.012" fill="none"/>');
    });
    return seg.join('');
  }

  function dimensionH(x1, x2, y, label, fs) {
    return '<path d="M' + x1 + ' ' + y + 'H' + x2 + 'M' + x1 + ' ' + (y - 0.07) + 'V' + (y + 0.07)
      + 'M' + x2 + ' ' + (y - 0.07) + 'V' + (y + 0.07) + '" stroke="#5d6560" stroke-width="0.008" fill="none"/>'
      + svgText((x1 + x2) / 2, y + 0.34, label, { size: fs });
  }

  function dimensionV(x, y1, y2, label, fs) {
    return '<path d="M' + x + ' ' + y1 + 'V' + y2 + 'M' + (x - 0.07) + ' ' + y1 + 'H' + (x + 0.07)
      + 'M' + (x - 0.07) + ' ' + y2 + 'H' + (x + 0.07) + '" stroke="#5d6560" stroke-width="0.008" fill="none"/>'
      + svgText(x + 0.18, (y1 + y2) / 2, label, { size: fs, rotate: -90, anchor: 'middle' });
  }

  function coverDiagram(s) {
    const pad = 0.62;
    const W = s.coverW + pad * 2.6;
    const H = s.coverH + pad * 2 + 0.62;
    const x = pad, y = pad;
    const b = s.bleed ? BLEED : 0;
    const tx = x + b, ty = y + b;
    const tw = s.coverW - 2 * b, th = s.coverH - 2 * b;
    const foldA = tx + (tw - s.spine) / 2;
    const foldB = foldA + s.spine;
    const safeIn = SAFE_COVER;
    const fs = W * 0.0285;
    const parts = [];

    parts.push('<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Cover spread diagram for '
      + in2(s.coverW) + ' by ' + in2(s.coverH) + ' inches, spine ' + inFmt(s.spine) + ' inches">');

    parts.push('<rect x="' + x + '" y="' + y + '" width="' + s.coverW + '" height="' + s.coverH + '" fill="#f7f7f1"/>');
    parts.push('<rect x="' + tx + '" y="' + ty + '" width="' + (foldA - tx) + '" height="' + th + '" fill="#ecece3"/>');
    parts.push('<rect x="' + foldA + '" y="' + ty + '" width="' + s.spine + '" height="' + th + '" fill="#e2dcc9"/>');
    parts.push('<rect x="' + foldB + '" y="' + ty + '" width="' + (tx + tw - foldB) + '" height="' + th + '" fill="#f7f7f1"/>');

    if (s.bleed) {
      parts.push('<rect x="' + (x + 0.012) + '" y="' + (y + 0.012) + '" width="' + (s.coverW - 0.024)
        + '" height="' + (s.coverH - 0.024) + '" fill="none" stroke="#2fbfcd" stroke-width="0.018" stroke-dasharray="0.09 0.07"/>');
    }
    parts.push('<rect x="' + tx + '" y="' + ty + '" width="' + tw + '" height="' + th
      + '" fill="none" stroke="#1a1f20" stroke-width="0.016"/>');
    parts.push('<path d="M' + foldA + ' ' + ty + 'V' + (ty + th) + 'M' + foldB + ' ' + ty + 'V' + (ty + th)
      + '" stroke="#e2337f" stroke-width="0.014" stroke-dasharray="0.07 0.05" fill="none"/>');
    parts.push('<rect x="' + (tx + safeIn) + '" y="' + (ty + safeIn) + '" width="' + (tw - safeIn * 2)
      + '" height="' + (th - safeIn * 2) + '" fill="none" stroke="#e2337f" stroke-width="0.012" stroke-dasharray="0.05 0.06"/>');

    const bc = { x: foldA - 0.25 - 2, y: ty + th - 0.25 - 1.2, w: 2, h: 1.2 };
    if (bc.x > tx + 0.2) {
      parts.push('<rect x="' + bc.x + '" y="' + bc.y + '" width="' + bc.w + '" height="' + bc.h
        + '" fill="none" stroke="#e0a41c" stroke-width="0.012" stroke-dasharray="0.05 0.05"/>');
      parts.push(svgText(bc.x + bc.w / 2, bc.y + bc.h / 2, 'barcode', { size: fs * 0.95, fill: '#a2760f' }));
    }

    parts.push(cropMarks(tx, ty, tw, th, 0.3));

    parts.push(svgText(tx + (foldA - tx) / 2, ty + th / 2, 'back cover', { size: fs }));
    parts.push(svgText(foldB + (tx + tw - foldB) / 2, ty + th / 2, 'front cover', { size: fs }));
    parts.push(svgText((foldA + foldB) / 2, y - 0.12, 'spine ' + inFmt(s.spine) + ' in', { size: fs * 0.92, fill: '#a8245c' }));
    parts.push('<path d="M' + foldA + ' ' + (y - 0.06) + 'V' + (ty - 0.02) + 'M' + foldB + ' ' + (y - 0.06) + 'V' + (ty - 0.02)
      + '" stroke="#a8245c" stroke-width="0.008"/>');

    parts.push(dimensionH(x, x + s.coverW, y + s.coverH + 0.34,
      in2(s.coverW) + ' in wide, ' + px(s.coverW) + ' px at 300 DPI', fs));
    parts.push(dimensionV(x + s.coverW + 0.34, y, y + s.coverH,
      in2(s.coverH) + ' in tall', fs));

    parts.push('</svg>');
    return parts.join('');
  }

  function pageDiagram(s) {
    const pad = 0.66;
    const W = s.intW + pad * 2.4;
    const H = s.intH + pad * 2 + 0.6;
    const x = pad, y = pad;
    const b = s.bleed ? BLEED : 0;
    const insideLeft = s.gutterSide === 'left';
    const tx = insideLeft ? x : x + b;
    const ty = y + b;
    const tw = s.intW - b;
    const th = s.intH - 2 * b;
    const out = s.outside;
    const gut = s.gutter;
    const boxL = tx + (insideLeft ? gut : out);
    const boxR = tx + tw - (insideLeft ? out : gut);
    const fs = W * 0.03;
    const parts = [];

    parts.push('<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Interior page diagram for '
      + inFmt(s.intW) + ' by ' + inFmt(s.intH) + ' inches">');

    parts.push('<rect x="' + x + '" y="' + y + '" width="' + s.intW + '" height="' + s.intH + '" fill="#f7f7f1"/>');

    if (s.bleed) {
      parts.push('<rect x="' + (x + 0.012) + '" y="' + (y + 0.012) + '" width="' + (s.intW - 0.024)
        + '" height="' + (s.intH - 0.024) + '" fill="none" stroke="#2fbfcd" stroke-width="0.018" stroke-dasharray="0.09 0.07"/>');
    }
    parts.push('<rect x="' + tx + '" y="' + ty + '" width="' + tw + '" height="' + th
      + '" fill="none" stroke="#1a1f20" stroke-width="0.016"/>');

    const gutterRect = insideLeft
      ? { x: tx, y: ty, w: gut, h: th }
      : { x: tx + tw - gut, y: ty, w: gut, h: th };
    parts.push('<rect x="' + gutterRect.x + '" y="' + gutterRect.y + '" width="' + gutterRect.w
      + '" height="' + gutterRect.h + '" fill="#e0a41c" fill-opacity="0.16"/>');
    parts.push('<rect x="' + boxL + '" y="' + (ty + out) + '" width="' + (boxR - boxL)
      + '" height="' + (th - out * 2) + '" fill="none" stroke="#e0a41c" stroke-width="0.014" stroke-dasharray="0.06 0.05"/>');
    parts.push('<rect x="' + (tx + SAFE_INTERIOR) + '" y="' + (ty + SAFE_INTERIOR) + '" width="' + (tw - SAFE_INTERIOR * 2)
      + '" height="' + (th - SAFE_INTERIOR * 2) + '" fill="none" stroke="#e2337f" stroke-width="0.012" stroke-dasharray="0.05 0.06"/>');

    parts.push(cropMarks(tx, ty, tw, th, 0.3));

    parts.push(svgText(gutterRect.x + gutterRect.w / 2, ty + th / 2, 'gutter ' + inFmt(gut) + ' in',
      { size: fs * 0.85, rotate: -90, fill: '#a2760f' }));

    parts.push(dimensionH(x, x + s.intW, y + s.intH + 0.34,
      inFmt(s.intW) + ' in, ' + px(s.intW) + ' px at 300 DPI', fs));
    parts.push(dimensionV(x + s.intW + 0.34, y, y + s.intH, inFmt(s.intH) + ' in', fs));

    parts.push('</svg>');
    return parts.join('');
  }

  function renderSpec() {
    const s = spec();
    els.sheetMeta.textContent = in2(s.trimW) + ' × ' + in2(s.trimH) + ' in, ' + s.pages + ' pages, '
      + s.paper.label.replace(' on ', ' / ');
    els.diagram.innerHTML = state.view === 'cover' ? coverDiagram(s) : pageDiagram(s);
    renderFigures(s);
    renderWarnings(s);
    els.pagesHint.textContent = s.paper.label + ': ' + s.paper.min + ' to ' + s.paper.max + ' pages.';
  }

  /* ---------- license ---------- */

  function loadLicense() {
    try {
      const raw = localStorage.getItem(LICENSE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && saved.key) {
        pro.active = true;
        pro.key = saved.key;
        pro.email = saved.email || '';
      }
    } catch (e) { /* ignore */ }
  }

  function paintLicense() {
    const btn = $('#licenseButton');
    if (!btn) return;
    btn.textContent = pro.active ? 'License: Pro' : 'License: Free';
    const stateEl = $('#licenseState');
    if (stateEl) {
      stateEl.textContent = pro.active
        ? (pro.demo ? 'License: Pro, demo mode in this tab only.' : 'License: Pro, unlocked on this browser.')
        : 'License: Free, previewing pages 1 to ' + FREE_PAGES + '.';
    }
    $$('[data-pro]').forEach((b) => b.classList.toggle('is-locked', !pro.active));
  }

  function openLicense(message) {
    const dialog = $('#licenseDialog');
    const lead = $('#dialogLead');
    lead.textContent = message || ('One payment of ' + PRICE + ', no subscription. Paste the license key from your Gumroad receipt.');
    const status = $('#dialogStatus');
    status.textContent = '';
    status.className = 'dialog-status';
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    $('#licenseKey').focus();
  }

  function requirePro(message) {
    if (pro.active) return true;
    openLicense(message);
    return false;
  }

  async function verifyKey() {
    const input = $('#licenseKey');
    const status = $('#dialogStatus');
    const key = input.value.trim();
    if ($('#demoMode').checked) {
      pro.active = true; pro.demo = true; pro.key = key || 'demo';
      status.textContent = 'Pro unlocked in this tab only. Reload and it goes back to Free.';
      status.className = 'dialog-status ok';
      paintLicense(); refreshReportLock(); return;
    }
    if (!key) {
      status.textContent = 'Paste the key from your Gumroad receipt first.';
      status.className = 'dialog-status bad';
      input.focus();
      return;
    }
    status.textContent = 'Checking the key with Gumroad';
    status.className = 'dialog-status';
    const button = $('#verifyButton');
    button.disabled = true;
    try {
      const body = new URLSearchParams();
      body.set('product_id', PRODUCT_ID);
      body.set('license_key', key);
      body.set('increment_uses_count', 'false');
      const res = await fetch('https://api.gumroad.com/v2/licenses/verify', { method: 'POST', body });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json) {
        status.textContent = 'Gumroad answered with an error (' + res.status + '). Try again in a moment.';
        status.className = 'dialog-status bad';
        return;
      }
      if (!json.success) {
        status.textContent = 'That key was not recognised for this product. Check it against your receipt.';
        status.className = 'dialog-status bad';
        return;
      }
      const purchase = json.purchase || {};
      void PRODUCT_PERMALINK;
      if (purchase.refunded || purchase.chargebacked || purchase.subscription_cancelled) {
        status.textContent = 'This purchase was refunded or reversed, so the key no longer unlocks Pro.';
        status.className = 'dialog-status bad';
        return;
      }
      pro.active = true; pro.demo = false; pro.key = key; pro.email = purchase.email || '';
      try {
        localStorage.setItem(LICENSE_KEY, JSON.stringify({ key: key, email: pro.email, at: new Date().toISOString() }));
      } catch (e) { /* private mode */ }
      status.textContent = 'Pro unlocked' + (pro.email ? ' for ' + pro.email : '') + '. It stays on this browser.';
      status.className = 'dialog-status ok';
      paintLicense(); refreshReportLock();
    } catch (err) {
      status.textContent = 'Could not reach Gumroad from this browser. Check the connection and try again.';
      status.className = 'dialog-status bad';
    } finally {
      button.disabled = false;
    }
  }

  function refreshReportLock() {
    if (!pf.doc) return;
    buildReport();
    $$('.page-btn').forEach((b) => {
      const n = Number(b.dataset.page);
      if (!pro.active && n > FREE_PAGES) b.setAttribute('aria-disabled', 'true');
      else b.removeAttribute('aria-disabled');
    });
  }

  /* ---------- preflight state ---------- */

  const pf = { file: null, doc: null, mode: 'interior', pages: [], current: 1, spec: null, token: 0, ink: null };

  function setBusy(on, line, percent) {
    $('#dropIdle').hidden = on;
    $('#dropBusy').hidden = !on;
    $('#dropError').hidden = true;
    if (on) {
      $('#busyLine').textContent = line || 'Reading the file';
      const meter = $('#meter');
      const fill = $('#meterFill');
      const pc = typeof percent === 'number' ? percent : 0;
      meter.setAttribute('aria-valuenow', String(Math.round(pc)));
      fill.style.width = pc + '%';
    }
  }

  function showError(title, body) {
    $('#drop').hidden = false;
    $('#dropIdle').hidden = true;
    $('#dropBusy').hidden = true;
    $('#dropError').hidden = false;
    $('#errTitle').textContent = title;
    $('#errBody').textContent = body;
    $('#pfBody').hidden = true;
  }

  async function handleFile(file) {
    if (!file) return;
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isPdf) {
      showError('That file is not a PDF', 'TrimGuard reads print ready PDFs only. Export your interior or cover as PDF and drop it again.');
      return;
    }
    if (file.size > 650 * 1024 * 1024) {
      showError('That file is over 650MB', 'KDP itself caps uploads at 650MB. Compress the PDF and try again.');
      return;
    }
    if (!window.pdfjsLib) {
      showError('The PDF reader did not load', 'The script comes from a CDN. Check the connection, then reload the page.');
      return;
    }

    pf.file = file;
    pf.doc = null;
    pf.pages = [];
    pf.current = 1;
    pf.spec = spec();
    setBusy(true, 'Opening ' + file.name, 4);

    try {
      const buffer = await file.arrayBuffer();
      const task = pdfjsLib.getDocument({ data: buffer, isEvalSupported: false });
      const doc = await task.promise;
      pf.doc = doc;
      setBusy(true, 'Measuring page boxes', 12);
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const vp = page.getViewport({ scale: 1 });
        pf.pages.push({ n: i, w: vp.width / 72, h: vp.height / 72, rotate: page.rotate || 0 });
        if (i % 8 === 0 || i === doc.numPages) {
          const pc = 12 + (i / doc.numPages) * 78;
          setBusy(true, 'Measuring page ' + i + ' of ' + doc.numPages, pc);
          await tick();
        }
      }
      pf.mode = detectMode();
      buildReport();
      $('#pfBody').hidden = false;
      $('#pageTotal').textContent = String(doc.numPages);
      setBusy(false);
      $('#drop').hidden = true;
      await showPage(1);
    } catch (err) {
      const name = err && err.name ? err.name : '';
      if (name === 'PasswordException') {
        showError('This PDF is locked', 'KDP also rejects password protected files. Remove the password in your PDF editor and drop it again.');
      } else if (name === 'InvalidPDFException') {
        showError('This file is not a readable PDF', 'The file may be damaged or only partly downloaded. Try another export.');
      } else {
        showError('That file could not be read', (err && err.message ? err.message : 'The PDF reader stopped part way through.') + ' Nothing was sent anywhere.');
      }
    }
  }

  function detectMode() {
    const first = pf.pages[0];
    if (!first) return 'interior';
    const s = pf.spec;
    const cover = Math.abs(first.w - s.coverW) + Math.abs(first.h - s.coverH);
    const page = Math.abs(first.w - s.intW) + Math.abs(first.h - s.intH);
    if (pf.pages.length === 1 && cover < page) return 'cover';
    if (pf.pages.length === 1 && cover < 1.2) return 'cover';
    return 'interior';
  }

  function expected() {
    const s = pf.spec || spec();
    return pf.mode === 'cover'
      ? { w: s.coverW, h: s.coverH, label: 'cover spread' }
      : { w: s.intW, h: s.intH, label: 'interior page' };
  }

  function pageStatus(p) {
    const e = expected();
    const dw = p.w - e.w;
    const dh = p.h - e.h;
    const worst = Math.max(Math.abs(dw), Math.abs(dh));
    const swapped = Math.abs(p.w - e.h) < TOL && Math.abs(p.h - e.w) < TOL;
    if (swapped) return { kind: 'bad', text: 'Landscape', dw, dh };
    if (worst > 0.1) return { kind: 'bad', text: 'Wrong size', dw, dh };
    if (worst > TOL) return { kind: 'warn', text: 'Off spec', dw, dh };
    return { kind: 'ok', text: 'Matches', dw, dh };
  }

  function buildReport() {
    const e = expected();
    const rows = pf.pages.map((p) => {
      const st = pageStatus(p);
      const d = Math.abs(st.dw) >= Math.abs(st.dh) ? st.dw : st.dh;
      const diff = Math.abs(d) < 0.0005 ? '0' : (d > 0 ? '+' : '') + d.toFixed(3);
      const locked = !pro.active && p.n > FREE_PAGES;
      return '<tr' + (p.n === pf.current ? ' class="is-current"' : '') + '>'
        + '<td><button type="button" class="page-btn" data-page="' + p.n + '"'
        + (locked ? ' aria-disabled="true" title="Pro draws every page. Free covers pages 1 to ' + FREE_PAGES + '."' : '')
        + ' aria-label="Page ' + p.n + ', ' + p.w.toFixed(3) + ' by ' + p.h.toFixed(3) + ' inches, ' + st.text + '">'
        + '<span>' + p.n + '</span>'
        + '<span>' + p.w.toFixed(3) + '</span>'
        + '<span>' + p.h.toFixed(3) + '</span>'
        + '<span>' + diff + '</span>'
        + '<span class="status ' + st.kind + '">' + st.text + '</span>'
        + '</button></td></tr>';
    });
    $('#reportBody').innerHTML = rows.join('');
    const bad = pf.pages.filter((p) => pageStatus(p).kind === 'bad').length;
    const warn = pf.pages.filter((p) => pageStatus(p).kind === 'warn').length;
    $('#reportTitle').textContent = 'Page report, ' + pf.pages.length + ' page' + (pf.pages.length === 1 ? '' : 's');
    const sizeNote = bad ? bad + ' page' + (bad === 1 ? ' is' : 's are') + ' not the size the spec asks for'
      : (warn ? warn + ' page' + (warn === 1 ? ' is' : 's are') + ' slightly off the spec' : 'every page matches the spec');
    const lockNote = pro.active ? '' : ' Rows ' + (FREE_PAGES + 1) + ' to ' + pf.pages.length + ' open with Pro.';
    $('#reportSub').textContent = e.label + ' spec ' + e.w.toFixed(3) + ' × ' + e.h.toFixed(3) + ' in. '
      + sizeNote.charAt(0).toUpperCase() + sizeNote.slice(1) + '.' + (pf.pages.length > FREE_PAGES ? lockNote : '');
    $$('.page-btn').forEach((b) => {
      b.addEventListener('click', () => {
        const n = Number(b.dataset.page);
        if (!pro.active && n > FREE_PAGES) {
          openLicense('The free check draws the guides on pages 1 to ' + FREE_PAGES + ' and measures every page. Pro draws every page and unlocks the fix and templates.');
          return;
        }
        showPage(n);
      });
    });
    renderSuggestion();
  }

  function near(a, b) { return Math.abs(a - b) <= TOL; }

  function matchSuggestion() {
    const first = pf.pages[0];
    if (!first) return null;
    const s = pf.spec || spec();
    for (const t of TRIMS) {
      if (near(first.w, t.w) && near(first.h, t.h)) {
        return { trim: t.id, bleed: false, pages: pf.pages.length, label: 'Set the spec to ' + in2(t.w) + ' × ' + in2(t.h) + ' in, no bleed, ' + pf.pages.length + ' pages' };
      }
      if (near(first.w, t.w + BLEED) && near(first.h, t.h + BLEED * 2)) {
        return { trim: t.id, bleed: true, pages: pf.pages.length, label: 'Set the spec to ' + in2(t.w) + ' × ' + in2(t.h) + ' in with bleed, ' + pf.pages.length + ' pages' };
      }
    }
    void s;
    return null;
  }

  function renderSuggestion() {
    const button = $('#matchButton');
    const suggestion = matchSuggestion();
    const s = pf.spec || spec();
    const already = suggestion && suggestion.trim === state.trim && suggestion.bleed === state.bleed && suggestion.pages === s.pages;
    pf.suggestion = suggestion;
    if (!suggestion || already) {
      button.hidden = true;
      return;
    }
    button.hidden = false;
    button.textContent = suggestion.label;
  }

  /* ---------- rendering ---------- */

  function pageInches(n) {
    const p = pf.pages[n - 1];
    return p ? { w: p.w, h: p.h } : { w: 8.5, h: 11 };
  }

  async function showPage(n) {
    if (!pf.doc) return;
    if (!pro.active && n > FREE_PAGES) {
      openLicense('The free check draws the guides on pages 1 to ' + FREE_PAGES + '. Pro draws every page.');
      return;
    }
    const token = ++pf.token;
    pf.current = n;
    pf.ink = null;
    $('#pageCurrent').textContent = String(n);
    $('#prevPage').disabled = n <= 1;
    $('#nextPage').disabled = n >= pf.pages.length;
    $$('.page-btn').forEach((b) => {
      const row = b.closest('tr');
      if (row) row.classList.toggle('is-current', Number(b.dataset.page) === n);
    });
    $('#pageFacts').innerHTML = '<div><dt>Reading page</dt><dd>' + n + '</dd></div>';

    const page = await pf.doc.getPage(n);
    if (token !== pf.token) return;
    const base = page.getViewport({ scale: 1 });
    const stage = $('#canvasStack');
    const available = Math.max(240, stage.clientWidth - 40);
    const scale = Math.min(available / base.width, 1.6);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const canvas = $('#pdfCanvas');
    const overlay = $('#overlayCanvas');
    const vp = page.getViewport({ scale: scale * dpr });
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    overlay.width = canvas.width;
    overlay.height = canvas.height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    if (token !== pf.token) return;

    drawOverlay();
    updateCaption();
    measureInk(n, token);
  }

  function drawOverlay() {
    const overlay = $('#overlayCanvas');
    const ctx = overlay.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = overlay.width / dpr;
    const H = overlay.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!pf.doc) return;
    const s = pf.spec || spec();
    const dims = pageInches(pf.current);
    const k = W / dims.w;
    const on = {};
    guideInputs().forEach((i) => { on[i.dataset.guide] = i.checked; });

    function rect(r, stroke, dash, width) {
      ctx.save();
      ctx.setLineDash(dash || []);
      ctx.lineWidth = width || 1.4;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = (width || 1.4) + 2;
      ctx.strokeRect(r.x * k, r.y * k, r.w * k, r.h * k);
      ctx.restore();
      ctx.save();
      ctx.setLineDash(dash || []);
      ctx.lineWidth = width || 1.4;
      ctx.strokeStyle = stroke;
      ctx.strokeRect(r.x * k, r.y * k, r.w * k, r.h * k);
      ctx.restore();
    }

    function label(text, x, y, color, align) {
      ctx.save();
      ctx.font = '500 11px "IBM Plex Mono", monospace';
      ctx.textAlign = align || 'left';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.strokeText(text, x * k, y * k);
      ctx.fillStyle = color;
      ctx.fillText(text, x * k, y * k);
      ctx.restore();
    }

    const b = s.bleed ? BLEED : 0;

    if (pf.mode === 'cover') {
      const trim = { x: b, y: b, w: dims.w - b * 2, h: dims.h - b * 2 };
      const safe = { x: trim.x + SAFE_COVER, y: trim.y + SAFE_COVER, w: trim.w - SAFE_COVER * 2, h: trim.h - SAFE_COVER * 2 };
      const foldA = trim.x + (trim.w - s.spine) / 2;
      const foldB = foldA + s.spine;
      if (on.bleed) rect({ x: 0.01, y: 0.01, w: dims.w - 0.02, h: dims.h - 0.02 }, '#2fbfcd', [7, 5], 1.2);
      if (on.trim) rect(trim, '#12171a', [], 1.6);
      if (on.safe) {
        rect(safe, '#e2337f', [5, 4], 1.2);
        label('text safe ' + SAFE_COVER + ' in', safe.x + 0.04, safe.y + 0.18, '#c01f66');
      }
      if (on.spine) {
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = '#e2337f';
        ctx.lineWidth = 1.2;
        [foldA, foldB].forEach((x) => {
          ctx.beginPath(); ctx.moveTo(x * k, trim.y * k); ctx.lineTo(x * k, (trim.y + trim.h) * k); ctx.stroke();
        });
        ctx.restore();
        label('spine ' + inFmt(s.spine) + ' in', foldA + s.spine / 2, trim.y + trim.h * 0.5, '#c01f66', 'center');
      }
      if (on.margin) {
        const bc = { x: foldA - 0.25 - 2, y: trim.y + trim.h - 0.25 - 1.2, w: 2, h: 1.2 };
        if (bc.x > trim.x + 0.1) {
          rect(bc, '#b8860b', [4, 4], 1.1);
          label('barcode', bc.x + bc.w / 2, bc.y + bc.h / 2, '#8a6408', 'center');
        }
      }
    } else {
      const insideLeft = s.gutterSide === 'left';
      const trim = { x: insideLeft ? 0 : b, y: b, w: dims.w - b, h: dims.h - b * 2 };
      const gut = s.gutter;
      const out = s.outside;
      const boxL = trim.x + (insideLeft ? gut : out);
      const boxR = trim.x + trim.w - (insideLeft ? out : gut);
      const box = { x: boxL, y: trim.y + out, w: boxR - boxL, h: trim.h - out * 2 };
      const safe = { x: trim.x + SAFE_INTERIOR, y: trim.y + SAFE_INTERIOR, w: trim.w - SAFE_INTERIOR * 2, h: trim.h - SAFE_INTERIOR * 2 };
      if (on.bleed && b) rect({ x: 0.01, y: 0.01, w: dims.w - 0.02, h: dims.h - 0.02 }, '#2fbfcd', [7, 5], 1.2);
      if (on.trim) rect(trim, '#12171a', [], 1.6);
      if (on.margin) {
        rect(box, '#b8860b', [6, 4], 1.2);
        label('min margins', box.x + 0.05, box.y + 0.18, '#8a6408');
      }
      if (on.safe) {
        rect(safe, '#e2337f', [5, 4], 1.2);
        label('text safe ' + SAFE_INTERIOR + ' in', safe.x + 0.04, safe.y + 0.18, '#c01f66');
      }
      if (on.spine) {
        const gr = insideLeft ? { x: trim.x, y: trim.y, w: gut, h: trim.h } : { x: trim.x + trim.w - gut, y: trim.y, w: gut, h: trim.h };
        ctx.save();
        ctx.fillStyle = 'rgba(224,164,28,0.16)';
        ctx.fillRect(gr.x * k, gr.y * k, gr.w * k, gr.h * k);
        ctx.restore();
        label('gutter ' + inFmt(gut) + ' in', gr.x + gr.w / 2, trim.y + trim.h / 2, '#8a6408', 'center');
      }
    }

    const edge = pf.mode === 'cover' ? 'Cover spread' : 'Interior page';
    label(edge + ', ' + (s.bleed ? 'bleed on' : 'no bleed'), 0.06, dims.h - 0.1, '#3b4441');
  }

  function guideInputs() { return $$('#guideToggles input'); }

  function updateCaption() {
    const p = pf.pages[pf.current - 1];
    if (!p) return;
    const st = pageStatus(p);
    const e = expected();
    const bits = [
      'Page ' + p.n + ' of ' + pf.pages.length,
      p.w.toFixed(3) + ' × ' + p.h.toFixed(3) + ' in',
      st.kind === 'ok' ? 'matches the ' + e.label + ' spec' : st.text + ' against ' + e.w.toFixed(3) + ' × ' + e.h.toFixed(3) + ' in'
    ];
    $('#viewerCaption').textContent = bits.join(', ');
  }

  /* ---------- ink measurement ---------- */

  function measureInk(n, token) {
    const facts = [
      ['Page size', pageInches(n).w.toFixed(3) + ' × ' + pageInches(n).h.toFixed(3) + ' in'],
      ['Expected', expected().w.toFixed(3) + ' × ' + expected().h.toFixed(3) + ' in']
    ];
    const renderFacts = () => {
      if (token !== undefined && token !== pf.token) return;
      const bits = facts.slice();
      if (pf.ink) {
        bits.push(['Ink bounds', inkSummary(pf.ink)]);
      }
      $('#pageFacts').innerHTML = bits
        .map((f) => '<div><dt>' + f[0] + '</dt><dd>' + f[1] + '</dd></div>')
        .join('');
    };
    renderFacts();

    scanInk(n).then((ink) => {
      if (token !== undefined && token !== pf.token) return;
      pf.ink = ink;
      renderFacts();
      imageStats(n).then((img) => {
        if (token !== undefined && token !== pf.token) return;
        if (img) {
          const row = document.createElement('div');
          row.innerHTML = '<dt>Largest image</dt><dd>~' + Math.round(img.dpi) + ' DPI over '
            + Math.round(img.coverage * 100) + '%</dd>';
          $('#pageFacts').appendChild(row);
        }
      }).catch(() => {});
    }).catch(() => {});
  }

  function inkSummary(ink) {
    const s = pf.spec || spec();
    if (!ink) return 'blank page';
    const dims = pageInches(pf.current);
    const b = s.bleed ? BLEED : 0;
    const insideLeft = s.gutterSide === 'left';
    let trim;
    if (pf.mode === 'cover') trim = { x: b, y: b, w: dims.w - b * 2, h: dims.h - b * 2 };
    else trim = { x: insideLeft ? 0 : b, y: b, w: dims.w - b, h: dims.h - b * 2 };
    const cl = ink.x0 - trim.x;
    const cr = (trim.x + trim.w) - ink.x1;
    const ct = ink.y0 - trim.y;
    const cb = (trim.y + trim.h) - ink.y1;
    const min = Math.min(cl, cr, ct, cb);
    const side = min === cl ? 'left' : min === cr ? 'right' : min === ct ? 'top' : 'bottom';
    if (min < -0.005) {
      if (pf.mode === 'cover') return 'full bleed, ink reaches the page edge';
      const outsideEdge = side === 'top' || side === 'bottom' || ((side === 'left') !== insideLeft);
      return outsideEdge ? 'bleed art on the ' + side + ' edge' : 'ink crosses the gutter trim';
    }
    const need = pf.mode === 'cover' ? 0.25
      : (side === 'left' || side === 'right')
        ? ((side === 'left') === insideLeft ? s.gutter : s.outside)
        : s.outside;
    const flag = min < need - 0.005 ? ' (below the ' + need + ' in minimum)' : '';
    return min.toFixed(2) + ' in at ' + side + flag;
  }

  async function scanInk(n) {
    const page = await pf.doc.getPage(n);
    const vp = page.getViewport({ scale: 1 });
    const maxSide = 640;
    const scale = Math.min(1, maxSide / Math.max(vp.width, vp.height));
    const v = page.getViewport({ scale });
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(v.width));
    c.height = Math.max(1, Math.round(v.height));
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: v }).promise;
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let minX = c.width, minY = c.height, maxX = -1, maxY = -1;
    for (let y = 0; y < c.height; y++) {
      const row = y * c.width * 4;
      for (let x = 0; x < c.width; x++) {
        const i = row + x * 4;
        if (data[i + 3] > 12 && (data[i] < 246 || data[i + 1] < 246 || data[i + 2] < 246)) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return null;
    const dims = { w: vp.width / 72, h: vp.height / 72 };
    return {
      x0: (minX / c.width) * dims.w,
      x1: ((maxX + 1) / c.width) * dims.w,
      y0: (minY / c.height) * dims.h,
      y1: ((maxY + 1) / c.height) * dims.h
    };
  }

  async function imageStats(n) {
    const page = await pf.doc.getPage(n);
    const ops = await page.getOperatorList();
    const OPS = pdfjsLib.OPS;
    let ctm = [1, 0, 0, 1, 0, 0];
    const stack = [];
    const mul = (m, o) => [
      m[0] * o[0] + m[2] * o[1], m[1] * o[0] + m[3] * o[1],
      m[0] * o[2] + m[2] * o[3], m[1] * o[2] + m[3] * o[3],
      m[0] * o[4] + m[2] * o[5] + m[4], m[1] * o[4] + m[3] * o[5] + m[5]
    ];
    let best = null;
    const vp = page.getViewport({ scale: 1 });
    const area = vp.width * vp.height;
    for (let i = 0; i < ops.fnArray.length; i++) {
      const fn = ops.fnArray[i];
      const a = ops.argsArray[i];
      if (fn === OPS.save) stack.push(ctm);
      else if (fn === OPS.restore) ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
      else if (fn === OPS.transform) ctm = mul(ctm, a);
      else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
        let iw = 0, ih = 0;
        if (fn === OPS.paintImageXObject) { iw = a[1]; ih = a[2]; }
        else if (a[0] && a[0].width) { iw = a[0].width; ih = a[0].height; }
        const wPt = Math.hypot(ctm[0], ctm[1]);
        const hPt = Math.hypot(ctm[2], ctm[3]);
        if (iw > 0 && wPt > 0) {
          const dpi = iw / (wPt / 72);
          const coverage = (wPt * hPt) / area;
          if (!best || coverage > best.coverage) best = { dpi, coverage };
        }
      }
    }
    if (!best || best.coverage < 0.03) return null;
    return best;
  }

  /* ---------- pro: fix all pages ---------- */

  async function fixAllPages() {
    if (!requirePro('Fixing every page and exporting a new PDF is a Pro tool.')) return;
    if (!pf.file) return;
    const button = $('#fixButton');
    const label = $('#fixButton .btn-label');
    button.disabled = true;
    label.textContent = 'Fixing page 1 of ' + pf.pages.length;
    try {
      const src = await pf.file.arrayBuffer();
      const source = await PDFLib.PDFDocument.load(src);
      const out = await PDFLib.PDFDocument.create();
      const s = pf.spec || spec();
      const b = s.bleed ? BLEED : 0;
      const targetW = (s.trimW + b) * 72;
      const targetH = (s.trimH + b * 2) * 72;
      const inset = SAFE_INTERIOR * 72;
      const availW = targetW - inset * 2;
      const availH = targetH - inset * 2;
      let moved = 0;
      for (let i = 0; i < source.getPageCount(); i++) {
        label.textContent = 'Fixing page ' + (i + 1) + ' of ' + source.getPageCount();
        if (i % 3 === 0) await tick();
        const srcPage = source.getPage(i);
        const size = srcPage.getSize();
        let ink = null;
        try { ink = await scanInk(i + 1); } catch (e) { ink = null; }
        const dims = { w: size.width / 72, h: size.height / 72 };
        const insideLeft = s.gutterSide === 'left';
        const targetWIn = targetW / 72;
        const targetHIn = targetH / 72;
        const exactTarget = near(dims.w, targetWIn) && near(dims.h, targetHIn);
        const trimOnly = near(dims.w, s.trimW) && near(dims.h, s.trimH) && b > 0;
        let scale = 1, dx = 0, dy = 0;
        if (!exactTarget && trimOnly) {
          dx = (insideLeft ? 0 : b) * 72;
          dy = b * 72;
          moved++;
        } else if (!exactTarget) {
          const hasMargin = ink && (ink.x1 - ink.x0) < dims.w - 0.02 && (ink.y1 - ink.y0) < dims.h - 0.02;
          const insetIn = inset / 72;
          const alreadyClear = ink
            && ink.x0 >= insetIn - 0.005 && ink.x1 <= targetWIn - insetIn + 0.005
            && ink.y0 >= insetIn - 0.005 && ink.y1 <= targetHIn - insetIn + 0.005;
          if (hasMargin && !alreadyClear) {
            const inkW = (ink.x1 - ink.x0) * 72;
            const inkH = (ink.y1 - ink.y0) * 72;
            scale = Math.min(availW / inkW, availH / inkH, 1);
            const inkLeft = ink.x0 * 72;
            const inkBottom = (dims.h - ink.y1) * 72;
            dx = inset + (availW - inkW * scale) / 2 - inkLeft * scale;
            dy = inset + (availH - inkH * scale) / 2 - inkBottom * scale;
            moved++;
          }
        }
        const embedded = await out.embedPage(srcPage, { left: 0, bottom: 0, right: size.width, top: size.height });
        const page = out.addPage([targetW, targetH]);
        page.drawPage(embedded, {
          x: dx,
          y: dy,
          width: size.width * scale,
          height: size.height * scale
        });
      }
      out.setTitle('TrimGuard fixed interior');
      out.setProducer('TrimGuard');
      const bytes = await out.save();
      const name = 'trimguard_fixed_' + s.trim.id + '_' + s.pages + 'p.pdf';
      download(new Blob([bytes], { type: 'application/pdf' }), name);
      $('#licenseState').textContent = 'Fixed PDF saved: ' + name + '. ' + (moved
        ? moved + ' page' + (moved === 1 ? '' : 's') + ' adjusted to sit on the trim inside the ' + SAFE_INTERIOR + ' in safe area'
        : 'every page already sat inside the ' + SAFE_INTERIOR + ' in safe area')
        + ', all pages set to ' + (Math.round((s.trimW + b) * 1000) / 1000) + ' × '
        + (Math.round((s.trimH + b * 2) * 1000) / 1000) + ' in.';
    } catch (err) {
      $('#licenseState').textContent = 'The fix stopped: ' + (err && err.message ? err.message : 'the PDF writer failed') + '. The original file is untouched.';
    } finally {
      button.disabled = false;
      label.textContent = 'Fix all pages to the safe area';
    }
  }

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  /* ---------- pro: templates ---------- */

  function coverGeometry(s) {
    const b = s.bleed ? BLEED : 0;
    const W = s.coverW * 72, H = s.coverH * 72;
    const trim = { x: b * 72, y: b * 72, w: (s.coverW - b * 2) * 72, h: (s.coverH - b * 2) * 72 };
    const foldA = trim.x + (trim.w - s.spine * 72) / 2;
    const foldB = foldA + s.spine * 72;
    const safe = SAFE_COVER * 72;
    return { W, H, trim, foldA, foldB, safe, b: b * 72 };
  }

  async function templatePdf() {
    if (!requirePro('Cover templates are a Pro export.')) return;
    const stateEl = $('#licenseState');
    stateEl.textContent = 'Building the cover template';
    try {
      const name = await buildTemplatePdf();
      stateEl.textContent = 'Cover template saved: ' + name;
    } catch (err) {
      stateEl.textContent = 'The template export stopped: ' + (err && err.message ? err.message : 'the PDF writer failed') + '.';
    }
  }

  async function buildTemplatePdf() {
    const s = spec();
    const g = coverGeometry(s);
    const { PDFDocument, rgb } = PDFLib;
    const doc = await PDFDocument.create();
    const page = doc.addPage([g.W, g.H]);
    const ink = rgb(0.08, 0.1, 0.1);
    const pink = rgb(0.886, 0.2, 0.498);
    const gold = rgb(0.88, 0.64, 0.11);
    page.drawRectangle({ x: g.trim.x, y: g.trim.y, width: g.trim.w, height: g.trim.h, borderColor: ink, borderWidth: 0.7 });
    page.drawRectangle({
      x: g.trim.x + g.safe, y: g.trim.y + g.safe,
      width: g.trim.w - g.safe * 2, height: g.trim.h - g.safe * 2,
      borderColor: pink, borderWidth: 0.6, borderDashArray: [6, 4]
    });
    [g.foldA, g.foldB].forEach((x) => {
      page.drawLine({ start: { x, y: g.trim.y }, end: { x, y: g.trim.y + g.trim.h }, color: pink, thickness: 0.6, dashArray: [5, 4] });
    });
    const bc = { x: g.foldA - 18 - 144, y: g.trim.y + 18, w: 144, h: 86.4 };
    if (bc.x > g.trim.x + 4) {
      page.drawRectangle({ x: bc.x, y: bc.y, width: bc.w, height: bc.h, borderColor: gold, borderWidth: 0.6, borderDashArray: [4, 4] });
    }
    const mark = 0.3 * 72;
    [[g.trim.x, g.trim.y, -1, -1], [g.trim.x + g.trim.w, g.trim.y, 1, -1],
      [g.trim.x, g.trim.y + g.trim.h, -1, 1], [g.trim.x + g.trim.w, g.trim.y + g.trim.h, 1, 1]].forEach((c) => {
      page.drawLine({ start: { x: c[0] - c[2] * 0, y: c[1] }, end: { x: c[0] + c[2] * mark, y: c[1] }, color: ink, thickness: 0.5 });
      page.drawLine({ start: { x: c[0], y: c[1] }, end: { x: c[0], y: c[1] + c[3] * mark }, color: ink, thickness: 0.5 });
    });
    const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    const text = (t, x, y, size, color) => page.drawText(t, { x, y, size, font, color: color || ink });
    text('TrimGuard cover template', g.b + 6, g.H - g.b - 14, 9, ink);
    text('Full cover ' + in2(s.coverW) + ' x ' + in2(s.coverH) + ' in at 300 DPI (' + px(s.coverW) + ' x ' + px(s.coverH) + ' px)', g.b + 6, g.H - g.b - 26, 7, rgb(0.4, 0.43, 0.42));
    text('Trim ' + in2(s.trimW) + ' x ' + in2(s.trimH) + ' in, spine ' + inFmt(s.spine) + ' in, bleed ' + BLEED + ' in', g.b + 6, g.b + 8, 7, rgb(0.4, 0.43, 0.42));
    text('Text safe ' + SAFE_COVER + ' in inside trim', g.trim.x + g.safe + 4, g.trim.y + g.trim.h - g.safe + 6, 7, pink);
    text('fold', g.foldA - 12, g.trim.y + g.trim.h / 2, 6, pink);
    doc.setTitle('TrimGuard cover template ' + s.trim.id + ' ' + s.pages + 'p');
    const bytes = await doc.save();
    const name = 'trimguard_cover_' + s.trim.id + '_' + s.pages + 'p.pdf';
    download(new Blob([bytes], { type: 'application/pdf' }), name);
    return name;
  }

  async function templatePng() {
    if (!requirePro('Cover templates are a Pro export.')) return;
    const stateEl = $('#licenseState');
    stateEl.textContent = 'Rendering the PNG at 300 DPI';
    const s = spec();
    const g = coverGeometry(s);
    const dpi = 300;
    const c = document.createElement('canvas');
    c.width = Math.round(s.coverW * dpi);
    c.height = Math.round(s.coverH * dpi);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    const k = dpi / 72;
    const stroke = (x, y, w, h, color, dash, width) => {
      ctx.save();
      ctx.setLineDash(dash || []);
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.strokeRect(x * k, (s.coverH * 72 - y - h) * k, w * k, h * k);
      ctx.restore();
    };
    stroke(g.trim.x, g.trim.y, g.trim.w, g.trim.h, '#141a1a', [], 2);
    stroke(g.trim.x + g.safe, g.trim.y + g.safe, g.trim.w - g.safe * 2, g.trim.h - g.safe * 2, '#e2337f', [18, 12], 1.5);
    ctx.save();
    ctx.setLineDash([15, 12]);
    ctx.strokeStyle = '#e2337f';
    ctx.lineWidth = 1.5;
    [g.foldA, g.foldB].forEach((x) => {
      ctx.beginPath();
      ctx.moveTo(x * k, (s.coverH * 72 - g.trim.y - g.trim.h) * k);
      ctx.lineTo(x * k, (s.coverH * 72 - g.trim.y) * k);
      ctx.stroke();
    });
    ctx.restore();
    const bc = { x: g.foldA - 18 - 144, y: g.trim.y + 18, w: 144, h: 86.4 };
    if (bc.x > g.trim.x + 4) stroke(bc.x, bc.y, bc.w, bc.h, '#b8860b', [12, 12], 1.2);
    ctx.save();
    ctx.font = '600 ' + Math.round(0.13 * dpi) + 'px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#141a1a';
    ctx.fillText('TrimGuard ' + in2(s.coverW) + ' x ' + in2(s.coverH) + ' in, spine ' + inFmt(s.spine) + ' in', 0.18 * dpi, 0.3 * dpi);
    ctx.restore();
    c.toBlob((blob) => {
      const name = 'trimguard_cover_' + s.trim.id + '_' + s.pages + 'p.png';
      if (blob) {
        download(blob, name);
        stateEl.textContent = 'Cover template saved: ' + name;
      } else {
        stateEl.textContent = 'The PNG could not be written in this browser. Try the PDF template instead.';
      }
    }, 'image/png');
  }

  /* ---------- wiring ---------- */

  function wire() {
    fillTrimSelect();
    readSpecIntoForm();
    renderSpec();

    els.trim.addEventListener('change', onSpecChange);
    els.paper.addEventListener('change', onSpecChange);
    els.pages.addEventListener('input', onSpecChange);
    els.pages.addEventListener('blur', () => { els.pages.value = String(state.pages); });
    [els.bleedYes, els.bleedNo].forEach((r) => r.addEventListener('change', onSpecChange));
    els.gutterSide.addEventListener('change', onSpecChange);
    $('#pagesDown').addEventListener('click', () => { state.pages = clamp(state.pages - 2, 4, 1000); els.pages.value = String(state.pages); persistSpec(); renderSpec(); refreshPreflight(); });
    $('#pagesUp').addEventListener('click', () => { state.pages = clamp(state.pages + 2, 4, 1000); els.pages.value = String(state.pages); persistSpec(); renderSpec(); refreshPreflight(); });
    els.tabCover.addEventListener('click', () => setView('cover'));
    els.tabPage.addEventListener('click', () => setView('page'));

    // license
    $('#licenseButton').addEventListener('click', () => openLicense());
    $('#footLicense').addEventListener('click', (e) => { e.preventDefault(); openLicense(); });
    const buy = $('#buyLink');
    buy.href = PRODUCT_URL;
    buy.textContent = 'Get a key for ' + PRICE;
    $('#verifyButton').addEventListener('click', verifyKey);
    $('#closeLicense').addEventListener('click', () => { $('#licenseDialog').close(); });
    $('#licenseKey').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); verifyKey(); }
    });
    $('#licenseForm').addEventListener('submit', (e) => { e.preventDefault(); });

    // preflight
    const drop = $('#drop');
    const input = $('#file');
    $('#browse').addEventListener('click', () => input.click());
    $('#errRetry').addEventListener('click', () => {
      $('#dropError').hidden = true;
      $('#dropIdle').hidden = false;
      input.value = '';
      input.click();
    });
    input.addEventListener('change', () => handleFile(input.files && input.files[0]));
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => {
      e.preventDefault(); drop.classList.add('is-over');
    }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => {
      e.preventDefault(); drop.classList.remove('is-over');
    }));
    drop.addEventListener('drop', (e) => {
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleFile(f);
    });
    $('#prevPage').addEventListener('click', () => { if (pf.current > 1) showPage(pf.current - 1); });
    $('#nextPage').addEventListener('click', () => {
      if (pf.current < pf.pages.length) showPage(pf.current + 1);
    });
    guideInputs().forEach((i) => i.addEventListener('change', drawOverlay));
    $('#fixButton').addEventListener('click', fixAllPages);
    $('#matchButton').addEventListener('click', () => {
      const sug = pf.suggestion;
      if (!sug) return;
      state.trim = sug.trim;
      state.bleed = sug.bleed;
      state.pages = sug.pages;
      readSpecIntoForm();
      persistSpec();
      renderSpec();
      refreshPreflight();
    });
    $('#templatePdfButton').addEventListener('click', templatePdf);
    $('#templatePngButton').addEventListener('click', templatePng);
    $('#resetButton').addEventListener('click', () => {
      pf.file = null; pf.doc = null; pf.pages = []; pf.ink = null; pf.token++;
      $('#pfBody').hidden = true;
      $('#drop').hidden = false;
      setBusy(false);
      input.value = '';
    });

    window.addEventListener('resize', () => {
      if (!pf.doc) return;
      clearTimeout(pf.resizeTimer);
      pf.resizeTimer = setTimeout(() => showPage(pf.current), 220);
    });

    // license dialog close resets status
    $('#licenseDialog').addEventListener('close', () => {
      $('#dialogStatus').textContent = '';
      $('#dialogStatus').className = 'dialog-status';
    });
  }

  function init() {
    cacheEls();
    loadLicense();
    if (window.pdfjsLib) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }
    wire();
    paintLicense();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

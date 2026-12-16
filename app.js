/* ============================================================
   GasLab — Presentasi Interaktif Persamaan Gas
   Logika aplikasi: routing, identitas, teori, simulasi, kalkulator,
   contoh soal, kuis, dan integrasi PhET.
   ============================================================ */
(() => {
  'use strict';

  /* ---------------------------------------------------------
     Utilitas dasar
     --------------------------------------------------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const icon = (name, cls = 'icon') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  const store = {
    get(key, fallback = null) {
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* abaikan */ }
    }
  };

  const R_GAS = 0.082; // L·atm/(mol·K)
  const numberFormats = new Map();
  function fmt(value, decimals = 2) {
    if (!Number.isFinite(value)) return '—';
    if (!numberFormats.has(decimals)) {
      numberFormats.set(decimals, new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: decimals, maximumFractionDigits: decimals
      }));
    }
    return numberFormats.get(decimals).format(value);
  }
  function fmtAuto(value) {
    if (!Number.isFinite(value)) return '—';
    const abs = Math.abs(value);
    if (abs !== 0 && (abs >= 1e7 || abs < 1e-4)) {
      return value.toExponential(2).replace('.', ',');
    }
    const decimals = abs >= 1000 ? 1 : abs >= 100 ? 2 : abs >= 1 ? 3 : 4;
    return new Intl.NumberFormat('id-ID', { maximumFractionDigits: decimals }).format(value);
  }
  function parseLocaleNumber(raw) {
    let s = String(raw ?? '').trim().replace(/\s+/g, '');
    if (!s) return NaN;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
    if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return NaN;
    return Number(s);
  }

  /* ---------------------------------------------------------
     Toast
     --------------------------------------------------------- */
  const toastEl = $('#toast');
  let toastTimer = null;
  function toast(message, tone = '') {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.className = 'show' + (tone ? ' ' + tone : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.className = tone; }, 3000);
  }

  /* ---------------------------------------------------------
     Identitas penyusun (tetap)
     --------------------------------------------------------- */
  const PROFILE = { nama: 'Muhammad Fathurrahmansyah', nim: '50426617', kelas: '1IA01' };

  function slugPart(value) {
    return String(value)
      .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'X';
  }
  function submissionTitle(p) {
    return `PersamaanGas_${slugPart(p.nim)}_${slugPart(p.nama)}`;
  }
  function applyProfile() {
    $$('[data-profile]').forEach(el => {
      const key = el.getAttribute('data-profile');
      if (key in PROFILE) el.textContent = PROFILE[key];
    });
    const title = submissionTitle(PROFILE);
    $$('[data-submission-title]').forEach(el => { el.textContent = title; });
    document.title = `${title} — Presentasi Interaktif Persamaan Gas`;
  }


  /* ---------------------------------------------------------
     Layar penuh
     --------------------------------------------------------- */
  const btnFullscreen = $('#btnFullscreen');
  if (btnFullscreen) {
    btnFullscreen.addEventListener('click', async () => {
      try {
        if (!document.fullscreenElement) {
          if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
          else toast('Browser ini tidak mendukung mode layar penuh.', 'warn');
        } else {
          await document.exitFullscreen();
        }
      } catch (err) {
        toast('Mode layar penuh tidak diizinkan oleh browser.', 'warn');
      }
    });
  }
  document.addEventListener('fullscreenchange', () => {
    if (!btnFullscreen) return;
    const on = !!document.fullscreenElement;
    btnFullscreen.title = on ? 'Keluar dari layar penuh' : 'Layar penuh';
    btnFullscreen.setAttribute('aria-label', on ? 'Keluar dari layar penuh' : 'Masuk layar penuh');
  });

  /* ---------------------------------------------------------
     Routing antar bagian
     --------------------------------------------------------- */
  const SECTION_ORDER = ['pendahuluan', 'teori', 'simulasi', 'contoh', 'kuis', 'kesimpulan'];
  const VIEW_LABELS = {
    menu: 'Menu Utama', pendahuluan: '01 · Pendahuluan', teori: '02 · Teori',
    simulasi: '03 · Simulasi', contoh: '04 · Contoh Soal', kuis: '05 · Kuis', kesimpulan: '06 · Kesimpulan'
  };
  const VISITED_KEY = 'gaslab_visited_v1';
  let visited = new Set((store.get(VISITED_KEY, []) || []).filter(v => SECTION_ORDER.includes(v)));
  let currentView = 'home';

  function parseHash() {
    const h = (location.hash || '#menu').replace(/^#\/?/, '').toLowerCase();
    if (h === '' || h === 'menu' || h === 'home') return 'home';
    return SECTION_ORDER.includes(h) ? h : null;
  }
  function updateTopbar(key) {
    const label = $('#topbarSection');
    const bar = $('#topbarBar');
    const count = $('#topbarCount');
    if (label) label.textContent = VIEW_LABELS[key] || 'Menu Utama';
    if (bar) bar.style.width = `${(visited.size / SECTION_ORDER.length) * 100}%`;
    if (count) count.textContent = `${visited.size}/${SECTION_ORDER.length}`;
  }
  function showView(view) {
    currentView = view;
    $$('.view').forEach(sec => {
      const active = sec.dataset.view === view;
      sec.hidden = !active;
      sec.classList.toggle('active', active);
    });
    const key = view === 'home' ? 'menu' : view;
    if (key !== 'menu' && !visited.has(key)) {
      visited.add(key);
      store.set(VISITED_KEY, Array.from(visited));
    }
    updateTopbar(key);
    const main = $('#appMain');
    if (main) main.scrollTop = 0;
    applyProfile();

    if (view === 'simulasi') {
      resizeSimCanvas();
      ensureSimLoop();
    } else {
      stopSimLoop();
    }
    if (view === 'contoh') onEnterExamples();
    if (view === 'kuis') renderQuiz();
  }
  function onRoute() {
    let view = parseHash();
    if (!view) {
      view = 'home';
      try { history.replaceState(null, '', '#menu'); } catch (e) { /* abaikan */ }
    }
    showView(view);
  }
  function navigate(target) {
    const hash = (target === 'menu' || target === 'home') ? '#menu' : '#' + target;
    if (location.hash === hash) onRoute();
    else location.hash = hash;
  }
  window.addEventListener('hashchange', onRoute);
  document.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-nav]');
    if (!nav) return;
    e.preventDefault();
    navigate(nav.dataset.nav);
  });

  /* ---------------------------------------------------------
     Partikel dekoratif di hero
     --------------------------------------------------------- */
  function buildHeroParticles() {
    const wrap = $('#heroParticles');
    if (!wrap) return;
    const colors = [
      ['#4ddcf2', '77,220,242'], ['#ffc25a', '255,194,90'], ['#ff7e6b', '255,126,107'],
      ['#2dd4bf', '45,212,191'], ['#a498ff', '164,152,255']
    ];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 26; i++) {
      const span = document.createElement('span');
      const c = colors[i % colors.length];
      const size = (3.4 + Math.random() * 4.4).toFixed(1);
      span.style.cssText =
        `--x:${(3 + Math.random() * 56).toFixed(1)}%;--y:${(6 + Math.random() * 84).toFixed(1)}%;` +
        `--s:${size}px;--c:${c[0]};--rgb:${c[1]};--dur:${(3.4 + Math.random() * 4.6).toFixed(2)}s;` +
        `--delay:${(-Math.random() * 5).toFixed(2)}s;--dx:${(Math.random() * 32 - 16).toFixed(0)}px;` +
        `--dy:${(Math.random() * 32 - 16).toFixed(0)}px`;
      frag.appendChild(span);
    }
    wrap.appendChild(frag);
  }

  /* ---------------------------------------------------------
     Tab generik (teori & simulasi)
     --------------------------------------------------------- */
  function initTabs(tabAttr, panelAttr, onShow) {
    const tabs = $$(`[${tabAttr}]`);
    const panels = $$(`[${panelAttr}]`);
    function activate(target, focus = false) {
      const id = target.getAttribute(tabAttr);
      tabs.forEach(t => {
        const on = t === target;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
      });
      panels.forEach(p => {
        const on = p.getAttribute(panelAttr) === id;
        p.classList.toggle('active', on);
        p.hidden = !on;
      });
      if (focus) target.focus();
      if (onShow) onShow(id);
    }
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => activate(tab));
      tab.addEventListener('keydown', (e) => {
        if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        let next = i;
        if (e.key === 'ArrowRight') next = (i + 1) % tabs.length;
        if (e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
        if (e.key === 'Home') next = 0;
        if (e.key === 'End') next = tabs.length - 1;
        activate(tabs[next], true);
      });
    });
    return { activateById: (id) => { const t = tabs.find(x => x.getAttribute(tabAttr) === id); if (t) activate(t); } };
  }

  initTabs('data-theory-tab', 'data-theory-panel');
  initTabs('data-sim-tab', 'data-sim-panel', (id) => {
    if (id === 'lab') { resizeSimCanvas(); ensureSimLoop(); }
    else stopSimLoop();
  });

  /* =========================================================
     SIMULASI — LAB PARTIKEL (canvas, karya sendiri)
     ========================================================= */
  const SIM_DEFAULTS = { n: 1, V: 20, T: 300 };
  const SIM_LIMITS = { n: [0.2, 1.5], V: [5, 40], T: [150, 600] };
  const TAU = Math.PI * 2;
  const sim = {
    n: 1, V: 20, T: 300, vizV: 20,
    playing: true, demo: null, demoTime: 0, uiAcc: 0,
    particles: [], sparks: [], lastTs: 0, rafId: null
  };
  const simDom = {
    canvas: $('#gasCanvas'), wrap: $('#canvasWrap'),
    elP: $('#simP'), elV: $('#simVOut'), elT: $('#simTOut'), elN: $('#simNOut'),
    gaugeText: $('#simGaugeText'), gauge: $('#simGauge'), gaugeFill: $('#simGaugeFill'),
    formula: $('#simFormula'), status: $('#simStatus'), modeBadge: $('#simModeBadge'),
    toggle: $('#simToggle'), reset: $('#simReset'), resetTop: $('#simResetTop'),
    obs: $('#simObs'),
    sliders: { V: $('#simV'), T: $('#simT'), n: $('#simN') },
    labels: { V: $('#simVLabel'), T: $('#simTLabel'), n: $('#simNLabel') }
  };
  const PARTICLE_PALETTE = ['#4ddcf2', '#ffc25a', '#ff7e6b', '#2dd4bf', '#a498ff', '#7ee08a'];

  function pressureOf(n, V, T) {
    return (n * R_GAS * T) / V;
  }

  const DEMOS = {
    boyle: {
      apply(t) { return { n: 1, T: 300, V: 15 + 5 * Math.cos(t) }; }
    },
    charles: {
      apply(t) {
        const T = 275 + 75 * Math.cos(t);
        return { n: 1, T, V: (1 * R_GAS * T) / 1 };
      }
    },
    gaylussac: {
      apply(t) { return { n: 1, V: 15, T: 300 + 100 * Math.cos(t) }; }
    },
    avogadro: {
      apply(t) {
        const n = 0.8 + 0.4 * Math.cos(t);
        return { n, T: 300, V: (n * R_GAS * 300) / 1 };
      }
    }
  };

  function syncSimParticles() {
    const target = Math.round(clamp(sim.n * 28, 6, 44));
    while (sim.particles.length < target) {
      sim.particles.push({
        u: 0.08 + Math.random() * 0.84,
        v: 0.1 + Math.random() * 0.8,
        a: Math.random() * TAU,
        mult: 0.72 + Math.random() * 0.56,
        size: 2.3 + Math.random() * 1.8,
        hex: PARTICLE_PALETTE[Math.floor(Math.random() * PARTICLE_PALETTE.length)]
      });
    }
    if (sim.particles.length > target) sim.particles.length = target;
  }

  function setSliderFill(input) {
    if (!input) return;
    const min = Number(input.min), max = Number(input.max), val = Number(input.value);
    const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    input.style.setProperty('--fill', `${clamp(pct, 0, 100)}%`);
  }

  function updateSimUI(force = false) {
    if (!simDom.canvas) return;
    const P = pressureOf(sim.n, sim.V, sim.T);
    simDom.elP.textContent = fmt(P, 2);
    simDom.elV.textContent = fmt(sim.V, 1);
    simDom.elT.textContent = fmt(sim.T, 0);
    simDom.elN.textContent = fmt(sim.n, 2);

    simDom.gaugeText.textContent = `${fmt(P, 2)} atm`;
    simDom.gaugeFill.style.width = `${clamp((P / 15) * 100, 3, 100)}%`;
    simDom.gauge.setAttribute('aria-valuenow', P.toFixed(2));
    simDom.gauge.setAttribute('aria-valuetext', `${fmt(P, 2)} atmosfer`);

    simDom.formula.innerHTML =
      `P = (n × R × T) / V = (${fmt(sim.n, 2)} × 0,082 × ${fmt(sim.T, 0)}) / ${fmt(sim.V, 1)} L = <b>${fmt(P, 2)} atm</b>`;

    simDom.labels.V.textContent = `${fmt(sim.V, 1)} L`;
    simDom.labels.T.textContent = `${fmt(sim.T, 0)} K · ${fmt(sim.T - 273, 0)}°C`;
    simDom.labels.n.textContent = `${fmt(sim.n, 2)} mol`;
    simDom.sliders.V.value = clamp(sim.V, SIM_LIMITS.V[0], SIM_LIMITS.V[1]);
    simDom.sliders.T.value = clamp(sim.T, SIM_LIMITS.T[0], SIM_LIMITS.T[1]);
    simDom.sliders.n.value = clamp(sim.n, SIM_LIMITS.n[0], SIM_LIMITS.n[1]);
    setSliderFill(simDom.sliders.V); setSliderFill(simDom.sliders.T); setSliderFill(simDom.sliders.n);

    const paused = !sim.playing;
    simDom.status.classList.toggle('paused', paused);
    simDom.status.innerHTML = `<i></i> ${paused ? 'Dijeda' : 'Berjalan'}`;
    simDom.toggle.innerHTML = paused
      ? `${icon('play')}<span>Lanjut</span>`
      : `${icon('pause')}<span>Jeda</span>`;
    simDom.toggle.setAttribute('aria-label', paused ? 'Lanjutkan simulasi' : 'Jeda simulasi');

    const demoActive = !!sim.demo;
    simDom.modeBadge.textContent = demoActive ? 'Demo hukum gas' : 'Eksplorasi bebas';
    simDom.modeBadge.classList.toggle('demo', demoActive);
    $$('.demo-btn').forEach(btn => {
      const on = btn.dataset.demo === sim.demo;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    syncSimParticles();
    if (sim.demo) renderDemoObservation();
  }

  function renderDemoObservation() {
    const P = pressureOf(sim.n, sim.V, sim.T);
    let html = '';
    if (sim.demo === 'boyle') {
      html = `<b>Hukum Boyle (T dan n tetap):</b> volume ${fmt(sim.V, 1)} L menghasilkan tekanan ${fmt(P, 2)} atm. ` +
        `Hasil kali PV = ${fmt(P * sim.V, 1)} atm·L dan selalu tetap. Volume mengecil → tekanan membesar.`;
    } else if (sim.demo === 'charles') {
      html = `<b>Hukum Charles (P dan n tetap):</b> suhu ${fmt(sim.T, 0)} K menghasilkan volume ${fmt(sim.V, 1)} L. ` +
        `Perbandingan V/T ≈ ${fmt(sim.V / sim.T, 3)} L/K dan tetap. Suhu naik → volume membesar.`;
    } else if (sim.demo === 'gaylussac') {
      html = `<b>Hukum Gay-Lussac (V dan n tetap):</b> suhu ${fmt(sim.T, 0)} K menghasilkan tekanan ${fmt(P, 2)} atm. ` +
        `Perbandingan P/T ≈ ${fmt(P / sim.T, 5)} atm/K dan tetap. Suhu naik → tekanan naik.`;
    } else if (sim.demo === 'avogadro') {
      html = `<b>Hukum Avogadro (T dan P tetap):</b> ${fmt(sim.n, 2)} mol gas menempati volume ${fmt(sim.V, 1)} L pada tekanan ≈ 1 atm. ` +
        `Volume per mol ≈ ${fmt(sim.V / sim.n, 1)} L/mol dan tetap. Mol bertambah → volume membesar.`;
    }
    simDom.obs.innerHTML = html;
  }

  function setObservationFree(message) {
    simDom.obs.innerHTML = message ||
      'Mode eksplorasi bebas: geser slider <b>volume</b>, <b>suhu</b>, atau <b>jumlah partikel</b> untuk melihat pengaruhnya terhadap tekanan.';
  }

  function setObservationFromChange(key, before) {
    const pBefore = pressureOf(before.n, before.V, before.T);
    const pAfter = pressureOf(sim.n, sim.V, sim.T);
    const pText = Math.abs(pAfter - pBefore) < 0.005
      ? `tekanan praktis tidak berubah (${fmt(pAfter, 2)} atm)`
      : `tekanan ${pAfter > pBefore ? 'naik' : 'turun'} dari ${fmt(pBefore, 2)} menjadi ${fmt(pAfter, 2)} atm`;
    let html;
    if (key === 'V') {
      const up = sim.V > before.V;
      html = `<b>Volume ${up ? 'diperbesar' : 'diperkecil'} (${fmt(before.V, 1)} → ${fmt(sim.V, 1)} L; T dan n tetap):</b> ` +
        `ruang gerak partikel menjadi ${up ? 'lebih luas' : 'lebih sempit'}, ${pText}.`;
    } else if (key === 'T') {
      const up = sim.T > before.T;
      html = `<b>Suhu ${up ? 'dinaikkan' : 'diturunkan'} (${fmt(before.T, 0)} → ${fmt(sim.T, 0)} K; V dan n tetap):</b> ` +
        `partikel bergerak ${up ? 'lebih cepat' : 'lebih lambat'} dan menumbuk dinding ${up ? 'lebih kuat' : 'lebih lemah'}, ${pText}.`;
    } else {
      const up = sim.n > before.n;
      html = `<b>Jumlah partikel ${up ? 'ditambah' : 'dikurangi'} (${fmt(before.n, 2)} → ${fmt(sim.n, 2)} mol; V dan T tetap):</b> ` +
        `tumbukan ke dinding ${up ? 'lebih banyak' : 'lebih sedikit'}, ${pText}.`;
    }
    simDom.obs.innerHTML = html;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function computeSimGeo() {
    const wrap = simDom.wrap;
    const W = (wrap && wrap.clientWidth) || 600;
    const H = (wrap && wrap.clientHeight) || 320;
    const padL = 18, padR = 24, padT = 20, padB = 42;
    const chamberH = Math.max(60, H - padT - padB);
    const maxW = Math.max(80, W - padL - padR - 34);
    const frac = clamp((sim.vizV - SIM_LIMITS.V[0]) / (SIM_LIMITS.V[1] - SIM_LIMITS.V[0]), 0, 1);
    const chamberW = maxW * (0.34 + 0.66 * frac);
    return {
      W, H, x0: padL, y0: padT, chamberW, chamberH,
      x1: padL + chamberW, y1: padT + chamberH, maxW
    };
  }

  function addSpark(wall, pos, hex) {
    sim.sparks.push({ wall, pos: clamp(pos, 0, 1), hex, life: 1 });
  }

  function stepSimParticles(dt) {
    if (dt <= 0) return;
    const geo = computeSimGeo();
    if (geo.chamberW < 24) return;
    const speed = 0.52 * Math.sqrt(sim.T / 300);
    const aspect = geo.chamberW / geo.chamberH;
    for (const p of sim.particles) {
      const vx = Math.cos(p.a) * speed * p.mult;
      const vy = Math.sin(p.a) * speed * p.mult * aspect;
      p.u += vx * dt;
      p.v += vy * dt;
      const ru = (p.size + 1.5) / geo.chamberW;
      const rv = (p.size + 1.5) / geo.chamberH;
      if (p.u < ru) { p.u = ru + (ru - p.u); p.a = Math.PI - p.a; addSpark('left', p.v, p.hex); }
      else if (p.u > 1 - ru) { p.u = 1 - ru - (p.u - (1 - ru)); p.a = Math.PI - p.a; addSpark('right', p.v, p.hex); }
      if (p.v < rv) { p.v = rv + (rv - p.v); p.a = -p.a; addSpark('top', p.u, p.hex); }
      else if (p.v > 1 - rv) { p.v = 1 - rv - (p.v - (1 - rv)); p.a = -p.a; addSpark('bottom', p.u, p.hex); }
      p.u = clamp(p.u, ru, Math.max(ru, 1 - ru));
      p.v = clamp(p.v, rv, Math.max(rv, 1 - rv));
      p.a = ((p.a % TAU) + TAU) % TAU;
    }
    for (const s of sim.sparks) s.life -= dt * 3.4;
    if (sim.sparks.length > 60) sim.sparks.splice(0, sim.sparks.length - 60);
    sim.sparks = sim.sparks.filter(s => s.life > 0);
  }

  function drawSim() {
    const canvas = simDom.canvas;
    if (!canvas) return;
    const W = canvas._w || 0, H = canvas._h || 0;
    const ctx = canvas.getContext('2d');
    if (!ctx || !W || !H) return;
    const dpr = canvas._dpr || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const geo = computeSimGeo();
    const { x0, y0, chamberW, chamberH, x1, y1 } = geo;

    // Latar dalam ruang gas
    const warm = clamp((sim.T - 150) / 450, 0, 1);
    const fillGrad = ctx.createLinearGradient(x0, y0, x1, y1);
    fillGrad.addColorStop(0, `rgba(77,220,242,${(0.07 + warm * 0.02).toFixed(3)})`);
    fillGrad.addColorStop(1, `rgba(255,${Math.round(196 - warm * 46)},${Math.round(150 - warm * 62)},${(0.045 + warm * 0.055).toFixed(3)})`);
    roundRectPath(ctx, x0, y0, chamberW, chamberH, 14);
    ctx.fillStyle = fillGrad;
    ctx.fill();

    // Isi ruang: grid halus, percikan tumbukan, partikel
    ctx.save();
    roundRectPath(ctx, x0, y0, chamberW, chamberH, 14);
    ctx.clip();

    ctx.strokeStyle = 'rgba(148,197,255,.055)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = x0 + 32; gx < x1; gx += 32) { ctx.moveTo(gx, y0); ctx.lineTo(gx, y1); }
    for (let gy = y0 + 32; gy < y1; gy += 32) { ctx.moveTo(x0, gy); ctx.lineTo(x1, gy); }
    ctx.stroke();

    for (const s of sim.sparks) {
      if (s.life <= 0) continue;
      let sx, sy;
      if (s.wall === 'left') { sx = x0 + 1; sy = y0 + s.pos * chamberH; }
      else if (s.wall === 'right') { sx = x1 - 1; sy = y0 + s.pos * chamberH; }
      else if (s.wall === 'top') { sx = x0 + s.pos * chamberW; sy = y0 + 1; }
      else { sx = x0 + s.pos * chamberW; sy = y1 - 1; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life) * 0.8;
      ctx.fillStyle = s.hex;
      ctx.shadowColor = s.hex;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.4 + (1 - s.life) * 4.2, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    for (const p of sim.particles) {
      const px = x0 + p.u * chamberW;
      const py = y0 + p.v * chamberH;
      ctx.save();
      ctx.shadowColor = p.hex;
      ctx.shadowBlur = 11;
      ctx.fillStyle = p.hex;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,.72)';
      ctx.beginPath();
      ctx.arc(px - p.size * 0.3, py - p.size * 0.3, p.size * 0.33, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // Dinding kaca ruang
    roundRectPath(ctx, x0, y0, chamberW, chamberH, 14);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(148,197,255,.34)';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 17);
    ctx.lineTo(x0, y1 - 17);
    ctx.strokeStyle = 'rgba(77,220,242,.7)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Piston: batang lalu kepala piston
    const headX = x1 + 3;
    const headW = 15;
    const midY = y0 + chamberH / 2;
    const rodX = headX + headW - 2;
    const rodW = Math.max(8, W - rodX - 10);
    const rodGrad = ctx.createLinearGradient(0, midY - 6, 0, midY + 6);
    rodGrad.addColorStop(0, 'rgba(160,198,232,.6)');
    rodGrad.addColorStop(0.5, 'rgba(88,128,166,.55)');
    rodGrad.addColorStop(1, 'rgba(44,72,102,.55)');
    ctx.fillStyle = rodGrad;
    roundRectPath(ctx, rodX, midY - 6, rodW, 12, 5);
    ctx.fill();

    const headGrad = ctx.createLinearGradient(headX, 0, headX + headW, 0);
    headGrad.addColorStop(0, '#d9efff');
    headGrad.addColorStop(0.45, '#8ebde3');
    headGrad.addColorStop(1, '#456e94');
    ctx.save();
    ctx.shadowColor = 'rgba(125,220,255,.55)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = headGrad;
    roundRectPath(ctx, headX, y0 - 5, headW, chamberH + 10, 6);
    ctx.fill();
    ctx.restore();

    // Keterangan kecil di bawah ruang
    ctx.fillStyle = 'rgba(143,168,196,.9)';
    ctx.font = '600 10.5px "JetBrains Mono", ui-monospace, Consolas, monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(`V = ${fmt(sim.V, 1)} L`, x0, H - 20);
    ctx.textAlign = 'center';
    ctx.fillText(`n = ${fmt(sim.n, 2)} mol · T = ${fmt(sim.T, 0)} K`, x0 + (W - x0) / 2, H - 20);
    ctx.textAlign = 'right';
    ctx.fillText(`P = ${fmt(pressureOf(sim.n, sim.V, sim.T), 2)} atm`, W - 22, H - 20);
  }

  function isLabVisible() {
    return currentView === 'simulasi' &&
      !!$('#spane-lab') && !$('#spane-lab').hidden &&
      !document.hidden;
  }

  function simFrame(ts) {
    sim.rafId = null;
    if (!isLabVisible()) return;
    if (!sim.lastTs) sim.lastTs = ts;
    const dt = clamp((ts - sim.lastTs) / 1000, 0, 0.045);
    sim.lastTs = ts;

    if (sim.demo && sim.playing) {
      sim.demoTime += dt;
      const st = DEMOS[sim.demo].apply(sim.demoTime);
      sim.n = st.n; sim.V = st.V; sim.T = st.T;
      sim.uiAcc += dt;
      if (sim.uiAcc >= 0.07) { sim.uiAcc = 0; updateSimUI(); }
    }
    if (sim.playing) stepSimParticles(dt);
    sim.vizV += (sim.V - sim.vizV) * Math.min(1, dt * 9 || 0.12);
    if (Math.abs(sim.V - sim.vizV) < 0.02) sim.vizV = sim.V;
    drawSim();
    sim.rafId = requestAnimationFrame(simFrame);
  }

  function ensureSimLoop() {
    if (!simDom.canvas) return;
    if (sim.rafId === null && isLabVisible()) {
      sim.lastTs = 0;
      sim.rafId = requestAnimationFrame(simFrame);
    }
  }
  function stopSimLoop() {
    if (sim.rafId !== null) { cancelAnimationFrame(sim.rafId); sim.rafId = null; }
    sim.lastTs = 0;
  }
  function resizeSimCanvas() {
    const canvas = simDom.canvas;
    if (!canvas || !simDom.wrap || simDom.wrap.clientWidth === 0) return;
    const wrap = simDom.wrap;
    const w = wrap.clientWidth, h = wrap.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh || canvas._dpr !== dpr) {
      canvas.width = bw; canvas.height = bh;
      canvas._dpr = dpr;
    }
    canvas._w = w; canvas._h = h;
    drawSim();
  }

  function startDemo(id) {
    if (!DEMOS[id]) return;
    sim.demo = id;
    sim.demoTime = 0;
    sim.uiAcc = 1;
    sim.playing = true;
    const st = DEMOS[id].apply(0);
    sim.n = st.n; sim.V = st.V; sim.T = st.T;
    updateSimUI(true);
    ensureSimLoop();
  }
  function resetSim() {
    sim.demo = null;
    sim.n = SIM_DEFAULTS.n; sim.V = SIM_DEFAULTS.V; sim.T = SIM_DEFAULTS.T;
    sim.vizV = SIM_DEFAULTS.V;
    sim.playing = true;
    sim.sparks = [];
    sim.particles = [];
    syncSimParticles();
    updateSimUI(true);
    setObservationFree();
    ensureSimLoop();
    toast('Simulasi direset ke kondisi awal.', 'ok');
  }

  function initSimulator() {
    if (!simDom.canvas) return;
    syncSimParticles();
    ['V', 'T', 'n'].forEach(key => {
      const input = simDom.sliders[key];
      input.addEventListener('input', () => {
        const before = { n: sim.n, V: sim.V, T: sim.T };
        sim.demo = null;
        sim[key] = Number(input.value);
        updateSimUI(true);
        setObservationFromChange(key, before);
        if (isLabVisible()) ensureSimLoop();
      });
    });
    simDom.toggle.addEventListener('click', () => {
      sim.playing = !sim.playing;
      updateSimUI(true);
    });
    simDom.reset.addEventListener('click', resetSim);
    simDom.resetTop.addEventListener('click', resetSim);
    $$('.demo-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.demo;
        if (sim.demo === id) {
          sim.demo = null;
          updateSimUI(true);
          setObservationFree('Demo dihentikan. Mode eksplorasi bebas aktif kembali—geser slider untuk mencoba sendiri.');
        } else {
          startDemo(id);
        }
      });
    });
    window.addEventListener('resize', resizeSimCanvas);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopSimLoop();
      else if (currentView === 'simulasi') { resizeSimCanvas(); ensureSimLoop(); }
    });
    updateSimUI(true);
    setObservationFree();
  }

  /* =========================================================
     SIMULASI — KALKULATOR GAS
     ========================================================= */
  const gNum = (x) => fmtAuto(x);
  const CALC_MODES = {
    boyle: {
      title: 'Hukum Boyle',
      desc: 'Suhu (T) dan jumlah gas (n) tetap. Tekanan berbanding terbalik dengan volume.',
      formula: 'P₁V₁ = P₂V₂',
      vars: ['P1', 'V1', 'P2', 'V2'],
      labels: {
        P1: ['Tekanan 1', 'P₁', 'atm'], V1: ['Volume 1', 'V₁', 'L'],
        P2: ['Tekanan 2', 'P₂', 'atm'], V2: ['Volume 2', 'V₂', 'L']
      },
      targets: ['P2', 'V2', 'P1', 'V1'],
      example: { P1: 2, V1: 3, P2: 6, V2: 1 },
      decimals: 2,
      note: 'Satuan P₁ dan P₂ harus sama, begitu juga V₁ dan V₂. Suhu tidak perlu diubah karena dianggap tetap.',
      expr: {
        P1: { formula: 'P₁ = (P₂ × V₂) / V₁', calc: v => (v.P2 * v.V2) / v.V1, num: v => `(${gNum(v.P2)} × ${gNum(v.V2)}) / ${gNum(v.V1)}` },
        V1: { formula: 'V₁ = (P₂ × V₂) / P₁', calc: v => (v.P2 * v.V2) / v.P1, num: v => `(${gNum(v.P2)} × ${gNum(v.V2)}) / ${gNum(v.P1)}` },
        P2: { formula: 'P₂ = (P₁ × V₁) / V₂', calc: v => (v.P1 * v.V1) / v.V2, num: v => `(${gNum(v.P1)} × ${gNum(v.V1)}) / ${gNum(v.V2)}` },
        V2: { formula: 'V₂ = (P₁ × V₁) / P₂', calc: v => (v.P1 * v.V1) / v.P2, num: v => `(${gNum(v.P1)} × ${gNum(v.V1)}) / ${gNum(v.P2)}` }
      }
    },
    charles: {
      title: 'Hukum Charles',
      desc: 'Tekanan (P) dan jumlah gas (n) tetap. Volume berbanding lurus dengan suhu mutlak.',
      formula: 'V₁ / T₁ = V₂ / T₂',
      vars: ['V1', 'T1', 'V2', 'T2'],
      labels: {
        V1: ['Volume 1', 'V₁', 'L'], T1: ['Suhu 1', 'T₁', 'K'],
        V2: ['Volume 2', 'V₂', 'L'], T2: ['Suhu 2', 'T₂', 'K']
      },
      targets: ['V2', 'T2', 'V1', 'T1'],
      example: { V1: 2, T1: 300, V2: 3, T2: 450 },
      decimals: 2,
      note: 'T₁ dan T₂ wajib dalam kelvin (K), bukan °C. Volume boleh dalam L atau mL asalkan konsisten.',
      expr: {
        V1: { formula: 'V₁ = (V₂ × T₁) / T₂', calc: v => (v.V2 * v.T1) / v.T2, num: v => `(${gNum(v.V2)} × ${gNum(v.T1)}) / ${gNum(v.T2)}` },
        T1: { formula: 'T₁ = (V₁ × T₂) / V₂', calc: v => (v.V1 * v.T2) / v.V2, num: v => `(${gNum(v.V1)} × ${gNum(v.T2)}) / ${gNum(v.V2)}` },
        V2: { formula: 'V₂ = (V₁ × T₂) / T₁', calc: v => (v.V1 * v.T2) / v.T1, num: v => `(${gNum(v.V1)} × ${gNum(v.T2)}) / ${gNum(v.T1)}` },
        T2: { formula: 'T₂ = (V₂ × T₁) / V₁', calc: v => (v.V2 * v.T1) / v.V1, num: v => `(${gNum(v.V2)} × ${gNum(v.T1)}) / ${gNum(v.V1)}` }
      }
    },
    gaylussac: {
      title: 'Hukum Gay-Lussac',
      desc: 'Volume (V) dan jumlah gas (n) tetap. Tekanan berbanding lurus dengan suhu mutlak.',
      formula: 'P₁ / T₁ = P₂ / T₂',
      vars: ['P1', 'T1', 'P2', 'T2'],
      labels: {
        P1: ['Tekanan 1', 'P₁', 'atm'], T1: ['Suhu 1', 'T₁', 'K'],
        P2: ['Tekanan 2', 'P₂', 'atm'], T2: ['Suhu 2', 'T₂', 'K']
      },
      targets: ['P2', 'T2', 'P1', 'T1'],
      example: { P1: 1.5, T1: 300, P2: 1.75, T2: 350 },
      decimals: 2,
      note: 'T₁ dan T₂ wajib dalam kelvin (K). Tekanan boleh kPa atau atm asalkan konsisten di kedua keadaan.',
      expr: {
        P1: { formula: 'P₁ = (P₂ × T₁) / T₂', calc: v => (v.P2 * v.T1) / v.T2, num: v => `(${gNum(v.P2)} × ${gNum(v.T1)}) / ${gNum(v.T2)}` },
        T1: { formula: 'T₁ = (P₁ × T₂) / P₂', calc: v => (v.P1 * v.T2) / v.P2, num: v => `(${gNum(v.P1)} × ${gNum(v.T2)}) / ${gNum(v.P2)}` },
        P2: { formula: 'P₂ = (P₁ × T₂) / T₁', calc: v => (v.P1 * v.T2) / v.T1, num: v => `(${gNum(v.P1)} × ${gNum(v.T2)}) / ${gNum(v.T1)}` },
        T2: { formula: 'T₂ = (P₂ × T₁) / P₁', calc: v => (v.P2 * v.T1) / v.P1, num: v => `(${gNum(v.P2)} × ${gNum(v.T1)}) / ${gNum(v.P1)}` }
      }
    },
    gabungan: {
      title: 'Hukum Gas Gabungan',
      desc: 'Jumlah gas (n) tetap, tetapi tekanan, volume, dan suhu berubah sekaligus.',
      formula: 'P₁V₁ / T₁ = P₂V₂ / T₂',
      vars: ['P1', 'V1', 'T1', 'P2', 'V2', 'T2'],
      labels: {
        P1: ['Tekanan 1', 'P₁', 'atm'], V1: ['Volume 1', 'V₁', 'L'], T1: ['Suhu 1', 'T₁', 'K'],
        P2: ['Tekanan 2', 'P₂', 'atm'], V2: ['Volume 2', 'V₂', 'L'], T2: ['Suhu 2', 'T₂', 'K']
      },
      targets: ['V2', 'P2', 'T2', 'V1', 'P1', 'T1'],
      example: { P1: 2, V1: 3, T1: 300, P2: 1.75, V2: 4, T2: 350 },
      decimals: 2,
      note: 'T₁ dan T₂ wajib dalam kelvin (K). P dan V harus konsisten di kedua keadaan.',
      expr: {
        P1: { formula: 'P₁ = (P₂ × V₂ × T₁) / (V₁ × T₂)', calc: v => (v.P2 * v.V2 * v.T1) / (v.V1 * v.T2), num: v => `(${gNum(v.P2)} × ${gNum(v.V2)} × ${gNum(v.T1)}) / (${gNum(v.V1)} × ${gNum(v.T2)})` },
        V1: { formula: 'V₁ = (P₂ × V₂ × T₁) / (P₁ × T₂)', calc: v => (v.P2 * v.V2 * v.T1) / (v.P1 * v.T2), num: v => `(${gNum(v.P2)} × ${gNum(v.V2)} × ${gNum(v.T1)}) / (${gNum(v.P1)} × ${gNum(v.T2)})` },
        T1: { formula: 'T₁ = (P₁ × V₁ × T₂) / (P₂ × V₂)', calc: v => (v.P1 * v.V1 * v.T2) / (v.P2 * v.V2), num: v => `(${gNum(v.P1)} × ${gNum(v.V1)} × ${gNum(v.T2)}) / (${gNum(v.P2)} × ${gNum(v.V2)})` },
        P2: { formula: 'P₂ = (P₁ × V₁ × T₂) / (T₁ × V₂)', calc: v => (v.P1 * v.V1 * v.T2) / (v.T1 * v.V2), num: v => `(${gNum(v.P1)} × ${gNum(v.V1)} × ${gNum(v.T2)}) / (${gNum(v.T1)} × ${gNum(v.V2)})` },
        V2: { formula: 'V₂ = (P₁ × V₁ × T₂) / (T₁ × P₂)', calc: v => (v.P1 * v.V1 * v.T2) / (v.T1 * v.P2), num: v => `(${gNum(v.P1)} × ${gNum(v.V1)} × ${gNum(v.T2)}) / (${gNum(v.T1)} × ${gNum(v.P2)})` },
        T2: { formula: 'T₂ = (P₂ × V₂ × T₁) / (P₁ × V₁)', calc: v => (v.P2 * v.V2 * v.T1) / (v.P1 * v.V1), num: v => `(${gNum(v.P2)} × ${gNum(v.V2)} × ${gNum(v.T1)}) / (${gNum(v.P1)} × ${gNum(v.V1)})` }
      }
    },
    ideal: {
      title: 'Persamaan Gas Ideal',
      desc: 'Menghitung tekanan, volume, jumlah mol, atau suhu gas ideal dengan PV = nRT.',
      formula: 'PV = nRT',
      formulaNote: 'dengan R = 0,082 L·atm/(mol·K)',
      vars: ['P', 'V', 'n', 'T'],
      labels: {
        P: ['Tekanan', 'P', 'atm'], V: ['Volume', 'V', 'L'],
        n: ['Jumlah mol', 'n', 'mol'], T: ['Suhu', 'T', 'K']
      },
      targets: ['P', 'V', 'n', 'T'],
      example: { P: 1, V: 24.6, n: 1, T: 300 },
      decimals: 2,
      note: 'Kalkulator memakai R = 0,082 L·atm/(mol·K): P dalam atm, V dalam liter, n dalam mol, dan T dalam kelvin.',
      expr: {
        P: { formula: 'P = (n × R × T) / V', calc: v => (v.n * R_GAS * v.T) / v.V, num: v => `(${gNum(v.n)} × 0,082 × ${gNum(v.T)}) / ${gNum(v.V)}` },
        V: { formula: 'V = (n × R × T) / P', calc: v => (v.n * R_GAS * v.T) / v.P, num: v => `(${gNum(v.n)} × 0,082 × ${gNum(v.T)}) / ${gNum(v.P)}` },
        n: { formula: 'n = (P × V) / (R × T)', calc: v => (v.P * v.V) / (R_GAS * v.T), num: v => `(${gNum(v.P)} × ${gNum(v.V)}) / (0,082 × ${gNum(v.T)})` },
        T: { formula: 'T = (P × V) / (n × R)', calc: v => (v.P * v.V) / (v.n * R_GAS), num: v => `(${gNum(v.P)} × ${gNum(v.V)}) / (${gNum(v.n)} × 0,082)` }
      }
    }
  };

  let calcModeId = 'boyle';
  let calcTargetKey = 'P2';
  let calcPreset = {};

  function buildCalcSteps(mode, target, v, res) {
    const ex = mode.expr[target];
    const lab = mode.labels[target];
    const dec = mode.decimals ?? 2;
    const noteHtml = mode.formulaNote
      ? ` <small style="display:inline;color:inherit;letter-spacing:0;text-transform:none;font-family:var(--font-body);font-size:.82em">(${mode.formulaNote})</small>`
      : '';
    return [
      { label: 'Rumus', body: `<span class="math">${mode.formula}</span>${noteHtml}` },
      { label: `Susun ulang untuk ${lab[1]}`, body: `<span class="math">${ex.formula}</span>` },
      { label: 'Substitusi nilai', body: `<span class="math">${lab[1]} = ${ex.num(v)}</span>` },
      { label: 'Hasil', body: `<span class="math">${lab[1]}</span> = <b>${fmt(res, dec)} ${lab[2]}</b>` }
    ];
  }

  function renderCalcPanel(refill) {
    const mode = CALC_MODES[calcModeId];
    const select = $('#calcTarget');
    if (!select) return;
    select.innerHTML = mode.targets.map(t => {
      const lab = mode.labels[t];
      return `<option value="${t}">${lab[1]} — ${lab[0]} (${lab[2]})</option>`;
    }).join('');
    select.value = calcTargetKey;

    const fields = $('#calcFields');
    fields.innerHTML = mode.vars.map(key => {
      const lab = mode.labels[key];
      if (key === calcTargetKey) {
        return `<div class="field"><span class="field-label-static"><span>${lab[0]} <em>${lab[1]}</em></span><em>dicari</em></span>` +
          `<div class="input-wrap"><input class="num-input" id="calc_${key}" type="text" readonly tabindex="-1" placeholder="—" aria-label="Hasil ${lab[0]} dalam ${lab[2]}"><span class="unit-tag">${lab[2]}</span></div></div>`;
      }
      const raw = refill && calcPreset && calcPreset[key] !== undefined && calcPreset[key] !== null
        ? String(calcPreset[key]).replace('.', ',')
        : '';
      return `<div class="field"><label class="field-label-static" for="calc_${key}"><span>${lab[0]} <em>${lab[1]}</em></span><em>${lab[2]}</em></label>` +
        `<div class="input-wrap"><input class="num-input" id="calc_${key}" data-calc-var="${key}" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="${raw}" aria-label="${lab[0]} dalam ${lab[2]}"><span class="unit-tag">${lab[2]}</span></div></div>`;
    }).join('');
  }

  function computeCalc() {
    const fields = $('#calcFields');
    if (!fields) return;
    const mode = CALC_MODES[calcModeId];
    const inputs = $$('[data-calc-var]', fields);
    const values = {};
    let missing = false, invalid = false;
    inputs.forEach(input => {
      const key = input.dataset.calcVar;
      const raw = input.value.trim();
      if (raw === '') { missing = true; input.classList.remove('invalid'); values[key] = null; return; }
      const num = parseLocaleNumber(raw);
      if (!Number.isFinite(num) || num <= 0) { invalid = true; input.classList.add('invalid'); values[key] = null; }
      else { input.classList.remove('invalid'); values[key] = num; }
    });

    const answerBox = $('#calcAnswer');
    const labelEl = $('#calcAnsLabel'), valueEl = $('#calcAnsValue'), unitEl = $('#calcAnsUnit');
    const stepsEl = $('#calcSteps'), noteEl = $('#calcNote');
    const targetInput = $('#calc_' + calcTargetKey);

    if (missing || invalid) {
      answerBox.classList.add('error');
      labelEl.textContent = '?';
      valueEl.textContent = invalid ? 'Nilai tidak valid' : 'Lengkapi data';
      unitEl.textContent = '';
      if (targetInput) targetInput.value = '';
      stepsEl.innerHTML = `<div class="calc-step"><small>Petunjuk</small>${invalid
        ? 'Semua nilai harus berupa angka <b>lebih besar dari 0</b>. Gunakan koma atau titik untuk desimal, misalnya <b>2,5</b> atau <b>2.5</b>.'
        : 'Masukkan semua nilai yang diketahui. Hasil akan muncul otomatis begitu data lengkap.'}</div>`;
      noteEl.textContent = '';
      return;
    }

    const res = mode.expr[calcTargetKey].calc(values);
    if (!Number.isFinite(res) || res <= 0) {
      answerBox.classList.add('error');
      labelEl.textContent = mode.labels[calcTargetKey][1];
      valueEl.textContent = 'Tidak dapat dihitung';
      unitEl.textContent = '';
      if (targetInput) targetInput.value = '';
      stepsEl.innerHTML = `<div class="calc-step"><small>Petunjuk</small>Periksa kembali angka yang dimasukkan—hasil perhitungan tidak valid.</div>`;
      noteEl.textContent = '';
      return;
    }

    const lab = mode.labels[calcTargetKey];
    const dec = mode.decimals ?? 2;
    answerBox.classList.remove('error');
    labelEl.textContent = lab[1];
    valueEl.textContent = fmt(res, dec);
    unitEl.textContent = lab[2];
    if (targetInput) targetInput.value = fmt(res, dec);
    stepsEl.innerHTML = buildCalcSteps(mode, calcTargetKey, values, res)
      .map(s => `<div class="calc-step"><small>${s.label}</small>${s.body}</div>`).join('');
    noteEl.innerHTML = mode.note || '';
  }

  function setCalcMode(id) {
    if (!CALC_MODES[id]) return;
    calcModeId = id;
    const mode = CALC_MODES[id];
    calcTargetKey = mode.targets[0];
    calcPreset = { ...mode.example };
    $$('.calc-mode').forEach(btn => {
      const on = btn.dataset.calcMode === id;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const title = $('#calcTitle'), desc = $('#calcDesc'), formula = $('#calcFormula');
    if (title) title.textContent = mode.title;
    if (desc) desc.textContent = mode.desc;
    if (formula) formula.innerHTML = `<small>Rumus</small>${mode.formula}`;
    renderCalcPanel(true);
    computeCalc();
  }

  function initCalculator() {
    const modesBox = $('.calc-modes');
    if (!modesBox) return;
    modesBox.addEventListener('click', (e) => {
      const btn = e.target.closest('.calc-mode');
      if (btn) setCalcMode(btn.dataset.calcMode);
    });
    $('#calcTarget').addEventListener('change', (e) => {
      // Simpan nilai yang sudah diketik agar tidak hilang saat target berganti
      const current = {};
      $$('[data-calc-var]', $('#calcFields')).forEach(inp => {
        const raw = inp.value.trim();
        const num = parseLocaleNumber(raw);
        if (raw !== '' && Number.isFinite(num)) current[inp.dataset.calcVar] = num;
      });
      const oldTargetKey = calcTargetKey;
      const oldTargetValue = $('#calc_' + oldTargetKey) ? parseLocaleNumber($('#calc_' + oldTargetKey).value) : NaN;
      calcTargetKey = e.target.value;
      calcPreset = { ...current };
      // Hasil yang sebelumnya dihitung menjadi nilai input untuk target yang baru
      if (Number.isFinite(oldTargetValue) && oldTargetKey !== calcTargetKey) {
        calcPreset[oldTargetKey] = oldTargetValue;
      }
      renderCalcPanel(true);
      computeCalc();
    });
    $('#calcFields').addEventListener('input', (e) => {
      if (e.target.matches('[data-calc-var]')) {
        e.target.classList.remove('invalid');
        computeCalc();
      }
    });
    $('#calcExample').addEventListener('click', () => {
      calcPreset = { ...CALC_MODES[calcModeId].example };
      renderCalcPanel(true);
      computeCalc();
      toast('Nilai contoh dimasukkan.', 'ok');
    });
    $('#calcClear').addEventListener('click', () => {
      calcPreset = {};
      renderCalcPanel(true);
      computeCalc();
    });
    setCalcMode('boyle');
  }

  /* =========================================================
     CONTOH SOAL — 10 soal orisinal + pembahasan bertahap
     ========================================================= */
  const EXAMPLE_CATS = [
    { id: 'semua', label: 'Semua' },
    { id: 'konversi', label: 'Konversi' },
    { id: 'boyle', label: 'Boyle' },
    { id: 'charles', label: 'Charles' },
    { id: 'gaylussac', label: 'Gay-Lussac' },
    { id: 'gabungan', label: 'Gabungan' },
    { id: 'ideal', label: 'Gas Ideal' },
    { id: 'kontekstual', label: 'Kontekstual' }
  ];
  const EXAMPLES = [
    {
      id: 1, cat: 'konversi', catLabel: 'Konversi Satuan', badge: 'Konversi Satuan', level: 'Dasar',
      question: 'Udara di dalam ban sebuah mobil memiliki tekanan 2,5 atm pada suhu 27°C dan volume 8 L. Nyatakan ketiga besaran tersebut dalam satuan: tekanan dalam mmHg dan pascal (Pa), suhu dalam kelvin, serta volume dalam m³.',
      given: ['P = 2,5 atm', 't = 27°C', 'V = 8 L'],
      asked: 'P dalam mmHg dan Pa; T dalam K; V dalam m³',
      formula: '1 atm = 760 mmHg = 101.325 Pa &nbsp;·&nbsp; T(K) = t(°C) + 273 &nbsp;·&nbsp; 1 L = 10⁻³ m³',
      steps: [
        '<b>Tekanan (mmHg):</b> P = 2,5 × 760 = <b>1.900 mmHg</b>',
        '<b>Tekanan (Pa):</b> P = 2,5 × 101.325 = <b>253.312,5 Pa</b> ≈ 2,53 × 10⁵ Pa',
        '<b>Suhu (K):</b> T = 27 + 273 = <b>300 K</b>',
        '<b>Volume (m³):</b> V = 8 × 10⁻³ m³ = <b>0,008 m³</b>'
      ],
      answer: 'P = 1.900 mmHg ≈ 2,53 × 10⁵ Pa; T = 300 K; V = 0,008 m³',
      insight: 'Perhatikan bahwa 1 atm ≈ 1,01 × 10⁵ Pa, sehingga 2,5 atm berada di kisaran 2,5 × 10⁵ Pa. Konversi satuan adalah langkah pertama yang wajib sebelum memakai rumus apa pun.'
    },
    {
      id: 2, cat: 'boyle', catLabel: 'Hukum Boyle', badge: 'Hukum Boyle', level: 'Dasar',
      question: 'Sejumlah gas ideal berada dalam tabung tertutup pada suhu tetap. Volumenya 6,0 mL dengan tekanan 2,4 atm. Jika gas diekspansikan hingga tekanannya menjadi 1,0 atm pada suhu yang sama, berapa volume akhir gas?',
      given: ['V₁ = 6,0 mL', 'P₁ = 2,4 atm', 'P₂ = 1,0 atm', 'Suhu (T) tetap'],
      asked: 'Volume akhir gas (V₂)',
      formula: 'P₁V₁ = P₂V₂ &nbsp;→&nbsp; V₂ = (P₁ × V₁) / P₂',
      steps: [
        'Karena suhu tetap, gunakan hukum Boyle: P₁V₁ = P₂V₂.',
        'Susun ulang untuk V₂: V₂ = (P₁ × V₁) / P₂',
        'Substitusi angka: V₂ = (2,4 × 6,0) / 1,0 = 14,4 / 1,0',
        'V₂ = <b>14,4 mL</b>'
      ],
      answer: 'V₂ = 14,4 mL',
      insight: 'Tekanan turun dari 2,4 atm menjadi 1,0 atm (menjadi 1/2,4 kali), sehingga volume naik 2,4 kali: 6,0 mL × 2,4 = 14,4 mL. Hasil ini masuk akal karena P dan V berbanding terbalik.'
    },
    {
      id: 3, cat: 'boyle', catLabel: 'Hukum Boyle', badge: 'Hukum Boyle', level: 'Menengah',
      question: 'Udara di dalam sebuah silinder tertutup memiliki volume 400 mL dan tekanan 76 cmHg pada suhu ruang. Udara kemudian dimampatkan pada suhu tetap hingga volumenya menjadi 250 mL. Berapa tekanan udara sekarang dalam cmHg dan atm?',
      given: ['V₁ = 400 mL', 'P₁ = 76 cmHg', 'V₂ = 250 mL', 'Suhu (T) tetap; 1 atm = 76 cmHg'],
      asked: 'Tekanan akhir (P₂) dalam cmHg dan atm',
      formula: 'P₁V₁ = P₂V₂ &nbsp;→&nbsp; P₂ = (P₁ × V₁) / V₂',
      steps: [
        'Susun ulang hukum Boyle untuk P₂: P₂ = (P₁ × V₁) / V₂',
        'Substitusi angka: P₂ = (76 × 400) / 250 = 30.400 / 250',
        'P₂ = <b>121,6 cmHg</b>',
        'Konversi ke atm: P₂ = 121,6 / 76 = <b>1,6 atm</b>'
      ],
      answer: 'P₂ = 121,6 cmHg = 1,6 atm',
      insight: 'Volume menyusut menjadi 250/400 = 0,625 kali semula, sehingga tekanan menjadi 1/0,625 = 1,6 kali semula. Perhatikan bahwa satuan mL boleh dipakai langsung karena konsisten di kedua keadaan.'
    },
    {
      id: 4, cat: 'charles', catLabel: 'Hukum Charles', badge: 'Hukum Charles', level: 'Dasar',
      question: 'Gas helium dalam balon memiliki volume 2,5 L pada suhu 27°C dan tekanan tetap. Balon kemudian dipanaskan hingga suhunya 87°C. Berapa volume balon sekarang?',
      given: ['V₁ = 2,5 L', 'T₁ = 27°C', 'T₂ = 87°C', 'Tekanan (P) tetap'],
      asked: 'Volume akhir balon (V₂)',
      formula: 'V₁ / T₁ = V₂ / T₂ &nbsp;→&nbsp; V₂ = (V₁ × T₂) / T₁',
      steps: [
        'Konversi suhu ke kelvin: T₁ = 27 + 273 = 300 K dan T₂ = 87 + 273 = 360 K.',
        'Gunakan hukum Charles: V₁/T₁ = V₂/T₂, maka V₂ = (V₁ × T₂) / T₁',
        'Substitusi angka: V₂ = (2,5 × 360) / 300 = 900 / 300',
        'V₂ = <b>3,0 L</b>'
      ],
      answer: 'V₂ = 3,0 L',
      insight: 'Suhu mutlak naik 360/300 = 1,2 kali, sehingga volume juga naik 1,2 kali (2,5 L → 3,0 L). Kalau 27°C dan 87°C dimasukkan langsung tanpa diubah ke kelvin, hasilnya akan keliru.'
    },
    {
      id: 5, cat: 'charles', catLabel: 'Hukum Charles', badge: 'Hukum Charles', level: 'Dasar',
      question: 'Sebuah piston berisi gas dengan volume 300 mL pada suhu 300 K. Gas dipanaskan pada tekanan tetap hingga volumenya menjadi 350 mL. Berapa suhu akhir gas dalam kelvin dan dalam derajat Celsius?',
      given: ['V₁ = 300 mL', 'T₁ = 300 K', 'V₂ = 350 mL', 'Tekanan (P) tetap'],
      asked: 'Suhu akhir (T₂) dalam K dan °C',
      formula: 'V₁ / T₁ = V₂ / T₂ &nbsp;→&nbsp; T₂ = (T₁ × V₂) / V₁',
      steps: [
        'Susun ulang hukum Charles untuk T₂: T₂ = (T₁ × V₂) / V₁',
        'Substitusi angka: T₂ = (300 × 350) / 300 = 350 K',
        'Konversi ke Celsius: T₂ = 350 − 273 = 77°C',
        'T₂ = <b>350 K = 77°C</b>'
      ],
      answer: 'T₂ = 350 K = 77°C',
      insight: 'Volume naik 350/300 ≈ 1,17 kali, maka suhu mutlak juga naik 1,17 kali. Perhatikan bahwa kenaikan dalam kelvin (50 K) tidak sama dengan kenaikan dalam Celsius—selisih keduanya sama besar, yaitu 50 derajat, tetapi titik nolnya berbeda.'
    },
    {
      id: 6, cat: 'gaylussac', catLabel: 'Hukum Gay-Lussac', badge: 'Hukum Gay-Lussac', level: 'Menengah',
      question: 'Ban sepeda motor berisi udara dengan tekanan 210 kPa pada suhu 27°C. Setelah dipacu jauh, suhu udara di dalam ban naik menjadi 57°C dan volumenya dianggap tetap. Berapa tekanan udara di dalam ban sekarang (dalam kPa dan atm)?',
      given: ['P₁ = 210 kPa', 'T₁ = 27°C', 'T₂ = 57°C', 'Volume (V) tetap'],
      asked: 'Tekanan akhir (P₂) dalam kPa dan atm',
      formula: 'P₁ / T₁ = P₂ / T₂ &nbsp;→&nbsp; P₂ = (P₁ × T₂) / T₁',
      steps: [
        'Konversi suhu: T₁ = 27 + 273 = 300 K; T₂ = 57 + 273 = 330 K.',
        'Susun ulang hukum Gay-Lussac: P₂ = (P₁ × T₂) / T₁',
        'Substitusi angka: P₂ = (210 × 330) / 300 = 210 × 1,1 = 231 kPa',
        'Konversi ke atm: P₂ = 231 / 101,325 ≈ 2,28 atm'
      ],
      answer: 'P₂ = 231 kPa ≈ 2,28 atm',
      insight: 'Kenaikan suhu 30 K dari 300 K menaikkan tekanan 10% (faktor 330/300 = 1,1). Inilah alasan tekanan ban diperiksa saat ban masih dingin, dan ban tidak boleh dipompa berlebihan sebelum perjalanan jauh.'
    },
    {
      id: 7, cat: 'gabungan', catLabel: 'Hukum Gas Gabungan', badge: 'Hukum Gas Gabungan', level: 'Menengah',
      question: 'Suatu gas ideal menempati volume 4,0 L dengan tekanan 1,5 atm pada suhu 300 K. Gas kemudian dipanaskan dan dimampatkan sehingga tekanannya menjadi 2,0 atm pada suhu 400 K. Berapa volume gas sekarang?',
      given: ['P₁ = 1,5 atm', 'V₁ = 4,0 L', 'T₁ = 300 K', 'P₂ = 2,0 atm', 'T₂ = 400 K'],
      asked: 'Volume akhir gas (V₂)',
      formula: 'P₁V₁ / T₁ = P₂V₂ / T₂ &nbsp;→&nbsp; V₂ = (P₁ × V₁ × T₂) / (T₁ × P₂)',
      steps: [
        'Gunakan hukum gas gabungan karena P, V, dan T berubah bersamaan (n tetap).',
        'Susun ulang untuk V₂: V₂ = (P₁ × V₁ × T₂) / (T₁ × P₂)',
        'Substitusi angka: V₂ = (1,5 × 4,0 × 400) / (300 × 2,0) = 2.400 / 600',
        'V₂ = <b>4,0 L</b>'
      ],
      answer: 'V₂ = 4,0 L',
      insight: 'Dua pengaruh saling meniadakan: suhu naik 400/300 = 4/3 kali (cenderung memperbesar volume), sedangkan tekanan naik 2,0/1,5 = 4/3 kali (cenderung memperkecil volume). Hasilnya volume tetap 4,0 L.'
    },
    {
      id: 8, cat: 'ideal', catLabel: 'Gas Ideal', badge: 'Persamaan Gas Ideal', level: 'Dasar',
      question: 'Gas oksigen sebanyak 20 L berada pada tekanan 2,0 atm dan suhu 300 K. Jika gas dianggap ideal, berapa mol gas oksigen yang ada di dalam wadah tersebut? (R = 0,082 L·atm/mol·K)',
      given: ['P = 2,0 atm', 'V = 20 L', 'T = 300 K', 'R = 0,082 L·atm/(mol·K)'],
      asked: 'Jumlah gas (n) dalam mol',
      formula: 'PV = nRT &nbsp;→&nbsp; n = (P × V) / (R × T)',
      steps: [
        'Susun ulang persamaan gas ideal untuk n: n = (P × V) / (R × T)',
        'Substitusi angka: n = (2,0 × 20) / (0,082 × 300) = 40 / 24,6',
        'n ≈ 1,626 mol',
        'n ≈ <b>1,63 mol</b>'
      ],
      answer: 'n ≈ 1,63 mol',
      insight: 'Sebanyak 1,63 mol setara dengan sekitar 1,63 × 6,022 × 10²³ ≈ 9,8 × 10²³ molekul—hampir satu miliar triliun partikel di dalam wadah 20 liter!'
    },
    {
      id: 9, cat: 'ideal', catLabel: 'Gas Ideal', badge: 'Persamaan Gas Ideal', level: 'Menengah',
      question: 'Sebuah tangki berukuran 10 L berisi 0,5 mol gas ideal. Jika tekanan gas terukur 150 kPa, berapa suhu gas tersebut dalam kelvin? Gunakan R = 8,314 J/mol·K.',
      given: ['n = 0,5 mol', 'V = 10 L', 'P = 150 kPa', 'R = 8,314 J/(mol·K)'],
      asked: 'Suhu gas (T) dalam kelvin',
      formula: 'PV = nRT &nbsp;→&nbsp; T = (P × V) / (n × R)',
      steps: [
        'Samakan satuan dengan R = 8,314 J/mol·K: V = 10 L = 10 × 10⁻³ = 0,01 m³ dan P = 150 kPa = 150.000 Pa.',
        'Susun ulang: T = (P × V) / (n × R)',
        'Substitusi angka: T = (150.000 × 0,01) / (0,5 × 8,314) = 1.500 / 4,157',
        'T ≈ 360,8 K'
      ],
      answer: 'T ≈ 360,8 K',
      insight: 'Gunakan R = 8,314 J/mol·K hanya jika tekanan dalam pascal dan volume dalam m³. Jika ingin memakai R = 0,082 L·atm/mol·K, ubah dulu P menjadi atm (≈ 1,48 atm) dan V tetap dalam liter—hasilnya akan sama.'
    },
    {
      id: 10, cat: 'kontekstual', catLabel: 'Kontekstual', badge: 'Kontekstual · Gas Ideal', level: 'Tantangan',
      question: 'Sebuah tabung LPG berisi 4,0 mol gas pada suhu 300 K dan volume 12 L. Anggap gas ideal. (a) Berapa tekanan gas di dalam tabung dalam atm dan kPa? (b) Jelaskan mengapa dinding tabung LPG dibuat tebal dan kuat!',
      given: ['n = 4,0 mol', 'T = 300 K', 'V = 12 L', 'R = 0,082 L·atm/(mol·K); 1 atm = 101,325 kPa'],
      asked: '(a) Tekanan gas P dalam atm dan kPa; (b) alasan dinding tabung LPG tebal dan kuat',
      formula: 'P = (n × R × T) / V &nbsp;·&nbsp; 1 atm = 101,325 kPa',
      steps: [
        '(a) Gunakan persamaan gas ideal: P = (n × R × T) / V',
        'P = (4,0 × 0,082 × 300) / 12 = 98,4 / 12 = <b>8,2 atm</b>',
        'Konversi ke kPa: P = 8,2 × 101,325 ≈ 830,9 kPa ≈ <b>831 kPa</b>',
        '(b) Tekanan gas di dalam tabung sangat besar (≈ 8 kali tekanan udara luar). Dinding tabung harus tebal dan kuat agar mampu menahan gaya dari dalam sehingga tabung tidak pecah atau bocor.'
      ],
      answer: '(a) P = 8,2 atm ≈ 831 kPa; (b) tekanan gas sangat tinggi sehingga tabung harus kuat dan tebal',
      insight: 'Tekanan sekitar 8 kali tekanan atmosfer menjelaskan mengapa tabung LPG dirancang sebagai bejana tekan dan tidak boleh dipanaskan berlebihan. Dalam kenyataan, LPG dapat mencair di dalam tabung pada tekanan tinggi—kondisi ketika model gas ideal mulai menyimpang.'
    }
  ];

  let exampleFilter = 'semua';
  const solvedExamples = new Set();
  let examplesReady = false;

  function buildExampleFilters() {
    const wrap = $('#exampleFilters');
    if (!wrap) return;
    wrap.innerHTML = EXAMPLE_CATS.map(c => {
      const count = c.id === 'semua' ? EXAMPLES.length : EXAMPLES.filter(ex => ex.cat === c.id).length;
      const on = c.id === exampleFilter;
      return `<button class="filter-pill${on ? ' active' : ''}" type="button" data-filter="${c.id}" aria-pressed="${on ? 'true' : 'false'}">${c.label}<span>${count}</span></button>`;
    }).join('');
  }

  function updateExampleProgress() {
    const countEl = $('#exampleCount'), bar = $('#exampleBar');
    if (countEl) countEl.textContent = String(solvedExamples.size);
    if (bar) bar.style.width = `${(solvedExamples.size / EXAMPLES.length) * 100}%`;
  }

  function applyExampleFilter() {
    $$('.example-card').forEach(card => {
      card.hidden = !(exampleFilter === 'semua' || card.dataset.cat === exampleFilter);
    });
  }

  function renderExamples() {
    const list = $('#exampleList');
    if (!list) return;
    list.innerHTML = EXAMPLES.map(ex => `
      <article class="example-card card cat-${ex.cat}" data-cat="${ex.cat}" data-example="${ex.id}">
        <div class="ex-head">
          <div class="ex-meta">
            <span class="ex-num">Soal ${String(ex.id).padStart(2, '0')}</span>
            <span class="badge">${ex.badge}</span>
            <span class="ex-level">${ex.level}</span>
          </div>
        </div>
        <h3 class="ex-question">${ex.question}</h3>
        <div class="ex-given-asked">
          <div class="ex-box"><small>Diketahui</small><ul>${ex.given.map(item => `<li>${item}</li>`).join('')}</ul></div>
          <div class="ex-box"><small>Ditanya</small><p>${ex.asked}</p></div>
        </div>
        <div class="ex-formula"><small>Rumus</small><div>${ex.formula}</div></div>
        <button class="btn btn-ghost btn-sm ex-toggle" type="button" data-toggle-solution aria-expanded="false" aria-controls="sol-${ex.id}">
          ${icon('chevron-down')}<span>Lihat Pembahasan</span>
        </button>
        <div class="ex-solution" id="sol-${ex.id}" hidden>
          <div class="ex-solution-head"><span>Langkah pengerjaan</span></div>
          <ol class="ex-steps">${ex.steps.map(step => `<li>${step}</li>`).join('')}</ol>
          <div class="ex-answer"><span>Jawaban akhir</span><strong>${ex.answer}</strong></div>
          <p class="ex-insight">${icon('bulb')}<span>${ex.insight}</span></p>
        </div>
      </article>
    `).join('');
    applyExampleFilter();
    updateExampleProgress();
  }

  function onEnterExamples() {
    if (examplesReady) return;
    examplesReady = true;
    buildExampleFilters();
    renderExamples();

    const filters = $('#exampleFilters');
    if (filters) {
      filters.addEventListener('click', (e) => {
        const pill = e.target.closest('[data-filter]');
        if (!pill) return;
        exampleFilter = pill.dataset.filter;
        buildExampleFilters();
        applyExampleFilter();
      });
    }

    const list = $('#exampleList');
    if (list) {
      list.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-toggle-solution]');
        if (!btn) return;
        const card = btn.closest('.example-card');
        const solution = card ? card.querySelector('.ex-solution') : null;
        if (!solution) return;
        const willOpen = solution.hidden;
        solution.hidden = !willOpen;
        btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        const label = btn.querySelector('span');
        if (label) label.textContent = willOpen ? 'Sembunyikan Pembahasan' : 'Lihat Pembahasan';
        if (willOpen) {
          solvedExamples.add(Number(card.dataset.example));
          updateExampleProgress();
        }
      });
    }
  }

  /* =========================================================
     KUIS — 9 pertanyaan dengan umpan balik instan
     ========================================================= */
  const QUIZ = [
    {
      kind: 'Konsep · Hukum Boyle', short: 'Volume diperkecil setengah pada suhu tetap',
      question: 'Volume gas ideal di dalam silinder tertutup diperkecil menjadi setengah volume semula pada suhu tetap. Apa yang terjadi pada tekanan gas?',
      options: ['Tekanan menjadi setengah kali semula', 'Tekanan menjadi dua kali semula', 'Tekanan tetap sama', 'Tekanan menjadi empat kali semula'],
      answer: 1,
      explain: 'Pada suhu tetap berlaku hukum Boyle: P₁V₁ = P₂V₂. Jika V₂ = ½V₁, maka P₂ = P₁V₁/V₂ = 2P₁. Tekanan berbanding terbalik dengan volume, sehingga volume yang menjadi setengah membuat tekanan menjadi <b>dua kali</b> semula.'
    },
    {
      kind: 'Konsep · Hukum Charles', short: 'Bentuk grafik V–T pada tekanan tetap',
      question: 'Grafik hubungan volume (V) terhadap suhu mutlak (T) untuk sejumlah gas pada tekanan tetap berbentuk…',
      options: ['Garis lurus melalui titik asal', 'Kurva hiperbola', 'Garis mendatar', 'Garis lurus yang memotong sumbu V'],
      answer: 0,
      explain: 'Hukum Charles menyatakan V ∝ T pada tekanan dan jumlah gas tetap, sehingga V/T = konstan. Grafik V terhadap T (dalam kelvin) berupa garis lurus yang bila diperpanjang melewati titik asal (0 K).'
    },
    {
      kind: 'Konsep · Hukum Gay-Lussac', short: 'Tekanan ban naik setelah perjalanan jauh',
      question: 'Setelah kendaraan menempuh perjalanan jauh, tekanan ban meningkat. Jika volume ban dianggap tetap, penjelasan yang paling tepat adalah…',
      options: ['Jumlah partikel gas di dalam ban bertambah', 'Partikel gas bergerak lebih cepat sehingga menumbuk dinding lebih sering dan lebih kuat', 'Volume ban menyusut karena panas', 'Gas di dalam ban berubah menjadi cairan'],
      answer: 1,
      explain: 'Suhu udara di dalam ban naik akibat gesekan, sehingga energi kinetik partikel meningkat. Pada volume tetap, partikel menumbuk dinding lebih sering dan dengan gaya lebih besar, sehingga tekanan naik (P ∝ T, hukum Gay-Lussac). Jumlah partikel tetap karena ban tertutup rapat.'
    },
    {
      kind: 'Konsep · Benar atau Salah', short: 'Suhu harus dinyatakan dalam kelvin',
      question: 'Benar atau salah: dalam perhitungan dengan hukum Charles dan hukum Gay-Lussac, suhu harus dinyatakan dalam kelvin.',
      options: ['Benar', 'Salah'],
      answer: 0,
      explain: 'Benar. Perbandingan V/T dan P/T hanya berlaku untuk suhu mutlak (kelvin), karena 0 K adalah titik nol energi kinetik partikel. Memasukkan suhu dalam °C langsung ke perbandingan akan menghasilkan nilai yang salah.'
    },
    {
      kind: 'Hitungan · Hukum Boyle', short: 'Tekanan setelah volume diperkecil',
      question: 'Gas menempati volume 4 L pada tekanan 1,5 atm. Jika suhu dipertahankan tetap dan volume diubah menjadi 2 L, berapa tekanan gas sekarang?',
      options: ['0,75 atm', '3,0 atm', '6,0 atm', '1,5 atm'],
      answer: 1,
      explain: 'P₁V₁ = P₂V₂ → P₂ = (P₁ × V₁) / V₂ = (1,5 × 4) / 2 = 3,0 atm. Volume diperkecil menjadi setengahnya, sehingga tekanan menjadi dua kali semula.'
    },
    {
      kind: 'Hitungan · Hukum Charles', short: 'Volume setelah suhu dinaikkan menjadi 600 K',
      question: 'Gas ideal bervolume 300 mL pada suhu 300 K. Pada tekanan tetap, suhu dinaikkan menjadi 600 K. Berapa volume gas sekarang?',
      options: ['150 mL', '300 mL', '600 mL', '900 mL'],
      answer: 2,
      explain: 'V₁/T₁ = V₂/T₂ → V₂ = V₁ × T₂/T₁ = 300 × 600/300 = 600 mL. Suhu mutlak naik dua kali, sehingga volume juga naik dua kali.'
    },
    {
      kind: 'Hitungan · Gas Ideal', short: 'Volume 0,5 mol gas pada 1 atm dan 300 K',
      question: 'Berapa volume 0,5 mol gas ideal pada tekanan 1 atm dan suhu 300 K? (R = 0,082 L·atm/mol·K)',
      options: ['6,15 L', '12,3 L', '24,6 L', '41 L'],
      answer: 1,
      explain: 'PV = nRT → V = nRT/P = (0,5 × 0,082 × 300) / 1 = 12,3 L. Bandingkan dengan 1 mol gas pada kondisi yang sama yang bervolume 24,6 L—volume sebanding dengan jumlah mol.'
    },
    {
      kind: 'Konsep · Hukum Avogadro', short: 'Perbandingan volume H₂ dan O₂',
      question: 'Pada suhu dan tekanan yang sama, 2 mol gas H₂ dibandingkan dengan 1 mol gas O₂. Pernyataan yang benar adalah…',
      options: ['Volume H₂ dua kali volume O₂', 'Volume H₂ setengah volume O₂', 'Volume keduanya sama', 'Volume H₂ empat kali volume O₂'],
      answer: 0,
      explain: 'Hukum Avogadro: pada T dan P yang sama, V ∝ n. Maka V(H₂)/V(O₂) = n(H₂)/n(O₂) = 2/1. Volume H₂ dua kali volume O₂ dan tidak bergantung pada jenis gasnya.'
    },
    {
      kind: 'Konsep · Gas Ideal vs Nyata', short: 'Kondisi gas nyata menyimpang dari gas ideal',
      question: 'Gas nyata paling menyimpang dari perilaku gas ideal pada kondisi…',
      options: ['tekanan rendah dan suhu tinggi', 'tekanan tinggi dan suhu rendah', 'tekanan rendah dan suhu rendah', 'tekanan tinggi dan suhu tinggi'],
      answer: 1,
      explain: 'Pada tekanan tinggi, partikel gas berdekatan sehingga volume partikel dan gaya antarmolekul menjadi signifikan. Pada suhu rendah, energi kinetik partikel kecil sehingga gaya tarik-menarik antarmolekul makin dominan. Karena itu gas nyata menyimpang paling jelas pada tekanan tinggi dan suhu rendah.'
    }
  ];

  const quizState = { started: false, index: 0, answers: [], score: 0 };

  function resetQuizState() {
    quizState.started = false;
    quizState.index = 0;
    quizState.answers = [];
    quizState.score = 0;
  }

  function quizStartHTML() {
    return `
      <div class="quiz-card quiz-start">
        <div class="quiz-hero-icon">${icon('quiz')}</div>
        <p class="eyebrow">KUIS INTERAKTIF</p>
        <h3>Uji pemahamanmu tentang persamaan gas</h3>
        <p>Sembilan pertanyaan campuran konsep dan hitungan. Setiap jawaban langsung dinilai dan diberi penjelasan, lalu skor serta tinjauan lengkap muncul di akhir.</p>
        <div class="quiz-meta">
          <span class="quiz-meta-chip">${icon('list')} 9 pertanyaan</span>
          <span class="quiz-meta-chip">${icon('clock')} ± 8 menit</span>
          <span class="quiz-meta-chip">${icon('check')} Umpan balik instan</span>
        </div>
        <ul class="quiz-rules">
          <li>Pilih <b>satu jawaban</b> yang paling tepat—jawaban langsung dinilai.</li>
          <li>Setiap soal dilengkapi <b>penjelasan</b>, baik jawabanmu benar maupun salah.</li>
          <li>Skor dan <b>tinjauan lengkap</b> dapat dibuka kembali di akhir kuis.</li>
          <li>Kamu bebas <b>mengulang kuis</b> kapan saja.</li>
        </ul>
        <button class="btn btn-primary" type="button" data-quiz-action="start">Mulai Kuis ${icon('arrow-right')}</button>
      </div>`;
  }

  function quizQuestionHTML() {
    const total = QUIZ.length;
    const q = QUIZ[quizState.index];
    const answered = quizState.answers[quizState.index] || null;
    const progress = ((quizState.index + (answered ? 1 : 0)) / total) * 100;
    const twoCol = q.options.length === 2 ? ' two-col' : '';

    const optionsHtml = q.options.map((opt, i) => {
      let cls = '', extra = '';
      if (answered) {
        if (i === q.answer) { cls = ' correct'; extra = icon('check', 'icon opt-icon'); }
        else if (i === answered.selected) { cls = ' wrong'; extra = icon('x', 'icon opt-icon'); }
        else cls = ' dimmed';
      }
      return `<button class="quiz-option${cls}" type="button" data-quiz-action="option" data-option="${i}" ${answered ? 'disabled' : ''}>
        <span class="opt-key">${String.fromCharCode(65 + i)}</span>
        <span class="opt-text">${opt}</span>${extra}
      </button>`;
    }).join('');

    let feedback = '';
    if (answered) {
      const ok = answered.correct;
      feedback = `
        <div class="quiz-feedback ${ok ? 'correct' : 'wrong'}">
          ${icon(ok ? 'check' : 'x')}
          <div>
            <h4>${ok ? 'Tepat!' : 'Belum tepat.'}</h4>
            <p>${q.explain}</p>
          </div>
        </div>
        <div class="quiz-next-row">
          <button class="btn btn-primary btn-sm" type="button" data-quiz-action="next">
            ${quizState.index === total - 1 ? 'Lihat Hasil' : 'Pertanyaan Berikutnya'} ${icon('arrow-right')}
          </button>
        </div>`;
    }

    return `
      <div class="quiz-card">
        <div class="quiz-top">
          <div class="quiz-top-left">
            <span class="quiz-step">Pertanyaan ${quizState.index + 1} / ${total}</span>
            <span class="quiz-score-pill">${icon('target')} Skor ${quizState.score}</span>
          </div>
        </div>
        <div class="progress-track quiz-progress"><span style="width:${progress}%"></span></div>
        <div class="quiz-qcard">
          <span class="quiz-qtype">${q.kind}</span>
          <h3 class="quiz-question">${q.question}</h3>
          <div class="quiz-options${twoCol}">${optionsHtml}</div>
          ${feedback}
        </div>
      </div>`;
  }

  function quizResultHTML() {
    const total = QUIZ.length;
    const score = quizState.score;
    const pct = Math.round((score / total) * 100);
    const deg = (score / total) * 360;
    let title, msg;
    if (score === total) {
      title = 'Sempurna!';
      msg = 'Semua jawaban tepat. Kamu sudah menguasai hukum-hukum gas, dari Boyle sampai gas ideal.';
    } else if (score >= 7) {
      title = 'Luar biasa!';
      msg = 'Pemahamanmu sudah kuat. Tinjau pembahasan soal yang terlewat untuk menutup celah kecil yang tersisa.';
    } else if (score >= 5) {
      title = 'Bagus, teruskan!';
      msg = 'Dasar pemahamanmu sudah ada. Pelajari kembali bagian Teori dan Simulasi, lalu coba ulangi kuis.';
    } else {
      title = 'Tetap semangat!';
      msg = 'Jangan menyerah. Baca ulang ringkasan di bagian Teori, coba simulasi dan contoh soal, lalu ulangi kuis ini.';
    }

    const review = QUIZ.map((q, i) => {
      const a = quizState.answers[i] || { selected: -1, correct: false };
      const chosen = a.selected >= 0 ? q.options[a.selected] : 'Tidak dijawab';
      return `<details class="quiz-review-item">
        <summary>
          <span class="rv-mark ${a.correct ? 'ok' : 'no'}">${icon(a.correct ? 'check' : 'x')}</span>
          <span>${i + 1}. ${q.short}</span>
        </summary>
        <div class="quiz-review-body">
          <p><b>Jawabanmu:</b> <span class="${a.correct ? 'ans-ok' : 'ans-no'}">${chosen}</span></p>
          <p><b>Jawaban benar:</b> <span class="ans-ok">${q.options[q.answer]}</span></p>
          <p>${q.explain}</p>
        </div>
      </details>`;
    }).join('');

    return `
      <div class="quiz-card quiz-result">
        <div class="quiz-ring-wrap">
          <div class="quiz-ring" style="--deg:${deg}deg" role="img" aria-label="Skor ${score} dari ${total}, atau ${pct} persen">
            <div class="quiz-ring-inner"><strong>${pct}</strong><small>dari 100</small></div>
          </div>
        </div>
        <p class="eyebrow" style="justify-content:center">HASIL KUIS</p>
        <h3>${title}</h3>
        <p>${msg}</p>
        <span class="quiz-result-score">Skor: ${score} / ${total} jawaban benar</span>
        <div class="quiz-result-actions">
          <button class="btn btn-primary btn-sm" type="button" data-nav="kesimpulan">Lanjut ke Kesimpulan ${icon('arrow-right')}</button>
          <button class="btn btn-ghost btn-sm" type="button" data-quiz-action="restart">${icon('reset')} Ulangi Kuis</button>
          <button class="btn btn-ghost btn-sm" type="button" data-nav="teori">${icon('book')} Pelajari Teori Lagi</button>
        </div>
        <div class="quiz-review">
          <div class="quiz-review-head">Tinjauan jawaban—klik untuk membuka penjelasan</div>
          <div class="quiz-review-list">${review}</div>
        </div>
      </div>`;
  }

  function renderQuiz() {
    const root = $('#quizRoot');
    if (!root) return;
    if (!quizState.started) { root.innerHTML = quizStartHTML(); return; }
    if (quizState.index >= QUIZ.length) { root.innerHTML = quizResultHTML(); return; }
    root.innerHTML = quizQuestionHTML();
  }

  function initQuiz() {
    const root = $('#quizRoot');
    if (!root) return;
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-quiz-action]');
      if (!btn) return;
      const action = btn.dataset.quizAction;
      if (action === 'start') {
        resetQuizState();
        quizState.started = true;
        renderQuiz();
        const main = $('#appMain');
        if (main) main.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (action === 'option') {
        if (quizState.index >= QUIZ.length) return;
        if (quizState.answers[quizState.index]) return;
        const selected = Number(btn.dataset.option);
        const q = QUIZ[quizState.index];
        const correct = selected === q.answer;
        quizState.answers[quizState.index] = { selected, correct };
        if (correct) quizState.score += 1;
        renderQuiz();
      } else if (action === 'next') {
        quizState.index += 1;
        renderQuiz();
        const main = $('#appMain');
        if (main) {
          const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          main.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
        }
      } else if (action === 'restart') {
        resetQuizState();
        renderQuiz();
        const main = $('#appMain');
        if (main) main.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

    $$('[data-reset-quiz]').forEach(btn => {
      btn.addEventListener('click', () => { resetQuizState(); });
    });
  }

  /* =========================================================
     SIMULASI — PHET (dimuat saat diminta)
     ========================================================= */
  function initPhet() {
    const frame = $('#phetFrame');
    const placeholder = $('#phetPlaceholder');
    if (!frame) return;
    let loaded = false;
    const load = () => {
      if (loaded) return;
      loaded = true;
      frame.src = frame.dataset.src;
      frame.hidden = false;
      if (placeholder) placeholder.hidden = true;
      toast('Memuat simulasi PhET… dibutuhkan koneksi internet.', 'warn');
    };
    ['#loadPhet', '#loadPhet2'].forEach(sel => {
      const btn = $(sel);
      if (btn) btn.addEventListener('click', load);
    });
  }

  /* =========================================================
     INISIALISASI
     ========================================================= */
  function init() {
    buildHeroParticles();
    applyProfile();
    initSimulator();
    initCalculator();
    initQuiz();
    initPhet();
    onRoute();
  }

  init();
})();

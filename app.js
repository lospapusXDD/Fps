/* Los Papus · FPS Benchmark
   Mide los FPS de esta prueba visual en el navegador.
   No aumenta los FPS de ningún juego. */

const MODES = {
  normal: { particles: 120,  linkDist: 110, maxLinks: 400,  glow: false, bolts: 0, dprCap: 2   },
  medium: { particles: 400,  linkDist: 95,  maxLinks: 900,  glow: false, bolts: 0, dprCap: 2   },
  heavy:  { particles: 900,  linkDist: 80,  maxLinks: 1600, glow: true,  bolts: 1, dprCap: 1.5 },
  stress: { particles: 2000, linkDist: 70,  maxLinks: 2800, glow: true,  bolts: 3, dprCap: 1.25}
};

const COLS = {
  cyan:  [0, 240, 200],
  green: [45, 255, 136],
  red:   [255, 52, 70]
};

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });
const graph = document.getElementById('graph');
const gctx = graph.getContext('2d');

let W = 1, H = 1, dpr = 1;
const MODE_LABELS = { normal: 'NORMAL', medium: 'MEDIO', heavy: 'PESADO', stress: 'STRESS' };
let mode = 'normal';
let cfg = MODES.normal;
let particles = [];
let sprites = { cyan: null, green: null, red: null, glowC: null, glowG: null, glowR: null };
let linksDrawn = 0;

let frameCount = 0;
let fps = 0, fpsMax = 0, fpsMin = Infinity, fpsSum = 0, fpsSamples = 0;
let fpsHistory = [];
let startTime = performance.now();
let lastFPSTime = performance.now();
let fpsFrames = 0;
let mouseX = 0, mouseY = 0;
let running = true;
let rafId = 0;

// ── Canvas size ────────────────────────────────────────
function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  dpr = Math.min(cfg.dprCap, window.devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.floor(W * dpr));
  canvas.height = Math.max(1, Math.floor(H * dpr));
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const gw = graph.clientWidth || 500;
  const gh = 56;
  const gdpr = Math.min(2, window.devicePixelRatio || 1);
  graph.width = Math.max(1, Math.floor(gw * gdpr));
  graph.height = Math.max(1, Math.floor(gh * gdpr));
  gctx.setTransform(gdpr, 0, 0, gdpr, 0, 0);
  graph._cssW = gw;
  graph._cssH = gh;
  drawGraph();
}

function makeSprite(rgb, radius, glow) {
  const pad = glow ? radius * 5 : 1;
  const size = Math.ceil((radius + pad) * 2);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const cx = size / 2, cy = size / 2;
  if (glow) {
    const g = x.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius + pad);
    g.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.55)`);
    g.addColorStop(0.35, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.18)`);
    g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    x.fillStyle = g;
    x.fillRect(0, 0, size, size);
  }
  x.beginPath();
  x.arc(cx, cy, radius, 0, Math.PI * 2);
  x.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.95)`;
  x.fill();
  return c;
}

function buildSprites() {
  sprites.cyan  = makeSprite(COLS.cyan,  2.2, false);
  sprites.green = makeSprite(COLS.green, 2.2, false);
  sprites.red   = makeSprite(COLS.red,   2.2, false);
  sprites.glowC = makeSprite(COLS.cyan,  2.4, true);
  sprites.glowG = makeSprite(COLS.green, 2.4, true);
  sprites.glowR = makeSprite(COLS.red,   2.4, true);
}

function createParticle() {
  const roll = Math.random();
  const kind = roll > 0.62 ? 'cyan' : roll > 0.32 ? 'green' : 'red';
  return {
    x: Math.random() * W,
    y: Math.random() * H,
    vx: (Math.random() - 0.5) * 2,
    vy: (Math.random() - 0.5) * 2,
    size: 1 + Math.random() * 2.4,
    life: Math.random() * Math.PI * 2,
    kind
  };
}

function initParticles() {
  const count = cfg.particles;
  if (particles.length === count) return;
  if (particles.length < count) {
    while (particles.length < count) particles.push(createParticle());
  } else {
    particles.length = count;
  }
}

// ── Physics + draw ─────────────────────────────────────
function stepParticles() {
  const mx = mouseX, my = mouseY;
  const glow = cfg.glow;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const dx = mx - p.x;
    const dy = my - p.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < 40000 && d2 > 0.01) { // 200px
      const inv = 1 / Math.sqrt(d2);
      p.vx += dx * inv * 0.28;
      p.vy += dy * inv * 0.28;
    }
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.x += p.vx;
    p.y += p.vy;
    p.life += 0.04;
    if (p.x < 0) { p.x = 0; p.vx *= -1; }
    else if (p.x > W) { p.x = W; p.vx *= -1; }
    if (p.y < 0) { p.y = 0; p.vy *= -1; }
    else if (p.y > H) { p.y = H; p.vy *= -1; }

    const pulse = 0.72 + Math.sin(p.life) * 0.28;
    const spr = glow
      ? (p.kind === 'red' ? sprites.glowR : p.kind === 'green' ? sprites.glowG : sprites.glowC)
      : (p.kind === 'red' ? sprites.red   : p.kind === 'green' ? sprites.green : sprites.cyan);
    // El sprite se dibuja al tamaño del núcleo (p.size), el glow ya viene en el lienzo.
    const coreR = 2.2;
    const scale = (p.size * pulse) / coreR;
    const dw = spr.width * scale, dh = spr.height * scale;
    ctx.globalAlpha = glow ? 0.88 : 0.9;
    ctx.drawImage(spr, p.x - dw / 2, p.y - dh / 2, dw, dh);
  }
  ctx.globalAlpha = 1;
}

function drawLinks() {
  const n = particles.length;
  const dist = cfg.linkDist;
  const dist2 = dist * dist;
  const cell = dist;
  const cols = Math.max(1, Math.ceil(W / cell));
  const buckets = new Map();

  for (let i = 0; i < n; i++) {
    const cx = (particles[i].x / cell) | 0;
    const cy = (particles[i].y / cell) | 0;
    const k = cx + cy * cols;
    let b = buckets.get(k);
    if (!b) { b = []; buckets.set(k, b); }
    b.push(i);
  }

  // Three alpha buckets, one path each — much cheaper than stroke-per-line.
  const paths = [new Path2D(), new Path2D(), new Path2D()];
  let links = 0;
  const maxLinks = cfg.maxLinks;

  for (let i = 0; i < n && links < maxLinks; i++) {
    const p = particles[i];
    const cx = (p.x / cell) | 0;
    const cy = (p.y / cell) | 0;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const b = buckets.get((cx + ox) + (cy + oy) * cols);
        if (!b) continue;
        for (let t = 0; t < b.length; t++) {
          const j = b[t];
          if (j <= i) continue;
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const d2 = dx * dx + dy * dy;
          if (d2 >= dist2 || d2 === 0) continue;
          const a = 1 - Math.sqrt(d2) / dist;
          const path = a > 0.66 ? paths[0] : a > 0.33 ? paths[1] : paths[2];
          path.moveTo(p.x, p.y);
          path.lineTo(q.x, q.y);
          links++;
          if (links >= maxLinks) break;
        }
        if (links >= maxLinks) break;
      }
      if (links >= maxLinks) break;
    }
  }

  ctx.lineWidth = 0.6;
  ctx.strokeStyle = 'rgba(0,240,200,0.28)';
  ctx.stroke(paths[0]);
  ctx.strokeStyle = 'rgba(0,240,200,0.16)';
  ctx.stroke(paths[1]);
  ctx.strokeStyle = 'rgba(0,240,200,0.07)';
  ctx.stroke(paths[2]);
  linksDrawn = links;
}

function drawBolts() {
  const n = cfg.bolts;
  if (!n) return;
  ctx.lineJoin = 'round';
  for (let i = 0; i < n; i++) {
    let lx = W / 2 + (Math.random() - 0.5) * 80;
    let ly = H / 2 + (Math.random() - 0.5) * 80;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    for (let s = 0; s < 6; s++) {
      lx += (mouseX - lx) * 0.3 + (Math.random() - 0.5) * 50;
      ly += (mouseY - ly) * 0.3 + (Math.random() - 0.5) * 50;
      ctx.lineTo(lx, ly);
    }
    ctx.strokeStyle = `rgba(0,240,200,${0.12 + Math.random() * 0.28})`;
    ctx.lineWidth = 0.8 + Math.random() * 1.4;
    ctx.stroke();
  }
}

// ── Graph ──────────────────────────────────────────────
function drawGraph() {
  const gw = graph._cssW || graph.clientWidth || 500;
  const gh = graph._cssH || 56;
  gctx.clearRect(0, 0, gw, gh);
  gctx.fillStyle = 'rgba(0,10,16,0.55)';
  gctx.fillRect(0, 0, gw, gh);

  if (fpsHistory.length < 2) return;
  const maxFPS = Math.max(...fpsHistory, 60);
  const step = gw / (fpsHistory.length - 1);

  gctx.strokeStyle = 'rgba(0,240,200,0.12)';
  gctx.lineWidth = 1;
  [30, 60, 90, 120].forEach(v => {
    const y = gh - (v / maxFPS) * gh;
    if (y < 0 || y > gh) return;
    gctx.beginPath();
    gctx.moveTo(0, y);
    gctx.lineTo(gw, y);
    gctx.stroke();
  });

  gctx.beginPath();
  fpsHistory.forEach((f, i) => {
    const x = i * step;
    const y = gh - (f / maxFPS) * gh;
    i === 0 ? gctx.moveTo(x, y) : gctx.lineTo(x, y);
  });
  gctx.strokeStyle = '#00f0c8';
  gctx.lineWidth = 1.6;
  gctx.stroke();
  gctx.lineTo((fpsHistory.length - 1) * step, gh);
  gctx.lineTo(0, gh);
  gctx.closePath();
  gctx.fillStyle = 'rgba(0,240,200,0.10)';
  gctx.fill();
}

// ── FPS + UI ───────────────────────────────────────────
function getFPSColor(f) {
  if (f >= 90) return '#2dffb0';
  if (f >= 60) return '#00f0c8';
  if (f >= 30) return '#ffb020';
  return '#ff4455';
}

function getRating(f) {
  if (f >= 120) return { t: 'DIOS MODE',    c: '#00f0c8' };
  if (f >= 90)  return { t: 'EXCELENTE',    c: '#2dffb0' };
  if (f >= 60)  return { t: 'MUY BIEN',     c: '#2dffb0' };
  if (f >= 45)  return { t: 'ACEPTABLE',    c: '#ffb020' };
  if (f >= 30)  return { t: 'LAGGY',        c: '#ffb020' };
  if (f >= 15)  return { t: 'DIAPOSITIVAS', c: '#ff4455' };
  return             { t: 'TU PC SUFRE',   c: '#ff4455' };
}

function getStability() {
  if (fpsHistory.length < 4) return { pct: 0, t: 'CALCULANDO' };
  const avg = fpsSum / fpsSamples;
  const variance = fpsHistory.reduce((s, f) => s + Math.abs(f - avg), 0) / fpsHistory.length;
  const stab = Math.max(0, Math.min(100, 100 - variance * 2));
  let t = 'ESTABLE';
  if (stab < 80) t = 'IRREGULAR';
  if (stab < 60) t = 'INESTABLE';
  return { pct: Math.round(stab), t };
}

function el(id) { return document.getElementById(id); }

function updateUI() {
  const col = getFPSColor(fps);
  const r = getRating(fps);
  const avg = fpsSamples ? Math.round(fpsSum / fpsSamples) : 0;
  const sorted = [...fpsHistory].sort((a, b) => a - b);
  // Con 60 muestras, el percentil 1% cae en el valor más bajo (es casi un mínimo).
  const low1 = sorted[Math.max(0, Math.floor(sorted.length * 0.01))] || fps;
  const stab = getStability();
  const elapsed = Math.round((performance.now() - startTime) / 1000);
  const pct = Math.min(100, fps / 144 * 100);
  const cnt = cfg.particles;

  const num = el('fps-num');
  num.textContent = fps || '--';
  num.style.color = col;
  num.style.filter = `drop-shadow(0 0 22px ${col}99)`;
  el('fps-bar').style.width = pct + '%';
  el('fps-bar').style.background = col;
  el('rating-text').textContent = r.t;
  el('rating-text').style.color = r.c;

  el('s-fps').textContent = fps;
  el('s-fps').style.color = col;
  el('s-max').textContent = fpsMax || '--';
  el('s-min').textContent = fpsMin === Infinity ? '--' : fpsMin;
  el('s-min').className = 'v' + (fpsMin < 30 ? ' bad' : fpsMin < 60 ? ' warn' : '');
  el('s-avg').textContent = avg || '--';
  el('s-low').textContent = low1 || '--';
  el('s-low').className = 'v' + (low1 < 30 ? ' bad' : low1 < 60 ? ' warn' : '');
  el('s-frames').textContent = frameCount.toLocaleString('es-CO');
  el('s-parts').textContent = cnt.toLocaleString('es-CO');
  el('b-parts').style.width = (cnt / 2000 * 100) + '%';
  el('s-links').textContent = linksDrawn.toLocaleString('es-CO');
  el('b-links').style.width = Math.min(100, linksDrawn / 28) + '%';

  el('s-res').textContent = W + '×' + H;
  el('s-dpr').textContent = (window.devicePixelRatio || 1).toFixed(1) + '×';
  el('s-mode').textContent = MODE_LABELS[mode] || mode.toUpperCase();
  el('s-time').textContent = elapsed + 's';
  el('s-rating').textContent = r.t;
  el('s-rating').style.color = r.c;
  el('s-stab').textContent = stab.t === 'CALCULANDO' ? 'CALCULANDO' : (stab.pct + '% ' + stab.t);
  el('b-stab').style.width = (stab.t === 'CALCULANDO' ? 0 : stab.pct) + '%';
  el('b-stab').style.background = stab.pct > 80 ? '#00f0c8' : stab.pct > 60 ? '#ffb020' : '#ff4455';
}

function updateFPS(now) {
  fpsFrames++;
  const elapsed = now - lastFPSTime;
  if (elapsed >= 500) {
    fps = Math.round(fpsFrames / (elapsed / 1000));
    fpsFrames = 0;
    lastFPSTime = now;
    fpsHistory.push(fps);
    if (fpsHistory.length > 60) fpsHistory.shift();
    if (fps > fpsMax) fpsMax = fps;
    if (fps < fpsMin) fpsMin = fps;
    fpsSum += fps;
    fpsSamples++;
    updateUI();
    drawGraph();
  }
}

// ── Modes ──────────────────────────────────────────────
function setMode(m) {
  if (!MODES[m]) return;
  mode = m;
  cfg = MODES[m];
  initParticles();
  resize();
  document.body.classList.toggle('is-stress', m === 'stress');
  el('stress-pill').hidden = m !== 'stress';
  document.querySelectorAll('.mode-btn[data-mode], .jump-btn[data-mode]').forEach(btn => {
    btn.classList.toggle('is-on', btn.dataset.mode === m);
  });
  el('s-mode').textContent = MODE_LABELS[m] || m.toUpperCase();
}

function resetStats() {
  fpsMax = 0;
  fpsMin = Infinity;
  fpsSum = 0;
  fpsSamples = 0;
  fpsHistory = [];
  frameCount = 0;
  startTime = performance.now();
  updateUI();
  drawGraph();
}

window.setMode = setMode;
window.resetStats = resetStats;

// ── Pointer, clock, device ─────────────────────────────
window.addEventListener('pointermove', e => { mouseX = e.clientX; mouseY = e.clientY; }, { passive: true });
window.addEventListener('touchmove', e => {
  if (!e.touches[0]) return;
  mouseX = e.touches[0].clientX;
  mouseY = e.touches[0].clientY;
}, { passive: true });
window.addEventListener('resize', resize);

function tickClock() {
  try {
    el('clock').textContent = new Date().toLocaleTimeString('es-CO', {
      hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit',
      timeZone: 'America/Bogota'
    }) + ' Bogotá';
  } catch (_) {
    el('clock').textContent = new Date().toTimeString().slice(0, 8);
  }
}

function detectDevice() {
  const ua = navigator.userAgent || '';
  if (navigator.userAgentData && navigator.userAgentData.mobile) return 'MÓVIL';
  if (/(iphone|ipod|android.+mobile|windows phone)/i.test(ua)) return 'MÓVIL';
  if (/(ipad|tablet|android(?!.*mobile))/i.test(ua)) return 'TABLET';
  const touch = (navigator.maxTouchPoints || 0) > 0;
  const shortSide = Math.min(window.innerWidth, window.innerHeight);
  if (touch && shortSide < 700) return 'MÓVIL';
  if (touch && shortSide < 1100) return 'TABLET';
  return 'PC / ESCRITORIO';
}

function detectGpu() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (!gl) return 'Sin WebGL';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return 'WebGL';
    let raw = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || 'WebGL';
    raw = raw.replace(/^ANGLE \(/, '').replace(/\)+$/, '').trim();
    if (/SwiftShader/i.test(raw)) return 'Software (SwiftShader)';
    const parts = raw.split(/,\s*/).map(s => s.trim()).filter(Boolean);
    const best = parts.find(p => /geforce|radeon|iris|mali|adreno|apple|nvidia|amd|intel|m[1-4][\s,]|gpu/i.test(p))
      || (parts.length > 1 ? parts[1] : raw);
    return best.replace(/\s*\(.*$/, '').trim().slice(0, 40) || raw.slice(0, 40);
  } catch (_) {
    return 'No disponible';
  }
}

function fillSystem() {
  el('s-device').textContent = detectDevice();
  el('s-cores').textContent = navigator.hardwareConcurrency
    ? navigator.hardwareConcurrency + ' núcleos'
    : '—';
  const gpu = detectGpu();
  const g = el('s-gpu');
  g.textContent = gpu;
  g.title = gpu;
}

// ── Fullscreen ─────────────────────────────────────────
function isFs() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}
async function toggleFs() {
  try {
    if (isFs()) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } else {
      const root = document.documentElement;
      if (root.requestFullscreen) await root.requestFullscreen();
      else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
    }
  } catch (_) { /* el navegador puede bloquearlo si no hubo un clic */ }
  syncFsLabel();
}
function syncFsLabel() {
  const b = el('btn-fs');
  if (b) b.textContent = isFs() ? 'Salir de pantalla completa' : 'Pantalla completa';
}
document.addEventListener('fullscreenchange', syncFsLabel);
document.addEventListener('webkitfullscreenchange', syncFsLabel);

// ── Events ─────────────────────────────────────────────
document.querySelectorAll('[data-mode]').forEach(btn => {
  btn.addEventListener('click', () => setMode(btn.dataset.mode));
});
el('btn-reset').addEventListener('click', resetStats);
el('btn-fs').addEventListener('click', toggleFs);

window.addEventListener('keydown', e => {
  if (e.key === '1') setMode('normal');
  else if (e.key === '2') setMode('medium');
  else if (e.key === '3') setMode('heavy');
  else if (e.key === '4') setMode('stress');
  else if (e.key === 'r' || e.key === 'R') resetStats();
  else if (e.key === 'f' || e.key === 'F') toggleFs();
  else if (e.key === 'Escape' && isFs()) toggleFs();
});

document.addEventListener('visibilitychange', () => {
  running = document.visibilityState !== 'hidden';
  if (running) {
    lastFPSTime = performance.now();
    fpsFrames = 0;
    loop(performance.now());
  } else if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
});

// ── Loop ───────────────────────────────────────────────
function loop(now) {
  if (!running) return;
  rafId = requestAnimationFrame(loop);
  updateFPS(now);
  frameCount++;
  ctx.clearRect(0, 0, W, H);
  drawLinks();
  stepParticles();
  drawBolts();
}

// ── Boot ───────────────────────────────────────────────
mouseX = window.innerWidth / 2;
mouseY = window.innerHeight / 2;
buildSprites();
resize();
initParticles();
fillSystem();
tickClock();
setInterval(tickClock, 1000);
updateUI();
requestAnimationFrame(loop);

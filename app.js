import Lenis from 'lenis';
import { initWebGLScene } from './webgl-scene.js';

const { gsap, ScrollTrigger } = window;
gsap.registerPlugin(ScrollTrigger);

// 1. Initialize WebGL Scene
const canvas = document.getElementById('webgl-canvas');
const webgl = initWebGLScene(canvas);

// 2. Single Unified Lenis + GSAP Ticker Driver
const lenis = new Lenis({
  lerp: 0.1,
  smoothWheel: true,
  autoRaf: false
});

lenis.on('scroll', (e) => {
  ScrollTrigger.update();
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const progress = maxScroll > 0 ? Math.min(Math.max(e.scroll / maxScroll, 0), 1) : 0;
  webgl.setScroll(progress);
  const pctEl = document.getElementById('scroll-pct');
  if (pctEl) pctEl.textContent = `${String(Math.round(progress * 100)).padStart(2, '0')}%`;
});

gsap.ticker.add((time) => {
  lenis.raf(time * 1000);
});
gsap.ticker.lagSmoothing(0);

// Smooth anchor navigation via Lenis
document.querySelectorAll('a[href^="#"], .waypoint-item[data-target]').forEach((el) => {
  el.addEventListener('click', (e) => {
    const targetSel = el.getAttribute('href') || el.getAttribute('data-target');
    const target = targetSel ? document.querySelector(targetSel) : null;
    if (!target) return;
    e.preventDefault();
    lenis.scrollTo(target, { duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
  });
});

// 3. Hero Entrance Choreography
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reducedMotion) {
  gsap.from('.line-inner', {
    yPercent: 110,
    opacity: 0,
    duration: 1.05,
    stagger: 0.12,
    ease: 'power4.out',
    delay: 0.1
  });
  gsap.from('.hero-eyebrow, .hero-sub, .hero-cta-group, .hero-dock', {
    y: 22,
    opacity: 0,
    duration: 0.85,
    stagger: 0.08,
    ease: 'power3.out',
    delay: 0.35
  });
}

// 4. ScrollTrigger Chapter Reveals & Active Waypoints + Topbar Theme Flip
const sections = [...document.querySelectorAll('.section')];
const navLinks = [...document.querySelectorAll('.nav-link')];
const waypoints = [...document.querySelectorAll('.waypoint-item')];
const topbar = document.getElementById('topbar');

sections.forEach((sec, idx) => {
  ScrollTrigger.create({
    trigger: sec,
    start: 'top 45%',
    end: 'bottom 45%',
    onEnter: () => setActiveChapter(idx, sec),
    onEnterBack: () => setActiveChapter(idx, sec)
  });
});

function setActiveChapter(idx, sec) {
  navLinks.forEach((l, i) => l.classList.toggle('is-active', i === idx));
  waypoints.forEach((w, i) => w.classList.toggle('is-active', i === idx));
  const isDark = sec?.dataset.theme === 'dark';
  topbar?.classList.toggle('is-dark', isDark);
}

if (!reducedMotion) {
  gsap.from('.journey-card', {
    y: 36,
    opacity: 0,
    duration: 0.75,
    stagger: 0.1,
    ease: 'power3.out',
    scrollTrigger: {
      trigger: '.journey-cards',
      start: 'top 82%',
      once: true
    }
  });
}

// 5. Pointer Reticle, Telemetry & Magnetic Physics
const reticle = document.getElementById('cursor-reticle');
const coordsEl = document.getElementById('telemetry-coords');
let lastX = 0;
let lastY = 0;

if (window.matchMedia('(pointer: fine)').matches) {
  window.addEventListener('mousemove', (e) => {
    document.body.classList.add('has-pointer');
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = -(e.clientY / window.innerHeight) * 2 + 1;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    const vel = Math.hypot(dx, dy) * 0.04;
    lastX = e.clientX;
    lastY = e.clientY;

    webgl.setMouse(nx, ny, vel);
    if (coordsEl) {
      coordsEl.textContent = `X: ${nx.toFixed(2)} · Y: ${ny.toFixed(2)} · VEL: ${vel.toFixed(2)}`;
    }
    if (reticle) {
      reticle.style.transform = `translate3d(${e.clientX - 7}px, ${e.clientY - 7}px, 0)`;
    }
  }, { passive: true });

  document.querySelectorAll('a, button, input, [data-tilt], .comp-handle').forEach((el) => {
    el.addEventListener('mouseenter', () => reticle?.classList.add('is-hover'));
    el.addEventListener('mouseleave', () => reticle?.classList.remove('is-hover'));
  });
}

// Magnetic buttons
document.querySelectorAll('[data-magnetic]').forEach((btn) => {
  btn.addEventListener('mousemove', (e) => {
    const rect = btn.getBoundingClientRect();
    const x = (e.clientX - rect.left - rect.width / 2) * 0.22;
    const y = (e.clientY - rect.top - rect.height / 2) * 0.22;
    btn.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  });
  btn.addEventListener('mouseleave', () => {
    btn.style.transform = 'translate3d(0, 0, 0)';
  });
});

// 6. Hero Field Mode Dock & Toggle
const modeNames = ['Silk', 'Prism', 'Terrain'];
let currentMode = 0;
const dockBtns = [...document.querySelectorAll('.dock-btn')];
const heroModeLabel = document.getElementById('hero-mode-label');

function applyShaderMode(idx) {
  currentMode = idx;
  webgl.setMode(idx);
  dockBtns.forEach((b) => b.classList.toggle('is-active', Number(b.dataset.shaderMode) === idx));
  if (heroModeLabel) heroModeLabel.textContent = modeNames[idx];
}

dockBtns.forEach((btn) => {
  btn.addEventListener('click', () => applyShaderMode(Number(btn.dataset.shaderMode)));
});

document.getElementById('toggle-shader-hero')?.addEventListener('click', () => {
  applyShaderMode((currentMode + 1) % 3);
});

// 7. Obsidian Sandbox Sliders & Presets
const ctrlTurb = document.getElementById('ctrl-turbulence');
const ctrlSpeed = document.getElementById('ctrl-speed');
const ctrlDisp = document.getElementById('ctrl-dispersion');
const valTurb = document.getElementById('val-turbulence');
const valSpeed = document.getElementById('val-speed');
const valDisp = document.getElementById('val-dispersion');

function syncSliders() {
  if (ctrlTurb && valTurb) {
    const v = parseFloat(ctrlTurb.value);
    valTurb.textContent = v.toFixed(2);
    webgl.setUniform('uTurbulence', v);
  }
  if (ctrlSpeed && valSpeed) {
    const v = parseFloat(ctrlSpeed.value);
    valSpeed.textContent = v.toFixed(2);
    webgl.setUniform('uSpeed', v);
  }
  if (ctrlDisp && valDisp) {
    const v = parseFloat(ctrlDisp.value);
    valDisp.textContent = v.toFixed(2);
    webgl.setUniform('uDispersion', v);
  }
}

[ctrlTurb, ctrlSpeed, ctrlDisp].forEach((input) => {
  input?.addEventListener('input', syncSliders);
});

const presetMap = {
  silk: { mode: 0, turb: 1.2, speed: 1.0, disp: 0.45 },
  prism: { mode: 1, turb: 2.1, speed: 1.45, disp: 0.9 },
  terrain: { mode: 2, turb: 0.75, speed: 0.65, disp: 0.2 },
  reset: { mode: 0, turb: 1.2, speed: 1.0, disp: 0.45 }
};

document.querySelectorAll('.preset-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const key = chip.dataset.preset;
    const p = presetMap[key];
    if (!p) return;
    document.querySelectorAll('.preset-chip').forEach((c) => c.classList.remove('is-active'));
    chip.classList.add('is-active');
    applyShaderMode(p.mode);
    if (ctrlTurb) ctrlTurb.value = p.turb;
    if (ctrlSpeed) ctrlSpeed.value = p.speed;
    if (ctrlDisp) ctrlDisp.value = p.disp;
    syncSliders();
  });
});

// 8. 3D Tilt Artifact Cards
document.querySelectorAll('[data-tilt]').forEach((card) => {
  card.addEventListener('mousemove', (e) => {
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    card.style.transform = `rotateY(${x * 12}deg) rotateX(${-y * 12}deg) translateZ(6px)`;
  });
  card.addEventListener('mouseleave', () => {
    card.style.transform = 'rotateY(0deg) rotateX(0deg) translateZ(0)';
  });
});

// 9. Viewfinder Draggable Comparator
const comparator = document.getElementById('comparator');
const compWireframe = document.getElementById('comp-wireframe');
const compHandle = document.getElementById('comp-handle');
let splitPct = 50;
let isDragging = false;

function setSplit(pct) {
  splitPct = Math.min(95, Math.max(5, pct));
  if (compWireframe) compWireframe.style.clipPath = `inset(0 0 0 ${splitPct}%)`;
  if (compHandle) {
    compHandle.style.left = `${splitPct}%`;
    compHandle.setAttribute('aria-valuenow', String(Math.round(splitPct)));
  }
}

if (comparator && compHandle) {
  const updateFromClientX = (clientX) => {
    const rect = comparator.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplit(pct);
  };

  compHandle.addEventListener('pointerdown', (e) => {
    isDragging = true;
    compHandle.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  });
  compHandle.addEventListener('pointermove', (e) => {
    if (isDragging) updateFromClientX(e.clientX);
  });
  compHandle.addEventListener('pointerup', () => { isDragging = false; });
  compHandle.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') setSplit(splitPct - 4);
    if (e.key === 'ArrowRight') setSplit(splitPct + 4);
  });
}

// 10. Copy Tech Stack Spec
const copyBtn = document.getElementById('copy-stack-btn');
const copyLabel = document.getElementById('copy-stack-label');
copyBtn?.addEventListener('click', async () => {
  const spec = 'NIKO // Three.js r187 GLSL Shaders + GSAP 3.15 ScrollTrigger + Lenis 1.3 Smooth Scroll';
  try {
    await navigator.clipboard.writeText(spec);
    if (copyLabel) copyLabel.textContent = 'Copied to Clipboard ✓';
    setTimeout(() => {
      if (copyLabel) copyLabel.textContent = 'Copy Tech Stack Spec';
    }, 2000);
  } catch {
    if (copyLabel) copyLabel.textContent = spec;
  }
});

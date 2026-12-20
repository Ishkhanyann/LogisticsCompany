// Timeline + renderer for the parcel preloader.
// Runs on a virtual clock (so the demo can play at 0.5x / 0.25x) and writes
// transforms, per-face lighting and the tape clip paths directly to the DOM.

function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (s) => ((ax * s + bx) * s + cx) * s;
  const sy = (s) => ((ay * s + by) * s + cy) * s;
  const dx = (s) => (3 * ax * s + 2 * bx) * s + cx;
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let s = t;
    for (let i = 0; i < 6; i++) {
      const err = sx(s) - t;
      const d = dx(s);
      if (Math.abs(err) < 1e-5 || Math.abs(d) < 1e-6) break;
      s -= err / d;
    }
    let lo = 0, hi = 1;
    for (let i = 0; i < 12 && Math.abs(sx(s) - t) > 1e-5; i++) {
      if (sx(s) < t) lo = s; else hi = s;
      s = (lo + hi) / 2;
    }
    return sy(s);
  };
}

export const EASE = {
  turn: bezier(0.6, 0, 0.18, 1),
  cut: bezier(0.42, 0, 0.3, 1),
  open: bezier(0.32, 0, 0.12, 1),
  fade: bezier(0.4, 0, 0.25, 1),
};

// First visit to the homepage: the whole loading screen lasts 2.2 s on a fast load
// (two quarter turns, cut, open, fade). A slow page only extends the spin.
export const TIMING = {
  turn: 420, // one 90° turn
  pause: 70, // rest between turns
  minShow: 700, // spin at least this long; the current turn always finishes (ends at 910 ms)
  settle: 90, // hold after the last turn, before the cut
  cut: 300,
  open: 500,
  fadeDelay: 150, // fade starts this long after the flaps start opening
  fade: 750, // ends at 910 + 90 + 300 + 150 + 750 = 2200 ms
  maxWait: 10000, // safety net: never spin longer than this, even if the page is not ready
};

const START_YAW = -45;
const TILT = -32;
const OPEN_DEG = 124;

// Light comes from the upper left, slightly toward the viewer.
const LIGHT = { x: -0.335, up: 0.814, z: 0.479 };

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function ramp(stops) {
  const parsed = stops.map(([d, c]) => [d, hex(c)]);
  return (d) => {
    if (d <= parsed[0][0]) return 'rgb(' + parsed[0][1] + ')';
    for (let i = 1; i < parsed.length; i++) {
      const [d1, c1] = parsed[i];
      if (d <= d1) {
        const [d0, c0] = parsed[i - 1];
        const k = (d - d0) / (d1 - d0);
        return 'rgb(' + c0.map((v, j) => Math.round(v + (c1[j] - v) * k)).join(',') + ')';
      }
    }
    return 'rgb(' + parsed[parsed.length - 1][1] + ')';
  };
}
// Tones sampled from the reference illustration: top, lit side, shaded side.
const card = ramp([[-1, '#a7663a'], [0.1, '#df9a63'], [0.58, '#f2b773'], [0.82, '#f7d293']]);
const paper = ramp([[-1, '#b3ada3'], [0.1, '#e4dfd6'], [0.58, '#f6f3ec'], [0.82, '#fffdf8']]);
const inside = ramp([[-1, '#6f3f1e'], [0, '#93592c'], [0.82, '#c48a51']]);

const PHASES = {
  spin: 'Вращение',
  settle: 'Остановка',
  cut: 'Разрез скотча',
  open: 'Открытие створок',
  fade: 'Исчезновение',
  done: 'Готово',
};

// mode: full | spin | cut | open | fade (the stage modes were used for the approval preview)
const MODES = {
  full: { stopNow: false, settle: TIMING.settle, cut: true, open: true, fade: true },
  spin: { spinForever: true },
  cut: { stopNow: true, settle: 380, cut: true, open: false, fade: false },
  open: { stopNow: true, settle: 380, cut: false, open: true, fade: false },
  fade: { stopNow: true, settle: 380, cut: false, open: true, fade: true },
};

export class PreloaderEngine {
  constructor(root, { mode = 'full', getSpeed = () => 1, readyAt = null, reduced = false, onStatus, onDone } = {}) {
    this.root = root;
    this.mode = mode;
    this.cfg = MODES[mode];
    this.getSpeed = getSpeed;
    this.readyAt = readyAt; // virtual ms, demo-only "slow network" simulation
    this.ready = false;
    this.reduced = reduced;
    this.onStatus = onStatus;
    this.onDone = onDone;
    this.t = 0;
    this.last = null;
    this.stopT = null;
    this.turns = 0;
    this.finished = false;
    this.lastStatus = -1;
    this.lastCutKey = '';

    const q = (s) => root.querySelector(s);
    this.cube = q('.pl-cube');
    this.walls = [...root.querySelectorAll('.pl-wall')].map((el) => ({ el, a: +el.dataset.a }));
    this.inner = [...root.querySelectorAll('.pl-inner')].map((el) => ({ el, a: +el.dataset.a }));
    this.flapL = q('.pl-flap-l');
    this.flapR = q('.pl-flap-r');
    this.tapeL = q('.pl-tape-l');
    this.tapeR = q('.pl-tape-r');

    if (this.cfg.stopNow) { this.stopT = 0; this.turns = 0; }
    if (this.cfg.open === true && this.cfg.cut === false) this.preCut = true;
    this.tick = this.tick.bind(this);
  }

  setReady() { this.ready = true; }

  start() {
    this.render(this.state());
    this.raf = requestAnimationFrame(this.tick);
  }

  destroy() {
    this.finished = true;
    cancelAnimationFrame(this.raf);
  }

  tick(now) {
    if (this.finished) return;
    const dt = this.last == null ? 0 : Math.min(now - this.last, 50);
    this.last = now;
    this.t += dt * this.getSpeed();
    const s = this.state();
    this.render(s);
    if (this.onStatus && (s.phase !== this.lastPhase || now - this.lastStatus > 90)) {
      this.lastStatus = now;
      this.lastPhase = s.phase;
      this.onStatus({ phase: PHASES[s.phase], t: this.t });
    }
    if (s.phase === 'done' && this.cfg.fade) {
      this.finished = true;
      this.onDone?.();
      return;
    }
    this.raf = requestAnimationFrame(this.tick);
  }

  state() {
    const T = TIMING, t = this.t, cfg = this.cfg;
    if (this.readyAt != null && t >= this.readyAt) this.ready = true;

    if (this.reduced && this.mode === 'full') {
      if (this.stopT == null && ((this.ready && t >= 600) || t >= T.maxWait)) this.stopT = t;
      const fade = this.stopT == null ? 0 : Math.min(1, (t - this.stopT) / 300);
      return { yaw: 0, cut: 0, open: 0, fade, phase: fade >= 1 ? 'done' : fade > 0 ? 'fade' : 'spin' };
    }

    const period = T.turn + T.pause;
    if (this.stopT == null && !cfg.spinForever) {
      const canStop = (this.ready && t >= T.minShow) || t >= T.maxWait;
      if (canStop) {
        const k = Math.floor(t / period), local = t - k * period;
        // Never stop mid-turn: finish the current quarter turn first.
        this.stopT = local < T.turn ? k * period + T.turn : t;
        this.turns = k + 1;
      }
    }
    if (this.stopT == null || t < this.stopT) {
      const k = Math.floor(t / period), local = t - k * period;
      return { yaw: 90 * (k + EASE.turn(Math.min(local / T.turn, 1))), cut: this.preCut ? 1 : 0, open: 0, fade: 0, phase: 'spin' };
    }

    const s = t - this.stopT;
    const yaw = 90 * this.turns;
    const cutStart = cfg.settle;
    const cutDur = cfg.cut ? T.cut : 0;
    const openStart = cutStart + cutDur;
    const fadeStart = openStart + T.fadeDelay;
    const cut = this.preCut ? 1 : cutDur ? clamp((s - cutStart) / cutDur) : 0;
    const open = cfg.open ? clamp((s - openStart) / T.open) : 0;
    const fade = cfg.fade ? clamp((s - fadeStart) / T.fade) : 0;
    let phase = 'settle';
    if (s >= cutStart && cutDur && cut < 1) phase = 'cut';
    if (cfg.open && s >= openStart) phase = 'open';
    if (cfg.fade && s >= fadeStart) phase = 'fade';
    if (cfg.fade ? fade >= 1 : cfg.open ? open >= 1 : cut >= 1) phase = 'done';
    return { yaw, cut, open, fade, phase };
  }

  render({ yaw, cut, open, fade }) {
    const psiDeg = START_YAW + yaw;
    this.cube.style.transform = `rotateX(${TILT}deg) rotateY(${psiDeg}deg)`;

    for (const w of this.walls) {
      const phi = ((w.a + psiDeg) * Math.PI) / 180;
      const d = LIGHT.x * Math.sin(phi) + LIGHT.z * Math.cos(phi);
      w.el.style.setProperty('--card', card(d));
      w.el.style.setProperty('--paper', paper(d));
    }
    for (const w of this.inner) {
      const phi = ((w.a + psiDeg) * Math.PI) / 180;
      const d = -(LIGHT.x * Math.sin(phi) + LIGHT.z * Math.cos(phi));
      w.el.style.setProperty('--card', inside(d * 0.7 - 0.1));
    }

    const theta = OPEN_DEG * EASE.open(open);
    this.flapL.style.transform = `rotateY(${-theta}deg)`;
    this.flapR.style.transform = `rotateY(${theta}deg)`;
    const psi = (psiDeg * Math.PI) / 180, th = (theta * Math.PI) / 180;
    for (const [el, sign] of [[this.flapL, -1], [this.flapR, 1]]) {
      const nx = sign * Math.sin(th), up = Math.cos(th);
      const d = LIGHT.x * nx * Math.cos(psi) + LIGHT.z * -nx * Math.sin(psi) + LIGHT.up * up;
      el.style.setProperty('--card', card(d));
      el.style.setProperty('--paper', paper(d));
      el.style.setProperty('--inside', inside(-d * 0.8 + 0.05));
    }

    this.renderCut(EASE.cut(cut));
    this.root.style.opacity = String(1 - EASE.fade(fade));
    this.root.style.pointerEvents = fade > 0 ? 'none' : '';
  }

  // The tape is split along a zigzag. Each half is the same tape strip clipped
  // to one side of the cut; the uncut remainder stays on the left half so the
  // tape reads as one piece until the cut passes.
  renderCut(p) {
    const w = this.tapeL.offsetWidth, h = this.tapeL.offsetHeight;
    const key = p.toFixed(4) + ':' + w + ':' + h;
    if (key === this.lastCutKey) return;
    this.lastCutKey = key;
    if (!w || !h) return;
    if (p <= 0) {
      this.tapeL.style.clipPath = 'none';
      this.tapeR.style.clipPath = 'polygon(0 0,0 0,0 0)';
      return;
    }
    const c = w / 2, amp = w * 0.2, teeth = 7, gapMax = Math.max(1.6, w * 0.075);
    const cutY = p * h;
    const zz = (y) => {
      const u = (y / (h / teeth)) * 2; // half-tooth index
      const i = Math.floor(u), f = u - i;
      const a = i % 2 === 0 ? -amp : amp, b = -a;
      return c + a + (b - a) * f;
    };
    const gap = (y) => (p >= 1 ? gapMax : gapMax * Math.min(1, (cutY - y) / (h * 0.09)));
    const ys = [];
    for (let i = 0; i <= teeth * 2; i++) {
      const y = (i * h) / (teeth * 2);
      if (y >= cutY) break;
      ys.push(y);
    }
    ys.push(cutY);
    const px = (x, y) => x.toFixed(2) + 'px ' + y.toFixed(2) + 'px';
    const left = [px(-2, -2)], right = [px(w + 2, -2)];
    ys.forEach((y, i) => {
      const yy = i === 0 ? -2 : y;
      left.push(px(zz(y) - gap(y) / 2, yy));
      right.push(px(zz(y) + gap(y) / 2, yy));
    });
    if (p < 1) {
      left.push(px(w + 2, cutY), px(w + 2, h + 2));
      right.push(px(w + 2, cutY));
    } else {
      left[left.length - 1] = px(zz(h) - gap(h) / 2, h + 2);
      right[right.length - 1] = px(zz(h) + gap(h) / 2, h + 2);
      right.push(px(w + 2, h + 2));
    }
    left.push(px(-2, h + 2));
    this.tapeL.style.clipPath = 'polygon(' + left.join(',') + ')';
    this.tapeR.style.clipPath = 'polygon(' + right.join(',') + ')';
  }
}

function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

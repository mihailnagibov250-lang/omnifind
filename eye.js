/* ASCII-глаз OMNIFIND: кадры из Blender (атлас яркостей 72×90), превращённые в символы.
   Глаз следит за пальцем/курсором, моргает, символы «дышат». Без библиотек. */
(function () {
  "use strict";
  const CHARS = " .`'-:;,_~=+^!*/\\|()[]{}<>?ilrtcvxzjfJLYTI1sunoeaykhwgqpdbm7Z23456890%&$#@ГЛПИКЖШЩМФДБЮЯЭЁОРСЕНWMQB";
  const BINS = 18;
  const LEVELS = [0.13, 0.66];
  // цвета исходного ролика допуска (scripts/ascii_eye.py, PALETTE): тёмно-синяя тень → сталь → тёплый белок
  const STOPS = [[0, [4, 7, 16]], [0.18, [22, 32, 64]], [0.42, [70, 96, 150]], [0.7, [170, 190, 228]], [0.9, [238, 240, 250]], [1, [255, 236, 206]]];

  function lerp(a, b, t) { return a + (b - a) * t; }
  function color(v) {
    for (let i = 1; i < STOPS.length; i++) {
      if (v <= STOPS[i][0]) {
        const [p0, c0] = STOPS[i - 1], [p1, c1] = STOPS[i];
        const t = (v - p0) / (p1 - p0);
        return `rgb(${lerp(c0[0], c1[0], t) | 0},${lerp(c0[1], c1[1], t) | 0},${lerp(c0[2], c1[2], t) | 0})`;
      }
    }
    return "rgb(255,255,255)";
  }

  class AsciiEye {
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.base = opts.base || "assets/";
      this.hud = opts.hud !== false;
      this.accent = opts.accent || "#ffc65c";
      this.running = false;
      this.target = { x: 0, y: 0 }; this.gaze = { x: 0, y: 0 };
      this.lastMove = 0; this.blinkSeq = null; this.nextBlink = performance.now() + 2200;
      this.flicker = 0.05; this.scan = 0; this.locked = false; this.t0 = performance.now();
    }

    async load() {
      const [meta, img] = await Promise.all([
        fetch(this.base + "eye_atlas.json").then(r => r.json()),
        new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = this.base + "eye_atlas.png"; }),
      ]);
      this.meta = meta;
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
      const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
      const px = g.getImageData(0, 0, img.width, img.height).data;
      const { cols, rows, perRow, frames } = meta;
      this.rowsOut = Math.round(rows / 2);
      this.frames = [];
      for (let f = 0; f < frames; f++) {
        const ox = (f % perRow) * cols, oy = Math.floor(f / perRow) * rows;
        const out = new Float32Array(cols * this.rowsOut);
        for (let y = 0; y < this.rowsOut; y++) for (let x = 0; x < cols; x++) {
          const a = px[((oy + y * 2) * img.width + ox + x) * 4], b = px[((oy + Math.min(rows - 1, y * 2 + 1)) * img.width + ox + x) * 4];
          let v = ((a + b) / 510 - LEVELS[0]) / (LEVELS[1] - LEVELS[0]);
          v = Math.pow(Math.max(0, Math.min(1, v)), 1.15);
          // мягкая виньетка: края кадра (фон рендера) уходят в темноту
          const ex = Math.min(1, Math.min(x, cols - 1 - x) / 7), ey = Math.min(1, Math.min(y, this.rowsOut - 1 - y) / 6);
          const dx = (x / cols - 0.5) / 0.55, dy = (y / this.rowsOut - 0.55) / 0.6;
          v *= ex * ey * Math.max(0, Math.min(1, 1.25 - Math.sqrt(dx * dx + dy * dy) * 0.55));
          out[y * cols + x] = v < 0.06 ? 0 : v;
        }
        this.frames.push(out);
      }
      const n = meta.gaze[0] * meta.gaze[1];
      this.gazeFrames = meta.pupil.slice(0, n).map((p, i) => ({ i, x: p[0], y: p[1] }));
      const center = this.gazeFrames[Math.floor(n / 2)];
      this.cx = center.x; this.cy = center.y;
      this.rx = Math.max(...this.gazeFrames.map(p => Math.abs(p.x - center.x))) || 0.1;
      this.ry = Math.max(...this.gazeFrames.map(p => Math.abs(p.y - center.y))) || 0.1;
      this.blinkFrames = Array.from({ length: meta.blink }, (_, k) => n + k);
      this.resize();
      this.buildGlyphs();
      this.grid = new Uint8Array(cols * this.rowsOut);
      for (let i = 0; i < this.grid.length; i++) this.grid[i] = Math.random() * 255;
      return this;
    }

    resize() {
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const w = this.canvas.clientWidth || 280;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(w * dpr * 90 / 72);
      this.cw = this.canvas.width / this.meta.cols;
      this.ch = this.canvas.height / this.rowsOut;
    }

    buildGlyphs() {
      // плотность каждого символа → корзины яркости; спрайты символов в 10 цветах
      const probe = document.createElement("canvas"); probe.width = 24; probe.height = 32;
      const pg = probe.getContext("2d", { willReadFrequently: true });
      pg.font = "700 26px JB, ui-monospace, monospace"; pg.textBaseline = "middle"; pg.textAlign = "center";
      const dens = [];
      for (const ch of CHARS) {
        pg.clearRect(0, 0, 24, 32); pg.fillStyle = "#fff"; pg.fillText(ch, 12, 17);
        const d = pg.getImageData(0, 0, 24, 32).data; let s = 0;
        for (let i = 3; i < d.length; i += 4) s += d[i];
        dens.push([ch, s]);
      }
      dens.sort((a, b) => a[1] - b[1]);
      const max = dens[dens.length - 1][1] || 1;
      this.bins = Array.from({ length: BINS }, () => []);
      for (const [ch, s] of dens) {
        if (ch === " ") continue;
        const b = Math.min(BINS - 1, Math.floor(Math.pow(s / max, 0.8) * BINS));
        this.bins[b].push(ch);
      }
      for (let b = 0; b < BINS; b++) if (!this.bins[b].length) this.bins[b] = (this.bins[b - 1] || ["."]).slice();
      this.levels = 12;
      const cw = Math.ceil(this.cw), ch = Math.ceil(this.ch);
      const all = [...new Set(this.bins.flat())];
      this.charIndex = new Map(all.map((c, i) => [c, i]));
      const sheet = document.createElement("canvas"); sheet.width = cw * all.length; sheet.height = ch * this.levels;
      const sg = sheet.getContext("2d");
      sg.font = `700 ${Math.round(ch * 0.98)}px JB, ui-monospace, monospace`; sg.textAlign = "center"; sg.textBaseline = "middle";
      for (let l = 0; l < this.levels; l++) {
        sg.fillStyle = color((l + 0.5) / this.levels);
        all.forEach((c, i) => sg.fillText(c, i * cw + cw / 2, l * ch + ch / 2 + 0.5));
      }
      this.sheet = sheet; this.sw = cw; this.sh = ch;
    }

    look(x, y) { this.target.x = Math.max(-1, Math.min(1, x)); this.target.y = Math.max(-1, Math.min(1, y)); this.lastMove = performance.now(); }
    follow(el = window) {
      const on = (e) => {
        const p = e.touches ? e.touches[0] : e; if (!p) return;
        const r = this.canvas.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height * 0.55;
        this.look((p.clientX - cx) / (window.innerWidth / 2), (p.clientY - cy) / (window.innerHeight / 2));
      };
      el.addEventListener("pointermove", on, { passive: true });
      el.addEventListener("touchmove", on, { passive: true });
      el.addEventListener("pointerdown", on, { passive: true });
      this._unfollow = () => { el.removeEventListener("pointermove", on); el.removeEventListener("touchmove", on); el.removeEventListener("pointerdown", on); };
    }
    blink() { this.blinkSeq = [0, 1, 2, 3, 3, 2, 1, 0]; }

    pickFrame() {
      if (this.blinkSeq) {
        const k = this.blinkSeq.shift(); if (!this.blinkSeq.length) this.blinkSeq = null;
        return this.blinkFrames[Math.min(k, this.blinkFrames.length - 1)];
      }
      const px = this.cx + this.gaze.x * this.rx, py = this.cy + this.gaze.y * this.ry;
      let best = 0, bd = 1e9;
      for (const g of this.gazeFrames) { const d = (g.x - px) ** 2 + (g.y - py) ** 2; if (d < bd) { bd = d; best = g.i; } }
      return best;
    }

    draw(now) {
      const idle = now - this.lastMove > 1800;
      if (idle) { const t = (now - this.t0) / 1000; this.target.x = Math.sin(t * 0.9) * 0.85; this.target.y = Math.sin(t * 1.3 + 1) * 0.45; }
      this.gaze.x += (this.target.x - this.gaze.x) * 0.22; this.gaze.y += (this.target.y - this.gaze.y) * 0.22;
      if (now > this.nextBlink && !this.blinkSeq) { this.blink(); this.nextBlink = now + 2600 + Math.random() * 3800; }
      const f = this.pickFrame();
      const frame = this.frames[f];
      const { cols } = this.meta; const rows = this.rowsOut;
      const ctx = this.ctx; const W = this.canvas.width, H = this.canvas.height;
      ctx.clearRect(0, 0, W, H);
      const fl = this.blinkSeq ? 0.22 : this.flicker;
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const i = y * cols + x; const v = frame[i];
        if (v <= 0) continue;
        if (Math.random() < fl) this.grid[i] = Math.random() * 255;
        const bin = this.bins[Math.min(BINS - 1, (v * BINS) | 0)];
        const ch = bin[this.grid[i] % bin.length];
        const l = Math.min(this.levels - 1, (v * this.levels) | 0);
        ctx.drawImage(this.sheet, this.charIndex.get(ch) * this.sw, l * this.sh, this.sw, this.sh, x * this.cw, y * this.ch, this.cw, this.ch);
      }
      if (this.hud) this.drawHud(f, now);
    }

    drawHud(f, now) {
      const ctx = this.ctx; const W = this.canvas.width, H = this.canvas.height;
      const p = this.meta.pupil[f] || [0.5, 0.6];
      const x = p[0] * W, y = p[1] * H, r = W * 0.09;
      ctx.save();
      ctx.strokeStyle = this.locked ? "#3ddc97" : this.accent; ctx.lineWidth = Math.max(1, W / 260); ctx.globalAlpha = 0.9;
      const s = r * 0.55;
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.beginPath(); ctx.moveTo(x + dx * r, y + dy * (r - s)); ctx.lineTo(x + dx * r, y + dy * r); ctx.lineTo(x + dx * (r - s), y + dy * r); ctx.stroke();
      }
      ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.moveTo(x - r * 1.8, y); ctx.lineTo(x - r * 1.2, y); ctx.moveTo(x + r * 1.2, y); ctx.lineTo(x + r * 1.8, y); ctx.stroke();
      // сканирующая линия
      const sy = ((now / 2600) % 1) * H;
      ctx.globalCompositeOperation = "source-atop";   // луч подсвечивает только символы, не фон
      const g = ctx.createLinearGradient(0, sy - H * 0.05, 0, sy);
      g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(255,255,255,.45)");
      ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, sy - H * 0.05, W, H * 0.05);
      ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.fillRect(0, sy, W, Math.max(1, H / 300));
      ctx.restore();
    }

    start() {
      if (this.running) return; this.running = true;
      let last = 0;
      const loop = (now) => {
        if (!this.running) return;
        if (now - last > 50) { last = now; this.draw(now); }
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }
    stop() { this.running = false; cancelAnimationFrame(this.raf); if (this._unfollow) this._unfollow(); }
  }
  window.AsciiEye = AsciiEye;
})();

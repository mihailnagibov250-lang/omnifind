/* OMNIFIND — «живой» слой приложения: космос на фоне, расшифровка текста, часы из точек (тот же рендер Blender,
   что в чате бота), терминальная лента, кинематографичные шапки разделов из рендеров Blender. */
(function () {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NOISE = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#$%@*+=?/|ЖЗИЛФЦЧШЩЭЮЯБГДЁ";
  const KEEP = /[\s·—–\-.,:;!?()«»"'%₽/]/;

  // ---------- расшифровка: текст собирается из случайных символов ----------
  function decode(el, opts = {}) {
    if (!el || reduce) return Promise.resolve();
    const nodes = [];
    const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3 && c.nodeValue.trim()) nodes.push(c); else if (c.nodeType === 1 && !c.matches("svg,canvas,video,img")) walk(c); } };
    walk(el);
    if (!nodes.length) return Promise.resolve();
    const orig = nodes.map((n) => n.nodeValue);
    const total = orig.reduce((s, t) => s + t.length, 0);
    // пока идёт расшифровка, высота блока закреплена: случайные широкие знаки не переносят строку и не двигают раздел
    const lock = el.offsetHeight, prevH = el.style.height;
    if (lock) el.style.height = lock + "px";
    const unlock = () => { el.style.height = prevH; };
    const dur = opts.duration || Math.min(900, 260 + total * 14);
    const delay = opts.delay || 0;
    // у каждого знака свой момент «встать на место» — слева направо с разбросом
    let k = 0;
    const when = orig.map((t) => Array.from(t, () => { const base = k++ / Math.max(1, total); return Math.min(1, base * 0.7 + Math.random() * 0.3); }));
    return new Promise((done) => {
      const t0 = performance.now() + delay;
      const frame = (now) => {
        const p = Math.max(0, (now - t0) / dur);
        nodes.forEach((n, i) => {
          const src = orig[i]; let out = "";
          for (let j = 0; j < src.length; j++) {
            const ch = src[j];
            out += (KEEP.test(ch) || p >= when[i][j]) ? ch : (p <= 0 && opts.hideFirst ? " " : NOISE[(Math.random() * NOISE.length) | 0]);
          }
          n.nodeValue = out;
        });
        if (p < 1) requestAnimationFrame(frame); else { nodes.forEach((n, i) => { n.nodeValue = orig[i]; }); unlock(); done(); }
      };
      requestAnimationFrame(frame);
    });
  }

  // ---------- космос: звёзды в три слоя, туманность, падающие звёзды; параллакс от пальца и наклона ----------
  function Space(canvas) {
    const ctx = canvas.getContext("2d");
    let W = 0, H = 0, dpr = 1, stars = [], meteors = [], px = 0, py = 0, tx = 0, ty = 0, run = true, last = 0;
    const resize = () => {
      dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + "px"; canvas.style.height = H + "px";
      const n = Math.round(W * H / 2600);
      stars = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, z: Math.random() ** 2.2,
        tw: Math.random() * 6.28 }));
    };
    resize(); addEventListener("resize", resize);
    addEventListener("pointermove", (e) => { tx = (e.clientX / W - 0.5) * 2; ty = (e.clientY / H - 0.5) * 2; }, { passive: true });
    addEventListener("deviceorientation", (e) => { if (e.gamma == null) return; tx = Math.max(-1, Math.min(1, e.gamma / 30)); ty = Math.max(-1, Math.min(1, (e.beta - 40) / 30)); }, { passive: true });
    document.addEventListener("visibilitychange", () => { run = !document.hidden; if (run) requestAnimationFrame(tick); });
    const scrollY = () => window.scrollY || 0;
    function tick(now) {
      if (!run) return;
      requestAnimationFrame(tick);
      if (now - last < 33) return;                                    // ~30 к/с хватает, батарея важнее
      last = now;
      px += (tx - px) * 0.04; py += (ty - py) * 0.04;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const sy = scrollY();
      for (const s of stars) {
        const depth = 0.2 + s.z * 1.8;
        let x = (s.x - px * 14 * depth + now * 0.002 * depth) % W; if (x < 0) x += W;
        let y = (s.y - py * 10 * depth - sy * 0.05 * depth) % H; if (y < 0) y += H;
        const a = (0.25 + 0.75 * s.z) * (0.65 + 0.35 * Math.sin(now * 0.0016 + s.tw));
        const r = 0.35 + s.z * 1.25;
        ctx.fillStyle = `rgba(236,240,246,${a})`;                     // строгий стиль: только белые звёзды
        ctx.fillRect(x, y, r, r);
        if (s.z > 0.82) { ctx.fillStyle = `rgba(236,240,246,${a * 0.16})`; ctx.fillRect(x - r * 1.5, y + r / 2 - 0.3, r * 4, 0.6); }
      }
      if (!reduce && Math.random() < 0.004 && meteors.length < 2) meteors.push({ x: Math.random() * W, y: Math.random() * H * 0.4, l: 0, v: 7 + Math.random() * 6 });
      meteors = meteors.filter((m) => {
        m.l += 1; const len = 80, k = m.l / 40;
        const x = m.x - m.l * m.v * 0.8, y = m.y + m.l * m.v * 0.35;
        const g = ctx.createLinearGradient(x, y, x + len, y - len * 0.44);
        g.addColorStop(0, `rgba(232,237,243,${0.9 * (1 - k)})`); g.addColorStop(1, "rgba(232,237,243,0)");
        ctx.strokeStyle = g; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y - len * 0.44); ctx.stroke();
        return k < 1;
      });
    }
    requestAnimationFrame(tick);
  }

  // ---------- часы из точек: кадры Blender (спрайт) → точки Брайля, как в чате бота ----------
  const BITS = [[0, 0, 0x01], [0, 1, 0x02], [0, 2, 0x04], [1, 0, 0x08], [1, 1, 0x10], [1, 2, 0x20], [0, 3, 0x40], [1, 3, 0x80]];
  const BAYER = [[0, 32, 8, 40, 2, 34, 10, 42], [48, 16, 56, 24, 50, 18, 58, 26], [12, 44, 4, 36, 14, 46, 6, 38], [60, 28, 52, 20, 62, 30, 54, 22],
    [3, 35, 11, 43, 1, 33, 9, 41], [51, 19, 59, 27, 49, 17, 57, 25], [15, 47, 7, 39, 13, 45, 5, 37], [63, 31, 55, 23, 61, 29, 53, 21]];
  let sprite = null;
  function loadSprite(base) {
    if (sprite) return sprite;
    sprite = new Promise((ok, fail) => { const im = new Image(); im.onload = () => ok(im); im.onerror = fail; im.src = base + "clock.png?v=15"; });
    return sprite;
  }
  // подпись точками: каждая буква Unbounded в своей ячейке 5×8 (широкие 7×8) + зазор — как в боте (glyphs.caption_image)
  const WIDE = new Set("ШЩЖМЫЮФWM");
  const capCache = {};
  function captionBits(text) {
    if (capCache[text]) return capCache[text];
    const big = document.createElement("canvas"); big.width = big.height = 220;
    const bx = big.getContext("2d", { willReadFrequently: true });
    bx.font = "800 160px Unbounded, sans-serif"; bx.textBaseline = "alphabetic";
    const m = bx.measureText("Н"), top = 180 - m.actualBoundingBoxAscent, bottom = 180;
    const cols = [];
    for (const ch of text) {
      const cw = WIDE.has(ch) ? 7 : 5;
      bx.clearRect(0, 0, 220, 220); bx.fillStyle = "#fff"; bx.fillText(ch, 20, 180);
      const mm = bx.measureText(ch), x0 = 20 - mm.actualBoundingBoxLeft, x1 = 20 + mm.actualBoundingBoxRight;
      const small = document.createElement("canvas"); small.width = cw; small.height = 8;
      const sx = small.getContext("2d", { willReadFrequently: true }); sx.imageSmoothingQuality = "high";
      sx.drawImage(big, x0, top, Math.max(1, x1 - x0), bottom - top, 0, 0, cw, 8);
      const d = sx.getImageData(0, 0, cw, 8).data, g = [];
      for (let y = 0; y < 8; y++) { const row = []; for (let x = 0; x < cw; x++) row.push(d[(y * cw + x) * 4 + 3] > 96 ? 1 : 0); g.push(row); }
      cols.push(g);
    }
    capCache[text] = cols;
    return cols;
  }

  class GlyphClock {
    constructor(el, opts = {}) {
      this.el = el; this.cols = opts.cols || 22; this.caption = opts.caption || "";
      this.base = opts.base || "assets/"; this.progress = 0; this.tick = 0; this.timer = null;
      this.head = this.caption ? 12 : 0; this.foot = 4;
      this.rows = (this.cols * 2 + this.head + this.foot) / 4;
      this.cv = document.createElement("canvas"); this.cv.width = this.cols * 2; this.cv.height = this.rows * 4;
      this.ctx = this.cv.getContext("2d", { willReadFrequently: true });
    }
    // мелкие детали поверх кадра: подпись со стрелками, линия-сканер, звёзды по углам, эквалайзер
    details(px, w) {
      const put = (x, y, v = 255) => { if (x >= 0 && x < w && y >= 0 && y < this.cv.height) { const i = (y * w + x) * 4; px[i] = px[i + 1] = px[i + 2] = v; } };
      const t = this.tick, W = w, H0 = this.head;
      if (this.caption) {
        const cells = captionBits(this.caption.toUpperCase().slice(0, 8));
        const tw = cells.reduce((s, c) => s + c[0].length, 0) + cells.length - 1;
        const x0 = Math.max(0, (W - tw) >> 1) & ~1;
        let x = x0;
        for (const c of cells) { c.forEach((row, y) => row.forEach((v, dx) => { if (v) put(x + dx, y); })); x += c[0].length + 1; }
        for (let i = 0; i < 3; i++) {
          if ((Math.floor(t / 2) + i) % 3 === 0) continue;
          const lx = x0 - 4 - (2 - i) * 3, rx = x0 + tw + 2 + (2 - i) * 3;
          for (const [dx, dy] of [[0, 2], [1, 3], [1, 4], [0, 5]]) { if (lx >= 0) put(lx + dx, dy); if (rx + 1 < W) put(rx + 1 - dx, dy); }
        }
        const comet = (t * 3) % (W + 8) - 4;
        for (let xx = 0; xx < W; xx++) { const c = comet - xx >= 0 && comet - xx < 4; if (xx % 2 === 0 || c) put(xx, 10, c ? 255 : 150); }
      }
      [[3, H0 + 3, 1], [W - 4, H0 + 2, 0], [W - 4, H0 + W - 4, 1], [2, H0 + W - 3, 0]].forEach(([sx, sy, big], i) => {
        if (![0, 1, 2, 4].includes((t + i * 3) % 7)) return;
        put(sx, sy); if (big && (t + i) % 2 === 0) [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => put(sx + dx, sy + dy, 200));
      });
      const base = H0 + W + this.foot - 1;
      for (let xx = 0; xx < W; xx += 2) {
        const env = Math.pow(Math.sin(Math.PI * (xx + 1) / W), 1.4);
        const hh = Math.max(0, Math.min(3, Math.round(env * (1.7 + Math.sin(xx * 0.55 + t * 0.9) + 0.6 * Math.sin(xx * 1.7 - t * 1.4)))));
        for (let k = 0; k < hh; k++) put(xx, base - k);
      }
    }
    async load() { this.img = await loadSprite(this.base); this.n = 24; this.fw = this.img.width / 6; return this; }
    frame() {
      const { ctx, cv } = this, w = cv.width, hgt = cv.height, i = this.tick % this.n, top = this.head;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, hgt);
      ctx.drawImage(this.img, (i % 6) * this.fw, Math.floor(i / 6) * this.fw, this.fw, this.fw, 0, top, w, w);
      if (this.progress > 0) {                                         // дорожка прогресса — как в боте
        const unit = w / 2.2, r = 0.84 * unit - 0.055 * unit, lw = 0.11 * unit;
        ctx.strokeStyle = "#fff"; ctx.lineWidth = lw; ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(w / 2, top + w / 2, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, this.progress)); ctx.stroke();
      }
      const img = ctx.getImageData(0, 0, w, hgt), px = img.data, lines = [];
      this.details(px, w);
      const black = 0.2, white = 0.66;
      for (let cy = 0; cy < this.rows; cy++) {
        let row = "";
        for (let cx = 0; cx < this.cols; cx++) {
          let bits = 0;
          for (const [dx, dy, bit] of BITS) {
            const x = cx * 2 + dx, y = cy * 4 + dy, v = Math.min(1, Math.max(0, (px[(y * w + x) * 4] / 255 - black) / (white - black)));
            if (v * 64 > BAYER[y % 8][x % 8] + 0.5) bits |= bit;
          }
          row += String.fromCharCode(0x2800 + bits);
        }
        lines.push(row);
      }
      this.el.textContent = lines.join("\n");
    }
    start(ms = 110) { this.stop(); this.frame(); this.timer = setInterval(() => { this.tick++; this.frame(); if (!this.el.isConnected) this.stop(); }, ms); return this; }
    stop() { clearInterval(this.timer); this.timer = null; }
  }

  // ---------- часы поиска в приложении: петля рендера Blender (строгий хронометр) + тонкое кольцо прогресса ----------
  // В чате бота часы — из знаков Брайля (по-другому Telegram не умеет); здесь — настоящий рендер, без точек.
  // Если телефон в энергосбережении не запускает видео, kick() подменяет его анимированной WebP (data-alt).
  class RenderClock {
    constructor(el, opts = {}) { this.el = el; this.caption = (opts.caption || "").toUpperCase().slice(0, 12); this._p = 0; this.fill = null; }
    async load() {
      const NS = "http://www.w3.org/2000/svg", V = "?v=17";
      const stage = document.createElement("div"); stage.className = "rc-stage";
      const v = document.createElement("video"); v.className = "rc-video";
      Object.assign(v, { muted: true, loop: true, autoplay: true, playsInline: true, poster: "assets/clock.jpg" + V, src: "assets/clock.mp4" + V });
      v.setAttribute("playsinline", ""); v.setAttribute("muted", ""); v.dataset.alt = "assets/clock.webp" + V;
      const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 100 100"); svg.setAttribute("class", "rc-ring");
      const circ = (cls) => { const c = document.createElementNS(NS, "circle"); [["cx", 50], ["cy", 50], ["r", 48], ["pathLength", 100], ["class", cls]].forEach(([k, x]) => c.setAttribute(k, x)); return c; };
      this.fill = circ("fill"); svg.append(circ("track"), this.fill);
      stage.append(v, svg);                     // ролик — в чёрном круге, кольцо прогресса — его ободок
      if (this.caption) this.el.append(Object.assign(document.createElement("div"), { className: "rc-cap", textContent: this.caption }));
      this.el.append(stage);
      this.progress = this._p;
      return this;
    }
    get progress() { return this._p; }
    set progress(k) { this._p = Math.max(0, Math.min(1, k)); if (this.fill) this.fill.style.strokeDashoffset = String(100 - this._p * 100); }
    start() { kick(); return this; }
    stop() { const v = this.el.querySelector("video"); if (v) v.pause(); }
  }

  // ---------- терминальная лента: строки печатаются и «расшифровываются» ----------
  function term(lines, opts = {}) {
    const box = document.createElement("div"); box.className = "term";
    const max = opts.max || 4; let i = 0, stop = false;
    const push = async () => {
      if (stop || !box.isConnected && i > 0) return;
      const src = typeof lines === "function" ? lines(i) : lines[i % lines.length];
      const row = document.createElement("div"); row.className = "term-row";
      const t = document.createElement("span"); t.textContent = src;
      row.append(Object.assign(document.createElement("b"), { textContent: ">" }), t);
      box.append(row); while (box.children.length > max) box.firstChild.remove();
      decode(t, { duration: 520 });
      i++;
      setTimeout(push, opts.every || 2300);
    };
    setTimeout(push, opts.delay || 200);
    box.stop = () => { stop = true; };
    return box;
  }

  // ---------- шапка раздела: рендер Blender (петля или кадр) + HUD ----------
  function hero(name, opts = {}) {
    const wrap = document.createElement("div"); wrap.className = "hero-live" + (opts.tall ? " tall" : "");
    const poster = `hero/${name}.jpg?v=15`;
    let media;
    if (opts.video) {
      media = document.createElement("video");
      Object.assign(media, { autoplay: true, muted: true, loop: true, playsInline: true, poster, src: `hero/${name}.mp4?v=15` });
      media.dataset.alt = `hero/${name}.webp?v=15`;
      media.setAttribute("playsinline", ""); media.setAttribute("muted", "");
      media.addEventListener("error", () => { const im = new Image(); im.src = poster; im.className = "kb"; media.replaceWith(im); });
    } else { media = new Image(); media.src = poster; media.className = "kb"; media.alt = ""; }
    const hud = document.createElement("div"); hud.className = "hud-layer";
    hud.innerHTML = `<i class="corner c-tl"></i><i class="corner c-tr"></i><i class="corner c-bl"></i><i class="corner c-br"></i><i class="scan"></i>` +
      `<span class="hud-tl mono">${opts.code || "OF·" + name.toUpperCase()}</span><span class="hud-tr mono"><i class="dot"></i> LIVE</span>` +
      `<span class="hud-bl mono coord"></span><span class="hud-br mono">${opts.tag || ""}</span>`;
    const coord = hud.querySelector(".coord");
    let a = Math.random() * 360;
    const upd = () => { if (!wrap.isConnected && a > 0) { /* ещё не в документе */ } a = (a + 0.37) % 360; coord.textContent = `AZ ${a.toFixed(1).padStart(5, "0")}° · EL ${(12 + 6 * Math.sin(a / 20)).toFixed(1)}°`; };
    upd(); const t = setInterval(() => { if (!wrap.isConnected && wrap.dataset.mounted) clearInterval(t); else { wrap.dataset.mounted = 1; upd(); } }, 180);
    wrap.append(media, hud);
    if (opts.title) {
      const cap = document.createElement("div"); cap.className = "hero-cap";
      cap.innerHTML = `<div class="mono amber">${opts.kicker || ""}</div><h1>${opts.title}</h1>`;
      wrap.append(cap);
    }
    // параллакс при прокрутке: картинка уходит медленнее страницы
    const onScroll = () => { if (!wrap.isConnected) return removeEventListener("scroll", onScroll); const y = Math.min(160, window.scrollY); media.style.transform = `translateY(${y * 0.35}px) scale(${1.06 + y / 2400})`; };
    addEventListener("scroll", onScroll, { passive: true });
    return wrap;
  }

  // ---------- автозапуск роликов: WebView Telegram ставит видео на паузу (сворачивание, энергосбережение) ----------
  // Если телефон видео не запускает (iPhone/Telegram в энергосбережении), ролик подменяется анимированной
  // картинкой WebP (data-alt): картинки играют всегда.
  let kickQueued = false;
  function toAlt(v) {
    const alt = v.dataset.alt;
    if (!alt || v.dataset.swapped || !v.isConnected) return;
    v.dataset.swapped = "1";
    const im = new Image(); im.alt = ""; im.className = v.className; im.style.cssText = v.style.cssText;
    im.setAttribute("aria-hidden", "true");
    im.onload = () => { if (v.isConnected) v.replaceWith(im); };
    im.src = alt;
  }
  function watch(v) {
    if (v.dataset.watch) return;
    v.dataset.watch = "1";
    const check = () => setTimeout(() => { if (v.isConnected && (v.paused || v.currentTime === 0)) toAlt(v); }, 1400);
    if (v.readyState >= 2) check(); else v.addEventListener("loadeddata", check, { once: true });
  }
  function kick() {
    kickQueued = false;
    document.querySelectorAll("video").forEach((v) => {
      v.muted = true; v.defaultMuted = true; v.playsInline = true;
      watch(v);
      if (v.paused && !v.dataset.swapped) {
        const p = v.play();
        if (p && p.catch) p.catch((e) => { if (e && e.name === "NotAllowedError") toAlt(v); });
      }
    });
  }
  const queueKick = () => { if (!kickQueued) { kickQueued = true; requestAnimationFrame(kick); } };
  new MutationObserver((list) => { if (list.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && (n.tagName === "VIDEO" || n.querySelector?.("video"))))) queueKick(); })
    .observe(document.documentElement, { childList: true, subtree: true });
  ["pointerdown", "touchstart", "focus", "pageshow"].forEach((ev) => addEventListener(ev, queueKick, { passive: true }));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) queueKick(); });
  try { const tg = window.Telegram && Telegram.WebApp; if (tg && tg.onEvent) tg.onEvent("activated", queueKick); } catch (e) { }

  window.OFLive = { decode, Space, GlyphClock, RenderClock, term, hero, reduce, kick };
})();

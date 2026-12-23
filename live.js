/* OMNIFIND — «живой» слой приложения: космос на фоне, расшифровка текста, часы поиска и шапки разделов
   из рендеров Blender, запуск роликов только пока они на экране. */
(function () {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const LITE = document.documentElement.classList.contains("lite");          // слабый телефон (env.js): меньше фона, та же функциональность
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
      dpr = LITE ? 1 : Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + "px"; canvas.style.height = H + "px";
      const n = Math.round(W * H / (LITE ? 6000 : 2600));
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
      if (now - last < (LITE ? 66 : 33)) return;                       // 30 к/с (слабым — 15) хватает, батарея важнее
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

  // ---------- часы поиска в приложении: петля рендера Blender (строгий хронометр) + тонкое кольцо прогресса ----------
  // В чате бота часы — из знаков Брайля (по-другому Telegram не умеет); здесь — настоящий рендер, без точек.
  // Если телефон в энергосбережении не запускает видео, kick() подменяет его анимированной WebP (data-alt).
  class RenderClock {
    constructor(el, opts = {}) { this.el = el; this.caption = (opts.caption || "").toUpperCase().slice(0, 12); this._p = 0; this.fill = null; }
    async load() {
      const NS = "http://www.w3.org/2000/svg", V = "?v=19";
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

  // ---------- шапка раздела: рендер Blender (петля или кадр) и заголовок ----------
  function hero(name, opts = {}) {
    const wrap = document.createElement("div"); wrap.className = "hero-live" + (opts.slim ? " slim" : "");
    const poster = `hero/${name}.jpg?v=19`;
    let media;
    if (opts.video && !LITE && !reduce) {
      media = document.createElement("video");
      Object.assign(media, { muted: true, loop: true, playsInline: true, preload: "none", poster, src: `hero/${name}.mp4?v=19` });
      media.dataset.alt = `hero/${name}.webp?v=19`;
      media.setAttribute("playsinline", ""); media.setAttribute("muted", "");
      media.addEventListener("error", () => { const im = new Image(); im.src = poster; im.className = "kb"; media.replaceWith(im); });
    } else { media = new Image(); media.src = poster; media.className = "kb"; media.alt = ""; }
    wrap.append(media);
    if (opts.title) {
      const cap = document.createElement("div"); cap.className = "hero-cap";
      if (opts.kicker) cap.append(Object.assign(document.createElement("div"), { className: "mono amber", textContent: opts.kicker }));
      cap.append(Object.assign(document.createElement("h1"), { textContent: opts.title }));
      wrap.append(cap);
    }
    // параллакс при прокрутке: картинка уходит медленнее страницы
    let queued = false;
    const move = () => { queued = false; const y = Math.min(160, window.scrollY); media.style.transform = `translate3d(0, ${y * 0.35}px, 0) scale(${1.06 + y / 2400})`; };
    const onScroll = () => { if (!wrap.isConnected) return removeEventListener("scroll", onScroll); if (!queued) { queued = true; requestAnimationFrame(move); } };
    if (!opts.slim && !reduce && !LITE) addEventListener("scroll", onScroll, { passive: true });
    return wrap;
  }

  // ---------- ролики: играют, только пока видны ----------
  // WebView Telegram ставит видео на паузу (сворачивание, энергосбережение) — возвращаем их к жизни. Если телефон
  // видео не запускает вовсе, ролик подменяется анимированной картинкой WebP (data-alt): картинки играют всегда.
  // Ролики с data-manual ведёт их хозяин (3D-символ, mark.js).
  const seen = new WeakMap();
  const io = "IntersectionObserver" in window ? new IntersectionObserver((list) => {
    for (const e of list) { seen.set(e.target, e.isIntersecting); if (e.isIntersecting) play(e.target); else e.target.pause(); }
  }, { rootMargin: "80px" }) : null;
  function play(v) {
    if (reduce || !v.paused || v.dataset.swapped || document.hidden) return;
    const p = v.play();
    if (p && p.catch) p.catch((e) => { if (e && e.name === "NotAllowedError") toAlt(v); });
  }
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
    if (reduce) return;                                  // «меньше движения» — остаётся постер
    if (io) io.observe(v);
    const check = () => setTimeout(() => { if (v.isConnected && !document.hidden && (!io || seen.get(v)) && (v.paused || v.currentTime === 0)) toAlt(v); }, 1400);
    v.addEventListener("loadeddata", check, { once: true });
  }
  function kick() {
    kickQueued = false;
    document.querySelectorAll("video:not([data-manual])").forEach((v) => {
      v.muted = true; v.defaultMuted = true; v.playsInline = true;
      watch(v);
      if (!io || seen.get(v)) play(v);
    });
  }
  const queueKick = () => { if (!kickQueued) { kickQueued = true; requestAnimationFrame(kick); } };
  new MutationObserver((list) => { if (list.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && (n.tagName === "VIDEO" || n.querySelector?.("video"))))) queueKick(); })
    .observe(document.documentElement, { childList: true, subtree: true });
  ["pointerdown", "touchstart", "focus", "pageshow"].forEach((ev) => addEventListener(ev, queueKick, { passive: true }));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) queueKick(); });

  window.OFLive = { decode, Space, RenderClock, hero, reduce, kick };
})();

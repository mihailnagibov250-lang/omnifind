/* OMNIFIND — фирменный знак «Соосность» и его состояния.
   Плоский знак (SVG) — силуэт 3D-символа: кольца с прорезью и луч через них.
     OFMark.svg({ simple })        — знак; simple — два кольца, для размеров до 26 px
     OFMark.state(el, "search")    — кольца вращаются вразнобой
     OFMark.state(el, "found")     — прорези сходятся в линию, через них проходит луч
   OFMark.Stage — тот же символ в 3D (рендер Blender): петля поиска и ролик «найдено». */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg", V = "?v=21", SLOT = 45;                      // прорези смотрят вниз вправо
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

  function arc(r, half) {                                                             // дуга с прорезью шириной 2·half
    const a = Math.asin(half / r), p = (t) => [50 + r * Math.cos(t), 50 + r * Math.sin(t)].map((x) => x.toFixed(2)).join(" ");
    return `M${p(a)}A${r} ${r} 0 1 1 ${p(-a)}`;
  }
  const FULL = [[37, 5.4, 3.6, 34], [28, 5.4, 3.6, -52], [19, 5.4, 3.6, 78]];          // радиус, толщина, полуширина прорези, разворот в покое поиска
  const SIMPLE = [[34, 8, 6.6, 40], [18.5, 8, 6.6, -70]];

  function svg(opts = {}) {
    const root = mk("svg", { viewBox: "0 0 100 100", class: "mk" + (opts.simple ? " mk-s" : ""), "aria-hidden": "true" });
    const turn = mk("g", { transform: `rotate(${SLOT} 50 50)` });
    for (const [r, w, half] of opts.simple ? SIMPLE : FULL)
      turn.append(mk("path", { class: "mk-r", d: arc(r, half), fill: "none", stroke: "currentColor", "stroke-width": w }));
    turn.append(mk("line", { class: "mk-b", x1: 50, y1: 50, x2: 98, y2: 50, stroke: "currentColor", "stroke-width": opts.simple ? 6 : 3, "stroke-linecap": "round", pathLength: 1 }),
      mk("circle", { class: "mk-c", cx: 50, cy: 50, r: opts.simple ? 7 : 5, fill: "currentColor" }));
    root.append(turn);
    return root;
  }

  // Состояния — через Web Animations: кольца доворачиваются из любого положения, без рывка к нулю.
  function state(el, name) {
    const root = el.matches(".mk") ? el : el.querySelector(".mk");
    if (!root || root.dataset.state === name) return;
    root.dataset.state = name;
    const rings = [...root.querySelectorAll(".mk-r")], beam = root.querySelector(".mk-b");
    const can = !reduce && rings[0].animate;
    beam.style.opacity = name === "search" ? 0 : 1;
    if (!can) return;
    rings.forEach((r, i) => {
      let now = 0;
      const m = getComputedStyle(r).transform;
      if (m && m !== "none") { const v = m.match(/-?[\d.e-]+/g).map(Number); now = Math.atan2(v[1], v[0]) * 180 / Math.PI; }
      r.getAnimations().forEach((a) => a.cancel());
      const dir = i % 2 ? -1 : 1;
      if (name === "search") r.animate([{ transform: `rotate(${now}deg)` }, { transform: `rotate(${now + dir * 360}deg)` }], { duration: 3600 - i * 900, iterations: Infinity });
      else {
        const end = dir > 0 ? (now > 0 ? 360 : 0) : (now < 0 ? -360 : 0);              // докручиваем по ходу вращения
        r.animate([{ transform: `rotate(${now}deg)` }, { transform: `rotate(${end}deg)` }], { duration: 520 + i * 140, easing: "cubic-bezier(.16,1,.3,1)", fill: "forwards" });
      }
    });
    if (name === "found") beam.animate([{ strokeDasharray: "0 1", opacity: 1 }, { strokeDasharray: "1 0", opacity: 1 }], { duration: 320, delay: 520, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
  }

  // ---------- 3D-символ ----------
  // Состояние показывает правду: крутится — поиск действительно идёт, сошёлся — предложения есть (или приложение ждёт запрос).
  class Stage {
    constructor() {
      this.el = document.createElement("div"); this.el.className = "sym"; this.el.setAttribute("aria-hidden", "true");
      this.now = null;
      this.search = this.video("search", true); this.found = this.video("found", false);
      this.el.append(this.search, this.found);
      // первым грузится только видимый ролик; второй — когда страница уже спокойна
      if (!reduce) setTimeout(() => [this.search, this.found].forEach((v) => { if (v.tagName === "VIDEO" && v.isConnected && v.readyState === 0) v.preload = "auto"; }), 3000);
    }
    video(name, loop) {
      const v = document.createElement("video");
      Object.assign(v, { muted: true, defaultMuted: true, playsInline: true, loop, preload: "none",
        poster: `assets/symbol-${name}.jpg${V}`, src: `assets/symbol-${name}.mp4${V}` });
      v.setAttribute("playsinline", ""); v.setAttribute("muted", ""); v.dataset.manual = "1"; v.dataset.name = name;
      return v;
    }
    // телефон в энергосбережении не запускает видео: петлю заменяет анимированная картинка, «найдено» — готовый кадр
    still(v) {
      if (!v.isConnected || v.tagName !== "VIDEO") return;
      const im = new Image(); im.alt = ""; im.className = v.className; im.dataset.name = v.dataset.name;
      im.src = v === this.search && !reduce ? `assets/symbol-search.webp${V}` : `assets/symbol-${v.dataset.name}.jpg${V}`;
      if (v === this.search) this.search = im; else this.found = im;
      v.replaceWith(im);
    }
    set(name) {
      if (this.now === name) return;
      this.now = name;
      const on = name === "search" ? this.search : this.found, off = name === "search" ? this.found : this.search;
      on.classList.add("on"); off.classList.remove("on");
      if (off.pause) setTimeout(() => { if (this.now === name) off.pause(); }, 320);
      if (!on.play) return;
      if (reduce) { this.still(on); return; }
      if (name === "found") { on.poster = `assets/symbol-search.jpg${V}`; try { on.currentTime = 0; } catch (e) { /* ещё не загружено */ } }
      this.play(on);
    }
    play(v) {
      if (reduce) return;
      const p = v.play();
      if (p && p.catch) p.catch((e) => { if (e && e.name === "NotAllowedError") this.still(v); });
    }
    visible(yes) {                                                                     // за экраном символ не тратит батарею
      const v = this.now === "search" ? this.search : this.found;
      if (!v || !v.play) return;
      if (!yes) v.pause(); else if (!v.ended) this.play(v);
    }
  }

  window.OFMark = { svg, state, Stage };
})();

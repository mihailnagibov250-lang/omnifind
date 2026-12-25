/* Личная ID-карта OMNIFIND на canvas: тот же фон и раскладка, что у карты в боте (meta.js из cardspec). */
(function () {
  "use strict";
  const M = () => window.OF_META;
  const cache = new Map();

  function img(src) {
    if (!cache.has(src)) cache.set(src, new Promise((ok) => {
      const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src;
    }));
    return cache.get(src);
  }
  // шрифты для canvas грузим явно: fonts.ready не ждёт шрифты, которых ещё нет на странице,
  // и тогда карта рисуется запасным шрифтом с засечками
  let fontsP = null;
  function fontsReady() {
    if (!fontsP) fontsP = Promise.all(["700 46px Unbounded", "600 38px Unbounded", "500 17px Manrope", "600 44px Manrope",
      "italic 600 44px Manrope", "700 14px JB"].map((f) => document.fonts.load(f).catch(() => null))).catch(() => null);
    return fontsP;
  }
  function displayName(name) {
    const n = String(name || "").trim();
    return /[\p{L}\p{N}]/u.test(n) ? n : "Участник";
  }
  function initials(name) {
    const w = displayName(name).split(/\s+/).filter((x) => /^[\p{L}\p{N}]/u.test(x));
    return ((w[0] || "У")[0] + (w[1] ? w[1][0] : "")).toUpperCase();
  }
  function pidDisplay(pid) {
    const s = String(pid || "");
    const m = s.match(/^([A-Z]+)(\d+)$/);
    if (!m) return s;
    return m[1] + " " + m[2].replace(/(\d{3})(?=\d)/g, "$1 ");
  }
  function rng(seed) {
    let h = 2166136261;
    for (const c of String(seed)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
  }
  function spaced(ctx, text, x, y, spacing) {
    for (const ch of text) { ctx.fillText(ch, x, y); x += ctx.measureText(ch).width + spacing; }
    return x;
  }
  function fitName(ctx, name, maxW) {
    const words = name.split(/\s+/).filter(Boolean);
    const cands = [name];
    if (words.length > 1) cands.push(`${words[0]} ${words[1][0]}.`, words[0]);
    for (const t of cands) for (let s = 76; s >= 46; s -= 2) {
      ctx.font = `700 ${s}px Unbounded`; if (ctx.measureText(t).width <= maxW) return [t, s];
    }
    let t = cands[cands.length - 1];
    ctx.font = "700 46px Unbounded";
    while (t.length > 2 && ctx.measureText(t + ".").width > maxW) t = t.slice(0, -1);
    return [t + ".", 46];
  }

  async function drawCard(canvas, u, opts = {}) {
    const meta = M(); const L = meta.layout;
    const theme = meta.themes[opts.theme || u.t] || meta.themes.graphite;
    const code = opts.theme || u.t || "graphite";
    canvas.width = L.w; canvas.height = L.h;
    const ctx = canvas.getContext("2d");
    await fontsReady();
    const bg = opts.clear ? null : await img(`cards/${code}.jpg?v=23`);
    if (opts.clear) ctx.clearRect(0, 0, L.w, L.h);                       // фон играет ролик под прозрачным холстом
    else if (bg) ctx.drawImage(bg, 0, 0, L.w, L.h); else { ctx.fillStyle = theme.outer; ctx.fillRect(0, 0, L.w, L.h); }

    // аватар: фото Telegram или инициалы, кольцо-свечение
    const [cx, cy, r] = L.avatar;
    ctx.save();
    ctx.shadowColor = theme.accent; ctx.shadowBlur = 26;
    ctx.strokeStyle = theme.accent; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, r + 8, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    const photo = opts.photo ? await img(opts.photo) : null;
    if (photo) {
      const s = Math.max((r * 2) / photo.width, (r * 2) / photo.height);
      ctx.drawImage(photo, cx - photo.width * s / 2, cy - photo.height * s / 2, photo.width * s, photo.height * s);
    } else {
      const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      g.addColorStop(0, theme.accent); g.addColorStop(1, theme.accent2);
      ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = theme.light ? "#ffffff" : theme.outer; ctx.font = "700 84px Unbounded"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(initials(u.nm), cx, cy + 4);
    }
    ctx.restore();
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";

    // имя, статус, ID: на пёстром фоне надписи держит мягкая тень
    if (!theme.light) { ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 2; }
    const [name, size] = fitName(ctx, displayName(u.nm), L.nameMax);
    ctx.fillStyle = theme.text; ctx.font = `700 ${size}px Unbounded`; ctx.fillText(name, L.name[0], L.name[1]);
    ctx.fillStyle = theme.accent; ctx.font = "600 32px Manrope"; ctx.fillText(u.s || "Участник", L.status[0], L.status[1]);
    ctx.fillStyle = theme.text; ctx.font = "600 52px Unbounded";
    spaced(ctx, opts.idText || pidDisplay(u.p), L.id[0], L.id[1], 4);

    // штрихкод по ID
    const [bx0, by0, bx1, by1] = L.barcode; const rnd = rng(u.p || "OF");
    ctx.fillStyle = theme.muted; ctx.globalAlpha = 0.6;
    for (let x = bx0; x < bx1;) { const w = [2, 2, 3, 4, 5][(rnd() * 5) | 0]; if (x + w > bx1) break; ctx.fillRect(x, by0, w, by1 - by0); x += w + [3, 3, 4, 5][(rnd() * 4) | 0]; }
    ctx.globalAlpha = 1;

    // цифры
    ctx.font = "600 32px Unbounded"; ctx.fillStyle = theme.text;
    const y = L.statsY, X = L.statsX;
    ctx.fillText(String(u.r ?? 0), X[0], y);
    ctx.fillText(String(u.d ?? 0), X[1], y);
    if (u.rt != null) {
      ctx.fillStyle = theme.accent; star(ctx, X[2] + 13, y - 13, 14); ctx.fillStyle = theme.text;
      ctx.fillText(Number(u.rt).toFixed(1), X[2] + 36, y);
    } else { ctx.fillStyle = theme.muted; ctx.fillText("—", X[2], y); ctx.fillStyle = theme.text; }
    ctx.fillText(u.since || "", X[3], y);
  }
  function star(ctx, cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r; const a = Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(cx + rr * Math.cos(a), cy - rr * Math.sin(a)); }
    ctx.closePath(); ctx.fill();
  }

  // ---------- оборот карты: магнитная полоса, подпись, голограмма, код, гильош ----------
  function guilloche(ctx, cx, cy, R, r, d, turns, color, alpha, width) {
    ctx.save(); ctx.strokeStyle = color; ctx.globalAlpha = alpha; ctx.lineWidth = width; ctx.beginPath();
    const steps = 2400;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2 * turns;
      const x = (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t);
      const y = (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t);
      i ? ctx.lineTo(cx + x, cy + y) : ctx.moveTo(cx + x, cy + y);
    }
    ctx.stroke(); ctx.restore();
  }
  function matrix(ctx, x0, y0, size, seed, color) {
    const n = 16, c = size / n, rnd = rng(seed);
    ctx.save(); ctx.fillStyle = color;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const edge = x === 0 || y === n - 1;                       // сплошная «L» как у Data Matrix
      const clock = (y === 0 && x % 2 === 0) || (x === n - 1 && y % 2 === 1);
      if (edge || clock || (x > 0 && y < n - 1 && x < n - 1 && y > 0 && rnd() > 0.52)) ctx.fillRect(x0 + x * c, y0 + y * c, c - 0.6, c - 0.6);
    }
    ctx.restore();
  }
  async function drawBack(canvas, u, opts = {}) {
    const meta = M(); const L = meta.layout;
    const code = opts.theme || u.t || "graphite";
    const theme = meta.themes[code] || meta.themes.graphite;
    canvas.width = L.w; canvas.height = L.h;
    const ctx = canvas.getContext("2d");
    await fontsReady();
    const bg = await img(`cards/${code}.jpg?v=23`);
    // фон оборота — фактура темы, размытая через уменьшение (ctx.filter в Safari нет) и затемнённая
    ctx.fillStyle = theme.outer; ctx.fillRect(0, 0, L.w, L.h);
    if (bg) {
      const tiny = document.createElement("canvas"); tiny.width = 48; tiny.height = 26;
      const tc = tiny.getContext("2d"); tc.imageSmoothingQuality = "high";
      tc.save(); tc.translate(48, 0); tc.scale(-1, 1); tc.drawImage(bg, 0, 0, 48, 26); tc.restore();
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
      ctx.drawImage(tiny, -40, -30, L.w + 80, L.h + 60);
    }
    const shade = ctx.createLinearGradient(0, 0, 0, L.h);
    shade.addColorStop(0, theme.light ? "rgba(255,255,255,.5)" : "rgba(4,6,12,.62)");
    shade.addColorStop(1, theme.light ? "rgba(255,255,255,.72)" : "rgba(4,6,12,.84)");
    ctx.fillStyle = shade; ctx.fillRect(0, 0, L.w, L.h);
    // гильош — защитная «роза», как на банкнотах
    guilloche(ctx, 900, 400, 210, 23, 64, 23, theme.accent, theme.light ? 0.16 : 0.11, 1);
    guilloche(ctx, 900, 400, 150, 19, 40, 19, theme.accent2, theme.light ? 0.14 : 0.09, 1);
    const ink = theme.light ? "#2a1420" : theme.text;
    // магнитная полоса
    const mg = ctx.createLinearGradient(0, 44, 0, 140);
    mg.addColorStop(0, "#0b0c10"); mg.addColorStop(0.45, "#1a1c24"); mg.addColorStop(0.55, "#121419"); mg.addColorStop(1, "#07080b");
    ctx.fillStyle = mg; ctx.fillRect(0, 44, L.w, 96);
    ctx.globalAlpha = 0.05; ctx.fillStyle = "#fff";
    for (let x = 0; x < L.w; x += 3) ctx.fillRect(x, 44, 1, 96);
    ctx.globalAlpha = 1;
    // полоса подписи с микротекстом
    const sx = 56, sy = 196, sw = 640, sh = 92;
    ctx.save(); ctx.beginPath(); ctx.roundRect(sx, sy, sw, sh, 10); ctx.clip();
    ctx.fillStyle = "#f3efe6"; ctx.fillRect(sx, sy, sw, sh);
    ctx.fillStyle = "rgba(120,110,95,.22)"; ctx.font = "700 11px JB";
    for (let y = sy + 12; y < sy + sh; y += 13) ctx.fillText("OMNIFIND · НАВИГАЦИЯ · ГАРАНТ · ".repeat(6), sx - (y % 40), y);
    ctx.translate(sx + 26, sy + 62); ctx.rotate(-0.035);
    ctx.fillStyle = "#1b2a6b"; ctx.font = "italic 600 44px Manrope";
    ctx.fillText(displayName(u.nm), 0, 0);
    ctx.restore();
    ctx.fillStyle = theme.light ? "#2a1420" : theme.muted; ctx.font = "700 14px JB";
    spaced(ctx, "ПОДПИСЬ ВЛАДЕЛЬЦА", sx, sy + sh + 26, 2.2);
    // код карты
    ctx.fillStyle = "#f3efe6"; ctx.beginPath(); ctx.roundRect(sx + sw + 18, sy, 150, sh, 10); ctx.fill();
    ctx.fillStyle = "#1a1a22"; ctx.font = "700 30px JB"; ctx.textAlign = "center";
    ctx.fillText(String(u.p || "OF000000").slice(-3), sx + sw + 93, sy + 58); ctx.textAlign = "left";
    // голограмма
    const hx = 1056, hy = 244, hr = 64;
    const cg = ctx.createConicGradient ? ctx.createConicGradient(0, hx, hy) : null;
    if (cg) { ["#ff6b9a", "#ffd27a", "#7dffb3", "#6ad7ff", "#a78bff", "#ff6b9a"].forEach((c, i, a) => cg.addColorStop(i / (a.length - 1), c)); ctx.fillStyle = cg; }
    else ctx.fillStyle = theme.accent;
    ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.5; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
    for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.arc(hx, hy, hr * k / 5, 0, Math.PI * 2); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.strokeStyle = "rgba(10,12,20,.85)"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(hx - 40, hy); ctx.quadraticCurveTo(hx, hy - 30, hx + 40, hy); ctx.quadraticCurveTo(hx, hy + 30, hx - 40, hy); ctx.stroke();
    ctx.fillStyle = "rgba(10,12,20,.85)"; ctx.beginPath(); ctx.arc(hx, hy, 11, 0, Math.PI * 2); ctx.fill();
    // Data Matrix-код по ID и цифры
    matrix(ctx, 1000, 380, 150, u.p || "OF", ink);
    ctx.fillStyle = theme.light ? "#2a1420" : theme.muted; ctx.font = "700 13px JB";
    spaced(ctx, "КОД КАРТЫ", 1008, 560, 2);
    const cols = [["ЗАЯВОК", String(u.r ?? 0)], ["СДЕЛОК", String(u.d ?? 0)],
      ["РЕЙТИНГ", u.rt != null ? Number(u.rt).toFixed(1) : "—"], ["В СЕТИ С", u.since || "—"]];
    cols.forEach(([k, v], i) => {
      const x = sx + i * 190;
      ctx.fillStyle = theme.light ? "#6b5060" : theme.muted; ctx.font = "700 14px JB"; spaced(ctx, k, x, 380, 2.4);
      ctx.fillStyle = ink; ctx.font = "600 38px Unbounded"; ctx.fillText(v, x, 428);
    });
    ctx.fillStyle = theme.accent; ctx.font = "700 15px JB";
    spaced(ctx, `${theme.mark ? theme.mark + " " : ""}${String(theme.rarity || "").toUpperCase()} · ${String(theme.title).toUpperCase()}`, sx, 488, 3);
    ctx.fillStyle = theme.light ? "#6b5060" : theme.muted; ctx.font = "500 17px Manrope";
    ctx.fillText("Карта участника сети OMNIFIND. Личные данные не печатаются — только ID.", sx, 540);
    ctx.globalAlpha = 0.35; ctx.font = "700 10px JB";
    ctx.fillText("OMNIFIND·NAV·GUARANT·".repeat(14), 0, L.h - 18); ctx.globalAlpha = 1;
  }

  // ---------- живая карта: тянуть — переворачивается, касание — оборот, наклон пальцем и гироскопом ----------
  function interactive(wrap, opts = {}) {
    const card = wrap.querySelector(".idcard3d"); if (!card) return () => {};
    const shadow = wrap.querySelector(".card-shadow");
    const tg = window.Telegram && window.Telegram.WebApp;
    const haptic = (k) => { try { k === "select" ? tg.HapticFeedback.selectionChanged() : tg.HapticFeedback.impactOccurred(k); } catch (e) { } };
    let angle = 0, vel = 0, target = 0, tx = 0, ty = 0, gx = 0, gy = 0, raf = 0, drag = null, lastSide = 0;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const apply = () => {
      const rx = ty + gy, ry = tx + gx;
      card.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${(angle + ry).toFixed(2)}deg)`;
      const a = ((angle % 360) + 360) % 360, edge = Math.abs(Math.cos(a * Math.PI / 180));
      const sa = Math.sin(a * Math.PI / 180);
      card.style.setProperty("--glx", `${Math.max(0, Math.min(100, 50 + ry * 4.5 - rx * 1.5 + sa * 55)).toFixed(1)}%`);
      card.style.setProperty("--gla", Math.min(1, (Math.abs(ry) + Math.abs(rx)) / 9 + Math.abs(sa) * 0.9).toFixed(2));
      if (shadow) shadow.style.transform = `translate(${-ry * 1.4}px, ${12 + rx * 0.8}px) scaleX(${0.2 + 0.8 * edge})`;
      const side = a > 90 && a < 270 ? 1 : 0;
      if (side !== lastSide) { lastSide = side; haptic("medium"); opts.onFlip && opts.onFlip(side); card.classList.toggle("flipped", !!side); }
    };
    const loop = () => {
      const k = 0.09, damp = 0.78;
      vel = (vel + (target - angle) * k) * damp; angle += vel;
      if (!drag) { tx *= 0.9; ty *= 0.9; }
      apply();
      if (Math.abs(target - angle) > 0.05 || Math.abs(vel) > 0.05 || (!drag && (Math.abs(tx) > 0.05 || Math.abs(ty) > 0.05))) raf = requestAnimationFrame(loop);
      else { angle = target; apply(); raf = 0; if (!drag) haptic("light"); }
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const flip = () => { target = Math.round(target / 180) * 180 + 180; kick(); };
    card.addEventListener("pointerdown", (e) => {
      drag = { x: e.clientX, y: e.clientY, a: angle, t: performance.now(), moved: false, vx: 0, lx: e.clientX, lt: performance.now() };
      try { card.setPointerCapture(e.pointerId); } catch (err) { /* указатель уже отпущен */ }
      card.classList.add("held"); haptic("soft");
    });
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      if (!drag) {                                             // мышь без нажатия — лёгкий наклон
        if (e.pointerType === "mouse") { tx = ((e.clientX - r.left) / r.width - 0.5) * 14; ty = -((e.clientY - r.top) / r.height - 0.5) * 12; apply(); }
        return;
      }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) > 6) drag.moved = true;
      const now = performance.now(); drag.vx = (e.clientX - drag.lx) / Math.max(1, now - drag.lt); drag.lx = e.clientX; drag.lt = now;
      if (drag.moved) { target = angle = drag.a + dx * 0.62; vel = 0; }
      ty = Math.max(-10, Math.min(10, -dy * 0.12));
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      apply();
    });
    const up = () => {
      if (!drag) return;
      card.classList.remove("held");
      if (!drag.moved) flip();
      else { target = Math.round((angle + drag.vx * 260) / 180) * 180; kick(); }
      drag = null; kick();
    };
    card.addEventListener("pointerup", up); card.addEventListener("pointercancel", up);
    card.addEventListener("pointerleave", (e) => { if (!drag && e.pointerType === "mouse") { kick(); } });
    // гироскоп: Telegram DeviceOrientation (Bot API 8.0) или браузерный deviceorientation
    let base = null;
    const onTilt = (beta, gamma) => {
      if (beta == null || gamma == null || drag || reduce) return;
      if (!base) base = { b: beta, g: gamma };
      gx = Math.max(-9, Math.min(9, (gamma - base.g) * 0.5)); gy = Math.max(-7, Math.min(7, -(beta - base.b) * 0.4));
      if (!raf) apply();
    };
    try {
      if (tg && tg.DeviceOrientation && tg.isVersionAtLeast && tg.isVersionAtLeast("8.0")) {
        tg.DeviceOrientation.start({ refresh_rate: 40 });
        tg.onEvent("deviceOrientationChanged", () => onTilt(tg.DeviceOrientation.beta * 57.3, tg.DeviceOrientation.gamma * 57.3));
      } else window.addEventListener("deviceorientation", (e) => onTilt(e.beta, e.gamma));
    } catch (e) { }
    apply();
    return { flip, front: () => { target = Math.round(target / 360) * 360; kick(); } };
  }

  // блок карты: тень, две стороны, блики и фольга
  function block(u, opts = {}) {
    const front = document.createElement("canvas"), back = document.createElement("canvas");
    const wrap = document.createElement("div"); wrap.className = "card-wrap";
    const rare = (code) => { const t = M().themes[code] || {}; return t.tier === "premium" || (t.level || 1) >= 4; };
    wrap.innerHTML = `<div class="card-shadow"></div><div class="idcard3d${rare(opts.theme || u.t) ? " rare" : ""}">
      <div class="face side-a"></div><div class="face side-b"></div></div>
      <div class="card-hint"><span>↻</span> коснитесь или потяните — карта перевернётся</div>`;
    const [ff, fb] = wrap.querySelectorAll(".face");
    ff.append(front); fb.append(back);
    for (const f of [ff, fb]) { const g = document.createElement("i"); g.className = "glare"; f.append(g); }
    const foil = document.createElement("i"); foil.className = "foil"; ff.append(foil);
    // премиум: под надписями крутится петля. Слабый телефон и «меньше движения» — обычная картинка
    const calm = document.documentElement.classList.contains("lite") || matchMedia("(prefers-reduced-motion: reduce)").matches;
    let film = null;
    const live = (code) => {
      if (film && film.dataset.code === code) return true;
      if (film) { film.pause(); film.removeAttribute("src"); film.load(); film.remove(); film = null; }
      if (calm || !(M().themes[code] || {}).live) return false;
      film = document.createElement("video");
      Object.assign(film, { muted: true, loop: true, playsInline: true, autoplay: true, poster: `cards/${code}.jpg?v=23`, src: `cards/live/${code}.mp4?v=23` });
      film.className = "film"; film.dataset.code = code; film.setAttribute("muted", ""); film.setAttribute("playsinline", "");
      ff.prepend(film);
      const p = film.play(); if (p) p.catch(() => {});                    // энергосбережение: остаётся постер — та же карта без движения
      return true;
    };
    const draw = (o = {}) => {
      const t = o.theme || opts.theme || u.t;
      wrap.querySelector(".idcard3d").classList.toggle("rare", rare(t));
      const clear = live(t);
      return Promise.all([drawCard(front, u, { ...opts, ...o, clear }), drawBack(back, u, { ...opts, ...o })])
        .catch(() => {}).finally(() => wrap.classList.add("ready"));
    };
    draw();
    let ctl = null;
    setTimeout(() => { ctl = interactive(wrap, { onFlip: (side) => { const h = wrap.querySelector(".card-hint"); if (h) h.classList.add("gone"); } }); }, 30);
    return { el: wrap, draw, flip: () => ctl && ctl.flip(), front: () => ctl && ctl.front() };
  }

  window.OFCard = { drawCard, drawBack, interactive, block, pidDisplay, initials, displayName };
})();

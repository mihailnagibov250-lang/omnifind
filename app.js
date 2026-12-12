/* OMNIFIND Mini App — статичное приложение без сервера.
   Данные приходят в ссылке (?v=вид&d=base64url JSON), ответ уходит боту через Telegram.WebApp.sendData. */
(function () {
  "use strict";
  const META = window.OF_META;
  const qs = new URLSearchParams(location.search);
  const VIEW = qs.get("v") || "home";
  // У каждой кнопки меню в ссылке только данные своего раздела. Остальное берём из прошлых открытий —
  // приложение помнит последние списки и показывает, на какое время они.
  const STALE = {};
  const DATA = withCache(decode(qs.get("d")));
  let tg = null;
  function withCache(d) {
    const FIELDS = ["q", "dl", "cat", "urg", "bmin", "bmax", "rl"];
    let store = {};
    try { store = JSON.parse(localStorage.getItem("of:cache:v1") || "{}"); } catch (e) { store = {}; }
    if (!d || !d.u || !d.u.p) return d;
    const mine = store.p === d.u.p ? store : { p: d.u.p };
    for (const f of FIELDS) {
      if (d[f] !== undefined) mine[f] = { v: d[f], ts: d.ts || 0 };
      else if (mine[f]) { d[f] = mine[f].v; STALE[f] = mine[f].ts; }
    }
    if (d.u && Object.keys(d.u).length > 9) mine.u = { v: d.u, ts: d.ts || 0 };
    else if (mine.u && mine.u.v) d.u = { ...mine.u.v, ...d.u };              // краткий профиль дополняем полным из кэша
    try { localStorage.setItem("of:cache:v1", JSON.stringify(mine)); } catch (e) { /* приватный режим */ }
    return d;
  }

  // ---------- утилиты ----------
  function decode(s) {
    if (!s) return null;
    try {
      s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "=";
      const bin = atob(s); const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch (e) { return null; }
  }
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "html") el.innerHTML = v;
      else if (k === "style") el.style.cssText = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    return el;
  }
  const svg = (d, extra = "") => { const s = h("span", { html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>` }); return s.firstChild; };
  const I = {
    beam: '<path d="M4 20l5-14 2 5 9-6-6 9 5 2z"/>',
    list: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/>',
    chat: '<path d="M5 18l-1 3 4-2h9a3 3 0 003-3V7a3 3 0 00-3-3H7a3 3 0 00-3 3v9"/><path d="M8 10h8M8 13h5"/>',
    user: '<circle cx="12" cy="9" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    net: '<circle cx="12" cy="12" r="2.5"/><circle cx="4.5" cy="6" r="1.8"/><circle cx="19.5" cy="6" r="1.8"/><circle cx="4.5" cy="18" r="1.8"/><circle cx="19.5" cy="18" r="1.8"/><path d="M6 7l4 3.5M18 7l-4 3.5M6 17l4-3.5M18 17l-4-3.5"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    mask: '<path d="M3 7c3-2 6-2 9 0 3-2 6-2 9 0v4c0 4-3 7-6 7-1.5 0-2.3-1-3-2-.7 1-1.5 2-3 2-3 0-6-3-6-7z"/><path d="M7 11h2M15 11h2"/>',
    ban: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 015 .5c0 1.7-2.5 2-2.5 4M12 17.5v.01"/>',
    palette: '<path d="M12 3a9 9 0 100 18c1 0 1.5-.8 1.5-1.6 0-1.2-1-1.4-1-2.4s.8-1.5 1.8-1.5H17a4 4 0 004-4c0-4.7-4-8.5-9-8.5z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>',
  };
  const icon = (n) => svg(I[n]);
  const clean = (s) => String(s || "").replace(/^[^\p{L}\p{N}]+/u, "").trim();   // без эмодзи в начале
  const money = (n) => Number(n || 0).toLocaleString("ru-RU").replace(/ /g, " ") + " ₽";
  const fmtNet = (n) => Number(n || 0).toLocaleString("ru-RU").replace(/ /g, " ");
  // живой счётчик сети — та же формула, что core.network_wave в боте: 93–100 % реальной сети, раз в минуту
  function netWave(base, now) {
    if (!base) return 0;
    const t = Math.floor(now / 60) * 60, hour = (t / 3600 + 3) % 24;
    const day = 0.5 + 0.5 * Math.cos(2 * Math.PI * (hour - 20) / 24);
    const wave = 0.5 + 0.25 * Math.sin(2 * Math.PI * t / 1740) + 0.15 * Math.sin(2 * Math.PI * t / 530 + 1.3) + 0.10 * Math.sin(2 * Math.PI * t / 211 + 2.1);
    const f = Math.min(1, Math.max(0, 0.55 * day + 0.45 * wave)), floor = Math.round(base * 0.93);
    return floor + Math.round((base - floor) * f);
  }
  const netNow = () => {
    if (!DATA) return 0;
    if (DATA.nb && DATA.nl) return netWave(DATA.nb, Date.now() / 1000);
    return DATA.net || 0;
  };
  const netEls = new Set();          // элементы с числом сети — обновляются сами
  function netText(el, fmt) { el.dataset.netFmt = fmt; el.textContent = fmt.replace("{n}", fmtNet(netNow())); netEls.add(el); return el; }
  setInterval(() => {
    for (const el of netEls) {
      if (!el.isConnected) { netEls.delete(el); continue; }
      const txt = el.dataset.netFmt.replace("{n}", fmtNet(netNow()));
      if (el.textContent !== txt) { el.textContent = txt; el.classList.remove("tick"); void el.offsetWidth; el.classList.add("tick"); }
    }
  }, 5000);
  function plural(n, a, b, c) { n = Math.abs(n) % 100; const d = n % 10; if (n > 10 && n < 20) return c; if (d > 1 && d < 5) return b; if (d === 1) return a; return c; }
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  function haptic(kind = "light") {
    try {
      if (kind === "select") tg.HapticFeedback.selectionChanged();
      else if (["success", "error", "warning"].includes(kind)) tg.HapticFeedback.notificationOccurred(kind);
      else tg.HapticFeedback.impactOccurred(kind);
    } catch (e) { /* вне Telegram */ }
  }
  let toastTimer;
  function toast(text, kind = "") {
    const t = document.getElementById("toast"); t.textContent = text; t.className = "on " + kind;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), 2400);
  }
  async function copy(text, label = "Скопировано") {
    try { await navigator.clipboard.writeText(text); }
    catch (e) { const a = h("textarea", { style: "position:fixed;opacity:0" }); a.value = text; document.body.append(a); a.select(); document.execCommand("copy"); a.remove(); }
    haptic("success"); toast("✓ " + label, "ok");
  }
  function hue(s) { let x = 0; for (const c of String(s)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x % 360; }
  function ava(name) {
    const a = hue(name), b = (a + 70) % 360;
    return h("div", { class: "ava", style: `background:linear-gradient(135deg,hsl(${a} 9% 80%),hsl(${b} 7% 46%));color:#0a0b0d;font-family:var(--display);font-weight:700` },
      (String(name || "?").replace(/^OMNIFIND · /, "")[0] || "?").toUpperCase());
  }

  // ---------- Telegram ----------
  async function initTelegram() {
    for (let i = 0; i < 30 && !(window.Telegram && window.Telegram.WebApp); i++) await sleep(50);
    tg = window.Telegram && window.Telegram.WebApp;
    if (!tg) return;
    try { tg.ready(); tg.expand(); } catch (e) { }
    try { tg.setHeaderColor("#060709"); tg.setBackgroundColor("#060709"); tg.setBottomBarColor && tg.setBottomBarColor("#060709"); } catch (e) { }
    try { tg.disableVerticalSwipes && tg.disableVerticalSwipes(); } catch (e) { }
    try { tg.BackButton.onClick(back); } catch (e) { }
  }
  const tgUser = () => (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) || {};
  // sendData работает, только если приложение открыто кнопкой меню под полем ввода (так открываются все разделы)
  const canSend = () => !!(tg && tg.initData !== undefined && tg.platform && tg.platform !== "unknown" && !(tg.initDataUnsafe && tg.initDataUnsafe.query_id));

  const CAPTIONS = { req: "ПОИСК", login: "ВХОД", logout: "ВЫХОД", reg: "ID", theme: "СТИЛЬ", net: "СЕТЬ", deal: "СВЯЗЬ", page: "КАНАЛ" };
  async function send(payload, lines, tones) {
    if (!canSend()) {
      haptic("warning");
      toast("Откройте раздел кнопкой меню в чате с ботом");
      return false;
    }
    if (lines) await ticket(lines, tones, { caption: CAPTIONS[payload.a] || "СИГНАЛ" });
    haptic("success");
    tg.sendData(JSON.stringify(payload));
    return true;
  }

  // ---------- навигация ----------
  const app = document.getElementById("app");
  const stack = [];
  let current = null;
  function render(name, params, push = true, dir = "") {
    if (push && current) stack.push(current);
    current = { name, params };
    app.innerHTML = "";
    const view = VIEWS[name](params || {});
    view.classList.add("view");
    if (dir) view.classList.add(dir);
    app.append(view);
    window.scrollTo(0, 0);
    if (window.OFFX) OFFX.reveal(view);
    if (window.OFLive && !OFLive.reduce) {
      view.classList.add("glitch"); setTimeout(() => view.classList.remove("glitch"), 360);
      view.querySelectorAll("h1, .kicker").forEach((el, i) => OFLive.decode(el, { delay: 60 + i * 90 }));
    }
    dock(name);
    try { stack.length ? tg.BackButton.show() : tg.BackButton.hide(); } catch (e) { }
  }
  function go(name, params) { haptic("light"); render(name, params, true, "fwd"); }
  // нижний док: главные разделы в одно касание (после входа)
  const DOCK = [["request", "beam", "Найти"], ["requests", "list", "Заявки"], ["home", "eye", "OMNIFIND"], ["deals", "chat", "Сделки"], ["profile", "user", "Профиль"]];
  function dock(name) {
    let bar = document.getElementById("dock");
    const signed = U.reg && U.ok && U.li !== 0;
    const show = signed && !["login", "register", "pay", "error", "network"].includes(name);
    document.body.classList.toggle("has-dock", show);
    if (!show) { if (bar) bar.hidden = true; return; }
    if (!bar) {
      bar = h("nav", { id: "dock" }, DOCK.map(([v, ic, label]) => h("button", { "data-v": v, class: v === "home" ? "core" : "", "data-no-haptic": "1",
        onclick: () => { if (current && current.name === v) return; haptic("select"); stack.length = 0; render(v, null, false, "fwd"); } },
        h("span", { class: "ic" }, icon(ic)), h("small", null, label))), h("i", { class: "glow" }));
      document.body.append(bar);
    }
    bar.hidden = false;
    bar.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === name));
    const on = bar.querySelector("button.on"), glow = bar.querySelector(".glow");
    if (on) { glow.style.left = on.offsetLeft + on.offsetWidth / 2 + "px"; glow.style.opacity = 1; } else glow.style.opacity = 0;
  }
  function back() { const prev = stack.pop(); if (prev) { haptic("light"); render(prev.name, prev.params, false, "bwd"); } }

  // ---------- общие блоки ----------
  function top(withBack) {
    const net = netNow();
    return h("div", { class: "top" },
      withBack && stack.length ? h("button", { class: "back", onclick: back }, icon("back"), "НАЗАД")
        : h("div", { class: "brand" }, h("div", { class: "logo" }, svg(I.eye, 'style="width:18px;height:18px;color:#e8edf3"')),
          h("div", null, h("b", null, "OMNIFIND"), h("small", null, "НАВИГАЦИЯ · ГАРАНТ", clockEl()))),
      net ? h("div", { class: "pill" }, h("i", { class: "dot" }), netText(h("span"), "СЕТЬ · {n}")) : h("div", { class: "pill" }, h("i", { class: "dot amber" }), "OF·NAV·07"));
  }
  function clockEl() {
    const el = h("span", { class: "clock" });
    const upd = () => { el.textContent = new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }); };
    upd(); const t = setInterval(() => { if (!el.isConnected) clearInterval(t); else upd(); }, 15000);
    return el;
  }
  function cardBlock(u, opts = {}) { return OFCard.block(u, { photo: tgUser().photo_url, ...opts }); }
  // пустые экраны: петля маяка из Blender — та же, что в загрузке «сигнал» в чате
  function beaconLoop() {
    return h("video", { class: "beacon", autoplay: true, muted: true, loop: true, playsinline: true,
      poster: "beacon.jpg?v=15", src: "beacon.mp4?v=15", "data-alt": "beacon.webp?v=15", "aria-hidden": "true" });
  }
  function stageOf(status) {
    const s = String(status || "").toLowerCase();
    if (s.includes("спор")) return 3;
    if (s.includes("заверш") || s.includes("готов")) return 5;
    if (s.includes("выполн") || s.includes("отправ") || s.includes("получ")) return 4;
    if (s.includes("оплач") || s.includes("гарант")) return 3;
    if (s.includes("счёт") || s.includes("счет")) return 2;
    return 1;
  }
  function track5(n) {
    const w = h("div", { class: "track5" });
    for (let i = 1; i <= 5; i++) { w.append(h("i", { class: i < n ? "on" : i === n ? "cur" : "" })); if (i < 5) w.append(h("s", { class: i < n ? "on" : "" })); }
    return w;
  }
  function steps(n, total) { return h("div", { class: "steps" }, Array.from({ length: total }, (_, i) => h("i", { class: i < n ? "on" : "" }))); }

  async function ticket(lines, tones = [], opts = {}) {
    const sheet = document.getElementById("sheet"); sheet.hidden = false; sheet.innerHTML = "";
    // те же часы из точек, что рисует бот в чате, пока ищет: кадры Blender → знаки Брайля
    const glyph = h("pre", { class: "glyph", "aria-hidden": "true" });
    const fill = h("i"), pct = h("b", null, "0%");
    const board = h("div");
    const box = h("div", { class: "ticket panel hud" },
      h("div", { class: "boot-top" }, h("span", null, "OMNIFIND // ТИКЕТ"), h("span", null, new Date().toLocaleTimeString("ru-RU"))),
      glyph, h("div", { class: "gbar" }, h("div", { class: "rail" }, fill), pct), board, h("div", { class: "mono" }, "ПЕРЕДАЧА ЧЕРЕЗ TELEGRAM · ЗАЩИЩЕНО"));
    sheet.append(box);
    let clock = null;
    try { await document.fonts.load("800 40px Unbounded"); } catch (e) { }
    try { clock = await new OFLive.GlyphClock(glyph, { cols: 22, caption: opts.caption || "СИГНАЛ" }).load(); clock.start(90); } catch (e) { glyph.remove(); }
    const fb = new FlapBoard(board, [], { lines: lines.length, width: 18, size: "mid" });
    for (let i = 0; i < lines.length; i++) {
      const k = (i + 1) / lines.length;
      fill.style.width = k * 100 + "%"; pct.textContent = Math.round(k * 100) + "%"; if (clock) clock.progress = k * 0.999;
      await fb.set(i, lines[i], tones[i]); haptic("soft");
    }
    if (clock) clock.progress = 1;
    await sleep(650);
    if (clock) clock.stop();
  }

  // ---------- загрузка ----------
  async function boot() {
    const bootEl = document.getElementById("boot");
    const clock = document.getElementById("boot-clock");
    const tick = setInterval(() => { clock.textContent = new Date().toLocaleTimeString("ru-RU"); }, 500);
    clock.textContent = new Date().toLocaleTimeString("ru-RU");
    const short = VIEW === "pay";
    const board = new FlapBoard(document.getElementById("boot-board"), [], { lines: 2, width: 16, size: "mid" });
    let eye = null;
    try {
      await document.fonts.load("700 20px JB");
      eye = new AsciiEye(document.getElementById("boot-eye"), { base: "assets/" });
      await eye.load(); eye.follow(window); eye.start();
    } catch (e) { eye = null; }
    const fill = document.getElementById("boot-fill"), step = document.getElementById("boot-step");
    const seq = short
      ? [["СВЯЗЬ С МАЯКОМ", 30], ["ОКНО ОПЛАТЫ", 75], ["ГАРАНТ АКТИВЕН", 100]]
      : [["СВЯЗЬ С МАЯКОМ", 22], ["ПОДПИСЬ TELEGRAM", 48], ["ПРОФИЛЬ", 74], ["ДОСТУП РАЗРЕШЁН", 100]];
    board.set(0, "OMNIFIND");
    for (const [label, pct] of seq) {
      step.textContent = label; fill.style.width = pct + "%";
      const last = pct === 100;
      if (eye && last) eye.locked = true;
      await board.set(1, label.length > 16 ? label.slice(0, 16) : label, last ? "green" : null);
      await sleep(short ? 120 : 220);
    }
    await sleep(short ? 150 : 380);
    bootEl.classList.add("gone");
    clearInterval(tick);
    setTimeout(() => { if (eye) eye.stop(); board.stop(); }, 600);
  }

  // ---------- данные пользователя ----------
  const U = (DATA && DATA.u) || {
    nm: [tgUser().first_name, tgUser().last_name].filter(Boolean).join(" ") || "Участник", p: "", s: "Участник",
    t: "graphite", r: 0, d: 0, rt: null, since: new Date().toLocaleDateString("ru-RU"), ok: 0, reg: 0, adm: 0,
    th: Object.entries(META.themes).filter(([, t]) => !t.unlock).map(([k]) => k),
  };

  // ---------- виды ----------
  const VIEWS = {};
  const reg = { step: 0, accept: !!U.ok, theme: U.t || "graphite" };

  VIEWS.register = () => {
    if (U.ok && U.reg && reg.step === 0) return VIEWS.login();          // уже зарегистрирован — просто войти
    const v = h("div");
    v.append(top(false));
    if (reg.step === 0) {
      const video = h("video", { autoplay: true, muted: true, loop: true, playsinline: true, poster: "intro.jpg?v=15", src: "intro.mp4?v=15", "data-alt": "intro.webp?v=15" });
      video.muted = true;
      v.append(
        h("div", { class: "hero" }, video, h("div", { class: "shade" }),
          h("div", { class: "cap" }, h("div", { class: "mono amber" }, "ВХОД · РЕГИСТРАЦИЯ"))),
        h("div", { class: "spacer" }),
        h("h1", null, "Здесь можно заказать и купить всё."),
        h("p", { class: "lead" }, "Опишите, что нужно, и назовите бюджет — сигнал уйдёт в сеть исполнителей OMNIFIND. Деньги под защитой гаранта, пока вы не получите своё."),
        h("div", { class: "stat-row" },
          h("div", { class: "stat" }, netNow() ? netText(h("b"), "{n}") : h("b", null, "—"), h("span", null, "исполнителей в сети")),
          h("div", { class: "stat" }, h("b", null, "0 ₽"), h("span", null, "комиссия для вас")),
          h("div", { class: "stat" }, h("b", null, "100%"), h("span", null, "под гарантом"))),
        h("div", { class: "actions" }, h("button", { class: "btn primary", onclick: () => { reg.step = 1; render("register", null, false); } }, "Начать регистрацию", icon("arrow")),
          h("div", { class: "pair" }, h("button", { class: "btn ghost", onclick: () => go("rules") }, "Правила"),
            h("button", { class: "btn ghost", onclick: () => { reg.step = 0; render("login", null, false); } }, "Уже есть ID — войти"))));
    } else if (reg.step === 1) {
      const check = h("button", { class: "check" + (reg.accept ? " on" : "") }, h("span", { class: "box" }), "Принимаю правила OMNIFIND");
      const next = h("button", { class: "btn primary", disabled: !reg.accept, onclick: () => { reg.step = 2; render("register", null, false); } }, "Дальше", icon("arrow"));
      check.onclick = () => { reg.accept = !reg.accept; check.classList.toggle("on", reg.accept); next.disabled = !reg.accept; haptic("light"); };
      const item = (ic, b, s) => h("div", { class: "rule-item" }, h("div", { class: "ic" }, icon(ic)), h("div", null, h("b", null, b), h("span", null, s)));
      v.append(steps(1, 2), h("div", { class: "mono amber" }, "ШАГ 1 / 2 · ПРАВИЛА"), h("div", { class: "spacer" }),
        h("h1", null, "Четыре правила"), h("div", { class: "spacer" }),
        h("div", { class: "rules" },
          item("shield", "Гарант", "Деньги ждут в гаранте, пока вы не получите заказ. Спор — решает арбитр OMNIFIND."),
          item("mask", "Приватность", "Исполнитель видит только ваше имя — фамилия, фото и @username скрыты."),
          item("chat", "Всё в чате сделки", "Договорённости и оплата — внутри OMNIFIND. Так работает защита."),
          item("ban", "Без запрещённого", "Заявки проверяются. За нарушения доступ ограничивается.")),
        h("div", { class: "field" }, check), h("div", { class: "actions" }, next));
    } else {
      const cb = OFCard.block(U, { theme: reg.theme, photo: tgUser().photo_url, idText: U.p ? null : "OF ··· ···" });
      const wrap = cb.el;
      const draw = () => { cb.front(); return cb.draw({ theme: reg.theme }); };
      const grid = h("div", { class: "themes" });
      for (const [code, t] of Object.entries(META.themes)) {
        const open = (U.th || []).includes(code);
        const el = themeTile(code, t, code === reg.theme, open);
        el.onclick = () => {
          if (!open) { haptic("warning"); toast(`«${t.title}» · ${t.rarity} — откроется после ${t.unlock} ${plural(t.unlock, "сделки", "сделок", "сделок")}`, "err"); return; }
          reg.theme = code; grid.querySelectorAll(".theme").forEach(x => x.classList.remove("on")); el.classList.add("on"); draw(); haptic("select");
        };
        grid.append(el);
      }
      v.append(steps(2, 2), h("div", { class: "mono amber" }, "ШАГ 2 / 2 · ID-КАРТА"), h("div", { class: "spacer" }),
        h("h1", null, "Ваша ID-карта"), h("div", { class: "spacer" }), wrap, grid,
        h("div", { class: "actions" }, h("button", { class: "btn green", onclick: () => send({ a: "reg", theme: reg.theme, accept: 1 },
          ["ПРОВЕРКА ДОСТУПА", OFCard.displayName(U.nm).toUpperCase().slice(0, 18), "ВЫДАЧА ID", "ДОСТУП РАЗРЕШЁН"], [null, "ink", null, "green"]) }, "Получить ID", icon("arrow"))));
    }
    return v;
  };

  VIEWS.home = () => {
    if (!U.reg) return VIEWS.register();
    const v = h("div");
    const deals = (DATA && DATA.dl) || [], reqs = (DATA && DATA.q) || [];
    const unread = deals.reduce((s, d) => s + (d[5] || 0), 0);
    const hr = new Date().getHours();
    const greet = hr < 5 ? "Доброй ночи" : hr < 12 ? "Доброе утро" : hr < 18 ? "Добрый день" : hr < 23 ? "Добрый вечер" : "Доброй ночи";
    const card = cardBlock(U);
    const tickItems = [h("span", null, h("i", null, "●"), " ГАРАНТ АКТИВЕН"), h("span", null, "ОПЛАТА ", h("b", null, "₽ · USDT · TON · BTC")),
      h("span", null, "КОНТАКТЫ СКРЫТЫ"), netNow() ? h("span", null, netText(h("span"), "СЕТЬ {n}")) : null, h("span", null, "ВЫ ВЫБИРАЕТЕ ЛУЧШЕЕ ПРЕДЛОЖЕНИЕ")].filter(Boolean);
    const track = h("div", { class: "track" }, tickItems, tickItems.map((x) => x.cloneNode(true)));
    const ico = (n) => h("div", { class: "ico" }, icon(n));
    const tbg = (n) => h("i", { class: "tile-bg", style: `background-image:url(hero/${n}.jpg?v=15)` });
    const feed = OFLive.term((i) => {
      const n = netNow(), q = reqs[i % Math.max(1, reqs.length)], d = deals[i % Math.max(1, deals.length)];
      const lines = [n ? `сеть: ${fmtNet(n)} узлов на связи` : "сеть OMNIFIND: связь установлена", "гарант: активен · деньги под защитой",
        q ? `сигнал ${q[0]}: ${q[2] ? q[2] + " предл." : "в эфире"}` : "сигналов в эфире: 0 · нажмите «Найти»",
        d ? `сделка ${d[1]}: ${clean(d[2]).toLowerCase()}` : "канал сделок: тишина", "контакты: скрыты · шифрование: вкл",
        `время на маяке: ${new Date().toLocaleTimeString("ru-RU")}`];
      return lines[i % lines.length];
    }, { max: 3, every: 2600 });
    v.append(top(false), OFLive.hero("home", { video: true, code: "OF·NAV·07", tag: "МАЯК · 360°" }), feed,
      h("div", { class: "hello" }, h("div", null, h("div", { class: "mono" }, greet.toUpperCase()), h("h1", { style: "margin:6px 0 12px" }, OFCard.displayName(U.nm))),
        h("div", { class: "when" }, U.p ? OFCard.pidDisplay(U.p) : "", h("br"), U.since ? "С " + U.since : "")),
      card.el,
      h("div", { class: "ticker" }, track),
      h("div", { class: "tiles" },
        h("button", { class: "tile primary", onclick: () => go("request") }, tbg("request"), h("i", { class: "radar" }), ico("beam"), h("b", null, "Найти"), h("span", null, "новая заявка · сигнал в сеть")),
        h("button", { class: "tile", onclick: () => go("requests") }, tbg("requests"), ico("list"), h("b", null, "Заявки"), h("span", null, reqs.length ? `${reqs.length} в эфире` : "пока нет"),
          reqs.length ? h("span", { class: "big", "data-count": reqs.length }, "0") : null),
        h("button", { class: "tile", onclick: () => go("deals") }, tbg("deals"), ico("chat"), h("b", null, "Сделки"), h("span", null, `${deals.length} ${plural(deals.length, "активная", "активные", "активных")}`),
          unread ? h("span", { class: "badge" }, unread) : deals.length ? h("span", { class: "big", "data-count": deals.length }, "0") : null),
        h("button", { class: "tile", onclick: () => go("profile") }, tbg("profile"), ico("palette"), h("b", null, "Профиль"), h("span", null, "карта, стиль, коллекция")),
        h("button", { class: "tile", onclick: () => go("help") }, tbg("help"), ico("help"), h("b", null, "Помощь"), h("span", null, "как всё устроено · поддержка")),
        h("button", { class: "tile", onclick: () => go("rules") }, tbg("rules"), ico("shield"), h("b", null, "Правила"), h("span", null, "гарант, приватность, споры")),
        U.adm ? h("button", { class: "tile wide", onclick: () => go("network") }, h("div", { class: "ava", style: "width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:rgba(255,255,255,.06);color:var(--ink)" }, icon("net")),
          h("div", { style: "flex:1" }, h("b", null, "Сеть исполнителей"), DATA && (DATA.nb || DATA.net) ? netText(h("span"), `${fmtNet(DATA.nb || DATA.net)} реально · клиенты видят {n}`) : h("span", null, "скрыта от клиентов")), icon("arrow")) : null));
    if (deals.length) v.append(h("div", { class: "section" }, h("div", { class: "section-head" }, h("span", { class: "mono" }, "АКТИВНЫЕ СДЕЛКИ"), h("span", { class: "mono amber" }, deals.length)), dealList(deals.slice(0, 3))));
    if (reqs.length) v.append(h("div", { class: "section" }, h("div", { class: "section-head" }, h("span", { class: "mono" }, "ЗАЯВКИ В ЭФИРЕ"), h("span", { class: "mono amber" }, reqs.length)), reqList(reqs.slice(0, 3))));
    v.append(howItWorks(), foot());
    return v;
  };

  function dealList(deals) {
    if (!deals.length) return h("div", { class: "empty" }, beaconLoop(), h("div", null, "Активных сделок нет — они появятся, когда вы выберете исполнителя."));
    return h("div", { class: "list" }, deals.map(([id, code, status, cp, role, unread, inv]) =>
      h("button", { class: "row", onclick: () => send({ a: "deal", id }, ["ЧАТ СДЕЛКИ", code, "СОЕДИНЕНИЕ"], [null, "ink", "green"]) },
        ava(cp), h("div", { class: "body" },
          h("div", { class: "title" }, h("span", null, cp), unread ? h("span", { class: "badge" }, unread) : h("span", { class: "chip amber" }, clean(status))),
          h("div", { class: "sub" }, `${code} · ${role === "b" ? "вы покупатель" : "вы исполнитель"}${inv ? " · счёт " + money(inv) : ""}`),
          track5(stageOf(status))))));
  }
  function reqList(reqs) {
    if (!reqs.length) return h("div", { class: "empty" }, beaconLoop(), h("div", null, "Заявок пока нет. Нажмите «Найти» — сигнал уйдёт в сеть."));
    return h("div", { class: "list" }, reqs.map(([code, status, offers, budget, cat, desc, id]) =>
      h(id ? "button" : "div", { class: "row", onclick: id ? () => send({ a: "page", to: "req", id }, ["ЗАЯВКА", code, offers ? `${offers} ПРЕДЛОЖ.` : "В ЭФИРЕ", "ОТКРЫВАЮ"], [null, "ink", "cyan", "green"]) : null },
        h("div", { class: "ava", style: "background:rgba(232,237,243,0.06);color:var(--amber)" }, icon("beam")),
        h("div", { class: "body" },
          h("div", { class: "title" }, h("span", null, desc || cat || code), h("span", { class: "chip " + (offers ? "green" : "cyan") }, offers ? `${offers} предл.` : clean(status))),
          h("div", { class: "sub" }, offers ? "" : h("span", { class: "live-dot" }), `${code} · до ${money(budget)}${cat ? " · " + clean(cat) : ""}`)))));
  }
  function howItWorks() {
    const s = (n, b, t, on) => h("div", { class: "tl" + (on ? " on" : "") }, h("i", null, n), h("div", null, h("b", null, b), h("div", { class: "muted", style: "font-size:12.5px" }, t)));
    return h("div", { class: "section" }, h("div", { class: "section-head" }, h("span", { class: "mono" }, "КАК РАБОТАЕТ ГАРАНТ")),
      h("div", { class: "panel hud" }, h("div", { class: "timeline" },
        s("1", "Заявка", "Описание и бюджет — сигнал уходит в сеть исполнителей.", true),
        s("2", "Чат сделки", "Переписка через OMNIFIND, контакты скрыты. Исполнитель выставляет счёт.", true),
        s("3", "Оплата в гарант", "Карта, СБП или крипта. Деньги замораживаются.", true),
        s("4", "Получение", "Подтверждаете — исполнитель получает выплату.", false))));
  }
  const hhmm = (ts) => ts ? new Date(ts * 1000).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) : "—";
  function foot() {
    const old = Math.min(...[STALE.q, STALE.dl].filter(Boolean));
    return h("div", { class: "foot mono dim" }, `ДАННЫЕ НА ${hhmm(DATA && DATA.ts)}${isFinite(old) ? " · СПИСКИ НА " + hhmm(old) : ""} · OMNIFIND v7`);
  }

  VIEWS.deals = () => h("div", null, top(true),
    OFLive.hero("deals", { video: true, code: "OF·DEAL", tag: "КАНАЛ ЗАЩИЩЁН", kicker: "СДЕЛКИ", title: "Чаты сделок" }),
    dealList((DATA && DATA.dl) || []),
    h("div", { class: "actions" }, h("button", { class: "btn ghost", onclick: () => send({ a: "page", to: "deals" }) }, "Все сделки и архив в боте")));

  VIEWS.requests = () => h("div", null, top(true),
    OFLive.hero("requests", { video: true, code: "OF·SIG", tag: "СИГНАЛЫ В ЭФИРЕ", kicker: "ЗАЯВКИ", title: "Ваши заявки" }),
    reqList((DATA && DATA.q) || []),
    h("div", { class: "actions" }, h("button", { class: "btn primary", onclick: () => go("request") }, "Новая заявка", icon("beam")),
      h("button", { class: "btn ghost", onclick: () => send({ a: "page", to: "my" }) }, "Предложения и детали в боте")));

  VIEWS.request = () => {
    const f = { desc: "", cat: "any", urg: "week", budget: "", dlv: "" };
    // строгий стиль: подписи без эмодзи (в боте они остаются на кнопках)
    const cats = ((DATA && DATA.cat) || [["any", "Не важно — всем"]]).map(([k, t]) => [k, clean(t)]);
    const urgs = ((DATA && DATA.urg) || [["now", "Срочно"], ["week", "За неделю"], ["calm", "Не горит"]]).map(([k, t]) => [k, clean(t)]);
    const bmin = (DATA && DATA.bmin) || 100, bmax = (DATA && DATA.bmax) || 10000000;
    const desc = h("textarea", { class: "textarea", maxlength: 1500, placeholder: "Что нужно найти? Модель, размер, цвет, город, сроки — чем подробнее, тем точнее предложения." });
    const ringFg = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    const ringSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    ringSvg.setAttribute("viewBox", "0 0 18 18"); ringSvg.setAttribute("class", "counter-ring");
    const ringBg = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    for (const c of [ringBg, ringFg]) { c.setAttribute("cx", 9); c.setAttribute("cy", 9); c.setAttribute("r", 7); }
    ringBg.setAttribute("class", "bg"); ringFg.setAttribute("class", "fg"); ringFg.setAttribute("stroke-dasharray", 44); ringFg.setAttribute("stroke-dashoffset", 44);
    ringSvg.append(ringBg, ringFg);
    const counterText = h("span", null, "0 / 1500");
    const counter = h("span", { class: "mono" }, counterText, ringSvg);
    const amount = h("input", { inputmode: "numeric", placeholder: "15 000" });
    // ползунок бюджета: логарифмическая шкала, щелчок вибрации на каждом «круглом» шаге
    const range = { value: 420, el: null, set: null };
    (() => {
      const fill = h("div", { class: "fill" }), knob = h("div", { class: "knob" });
      const ticks = h("div", { class: "ticks" }, Array.from({ length: 11 }, () => h("i")));
      // пока бюджет не выбран, ползунок приглушён — как и подсказка «15 000» в поле: это пример, а не выбранная сумма
      const el = h("div", { class: "range idle" }, h("div", { class: "rail" }, fill), ticks, knob);
      let lastStep = -1;
      const draw = () => { const k = range.value / 1000; fill.style.width = k * 100 + "%"; knob.style.left = k * 100 + "%"; };
      range.set = (v, user) => {
        range.value = Math.max(0, Math.min(1000, v)); draw();
        el.classList.toggle("idle", !user && !String(amount.value).trim());
        const st = Math.round(range.value / 50);
        if (user && st !== lastStep) { lastStep = st; haptic("select"); }
        if (user) { const b = toBudget(range.value); amount.value = b.toLocaleString("ru-RU").replace(/ /g, " "); valid(); }
      };
      const pick = (e) => { const r = el.getBoundingClientRect(); range.set(((e.clientX - r.left) / r.width) * 1000, true); };
      el.addEventListener("pointerdown", (e) => { try { el.setPointerCapture(e.pointerId); } catch (err) { } el.classList.add("active"); pick(e); });
      el.addEventListener("pointermove", (e) => { if (el.classList.contains("active")) pick(e); });
      const up = () => { el.classList.remove("active"); haptic("light"); };
      el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
      range.el = el; setTimeout(draw, 0);
    })();
    const toBudget = (p) => Math.round(Math.exp(Math.log(bmin) + (Math.log(Math.min(bmax, 3000000)) - Math.log(bmin)) * p / 1000) / 100) * 100 || bmin;
    const fromBudget = (b) => Math.round((Math.log(Math.max(bmin, b)) - Math.log(bmin)) / (Math.log(Math.min(bmax, 3000000)) - Math.log(bmin)) * 1000);
    const submit = h("button", { class: "btn primary" }, "Отправить сигнал", icon("beam"));
    const valid = () => {
      const b = parseInt(String(amount.value).replace(/\D/g, ""), 10) || 0;
      f.budget = b; f.desc = desc.value.trim();
      submit.disabled = !(f.desc.length >= 10 && b >= bmin && b <= bmax);
    };
    desc.addEventListener("input", () => {
      counterText.textContent = `${desc.value.length} / 1500`;
      ringFg.setAttribute("stroke-dashoffset", 44 * (1 - Math.min(1, desc.value.length / 1500)));
      ringFg.style.stroke = desc.value.trim().length >= 10 ? "var(--green)" : "var(--amber)";
      desc.style.minHeight = Math.min(260, 120 + Math.floor(desc.value.length / 60) * 22) + "px"; valid();
    });
    amount.addEventListener("input", () => {
      const b = parseInt(amount.value.replace(/\D/g, ""), 10) || 0;
      amount.value = b ? b.toLocaleString("ru-RU").replace(/ /g, " ") : ""; range.set(fromBudget(b)); valid();
    });
    const choice = (list, key, wrapClass) => {
      const wrap = h("div", { class: wrapClass });
      const pill = wrapClass === "seg" ? h("i", { class: "pill-bg" }) : null;
      if (pill) wrap.append(pill);
      const movePill = (b) => { if (pill && b) { pill.style.left = b.offsetLeft + "px"; pill.style.width = b.offsetWidth + "px"; } };
      list.forEach(([code, title]) => {
        const b = h("button", { class: wrapClass === "seg" ? (f[key] === code ? "on" : "") : "choice" + (f[key] === code ? " on" : ""), "data-no-haptic": "1" }, title);
        b.onclick = () => { f[key] = code; wrap.querySelectorAll("button").forEach(x => x.classList.remove("on")); b.classList.add("on"); movePill(b); haptic("select"); };
        wrap.append(b);
      });
      if (pill) setTimeout(() => movePill(wrap.querySelector("button.on")), 30);
      return wrap;
    };
    const quick = h("div", { class: "chips", style: "margin-top:12px" }, [1000, 5000, 15000, 50000, 150000].filter(x => x >= bmin && x <= bmax).map(x =>
      h("button", { class: "choice", "data-no-haptic": "1", onclick: () => { amount.value = x.toLocaleString("ru-RU").replace(/ /g, " "); range.set(fromBudget(x)); valid(); haptic("select"); } }, money(x))));
    const dlv = h("input", { class: "input", maxlength: 200, placeholder: "Город, доставка или «онлайн» — необязательно" });
    submit.onclick = () => {
      valid(); if (submit.disabled) return;
      f.dlv = dlv.value.trim();
      const net = netNow();
      send({ a: "req", desc: f.desc.slice(0, 1500), cat: f.cat, urg: f.urg, budget: f.budget, dlv: f.dlv },
        ["ТИКЕТ СФОРМИРОВАН", "БЮДЖЕТ " + money(f.budget).replace(" ₽", "₽"), net ? "СЕТЬ " + fmtNet(net) : "СЕТЬ OMNIFIND", "СИГНАЛ В ЭФИРЕ"], [null, "ink", "cyan", "green"]);
    };
    valid();
    return h("div", null, top(true), OFLive.hero("request", { video: true, code: "OF·RADAR", tag: "ОХВАТ 360°", kicker: "НОВАЯ ЗАЯВКА", title: "Что найдём?" }),
      h("p", { class: "lead" }, "Сигнал уйдёт в сеть исполнителей — вы выберете лучшее предложение."),
      h("div", { class: "field" }, h("label", null, h("span", { class: "mono" }, "ОПИСАНИЕ"), counter), desc),
      h("div", { class: "field" }, h("label", null, h("span", { class: "mono" }, "БЮДЖЕТ")), h("div", { class: "money-input" }, amount, h("span", null, "₽")), range.el, quick),
      h("div", { class: "field" }, h("label", null, h("span", { class: "mono" }, "НАПРАВЛЕНИЕ")), choice(cats, "cat", "chips")),
      h("div", { class: "field" }, h("label", null, h("span", { class: "mono" }, "СРОЧНОСТЬ")), choice(urgs, "urg", "seg")),
      h("div", { class: "field" }, h("label", null, h("span", { class: "mono" }, "ГДЕ / КАК ПОЛУЧИТЬ")), dlv),
      h("div", { class: "actions" }, submit, h("div", { class: "mono dim", style: "text-align:center" }, "ФОТО И ФАЙЛЫ МОЖНО ДОБАВИТЬ В БОТЕ")));
  };

  // плитка оформления: фон темы, название, знак редкости, замок с порогом
  function themeTile(code, t, on, open) {
    const done = Math.min(U.d || 0, t.unlock || 0);
    return h("button", { class: "theme" + (on ? " on" : "") + (open ? "" : " locked"), "data-n": t.unlock || null, "data-r": t.unlock || 0,
      "data-no-haptic": "1", style: `background-image:url(cards/${code}.jpg)` },
      t.mark ? h("i", null, t.mark) : null, h("span", null, t.title),
      !open && t.unlock ? h("div", { class: "prog" }, h("b", { style: `width:${(done / t.unlock) * 100}%` })) : null);
  }

  VIEWS.profile = () => {
    let theme = U.t;
    const grid = h("div", { class: "themes" });
    const cb = cardBlock(U, { theme });
    const note = h("div", { class: "peek-note" });
    const apply = h("button", { class: "btn primary", disabled: true, onclick: () => send({ a: "theme", theme }, ["ОФОРМЛЕНИЕ", META.themes[theme].title, "ПРИМЕНЕНО"], [null, "ink", "green"]) }, "Применить оформление");
    const all = Object.entries(META.themes), opened = all.filter(([c]) => (U.th || []).includes(c)).length;
    // ближайший закрытый стиль, до которого ещё есть путь (данные о сделках могли обновиться раньше списка стилей)
    const next = all.filter(([c, t]) => !(U.th || []).includes(c) && (t.unlock || 0) > (U.d || 0)).sort((x, y) => x[1].unlock - y[1].unlock)[0];
    const left = next ? next[1].unlock - (U.d || 0) : 0;
    for (const [code, t] of all) {
      const open = (U.th || []).includes(code);
      const el = themeTile(code, t, code === theme, open);
      el.onclick = () => {
        grid.querySelectorAll(".theme").forEach(x => x.classList.remove("on", "peek"));
        cb.front(); cb.draw({ theme: code });
        const r = cb.el.getBoundingClientRect();                      // карта ушла за экран — подкручиваем к ней
        if (r.bottom < 60 || r.top > innerHeight - 80) cb.el.scrollIntoView({ behavior: "smooth", block: "center" });
        if (!open) {                                   // примерка: карта показывает стиль, применить нельзя
          el.classList.add("peek"); haptic("warning");
          const rest = t.unlock - (U.d || 0);
          note.textContent = `Примерка · ${t.mark ? t.mark + " " : ""}${t.rarity} «${t.title}» — откроется после ${t.unlock} ${plural(t.unlock, "сделки", "сделок", "сделок")} (осталось ${rest}).`;
          note.classList.add("on"); apply.disabled = true; apply.textContent = "Стиль ещё закрыт"; return;
        }
        note.classList.remove("on"); apply.textContent = "Применить оформление";
        theme = code; el.classList.add("on"); apply.disabled = theme === U.t; haptic("select");
      };
      grid.append(el);
    }
    const stat = (n, label, dec = 0, pre = "") => h("div", { class: "stat" },
      h("b", null, pre, n == null ? "—" : h("span", { "data-count": n, "data-dec": dec }, "0")), h("span", null, label));
    return h("div", null, top(true), h("div", { class: "mono amber" }, "ПРОФИЛЬ"), h("h1", { style: "margin:6px 0 14px" }, OFCard.displayName(U.nm)),
      cb.el,
      h("div", { class: "stat-row" }, stat(U.r || 0, "заявок"), stat(U.d || 0, "сделок"), stat(U.rt, "рейтинг", 1, U.rt != null ? "★ " : "")),
      h("div", { class: "section" }, h("div", { class: "section-head" }, h("span", { class: "mono" }, "КОЛЛЕКЦИЯ СТИЛЕЙ"), h("span", { class: "mono amber" }, `${opened} / ${all.length}`)),
        h("div", { class: "collection" }, h("div", { class: "bar" }, h("b", { style: `width:${opened / all.length * 100}%` })),
          h("span", { class: "mono" }, next ? `${next[1].mark || ""} ЧЕРЕЗ ${left} ${plural(left, "СДЕЛКУ", "СДЕЛКИ", "СДЕЛОК")}` : "ВСЁ ОТКРЫТО")),
        grid, note, h("div", { class: "actions" }, apply)),
      h("div", { class: "section" }, h("div", { class: "list" },
        h("button", { class: "row", onclick: () => send({ a: "page", to: "profile" }) }, h("div", { class: "ava", style: "background:var(--panel2)" }, icon("user")), h("div", { class: "body" }, h("div", { class: "title" }, "Профиль в боте"), h("div", { class: "sub" }, "анимация карты, фон чата, кабинет исполнителя"))),
        h("button", { class: "row", onclick: () => send({ a: "page", to: "support" }) }, h("div", { class: "ava", style: "background:var(--panel2)" }, icon("help")), h("div", { class: "body" }, h("div", { class: "title" }, "Поддержка"), h("div", { class: "sub" }, "вопрос администратору OMNIFIND"))),
        h("button", { class: "row danger", onclick: logout }, h("div", { class: "ava", style: "background:rgba(229,72,77,.1);color:var(--red)" }, icon("back")), h("div", { class: "body" }, h("div", { class: "title" }, "Выйти из OMNIFIND"), h("div", { class: "sub" }, "до следующего входа останутся только «Войти», «Регистрация» и «Правила»"))))),
      foot());
  };

  function logout() {
    const go = () => send({ a: "logout" }, ["ВЫХОД", OFCard.displayName(U.nm).toUpperCase().slice(0, 18), "СЕССИЯ ЗАКРЫТА"], [null, "ink", "amber"]);
    haptic("warning");
    try { tg.showConfirm("Выйти из OMNIFIND? Заявки и сделки сохранятся — войти можно в любой момент.", (ok) => { if (ok) go(); }); }
    catch (e) { if (confirm("Выйти из OMNIFIND?")) go(); }
  }

  // ---------- вход: удержание — скан глаза ----------
  VIEWS.login = () => {
    const v = h("div", { class: "login" });
    v.append(top(false));
    if (!U.ok) {
      v.append(OFLive.hero("rules", { code: "OF·GATE", tag: "ДОСТУП ЗАКРЫТ", kicker: "ВХОД", title: "Сначала регистрация" }),
        h("p", { class: "lead" }, "ID ещё не выдан. Регистрация — два шага: правила и ваша ID-карта. Меньше минуты."),
        h("div", { class: "actions" }, h("button", { class: "btn primary", onclick: () => { reg.step = 0; U.reg = 0; render("register", null, false); } }, "Регистрация", icon("arrow")),
          h("button", { class: "btn ghost", onclick: () => go("rules") }, "Правила")));
      return v;
    }
    const video = h("video", { class: "login-bg", autoplay: true, muted: true, loop: true, playsinline: true, poster: "intro.jpg?v=15", src: "intro.mp4?v=15", "data-alt": "intro.webp?v=15" });
    video.muted = true;
    const eyeCanvas = h("canvas", { class: "eye", style: "width:min(64vw,260px)" });
    const C = 2 * Math.PI * 46;
    const ring = h("span", { html: `<svg viewBox="0 0 100 100" class="hold-ring"><circle class="bg" cx="50" cy="50" r="46"/><circle class="fg" cx="50" cy="50" r="46" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg>` }).firstChild;
    const fg = ring.querySelector(".fg");
    const status = h("div", { class: "mono kicker" }, "УДЕРЖИВАЙТЕ — СКАН ЛИЧНОСТИ");
    const btn = h("button", { class: "hold", "data-no-haptic": "1" }, ring, h("span", { class: "hold-in" }, svg(I.eye, 'style="width:30px;height:30px"'), h("b", null, "ВОЙТИ")));
    let eye = null, t0 = 0, raf = 0, done = false, lastStep = -1;
    const HOLD = 1150;
    const reset = () => { cancelAnimationFrame(raf); if (done) return; fg.setAttribute("stroke-dashoffset", C); btn.classList.remove("on"); status.textContent = "УДЕРЖИВАЙТЕ — СКАН ЛИЧНОСТИ"; status.className = "mono kicker"; if (eye) eye.locked = false; };
    const step = (now) => {
      const k = Math.min(1, (now - t0) / HOLD);
      fg.setAttribute("stroke-dashoffset", C * (1 - k));
      const st = Math.floor(k * 10); if (st !== lastStep) { lastStep = st; haptic(st % 3 ? "select" : "light"); }
      status.textContent = k < 0.35 ? "СКАН СЕТЧАТКИ…" : k < 0.7 ? "СВЕРКА С ID " + (U.p ? OFCard.pidDisplay(U.p) : "") : "ПОДПИСЬ TELEGRAM…";
      if (k < 1) { raf = requestAnimationFrame(step); return; }
      done = true; btn.classList.add("ok"); status.textContent = "ДОСТУП РАЗРЕШЁН"; status.className = "mono kicker green";
      if (eye) eye.locked = true;
      haptic("success");
      setTimeout(() => send({ a: "login" }, ["СКАН ЗАВЕРШЁН", OFCard.displayName(U.nm).toUpperCase().slice(0, 18), U.p ? "ID " + U.p : "ID ПОДТВЕРЖДЁН", "ДОСТУП РАЗРЕШЁН"], [null, "ink", "cyan", "green"])
        .then((ok) => { if (!ok) { done = false; btn.classList.remove("ok"); reset(); } }), 380);
    };
    btn.addEventListener("pointerdown", (e) => { if (done) return; e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch (err) { } btn.classList.add("on"); t0 = performance.now(); lastStep = -1; raf = requestAnimationFrame(step); });
    btn.addEventListener("pointerup", reset); btn.addEventListener("pointercancel", reset); btn.addEventListener("contextmenu", (e) => e.preventDefault());
    setTimeout(async () => { try { eye = new AsciiEye(eyeCanvas, { base: "assets/" }); await eye.load(); eye.follow(window); eye.start(); } catch (e) { eye = null; } }, 40);
    v.append(h("div", { class: "login-stage" }, video, h("div", { class: "shade" }), eyeCanvas),
      h("div", { class: "mono amber kicker", style: "text-align:center;margin-top:4px" }, "OMNIFIND · ВХОД"),
      h("h1", { style: "text-align:center;margin:8px 0 2px" }, OFCard.displayName(U.nm)),
      h("div", { class: "mono", style: "text-align:center" }, U.p ? OFCard.pidDisplay(U.p) : "ID ВЫДАН"),
      h("div", { class: "hold-wrap" }, btn, status),
      h("div", { class: "pair" }, h("button", { class: "btn ghost", onclick: () => go("rules") }, "Правила"), h("button", { class: "btn ghost", onclick: () => go("help") }, "Как это работает")));
    return v;
  };

  // ---------- правила: тот же текст, что в боте (параметры — от администратора) ----------
  VIEWS.rules = () => {
    const rl = (DATA && DATA.rl) || { ar: 72, sm: 3, mh: 24, cf: 0 };
    const full = [
      ["Навигатор и гарант", "OMNIFIND соединяет покупателя с исполнителями и хранит оплату до подтверждения."],
      ["Бюджет заранее", "Предложение и счёт выше вашего бюджета невозможны."],
      ["Честно и законно", "Заявки, похожие на запрещённое, перед публикацией смотрит модератор OMNIFIND."],
      rl.cf ? ["Только через гарант", `Контакты, ссылки, реквизиты и оплата мимо гаранта в чатах блокируются. Телефон для доставки — после оплаты. ${rl.sm} ${plural(rl.sm, "нарушение", "нарушения", "нарушений")} — ограничение на ${rl.mh} ч.`]
        : ["Оплата через гарант", "Прямо в чате сделки: деньги защищены, пока вы не получите своё."],
      ["Время на проверку", `После отметки «выполнено» у покупателя ${rl.ar} ч, чтобы подтвердить получение или открыть спор. Затем оплата переходит исполнителю автоматически.`],
      ["Споры", "Решает арбитр OMNIFIND по переписке сделки — она хранится именно для этого."],
      ["Приватность", "Заказ выполняет OMNIFIND от лица организации. Исполнитель видит только имя покупателя — без аккаунта и @."],
      ["Уважение", "Оскорбления, спам и обман — бессрочная блокировка."],
    ];
    const acc = h("div", { class: "acc" }, full.map(([b, t], i) => {
      const body = h("div", { class: "acc-body" }, t);
      const row = h("button", { class: "acc-row", "data-no-haptic": "1", onclick: () => { const on = row.classList.toggle("on"); haptic("select"); if (on) OFLive.decode(body, { duration: 420 }); } },
        h("i", { class: "acc-n" }, String(i + 1).padStart(2, "0")), h("b", null, b), h("span", { class: "acc-x" }, "+"), body);
      return row;
    }));
    const signed = U.ok && U.reg;
    return h("div", null, top(true),
      OFLive.hero("rules", { code: "OF·LAW", tag: "8 ПУНКТОВ", kicker: "ПРАВИЛА", title: "Правила OMNIFIND" }),
      h("div", { class: "panel hud three" },
        h("div", { class: "mono amber" }, "ГЛАВНОЕ — В ТРЁХ СТРОКАХ"),
        h("div", { class: "line3" }, h("i", null, "01"), "Вы называете бюджет — дороже вам не предложат."),
        h("div", { class: "line3" }, h("i", null, "02"), "Исполнитель скрыт за OMNIFIND, оплата — только через гарант."),
        h("div", { class: "line3" }, h("i", null, "03"), "Деньги уходят исполнителю только после вашего «получил».")),
      h("div", { class: "section" }, h("div", { class: "section-head" }, h("span", { class: "mono" }, "ПОЛНОСТЬЮ"), h("span", { class: "mono amber" }, "НАЖМИТЕ НА ПУНКТ")), acc),
      h("div", { class: "actions" }, signed ? h("button", { class: "btn ghost", onclick: () => stack.length ? back() : render("home", null, false) }, "Понятно")
        : h("button", { class: "btn primary", onclick: () => { reg.accept = true; reg.step = 2; render("register", null, false); } }, "Принимаю — к ID-карте", icon("arrow"))),
      foot());
  };

  // ---------- помощь: как устроено, частые вопросы, поддержка ----------
  VIEWS.help = () => {
    const rl = (DATA && DATA.rl) || { ar: 72 };
    const s = (n, b, t) => h("div", { class: "tl on" }, h("i", null, n), h("div", null, h("b", null, b), h("div", { class: "muted", style: "font-size:12.5px" }, t)));
    const faq = [
      ["Сколько это стоит?", "Для покупателя комиссия 0 ₽. Вы платите ровно сумму счёта — она не может быть выше вашего бюджета."],
      ["Как защищены деньги?", "Оплата уходит в гарант OMNIFIND и ждёт, пока вы не подтвердите получение. Если что-то не так — спор в чате сделки, решает арбитр."],
      ["Кто видит мои данные?", "Исполнитель видит только имя. Фамилия, фото и @username скрыты, переписка идёт через OMNIFIND."],
      ["Чем можно оплатить?", "Картой, по СБП или криптовалютой — прямо в чате сделки, через гарант."],
      ["Когда придут предложения?", "Бот пришлёт каждое предложение сразу, как оно появится, — следить не нужно. Живая карточка заявки покажет, кто принял сигнал."],
      ["Исполнитель пропал — что делать?", `Деньги в гаранте. После отметки «выполнено» у вас ${rl.ar} ч на проверку; если что-то не так — откройте спор в чате сделки.`],
    ];
    const acc = h("div", { class: "acc" }, faq.map(([q, a]) => {
      const body = h("div", { class: "acc-body" }, a);
      const row = h("button", { class: "acc-row", "data-no-haptic": "1", onclick: () => { const on = row.classList.toggle("on"); haptic("select"); if (on) OFLive.decode(body, { duration: 420 }); } },
        h("i", { class: "acc-n" }, "?"), h("b", null, q), h("span", { class: "acc-x" }, "+"), body);
      return row;
    }));
    return h("div", null, top(true),
      OFLive.hero("help", { code: "OF·NAV", tag: "КУРС ПРОЛОЖЕН", kicker: "ПОМОЩЬ", title: "Как это работает" }),
      h("div", { class: "panel hud" }, h("div", { class: "timeline" },
        s("1", "Заявка", "Пишете, что нужно, и бюджет — своими словами."),
        s("2", "Сигнал", "Уходит в магазины и к исполнителям — живая карточка покажет, кто его принял."),
        s("3", "Предложения", "Цена, срок, рейтинг. Можно задать вопрос или предложить свою цену."),
        s("4", "Чат сделки", "Выбираете — бот открывает отдельный чат, контакты скрыты."),
        s("5", "Оплата", "Исполнитель выставляет счёт, вы платите прямо в чате."),
        s("6", "Гарант", "Деньги ждут, пока вы не подтвердите получение."))),
      h("div", { class: "section" }, h("div", { class: "section-head" }, h("span", { class: "mono" }, "ЧАСТЫЕ ВОПРОСЫ")), acc),
      h("div", { class: "actions" },
        h("button", { class: "btn primary", onclick: () => send({ a: "page", to: "support" }, ["ПОДДЕРЖКА", "КАНАЛ ОТКРЫТ"], [null, "green"]) }, "Написать в поддержку", icon("chat")),
        h("div", { class: "pair" }, h("button", { class: "btn ghost", onclick: () => go("rules") }, "Правила"),
          h("button", { class: "btn ghost", onclick: () => send({ a: "page", to: "help" }) }, "Помощь в боте"))),
      foot());
  };

  VIEWS.network = () => {
    let n = (DATA && (DATA.nb || DATA.net)) || 0;
    const board = h("div");
    const fb = new FlapBoard(board, [], { lines: 1, width: 10, size: "big" });
    const input = h("input", { class: "input", inputmode: "numeric", value: n || "", placeholder: "10780" });
    const show = () => { fb.set(0, n ? fmtNet(n) : "СКРЫТА", n ? "green" : null); input.value = n || ""; };
    const step = (d) => h("button", { onclick: () => { n = Math.max(0, Math.min(10000000, n + d)); show(); haptic("light"); } }, (d > 0 ? "+" : "−") + Math.abs(d));
    input.addEventListener("change", () => { n = Math.max(0, Math.min(10000000, parseInt(input.value.replace(/\D/g, ""), 10) || 0)); show(); });
    setTimeout(show, 80);
    return h("div", null, top(true), h("div", { class: "mono amber" }, "ПУЛЬТ · ТОЛЬКО АДМИНИСТРАТОР"), h("h1", { style: "margin:6px 0 4px" }, "Сеть исполнителей"),
      h("p", { class: "lead" }, "Сколько исполнителей сейчас работает в сети. Число видят клиенты: в приветствии, профиле, приложении и карточке заявки."),
      h("div", { class: "panel hud green", style: "margin-top:14px;padding:22px 10px" }, board, h("div", { class: "mono", style: "text-align:center;margin-top:12px" }, "ИСПОЛНИТЕЛЕЙ В СЕТИ")),
      h("div", { class: "stepper" }, step(-1000), step(-100), step(-10), step(-1), step(1), step(10), step(100), step(1000)),
      h("div", { class: "field" }, h("label", null, h("span", { class: "mono" }, "ТОЧНОЕ ЧИСЛО")), input),
      h("div", { class: "actions" },
        h("button", { class: "btn green", onclick: () => send({ a: "net", n }, ["СЕТЬ OMNIFIND", n ? fmtNet(n) : "СКРЫТА", "ОБНОВЛЕНО"], [null, "ink", "green"]) }, "Сохранить"),
        h("button", { class: "btn ghost", onclick: () => { n = 0; show(); haptic("medium"); } }, "Скрыть от клиентов")));
  };

  VIEWS.pay = () => {
    const p = DATA || {};
    const v = h("div");
    const crypto = p.g === "crypto";
    v.append(h("div", { class: "top" },
      h("div", { class: "brand" }, h("div", { class: "logo" }, svg(I.shield, 'style="width:18px;height:18px;color:#a0b6ce"')), h("div", null, h("b", null, "ОПЛАТА"), h("small", null, "ГАРАНТ OMNIFIND"))),
      h("div", { class: "pill" }, h("i", { class: "dot" }), p.c || "—")));
    const amountEl = h("div", { class: "amount" }, "0 ", h("small", null, "₽"));
    v.append(h("div", { class: "mono" }, `${p.mt || ""}${p.dc ? " · СДЕЛКА " + p.dc : ""}`), h("div", { class: "spacer" }), amountEl);
    if (crypto) v.append(h("div", { class: "crypto" }, `${p.ca} ${p.cur}`), h("div", { class: "muted", style: "font-size:13px;margin-top:4px" }, `сеть ${p.nw} · курс 1 ${p.cur} = ${money(Math.round(p.rate || 0))}`));
    if (p.it) v.append(h("div", { class: "preview-line" }, h("div", { class: "mono" }, "ЗА ЧТО"), h("div", { style: "margin-top:4px;font-weight:600" }, p.it)));
    // счётчик суммы
    (async () => { const target = p.a || 0; for (let i = 1; i <= 24; i++) { amountEl.firstChild.textContent = Math.round(target * (1 - Math.pow(1 - i / 24, 3))).toLocaleString("ru-RU").replace(/ /g, " ") + " "; await sleep(28); } })();

    if (p.qr && (crypto || p.m === "sbp")) {
      const c = h("canvas");
      v.append(h("div", { class: "qr-frame" }, h("div", { class: "qr-wrap" }, c, h("div", { class: "beam" }))),
        h("div", { class: "mono", style: "text-align:center" }, crypto ? "СКАНИРУЙТЕ В КОШЕЛЬКЕ" : "СКАНИРУЙТЕ В ПРИЛОЖЕНИИ БАНКА"));
      drawQR(c, p.qr);
    } else if (p.m === "card") {
      v.append(h("div", { class: "panel hud green", style: "margin-top:18px;text-align:center;padding:26px 16px" },
        svg('<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 9.5h19M6 15h4"/>', 'style="width:54px;height:54px;color:#4cc38a"'),
        h("h3", { style: "margin-top:10px" }, "Защищённая форма банка"),
        h("div", { class: "muted", style: "font-size:13px;margin-top:4px" }, "Данные карты вводятся только на стороне банка — OMNIFIND их не видит.")));
    }
    const rows = h("div", { class: "list", style: "margin-top:14px" });
    if (p.addr) rows.append(h("button", { class: "copy", onclick: () => copy(p.addr, crypto ? "Адрес скопирован" : "Ссылка скопирована") }, h("code", null, p.addr), h("span", { class: "mono cyan" }, "КОПИРОВАТЬ")));
    if (crypto) rows.append(h("button", { class: "copy", onclick: () => copy(String(p.ca), "Сумма скопирована") }, h("code", null, `${p.ca} ${p.cur}`), h("span", { class: "mono cyan" }, "СУММА")));
    if (p.memo) rows.append(h("div", { class: "warn" }, h("b", null, "Комментарий (memo) обязателен: "), h("code", null, p.memo)),
      h("button", { class: "copy", onclick: () => copy(p.memo, "Memo скопирован") }, h("code", null, p.memo), h("span", { class: "mono cyan" }, "MEMO")));
    v.append(rows);

    // таймер
    const C = 2 * Math.PI * 27;
    const fg = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    const ring = document.createElementNS("http://www.w3.org/2000/svg", "svg"); ring.setAttribute("viewBox", "0 0 64 64"); ring.setAttribute("class", "ring");
    const bg = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    for (const c of [bg, fg]) { c.setAttribute("cx", 32); c.setAttribute("cy", 32); c.setAttribute("r", 27); }
    bg.setAttribute("class", "bg"); fg.setAttribute("class", "fg"); fg.setAttribute("stroke-dasharray", C); ring.append(bg, fg);
    const tText = h("div", { class: "t" }, "--:--"), tSub = h("div", { class: "mono" }, "ДО КОНЦА ОКНА");
    v.append(h("div", { class: "panel", style: "margin-top:14px" }, h("div", { class: "timer" }, ring, h("div", null, tText, tSub))));
    const total = Math.max(60, (p.x || 0) - (p.cr || 0));
    const tick = () => {
      const left = Math.max(0, (p.x || 0) - Math.floor(Date.now() / 1000));
      tText.textContent = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
      fg.setAttribute("stroke-dashoffset", C * (1 - left / total));
      if (left <= 0) { tSub.textContent = "ОКНО ЗАКРЫТО · СОЗДАЙТЕ НОВЫЙ ПЛАТЁЖ В ЧАТЕ"; tSub.className = "mono red"; fg.style.stroke = "var(--red)"; return; }
      if (left < 120) fg.style.stroke = "var(--amber)";
      setTimeout(tick, 1000);
    };
    tick();

    const s = (n, b, t, on) => h("div", { class: "tl" + (on ? " on" : "") }, h("i", null, n), h("div", null, h("b", null, b), h("div", { class: "muted", style: "font-size:12.5px" }, t)));
    v.append(h("div", { class: "section" }, h("div", { class: "section-head" }, h("span", { class: "mono" }, "ЧТО ДАЛЬШЕ")),
      h("div", { class: "panel hud cyan" }, h("div", { class: "timeline" },
        s("1", crypto ? "Переведите ровно эту сумму" : "Оплатите", crypto ? `Одним платежом, в сети ${p.nw}.` : "Банк покажет получателя и сумму.", true),
        s("2", "Платёж подтвердится", "Бот сообщит сам — «Проверить» в чате ускорит.", false),
        s("3", "Деньги в гаранте", "Исполнитель получит их только после вашего подтверждения.", false)))));
    if (p.test) v.append(h("div", { class: "tape" }, "ТЕСТОВЫЙ РЕЖИМ · ПРОВАЙДЕР НЕ ПОДКЛЮЧЁН · РЕКВИЗИТЫ НЕ НАСТОЯЩИЕ"));
    v.append(h("div", { class: "actions" }, h("button", { class: "btn primary", onclick: () => { haptic("light"); try { tg.close(); } catch (e) { history.back(); } } }, "Вернуться в чат")),
      h("div", { class: "foot mono dim" }, "OMNIFIND НЕ ХРАНИТ ДАННЫЕ КАРТ"));
    return v;
  };

  function drawQR(canvas, qr) {
    const [n, b64] = qr;
    let s = b64.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "=";
    const bin = atob(s);
    const cell = 8; canvas.width = canvas.height = n * cell;
    const ctx = canvas.getContext("2d"); ctx.fillStyle = "#f8f9fb"; ctx.fillRect(0, 0, n * cell, n * cell); ctx.fillStyle = "#0b0e14";
    let k = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, k++) {
      if ((bin.charCodeAt(k >> 3) >> (7 - (k & 7))) & 1) ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }

  VIEWS.error = () => h("div", null, top(false), h("div", { class: "panel hud", style: "margin-top:20px" },
    h("h2", null, "Откройте из бота"), h("p", { class: "lead" }, "Это приложение OMNIFIND открывается кнопкой «🪟 Приложение» в чате с ботом.")));

  // ---------- старт ----------
  (async function main() {
    try { if (window.OFLive && !OFLive.reduce) OFLive.Space(document.getElementById("space")); } catch (e) { }
    await initTelegram();
    const ready = boot();
    await ready;
    const first = VIEW === "pay" ? (DATA ? "pay" : "error") : (VIEWS[VIEW] ? VIEW : "home");
    render(first, null, false);
  })();
  window.addEventListener("resize", () => { });
})();

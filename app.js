/* OMNIFIND Mini App — статичное приложение без сервера.
   Данные приходят в ссылке (?v=вид&z=сжатый JSON), ответ уходит боту через Telegram.WebApp.sendData. */
(function () {
  "use strict";
  const META = window.OF_META;
  const qs = new URLSearchParams(location.search);
  const VIEW = qs.get("v") || "home";
  // У каждой кнопки меню в ссылке только данные своего раздела. Остальное берём из прошлых открытий —
  // приложение помнит последние списки и показывает, на какое время они.
  const STALE = {};
  const DATA = withCache(unpack(qs.get("z"), true) || unpack(qs.get("d"), false));
  let tg = null;
  function withCache(d) {
    const FIELDS = ["q", "dl", "of", "cat", "urg", "bmin", "bmax", "rl"];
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
  // base64url → (deflate) → JSON. Распаковка своя и мгновенная: DecompressionStream асинхронный и есть не во всех WebView
  function unpack(s, packed) {
    if (!s) return null;
    try {
      s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "=";
      const bin = atob(s); const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return JSON.parse(new TextDecoder().decode(packed ? OFInflate(bytes) : bytes));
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
    down: '<path d="M6 9.5l6 6 6-6"/>',
    again: '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4.5V9h4.5"/>',
    sort: '<path d="M8 5v14M8 19l-3-3M8 19l3-3M16 19V5M16 5l-3 3M16 5l3 3"/>',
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
  // цифры, как в механическом счётчике: сменившаяся уезжает вверх, новая встаёт снизу; остальные стоят
  function roll(el, txt) {
    const was = el.dataset.now || "";
    el.replaceChildren(...[...txt].map((ch, i) => {
      const at = was.length - txt.length + i, old = was[at];
      const cell = h("span", { class: "dg" }, h("span", null, ch));
      if (old && old !== ch && cell.animate && !reduce) {
        cell.prepend(h("span", { class: "was", "aria-hidden": "true" }, old));
        cell.firstChild.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(-100%)", opacity: 0 }], { duration: 520, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
        cell.lastChild.animate([{ transform: "translateY(100%)" }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.2,.8,.2,1)" });
      }
      return cell;
    }));
  }
  function netText(el, fmt) { el.dataset.netFmt = fmt; el.textContent = fmt.replace("{n}", fmtNet(netNow())); el.dataset.now = el.textContent; netEls.add(el); return el; }
  setInterval(() => {
    for (const el of netEls) {
      if (!el.isConnected) { netEls.delete(el); continue; }
      const txt = el.dataset.netFmt.replace("{n}", fmtNet(netNow()));
      if (el.dataset.roll) { if (el.dataset.now !== txt) { roll(el, txt); el.dataset.now = txt; } continue; }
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
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const LITE = document.documentElement.classList.contains("lite");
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
    try { tg.onEvent("activated", () => window.OFLive && OFLive.kick()); } catch (e) { }        // Bot API 8.0: приложение снова на экране
  }
  const tgUser = () => (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) || {};
  // sendData работает, только если приложение открыто кнопкой меню под полем ввода (так открываются все разделы)
  const canSend = () => !!(tg && tg.initData !== undefined && tg.platform && tg.platform !== "unknown" && !(tg.initDataUnsafe && tg.initDataUnsafe.query_id));

  const CAPTIONS = { req: "ПОИСК", login: "ВХОД", logout: "ВЫХОД", reg: "ID", theme: "СТИЛЬ", net: "СЕТЬ", deal: "СВЯЗЬ", page: "КАНАЛ", offer: "ВЫБОР", again: "ПОВТОР" };
  let sending = false;                                   // второе нажатие, пока идёт отправка, ничего не дублирует
  async function send(payload, lines, tones) {
    if (sending) return false;
    if (!canSend()) {
      haptic("warning");
      toast("Откройте раздел кнопкой меню в чате с ботом");
      return false;
    }
    const raw = JSON.stringify(payload);
    if (new TextEncoder().encode(raw).length > 4096) { haptic("error"); toast("Слишком длинный текст — сократите описание", "err"); return false; }
    sending = true;
    try {
      // анимация не должна задержать отправку: что бы с ней ни случилось, через 7 секунд данные уйдут
      if (lines) await Promise.race([ticket(lines, tones, { caption: CAPTIONS[payload.a] || "СИГНАЛ", fast: ["page", "deal", "offer", "again"].includes(payload.a) }).catch(() => { }), sleep(7000)]);
      tg.sendData(raw);
    } catch (e) {                                        // Telegram не принял данные: возвращаем экран, ничего не потеряно
      sending = false; document.getElementById("sheet").hidden = true;
      haptic("error"); toast("Не удалось передать — попробуйте ещё раз", "err");
      return false;
    }
    haptic("success");
    return true;
  }

  // ---------- навигация ----------
  const app = document.getElementById("app");
  const stack = [];
  let current = null;
  function render(name, params, push = true, dir = "") {
    if (push && current) stack.push(current);
    if (app.firstChild && app.firstChild.onleave) app.firstChild.onleave();
    current = { name, params };
    app.innerHTML = "";
    const view = VIEWS[name](params || {});
    view.classList.add("view");
    if (dir) view.classList.add(dir);
    app.append(view);
    window.scrollTo(0, 0);
    if (window.OFFX) OFFX.reveal(view);
    if (window.OFLive && !OFLive.reduce) {
      // заголовки «расшифровываются»; анимация раздела одна и ровная (без «сбоя» — он перезапускал её и давал рывок)
      view.querySelectorAll("h1, .kicker").forEach((el, i) => OFLive.decode(el, { delay: 60 + i * 90 }));
    }
    dock(name);
    try { stack.length ? tg.BackButton.show() : tg.BackButton.hide(); } catch (e) { }
  }
  function go(name, params) { haptic("light"); render(name, params, true, "fwd"); }
  // Поле с главной «перетекает» в форму заявки (View Transitions). Где их нет — обычный переход.
  function morph(from, name, params) {
    if (!document.startViewTransition || reduce || LITE) { go(name, params); return; }
    haptic("light");
    from.style.viewTransitionName = "of-query";
    let to = null;
    const t = document.startViewTransition(() => {
      render(name, params, true);
      to = app.querySelector("[data-morph]");
      if (to) to.style.viewTransitionName = "of-query";
    });
    const clear = () => { if (to) to.style.viewTransitionName = ""; };
    t.finished.then(clear, clear);
  }
  // Перестановка карточек без скачка: каждая едет со старого места на новое (FLIP, только transform)
  function flip(box, mutate) {
    const was = new Map([...box.children].map((el) => [el, el.getBoundingClientRect().top]));
    mutate();
    if (reduce) return;
    for (const el of box.children) {
      const y = was.has(el) ? was.get(el) - el.getBoundingClientRect().top : null;
      if (y === null) el.animate && el.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" });
      else if (Math.abs(y) > 1 && el.animate) el.animate([{ transform: `translateY(${y}px)` }, { transform: "none" }], { duration: 360, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
  }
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
        h("span", { class: "ic" }, v === "home" ? OFMark.svg({ simple: true }) : icon(ic)), h("small", null, label))), h("i", { class: "glow" }));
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
        : h("div", { class: "brand" }, logo(),
          h("div", null, h("b", null, "OMNIFIND"), h("small", null, "НАВИГАЦИЯ · ГАРАНТ"))),
      net ? h("div", { class: "net" }, netText(h("b", { "data-roll": "1" }), "{n}"), h("span", null, "в сети")) : null);
  }
  // знак в шапке — состояние поиска: кольца вращаются, пока открытая заявка ждёт предложений
  function logo() {
    const el = h("div", { class: "logo" }, OFMark.svg());
    const open = requests().filter(isOpen);
    if (open.length && !open.some((r) => r.offers)) setTimeout(() => OFMark.state(el, "search"), 0);
    return el;
  }
  // Поля строк — договор с ботом (mayak/miniapp.py: _request_row, _lists, _offers): порядок не меняется, новые — в конец
  const REQ = (r) => ({ code: r[0], status: clean(r[1]), offers: r[2] || 0, budget: r[3] || 0, cat: clean(r[4]), desc: r[5] || "", id: r[6], at: r[7] || 0,
    key: r[8] || (/ищ|эфир/.test(r[1]) ? "open" : ""), catKey: r[9] || "any", urg: r[10] || "", views: r[11] || 0, best: r[12] || 0, till: r[13] || 0, dlv: r[14] || "" });
  const DEAL = (d) => ({ id: d[0], code: d[1], status: clean(d[2]), cp: d[3], role: d[4], unread: d[5] || 0, inv: d[6] || 0, title: d[7] || "", key: d[8] || "", desc: d[9] || "" });
  const requests = () => ((DATA && DATA.q) || []).map(REQ);
  const dealsOf = () => ((DATA && DATA.dl) || []).map(DEAL);
  const isOpen = (r) => r.key === "open";
  function cardBlock(u, opts = {}) { return OFCard.block(u, { photo: tgUser().photo_url, ...opts }); }
  const STAGE = { chat: 1, invoiced: 2, paid: 3, disputed: 3, delivered: 4, completed: 5 };
  function track5(n) {
    const w = h("div", { class: "track5" });
    for (let i = 1; i <= 5; i++) { w.append(h("i", { class: i < n ? "on" : i === n ? "cur" : "" })); if (i < 5) w.append(h("s", { class: i < n ? "on" : "" })); }
    return w;
  }
  function steps(n, total) { return h("div", { class: "steps" }, Array.from({ length: total }, (_, i) => h("i", { class: i < n ? "on" : "" }))); }

  // раскрывающийся блок: высота — через grid-template-rows, без измерений и рывков
  const fold = (...kids) => h("div", { class: "xp" }, h("div", { class: "xp-in" }, ...kids));

  async function ticket(lines, tones = [], opts = {}) {
    const sheet = document.getElementById("sheet"); sheet.hidden = false; sheet.innerHTML = "";
    // часы поиска: в чате бота они из точек Брайля, здесь — рендер Blender (live.js RenderClock)
    const glyph = h("div", { class: "rclock", "aria-hidden": "true" });
    const fill = h("i", { style: "transform:scaleX(0)" }), pct = h("b", null, "0 / " + lines.length);
    const board = h("div"), mark = OFMark.svg({ simple: true });
    const box = h("div", { class: "ticket panel hud" },
      h("div", { class: "boot-top" }, h("span", { class: "t-mark" }, mark, "ТИКЕТ"), h("span", null, "ЧЕРЕЗ TELEGRAM")),
      glyph, h("div", { class: "gbar" }, h("div", { class: "rail" }, fill), pct), board);
    sheet.append(box);
    OFMark.state(mark, "search");
    let clock = null, ready = 0;
    const show = (n) => { fill.style.transform = `scaleX(${n / lines.length})`; pct.textContent = `${n} / ${lines.length}`; if (clock) clock.progress = (n / lines.length) * 0.999; };
    // короткий вариант — для «открыть в чате»: строки листаются разом, часы не ждём
    const loading = new OFLive.RenderClock(glyph, { caption: opts.caption || "СИГНАЛ" }).load().then((c) => { clock = c; c.start(); }).catch(() => glyph.remove());
    if (!opts.fast) await Promise.race([loading, sleep(1500)]);
    const fb = new FlapBoard(board, [], { lines: lines.length, width: 18, size: "mid" });
    if (opts.fast) {
      await Promise.all(lines.map((t, i) => sleep(i * 90).then(() => fb.set(i, t, tones[i])).then(() => {
        if (++ready < lines.length) { show(ready); haptic("soft"); }
      })));
      show(lines.length);
    } else for (let i = 0; i < lines.length; i++) {
      const k = (i + 1) / lines.length;
      fill.style.transform = `scaleX(${k})`; pct.textContent = `${i + 1} / ${lines.length}`; if (clock) clock.progress = k * 0.999;
      await fb.set(i, lines[i], tones[i]); haptic("soft");
    }
    if (clock) clock.progress = 1;
    OFMark.state(mark, "found");
    await sleep(opts.fast ? 420 : 720);
    if (clock) clock.stop();
  }

  // ---------- загрузка ----------
  async function boot() {
    const bootEl = document.getElementById("boot");
    let seen = 0;                                        // полная заставка — раз в полчаса: каждая кнопка меню открывает приложение заново
    try { seen = +localStorage.getItem("of:boot") || 0; localStorage.setItem("of:boot", Date.now()); } catch (e) { /* приватный режим */ }
    const quick = VIEW !== "pay" && Date.now() - seen < 18e5, short = VIEW === "pay" || quick;
    const board = new FlapBoard(document.getElementById("boot-board"), [], { lines: 2, width: 16, size: "mid" });
    let eye = null;
    try {
      await document.fonts.load("700 20px JB");
      eye = new AsciiEye(document.getElementById("boot-eye"), { base: "assets/" });
      await eye.load(); eye.follow(window); eye.start();
    } catch (e) { eye = null; }
    const fill = document.getElementById("boot-fill"), step = document.getElementById("boot-step");
    const seq = quick ? [["ДОСТУП РАЗРЕШЁН", 100]] : short
      ? [["ПОДКЛЮЧЕНИЕ", 30], ["ОКНО ОПЛАТЫ", 75], ["ГАРАНТ АКТИВЕН", 100]]
      : [["ПОДКЛЮЧЕНИЕ", 22], ["ПОДПИСЬ TELEGRAM", 48], ["ПРОФИЛЬ", 74], ["ДОСТУП РАЗРЕШЁН", 100]];
    board.set(0, "OMNIFIND");
    let skip = false;                                    // касание во время заставки — сразу к делу
    bootEl.addEventListener("pointerdown", () => { skip = true; }, { once: true });
    for (const [label, pct] of seq) {
      if (skip) break;
      step.textContent = label; fill.style.width = pct + "%";
      const last = pct === 100;
      if (eye && last) eye.locked = true;
      await board.set(1, label.length > 16 ? label.slice(0, 16) : label, last ? "green" : null);
      await sleep(short ? 120 : 220);
    }
    await sleep(skip ? 0 : short ? 150 : 380);
    bootEl.classList.add("gone");
    setTimeout(() => { if (eye) eye.stop(); board.stop(); }, 600);
  }

  // ---------- данные пользователя ----------
  const U = (DATA && DATA.u) || {
    nm: [tgUser().first_name, tgUser().last_name].filter(Boolean).join(" ") || "Участник", p: "", s: "Участник",
    t: "graphite", r: 0, d: 0, rt: null, since: new Date().toLocaleDateString("ru-RU"), ok: 0, reg: 0, adm: 0,
    th: Object.entries(META.themes).filter(([, t]) => t.tier === "free").map(([k]) => k),
    lv: 1, pt: 0,
  };

  // ---------- виды ----------
  const VIEWS = {};
  const reg = { step: 0, accept: !!U.ok, theme: U.t || "graphite" };

  VIEWS.register = () => {
    if (U.ok && U.reg && reg.step === 0) return VIEWS.login();          // уже зарегистрирован — просто войти
    const v = h("div");
    v.append(top(false));
    if (reg.step === 0) {
      const video = h("video", { autoplay: true, muted: true, loop: true, playsinline: true, poster: "intro.jpg?v=23", src: "intro.mp4?v=23", "data-alt": "intro.webp?v=23" });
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
      if ((META.themes[reg.theme] || {}).tier !== "free" && !(U.th || []).includes(reg.theme)) reg.theme = "graphite";
      for (const [code, t] of themesOf("free")) {              // при регистрации — только бесплатные, остальные ждут в профиле
        const el = themeTile(code, t, code === reg.theme, true);
        el.onclick = () => {
          reg.theme = code; grid.querySelectorAll(".theme").forEach(x => x.classList.remove("on")); el.classList.add("on"); draw(); haptic("select");
        };
        grid.append(el);
      }
      v.append(steps(2, 2), h("div", { class: "mono amber" }, "ШАГ 2 / 2 · ID-КАРТА"), h("div", { class: "spacer" }),
        h("h1", null, "Ваша ID-карта"), h("div", { class: "spacer" }), wrap, grid,
        h("div", { class: "mono dim", style: "text-align:center;margin-top:12px" }, `ЕЩЁ ${Object.keys(META.themes).length - themesOf("free").length} КАРТ — В ПРОФИЛЕ`),
        h("div", { class: "actions" }, h("button", { class: "btn green", onclick: () => send({ a: "reg", theme: reg.theme, accept: 1 },
          ["ПРОВЕРКА ДОСТУПА", OFCard.displayName(U.nm).toUpperCase().slice(0, 18), "ВЫДАЧА ID", "ДОСТУП РАЗРЕШЁН"], [null, "ink", null, "green"]) }, "Получить ID", icon("arrow"))));
    }
    return v;
  };

  // ---------- черновик запроса: один на главную и форму, переживает закрытие приложения ----------
  const draft = {
    key: "of:draft:" + (U.p || "0"),
    load() {
      try { const d = JSON.parse(localStorage.getItem(this.key) || "null"); return d && Date.now() - d.ts < 14 * 864e5 ? d.f : null; } catch (e) { return null; }
    },
    save(f) {
      try {
        if (!f.desc && !f.budget) localStorage.removeItem(this.key);
        else localStorage.setItem(this.key, JSON.stringify({ ts: Date.now(), f: { desc: f.desc, cat: f.cat, urg: f.urg, budget: f.budget, dlv: f.dlv } }));
      } catch (e) { /* приватный режим */ }
    },
    clear() { try { localStorage.removeItem(this.key); } catch (e) { /* приватный режим */ } },
  };
  // чего часто не хватает в описании: [подпись, что дописать, как понять, что это уже есть]
  const HINTS = {
    goods: [["Состояние", "состояние — ", /нов(ы|о|а)|б\/?у|подерж|состояни/i], ["Цвет", "цвет — ", /цвет|ч[её]рн|бел(ы|о|а)|сер(ы|о|а)|красн|син(и|я)|зел[её]н/i],
      ["Размер или объём", "размер — ", /размер|\d\s?(см|мм|м|гб|тб|gb|tb|кг|л|дюйм|")|\b(xs|s|m|l|xl|xxl)\b/i], ["Сколько штук", "количество — ", /\d+\s?шт|количеств|пара|комплект/i]],
    service: [["Когда", "когда — ", /когда|завтра|сегодня|утр|вечер|выходн|\d{1,2}[.:]\d{2}|срок/i], ["Где", "адрес или район — ", /адрес|район|метро|выезд|удал[её]нно|онлайн|\bг\.|город/i],
      ["Объём работ", "объём — ", /объ[её]м|\d+\s?(м2|м²|шт|час|стр)/i]],
    digital: [["Формат", "формат — ", /формат|pdf|png|psd|figma|mp4|docx?|ключ|подписк/i], ["Версия или регион", "регион — ", /верси|регион|росси|турци|европ|сша/i], ["Срок действия", "срок — ", /месяц|год|навсегда|срок/i]],
  };
  HINTS.any = HINTS.rare = HINTS.goods; HINTS.local = HINTS.person = HINTS.service; HINTS.online = HINTS.digital;

  // главная кнопка Telegram (под страницей). Вне Telegram и там, где её нет, — пустышка
  function mainButton(text, onclick) {
    const mb = tg && tg.MainButton, none = { on: false, toggle() { }, busy() { }, off() { } };
    if (!mb || !mb.setText || !canSend()) return none;
    const click = () => onclick();
    try {
      if (mb.setParams) mb.setParams({ text, color: "#f2b454", text_color: "#0b0c0e", has_shine_effect: false }); else mb.setText(text);
      mb.onClick(click);
    } catch (e) { return none; }
    let shown = null;
    return {
      on: true,
      toggle(ok) { if (ok === shown) return; shown = ok; try { if (ok) { mb.enable(); mb.show(); } else mb.hide(); } catch (e) { /* старая версия */ } },
      busy(b) { try { if (b) { mb.disable(); mb.showProgress && mb.showProgress(false); } else { mb.hideProgress && mb.hideProgress(); mb.enable(); } } catch (e) { /* старая версия */ } },
      off() { try { mb.offClick(click); mb.hideProgress && mb.hideProgress(); mb.hide(); } catch (e) { /* старая версия */ } },
    };
  }

  // ---------- главная: поиск ----------
  const EXAMPLES = ["Наушники Sony WH-1000XM5", "Ремонт ноутбука с выездом", "Логотип для кофейни", "Виниловая пластинка 1973 года", "Курьер на завтра, две коробки"];
  function searchBox(stage, idle) {
    const saved = draft.load() || {};
    const input = h("textarea", { class: "q-in", rows: 1, maxlength: 1500, "aria-label": "Что найти?", enterkeyhint: "go", autocapitalize: "sentences" });
    input.value = saved.desc || "";
    const ghost = h("span", { class: "q-ghost", "aria-hidden": "true" }, EXAMPLES[0]);
    const wipe = h("button", { class: "q-x", "aria-label": "Очистить", onclick: () => { input.value = ""; draft.clear(); sync(); input.focus(); haptic("light"); } }, "×");
    const send1 = h("button", { class: "q-go", "aria-label": "Продолжить", onclick: () => next() }, icon("arrow"));
    const field = h("div", { class: "q", "data-morph": "1" }, input, ghost, wipe, send1);
    const list = h("div", { class: "q-list" }), pop = fold(list);
    const next = (more = {}) => {
      const seed = { ...(draft.load() || {}), desc: input.value.trim(), ...more };
      input.blur(); morph(field, "request", { seed });
    };
    const history = [...new Map(requests().filter((r) => r.desc).map((r) => [r.desc.toLowerCase(), r])).values()];
    const sync = () => {
      const t = input.value;
      field.classList.toggle("full", !!t); input.style.height = "auto"; input.style.height = Math.min(132, input.scrollHeight) + "px";
      const f = t.trim().toLowerCase();
      const own = history.filter((r) => !f || (r.desc.toLowerCase().includes(f) && r.desc.toLowerCase() !== f)).slice(0, 3);
      const rows = own.length ? own.map((r) => [r.desc, "ранее", () => pick(r)]) : f ? [] : EXAMPLES.slice(0, 3).map((x) => [x, "пример", () => { input.value = x; keep(); input.focus(); }]);
      list.replaceChildren(...rows.map(([text, tag, on]) => h("button", { class: "q-row", onpointerdown: (e) => e.preventDefault(), onclick: on }, icon(tag === "ранее" ? "again" : "arrow"), h("span", null, text), h("small", null, tag))));
      pop.classList.toggle("on", focused && rows.length > 0);
    };
    const keep = () => { draft.save({ cat: "any", urg: "week", budget: 0, dlv: "", ...(draft.load() || {}), desc: input.value.trim() }); sync(); };
    const pick = (r) => { haptic("select"); input.value = r.desc; next({ cat: r.catKey, urg: r.urg || "week", budget: r.budget, dlv: r.dlv }); };
    let focused = false, blurT = 0;
    input.addEventListener("input", keep);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); next(); } });
    input.addEventListener("focus", () => { clearTimeout(blurT); focused = true; field.classList.add("focus"); sync(); if (idle) stage.set("search"); });
    input.addEventListener("blur", () => { focused = false; field.classList.remove("focus"); blurT = setTimeout(() => { if (!field.isConnected) return; sync(); if (idle) stage.set("found"); }, 140); });
    // примеры сменяются, пока поле пустое и никто не печатает
    let i = 0;
    const turn = setInterval(() => {
      if (!field.isConnected) { clearInterval(turn); return; }
      if (document.hidden || focused || input.value) return;
      ghost.classList.add("swap"); setTimeout(() => { ghost.textContent = EXAMPLES[i = (i + 1) % EXAMPLES.length]; ghost.classList.remove("swap"); }, 260);
    }, 4200);
    setTimeout(sync, 0);
    const cats = ((DATA && DATA.cat) || []).filter(([k]) => k !== "any");
    const chips = h("div", { class: "q-cats" }, cats.map(([k, t]) => h("button", { class: "choice", onclick: () => next({ cat: k }) }, clean(t))));
    return h("div", { class: "search" }, field, pop, cats.length ? chips : null);
  }

  VIEWS.home = () => {
    if (!U.reg) return VIEWS.register();
    const v = h("div", { class: "home" });
    const reqs = requests(), deals = dealsOf(), open = reqs.filter(isOpen);
    const found = open.reduce((n, r) => n + r.offers, 0), unread = deals.reduce((n, d) => n + d.unread, 0);
    const stage = new OFMark.Stage(), idle = !open.length;
    const hr = new Date().getHours();
    const greet = hr < 5 ? "Доброй ночи" : hr < 12 ? "Доброе утро" : hr < 18 ? "Добрый день" : hr < 23 ? "Добрый вечер" : "Доброй ночи";
    const state = found ? `${found} ${plural(found, "предложение", "предложения", "предложений")} — можно выбирать`
      : open.length ? `Ищем · ${open.length} ${plural(open.length, "заявка", "заявки", "заявок")}` : `${greet}, ${OFCard.displayName(U.nm).split(" ")[0]}`;
    const orb = h("button", { class: "orb", "aria-label": open.length ? "Открыть заявки" : "Начать поиск", "data-no-haptic": "1",
      onclick: () => { if (open.length) go("requests"); else { haptic("light"); v.querySelector(".q-in").focus(); } } }, stage.el);
    stage.set(open.length && !found ? "search" : "found");
    if ("IntersectionObserver" in window) new IntersectionObserver((es) => es.forEach((e) => stage.visible(e.isIntersecting))).observe(orb);
    v.append(top(false),
      h("section", { class: "seek" }, orb, h("div", { class: "seek-state" + (found ? " ok" : "") }, open.length ? h("i", { class: "dot" + (found ? "" : " amber") }) : null, state),
        h("h1", null, "Что найти?"), searchBox(stage, idle)));

    if (deals.length) v.append(section("Сделки", deals.length, () => go("deals"), h("div", { class: "list" }, deals.slice(0, 2).map(dealCard))));
    if (reqs.length) v.append(section("Заявки", reqs.length, () => go("requests"), h("div", { class: "list" }, reqs.slice(0, 3).map((r) => reqCard(r)))));

    const ico = (n) => h("div", { class: "ico" }, icon(n));
    const tbg = (n) => h("i", { class: "tile-bg", style: `background-image:url(hero/${n}.jpg?v=23)` });
    const tile = (name, ic, title, sub, badge) => h("button", { class: "tile", onclick: () => go(name) }, tbg(name), ico(ic), h("b", null, title), h("span", null, sub), badge ? h("span", { class: "badge" }, badge) : null);
    v.append(h("div", { class: "section" }, h("div", { class: "section-head" }, h("span", { class: "mono" }, "ID-КАРТА"), h("span", { class: "mono dim" }, U.since ? "С " + U.since : "")), cardBlock(U).el,
      h("div", { class: "tiles" },
        tile("requests", "list", "Заявки", reqs.length ? `${open.length} в поиске` : "пока нет"),
        tile("deals", "chat", "Сделки", deals.length ? `${deals.length} ${plural(deals.length, "активная", "активные", "активных")}` : "пока нет", unread || null),
        tile("profile", "palette", "Профиль", "карта, стиль, коллекция"),
        tile("help", "help", "Помощь", "вопросы и поддержка"),
        U.adm ? h("button", { class: "tile wide", onclick: () => go("network") }, h("div", { class: "ava", style: "width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:rgba(255,255,255,.06);color:var(--ink)" }, icon("net")),
          h("div", { style: "flex:1" }, h("b", null, "Сеть исполнителей"), DATA && (DATA.nb || DATA.net) ? netText(h("span"), `${fmtNet(DATA.nb || DATA.net)} задано · клиенты видят {n}`) : h("span", null, "скрыта от клиентов")), icon("arrow")) : null)));
    v.append(howItWorks(), foot());
    return v;
  };
  function section(title, n, more, body) {
    return h("div", { class: "section" }, h("div", { class: "section-head" }, h("span", { class: "mono" }, title.toUpperCase()),
      h("button", { class: "mono more", onclick: more }, `ВСЕ · ${n}`)), body);
  }

  // ---------- карточки ----------
  // сделка: кто, что, на каком этапе; нажатие открывает чат в боте
  function dealCard(d) {
    const n = STAGE[d.key] || 1, last = d.key === "disputed" ? "спор" : ["чат", "счёт", "оплата", "выполнение", "готово"][n - 1];
    return h("button", { class: "row deal" + (d.key === "disputed" ? " bad" : ""), onclick: () => send({ a: "deal", id: d.id }, ["ЧАТ СДЕЛКИ", d.code, "ОТКРЫВАЮ"], [null, "ink", "green"]) },
      ava(d.cp), h("div", { class: "body" },
        h("div", { class: "title" }, h("span", null, d.title || d.desc || d.cp), d.unread ? h("span", { class: "badge" }, d.unread) : h("span", { class: "chip" + (d.key === "disputed" ? " red" : n >= 3 ? " green" : "") }, last)),
        h("div", { class: "sub" }, `${d.code} · ${d.role === "b" ? "вы покупатель" : "вы исполнитель"}${d.inv ? " · " + money(d.inv) : ""}`),
        track5(n)));
  }

  // заявка: свёрнута — суть и состояние, развёрнута — подробности, предложения и действия
  function reqCard(r, opened = false) {
    const offers = ((DATA && DATA.of) || {})[r.id] || [], live = isOpen(r);
    const m = h("div", { class: "ava mk-box" + (live ? "" : " off") }, OFMark.svg());
    if (live && !r.offers) setTimeout(() => OFMark.state(m, "search"), 0);
    const tag = live && r.offers ? h("span", { class: "chip green" }, `${r.offers} предл.`) : h("span", { class: "chip" + (live ? " cyan" : "") }, r.status);
    const day = (ts) => new Date(ts * 1000).toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
    const fact = (k, val) => val ? h("div", null, h("small", null, k), h("b", null, val)) : null;
    const urgs = Object.fromEntries((DATA && DATA.urg) || [["now", "Срочно"], ["week", "За неделю"], ["calm", "Не горит"]]);
    const body = fold(
      r.desc.length > 22 ? h("p", { class: "rq-text" }, r.desc) : null,
      h("div", { class: "facts" }, fact("Бюджет", "до " + money(r.budget)), fact("Срочность", clean(urgs[r.urg] || "")), fact("Направление", r.catKey === "any" ? "" : r.cat), fact("Получение", r.dlv),
        live ? fact("Изучают", r.views ? String(r.views) : "пока никто") : null, live && r.best ? fact("Лучшая цена", money(r.best)) : null, live && r.till ? fact("В поиске до", day(r.till)) : null),
      offers.length ? compare(offers, r) : live ? h("div", { class: "wait" }, "Предложений пока нет. Бот пришлёт каждое сразу, как оно появится.") : null,
      h("div", { class: "pair" },
        h("button", { class: "btn small " + (live && r.offers ? "primary" : "ghost"), onclick: () => send({ a: "page", to: "req", id: r.id }, ["ЗАЯВКА", r.code, "ОТКРЫВАЮ"], [null, "ink", "green"]) }, "Открыть в чате"),
        h("button", { class: "btn small ghost", onclick: () => again(r) }, "Повторить")));
    const head = h("button", { class: "rq-head", "aria-expanded": String(opened), "data-no-haptic": "1", onclick: () => {
      const on = card.classList.toggle("on"); body.classList.toggle("on", on); head.setAttribute("aria-expanded", String(on)); haptic("select");
    } }, m, h("div", { class: "body" }, h("div", { class: "title" }, h("span", null, r.desc || r.cat || r.code), tag),
      h("div", { class: "sub" }, `${r.code} · до ${money(r.budget)}${r.catKey === "any" || !r.cat ? "" : " · " + r.cat}`)), h("i", { class: "chev" }, icon("down")));
    const card = h("article", { class: "row rq" + (opened ? " on" : "") }, head, body);
    if (opened) body.classList.add("on");
    return card;
  }

  // сравнение предложений: только то, что прислали исполнители; отметки — лишь когда есть с чем сравнивать
  function compare(offers, r) {
    const prices = offers.map((o) => o[1]), rates = offers.map((o) => (o[4] ? o[3] : 0));
    const only = (list, best) => best && list.filter((x) => x === best).length === 1;
    const lo = Math.min(...prices), hi = Math.max(...rates);
    return h("div", { class: "cmp" }, h("div", { class: "mono" }, offers.length > 1 ? "СРАВНЕНИЕ ПРЕДЛОЖЕНИЙ" : "ПРЕДЛОЖЕНИЕ"),
      offers.map(([id, price, eta, rate, cnt, done, note]) => h("button", { class: "of", onclick: () => send({ a: "offer", id }, ["ПРЕДЛОЖЕНИЕ", money(price).replace(" ₽", "₽"), "ОТКРЫВАЮ"], [null, "ink", "green"]) },
        h("div", { class: "of-top" }, h("b", null, money(price)), offers.length > 1 && price === lo && only(prices, lo) ? h("span", { class: "chip green" }, "ниже цена") : null,
          offers.length > 1 && cnt && rate === hi && only(rates, hi) ? h("span", { class: "chip" }, "выше рейтинг") : null, icon("arrow")),
        h("div", { class: "of-bar" }, h("i", { style: `transform:scaleX(${Math.min(1, price / Math.max(1, r.budget)).toFixed(3)})` })),
        h("div", { class: "of-sub" }, h("span", null, eta), h("span", null, cnt ? `★ ${rate} · ${cnt} ${plural(cnt, "отзыв", "отзыва", "отзывов")}` : "без отзывов"), h("span", null, `${done} ${plural(done, "сделка", "сделки", "сделок")}`)),
        note ? h("div", { class: "of-note" }, note) : null)),
      r.offers > offers.length ? h("div", { class: "wait" }, `Ещё ${r.offers - offers.length} — в чате с ботом.`) : null);
  }

  // повторить: текст целиком — сразу в форму, обрезанный или с файлами — бот соберёт заявку сам
  function again(r) {
    if (r.desc && !/…$/.test(r.desc)) go("request", { seed: { desc: r.desc, cat: r.catKey, urg: r.urg || "week", budget: r.budget, dlv: r.dlv } });
    else send({ a: "again", id: r.id }, ["ПОВТОР ЗАЯВКИ", r.code, "ПЕРЕДАНО БОТУ"], [null, "ink", "green"]);
  }

  function howItWorks() {
    const s = (n, b, t) => h("div", { class: "tl on" }, h("i", null, n), h("div", null, h("b", null, b), h("div", { class: "muted", style: "font-size:12.5px" }, t)));
    return h("div", { class: "section" }, h("div", { class: "section-head" }, h("span", { class: "mono" }, "КАК РАБОТАЕТ ГАРАНТ")),
      OFLive.hero("home", { slim: true }),
      h("div", { class: "panel hud" }, h("div", { class: "timeline" },
        s("1", "Заявка", "Описание и бюджет. Дороже вам не предложат."),
        s("2", "Чат сделки", "Выбираете предложение — открывается чат. Контакты скрыты с обеих сторон."),
        s("3", "Оплата в гарант", "Криптой: USDT, BTC, ETH, TON, LTC, SOL. Исполнитель этих денег ещё не видит."),
        s("4", "Получение", "Подтверждаете — исполнитель получает выплату. Если что-то не так, решает арбитр."))));
  }
  const hhmm = (ts) => ts ? new Date(ts * 1000).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) : "—";
  function foot() {
    const old = Math.min(...[STALE.q, STALE.dl].filter(Boolean));
    return h("div", { class: "foot mono dim" }, `ДАННЫЕ НА ${hhmm(DATA && DATA.ts)}${isFinite(old) ? " · СПИСКИ НА " + hhmm(old) : ""} · OMNIFIND`);
  }

  const emptyBox = (text, action) => h("div", { class: "empty" }, h("div", { class: "mk-empty" }, OFMark.svg()), h("div", null, text), action || null);

  VIEWS.deals = () => {
    const deals = dealsOf();
    return h("div", null, top(true),
      OFLive.hero("deals", { video: true, title: "Сделки" }),
      deals.length ? h("div", { class: "list" }, deals.map(dealCard))
        : emptyBox("Активных сделок нет. Сделка откроется, когда вы выберете предложение по заявке."),
      h("div", { class: "actions" }, h("button", { class: "btn ghost", onclick: () => send({ a: "page", to: "deals" }) }, "Все сделки и архив в боте")), foot());
  };

  const SORTS = [["СНАЧАЛА НОВЫЕ", (a, b) => b.id - a.id], ["ПО ПРЕДЛОЖЕНИЯМ", (a, b) => b.offers - a.offers || b.id - a.id], ["ПО БЮДЖЕТУ", (a, b) => b.budget - a.budget]];
  const listState = { tab: "all", sort: 0 };                 // фильтр и порядок помним, пока приложение открыто
  VIEWS.requests = () => {
    const rows = requests();
    const groups = [["all", "Все", () => true], ["live", "В поиске", (r) => isOpen(r) && !r.offers], ["ready", "С предложениями", (r) => isOpen(r) && r.offers],
      ["work", "В работе", (r) => r.key === "in_deal"], ["past", "Прошлые", (r) => ["done", "closed", "expired"].includes(r.key)]]
      .map(([k, t, fn]) => ({ k, t, fn, n: rows.filter(fn).length })).filter((g) => g.n);
    if (!groups.some((g) => g.k === listState.tab)) listState.tab = "all";
    const first = rows.find((r) => isOpen(r) && r.offers) || rows.find(isOpen);
    const cards = new Map(rows.map((r) => [r, reqCard(r, r === first)]));
    const box = h("div", { class: "list" });
    const fill = () => {
      const g = groups.find((x) => x.k === listState.tab) || { fn: () => true };
      flip(box, () => box.replaceChildren(...rows.filter(g.fn).sort(SORTS[listState.sort][1]).map((r) => cards.get(r))));
    };
    const tabs = h("div", { class: "tabs" }, groups.map((g) => h("button", { class: "choice" + (g.k === listState.tab ? " on" : ""), "data-no-haptic": "1", onclick: (e) => {
      if (listState.tab === g.k) return;
      listState.tab = g.k; tabs.querySelectorAll("button").forEach((b) => b.classList.remove("on")); e.currentTarget.classList.add("on"); haptic("select"); fill();
    } }, g.t, h("small", null, g.n))));
    const sort = h("button", { class: "mono more sort", "data-no-haptic": "1", onclick: () => { listState.sort = (listState.sort + 1) % SORTS.length; sort.lastChild.textContent = SORTS[listState.sort][0]; haptic("select"); fill(); } },
      icon("sort"), h("span", null, SORTS[listState.sort][0]));
    fill();
    return h("div", null, top(true),
      OFLive.hero("requests", { video: true, title: "Заявки" }),
      groups.length > 2 ? tabs : null,
      rows.length > 1 ? h("div", { class: "tools" }, h("span", { class: "mono" }, `${rows.length} ${plural(rows.length, "ЗАЯВКА", "ЗАЯВКИ", "ЗАЯВОК")}`), sort) : null,
      rows.length ? box : emptyBox("Заявок пока нет. Напишите, что нужно, — исполнители пришлют предложения."),
      h("div", { class: "actions" }, h("button", { class: "btn primary", onclick: () => go("request") }, "Новая заявка", icon("beam")),
        h("button", { class: "btn ghost", onclick: () => send({ a: "page", to: "my" }) }, "Все заявки в боте")), foot());
  };

  VIEWS.request = (params) => {
    const f = { desc: "", cat: "any", urg: "week", budget: 0, dlv: "", ...(draft.load() || {}), ...((params && params.seed) || {}) };
    // строгий стиль: подписи без эмодзи (в боте они остаются на кнопках)
    const cats = ((DATA && DATA.cat) || [["any", "Не важно — всем"]]).map(([k, t]) => [k, clean(t)]);
    const urgs = ((DATA && DATA.urg) || [["now", "Срочно"], ["week", "За неделю"], ["calm", "Не горит"]]).map(([k, t]) => [k, clean(t)]);
    const bmin = (DATA && DATA.bmin) || 100, bmax = (DATA && DATA.bmax) || 10000000;
    if (!cats.some(([k]) => k === f.cat)) f.cat = "any";
    if (!urgs.some(([k]) => k === f.urg)) f.urg = "week";
    const desc = h("textarea", { class: "textarea", maxlength: 1500, "data-morph": "1", placeholder: "Что нужно найти? Модель, размер, цвет, город, сроки — чем подробнее, тем точнее предложения." });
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
    const why = h("div", { class: "mono dim", style: "text-align:center", "aria-live": "polite" });
    const dlv = h("input", { class: "input", maxlength: 200, placeholder: "Город, доставка или «онлайн» — необязательно" });
    dlv.addEventListener("input", () => valid());
    const valid = () => {
      const b = parseInt(String(amount.value).replace(/\D/g, ""), 10) || 0;
      f.budget = b;
      // подсказку добавили, но не дописали («цвет — ») — в заявку она не идёт
      f.desc = desc.value.replace(/,?\s*(состояние|цвет|размер|количество|когда|адрес или район|объём|формат|регион|срок) —\s*(?=,|$)/gi, "").trim(); f.dlv = dlv.value.trim();
      const ok = f.desc.length >= 10 && b >= bmin && b <= bmax;
      submit.disabled = !ok; native.toggle(ok);
      why.textContent = ok ? "ФОТО И ФАЙЛЫ МОЖНО ДОБАВИТЬ В БОТЕ" : f.desc.length < 10 ? "ОПИШИТЕ, ЧТО НУЖНО, — ХОТЯ БЫ ПАРУ СЛОВ" : !b ? "УКАЖИТЕ БЮДЖЕТ — ДОРОЖЕ НЕ ПРЕДЛОЖАТ"
        : b < bmin ? `БЮДЖЕТ — ОТ ${money(bmin)}` : `БЮДЖЕТ — ДО ${money(bmax)}`;
      draft.save(f); hints();
    };
    const grow = () => {
      counterText.textContent = `${desc.value.length} / 1500`;
      ringFg.setAttribute("stroke-dashoffset", 44 * (1 - Math.min(1, desc.value.length / 1500)));
      ringFg.style.stroke = desc.value.trim().length >= 10 ? "var(--green)" : "var(--amber)";
      desc.style.minHeight = Math.min(260, 120 + Math.floor(desc.value.length / 60) * 22) + "px";
    };
    desc.addEventListener("input", () => { grow(); valid(); });
    // подсказки-уточнения: чего ещё нет в тексте. Нажали — фраза дописалась, осталось закончить
    const hintBox = h("div", { class: "hints" });
    const hints = () => {
      const t = desc.value.trim();
      const left = t.length < 4 ? [] : (HINTS[f.cat] || HINTS.goods).filter(([, , re]) => !re.test(t)).slice(0, 4);
      const key = left.map((x) => x[0]).join("|");
      if (hintBox.dataset.key === key) return;
      hintBox.dataset.key = key; hintBox.replaceChildren(...left.map(([label, add]) => h("button", { class: "hint", onclick: () => {
        desc.value = desc.value.replace(/[\s,;.]*$/, "") + ", " + add; grow(); valid(); desc.focus();
        const end = desc.value.length; try { desc.setSelectionRange(end, end); } catch (e) { /* старый WebView */ }
      } }, "+ " + label)));
    };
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
        b.onclick = () => { f[key] = code; valid(); wrap.querySelectorAll("button").forEach(x => x.classList.remove("on")); b.classList.add("on"); movePill(b); haptic("select"); };
        wrap.append(b);
      });
      if (pill) setTimeout(() => movePill(wrap.querySelector("button.on")), 30);
      return wrap;
    };
    const quick = h("div", { class: "chips", style: "margin-top:12px" }, [1000, 5000, 15000, 50000, 150000].filter(x => x >= bmin && x <= bmax).map(x =>
      h("button", { class: "choice", "data-no-haptic": "1", onclick: () => { amount.value = x.toLocaleString("ru-RU").replace(/ /g, " "); range.set(fromBudget(x)); valid(); haptic("select"); } }, money(x))));
    submit.onclick = async () => {
      if (sending) return;
      valid(); if (submit.disabled) { haptic("warning"); return; }
      native.busy(true);
      const ok = await send({ a: "req", desc: f.desc.slice(0, 1500), cat: f.cat, urg: f.urg, budget: f.budget, dlv: f.dlv },
        ["ЗАЯВКА ГОТОВА", "ДО " + money(f.budget).replace(" ₽", "₽"), (cats.find(([k]) => k === f.cat) || ["", "ПОИСК"])[1].toUpperCase().slice(0, 18), "ПЕРЕДАНО БОТУ"], [null, "ink", "cyan", "green"]);
      if (ok) draft.clear(); else native.busy(false);
    };
    // главная кнопка Telegram: видна всегда, даже над клавиатурой; вне Telegram остаётся кнопка на странице
    const native = mainButton("Отправить сигнал", () => submit.onclick());
    if (native.on) submit.hidden = true;
    desc.value = f.desc; dlv.value = f.dlv || "";
    if (f.budget) { amount.value = Number(f.budget).toLocaleString("ru-RU").replace(/\u00a0/g, " "); range.set(fromBudget(f.budget)); }
    grow(); valid();
    const view = h("div", null, top(true), OFLive.hero("request", { video: true, slim: true, kicker: "НОВАЯ ЗАЯВКА", title: "Что найдём?" }),
      h("div", { class: "field" }, h("label", null, h("span", { class: "mono" }, "ОПИСАНИЕ"), counter), desc, hintBox),
      h("div", { class: "field" }, h("label", null, h("span", { class: "mono" }, "БЮДЖЕТ")), h("div", { class: "money-input" }, amount, h("span", null, "₽")), range.el, quick),
      h("div", { class: "field" }, h("label", null, h("span", { class: "mono" }, "НАПРАВЛЕНИЕ")), choice(cats, "cat", "chips")),
      h("div", { class: "field" }, h("label", null, h("span", { class: "mono" }, "СРОЧНОСТЬ")), choice(urgs, "urg", "seg")),
      h("div", { class: "field" }, h("label", null, h("span", { class: "mono" }, "ГДЕ / КАК ПОЛУЧИТЬ")), dlv),
      h("div", { class: "actions" }, submit, why));
    view.onleave = native.off;
    return view;
  };

  // ---------- коллекция карт: бесплатные, за уровень (растёт от сделок, отзывов и заявок), премиум за звёзды Telegram ----------
  const TIERS = [["free", "Бесплатные"], ["level", "За уровень"], ["premium", "Премиум"]];
  const themesOf = (tier) => Object.entries(META.themes).filter(([, t]) => t.tier === tier).sort((x, y) => x[1].level - y[1].level || x[1].stars - y[1].stars);
  const hasCard = (code) => (U.th || []).includes(code);
  const priceOf = (code) => { const own = (U.cp || {})[code]; return own == null ? META.themes[code].stars : own; };

  // плитка: фон карты, название, знак редкости; закрытая — замок с уровнем, премиум — цена
  function themeTile(code, t, on, open) {
    const lock = !open && t.tier === "level", sale = !open && t.tier === "premium";
    return h("button", { class: "theme" + (on ? " on" : "") + (lock ? " locked" : ""), "data-n": lock ? t.level : null, "data-r": t.tier === "premium" ? "live" : t.level,
      "data-no-haptic": "1", "aria-label": t.title + (lock ? `, откроется на ${t.level} уровне` : sale ? `, ${priceOf(code)} звёзд` : ""), style: `background-image:url(cards/${code}.jpg?v=23)` },
      sale ? h("em", null, `${priceOf(code)} ★`) : t.mark ? h("i", null, t.mark) : null, h("span", null, t.title));
  }

  VIEWS.profile = () => {
    let theme = U.t, tab = (META.themes[U.t] || {}).tier || "free", pick = null;
    const level = U.lv || 1, points = U.pt || 0;
    const grid = h("div", { class: "themes" });
    const cb = cardBlock(U, { theme });
    const note = h("div", { class: "peek-note" });
    const apply = h("button", { class: "btn primary", disabled: true, onclick: () => pick && pick() }, "Применить оформление");
    const all = Object.entries(META.themes), opened = all.filter(([code]) => hasCard(code)).length;
    const next = themesOf("level").filter(([code, t]) => !hasCard(code) && t.level > level).sort((x, y) => x[1].level - y[1].level)[0];
    const button = (text, cls, fn) => { apply.className = "btn " + cls; apply.textContent = text; apply.disabled = !fn; pick = fn; };
    const choose = (code, t, el) => {
      grid.querySelectorAll(".theme").forEach(x => x.classList.remove("on", "peek"));
      cb.front(); cb.draw({ theme: code });
      const r = cb.el.getBoundingClientRect();                      // карта ушла за экран — подкручиваем к ней
      if (r.bottom < 60 || r.top > innerHeight - 80) cb.el.scrollIntoView({ behavior: "smooth", block: "center" });
      if (hasCard(code)) {
        note.classList.remove("on"); theme = code; el.classList.add("on"); haptic("select");
        button("Применить оформление", "primary", theme === U.t ? null
          : () => send({ a: "theme", theme }, ["ОФОРМЛЕНИЕ", t.title, "ПРИМЕНЕНО"], [null, "ink", "green"]));
        return;
      }
      el.classList.add("peek"); note.classList.add("on");              // примерка: карта показывает стиль с вашим именем
      if (t.tier === "premium") {
        const cost = priceOf(code); haptic("select");
        note.textContent = cost ? `«${t.title}» — живой фон, один раз и навсегда. Счёт придёт в чат, оплата звёздами Telegram.` : `«${t.title}» сейчас не продаётся.`;
        button(cost ? `Купить за ${cost} ★` : "Не продаётся", "gold", cost ? () => send({ a: "buy", theme: code }, ["ПРЕМИУМ-КАРТА", t.title, "СЧЁТ В ЧАТЕ"], [null, "ink", "green"]) : null);
        return;
      }
      const rest = Math.max(0, (t.level - level) * 100 - points); haptic("warning");
      note.textContent = `Примерка · ${t.mark ? t.mark + " " : ""}${t.rarity} «${t.title}» — откроется на ${t.level} уровне, осталось ${rest} ${plural(rest, "очко", "очка", "очков")}.`;
      button("Карта ещё закрыта", "primary", null);
    };
    const fill = () => {
      grid.replaceChildren(...themesOf(tab).map(([code, t]) => {
        const el = themeTile(code, t, code === theme, hasCard(code));
        el.onclick = () => choose(code, t, el);
        return el;
      }));
      grid.classList.toggle("wide", tab === "premium");
      hint.textContent = { free: "Открыты сразу — меняйте когда угодно.", level: "Сделка — 100 очков, отзыв — 25, заявка — 10 (первые десять).",
        premium: "Живой фон: ткань переливается, город едет, галактика вращается." }[tab];
    };
    const hint = h("div", { class: "tier-hint" }), pill = h("i", { class: "pill-bg" }), tabs = h("div", { class: "seg tiers" }, pill);
    const move = (btn) => { if (btn) { pill.style.left = btn.offsetLeft + "px"; pill.style.width = btn.offsetWidth + "px"; } };
    TIERS.forEach(([key, title]) => {
      const btn = h("button", { class: key === tab ? "on" : "", "data-no-haptic": "1" }, title);
      btn.onclick = () => { tab = key; tabs.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === btn)); move(btn); haptic("select"); fill(); };
      tabs.append(btn);
    });
    setTimeout(() => move(tabs.querySelector("button.on")), 30);
    fill();
    const stat = (n, label, dec = 0, pre = "") => h("div", { class: "stat" },
      h("b", null, pre, n == null ? "—" : h("span", { "data-count": n, "data-dec": dec }, "0")), h("span", null, label));
    return h("div", null, top(true), h("div", { class: "mono amber" }, "ПРОФИЛЬ"), h("h1", { style: "margin:6px 0 14px" }, OFCard.displayName(U.nm)),
      cb.el,
      h("div", { class: "stat-row" }, stat(U.r || 0, "заявок"), stat(U.d || 0, "сделок"), stat(U.rt, "рейтинг", 1, U.rt != null ? "★ " : "")),
      h("div", { class: "section" }, h("div", { class: "section-head" }, h("span", { class: "mono" }, "КОЛЛЕКЦИЯ КАРТ"), h("span", { class: "mono amber" }, `${opened} / ${all.length}`)),
        h("div", { class: "collection" }, h("b", { class: "lvl" }, String(level)), h("div", { class: "grow" },
          h("div", { class: "lvl-line" }, h("span", null, `Уровень ${level}`), h("span", null, `${points} / 100`)),
          h("div", { class: "bar" }, h("b", { style: `width:${points}%` })),
          h("div", { class: "lvl-next" }, next ? `«${next[1].title}» — на ${next[1].level} уровне` : "Все карты за уровень открыты"))),
        tabs, hint, grid, note, h("div", { class: "actions" }, apply)),
      h("div", { class: "section" }, h("div", { class: "list" },
        h("button", { class: "row", onclick: () => send({ a: "page", to: "profile" }) }, h("div", { class: "ava", style: "background:rgba(var(--ac),.12);color:var(--amber)" }, icon("user")), h("div", { class: "body" }, h("div", { class: "title" }, "Профиль в боте"), h("div", { class: "sub" }, "анимация карты, фон чата, кабинет исполнителя"))),
        h("button", { class: "row", onclick: () => send({ a: "page", to: "support" }) }, h("div", { class: "ava", style: "background:rgba(var(--ac),.12);color:var(--amber)" }, icon("help")), h("div", { class: "body" }, h("div", { class: "title" }, "Поддержка"), h("div", { class: "sub" }, "вопрос администратору OMNIFIND"))),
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
      v.append(OFLive.hero("rules", { kicker: "ВХОД", title: "Сначала регистрация" }),
        h("p", { class: "lead" }, "ID ещё не выдан. Регистрация — два шага: правила и ваша ID-карта. Меньше минуты."),
        h("div", { class: "actions" }, h("button", { class: "btn primary", onclick: () => { reg.step = 0; U.reg = 0; render("register", null, false); } }, "Регистрация", icon("arrow")),
          h("button", { class: "btn ghost", onclick: () => go("rules") }, "Правила")));
      return v;
    }
    const video = h("video", { class: "login-bg", autoplay: true, muted: true, loop: true, playsinline: true, poster: "intro.jpg?v=23", src: "intro.mp4?v=23", "data-alt": "intro.webp?v=23" });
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
      OFLive.hero("rules", { title: "Правила" }),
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
      ["Чем можно оплатить?", "Криптовалютой: USDT (TRC-20, TON, BEP-20), BTC, ETH, TON, LTC, SOL — прямо в чате сделки, через гарант. Бот сам находит перевод в сети."],
      ["Когда придут предложения?", "Бот пришлёт каждое предложение сразу, как оно появится, — следить не нужно. Живая карточка заявки покажет, сколько исполнителей её изучают."],
      ["Исполнитель пропал — что делать?", `Деньги в гаранте. После отметки «выполнено» у вас ${rl.ar} ч на проверку; если что-то не так — откройте спор в чате сделки.`],
    ];
    const acc = h("div", { class: "acc" }, faq.map(([q, a]) => {
      const body = h("div", { class: "acc-body" }, a);
      const row = h("button", { class: "acc-row", "data-no-haptic": "1", onclick: () => { const on = row.classList.toggle("on"); haptic("select"); if (on) OFLive.decode(body, { duration: 420 }); } },
        h("i", { class: "acc-n" }, "?"), h("b", null, q), h("span", { class: "acc-x" }, "+"), body);
      return row;
    }));
    return h("div", null, top(true),
      OFLive.hero("help", { title: "Как это работает" }),
      h("div", { class: "panel hud" }, h("div", { class: "timeline" },
        s("1", "Заявка", "Пишете, что нужно, и бюджет — своими словами."),
        s("2", "Сигнал", "Заявка уходит исполнителям. Живая карточка в чате покажет, сколько из них её изучают."),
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
    v.append(h("div", { class: "top" },
      h("div", { class: "brand" }, h("div", { class: "logo" }, svg(I.shield, 'style="width:18px;height:18px;color:var(--amber)"')), h("div", null, h("b", null, "ОПЛАТА"), h("small", null, "ГАРАНТ OMNIFIND"))),
      h("div", { class: "pill" }, h("i", { class: "dot" }), p.c || "—")));
    v.append(h("div", { class: "mono" }, `${p.mt || ""}${p.dc ? " · СДЕЛКА " + p.dc : ""}`), h("div", { class: "spacer" }));
    // главное — точная сумма в монете: по ней бот находит перевод
    const amountEl = h("div", { class: "amount" }, String(p.ca || "0"), h("small", null, " " + (p.cur || "")));
    v.append(amountEl, h("div", { class: "muted", style: "font-size:13px;margin-top:6px" },
      `= ${money(p.a || 0)} · курс 1 ${p.cur} = ${money(Math.round(p.rate || 0))}`),
      h("div", { class: "muted", style: "font-size:13px;margin-top:2px" }, `Сеть · ${p.nw || "—"}`));
    if (p.it) v.append(h("div", { class: "preview-line" }, h("div", { class: "mono" }, "ЗА ЧТО"), h("div", { style: "margin-top:4px;font-weight:600" }, p.it)));

    if (p.qr) {
      const c = h("canvas");
      v.append(h("div", { class: "qr-frame" }, h("div", { class: "qr-wrap" }, c, h("div", { class: "beam" }))),
        h("div", { class: "mono", style: "text-align:center" }, "QR — АДРЕС КОШЕЛЬКА · СУММУ ВВЕДИТЕ ТОЧНО"));
      drawQR(c, p.qr);
    }
    const rows = h("div", { class: "list", style: "margin-top:14px" });
    if (p.addr) rows.append(h("button", { class: "copy", onclick: () => copy(p.addr, "Адрес скопирован") }, h("code", null, p.addr), h("span", { class: "mono" }, "АДРЕС")));
    rows.append(h("button", { class: "copy", onclick: () => copy(String(p.ca), "Сумма скопирована") }, h("code", null, `${p.ca} ${p.cur}`), h("span", { class: "mono" }, "СУММА")));
    if (p.memo) rows.append(h("button", { class: "copy", onclick: () => copy(p.memo, "Комментарий скопирован") }, h("code", null, p.memo), h("span", { class: "mono" }, "КОММЕНТАРИЙ")));
    v.append(rows);
    if (p.hint) v.append(h("div", { class: "warn" }, h("b", null, "Сеть: "), p.hint));
    if (p.lk) v.append(h("div", { class: "actions", style: "margin-top:12px" }, h("button", { class: "btn", onclick: () => { haptic("light"); try { tg.openLink(p.lk); } catch (e) { location.href = p.lk; } } }, "Открыть в Tonkeeper")));

    // таймер окна: курс держится до конца
    const C = 2 * Math.PI * 27;
    const fg = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    const ring = document.createElementNS("http://www.w3.org/2000/svg", "svg"); ring.setAttribute("viewBox", "0 0 64 64"); ring.setAttribute("class", "ring");
    const bg = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    for (const c of [bg, fg]) { c.setAttribute("cx", 32); c.setAttribute("cy", 32); c.setAttribute("r", 27); }
    bg.setAttribute("class", "bg"); fg.setAttribute("class", "fg"); fg.setAttribute("stroke-dasharray", C); ring.append(bg, fg);
    const tText = h("div", { class: "t" }, "--:--"), tSub = h("div", { class: "mono" }, "КУРС ЗАФИКСИРОВАН");
    v.append(h("div", { class: "panel", style: "margin-top:14px" }, h("div", { class: "timer" }, ring, h("div", null, tText, tSub))));
    const total = Math.max(60, (p.x || 0) - (p.cr || 0));
    const tick = () => {
      const left = Math.max(0, (p.x || 0) - Math.floor(Date.now() / 1000));
      tText.textContent = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
      fg.setAttribute("stroke-dashoffset", C * (1 - left / total));
      if (left <= 0) { tSub.textContent = "ОКНО ЗАКРЫТО · УЖЕ ПЕРЕВЕЛИ — БОТ ЗАЧТЁТ"; tSub.className = "mono red"; fg.style.stroke = "var(--red)"; return; }
      setTimeout(tick, 1000);
    };
    tick();

    const s = (n, b, t, on) => h("div", { class: "tl" + (on ? " on" : "") }, h("i", null, n), h("div", null, h("b", null, b), h("div", { class: "muted", style: "font-size:12.5px" }, t)));
    v.append(h("div", { class: "section" }, h("div", { class: "section-head" }, h("span", { class: "mono" }, "ПОРЯДОК")),
      h("div", { class: "panel hud" }, h("div", { class: "timeline" },
        s("1", `Переведите ровно ${p.ca} ${p.cur}`, `Одним переводом в сети ${p.nw}. Комиссию сети платит отправитель.`, true),
        s("2", "Бот найдёт перевод сам", `Обычно ${p.eta || "несколько минут"}. Не нашёл — «Я оплатил» в чате.`, false),
        s("3", "Деньги в гаранте", "Исполнитель получит их только после вашего подтверждения.", false)))));
    if (p.test) v.append(h("div", { class: "tape" }, "ТЕСТОВЫЙ РЕЖИМ · РЕКВИЗИТЫ НЕ НАСТОЯЩИЕ"));
    v.append(h("div", { class: "actions" }, h("button", { class: "btn primary", onclick: () => { haptic("light"); try { tg.close(); } catch (e) { history.back(); } } }, "Вернуться в чат")),
      h("div", { class: "foot mono dim" }, "ЗАЧИСЛЕНИЕ ПО ДАННЫМ БЛОКЧЕЙНА"));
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
    h("h2", null, "Откройте из бота"), h("p", { class: "lead" }, "Это приложение OMNIFIND открывается кнопкой «OMNIFIND» в чате с ботом.")));

  // ---------- старт ----------
  (async function main() {
    try { if (window.OFLive && !OFLive.reduce) OFLive.Space(document.getElementById("space")); } catch (e) { }
    await initTelegram();
    const ready = boot();
    await ready;
    const first = VIEW === "pay" ? (DATA ? "pay" : "error") : (Object.prototype.hasOwnProperty.call(VIEWS, VIEW) ? VIEW : "home");
    render(first, null, false);
  })();
  // пока открыта клавиатура, нижний док не загораживает поле
  const typing = (on) => document.body.classList.toggle("typing", on);
  document.addEventListener("focusin", (e) => { if (e.target.matches("input, textarea")) typing(true); });
  document.addEventListener("focusout", () => typing(false));
})();

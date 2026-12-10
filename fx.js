/* OMNIFIND — тактильный слой приложения: отклик на касание, волна от пальца, подсветка под пальцем,
   двойная вибрация (нажал — отпустил), появление блоков при прокрутке, «докрутка» чисел, липкая шапка. */
(function () {
  "use strict";
  const tg = () => window.Telegram && window.Telegram.WebApp;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PRESS = ".btn, .tile, .row, .choice, .theme, .seg button, .stepper button, .check, .copy, .back, .icon-btn, .chipbtn";

  function buzz(kind) {
    try {
      const h = tg().HapticFeedback;
      if (kind === "select") h.selectionChanged();
      else if (["success", "error", "warning"].includes(kind)) h.notificationOccurred(kind);
      else h.impactOccurred(kind);
    } catch (e) { /* вне Telegram — без вибрации */ }
  }

  // касание: «вдавливание», волна от точки касания и лёгкий щелчок
  document.addEventListener("pointerdown", (e) => {
    const el = e.target.closest(PRESS);
    if (!el || el.disabled) return;
    el.classList.add("pressed");
    if (!el.dataset.noHaptic) buzz("soft");
    if (reduce || el.matches(".back")) return;                 // «Назад» — текстовая ссылка, волна ей не нужна
    const r = el.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2.2;
    const w = document.createElement("span");
    w.className = "ripple";
    w.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
    el.append(w);
    setTimeout(() => w.remove(), 650);
  }, { passive: true });
  const release = () => document.querySelectorAll(".pressed").forEach((x) => x.classList.remove("pressed"));
  document.addEventListener("pointerup", release, { passive: true });
  document.addEventListener("pointercancel", release, { passive: true });

  // подсветка под пальцем/курсором на плитках и строках
  document.addEventListener("pointermove", (e) => {
    const el = e.target.closest(".tile, .row, .panel, .stat");
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  }, { passive: true });

  // появление при прокрутке с задержкой по порядку
  const io = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      const el = en.target;
      el.classList.add("in");
      io.unobserve(el);
      settle(el);
      if (el.dataset.count != null) countUp(el);
      el.querySelectorAll("[data-count]").forEach(countUp);
    }
  }, { rootMargin: "0px 0px -6% 0px" }) : null;

  function countUp(el) {
    if (el._counted) return; el._counted = true;
    const to = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0), suf = el.dataset.suf || "";
    if (!isFinite(to) || reduce) { el.textContent = (isFinite(to) ? to.toFixed(dec) : el.dataset.count) + suf; return; }
    const t0 = performance.now(), dur = 900;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = (to * e).toLocaleString("ru-RU", { minimumFractionDigits: dec, maximumFractionDigits: dec }).replace(/ /g, " ") + suf;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // когда блок проявился, снимаем служебные классы: иначе переход появления (с задержкой по порядку)
  // навсегда подменяет собственные переходы плитки, и нажатие на нижние плитки отзывается с опозданием
  function settle(el) {
    const d = parseFloat(el.style.getPropertyValue("--d")) || 0;
    setTimeout(() => { el.classList.remove("reveal", "in"); el.style.removeProperty("--d"); }, d + 700);
  }

  function reveal(root) {
    const items = root.querySelectorAll(".reveal, .tile, .row, .section, .stat, .rule-item, .theme, .panel");
    let i = 0;
    items.forEach((el) => {
      if (el._shown) return;
      el._shown = true;
      el.classList.add("reveal");
      el.style.setProperty("--d", `${Math.min(i++, 14) * 45}ms`);
      if (io && !reduce) io.observe(el); else { el.classList.add("in"); settle(el); if (el.dataset.count != null) countUp(el); }
    });
    root.querySelectorAll("[data-count]").forEach((el) => { if (!io || reduce) countUp(el); });
  }

  // липкая шапка: прозрачная наверху, «стекло» при прокрутке
  let ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => { document.body.classList.toggle("scrolled", window.scrollY > 8); ticking = false; });
  }, { passive: true });

  window.OFFX = { buzz, reveal, countUp };
})();

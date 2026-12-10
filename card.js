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
  function initials(name) {
    const w = String(name || "").trim().split(/\s+/).filter(Boolean);
    return ((w[0] || "?")[0] + (w[1] ? w[1][0] : "")).toUpperCase();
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
    const theme = meta.themes[opts.theme || u.t] || meta.themes.beacon;
    const code = opts.theme || u.t || "beacon";
    canvas.width = L.w; canvas.height = L.h;
    const ctx = canvas.getContext("2d");
    await document.fonts.ready.catch(() => {});
    const bg = await img(`cards/${code}.jpg`);
    if (bg) ctx.drawImage(bg, 0, 0, L.w, L.h); else { ctx.fillStyle = theme.outer; ctx.fillRect(0, 0, L.w, L.h); }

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

    // имя, статус, ID
    const [name, size] = fitName(ctx, u.nm || "Участник", L.nameMax);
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

  function tilt(el) {
    const card = el.querySelector(".idcard"); if (!card) return;
    const move = (e) => {
      const p = e.touches ? e.touches[0] : e; const r = card.getBoundingClientRect();
      const x = (p.clientX - r.left) / r.width - 0.5, y = (p.clientY - r.top) / r.height - 0.5;
      card.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 12}deg)`;
    };
    card.addEventListener("pointermove", move); card.addEventListener("touchmove", move, { passive: true });
    const reset = () => { card.style.transform = ""; };
    card.addEventListener("pointerleave", reset); card.addEventListener("touchend", reset);
  }

  window.OFCard = { drawCard, tilt, pidDisplay, initials };
})();

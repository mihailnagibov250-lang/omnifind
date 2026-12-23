/* Табло с перекидными флажками (split-flap): каждая буква «пролистывает» алфавит до нужной. */
(function () {
  "use strict";
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FLIP = [{ transform: "rotateX(0)", opacity: 1 }, { transform: "rotateX(80deg)", opacity: 0.55 }, { transform: "rotateX(0)", opacity: 1 }];
  const ROLL = " АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЩЫЭЮЯABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789·-:/₽#";

  class Board {
    constructor(el, rows = [], opts = {}) {
      this.el = el; this.el.classList.add("board"); if (opts.size) this.el.classList.add(opts.size);
      this.width = opts.width || Math.max(...rows.map(r => r.length), 8);
      this.rows = [];
      this.el.innerHTML = "";
      const n = opts.lines || Math.max(1, rows.length);
      for (let i = 0; i < n; i++) {
        const row = document.createElement("div"); row.className = "board-row";
        const cells = [];
        for (let k = 0; k < this.width; k++) {
          const c = document.createElement("span"); c.className = "flap blank"; c.textContent = " ";
          row.appendChild(c); cells.push(c);
        }
        this.el.appendChild(row); this.rows.push(cells);
      }
      this.timers = [];
      rows.forEach((t, i) => this.set(i, t));
    }

    set(line, text, tone) {
      const cells = this.rows[line]; if (!cells) return Promise.resolve();
      const s = String(text).toUpperCase();
      const pad = Math.max(0, Math.floor((this.width - s.length) / 2));
      const target = (" ".repeat(pad) + s).padEnd(this.width, " ").slice(0, this.width);
      const jobs = cells.map((cell, k) => new Promise(done => {
        const want = target[k];
        cell.classList.remove("cyan", "green", "ink"); if (tone) cell.classList.add(tone);
        if (calm || cell.textContent === want) { cell.textContent = want; cell.classList.toggle("blank", want === " "); return done(); }
        let steps = 3 + ((Math.random() * 9) | 0) + k % 4;
        const tick = () => {
          if (cell.animate) cell.animate(FLIP, 90);              // без принудительной пересчётки вёрстки на каждой букве
          if (steps-- <= 0) { cell.textContent = want; cell.classList.toggle("blank", want === " "); return done(); }
          cell.textContent = ROLL[(Math.random() * ROLL.length) | 0]; cell.classList.remove("blank");
          this.timers.push(setTimeout(tick, 38 + Math.random() * 30));
        };
        this.timers.push(setTimeout(tick, k * 18));
      }));
      return Promise.all(jobs);
    }

    async show(lines, tones = []) { await Promise.all(lines.map((t, i) => this.set(i, t, tones[i]))); }
    stop() { this.timers.forEach(clearTimeout); this.timers = []; }
  }
  window.FlapBoard = Board;
})();

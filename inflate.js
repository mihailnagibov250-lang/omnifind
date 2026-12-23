/* Распаковка raw deflate (RFC 1951) — данные раздела приходят в ссылке сжатыми (mayak/miniapp.py: _pack). */
window.OFInflate = (function () {
  "use strict";
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  const LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  const DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  const LIMIT = 1 << 20;                                                   // ссылка короткая: больше мегабайта — не наши данные
  function table(lens) {                                                   // канонические коды Хаффмана: сколько кодов каждой длины и их символы
    const count = new Uint16Array(16), offs = new Uint16Array(16), symbols = new Uint16Array(lens.length);
    for (const l of lens) count[l]++;
    count[0] = 0;
    for (let i = 1; i < 16; i++) offs[i] = offs[i - 1] + count[i - 1];
    lens.forEach((l, s) => { if (l) symbols[offs[l]++] = s; });
    return { count, symbols };
  }
  const FIXED_L = table(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))), FIXED_D = table(new Array(30).fill(5));

  return function (src) {
    const out = []; let pos = 0, hold = 0, have = 0;
    const bits = (n) => {
      while (have < n) { if (pos >= src.length) throw new Error("deflate: данные оборваны"); hold |= src[pos++] << have; have += 8; }
      const v = hold & ((1 << n) - 1); hold >>>= n; have -= n; return v;
    };
    const symbol = (t) => {
      let code = 0, first = 0, index = 0;
      for (let len = 1; len < 16; len++) {
        code |= bits(1);
        const c = t.count[len];
        if (code - c < first) return t.symbols[index + (code - first)];
        index += c; first = (first + c) << 1; code <<= 1;
      }
      throw new Error("deflate: неверный код");
    };
    for (let last = 0; !last;) {
      last = bits(1);
      const type = bits(2);
      if (type === 0) {
        hold = have = 0;
        const n = src[pos] | (src[pos + 1] << 8); pos += 4;
        for (let i = 0; i < n; i++) out.push(src[pos++]);
        continue;
      }
      if (type === 3) throw new Error("deflate: неверный блок");
      let L = FIXED_L, D = FIXED_D;
      if (type === 2) {
        const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, cl = new Array(19).fill(0), lens = [];
        for (let i = 0; i < nc; i++) cl[ORDER[i]] = bits(3);
        const ct = table(cl);
        while (lens.length < nl + nd) {
          const s = symbol(ct);
          if (s < 16) lens.push(s);
          else { const v = s === 16 ? lens[lens.length - 1] : 0; let n = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); while (n--) lens.push(v); }
        }
        L = table(lens.slice(0, nl)); D = table(lens.slice(nl, nl + nd));
      }
      for (;;) {
        const s = symbol(L);
        if (s === 256) break;
        if (s < 256) { out.push(s); continue; }
        const n = LB[s - 257] + bits(LE[s - 257]), d = symbol(D), dist = DB[d] + bits(DE[d]);
        if (dist > out.length || out.length + n > LIMIT) throw new Error("deflate: неверная ссылка назад");
        for (let i = 0; i < n; i++) out.push(out[out.length - dist]);
      }
    }
    return new Uint8Array(out);
  };
})();

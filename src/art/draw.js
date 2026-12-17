// Utilitários para desenhar pixel art em canvas a partir de "ASCII art".
// Cada caractere de uma linha corresponde a uma cor da paleta (PAL).

export const PAL = {
  k: '#1a1c2c', p: '#5d275d', r: '#b13e53', o: '#ef7d57', y: '#ffcd75',
  l: '#a7f070', g: '#38b764', t: '#257179', n: '#29366f', b: '#3b5dc9',
  c: '#41a6f6', a: '#73eff7', w: '#f4f4f4', s: '#94b0c2', m: '#566c86',
  d: '#333c57',
  K: '#0b0c14', R: '#7a2038', Y: '#c98a2b', B: '#6b3e2e', N: '#a0623a',
  G: '#1e6b46', P: '#8a4f9e', O: '#f7a35c', W: '#d8e3ec', D: '#232838',
  T: '#3e8f6e', L: '#e4f8b8', A: '#2e5a8a', F: '#f2c6a0', V: '#c37ad6',
  E: '#4a2a1e', H: '#ff5a5a', Q: '#7a5c8a', Z: '#151622', U: '#e0b0ff',
};

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  return { canvas: c, ctx };
}

export function px(ctx, x, y, color, w = 1, h = 1) {
  if (!color) return;
  ctx.fillStyle = PAL[color] || color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

/** Desenha linhas ASCII em (x, y). '.' e ' ' são transparentes. */
export function blit(ctx, rows, x = 0, y = 0, opts = {}) {
  const { flipX = false, map = null, pal = PAL } = opts;
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j];
    const w = row.length;
    for (let i = 0; i < w; i++) {
      let ch = row[i];
      if (ch === '.' || ch === ' ') continue;
      if (map && map[ch] !== undefined) ch = map[ch];
      if (!ch || ch === '.') continue;
      const color = pal[ch] || ch;
      ctx.fillStyle = color;
      ctx.fillRect(x + (flipX ? w - 1 - i : i), y + j, 1, 1);
    }
  }
}

/** Espelha metades: "abc" -> "abccba" (sprites simétricos). */
export function mirror(rows) {
  return rows.map((r) => r + r.split('').reverse().join(''));
}

/** Troca cores de um sprite ASCII. */
export function recolor(rows, map) {
  return rows.map((r) => r.split('').map((c) => (map[c] !== undefined ? map[c] : c)).join(''));
}

/** Adiciona contorno de 1px (cor dada) em volta dos pixels opacos. */
export function outline(canvas, color = PAL.k, diagonal = false) {
  const { width: w, height: h } = canvas;
  const ctx = canvas.getContext('2d');
  const img = ctx.getImageData(0, 0, w, h);
  const a = img.data;
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0;
  const marks = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (op(x, y)) continue;
      if (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1) ||
        (diagonal && (op(x - 1, y - 1) || op(x + 1, y - 1) || op(x - 1, y + 1) || op(x + 1, y + 1)))) {
        marks.push([x, y]);
      }
    }
  }
  ctx.fillStyle = color;
  for (const [x, y] of marks) ctx.fillRect(x, y, 1, 1);
}

/** Gerador pseudoaleatório determinístico (mulberry32). */
export function rng(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Linha de Bresenham chamando fn(x, y) para cada pixel. */
export function line(x0, y0, x1, y1, fn) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    fn(x0, y0);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

/** Monta uma folha de sprites horizontal a partir de funções de desenho. */
export function sheet(frameW, frameH, count, drawFrame) {
  const { canvas, ctx } = makeCanvas(frameW * count, frameH);
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(i * frameW, 0, frameW, frameH);
    ctx.clip();
    drawFrame(ctx, i * frameW, i);
    ctx.restore();
  }
  return { canvas, frameW, frameH, count };
}

/** Folha a partir de quadros ASCII prontos. */
export function asciiSheet(frames, opts = {}) {
  const fw = opts.frameW || frames[0][0].length;
  const fh = opts.frameH || frames[0].length;
  return sheet(fw, fh, frames.length, (ctx, ox, i) => {
    blit(ctx, frames[i], ox + (opts.dx || 0), opts.dy || 0, opts);
  });
}

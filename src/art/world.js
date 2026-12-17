// Tilesets, decorações e cenários de fundo (parallax) de cada tema.
import { PAL, makeCanvas, px, blit, outline, rng, sheet } from './draw.js';

// Índices do tileset (16x16) — compartilhados por todos os temas.
export const T = {
  TOP: 0, TOP_L: 1, TOP_R: 2, TOP_LR: 3,
  IN_A: 4, IN_B: 5, IN_C: 6,
  OW_L: 7, OW_M: 8, OW_R: 9,
  GATE: 10, BLOCK: 11,
  COUNT: 12,
};

function noiseFill(ctx, ox, oy, w, h, base, specks, r) {
  px(ctx, ox, oy, base, w, h);
  for (const [color, amount] of specks) {
    const n = Math.floor(w * h * amount);
    for (let i = 0; i < n; i++) px(ctx, ox + Math.floor(r() * w), oy + Math.floor(r() * h), color);
  }
}

// ------------------------------------------------------------------ floresta
function forestTile(ctx, ox, idx, r) {
  const dirt = (variant) => {
    noiseFill(ctx, ox, 0, 16, 16, 'B', [['N', 0.1], ['E', 0.12]], r);
    if (variant === 1) { px(ctx, ox + 4, 6, 'm', 3, 2); px(ctx, ox + 4, 6, 's', 2, 1); px(ctx, ox + 11, 11, 'm', 2, 2); }
    if (variant === 2) { px(ctx, ox + 9, 3, 'E', 4, 1); px(ctx, ox + 2, 12, 'w', 2, 1); px(ctx, ox + 3, 13, 's', 1, 1); }
  };
  const grassTop = (left, right) => {
    dirt(0);
    for (let x = 0; x < 16; x++) {
      const depth = 4 + ((x * 7 + 3) % 3 === 0 ? 1 : 0) + (x % 5 === 0 ? 1 : 0);
      px(ctx, ox + x, 0, 'g', 1, depth);
      px(ctx, ox + x, depth, 'G');
      if (x % 3 !== 1) px(ctx, ox + x, 0, 'l');
      if (x % 4 === 0) px(ctx, ox + x, 1, 'l');
    }
    if (left) { px(ctx, ox, 0, 'G', 1, 8); px(ctx, ox + 1, 0, 'g', 1, 7); px(ctx, ox, 8, 'E', 1, 8); }
    if (right) { px(ctx, ox + 15, 0, 'G', 1, 8); px(ctx, ox + 14, 0, 'g', 1, 7); px(ctx, ox + 15, 8, 'E', 1, 8); }
  };
  switch (idx) {
    case T.TOP: grassTop(false, false); break;
    case T.TOP_L: grassTop(true, false); break;
    case T.TOP_R: grassTop(false, true); break;
    case T.TOP_LR: grassTop(true, true); break;
    case T.IN_A: dirt(0); break;
    case T.IN_B: dirt(1); break;
    case T.IN_C: dirt(2); break;
    default: break;
  }
}

// ------------------------------------------------------------------ caverna
function caveTile(ctx, ox, idx, r) {
  const stone = (variant) => {
    noiseFill(ctx, ox, 0, 16, 16, 'd', [['m', 0.12], ['D', 0.15]], r);
    if (variant === 1) { px(ctx, ox + 3, 5, 'k', 5, 1); px(ctx, ox + 7, 6, 'k', 1, 3); px(ctx, ox + 3, 4, 'm', 5, 1); }
    if (variant === 2) { px(ctx, ox + 9, 9, 'a', 2, 2); px(ctx, ox + 10, 8, 'w'); px(ctx, ox + 8, 11, 't', 4, 1); }
  };
  const top = (left, right) => {
    stone(0);
    px(ctx, ox, 0, 'm', 16, 3);
    px(ctx, ox, 0, 's', 16, 1);
    for (let x = 0; x < 16; x++) if ((x * 5) % 7 < 2) px(ctx, ox + x, 3, 'm');
    for (let x = 0; x < 16; x += 3) px(ctx, ox + x + (x % 2), 0, 'T', 2, 1);
    px(ctx, ox + 5, 1, 't', 3, 1);
    if (left) px(ctx, ox, 0, 'k', 1, 16);
    if (right) px(ctx, ox + 15, 0, 'k', 1, 16);
  };
  switch (idx) {
    case T.TOP: top(false, false); break;
    case T.TOP_L: top(true, false); break;
    case T.TOP_R: top(false, true); break;
    case T.TOP_LR: top(true, true); break;
    case T.IN_A: stone(0); break;
    case T.IN_B: stone(1); break;
    case T.IN_C: stone(2); break;
    default: break;
  }
}

// ------------------------------------------------------------------ castelo
function bricks(ctx, ox, oy, h, r, shade = 'm') {
  px(ctx, ox, oy, 'd', 16, h);
  for (let row = 0; row * 4 < h; row++) {
    const y = oy + row * 4;
    const off = row % 2 ? 4 : 0;
    for (let bx = -8; bx < 16; bx += 8) {
      const x0 = Math.max(0, bx + off);
      const x1 = Math.min(16, bx + off + 7);
      if (x1 <= x0) continue;
      const c = r() < 0.15 ? 'A' : shade;
      px(ctx, ox + x0, y, c, x1 - x0, 3);
      px(ctx, ox + x0, y, 's', x1 - x0, 1);
    }
  }
}
function castleTile(ctx, ox, idx, r) {
  const top = (left, right) => {
    bricks(ctx, ox, 4, 12, r);
    px(ctx, ox, 0, 'k', 16, 5);
    px(ctx, ox, 0, 'W', 16, 3);
    px(ctx, ox, 0, 'w', 16, 1);
    px(ctx, ox, 3, 's', 16, 1);
    for (let x = 3; x < 16; x += 6) px(ctx, ox + x, 1, 's', 2, 1);
    if (left) { px(ctx, ox, 0, 'k', 1, 16); }
    if (right) { px(ctx, ox + 15, 0, 'k', 1, 16); }
  };
  switch (idx) {
    case T.TOP: top(false, false); break;
    case T.TOP_L: top(true, false); break;
    case T.TOP_R: top(false, true); break;
    case T.TOP_LR: top(true, true); break;
    case T.IN_A: bricks(ctx, ox, 0, 16, r); break;
    case T.IN_B: bricks(ctx, ox, 0, 16, r, 'A'); px(ctx, ox + 6, 6, 'k', 1, 4); break;
    case T.IN_C: bricks(ctx, ox, 0, 16, r); px(ctx, ox + 2, 9, 'G', 3, 2); px(ctx, ox + 3, 11, 'T', 1, 2); break;
    default: break;
  }
}

function oneWay(ctx, ox, idx, theme) {
  if (theme === 'castle') {
    px(ctx, ox, 0, 'k', 16, 7);
    px(ctx, ox, 1, 's', 16, 4);
    px(ctx, ox, 1, 'w', 16, 1);
    px(ctx, ox, 5, 'm', 16, 1);
    if (idx === T.OW_L) { px(ctx, ox, 0, 'k', 1, 7); px(ctx, ox + 2, 7, 'k', 4, 4); px(ctx, ox + 3, 7, 'm', 2, 3); }
    if (idx === T.OW_R) { px(ctx, ox + 15, 0, 'k', 1, 7); px(ctx, ox + 10, 7, 'k', 4, 4); px(ctx, ox + 11, 7, 'm', 2, 3); }
    return;
  }
  px(ctx, ox, 0, 'k', 16, 7);
  px(ctx, ox, 1, 'N', 16, 3);
  px(ctx, ox, 1, 'O', 16, 1);
  px(ctx, ox, 4, 'B', 16, 2);
  for (let x = 0; x < 16; x += 8) { px(ctx, ox + x, 1, 'E', 1, 5); px(ctx, ox + x + 3, 2, 'k'); }
  if (idx === T.OW_L) { px(ctx, ox, 0, 'k', 1, 7); px(ctx, ox + 2, 7, 'k', 3, 6); px(ctx, ox + 3, 7, 'B', 1, 5); }
  if (idx === T.OW_R) { px(ctx, ox + 15, 0, 'k', 1, 7); px(ctx, ox + 11, 7, 'k', 3, 6); px(ctx, ox + 12, 7, 'B', 1, 5); }
}

function gateTile(ctx, ox) {
  for (let x = 1; x < 16; x += 5) {
    px(ctx, ox + x, 0, 'k', 3, 16);
    px(ctx, ox + x + 1, 0, 'm', 1, 16);
  }
  px(ctx, ox, 6, 'k', 16, 3);
  px(ctx, ox, 7, 'd', 16, 1);
  for (let x = 2; x < 16; x += 5) px(ctx, ox + x, 7, 'y');
}

function blockTile(ctx, ox, r) {
  px(ctx, ox, 0, 'k', 16, 16);
  px(ctx, ox + 1, 1, 'm', 14, 14);
  px(ctx, ox + 1, 1, 's', 14, 1);
  px(ctx, ox + 1, 1, 's', 1, 14);
  px(ctx, ox + 4, 4, 'd', 8, 8);
  px(ctx, ox + 6, 6, 'o', 4, 4);
  px(ctx, ox + 7, 7, 'y', 2, 2);
}

export function tilesetSheet(theme, seed = 7) {
  const r = rng(seed + theme.length * 31);
  return sheet(16, 16, T.COUNT, (ctx, ox, i) => {
    if (i <= T.IN_C) {
      if (theme === 'forest') forestTile(ctx, ox, i, r);
      else if (theme === 'cave') caveTile(ctx, ox, i, r);
      else castleTile(ctx, ox, i, r);
    } else if (i <= T.OW_R) oneWay(ctx, ox, i, theme);
    else if (i === T.GATE) gateTile(ctx, ox);
    else blockTile(ctx, ox, r);
  });
}

// ------------------------------------------------------------------ lava
export function lavaSheets() {
  const surf = sheet(16, 16, 1, (ctx) => {
    px(ctx, 0, 0, 'r', 16, 16);
    for (let x = 0; x < 16; x++) {
      const h = 2 + Math.round(Math.sin(x * 0.8) * 1.5);
      px(ctx, x, 3 - h + 2, 'y', 1, 2);
      px(ctx, x, 5 - h + 2, 'o', 1, 3);
    }
    px(ctx, 3, 10, 'o', 2, 1); px(ctx, 11, 13, 'o', 2, 1); px(ctx, 8, 8, 'O');
  });
  const deep = sheet(16, 16, 1, (ctx) => {
    px(ctx, 0, 0, 'r', 16, 16);
    px(ctx, 0, 8, 'R', 16, 8);
    px(ctx, 4, 4, 'o', 2, 1); px(ctx, 12, 11, 'o', 1, 1); px(ctx, 7, 13, 'R', 3, 1);
  });
  return { surf, deep };
}

// ------------------------------------------------------------------ decorações
export function decorSheets() {
  const out = {};
  const add = (key, w, h, draw, frames = 1) => { out[key] = sheet(w, h, frames, draw); };

  add('bush', 20, 12, (ctx) => {
    const c = makeCanvas(20, 12);
    for (let y = 0; y < 12; y++) for (let x = 0; x < 20; x++) {
      const d = Math.min(Math.hypot((x - 6) / 6, (y - 7) / 5), Math.hypot((x - 13) / 6.5, (y - 6) / 6));
      if (d < 1 && y < 12) px(c.ctx, x, y, d < 0.55 && y < 7 ? 'l' : d < 0.8 ? 'g' : 'G');
    }
    px(c.ctx, 5, 4, 'r'); px(c.ctx, 14, 3, 'r'); px(c.ctx, 10, 6, 'y');
    outline(c.canvas);
    ctx.drawImage(c.canvas, 0, 0);
  });
  add('flowers', 12, 8, (ctx) => {
    blit(ctx, ['.y.....w....', 'yry...wpw.o.', '.y..g..w.oyo', '.g..g..g..o.', '.g.g...g..g.', 'gG.g..gG..g.', 'GgGgg.Gg.gG.', '............']);
  });
  add('mushroom', 10, 9, (ctx) => {
    blit(ctx, ['..kkkkk...', '.krwrrrk..', 'krrrrwrrk.', 'kkkkkkkkk.', '...kwk....', '...kwk.kk.', '...kwk.kok', '..kkwkkkwk', '..........']);
  });
  add('rock', 12, 7, (ctx) => {
    blit(ctx, ['...kkkk.....', '..ksssmk....', '.ksssmmmkk..', 'ksssmmmmmmk.', 'kmmmmmmmddk.', 'kkkkkkkkkkk.', '............']);
  });
  add('tree', 48, 72, (ctx) => {
    const c = makeCanvas(48, 72);
    const g = c.ctx;
    px(g, 20, 36, 'E', 8, 36);
    px(g, 21, 36, 'B', 4, 36);
    px(g, 22, 36, 'N', 1, 36);
    px(g, 16, 66, 'E', 16, 6);
    px(g, 14, 69, 'E', 20, 3);
    const r = rng(42);
    const blobs = [[24, 20, 18], [12, 30, 11], [36, 30, 11], [24, 8, 11], [16, 16, 9], [33, 15, 9]];
    for (let y = 0; y < 44; y++) for (let x = 0; x < 48; x++) {
      let inside = false;
      let shade = 0;
      for (const [bx, by, br] of blobs) {
        const d = Math.hypot(x - bx, y - by) / br;
        if (d < 1) { inside = true; shade = Math.max(shade, 1 - d + (by - y) / 60); }
      }
      if (inside) px(g, x, y, shade > 0.55 ? 'l' : shade > 0.25 ? 'g' : 'G');
    }
    for (let i = 0; i < 40; i++) px(g, Math.floor(r() * 48), Math.floor(r() * 40), 'G');
    outline(c.canvas);
    ctx.drawImage(c.canvas, 0, 0);
  });
  add('sign', 14, 16, (ctx) => {
    blit(ctx, ['kkkkkkkkkkkkk.', 'kNNNNNNNNNNNk.', 'kNkkNkkkNkkNk.', 'kNNNNNNNNNNNk.', 'kNkkkNkkNkkNk.', 'kBBBBBBBBBBBk.', 'kkkkkkkkkkkkk.', '.....kBk......', '.....kBk......', '.....kBk......', '.....kBk......', '.....kBk......', '....kkBkk.....', '...kBBBBBk....', '...kkkkkkk....', '..............']);
  });
  // caverna
  add('crystal', 12, 16, (ctx) => {
    blit(ctx, ['.....k......', '....kak.....', '....kwak....', '...kwaak..k.', '...kwaak.kak', '.k.kwaakkwak', 'kakkwaakkwak', 'kwakwaakkwak', 'kwakwaacbwak', 'kwakwaacbaak', 'kwaacaacbaak', 'kwaacaacbacb', 'kkkkkkkkkkkk', '.kmmmmmmmmk.', '..kkkkkkkk..', '............']);
  });
  add('crystalP', 12, 16, (ctx) => {
    blit(ctx, ['.....k......', '....kUk.....', '....kwUk....', '...kwUUk..k.', '...kwUUk.kUk', '.k.kwUUkkwUk', 'kUkkwUUkkwUk', 'kwUkwUUkkwUk', 'kwUkwUUVPwUk', 'kwUkwUUVPUUk', 'kwUUVUUVPUUk', 'kwUUVUUVPUVP', 'kkkkkkkkkkkk', '.kmmmmmmmmk.', '..kkkkkkkk..', '............']);
  });
  add('glowshroom', 10, 9, (ctx) => {
    blit(ctx, ['..kkkkk...', '.kaawaak..', 'kaaaaaaak.', 'kkkkkkkkk.', '...kwk....', '...kwk.kk.', '...kwk.kck', '..kkwkkkwk', '..........']);
  });
  add('bones', 14, 7, (ctx) => {
    blit(ctx, ['....kkk.......', '...kwwwk......', '...kwKwk..k.k.', '...kwwwk.kwkwk', 'kk..kkk.kwwwwk', 'kwkkkkkkkwkkk.', '.kwwwwwwwk....']);
  });
  add('pillar', 16, 48, (ctx) => {
    const r = rng(5);
    for (let y = 0; y < 48; y++) {
      const w = 6 + Math.round(Math.sin(y * 0.3) * 1.5 + (y > 40 ? (y - 40) * 0.6 : 0));
      for (let x = 8 - w; x < 8 + w; x++) px(ctx, x, y, x < 8 - w + 2 ? 'm' : r() < 0.15 ? 'D' : 'd');
    }
    outline(ctx.canvas);
  });
  // castelo
  add('torch', 8, 18, (ctx, ox, i) => {
    px(ctx, ox + 2, 8, 'k', 4, 10);
    px(ctx, ox + 3, 9, 'B', 2, 8);
    px(ctx, ox + 1, 7, 'k', 6, 3);
    px(ctx, ox + 2, 8, 'm', 4, 1);
    const f = i ? ['.oy.', 'oyyo', 'oywo', '.yo.', '.o..'] : ['..o.', '.oyo', 'oywo', 'oyyo', '.oo.'];
    blit(ctx, f, ox + 2, 2);
    px(ctx, ox + 3, 1 + i, 'o');
  }, 2);
  add('banner', 14, 30, (ctx) => {
    px(ctx, 0, 0, 'k', 14, 3);
    px(ctx, 1, 1, 'Y', 12, 1);
    for (let y = 3; y < 28; y++) {
      const inset = y > 22 ? Math.abs(y - 22) : 0;
      for (let x = 1 + 0; x < 13; x++) {
        if (y > 22 && (x < 1 + inset || x > 12 - inset)) continue;
        px(ctx, x, y, x === 1 || x === 12 ? 'k' : x < 4 ? 'R' : 'r');
      }
    }
    blit(ctx, ['..yy..', '.yyyy.', 'yykkyy', 'yykkyy', '.yyyy.', '..yy..'], 4, 9);
    px(ctx, 6, 28, 'k', 2, 2);
  });
  add('chain', 6, 32, (ctx) => {
    for (let y = 0; y < 32; y += 4) {
      if ((y / 4) % 2 === 0) { px(ctx, 1, y, 'k', 4, 4); px(ctx, 2, y + 1, 'm', 2, 2); }
      else { px(ctx, 2, y, 'k', 2, 4); px(ctx, 2, y + 1, 's', 1, 2); }
    }
  });
  add('window', 32, 48, (ctx) => {
    // arco gótico com vitral
    for (let y = 0; y < 48; y++) for (let x = 0; x < 32; x++) {
      const cx = x - 15.5;
      const inArch = y > 14 ? Math.abs(cx) < 14 : Math.hypot(Math.abs(cx) + 6, y - 15) < 20;
      const inGlass = y > 15 ? Math.abs(cx) < 11 && y < 45 : Math.hypot(Math.abs(cx) + 6, y - 16) < 17;
      if (!inArch) continue;
      if (!inGlass) { px(ctx, x, y, 'm'); continue; }
      const pane = (Math.floor(x / 6) + Math.floor(y / 8)) % 3;
      px(ctx, x, y, pane === 0 ? 'n' : pane === 1 ? 'b' : 'p');
      if (x % 6 === 0 || y % 8 === 0) px(ctx, x, y, 'k');
    }
    px(ctx, 2, 45, 's', 28, 3);
    outline(ctx.canvas);
  });
  return out;
}

// ------------------------------------------------------------------ fundos
const BG_W = 256;
const BG_H = 240;

function bands(ctx, colors, h = BG_H) {
  const bh = h / colors.length;
  const w = ctx.canvas.width;
  colors.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, Math.floor(i * bh), w, Math.ceil(bh) + 1);
    // pontilhado na transição (dithering)
    if (i > 0) {
      ctx.fillStyle = c;
      for (let x = 0; x < w; x += 2) ctx.fillRect(x + ((i % 2)), Math.floor(i * bh) - 1, 1, 1);
    }
  });
}

function ridge(ctx, color, baseY, amp, freqs, seed, h = BG_H) {
  ctx.fillStyle = PAL[color] || color;
  const r = rng(seed);
  const ph = freqs.map(() => r() * Math.PI * 2);
  for (let x = 0; x < BG_W; x++) {
    let y = baseY;
    freqs.forEach((f, i) => { y += Math.sin((x / BG_W) * Math.PI * 2 * f + ph[i]) * amp / (i + 1); });
    ctx.fillRect(x, Math.round(y), 1, h - Math.round(y));
  }
}

function layer(draw, w = BG_W) {
  const { canvas, ctx } = makeCanvas(w, BG_H);
  draw(ctx);
  return { canvas, frameW: w, frameH: BG_H, count: 1 };
}

export function backgroundSheets() {
  const out = {};
  // FLORESTA
  out.bg_forest_0 = layer((ctx) => {
    bands(ctx, ['#2b56a8', '#3b6fd0', '#41a6f6', '#5cc0f8', '#86d8f8', '#b8ecf6']);
    const r = rng(3);
    for (let i = 0; i < 5; i++) {
      const cx = Math.floor(r() * BG_W);
      const cy = 20 + Math.floor(r() * 70);
      for (let k = 0; k < 4; k++) {
        const w = 18 + Math.floor(r() * 16);
        ctx.fillStyle = '#f4f4f4';
        ctx.fillRect((cx + k * 9) % BG_W, cy - (k % 2) * 4, w, 6);
        ctx.fillStyle = '#d8e3ec';
        ctx.fillRect((cx + k * 9) % BG_W, cy + 4 - (k % 2) * 4, w, 2);
      }
    }
  });
  out.bg_forest_1 = layer((ctx) => {
    ridge(ctx, '#5d7fb0', 120, 30, [2, 5, 9], 11);
    ridge(ctx, '#4a6a9a', 150, 18, [3, 7], 12);
  });
  out.bg_forest_2 = layer((ctx) => {
    const r = rng(21);
    for (let i = 0; i < 18; i++) {
      const x = Math.floor((i / 18) * BG_W + r() * 8);
      const h = 50 + Math.floor(r() * 40);
      const top = 175 - h;
      for (let y = top; y < 240; y++) {
        const w = Math.max(1, Math.floor(((y - top) / h) * 12));
        ctx.fillStyle = '#257179';
        ctx.fillRect((x - w + BG_W) % BG_W, y, w * 2, 1);
        if (x - w < 0) ctx.fillRect(x - w + BG_W, y, w * 2, 1);
        if (x + w > BG_W) ctx.fillRect(x - w - BG_W, y, w * 2, 1);
      }
    }
    ctx.fillStyle = '#257179';
    ctx.fillRect(0, 175, BG_W, 65);
  });
  out.bg_forest_3 = layer((ctx) => {
    const r = rng(31);
    for (let i = 0; i < 7; i++) {
      const x = Math.floor((i / 7) * BG_W + r() * 10);
      const cy = 120 + Math.floor(r() * 30);
      const rad = 22 + Math.floor(r() * 10);
      ctx.fillStyle = '#163f3a';
      ctx.fillRect(x - 3, cy, 6, 240 - cy);
      for (let y = -rad; y < rad; y++) for (let xx = -rad; xx < rad; xx++) {
        if (xx * xx + y * y * 1.4 < rad * rad) {
          const px0 = (x + xx + BG_W) % BG_W;
          ctx.fillStyle = (y < -rad / 3 && (xx + y) % 5 === 0) ? '#1e6b46' : '#174f40';
          ctx.fillRect(px0, cy + y - 10, 1, 1);
        }
      }
    }
    ctx.fillStyle = '#163f3a';
    ctx.fillRect(0, 200, BG_W, 40);
  });
  // CAVERNA
  out.bg_cave_0 = layer((ctx) => {
    bands(ctx, ['#0b0c14', '#10121e', '#151829', '#1a1e33', '#1f2440', '#1a1e33']);
    const r = rng(8);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = r() < 0.5 ? '#2e5a8a' : '#5d275d';
      ctx.fillRect(Math.floor(r() * BG_W), Math.floor(r() * BG_H), 1, 1);
    }
  });
  out.bg_cave_1 = layer((ctx) => {
    const r = rng(14);
    ctx.fillStyle = '#1f2236';
    for (let i = 0; i < 6; i++) {
      const x = Math.floor((i / 6) * BG_W + r() * 20);
      const w = 14 + Math.floor(r() * 14);
      for (let y = 0; y < BG_H; y++) {
        const ww = w + Math.round(Math.sin(y * 0.05 + i) * 4) + (y > 190 ? (y - 190) * 0.5 : 0) + (y < 30 ? (30 - y) * 0.5 : 0);
        ctx.fillRect(x - ww / 2, y, ww, 1);
        if (x + ww / 2 > BG_W) ctx.fillRect(x - ww / 2 - BG_W, y, ww, 1);
      }
    }
  });
  out.bg_cave_2 = layer((ctx) => {
    const r = rng(19);
    for (let i = 0; i < 14; i++) {
      const x = Math.floor(r() * BG_W);
      const len = 20 + Math.floor(r() * 50);
      const w = 4 + Math.floor(r() * 6);
      for (let y = 0; y < len; y++) {
        const ww = Math.max(1, Math.round(w * (1 - y / len)));
        ctx.fillStyle = '#2a2f47';
        ctx.fillRect(x - ww, y, ww * 2, 1);
      }
    }
    for (let i = 0; i < 12; i++) {
      const x = Math.floor(r() * BG_W);
      const len = 15 + Math.floor(r() * 35);
      const w = 4 + Math.floor(r() * 6);
      for (let y = 0; y < len; y++) {
        const ww = Math.max(1, Math.round(w * (1 - y / len)));
        ctx.fillStyle = '#2a2f47';
        ctx.fillRect(x - ww, BG_H - 1 - y, ww * 2, 1);
      }
      if (r() < 0.6) {
        ctx.fillStyle = r() < 0.5 ? '#41a6f6' : '#8a4f9e';
        ctx.fillRect(x - 1, BG_H - len - 4, 2, 4);
        ctx.fillStyle = '#73eff7';
        ctx.fillRect(x, BG_H - len - 5, 1, 1);
      }
    }
  });
  // CASTELO
  out.bg_castle_0 = layer((ctx) => {
    bands(ctx, ['#0d0e1a', '#1a1c2c', '#251c3a', '#33204a', '#4a2758', '#5d275d']);
    const r = rng(77);
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = r() < 0.2 ? '#ffcd75' : '#f4f4f4';
      ctx.fillRect(Math.floor(r() * BG_W * 2), Math.floor(r() * 150), 1, 1);
    }
    // lua
    for (let y = -14; y <= 14; y++) for (let x = -14; x <= 14; x++) {
      const d = Math.hypot(x, y);
      if (d <= 14) {
        ctx.fillStyle = d > 12.5 ? '#c9d6e3' : (Math.hypot(x - 4, y + 3) < 3 || Math.hypot(x + 5, y - 5) < 2) ? '#c9d6e3' : '#f4f4f4';
        ctx.fillRect(380 + x, 40 + y, 1, 1);
      }
    }
  }, BG_W * 2); // largura dupla: a lua não se repete em telas largas
  out.bg_castle_1 = layer((ctx) => {
    const r = rng(55);
    ctx.fillStyle = '#1b1d33';
    ctx.fillRect(0, 170, BG_W, 70);
    for (let i = 0; i < 7; i++) {
      const x = Math.floor((i / 7) * BG_W + r() * 12);
      const w = 14 + Math.floor(r() * 12);
      const top = 70 + Math.floor(r() * 80);
      ctx.fillStyle = '#1b1d33';
      ctx.fillRect(x, top, w, 240 - top);
      for (let k = 0; k < w; k += 4) ctx.fillRect(x + k, top - 4, 2, 4);
      // telhado cônico
      if (r() < 0.6) for (let y = 0; y < 18; y++) ctx.fillRect(x + y * w / 36, top - 22 + y, w - y * w / 18, 1);
      ctx.fillStyle = '#ffcd75';
      for (let k = 0; k < 3; k++) if (r() < 0.6) ctx.fillRect(x + 4 + Math.floor(r() * (w - 8)), top + 10 + k * 18, 2, 3);
    }
  });
  out.bg_castle_2 = layer((ctx) => {
    // parede interna com janelas em arco recortadas (vê-se o céu por elas)
    ctx.fillStyle = '#20243a';
    ctx.fillRect(0, 0, BG_W, BG_H);
    ctx.fillStyle = '#1a1d30';
    for (let y = 0; y < BG_H; y += 8) {
      ctx.fillRect(0, y, BG_W, 1);
      for (let x = (y / 8) % 2 ? 0 : 8; x < BG_W; x += 16) ctx.fillRect(x, y, 1, 8);
    }
    for (let i = 0; i < 2; i++) {
      const wx = 40 + i * 128;
      for (let y = 40; y < 150; y++) for (let x = -18; x < 18; x++) {
        const inside = y > 70 ? Math.abs(x) < 18 : Math.hypot(Math.abs(x) + 8, y - 70) < 26;
        if (inside) ctx.clearRect(wx + x, y, 1, 1);
      }
      // colunas
      ctx.fillStyle = '#2c3150';
      ctx.fillRect(wx + 52, 0, 16, BG_H);
      ctx.fillStyle = '#353b5e';
      ctx.fillRect(wx + 52, 0, 3, BG_H);
    }
  });
  return out;
}

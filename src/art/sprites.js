// Sprites originais em pixel art, desenhados por código.
// Personagens com várias poses são compostos por partes (cabeça, tronco,
// pernas, braço + espada) para gerar todas as animações com consistência.
import { PAL, makeCanvas, px, blit, mirror, recolor, outline, line, sheet, asciiSheet } from './draw.js';

// =====================================================================
// CAVALEIRO (jogador) — quadros 32x24, personagem centrado em x=16
// =====================================================================
const K_HEAD = [
  '...rr.....',
  '..rrRr....',
  '..kkkkkk..',
  '.kwsssssk.',
  '.kssssssmk',
  '.ksskkkkkk',
  '.kssmKaKak',
  '.kmsssssmk',
  '..kkkkkkk.',
];
const K_TORSO = [
  '.kkkkkkkk.',
  'kssrryrrrk',
  'kmsryyyrrk',
  'kmsrryrrrk',
  '.kkBYBBBk.',
];

function drawLeg(ctx, hipX, hipY, footDx, lift, back) {
  const len = Math.max(1, 3 - lift);
  const c1 = back ? 'd' : 'm';
  const c2 = back ? 'm' : 's';
  for (let r = 0; r < len; r++) {
    const x = hipX + Math.round((footDx * (r + 1)) / len);
    const y = hipY + r;
    px(ctx, x, y, 'k'); px(ctx, x + 1, y, c1); px(ctx, x + 2, y, c2); px(ctx, x + 3, y, 'k');
  }
  const fx = hipX + footDx;
  const by = hipY + len;
  px(ctx, fx, by, 'k'); px(ctx, fx + 1, by, back ? 'E' : 'B', 3, 1); px(ctx, fx + 4, by, 'k');
  px(ctx, fx, by + 1, 'k', 5, 1);
}

const IRON_BLADE = { core: 'w', edge: 's', guard: 'y', guard2: 'Y' };

export function drawSword(ctx, hx, hy, angDeg, len = 10, blade = IRON_BLADE) {
  const a = (angDeg * Math.PI) / 180;
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  // cabo
  line(hx - dx * 2, hy - dy * 2, hx, hy, (x, y) => px(ctx, x, y, 'B'));
  px(ctx, hx - dx * 3, hy - dy * 3, blade.guard);
  // lâmina (núcleo claro + fio sombreado)
  const sx = hx + dx * 2;
  const sy = hy + dy * 2;
  const ex = hx + dx * len;
  const ey = hy + dy * len;
  const ox = Math.round(-dy);
  const oy = Math.round(dx);
  line(sx + ox, sy + oy, ex + ox * 0, ey + oy * 0, (x, y) => px(ctx, x, y, blade.edge));
  line(sx, sy, ex, ey, (x, y) => px(ctx, x, y, blade.core));
  // guarda
  const gx = hx + dx;
  const gy = hy + dy;
  for (let s = -2; s <= 2; s++) px(ctx, gx - dy * s, gy + dx * s, s === 0 ? blade.guard2 : blade.guard);
}

// Escudo do cavaleiro (7x10): aro dourado, face azul com cruz branca.
const K_SHIELD = [
  '.kkkkk.',
  'kyyyyyk',
  'kybwbYk',
  'kbbwbnk',
  'kwwwwwk',
  'kbbwbnk',
  'kbbwbnk',
  '.kbwnk.',
  '..kbk..',
  '...k...',
];

/**
 * Desenha o cavaleiro em um quadro.
 * p = { legs:[backDx, frontDx, backLift, frontLift], bob, lean, crouch, hand:[dx,dy], sword, len, noSword,
 *       shield:[dx,dy] (escudo erguido à frente), backSword (espada baixa atrás do corpo) }
 */
function drawKnight(ctx, ox, p, blade = IRON_BLADE) {
  const bob = p.bob || 0;
  const lean = p.lean || 0;
  const crouch = p.crouch || 0;
  const [bdx, fdx, bl, fl] = p.legs || [0, 0, 0, 0];
  const hipY = 19 + Math.max(0, crouch - 1);
  drawLeg(ctx, ox + 12, hipY, bdx, bl + crouch, true);
  drawLeg(ctx, ox + 15, hipY, fdx, fl + crouch, false);
  const tx = ox + 11 + lean;
  const ty = 14 + bob + crouch;
  if (p.backSword) {
    const { canvas: bl, ctx: bc } = makeCanvas(32, 24);
    drawSword(bc, tx + 3 - ox, ty + 3, 125, 9, blade);
    outline(bl, PAL.k);
    ctx.drawImage(bl, ox, 0);
  }
  blit(ctx, K_TORSO, tx, ty);
  blit(ctx, K_HEAD, tx + (p.headLean || 0), 5 + bob + crouch);

  // Braço da frente + espada em camada própria (com contorno).
  const { canvas: layer, ctx: lc } = makeCanvas(32, 24);
  const shX = tx + 7 - ox;
  const shY = ty + 1;
  const [hdx, hdy] = p.hand || [1, 2];
  const hx = shX + hdx;
  const hy = shY + hdy;
  if (!p.noSword && !p.backSword) drawSword(lc, hx, hy, p.sword ?? -75, p.len || 10, blade);
  line(shX, shY, hx, hy, (x, y) => { px(lc, x, y, 's'); px(lc, x, y + 1, 'm'); });
  px(lc, hx, hy, 'm', 2, 2);
  px(lc, hx, hy, 's');
  if (p.shield) blit(lc, K_SHIELD, shX + p.shield[0], shY + p.shield[1]);
  outline(layer, PAL.k);
  ctx.drawImage(layer, ox, 0);
}

const KNIGHT_POSES = [
  // 0-1 parado (respiração)
  { legs: [0, 0, 0, 0] },
  { legs: [0, 0, 0, 0], bob: 1, hand: [1, 2] },
  // 2-5 caminhada
  { legs: [-2, 2, 0, 0] },
  { legs: [0, 0, 0, 1], bob: 1 },
  { legs: [2, -2, 0, 0] },
  { legs: [0, 0, 1, 0], bob: 1 },
  // 6-9 corrida (inclinado, passada longa)
  { legs: [-3, 3, 0, 0], lean: 1, headLean: 1, sword: -30, hand: [2, 1] },
  { legs: [-1, 1, 0, 2], lean: 1, headLean: 1, bob: 1, sword: -30, hand: [2, 1] },
  { legs: [3, -3, 0, 0], lean: 1, headLean: 1, sword: -30, hand: [2, 1] },
  { legs: [1, -1, 2, 0], lean: 1, headLean: 1, bob: 1, sword: -30, hand: [2, 1] },
  // 10 pulo, 11 queda
  { legs: [-1, 2, 1, 2], sword: -40, hand: [2, 0] },
  { legs: [-2, 1, 0, 0], sword: -110, hand: [0, -1] },
  // 12-14 ataque (preparo, golpe, finalização)
  { legs: [-1, 1, 0, 0], sword: -145, hand: [-2, -1], headLean: -1 },
  { legs: [-2, 3, 0, 0], lean: 1, sword: 0, len: 12, hand: [4, 1] },
  { legs: [-2, 2, 0, 0], lean: 1, sword: 45, len: 11, hand: [3, 2] },
  // 15 dano
  { legs: [1, -1, 0, 1], lean: -1, headLean: -1, sword: -135, hand: [-1, -1] },
  // 16 ajoelhado (morte 1)
  { legs: [-1, 2, 0, 0], crouch: 2, sword: 80, hand: [3, 3], len: 9 },
];

// Poses de defesa (quadros 18-20, depois do quadro 17 "caído").
const KNIGHT_GUARD_POSES = [
  // 18 erguendo o escudo
  { legs: [-1, 1, 0, 0], backSword: true, hand: [2, 1], shield: [0, -3] },
  // 19 defesa firme (base aberta, levemente agachado)
  { legs: [-2, 2, 0, 0], crouch: 1, backSword: true, hand: [3, 0], shield: [1, -5] },
  // 20 impacto bloqueado (recua o corpo)
  { legs: [-1, 2, 0, 0], crouch: 1, lean: -1, headLean: -1, backSword: true, hand: [3, 0], shield: [1, -5] },
];

export function knightSheet(blade = IRON_BLADE) {
  const count = KNIGHT_POSES.length + 1 + KNIGHT_GUARD_POSES.length;
  return sheet(32, 24, count, (ctx, ox, i) => {
    if (i < KNIGHT_POSES.length) {
      drawKnight(ctx, ox, KNIGHT_POSES[i], blade);
      return;
    }
    if (i > KNIGHT_POSES.length) {
      drawKnight(ctx, ox, KNIGHT_GUARD_POSES[i - KNIGHT_POSES.length - 1], blade);
      return;
    }
    // 17: caído (morte 2) — pose parada rotacionada 90°, sem espada.
    const { canvas: src, ctx: sctx } = makeCanvas(32, 24);
    drawKnight(sctx, 0, { legs: [0, 0, 0, 0], noSword: true });
    const { canvas: rot, ctx: rctx } = makeCanvas(24, 32);
    rctx.translate(0, 32);
    rctx.rotate(-Math.PI / 2);
    rctx.drawImage(src, 0, 0);
    ctx.drawImage(rot, ox + 3, 2);
    // espada caída ao lado
    drawSword(ctx, ox + 22, 22, 0, 8, blade);
  });
}

/** Efeito de corte da espada (meia-lua) — 24x24, 3 quadros. cols = [borda, 2ª, 3ª, interna]. */
export function slashSheet(cols = ['w', 'a', 'c', 'b']) {
  return sheet(24, 24, 3, (ctx, ox, i) => {
    const cx = ox + 4;
    const cy = 12;
    const ranges = [[-80, -20], [-75, 60], [10, 75]];
    const [a0, a1] = ranges[i];
    for (let a = a0; a <= a1; a += 2) {
      const r = (a * Math.PI) / 180;
      for (let rad = 14; rad <= 17; rad++) {
        const c = cols[17 - rad];
        if (i === 2 && rad < 16) continue;
        px(ctx, cx + Math.cos(r) * rad, cy + Math.sin(r) * rad, c);
      }
    }
  });
}

// =====================================================================
// INIMIGOS
// =====================================================================
const SLIME_HALVES = [
  ['........', '........', '........', '......kk', '....kkll', '...kllll', '..klwlll', '..klllkl', '.kllllkl', '.kglllll', '.kgggggg', '..kkkkkk'],
  ['........', '........', '........', '........', '........', '....kkkk', '..kkllll', '.klwllll', '.kllllkl', 'kllllllk', 'kggggggg', '.kkkkkkk'],
  ['........', '......kk', '.....kll', '....klll', '....klwl', '...kllll', '...kllkl', '...kllkl', '...kllll', '...kgggl', '....kggg', '....kkkk'],
];
export function slimeSheet(variant = 'green') {
  const map = variant === 'blue' ? { l: 'a', g: 'c', w: 'w' } : variant === 'purple' ? { l: 'V', g: 'P' } : null;
  const frames = SLIME_HALVES.map((h) => {
    let f = mirror(h);
    // linha 8 (olhos) usa 'k' interno — corrige a 2ª metade espelhada
    if (map) f = recolor(f, map);
    return f;
  });
  return asciiSheet(frames);
}

const BAT_HALVES = [
  ['k.......', 'kk......', 'kpk.....', 'kppk.k..', '.kppkpkk', '.kpppprp', '..kppppp', '...kkppp', '.....kpw', '......kk', '........', '........'],
  ['........', '........', '........', '.....k..', 'kkk.kpkk', 'kpppkprp', '.kpppppp', '..kkkppp', '.....kpw', '......kk', '........', '........'],
  ['........', '........', '........', '.....k..', '....kpkk', '...kpprp', '.kkppppp', 'kpppkppp', 'kppk.kpw', 'kpk...kk', 'kk......', 'k.......'],
];
export function batSheet() {
  return asciiSheet(BAT_HALVES.map((h) => mirror(h)));
}

const GOBLIN_BASE = [
  '................',
  '......kkkk......',
  '.....kNNNNk.....',
  '....kNNNNNNk....',
  'kk.kggggggggk.kk',
  '.kgggggggggykgk.',
  '..kggggggggggk..',
  '...kgggggkkkgk..',
  '....kkggggggk...',
  '....kBBNNBBk....',
  '...kgkBNNBkgk...',
  '...kgkBBBBkgk...',
  '....kkNNNNkk....',
  '.....kBk.kBk....',
  '.....kBk.kBk....',
  '....kkkk.kkkk...',
];
const GOBLIN_LEGS2 = ['....kBk...kBk...', '....kBk...kBk...', '...kkkk...kkkk..'];
export function goblinSheet() {
  return sheet(16, 16, 3, (ctx, ox, i) => {
    const rows = GOBLIN_BASE.slice();
    if (i === 1) rows.splice(13, 3, ...GOBLIN_LEGS2);
    blit(ctx, rows, ox, 0);
    if (i < 2) {
      // adaga erguida
      px(ctx, ox + 13, 6, 'w'); px(ctx, ox + 13, 7, 's'); px(ctx, ox + 13, 8, 's');
      px(ctx, ox + 12, 9, 'y', 3, 1); px(ctx, ox + 13, 10, 'B');
    } else {
      // investida com adaga à frente
      px(ctx, ox + 13, 10, 'B'); px(ctx, ox + 14, 9, 'y', 1, 3);
      px(ctx, ox + 15, 10, 'w');
    }
  });
}

const SKELETON_BASE = [
  '................',
  '.....kkkkkk.....',
  '....kwwwwwwk....',
  '...kwwwwwwwwk...',
  '...kwwwwKKwKk...',
  '...kwwwwKrwKk...',
  '...kswwwwwwwk...',
  '....kswkwkwk....',
  '.....kkkkkk.....',
  '.......kwk......',
  '.....kkwwwkk....',
  '....kwkwkwkwk...',
  '....kwkwwwkwk...',
  '....kwkwkwkwk...',
  '.....kkwwwkk....',
  '......kwkwk.....',
  '......kw.wk.....',
  '......kw.wk.....',
  '......kw.wk.....',
  '.....kkk.kkk....',
];
const SKELETON_LEGS2 = ['.....kw...wk....', '.....kw...wk....', '....kw.....wk...', '...kkk.....kkk..'];
export function skeletonSheet() {
  return sheet(16, 20, 3, (ctx, ox, i) => {
    const rows = SKELETON_BASE.slice();
    if (i === 1) rows.splice(16, 4, ...SKELETON_LEGS2);
    blit(ctx, rows, ox, 0);
    if (i === 2) {
      // braço erguido segurando um osso
      px(ctx, ox + 12, 10, 'w'); px(ctx, ox + 13, 9, 'w'); px(ctx, ox + 13, 8, 'w');
      px(ctx, ox + 12, 5, 'w', 1, 1); px(ctx, ox + 13, 6, 'w'); px(ctx, ox + 14, 7, 'w'); px(ctx, ox + 15, 6, 'w');
      px(ctx, ox + 11, 5, 'w'); px(ctx, ox + 14, 5, 'w');
    }
  });
}

const KNIGHT_E_BASE = [
  '.......k........',
  '......kmk.......',
  '.....kkkkkk.....',
  '....kmmmmmmk....',
  '...kmdmmmmmmk...',
  '...kmdkkkkkkk...',
  '...kmdkrkrkkk...',
  '...kmddddddmk...',
  '....kkkkkkkk....',
  '...kmmkppppkk...',
  '..kmdmkpYYpkmk..',
  '..kmdmkpYYpkmk..',
  '..kmdmkppppkmk..',
  '...kkkkddddkk...',
  '....kdmk.kmdk...',
  '....kdmk.kmdk...',
  '....kdmk.kmdk...',
  '....kdmk.kmdk...',
  '...kddmk.kmddk..',
  '...kkkkk.kkkkk..',
];
const KNIGHT_E_LEGS2 = ['....kdmk..kmdk..', '...kdmk...kmdk..', '...kdmk....kmdk.', '..kddmk....kmddk', '..kkkkk....kkkkk'];
export function darkKnightSheet() {
  return sheet(20, 22, 3, (ctx, ox, i) => {
    const rows = KNIGHT_E_BASE.slice();
    if (i === 1) rows.splice(15, 5, ...KNIGHT_E_LEGS2);
    blit(ctx, rows, ox, 2);
    const { canvas: layer, ctx: lc } = makeCanvas(20, 22);
    if (i < 2) {
      // espadão erguido
      line(14, 13, 14, 2, (x, y) => px(lc, x, y, 's'));
      line(15, 12, 15, 3, (x, y) => px(lc, x, y, 'w'));
      px(lc, 12, 13, 'y', 5, 1);
      px(lc, 14, 14, 'B', 2, 2);
    } else {
      // estocada
      line(13, 13, 19, 13, (x, y) => px(lc, x, y, 'w'));
      line(13, 14, 19, 14, (x, y) => px(lc, x, y, 's'));
      px(lc, 13, 11, 'y', 1, 5);
      px(lc, 11, 13, 'B', 2, 2);
    }
    outline(layer);
    ctx.drawImage(layer, ox, 0);
  });
}

const MAGE_BASE = [
  '......kkk.......',
  '.....kpppk......',
  '....kpppppk.....',
  '...kpppppppk....',
  '...kppKKKKpk....',
  '...kpKKyKyKk....',
  '...kpKKKKKKk....',
  '....kpppppk.....',
  '...kPpppppPk....',
  '..kPPpppppPPk...',
  '..kPpppyppPpk...',
  '..kPpppyppPpk...',
  '..kPpppppppPk...',
  '..kPPppppppPk...',
  '..kPPpppppPPk...',
  '.kPPPpppppPPPk..',
  '.kPPppppppPPPk..',
  '.kPpppppppppPk..',
  'kPpPpPpPpPpPpPk.',
  'kk.kk.kk.kk.kk..',
];
export function mageSheet() {
  return sheet(16, 20, 3, (ctx, ox, i) => {
    blit(ctx, MAGE_BASE, ox, 0);
    const lift = i === 2 ? -2 : 0;
    // cajado
    for (let y = 4 + lift; y < 20; y++) px(ctx, ox + 13, y, y % 3 === 0 ? 'E' : 'B');
    px(ctx, ox + 12, 11, 'k'); px(ctx, ox + 12, 12, 'k');
    const orb = i === 2 ? ['w', 'y'] : i === 1 ? ['y', 'o'] : ['o', 'r'];
    px(ctx, ox + 12, 1 + lift, 'k', 3, 1); px(ctx, ox + 12, 5 + lift, 'k', 3, 1);
    px(ctx, ox + 11, 2 + lift, 'k', 1, 3); px(ctx, ox + 15, 2 + lift, 'k', 1, 3);
    px(ctx, ox + 12, 2 + lift, orb[1], 3, 3);
    px(ctx, ox + 13, 3 + lift, orb[0]);
  });
}

// =====================================================================
// CHEFE — Malvorn, o Rei Lich (48x48)
// quadros: 0-1 flutuando, 2 conjurando, 3 atordoado, 4 investida
// =====================================================================
function drawLich(ctx, ox, pose) {
  const { canvas: c, ctx: g } = makeCanvas(48, 48);
  const cx = 24;
  const headY = pose === 3 ? 7 : 5;
  // manto (trapézio)
  for (let y = 17; y < 46; y++) {
    const t = (y - 17) / 28;
    const half = Math.round(8 + t * 9);
    for (let x = cx - half; x < cx + half; x++) {
      let col = 'p';
      if (x < cx - half + 3) col = 'R';
      else if (x > cx + half - 4) col = 'P';
      if (Math.abs(x - cx + 0.5) < 2 && y > 22) col = 'R';
      g.fillStyle = PAL[col];
      g.fillRect(x, y, 1, 1);
    }
  }
  // barra esfarrapada (alterna entre quadros)
  const phase = pose === 1 ? 2 : 0;
  for (let x = cx - 17; x < cx + 17; x++) {
    const tooth = ((x + phase) % 4 < 2) ? 2 : 0;
    g.clearRect(x, 44 - tooth, 1, 4);
  }
  // gola e broche
  for (let x = cx - 10; x < cx + 10; x++) { g.fillStyle = PAL.R; g.fillRect(x, 17, 1, 2); }
  px(g, cx - 2, 18, 'y', 4, 3); px(g, cx - 1, 19, 'r', 2, 1);
  // runas brilhantes no manto
  [[cx - 7, 30], [cx + 5, 33], [cx - 4, 38], [cx + 3, 25]].forEach(([x, y]) => px(g, x, y, 'V', 2, 1));
  // caveira
  for (let y = 0; y < 12; y++) {
    const half = y < 2 ? 5 : y < 8 ? 7 : y < 10 ? 6 : 4;
    for (let x = cx - half; x < cx + half; x++) {
      g.fillStyle = (x < cx - half + 2) ? PAL.s : PAL.w;
      g.fillRect(x, headY + y, 1, 1);
    }
  }
  const eye = pose === 3 ? 'm' : 'a';
  px(g, cx - 5, headY + 4, 'K', 4, 3); px(g, cx + 1, headY + 4, 'K', 4, 3);
  px(g, cx - 4, headY + 5, eye, 2, 1); px(g, cx + 2, headY + 5, eye, 2, 1);
  if (pose !== 3) { px(g, cx - 4, headY + 4, 'w'); px(g, cx + 3, headY + 4, 'w'); }
  px(g, cx - 1, headY + 7, 'K', 2, 2);
  for (let x = cx - 4; x < cx + 4; x += 2) px(g, x, headY + 10, 'K');
  // coroa
  const cy = headY - 4;
  const tilt = pose === 3 ? 1 : 0;
  px(g, cx - 6, cy + 2 + tilt, 'Y', 12, 2);
  px(g, cx - 6, cy + 2 + tilt, 'y', 12, 1);
  [-6, -2, 2, 5].forEach((dx, i) => px(g, cx + dx, cy - (i % 2 ? 2 : 1) + tilt, 'y', 1, 3 + (i % 2)));
  px(g, cx - 1, cy + 2 + tilt, 'r', 2, 1);
  // braços / mãos ossudas
  const hand = (x, y) => { px(g, x, y, 'w', 3, 2); px(g, x, y + 2, 'w'); px(g, x + 2, y + 2, 'w'); };
  if (pose === 2) {
    // conjurando: mãos erguidas com chamas
    line(cx - 9, 20, cx - 15, 8, (x, y) => px(g, x, y, 'p', 3, 2));
    line(cx + 8, 20, cx + 14, 8, (x, y) => px(g, x, y, 'p', 3, 2));
    hand(cx - 17, 6); hand(cx + 14, 6);
    px(g, cx - 17, 2, 'o', 3, 3); px(g, cx - 16, 1, 'y'); px(g, cx + 14, 2, 'o', 3, 3); px(g, cx + 15, 1, 'y');
  } else if (pose === 4) {
    // investida: braços para baixo
    line(cx - 9, 20, cx - 13, 36, (x, y) => px(g, x, y, 'p', 3, 2));
    line(cx + 8, 20, cx + 12, 36, (x, y) => px(g, x, y, 'p', 3, 2));
    hand(cx - 15, 37); hand(cx + 12, 37);
  } else {
    const dy = pose === 1 ? 1 : 0;
    line(cx - 9, 20, cx - 16, 28 + dy, (x, y) => px(g, x, y, 'p', 3, 2));
    line(cx + 8, 20, cx + 15, 28 + dy, (x, y) => px(g, x, y, 'p', 3, 2));
    hand(cx - 18, 29 + dy); hand(cx + 15, 29 + dy);
  }
  outline(c, PAL.k);
  if (pose === 3) {
    // estrelas de tontura são um efeito separado; escurece levemente
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(40,20,60,0.25)';
    g.fillRect(0, 0, 48, 48);
  }
  ctx.drawImage(c, ox, 0);
}
export function lichSheet() {
  return sheet(48, 48, 5, (ctx, ox, i) => drawLich(ctx, ox, i));
}

/** Aura do escudo mágico do chefe (anel translúcido). */
export function auraSheet() {
  return sheet(60, 60, 2, (ctx, ox, i) => {
    for (let y = 0; y < 60; y++) {
      for (let x = 0; x < 60; x++) {
        const d = Math.hypot(x - 29.5, y - 29.5);
        if (d < 25 || d > 29) continue;
        const ang = Math.atan2(y - 29.5, x - 29.5);
        const band = Math.sin(ang * 6 + i * 1.2) > 0.2;
        ctx.fillStyle = d > 28 ? (band ? 'rgba(195,122,214,0.9)' : 'rgba(115,239,247,0.6)') : 'rgba(138,79,158,0.35)';
        ctx.fillRect(ox + x, y, 1, 1);
      }
    }
  });
}

// =====================================================================
// PROJÉTEIS E ARMADILHAS
// =====================================================================
export function boneSheet() {
  return asciiSheet([[
    '........',
    '.ww.....',
    '.wsw....',
    '..wsw...',
    '...wsw..',
    '....wsw.',
    '.....ww.',
    '........',
  ]]);
}

export function fireballSheet() {
  return sheet(10, 10, 2, (ctx, ox, i) => {
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        const d = Math.hypot(x - 4.5, y - 4.5) + (i ? ((x * 7 + y * 3) % 3) * 0.35 : ((x * 3 + y * 5) % 3) * 0.35);
        let c = null;
        if (d < 1.8) c = 'w';
        else if (d < 2.8) c = 'y';
        else if (d < 3.8) c = 'o';
        else if (d < 4.6) c = 'r';
        if (c) px(ctx, ox + x, y, c);
      }
    }
  });
}

export function magicBoltSheet() {
  return sheet(10, 10, 2, (ctx, ox, i) => {
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        const d = Math.hypot(x - 4.5, y - 4.5) + ((x + y + i) % 2) * 0.4;
        let c = null;
        if (d < 1.8) c = 'w';
        else if (d < 2.8) c = 'U';
        else if (d < 3.8) c = 'V';
        else if (d < 4.6) c = 'p';
        if (c) px(ctx, ox + x, y, c);
      }
    }
  });
}

export function shockwaveSheet() {
  return sheet(16, 16, 2, (ctx, ox, i) => {
    for (let x = 0; x < 16; x++) {
      const h = Math.round(6 + Math.sin((x + i * 3) * 0.8) * 3 + (x > 3 && x < 12 ? 4 : 0));
      for (let y = 16 - h; y < 16; y++) {
        const t = (y - (16 - h)) / h;
        px(ctx, ox + x, y, t < 0.2 ? 'w' : t < 0.5 ? 'U' : t < 0.8 ? 'V' : 'p');
      }
    }
  });
}

export function stalactiteSheet() {
  return asciiSheet([[
    'kkkkkkkkkk',
    'kdmmmsmmdk',
    'kdmmsmmdk.',
    '.kdmsmmdk.',
    '.kdmsmmk..',
    '.kdmsmdk..',
    '..kmsmdk..',
    '..kmsmk...',
    '..kdsmk...',
    '...kmdk...',
    '...kmk....',
    '...kmk....',
    '...ksk....',
    '....k.....',
    '....k.....',
    '..........',
  ]]);
}

export function spikesSheet(theme) {
  const tip = theme === 'castle' ? ['w', 's', 'm'] : theme === 'cave' ? ['s', 'm', 'd'] : ['w', 's', 'm'];
  const { canvas, ctx } = makeCanvas(16, 8);
  for (let i = 0; i < 4; i++) {
    const x0 = i * 4;
    for (let r = 0; r < 7; r++) {
      const w = r < 2 ? 1 : r < 4 ? 2 : r < 6 ? 3 : 4;
      const start = x0 + (r < 4 ? 1 : 0);
      for (let k = 0; k < w; k++) px(ctx, start + k, r + 1, k === 0 ? tip[0] : k === w - 1 ? tip[2] : tip[1]);
    }
  }
  outline(canvas);
  px(ctx, 0, 7, 'd', 16, 1);
  return { canvas, frameW: 16, frameH: 8, count: 1 };
}

// =====================================================================
// ITENS
// =====================================================================
export function coinSheet() {
  const f0 = ['..kkkk..', '.kyyyyk.', 'kyywyyYk', 'kywyyyYk', 'kyyyyyYk', 'kyyyyYYk', '.kYYYYk.', '..kkkk..'];
  const f1 = ['...kk...', '..kyyk..', '.kywyYk.', '.kwyyYk.', '.kyyyYk.', '.kyyYYk.', '..kYYk..', '...kk...'];
  const f2 = ['...kk...', '...kk...', '...yk...', '...yk...', '...yk...', '...Yk...', '...kk...', '...kk...'];
  const f3 = f1.map((r) => r.split('').reverse().join(''));
  return asciiSheet([f0, f1, f2, f3]);
}

export function gemSheet() {
  const base = ['..kkkkkk..', '.kwwaaack.', 'kwaaaaccck', 'kkkkkkkkkk', '.kaaacccbk', '..kaaccbk.', '...kacbk..', '....kbk...', '.....k....', '..........'];
  const shine = base.map((r, j) => (j === 1 ? '.kwwwwack.' : j === 2 ? 'kwwaaaccck' : r));
  return asciiSheet([base, base, shine, base]);
}

export function heartSheet() {
  const f = ['.kk...kk.', 'kHrk.krrk', 'kHwrkrrrk', 'krrrrrrRk', '.krrrrRk.', '..krrRk..', '...kRk...', '....k....'];
  return asciiSheet([f]);
}

export function oneUpSheet() {
  const f = [
    '.....rr.....',
    '....rrRr....',
    '..kkkkkkkk..',
    '.kywyyyyyYk.',
    '.kyyyyyyyYk.',
    '.kyykkkkkkk.',
    '.kyykKwKwKk.',
    '.kYyyyyyyYk.',
    '..kYYYYYYk..',
    '...kkkkkk...',
  ];
  return asciiSheet([f]);
}

/** Bandeira de checkpoint: 0 inativa, 1-2 ativa tremulando. */
export function checkpointSheet() {
  return sheet(16, 28, 3, (ctx, ox, i) => {
    // base de pedra
    px(ctx, ox + 1, 24, 'k', 9, 4);
    px(ctx, ox + 2, 25, 'm', 7, 2);
    px(ctx, ox + 2, 25, 's', 7, 1);
    // mastro
    px(ctx, ox + 4, 2, 'k', 3, 23);
    px(ctx, ox + 5, 2, i ? 'y' : 's', 1, 22);
    px(ctx, ox + 4, 0, 'k', 3, 3);
    px(ctx, ox + 5, 1, i ? 'y' : 'm');
    // bandeira
    const color = i ? ['r', 'R', 'y'] : ['m', 'd', 's'];
    const top = i ? 3 : 14;
    const h = 8;
    for (let x = 0; x < 9; x++) {
      const wave = i === 0 ? Math.floor(x / 3) : Math.round(Math.sin((x + i * 2) * 0.9));
      for (let y = 0; y < h - (i === 0 ? Math.floor(x / 2) : 0); y++) {
        const edge = y === 0 || y === h - 1 - (i === 0 ? Math.floor(x / 2) : 0) || x === 8;
        px(ctx, ox + 7 + x, top + y + wave, edge ? 'k' : (y > h / 2 ? color[1] : color[0]));
      }
    }
    if (i) { px(ctx, ox + 10, top + 3 + Math.round(Math.sin(4.5)), color[2], 2, 2); }
  });
}

/** Portal mágico de saída (24x32, 4 quadros). */
export function portalSheet() {
  return sheet(24, 32, 4, (ctx, ox, i) => {
    const cols = ['K', 'p', 'P', 'V', 'U', 'a', 'w'];
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 24; x++) {
        const nx = (x - 11.5) / 11;
        const ny = (y - 15.5) / 15.5;
        const d = Math.sqrt(nx * nx + ny * ny);
        if (d > 1) continue;
        const ang = Math.atan2(ny, nx);
        const v = d * 6 + Math.sin(ang * 3 + i * (Math.PI / 2) + d * 6) * 0.9;
        let idx = Math.floor((v + i * 0.5) % cols.length);
        if (d > 0.88) idx = 1;
        if (d < 0.18) idx = 6;
        px(ctx, ox + x, y, cols[Math.abs(idx)]);
      }
    }
    // moldura de pedra
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 24; x++) {
        const nx = (x - 11.5) / 11;
        const ny = (y - 15.5) / 15.5;
        const d = Math.sqrt(nx * nx + ny * ny);
        if (d > 1 && d < 1.12) px(ctx, ox + x, y, 'k');
      }
    }
  });
}

// =====================================================================
// PARTÍCULAS E PEQUENOS EFEITOS
// =====================================================================
export function particleSheets() {
  const px2 = makeCanvas(2, 2);
  px(px2.ctx, 0, 0, 'w', 2, 2);
  const spark = makeCanvas(5, 5);
  blit(spark.ctx, ['..w..', '..w..', 'wwwww', '..w..', '..w..']);
  const star = makeCanvas(7, 7);
  blit(star.ctx, ['...y...', '...y...', '..yyy..', 'yyywyyy', '..yyy..', '...y...', '...y...']);
  const dust = makeCanvas(4, 4);
  blit(dust.ctx, ['.ww.', 'wwww', 'wwww', '.ww.']);
  return {
    px: { canvas: px2.canvas, frameW: 2, frameH: 2, count: 1 },
    spark: { canvas: spark.canvas, frameW: 5, frameH: 5, count: 1 },
    star: { canvas: star.canvas, frameW: 7, frameH: 7, count: 1 },
    dust: { canvas: dust.canvas, frameW: 4, frameH: 4, count: 1 },
  };
}

// =====================================================================
// PLATAFORMA MÓVEL (48x10) por tema
// =====================================================================
export function movingPlatformSheet(theme) {
  return sheet(48, 10, 1, (ctx) => {
    const base = theme === 'castle' ? ['s', 'm', 'd'] : theme === 'cave' ? ['N', 'B', 'E'] : ['N', 'B', 'E'];
    px(ctx, 0, 0, 'k', 48, 10);
    px(ctx, 1, 1, base[0], 46, 3);
    px(ctx, 1, 4, base[1], 46, 4);
    px(ctx, 1, 8, base[2], 46, 1);
    px(ctx, 1, 1, theme === 'castle' ? 'w' : 'O', 46, 1);
    for (let x = 0; x < 48; x += 12) {
      px(ctx, x, 1, 'k', 1, 8);
      px(ctx, x + 3, 5, theme === 'castle' ? 'y' : 'm', 2, 2);
      px(ctx, x + 8, 5, theme === 'castle' ? 'y' : 'm', 2, 2);
    }
  });
}

// =====================================================================
// MERCADOR, BARRACA, ÍCONES DA LOJA E EFEITOS DAS ESPADAS
// =====================================================================

/** Mercador encapuzado com barba (16x24, 2 quadros: parado e acenando). */
export function merchantSheet() {
  const BASE = [
    '................',
    '......kkkk......',
    '.....kGGGGk.....',
    '....kGTTTGGk....',
    '....kGkFFkGk....',
    '...kGkFkFFkGk...',
    '...kGkFFFFkGk...',
    '...kGkwwwwkGk...',
    '...kGkwwwwkGk...',
    '..kGGGkwwkGGGk..',
    '..kGTGGkkGGTGk..',
    '.kGTGGGyyGGGTGk.',
    '.kFkGGGyYGGGkFk.',
    '.kkkGGGGGGGGkkk.',
    '...kGBBBBBBGk...',
    '...kGGGGGGGGk...',
    '...kGTGGGGTGk...',
    '...kGGGGGGGGk...',
    '...kGGGTGGGGk...',
    '...kGGGGGGTGk...',
    '...kGGGGGGGGk...',
    '...kkEEkkEEkk...',
    '....kEEk.kEEk...',
    '....kkkk.kkkk...',
  ];
  // quadro 2: braço direito erguido (acenando)
  const WAVE = BASE.map((r) => r.split(''));
  const set = (x, y, c) => { WAVE[y][x] = c; };
  ['.kF.', 'kFFk', '.kGk'].forEach((row, j) => row.split('').forEach((c, i) => { if (c !== '.') set(12 + i, 8 + j, c); }));
  set(13, 12, 'G'); set(14, 12, 'k');
  return asciiSheet([BASE, WAVE.map((r) => r.join(''))]);
}

/** Barraca do mercador (64x44): toldo listrado, balcão com espadas e placa. */
export function stallSheet() {
  return sheet(64, 44, 1, (ctx) => {
    // postes
    px(ctx, 4, 8, 'k', 4, 36); px(ctx, 5, 9, 'N', 2, 35);
    px(ctx, 56, 8, 'k', 4, 36); px(ctx, 57, 9, 'N', 2, 35);
    // toldo listrado com franja
    px(ctx, 0, 2, 'k', 64, 11);
    for (let i = 0; i < 8; i++) px(ctx, 1 + i * 8, 3, i % 2 ? 'w' : 'r', 8, 8);
    px(ctx, 1, 3, 'R', 62, 1);
    for (let i = 0; i < 16; i++) { px(ctx, 1 + i * 4, 11, i % 2 ? 'w' : 'r', 3, 2); px(ctx, 1 + i * 4, 13, 'k', 3, 1); }
    // balcão de madeira
    px(ctx, 2, 28, 'k', 60, 16);
    px(ctx, 3, 29, 'N', 58, 3);
    px(ctx, 3, 32, 'B', 58, 11);
    for (let x = 10; x < 60; x += 12) px(ctx, x, 32, 'E', 1, 11);
    px(ctx, 3, 29, 'O', 58, 1);
    // espadas expostas no balcão
    const blades = [{ core: 'w', edge: 's', guard: 'y', guard2: 'Y' }, { core: 'a', edge: 'c', guard: 'b', guard2: 'n' },
      { core: 'O', edge: 'r', guard: 'y', guard2: 'R' }, { core: 'L', edge: 'y', guard: 'V', guard2: 'P' }];
    blades.forEach((b, i) => drawSword(ctx, 12 + i * 11, 27, -90, 10, b));
    // escudo pendurado e placa com moeda
    blit(ctx, K_SHIELD, 52, 15);
    px(ctx, 24, 36, 'k', 16, 7); px(ctx, 25, 37, 'F', 14, 5);
    blit(ctx, ['.kkk.', 'kyyYk', 'kyYYk', '.kkk.'], 26, 37);
    px(ctx, 32, 38, 'k', 1, 3); px(ctx, 34, 38, 'k', 1, 3); px(ctx, 36, 38, 'k', 1, 3);
  });
}

/** Balão "!" sobre o mercador (8x10, 2 quadros). */
export function talkBubbleSheet() {
  const A = ['.kkkkkk.', 'kwwwwwwk', 'kwwkkwwk', 'kwwkkwwk', 'kwwkkwwk', 'kwwwwwwk', 'kwwkkwwk', '.kkwwkk.', '...kk...', '........'];
  const B = ['........', '.kkkkkk.', 'kwwwwwwk', 'kwwkkwwk', 'kwwkkwwk', 'kwwkkwwk', 'kwwwwwwk', 'kwwkkwwk', '.kkwwkk.', '...kk...'];
  return asciiSheet([A, B]);
}

/** Ícone 16x16 de uma espada (diagonal) para a loja. */
export function swordIcon(blade) {
  return sheet(16, 16, 1, (ctx) => {
    const { canvas: l, ctx: lc } = makeCanvas(16, 16);
    drawSword(lc, 5, 11, -45, 11, blade);
    outline(l, PAL.k);
    ctx.drawImage(l, 0, 0);
  });
}

export function shieldIcons() {
  const big = sheet(16, 16, 1, (ctx) => {
    const { canvas: l, ctx: lc } = makeCanvas(16, 16);
    const S2 = K_SHIELD.map((r) => r.split('').map((c) => c + c).join(''));
    // escala 2x na horizontal e ~1.4x na vertical para preencher o ícone
    S2.forEach((row, j) => blit(lc, [row], 1, 1 + Math.round(j * 1.4)));
    S2.forEach((row, j) => { if (j < S2.length - 1) blit(lc, [row], 1, 2 + Math.round(j * 1.4)); });
    px(lc, 3, 4, 'm', 1, 6); px(lc, 12, 4, 'm', 1, 6); // placas de reforço
    outline(l, PAL.k);
    ctx.drawImage(l, 0, 0);
  });
  const small = asciiSheet([['kkkkk', 'kybYk', 'kwwwk', 'kbwnk', '.kbk.', '..k..']]);
  const broken = asciiSheet([['kkkkk', 'kmdmk', 'kdkdk', 'kmdmk', '.kdk.', '..k..']]);
  const amulet = asciiSheet([[
    '....kkkkkk......',
    '...ky....yk.....',
    '..ky......yk....',
    '..ky......yk....',
    '...ky....yk.....',
    '....kk..kk......',
    '.....kyyk.......',
    '....kyYYyk......',
    '...kyrHHryk.....',
    '...kyHwrrYk.....',
    '...kyrrrRYk.....',
    '....kyrRYk......',
    '.....kyYk.......',
    '......kk........',
    '................',
    '................',
  ]], { dx: 2 });
  return { ic_shield_big: big, ic_shield: small, ic_shield_off: broken, ic_amulet: amulet };
}

/** Onda de luz da Espada Lendária (12x18, 2 quadros). */
export function lightWaveSheet() {
  return sheet(12, 18, 2, (ctx, ox, i) => {
    const cx = ox - 6 + i;
    for (let a = -70; a <= 70; a += 3) {
      const r = (a * Math.PI) / 180;
      for (let rad = 10; rad <= 14; rad++) {
        const c = rad >= 14 ? 'w' : rad >= 12 ? 'y' : rad === 11 ? 'O' : 'Y';
        px(ctx, cx + Math.cos(r) * rad, 9 + Math.sin(r) * (rad - 2), c);
      }
    }
  });
}

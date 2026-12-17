// Protagonista: cavaleiro sombrio em pixel art NATIVO, 32x32 por quadro.
//
// Cada quadro é desenhado pixel a pixel (sem redução de imagem, sem
// antialiasing) a partir de partes: elmo, tronco com túnica e cruz, saia da
// túnica, pernas (IK de 2 ossos), braço com manopla, espada, escudo e manto.
//
// O resultado é separado em CAMADAS (manto, escudo, corpo, espada, braço).
// O build (tools/build-knight.cjs) grava cada camada como PNG em
// assets/sprites/knight/ junto com knight.json (metadados). O jogo carrega os
// PNGs e compõe as camadas em tempo de execução: assim a espada equipada é
// recolorida e, no futuro, armadura, capa, espada e escudo podem ser trocados
// individualmente (ver composeKnightSheet / KNIGHT_RAMPS).
import { makeCanvas, outline } from './draw.js';

export const KNIGHT_FRAME = 32;
const M = 8; // margem de trabalho (detecta partes que sairiam do quadro)
const WORK = KNIGHT_FRAME + M * 2;

// ---------------------------------------------------------------- paleta
export const KNIGHT_PALETTE = {
  K: '#0d0e15', // contorno
  // aço prateado envelhecido
  w: '#e9eef2', l: '#b3bdc6', m: '#7f8a95', d: '#525b66', D: '#333943',
  // visor
  v: '#191c24', x: '#050609',
  // manto azul-marinho
  C: '#41589a', c: '#2c3e75', n: '#1d2a54', N: '#121a3a',
  // túnica branca envelhecida
  t: '#e6dec9', u: '#c2b69b', U: '#958a72',
  // cruz vermelho-escura
  r: '#a3263a', R: '#6a1724',
  // couro e latão
  b: '#6a4428', B: '#3d2615', g: '#c29b48',
  // escudo de aço escuro
  S: '#6b7480', s: '#464e5a', z: '#2b3039',
  // espada (cores-base; recoloridas conforme a espada equipada)
  e: '#f4f4f4', f: '#94b0c2', h: '#ffcd75', H: '#c98a2b', j: '#6b3e2e',
};

/** Rampas de cor por peça: base para trocar a aparência no futuro. */
export const KNIGHT_RAMPS = {
  armor: ['w', 'l', 'm', 'd', 'D'],
  cape: ['C', 'c', 'n', 'N'],
  tunic: ['t', 'u', 'U'],
  cross: ['r', 'R'],
  shield: ['S', 's', 'z'],
  blade: { core: 'e', edge: 'f', guard: 'h', guard2: 'H', grip: 'j' },
};

export const KNIGHT_LAYERS = ['cape', 'shield', 'body', 'sword', 'arm'];

// ---------------------------------------------------------------- utilitários
const col = (ch) => KNIGHT_PALETTE[ch] || ch;

function P(ctx, x, y, ch) {
  if (!ch) return;
  ctx.fillStyle = col(ch);
  ctx.fillRect(Math.round(x) + M, Math.round(y) + M, 1, 1);
}

function stamp(ctx, rows, x, y, flip = false) {
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j];
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '.' || ch === ' ') continue;
      P(ctx, x + (flip ? row.length - 1 - i : i), y + j, ch);
    }
  }
}

/** Linha inteira (Bresenham) entre pontos arredondados. */
function seg(x0, y0, x1, y1, fn) {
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

/** Parte desenhada em canvas próprio e contornada (dá linhas internas nítidas). */
function part(draw) {
  const { canvas, ctx } = makeCanvas(WORK, WORK);
  draw(ctx);
  outline(canvas, KNIGHT_PALETTE.K);
  return canvas;
}

// ---------------------------------------------------------------- peças
// Elmo fechado (8x7), virado para a direita: visor escuro com fenda e respiros.
const HELM = [
  '.lwwlmm.',
  'lwwllmmd',
  'mmmmmmdd',
  'dmvvxxxx',
  'dmlmmvxv',
  'dmlmxmxd',
  '.dmmmdd.',
];

// Tronco (11x9): manto sobre o ombro de trás, túnica branca com cruz vermelha, cinto.
const TORSO = [
  '...DdmmdD..',
  '.CcntttttuU',
  'CcnttrtttuU',
  'CcnrrrrrtuU',
  'CcnttrtttuU',
  'CcnttrtttuU',
  '.cnttRtttuU',
  '.BbbbbbgbbB',
  '.nDttutttuU',
];

// Ombreira da frente (5x4).
const PAULDRON = [
  '.wll.',
  'wllmm',
  'lmmmd',
  '.ddd.',
];

// Escudo de aço escuro (7x10): aro claro, nervuras em cruz, sombra à direita.
const SHIELD = [
  'SSSSSSS',
  'SssSzzS',
  'SSSSSSS',
  'SssSzzS',
  'SssSzzS',
  'SssSzzS',
  '.SsSzS.',
  '.SsSzS.',
  '..SSS..',
  '...S...',
];

/** IK de 2 ossos: joelho sempre para a frente (+x). */
function knee(hx, hy, fx, fy, l1 = 4.8, l2 = 4.8) {
  let dx = fx - hx;
  let dy = fy - hy;
  let d = Math.hypot(dx, dy);
  const maxD = l1 + l2 - 0.01;
  if (d > maxD) { dx *= maxD / d; dy *= maxD / d; d = maxD; }
  const a = Math.atan2(dy, dx);
  const cosB = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const b = Math.acos(Math.max(-1, Math.min(1, cosB)));
  // escolhe o lado que deixa o joelho mais à frente
  const k1 = [hx + Math.cos(a - b) * l1, hy + Math.sin(a - b) * l1];
  const k2 = [hx + Math.cos(a + b) * l1, hy + Math.sin(a + b) * l1];
  return k1[0] >= k2[0] ? k1 : k2;
}

function brush(ctx, x, y, cols) {
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      if (ox !== 0 && oy !== 0) continue; // pincel em "+": membros mais limpos
      P(ctx, x + ox, y + oy, cols[ox + 1]);
    }
  }
}

function drawLeg(ctx, hip, foot, back, kneel = false) {
  const cols = back ? ['m', 'd', 'D'] : ['l', 'm', 'd'];
  const [kx, ky] = kneel ? kneel : knee(hip[0], hip[1], foot[0], foot[1]);
  seg(hip[0], hip[1], kx, ky, (x, y) => brush(ctx, x, y, cols));
  seg(kx, ky, foot[0], foot[1], (x, y) => brush(ctx, x, y, cols));
  // joelheira
  P(ctx, kx + 1, ky, back ? 'm' : 'w');
  P(ctx, kx, ky, back ? 'd' : 'l');
  // bota/sabaton apontando para a frente
  const fx = Math.round(foot[0]);
  const fy = Math.round(foot[1]);
  const c0 = back ? 'd' : 'l';
  const c1 = back ? 'D' : 'm';
  P(ctx, fx - 1, fy + 1, c0); P(ctx, fx, fy + 1, c0); P(ctx, fx + 1, fy + 1, c1);
  P(ctx, fx - 1, fy + 2, c1); P(ctx, fx, fy + 2, c1); P(ctx, fx + 1, fy + 2, c1); P(ctx, fx + 2, fy + 2, back ? 'D' : 'd');
}

/** Saia da túnica em dois painéis que acompanham as pernas. */
function drawSkirt(ctx, tx, ty, bShift, fShift, rows = 5) {
  const y0 = ty + 9;
  for (let r = 0; r < rows; r++) {
    const k = (r + 1) / rows;
    const bx = tx + 1 + Math.round(bShift * k);
    const fx = tx + 5 + Math.round(fShift * k);
    const last = r === rows - 1;
    for (let i = 0; i < 5; i++) {
      if (last && (i % 2 === 1)) continue; // barra rasgada
      P(ctx, bx + i, y0 + r, i === 0 ? 'U' : 'u');
    }
    for (let i = 0; i < 6; i++) {
      if (last && (i % 2 === 0)) continue;
      const c = i === 5 ? 'U' : i === 4 ? 'u' : (r === 2 && i === 2) ? 'u' : 't';
      P(ctx, fx + i, y0 + r, c);
    }
  }
}

/** Espada ornamentada. hx,hy = mão; ang em graus (0 = frente, 90 = para baixo). */
function drawSwordPart(ctx, hx, hy, ang, len = 12) {
  const a = (ang * Math.PI) / 180;
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const ox = -dy;
  const oy = dx;
  // cabo e pomo
  seg(hx - dx * 2, hy - dy * 2, hx, hy, (x, y) => P(ctx, x, y, 'j'));
  P(ctx, hx - dx * 3, hy - dy * 3, 'H');
  // lâmina: núcleo claro + fio
  const sx = hx + dx * 2;
  const sy = hy + dy * 2;
  const ex = hx + dx * len;
  const ey = hy + dy * len;
  seg(sx + ox, sy + oy, ex - dx + ox, ey - dy + oy, (x, y) => P(ctx, x, y, 'f'));
  seg(sx, sy, ex, ey, (x, y) => P(ctx, x, y, 'e'));
  // guarda com pontas curvadas em direção à lâmina
  const gx = hx + dx;
  const gy = hy + dy;
  for (let s = -2; s <= 2; s++) P(ctx, gx + ox * s, gy + oy * s, s === 0 ? 'H' : 'h');
  P(ctx, gx + ox * 2 + dx, gy + oy * 2 + dy, 'H');
  P(ctx, gx - ox * 2 + dx, gy - oy * 2 + dy, 'H');
}

/** Manto: rasterização direta (u ao longo do manto, v na largura). */
function drawCape(ctx, ax, ay, c) {
  const ang = ((c.a ?? 8) * Math.PI) / 180;
  const len = c.len ?? 17;
  const spread = c.spread ?? 5.6;
  const bend = c.bend ?? 0;
  const ph = c.phase ?? 0;
  const dir = [-Math.sin(ang), Math.cos(ang)];
  const perp = [-Math.cos(ang), -Math.sin(ang)]; // lado de fora (costas)
  const notch = (v) => {
    const k = Math.round(v + ph * 3);
    return [0, 1.6, 0.6, 2.4, 0.2, 1.2][((k % 6) + 6) % 6];
  };
  for (let u = 0; u <= len; u += 0.3) {
    const t = u / len;
    const hw = 1.4 + (spread - 1.4) * t;
    const b = bend * t * t;
    const wav = Math.sin(t * 5 + ph) * (c.wave ?? 0.6) * t;
    const cx = ax + dir[0] * u + perp[0] * (b + wav);
    const cy = ay + dir[1] * u + perp[1] * (b + wav);
    for (let v = -hw; v <= hw; v += 0.3) {
      if (u > len - notch(v)) continue;
      let ch;
      if (v > hw - 0.9) ch = 'C';
      else if (v < -hw + 1.1) ch = 'N';
      else ch = Math.sin(v * 1.7 + u * 0.22 + ph) > 0.5 ? 'n' : 'c';
      P(ctx, cx + perp[0] * v, cy + perp[1] * v, ch);
    }
  }
}

// ---------------------------------------------------------------- poses
// t: deslocamento do tronco; head: ajuste do elmo; b/f: tornozelos (pé de
// trás / da frente); hand: mão relativa ao ombro; sword: ângulo; cape: manto;
// shield: 'back' (às costas, no braço de trás) ou [dx,dy] à frente;
// armBehind: braço da espada recolhido atrás do corpo (defesa).
const IDLE_CAPE = { a: 10, len: 17, bend: 0.8, wave: 0.4 };
const B = (o) => ({ t: [0, 0], b: [14, 28], f: [18, 28], hand: [3, 6], sword: 90, len: 11, cape: IDLE_CAPE, shield: 'back', ...o });

export const KNIGHT_POSES = [
  // 0-1 parado (espada apoiada no chão, como nas referências)
  B({}),
  B({ t: [0, 1], cape: { ...IDLE_CAPE, a: 4, phase: 1 } }),
  // 2-5 caminhada
  B({ t: [0, 1], b: [12, 28], f: [20, 28], hand: [3, 4], sword: 62, cape: { a: 14, phase: 0.5, bend: 1 } }),
  B({ t: [0, 0], b: [15, 28], f: [18, 26], hand: [3, 4], sword: 66, cape: { a: 11, phase: 1.5, bend: 0.5 } }),
  B({ t: [0, 1], b: [20, 28], f: [12, 28], hand: [3, 4], sword: 62, cape: { a: 14, phase: 2.5, bend: 1 } }),
  B({ t: [0, 0], b: [17, 26], f: [15, 28], hand: [3, 4], sword: 66, cape: { a: 11, phase: 3.5, bend: 0.5 } }),
  // 6-9 corrida (inclinado, manto esvoaçando para trás)
  B({ t: [1, 1], head: [1, 0], b: [10, 26], f: [22, 28], hand: [3, 3], sword: -58, cape: { a: 74, len: 12, spread: 5, phase: 0, bend: 2, wave: 1 } }),
  B({ t: [1, 0], head: [1, 0], b: [15, 24], f: [18, 28], hand: [3, 3], sword: -62, cape: { a: 80, len: 12, spread: 5, phase: 1.6, bend: -1, wave: 1 } }),
  B({ t: [1, 1], head: [1, 0], b: [22, 28], f: [10, 26], hand: [3, 3], sword: -58, cape: { a: 74, len: 12, spread: 5, phase: 3.2, bend: 2, wave: 1 } }),
  B({ t: [1, 0], head: [1, 0], b: [18, 28], f: [15, 24], hand: [3, 3], sword: -62, cape: { a: 80, len: 12, spread: 5, phase: 4.8, bend: -1, wave: 1 } }),
  // 10 pulo, 11 queda
  B({ t: [0, -1], b: [13, 26], f: [19, 24], hand: [3, 2], sword: -48, cape: { a: 24, len: 16, phase: 0, bend: 1.5, wave: 1 } }),
  B({ t: [0, -1], b: [12, 27], f: [18, 27], hand: [2, 1], sword: -78, len: 9, cape: { a: 124, len: 9, spread: 4.5, phase: 0, bend: 1, wave: 1 } }),
  // 12-14 ataque: preparo (espada atrás da cabeça), golpe, finalização
  B({ t: [-1, 0], head: [-1, 0], b: [12, 28], f: [19, 28], hand: [-2, -2], sword: -135, len: 10, cape: { a: 10, phase: 2 } }),
  B({ t: [2, 1], head: [1, 0], b: [10, 28], f: [23, 28], hand: [3, 4], sword: 52, len: 10, cape: { a: 40, len: 14, phase: 1, bend: 2, wave: 1 } }),
  B({ t: [1, 1], b: [11, 28], f: [22, 28], hand: [2, 6], sword: 82, cape: { a: 22, phase: 3, bend: 1 } }),
  // 15 dano (recua, manto vai para a frente)
  B({ t: [-1, 0], head: [-1, 1], b: [12, 28], f: [17, 27], hand: [-1, -2], sword: -150, len: 11, cape: { a: -14, len: 16, phase: 2, wave: 0.8 } }),
  // 16 ajoelhado (morte 1)
  B({ t: [0, 4], head: [1, 1], b: [9, 28], f: [20, 28], kneelBack: true, hand: [3, 4], sword: 92, len: 10, cape: { a: 4, len: 13, spread: 5, phase: 1 } }),
  // 17 caído (morte 2): gerado à parte (pose deitada)
  null,
  // 18-20 defesa com o escudo
  B({ b: [13, 28], f: [19, 28], armBehind: true, hand: [-6, 1], sword: -118, len: 11, shield: [8, 2], cape: { a: 8, phase: 1 } }),
  B({ t: [0, 1], b: [12, 28], f: [20, 28], armBehind: true, hand: [-6, 0], sword: -122, len: 11, shield: [9, 1], cape: { a: 10, phase: 2 } }),
  B({ t: [-1, 1], head: [-1, 0], b: [11, 28], f: [19, 28], armBehind: true, hand: [-6, 1], sword: -128, len: 11, shield: [8, 1], cape: { a: 22, len: 13, phase: 3, bend: 0.5, wave: 1 } }),
  // 21 parado (manto balança), 22 pulo (2º quadro), 23 queda (2º quadro)
  B({ cape: { ...IDLE_CAPE, a: 10, phase: 2.4, bend: 1 } }),
  B({ t: [0, -1], b: [13, 26], f: [19, 24], hand: [3, 2], sword: -48, cape: { a: 30, len: 14, phase: 2.2, bend: -1, wave: 1 } }),
  B({ t: [0, -1], b: [12, 27], f: [18, 27], hand: [2, 1], sword: -78, len: 9, cape: { a: 138, len: 8, spread: 4, phase: 2.5, bend: -1, wave: 1 } }),
];

export const KNIGHT_FRAME_COUNT = KNIGHT_POSES.length;
const FALLEN = 17;

/** Animações (quadros e fps) — usadas pelo TextureFactory. */
export const KNIGHT_ANIMS = {
  idle: { frames: [0, 0, 1, 1, 21, 21, 1, 1], fps: 4 },
  walk: { frames: [2, 3, 4, 5], fps: 9 },
  run: { frames: [6, 7, 8, 9], fps: 13 },
  jump: { frames: [10, 22], fps: 10 },
  fall: { frames: [11, 23], fps: 10 },
  attack: { frames: [12, 13, 13, 14], fps: 14, repeat: 0 },
  hurt: { frames: [15], fps: 1 },
  death: { frames: [15, 16, 16, 17], fps: 5, repeat: 0 },
  guard: { frames: [18, 19], fps: 16, repeat: 0 },
  block: { frames: [20, 20, 19], fps: 14, repeat: 0 },
};

// ---------------------------------------------------------------- desenho
/** Desenha uma pose em camadas (canvas de trabalho 48x48, com margem). */
function drawPose(p) {
  const tx = 11 + p.t[0];
  const ty = 9 + p.t[1];
  const [hx, hy] = p.head || [0, 0];
  const L = {};

  L.cape = part((ctx) => drawCape(ctx, tx + 2, ty + 1, p.cape || IDLE_CAPE));

  const shieldPart = part((ctx) => {
    if (p.shield === 'back') stamp(ctx, SHIELD, tx - 4, ty + 4);
    else if (p.shield) stamp(ctx, SHIELD, tx + p.shield[0], ty + p.shield[1]);
  });
  L.shield = shieldPart;

  // Corpo: perna de trás, perna da frente, tronco + saia, elmo.
  const hipB = [tx + 4, ty + 10];
  const hipF = [tx + 7, ty + 10];
  const kneelK = p.kneelBack ? [hipB[0] - 1, 29] : null;
  const legB = part((ctx) => drawLeg(ctx, hipB, p.b, true, kneelK));
  const legF = part((ctx) => drawLeg(ctx, hipF, p.f, false));
  const torso = part((ctx) => {
    const clamp = (v) => Math.max(-2, Math.min(2, Math.round(v)));
    drawSkirt(ctx, tx, ty, clamp((p.b[0] - hipB[0]) / 2), clamp((p.f[0] - hipF[0]) / 2));
    stamp(ctx, TORSO, tx, ty);
  });
  const helm = part((ctx) => stamp(ctx, HELM, tx + 2 + hx, ty - 7 + hy));
  const { canvas: body, ctx: bctx } = makeCanvas(WORK, WORK);
  for (const c of [legB, legF, torso, helm]) bctx.drawImage(c, 0, 0);
  L.body = body;

  // Braço da frente + espada
  const sx = tx + 8;
  const sy = ty + 2;
  const hx2 = sx + p.hand[0];
  const hy2 = sy + p.hand[1];
  L.sword = part((ctx) => { if (p.sword !== null) drawSwordPart(ctx, hx2, hy2, p.sword, p.len); });
  L.arm = part((ctx) => {
    seg(sx, sy + 1, hx2, hy2, (x, y) => { P(ctx, x, y, 'l'); P(ctx, x + 1, y, 'd'); });
    stamp(ctx, PAULDRON, sx - 2, sy - 2);
    // manopla
    P(ctx, hx2, hy2, 'm'); P(ctx, hx2 + 1, hy2, 'd');
    P(ctx, hx2, hy2 - 1, 'w'); P(ctx, hx2 + 1, hy2 - 1, 'l');
  });
  return { layers: L, info: { shieldFront: p.shield !== 'back' && !!p.shield, armBehind: !!p.armBehind } };
}

/** Pose deitada (morte 2): camadas da pose parada giradas 90° e apoiadas no chão. */
function drawFallen() {
  const { layers } = drawPose(B({ sword: null, shield: 'back', cape: { a: 0, len: 15, spread: 5, phase: 1, wave: 0.3 } }));
  const out = {};
  // gira -90° (cabeça para a esquerda) mantendo pixels exatos
  const rot = (src) => {
    const { canvas, ctx } = makeCanvas(WORK, WORK);
    ctx.translate(0, WORK);
    ctx.rotate(-Math.PI / 2);
    ctx.drawImage(src, 0, 0);
    return canvas;
  };
  for (const k of KNIGHT_LAYERS) out[k] = rot(layers[k]);
  // apoia no chão: menor y opaco de baixo -> linha 31
  let maxY = 0;
  let minX = WORK;
  let maxX = 0;
  for (const k of KNIGHT_LAYERS) {
    const d = out[k].getContext('2d').getImageData(0, 0, WORK, WORK).data;
    for (let y = 0; y < WORK; y++) for (let x = 0; x < WORK; x++) {
      if (d[(y * WORK + x) * 4 + 3]) { maxY = Math.max(maxY, y); minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
    }
  }
  const dy = M + 31 - maxY;
  const dx = Math.round(M + 16 - (minX + maxX) / 2);
  for (const k of KNIGHT_LAYERS) {
    const { canvas, ctx } = makeCanvas(WORK, WORK);
    ctx.drawImage(out[k], dx, dy);
    out[k] = canvas;
  }
  // espada caída ao lado, no chão
  out.sword = part((ctx) => drawSwordPart(ctx, 19, 28, 0, 11));
  return { layers: out, info: { shieldFront: false, armBehind: false } };
}

/**
 * Gera as faixas de quadros (uma por camada).
 * Retorna { layers: {nome: canvas}, frames: [{shieldFront, armBehind}], clipped: [{frame, layer, px}] }.
 */
export function buildKnightLayers() {
  const n = KNIGHT_FRAME_COUNT;
  const F = KNIGHT_FRAME;
  const strips = {};
  for (const k of KNIGHT_LAYERS) strips[k] = makeCanvas(F * n, F);
  const frames = [];
  const clipped = [];
  for (let i = 0; i < n; i++) {
    const res = i === FALLEN ? drawFallen() : drawPose(KNIGHT_POSES[i]);
    frames.push(res.info);
    for (const k of KNIGHT_LAYERS) {
      const src = res.layers[k];
      // confere se algo ficou fora do quadro 32x32
      const d = src.getContext('2d').getImageData(0, 0, WORK, WORK).data;
      let out = 0;
      for (let y = 0; y < WORK; y++) for (let x = 0; x < WORK; x++) {
        if (!d[(y * WORK + x) * 4 + 3]) continue;
        if (x < M || y < M || x >= M + F || y >= M + F) out++;
      }
      if (out) clipped.push({ frame: i, layer: k, px: out });
      strips[k].ctx.drawImage(src, M, M, F, F, i * F, 0, F, F);
    }
  }
  const layers = {};
  for (const k of KNIGHT_LAYERS) layers[k] = strips[k].canvas;
  return { layers, frames, clipped };
}

/** Metadados gravados em assets/sprites/knight/knight.json. */
export function knightMeta(frames) {
  return {
    name: 'knight',
    frameWidth: KNIGHT_FRAME,
    frameHeight: KNIGHT_FRAME,
    frames: KNIGHT_FRAME_COUNT,
    origin: { x: 16, y: 32, note: 'entre os pés; o contorno da sola ocupa a linha 31 (base do quadro)' },
    layers: KNIGHT_LAYERS.map((k) => ({ name: k, file: `knight-${k}.png` })),
    order: 'de trás para a frente: cape, shield (se !shieldFront), [sword, arm se armBehind], body, [sword, arm], shield (se shieldFront)',
    frameInfo: frames,
    palette: KNIGHT_PALETTE,
    ramps: KNIGHT_RAMPS,
    animations: KNIGHT_ANIMS,
  };
}

// ---------------------------------------------------------------- composição
/** Ordem de desenho das camadas (de trás para a frente) em um quadro. */
export function knightLayerOrder(info = {}) {
  const order = ['cape'];
  if (!info.shieldFront) order.push('shield');
  if (info.armBehind) order.push('sword', 'arm');
  order.push('body');
  if (!info.armBehind) order.push('sword', 'arm');
  if (info.shieldFront) order.push('shield');
  return order;
}
const hexToRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** Troca cores exatas (hex -> hex) de um canvas. */
export function recolorCanvas(src, map) {
  const { canvas, ctx } = makeCanvas(src.width, src.height);
  ctx.drawImage(src, 0, 0);
  const entries = Object.entries(map).filter(([a, b]) => a && b && a.toLowerCase() !== b.toLowerCase());
  if (!entries.length) return canvas;
  const lut = new Map(entries.map(([a, b]) => [hexToRgb(a).join(','), hexToRgb(b)]));
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const to = lut.get(`${d[i]},${d[i + 1]},${d[i + 2]}`);
    if (to) { d[i] = to[0]; d[i + 1] = to[1]; d[i + 2] = to[2]; }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Compõe a folha final do cavaleiro.
 * layers: { cape, shield, body, sword, arm } (Image ou canvas, faixas 32xN)
 * frames: [{ shieldFront, armBehind }] por quadro (de knight.json)
 * skin: { blade: {core, edge, guard, guard2} em cores hex, armor/cape/tunic/cross/shield: [hex...] }
 */
export function composeKnightSheet(layers, frames, skin = {}) {
  const F = KNIGHT_FRAME;
  const n = frames.length;
  const map = (ramp, to) => {
    const m = {};
    if (to) ramp.forEach((ch, i) => { if (to[i]) m[KNIGHT_PALETTE[ch]] = to[i]; });
    return m;
  };
  const R = KNIGHT_RAMPS;
  const bodyMap = { ...map(R.armor, skin.armor), ...map(R.tunic, skin.tunic), ...map(R.cross, skin.cross) };
  const bl = skin.blade || {};
  const swordMap = {
    [KNIGHT_PALETTE.e]: bl.core, [KNIGHT_PALETTE.f]: bl.edge,
    [KNIGHT_PALETTE.h]: bl.guard, [KNIGHT_PALETTE.H]: bl.guard2,
  };
  const L = {
    cape: recolorCanvas(layers.cape, map(R.cape, skin.cape)),
    shield: recolorCanvas(layers.shield, map(R.shield, skin.shield)),
    body: recolorCanvas(layers.body, bodyMap),
    sword: recolorCanvas(layers.sword, swordMap),
    arm: recolorCanvas(layers.arm, map(R.armor, skin.armor)),
  };
  const { canvas, ctx } = makeCanvas(F * n, F);
  for (let i = 0; i < n; i++) {
    for (const k of knightLayerOrder(frames[i])) ctx.drawImage(L[k], i * F, 0, F, F, i * F, 0, F, F);
  }
  return { canvas, frameW: F, frameH: F, count: n };
}

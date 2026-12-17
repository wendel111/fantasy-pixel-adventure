// Gera todas as texturas do jogo em memória e registra as animações.
import * as S from '../art/sprites.js';
import { tilesetSheet, lavaSheets, decorSheets, backgroundSheets } from '../art/world.js';
import { fontCanvas, FONT_CHARS, FONT_CELL_W, FONT_CELL_H, FONT_PER_ROW } from '../art/font.js';
import { iconSheets } from '../art/ui.js';
import { SWORDS } from '../config/equipment.js';
import { PAL } from '../art/draw.js';
import { KNIGHT_LAYERS, KNIGHT_ANIMS, buildKnightLayers, composeKnightSheet } from '../art/knight.js';

const KNIGHT_DIR = 'assets/sprites/knight/';

/** Carrega os PNGs do cavaleiro (uma faixa por camada) e o knight.json. */
export function preloadKnight(scene) {
  scene.load.json('knight_meta', `${KNIGHT_DIR}knight.json`);
  for (const k of KNIGHT_LAYERS) scene.load.image(`knight_layer_${k}`, `${KNIGHT_DIR}knight-${k}.png`);
  scene.load.on('loaderror', (file) => console.warn('Falha ao carregar', file.src, '- usando a arte gerada em código.'));
}

/** Camadas do cavaleiro: PNGs carregados ou, na falta deles, gerados em código. */
function knightSource(scene) {
  const meta = scene.cache.json.get('knight_meta');
  const keys = KNIGHT_LAYERS.map((k) => `knight_layer_${k}`);
  if (meta && keys.every((k) => scene.textures.exists(k))) {
    const layers = {};
    KNIGHT_LAYERS.forEach((k, i) => { layers[k] = scene.textures.get(keys[i]).getSourceImage(); });
    return { layers, frames: meta.frameInfo, anims: meta.animations, from: 'png' };
  }
  const b = buildKnightLayers();
  return { layers: b.layers, frames: b.frames, anims: KNIGHT_ANIMS, from: 'code' };
}

const bladeHex = (b) => ({ core: PAL[b.core], edge: PAL[b.edge], guard: PAL[b.guard], guard2: PAL[b.guard2] });

// Cores do efeito de corte de cada espada (borda → interior).
const SLASH_COLS = {
  iron: ['w', 'W', 's', 'm'],
  frost: ['w', 'a', 'c', 'b'],
  flame: ['y', 'O', 'o', 'r'],
  shock: ['w', 'L', 'y', 'Y'],
  legend: ['w', 'y', 'U', 'V'],
};

/** Textura do cavaleiro para a espada equipada ('knight' = ferro). */
export const knightKey = (swordId) => (swordId === 'iron' || !swordId ? 'knight' : `knight_${swordId}`);

function addSheet(scene, key, sh) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.addCanvas(key, sh.canvas);
  if (sh.count > 1) {
    for (let i = 0; i < sh.count; i++) tex.add(i, 0, i * sh.frameW, 0, sh.frameW, sh.frameH);
  } else {
    tex.add(0, 0, 0, 0, sh.frameW, sh.frameH);
  }
  return tex;
}

function anim(scene, key, texture, frames, frameRate, repeat = -1) {
  if (scene.anims.exists(key)) return;
  scene.anims.create({ key, frames: frames.map((f) => ({ key: texture, frame: f })), frameRate, repeat });
}

function addFont(scene, key, color) {
  const canvas = fontCanvas(color);
  scene.textures.addCanvas(key, canvas);
  const data = Phaser.GameObjects.RetroFont.Parse(scene, {
    image: key,
    width: FONT_CELL_W,
    height: FONT_CELL_H,
    chars: FONT_CHARS,
    charsPerRow: FONT_PER_ROW,
    spacing: { x: 0, y: 0 },
    offset: { x: 0, y: 0 },
    lineSpacing: 1,
  });
  scene.cache.bitmapFont.add(key, data);
}

export function generateAllTextures(scene) {
  // Fontes
  addFont(scene, 'font', '#ffffff');
  addFont(scene, 'font-dark', '#1a1c2c');

  // Protagonista: camadas compostas por espada (a lâmina é recolorida).
  const knight = knightSource(scene);
  scene.registry.set('knightSource', knight.from);
  for (const sw of SWORDS) {
    addSheet(scene, knightKey(sw.id), composeKnightSheet(knight.layers, knight.frames, { blade: bladeHex(sw.blade) }));
    addSheet(scene, `slash_${sw.id}`, S.slashSheet(SLASH_COLS[sw.id] || SLASH_COLS.iron));
    addSheet(scene, `ic_sword_${sw.id}`, S.swordIcon(sw.blade));
  }
  addSheet(scene, 'slash', S.slashSheet());
  addSheet(scene, 'merchant', S.merchantSheet());
  addSheet(scene, 'stall', S.stallSheet());
  addSheet(scene, 'talk', S.talkBubbleSheet());
  addSheet(scene, 'lightwave', S.lightWaveSheet());
  const shields = S.shieldIcons();
  for (const k of Object.keys(shields)) addSheet(scene, k, shields[k]);
  addSheet(scene, 'slime', S.slimeSheet('green'));
  addSheet(scene, 'slime_blue', S.slimeSheet('blue'));
  addSheet(scene, 'bat', S.batSheet());
  addSheet(scene, 'goblin', S.goblinSheet());
  addSheet(scene, 'skeleton', S.skeletonSheet());
  addSheet(scene, 'darkknight', S.darkKnightSheet());
  addSheet(scene, 'mage', S.mageSheet());
  addSheet(scene, 'lich', S.lichSheet());
  addSheet(scene, 'aura', S.auraSheet());

  // Projéteis e armadilhas
  addSheet(scene, 'bone', S.boneSheet());
  addSheet(scene, 'fireball', S.fireballSheet());
  addSheet(scene, 'bolt', S.magicBoltSheet());
  addSheet(scene, 'shockwave', S.shockwaveSheet());
  addSheet(scene, 'stalactite', S.stalactiteSheet());
  for (const th of ['forest', 'cave', 'castle']) {
    addSheet(scene, `spikes_${th}`, S.spikesSheet(th));
    addSheet(scene, `platform_${th}`, S.movingPlatformSheet(th));
    addSheet(scene, `tiles_${th}`, tilesetSheet(th));
  }
  const lava = lavaSheets();
  addSheet(scene, 'lava', lava.surf);
  addSheet(scene, 'lava_deep', lava.deep);

  // Itens
  addSheet(scene, 'coin', S.coinSheet());
  addSheet(scene, 'gem', S.gemSheet());
  addSheet(scene, 'heart', S.heartSheet());
  addSheet(scene, 'oneup', S.oneUpSheet());
  addSheet(scene, 'checkpoint', S.checkpointSheet());
  addSheet(scene, 'portal', S.portalSheet());

  // Partículas, decoração, fundos, interface
  const parts = S.particleSheets();
  for (const k of Object.keys(parts)) addSheet(scene, k, parts[k]);
  const dec = decorSheets();
  for (const k of Object.keys(dec)) addSheet(scene, `dec_${k}`, dec[k]);
  const bgs = backgroundSheets();
  for (const k of Object.keys(bgs)) addSheet(scene, k, bgs[k]);
  const icons = iconSheets();
  for (const k of Object.keys(icons)) addSheet(scene, k, icons[k]);

  createAnimations(scene, knight.anims);
}

function createAnimations(scene, knightAnims = KNIGHT_ANIMS) {
  for (const sw of SWORDS) {
    const k = knightKey(sw.id);
    // idle, walk, run, jump, fall, attack, hurt, death, guard (erguer o escudo), block (impacto)
    for (const [name, a] of Object.entries(knightAnims)) anim(scene, `${k}-${name}`, k, a.frames, a.fps, a.repeat ?? -1);
    anim(scene, `slash_${sw.id}`, `slash_${sw.id}`, [0, 1, 2], 20, 0);
  }
  anim(scene, 'merchant-idle', 'merchant', [0, 0, 0, 1, 0, 0], 3);
  anim(scene, 'talk-bob', 'talk', [0, 1], 3);
  anim(scene, 'lightwave-fly', 'lightwave', [0, 1], 12);
  anim(scene, 'slash', 'slash', [0, 1, 2], 20, 0);

  anim(scene, 'slime-move', 'slime', [0, 1, 0, 2], 6);
  anim(scene, 'slime_blue-move', 'slime_blue', [0, 1, 0, 2], 6);
  anim(scene, 'bat-fly', 'bat', [0, 1, 2, 1], 12);
  anim(scene, 'bat-hang', 'bat', [2], 1);
  anim(scene, 'goblin-walk', 'goblin', [0, 1], 6);
  anim(scene, 'goblin-charge', 'goblin', [2, 1], 10);
  anim(scene, 'skeleton-walk', 'skeleton', [0, 1], 4);
  anim(scene, 'skeleton-throw', 'skeleton', [2], 1);
  anim(scene, 'darkknight-walk', 'darkknight', [0, 1], 4);
  anim(scene, 'darkknight-lunge', 'darkknight', [2], 1);
  anim(scene, 'mage-idle', 'mage', [0, 1], 3);
  anim(scene, 'mage-cast', 'mage', [2], 1);
  anim(scene, 'lich-float', 'lich', [0, 1], 3);
  anim(scene, 'lich-cast', 'lich', [2], 1);
  anim(scene, 'lich-stunned', 'lich', [3], 1);
  anim(scene, 'lich-slam', 'lich', [4], 1);
  anim(scene, 'aura-spin', 'aura', [0, 1], 6);

  anim(scene, 'fireball-burn', 'fireball', [0, 1], 10);
  anim(scene, 'bolt-burn', 'bolt', [0, 1], 10);
  anim(scene, 'shockwave-move', 'shockwave', [0, 1], 12);
  anim(scene, 'coin-spin', 'coin', [0, 1, 2, 3], 8);
  anim(scene, 'gem-shine', 'gem', [0, 1, 2, 3], 5);
  anim(scene, 'checkpoint-off', 'checkpoint', [0], 1);
  anim(scene, 'checkpoint-on', 'checkpoint', [1, 2], 5);
  anim(scene, 'portal-swirl', 'portal', [0, 1, 2, 3], 8);
  anim(scene, 'torch-burn', 'dec_torch', [0, 1], 6);
}

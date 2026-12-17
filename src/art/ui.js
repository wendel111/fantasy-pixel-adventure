// Elementos de interface em pixel art: ícones e painéis medievais.
import { makeCanvas, px, blit } from './draw.js';

export function iconSheets() {
  const out = {};
  const ascii = (key, rows) => {
    const w = rows[0].length;
    const h = rows.length;
    const { canvas, ctx } = makeCanvas(w, h);
    blit(ctx, rows);
    out[key] = { canvas, frameW: w, frameH: h, count: 1 };
  };
  ascii('ic_heart', ['.kk.kk.', 'kHrkrrk', 'kwrrrrk', 'krrrrRk', '.krrRk.', '..kRk..', '...k...']);
  ascii('ic_heart_empty', ['.kk.kk.', 'kdDkDdk', 'kDDDDDk', 'kDDDDDk', '.kDDDk.', '..kDk..', '...k...']);
  // vidas: elmo fechado do cavaleiro
  ascii('ic_life', ['.kkkkkk.', 'kwwsssmk', 'kwssssmk', 'kKKKKKKk', 'ksmsKsKk', 'kmsssmdk', '.kkkkkk.']);
  ascii('ic_coin', ['.kkkk.', 'kyywYk', 'kywyYk', 'kyyyYk', 'kyyYYk', '.kkkk.']);
  ascii('ic_lock', ['..kkkk..', '.kmkkmk.', '.km..mk.', 'kkkkkkkk', 'kyyyyyyk', 'kyYkkYyk', 'kyYkkYyk', 'kyyyyyyk', 'kYYYYYYk', 'kkkkkkkk']);
  ascii('ic_purse', ['..kkk..', '.kyNyk.', '..kNk..', '.kBNBk.', 'kBNNNBk', 'kBNyNBk', 'kBBNBBk', '.kkkkk.']);
  ascii('ic_star', ['...k...', '..kyk..', 'kkkykkk', 'kyyyyyk', '.kyyyk.', 'kyykyyk', 'kk...kk']);
  ascii('ic_star_empty', ['...k...', '..kdk..', 'kkkdkkk', 'kdddddk', '.kdddk.', 'kddkddk', 'kk...kk']);

  // Botão de pausa (20x20)
  {
    const { canvas, ctx } = makeCanvas(20, 20);
    panelDraw(ctx, 20, 20, 'dark');
    px(ctx, 6, 5, 'k', 3, 10); px(ctx, 11, 5, 'k', 3, 10);
    px(ctx, 6, 5, 'w', 2, 9); px(ctx, 11, 5, 'w', 2, 9);
    out.ic_pause = { canvas, frameW: 20, frameH: 20, count: 1 };
  }
  // Botão de tela cheia (20x20)
  {
    const { canvas, ctx } = makeCanvas(20, 20);
    panelDraw(ctx, 20, 20, 'dark');
    blit(ctx, ['www..www', 'w......w', 'w......w', '........', '........', 'w......w', 'w......w', 'www..www'], 6, 6);
    out.ic_fullscreen = { canvas, frameW: 20, frameH: 20, count: 1 };
  }
  // Pequena seta de foco do menu (6x7)
  ascii('ic_arrow', ['k.....', 'kyk...', 'kyyk..', 'kyyyk.', 'kyyk..', 'kyk...', 'k.....']);
  return out;
}

const STYLES = {
  normal: { border: 'k', fill: 'B', light: 'N', dark: 'E', trim: 'Y' },
  focus: { border: 'k', fill: 'N', light: 'O', dark: 'B', trim: 'y' },
  pressed: { border: 'k', fill: 'E', light: 'B', dark: 'K', trim: 'Y' },
  dark: { border: 'k', fill: 'd', light: 'm', dark: 'D', trim: 'Y' },
  parchment: { border: 'k', fill: 'F', light: 'w', dark: 'O', trim: 'N' },
  disabled: { border: 'k', fill: 'd', light: 'm', dark: 'D', trim: 'm' },
  red: { border: 'k', fill: 'R', light: 'r', dark: 'p', trim: 'y' },
};

/** Painel com cantos chanfrados, borda dourada e relevo. */
export function panelDraw(ctx, w, h, style = 'normal') {
  const s = STYLES[style] || STYLES.normal;
  px(ctx, 1, 0, s.border, w - 2, h);
  px(ctx, 0, 1, s.border, w, h - 2);
  px(ctx, 1, 1, s.trim, w - 2, h - 2);
  px(ctx, 2, 2, s.fill, w - 4, h - 4);
  px(ctx, 2, 2, s.light, w - 4, 1);
  px(ctx, 2, 2, s.light, 1, h - 4);
  px(ctx, 2, h - 3, s.dark, w - 4, 1);
  px(ctx, w - 3, 2, s.dark, 1, h - 4);
  // rebites nos cantos
  if (w > 16 && h > 12) {
    px(ctx, 3, 3, s.trim); px(ctx, w - 4, 3, s.trim);
    px(ctx, 3, h - 4, s.trim); px(ctx, w - 4, h - 4, s.trim);
  }
}

/** Cria (ou reutiliza) a textura de um painel de tamanho w×h. */
export function ensurePanel(scene, w, h, style = 'normal') {
  const key = `panel_${style}_${w}x${h}`;
  if (!scene.textures.exists(key)) {
    const { canvas, ctx } = makeCanvas(w, h);
    panelDraw(ctx, w, h, style);
    scene.textures.addCanvas(key, canvas);
  }
  return key;
}

/** Barra de vida do chefe (moldura). */
export function ensureBar(scene, w, h) {
  const key = `bar_${w}x${h}`;
  if (!scene.textures.exists(key)) {
    const { canvas, ctx } = makeCanvas(w, h);
    px(ctx, 0, 1, 'k', w, h - 2);
    px(ctx, 1, 0, 'k', w - 2, h);
    px(ctx, 1, 1, 'Y', w - 2, h - 2);
    px(ctx, 2, 2, 'K', w - 4, h - 4);
    scene.textures.addCanvas(key, canvas);
  }
  return key;
}

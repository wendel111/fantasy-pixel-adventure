// Teste automatizado (Playwright): sprites do protagonista (cavaleiro 32x32).
// Arquivos PNG + metadados, pixel art nítido (sem antialiasing), quadros sem
// deslocamento, alinhamento dos pés, animações, direção, equipamentos, hitbox
// e física inalteradas, e visualização no celular.
// Uso: GAME_URL=http://localhost:8080/ node tests/knight-sprites.test.cjs
const BASE = process.env.GAME_URL || 'http://127.0.0.1:8080/';
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (x !== undefined ? '  ' + JSON.stringify(x) : '')); if (!c) fails++; };

const DIR = path.resolve(__dirname, '../assets/sprites/knight');
const LAYERS = ['cape', 'shield', 'body', 'sword', 'arm'];

(async () => {
  // ------------------------------------------------------------------ arquivos
  const meta = JSON.parse(fs.readFileSync(path.join(DIR, 'knight.json'), 'utf8'));
  ok(meta.frameWidth === 32 && meta.frameHeight === 32 && meta.frames === meta.frameInfo.length, 'knight.json: quadros 32x32 e informação por quadro', { w: meta.frameWidth, h: meta.frameHeight, n: meta.frames });
  const anims = ['idle', 'walk', 'run', 'jump', 'fall', 'attack', 'block', 'hurt', 'death', 'guard'];
  ok(anims.every((a) => meta.animations[a] && meta.animations[a].frames.every((f) => f >= 0 && f < meta.frames)), 'knight.json: todas as animações pedidas apontam para quadros válidos');
  for (const k of LAYERS) {
    const buf = fs.readFileSync(path.join(DIR, `knight-${k}.png`));
    const png = buf.slice(1, 4).toString() === 'PNG';
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    const colorType = buf[25];
    ok(png && w === 32 * meta.frames && h === 32 && colorType === 6, `knight-${k}.png: PNG RGBA (com transparência) ${w}x${h}`);
  }

  const browser = await chromium.launch();
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'warning' && m.text().includes('Falha ao carregar')) errors.push(m.text()); });
  const ev = (fn, a) => page.evaluate(fn, a);

  await page.goto(BASE + '?debug&level=1');
  await page.waitForFunction(() => window.__game && window.__game.player && window.__game.player.onGround);
  await page.waitForTimeout(300);

  // ------------------------------------------------------------------ PNG = arte-fonte
  const px = await ev(async () => {
    const k = await import('./src/art/knight.js');
    const g = window.__game;
    const built = k.buildKnightLayers();
    const pal = new Set(Object.values(k.KNIGHT_PALETTE).map((h) => h.toLowerCase()));
    const hex = (d, i) => '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
    const read = (img) => {
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      return x.getImageData(0, 0, c.width, c.height).data;
    };
    const res = { same: {}, alphaOk: true, paletteOk: true, offPalette: [] };
    for (const name of k.KNIGHT_LAYERS) {
      const a = read(g.textures.get(`knight_layer_${name}`).getSourceImage());
      const b = read(built.layers[name]);
      let diff = a.length === b.length ? 0 : -1;
      if (diff === 0) for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
      res.same[name] = diff;
      for (let i = 0; i < a.length; i += 4) {
        if (a[i + 3] !== 0 && a[i + 3] !== 255) res.alphaOk = false;
        if (a[i + 3] === 255 && !pal.has(hex(a, i))) { res.paletteOk = false; if (res.offPalette.length < 5) res.offPalette.push(hex(a, i)); }
      }
    }
    res.clipped = built.clipped.length;
    res.source = g.registry.get('knightSource');
    return res;
  });
  ok(px.source === 'png', 'o jogo usa os PNGs de assets/sprites/knight', px.source);
  ok(Object.values(px.same).every((d) => d === 0), 'PNGs idênticos à arte-fonte (src/art/knight.js)', px.same);
  ok(px.alphaOk, 'pixels nítidos: alfa só 0 ou 255 (sem antialiasing nem desfoque)');
  ok(px.paletteOk, 'todas as cores pertencem à paleta do cavaleiro', px.offPalette);
  ok(px.clipped === 0, 'nenhuma parte (espada, manto, escudo) sai do quadro 32x32');

  // ------------------------------------------------------------------ proporções e alinhamento
  const geo = await ev(() => {
    const g = window.__game;
    const src = g.textures.get('knight').getSourceImage();
    const c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    const x = c.getContext('2d');
    x.drawImage(src, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    const K = [13, 14, 21]; // contorno
    const box = (f) => {
      let t = 99, b = -1, l = 99, r = -1, ct = 99, cb = -1;
      for (let y = 0; y < 32; y++) for (let xx = 0; xx < 32; xx++) {
        const i = (y * c.width + f * 32 + xx) * 4;
        if (!d[i + 3]) continue;
        t = Math.min(t, y); b = Math.max(b, y); l = Math.min(l, xx); r = Math.max(r, xx);
        if (!(d[i] === K[0] && d[i + 1] === K[1] && d[i + 2] === K[2])) { ct = Math.min(ct, y); cb = Math.max(cb, y); }
      }
      return { t, b, l, r, h: cb - ct + 1 };
    };
    const ground = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13, 14, 15, 16, 18, 19, 20, 21];
    const boxes = Object.fromEntries(ground.map((f) => [f, box(f)]));
    return { w: src.width, h: src.height, boxes };
  });
  ok(geo.w === 32 * 24 && geo.h === 32, 'folha final do cavaleiro: 24 quadros de 32x32', geo);
  const idle = geo.boxes[0];
  ok(idle.h >= 28 && idle.h <= 30, 'altura do personagem parado entre 28 e 30 px (sem contorno)', idle);
  const feet = Object.entries(geo.boxes).filter(([, b]) => b.b !== 31);
  ok(feet.length === 0, 'pés apoiados na base do quadro em todas as poses no chão (sem deslocamento)', feet);

  // ------------------------------------------------------------------ hitbox e física inalteradas
  const hb = await ev(() => {
    const p = window.__game.player;
    return { w: p.body.width, h: p.body.height, top: p.body.top - p.y, bottom: p.body.bottom - p.y, feetRow: (p.body.bottom - (p.y - p.displayOriginY)) };
  });
  ok(hb.w === 10 && hb.h === 18 && hb.top === -6 && hb.bottom === 12, 'hitbox 10x18 com a mesma posição relativa de antes', hb);
  ok(hb.feetRow === 32, 'base da hitbox coincide com a base do quadro (pés)', hb);

  // ------------------------------------------------------------------ animações em jogo
  const played = {};
  const playAnim = (name) => ev((name) => {
    const p = window.__game.player;
    p.anims.play(p.anim(name), true);
    return { key: p.anims.currentAnim.key, frame: +p.frame.name };
  }, name);
  for (const a of anims) played[a] = await playAnim(a);
  ok(anims.every((a) => played[a].key === `knight-${a}`), 'todas as animações existem e tocam (idle, walk, run, jump, fall, attack, block, hurt, death, guard)', played);

  // Movimento real: corrida, pulo, queda, ataque e defesa pelos controles
  await ev(() => { const p = window.__game.player; p.anims.play(p.anim('idle')); });
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(700);
  const run = await ev(() => { const p = window.__game.player; return { a: p.anims.currentAnim.key, flip: p.flipX, vx: Math.round(p.body.velocity.x) }; });
  await page.keyboard.up('ArrowRight');
  ok(/-(walk|run)$/.test(run.a) && run.flip === false && run.vx > 0, 'andar/correr para a direita: animação certa, sem espelhar', run);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(500);
  const left = await ev(() => { const p = window.__game.player; return { a: p.anims.currentAnim.key, flip: p.flipX, vx: Math.round(p.body.velocity.x) }; });
  await page.keyboard.up('ArrowLeft');
  ok(/-(walk|run)$/.test(left.a) && left.flip === true && left.vx < 0, 'para a esquerda: sprite espelhado', left);
  await page.waitForTimeout(400);
  await page.keyboard.down('Space');
  await page.waitForTimeout(120);
  const jump = await ev(() => window.__game.player.anims.currentAnim.key);
  await page.keyboard.up('Space');
  let fall = '';
  for (let i = 0; i < 40 && !fall.endsWith('-fall'); i++) { await page.waitForTimeout(25); fall = await ev(() => window.__game.player.anims.currentAnim.key); }
  ok(jump.endsWith('-jump') && fall.endsWith('-fall'), 'pulo e queda com animações próprias', { jump, fall });
  await page.waitForFunction(() => window.__game.player.onGround);
  await page.waitForTimeout(150);
  await page.keyboard.press('KeyX');
  const atk = { a: '', slash: false };
  for (let i = 0; i < 20 && !atk.slash; i++) {
    await page.waitForTimeout(20);
    Object.assign(atk, await ev(() => { const p = window.__game.player; return { a: p.anims.currentAnim.key, slash: p.slash.visible }; }));
  }
  ok(atk.a.endsWith('-attack') && atk.slash, 'ataque: animação com a espada + efeito de corte', atk);
  await page.waitForTimeout(450);
  await page.keyboard.down('KeyS');
  await page.waitForTimeout(250);
  const guard = await ev(() => { const p = window.__game.player; return { a: p.anims.currentAnim.key, frame: +p.frame.name, guarding: p.guarding }; });
  await page.keyboard.up('KeyS');
  ok(guard.a.endsWith('-guard') && guard.guarding && meta.frameInfo[guard.frame].shieldFront, 'defesa: escudo erguido à frente do corpo', guard);
  ok(meta.frameInfo.filter((f, i) => meta.animations.attack.frames.includes(i)).every((f) => !f.shieldFront), 'no ataque o escudo fica atrás (não atravessa a espada)');

  // ------------------------------------------------------------------ equipamentos
  const eq = await ev(async () => {
    const g = window.__game;
    const p = g.player;
    const { PAL } = await import('./src/art/draw.js');
    const { SWORDS } = await import('./src/config/equipment.js');
    const out = {};
    const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',');
    for (const sw of SWORDS) {
      p.setSword(sw.id);
      const src = g.textures.get(p.texture.key).getSourceImage();
      const c = document.createElement('canvas');
      c.width = src.width; c.height = src.height;
      const x = c.getContext('2d');
      x.drawImage(src, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      // quadro 13 (golpe): procura a cor do núcleo da lâmina desta espada
      const want = rgb(PAL[sw.blade.core]);
      let found = 0;
      for (let y = 0; y < 32; y++) for (let xx = 13 * 32; xx < 14 * 32; xx++) {
        const i = (y * c.width + xx) * 4;
        if (d[i + 3] && `${d[i]},${d[i + 1]},${d[i + 2]}` === want) found++;
      }
      out[sw.id] = { tex: p.texture.key, blade: found };
    }
    p.setSword('iron');
    return out;
  });
  ok(Object.entries(eq).every(([id, v]) => v.blade > 4 && v.tex === (id === 'iron' ? 'knight' : `knight_${id}`)), 'cada espada aparece no ataque com a sua cor de lâmina', eq);

  // ------------------------------------------------------------------ celular
  const mob = await browser.newContext({ ...devices['iPhone 13 landscape'] });
  const mp = await mob.newPage();
  mp.on('pageerror', (e) => errors.push('PAGEERROR (celular): ' + e.message));
  await mp.goto(BASE + '?debug&level=2');
  await mp.waitForFunction(() => window.__game && window.__game.player && window.__game.player.onGround);
  await mp.waitForTimeout(400);
  const m = await mp.evaluate(() => {
    const g = window.__game;
    const p = g.player;
    const cam = g.cameras.main;
    const r = g.game.canvas.getBoundingClientRect();
    const s = r.height / g.game.scale.height;
    const top = r.top + (p.y - p.displayOriginY - cam.worldView.y) * s;
    const btns = [...document.querySelectorAll('.tc-btn')].filter((b) => b.offsetParent).map((b) => b.getBoundingClientRect());
    const playerRect = { l: r.left + (p.x - 16 - cam.worldView.x) * s, r: r.left + (p.x + 16 - cam.worldView.x) * s, t: top, b: top + 32 * s };
    const overlap = btns.some((b) => b.left < playerRect.r && b.right > playerRect.l && b.top < playerRect.b && b.bottom > playerRect.t);
    return { tex: p.texture.key, fh: p.frame.height, cssHeight: Math.round(32 * s), overlap, visible: p.visible };
  });
  ok(m.tex.startsWith('knight') && m.fh === 32 && m.visible && !m.overlap, 'celular: cavaleiro visível, nítido e sem ficar sob os botões de toque', m);
  await mp.screenshot({ path: path.join(require('os').tmpdir(), 'knight-mobile.png') });
  await mob.close();

  console.log(errors.join('\n') || 'sem erros de JS');
  console.log(fails ? fails + ' FALHAS' : 'TODOS OS TESTES PASSARAM');
  await browser.close();
  process.exit(fails ? 1 : 0);
})();

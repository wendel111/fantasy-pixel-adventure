// Teste automatizado (Playwright). Uso: GAME_URL=http://localhost:8080/ node tests/mechanics.test.cjs
const BASE = process.env.GAME_URL || 'http://127.0.0.1:8080/';
const { chromium } = require('playwright');
const S = require('path').join(require('os').tmpdir(), 'fpa-');
let fails = 0;
// Valores atuais de balanceamento (src/config/constants.js: PLAYER.maxHp / PLAYER.lives)
const MAXHP = 4;
const LIVES = 4;
const ok = (cond, msg, extra='') => { console.log((cond ? 'PASS ' : 'FAIL ') + msg + (extra ? '  ' + JSON.stringify(extra) : '')); if (!cond) fails++; };
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message + '\n' + e.stack));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const load = async (lvl) => { await page.goto(BASE + '?debug&level=' + lvl); await page.waitForFunction(() => window.__game && window.__game.player); await page.waitForTimeout(400); };
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const tp = (x, y) => ev(([x, y]) => { const p = window.__game.player; p.body.reset(x, y); p.body.setVelocity(0, 0); }, [x, y]);
  const wait = (ms) => page.waitForTimeout(ms);

  await page.goto(BASE); await page.evaluate(() => localStorage.clear());

  // A. Pisão no slime
  await load(1);
  let r = await ev(() => { const g = window.__game; const s = g.enemies.getChildren().find(e => e.kind === 'slime'); s.hopTimer = 99; return { x: s.x, y: s.y }; });
  await tp(r.x, r.y - 40);
  await wait(700);
  r = await ev(() => { const g = window.__game; return { slimes: g.enemies.getChildren().filter(e => e.kind === 'slime' && e.alive).length, score: g.state.score, hp: g.state.hp }; });
  ok(r.slimes === 5 && r.score >= 100 && r.hp === MAXHP, 'pisão derrota slime sem dano', r);

  // B. Espada no goblin
  r = await ev(() => { const g = window.__game; const e = g.enemies.getChildren().find(e => e.kind === 'goblin'); e.timer = 99; e.body.setVelocity(0); return { x: e.x, y: e.y, hp: e.hp }; });
  await tp(r.x - 22, r.y - 4);
  await ev(() => { const p = window.__game.player; p.facing = 1; });
  await wait(100);
  await page.keyboard.press('KeyX');
  await wait(350);
  r = await ev(() => { const g = window.__game; const e = g.enemies.getChildren().find(e => e.kind === 'goblin'); return { hp: e.hp }; });
  ok(r.hp === 1, 'espada causa 1 de dano no goblin (2→1)', r);

  // C. Dano por contato
  await load(1);
  r = await ev(() => { const g = window.__game; const s = g.enemies.getChildren().find(e => e.kind === 'slime'); s.hopTimer = 99; return { x: s.x, y: s.y }; });
  await tp(r.x - 8, r.y - 6);
  await wait(400);
  r = await ev(() => ({ hp: window.__game.state.hp, inv: window.__game.player.invuln > 0 }));
  ok(r.hp === MAXHP - 1 && r.inv, 'contato com inimigo tira 1 de vida e dá invencibilidade', r);

  // D. Espinhos
  await load(1);
  r = await ev(() => { const g = window.__game; const s = g.spikes[0]; return { x: s.centerX, y: s.top }; });
  await tp(r.x, r.y - 30);
  await wait(600);
  r = await ev(() => ({ hp: window.__game.state.hp }));
  ok(r.hp === MAXHP - 1, 'espinhos causam dano', r);

  // E. Buraco → volta à última posição segura
  await load(1);
  r = await ev(() => { const g = window.__game; const row = g.lvl.grid[14]; const c = row.indexOf('#...') + 2; return { x: c * 16 + 8 }; });
  await tp(r.x - 60, 200); await wait(400);
  await tp(r.x, 150);
  await wait(1600);
  r = await ev(() => { const g = window.__game; const p = g.player; return { hp: g.state.hp, y: Math.round(p.y), dead: p.dead, x: Math.round(p.x) }; });
  ok(r.hp === MAXHP - 1 && r.y < 230 && !r.dead, 'queda no buraco: -1 vida e volta ao chão', r);

  // F. Checkpoint + morte → respawn no checkpoint
  await load(1);
  r = await ev(() => { const cp = window.__game.checkpoints[0]; return { x: cp.x, y: cp.y }; });
  await tp(r.x, r.y - 2); await wait(300);
  const cpOn = await ev(() => window.__game.checkpoints[0].activated);
  ok(cpOn, 'checkpoint ativa ao tocar');
  await tp(r.x + 200, 180); await wait(300);
  await ev(() => { const g = window.__game; g.state.hp = 1; g.player.invuln = 0; g.damagePlayer(g.player.x + 5); });
  await wait(300);
  const deadAnim = await ev(() => window.__game.player.anims.currentAnim.key);
  await wait(1700);
  r = await ev(() => { const g = window.__game; return { lives: g.state.lives, hp: g.state.hp, x: Math.round(g.player.x), dead: g.player.dead, cpx: g.checkpoint.x }; });
  ok(deadAnim === 'knight-death' && r.lives === LIVES - 1 && r.hp === MAXHP && Math.abs(r.x - r.cpx) < 4 && !r.dead, 'morte: animação, -1 vida extra, respawn no checkpoint', { deadAnim, ...r });

  // G. Pausa com ESC
  await page.keyboard.press('Escape'); await wait(300);
  r = await ev(() => ({ pause: window.__phaser.scene.isActive('Pause'), gamePaused: window.__phaser.scene.isPaused('Game') }));
  ok(r.pause && r.gamePaused, 'ESC pausa o jogo', r);
  await page.screenshot({ path: S + 'pause.png' });
  await page.keyboard.press('Escape'); await wait(300);
  r = await ev(() => ({ pause: window.__phaser.scene.isActive('Pause'), game: window.__phaser.scene.isActive('Game') }));
  ok(!r.pause && r.game, 'ESC retoma o jogo', r);

  // H. Game over
  await ev(() => { const g = window.__game; g.state.lives = 1; g.state.hp = 1; g.player.invuln = 0; g.damagePlayer(g.player.x + 5); });
  await wait(2600);
  r = await ev(() => ({ go: window.__phaser.scene.isActive('GameOver') }));
  ok(r.go, 'sem vidas → tela de derrota', r);
  await page.screenshot({ path: S + 'gameover.png' });

  // I. Conclusão de fase + salvamento
  await load(1);
  r = await ev(() => { const p = window.__game.portal; return { x: p.x, y: p.y }; });
  await tp(r.x - 30, r.y); await wait(200);
  await page.keyboard.down('ArrowRight'); await wait(500); await page.keyboard.up('ArrowRight');
  await wait(2300);
  r = await ev(() => ({ lc: window.__phaser.scene.isActive('LevelComplete'), save: JSON.parse(localStorage.getItem('fantasy-pixel-adventure:save:v1') || 'null') }));
  ok(r.lc && r.save && r.save.unlocked === 2 && r.save.levels[1].completed, 'portal conclui a fase e salva desbloqueio', { lc: r.lc, unlocked: r.save?.unlocked });
  await page.screenshot({ path: S + 'complete.png' });

  // J. Plataforma móvel (fase 2) carrega o jogador
  await load(2);
  r = await ev(() => { const pl = window.__game.platforms.getChildren().find(p => p.axis === 'x'); return { x: pl.x, y: pl.y, top: pl.body.top }; });
  await tp(r.x, r.top - 14); await wait(400);
  const a = await ev(() => { const g = window.__game; const pl = g.platforms.getChildren().find(p => p.axis === 'x'); return { px: g.player.x, plx: pl.x, py: g.player.body.bottom, top: pl.body.top }; });
  await wait(800);
  const b = await ev(() => { const g = window.__game; const pl = g.platforms.getChildren().find(p => p.axis === 'x'); return { px: g.player.x, plx: pl.x, py: g.player.body.bottom, top: pl.body.top }; });
  ok(Math.abs((b.px - a.px) - (b.plx - a.plx)) < 3 && Math.abs(b.py - b.top) < 2, 'plataforma móvel carrega o jogador', { a, b });

  // K. Plataforma vertical
  r = await ev(() => { const pl = window.__game.platforms.getChildren().find(p => p.axis === 'y'); return { x: pl.x, top: pl.body.top }; });
  await tp(r.x, r.top - 14); await wait(1500);
  const b2 = await ev(() => { const g = window.__game; const pl = g.platforms.getChildren().find(p => p.axis === 'y'); return { py: Math.round(g.player.body.bottom), top: Math.round(pl.body.top), ground: g.player.onGround }; });
  ok(Math.abs(b2.py - b2.top) <= 2, 'plataforma vertical sustenta o jogador', b2);

  // L. Estalactite cai e fere
  await load(2);
  r = await ev(() => { const s = window.__game.stalactites[0]; return { x: s.x, y: s.y }; });
  await tp(r.x - 60, 200); await wait(300);
  await tp(r.x, 200); await wait(1300);
  r = await ev(() => ({ hp: window.__game.state.hp, n: window.__game.stalactites.length }));
  ok(r.hp === MAXHP - 1 && r.n === 3, 'estalactite cai, causa dano e se desfaz', r);

  console.log(errors.length ? errors.join('\n') : 'sem erros de JS');
  console.log(fails ? `${fails} FALHAS` : 'TODOS OS TESTES PASSARAM');
  await browser.close();
  if (typeof fails !== 'undefined' && fails) process.exit(1);
})();

// Teste automatizado (Playwright): escudo, mercador/loja, economia, poderes das
// espadas, troca de equipamento, salvamento, persistência e migração do save v1.
// Uso: GAME_URL=http://localhost:8080/ node tests/shield-shop.test.cjs
const BASE = process.env.GAME_URL || 'http://127.0.0.1:8080/';
const { chromium } = require('playwright');
const SAVE_KEY = 'fantasy-pixel-adventure:save:v1';
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (x !== undefined ? '  ' + JSON.stringify(x) : '')); if (!c) fails++; };

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const newPage = async (ctx) => {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
    return page;
  };
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  let page = await newPage(ctx);
  const ev = (fn, a) => page.evaluate(fn, a);
  const load = async (lvl) => {
    await page.goto(BASE + '?debug&level=' + lvl);
    await page.waitForFunction(() => window.__game && window.__game.player && window.__game.player.onGround);
    await page.waitForTimeout(300);
  };
  const tp = (x, y) => ev(([x, y]) => { const p = window.__game.player; p.body.reset(x, y); p.body.setVelocity(0, 0); }, [x, y]);
  const wallet = () => ev(async () => (await import('./src/systems/SaveSystem.js')).save.wallet);
  const setWallet = (n) => ev(async (n) => { const { save } = await import('./src/systems/SaveSystem.js'); save.data.wallet = n; save.persist(); if (window.__game) window.__game.state.wallet = n; }, n);

  // ------------------------------------------------------------------ 14. mercador nas três fases
  for (const lvl of [1, 2, 3]) {
    await load(lvl);
    const m = await ev(() => { const g = window.__game; return { has: !!g.merchant, near: g.state.nearShop, safe: g.inSafeZone(g.player.x), enemiesInZone: g.enemies.getChildren().filter((e) => g.inSafeZone(e.x)).length }; });
    ok(m.has && m.near && m.safe && m.enemiesInZone === 0, `fase ${lvl}: mercador no início, jogador já pode comprar, área segura`, m);
  }

  // ------------------------------------------------------------------ loja pausa a fase com segurança
  await load(1);
  await ev(() => { const g = window.__game; const s = g.enemies.getChildren().find((e) => e.kind === 'slime'); s.body.reset(g.player.x + 200, g.player.y); });
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(400);
  const before = await ev(() => ({ shop: !!window.__shop, paused: window.__phaser.scene.isPaused('Game'), ex: window.__game.enemies.getChildren().map((e) => Math.round(e.x)).join(','), touch: document.getElementById('touch-controls').classList.contains('hidden') }));
  await page.waitForTimeout(900);
  const after = await ev(() => window.__game.enemies.getChildren().map((e) => Math.round(e.x)).join(','));
  ok(before.shop && before.paused && before.ex === after, 'E abre a loja e pausa a fase (inimigos parados)', before);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  ok(await ev(() => !window.__shop && window.__phaser.scene.isActive('Game')), 'sair da loja retoma a fase normalmente');
  // Botão LOJA do HUD (toque/clique) também abre
  const btn = await ev(() => { const h = window.__phaser.scene.getScene('HUD'); const b = h.shopBtn; const r = window.__phaser.canvas.getBoundingClientRect(); const s = r.width / window.__phaser.scale.gameSize.width; return { x: r.left + b.x * s, y: r.top + b.y * s, v: b.visible }; });
  await page.mouse.click(btn.x, btn.y);
  await page.waitForTimeout(400);
  ok(btn.v && await ev(() => !!window.__shop), 'botão LOJA do HUD abre a loja', btn);

  // ------------------------------------------------------------------ 8/9. compra e saldo insuficiente (pela interface)
  const clickShop = async (fn) => {
    const pos = typeof fn === 'number' ? await ev(rowPosFn, fn) : await ev(fn);
    await page.mouse.click(pos.x, pos.y);
    await page.waitForTimeout(250);
  };
  const rowPos = (i) => i;
  const rowPosFn = (i) => { const sh = window.__shop; const r = window.__phaser.canvas.getBoundingClientRect(); const s = r.width / window.__phaser.scale.gameSize.width; const row = sh.rows[i]; return { x: r.left + row.bg.x * s, y: r.top + row.y * s }; };
  const actionPos = () => { const sh = window.__shop; const r = window.__phaser.canvas.getBoundingClientRect(); const s = r.width / window.__phaser.scale.gameSize.width; return { x: r.left + sh.actionBtn.x * s, y: r.top + sh.actionBtn.y * s }; };
  await ev(async () => { const { save } = await import('./src/systems/SaveSystem.js'); save.data.wallet = 50; save.persist(); window.__shop.refreshAll(); });
  await clickShop(rowPos(2)); // Espada Flamejante (60)
  await clickShop(actionPos);
  let shopState = await ev(async () => { const { save } = await import('./src/systems/SaveSystem.js'); return { wallet: save.wallet, owns: save.ownsSword('flame'), msg: window.__shop.lastMessage }; });
  ok(shopState.wallet === 50 && !shopState.owns && /insuficientes/i.test(shopState.msg), 'compra sem saldo é bloqueada (moedas intactas + aviso)', shopState);
  await clickShop(rowPos(1)); // Espada Congelante (35)
  await clickShop(actionPos);
  shopState = await ev(async () => { const { save } = await import('./src/systems/SaveSystem.js'); return { wallet: save.wallet, owns: save.ownsSword('frost'), msg: window.__shop.lastMessage, label: window.__shop.actionBtn.label.current }; });
  ok(shopState.wallet === 15 && shopState.owns && /realizada/i.test(shopState.msg), 'compra desconta as moedas na hora', shopState);
  ok(shopState.label === 'EQUIPAR', 'item comprado passa a mostrar EQUIPAR', shopState.label);
  await clickShop(actionPos);
  shopState = await ev(async () => { const { save } = await import('./src/systems/SaveSystem.js'); return { eq: save.equipped, label: window.__shop.actionBtn.label.current, row: window.__shop.rows[1].status.current }; });
  ok(shopState.eq === 'frost' && shopState.label === 'EQUIPADA' && shopState.row === 'EQUIPADA', 'equipar pela loja marca EQUIPADA', shopState);
  await clickShop(actionPos);
  ok(/já está equipada/i.test(await ev(() => window.__shop.lastMessage)), 'aviso de equipamento já equipado');
  await clickShop(rowPos(4)); // Lendária (bloqueada: fase 2 não concluída)
  await ev(async () => { const { save } = await import('./src/systems/SaveSystem.js'); save.data.wallet = 999; save.persist(); window.__shop.refreshAll(); });
  await clickShop(actionPos);
  shopState = await ev(async () => { const { save } = await import('./src/systems/SaveSystem.js'); return { owns: save.ownsSword('legend'), wallet: save.wallet, msg: window.__shop.lastMessage }; });
  ok(!shopState.owns && shopState.wallet === 999 && /bloqueada/i.test(shopState.msg), 'Espada Lendária exige progressão (fase 2)', shopState);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // ------------------------------------------------------------------ 11. troca de equipamento aplicada ao personagem
  let pl = await ev(() => ({ sword: window.__game.player.sword.id, tex: window.__game.player.texture.key, dmg: window.__game.player.damage }));
  ok(pl.sword === 'frost' && pl.tex === 'knight_frost' && pl.dmg === 1.5, 'ao sair da loja o cavaleiro usa a nova espada (visual + dano)', pl);

  // ------------------------------------------------------------------ 4-7. escudo
  await load(1);
  await ev(() => { const g = window.__game; g.state.hp = 4; g.enemies.getChildren().slice().forEach((e) => e.destroy()); });
  await tp(700, 190);
  await page.waitForTimeout(300);
  await page.keyboard.down('KeyS');
  await page.waitForTimeout(250);
  let sh = await ev(() => { const p = window.__game.player; return { guard: p.guarding, anim: p.anims.currentAnim.key, st: p.stamina }; });
  ok(sh.guard && /guard|block/.test(sh.anim), 'escudo ativa a postura de defesa (animação própria)', sh);
  // inimigo pela FRENTE (jogador olha para a direita)
  const spawnFront = (dx) => ev((dx) => { const g = window.__game; const p = g.player; const e = g.spawnEnemy('g', p.x + dx, p.body.bottom); e.timer = 99; e.dir = dx > 0 ? -1 : 1; return true; }, dx);
  await spawnFront(14);
  await page.waitForTimeout(250);
  sh = await ev(() => { const g = window.__game; const p = g.player; return { hp: g.state.hp, st: Math.round(p.stamina), facing: p.facing, invuln: p.invuln }; });
  ok(sh.hp === 4 && sh.st < 100, 'ataque frontal é bloqueado (sem dano, gasta resistência)', sh);
  // projétil pela frente
  const st0 = await ev(() => window.__game.player.stamina);
  await ev(() => { const g = window.__game; const p = g.player; g.enemies.getChildren().slice().forEach((e) => e.destroy()); g.spawnShot('bolt', p.x + 60, p.y - 2, -120, 0, { fromX: p.x + 60 }); });
  await page.waitForTimeout(700);
  sh = await ev(() => { const g = window.__game; return { hp: g.state.hp, st: Math.round(g.player.stamina), shots: g.shots.getChildren().length }; });
  ok(sh.hp === 4 && sh.st < st0 && sh.shots === 0, 'projétil frontal é bloqueado e destruído', sh);
  // pelas COSTAS
  await ev(() => { const g = window.__game; const p = g.player; const e = g.spawnEnemy('g', p.x - 14, p.body.bottom); e.timer = 99; e.dir = 1; });
  await page.waitForTimeout(250);
  sh = await ev(() => ({ hp: window.__game.state.hp, guard: window.__game.player.guarding }));
  ok(sh.hp === 3, 'ataque pelas costas NÃO é bloqueado', sh);
  await page.keyboard.up('KeyS');
  // consumo até quebrar e recuperação
  await load(1);
  await ev(() => { const g = window.__game; g.enemies.getChildren().slice().forEach((e) => e.destroy()); g.player.stamina = 20; });
  await tp(700, 190);
  await page.waitForTimeout(200);
  await page.keyboard.down('KeyS');
  await page.waitForTimeout(150);
  await ev(() => { const g = window.__game; const p = g.player; for (let i = 0; i < 2; i++) g.spawnShot('bolt', p.x + 30 + i * 70, p.y - 2, -150, 0, {}); });
  await page.waitForTimeout(900);
  sh = await ev(() => { const p = window.__game.player; return { broken: p.shieldBroken, guard: p.guarding, st: Math.round(p.stamina), ui: document.querySelector('[data-action=shield]').classList.contains('broken') }; });
  ok(sh.broken && !sh.guard, 'resistência zerada: escudo fica indisponível (mesmo segurando o botão)', sh);
  await page.keyboard.up('KeyS');
  await page.waitForTimeout(2200);
  sh = await ev(() => { const p = window.__game.player; return { broken: p.shieldBroken, st: Math.round(p.stamina) }; });
  ok(!sh.broken && sh.st >= 45, 'resistência se recupera e o escudo volta', sh);
  await page.waitForTimeout(2500);
  sh = await ev(() => Math.round(window.__game.player.stamina));
  ok(sh === 100, 'resistência recupera até o máximo quando não defende', sh);
  // não trava: soltar o escudo devolve movimento normal
  await page.keyboard.down('KeyS'); await page.waitForTimeout(200); await page.keyboard.up('KeyS');
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(700);
  sh = await ev(() => ({ vx: Math.round(window.__game.player.body.velocity.x), guard: window.__game.player.guarding }));
  await page.keyboard.up('ArrowRight');
  ok(!sh.guard && sh.vx > 90, 'depois de defender o personagem anda/corre normalmente', sh);

  // ------------------------------------------------------------------ 10. poderes das espadas (efeitos reais)
  const equip = (id) => ev(async (id) => { const { save } = await import('./src/systems/SaveSystem.js'); if (!save.data.swords.includes(id)) save.data.swords.push(id); save.equip(id); window.__game.applyEquipment(); window.__game.player.sword.effect && (window.__game.player.sword.effect.chance = 1); }, id);
  // espera a recarga do golpe anterior (0,34 s) antes de atacar
  const strike = async () => { await page.waitForTimeout(380); await page.keyboard.down('KeyX'); await page.waitForTimeout(60); await page.keyboard.up('KeyX'); };
  // Alvos com 20 de vida; freeze = parados (não andam nem encostam no jogador).
  const prepTarget = (kind = 'g', dx = 16, extra = null, freeze = true) => ev(([kind, dx, extra, freeze]) => {
    const g = window.__game; const p = g.player;
    g.enemies.getChildren().slice().forEach((e) => e.destroy());
    p.facing = 1; p.setFlipX(false); g.state.hp = 99;
    const mk = (x) => { const e = g.spawnEnemy(kind, x, p.body.bottom); e.hp = 20; e.timer = 99; e.throwTimer = 99; if (freeze) e.update = () => {}; return e; };
    window.__targets = [mk(p.x + dx)];
    if (extra) window.__targets.push(mk(p.x + dx + extra));
    return true;
  }, [kind, dx, extra, freeze]);
  await load(1);
  await tp(700, 190); await page.waitForTimeout(300);
  // Flamejante: queimadura continua causando dano depois do golpe
  await equip('flame');
  await prepTarget();
  await page.waitForTimeout(100);
  await strike();
  await page.waitForTimeout(150);
  const b1 = await ev(() => { const e = window.__targets[0]; return { hp: e.hp, burn: !!e.burn }; });
  await page.waitForTimeout(1700);
  const b2 = await ev(() => window.__targets[0].hp);
  ok(b1.burn && b1.hp === 18 && b2 <= 16.5, 'Espada Flamejante: dano 2 + queimadura (dano contínuo)', { b1, depois: b2 });
  // Congelante: inimigo fica mais lento
  await equip('frost');
  await prepTarget('g', 16);
  await page.waitForTimeout(100);
  await strike();
  await page.waitForTimeout(700);
  // libera o movimento do alvo (estava parado só durante o golpe) para medir a velocidade
  const f1 = await ev(() => { const e = window.__targets[0]; delete e.update; e.stun = 0; e.timer = 99; e.state = 'patrol'; return { slow: e.slowT > 0, factor: e.timeFactor, hp: e.hp }; });
  await page.waitForTimeout(120);
  const fv = await ev(() => Math.abs(Math.round(window.__targets[0].body.velocity.x)));
  ok(f1.slow && f1.factor < 1 && f1.hp === 18.5 && fv > 0 && fv < 20, 'Espada Congelante: dano 1,5 + lentidão real (velocidade reduzida)', { ...f1, vx: fv });
  // Elétrica: atordoa e salta para outro inimigo
  await equip('shock');
  await prepTarget('g', 16, 40);
  await page.waitForTimeout(100);
  await strike();
  await page.waitForTimeout(150);
  const s1 = await ev(() => window.__targets.map((e) => ({ hp: e.hp, stun: +e.stun.toFixed(2) })));
  ok(s1[0].hp === 17.5 && s1[0].stun > 0.8 && s1[1].hp === 19 && s1[1].stun > 0.3, 'Espada Elétrica: dano 2,5 + choque atordoa e salta para o vizinho', s1);
  // Lendária: onda de luz fere inimigo distante e destrói projéteis
  await equip('legend');
  await prepTarget('g', 70);
  await ev(() => { const g = window.__game; const p = g.player; g.spawnShot('bone', p.x + 50, p.y - 4, -10, 0, {}); });
  await page.waitForTimeout(80);
  await strike();
  await page.waitForTimeout(600);
  const l1 = await ev(() => ({ hp: window.__targets[0].hp, shots: window.__game.shots.getChildren().length }));
  ok(l1.hp === 18.5 && l1.shots === 0, 'Espada Lendária: onda de luz fere a distância e destrói projéteis', l1);
  // Ferro: sem efeito
  await equip('iron');
  await prepTarget('g', 16);
  await page.waitForTimeout(100);
  await strike();
  await page.waitForTimeout(150);
  const i1 = await ev(() => { const e = window.__targets[0]; return { hp: e.hp, burn: !!e.burn, slow: e.slowT > 0, shock: e.shockT > 0 }; });
  ok(i1.hp === 19 && !i1.burn && !i1.slow && !i1.shock, 'Espada de Ferro: dano 1, sem efeito especial', i1);
  // Moedas por inimigo derrotado
  const w0 = await wallet();
  await ev(() => { const e = window.__targets[0]; e.hit(99, e.x - 5); });
  await page.waitForTimeout(200);
  const w1 = await wallet();
  ok(w1 === w0 + 2, 'derrotar um goblin dá 2 moedas para a carteira', { antes: w0, depois: w1 });
  // Moeda da fase vai para a carteira
  await ev(() => { const g = window.__game; const c = g.items.find((i) => i.kind === 'coin'); g.player.body.reset(c.x, c.y); });
  await page.waitForTimeout(200);
  ok(await wallet() === w1 + 1, 'moeda coletada na fase entra na carteira');

  // ------------------------------------------------------------------ 12/13. salvamento e persistência após reiniciar o navegador
  await setWallet(123);
  await ev(async () => { const { save } = await import('./src/systems/SaveSystem.js'); save.data.swords = ['iron', 'frost', 'flame']; save.data.upgrades = ['heart_plus']; save.equip('flame'); });
  const raw = await ev((k) => JSON.parse(localStorage.getItem(k)), SAVE_KEY);
  ok(raw.version === 2 && raw.wallet === 123 && raw.equipped === 'flame' && raw.swords.includes('frost') && raw.upgrades.includes('heart_plus'), 'compras, espada equipada, melhorias e moedas gravadas no localStorage', { v: raw.version, w: raw.wallet, eq: raw.equipped, sw: raw.swords, up: raw.upgrades });
  const storage = await ctx.storageState();
  await ctx.close();
  const ctx2 = await browser.newContext({ viewport: { width: 844, height: 390 }, storageState: storage });
  page = await newPage(ctx2);
  await load(2);
  const per = await ev(async () => { const { save } = await import('./src/systems/SaveSystem.js'); const g = window.__game; return { w: save.wallet, sword: g.player.sword.id, maxHp: g.state.maxHp, swords: save.data.swords }; });
  ok(per.w === 123 && per.sword === 'flame' && per.maxHp === 5 && per.swords.length === 3, 'após fechar e abrir o navegador: moedas, espadas e melhorias continuam', per);
  // Morrer/reiniciar não perde equipamentos
  await ev(() => { const g = window.__game; g.state.lives = 1; g.killPlayer(); });
  await page.waitForTimeout(2600);
  const go = await ev(async () => { const { save } = await import('./src/systems/SaveSystem.js'); return { over: window.__phaser.scene.isActive('GameOver'), sword: save.equipped, w: save.wallet }; });
  ok(go.over && go.sword === 'flame' && go.w === 123, 'game over não apaga moedas nem equipamentos', go);
  // Game over depois de um checkpoint: "Voltar ao Checkpoint" retoma dali
  await load(1);
  const cp = await ev(() => { const g = window.__game; const c = g.checkpoints[1]; g.player.body.reset(c.x, c.y); return { x: c.x }; });
  await page.waitForTimeout(300);
  await ev(() => { const g = window.__game; g.state.lives = 1; g.killPlayer(); });
  await page.waitForTimeout(2600);
  const goBtns = await ev(() => window.__phaser.scene.getScene('GameOver').menuNav.buttons.map((b) => b.label.current));
  ok(goBtns[0] === 'VOLTAR AO CHECKPOINT', 'game over oferece "Voltar ao Checkpoint"', goBtns);
  await ev(() => window.__phaser.scene.getScene('GameOver').menuNav.buttons[0].activate());
  await page.waitForFunction(() => window.__game && window.__game.player && window.__game.player.onGround);
  await page.waitForTimeout(300);
  const back = await ev(() => { const g = window.__game; return { x: Math.round(g.player.x), on: g.checkpoints.map((c) => c.activated), lives: g.state.lives }; });
  ok(Math.abs(back.x - cp.x) < 4 && back.on[0] && back.on[1] && back.lives === 4, 'recomeça no checkpoint com as vidas cheias', { ...back, cpx: cp.x });
  await ctx2.close();

  // ------------------------------------------------------------------ dificuldade progressiva
  const ctx4 = await browser.newContext({ viewport: { width: 844, height: 390 } });
  page = await newPage(ctx4);
  const speeds = [];
  for (const lvl of [1, 2, 3]) {
    await load(lvl);
    speeds.push(await ev(() => { const g = window.__game; return { speed: g.difficulty.speed, cooldown: g.difficulty.cooldown }; }));
  }
  ok(speeds[0].speed < speeds[1].speed && speeds[1].speed < speeds[2].speed && speeds[2].speed < 1, 'inimigos mais lentos que antes e dificuldade crescente entre as fases', speeds.map((d) => d.speed));
  ok(speeds[0].cooldown > speeds[1].cooldown && speeds[1].cooldown > speeds[2].cooldown && speeds[2].cooldown > 1, 'ataques menos frequentes (mais ainda na fase 1)', speeds.map((d) => d.cooldown));
  await ctx4.close();

  // ------------------------------------------------------------------ 15. compatibilidade com o progresso anterior (save v1)
  const ctx3 = await browser.newContext({ viewport: { width: 844, height: 390 } });
  await ctx3.addInitScript(([k]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem(k, JSON.stringify({ version: 1, unlocked: 3, lastLevel: 3, highScore: 9999, gameCompleted: false,
      levels: { 1: { best: 5000, bestCoins: 30, totalCoins: 38, completed: true }, 2: { best: 4999, bestCoins: 25, totalCoins: 37, completed: true } },
      settings: { music: false, sfx: true, touch: 'off' } }));
  }, [SAVE_KEY]);
  page = await newPage(ctx3);
  await page.goto(BASE);
  await page.waitForTimeout(1500);
  const mig = await ev(async (k) => { const { save } = await import('./src/systems/SaveSystem.js'); const raw = JSON.parse(localStorage.getItem(k)); return { unlocked: save.data.unlocked, hs: save.data.highScore, l1: save.levelStats(1).best, music: save.settings.music, touch: save.settings.touch, wallet: save.wallet, swords: save.data.swords, eq: save.equipped, rawV: raw.version, from: raw.migratedFrom, legendLock: save.lockedReason({ requires: { completedLevel: 2, label: 'x' } }) }; }, SAVE_KEY);
  ok(mig.unlocked === 3 && mig.hs === 9999 && mig.l1 === 5000 && mig.music === false && mig.touch === 'off', 'save v1: fases, recordes e configurações preservados', mig);
  ok(mig.wallet === 55 && mig.swords.join() === 'iron' && mig.eq === 'iron' && mig.rawV === 2 && mig.from === 1, 'save v1 migrado para v2 (saldo inicial = moedas dos recordes)', mig);
  ok(mig.legendLock === null, 'progresso antigo (fase 2 concluída) libera a Espada Lendária');
  // Dados corrompidos não quebram o jogo
  await ev((k) => localStorage.setItem(k, JSON.stringify({ version: 2, wallet: 'abc', swords: ['xyz', 'frost'], equipped: 'nada', upgrades: [1, 'heart_plus'] })), SAVE_KEY);
  await page.reload();
  await page.waitForTimeout(1200);
  const bad = await ev(async () => { const { save } = await import('./src/systems/SaveSystem.js'); return { w: save.wallet, sw: save.data.swords, eq: save.equipped, up: save.data.upgrades }; });
  ok(bad.w === 0 && bad.sw.join() === 'iron,frost' && bad.eq === 'iron' && bad.up.join() === 'heart_plus', 'save corrompido é saneado sem erro', bad);
  await ctx3.close();

  console.log(errors.join('\n') || 'sem erros de JS');
  console.log(fails ? fails + ' FALHAS' : 'TODOS OS TESTES PASSARAM');
  await browser.close();
  process.exit(fails ? 1 : 0);
})();

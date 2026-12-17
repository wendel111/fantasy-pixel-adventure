// Teste automatizado (Playwright). Uso: GAME_URL=http://localhost:8080/ node tests/touch-mobile.test.cjs
const BASE = process.env.GAME_URL || 'http://127.0.0.1:8080/';
const { chromium, devices } = require('playwright');
const S = require('path').join(require('os').tmpdir(), 'fpa-');
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (x ? '  ' + JSON.stringify(x) : '')); if (!c) fails++; };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13 landscape'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 8, radiusY: 8, force: 1 })) });
  const ev = (fn, a) => page.evaluate(fn, a);
  // O CDP não solta um dedo isolado quando a lista diminui em touchMove: para
  // "levantar" alguns dedos, encerra todos e recoloca os que continuam (no aparelho
  // real cada dedo gera seu próprio pointerup).
  const lift = async (keep) => { await touch('touchEnd', []); if (keep.length) await touch('touchStart', keep); };
  const vp = page.viewportSize();
  console.log('viewport', vp);

  await page.goto(BASE);
  await page.waitForTimeout(1500);
  let vis = await ev(() => !document.getElementById('touch-controls').classList.contains('hidden'));
  ok(!vis, 'controles touch ocultos no menu');
  await page.screenshot({ path: S + 'm_menu.png' });

  // Toca no botão JOGAR (canvas Phaser) — mapeia coords do jogo p/ tela
  const pos = await ev(() => { const g = window.__phaser; const m = g.scene.getScene('Menu'); const b = m.menuNav.buttons[0]; const r = g.canvas.getBoundingClientRect(); const s = r.width / g.scale.gameSize.width; return { x: r.left + b.x * s, y: r.top + b.y * s }; });
  await touch('touchStart', [[pos.x, pos.y, 1]]); await page.waitForTimeout(60); await touch('touchEnd', []);
  await page.waitForTimeout(1200);
  const inGame = await ev(() => !!window.__game && window.__phaser.scene.isActive('Game'));
  ok(inGame, 'toque em JOGAR inicia a partida');
  vis = await ev(() => !document.getElementById('touch-controls').classList.contains('hidden'));
  ok(vis, 'controles touch visíveis na partida');
  await page.waitForTimeout(1500);

  const rect = (sel) => ev((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; }, sel);
  const L = await rect('[data-action=left]'), R = await rect('[data-action=right]'), J = await rect('[data-action=jump]'), A = await rect('[data-action=attack]'), SH = await rect('[data-action=shield]');
  console.log('botões (px):', { L, R, J, A, SH });
  const st = () => ev(() => { const p = window.__game.player; return { x: Math.round(p.x), vx: Math.round(p.body.velocity.x), vy: Math.round(p.body.velocity.y), ground: p.onGround, atk: p.attacking, guard: p.guarding }; });

  // Ergonomia: botões grandes, sem sobreposição e dentro da tela; esquerda = direcional, direita = ações.
  const boxes = await ev(() => [...document.querySelectorAll('.tc-btn')].map((b) => { const r = b.getBoundingClientRect(); return { a: b.dataset.action, l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width }; }));
  const vpw = page.viewportSize().width, vph = page.viewportSize().height;
  const overlaps = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const p = boxes[i], q = boxes[j];
    if (p.l < q.r && p.r > q.l && p.t < q.b && p.b > q.t) overlaps.push(p.a + '×' + q.a);
  }
  ok(boxes.every((b) => b.w >= 44), 'todos os botões com pelo menos 44px', boxes.map((b) => b.a + ':' + Math.round(b.w)));
  ok(!overlaps.length, 'nenhum botão sobreposto', overlaps);
  ok(boxes.every((b) => b.l >= 0 && b.t >= 0 && b.r <= vpw && b.b <= vph), 'botões dentro da tela');
  ok(L.x < vpw / 2 && R.x < vpw / 2 && J.x > vpw / 2 && A.x > vpw / 2 && SH.x > vpw / 2, 'esquerda: ◀ ▶ | direita: pular, atacar, escudo');

  // Segurar direita
  let s0 = await st();
  await touch('touchStart', [[R.x, R.y, 1]]);
  await page.waitForTimeout(500);
  let s1 = await st();
  ok(s1.x > s0.x + 20 && s1.vx > 0, 'segurar ▶ move para a direita', { s0, s1 });
  // Segurar direita + tocar pular (multitoque)
  await touch('touchMove', [[R.x, R.y, 1], [J.x, J.y, 2]]);
  await page.waitForTimeout(120);
  let s2 = await st();
  ok(s2.vy < 0 && s2.vx > 0, 'andar + pular simultâneos', s2);
  await page.screenshot({ path: S + 'm_jump.png' });
  // solta pulo, mantém direita, toca ataque com o mesmo polegar
  await lift([[R.x, R.y, 1]]);
  await page.waitForTimeout(500);
  await touch('touchMove', [[R.x, R.y, 1], [A.x, A.y, 3]]);
  await page.waitForTimeout(60);
  let s3 = await st();
  ok(s3.atk, 'andar + atacar simultâneos', s3);
  await lift([[R.x, R.y, 1]]);
  // Desliza o polegar de ▶ para ◀ sem soltar
  await touch('touchMove', [[L.x, L.y, 1]]);
  await page.waitForTimeout(400);
  let s4 = await st();
  ok(s4.vx < 0, 'deslizar ▶→◀ troca a direção sem soltar', s4);
  // Escudo + andar (multitoque): defende e anda devagar
  await touch('touchMove', [[L.x, L.y, 1], [SH.x, SH.y, 12]]);
  await page.waitForTimeout(350);
  let g1 = await st();
  ok(g1.guard && g1.vx < 0 && g1.vx > -60, 'andar + escudo simultâneos (defende andando devagar)', g1);
  const shieldActive = await ev(() => document.querySelector('[data-action=shield]').classList.contains('active'));
  ok(shieldActive, 'botão do escudo acende ao pressionar');
  // Escudo + pular
  await touch('touchMove', [[L.x, L.y, 1], [SH.x, SH.y, 12], [J.x, J.y, 13]]);
  await page.waitForTimeout(100);
  let g2 = await st();
  ok(g2.guard && g2.vy < 0, 'escudo + pular simultâneos', g2);
  // Solta o escudo e o pulo, mantém a direção: volta à velocidade normal e ataca
  await lift([[L.x, L.y, 1]]);
  await page.waitForTimeout(500);
  await touch('touchMove', [[L.x, L.y, 1], [A.x, A.y, 14]]);
  await page.waitForTimeout(60);
  let g3 = await st();
  ok(!g3.guard && g3.atk, 'soltar o escudo libera o ataque (sem travar)', g3);
  await lift([[L.x, L.y, 1]]);
  await page.waitForTimeout(200);
  // Soltar tudo → para
  await touch('touchEnd', []);
  await page.waitForTimeout(400);
  let s5 = await st();
  const active = await ev(() => [...document.querySelectorAll('.tc-btn.active')].length);
  ok(s5.vx === 0 && active === 0, 'soltar o dedo interrompe o comando', { s5, active });
  // touchcancel (ex.: notificação do sistema) não deixa botão preso
  await touch('touchStart', [[R.x, R.y, 5]]);
  await page.waitForTimeout(150);
  await touch('touchCancel', []);
  await page.waitForTimeout(300);
  let s6 = await st();
  const state = await ev(() => ({ ...window.__touch?.state }));
  ok(s6.vx === 0, 'touchcancel libera o botão', s6);
  // Toque rápido no pulo (mais curto que 1 quadro)
  await page.waitForTimeout(300);
  await touch('touchStart', [[J.x, J.y, 7]]); await touch('touchEnd', []);
  await page.waitForTimeout(80);
  let s7 = await st();
  ok(s7.vy < 0, 'toque muito rápido no pulo é registrado', s7);
  // perda de foco
  await touch('touchStart', [[R.x, R.y, 9]]);
  await page.waitForTimeout(100);
  await ev(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(300);
  const paused = await ev(() => window.__phaser.scene.isActive('Pause'));
  const act2 = await ev(() => [...document.querySelectorAll('.tc-btn.active')].length);
  ok(paused && act2 === 0, 'perder o foco pausa e libera os botões', { paused, act2 });
  const hiddenInPause = await ev(() => document.getElementById('touch-controls').classList.contains('hidden'));
  ok(hiddenInPause, 'controles ocultos no menu de pausa');
  await touch('touchEnd', []);
  await page.screenshot({ path: S + 'm_pause.png' });
  // Toque em Continuar
  const cpos = await ev(() => { const g = window.__phaser; const m = g.scene.getScene('Pause'); const b = m.menuNav.buttons[0]; const r = g.canvas.getBoundingClientRect(); const s = r.width / g.scale.gameSize.width; return { x: r.left + b.x * s, y: r.top + b.y * s }; });
  await touch('touchStart', [[cpos.x, cpos.y, 11]]); await page.waitForTimeout(50); await touch('touchEnd', []);
  await page.waitForTimeout(400);
  ok(await ev(() => window.__phaser.scene.isActive('Game')), 'tocar em Continuar retoma');

  // Câmera: jogador acima da faixa dos botões
  const py = await ev(() => { const g = window.__game; const cam = g.cameras.main; const r = window.__phaser.canvas.getBoundingClientRect(); const s = r.height / 240; return r.top + (g.player.y - cam.scrollY) * s; });
  ok(py < J.y - J.w / 2, 'jogador aparece acima dos botões de toque', { playerScreenY: Math.round(py), buttonsTop: Math.round(J.y - J.w / 2) });
  await page.screenshot({ path: S + 'm_game.png' });

  // Orientação retrato
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  let rot = await ev(() => !document.getElementById('rotate-overlay').classList.contains('hidden'));
  let pausedP = await ev(() => window.__phaser.scene.isActive('Pause'));
  ok(rot && pausedP, 'retrato: aviso para girar + jogo pausado', { rot, pausedP });
  await page.screenshot({ path: S + 'm_portrait.png' });
  await page.tap('#rotate-continue');
  await page.waitForTimeout(300);
  rot = await ev(() => !document.getElementById('rotate-overlay').classList.contains('hidden'));
  ok(!rot, '"Jogar assim mesmo" fecha o aviso (não bloqueia)');
  await page.screenshot({ path: S + 'm_portrait_play.png' });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(600);
  const gw = await ev(() => window.__phaser.scale.gameSize.width);
  ok(gw > 500, 'volta à paisagem e reajusta a largura lógica', { gw });
  await page.screenshot({ path: S + 'm_back_landscape.png' });

  console.log(errors.join('\n') || 'sem erros de JS');
  console.log(fails ? fails + ' FALHAS' : 'TODOS OS TESTES PASSARAM');
  await browser.close();
  if (typeof fails !== 'undefined' && fails) process.exit(1);
})();

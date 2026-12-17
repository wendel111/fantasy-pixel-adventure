// Teste automatizado (Playwright). Uso: GAME_URL=http://localhost:8080/ node tests/audio-performance.test.cjs
const BASE = process.env.GAME_URL || 'http://127.0.0.1:8080/';
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE);
  await page.waitForTimeout(1200);
  const before = await page.evaluate(async () => { const { audio } = await import('./src/systems/AudioSystem.js'); return { ctx: !!audio.ctx, ready: audio.ready, wanted: audio.wantedTrack }; });
  console.log('antes do gesto:', before);
  await page.mouse.click(10, 380);
  await page.waitForTimeout(500);
  const after = await page.evaluate(async () => {
    const { audio } = await import('./src/systems/AudioSystem.js');
    const names = ['jump','coin','attack','hit','enemyDie','stomp','hurt','death','checkpoint','powerup','heart','oneup','portal','clink','throw','fireball','crumble','shake','bossHit','roar','slam','explosion','select','confirm','pause','victory','gameover'];
    for (const n of names) audio.sfx(n);
    const tracks = ['menu','forest','cave','castle','boss','ending'];
    const res = [];
    for (const t of tracks) { audio.playMusic(t); await new Promise(r => setTimeout(r, 250)); res.push(audio.playing === t); }
    audio.setMusicEnabled(false); const off = audio.musicBus.gain.value;
    audio.setMusicEnabled(true);
    return { state: audio.ctx.state, playing: audio.playing, tracksOk: res, sfx: names.length };
  });
  console.log('depois do gesto:', after);
  // Desempenho: CPU 4x mais lenta, jogando a fase 3 (mais pesada)
  const cdp = await page.context().newCDPSession(page);
  await page.goto(BASE + '?debug&level=3');
  await page.waitForFunction(() => window.__game && window.__game.player);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.keyboard.down('ArrowRight');
  const fps = await page.evaluate(() => new Promise((res) => {
    const samples = []; let last = performance.now(); let n = 0;
    function f(t) { samples.push(t - last); last = t; if (++n < 240) requestAnimationFrame(f); else { samples.sort((a, b) => a - b); res({ avgFps: Math.round(1000 / (samples.reduce((a, b) => a + b) / samples.length)), p95ms: samples[Math.floor(samples.length * 0.95)].toFixed(1), phaserFps: Math.round(window.__phaser.loop.actualFps) }); } }
    requestAnimationFrame(f);
  }));
  console.log('desempenho (CPU 4x mais lenta):', fps);
  const mem = await page.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB' : 'n/d');
  console.log('heap JS:', mem);
  console.log(errors.join('\n') || 'sem erros de JS');
  await browser.close();
  if (typeof fails !== 'undefined' && fails) process.exit(1);
})();

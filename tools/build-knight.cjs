// Gera os PNGs do cavaleiro (uma faixa 32xN por camada) + knight.json.
// A arte vem de src/art/knight.js (pixel art nativo, desenhado pixel a pixel);
// este script apenas a renderiza no Chromium e grava os arquivos.
// Uso: node tools/build-knight.cjs   (requer Playwright)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'assets/sprites/knight');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript' };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end('<!DOCTYPE html><body></body>'); return; }
  const file = path.join(ROOT, url);
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`${base}/`);
  const result = await page.evaluate(async () => {
    const k = await import('/src/art/knight.js');
    const { layers, frames, clipped } = k.buildKnightLayers();
    const png = {};
    for (const name of k.KNIGHT_LAYERS) png[name] = layers[name].toDataURL('image/png');
    return { png, meta: k.knightMeta(frames), clipped };
  });
  await browser.close();
  server.close();
  if (result.clipped.length) {
    console.error('Partes fora do quadro 32x32:', JSON.stringify(result.clipped));
    process.exit(1);
  }
  fs.mkdirSync(OUT, { recursive: true });
  for (const [name, url] of Object.entries(result.png)) {
    const file = path.join(OUT, `knight-${name}.png`);
    fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log('gravado', path.relative(ROOT, file));
  }
  fs.writeFileSync(path.join(OUT, 'knight.json'), JSON.stringify(result.meta, null, 2) + '\n');
  console.log('gravado assets/sprites/knight/knight.json');
});

// Executa todos os testes servindo o jogo em um SUBDIRETÓRIO (como no GitHub Pages).
// Requisitos: Node 18+ e Playwright (npm i -D playwright && npx playwright install chromium).
// Uso: npm test
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PREFIX = '/fantasy-pixel-adventure/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.md': 'text/plain' };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (!url.startsWith(PREFIX)) { res.writeHead(404); res.end('fora do subdiretório'); return; }
  let file = path.join(ROOT, url.slice(PREFIX.length));
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('não encontrado'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

function runTest(file, url) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [file], { env: { ...process.env, GAME_URL: url }, stdio: 'inherit' });
    child.on('exit', (code) => resolve(code));
  });
}

server.listen(0, '127.0.0.1', async () => {
  const url = `http://127.0.0.1:${server.address().port}${PREFIX}`;
  console.log(`Servindo em ${url}\n`);
  const files = fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.cjs')).sort();
  let failed = 0;
  for (const f of files) {
    console.log(`▶ ${f}`);
    // spawn assíncrono: o servidor (neste mesmo processo) continua respondendo
    const code = await runTest(path.join(__dirname, f), url);
    if (code !== 0) { failed++; console.log(`✖ ${f} falhou\n`); } else console.log(`✔ ${f}\n`);
  }
  server.close();
  console.log(failed ? `${failed} arquivo(s) com falha` : 'Todos os testes passaram.');
  process.exit(failed ? 1 : 0);
});

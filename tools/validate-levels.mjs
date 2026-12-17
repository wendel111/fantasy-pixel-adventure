// Valida as fases sem navegador: dimensões dos blocos, elementos obrigatórios
// e contagem de itens. Uso: node tools/validate-levels.mjs
import { LEVELS } from '../src/config/levels.js';

// O parser importa o tileset (só constantes), então replicamos a montagem aqui.
const BASE_ROWS = 17;
let failed = false;

for (const def of LEVELS) {
  const rows = Array.from({ length: BASE_ROWS }, () => '');
  def.chunks.forEach((chunk, ci) => {
    const width = Math.max(...chunk.map((r) => r.length));
    if (chunk.length > BASE_ROWS) { console.error(`Fase ${def.id} bloco ${ci}: ${chunk.length} linhas`); failed = true; }
    if (def.theme !== 'forest' && chunk.length !== BASE_ROWS) {
      console.error(`Fase ${def.id} bloco ${ci}: esperado ${BASE_ROWS} linhas (teto), tem ${chunk.length}`);
      failed = true;
    }
    chunk.forEach((r, ri) => {
      if (r.length !== width) { console.error(`Fase ${def.id} bloco ${ci} linha ${ri}: largura ${r.length} ≠ ${width}`); failed = true; }
    });
    const padded = [...Array(Math.max(0, BASE_ROWS - chunk.length)).fill(''), ...chunk];
    for (let r = 0; r < BASE_ROWS; r++) rows[r] += padded[r].padEnd(width, '.');
  });
  const all = rows.join('\n');
  const count = (ch) => all.split(ch).length - 1;
  const need = { '@': 1, E: 1, S: 1 };
  if (def.boss) Object.assign(need, { B: 1, '!': 1 });
  for (const [ch, n] of Object.entries(need)) {
    if (count(ch) !== n) { console.error(`Fase ${def.id}: '${ch}' aparece ${count(ch)}x (esperado ${n})`); failed = true; }
  }
  console.log(`Fase ${def.id} (${def.name}): ${rows[0].length} colunas | moedas ${count('C')} | checkpoints ${count('K')} | ` +
    `inimigos ${['s', 'b', 'g', 'k', 'n', 'f'].map((c) => `${c}:${count(c)}`).join(' ')}`);
  if (process.argv.includes('--print')) console.log(rows.join('\n'));
}
process.exit(failed ? 1 : 0);

// Converte a definição ASCII de uma fase em dados prontos para a cena:
// grade de tiles (auto-tiling), lista de entidades, lava, portão do chefe.
import { T } from '../art/world.js';
import { TILE } from '../config/constants.js';

export const BASE_ROWS = 17;
export const EXTRA_ROWS = 3; // linhas extras abaixo do mapa (espaço para os botões touch)

/** Junta os blocos e devolve as linhas da fase (sem as linhas extras). */
export function assembleRows(chunks) {
  const rows = Array.from({ length: BASE_ROWS }, () => '');
  const problems = [];
  chunks.forEach((chunk, ci) => {
    if (chunk.length > BASE_ROWS) problems.push(`bloco ${ci}: ${chunk.length} linhas (máx ${BASE_ROWS})`);
    const width = Math.max(...chunk.map((r) => r.length));
    chunk.forEach((r, ri) => { if (r.length !== width) problems.push(`bloco ${ci} linha ${ri}: largura ${r.length} ≠ ${width}`); });
    const padded = [...Array(Math.max(0, BASE_ROWS - chunk.length)).fill(''), ...chunk.slice(-BASE_ROWS)];
    for (let r = 0; r < BASE_ROWS; r++) rows[r] += padded[r].padEnd(width, '.');
  });
  return { rows, problems };
}

const SOLID = new Set(['#', 'F']);
const ENTITY_CHARS = new Set(['@', 'K', 'E', 'C', 'G', 'H', 'U', '^', 'v', 'F', 'M', 'W', 'V', 's', 'b', 'g', 'k', 'n', 'f', 'B', 'd', 'T', '!', 'S']);

function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) >>> 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return (h ^ (h >>> 16)) >>> 0;
}

export function parseLevel(def) {
  const { rows: baseRows, problems } = assembleRows(def.chunks);
  if (problems.length) console.warn(`[Fase ${def.id}]`, problems.join('\n'));
  const cols = baseRows[0].length;
  // Estende sólidos/lava da última linha para baixo (área sob os botões touch).
  const last = baseRows[BASE_ROWS - 1];
  const extra = Array.from({ length: EXTRA_ROWS }, () => [...last].map((c) => (c === '#' || c === '~' ? c : '.')).join(''));
  const grid = [...baseRows, ...extra];
  const rows = grid.length;
  const at = (c, r) => (r < 0 ? '#' : r >= rows || c < 0 || c >= cols ? '.' : grid[r][c]);
  const solidAt = (c, r) => (c < 0 || c >= cols ? true : SOLID.has(at(c, r)));

  const tiles = [];
  const entities = [];
  const gates = [];
  const lava = [];
  let triggerX = null;

  for (let r = 0; r < rows; r++) {
    const line = [];
    for (let c = 0; c < cols; c++) {
      const ch = grid[r][c];
      let idx = -1;
      if (ch === '#') {
        if (solidAt(c, r - 1)) {
          const h = hash(c, r) % 10;
          idx = h < 6 ? T.IN_A : h < 8 ? T.IN_B : T.IN_C;
        } else {
          const l = solidAt(c - 1, r);
          const rr = solidAt(c + 1, r);
          idx = l && rr ? T.TOP : !l && !rr ? T.TOP_LR : !l ? T.TOP_L : T.TOP_R;
        }
      } else if (ch === 'F') {
        idx = T.BLOCK;
      } else if (ch === '=') {
        const l = at(c - 1, r) === '=';
        const rr = at(c + 1, r) === '=';
        idx = l && rr ? T.OW_M : !l && rr ? T.OW_L : l && !rr ? T.OW_R : T.OW_M;
      } else if (ch === '|') {
        gates.push({ col: c, row: r });
      }
      line.push(idx);
      if (ch === '!') triggerX = c * TILE;
      if (ENTITY_CHARS.has(ch) && ch !== '!') {
        entities.push({ type: ch, col: c, row: r, x: c * TILE + TILE / 2, y: (r + 1) * TILE });
      }
    }
    tiles.push(line);
  }

  // Lava: agrupa em faixas horizontais; marca a superfície (célula de cima sem lava).
  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      if (grid[r][c] !== '~') { c++; continue; }
      const start = c;
      while (c < cols && grid[r][c] === '~') c++;
      const surface = at(start, r - 1) !== '~';
      lava.push({ col: start, row: r, width: c - start, surface });
    }
  }

  // Arena do chefe: do portão até a parede à direita do 'B'.
  let arena = null;
  const boss = entities.find((e) => e.type === 'B');
  if (boss) {
    let right = boss.col;
    while (right < cols && !solidAt(right, boss.row)) right++;
    const gateCol = gates.length ? gates[0].col : boss.col - 12;
    arena = {
      left: (gateCol + 1) * TILE,
      right: right * TILE,
      floorY: (boss.row + 1) * TILE,
      top: 2 * TILE,
    };
  }

  return {
    cols, rows, grid, tiles, entities, gates, lava, triggerX, arena,
    width: cols * TILE,
    height: rows * TILE,
    baseHeight: BASE_ROWS * TILE,
  };
}

// Persistência local (localStorage) de progresso e configurações.
// Funciona mesmo quando o localStorage está bloqueado (modo privado): nesse
// caso os dados ficam apenas em memória durante a sessão.
import { SAVE_KEY } from '../config/constants.js';

const defaults = () => ({
  version: 1,
  unlocked: 1,          // maior fase desbloqueada (1..3)
  lastLevel: 1,         // última fase jogada
  highScore: 0,
  gameCompleted: false,
  levels: {},           // { [n]: { best, bestCoins, totalCoins, completed } }
  settings: { music: true, sfx: true, touch: 'auto' }, // touch: auto | on | off
});

function storageAvailable() {
  try {
    const k = '__fpa_test__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return true;
  } catch (e) {
    return false;
  }
}

const num = (v, d, min, max) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return d;
  return Math.min(max, Math.max(min, Math.floor(n)));
};

class SaveSystem {
  constructor(levelCount = 3) {
    this.levelCount = levelCount;
    this.available = storageAvailable();
    this.data = this.load();
  }

  load() {
    const base = defaults();
    if (!this.available) return base;
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return base;
      const d = JSON.parse(raw) || {};
      // Sanitiza para nunca quebrar o jogo com dados corrompidos.
      base.unlocked = num(d.unlocked, 1, 1, this.levelCount);
      base.lastLevel = num(d.lastLevel, 1, 1, this.levelCount);
      base.highScore = num(d.highScore, 0, 0, 1e9);
      base.gameCompleted = !!d.gameCompleted;
      if (d.levels && typeof d.levels === 'object') {
        for (let i = 1; i <= this.levelCount; i++) {
          const l = d.levels[i];
          if (!l) continue;
          base.levels[i] = {
            best: num(l.best, 0, 0, 1e9),
            bestCoins: num(l.bestCoins, 0, 0, 9999),
            totalCoins: num(l.totalCoins, 0, 0, 9999),
            completed: !!l.completed,
          };
        }
      }
      if (d.settings) {
        base.settings.music = d.settings.music !== false;
        base.settings.sfx = d.settings.sfx !== false;
        base.settings.touch = ['auto', 'on', 'off'].includes(d.settings.touch) ? d.settings.touch : 'auto';
      }
      return base;
    } catch (e) {
      return base;
    }
  }

  persist() {
    if (!this.available) return;
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch (e) {
      /* cota cheia ou bloqueado: ignora */
    }
  }

  get settings() { return this.data.settings; }

  setSetting(key, value) {
    this.data.settings[key] = value;
    this.persist();
  }

  isUnlocked(n) { return n <= this.data.unlocked; }

  levelStats(n) {
    return this.data.levels[n] || { best: 0, bestCoins: 0, totalCoins: 0, completed: false };
  }

  setLastLevel(n) {
    this.data.lastLevel = n;
    this.persist();
  }

  /** Fase sugerida pelo botão JOGAR (continua de onde parou). */
  continueLevel() {
    const last = Math.min(this.data.lastLevel, this.data.unlocked);
    // Se a última fase já foi concluída, avança para a próxima desbloqueada.
    if (this.levelStats(last).completed && last < this.data.unlocked) return this.data.unlocked;
    return last;
  }

  recordLevelResult(n, { score, coins, totalCoins }) {
    const prev = this.levelStats(n);
    const newRecord = score > prev.best;
    this.data.levels[n] = {
      best: Math.max(prev.best, score),
      bestCoins: Math.max(prev.bestCoins, coins),
      totalCoins,
      completed: true,
    };
    if (n < this.levelCount) {
      this.data.unlocked = Math.max(this.data.unlocked, n + 1);
      this.data.lastLevel = n + 1;
    } else {
      this.data.gameCompleted = true;
    }
    const total = Object.values(this.data.levels).reduce((s, l) => s + l.best, 0);
    this.data.highScore = Math.max(this.data.highScore, total);
    this.persist();
    return { newRecord };
  }

  resetProgress() {
    const settings = { ...this.data.settings };
    this.data = defaults();
    this.data.settings = settings;
    this.persist();
  }
}

export const save = new SaveSystem(3);

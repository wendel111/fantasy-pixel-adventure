// Persistência local (localStorage) de progresso e configurações.
// Funciona mesmo quando o localStorage está bloqueado (modo privado): nesse
// caso os dados ficam apenas em memória durante a sessão.
import { SAVE_KEY } from '../config/constants.js';
import { SWORDS, UPGRADES } from '../config/equipment.js';

// Versão do formato salvo. v1 = 1.0.0 (sem loja). v2 = moedas, espadas e melhorias.
// A chave do localStorage continua a mesma: dados antigos são migrados ao carregar.
export const SAVE_VERSION = 2;

const defaults = () => ({
  version: SAVE_VERSION,
  unlocked: 1,          // maior fase desbloqueada (1..3)
  lastLevel: 1,         // última fase jogada
  highScore: 0,
  gameCompleted: false,
  levels: {},           // { [n]: { best, bestCoins, totalCoins, completed } }
  settings: { music: true, sfx: true, touch: 'auto' }, // touch: auto | on | off
  wallet: 0,            // moedas acumuladas para gastar na loja
  swords: ['iron'],     // espadas compradas
  equipped: 'iron',     // espada equipada
  upgrades: [],         // melhorias permanentes compradas
  migratedFrom: null,
});

const SWORD_IDS = SWORDS.map((s) => s.id);
const UPGRADE_IDS = UPGRADES.map((u) => u.id);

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
    if (this.pendingMigration) { this.pendingMigration = false; this.persist(); }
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
      // ----- v2: economia e equipamentos (ausentes em saves v1 → valores iniciais)
      const fromVersion = num(d.version, 1, 1, 99);
      if (fromVersion < SAVE_VERSION) {
        // Migração v1 → v2: o jogador antigo mantém todo o progresso e
        // recebe como saldo inicial as moedas do seu melhor resultado em cada fase.
        base.wallet = Object.values(base.levels).reduce((sum, l) => sum + (l.bestCoins || 0), 0);
        base.migratedFrom = fromVersion;
      } else {
        base.wallet = num(d.wallet, 0, 0, 999999);
        base.migratedFrom = d.migratedFrom ?? null;
      }
      if (Array.isArray(d.swords)) {
        base.swords = ['iron', ...d.swords.filter((id) => SWORD_IDS.includes(id) && id !== 'iron')];
        base.swords = [...new Set(base.swords)];
      }
      base.equipped = base.swords.includes(d.equipped) ? d.equipped : 'iron';
      if (Array.isArray(d.upgrades)) base.upgrades = [...new Set(d.upgrades.filter((id) => UPGRADE_IDS.includes(id)))];
      // Grava já no formato novo (preservando tudo o que foi lido).
      if (fromVersion < SAVE_VERSION) this.pendingMigration = true;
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

  // ------------------------------------------------------------------ economia
  get wallet() { return this.data.wallet; }

  addCoins(n) {
    if (!(n > 0)) return;
    this.data.wallet = Math.min(999999, this.data.wallet + Math.floor(n));
    this.dirty = true;
  }

  /** Grava moedas pendentes (chamado em pontos seguros, não a cada moeda). */
  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    this.persist();
  }

  ownsSword(id) { return this.data.swords.includes(id); }
  hasUpgrade(id) { return this.data.upgrades.includes(id); }
  get equipped() { return this.data.equipped; }

  /** Requisito de progressão de um item (null = disponível). */
  lockedReason(item) {
    const req = item.requires;
    if (!req) return null;
    if (req.completedLevel && !this.levelStats(req.completedLevel).completed) return req.label;
    return null;
  }

  /**
   * Compra um item da loja. Retorna { ok, reason }.
   * reason: 'owned' | 'locked' | 'funds' | 'unknown'
   */
  buy(kind, id) {
    const list = kind === 'sword' ? SWORDS : UPGRADES;
    const item = list.find((i) => i.id === id);
    if (!item) return { ok: false, reason: 'unknown' };
    const owned = kind === 'sword' ? this.ownsSword(id) : this.hasUpgrade(id);
    if (owned) return { ok: false, reason: 'owned' };
    if (this.lockedReason(item)) return { ok: false, reason: 'locked' };
    if (this.data.wallet < item.price) return { ok: false, reason: 'funds' };
    this.data.wallet -= item.price;
    if (kind === 'sword') this.data.swords.push(id); else this.data.upgrades.push(id);
    this.dirty = false;
    this.persist();
    return { ok: true };
  }

  equip(id) {
    if (!this.ownsSword(id)) return false;
    this.data.equipped = id;
    this.persist();
    return true;
  }

  resetProgress() {
    const settings = { ...this.data.settings };
    this.data = defaults();
    this.data.settings = settings;
    this.persist();
  }
}

export const save = new SaveSystem(3);

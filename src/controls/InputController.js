// Unifica teclado e controles de toque em um único estado lido a cada quadro.
// "Pressed" usa contadores de toques, então até toques mais rápidos que um
// quadro são registrados (o pulo nunca se perde).
import { touchControls } from './TouchControls.js';

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', KeyZ: 'jump', KeyK: 'jump',
  KeyX: 'attack', KeyJ: 'attack', KeyC: 'attack',
  // Escudo: S / seta para baixo / Shift / V / L
  ArrowDown: 'shield', KeyS: 'shield', ShiftLeft: 'shield', ShiftRight: 'shield', KeyV: 'shield', KeyL: 'shield',
  // Falar com o mercador
  KeyE: 'interact', Enter: 'interact',
  Escape: 'pause', KeyP: 'pause',
};

class InputController {
  constructor() {
    this.held = new Set();
    this.counts = { jump: 0, attack: 0, pause: 0, interact: 0 };
    this.seen = { jump: 0, attack: 0, pause: 0, interact: 0, tJump: 0, tAttack: 0 };
    this.state = {
      left: false, right: false, jump: false, attack: false, shield: false,
      jumpPressed: false, attackPressed: false, pausePressed: false, interactPressed: false,
    };
  }

  init() {
    window.addEventListener('keydown', (e) => {
      const action = KEYMAP[e.code];
      if (!action) return;
      if (['jump', 'left', 'right', 'shield'].includes(action)) e.preventDefault();
      if (!e.repeat && !this.held.has(action) && this.counts[action] !== undefined) this.counts[action]++;
      this.held.add(action);
    });
    window.addEventListener('keyup', (e) => {
      const action = KEYMAP[e.code];
      if (action) this.held.delete(action);
    });
    window.addEventListener('blur', () => this.held.clear());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.held.clear(); });
  }

  /** Chamar uma vez por quadro de jogo. */
  poll() {
    const t = touchControls.state;
    const s = this.state;
    s.left = this.held.has('left') || t.left;
    s.right = this.held.has('right') || t.right;
    s.jump = this.held.has('jump') || t.jump;
    s.attack = this.held.has('attack') || t.attack;
    s.shield = this.held.has('shield') || t.shield;
    s.jumpPressed = this.counts.jump !== this.seen.jump || touchControls.presses.jump !== this.seen.tJump;
    s.attackPressed = this.counts.attack !== this.seen.attack || touchControls.presses.attack !== this.seen.tAttack;
    s.pausePressed = this.counts.pause !== this.seen.pause;
    s.interactPressed = this.counts.interact !== this.seen.interact;
    this.seen.jump = this.counts.jump;
    this.seen.attack = this.counts.attack;
    this.seen.pause = this.counts.pause;
    this.seen.interact = this.counts.interact;
    this.seen.tJump = touchControls.presses.jump;
    this.seen.tAttack = touchControls.presses.attack;
    return s;
  }

  /** Descarta toques acumulados (ao iniciar/retomar uma cena). */
  reset() {
    this.seen.jump = this.counts.jump;
    this.seen.attack = this.counts.attack;
    this.seen.pause = this.counts.pause;
    this.seen.interact = this.counts.interact;
    this.seen.tJump = touchControls.presses.jump;
    this.seen.tAttack = touchControls.presses.attack;
  }
}

export const input = new InputController();

// Controles virtuais em DOM, sobrepostos ao canvas.
//
// Cada "zona" (esquerda: direcional; direita: pular/atacar/escudo) rastreia vários
// dedos de forma independente via Pointer Events. Cada dedo é associado ao
// botão mais próximo do ponto tocado, então:
//   - toques simultâneos funcionam (andar + pular + atacar);
//   - deslizar o polegar de ◀ para ▶ troca de direção sem levantar o dedo;
//   - ao soltar/cancelar o toque (ou perder o foco da janela) o comando para.
import { save } from '../systems/SaveSystem.js';

export function isTouchDevice() {
  return (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
}

class TouchControls {
  constructor() {
    this.state = { left: false, right: false, jump: false, attack: false, shield: false };
    this.presses = { jump: 0, attack: 0 };
    this.pointers = new Map(); // pointerId -> { zone, action }
    this.root = null;
    this.gameplayActive = false;
  }

  init() {
    this.root = document.getElementById('touch-controls');
    if (!this.root) return;
    this.zones = [...this.root.querySelectorAll('.tc-zone')];
    this.buttons = [...this.root.querySelectorAll('.tc-btn')];
    this.byAction = Object.fromEntries(this.buttons.map((b) => [b.dataset.action, b]));
    this.shieldBtn = this.byAction.shield || null;

    for (const zone of this.zones) {
      zone.addEventListener('pointerdown', (e) => this.onDown(e, zone));
      zone.addEventListener('pointermove', (e) => this.onMove(e, zone));
      zone.addEventListener('pointerup', (e) => this.onUp(e));
      zone.addEventListener('pointercancel', (e) => this.onUp(e));
      zone.addEventListener('lostpointercapture', (e) => this.onUp(e));
      // Impede rolagem, zoom por duplo toque, lupa e menu de contexto.
      const block = (e) => { if (e.cancelable) e.preventDefault(); };
      zone.addEventListener('touchstart', block, { passive: false });
      zone.addEventListener('touchmove', block, { passive: false });
      zone.addEventListener('touchend', block, { passive: false });
      zone.addEventListener('contextmenu', block);
    }
    // Segurança: nunca deixar botões "presos".
    window.addEventListener('blur', () => this.releaseAll());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.releaseAll(); });
    window.addEventListener('orientationchange', () => this.releaseAll());
    this.refresh();
  }

  /** Controles aparecem apenas durante a partida e quando habilitados. */
  get enabled() {
    const mode = save.settings.touch;
    if (mode === 'on') return true;
    if (mode === 'off') return false;
    return isTouchDevice();
  }

  setGameplayActive(active) {
    this.gameplayActive = active;
    if (!active) this.releaseAll();
    this.refresh();
  }

  refresh() {
    if (!this.root) return;
    const show = this.gameplayActive && this.enabled;
    this.root.classList.toggle('hidden', !show);
  }

  actionAt(zone, x, y) {
    let best = null;
    let bestD = Infinity;
    const zr = zone.getBoundingClientRect();
    // Dedo muito fora da zona: solta o comando.
    const margin = 40;
    if (x < zr.left - margin || x > zr.right + margin || y < zr.top - margin || y > zr.bottom + margin) return null;
    for (const btn of zone.querySelectorAll('.tc-btn')) {
      const r = btn.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      // Distância relativa ao raio: botões maiores (pular) "atraem" proporcionalmente.
      const d = Math.hypot(x - cx, y - cy) / (r.width / 2);
      if (d < bestD) { bestD = d; best = btn.dataset.action; }
    }
    return best;
  }

  /** Atualiza o anel de resistência do escudo (0..1) e o estado "quebrado". */
  setShieldMeter(ratio, broken) {
    if (!this.shieldBtn) return;
    const r = Math.round(Phaser.Math.Clamp(ratio, 0, 1) * 50) / 50;
    if (r !== this.lastRatio) { this.shieldBtn.style.setProperty('--stamina', String(r)); this.lastRatio = r; }
    if (broken !== this.lastBroken) { this.shieldBtn.classList.toggle('broken', broken); this.lastBroken = broken; }
  }

  pulse(action) {
    const b = this.byAction?.[action];
    if (!b) return;
    b.classList.remove('pulse');
    void b.offsetWidth; // reinicia a animação CSS
    b.classList.add('pulse');
  }

  onDown(e, zone) {
    if (e.cancelable) e.preventDefault();
    try { zone.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    const action = this.actionAt(zone, e.clientX, e.clientY);
    this.pointers.set(e.pointerId, { zone, action });
    if (action === 'jump' || action === 'attack') this.presses[action]++;
    if (action) this.pulse(action);
    this.recompute();
  }

  onMove(e, zone) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const action = this.actionAt(zone, e.clientX, e.clientY);
    if (action !== p.action) {
      // Deslizar até o botão de pular/atacar também conta como um toque novo.
      if ((action === 'jump' || action === 'attack') && action !== p.action) this.presses[action]++;
      if (action) this.pulse(action);
      p.action = action;
      this.recompute();
    }
  }

  onUp(e) {
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.delete(e.pointerId);
    this.recompute();
  }

  releaseAll() {
    this.pointers.clear();
    this.recompute();
  }

  recompute() {
    const s = { left: false, right: false, jump: false, attack: false, shield: false };
    for (const p of this.pointers.values()) if (p.action) s[p.action] = true;
    this.state = s;
    if (this.buttons) {
      for (const b of this.buttons) b.classList.toggle('active', !!s[b.dataset.action]);
    }
  }
}

export const touchControls = new TouchControls();

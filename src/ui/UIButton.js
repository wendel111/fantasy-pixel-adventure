// Botão medieval clicável/tocável, com foco para navegação por teclado.
import { ensurePanel } from '../art/ui.js';
import { PixelText } from './Text.js';
import { COLORS } from '../config/constants.js';
import { audio } from '../systems/AudioSystem.js';

export class UIButton extends Phaser.GameObjects.Container {
  constructor(scene, x, y, label, opts = {}) {
    super(scene, x, y);
    const { width = 150, height = 22, onClick = null, scale = 1, sub = null, disabled = false, style = 'normal', icon = null } = opts;
    this.w = width;
    this.h = height;
    this.onClick = onClick;
    this.disabled = disabled;
    this.baseStyle = style;
    this.focused = false;
    this.pressed = false;
    this.keys = {
      normal: ensurePanel(scene, width, height, disabled ? 'disabled' : style),
      focus: ensurePanel(scene, width, height, disabled ? 'disabled' : 'focus'),
      pressed: ensurePanel(scene, width, height, 'pressed'),
    };
    this.bg = scene.add.image(0, 0, this.keys.normal);
    this.add(this.bg);
    const ty = sub ? -5 : 0;
    this.label = new PixelText(scene, 0, ty, label, { scale, color: disabled ? COLORS.slate : COLORS.white });
    this.add(this.label);
    if (sub) {
      this.sub = new PixelText(scene, 0, 6, sub, { color: disabled ? COLORS.slate : COLORS.gold, shadow: true });
      this.add(this.sub);
    }
    if (icon) {
      this.icon = scene.add.image(-width / 2 + 12, 0, icon);
      this.add(this.icon);
    }
    this.arrowL = scene.add.image(-width / 2 - 6, 0, 'ic_arrow').setVisible(false);
    this.arrowR = scene.add.image(width / 2 + 6, 0, 'ic_arrow').setFlipX(true).setVisible(false);
    this.add([this.arrowL, this.arrowR]);

    this.setSize(width, height);
    this.setInteractive({ useHandCursor: !disabled });
    this.on('pointerover', () => { if (!this.disabled) this.emit('hover', this); });
    this.on('pointerdown', () => { if (this.disabled) return; this.pressed = true; this.refresh(); });
    this.on('pointerout', () => { this.pressed = false; this.refresh(); });
    this.on('pointerup', () => {
      if (this.disabled || !this.pressed) return;
      this.pressed = false;
      this.refresh();
      this.activate();
    });
    scene.add.existing(this);
  }

  activate() {
    if (this.disabled) { audio.sfx('hit'); return; }
    audio.sfx('confirm');
    this.scene.tweens.add({ targets: this, scaleX: 0.95, scaleY: 0.95, duration: 50, yoyo: true });
    if (this.onClick) this.onClick(this);
  }

  setFocus(on) {
    this.focused = on;
    this.refresh();
    return this;
  }

  setLabel(text) { this.label.setText(text); return this; }
  setSub(text) { if (this.sub) this.sub.setText(text); return this; }

  refresh() {
    const key = this.pressed ? this.keys.pressed : this.focused ? this.keys.focus : this.keys.normal;
    this.bg.setTexture(key);
    this.arrowL.setVisible(this.focused);
    this.arrowR.setVisible(this.focused);
    this.label.y = (this.sub ? -5 : 0) + (this.pressed ? 1 : 0);
  }
}

/** Navegação por teclado (setas + Enter/Espaço) entre botões. */
export class MenuNav {
  constructor(scene, buttons, opts = {}) {
    this.scene = scene;
    this.buttons = buttons;
    this.columns = opts.columns || 1;
    this.index = -1;
    this.onBack = opts.onBack || null;
    buttons.forEach((b, i) => b.on('hover', () => this.focus(i, false)));
    const kb = scene.input.keyboard;
    if (!kb) return;
    this.handler = (e) => {
      const code = e.code;
      if (['ArrowDown', 'KeyS'].includes(code)) this.move(this.columns);
      else if (['ArrowUp', 'KeyW'].includes(code)) this.move(-this.columns);
      else if (['ArrowRight', 'KeyD'].includes(code)) this.move(1);
      else if (['ArrowLeft', 'KeyA'].includes(code)) this.move(-1);
      else if (['Enter', 'Space', 'KeyX', 'KeyZ'].includes(code)) {
        if (this.index < 0) this.focus(0);
        else this.buttons[this.index].activate();
      } else if (code === 'Escape' && this.onBack) this.onBack();
    };
    kb.on('keydown', this.handler);
    scene.events.once('shutdown', () => kb.off('keydown', this.handler));
    scene.events.once('destroy', () => kb.off('keydown', this.handler));
  }

  move(delta) {
    const n = this.buttons.length;
    if (!n) return;
    if (this.index < 0) { this.focus(0); return; }
    let i = this.index;
    for (let tries = 0; tries < n; tries++) {
      i = (i + delta + n) % n;
      if (!this.buttons[i].disabled) break;
    }
    this.focus(i);
  }

  focus(i, sound = true) {
    if (i === this.index) return;
    this.buttons.forEach((b, k) => b.setFocus(k === i));
    this.index = i;
    if (sound) audio.sfx('select');
  }
}

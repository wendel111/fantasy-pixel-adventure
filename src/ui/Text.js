// Texto em fonte bitmap com sombra opcional (nítido em qualquer escala).
import { COLORS } from '../config/constants.js';

export class PixelText extends Phaser.GameObjects.Container {
  constructor(scene, x, y, text, opts = {}) {
    super(scene, x, y);
    const { color = COLORS.white, scale = 1, shadow = true, align = 'left', origin = 0.5, maxWidth = 0 } = opts;
    this.opts = { color, scale, shadow, align, origin, maxWidth };
    this.shadowText = shadow ? scene.add.bitmapText(scale, scale, 'font-dark', '', 6) : null;
    this.mainText = scene.add.bitmapText(0, 0, 'font', '', 6);
    if (this.shadowText) this.add(this.shadowText);
    this.add(this.mainText);
    this.mainText.setTint(color);
    this.setText(text);
    scene.add.existing(this);
  }

  setText(text) {
    const str = this.wrap(String(text).toUpperCase());
    if (str === this.current) return this;
    this.current = str;
    const { scale, align, origin } = this.opts;
    const alignIdx = align === 'center' ? 1 : align === 'right' ? 2 : 0;
    for (const t of [this.shadowText, this.mainText]) {
      if (!t) continue;
      t.setText(str);
      t.setFontSize(6);
      t.setScale(scale);
      t.align = alignIdx;
      const ox = Array.isArray(origin) ? origin[0] : origin;
      const oy = Array.isArray(origin) ? origin[1] : origin;
      t.setOrigin(ox, oy);
    }
    return this;
  }

  wrap(str) {
    const { maxWidth, scale } = this.opts;
    if (!maxWidth) return str;
    const maxChars = Math.max(4, Math.floor(maxWidth / (6 * scale)));
    return str.split('\n').map((para) => {
      const words = para.split(' ');
      const lines = [];
      let line = '';
      for (const w of words) {
        if ((line + (line ? ' ' : '') + w).length > maxChars) { if (line) lines.push(line); line = w; } else line += (line ? ' ' : '') + w;
      }
      lines.push(line);
      return lines.join('\n');
    }).join('\n');
  }

  setColor(color) {
    this.mainText.setTint(color);
    return this;
  }

  get textWidth() { return this.mainText.width; }
  get textHeight() { return this.mainText.height; }
}

export function pixelText(scene, x, y, text, opts) {
  return new PixelText(scene, x, y, text, opts);
}

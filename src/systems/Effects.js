// Efeitos visuais leves (partículas pré-alocadas + textos flutuantes).
import { pixelText } from '../ui/Text.js';
import { COLORS } from '../config/constants.js';

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.burstEmitter = scene.add.particles(0, 0, 'px', {
      speed: { min: 40, max: 130 }, angle: { min: 0, max: 360 }, lifespan: { min: 250, max: 500 },
      gravityY: 220, scale: { start: 1.5, end: 0.5 }, emitting: false,
    }).setDepth(20);
    this.dustEmitter = scene.add.particles(0, 0, 'dust', {
      speedX: { min: -40, max: 40 }, speedY: { min: -30, max: -5 }, lifespan: 300,
      scale: { start: 0.8, end: 0.1 }, alpha: { start: 0.7, end: 0 }, tint: 0xd8e3ec, emitting: false,
    }).setDepth(12);
    this.sparkleEmitter = scene.add.particles(0, 0, 'spark', {
      speed: { min: 10, max: 50 }, lifespan: 400, scale: { start: 1, end: 0 }, emitting: false,
    }).setDepth(20);
  }

  burst(x, y, color = 0xffffff, count = 8) {
    this.burstEmitter.setParticleTint(color);
    this.burstEmitter.explode(count, x, y);
  }

  dust(x, y, count = 3) {
    this.dustEmitter.explode(count, x, y - 2);
  }

  sparkle(x, y, color = COLORS.gold, count = 4) {
    this.sparkleEmitter.setParticleTint(color);
    this.sparkleEmitter.explode(count, x, y);
  }

  popup(x, y, text, color = COLORS.white) {
    const t = pixelText(this.scene, x, y, text, { color });
    t.setDepth(30);
    this.scene.tweens.add({ targets: t, y: y - 18, alpha: 0, duration: 800, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }
}

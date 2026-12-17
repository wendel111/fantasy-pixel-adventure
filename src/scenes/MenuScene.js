// Tela inicial.
import { BaseMenuScene } from './BaseMenuScene.js';
import { COLORS, VERSION } from '../config/constants.js';
import { save } from '../systems/SaveSystem.js';
import { audio } from '../systems/AudioSystem.js';
import { LEVELS } from '../config/levels.js';

export class MenuScene extends BaseMenuScene {
  constructor() { super('Menu'); }

  create() {
    this.leaving = false;
    this.createBackground();
    this.enableAutoLayout();
    const W = this.W;
    const H = this.H;

    // Logo
    const logo = this.add.container(W / 2, 0);
    const l1 = this.text(0, 27, 'Fantasy Pixel', { scale: 2, color: COLORS.white });
    const l2 = this.text(0, 53, 'Adventure', { scale: 3, color: COLORS.gold });
    const sword = this.add.image(-100, 50, 'knight', 13);
    logo.add([l1, l2, sword]);
    this.tweens.add({ targets: logo, y: 3, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // Personagens decorativos correndo no chão
    this.hero = this.add.sprite(-30, H - 32, 'knight').play('knight-run');
    this.slime = this.add.sprite(-70, H - 22, 'slime').play('slime-move').setFlipX(true);

    const cont = save.continueLevel();
    const hasProgress = save.data.unlocked > 1 || save.levelStats(1).best > 0;
    const top = 92;
    const gap = 27;
    const buttons = [
      this.button(W / 2, top, 'Jogar', () => this.startLevel(cont - 1), {
        width: 160, height: 28, sub: hasProgress ? `Fase ${cont}: ${LEVELS[cont - 1].name}` : 'Comece a aventura!',
      }),
      this.button(W / 2, top + gap + 2, 'Selecionar Fase', () => this.go('LevelSelect'), { width: 150 }),
      this.button(W / 2, top + gap * 2 + 2, 'Configurações', () => this.go('Settings'), { width: 150 }),
      this.button(W / 2, top + gap * 3 + 2, 'Como Jogar', () => this.go('HowTo'), { width: 150 }),
    ];
    this.nav(buttons);

    const rec = save.data.highScore;
    this.text(6, H - 8, `Recorde: ${rec}`, { origin: [0, 0.5], color: COLORS.gold });
    this.text(W - 6, H - 8, `v${VERSION}`, { origin: [1, 0.5], color: COLORS.steel });

    if (this.scale.fullscreen.available) {
      const fs = this.add.image(W - 14, 14, 'ic_fullscreen').setInteractive({ useHandCursor: true });
      fs.input.hitArea.setTo(-6, -6, 32, 32);
      fs.on('pointerup', () => toggleFullscreen(this));
    }

    audio.playMusic('menu');
    this.fadeIn();
  }

  startLevel(index) {
    this.go('Game', { level: index });
  }

  update(time, delta) {
    super.update(time, delta);
    const dt = delta / 1000;
    this.hero.x += dt * 70;
    this.slime.x += dt * 70;
    if (this.hero.x > this.W + 40) { this.hero.x = -30; this.slime.x = -70; }
  }
}

export function toggleFullscreen(scene) {
  const sm = scene.scale;
  if (sm.isFullscreen) { sm.stopFullscreen(); return; }
  try {
    sm.startFullscreen();
    // Android/Chrome: tenta travar em paisagem (ignorado se não suportado).
    setTimeout(() => {
      try { window.screen?.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch (e) { /* noop */ }
    }, 300);
  } catch (e) { /* noop */ }
}

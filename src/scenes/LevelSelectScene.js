// Seleção de fase com recordes e cadeados.
import { BaseMenuScene } from './BaseMenuScene.js';
import { COLORS } from '../config/constants.js';
import { LEVELS, THEMES } from '../config/levels.js';
import { save } from '../systems/SaveSystem.js';
import { ensurePanel } from '../art/ui.js';
import { audio } from '../systems/AudioSystem.js';

export class LevelSelectScene extends BaseMenuScene {
  constructor() { super('LevelSelect'); }

  create() {
    this.leaving = false;
    this.createBackground(undefined, 0.45);
    this.enableAutoLayout();
    const W = this.W;
    this.title('Selecionar Fase', 18);

    const n = LEVELS.length;
    const cardW = Math.min(124, Math.floor((W - 24 - (n - 1) * 8) / n));
    const cardH = 140;
    const totalW = n * cardW + (n - 1) * 8;
    const x0 = (W - totalW) / 2 + cardW / 2;
    const cy = 112;
    const cards = [];

    LEVELS.forEach((lvl, i) => {
      const unlocked = save.isUnlocked(i + 1);
      const stats = save.levelStats(i + 1);
      const x = x0 + i * (cardW + 8);
      const card = this.add.container(x, cy);
      const bg = this.add.image(0, 0, ensurePanel(this, cardW, cardH, unlocked ? 'normal' : 'disabled'));
      const thumbKey = THEMES[lvl.theme].bg[THEMES[lvl.theme].bg.length - 1][0];
      const thumbBase = this.add.tileSprite(0, -34, cardW - 12, 50, THEMES[lvl.theme].bg[0][0]).setTilePosition(0, 120);
      const thumb = this.add.tileSprite(0, -34, cardW - 12, 50, thumbKey).setTilePosition(i * 40, 140);
      const tiles = this.add.tileSprite(0, -13, cardW - 12, 8, THEMES[lvl.theme].tiles, 0);
      card.add([bg, thumbBase, thumb, tiles]);
      card.add(this.text(0, 6, `Fase ${lvl.id}`, { color: COLORS.gold }));
      card.add(this.text(0, 20, lvl.name, { maxWidth: cardW - 10, align: 'center' }));
      if (unlocked) {
        card.add(this.text(0, 42, `Recorde`, { color: COLORS.steel }));
        card.add(this.text(0, 52, `${stats.best}`, { color: COLORS.white }));
        const coins = stats.totalCoins ? `${stats.bestCoins}/${stats.totalCoins}` : '-';
        card.add(this.add.image(-14, 63, 'ic_coin'));
        card.add(this.text(-8, 63, coins, { origin: [0, 0.5] }));
        if (stats.completed) card.add(this.add.image(cardW / 2 - 12, -cardH / 2 + 12, 'ic_star'));
      } else {
        thumb.setAlpha(0.3); thumbBase.setAlpha(0.3); tiles.setAlpha(0.3);
        card.add(this.add.image(0, -34, 'ic_lock').setScale(2));
        card.add(this.text(0, 50, 'Bloqueada', { color: COLORS.slate }));
      }
      card.setSize(cardW, cardH);
      card.setInteractive({ useHandCursor: unlocked });
      card.disabled = !unlocked;
      card.on('pointerdown', () => { card.pressed = true; card.setScale(0.97); });
      card.on('pointerout', () => { card.pressed = false; card.setScale(card.focused ? 1.04 : 1); });
      card.on('pointerup', () => {
        if (!card.pressed) return;
        card.pressed = false;
        card.setScale(1);
        card.activate();
      });
      card.on('pointerover', () => card.emit('hover'));
      card.activate = () => {
        if (!unlocked) { audio.sfx('hit'); this.cameras.main.shake(100, 0.004); return; }
        audio.sfx('confirm');
        this.go('Game', { level: i });
      };
      card.setFocus = (on) => { card.focused = on; card.setScale(on ? 1.04 : 1); bg.setTint(on ? 0xffe0a0 : 0xffffff); };
      cards.push(card);
    });

    const back = this.button(W / 2, 222, 'Voltar', () => this.go('Menu'), { width: 110 });
    this.nav([...cards, back], { columns: 1, onBack: () => this.go('Menu') });
    this.fadeIn();
  }
}

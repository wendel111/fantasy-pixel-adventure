// Telas sobrepostas à partida: Pausa, Vitória, Derrota e Final.
import { BaseMenuScene } from './BaseMenuScene.js';
import { COLORS, GAME_HEIGHT } from '../config/constants.js';
import { LEVELS } from '../config/levels.js';
import { audio } from '../systems/AudioSystem.js';
import { save } from '../systems/SaveSystem.js';
import { input } from '../controls/InputController.js';

class OverlayScene extends BaseMenuScene {
  dim(alpha = 0.6) {
    this.add.rectangle(0, 0, this.W, GAME_HEIGHT, COLORS.ink, alpha).setOrigin(0).setInteractive();
  }

  /** Volta ao menu encerrando a partida e o HUD. */
  toMenu() {
    this.scene.stop('Game');
    this.scene.stop('HUD');
    this.scene.start('Menu');
  }

  playLevel(index, extra = {}) {
    this.scene.stop('HUD');
    this.scene.stop('Game');
    this.scene.start('Game', { level: index, ...extra });
  }

  retryFrom(checkpoint) { this.playLevel(this.level, { checkpoint }); }
}

// ------------------------------------------------------------------ PAUSA
export class PauseScene extends OverlayScene {
  constructor() { super('Pause'); }

  init(data) { this.level = data.level ?? 0; }

  create() {
    this.leaving = false;
    this.dim(0.65);
    this.enableAutoLayout();
    const W = this.W;
    this.panel(W / 2, 120, 200, 196, 'dark');
    this.title('Pausado', 40);
    this.text(W / 2, 60, LEVELS[this.level].name, { color: COLORS.steel });
    const b = [
      this.button(W / 2, 84, 'Continuar', () => this.resumeGame(), { width: 150 }),
      this.button(W / 2, 110, 'Reiniciar Fase', () => this.playLevel(this.level), { width: 150 }),
      this.button(W / 2, 136, 'Voltar ao Menu', () => this.toMenu(), { width: 150 }),
    ];
    const music = this.button(W / 2 - 38, 168, '', () => { audio.setMusicEnabled(!audio.musicEnabled); refresh(); }, { width: 72, height: 20 });
    const sfx = this.button(W / 2 + 38, 168, '', () => { audio.setSfxEnabled(!audio.sfxEnabled); refresh(); }, { width: 72, height: 20 });
    const refresh = () => {
      music.setLabel(`Música ${audio.musicEnabled ? 'on' : 'off'}`);
      sfx.setLabel(`Sons ${audio.sfxEnabled ? 'on' : 'off'}`);
    };
    refresh();
    this.nav([...b, music, sfx], { onBack: () => this.resumeGame() });
    this.menuNav.focus(0, false);
    const kb = this.input.keyboard;
    kb?.on('keydown-P', () => this.resumeGame());
  }

  resumeGame() {
    if (this.leaving) return;
    this.leaving = true;
    input.reset();
    this.scene.stop();
    this.scene.resume('Game');
  }

  update() {}
}

// ------------------------------------------------------------------ VITÓRIA
export class LevelCompleteScene extends OverlayScene {
  constructor() { super('LevelComplete'); }

  init(data) { this.data_ = data; }

  create() {
    this.leaving = false;
    const d = this.data_;
    const last = d.level >= LEVELS.length - 1;
    this.dim(0.7);
    this.enableAutoLayout();
    const W = this.W;
    this.panel(W / 2, 118, 236, 212, 'dark');
    this.title(last ? 'Vitória!' : 'Fase Concluída!', 30);
    this.text(W / 2, 50, LEVELS[d.level].name, { color: COLORS.steel });

    const rows = [
      ['Pontos da fase', d.base],
      [`Bônus de vidas`, d.lifeBonus],
      ['Todas as moedas', d.allCoins],
    ];
    rows.forEach(([label, v], i) => {
      this.text(W / 2 - 100, 70 + i * 12, label, { origin: [0, 0.5] });
      this.text(W / 2 + 100, 70 + i * 12, `+${v}`, { origin: [1, 0.5], color: v ? COLORS.lime : COLORS.slate });
    });
    this.add.image(W / 2 - 96, 109, 'ic_coin');
    this.text(W / 2 - 88, 109, `Moedas: ${d.coins}/${d.totalCoins}`, { origin: [0, 0.5] });

    this.text(W / 2, 128, 'Pontuação', { color: COLORS.gold });
    const scoreText = this.text(W / 2, 142, '0', { scale: 2, color: COLORS.white });
    this.tweens.addCounter({
      from: 0, to: d.score, duration: 900, ease: 'Cubic.easeOut',
      onUpdate: (tw) => scoreText.setText(String(Math.round(tw.getValue()))),
    });
    if (d.newRecord) {
      const nr = this.text(W / 2, 158, 'Novo recorde!', { color: COLORS.orange });
      this.tweens.add({ targets: nr, scale: 1.15, duration: 400, yoyo: true, repeat: -1 });
    } else if (d.firstClear && !last) {
      this.text(W / 2, 158, `Fase ${d.level + 2} desbloqueada!`, { color: COLORS.lime });
    }

    const buttons = [];
    if (last) {
      buttons.push(this.button(W / 2, 184, 'Continuar', () => { this.scene.stop('Game'); this.scene.stop('HUD'); this.scene.start('Ending', { score: d.score }); }, { width: 150 }));
    } else {
      buttons.push(this.button(W / 2, 184, 'Próxima Fase', () => this.playLevel(d.level + 1), { width: 150 }));
    }
    buttons.push(this.button(W / 2 - 52, 208, 'Repetir', () => this.playLevel(d.level), { width: 96, height: 20 }));
    buttons.push(this.button(W / 2 + 52, 208, 'Menu', () => this.toMenu(), { width: 96, height: 20 }));
    this.nav(buttons, { columns: 1 });
    this.menuNav.focus(0, false);
    this.fadeIn();
  }

  update() {}
}

// ------------------------------------------------------------------ DERROTA
export class GameOverScene extends OverlayScene {
  constructor() { super('GameOver'); }

  init(data) {
    this.level = data.level ?? 0;
    this.score = data.score ?? 0;
    this.checkpoint = Number.isInteger(data.checkpoint) ? data.checkpoint : -1;
  }

  create() {
    this.leaving = false;
    this.dim(0.85);
    this.enableAutoLayout();
    const W = this.W;
    const hasCp = this.checkpoint >= 0;
    const t = this.title('Você foi derrotado', 46, COLORS.red);
    this.tweens.add({ targets: t, y: 50, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.sprite(W / 2, 104, 'knight', 17).setOrigin(0.5, 1).setScale(2);
    this.text(W / 2, 108, `Pontos: ${this.score}`, { color: COLORS.steel });
    this.text(W / 2, 120, 'Suas moedas e equipamentos estão salvos.', { color: COLORS.gold });
    this.text(W / 2, 132, 'Não desista, cavaleiro!', { color: COLORS.white });
    const b = [];
    // Recomeçar do último checkpoint evita perder muito progresso.
    if (hasCp) b.push(this.button(W / 2, 154, 'Voltar ao Checkpoint', () => this.retryFrom(this.checkpoint), { width: 170 }));
    b.push(this.button(W / 2, hasCp ? 180 : 160, 'Reiniciar Fase', () => this.playLevel(this.level), { width: 170 }));
    b.push(this.button(W / 2, hasCp ? 206 : 186, 'Voltar ao Menu', () => this.toMenu(), { width: 170 }));
    this.nav(b);
    this.menuNav.focus(0, false);
    this.fadeIn();
  }

  update() {}
}

// ------------------------------------------------------------------ FINAL
export class EndingScene extends BaseMenuScene {
  constructor() { super('Ending'); }

  init(data) { this.score = data?.score ?? 0; }

  create() {
    this.leaving = false;
    this.createBackground([['bg_castle_0', 0.03], ['bg_castle_1', 0.12]], 0.2);
    this.enableAutoLayout();
    const W = this.W;
    audio.playMusic('ending');
    this.title('Fim!', 30, COLORS.gold, 3);
    const lines = [
      'Malvorn, o Rei Lich, foi derrotado',
      'e a maldição deixou o castelo.',
      'O reino está em paz graças a você,',
      'nobre cavaleiro!',
    ];
    lines.forEach((l, i) => this.text(W / 2, 64 + i * 12, l, {}));
    const total = Object.values(save.data.levels).reduce((s, l) => s + l.best, 0);
    this.text(W / 2, 122, `Pontuação total (recordes): ${total}`, { color: COLORS.gold });
    const knight = this.add.sprite(W / 2 - 20, 184, 'knight', 0).setOrigin(0.5, 1).setScale(2).play('knight-idle');
    this.add.image(W / 2 + 26, 166, 'oneup').setScale(2);
    this.tweens.add({ targets: knight, y: 178, duration: 300, yoyo: true, repeat: -1, repeatDelay: 900 });
    this.text(W / 2, 192, 'Obrigado por jogar!', { color: COLORS.lime });
    const b = this.button(W / 2, 218, 'Voltar ao Menu', () => this.go('Menu'), { width: 150 });
    this.nav([b]);
    this.fadeIn();
  }
}

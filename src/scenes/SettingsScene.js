// Configurações: áudio, controles na tela, tela cheia e apagar progresso.
import { BaseMenuScene } from './BaseMenuScene.js';
import { COLORS } from '../config/constants.js';
import { save } from '../systems/SaveSystem.js';
import { audio } from '../systems/AudioSystem.js';
import { touchControls } from '../controls/TouchControls.js';
import { toggleFullscreen } from './MenuScene.js';

const TOUCH_LABEL = { auto: 'Automático', on: 'Sempre', off: 'Nunca' };

export class SettingsScene extends BaseMenuScene {
  constructor() { super('Settings'); }

  create() {
    this.leaving = false;
    this.createBackground(undefined, 0.45);
    this.enableAutoLayout();
    const W = this.W;
    this.title('Configurações', 18);
    const x = W / 2;
    const w = 210;
    const buttons = [];
    let y = 50;
    const gap = 26;

    const music = this.button(x, y, '', () => {
      audio.setMusicEnabled(!audio.musicEnabled);
      if (audio.musicEnabled) audio.playMusic('menu');
      refresh();
    }, { width: w });
    buttons.push(music); y += gap;

    const sfx = this.button(x, y, '', () => { audio.setSfxEnabled(!audio.sfxEnabled); refresh(); audio.sfx('coin'); }, { width: w });
    buttons.push(sfx); y += gap;

    const touch = this.button(x, y, '', () => {
      const order = ['auto', 'on', 'off'];
      const next = order[(order.indexOf(save.settings.touch) + 1) % order.length];
      save.setSetting('touch', next);
      touchControls.refresh();
      refresh();
    }, { width: w });
    buttons.push(touch); y += gap;

    let fs = null;
    if (this.scale.fullscreen.available) {
      fs = this.button(x, y, '', () => { toggleFullscreen(this); this.time.delayedCall(300, refresh); }, { width: w });
      buttons.push(fs); y += gap;
    }

    let confirmReset = false;
    const reset = this.button(x, y, 'Apagar Progresso', () => {
      if (!confirmReset) {
        confirmReset = true;
        reset.setLabel('Tem certeza? Toque de novo');
        this.time.delayedCall(3000, () => { confirmReset = false; reset.setLabel('Apagar Progresso'); });
        return;
      }
      save.resetProgress();
      confirmReset = false;
      reset.setLabel('Progresso apagado!');
    }, { width: w, style: 'red' });
    buttons.push(reset); y += gap + 4;

    const back = this.button(x, Math.max(y, 200), 'Voltar', () => this.go('Menu'), { width: 110 });
    buttons.push(back);

    const refresh = () => {
      music.setLabel(`Música: ${audio.musicEnabled ? 'Ligada' : 'Desligada'}`);
      sfx.setLabel(`Efeitos: ${audio.sfxEnabled ? 'Ligados' : 'Desligados'}`);
      touch.setLabel(`Botões na tela: ${TOUCH_LABEL[save.settings.touch]}`);
      if (fs) fs.setLabel(`Tela cheia: ${this.scale.isFullscreen ? 'Sim' : 'Não'}`);
    };
    refresh();

    if (!save.available) {
      this.text(W / 2, 232, 'Aviso: o navegador bloqueou o salvamento local.', { color: COLORS.orange });
    }
    this.nav(buttons, { onBack: () => this.go('Menu') });
    this.fadeIn();
  }
}

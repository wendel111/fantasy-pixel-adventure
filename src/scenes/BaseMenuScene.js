// Base das telas de menu: fundo em parallax animado, transições e
// re-layout automático quando a tela muda de tamanho/orientação.
import { GAME_HEIGHT, COLORS } from '../config/constants.js';
import { pixelText } from '../ui/Text.js';
import { UIButton, MenuNav } from '../ui/UIButton.js';
import { ensurePanel } from '../art/ui.js';

const MENU_BG = [['bg_forest_0', 0.05], ['bg_forest_1', 0.15], ['bg_forest_2', 0.35], ['bg_forest_3', 0.6]];

export class BaseMenuScene extends Phaser.Scene {
  get W() { return this.scale.gameSize.width; }
  get H() { return GAME_HEIGHT; }

  createBackground(layers = MENU_BG, dim = 0) {
    this.bg = layers.map(([key, f]) => {
      const t = this.add.tileSprite(0, 0, this.W, this.H, key).setOrigin(0);
      t.f = f;
      return t;
    });
    // chão decorativo
    this.ground = this.add.tileSprite(0, this.H - 16, this.W, 16, 'tiles_forest', 0).setOrigin(0);
    if (dim) this.add.rectangle(0, 0, this.W, this.H, COLORS.ink, dim).setOrigin(0);
    this.bgScroll = (this.registry.get('menuScroll') || 0);
  }

  updateBackground(dt) {
    if (!this.bg) return;
    this.bgScroll += dt * 30;
    this.registry.set('menuScroll', this.bgScroll);
    for (const t of this.bg) t.tilePositionX = this.bgScroll * t.f;
    this.ground.tilePositionX = this.bgScroll * 0.8;
  }

  update(time, delta) { this.updateBackground(delta / 1000); }

  /** Reconstrói a tela ao redimensionar (orientação, barra do navegador...). */
  enableAutoLayout() {
    const builtWidth = this.W;
    const onResize = () => {
      // Só reconstrói se a largura lógica mudou (ignora a barra do navegador).
      if (this.scale.gameSize.width === builtWidth) return;
      if (this.resizeTimer) this.resizeTimer.remove();
      this.resizeTimer = this.time.delayedCall(60, () => this.scene.restart(this.sys.settings.data));
    };
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => this.scale.off('resize', onResize));
  }

  title(text, y = 22, color = COLORS.gold, scale = 2) {
    return pixelText(this, this.W / 2, y, text, { color, scale });
  }

  text(x, y, str, opts) { return pixelText(this, x, y, str, opts); }

  button(x, y, label, onClick, opts = {}) {
    return new UIButton(this, x, y, label, { onClick, ...opts });
  }

  panel(x, y, w, h, style = 'dark') {
    return this.add.image(x, y, ensurePanel(this, Math.round(w), Math.round(h), style));
  }

  nav(buttons, opts) { this.menuNav = new MenuNav(this, buttons, opts); return this.menuNav; }

  go(key, data) {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(180, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(key, data));
  }

  fadeIn() { this.cameras.main.fadeIn(200, 0, 0, 0); }
}

// Carrega os sprites do protagonista (PNGs) e gera o resto da arte em
// memória (rápido, sem downloads); depois abre o menu.
import { generateAllTextures, preloadKnight } from '../systems/TextureFactory.js';
import { save } from '../systems/SaveSystem.js';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    preloadKnight(this);
  }

  create() {
    generateAllTextures(this);
    const loading = document.getElementById('loading');
    if (loading) loading.remove();
    // Atalho ?level=N abre direto uma fase já desbloqueada (ou qualquer uma com &debug).
    const params = new URLSearchParams(window.location.search);
    const lvl = parseInt(params.get('level'), 10);
    if (lvl >= 1 && lvl <= 3 && (save.isUnlocked(lvl) || params.has('debug'))) this.scene.start('Game', { level: lvl - 1 });
    else this.scene.start('Menu');
  }
}

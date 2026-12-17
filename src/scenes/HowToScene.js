// Instruções: controles de toque e teclado, itens e dicas.
import { BaseMenuScene } from './BaseMenuScene.js';
import { COLORS } from '../config/constants.js';

export class HowToScene extends BaseMenuScene {
  constructor() { super('HowTo'); }

  create() {
    this.leaving = false;
    this.createBackground(undefined, 0.55);
    this.enableAutoLayout();
    const W = this.W;
    this.title('Como Jogar', 16);
    const colW = Math.min(150, (W - 30) / 2);
    const lx = W / 2 - colW / 2 - 5;
    const rx = W / 2 + colW / 2 + 5;
    const panelH = 138;
    this.panel(lx, 108, colW, panelH, 'dark');
    this.panel(rx, 108, colW, panelH, 'dark');

    const lines = (x, y, arr) => arr.forEach(([t, c], i) => this.text(x, y + i * 11, t, { color: c ?? COLORS.white }));
    lines(lx, 46, [
      ['Celular', COLORS.gold],
      ['◀ ▶  andar', null],
      ['segure p/ correr', COLORS.steel],
      ['▲  pular', null],
      ['segure = mais alto', COLORS.steel],
      ['espada: atacar', null],
      ['', null],
      ['Teclado', COLORS.gold],
      ['setas ou A/D  andar', null],
      ['espaço  pular', null],
      ['X ou J  atacar', null],
      ['ESC ou P  pausar', null],
    ]);

    const items = [
      ['coin', 0, 'Moeda +10'],
      ['gem', 0, 'Gema +500'],
      ['heart', 0, 'Recupera 1 ♥'],
      ['oneup', 0, 'Vida extra'],
      ['checkpoint', 1, 'Checkpoint'],
      ['portal', 0, 'Saída da fase'],
    ];
    this.text(rx, 46, 'Itens', { color: COLORS.gold });
    items.forEach(([key, frame, label], i) => {
      const y = 62 + i * 15;
      const img = this.add.image(rx - colW / 2 + 16, y, key, frame);
      const s = Math.min(1, 13 / img.height);
      img.setScale(s);
      this.text(rx - colW / 2 + 30, y, label, { origin: [0, 0.5] });
    });
    this.text(rx, 158, 'Pule na cabeça', { color: COLORS.steel });
    this.text(rx, 168, 'dos inimigos!', { color: COLORS.steel });

    const back = this.button(W / 2, 222, 'Voltar', () => this.go('Menu'), { width: 110 });
    this.nav([back], { onBack: () => this.go('Menu') });
    this.fadeIn();
  }
}

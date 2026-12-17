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
    const panelH = 168;
    this.panel(lx, 116, colW, panelH, 'dark');
    this.panel(rx, 116, colW, panelH, 'dark');

    const lines = (x, y, arr) => arr.forEach(([t, c], i) => this.text(x, y + i * 11, t, { color: c ?? COLORS.white }));
    lines(lx, 40, [
      ['Celular', COLORS.gold],
      ['◀ ▶  andar / correr', null],
      ['▲  pular', null],
      ['espada  atacar', null],
      ['escudo  defender', null],
      ['Teclado', COLORS.gold],
      ['setas ou A/D  andar', null],
      ['espaço  pular', null],
      ['X ou J  atacar', null],
      ['S, ▼ ou shift  escudo', null],
      ['E  falar c/ mercador', null],
      ['ESC ou P  pausar', null],
      ['O escudo só bloqueia', COLORS.steel],
      ['ataques pela frente!', COLORS.steel],
    ]);

    const items = [
      ['coin', 0, 'Moeda +10'],
      ['gem', 0, 'Gema +500'],
      ['heart', 0, 'Recupera 1 ♥'],
      ['oneup', 0, 'Vida extra'],
      ['checkpoint', 1, 'Checkpoint'],
      ['portal', 0, 'Saída da fase'],
    ];
    this.text(rx, 40, 'Itens', { color: COLORS.gold });
    items.forEach(([key, frame, label], i) => {
      const y = 55 + i * 15;
      const img = this.add.image(rx - colW / 2 + 16, y, key, frame);
      const s = Math.min(1, 13 / img.height);
      img.setScale(s);
      this.text(rx - colW / 2 + 30, y, label, { origin: [0, 0.5] });
    });
    this.add.image(rx - colW / 2 + 16, 145, 'merchant', 0).setScale(0.6);
    this.text(rx - colW / 2 + 30, 145, 'Mercador: loja', { origin: [0, 0.5] });
    this.text(rx, 160, 'Gaste moedas em', { color: COLORS.steel });
    this.text(rx, 171, 'espadas e melhorias.', { color: COLORS.steel });
    this.text(rx, 184, 'Pule na cabeça', { color: COLORS.steel });
    this.text(rx, 195, 'dos inimigos!', { color: COLORS.steel });

    const back = this.button(W / 2, 224, 'Voltar', () => this.go('Menu'), { width: 110 });
    this.nav([back], { onBack: () => this.go('Menu') });
    this.fadeIn();
  }
}

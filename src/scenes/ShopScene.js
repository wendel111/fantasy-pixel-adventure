// Loja do mercador: comprar e equipar espadas e melhorias com as moedas.
// Abre sobre a fase pausada; ao sair, a fase continua de onde parou.
import { BaseMenuScene } from './BaseMenuScene.js';
import { COLORS, GAME_HEIGHT } from '../config/constants.js';
import { SWORDS, UPGRADES, MERCHANT_NAME } from '../config/equipment.js';
import { save } from '../systems/SaveSystem.js';
import { audio } from '../systems/AudioSystem.js';
import { input } from '../controls/InputController.js';
import { ensurePanel } from '../art/ui.js';
import { UIButton } from '../ui/UIButton.js';

const ITEMS = [
  ...SWORDS.map((s) => ({ ...s, kind: 'sword', icon: `ic_sword_${s.id}` })),
  ...UPGRADES.map((u) => ({ ...u, kind: 'upgrade' })),
];
const MAX_DAMAGE = Math.max(...SWORDS.map((s) => s.damage));

export class ShopScene extends BaseMenuScene {
  constructor() { super('Shop'); }

  init(data) { this.level = data?.level ?? 0; }

  create() {
    this.leaving = false;
    this.add.rectangle(0, 0, this.W, GAME_HEIGHT, COLORS.ink, 0.72).setOrigin(0).setInteractive();
    this.enableAutoLayout();
    const W = this.W;
    const PW = Math.min(W - 12, 440);
    const left = Math.round(W / 2 - PW / 2);
    this.panel(W / 2, 120, PW, 232, 'dark');

    // Cabeçalho: mercador, nome e moedas
    this.add.sprite(left + 18, 30, 'merchant', 0).play('merchant-idle');
    this.text(left + 32, 16, MERCHANT_NAME, { origin: [0, 0.5], color: COLORS.gold });
    this.text(left + 32, 27, 'Armas e melhorias!', { origin: [0, 0.5], color: COLORS.steel });
    this.add.image(left + PW - 58, 20, 'ic_coin');
    this.walletText = this.text(left + PW - 51, 20, String(save.wallet), { origin: [0, 0.5], color: COLORS.gold, scale: 2 });
    this.walletBase = this.walletText.x;

    // Lista (esquerda)
    const listW = Math.round(Math.min(186, PW * 0.5));
    this.listX = left + 8;
    this.listW = listW;
    this.rows = ITEMS.map((item, i) => this.makeRow(item, i));

    // Detalhes (direita)
    const dx = left + 8 + listW + 6;
    const dw = left + PW - 8 - dx;
    this.detail = { x: dx, w: dw, cx: dx + dw / 2 };
    this.add.image(this.detail.cx, 128, ensurePanel(this, Math.round(dw), 186, 'parchment')).setAlpha(0.14);
    this.dIcon = this.add.image(dx + 22, 60, ITEMS[0].icon).setScale(2);
    this.dName = this.text(dx + 42, 50, '', { origin: [0, 0], color: COLORS.white, maxWidth: dw - 46 });
    this.dKind = this.text(dx + 42, 62, '', { origin: [0, 0], color: COLORS.steel });
    this.dStat = this.text(dx + 6, 88, '', { origin: [0, 0.5], color: COLORS.white });
    this.dBar = this.add.graphics();
    this.dDesc = this.text(dx + 6, 102, '', { origin: [0, 0], color: COLORS.steel, maxWidth: dw - 10 });
    this.dPower = this.text(dx + 6, 124, '', { origin: [0, 0], color: COLORS.aqua, maxWidth: dw - 10 });
    this.dPriceIcon = this.add.image(dx + 10, 166, 'ic_coin');
    this.dPrice = this.text(dx + 18, 166, '', { origin: [0, 0.5], color: COLORS.gold });

    this.actionBtn = new UIButton(this, dx + dw / 2, 186, 'Comprar', { width: Math.min(dw - 8, 120), height: 22, onClick: () => this.primary() });
    this.exitBtn = new UIButton(this, dx + dw / 2, 213, 'Sair', { width: Math.min(dw - 8, 120), height: 20, style: 'red', onClick: () => this.close() });

    // Mensagem de retorno (compra, saldo insuficiente...)
    this.toast = this.text(left + 8 + listW / 2, 222, '', { color: COLORS.lime, maxWidth: listW });

    const startIndex = this.registry.get('shopIndex') ?? Math.max(0, ITEMS.findIndex((it) => it.id === save.equipped));
    this.select(startIndex, false);
    this.refreshAll();

    // Teclado: ↑/↓ escolhe, Enter/Espaço compra ou equipa, ESC sai.
    const kb = this.input.keyboard;
    this.keyHandler = (e) => {
      if (['ArrowUp', 'KeyW'].includes(e.code)) this.select((this.index - 1 + ITEMS.length) % ITEMS.length);
      else if (['ArrowDown', 'KeyS'].includes(e.code)) this.select((this.index + 1) % ITEMS.length);
      else if (['Enter', 'Space', 'KeyX'].includes(e.code)) this.primary();
      else if (['Escape', 'KeyE', 'KeyP'].includes(e.code)) this.close();
    };
    kb?.on('keydown', this.keyHandler);
    this.events.once('shutdown', () => kb?.off('keydown', this.keyHandler));
    window.__shop = this; // gancho para testes automatizados
    this.events.once('shutdown', () => { if (window.__shop === this) window.__shop = null; });
    this.cameras.main.fadeIn(120, 0, 0, 0);
  }

  makeRow(item, i) {
    const y = 48 + i * 24;
    const x = this.listX;
    const w = this.listW;
    const bg = this.add.image(x + w / 2, y, ensurePanel(this, w, 22, 'normal'));
    const icon = this.add.image(x + 13, y, item.icon);
    const name = this.text(x + 25, y - 4, item.name, { origin: [0, 0.5] });
    const status = this.text(x + 25, y + 5, '', { origin: [0, 0.5], color: COLORS.gold });
    const coin = this.add.image(x + 28, y + 5, 'ic_coin').setScale(0.8);
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerdown', () => this.select(i));
    return { item, bg, icon, name, status, coin, y };
  }

  // ------------------------------------------------------------------ estado
  owned(item) { return item.kind === 'sword' ? save.ownsSword(item.id) : save.hasUpgrade(item.id); }

  statusOf(item) {
    if (item.kind === 'sword' && save.equipped === item.id) return { text: 'Equipada', color: COLORS.lime, coin: false };
    if (this.owned(item)) return { text: 'Adquirida', color: COLORS.aqua, coin: false };
    const lock = save.lockedReason(item);
    if (lock) return { text: lock, color: COLORS.slate, coin: false, locked: true };
    return { text: `   ${item.price}`, color: save.wallet >= item.price ? COLORS.gold : COLORS.red, coin: true };
  }

  refreshAll() {
    this.walletText.setText(String(save.wallet));
    for (const r of this.rows) {
      const st = this.statusOf(r.item);
      r.status.setText(st.text).setColor(st.color);
      r.coin.setVisible(st.coin);
      r.icon.setAlpha(st.locked ? 0.45 : 1);
      const style = r === this.rows[this.index] ? 'focus' : 'normal';
      r.bg.setTexture(ensurePanel(this, this.listW, 22, style));
    }
    this.refreshDetail();
  }

  select(i, sound = true) {
    if (i === this.index) return;
    this.index = i;
    this.registry.set('shopIndex', i);
    if (sound) audio.sfx('select');
    this.refreshAll();
  }

  refreshDetail() {
    const item = ITEMS[this.index];
    const d = this.detail;
    this.dIcon.setTexture(item.icon);
    this.tweens.killTweensOf(this.dIcon);
    this.dIcon.setScale(1.6);
    this.tweens.add({ targets: this.dIcon, scale: 2, duration: 160, ease: 'Back.easeOut' });
    this.dName.setText(item.name);
    this.dKind.setText(item.kind === 'sword' ? 'Espada' : 'Melhoria');
    // Nome longo em tela estreita quebra em 2 linhas: o tipo desce junto.
    const twoLines = this.dName.textHeight > 12;
    this.dName.y = twoLines ? 44 : 50;
    this.dKind.y = this.dName.y + this.dName.textHeight + 3;
    // Descrição e poder empilhados; em telas estreitas a descrição dá lugar ao poder.
    this.dDesc.setText(item.desc).setVisible(true);
    this.dPower.setText(item.power);
    this.dPower.y = this.dDesc.y + this.dDesc.textHeight + 5;
    if (this.dPower.y + this.dPower.textHeight > 158) {
      this.dDesc.setVisible(false);
      this.dPower.y = this.dDesc.y;
    }
    this.dBar.clear();
    if (item.kind === 'sword') {
      this.dStat.setText(`Dano ${String(item.damage).replace('.', ',')}`);
      const bx = d.x + 66;
      const bw = Math.max(30, d.w - 74);
      this.dBar.fillStyle(COLORS.ink, 1).fillRect(bx, 85, bw, 6);
      this.dBar.fillStyle(0x333c57, 1).fillRect(bx + 1, 86, bw - 2, 4);
      this.dBar.fillStyle(item.slash ?? COLORS.white, 1).fillRect(bx + 1, 86, Math.round((bw - 2) * item.damage / MAX_DAMAGE), 4);
    } else {
      this.dStat.setText('Permanente');
    }
    const st = this.statusOf(item);
    const owned = this.owned(item);
    this.dPrice.setText(owned ? 'Já é sua' : st.locked ? st.text : `${item.price} moedas`);
    this.dPrice.setColor(owned ? COLORS.aqua : st.locked ? COLORS.slate : save.wallet >= item.price ? COLORS.gold : COLORS.red);
    this.dPriceIcon.setVisible(!owned && !st.locked);
    let label = 'Comprar';
    if (owned && item.kind === 'sword') label = save.equipped === item.id ? 'Equipada' : 'Equipar';
    else if (owned) label = 'Adquirido';
    else if (st.locked) label = 'Bloqueada';
    this.actionBtn.setLabel(label);
  }

  // ------------------------------------------------------------------ ações
  primary() {
    const item = ITEMS[this.index];
    if (this.owned(item)) {
      if (item.kind !== 'sword') return this.say('Você já possui esta melhoria.', COLORS.aqua, 'denied');
      if (save.equipped === item.id) return this.say('Esta espada já está equipada.', COLORS.aqua, 'denied');
      save.equip(item.id);
      this.say(`${item.name} equipada!`, COLORS.lime, 'equip');
      this.flashRow();
      this.refreshAll();
      return;
    }
    const res = save.buy(item.kind, item.id);
    if (res.ok) {
      this.say('Compra realizada!', COLORS.lime, 'buy');
      this.flashRow();
      this.tweens.add({ targets: this.walletText, scale: 1.2, duration: 90, yoyo: true });
      this.refreshAll();
      return;
    }
    if (res.reason === 'funds') {
      this.say(`Moedas insuficientes! Faltam ${item.price - save.wallet}.`, COLORS.red, 'denied');
      this.walletText.setColor(COLORS.red);
      this.tweens.add({
        targets: this.walletText, x: this.walletBase + 3, duration: 40, yoyo: true, repeat: 3,
        onComplete: () => { this.walletText.x = this.walletBase; this.walletText.setColor(COLORS.gold); },
      });
    } else if (res.reason === 'locked') {
      this.say(`Bloqueada: ${save.lockedReason(item)}.`, COLORS.slate, 'denied');
    } else if (res.reason === 'owned') {
      this.say('Você já possui este item.', COLORS.aqua, 'denied');
    }
  }

  say(msg, color, sound) {
    if (sound) audio.sfx(sound);
    this.toast.setText(msg).setColor(color);
    this.tweens.killTweensOf(this.toast);
    this.toast.setAlpha(1).setScale(0.8);
    this.tweens.add({ targets: this.toast, scale: 1, duration: 140, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 2200, duration: 400 });
    this.lastMessage = msg;
  }

  flashRow() {
    const r = this.rows[this.index];
    const fx = this.add.rectangle(r.bg.x, r.y, this.listW, 22, 0xffffff, 0.6);
    this.tweens.add({ targets: fx, alpha: 0, duration: 300, onComplete: () => fx.destroy() });
    for (let i = 0; i < 6; i++) {
      const s = this.add.image(this.listX + 13, r.y, 'spark').setTint(COLORS.gold);
      const a = (i / 6) * Math.PI * 2;
      this.tweens.add({ targets: s, x: s.x + Math.cos(a) * 14, y: s.y + Math.sin(a) * 14, alpha: 0, duration: 380, onComplete: () => s.destroy() });
    }
  }

  close() {
    if (this.leaving) return;
    this.leaving = true;
    audio.sfx('confirm');
    this.registry.remove('shopIndex');
    input.reset();
    this.scene.stop();
    this.scene.resume('Game');
  }

  update() {}
}

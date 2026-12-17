// HUD sobreposto à partida: vida, vidas, moedas, carteira, escudo, pontos,
// chefe, pausa e botão da loja (perto do mercador).
import { COLORS, PLAYER } from '../config/constants.js';
import { pixelText } from '../ui/Text.js';
import { ensureBar, ensurePanel } from '../art/ui.js';
import { UIButton } from '../ui/UIButton.js';

export class HUDScene extends Phaser.Scene {
  constructor() { super('HUD'); }

  create() {
    this.hearts = [];
    for (let i = 0; i < PLAYER.maxHp + 1; i++) {
      this.hearts.push(this.add.image(10 + i * 9, 10, 'ic_heart').setVisible(i < PLAYER.maxHp));
    }
    this.lifeIcon = this.add.image(10, 22, 'ic_life');
    this.livesText = pixelText(this, 17, 22, '×3', { origin: [0, 0.5] });
    this.coinIcon = this.add.image(46, 22, 'ic_coin');
    this.coinText = pixelText(this, 52, 22, '0/0', { origin: [0, 0.5] });
    // Carteira (moedas acumuladas para a loja)
    this.purseIcon = this.add.image(10, 46, 'ic_purse');
    this.walletText = pixelText(this, 17, 46, '0', { origin: [0, 0.5], color: COLORS.gold });

    // Resistência do escudo
    this.shieldIcon = this.add.image(10, 34, 'ic_shield');
    this.add.rectangle(17, 34, 34, 6, COLORS.ink).setOrigin(0, 0.5);
    this.shieldBack = this.add.rectangle(18, 34, 32, 4, 0x333c57).setOrigin(0, 0.5);
    this.shieldFill = this.add.rectangle(18, 34, 32, 4, 0x73b4f7).setOrigin(0, 0.5);
    this.shieldHi = this.add.rectangle(18, 33, 32, 1, 0xd8e3ec).setOrigin(0, 0.5);

    // Botão da loja (aparece perto do mercador)
    this.shopBtn = new UIButton(this, 0, 0, 'Loja', {
      width: 64, height: 20, icon: 'ic_purse',
      onClick: () => this.scene.get('Game')?.openShop(),
    }).setVisible(false);
    this.shopHint = pixelText(this, 0, 0, 'Toque ou E', { color: COLORS.steel }).setVisible(false);
    this.scoreText = pixelText(this, 0, 9, '000000', { origin: [0.5, 0.5], color: COLORS.gold });

    this.pauseBtn = this.add.image(0, 13, 'ic_pause').setInteractive({ useHandCursor: true });
    // Área de toque maior que o ícone (mais fácil no celular)
    this.pauseBtn.input.hitArea.setTo(-6, -6, 32, 32);
    this.pauseBtn.on('pointerdown', () => this.scene.get('Game')?.pauseGame());

    // Barra do chefe
    this.bossBox = this.add.container(0, 0).setVisible(false);
    this.bossName = pixelText(this, 0, 0, '', { color: COLORS.white });
    const barKey = ensureBar(this, 164, 8);
    this.bossFrame = this.add.image(0, 10, barKey);
    this.bossFill = this.add.rectangle(-78, 10, 156, 4, COLORS.red).setOrigin(0, 0.5);
    this.bossFillHi = this.add.rectangle(-78, 9, 156, 1, COLORS.orange).setOrigin(0, 0.5);
    this.bossBox.add([this.bossName, this.bossFrame, this.bossFill, this.bossFillHi]);

    // Faixa de título de fase
    this.banner = this.add.container(0, 0).setVisible(false).setDepth(10);
    this.bannerBg = this.add.image(0, 0, ensurePanel(this, 252, 46, 'dark'));
    this.bannerTop = pixelText(this, 0, -12, '', { color: COLORS.gold });
    this.bannerMid = pixelText(this, 0, 0, '', { scale: 1 });
    this.bannerSub = pixelText(this, 0, 12, '', { color: COLORS.steel });
    this.banner.add([this.bannerBg, this.bannerTop, this.bannerMid, this.bannerSub]);

    this.last = {};
    this.layout();
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
  }

  layout() {
    const w = this.scale.gameSize.width;
    this.scoreText.x = w / 2;
    this.pauseBtn.x = w - 14;
    this.shopBtn.setPosition(w / 2, 46);
    this.shopHint.setPosition(w / 2, 61);
    this.bossBox.setPosition(w / 2, 30);
    this.banner.setPosition(w / 2, 82);
  }

  showBanner(top, mid, sub) {
    this.bannerTop.setText(top || '');
    this.bannerMid.setText(mid || '');
    this.bannerSub.setText(sub || '');
    this.tweens.killTweensOf(this.banner);
    this.banner.setVisible(true).setAlpha(0).setScale(0.9);
    this.tweens.add({ targets: this.banner, alpha: 1, scale: 1, duration: 250, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.banner, alpha: 0, delay: 2200, duration: 400, onComplete: () => this.banner.setVisible(false) });
  }

  update() {
    const game = this.scene.get('Game');
    const st = game?.state;
    if (!st) return;
    const l = this.last;
    if (l.maxHp !== st.maxHp) {
      this.hearts.forEach((h, i) => h.setVisible(i < st.maxHp));
      l.maxHp = st.maxHp;
      l.hp = undefined;
    }
    if (l.hp !== st.hp) {
      this.hearts.forEach((h, i) => {
        h.setTexture(i < st.hp ? 'ic_heart' : 'ic_heart_empty');
        if (l.hp !== undefined && i === st.hp && st.hp < l.hp) {
          this.tweens.add({ targets: h, scale: 1.6, duration: 80, yoyo: true });
        }
      });
      l.hp = st.hp;
    }
    if (l.lives !== st.lives) { this.livesText.setText(`×${Math.max(0, st.lives)}`); l.lives = st.lives; }
    if (l.coins !== st.coins || l.total !== st.totalCoins) {
      this.coinText.setText(`${st.coins}/${st.totalCoins}`);
      if (l.coins !== undefined && st.coins > l.coins) this.tweens.add({ targets: this.coinIcon, scale: 1.4, duration: 60, yoyo: true });
      l.coins = st.coins; l.total = st.totalCoins;
    }
    if (l.score !== st.score) { this.scoreText.setText(String(st.score).padStart(6, '0')); l.score = st.score; }
    if (l.wallet !== st.wallet) {
      this.walletText.setText(String(st.wallet));
      if (l.wallet !== undefined && st.wallet > l.wallet) this.tweens.add({ targets: this.purseIcon, scale: 1.4, duration: 60, yoyo: true });
      l.wallet = st.wallet;
    }
    const sh = st.shield;
    if (sh) {
      const r = Phaser.Math.Clamp(sh.ratio, 0, 1);
      this.shieldFill.width = 32 * r;
      this.shieldHi.width = 32 * r;
      const flash = sh.broken && Math.floor(this.time.now / 150) % 2;
      this.shieldFill.fillColor = sh.broken ? (flash ? 0xb13e53 : 0xef7d57) : sh.guarding ? 0x73eff7 : 0x73b4f7;
      if (l.broken !== sh.broken) { this.shieldIcon.setTexture(sh.broken ? 'ic_shield_off' : 'ic_shield'); l.broken = sh.broken; }
    }
    if (l.nearShop !== st.nearShop) {
      this.shopBtn.setVisible(!!st.nearShop);
      this.shopHint.setVisible(!!st.nearShop);
      if (st.nearShop) { this.shopBtn.setScale(0.6); this.tweens.add({ targets: this.shopBtn, scale: 1, duration: 200, ease: 'Back.easeOut' }); }
      l.nearShop = st.nearShop;
    }
    const boss = st.boss;
    this.bossBox.setVisible(!!boss);
    if (boss) {
      if (l.bossName !== boss.name) { this.bossName.setText(boss.name); l.bossName = boss.name; }
      const ratio = Phaser.Math.Clamp(boss.hp / boss.max, 0, 1);
      this.bossFill.width = 156 * ratio;
      this.bossFillHi.width = 156 * ratio;
      this.bossFill.fillColor = ratio > 0.5 ? COLORS.red : 0xc37ad6;
    }
  }
}

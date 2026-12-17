// Chefe final: Malvorn, o Rei Lich.
//
// Ciclo de ataque:
//   FLUTUAR (escudo ativo, invulnerável) → lança bolas de fogo
//   MIRAR   → posiciona-se sobre o jogador piscando (aviso)
//   ESMAGAR → despenca no chão e solta duas ondas de choque (pule!)
//   ATORDOADO → escudo cai: é a JANELA DE VULNERABILIDADE para a espada
//   SUBIR   → volta ao alto e reinicia o ciclo
// Fase 2 (metade da vida): mais rápido, leques maiores e invoca morcegos.
import { audio } from '../systems/AudioSystem.js';

export const BOSS_NAME = 'Malvorn, o Rei Lich';

export class LichBoss extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, arena) {
    super(scene, x, y, 'lich', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.arena = arena;
    this.setDepth(9);
    this.body.setAllowGravity(false);
    this.body.setSize(24, 34).setOffset(12, 10);
    this.maxHp = 16;
    this.hp = this.maxHp;
    this.phase = 1;
    this.state = 'waiting';
    this.timer = 0;
    this.t = 0;
    this.casts = 0;
    this.castTimer = 0;
    this.hitCooldown = 0;
    this.stunHits = 0;
    this.cycles = 0;
    this.hoverY = arena.top + 44;
    this.vy = 0;
    this.slowT = 0;        // Espada Congelante: chefe mais lento
    this.slowFactor = 1;
    this.setVisible(false);
    this.body.enable = false;

    this.aura = scene.add.sprite(x, y, 'aura', 0).setDepth(9).setVisible(false).setAlpha(0.85);
    this.aura.play('aura-spin');
    this.stars = scene.add.particles(0, 0, 'star', {
      speed: 0, lifespan: 600, scale: { start: 1, end: 0.3 }, frequency: 120, emitting: false,
      emitZone: { type: 'edge', source: new Phaser.Geom.Circle(0, 0, 10), quantity: 6 },
    }).setDepth(12);
  }

  get centerX() { return (this.arena.left + this.arena.right) / 2; }
  get vulnerable() { return this.state === 'stunned'; }
  get harmful() { return ['hover', 'telegraph', 'slam', 'rise'].includes(this.state); }
  get active_() { return !['waiting', 'dead'].includes(this.state); }

  /** Fator de tempo (lentidão da Espada Congelante). */
  get timeFactor() { return this.slowT > 0 ? this.slowFactor : 1; }

  applySlow(e) {
    this.slowT = e.duration;
    this.slowFactor = Math.max(0.6, e.factor); // o chefe resiste um pouco
    this.setTint(0x9fdcff);
  }

  /** Choque (Espada Elétrica): prolonga o atordoamento (janela de ataque). */
  applyShock(e) {
    if (this.state !== 'stunned') return false;
    this.timer += e.stun * 0.5;
    this.scene.fx.sparkle(this.x, this.y - 10, 0xfff27a, 8);
    return true;
  }

  start() {
    this.state = 'intro';
    this.setVisible(true);
    this.body.enable = true;
    this.hp = this.maxHp;
    this.phase = 1;
    this.setPosition(this.centerX, this.arena.top - 40);
    this.setAlpha(0);
    this.play('lich-float');
    audio.sfx('roar');
    this.scene.cameras.main.shake(600, 0.006);
    this.scene.tweens.add({
      targets: this, y: this.hoverY, alpha: 1, duration: 1800, ease: 'Sine.easeOut',
      onComplete: () => { this.state = 'hover'; this.t = 0; this.castTimer = 1.0; this.casts = 0; },
    });
  }

  reset() {
    this.scene.tweens.killTweensOf(this);
    this.state = 'waiting';
    this.setVisible(false);
    this.body.enable = false;
    this.aura.setVisible(false);
    this.stars.stop();
    this.clearTint();
    this.hp = this.maxHp;
    this.phase = 1;
    this.slowT = 0;
  }

  update(t, realDt) {
    if (this.state === 'waiting' || this.state === 'dead') return;
    if (this.slowT > 0) {
      this.slowT -= realDt;
      if (this.slowT <= 0 && this.state !== 'telegraph') this.clearTint();
    }
    const dt = realDt * this.timeFactor;
    this.hitCooldown = Math.max(0, this.hitCooldown - realDt);
    const player = this.scene.player;
    const a = this.arena;
    const halfW = 12;
    this.timer -= dt;

    switch (this.state) {
      case 'intro':
        break;
      case 'hover': {
        this.t += dt;
        const range = (a.right - a.left) / 2 - 40;
        const speed = this.phase === 1 ? 0.7 : 1.05;
        this.x = this.centerX + Math.sin(this.t * speed) * range;
        this.y = this.hoverY + Math.sin(this.t * 2.2) * 6;
        this.castTimer -= dt;
        if (this.castTimer <= 0) {
          this.cast(player);
          this.casts++;
          this.castTimer = this.phase === 1 ? 1.8 : 1.25;
          if (this.casts >= (this.phase === 1 ? 3 : 4)) {
            this.state = 'telegraph';
            this.timer = this.phase === 1 ? 0.9 : 0.7;
          }
        }
        break;
      }
      case 'telegraph': {
        const tx = Phaser.Math.Clamp(player.x, a.left + 30, a.right - 30);
        this.x += (tx - this.x) * Math.min(1, dt * 5);
        this.y += (this.hoverY - 10 - this.y) * Math.min(1, dt * 5);
        this.setTint(Math.floor(this.timer * 16) % 2 ? 0xff7070 : 0xffffff);
        if (this.timer <= 0) {
          if (this.slowT > 0) this.setTint(0x9fdcff); else this.clearTint();
          this.state = 'slam';
          this.vy = 60;
          this.play('lich-slam');
        }
        break;
      }
      case 'slam': {
        this.vy += 1500 * dt;
        this.y += this.vy * dt;
        const bottom = this.y - this.displayOriginY + this.body.offset.y + this.body.height;
        if (bottom >= a.floorY) {
          this.y -= bottom - a.floorY;
          this.land();
        }
        break;
      }
      case 'stunned':
        if (this.timer <= 0) this.rise();
        break;
      case 'rise':
        this.y -= 80 * dt;
        if (this.y <= this.hoverY) {
          this.y = this.hoverY;
          this.state = 'hover';
          this.t = Math.asin(Phaser.Math.Clamp((this.x - this.centerX) / ((a.right - a.left) / 2 - 40), -1, 1)) / (this.phase === 1 ? 0.7 : 1.05);
          this.casts = 0;
          this.castTimer = 0.8;
          this.play('lich-float');
        }
        break;
      case 'dying':
        break;
      default: break;
    }
    this.x = Phaser.Math.Clamp(this.x, a.left + halfW + 4, a.right - halfW - 4);
    this.body.updateFromGameObject();
    this.aura.setPosition(this.x, this.y + 4);
    this.aura.setVisible(this.harmful || this.state === 'intro');
    this.stars.setPosition(this.x, this.y - 22);
  }

  cast(player) {
    this.play('lich-cast');
    this.scene.time.delayedCall(350, () => { if (this.state === 'hover') this.play('lich-float'); });
    const ang = Phaser.Math.Angle.Between(this.x, this.y, player.x, player.y);
    const speed = this.phase === 1 ? 110 : 130;
    let spread;
    if (this.phase === 1) spread = this.casts % 2 === 0 ? [0] : [-0.35, 0, 0.35];
    else spread = this.casts % 2 === 0 ? [-0.3, 0, 0.3] : [-0.6, -0.3, 0, 0.3, 0.6];
    for (const s of spread) {
      this.scene.spawnShot('fireball', this.x, this.y - 6, Math.cos(ang + s) * speed, Math.sin(ang + s) * speed, { ghost: true, fromX: this.x });
    }
    audio.sfx('fireball');
  }

  land() {
    this.state = 'stunned';
    this.timer = this.phase === 1 ? 2.8 : 2.1;
    this.stunHits = 0;
    this.play('lich-stunned');
    this.stars.start();
    audio.sfx('slam');
    this.scene.cameras.main.shake(300, 0.012);
    this.scene.fx.dust(this.x - 10, this.arena.floorY, 6);
    this.scene.fx.dust(this.x + 10, this.arena.floorY, 6);
    const y = this.arena.floorY;
    const speed = this.phase === 1 ? 140 : 165;
    this.scene.spawnShot('shockwave', this.x - 16, y - 8, -speed, 0, { ground: true, fromX: this.x });
    this.scene.spawnShot('shockwave', this.x + 16, y - 8, speed, 0, { ground: true, fromX: this.x });
    this.cycles++;
    if (this.phase === 2 && this.cycles % 2 === 0) this.summon();
  }

  rise() {
    this.state = 'rise';
    this.stars.stop();
    this.play('lich-float');
  }

  summon() {
    const a = this.arena;
    [a.left + 30, a.right - 30].forEach((x) => this.scene.spawnEnemy('b', x, a.top + 30, { awake: true }));
    audio.sfx('roar');
  }

  /** Golpe de espada do jogador (damage = dano da espada equipada). */
  takeHit(fromX, damage = 1) {
    if (this.state === 'dying' || this.state === 'dead') return 'none';
    if (!this.vulnerable) {
      audio.sfx('clink');
      return 'blocked';
    }
    if (this.hitCooldown > 0) return 'none';
    this.hitCooldown = 0.22;
    this.hp -= damage;
    this.stunHits++;
    audio.sfx('bossHit');
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(90, () => { if (this.active) this.clearTint(); });
    this.scene.fx.burst(this.x, this.y, 0xc37ad6, 8);
    this.scene.cameras.main.shake(100, 0.004);
    if (this.hp <= 0.001) {
      this.hp = 0;
      this.dieSequence();
      return 'killed';
    }
    if (this.phase === 1 && this.hp <= this.maxHp / 2) {
      this.phase = 2;
      audio.sfx('roar');
      this.scene.cameras.main.flash(250, 195, 122, 214);
      this.rise();
      this.summon();
    } else if (this.stunHits >= 4) {
      this.rise();
    }
    return 'hit';
  }

  dieSequence() {
    this.state = 'dying';
    this.stars.stop();
    this.aura.setVisible(false);
    this.body.enable = false;
    this.play('lich-stunned');
    audio.sfx('roar');
    let n = 0;
    this.scene.time.addEvent({
      delay: 180, repeat: 12,
      callback: () => {
        n++;
        audio.sfx(n % 3 === 0 ? 'explosion' : 'hit');
        this.scene.fx.burst(this.x + Phaser.Math.Between(-18, 18), this.y + Phaser.Math.Between(-20, 20), n % 2 ? 0xffcd75 : 0xc37ad6, 10);
        this.setTint(n % 2 ? 0xffffff : 0xc37ad6);
      },
    });
    this.scene.tweens.add({
      targets: this, alpha: 0, scaleX: 1.4, scaleY: 0.2, delay: 2000, duration: 500,
      onComplete: () => {
        this.state = 'dead';
        this.setVisible(false);
        this.scene.cameras.main.flash(500, 255, 255, 255);
        audio.sfx('explosion');
        this.scene.onBossDefeated(this.x, this.y);
      },
    });
  }

  preDestroy() {
    this.aura?.destroy();
    this.stars?.destroy();
    super.preDestroy?.();
  }
}

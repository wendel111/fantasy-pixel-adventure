// Inimigos comuns. Cada um tem comportamento, movimentação e colisão próprios.
// A cena (GameScene) fornece: player, isSolidAt(x,y), spawnShot(), fx, addScore(),
// difficulty (multiplicadores da fase), inSafeZone(x) e onEnemyKilled(e).
//
// Efeitos de status (espadas especiais):
//   burn  — dano contínuo (ticks) com chamas
//   slow  — movimento e ataques mais lentos (a cena também desacelera o tempo do inimigo)
//   stun  — atordoado: não se move nem causa dano (choque)
import { audio } from '../systems/AudioSystem.js';

const STATUS_TINT = { slow: 0x9fdcff, shock: 0xfff27a, burn: 0xffb07a };

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, texture, cfg = {}) {
    super(scene, x, y, texture, 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(8);
    this.hp = cfg.hp ?? 1;
    this.scoreValue = cfg.score ?? 100;
    this.stompable = cfg.stompable ?? true;
    this.knockResist = cfg.knockResist ?? 0;
    this.dir = -1;
    this.alive = true;
    this.lastSwing = -1;
    this.stun = 0;
    this.kind = cfg.kind || texture;
    this.diff = scene.difficulty || { speed: 1, cooldown: 1, shot: 1 };
    this.burn = null;        // { ticks, interval, timer, damage }
    this.slowT = 0;
    this.slowFactor = 1;
    this.shockT = 0;
  }

  /** Velocidade ajustada pela dificuldade da fase e pela lentidão. */
  spd(v) { return v * this.diff.speed * (this.slowT > 0 ? this.slowFactor : 1); }

  /** Intervalo entre ataques ajustado pela dificuldade (maior = ataca menos). */
  cd(v) { return v * this.diff.cooldown; }

  /** Fator de tempo usado pela cena (lentidão também atrasa preparos e recargas). */
  get timeFactor() { return this.slowT > 0 ? this.slowFactor : 1; }

  // ------------------------------------------------------------------ status
  applyBurn(e) {
    if (!this.alive) return;
    this.burn = { ticks: e.ticks, interval: e.interval, timer: e.interval, damage: e.tickDamage };
    this.applyStatusTint();
  }

  applySlow(e) {
    if (!this.alive) return;
    this.slowT = e.duration;
    this.slowFactor = e.factor;
    if (this.anims) this.anims.timeScale = 0.5;
    this.applyStatusTint();
  }

  applyShock(e) {
    if (!this.alive) return;
    this.stun = Math.max(this.stun, e.stun);
    this.shockT = e.stun;
    if (this.body) this.body.setVelocityX(0);
    this.applyStatusTint();
  }

  statusTint() {
    if (this.shockT > 0) return Math.floor(this.shockT * 20) % 2 ? STATUS_TINT.shock : 0xffffff;
    if (this.slowT > 0) return STATUS_TINT.slow;
    if (this.burn) return STATUS_TINT.burn;
    return null;
  }

  applyStatusTint() {
    if (!this.active || this.flashing) return;
    const t = this.statusTint();
    if (t === null) this.clearTint(); else this.setTint(t);
  }

  /** Atualiza efeitos de status. Chamado pela cena antes de update(). */
  tickStatus(dt) {
    if (!this.alive) return;
    if (this.slowT > 0) {
      this.slowT -= dt;
      if (Math.random() < dt * 6) this.scene.fx.sparkle(this.x + Phaser.Math.Between(-5, 5), this.y - 4, 0xbff6ff, 1);
      if (this.slowT <= 0) { this.slowFactor = 1; if (this.anims) this.anims.timeScale = 1; this.applyStatusTint(); }
    }
    if (this.shockT > 0) {
      this.shockT -= dt;
      this.applyStatusTint();
      if (Math.random() < dt * 10) this.scene.fx.sparkle(this.x + Phaser.Math.Between(-6, 6), this.y - 6, 0xfff27a, 1);
      if (this.shockT <= 0) this.applyStatusTint();
    }
    if (this.burn) {
      const b = this.burn;
      if (Math.random() < dt * 12) this.scene.fx.sparkle(this.x + Phaser.Math.Between(-5, 5), this.y - 6, Math.random() < 0.5 ? 0xef7d57 : 0xffcd75, 1);
      b.timer -= dt;
      if (b.timer <= 0) {
        b.timer += b.interval;
        b.ticks--;
        if (b.ticks <= 0) this.burn = null;
        this.hit(b.damage, this.x, { dot: true });
        if (this.alive) this.applyStatusTint();
      }
    }
  }

  /** Posiciona o corpo com a base (pés) em footY. */
  placeOnGround(footY) {
    this.y = footY - (this.body.offset.y + this.body.height) + this.displayOriginY;
    this.body.updateFromGameObject?.();
  }

  get harmful() { return this.alive; }

  hit(damage, fromX, { stomp = false, dot = false } = {}) {
    if (!this.alive) return false;
    this.hp -= damage;
    this.flashing = true;
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(80, () => { if (!this.active) return; this.flashing = false; this.clearTint(); this.applyStatusTint(); });
    if (this.hp <= 0.001) {
      this.die(stomp);
      return true;
    }
    if (dot) { audio.sfx('burn'); return true; }
    audio.sfx('hit');
    const dir = this.x < fromX ? -1 : 1;
    if (this.body.allowGravity) this.body.setVelocity(dir * 120 * (1 - this.knockResist), -100 * (1 - this.knockResist));
    else this.body.setVelocity(dir * 140, -40);
    this.stun = 0.35;
    return true;
  }

  die(stomp) {
    this.alive = false;
    this.burn = null;
    this.body.enable = false;
    this.scene.onEnemyKilled?.(this);
    audio.sfx(stomp ? 'stomp' : 'enemyDie');
    this.scene.fx.burst(this.x, this.y, 0xf4f4f4, 10);
    this.scene.addScore(this.scoreValue, this.x, this.y - 10);
    this.anims.stop();
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scaleY: stomp ? 0.2 : 1,
      y: stomp ? this.y + 4 : this.y - 10,
      angle: stomp ? 0 : 90 * (this.flipX ? -1 : 1),
      duration: 300,
      onComplete: () => this.destroy(),
    });
  }

  edgeAhead() {
    const b = this.body;
    const x = this.dir > 0 ? b.right + 2 : b.left - 2;
    return !this.scene.isSolidAt(x, b.bottom + 4);
  }

  wallAhead() {
    const b = this.body;
    if ((this.dir > 0 && b.blocked.right) || (this.dir < 0 && b.blocked.left)) return true;
    const x = this.dir > 0 ? b.right + 2 : b.left - 2;
    return this.scene.isSolidAt(x, b.bottom - 4);
  }

  /** Não entra na área segura do mercador. */
  safeAhead() {
    const b = this.body;
    const x = this.dir > 0 ? b.right + 4 : b.left - 4;
    return !!this.scene.inSafeZone?.(x);
  }

  patrol(speed) {
    const b = this.body;
    if ((b.blocked.down && (this.edgeAhead() || this.wallAhead())) || this.safeAhead()) this.dir *= -1;
    b.setVelocityX(this.dir * this.spd(speed));
    this.setFlipX(this.dir > 0 ? this.faceRightFlip : !this.faceRightFlip);
  }

  distToPlayer() {
    const p = this.scene.player;
    return { dx: p.x - this.x, dy: p.y - this.y, dist: Phaser.Math.Distance.Between(p.x, p.y, this.x, this.y) };
  }

  tick(dt) {
    if (this.stun > 0) { this.stun -= dt; return true; }
    return false;
  }
}

// ------------------------------------------------------------------ Slime
export class Slime extends Enemy {
  constructor(scene, x, footY, texture = 'slime') {
    super(scene, x, footY, texture, { hp: 1, score: 100, kind: 'slime' });
    this.body.setSize(12, 9).setOffset(2, 3);
    this.placeOnGround(footY);
    this.faceRightFlip = false;
    this.hopTimer = 1 + Math.random() * 1.5;
    this.play(`${texture}-move`);
  }

  update(t, dt) {
    if (!this.alive || this.tick(dt)) return;
    const b = this.body;
    this.patrol(28);
    this.hopTimer -= dt;
    if (this.hopTimer <= 0 && b.blocked.down) {
      this.hopTimer = this.cd(1.6 + Math.random() * 1.2);
      b.setVelocityY(-170);
    }
  }
}

// ------------------------------------------------------------------ Morcego
export class Bat extends Enemy {
  constructor(scene, x, y) {
    super(scene, x, y, 'bat', { hp: 1, score: 150, kind: 'bat' });
    this.body.setAllowGravity(false);
    this.body.setSize(12, 8).setOffset(2, 2);
    this.y = y - 16 + 6; // pendurado logo abaixo do teto
    this.homeY = this.y;
    this.awake = false;
    this.t = Math.random() * 6;
    this.play('bat-hang');
  }

  wake() {
    this.awake = true;
    this.play('bat-fly');
  }

  update(t, dt) {
    if (!this.alive) return;
    if (this.tick(dt)) return;
    const { dx, dy, dist } = this.distToPlayer();
    const playerSafe = !!this.scene.inSafeZone?.(this.scene.player.x);
    if (!this.awake) {
      if (dist < 120 && Math.abs(dx) < 110 && !playerSafe) this.wake();
      this.body.setVelocity(0, 0);
      return;
    }
    this.t += dt;
    const speed = this.spd(58);
    // Jogador na área do mercador: o morcego recua para longe.
    const tx = playerSafe ? (this.x < this.scene.player.x ? -1 : 1) * 80 : dx;
    const ty = playerSafe ? this.homeY - this.y : dy;
    const len = Math.max(1, Math.hypot(tx, ty));
    const vx = (tx / len) * speed;
    const vy = (ty / len) * speed + Math.sin(this.t * 5) * 45 * this.diff.speed;
    this.body.setVelocity(vx, vy);
    this.setFlipX(false);
  }
}

// ------------------------------------------------------------------ Goblin
export class Goblin extends Enemy {
  constructor(scene, x, footY) {
    super(scene, x, footY, 'goblin', { hp: 2, score: 200, kind: 'goblin' });
    this.body.setSize(10, 13).setOffset(3, 3);
    this.placeOnGround(footY);
    this.faceRightFlip = false;
    this.state = 'patrol';
    this.timer = 0;
    this.play('goblin-walk');
  }

  update(t, dt) {
    if (!this.alive || this.tick(dt)) return;
    const b = this.body;
    const { dx, dy } = this.distToPlayer();
    this.timer -= dt;
    if (this.state === 'patrol') {
      this.patrol(38);
      const facingPlayer = Math.sign(dx) === this.dir;
      const safe = this.scene.inSafeZone?.(this.scene.player.x);
      if (facingPlayer && Math.abs(dx) < 110 && Math.abs(dy) < 28 && this.timer <= 0 && !safe) {
        this.state = 'windup';
        this.timer = 0.35 / this.diff.speed;
        b.setVelocityX(0);
        this.setTint(0xffb0b0);
      }
    } else if (this.state === 'windup') {
      b.setVelocityX(0);
      if (this.timer <= 0) {
        this.clearTint();
        this.state = 'charge';
        this.timer = 0.9;
        this.play('goblin-charge');
        audio.sfx('throw');
      }
    } else if (this.state === 'charge') {
      if ((b.blocked.down && (this.edgeAhead() || this.wallAhead())) || this.safeAhead()) this.timer = 0;
      b.setVelocityX(this.dir * this.spd(120));
      if (this.timer <= 0) {
        this.state = 'patrol';
        this.timer = this.cd(1.2);
        this.play('goblin-walk');
      }
    }
  }
}

// ------------------------------------------------------------------ Esqueleto
export class Skeleton extends Enemy {
  constructor(scene, x, footY) {
    super(scene, x, footY, 'skeleton', { hp: 2, score: 250, kind: 'skeleton' });
    this.body.setSize(10, 18).setOffset(3, 2);
    this.placeOnGround(footY);
    this.faceRightFlip = false;
    this.throwTimer = 1.5 + Math.random();
    this.pause = 0;
    this.play('skeleton-walk');
  }

  update(t, dt) {
    if (!this.alive || this.tick(dt)) return;
    const b = this.body;
    const { dx, dy } = this.distToPlayer();
    if (this.pause > 0) {
      this.pause -= dt;
      b.setVelocityX(0);
      if (this.pause <= 0) this.play('skeleton-walk');
      return;
    }
    this.patrol(24);
    this.throwTimer -= dt;
    if (this.throwTimer <= 0 && Math.abs(dx) < 190 && Math.abs(dy) < 90 && !this.scene.inSafeZone?.(this.scene.player.x)) {
      this.throwTimer = this.cd(2.1 + Math.random() * 0.8);
      this.dir = Math.sign(dx) || 1;
      this.setFlipX(this.dir > 0 ? this.faceRightFlip : !this.faceRightFlip);
      this.play('skeleton-throw');
      this.pause = 0.45;
      const vx = Phaser.Math.Clamp(dx * 0.9, -150, 150) * this.diff.shot;
      this.scene.time.delayedCall(150, () => {
        if (!this.alive) return;
        this.scene.spawnShot('bone', this.x + this.dir * 4, this.y - 8, vx || this.dir * 60, -230, { gravity: true, spin: true, fromX: this.x });
        audio.sfx('throw');
      });
    }
  }
}

// ------------------------------------------------------------------ Cavaleiro sombrio
export class DarkKnight extends Enemy {
  constructor(scene, x, footY) {
    super(scene, x, footY, 'darkknight', { hp: 4, score: 400, stompable: false, knockResist: 0.6, kind: 'darkknight' });
    this.body.setSize(10, 18).setOffset(4, 4);
    this.placeOnGround(footY);
    this.faceRightFlip = false;
    this.state = 'patrol';
    this.timer = 1;
    this.play('darkknight-walk');
  }

  update(t, dt) {
    if (!this.alive || this.tick(dt)) return;
    const b = this.body;
    const { dx, dy } = this.distToPlayer();
    this.timer -= dt;
    if (this.state === 'patrol') {
      this.patrol(26);
      if (Math.abs(dx) < 90 && Math.abs(dy) < 30 && this.timer <= 0 && !this.scene.inSafeZone?.(this.scene.player.x)) {
        this.dir = Math.sign(dx) || 1;
        this.setFlipX(this.dir > 0 ? this.faceRightFlip : !this.faceRightFlip);
        this.state = 'windup';
        this.timer = 0.6;
        b.setVelocityX(0);
      }
    } else if (this.state === 'windup') {
      b.setVelocityX(0);
      this.setTint(Math.floor(this.timer * 20) % 2 ? 0xff6060 : 0xffffff);
      if (this.timer <= 0) {
        this.clearTint();
        this.state = 'lunge';
        this.timer = 0.45;
        this.play('darkknight-lunge');
        audio.sfx('attack');
      }
    } else if (this.state === 'lunge') {
      if ((b.blocked.down && (this.edgeAhead() || this.wallAhead())) || this.safeAhead()) this.timer = 0;
      b.setVelocityX(this.dir * this.spd(150));
      if (this.timer <= 0) {
        this.state = 'patrol';
        this.timer = this.cd(1.4);
        this.play('darkknight-walk');
      }
    }
  }
}

// ------------------------------------------------------------------ Mago
export class Mage extends Enemy {
  constructor(scene, x, footY) {
    super(scene, x, footY, 'mage', { hp: 2, score: 300, kind: 'mage' });
    this.body.setSize(10, 18).setOffset(3, 2);
    this.placeOnGround(footY);
    this.castTimer = 1.5 + Math.random();
    this.casting = 0;
    this.play('mage-idle');
  }

  update(t, dt) {
    if (!this.alive || this.tick(dt)) return;
    const b = this.body;
    b.setVelocityX(0);
    const { dx, dy } = this.distToPlayer();
    this.setFlipX(dx < 0);
    if (this.casting > 0) {
      this.casting -= dt;
      if (this.casting <= 0) {
        const dir = Math.sign(dx) || 1;
        this.scene.spawnShot('bolt', this.x + dir * 8, this.y - 6, dir * 115 * this.diff.shot, 0, { fromX: this.x });
        audio.sfx('fireball');
        this.play('mage-idle');
        this.castTimer = this.cd(2.4 + Math.random() * 0.8);
      }
      return;
    }
    this.castTimer -= dt;
    if (this.castTimer <= 0 && Math.abs(dx) < 210 && Math.abs(dy) < 40 && !this.scene.inSafeZone?.(this.scene.player.x)) {
      this.casting = 0.6;
      this.play('mage-cast');
      this.scene.fx.sparkle(this.x + (dx < 0 ? -5 : 5), this.y - 18, 0xc37ad6, 5);
    }
  }
}

export const ENEMY_TYPES = { s: Slime, b: Bat, g: Goblin, k: Skeleton, n: DarkKnight, f: Mage };

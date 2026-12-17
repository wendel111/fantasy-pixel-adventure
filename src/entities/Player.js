// Cavaleiro controlado pelo jogador.
// Movimento com aceleração, corrida automática ao segurar a direção,
// coyote time, buffer de pulo, pulo variável, ataque com espada,
// dano com recuo e invencibilidade temporária.
import { PHYS, PLAYER } from '../config/constants.js';
import { audio } from '../systems/AudioSystem.js';

const approach = (v, target, delta) => (v < target ? Math.min(v + delta, target) : Math.max(v - delta, target));

export class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y) {
    super(scene, x, y, 'knight', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(10);
    this.body.setSize(10, 18);
    this.body.setOffset(11, 6);
    this.body.setMaxVelocityY(PHYS.maxFall);
    this.body.setCollideWorldBounds(true);

    this.facing = 1;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.jumping = false;
    this.holdTime = 0;
    this.attackTimer = 0;
    this.attackCooldown = 0;
    this.swingId = 0;
    this.invuln = 0;
    this.hurtLock = 0;
    this.dead = false;
    this.frozen = false;
    this.wasOnGround = false;
    this.play('knight-idle');

    // Efeito visual do corte
    this.slash = scene.add.sprite(x, y, 'slash', 0).setDepth(11).setVisible(false);
    this.slash.on('animationcomplete', () => this.slash.setVisible(false));
  }

  get onGround() {
    return this.body.blocked.down || this.body.touching.down;
  }

  get attacking() { return this.attackTimer > 0; }

  /** Retângulo de dano da espada enquanto o golpe está ativo (ou null). */
  get swordRect() {
    if (!this.attacking) return null;
    const t = PLAYER.attackDuration - this.attackTimer;
    if (t < PLAYER.attackActiveFrom || t > PLAYER.attackActiveTo) return null;
    const w = 22;
    const h = 22;
    const x = this.facing > 0 ? this.body.right - 2 : this.body.left - w + 2;
    return new Phaser.Geom.Rectangle(x, this.body.top - 4, w, h);
  }

  update(dt, input) {
    if (this.dead) return;
    this.invuln = Math.max(0, this.invuln - dt);
    this.hurtLock = Math.max(0, this.hurtLock - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.attackTimer = Math.max(0, this.attackTimer - dt);
    this.setAlpha(this.invuln > 0 && !this.frozen ? (Math.floor(this.invuln * 14) % 2 ? 0.35 : 1) : 1);

    if (this.frozen) {
      this.body.setVelocityX(0);
      this.updateAnim();
      return;
    }

    const body = this.body;
    const ground = this.onGround;
    if (ground) { this.coyote = PHYS.coyoteTime; this.jumping = false; } else this.coyote -= dt;
    if (ground && !this.wasOnGround && this.lastAirVy > 220) this.scene.fx?.dust(this.x, body.bottom, 4);
    this.wasOnGround = ground;
    this.lastAirVy = body.velocity.y;

    // ----- horizontal
    let dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (this.hurtLock > 0) dir = 0;
    let vx = body.velocity.x;
    if (dir !== 0) {
      this.holdTime += dt;
      const target = this.holdTime > PHYS.runAfter ? PHYS.runSpeed : PHYS.walkSpeed;
      const turning = Math.sign(vx) !== 0 && Math.sign(vx) !== dir;
      const accel = (ground ? PHYS.accelGround : PHYS.accelAir) * (turning ? 1.6 : 1);
      vx = approach(vx, dir * target, accel * dt);
      if (!this.attacking || !ground) this.facing = dir;
      if (turning && ground) this.holdTime = Math.min(this.holdTime, PHYS.runAfter * 0.5);
    } else {
      this.holdTime = 0;
      if (this.hurtLock <= 0) vx = approach(vx, 0, (ground ? PHYS.decelGround : PHYS.decelAir) * dt);
    }
    // Atacar no chão desacelera um pouco (golpe com peso).
    if (this.attacking && ground) vx *= 0.9;
    body.setVelocityX(vx);
    this.setFlipX(this.facing < 0);

    // ----- pulo
    if (input.jumpPressed) this.jumpBuffer = PHYS.jumpBuffer; else this.jumpBuffer -= dt;
    if (this.jumpBuffer > 0 && this.coyote > 0 && this.hurtLock <= 0) {
      body.setVelocityY(-PHYS.jumpVelocity);
      this.jumpBuffer = 0;
      this.coyote = 0;
      this.jumping = true;
      audio.sfx('jump');
      this.scene.fx?.dust(this.x, body.bottom, 3);
    }
    if (this.jumping && !input.jump && body.velocity.y < -60) {
      body.setVelocityY(body.velocity.y * PHYS.jumpCut);
      this.jumping = false;
    }

    // ----- ataque
    if (input.attackPressed && this.attackCooldown <= 0 && this.hurtLock <= 0) this.startAttack();

    this.updateAnim();
    if (this.slash.visible) this.positionSlash();
  }

  startAttack() {
    this.attackTimer = PLAYER.attackDuration;
    this.attackCooldown = PLAYER.attackCooldown;
    this.swingId++;
    audio.sfx('attack');
    this.play('knight-attack', true);
    this.scene.time.delayedCall(60, () => {
      if (this.dead) return;
      this.slash.setVisible(true).setFlipX(this.facing < 0);
      this.positionSlash();
      this.slash.play('slash', true);
    });
  }

  positionSlash() {
    this.slash.setPosition(this.x + this.facing * 14, this.y + 1);
    this.slash.setFlipX(this.facing < 0);
  }

  updateAnim() {
    const key = this.anims.currentAnim?.key;
    if (this.hurtLock > 0) { if (key !== 'knight-hurt') this.play('knight-hurt'); return; }
    if (this.attacking) { if (key !== 'knight-attack') this.play('knight-attack'); return; }
    const vy = this.body.velocity.y;
    if (!this.onGround) {
      const k = vy < 0 ? 'knight-jump' : 'knight-fall';
      if (key !== k) this.play(k);
      return;
    }
    const speed = Math.abs(this.body.velocity.x);
    const k = speed > PHYS.walkSpeed + 15 ? 'knight-run' : speed > 12 ? 'knight-walk' : 'knight-idle';
    if (key !== k) this.play(k);
  }

  bounce(strong) {
    this.body.setVelocityY(-(strong ? PHYS.stompBounce * 1.3 : PHYS.stompBounce));
    this.jumping = strong;
    this.coyote = 0;
  }

  /** Recebe dano. Retorna true se o dano foi aplicado. */
  hurt(fromX) {
    if (this.dead || this.invuln > 0 || this.frozen) return false;
    const dir = this.x < fromX ? -1 : 1;
    this.invuln = PLAYER.invulnerable;
    this.hurtLock = PLAYER.hurtLock;
    this.attackTimer = 0;
    this.slash.setVisible(false);
    this.body.setVelocity(dir * 150, -200);
    this.jumping = false;
    audio.sfx('hurt');
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(90, () => this.clearTint());
    return true;
  }

  die() {
    if (this.dead) return;
    this.dead = true;
    this.slash.setVisible(false);
    this.attackTimer = 0;
    this.setAlpha(1);
    this.body.setVelocity(0, -160);
    this.body.setAccelerationX(0);
    this.play('knight-death');
    audio.sfx('death');
  }

  respawn(x, y) {
    this.dead = false;
    this.frozen = false;
    this.setPosition(x, y);
    this.body.reset(x, y);
    this.setVelocity(0, 0);
    this.invuln = PLAYER.invulnerable;
    this.hurtLock = 0;
    this.attackTimer = 0;
    this.holdTime = 0;
    this.facing = 1;
    this.setFlipX(false);
    this.clearTint();
    this.play('knight-idle');
  }

  preDestroy() {
    this.slash?.destroy();
    super.preDestroy?.();
  }
}

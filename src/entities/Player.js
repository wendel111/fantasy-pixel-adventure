// Cavaleiro controlado pelo jogador.
// Movimento com aceleração, corrida automática ao segurar a direção,
// coyote time, buffer de pulo, pulo variável, ataque com espada,
// defesa com escudo (resistência limitada), dano com recuo e
// invencibilidade temporária.
import { PHYS, PLAYER, SHIELD } from '../config/constants.js';
import { swordById } from '../config/equipment.js';
import { knightKey } from '../systems/TextureFactory.js';
import { audio } from '../systems/AudioSystem.js';

const approach = (v, target, delta) => (v < target ? Math.min(v + delta, target) : Math.max(v - delta, target));

export class Player extends Phaser.Physics.Arcade.Sprite {
  /**
   * opts: { sword: id da espada equipada, shieldPlus: melhoria do escudo }
   */
  constructor(scene, x, y, opts = {}) {
    super(scene, x, y, knightKey(opts.sword), 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(10);
    // Quadros de 32x32 com os pés na base. A hitbox (10x18) é independente do
    // tamanho visual (elmo, manto, espada); a origem mantém a mesma relação
    // entre x/y do sprite e a hitbox que existia antes (física inalterada).
    this.setOrigin(0.5, 20 / 32);
    this.body.setSize(10, 18);
    this.body.setOffset(11, 14);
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

    // Escudo
    this.shieldMax = SHIELD.max * (opts.shieldPlus ? 1.5 : 1);
    this.shieldRegen = SHIELD.regen * (opts.shieldPlus ? 1.4 : 1);
    this.stamina = this.shieldMax;
    this.shieldBroken = false;
    this.guarding = false;
    this.guardIdle = 0;      // tempo desde que soltou a defesa (para recuperar)
    this.blockGrace = 0;
    this.blockAnim = 0;

    // Efeito visual do corte
    this.slash = scene.add.sprite(x, y, 'slash', 0).setDepth(11).setVisible(false);
    this.slash.on('animationcomplete', () => this.slash.setVisible(false));
    this.setSword(opts.sword || 'iron');
    this.play(this.anim('idle'));
  }

  /** Troca a espada (visual + atributos). */
  setSword(id) {
    this.sword = swordById(id);
    this.ak = knightKey(this.sword.id);
    this.setTexture(this.ak, this.frame?.name ?? 0);
    this.slashAnim = `slash_${this.sword.id}`;
    this.slash.setTexture(this.slashAnim, 0);
    if (this.anims.currentAnim) {
      const suffix = this.anims.currentAnim.key.split('-').pop();
      this.play(this.anim(suffix));
    }
  }

  anim(name) { return `${this.ak}-${name}`; }

  get damage() { return this.sword.damage; }
  get shieldRatio() { return this.stamina / this.shieldMax; }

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
    this.blockGrace = Math.max(0, this.blockGrace - dt);
    this.blockAnim = Math.max(0, this.blockAnim - dt);
    this.setAlpha(this.invuln > 0 && !this.frozen ? (Math.floor(this.invuln * 14) % 2 ? 0.35 : 1) : 1);

    if (this.frozen) {
      this.guarding = false;
      this.body.setVelocityX(0);
      this.updateAnim();
      return;
    }
    this.updateShield(dt, input);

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
      let target = this.holdTime > PHYS.runAfter ? PHYS.runSpeed : PHYS.walkSpeed;
      if (this.guarding) { target = PHYS.walkSpeed * (ground ? SHIELD.moveFactor : 0.7); this.holdTime = 0; }
      const turning = Math.sign(vx) !== 0 && Math.sign(vx) !== dir;
      const accel = (ground ? PHYS.accelGround : PHYS.accelAir) * (turning ? 1.6 : 1);
      vx = approach(vx, dir * target, accel * dt);
      if (!this.attacking || !ground) this.facing = dir;
      if (turning && ground) this.holdTime = Math.min(this.holdTime, PHYS.runAfter * 0.5);
    } else {
      this.holdTime = 0;
      if (this.hurtLock <= 0 && this.blockAnim <= 0) vx = approach(vx, 0, (ground ? PHYS.decelGround : PHYS.decelAir) * dt);
      else if (this.blockAnim > 0) vx = approach(vx, 0, PHYS.decelGround * 0.4 * dt);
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
    if (input.attackPressed && this.attackCooldown <= 0 && this.hurtLock <= 0 && !this.guarding) this.startAttack();

    this.updateAnim();
    if (this.slash.visible) this.positionSlash();
  }

  // ------------------------------------------------------------------ escudo
  updateShield(dt, input) {
    const wants = !!input.shield && this.hurtLock <= 0 && !this.dead;
    const could = wants && !this.shieldBroken && this.attackTimer <= 0;
    if (could && !this.guarding) {
      this.guarding = true;
      audio.sfx('guard');
      this.play(this.anim('guard'), true);
    } else if (!could && this.guarding) {
      this.guarding = false;
    }
    if (this.guarding) {
      this.guardIdle = 0;
      this.stamina -= SHIELD.holdDrain * dt;
      if (this.stamina <= 0) this.breakShield();
    } else {
      this.guardIdle += dt;
      if (this.guardIdle >= SHIELD.regenDelay || this.shieldBroken) {
        this.stamina = Math.min(this.shieldMax, this.stamina + this.shieldRegen * dt);
      }
      if (this.shieldBroken && this.stamina >= SHIELD.brokenUntil * (this.shieldMax / SHIELD.max)) {
        this.shieldBroken = false;
        audio.sfx('shieldReady');
      }
    }
  }

  breakShield() {
    this.stamina = 0;
    this.guarding = false;
    this.shieldBroken = true;
    this.guardIdle = 0;
    audio.sfx('shieldBreak');
    this.scene.fx?.burst(this.x + this.facing * 8, this.y - 2, 0x94b0c2, 10);
    this.scene.fx?.popup(this.x, this.y - 22, 'ESCUDO QUEBRADO', 0xb13e53);
  }

  /**
   * Tenta bloquear um ataque vindo de fromX. Só funciona com a defesa ativa e
   * com o ataque vindo DA FRENTE do cavaleiro. kind: contact | shot | heavy.
   * Retorna true se o ataque foi bloqueado (sem dano).
   */
  tryBlock(fromX, kind = 'contact') {
    if (!this.guarding || this.dead) return false;
    const side = Math.sign(fromX - this.x);
    if (side !== 0 && side !== this.facing) return false; // pelas costas: não bloqueia
    if (this.blockGrace <= 0) {
      this.stamina -= SHIELD.blockCost[kind] ?? SHIELD.blockCost.contact;
      this.blockGrace = SHIELD.blockGrace;
      this.body.setVelocityX(-this.facing * SHIELD.knockback * (kind === 'heavy' ? 1.6 : 1));
      this.blockAnim = 0.18;
      this.play(this.anim('block'), true);
      audio.sfx('block');
      const sx = this.x + this.facing * 9;
      this.scene.fx?.sparkle(sx, this.y - 3, 0xffcd75, 6);
      this.scene.fx?.sparkle(sx, this.y - 3, 0xf4f4f4, 4);
      this.scene.events.emit('player-block', kind);
      if (this.stamina <= 0) this.breakShield();
    }
    return true;
  }

  // ------------------------------------------------------------------ ataque
  startAttack() {
    this.attackTimer = PLAYER.attackDuration;
    this.attackCooldown = PLAYER.attackCooldown;
    this.swingId++;
    audio.sfx(this.sword.id === 'iron' ? 'attack' : `attack_${this.sword.effect?.type || 'iron'}`);
    this.play(this.anim('attack'), true);
    this.scene.time.delayedCall(60, () => {
      if (this.dead) return;
      this.slash.setVisible(true).setFlipX(this.facing < 0);
      this.positionSlash();
      this.slash.play(this.slashAnim, true);
      this.scene.onPlayerSwing?.(this);
    });
  }

  positionSlash() {
    this.slash.setPosition(this.x + this.facing * 14, this.y + 1);
    this.slash.setFlipX(this.facing < 0);
  }

  updateAnim() {
    const key = this.anims.currentAnim?.key;
    const a = (n) => this.anim(n);
    if (this.hurtLock > 0) { if (key !== a('hurt')) this.play(a('hurt')); return; }
    if (this.attacking) { if (key !== a('attack')) this.play(a('attack')); return; }
    if (this.guarding) {
      if (key !== a('guard') && key !== a('block')) this.play(a('guard'));
      return;
    }
    const vy = this.body.velocity.y;
    if (!this.onGround) {
      const k = vy < 0 ? a('jump') : a('fall');
      if (key !== k) this.play(k);
      return;
    }
    const speed = Math.abs(this.body.velocity.x);
    const k = speed > PHYS.walkSpeed + 15 ? a('run') : speed > 12 ? a('walk') : a('idle');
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
    this.guarding = false;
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
    this.guarding = false;
    this.slash.setVisible(false);
    this.attackTimer = 0;
    this.setAlpha(1);
    this.body.setVelocity(0, -160);
    this.body.setAccelerationX(0);
    this.play(this.anim('death'));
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
    this.guarding = false;
    this.blockAnim = 0;
    this.stamina = Math.max(this.stamina, this.shieldMax * 0.6);
    this.shieldBroken = false;
    this.setFlipX(false);
    this.clearTint();
    this.play(this.anim('idle'));
  }

  preDestroy() {
    this.slash?.destroy();
    super.preDestroy?.();
  }
}

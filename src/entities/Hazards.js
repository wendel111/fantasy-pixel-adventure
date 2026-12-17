// Plataformas móveis e armadilhas.
import { TILE } from '../config/constants.js';
import { audio } from '../systems/AudioSystem.js';

/** Plataforma móvel (sólida por cima). Carrega o jogador ao se mover. */
export class MovingPlatform extends Phaser.Physics.Arcade.Image {
  constructor(scene, x, y, texture, { axis = 'x', distance = 5 * TILE, reverse = false, speed = 40 } = {}) {
    // x,y = canto superior esquerdo da célula
    super(scene, x + 24, y + 5, texture);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(6);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    // Somente a face de cima colide: dá para subir pulando por baixo.
    this.body.checkCollision.down = false;
    this.body.checkCollision.left = false;
    this.body.checkCollision.right = false;
    this.axis = axis;
    this.speed = speed;
    if (axis === 'x') {
      this.min = reverse ? this.x - distance : this.x;
      this.max = reverse ? this.x : this.x + distance;
      this.dir = reverse ? -1 : 1;
    } else {
      this.min = this.y - distance;
      this.max = this.y;
      this.dir = -1;
    }
    this.prevX = this.x;
    this.prevY = this.y;
  }

  update() {
    this.prevX = this.x;
    this.prevY = this.y;
    if (this.axis === 'x') {
      if (this.x >= this.max) this.dir = -1;
      else if (this.x <= this.min) this.dir = 1;
      this.body.setVelocity(this.dir * this.speed, 0);
    } else {
      if (this.y <= this.min) this.dir = 1;
      else if (this.y >= this.max) this.dir = -1;
      this.body.setVelocity(0, this.dir * this.speed);
    }
  }
}

/** Barra de fogo giratória presa a um bloco. */
export class FireBar {
  constructor(scene, cx, cy, { count = 4, spacing = 10, speed = 1.4, dir = 1 } = {}) {
    this.scene = scene;
    this.cx = cx;
    this.cy = cy;
    this.speed = speed * dir;
    this.angle = Math.random() * Math.PI * 2;
    this.balls = [];
    for (let i = 1; i <= count; i++) {
      const b = scene.add.sprite(cx, cy, 'fireball', 0).setDepth(7);
      b.play('fireball-burn');
      b.dist = i * spacing;
      this.balls.push(b);
    }
  }

  update(dt) {
    this.angle += this.speed * dt;
    for (const b of this.balls) {
      b.x = this.cx + Math.cos(this.angle) * b.dist;
      b.y = this.cy + Math.sin(this.angle) * b.dist;
    }
  }

  /** Verifica colisão (círculos) com um retângulo do corpo do jogador. */
  hits(rect) {
    for (const b of this.balls) {
      const nx = Phaser.Math.Clamp(b.x, rect.left, rect.right);
      const ny = Phaser.Math.Clamp(b.y, rect.top, rect.bottom);
      if ((b.x - nx) ** 2 + (b.y - ny) ** 2 < 16) return b;
    }
    return null;
  }

  destroy() { this.balls.forEach((b) => b.destroy()); }
}

/** Estalactite: treme quando o jogador passa embaixo e então cai. */
export class Stalactite extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y) {
    super(scene, x, y - TILE + 8, 'stalactite');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(7);
    this.body.setAllowGravity(false);
    this.body.setSize(6, 12).setOffset(2, 2);
    this.state = 'idle';
    this.timer = 0;
    this.homeX = this.x;
  }

  update(t, dt) {
    const p = this.scene.player;
    if (this.state === 'idle') {
      if (Math.abs(p.x - this.x) < 26 && p.y > this.y && p.y - this.y < 180) {
        this.state = 'shaking';
        this.timer = 0.65; // aviso mais longo (era 0.4 s)
        audio.sfx('shake');
      }
    } else if (this.state === 'shaking') {
      this.timer -= dt;
      this.x = this.homeX + (Math.floor(this.timer * 40) % 2 ? 1 : -1);
      if (this.timer <= 0) {
        this.x = this.homeX;
        this.state = 'falling';
        this.body.setAllowGravity(true);
      }
    } else if (this.state === 'falling') {
      if (this.body.blocked.down || this.y > this.scene.levelHeight + 32) this.shatter();
    }
  }

  get harmful() { return this.state === 'falling'; }

  shatter() {
    if (this.state === 'gone') return;
    this.state = 'gone';
    audio.sfx('crumble');
    this.scene.fx.burst(this.x, this.y + 6, 0x94b0c2, 8);
    this.destroy();
  }
}

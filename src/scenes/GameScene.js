// Cena de jogo: monta a fase a partir do ASCII e controla toda a partida.
import { TILE, PLAYER, SCORE, COLORS, GAME_HEIGHT } from '../config/constants.js';
import { LEVELS, THEMES } from '../config/levels.js';
import { parseLevel } from '../systems/LevelParser.js';
import { T } from '../art/world.js';
import { Player } from '../entities/Player.js';
import { ENEMY_TYPES, Slime } from '../entities/Enemies.js';
import { LichBoss, BOSS_NAME } from '../entities/Boss.js';
import { MovingPlatform, FireBar, Stalactite } from '../entities/Hazards.js';
import { Effects } from '../systems/Effects.js';
import { input } from '../controls/InputController.js';
import { touchControls } from '../controls/TouchControls.js';
import { audio } from '../systems/AudioSystem.js';
import { save } from '../systems/SaveSystem.js';
import { DIFFICULTY, ENEMY_COINS, BOSS_COINS } from '../config/equipment.js';

const rectsOverlap = (a, b) => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;

export class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  init(data) {
    this.levelIndex = Phaser.Math.Clamp(data?.level ?? 0, 0, LEVELS.length - 1);
    this.def = LEVELS[this.levelIndex];
    this.theme = THEMES[this.def.theme];
    // Recomeçar do último checkpoint (após "Tentar do checkpoint" no game over).
    this.startCheckpoint = Number.isInteger(data?.checkpoint) ? data.checkpoint : -1;
  }

  create() {
    const lvl = parseLevel(this.def);
    this.lvl = lvl;
    this.levelWidth = lvl.width;
    this.levelHeight = lvl.height;
    this.fx = new Effects(this);
    this.finished = false;
    this.gameOver = false;
    this.bossStarted = false;
    this.bossDefeated = false;
    this.difficulty = DIFFICULTY[this.levelIndex] || DIFFICULTY[DIFFICULTY.length - 1];
    const maxHp = PLAYER.maxHp + (save.hasUpgrade('heart_plus') ? 1 : 0);
    this.state = {
      levelIndex: this.levelIndex,
      levelName: this.def.name,
      score: 0,
      coins: 0,
      totalCoins: lvl.entities.filter((e) => e.type === 'C').length,
      lives: PLAYER.lives,
      hp: maxHp,
      maxHp,
      boss: null,
      wallet: save.wallet,               // moedas para gastar na loja
      shield: { ratio: 1, broken: false, guarding: false },
      nearShop: false,
    };
    save.setLastLevel(this.levelIndex + 1);

    this.cameras.main.setBackgroundColor(this.theme.bgColor);
    this.createBackground();
    this.createTilemap();
    this.physics.world.setBounds(0, -400, lvl.width, lvl.height + 800, true, true, false, false);

    this.enemies = this.add.group();
    this.shots = this.add.group();
    this.platforms = this.add.group();
    this.items = [];
    this.spikes = [];
    this.lavaRects = [];
    this.checkpoints = [];
    this.firebars = [];
    this.stalactites = [];
    this.bossMinions = [];
    this.playerShots = [];
    this.merchant = null;
    this.safeZone = null;
    this.spawnEntities();
    this.checkpoints.sort((a, b) => a.x - b.x);
    this.checkpointIndex = -1;

    const start = lvl.entities.find((e) => e.type === '@') || { x: 32, y: 13 * TILE };
    this.player = new Player(this, start.x, start.y - 12, { sword: save.equipped, shieldPlus: save.hasUpgrade('shield_plus') });
    this.checkpoint = { x: start.x, y: start.y - 12 };
    this.lastSafe = { x: start.x, y: start.y - 12 };
    if (this.startCheckpoint >= 0 && this.checkpoints[this.startCheckpoint]) {
      this.checkpoints.slice(0, this.startCheckpoint + 1).forEach((cp) => { cp.activated = true; cp.play('checkpoint-on'); });
      const cp = this.checkpoints[this.startCheckpoint];
      this.checkpointIndex = this.startCheckpoint;
      this.checkpoint = { x: cp.x, y: cp.y - 2 };
      this.lastSafe = { ...this.checkpoint };
      this.player.respawn(this.checkpoint.x, this.checkpoint.y);
    }

    // Colisões
    this.physics.add.collider(this.player, this.layer);
    this.physics.add.collider(this.player, this.platforms);
    this.physics.add.collider(this.enemies, this.layer);
    this.physics.add.collider(this.shots, this.layer, (shot) => this.explodeShot(shot));
    this.stalactiteGroup = this.add.group(this.stalactites);
    this.physics.add.collider(this.stalactiteGroup, this.layer);
    this.physics.add.overlap(this.player, this.enemies, (p, e) => this.onEnemyContact(e));

    this.setupCamera();

    // HUD e controles
    this.scene.stop('HUD');
    this.scene.launch('HUD');
    this.scene.bringToTop('HUD');
    touchControls.setGameplayActive(true);
    input.reset();

    this.events.on('pause', () => touchControls.setGameplayActive(false));
    this.events.on('resume', () => {
      touchControls.setGameplayActive(true);
      input.reset();
      audio.duck(false);
      this.applyEquipment();
    });
    // Moedas são gravadas em lotes (não a cada moeda) e em momentos seguros.
    this.time.addEvent({ delay: 5000, loop: true, callback: () => save.flush() });
    this.onHidden = () => { if (this.scene.isActive()) this.pauseGame(); };
    this.game.events.on('hidden', this.onHidden);
    this.game.events.on('blur', this.onHidden);
    this.events.once('shutdown', () => this.cleanup());

    audio.duck(false);
    audio.playMusic(this.theme.music);
    this.cameras.main.fadeIn(350, 0, 0, 0);
    this.time.delayedCall(250, () => this.scene.get('HUD')?.showBanner?.(`Fase ${this.def.id}`, this.def.name, this.def.intro));
    window.__game = this; // gancho para testes automatizados
  }

  cleanup() {
    save.flush();
    this.game.events.off('hidden', this.onHidden);
    this.game.events.off('blur', this.onHidden);
    this.firebars.forEach((f) => f.destroy());
    touchControls.setGameplayActive(false);
    if (window.__game === this) window.__game = null;
  }

  // ------------------------------------------------------------------ montagem
  createBackground() {
    const cam = this.cameras.main;
    this.bgLayers = this.theme.bg.map(([key, factor], i) => {
      const ts = this.add.tileSprite(0, 0, cam.width, GAME_HEIGHT, key).setOrigin(0, 0).setScrollFactor(0).setDepth(-10 + i);
      ts.factor = factor;
      return ts;
    });
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.onResize, this));
  }

  onResize(size) {
    const w = size.width;
    this.bgLayers.forEach((l) => l.setSize(w, GAME_HEIGHT));
    this.cameras.main.setSize(w, GAME_HEIGHT);
  }

  createTilemap() {
    const lvl = this.lvl;
    const map = this.make.tilemap({ data: lvl.tiles, tileWidth: TILE, tileHeight: TILE });
    const tileset = map.addTilesetImage(this.theme.tiles, this.theme.tiles, TILE, TILE, 0, 0);
    this.map = map;
    this.layer = map.createLayer(0, tileset, 0, 0).setDepth(5);
    const solid = [T.TOP, T.TOP_L, T.TOP_R, T.TOP_LR, T.IN_A, T.IN_B, T.IN_C, T.GATE, T.BLOCK];
    this.layer.setCollision(solid);
    // Plataformas atravessáveis: colidem só por cima.
    this.layer.forEachTile((tile) => {
      if (tile.index >= T.OW_L && tile.index <= T.OW_R) {
        tile.setCollision(false, false, true, false);
      }
    });
  }

  isSolidAt(x, y) {
    const tile = this.layer.getTileAtWorldXY(x, y, true);
    return !!(tile && tile.index >= 0 && tile.collides);
  }

  spawnEntities() {
    const th = this.theme;
    let decorN = 0;
    let firebarN = 0;
    for (const e of this.lvl.entities) {
      switch (e.type) {
        case 'C': this.addItem('coin', e.x, e.y - 8); break;
        case 'G': this.addItem('gem', e.x, e.y - 8); break;
        case 'H': this.addItem('heart', e.x, e.y - 8); break;
        case 'U': this.addItem('oneup', e.x, e.y - 8); break;
        case 'K': {
          const cp = this.add.sprite(e.x, e.y - 14, 'checkpoint', 0).setDepth(4);
          cp.play('checkpoint-off');
          cp.activated = false;
          this.checkpoints.push(cp);
          break;
        }
        case 'E': {
          this.portal = this.add.sprite(e.x, e.y - 16, 'portal', 0).setDepth(4);
          this.portal.play('portal-swirl');
          this.portalGlow = this.add.particles(e.x, e.y - 16, 'spark', {
            speed: { min: 5, max: 25 }, lifespan: 900, scale: { start: 0.8, end: 0 }, frequency: 140,
            tint: [0x73eff7, 0xc37ad6, 0xf4f4f4], emitZone: { type: 'random', source: new Phaser.Geom.Ellipse(0, 0, 22, 30) },
          }).setDepth(4);
          if (this.def.boss) { this.portal.setVisible(false); this.portalGlow.stop(); this.portal.hidden = true; }
          break;
        }
        case '^': {
          const s = this.add.image(e.x, e.y - 4, th.spikes).setDepth(4);
          this.spikes.push(new Phaser.Geom.Rectangle(e.x - 7, e.y - 6, 14, 6));
          s.setData('hazard', true);
          break;
        }
        case 'v': this.stalactites.push(new Stalactite(this, e.x, e.y)); break;
        case 'F':
          this.firebars.push(new FireBar(this, e.x, e.y - 8, { dir: firebarN++ % 2 ? -1 : 1 }));
          break;
        case 'M': case 'W': case 'V': {
          const p = new MovingPlatform(this, e.col * TILE, e.row * TILE, th.platform, {
            axis: e.type === 'V' ? 'y' : 'x', reverse: e.type === 'W', distance: e.type === 'V' ? 4 * TILE : 5 * TILE,
          });
          this.platforms.add(p);
          break;
        }
        case 'B':
          this.boss = new LichBoss(this, e.x, e.y - 40, this.lvl.arena);
          break;
        case 'S': this.spawnMerchant(e.x + 8, e.y); break;
        case 'd': {
          const [key, oy] = th.decor[(e.col * 7 + e.row * 3 + decorN++) % th.decor.length];
          const img = this.add.sprite(e.x, e.y + oy, key, 0).setOrigin(0.5, 1).setDepth(2);
          if (key === 'dec_torch') img.play('torch-burn');
          break;
        }
        case 'T': {
          const [key, oy] = th.big;
          this.add.image(e.x, e.y + oy, key).setOrigin(0.5, 1).setDepth(1).setAlpha(this.def.theme === 'cave' ? 0.8 : 1);
          break;
        }
        default:
          if (ENEMY_TYPES[e.type]) this.spawnEnemy(e.type, e.x, e.y);
      }
    }
    // Lava (faixas animadas)
    for (const run of this.lvl.lava) {
      const x = run.col * TILE;
      const y = run.row * TILE;
      const w = run.width * TILE;
      const ts = this.add.tileSprite(x, y, w, TILE, run.surface ? 'lava' : 'lava_deep').setOrigin(0, 0).setDepth(6);
      if (run.surface) {
        ts.flow = true;
        this.lavaRects.push(new Phaser.Geom.Rectangle(x, y + 6, w, TILE * 4));
        if (!this.lavaSprites) this.lavaSprites = [];
        this.lavaSprites.push(ts);
      }
    }
  }

  /** Barraca do mercador + área segura ao redor (inimigos não entram). */
  spawnMerchant(x, footY) {
    const stall = this.add.image(x, footY, 'stall').setOrigin(0.5, 1).setDepth(3);
    // O mercador fica de pé ao lado da barraca, voltado para o jogador.
    const npc = this.add.sprite(x + 40, footY, 'merchant', 0).setOrigin(0.5, 1).setDepth(4).setFlipX(true);
    npc.play('merchant-idle');
    const bubble = this.add.sprite(x + 40, footY - 32, 'talk', 0).setDepth(14).setVisible(false);
    bubble.play('talk-bob');
    // Centro da área de interação: entre a barraca e o mercador.
    this.merchant = { x: x + 16, y: footY, stall, npc, bubble };
    this.safeZone = { left: -64, right: x + 80 };
  }

  inSafeZone(x) {
    return !!this.safeZone && x >= this.safeZone.left && x <= this.safeZone.right;
  }

  nearMerchant() {
    const m = this.merchant;
    if (!m) return false;
    const p = this.player;
    // Da frente da barraca até logo depois do mercador.
    return p.x > m.stall.x - 62 && p.x < m.npc.x + 26 && Math.abs(p.body.bottom - m.y) < 24;
  }

  /** Abre a loja (pausa a fase com segurança: física, inimigos e controles). */
  openShop() {
    if (!this.merchant || this.finished || this.gameOver || this.player.dead || !this.scene.isActive()) return;
    if (!this.nearMerchant()) return;
    save.flush();
    audio.sfx('confirm');
    audio.duck(true);
    this.player.body.setVelocity(0, 0);
    this.scene.pause();
    this.scene.launch('Shop', { level: this.levelIndex });
    this.scene.bringToTop('Shop');
  }

  /** Reaplica espada e melhorias (após a loja). */
  applyEquipment() {
    const p = this.player;
    if (!p) return;
    if (p.sword.id !== save.equipped) p.setSword(save.equipped);
    const maxHp = PLAYER.maxHp + (save.hasUpgrade('heart_plus') ? 1 : 0);
    if (maxHp > this.state.maxHp) { this.state.hp += maxHp - this.state.maxHp; this.state.maxHp = maxHp; }
    if (save.hasUpgrade('shield_plus') && p.shieldMax < 150) {
      p.shieldMax = 150;
      p.shieldRegen = 42;
      p.stamina = p.shieldMax;
    }
    this.state.wallet = save.wallet;
  }

  spawnEnemy(type, x, y, opts = {}) {
    const Cls = ENEMY_TYPES[type];
    if (!Cls) return null;
    const e = Cls === Slime ? new Slime(this, x, y, this.theme.slime) : new Cls(this, x, y);
    this.enemies.add(e);
    if (opts.awake && e.wake) {
      e.wake();
      e.setAlpha(0);
      this.tweens.add({ targets: e, alpha: 1, duration: 300 });
      this.fx.burst(x, y, 0xc37ad6, 8);
      this.bossMinions.push(e);
    }
    return e;
  }

  addItem(kind, x, y) {
    const s = this.add.sprite(x, y, kind, 0).setDepth(7);
    if (kind === 'coin') s.play('coin-spin');
    if (kind === 'gem') s.play('gem-shine');
    if (kind !== 'coin') this.tweens.add({ targets: s, y: y - 3, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    s.kind = kind;
    this.items.push(s);
    return s;
  }

  setupCamera() {
    const cam = this.cameras.main;
    const touchUI = touchControls.enabled;
    // Em telas touch, mostra área extra abaixo do chão e sobe o jogador na tela
    // para os botões não cobrirem a ação.
    const camH = touchUI ? this.levelHeight : this.lvl.baseHeight;
    cam.setBounds(0, 0, this.levelWidth, camH);
    cam.startFollow(this.player, true, 0.12, 0.1);
    cam.setFollowOffset(0, touchUI ? -26 : 0);
    cam.setDeadzone(16, 28);
    cam.setRoundPixels(true);
    this.lookAhead = 0;
    this.camOffsetY = touchUI ? -26 : 0;
  }

  // ------------------------------------------------------------------ laço principal
  update(time, deltaMs) {
    const dt = Math.min(deltaMs / 1000, 1 / 20);
    const inp = input.poll();
    if (inp.pausePressed && !this.finished && !this.gameOver) { this.pauseGame(); return; }

    const p = this.player;
    p.update(dt, inp);

    // Antecipação da câmera na direção em que o jogador olha
    const targetLook = this.finished ? 0 : -p.facing * 28;
    this.lookAhead += (targetLook - this.lookAhead) * Math.min(1, dt * 2.5);
    this.cameras.main.setFollowOffset(this.lookAhead, this.camOffsetY);

    // Parallax
    const sx = this.cameras.main.scrollX;
    const sy = this.cameras.main.scrollY;
    for (const l of this.bgLayers) { l.tilePositionX = sx * l.factor; l.tilePositionY = sy * l.factor * 0.3; }
    if (this.lavaSprites) for (const l of this.lavaSprites) l.tilePositionX += dt * 8;

    this.platforms.getChildren().forEach((pl) => pl.update());
    this.enemies.getChildren().forEach((e) => {
      e.tickStatus?.(dt);
      if (e.active) e.update(time, dt * (e.timeFactor ?? 1));
    });
    this.stalactites = this.stalactites.filter((s) => s.active);
    this.stalactites.forEach((s) => s.update(time, dt));
    this.firebars.forEach((f) => f.update(dt));
    if (this.boss) this.boss.update(time, dt);
    this.updateShots(dt);
    this.updateShieldUI();
    this.updateMerchant(inp);

    if (p.dead || this.finished) { this.updatePlayerShots(dt); return; }

    const body = p.body;
    const pr = new Phaser.Geom.Rectangle(body.left + 1, body.top + 2, body.width - 2, body.height - 2);

    this.checkSword(p);
    this.updatePlayerShots(dt); // depois da espada: o golpe tem prioridade sobre a onda de luz
    this.checkItems(pr);
    this.checkHazards(pr);
    this.checkCheckpoints(pr);
    this.checkBoss(pr);
    this.checkPortal(pr);

    // Posição segura para voltar após cair num buraco
    if (body.blocked.down && this.isSolidAt(body.left + 1, body.bottom + 2) && this.isSolidAt(body.right - 1, body.bottom + 2)) {
      this.lastSafe.x = p.x;
      this.lastSafe.y = p.y;
    }
    if (p.y > this.levelHeight + 24) this.hazardRespawn('pit');
  }

  // ------------------------------------------------------------------ combate
  checkSword(p) {
    const rect = p.swordRect;
    if (!rect) return;
    for (const e of this.enemies.getChildren()) {
      if (!e.alive || e.lastSwing === p.swingId) continue;
      if (rectsOverlap(rect, e.body)) {
        e.lastSwing = p.swingId;
        this.playerShots.forEach((w) => { if (w.swingId === p.swingId) w.hitIds.add(e); });
        e.hit(p.damage, p.x);
        this.fx.sparkle(e.x, e.y, p.sword.slash, 4);
        if (e.alive) this.applySwordEffect(e);
        this.hitStop(40);
      }
    }
    for (const s of this.shots.getChildren()) {
      if (!s.destructible || s.dying) continue;
      if (rectsOverlap(rect, s.body)) {
        this.addScore(SCORE.projectile, s.x, s.y);
        this.explodeShot(s);
      }
    }
    if (this.boss && this.boss.body.enable && this.boss.lastSwing !== p.swingId && rectsOverlap(rect, this.boss.body)) {
      this.boss.lastSwing = p.swingId;
      this.playerShots.forEach((w) => { if (w.swingId === p.swingId) w.hitIds.add(this.boss); });
      const fx = p.sword.effect;
      const burnProc = fx?.type === 'burn' && this.boss.vulnerable && Math.random() < fx.chance;
      const res = this.boss.takeHit(p.x, p.damage + (burnProc ? fx.tickDamage : 0));
      if (res === 'hit') {
        if (burnProc) this.effectPopup(this.boss.x, this.boss.y - 30, 'QUEIMANDO!', COLORS.orange, 'burn');
        this.applySwordEffect(this.boss, true);
      }
      if (res === 'blocked') {
        this.fx.sparkle(rect.centerX, rect.centerY, COLORS.aqua, 6);
        p.body.setVelocityX(-p.facing * 120);
      } else if (res === 'hit' || res === 'killed') {
        this.hitStop(60);
      }
      this.state.boss = { name: BOSS_NAME, hp: Math.max(0, this.boss.hp), max: this.boss.maxHp };
    }
  }

  // ------------------------------------------------------------------ poderes das espadas
  effectPopup(x, y, text, color, sound) {
    this.fx.popup(x, y, text, color);
    if (sound) audio.sfx(sound);
  }

  /** Rola a chance do efeito da espada equipada e aplica no alvo. */
  applySwordEffect(target, isBoss = false) {
    const fx = this.player.sword.effect;
    if (!fx || fx.type === 'legend') return;
    if (Math.random() >= fx.chance) return;
    if (fx.type === 'burn' && !isBoss) {
      target.applyBurn(fx);
      this.effectPopup(target.x, target.y - 14, 'QUEIMANDO!', COLORS.orange, 'burn');
      this.fx.burst(target.x, target.y, 0xef7d57, 6);
    } else if (fx.type === 'slow') {
      target.applySlow(fx);
      this.effectPopup(target.x, target.y - (isBoss ? 30 : 14), 'CONGELADO!', COLORS.aqua, 'freeze');
      this.fx.burst(target.x, target.y, 0xbff6ff, 6);
    } else if (fx.type === 'shock') {
      if (isBoss) {
        if (target.applyShock(fx)) this.effectPopup(target.x, target.y - 30, 'CHOQUE!', 0xfff27a, 'zap');
        return;
      }
      target.applyShock(fx);
      this.effectPopup(target.x, target.y - 14, 'CHOQUE!', 0xfff27a, 'zap');
      // O raio salta para o inimigo vivo mais próximo.
      let best = null;
      let bestD = fx.chainRange;
      for (const e of this.enemies.getChildren()) {
        if (e === target || !e.alive) continue;
        const d = Phaser.Math.Distance.Between(target.x, target.y, e.x, e.y);
        if (d < bestD) { bestD = d; best = e; }
      }
      if (best) {
        this.lightning(target.x, target.y - 4, best.x, best.y - 4);
        best.hit(fx.chainDamage, target.x);
        if (best.alive) best.applyShock({ stun: fx.stun * 0.6 });
      }
    }
  }

  /** Raio em zigue-zague entre dois pontos (some rapidamente). */
  lightning(x0, y0, x1, y1) {
    const g = this.add.graphics().setDepth(21);
    const pts = [[x0, y0]];
    const n = 5;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      pts.push([x0 + (x1 - x0) * t + Phaser.Math.Between(-4, 4), y0 + (y1 - y0) * t + Phaser.Math.Between(-6, 6)]);
    }
    pts.push([x1, y1]);
    g.lineStyle(3, 0xffcd75, 0.6);
    g.strokePoints(pts.map(([x, y]) => ({ x, y })));
    g.lineStyle(1, 0xffffff, 1);
    g.strokePoints(pts.map(([x, y]) => ({ x, y })));
    this.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
  }

  /** Chamado pelo Player no início do golpe: a Espada Lendária solta uma onda de luz. */
  onPlayerSwing(p) {
    const fx = p.sword.effect;
    if (fx?.type !== 'legend') return;
    const w = this.physics.add.sprite(p.x + p.facing * 12, p.y, 'lightwave', 0).setDepth(11);
    w.body.setAllowGravity(false);
    w.body.setSize(8, 16);
    w.setFlipX(p.facing < 0);
    w.play('lightwave-fly');
    const speed = 240;
    w.body.setVelocityX(p.facing * speed);
    w.life = fx.waveRange / speed;
    // A onda ignora quem a própria espada já atingiu neste golpe.
    w.swingId = p.swingId;
    w.hitIds = new Set(this.enemies.getChildren().filter((e) => e.lastSwing === p.swingId));
    if (this.boss && this.boss.lastSwing === p.swingId) w.hitIds.add(this.boss);
    w.damage = fx.waveDamage;
    this.playerShots.push(w);
    audio.sfx('wave');
  }

  updatePlayerShots(dt) {
    for (const w of this.playerShots) {
      if (!w.active) continue;
      w.life -= dt;
      w.setAlpha(Math.min(1, w.life * 6));
      if (w.life <= 0 || this.isSolidAt(w.x + Math.sign(w.body.velocity.x) * 4, w.y)) { w.destroy(); continue; }
      if (Math.random() < dt * 20) this.fx.sparkle(w.x, w.y + Phaser.Math.Between(-6, 6), 0xffcd75, 1);
      for (const e of this.enemies.getChildren()) {
        if (!e.alive || w.hitIds.has(e)) continue;
        if (rectsOverlap(w.body, e.body)) {
          w.hitIds.add(e);
          e.hit(w.damage, w.x);
          this.fx.sparkle(e.x, e.y, 0xffcd75, 5);
        }
      }
      for (const s of this.shots.getChildren()) {
        if (s.destructible && !s.dying && rectsOverlap(w.body, s.body)) { this.addScore(SCORE.projectile, s.x, s.y); this.explodeShot(s); }
      }
      const b = this.boss;
      if (b && b.body.enable && !w.hitIds.has(b) && rectsOverlap(w.body, b.body)) {
        w.hitIds.add(b);
        const res = b.takeHit(w.x, w.damage);
        if (res === 'blocked') this.fx.sparkle(w.x, w.y, COLORS.aqua, 5);
        this.state.boss = b.hp > 0 ? { name: BOSS_NAME, hp: Math.max(0, b.hp), max: b.maxHp } : null;
      }
    }
    this.playerShots = this.playerShots.filter((w) => w.active);
  }

  // ------------------------------------------------------------------ escudo e mercador (UI)
  updateShieldUI() {
    const p = this.player;
    const sh = this.state.shield;
    sh.ratio = p.shieldRatio;
    sh.broken = p.shieldBroken;
    sh.guarding = p.guarding;
    touchControls.setShieldMeter(sh.ratio, sh.broken);
  }

  updateMerchant(inp) {
    const m = this.merchant;
    if (!m) return;
    const near = !this.player.dead && !this.finished && this.nearMerchant();
    this.state.nearShop = near;
    m.bubble.setVisible(near);
    if (near && inp.interactPressed) this.openShop();
  }

  /** Inimigo derrotado: moedas vão direto para a carteira. */
  onEnemyKilled(e) {
    const n = ENEMY_COINS[e.kind] || 1;
    save.addCoins(n);
    this.state.wallet = save.wallet;
    this.time.delayedCall(120, () => {
      if (!this.sys.isActive()) return;
      this.fx.popup(e.x, e.y - 20, `+${n} moeda${n > 1 ? 's' : ''}`, COLORS.gold);
      this.fx.sparkle(e.x, e.y - 8, COLORS.gold, 5);
      audio.sfx('coin');
    });
  }

  /** Pequena pausa no impacto para dar peso aos golpes. */
  hitStop(ms) {
    if (this.hitStopping) return;
    this.hitStopping = true;
    this.physics.world.pause();
    setTimeout(() => {
      this.hitStopping = false;
      if (this.sys.isActive()) this.physics.world.resume();
    }, ms);
  }

  onEnemyContact(e) {
    const p = this.player;
    if (!e.alive || p.dead || this.finished) return;
    const pb = p.body;
    const eb = e.body;
    const falling = pb.velocity.y > 20;
    if (falling && pb.bottom <= eb.top + 8 && e.stompable) {
      e.hit(e.kind === 'bat' || e.kind === 'slime' ? 99 : 1, p.x, { stomp: true });
      p.bounce(input.state.jump);
      this.fx.dust(p.x, pb.bottom, 4);
      return;
    }
    if (e.stun > 0.2) return; // inimigo atordoado pelo golpe não causa dano
    if (this.inSafeZone(p.x)) return; // área do mercador é segura
    if (p.tryBlock(e.x, 'contact')) {
      // Bloqueio: o inimigo é empurrado e fica atordoado por um instante.
      const dir = Math.sign(e.x - p.x) || p.facing;
      e.stun = Math.max(e.stun, 0.45);
      if (e.body.allowGravity) e.body.setVelocity(dir * 130 * (1 - (e.knockResist || 0) * 0.5), -60);
      else e.body.setVelocity(dir * 150, -30);
      if (e.state === 'charge' || e.state === 'lunge') e.timer = 0;
      return;
    }
    this.damagePlayer(e.x);
  }

  spawnShot(kind, x, y, vx, vy, opts = {}) {
    const s = this.physics.add.sprite(x, y, kind, 0).setDepth(9);
    this.shots.add(s);
    s.kind = kind;
    s.fromX = opts.fromX ?? x;
    s.life = kind === 'shockwave' ? 4 : 5;
    s.body.setAllowGravity(!!opts.gravity);
    s.body.setVelocity(vx, vy);
    s.destructible = kind !== 'shockwave';
    if (kind === 'bone') { s.body.setSize(6, 6); s.setAngularVelocity(vx > 0 ? 540 : -540); }
    if (kind === 'fireball' || kind === 'bolt') { s.play(`${kind}-burn`); s.body.setCircle(3, 2, 2); }
    if (kind === 'shockwave') {
      s.play('shockwave-move');
      s.body.setSize(12, 11).setOffset(2, 5);
      s.y = this.lvl.arena ? this.lvl.arena.floorY - 9 : y;
      s.setFlipX(vx < 0);
    }
    return s;
  }

  updateShots(dt) {
    const p = this.player;
    for (const s of this.shots.getChildren().slice()) {
      if (s.dying) continue;
      s.life -= dt;
      if (s.life <= 0 || s.x < -32 || s.x > this.levelWidth + 32 || s.y > this.levelHeight + 32) { s.destroy(); continue; }
      if (s.kind === 'shockwave') {
        const a = this.lvl.arena;
        if (a && (s.x < a.left + 6 || s.x > a.right - 6)) { this.explodeShot(s); continue; }
      }
      if (this.inSafeZone(s.x)) { this.explodeShot(s); continue; }
      if (!p.dead && !this.finished && rectsOverlap(s.body, p.body)) {
        // Lado de onde o projétil veio (contra a direção do movimento).
        const vx = s.body.velocity.x;
        const from = Math.abs(vx) > 5 ? p.x - Math.sign(vx) * 10 : s.fromX;
        if (p.tryBlock(from, s.kind === 'shockwave' ? 'heavy' : 'shot')) {
          this.fx.sparkle(s.x, s.y, COLORS.gold, 6);
          this.explodeShot(s);
          continue;
        }
        if (this.damagePlayer(s.x) && s.kind !== 'shockwave') this.explodeShot(s);
      }
    }
  }

  explodeShot(s) {
    if (!s.active || s.dying) return;
    s.dying = true;
    const color = s.kind === 'bone' ? 0xf4f4f4 : s.kind === 'fireball' ? 0xef7d57 : s.kind === 'shockwave' ? 0x94b0c2 : 0xc37ad6;
    this.fx.burst(s.x, s.y, color, 5);
    s.destroy();
  }

  // ------------------------------------------------------------------ coleta e perigos
  checkItems(pr) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (Math.abs(it.x - pr.centerX) > 16 || Math.abs(it.y - pr.centerY) > 20) continue;
      if (!rectsOverlap(pr, it.getBounds())) continue;
      this.items.splice(i, 1);
      this.collect(it);
    }
  }

  collect(it) {
    const st = this.state;
    switch (it.kind) {
      case 'coin':
        st.coins++;
        save.addCoins(1);
        st.wallet = save.wallet;
        this.addScore(SCORE.coin, it.x, it.y, false);
        audio.sfx('coin');
        this.fx.sparkle(it.x, it.y, COLORS.gold, 4);
        break;
      case 'gem':
        this.addScore(SCORE.gem, it.x, it.y);
        audio.sfx('powerup');
        this.fx.sparkle(it.x, it.y, COLORS.aqua, 10);
        break;
      case 'heart':
        if (st.hp < st.maxHp) { st.hp++; this.fx.popup(it.x, it.y - 8, '+1 ♥', COLORS.red); } else this.addScore(SCORE.heartWhenFull, it.x, it.y);
        audio.sfx('heart');
        this.fx.sparkle(it.x, it.y, COLORS.red, 8);
        break;
      case 'oneup':
        st.lives++;
        this.addScore(SCORE.extraLife, it.x, it.y);
        this.fx.popup(it.x, it.y - 16, '+1 VIDA', COLORS.lime);
        audio.sfx('oneup');
        break;
      default: break;
    }
    this.tweens.killTweensOf(it);
    this.tweens.add({ targets: it, y: it.y - 12, alpha: 0, duration: 220, onComplete: () => it.destroy() });
  }

  checkHazards(pr) {
    for (const r of this.spikes) {
      if (rectsOverlap(pr, r)) { this.damagePlayer(r.centerX, true); break; }
    }
    for (const r of this.lavaRects) {
      if (rectsOverlap(pr, r)) { this.hazardRespawn('lava'); return; }
    }
    for (const f of this.firebars) {
      if (Math.abs(f.cx - pr.centerX) > 80) continue;
      const b = f.hits(pr);
      if (b) { this.damagePlayer(b.x); break; }
    }
    for (const s of this.stalactites) {
      if (s.harmful && rectsOverlap(pr, s.body)) { this.damagePlayer(s.x); s.shatter(); break; }
    }
  }

  checkCheckpoints(pr) {
    for (const cp of this.checkpoints) {
      if (cp.activated) continue;
      if (Math.abs(cp.x - pr.centerX) < 10 && Math.abs(cp.y - pr.centerY) < 24) {
        cp.activated = true;
        this.checkpointIndex = Math.max(this.checkpointIndex, this.checkpoints.indexOf(cp));
        save.flush();
        cp.play('checkpoint-on');
        this.checkpoint = { x: cp.x, y: cp.y - 2 };
        this.lastSafe = { ...this.checkpoint };
        this.state.hp = this.state.maxHp;
        audio.sfx('checkpoint');
        this.fx.sparkle(cp.x + 4, cp.y - 8, COLORS.gold, 10);
        this.fx.popup(cp.x, cp.y - 24, 'CHECKPOINT!', COLORS.gold);
      }
    }
  }

  checkPortal(pr) {
    if (!this.portal || this.portal.hidden) return;
    if (Math.abs(this.portal.x - pr.centerX) < 10 && Math.abs(this.portal.y - pr.centerY) < 16) this.completeLevel();
  }

  checkBoss(pr) {
    const b = this.boss;
    if (!b) return;
    if (!this.bossStarted && !this.bossDefeated && this.lvl.triggerX !== null && pr.left > this.lvl.triggerX) this.startBoss();
    if (b.body.enable && b.harmful && rectsOverlap(pr, b.body)) {
      if (this.player.tryBlock(b.x, 'heavy')) return;
      this.damagePlayer(b.x);
    }
  }

  // ------------------------------------------------------------------ chefe
  startBoss() {
    this.bossStarted = true;
    for (const g of this.lvl.gates) this.layer.putTileAt(T.GATE, g.col, g.row);
    this.fx.dust(this.lvl.gates[0]?.col * TILE + 8 || 0, this.lvl.arena.floorY, 6);
    audio.sfx('slam');
    audio.playMusic('boss');
    this.boss.start();
    this.state.boss = { name: BOSS_NAME, hp: this.boss.maxHp, max: this.boss.maxHp };
    this.scene.get('HUD')?.showBanner?.('Chefe', BOSS_NAME, 'Ataque quando o escudo cair!');
  }

  resetBoss() {
    this.bossStarted = false;
    this.boss.reset();
    for (const g of this.lvl.gates) this.layer.removeTileAt(g.col, g.row);
    this.bossMinions.forEach((m) => { if (m.active) m.destroy(); });
    this.bossMinions = [];
    this.state.boss = null;
    audio.playMusic(this.theme.music);
  }

  onBossDefeated(x, y) {
    this.bossDefeated = true;
    this.bossStarted = false;
    this.state.boss = null;
    this.addScore(SCORE.boss, x, y);
    save.addCoins(BOSS_COINS);
    save.flush();
    this.state.wallet = save.wallet;
    this.fx.popup(x, y - 40, `+${BOSS_COINS} moedas`, COLORS.gold);
    this.bossMinions.forEach((m) => { if (m.active && m.alive) m.die(false); });
    this.shots.getChildren().slice().forEach((s) => this.explodeShot(s));
    audio.stopMusic();
    audio.sfx('victory');
    // Recompensa: chuva de moedas
    for (let i = 0; i < 6; i++) {
      this.time.delayedCall(i * 120, () => this.addItem('coin', x + (i - 2.5) * 14, this.lvl.arena.floorY - 12));
    }
    this.state.totalCoins += 6;
    this.time.delayedCall(1200, () => {
      if (!this.portal) return;
      this.portal.hidden = false;
      this.portal.setVisible(true).setScale(0);
      this.portalGlow.start();
      audio.sfx('portal');
      this.tweens.add({ targets: this.portal, scale: 1, duration: 600, ease: 'Back.easeOut' });
      this.scene.get('HUD')?.showBanner?.('Vitória!', 'O Rei Lich caiu', 'Entre no portal');
      audio.playMusic('ending');
    });
  }

  // ------------------------------------------------------------------ dano, morte, respawn
  damagePlayer(fromX, spikes = false) {
    const p = this.player;
    if (p.dead || this.finished) return false;
    if (!p.hurt(fromX)) return false;
    if (spikes) p.body.setVelocityY(-260);
    this.state.hp--;
    this.cameras.main.shake(150, 0.006);
    if (this.state.hp <= 0) this.killPlayer();
    return true;
  }

  killPlayer() {
    const p = this.player;
    if (p.dead) return;
    this.state.hp = 0;
    p.die();
    this.time.delayedCall(1400, () => this.loseLife());
  }

  hazardRespawn(kind) {
    const p = this.player;
    if (p.dead || this.finished || this.respawning) return;
    this.respawning = true;
    audio.sfx('hurt');
    if (kind === 'lava') { this.fx.burst(p.x, p.y, 0xef7d57, 14); this.cameras.main.shake(200, 0.01); }
    this.state.hp--;
    p.setVisible(false);
    p.body.enable = false;
    p.dead = true;
    this.time.delayedCall(550, () => {
      this.respawning = false;
      p.setVisible(true);
      p.body.enable = true;
      if (this.state.hp <= 0) { this.loseLife(); return; }
      p.respawn(this.lastSafe.x, this.lastSafe.y - 4);
      this.cameras.main.flash(200, 255, 255, 255);
    });
  }

  loseLife() {
    const st = this.state;
    st.lives--;
    if (st.lives <= 0) { this.triggerGameOver(); return; }
    st.hp = st.maxHp;
    if (this.bossStarted) this.resetBoss();
    this.shots.getChildren().slice().forEach((s) => s.destroy());
    const p = this.player;
    p.setVisible(true);
    p.body.enable = true;
    p.respawn(this.checkpoint.x, this.checkpoint.y);
    this.lastSafe = { ...this.checkpoint };
    this.cameras.main.flash(250, 0, 0, 0);
    this.scene.get('HUD')?.showBanner?.('', `Vidas: ${st.lives}`, '');
  }

  triggerGameOver() {
    this.gameOver = true;
    save.flush();
    audio.stopMusic();
    audio.sfx('gameover');
    this.cameras.main.fadeOut(600, 0, 0, 0);
    this.time.delayedCall(700, () => {
      this.scene.pause();
      this.scene.sleep('HUD');
      this.scene.launch('GameOver', { level: this.levelIndex, score: this.state.score, checkpoint: this.checkpointIndex });
    });
  }

  // ------------------------------------------------------------------ fim de fase
  completeLevel() {
    if (this.finished) return;
    this.finished = true;
    const p = this.player;
    p.frozen = true;
    p.body.setVelocity(0, 0);
    p.body.setAllowGravity(false);
    audio.stopMusic();
    audio.sfx('portal');
    this.tweens.add({ targets: p, x: this.portal.x, y: this.portal.y, scale: 0, angle: 360, alpha: 0, duration: 700, ease: 'Cubic.easeIn' });
    this.time.delayedCall(650, () => audio.sfx('victory'));

    const st = this.state;
    const lifeBonus = st.lives * SCORE.lifeBonus;
    const allCoins = st.coins >= st.totalCoins ? SCORE.allCoinsBonus : 0;
    const base = st.score;
    st.score += lifeBonus + allCoins;
    save.flush();
    const prev = save.levelStats(this.levelIndex + 1);
    const { newRecord } = save.recordLevelResult(this.levelIndex + 1, { score: st.score, coins: st.coins, totalCoins: st.totalCoins });

    this.time.delayedCall(1700, () => {
      this.scene.pause();
      this.scene.sleep('HUD');
      this.scene.launch('LevelComplete', {
        level: this.levelIndex,
        base, lifeBonus, allCoins, score: st.score, coins: st.coins, totalCoins: st.totalCoins,
        newRecord: newRecord && prev.best > 0, firstClear: !prev.completed,
      });
    });
  }

  addScore(n, x, y, popup = true) {
    this.state.score += n;
    if (popup && x !== undefined) this.fx.popup(x, y, `+${n}`, n >= 500 ? COLORS.gold : COLORS.white);
  }

  // ------------------------------------------------------------------ pausa
  pauseGame() {
    if (this.finished || this.gameOver || !this.scene.isActive()) return;
    save.flush();
    audio.sfx('pause');
    audio.duck(true);
    this.scene.pause();
    this.scene.launch('Pause', { level: this.levelIndex });
    this.scene.bringToTop('Pause');
  }
}

// Configurações globais do jogo. Ajuste aqui para balancear física e pontuação.

export const GAME_HEIGHT = 240;      // altura lógica fixa (pixels de jogo)
export const MIN_WIDTH = 320;        // largura lógica mínima (telas 4:3)
export const MAX_WIDTH = 560;        // largura lógica máxima (celulares 21:9)
export const TILE = 16;

export const SAVE_KEY = 'fantasy-pixel-adventure:save:v1';
export const VERSION = '1.0.0';

// Paleta base (Sweetie 16 + tons extras) usada por cenas e efeitos.
export const COLORS = {
  ink: 0x1a1c2c, plum: 0x5d275d, red: 0xb13e53, orange: 0xef7d57,
  gold: 0xffcd75, lime: 0xa7f070, green: 0x38b764, teal: 0x257179,
  navy: 0x29366f, blue: 0x3b5dc9, sky: 0x41a6f6, aqua: 0x73eff7,
  white: 0xf4f4f4, steel: 0x94b0c2, slate: 0x566c86, shadow: 0x333c57,
};

// Física do jogador (pixels / segundo).
export const PHYS = {
  gravity: 980,
  walkSpeed: 92,
  runSpeed: 148,
  runAfter: 0.4,        // segundos segurando a direção para começar a correr
  accelGround: 1100,
  accelAir: 750,
  decelGround: 1300,
  decelAir: 500,
  jumpVelocity: 335,    // ~3.6 tiles de altura
  jumpCut: 0.45,        // soltar o pulo cedo reduz a altura
  coyoteTime: 0.1,
  jumpBuffer: 0.13,
  maxFall: 430,
  stompBounce: 250,
};

export const PLAYER = {
  maxHp: 3,
  lives: 3,
  invulnerable: 1.3,
  hurtLock: 0.3,
  attackDuration: 0.3,
  attackCooldown: 0.34,
  attackActiveFrom: 0.06, // janela em que a espada causa dano (s desde o início)
  attackActiveTo: 0.2,
};

export const SCORE = {
  coin: 10,
  gem: 500,
  heartWhenFull: 100,
  extraLife: 1000,
  projectile: 10,
  boss: 5000,
  lifeBonus: 500,     // bônus por vida restante ao concluir a fase
  allCoinsBonus: 1000,
};

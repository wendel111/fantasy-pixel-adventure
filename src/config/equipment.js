// =====================================================================
// EQUIPAMENTOS, MELHORIAS E ECONOMIA
// Ajuste aqui preços, danos e chances dos efeitos especiais.
// =====================================================================

export const MERCHANT_NAME = 'Bartolo, o Mercador';

/**
 * Espadas. `blade` define as cores (paleta PAL) usadas no sprite do cavaleiro
 * e no ícone da loja; `slash` é a cor do efeito de corte.
 * effect.type:
 *   burn   — queimadura: dano contínuo por alguns segundos
 *   slow   — congelamento: inimigo fica mais lento (movimento e ataques)
 *   shock  — choque: atordoa o alvo e salta para um inimigo próximo
 *   legend — onda de luz: todo golpe dispara uma onda que atravessa inimigos
 */
export const SWORDS = [
  {
    id: 'iron',
    name: 'Espada de Ferro',
    desc: 'Lâmina confiável de todo cavaleiro.',
    power: 'Sem habilidade especial.',
    price: 0,
    damage: 1,
    effect: null,
    blade: { core: 'w', edge: 's', guard: 'y', guard2: 'Y' },
    slash: 0xf4f4f4,
  },
  {
    id: 'frost',
    name: 'Espada Congelante',
    desc: 'Forjada no gelo eterno do norte.',
    power: '40% de chance de congelar: inimigo fica 55% mais lento por 3s.',
    price: 35,
    damage: 1.5,
    effect: { type: 'slow', chance: 0.4, duration: 3, factor: 0.45 },
    blade: { core: 'a', edge: 'c', guard: 'b', guard2: 'n' },
    slash: 0x73eff7,
  },
  {
    id: 'flame',
    name: 'Espada Flamejante',
    desc: 'O aço ainda arde com o fogo da forja.',
    power: '35% de chance de queimar: 3 x 0,5 de dano em 1,5s.',
    price: 60,
    damage: 2,
    effect: { type: 'burn', chance: 0.35, ticks: 3, tickDamage: 0.5, interval: 0.5 },
    blade: { core: 'O', edge: 'r', guard: 'y', guard2: 'R' },
    slash: 0xef7d57,
  },
  {
    id: 'shock',
    name: 'Espada Elétrica',
    desc: 'Um raio preso dentro da lâmina.',
    power: '30% de chance de choque: atordoa 1,2s e salta para um inimigo próximo.',
    price: 100,
    damage: 2.5,
    effect: { type: 'shock', chance: 0.3, stun: 1.2, chainRange: 80, chainDamage: 1 },
    blade: { core: 'L', edge: 'y', guard: 'V', guard2: 'P' },
    slash: 0xffe46b,
  },
  {
    id: 'legend',
    name: 'Espada Lendária',
    desc: 'Lâmina sagrada dos antigos reis.',
    power: 'Todo golpe solta uma onda de luz que fere inimigos e destrói projéteis.',
    price: 180,
    damage: 3,
    effect: { type: 'legend', waveDamage: 1.5, waveRange: 120 },
    blade: { core: 'U', edge: 'V', guard: 'y', guard2: 'Y' },
    slash: 0xffcd75,
    // Desbloqueio por progressão: só aparece à venda depois de concluir a fase 2.
    requires: { completedLevel: 2, label: 'Conclua a fase 2' },
  },
];

/** Melhorias permanentes (compradas uma única vez). */
export const UPGRADES = [
  {
    id: 'shield_plus',
    name: 'Escudo Reforçado',
    desc: 'Placas extras de aço no escudo.',
    power: '+50% de resistência e recuperação 40% mais rápida.',
    price: 45,
    icon: 'ic_shield_big',
  },
  {
    id: 'heart_plus',
    name: 'Amuleto da Vida',
    desc: 'Um amuleto abençoado pelos curandeiros.',
    power: '+1 coração máximo em todas as fases.',
    price: 80,
    icon: 'ic_amulet',
  },
];

export const swordById = (id) => SWORDS.find((s) => s.id === id) || SWORDS[0];

/** Moedas que cada inimigo deixa ao ser derrotado (além das moedas da fase). */
export const ENEMY_COINS = { slime: 1, bat: 1, goblin: 2, skeleton: 2, mage: 3, darkknight: 4 };
export const BOSS_COINS = 25;

/**
 * Dificuldade progressiva por fase (multiplicadores sobre os valores-base
 * dos inimigos). speed: velocidade de movimento; cooldown: intervalo entre
 * ataques (maior = ataca menos); shot: velocidade dos projéteis.
 */
export const DIFFICULTY = [
  { speed: 0.78, cooldown: 1.45, shot: 0.8 },  // Fase 1 — introdução
  { speed: 0.86, cooldown: 1.3, shot: 0.88 },  // Fase 2
  { speed: 0.92, cooldown: 1.18, shot: 0.92 }, // Fase 3 (chefe mantém o próprio ajuste)
];

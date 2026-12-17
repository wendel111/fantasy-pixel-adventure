// Ponto de entrada: cria o jogo Phaser, ajusta a resolução à tela e
// trata orientação, foco e controles de toque.
import { GAME_HEIGHT, MIN_WIDTH, MAX_WIDTH } from './src/config/constants.js';
import { BootScene } from './src/scenes/BootScene.js';
import { MenuScene } from './src/scenes/MenuScene.js';
import { LevelSelectScene } from './src/scenes/LevelSelectScene.js';
import { SettingsScene } from './src/scenes/SettingsScene.js';
import { HowToScene } from './src/scenes/HowToScene.js';
import { GameScene } from './src/scenes/GameScene.js';
import { HUDScene } from './src/scenes/HUDScene.js';
import { PauseScene, LevelCompleteScene, GameOverScene, EndingScene } from './src/scenes/OverlayScenes.js';
import { ShopScene } from './src/scenes/ShopScene.js';
import { audio } from './src/systems/AudioSystem.js';
import { input } from './src/controls/InputController.js';
import { touchControls, isTouchDevice } from './src/controls/TouchControls.js';

/** Largura lógica proporcional à tela (altura fixa = sprites nunca distorcem). */
function logicalWidth() {
  const w = window.innerWidth || 800;
  const h = window.innerHeight || 450;
  const aspect = w / h;
  const width = Math.round(GAME_HEIGHT * aspect);
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, width - (width % 2)));
}

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#1a1c2c',
  pixelArt: true,
  roundPixels: true,
  width: logicalWidth(),
  height: GAME_HEIGHT,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    fullscreenTarget: 'app',
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { y: 980 }, debug: false, tileBias: 20 },
  },
  input: { activePointers: 3 },
  audio: { noAudio: true }, // áudio próprio em WebAudio (src/systems/AudioSystem.js)
  render: { antialias: false, powerPreference: 'high-performance' },
  fps: { target: 60 },
  disableContextMenu: true,
  scene: [BootScene, MenuScene, LevelSelectScene, SettingsScene, HowToScene, GameScene, HUDScene,
    PauseScene, ShopScene, LevelCompleteScene, GameOverScene, EndingScene],
};

touchControls.init();
audio.attachUnlock();

const game = new Phaser.Game(config);
window.__phaser = game;
// O teclado do jogo é registrado DEPOIS do Phaser: assim o Phaser (menus, loja)
// recebe as setas/espaço antes de o InputController bloquear a rolagem da página.
game.events.once('ready', () => input.init());

// ---------------------------------------------------------------- redimensionamento
let resizeTimer = null;
function onResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const w = logicalWidth();
    if (w !== game.scale.gameSize.width) game.scale.setGameSize(w, GAME_HEIGHT);
    else game.scale.refresh();
    updateOrientation();
  }, 120);
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', onResize);
window.visualViewport?.addEventListener('resize', onResize);

// ---------------------------------------------------------------- orientação
// Em celulares na vertical mostra um aviso para girar o aparelho, mas sem
// bloquear: o jogador pode continuar mesmo assim.
const rotateOverlay = document.getElementById('rotate-overlay');
let rotateDismissed = false;
function updateOrientation() {
  const portrait = window.innerHeight > window.innerWidth;
  const show = portrait && isTouchDevice() && !rotateDismissed;
  rotateOverlay.classList.toggle('hidden', !show);
  if (show) {
    const g = game.scene.getScene('Game');
    if (g && g.sys.isActive()) g.pauseGame();
  }
}
document.getElementById('rotate-continue').addEventListener('click', () => {
  rotateDismissed = true;
  updateOrientation();
});
updateOrientation();

// ---------------------------------------------------------------- gestos do navegador
// Impede zoom por pinça/duplo toque e rolagem elástica durante o jogo.
const stop = (e) => { if (e.cancelable) e.preventDefault(); };
document.addEventListener('gesturestart', stop, { passive: false });
document.addEventListener('gesturechange', stop, { passive: false });
document.addEventListener('dblclick', stop, { passive: false });
document.addEventListener('touchmove', (e) => {
  if (!e.target.closest || !e.target.closest('#rotate-overlay')) stop(e);
}, { passive: false });
let lastTouchEnd = 0;
document.addEventListener('touchend', (e) => {
  const now = Date.now();
  if (now - lastTouchEnd < 300 && !e.target.closest?.('#rotate-overlay')) stop(e);
  lastTouchEnd = now;
}, { passive: false });

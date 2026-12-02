import './style.css';
import { SoundEngine } from './audio/SoundEngine.js';
import { Game } from './game/Game.js';

const STORAGE_KEY = 'apa_border_runner_save_v1';

function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  return { bestScore: 0, bestDist: 0, totalCoins: 0, touchPad: false };
}

function writeSave(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

const save = loadSave();
const sound = new SoundEngine();

// DOM Elements
const canvas = document.getElementById('game-canvas');
const hud = document.getElementById('hud');
const dangerVignette = document.getElementById('danger-vignette');
const hudScore = document.getElementById('hud-score');
const hudDistance = document.getElementById('hud-distance');
const hudCoins = document.getElementById('hud-coins');
const hudMultiplier = document.getElementById('hud-multiplier');
const powerupBars = document.getElementById('powerup-bars');
const actionBanner = document.getElementById('action-banner');
const touchPad = document.getElementById('touch-pad');

const screenStart = document.getElementById('screen-start');
const startBgArt = document.getElementById('start-bg-art');
const startBestScore = document.getElementById('start-best-score');
const startBestDist = document.getElementById('start-best-dist');
const startTotalCoins = document.getElementById('start-total-coins');

const screenPause = document.getElementById('screen-pause');
const screenGameover = document.getElementById('screen-gameover');
const newRecordBadge = document.getElementById('new-record-badge');
const gameoverReason = document.getElementById('gameover-reason');
const goScore = document.getElementById('go-score');
const goDistance = document.getElementById('go-distance');
const goCoins = document.getElementById('go-coins');
const goBest = document.getElementById('go-best');

const chkMusic = document.getElementById('chk-music');
const chkSfx = document.getElementById('chk-sfx');
const chkDpad = document.getElementById('chk-dpad');
const btnSound = document.getElementById('btn-sound');

// Apply border backdrop image on Start Screen (relative path for GitHub Pages compatibility)
startBgArt.style.backgroundImage = "url('./images/border-backdrop.jpg')";

function refreshSaveDisplay() {
  startBestScore.textContent = save.bestScore.toLocaleString();
  startBestDist.textContent = `${save.bestDist.toLocaleString()} m`;
  startTotalCoins.textContent = `🪙 ${save.totalCoins.toLocaleString()}`;
}

refreshSaveDisplay();
chkDpad.checked = !!save.touchPad;

let bannerTimeout = null;
function showBanner(text, durationSec = 0.9) {
  actionBanner.textContent = text;
  actionBanner.classList.remove('hidden');
  clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => {
    actionBanner.classList.add('hidden');
  }, durationSec * 1000);
}

function updatePowerupHUD(powerups) {
  const chips = [];
  if (powerups.magnet > 0) {
    const pct = Math.min(100, (powerups.magnet / 9.0) * 100);
    chips.push(`
      <div class="powerup-chip">
        <div class="powerup-chip-head"><span>🧲 MAGNET</span><span>${powerups.magnet.toFixed(1)}s</span></div>
        <div class="powerup-track"><div class="powerup-fill" style="width:${pct}%;background:#f59e0b"></div></div>
      </div>
    `);
  }
  if (powerups.shield > 0) {
    chips.push(`
      <div class="powerup-chip">
        <div class="powerup-chip-head"><span>🛡 SHIELD</span><span>READY</span></div>
        <div class="powerup-track"><div class="powerup-fill" style="width:100%;background:#10b981"></div></div>
      </div>
    `);
  }
  if (powerups.boost > 0) {
    const pct = Math.min(100, (powerups.boost / 5.0) * 100);
    chips.push(`
      <div class="powerup-chip">
        <div class="powerup-chip-head"><span>⚡ TURBO</span><span>${powerups.boost.toFixed(1)}s</span></div>
        <div class="powerup-track"><div class="powerup-fill" style="width:${pct}%;background:#38bdf8"></div></div>
      </div>
    `);
  }
  powerupBars.innerHTML = chips.join('');
}

const game = new Game(canvas, sound, {
  onStateChange(state) {
    screenStart.classList.toggle('hidden', state !== 'menu');
    screenPause.classList.toggle('hidden', state !== 'paused');
    screenGameover.classList.toggle('hidden', state !== 'gameover');
    hud.classList.toggle('hidden', state !== 'playing');
    touchPad.classList.toggle('hidden', !chkDpad.checked || state !== 'playing');
    if (state !== 'playing') {
      dangerVignette.classList.add('hidden');
    }
  },
  onBanner(text, sec) {
    showBanner(text, sec);
  },
  onHudUpdate(data) {
    hudScore.textContent = data.score.toLocaleString();
    hudDistance.textContent = `${data.distance.toLocaleString()} m`;
    hudCoins.textContent = data.coins.toLocaleString();
    hudMultiplier.textContent = `x${data.multiplier}`;
    dangerVignette.classList.toggle('hidden', !data.danger);
    updatePowerupHUD(data.powerups);
  },
  onGameOver(summary) {
    const isNewRecord = summary.score > save.bestScore;
    if (isNewRecord) save.bestScore = summary.score;
    if (summary.distance > save.bestDist) save.bestDist = summary.distance;
    save.totalCoins += summary.coins;
    writeSave(save);
    refreshSaveDisplay();

    newRecordBadge.classList.toggle('hidden', !isNewRecord);
    gameoverReason.textContent = summary.reason;
    goScore.textContent = summary.score.toLocaleString();
    goDistance.textContent = `${summary.distance.toLocaleString()} m`;
    goCoins.textContent = `🪙 ${summary.coins.toLocaleString()}`;
    goBest.textContent = save.bestScore.toLocaleString();

    screenGameover.classList.remove('hidden');
    hud.classList.add('hidden');
    dangerVignette.classList.add('hidden');
  }
});

// UI Button Handlers
document.getElementById('btn-play').addEventListener('click', () => {
  sound.playClick();
  game.startNewRun();
});

document.getElementById('btn-pause').addEventListener('click', () => {
  sound.playClick();
  game.pause();
});

document.getElementById('btn-resume').addEventListener('click', () => {
  sound.playClick();
  game.resume();
});

document.getElementById('btn-restart-pause').addEventListener('click', () => {
  sound.playClick();
  game.startNewRun();
});

document.getElementById('btn-menu-pause').addEventListener('click', () => {
  sound.playClick();
  game.returnToMenu();
});

document.getElementById('btn-play-again').addEventListener('click', () => {
  sound.playClick();
  game.startNewRun();
});

document.getElementById('btn-menu-go').addEventListener('click', () => {
  sound.playClick();
  game.returnToMenu();
});

// Audio & D-Pad Settings
function syncAudioIcon() {
  const anyOn = sound.musicEnabled || sound.sfxEnabled;
  btnSound.textContent = anyOn ? '🔊' : '🔇';
}

chkMusic.addEventListener('change', () => {
  sound.init();
  sound.setMusicEnabled(chkMusic.checked);
  syncAudioIcon();
});

chkSfx.addEventListener('change', () => {
  sound.init();
  sound.setSfxEnabled(chkSfx.checked);
  syncAudioIcon();
});

btnSound.addEventListener('click', () => {
  sound.init();
  const next = !(sound.musicEnabled || sound.sfxEnabled);
  chkMusic.checked = next;
  chkSfx.checked = next;
  sound.setMusicEnabled(next);
  sound.setSfxEnabled(next);
  syncAudioIcon();
});

chkDpad.addEventListener('change', () => {
  save.touchPad = chkDpad.checked;
  writeSave(save);
  touchPad.classList.toggle('hidden', !chkDpad.checked || game.state !== 'playing');
});

// On-screen D-Pad Buttons
document.querySelectorAll('.pad-btn').forEach((btn) => {
  const act = btn.dataset.action;
  const trigger = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (act === 'left') game.actionLeft();
    else if (act === 'right') game.actionRight();
    else if (act === 'jump') game.actionJump();
    else if (act === 'slide') game.actionSlide();
  };
  btn.addEventListener('touchstart', trigger, { passive: false });
  btn.addEventListener('mousedown', trigger);
});

// Keyboard Controls (Desktop)
window.addEventListener('keydown', (e) => {
  const code = e.code;

  if (game.state === 'menu' || game.state === 'gameover') {
    if (code === 'Space' || code === 'Enter') {
      e.preventDefault();
      game.startNewRun();
    }
    return;
  }

  if (code === 'KeyP' || code === 'Escape') {
    e.preventDefault();
    if (game.state === 'playing') game.pause();
    else if (game.state === 'paused') game.resume();
    return;
  }

  if (game.state !== 'playing') return;

  if (code === 'ArrowLeft' || code === 'KeyA') {
    e.preventDefault();
    game.actionLeft();
  } else if (code === 'ArrowRight' || code === 'KeyD') {
    e.preventDefault();
    game.actionRight();
  } else if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') {
    e.preventDefault();
    game.actionJump();
  } else if (code === 'ArrowDown' || code === 'KeyS') {
    e.preventDefault();
    game.actionSlide();
  }
});

// Snappy Mobile Touch Swipe Controls
let touchStartX = 0;
let touchStartY = 0;
let touchActive = false;
const SWIPE_THRESHOLD = 26;

canvas.addEventListener('touchstart', (e) => {
  if (e.touches.length === 0) return;
  sound.init();
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
  touchActive = true;
}, { passive: true });

canvas.addEventListener('touchmove', (e) => {
  if (!touchActive || e.touches.length === 0 || game.state !== 'playing') return;
  const dx = e.touches[0].clientX - touchStartX;
  const dy = e.touches[0].clientY - touchStartY;

  if (Math.abs(dx) < SWIPE_THRESHOLD && Math.abs(dy) < SWIPE_THRESHOLD) return;

  if (Math.abs(dx) > Math.abs(dy)) {
    if (dx < 0) game.actionLeft();
    else game.actionRight();
  } else {
    if (dy < 0) game.actionJump();
    else game.actionSlide();
  }
  touchActive = false;
}, { passive: true });

canvas.addEventListener('touchend', () => {
  touchActive = false;
}, { passive: true });

// Auto-pause when tab/app goes into background on mobile or desktop
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state === 'playing') {
    game.pause();
  }
});

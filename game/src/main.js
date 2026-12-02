// RING OF FIRE GP — the game loop.
// One job: own the canvas, the frame loop and the screens. It wires
// input, race, audio and rendering together, stages the ?shot= scenes
// for screenshots, and keeps the best lap in localStorage (best effort:
// the hosted copy may not persist it, and the game never depends on it).

import { CANVAS_W, CANVAS_H, STEP } from './config.js';
import { makeRng } from './random.js';
import { attachInput, clearPressed } from './input.js';
import { buildTrack } from './track.js';
import { createRace, startRace, resetRace, advanceGame, SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_FINISH, SCREEN_PAUSED } from './race.js';
import { createFx } from './fx.js';
import { drawWorld } from './render.js';
import { drawHud } from './hud.js';
import { stageShot } from './shots.js';
import { createAudio, startAudio, updateAudio, countdownBeep, finishFanfare } from './audio.js';
import { speedKmh } from './car.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');

const track = buildTrack();
const rng = makeRng(seed);
const race = createRace(track, rng);
const game = {
  race,
  fx: createFx(),
  audio: createAudio(),
  input: attachInput(canvas),
  time: 0,
  bestLapEver: readBestLap(),
  pausedFrom: null,
};

function readBestLap() {
  try {
    const v = Number(window.localStorage.getItem('ringoffire-best-lap'));
    return Number.isFinite(v) && v > 0 ? v : Infinity;
  } catch {
    return Infinity;
  }
}

function saveBestLap(seconds) {
  if (!Number.isFinite(seconds)) return;
  if (seconds < game.bestLapEver) {
    game.bestLapEver = seconds;
    try {
      window.localStorage.setItem('ringoffire-best-lap', String(seconds));
    } catch {
      // Hosted copies may block storage; the game never depends on it.
    }
  }
}

/** Fit the 1280x480 canvas into the window, keeping its aspect. */
function fitCanvas() {
  const scale = Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H);
  canvas.style.width = `${Math.floor(CANVAS_W * scale)}px`;
  canvas.style.height = `${Math.floor(CANVAS_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

/** First gesture: start the audio engine (browsers require a gesture). */
function unlockAudio() {
  startAudio(game.audio);
}
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

/** One fixed step of live play: menus, countdown beeps, racing. */
let lastBeepStep = -1;
function stepLive(dt) {
  const input = game.input;
  const r = game.race;
  if (input.pressedPause && (r.screen === SCREEN_RACE || r.screen === SCREEN_PAUSED)) {
    if (r.screen === SCREEN_RACE) {
      game.pausedFrom = SCREEN_RACE;
      r.screen = SCREEN_PAUSED;
    } else {
      r.screen = game.pausedFrom || SCREEN_RACE;
    }
  }
  if (input.pressedRestart && r.screen !== SCREEN_TITLE) {
    resetRace(r);
    startRace(r);
  }
  if (r.screen === SCREEN_TITLE && (input.pressedStart || input.pressedClick)) {
    startRace(r);
  }
  if (r.screen === SCREEN_COUNTDOWN) {
    // Beep on each lights change, tracked here (race.js advances the
    // countdown inside advanceGame, after this check runs).
    const step = Math.ceil(r.countdown);
    if (step !== lastBeepStep) {
      lastBeepStep = step;
      countdownBeep(game.audio, step <= 0);
    }
  }
  const wasFinished = r.screen === SCREEN_FINISH;
  advanceGame(game, dt, input);
  if (!wasFinished && r.screen === SCREEN_FINISH) {
    finishFanfare(game.audio);
    saveBestLap(r.bestLap[0]);
  }
  updateAudio(game.audio, speedKmh(r.cars[0]), r.cars[0].drifting, r.screen === SCREEN_RACE);
  clearPressed(input);
}

/** Draw one frame: the world, then the HUD over it. */
function render() {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  drawWorld(ctx, game);
  drawHud(ctx, game);
}

if (shot) {
  // Screenshot mode: stage the scene once, render it once, and stop.
  // The frame is a real game frame at a fixed seed — nothing animates.
  stageShot(shot, game);
  render();
  document.title = 'shot-ready';
  window.__shotReady = true;
} else {
  // Live play: fixed-step simulation inside requestAnimationFrame.
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    game.time += dt;
    acc += dt;
    while (acc >= STEP) {
      stepLive(STEP);
      acc -= STEP;
    }
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

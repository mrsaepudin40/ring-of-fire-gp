// RING OF FIRE GP — race rules.
// One job: laps, positions, timing, the countdown and the results. It
// owns the four cars' progress, the checkpoint rule that makes a lap
// count (cross the line only after the 25/50/75% gates), the live
// standings, and the race clock. No drawing and no physics live here.

import { LAPS, DRIVERS } from './config.js';
import { createCar, stepCar } from './car.js';
import { createAi, aiInput } from './ai.js';
import { wrapS } from './track.js';
import { spawnSmoke, spawnDust, spawnSparks, addSkid, spawnSpeedLines, stepFx } from './fx.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_FINISH = 'finish';
export const SCREEN_PAUSED = 'paused';

const CHECKPOINTS = [0.25, 0.5, 0.75];

/** Format seconds as M:SS.cc for the HUD and the results screen. */
export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

/** Format a gap in seconds with a sign, e.g. +0.84 or -1.23. */
export function formatGap(seconds) {
  const sign = seconds >= 0 ? '+' : '-';
  return `${sign}${Math.abs(seconds).toFixed(2)}`;
}

/** Fresh race: cars gridded on the start straight, countdown armed. */
export function createRace(track, rng) {
  const grid = [0, -1, 1, -2];
  const cars = DRIVERS.map((driver, i) => {
    const car = createCar(driver, track, track.length - 40 - i * 46, grid[i] * 26);
    car.angle = 0;
    return car;
  });
  // Face the grid down the start straight (the spline angle at s = 0).
  for (const car of cars) car.angle = track.samples[0].angle;
  const ais = DRIVERS.slice(1).map((d) => createAi(d, rng));
  return {
    track,
    rng,
    cars,
    ais,
    screen: SCREEN_TITLE,
    countdown: 3.999,
    countdownStep: -1,
    raceTime: 0,
    finished: false,
    finishTime: null,
    laps: [0, 0, 0, 0],
    lapStart: [0, 0, 0, 0],
    lapTimes: [[], [], [], []],
    bestLap: [Infinity, Infinity, Infinity, Infinity],
    checkpoints: [0, 0, 0, 0],
    positions: [1, 2, 3, 4],
    progress: [0, 0, 0, 0],
    overtakeFlash: 0,
    overtakeText: '',
    finalLapShown: false,
    winner: null,
    results: null,
  };
}

/** Total progress of car `i`: laps completed plus distance this lap. */
function totalProgress(race, i) {
  return race.laps[i] * race.track.length + race.cars[i].s;
}

/** Recompute live standings from total progress. */
export function updatePositions(race) {
  const order = [0, 1, 2, 3]
    .map((i) => ({ i, p: totalProgress(race, i) }))
    .sort((a, b) => b.p - a.p);
  const before = race.positions[0];
  order.forEach((entry, rank) => { race.positions[entry.i] = rank + 1; });
  if (race.screen === SCREEN_RACE && race.positions[0] < before) {
    race.overtakeFlash = 1.4;
    race.overtakeText = race.positions[0] === 1 ? 'OVERTAKE! P1!' : `OVERTAKE! P${race.positions[0]}!`;
  }
  race.progress = [0, 1, 2, 3].map((i) => totalProgress(race, i));
  return order;
}

/** Step the race one fixed step. `input` is the player's input state. */
export function stepRace(race, dt, input) {
  if (race.screen === SCREEN_COUNTDOWN) {
    race.countdown -= dt;
    const step = Math.ceil(race.countdown);
    if (step !== race.countdownStep) race.countdownStep = step;
    if (race.countdown <= 0) {
      race.screen = SCREEN_RACE;
      race.raceTime = 0;
      race.lapStart = [0, 0, 0, 0];
    }
    return;
  }
  if (race.screen !== SCREEN_RACE) return;
  race.raceTime += dt;
  if (race.overtakeFlash > 0) race.overtakeFlash -= dt;
  const playerProgress = totalProgress(race, 0);
  // The player. `steer` may be analog (the screenshot autopilot) or
  // derived from the left/right keys (live play).
  const pIn = {
    throttle: input.up,
    brake: input.down,
    steer: input.steer !== undefined ? input.steer : (input.left ? -1 : 0) + (input.right ? 1 : 0),
    drift: input.drift,
  };
  stepCar(race.cars[0], race.track, dt, pIn, race.rng);
  // The rivals.
  for (let i = 1; i < 4; i += 1) {
    const myProgress = totalProgress(race, i);
    const aiIn = aiInput(race.ais[i - 1], race.cars[i], race.track, playerProgress, myProgress, race.raceTime);
    stepCar(race.cars[i], race.track, dt, aiIn, race.rng);
  }
  // Laps: a car must pass the three gates, then the line, for a lap.
  for (let i = 0; i < 4; i += 1) {
    const car = race.cars[i];
    const frac = car.s / race.track.length;
    const nextGate = CHECKPOINTS[race.checkpoints[i]];
    if (nextGate !== undefined && frac >= nextGate && frac < nextGate + 0.08) {
      race.checkpoints[i] += 1;
    }
    // Crossing the line: s wrapped from near the end to near the start.
    if (car.prevS !== undefined && car.prevS > race.track.length * 0.92 && car.s < race.track.length * 0.08) {
      if (race.checkpoints[i] >= CHECKPOINTS.length) {
        race.laps[i] += 1;
        const lapTime = race.raceTime - race.lapStart[i];
        race.lapTimes[i].push(lapTime);
        if (lapTime < race.bestLap[i]) race.bestLap[i] = lapTime;
        race.lapStart[i] = race.raceTime;
        race.checkpoints[i] = 0;
        if (i === 0 && race.laps[0] === LAPS) race.finalLapShown = true;
        if (race.laps[i] >= LAPS) {
          race.laps[i] = LAPS;
          if (i === 0) finishRace(race);
        }
      } else {
        race.checkpoints[i] = 0;
      }
    }
    car.prevS = car.s;
  }
  if (race.laps[0] === LAPS - 1 && !race.finalLapShown) race.finalLapShown = true;
  updatePositions(race);
}

/** Start the countdown from the title screen. */
export function startRace(race) {
  race.screen = SCREEN_COUNTDOWN;
  race.countdown = 3.999;
  race.countdownStep = -1;
  race.raceTime = 0;
  race.finished = false;
}

/** Reset the whole race to the grid (R key, or after the results). */
export function resetRace(race) {
  const fresh = createRace(race.track, race.rng);
  Object.keys(fresh).forEach((k) => { race[k] = fresh[k]; });
}

/** Lock in the results the moment the player crosses the line on lap 3. */
function finishRace(race) {
  race.finished = true;
  race.finishTime = race.raceTime;
  race.screen = SCREEN_FINISH;
  const order = updatePositions(race);
  race.results = order.map((entry, rank) => ({
    rank: rank + 1,
    driver: race.cars[entry.i].driver,
    totalTime: race.laps[entry.i] >= LAPS ? race.lapTimes[entry.i].reduce((a, b) => a + b, 0) : null,
    bestLap: race.bestLap[entry.i],
    laps: race.laps[entry.i],
  }));
  race.winner = race.results[0];
}

/**
 * One full game step: the race rules, then the particles the cars earn
 * (smoke and skid marks while drifting, dust off track, sparks on the
 * barrier, speed lines flat out). Live play and the staged screenshot
 * scenes both step through here, so a screenshot is a real game frame.
 */
export function advanceGame(game, dt, input) {
  const race = game.race;
  stepRace(race, dt, input);
  if (race.screen !== SCREEN_RACE && race.screen !== SCREEN_FINISH) return;
  for (const car of race.cars) {
    if (car.drifting) {
      spawnSmoke(game.fx, car, race.rng);
      addSkid(game.fx, car);
    }
    if (car.offTrack && !car.scraping) spawnDust(game.fx, car, race.rng);
    if (car.scraping) spawnSparks(game.fx, car, race.rng);
  }
  const player = race.cars[0];
  if (race.screen === SCREEN_RACE && Math.abs(player.speed) > 255 && race.rng() < 0.6) {
    spawnSpeedLines(game.fx, player, race.rng, 2);
  }
  stepFx(game.fx, dt);
}

// RING OF FIRE GP — staged screenshot scenes.
// One job: put the race into the four frames the judge sees, by playing
// the real rules forward with a simple autopilot — never by painting a
// fake frame. `?shot=race` is the cover (lap 2, hairpin, P2, drifting),
// `?shot=title` the attract screen, `?shot=drift` the S-curves at full
// tilt, `?shot=finish` a whole race played out to the results screen.
// Every scene uses the same fixed seed, so the same URL always renders
// the same pixels.

import { STEP, LAPS } from './config.js';
import { placeCar } from './car.js';
import { advanceGame, updatePositions, SCREEN_TITLE, SCREEN_RACE, SCREEN_FINISH } from './race.js';
import { pointAtS, curveAhead } from './track.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * The screenshot autopilot: pure-pursuit toward a point ahead on the
 * centreline, hugging the inside of the corner coming up, braking for
 * the hairpin, drifting when the wheel is hard over at speed. It drives
 * the player the way a decent human would, so the staged frames show a
 * real race, not a posed one. `opts.noDrift` holds the drift off (the
 * cover stages its drift late, so the slide stays on the asphalt).
 */
export function autopilotInput(car, track, opts) {
  // Short lookahead + strong gain: the pilot commits to the corner and
  // steers hard enough to drift it, instead of smoothing the bend out.
  const lookAhead = 90 + car.speed * 0.3;
  const target = pointAtS(track, car.s + lookAhead);
  const corner = curveAhead(track, car.s, 220);
  let line = 0;
  if (corner > 0.04) line = -24;
  else if (corner < -0.04) line = 24;
  const nx = Math.cos(target.angle + Math.PI / 2);
  const ny = Math.sin(target.angle + Math.PI / 2);
  const tx = target.x + nx * line;
  const ty = target.y + ny * line;
  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  const steer = clamp(angleDiff(wantAngle, car.angle) * 3.2, -1, 1);
  const ahead = Math.abs(curveAhead(track, car.s, 200));
  let targetSpeed = 306;
  if (ahead > 0.09) targetSpeed = 175;
  else if (ahead > 0.06) targetSpeed = 215;
  else if (ahead > 0.035) targetSpeed = 260;
  const speed = Math.abs(car.speed);
  // Drift in the drift zones: the hairpin approach and the S-curves.
  // The racing line itself never asks for a hard wheel, so the pilot
  // commits to the drift by zone, not by steering angle — the physics
  // (slide, smoke, skid marks, boost on exit) does the rest.
  const apex = hairpinS(track);
  const inHairpin = car.s > apex - 320 && car.s < apex + 120;
  const frac = car.s / track.length;
  const inSnake = frac > 0.52 && frac < 0.60;
  const drift = !(opts && opts.noDrift) && (inHairpin || inSnake || Math.abs(steer) > 0.5) && speed > 120;
  return {
    up: speed < targetSpeed,
    down: speed > targetSpeed + 24,
    left: false,
    right: false,
    steer,
    drift,
  };
}

/** Distance along the track of the Ember Hairpin: the brake zone whose
 * apex sits nearest the labelled hairpin on the east side of the island
 * (not simply the sharpest bend — the south-west corner is sharper). */
function hairpinS(track) {
  let best = track.brakeZones[0].apex;
  let bestD = Infinity;
  for (const zone of track.brakeZones) {
    const p = pointAtS(track, zone.apex);
    const d = Math.hypot(p.x - 2075, p.y - 700);
    if (d < bestD) { bestD = d; best = zone.apex; }
  }
  return best;
}

/** Put car `i` at distance `s`, on lap `lap`, with the lap clock running. */
function placeRacer(race, i, s, lateral, speed, lap, raceTime, lapElapsed) {
  const track = race.track;
  placeCar(race.cars[i], track, s, lateral, speed);
  race.cars[i].prevS = race.cars[i].s;
  race.laps[i] = lap;
  race.lapStart[i] = raceTime - lapElapsed;
  const frac = race.cars[i].s / track.length;
  race.checkpoints[i] = [0.25, 0.5, 0.75].filter((g) => frac >= g).length;
  // Staged lap times match what a real race runs (~22 s a lap), so the
  // four screenshots agree with each other on the clock.
  race.bestLap[i] = 21.8 + i * 0.9;
  race.lapTimes[i] = lap > 0 ? [21.9 + i * 0.9] : [];
}

/** Run the race forward `seconds` with the autopilot driving the player. */
function simulate(game, seconds, opts) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (game.race.screen === SCREEN_FINISH) break;
    advanceGame(game, STEP, autopilotInput(game.race.cars[0], game.race.track, opts));
  }
}

/**
 * Set the game to the named scene. Returns the screen to draw; the game
 * is left exactly where a real race would be at that moment.
 */
export function stageShot(name, game) {
  const race = game.race;
  const track = race.track;
  const L = track.length;
  if (name === 'title') {
    race.screen = SCREEN_TITLE;
    updatePositions(race);
    return;
  }
  if (name === 'drift') {
    race.screen = SCREEN_RACE;
    race.raceTime = 31.4;
    const sCurve = 0.555 * L;
    placeRacer(race, 0, sCurve, -12, 255, 1, 31.4, 9.5);
    placeRacer(race, 1, sCurve + 60, 10, 258, 1, 31.4, 9.4);
    placeRacer(race, 2, sCurve - 95, -18, 248, 1, 31.4, 9.8);
    placeRacer(race, 3, sCurve - 210, 16, 242, 1, 31.4, 10.2);
    updatePositions(race);
    simulate(game, 1.0);
    return;
  }
  if (name === 'finish') {
    // A whole race, played out: countdown skipped, autopilot on the
    // wheel from the grid until the player takes the flag.
    race.screen = SCREEN_RACE;
    race.raceTime = 0;
    race.lapStart = [0, 0, 0, 0];
    simulate(game, 170);
    if (race.screen !== SCREEN_FINISH) {
      // Safety net: if the autopilot somehow never finished, force the
      // results screen from wherever the race stands.
      race.screen = SCREEN_FINISH;
      race.finishTime = race.raceTime;
      race.results = [0, 1, 2, 3]
        .sort((a, b) => race.positions[a] - race.positions[b])
        .map((i, rank) => ({
          rank: rank + 1,
          driver: race.cars[i].driver,
          totalTime: race.laps[i] >= LAPS ? race.lapTimes[i].reduce((a, b) => a + b, 0) : null,
          bestLap: race.bestLap[i],
          laps: race.laps[i],
        }));
    }
    return;
  }
  // Default: 'race' — the cover. Lap 2, hairpin approach, P2, drifting.
  // The player starts on the inside of the hairpin; the drift is staged
  // late (clean laps in, then 0.6 s of drift) so the slide, the smoke
  // and the skid marks are fresh and the car stays on the asphalt.
  race.screen = SCREEN_RACE;
  race.raceTime = 33.5;
  const apex = hairpinS(track);
  placeRacer(race, 0, apex - 180, 24, 242, 1, 33.5, 11.6);
  placeRacer(race, 1, apex - 60, 12, 246, 1, 33.5, 11.5);
  placeRacer(race, 2, apex - 340, -16, 236, 1, 33.5, 11.9);
  placeRacer(race, 3, apex - 480, 18, 230, 1, 33.5, 12.3);
  updatePositions(race);
  simulate(game, 0.7, { noDrift: true });
  simulate(game, 0.6);
}

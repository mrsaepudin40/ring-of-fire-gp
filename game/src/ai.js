// RING OF FIRE GP — rival drivers.
// One job: drive the three AI cars. Each rival pure-pursues a point ahead
// on the centreline (plus its own racing line offset), brakes for the
// corner coming up, and drifts the S-curves when its style says so. A
// rubber-band pulls a rival that has fallen behind back toward the
// player and reins in one that has pulled away, so the field stays
// within ~1-2 s for the whole race. No race rules live here.

import { PHYSICS } from './config.js';
import { pointAtS, curveAhead, wrapS } from './track.js';

/** Fresh AI state for one rival driver. */
export function createAi(driver, rng) {
  return {
    driver,
    // Each rival holds its own line through the corners.
    lineOffset: (rng() - 0.5) * 44,
    wobblePhase: rng() * Math.PI * 2,
    wobbleSpeed: 0.4 + rng() * 0.5,
    targetSpeed: driver.topSpeed,
    brakeTimer: 0,
  };
}

/** Angle difference wrapped to [-PI, PI]. */
function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Drive `car` one step. `playerProgress` is the player's total race
 * progress (lap * length + s) for the rubber-band; `time` is race time
 * for the wobble. Returns the input object car.js reads.
 */
export function aiInput(ai, car, track, playerProgress, myProgress, time) {
  const driver = ai.driver;
  const lookAhead = 150 + car.speed * 0.55;
  const target = pointAtS(track, car.s + lookAhead);
  // The racing line: hug the inside of the corner coming up.
  const corner = curveAhead(track, car.s, 220);
  let line = ai.lineOffset;
  if (corner > 0.04) line = -26;
  else if (corner < -0.04) line = 26;
  // A blocker weaves across the line when a car is close behind.
  if (driver.style === 'blocker' && myProgress < playerProgress && playerProgress - myProgress < 320) {
    line = Math.sin(time * 1.7 + ai.wobblePhase) * 30;
  } else if (driver.style === 'steady') {
    line += Math.sin(time * ai.wobbleSpeed + ai.wobblePhase) * 6;
  }
  const nx = Math.cos(target.angle + Math.PI / 2);
  const ny = Math.sin(target.angle + Math.PI / 2);
  const tx = target.x + nx * line;
  const ty = target.y + ny * line;
  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  const steer = Math.max(-1, Math.min(1, angleDiff(wantAngle, car.angle) * 2.4));

  // Corner speed: slow for the bend ahead, flat out on the straights.
  const ahead = Math.abs(curveAhead(track, car.s, 200));
  let cornerSpeed = driver.topSpeed;
  if (ahead > 0.09) cornerSpeed = driver.topSpeed * 0.52;
  else if (ahead > 0.06) cornerSpeed = driver.topSpeed * 0.68;
  else if (ahead > 0.035) cornerSpeed = driver.topSpeed * 0.84;
  // A sloppy driver brakes late and overshoots the hairpin.
  if (driver.style === 'sloppy' && ahead > 0.09) cornerSpeed *= 1.06;

  // Rubber-band: within ~260 units of the player, pull toward them.
  const gap = playerProgress - myProgress;
  let band = 1;
  if (gap > PHYSICS.rubberBandGap) band = 1 + PHYSICS.rubberBand;
  else if (gap < -PHYSICS.rubberBandGap) band = 1 - PHYSICS.rubberBand;

  const targetSpeed = Math.min(driver.topSpeed * band, cornerSpeed * band);
  ai.targetSpeed = targetSpeed;
  const speed = Math.abs(car.speed);
  const throttle = speed < targetSpeed;
  const brake = speed > targetSpeed + 26;

  // Drift the S-curves when fast and the style allows it.
  const inSnake = car.s > track.length * 0.52 && car.s < track.length * 0.60;
  const drift = (driver.style === 'blocker' || driver.style === 'sloppy')
    && inSnake && speed > 170 && Math.abs(steer) > 0.45;

  return { throttle, brake, steer, drift };
}

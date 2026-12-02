// RING OF FIRE GP — car physics.
// One job: move one car one step. A velocity-vector arcade model: the
// engine pushes along the nose, lateral grip bleeds the slide away
// (less while drifting, so a drift holds its angle), the track answers
// with gravel slowdown off the asphalt and sparks at the barrier, and
// boost pads and a full drift meter pay out extra speed. Pure numbers:
// no drawing, no race rules here.

import { PHYSICS, TRACK_BARRIER } from './config.js';
import { locateOnTrack, pointAtS, boostPadAt, wrapS } from './track.js';

/** Fresh car state for `driver`, placed at distance `s` on the track. */
export function createCar(driver, track, s, lateral) {
  const p = pointAtS(track, s);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  return {
    driver,
    x: p.x + nx * lateral,
    y: p.y + ny * lateral,
    angle: p.angle,
    vx: 0,
    vy: 0,
    speed: 0,
    s: wrapS(track, s),
    lateral,
    hintIndex: 0,
    drifting: false,
    driftMeter: 0,
    driftBoost: 0,
    offTrack: false,
    scraping: false,
    onBoost: false,
    boostTimer: 0,
    spin: 0,
  };
}

/** Put a car back on the centreline at distance `s` (used by the shots). */
export function placeCar(car, track, s, lateral, speed) {
  const p = pointAtS(track, s);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  car.x = p.x + nx * lateral;
  car.y = p.y + ny * lateral;
  car.angle = p.angle;
  car.vx = Math.cos(p.angle) * speed;
  car.vy = Math.sin(p.angle) * speed;
  car.speed = speed;
  car.s = wrapS(track, s);
  car.lateral = lateral;
  car.drifting = false;
  car.driftMeter = 0;
  car.driftBoost = 0;
  car.offTrack = false;
  car.scraping = false;
  car.onBoost = false;
  car.boostTimer = 0;
}

/**
 * Step one car. `input` is {throttle, brake, steer (-1..1), drift}.
 * Returns events the race/fx layers read: {scraped, boosted, drifted}.
 */
export function stepCar(car, track, dt, input, rng) {
  const events = { scraped: false, boosted: false, drifted: false };
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const forwardSpeed = car.vx * fx + car.vy * fy;
  const lateralSpeed = -car.vx * fy + car.vy * fx;

  const wantDrift = input.drift && forwardSpeed > PHYSICS.driftMinSpeed;
  const wasDrifting = car.drifting;
  car.drifting = wantDrift;
  if (wantDrift) events.drifted = true;

  // Steering: sharper at speed, much sharper while drifting. The car
  // still answers at low speed (half rate at a standstill), so a car
  // pinned against the barrier can turn away instead of sitting stuck.
  const speedFactor = 0.35 + 0.65 * Math.min(1, Math.abs(forwardSpeed) / 220);
  const turn = input.steer * PHYSICS.turnRate * speedFactor * (wantDrift ? PHYSICS.driftTurn : 1) * car.driver.grip;
  car.angle += turn * dt * (forwardSpeed >= 0 ? 1 : -1) * Math.min(1, Math.abs(forwardSpeed) / 40 + 0.5);

  // Engine, brake, reverse, drag.
  let accel = 0;
  if (input.throttle) accel += PHYSICS.accel * car.driver.accel / 235;
  if (input.brake) accel -= PHYSICS.brake;
  if (car.boostTimer > 0) {
    accel += PHYSICS.driftBoostAccel;
    car.boostTimer -= dt;
  }
  const pad = boostPadAt(track, car.s);
  car.onBoost = pad !== null;
  if (pad) {
    accel += PHYSICS.boostAccel;
    if (!car.boostTimer || car.boostTimer <= 0) events.boosted = true;
  }
  const maxSpeed = pad ? PHYSICS.boostMax : car.driver.topSpeed;
  const speedAfter = forwardSpeed + accel * dt;
  const dragLoss = (PHYSICS.drag * Math.abs(forwardSpeed) + PHYSICS.rollingDrag) * dt;
  let newForward = speedAfter - Math.sign(speedAfter) * Math.min(Math.abs(speedAfter), dragLoss);
  if (newForward < -PHYSICS.reverseMax) newForward = -PHYSICS.reverseMax;
  if (input.throttle && newForward > maxSpeed) newForward = Math.max(maxSpeed, newForward - PHYSICS.accel * dt * 1.4);

  // Grip: bleed the lateral slide away; drifting keeps most of it.
  const grip = (wantDrift ? PHYSICS.driftGrip : PHYSICS.normalGrip) * car.driver.grip;
  const newLateral = lateralSpeed * Math.max(0, 1 - grip * dt);

  car.vx = fx * newForward - fy * newLateral;
  car.vy = fy * newForward + fx * newLateral;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Where are we on the track?
  const loc = locateOnTrack(track, car.x, car.y, car.hintIndex);
  car.hintIndex = loc.index;
  car.s = loc.s;
  car.lateral = loc.lateral;
  const half = track.halfWidth;
  const absLat = Math.abs(loc.lateral);
  car.offTrack = absLat > half;
  car.scraping = false;
  if (absLat > half + TRACK_BARRIER) {
    // Barrier: clamp back inside it, kill the outward velocity, spark.
    const p = pointAtS(track, loc.s);
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    const over = absLat - (half + TRACK_BARRIER);
    const sign = loc.lateral >= 0 ? 1 : -1;
    car.x -= nx * sign * over;
    car.y -= ny * sign * over;
    const outward = car.vx * nx * sign + car.vy * ny * sign;
    if (outward > 0) {
      car.vx -= nx * sign * outward * 1.4;
      car.vy -= ny * sign * outward * 1.4;
    }
    car.speed = Math.hypot(car.vx, car.vy) * PHYSICS.scrapeSlow;
    car.scraping = true;
    events.scraped = true;
    // Deflect the nose along the wall so the car slides instead of
    // pinning head-on against the barrier at zero speed.
    let da = p.angle - car.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    car.angle += da * 0.08;
  } else if (car.offTrack) {
    // Gravel: cap the speed, soften the engine.
    const cap = car.driver.topSpeed * PHYSICS.gravelMaxFactor;
    const sp = Math.hypot(car.vx, car.vy);
    if (sp > cap) {
      car.vx *= cap / sp;
      car.vy *= cap / sp;
    }
  }
  car.speed = Math.hypot(car.vx, car.vy);

  // Drift meter: fills while drifting, pays a boost on a clean exit.
  if (wantDrift) {
    car.driftMeter = Math.min(PHYSICS.driftMeterMax, car.driftMeter + dt * 0.9);
  } else {
    if (wasDrifting && car.driftMeter >= 0.8) car.boostTimer = PHYSICS.driftBoostTime;
    car.driftMeter = Math.max(0, car.driftMeter - dt * 2.2);
  }
  return events;
}

/** Speed in km/h for the HUD (world units map ~0.62 km/h each). */
export function speedKmh(car) {
  return Math.round(Math.abs(car.speed) * 0.62);
}

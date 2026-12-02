// RING OF FIRE GP — particles and skid marks.
// One job: tyre smoke, gravel dust, barrier sparks, speed lines and the
// skid-mark ribbons a drift leaves on the asphalt. Everything here is
// spawned by the race and drawn by the renderer; nothing here knows
// about laps, positions or input.

import { rngRange } from './random.js';

const MAX_SMOKE = 260;
const MAX_SPARKS = 120;
const MAX_SKIDS = 500;

/** Fresh particle state. */
export function createFx() {
  return { smoke: [], sparks: [], skids: [], speedLines: [] };
}

/** Puff grey tyre smoke at the rear wheels of a drifting car. */
export function spawnSmoke(fx, car, rng) {
  if (fx.smoke.length >= MAX_SMOKE) fx.smoke.shift();
  const back = 16;
  const bx = car.x - Math.cos(car.angle) * back;
  const by = car.y - Math.sin(car.angle) * back;
  const side = rng() < 0.5 ? -1 : 1;
  const px = Math.cos(car.angle + Math.PI / 2) * side;
  const py = Math.sin(car.angle + Math.PI / 2) * side;
  fx.smoke.push({
    x: bx + px * 8 + rngRange(rng, -3, 3),
    y: by + py * 8 + rngRange(rng, -3, 3),
    vx: -car.vx * 0.08 + rngRange(rng, -14, 14),
    vy: -car.vy * 0.08 + rngRange(rng, -14, 14),
    life: 0.9,
    maxLife: 0.9,
    size: rngRange(rng, 7, 13),
  });
}

/** Kick up dust when a car runs wide onto the gravel. */
export function spawnDust(fx, car, rng) {
  if (fx.smoke.length >= MAX_SMOKE) return;
  fx.smoke.push({
    x: car.x + rngRange(rng, -12, 12),
    y: car.y + rngRange(rng, -12, 12),
    vx: rngRange(rng, -20, 20),
    vy: rngRange(rng, -20, 20),
    life: 0.6,
    maxLife: 0.6,
    size: rngRange(rng, 6, 11),
    dust: true,
  });
}

/** Throw orange sparks when a car scrapes the barrier. */
export function spawnSparks(fx, car, rng) {
  for (let i = 0; i < 6 && fx.sparks.length < MAX_SPARKS; i += 1) {
    const a = rng() * Math.PI * 2;
    const sp = rngRange(rng, 60, 220);
    fx.sparks.push({
      x: car.x, y: car.y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: rngRange(rng, 0.25, 0.55), maxLife: 0.55,
    });
  }
}

/** Lay a skid-mark segment under a drifting car's rear wheels. */
export function addSkid(fx, car) {
  if (fx.skids.length >= MAX_SKIDS) fx.skids.shift();
  const back = 14;
  const bx = car.x - Math.cos(car.angle) * back;
  const by = car.y - Math.sin(car.angle) * back;
  const px = Math.cos(car.angle + Math.PI / 2) * 7;
  const py = Math.sin(car.angle + Math.PI / 2) * 7;
  fx.skids.push({ x1: bx - px, y1: by - py, x2: bx + px, y2: by + py, life: 14 });
}

/** Step every particle one frame. */
export function stepFx(fx, dt) {
  for (let i = fx.smoke.length - 1; i >= 0; i -= 1) {
    const p = fx.smoke[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    p.size += dt * 14;
    if (p.life <= 0) fx.smoke.splice(i, 1);
  }
  for (let i = fx.sparks.length - 1; i >= 0; i -= 1) {
    const p = fx.sparks[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
    p.life -= dt;
    if (p.life <= 0) fx.sparks.splice(i, 1);
  }
  for (let i = fx.skids.length - 1; i >= 0; i -= 1) {
    fx.skids[i].life -= dt;
    if (fx.skids[i].life <= 0) fx.skids.splice(i, 1);
  }
  for (let i = fx.speedLines.length - 1; i >= 0; i -= 1) {
    const p = fx.speedLines[i];
    p.life -= dt;
    if (p.life <= 0) fx.speedLines.splice(i, 1);
  }
}

/** Streak speed lines past the camera when the player is flat out. */
export function spawnSpeedLines(fx, car, rng, count) {
  for (let i = 0; i < count; i += 1) {
    fx.speedLines.push({
      x: car.x + rngRange(rng, -320, 320),
      y: car.y + rngRange(rng, -200, 200),
      angle: car.angle + rngRange(rng, -0.12, 0.12),
      len: rngRange(rng, 40, 110),
      life: 0.22,
    });
  }
}

/** Draw skid marks (under the cars). */
export function drawSkids(ctx, fx) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const s of fx.skids) {
    ctx.strokeStyle = `rgba(20,16,14,${Math.min(0.55, s.life / 14 * 0.55)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw smoke, dust and sparks (over the cars). */
export function drawParticles(ctx, fx) {
  ctx.save();
  for (const p of fx.smoke) {
    const a = Math.max(0, (p.life / p.maxLife) * (p.dust ? 0.5 : 0.42));
    ctx.fillStyle = p.dust ? `rgba(190,150,100,${a})` : `rgba(220,220,225,${a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of fx.sparks) {
    ctx.strokeStyle = `rgba(255,${Math.floor(140 + 100 * (p.life / p.maxLife))},40,${Math.min(1, p.life / 0.3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw speed lines (over everything, faint). */
export function drawSpeedLines(ctx, fx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const p of fx.speedLines) {
    const a = Math.min(1, p.life / 0.22) * 0.28;
    ctx.strokeStyle = `rgba(255,255,255,${a})`;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(p.angle) * p.len, p.y + Math.sin(p.angle) * p.len);
    ctx.stroke();
  }
  ctx.restore();
}

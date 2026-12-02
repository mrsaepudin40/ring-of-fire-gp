// RING OF FIRE GP — world rendering.
// One job: draw the volcanic island, the circuit and the cars on the
// canvas. The camera follows the player with a lookahead and a fixed
// zoom, so a big arc of the ring is always in frame; the HUD (hud.js)
// draws over the top of this. No game rules live here.

import { VIEW, PALETTE, LOCATION_LABELS } from './config.js';
import { pointAtS, wrapS } from './track.js';
import { drawSkids, drawParticles, drawSpeedLines } from './fx.js';

const ZOOM = 0.64;

/** Camera centre: the player, pushed ahead along its nose. */
export function cameraFor(race) {
  const player = race.cars[0];
  const look = 90;
  return {
    x: player.x + Math.cos(player.angle) * look,
    y: player.y + Math.sin(player.angle) * look,
    zoom: ZOOM,
  };
}

/** Draw the whole race view into the viewport rectangle. */
export function drawWorld(ctx, game) {
  const { race, fx } = game;
  const track = race.track;
  const cam = cameraFor(race);
  ctx.save();
  ctx.beginPath();
  ctx.rect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  ctx.clip();
  ctx.translate(VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawSeaAndIsland(ctx, track);
  drawTrack(ctx, track);
  drawSkids(ctx, fx);
  drawCars(ctx, race);
  drawParticles(ctx, fx);
  drawSpeedLines(ctx, fx);
  ctx.restore();
}

/** Ocean, beach ring, rock and the volcano in the middle of the ring. */
function drawSeaAndIsland(ctx, track) {
  const b = track.bounds;
  // Sea.
  const sea = ctx.createLinearGradient(b.minX, b.minY, b.maxX, b.maxY);
  sea.addColorStop(0, PALETTE.seaDeep);
  sea.addColorStop(0.55, PALETTE.sea);
  sea.addColorStop(1, PALETTE.seaLight);
  ctx.fillStyle = sea;
  ctx.fillRect(b.minX - 400, b.minY - 400, (b.maxX - b.minX) + 800, (b.maxY - b.minY) + 800);
  // Sunset shimmer on the water.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,180,0,0.10)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 9; i += 1) {
    const y = b.minY - 120 + i * 55;
    ctx.beginPath();
    ctx.moveTo(b.minX - 200 + i * 40, y);
    ctx.lineTo(b.maxX + 200 - i * 30, y + 18);
    ctx.stroke();
  }
  ctx.restore();
  // Island: sand ring, then dark volcanic rock inside.
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  const rx = (b.maxX - b.minX) / 2;
  const ry = (b.maxY - b.minY) / 2;
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.sandDark;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx - 46, ry - 46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx - 150, ry - 130, 0, 0, Math.PI * 2);
  ctx.fill();
  // Volcano cone in the middle of the ring, lava glowing in the crater.
  const vx = 1180;
  const vy = 780;
  const vg = ctx.createRadialGradient(vx, vy, 10, vx, vy, 190);
  vg.addColorStop(0, PALETTE.lavaBright);
  vg.addColorStop(0.35, PALETTE.lava);
  vg.addColorStop(0.7, PALETTE.rockLight);
  vg.addColorStop(1, PALETTE.rock);
  ctx.fillStyle = vg;
  ctx.beginPath();
  ctx.arc(vx, vy, 190, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,180,0,0.5)';
  ctx.beginPath();
  ctx.arc(vx, vy, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.lavaBright;
  ctx.beginPath();
  ctx.arc(vx, vy, 38, 0, Math.PI * 2);
  ctx.fill();
  // Lava glow pools hugging the outside of the circuit.
  ctx.fillStyle = PALETTE.lavaGlow;
  for (const [lx, ly, lr] of [[2120, 520, 90], [420, 1080, 80], [1560, 180, 70], [180, 480, 60]]) {
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fill();
  }
  // Palm silhouettes along the beach.
  ctx.fillStyle = '#1d2b1a';
  for (const [px, py] of [[420, 320], [1980, 1240], [240, 1180], [2080, 420], [700, 1500]]) {
    drawPalm(ctx, px, py);
  }
  // Location labels painted on the ground.
  ctx.save();
  ctx.textAlign = 'center';
  for (const label of LOCATION_LABELS) {
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(245,239,224,0.85)';
    ctx.fillText(label.text, label.x, label.y);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(245,239,224,0.55)';
    ctx.fillText(label.sub, label.x, label.y + 24);
  }
  ctx.restore();
}

/** One little palm: trunk plus five fronds. */
function drawPalm(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#1d2b1a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(4, -18, 10, -26);
  ctx.stroke();
  ctx.fillStyle = '#22401f';
  for (let i = 0; i < 5; i += 1) {
    const a = -Math.PI * 0.85 + (i * Math.PI) / 5.2;
    ctx.beginPath();
    ctx.moveTo(10, -26);
    ctx.quadraticCurveTo(10 + Math.cos(a) * 18, -26 + Math.sin(a) * 12, 10 + Math.cos(a) * 30, -26 + Math.sin(a) * 22 + 8);
    ctx.quadraticCurveTo(10 + Math.cos(a) * 16, -26 + Math.sin(a) * 8, 10, -26);
    ctx.fill();
  }
  ctx.restore();
}

/** The circuit: asphalt, gold kerbs, centre dashes, brake chevrons, boost pads, start line. */
function drawTrack(ctx, track) {
  const s = track.samples;
  const n = s.length;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(s[0].x, s[0].y);
    for (let i = 1; i < n; i += 1) ctx.lineTo(s[i].x, s[i].y);
    ctx.closePath();
  };
  // Asphalt ribbon.
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.asphaltDark;
  ctx.lineWidth = track.halfWidth * 2 + 14;
  path();
  ctx.stroke();
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = track.halfWidth * 2;
  path();
  ctx.stroke();
  // Gold kerbs on both edges, alternating red/white dashes.
  drawKerbs(ctx, track, -1);
  drawKerbs(ctx, track, 1);
  // Centre dashed line.
  ctx.strokeStyle = PALETTE.lineWhite;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 3;
  ctx.setLineDash([20, 26]);
  path();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  ctx.restore();
  // Brake zones: chevrons on the asphalt.
  ctx.save();
  ctx.fillStyle = 'rgba(255,77,77,0.85)';
  for (const zone of track.brakeZones) {
    for (let d = zone.from; d < zone.to; d += 46) {
      const p = pointAtS(track, d);
      drawChevron(ctx, p.x, p.y, p.angle);
    }
  }
  ctx.restore();
  // Boost pads: glowing orange bands with arrows.
  for (const pad of track.boostPads) {
    const mid = (pad.from + pad.to) / 2;
    const p = pointAtS(track, mid);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    const glow = ctx.createLinearGradient(0, -track.halfWidth, 0, track.halfWidth);
    glow.addColorStop(0, 'rgba(255,180,0,0.05)');
    glow.addColorStop(0.5, 'rgba(255,180,0,0.55)');
    glow.addColorStop(1, 'rgba(255,180,0,0.05)');
    ctx.fillStyle = glow;
    ctx.fillRect(-(pad.to - pad.from) / 2, -track.halfWidth, pad.to - pad.from, track.halfWidth * 2);
    ctx.fillStyle = PALETTE.lavaBright;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('>>> BOOST >>>', 0, 0);
    ctx.restore();
  }
  // Start/finish: a chequered band across the track at s = 0.
  const p0 = pointAtS(track, 0);
  ctx.save();
  ctx.translate(p0.x, p0.y);
  ctx.rotate(p0.angle);
  const rows = 2;
  const cols = 8;
  const w = (track.halfWidth * 2) / cols;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f5f5';
      ctx.fillRect(-7 + r * 7, -track.halfWidth + c * w, 7, w);
    }
  }
  ctx.restore();
}

/** Kerb dashes along one edge of the circuit (side -1 left, +1 right). */
function drawKerbs(ctx, track, side) {
  const s = track.samples;
  const n = s.length;
  ctx.save();
  ctx.lineWidth = 7;
  ctx.lineCap = 'butt';
  for (let i = 0; i < n; i += 6) {
    const a = s[i];
    const b = s[(i + 6) % n];
    const nx = Math.cos(a.angle + Math.PI / 2) * side;
    const ny = Math.sin(a.angle + Math.PI / 2) * side;
    const nx2 = Math.cos(b.angle + Math.PI / 2) * side;
    const ny2 = Math.sin(b.angle + Math.PI / 2) * side;
    ctx.strokeStyle = (Math.floor(i / 6) % 2 === 0) ? PALETTE.kerbRed : PALETTE.kerbWhite;
    ctx.beginPath();
    ctx.moveTo(a.x + nx * track.halfWidth, a.y + ny * track.halfWidth);
    ctx.lineTo(b.x + nx2 * track.halfWidth, b.y + ny2 * track.halfWidth);
    ctx.stroke();
  }
  ctx.restore();
}

/** One brake chevron, pointing along the direction of travel. */
function drawChevron(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(10, -16);
  ctx.lineTo(-8, 0);
  ctx.lineTo(10, 16);
  ctx.lineTo(10, 8);
  ctx.lineTo(2, 0);
  ctx.lineTo(10, -8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** All four cars, player last so it draws on top. */
function drawCars(ctx, race) {
  for (let i = 3; i >= 0; i -= 1) drawCar(ctx, race.cars[i]);
}

/** One top-down race car. Silhouette differs per driver: sleek nose for
 * YOU, long nose for VOLT, wide body for ASH, big rear wing for MAGMA. */
export function drawCar(ctx, car) {
  const d = car.driver;
  const nose = d.id === 'volt' ? 26 : 22;
  const wide = d.id === 'ash' ? 24 : 20;
  const wing = d.id === 'magma' ? 12 : 8;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 3, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#0d0d0f';
  const wheelW = 9;
  const wheelL = 6;
  for (const [wx, wy] of [[12, -wide / 2 - 2], [12, wide / 2 - 4], [-12, -wide / 2 - 2], [-12, wide / 2 - 4]]) {
    ctx.fillRect(wx - wheelL / 2, wy, wheelL, wheelW);
  }
  // Body: nose, cockpit, rear wing.
  ctx.fillStyle = d.color;
  ctx.beginPath();
  ctx.moveTo(nose, 0);
  ctx.lineTo(10, -wide / 2);
  ctx.lineTo(-14, -wide / 2);
  ctx.lineTo(-18, -wide / 2 + 2);
  ctx.lineTo(-18, wide / 2 - 2);
  ctx.lineTo(-14, wide / 2);
  ctx.lineTo(10, wide / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = d.dark;
  ctx.fillRect(-18 - wing, -wide / 2 - 3, wing, wide + 6);
  // Cockpit + number.
  ctx.fillStyle = '#101018';
  ctx.beginPath();
  ctx.ellipse(-2, 0, 8, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(d.number, -2, 0.5);
  // Player marker: gold ring + YOU tag so the eye finds the car.
  if (d.id === 'you') {
    ctx.strokeStyle = PALETTE.hudGold;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 17, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// RING OF FIRE GP — the interface.
// One job: everything drawn on top of the world. A full-width top bar
// (timer, lap, speed, position), a right-hand side panel (track map,
// standings, drift/boost meters, controls), the countdown lights, the
// banners (FINAL LAP, OVERTAKE, BRAKE, DRIFT), and the title and
// results screens. The HUD sits off the road, per the design brief.

import { CANVAS_W, CANVAS_H, HUD_H, PANEL_W, VIEW, LAPS, PALETTE } from './config.js';
import { formatTime, formatGap, SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_FINISH, SCREEN_PAUSED } from './race.js';
import { speedKmh } from './car.js';
import { brakeZoneAt } from './track.js';

const PANEL_X = CANVAS_W - PANEL_W;

/** Draw the HUD for the current screen over the world. */
export function drawHud(ctx, game) {
  const { race } = game;
  drawTopBar(ctx, race);
  drawSidePanel(ctx, game);
  if (race.screen === SCREEN_COUNTDOWN) drawCountdown(ctx, race);
  if (race.screen === SCREEN_RACE) drawRaceBanners(ctx, game);
  if (race.screen === SCREEN_TITLE) drawTitle(ctx, game);
  if (race.screen === SCREEN_FINISH) drawResults(ctx, race);
  if (race.screen === SCREEN_PAUSED) drawPaused(ctx);
}

/** Full-width top bar: timer + best lap | LAP | speed + position. */
function drawTopBar(ctx, race) {
  const player = race.cars[0];
  ctx.save();
  ctx.fillStyle = PALETTE.hudBg;
  ctx.fillRect(0, 0, CANVAS_W, HUD_H);
  ctx.fillStyle = PALETTE.hudGold;
  ctx.fillRect(0, HUD_H - 3, CANVAS_W, 3);
  ctx.textBaseline = 'alphabetic';
  // Left: title, race timer, best lap.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudGold;
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('RING OF FIRE GP', 14, 24);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('VOLCANO ISLAND  •  SUNSET GP  •  3 LAPS', 14, 43);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`TIME ${formatTime(race.raceTime)}`, 330, 24);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`BEST LAP ${formatTime(race.bestLap[0])}`, 330, 43);
  // Centre: the lap counter, big.
  ctx.textAlign = 'center';
  const lapShown = Math.min(race.laps[0] + 1, LAPS);
  ctx.fillStyle = race.laps[0] === LAPS - 1 ? PALETTE.hudGold : PALETTE.hudText;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`LAP ${lapShown}/${LAPS}`, CANVAS_W / 2 - 40, 34);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  const lapTime = race.raceTime - race.lapStart[0];
  ctx.fillText(`LAP TIME ${formatTime(lapTime)}`, CANVAS_W / 2 - 40, 50);
  // Right: speed and position, big.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${speedKmh(player)}`, CANVAS_W - 250, 34);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('km/h', CANVAS_W - 212, 34);
  const pos = race.positions[0];
  ctx.fillStyle = pos === 1 ? PALETTE.hudGold : PALETTE.hudText;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`P${pos}/4`, CANVAS_W - 130, 34);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  const gap = gapToLeader(race);
  ctx.fillText(gap === null ? 'LEADER' : `GAP ${formatGap(gap)}`, CANVAS_W - 130, 50);
  ctx.restore();
}

/** Seconds behind the leader (null when the player leads). */
function gapToLeader(race) {
  if (race.positions[0] === 1) return null;
  const leader = race.cars.findIndex((_, i) => race.positions[i] === 1);
  const gapUnits = race.progress[leader] - race.progress[0];
  return gapUnits / 260;
}

/** Right-hand panel: minimap, standings, meters, controls. */
function drawSidePanel(ctx, game) {
  const { race } = game;
  ctx.save();
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(PANEL_X, HUD_H, PANEL_W, CANVAS_H - HUD_H);
  ctx.fillStyle = PALETTE.hudLine;
  ctx.fillRect(PANEL_X, HUD_H, 2, CANVAS_H - HUD_H);
  let y = HUD_H + 10;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudGold;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('TRACK MAP', PANEL_X + 12, y + 8);
  y += 22;
  drawMinimap(ctx, race, PANEL_X + 12, y, PANEL_W - 24, 106);
  y += 118;
  ctx.fillStyle = PALETTE.hudGold;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('STANDINGS', PANEL_X + 12, y + 8);
  y += 22;
  const order = [0, 1, 2, 3].sort((a, b) => race.positions[a] - race.positions[b]);
  for (const i of order) {
    const car = race.cars[i];
    const gap = i === order[0] ? 'LEADER' : formatGap((race.progress[order[0]] - race.progress[i]) / 260);
    ctx.fillStyle = car.driver.color;
    ctx.fillRect(PANEL_X + 12, y - 2, 12, 12);
    ctx.fillStyle = i === 0 ? PALETTE.hudGold : PALETTE.hudText;
    ctx.font = `bold 13px system-ui, sans-serif`;
    ctx.fillText(`P${race.positions[i]}  ${car.driver.name}  ${car.driver.car}`, PANEL_X + 30, y + 9);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(gap, PANEL_X + PANEL_W - 12, y + 9);
    ctx.textAlign = 'left';
    y += 20;
  }
  y += 4;
  // Drift + boost meters.
  const player = race.cars[0];
  drawMeter(ctx, 'DRIFT', player.driftMeter, '#b26bff', PANEL_X + 12, y, PANEL_W - 24);
  y += 24;
  const boostFill = player.boostTimer > 0 ? 1 : (player.onBoost ? 0.8 : player.driftMeter);
  drawMeter(ctx, 'BOOST', boostFill, PALETTE.hudGold, PANEL_X + 12, y, PANEL_W - 24);
  y += 30;
  // Controls legend.
  ctx.fillStyle = PALETTE.hudGold;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('CONTROLS', PANEL_X + 12, y + 8);
  y += 20;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  const lines = [
    'UP / W  throttle    DOWN / S  brake',
    'LEFT / RIGHT steer   SPACE  drift',
    'P  pause    R  restart    CLICK  start',
    'Drift the S-curves, brake for the',
    'hairpin, ride the boost pads.',
  ];
  for (const line of lines) {
    ctx.fillText(line, PANEL_X + 12, y + 8);
    y += 15;
  }
  ctx.restore();
}

/** One labelled meter bar. */
function drawMeter(ctx, label, fill, color, x, y, w) {
  ctx.save();
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText(label, x, y + 9);
  ctx.fillStyle = '#0e0a14';
  ctx.fillRect(x, y + 14, w, 9);
  ctx.fillStyle = color;
  ctx.fillRect(x, y + 14, Math.max(0, Math.min(1, fill)) * w, 9);
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.strokeRect(x + 0.5, y + 14.5, w, 9);
  ctx.restore();
}

/** The whole circuit, shrunk, with live car dots and the start line. */
function drawMinimap(ctx, race, x, y, w, h) {
  const track = race.track;
  const b = track.bounds;
  const scale = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY));
  const ox = x + (w - (b.maxX - b.minX) * scale) / 2;
  const oy = y + (h - (b.maxY - b.minY) * scale) / 2;
  const px = (wx) => ox + (wx - b.minX) * scale;
  const py = (wy) => oy + (wy - b.minY) * scale;
  ctx.save();
  ctx.fillStyle = '#0e0a14';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  // Island blob.
  ctx.fillStyle = '#241a20';
  ctx.beginPath();
  ctx.ellipse(ox + (b.maxX - b.minX) * scale / 2, oy + (b.maxY - b.minY) * scale / 2,
    (b.maxX - b.minX) * scale / 2 - 4, (b.maxY - b.minY) * scale / 2 - 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Circuit.
  ctx.strokeStyle = PALETTE.hudText;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    if (i === 0) ctx.moveTo(px(s.x), py(s.y));
    else ctx.lineTo(px(s.x), py(s.y));
  });
  ctx.closePath();
  ctx.stroke();
  // Start line tick.
  const p0 = track.samples[0];
  ctx.strokeStyle = PALETTE.hudGold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px(p0.x) - 5, py(p0.y));
  ctx.lineTo(px(p0.x) + 5, py(p0.y));
  ctx.stroke();
  // Car dots, player on top.
  for (let i = 3; i >= 0; i -= 1) {
    const car = race.cars[i];
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.arc(px(car.x), py(car.y), i === 0 ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (i === 0) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Countdown lights: three reds, then green GO. */
function drawCountdown(ctx, race) {
  const n = Math.ceil(race.countdown);
  const label = n > 3 ? 'GET READY' : n === 0 ? 'GO!' : String(n);
  ctx.save();
  ctx.fillStyle = 'rgba(10,6,16,0.45)';
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = n === 0 ? PALETTE.hudGreen : PALETTE.hudText;
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText(label, VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h / 2 + 10);
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('3 LAPS  •  4 DRIVERS  •  RING OF FIRE GP', VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h / 2 + 48);
  // Lights row.
  const cx = VIEW.x + VIEW.w / 2;
  const cy = VIEW.y + VIEW.h / 2 - 78;
  for (let i = 0; i < 3; i += 1) {
    const lit = n <= 3 - i;
    ctx.fillStyle = lit ? '#ff3b30' : '#3a2f4d';
    ctx.beginPath();
    ctx.arc(cx - 44 + i * 44, cy, 15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** In-race banners: FINAL LAP, OVERTAKE, BRAKE, DRIFT, OFF TRACK. */
function drawRaceBanners(ctx, game) {
  const { race } = game;
  const player = race.cars[0];
  const cx = VIEW.x + VIEW.w / 2;
  ctx.save();
  ctx.textAlign = 'center';
  if (race.laps[0] === LAPS - 1 && race.raceTime > 2) {
    ctx.fillStyle = PALETTE.hudGold;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('FINAL LAP', cx, VIEW.y + 44);
  }
  if (race.overtakeFlash > 0) {
    ctx.globalAlpha = Math.min(1, race.overtakeFlash);
    ctx.fillStyle = PALETTE.hudGreen;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(race.overtakeText, cx, VIEW.y + 92);
    ctx.globalAlpha = 1;
  }
  const zone = brakeZoneAt(race.track, player.s + 260);
  if (zone && Math.abs(player.speed) > 190) {
    ctx.fillStyle = PALETTE.hudRed;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('BRAKE ZONE — EMBER HAIRPIN', cx, VIEW.y + VIEW.h - 18);
  } else if (player.onBoost) {
    ctx.fillStyle = PALETTE.hudGold;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('BOOST!', cx, VIEW.y + VIEW.h - 18);
  }
  if (player.drifting && player.driftMeter > 0.4) {
    ctx.fillStyle = '#d9b8ff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('DRIFT!', cx, VIEW.y + 132);
  }
  if (player.offTrack && !player.scraping) {
    ctx.fillStyle = '#e8b06a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('OFF TRACK — GRAVEL SLOWS YOU DOWN', cx, VIEW.y + VIEW.h - 44);
  }
  ctx.restore();
}

/** Title / attract screen: logo, circuit, controls, best lap. */
function drawTitle(ctx, game) {
  const { race } = game;
  ctx.save();
  ctx.fillStyle = 'rgba(12,7,20,0.82)';
  ctx.fillRect(0, HUD_H, CANVAS_W, CANVAS_H - HUD_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudGold;
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('RING OF FIRE GP', CANVAS_W / 2, HUD_H + 78);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('A 3-LAP SPRINT AROUND A VOLCANO  •  4 DRIVERS  •  DRIFT THE S-CURVES  •  RIDE THE BOOST PADS', CANVAS_W / 2, HUD_H + 108);
  // Circuit preview, left; how-to, right.
  drawMinimap(ctx, race, 90, HUD_H + 130, 420, 220);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  const lines = [
    ['STEER', 'LEFT / RIGHT or A / D'],
    ['THROTTLE', 'UP or W'],
    ['BRAKE', 'DOWN or S — brake early for the hairpin'],
    ['DRIFT', 'SPACE — tighter line, boost on exit'],
    ['PAUSE', 'P      RESTART  R'],
    ['GOAL', 'Beat VOLT, ASH and MAGMA over 3 laps'],
  ];
  let y = HUD_H + 150;
  for (const [k, v] of lines) {
    ctx.fillStyle = PALETTE.hudGold;
    ctx.fillText(k, 560, y);
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(v, 680, y);
    y += 28;
  }
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`BEST LAP ${formatTime(game.bestLapEver)}   •   CLICK OR PRESS ENTER TO RACE`, 560, y + 22);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  const blink = Math.floor(game.time * 2) % 2 === 0;
  if (blink) ctx.fillText('▶  PRESS ENTER OR CLICK TO RACE', CANVAS_W / 2, CANVAS_H - 28);
  ctx.restore();
}

/** Results screen: chequered flag, final time, best lap, standings. */
function drawResults(ctx, race) {
  const results = race.results || [];
  ctx.save();
  ctx.fillStyle = 'rgba(12,7,20,0.88)';
  ctx.fillRect(0, HUD_H, CANVAS_W, CANVAS_H - HUD_H);
  // Chequered strip.
  for (let i = 0; i < 32; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#111111' : '#f5f5f5';
    ctx.fillRect(40 + i * 37.5, HUD_H + 22, 37.5, 16);
  }
  const playerResult = results.find((r) => r.driver.id === 'you');
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudGold;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`FINISH — P${playerResult ? playerResult.rank : '?'}`, CANVAS_W / 2, HUD_H + 92);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(
    `FINAL TIME ${formatTime(race.finishTime || 0)}    •    BEST LAP ${formatTime(race.bestLap[0])}    •    ${race.winner ? `${race.winner.driver.name} WINS` : ''}`,
    CANVAS_W / 2, HUD_H + 126,
  );
  // Standings table.
  let y = HUD_H + 168;
  ctx.font = 'bold 17px system-ui, sans-serif';
  for (const r of results) {
    const row = r.totalTime === null
      ? `P${r.rank}   ${r.driver.name}  ${r.driver.car}    LAP ${r.laps}/${LAPS}`
      : `P${r.rank}   ${r.driver.name}  ${r.driver.car}    ${formatTime(r.totalTime)}     BEST ${formatTime(r.bestLap)}`;
    ctx.fillStyle = r.driver.id === 'you' ? PALETTE.hudGold : PALETTE.hudText;
    ctx.fillText(row, CANVAS_W / 2, y);
    y += 30;
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('PRESS R TO RACE AGAIN', CANVAS_W / 2, CANVAS_H - 30);
  ctx.restore();
}

/** Pause overlay. */
function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,7,20,0.6)';
  ctx.fillRect(0, HUD_H, CANVAS_W, CANVAS_H - HUD_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('PAUSED', CANVAS_W / 2, CANVAS_H / 2);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('P to resume  •  R to restart', CANVAS_W / 2, CANVAS_H / 2 + 34);
  ctx.restore();
}

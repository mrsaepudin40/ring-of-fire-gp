// RING OF FIRE GP — the Ring of Fire circuit.
// One job: turn the control points in config.js into a sampled closed
// spline (position, tangent, curvature, cumulative distance), answer
// "where on the track is this point?" for physics and AI, and derive the
// brake zones from the spline's own curvature plus the boost pads and
// checkpoints the race reads. No drawing lives here.

import { TRACK_POINTS, TRACK_HALF_WIDTH, BOOST_PADS } from './config.js';

const SAMPLE_STEP = 4;

/** Catmull-Rom interpolation of four points at t in [0, 1]. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled circuit once. Returns the track object the game uses. */
export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(4, Math.round(segLen / SAMPLE_STEP));
    for (let k = 0; k < steps; k += 1) {
      raw.push(catmullRom(p0, p1, p2, p3, k / steps));
    }
  }
  // Cumulative distance and tangent per sample.
  const samples = [];
  let total = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const prev = raw[(i - 1 + raw.length) % raw.length];
    const cur = raw[i];
    total += Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
    samples.push({ x: cur[0], y: cur[1], s: total, angle: 0, curve: 0 });
  }
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[(i - 1 + samples.length) % samples.length];
    const b = samples[(i + 1) % samples.length];
    samples[i].angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[(i - 6 + samples.length) % samples.length];
    const b = samples[(i + 6) % samples.length];
    let d = b.angle - a.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    samples[i].curve = d;
  }
  const length = total;
  // Normalise s so s = 0 is the start/finish line, on the bottom straight
  // nearest the second control point (950, 1230).
  let startIndex = 0;
  let startDist = Infinity;
  for (let i = 0; i < samples.length; i += 1) {
    const d = Math.hypot(samples[i].x - 950, samples[i].y - 1230);
    if (d < startDist) { startDist = d; startIndex = i; }
  }
  const ordered = [];
  for (let i = 0; i < samples.length; i += 1) {
    const src = samples[(startIndex + i) % samples.length];
    ordered.push({ x: src.x, y: src.y, angle: src.angle, curve: src.curve, s: 0 });
  }
  let acc = 0;
  for (let i = 0; i < ordered.length; i += 1) {
    const prev = ordered[(i - 1 + ordered.length) % ordered.length];
    acc += Math.hypot(ordered[i].x - prev.x, ordered[i].y - prev.y);
    ordered[i].s = acc;
  }
  const totalLength = acc;

  // Brake zones: where the spline bends hard, mark the approach. A zone
  // starts 280 units before the apex and ends at the apex; only the two
  // sharpest corners earn a zone, so the HUD warning stays meaningful.
  const apexes = [];
  for (let i = 0; i < ordered.length; i += 1) {
    const c = Math.abs(ordered[i].curve);
    if (c > 0.055) apexes.push({ index: i, curve: c });
  }
  apexes.sort((a, b) => b.curve - a.curve);
  const brakeZones = [];
  const taken = [];
  for (const apex of apexes) {
    if (taken.some((t) => Math.abs(t - apex.index) < 120 || Math.abs(t - apex.index) > ordered.length - 120)) continue;
    taken.push(apex.index);
    const apexS = ordered[apex.index].s;
    const from = ((apexS - 280) % totalLength + totalLength) % totalLength;
    brakeZones.push({ from, to: apexS, apex: apexS, label: 'BRAKE ZONE' });
    if (brakeZones.length >= 2) break;
  }
  brakeZones.sort((a, b) => a.from - b.from);

  const boostPads = BOOST_PADS.map((p) => ({
    from: p.from * totalLength,
    to: p.to * totalLength,
    label: p.label,
  }));

  // World bounds, for the camera and the minimap.
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  for (const s of ordered) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  const bounds = { minX: minX - 160, maxX: maxX + 160, minY: minY - 160, maxY: maxY + 160 };

  return { samples: ordered, length: totalLength, halfWidth: TRACK_HALF_WIDTH, brakeZones, boostPads, bounds, startIndex };
}

/** Wrap a distance into [0, track.length). */
export function wrapS(track, s) {
  let v = s % track.length;
  if (v < 0) v += track.length;
  return v;
}

/** Sample index nearest distance `s` along the track. */
function indexAtS(track, s) {
  const target = wrapS(track, s);
  // Samples are ~4 units apart and ordered by s; binary search on s.
  let lo = 0;
  let hi = track.samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.samples[mid].s < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Position, tangent angle and curvature at distance `s` along the track. */
export function pointAtS(track, s) {
  const i = indexAtS(track, s);
  const a = track.samples[(i - 1 + track.samples.length) % track.samples.length];
  const b = track.samples[i];
  const span = (b.s - a.s + track.length) % track.length || 1;
  const t = Math.min(1, Math.max(0, (wrapS(track, s) - a.s + track.length) % track.length / span));
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: b.angle,
    curve: b.curve,
  };
}

/**
 * Where is (x, y) relative to the track? Returns the nearest sample's
 * distance `s`, the signed lateral offset (positive = left of travel),
 * and the distance to the centreline. The search walks outward from a
 * hint index, so a car moving at race speed stays cheap to locate.
 */
export function locateOnTrack(track, x, y, hintIndex) {
  const samples = track.samples;
  const n = samples.length;
  let best = hintIndex === undefined ? 0 : hintIndex;
  let bestD = Infinity;
  // Coarse sweep every 8th sample, then refine around the winner.
  for (let i = 0; i < n; i += 8) {
    const d = (samples[i].x - x) ** 2 + (samples[i].y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  for (let k = -10; k <= 10; k += 1) {
    const i = (best + k + n) % n;
    const d = (samples[i].x - x) ** 2 + (samples[i].y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  const s0 = samples[best];
  const nx = Math.cos(s0.angle + Math.PI / 2);
  const ny = Math.sin(s0.angle + Math.PI / 2);
  const lateral = (x - s0.x) * nx + (y - s0.y) * ny;
  return { s: s0.s, lateral, dist: Math.sqrt(bestD), index: best };
}

/** Is distance `s` inside any brake zone? Returns the zone or null. */
export function brakeZoneAt(track, s) {
  const v = wrapS(track, s);
  for (const z of track.brakeZones) {
    if (z.from <= z.to ? (v >= z.from && v <= z.to) : (v >= z.from || v <= z.to)) return z;
  }
  return null;
}

/** Is distance `s` on a boost pad? Returns the pad or null. */
export function boostPadAt(track, s) {
  const v = wrapS(track, s);
  for (const p of track.boostPads) {
    if (v >= p.from && v <= p.to) return p;
  }
  return null;
}

/** Curvature a short way ahead of `s` (how sharp the corner coming up is). */
export function curveAhead(track, s, ahead) {
  return pointAtS(track, s + ahead).curve;
}

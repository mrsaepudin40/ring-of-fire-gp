// RING OF FIRE GP — tuning, palette, circuit table and driver roster.
// One job: every number the rest of the game reads lives here, so a balance
// change is one edit and the dossier outline shows the design at a glance.

export const CANVAS_W = 1280;
export const CANVAS_H = 480;
export const HUD_H = 58;
export const PANEL_W = 220;
export const VIEW = { x: 0, y: HUD_H, w: CANVAS_W - PANEL_W, h: CANVAS_H - HUD_H };
export const LAPS = 3;
export const STEP = 1 / 60;

// World: a volcanic island, 2400 x 1600 units. The circuit is a closed
// Catmull-Rom loop through these control points (clockwise from the
// start/finish straight along the bottom). The hairpin bites in at the
// east edge, the S-curves snake across the north, the long Lava Straight
// runs west along the top, and Volcano View curls down the west side.
export const TRACK_POINTS = [
  [500, 1180],
  [950, 1230],
  [1450, 1210],
  [1850, 1080],
  [2110, 830],
  [2010, 560],
  [1750, 430],
  [1450, 330],
  [1150, 430],
  [800, 320],
  [480, 380],
  [300, 620],
  [280, 950],
  [350, 1120],
];
export const TRACK_HALF_WIDTH = 56;
export const TRACK_BARRIER = 18;

// Brake zones are derived from the spline curvature in track.js; these
// fractions of the total lap length place the two boost pads on the long
// Lava Straight, where a full-throttle run pays off.
export const BOOST_PADS = [
  { from: 0.615, to: 0.64, label: 'BOOST' },
  { from: 0.695, to: 0.72, label: 'BOOST' },
];

export const LOCATION_LABELS = [
  { x: 2075, y: 700, text: 'EMBER HAIRPIN', sub: 'brake late, turn in late' },
  { x: 1450, y: 210, text: 'S-CURVES', sub: 'drift the snake' },
  { x: 800, y: 200, text: 'LAVA STRAIGHT', sub: 'boost pads ahead' },
  { x: 150, y: 800, text: 'VOLCANO VIEW', sub: 'keep it pinned' },
  { x: 950, y: 1360, text: 'START / FINISH', sub: 'Ring of Fire GP' },
];

// The field: four cars that play differently. The player is balanced;
// VOLT is fastest but sloppy through the hairpin; ASH is steady; MAGMA
// is an aggressive blocker who weaves across the racing line.
export const DRIVERS = [
  { id: 'you', name: 'YOU', car: 'EMBER', color: '#ff5a1f', dark: '#b32d05', topSpeed: 306, accel: 235, grip: 1.0, style: 'balanced', number: '07' },
  { id: 'volt', name: 'VOLT', car: 'SURGE', color: '#19c2ff', dark: '#0a6d99', topSpeed: 316, accel: 228, grip: 0.94, style: 'sloppy', number: '21' },
  { id: 'ash', name: 'ASH', car: 'CINDER', color: '#ffc93c', dark: '#a67c00', topSpeed: 300, accel: 240, grip: 1.02, style: 'steady', number: '33' },
  { id: 'magma', name: 'MAGMA', car: 'SLAG', color: '#b26bff', dark: '#5f2ea6', topSpeed: 296, accel: 246, grip: 0.98, style: 'blocker', number: '88' },
];

// Physics tuning (units: world units, seconds).
export const PHYSICS = {
  maxSpeed: 316,
  accel: 235,
  brake: 420,
  reverseMax: 90,
  drag: 0.22,
  rollingDrag: 14,
  turnRate: 2.55,
  driftTurn: 1.85,
  driftGrip: 0.45,
  normalGrip: 6.5,
  driftMinSpeed: 100,
  driftMeterMax: 1.0,
  driftBoostTime: 1.15,
  driftBoostAccel: 190,
  gravelMaxFactor: 0.55,
  gravelAccelFactor: 0.5,
  scrapeSlow: 0.965,
  boostAccel: 260,
  boostMax: 348,
  // Rubber-band: the field stays within ~1-2 s for the whole race.
  rubberBand: 0.07,
  rubberBandGap: 260,
};

// Sunset palette: dark asphalt, gold kerbs, lava-glow runoff, teal sea.
export const PALETTE = {
  seaDeep: '#0b2a3a',
  sea: '#10455c',
  seaLight: '#17617a',
  sand: '#c98f4e',
  sandDark: '#a06a33',
  rock: '#3a2a26',
  rockLight: '#54403a',
  lava: '#ff6a00',
  lavaBright: '#ffb400',
  lavaGlow: 'rgba(255,106,0,0.35)',
  asphalt: '#2b2f38',
  asphaltDark: '#23262e',
  kerbRed: '#e33e2b',
  kerbWhite: '#f2ead8',
  lineWhite: '#e8e4d8',
  hudBg: '#14101c',
  hudPanel: '#1d1728',
  hudLine: '#3a2f4d',
  hudText: '#f5efe0',
  hudDim: '#a99ec2',
  hudGold: '#ffc93c',
  hudGreen: '#3ddc84',
  hudRed: '#ff4d4d',
};

// Lumen Rush — pilot a little light-ship through a neon asteroid field.
// Collect glowing lumen orbs for points, graze hazards for combo, dodge asteroids
// and mines. Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Lives the ship starts with. A hit costs one life; at zero the run ends. */
export const START_LIVES = 3;

/** Orbs to collect to clear a wave (plus 2 per wave after the first). */
export const ORBS_PER_WAVE = 8;
export const ORBS_PER_WAVE_EXTRA = 2;

/** Points for one orb, before the combo multiplier. */
export const ORB_POINTS = 100;
/** Points for one graze (a near miss on a hazard), before the combo multiplier. */
export const GRAZE_POINTS = 25;
/** Bonus points for clearing a wave, times the wave number just cleared. */
export const WAVE_CLEAR_BONUS = 500;

/** Seconds after a collect during which the next collect raises the combo. */
export const COMBO_WINDOW_MS = 2600;
/** The combo multiplier caps here (x8). */
export const COMBO_MAX = 8;
/** How much the combo multiplier grows per chained collect. */
export const COMBO_STEP = 1;

/** How close a hazard must pass (beyond a collision) to count as a graze. */
export const GRAZE_MARGIN = 22;

/** Seconds of invulnerability after losing a life. */
export const INVULNERABLE_SECONDS = 2.0;
/** Radius around the ship cleared of hazards when a life is lost. */
export const DEATH_CLEAR_RADIUS = 220;

/** Dash: burst speed, how long it lasts, and its cooldown. */
export const DASH = {
  speed: 980,
  duration: 0.18,
  cooldown: 1.1,
};

export const SHIP = {
  x: 640,
  y: 560,
  radius: 16,
  accel: 2600,
  maxSpeed: 430,
  drag: 2.4,
  trail: 14,
};

/** Asteroids drift across the field; each wave adds more and makes them faster. */
export const ASTEROID = {
  baseCount: 5,
  perWave: 2,
  maxCount: 22,
  minSpeed: 55,
  maxSpeed: 120,
  speedPerWave: 9,
  minRadius: 18,
  maxRadius: 42,
};

/** Mines drift slowly and pulse; each wave adds a few more. */
export const MINE = {
  baseCount: 2,
  perWave: 1,
  maxCount: 10,
  minSpeed: 18,
  maxSpeed: 42,
  radius: 20,
  pulsePeriod: 1.6,
};

/** Orbs drift gently and glow; the field always holds this many uncollected. */
export const ORB = {
  fieldCount: 6,
  radius: 13,
  collectRadius: 34,
  minSpeed: 12,
  maxSpeed: 34,
  bobPeriod: 2.2,
};

export const POOL_SIZE = 128;

export const PALETTE = {
  backdrop: '#05010f',
  spaceTop: '#0a0624',
  spaceBottom: '#020108',
  nebulaA: 'rgba(88, 28, 180, 0.20)',
  nebulaB: 'rgba(16, 120, 160, 0.16)',
  nebulaC: 'rgba(190, 30, 120, 0.13)',
  star: '#ffffff',
  grid: 'rgba(90, 60, 200, 0.10)',
  ship: '#7df9ff',
  shipCore: '#e8feff',
  shipGlow: 'rgba(125, 249, 255, 0.35)',
  trail: 'rgba(125, 249, 255, 0.5)',
  orb: '#ffe14d',
  orbCore: '#fffbe0',
  orbGlow: 'rgba(255, 225, 77, 0.4)',
  asteroid: '#8a7fd0',
  asteroidDark: '#4a3d8a',
  asteroidEdge: '#c9b8ff',
  mine: '#ff4d6d',
  mineCore: '#ffd6de',
  mineGlow: 'rgba(255, 77, 109, 0.4)',
  panel: 'rgba(8, 4, 28, 0.92)',
  panelEdge: '#7df9ff',
  text: '#f2f6ff',
  muted: '#aab4e0',
  gold: '#ffe14d',
  danger: '#ff4d6d',
  combo: '#ff9df5',
  good: '#7dffa8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lumen-rush.best-score';

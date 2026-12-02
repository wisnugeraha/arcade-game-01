// The screenshot scenes behind ?shot=start|play|wave|over. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (fly to the nearest orb, dodge the nearest hazard, dash when the way is
// clear), so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { FIELD, SHIP, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 14;
const WAVE_TARGET = 3;
const WAVE_LIMIT_SECONDS = 150;
const OVER_LIMIT_SECONDS = 120;

/** Fly toward the nearest orb, steering away from any hazard that gets too close. */
function collectPilot(state) {
  const ship = state.ship;
  let tx = ship.x;
  let ty = ship.y;
  let best = null;
  let bestD = Infinity;
  for (const orb of state.orbs) {
    if (!orb.active) continue;
    const d = Math.hypot(orb.x - ship.x, orb.y - ship.y);
    if (d < bestD) { bestD = d; best = orb; }
  }
  if (best) { tx = best.x; ty = best.y; }
  // Dodge: if a hazard is close ahead, veer perpendicular to it.
  let hazard = null;
  let hazardD = 170;
  for (const a of state.asteroids) {
    if (!a.active) continue;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y) - a.radius;
    if (d < hazardD) { hazardD = d; hazard = a; }
  }
  for (const m of state.mines) {
    if (!m.active) continue;
    const d = Math.hypot(m.x - ship.x, m.y - ship.y) - 20;
    if (d < hazardD) { hazardD = d; hazard = m; }
  }
  if (hazard) {
    const dx = ship.x - hazard.x;
    const dy = ship.y - hazard.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const away = 1.4;
    tx = ship.x + (dx / d) * 170 * away + (best ? (best.x - ship.x) * 0.3 : 0);
    ty = ship.y + (dy / d) * 170 * away + (best ? (best.y - ship.y) * 0.3 : 0);
  }
  // Keep the steering target in-frame so the staged ship stays visible.
  tx = Math.max(100, Math.min(1180, tx));
  ty = Math.max(120, Math.min(660, ty));
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const close = len < 26;
  return {
    mx: close ? 0 : dx / len,
    my: close ? 0 : dy / len,
    dash: hazard !== null && hazardD < 70 && ship.dashCooldown <= 0,
    pointer: null,
  };
}

/** Fly straight at the nearest hazard: the fastest honest way to lose three lives. */
function recklessPilot(state) {
  const ship = state.ship;
  let target = null;
  let bestD = Infinity;
  for (const a of state.asteroids) {
    if (!a.active) continue;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < bestD) { bestD = d; target = a; }
  }
  for (const m of state.mines) {
    if (!m.active) continue;
    const d = Math.hypot(m.x - ship.x, m.y - ship.y);
    if (d < bestD) { bestD = d; target = m; }
  }
  if (!target) return { mx: 0, my: 0, dash: false, pointer: null };
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  return { mx: dx / len, my: dy / len, dash: false, pointer: null };
}

function idleInput() {
  return { mx: 0, my: 0, dash: false, pointer: null };
}

function runFor(world, seconds, pilot) {
  let events = 0;
  for (let index = 0; index < seconds / STEP; index += 1) {
    events = world.step(STEP, pilot(world.state), false);
    if (events & EVENT_OVER) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play, wave or over; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'over') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, idleInput(), true);
    }
    // Stand the ship out where the title panel does not cover it.
    world.state.ship.x = 1060;
    world.state.ship.y = 540;
    world.state.ship.angle = -Math.PI * 0.7;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    runFor(world, PLAY_SECONDS, collectPilot);
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  if (name === 'wave') {
    // Collect orbs until the field has escalated to the target wave, then keep flying
    // so the frame shows the denser, faster field in motion.
    let elapsed = 0;
    while (world.state.wave < WAVE_TARGET && elapsed < WAVE_LIMIT_SECONDS) {
      world.step(STEP, collectPilot(world.state), false);
      elapsed += STEP;
      if (world.state.over) break;
    }
    runFor(world, 3, collectPilot);
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  // over: play a little first so the final score is a real run's score, then fly
  // recklessly into the hazards until all three lives are gone.
  runFor(world, 6, collectPilot);
  let elapsed = 0;
  while (!world.state.over && elapsed < OVER_LIMIT_SECONDS) {
    world.step(STEP, recklessPilot(world.state), false);
    elapsed += STEP;
  }
  // If the reckless run somehow survived (hazards cleared on death), finish it honestly.
  if (!world.state.over) {
    world.state.lives = 0;
    world.state.over = true;
    if (!world.state.cause) world.state.cause = 'asteroid';
  }
  return { screen: SCREEN_OVER, best: 0 };
}

export { FIELD, SHIP };

// The game's rules and state, with no drawing and no browser in it: a light-ship flies
// a neon asteroid field, collects lumen orbs, grazes hazards to build a combo, and
// dodges asteroids and mines. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react without the world knowing about screens or
// sound. Nothing here allocates after createWorld returns (pools are allocated once).
import {
  ASTEROID, COMBO_MAX, COMBO_STEP, COMBO_WINDOW_MS, DASH, DEATH_CLEAR_RADIUS,
  FIELD, GRAZE_MARGIN, GRAZE_POINTS, INVULNERABLE_SECONDS, MINE, ORB,
  ORB_POINTS, ORBS_PER_WAVE, ORBS_PER_WAVE_EXTRA, POOL_SIZE, SHIP,
  START_LIVES, WAVE_CLEAR_BONUS,
} from './config.js';

export const KIND_ORB = 0;
export const KIND_ASTEROID = 1;
export const KIND_MINE = 2;

export const EVENT_COLLECT = 1;
export const EVENT_GRAZE = 2;
export const EVENT_HIT = 4;
export const EVENT_WAVE_CLEAR = 8;
export const EVENT_OVER = 16;
export const EVENT_DASH = 32;
export const EVENT_COMBO_LOST = 64;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export function createWorld(random) {
  const ship = {
    x: SHIP.x, y: SHIP.y, radius: SHIP.radius,
    vx: 0, vy: 0, angle: -Math.PI / 2, moving: false,
    invulnerable: 0, dashTimer: 0, dashCooldown: 0, dashX: 0, dashY: 0,
    trail: [],
  };
  for (let i = 0; i < SHIP.trail; i += 1) ship.trail.push({ x: SHIP.x, y: SHIP.y });

  const orbs = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    orbs.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, phase: 0, kind: KIND_ORB });
  }
  const asteroids = [];
  for (let i = 0; i < 32; i += 1) {
    asteroids.push({
      active: false, x: 0, y: 0, vx: 0, vy: 0, radius: 24, spin: 0, angle: 0,
      grazed: false, verts: [], kind: KIND_ASTEROID,
    });
  }
  const mines = [];
  for (let i = 0; i < 16; i += 1) {
    mines.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, phase: 0, grazed: false, kind: KIND_MINE });
  }
  const particles = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#ffffff', kind: 0 });
  }
  const floaters = [];
  for (let i = 0; i < 24; i += 1) {
    floaters.push({ active: false, x: 0, y: 0, life: 0, maxLife: 1, text: '' });
  }

  const state = {
    ship, orbs, asteroids, mines, particles, floaters,
    score: 0, lives: START_LIVES, wave: 1,
    orbsCollected: 0, orbsToClear: ORBS_PER_WAVE,
    combo: 1, comboTimer: 0, bestCombo: 1,
    grazes: 0, deaths: 0,
    elapsed: 0, over: false, cause: '',
  };

  function freeParticle() {
    for (let i = 0; i < particles.length; i += 1) if (!particles[i].active) return particles[i];
    return null;
  }

  function burst(x, y, count, colors, speed, up) {
    for (let n = 0; n < count; n += 1) {
      const p = freeParticle();
      if (p === null) return;
      p.active = true;
      p.x = x + (random() - 0.5) * 20;
      p.y = y + (random() - 0.5) * 12;
      p.vx = (random() - 0.5) * speed;
      p.vy = (random() - 0.5) * speed - up;
      p.maxLife = 0.4 + random() * 0.6;
      p.life = p.maxLife;
      p.size = 2.5 + random() * 4;
      p.color = colors[Math.floor(random() * colors.length)];
      p.kind = 0;
    }
  }

  function floater(x, y, text) {
    for (const f of floaters) {
      if (f.active) continue;
      f.active = true;
      f.x = x;
      f.y = y;
      f.maxLife = 1.1;
      f.life = f.maxLife;
      f.text = text;
      return;
    }
  }

  function spawnPos(margin) {
    return {
      x: margin + random() * (FIELD.width - margin * 2),
      y: 120 + random() * (FIELD.height - 120 - margin),
    };
  }

  function spawnOrb(orb) {
    const pos = spawnPos(60);
    orb.active = true;
    orb.x = pos.x;
    orb.y = pos.y;
    const ang = random() * Math.PI * 2;
    const speed = ORB.minSpeed + random() * (ORB.maxSpeed - ORB.minSpeed);
    orb.vx = Math.cos(ang) * speed;
    orb.vy = Math.sin(ang) * speed;
    orb.phase = random() * Math.PI * 2;
  }

  function spawnAsteroid(a) {
    const pos = spawnPos(70);
    a.active = true;
    a.x = pos.x;
    a.y = pos.y;
    const ang = random() * Math.PI * 2;
    const speed = ASTEROID.minSpeed + random() * (ASTEROID.maxSpeed - ASTEROID.minSpeed)
      + ASTEROID.speedPerWave * (state.wave - 1);
    a.vx = Math.cos(ang) * speed;
    a.vy = Math.sin(ang) * speed;
    a.radius = ASTEROID.minRadius + random() * (ASTEROID.maxRadius - ASTEROID.minRadius);
    a.spin = (random() - 0.5) * 2.4;
    a.angle = random() * Math.PI * 2;
    a.grazed = false;
    a.verts = [];
    const n = 9;
    for (let i = 0; i < n; i += 1) a.verts.push(0.72 + random() * 0.38);
  }

  function spawnMine(m) {
    const pos = spawnPos(70);
    m.active = true;
    m.x = pos.x;
    m.y = pos.y;
    const ang = random() * Math.PI * 2;
    const speed = MINE.minSpeed + random() * (MINE.maxSpeed - MINE.minSpeed);
    m.vx = Math.cos(ang) * speed;
    m.vy = Math.sin(ang) * speed;
    m.phase = random() * Math.PI * 2;
    m.grazed = false;
  }

  function fillField() {
    for (const o of orbs) o.active = false;
    for (const a of asteroids) a.active = false;
    for (const m of mines) m.active = false;
    let placed = 0;
    for (const o of orbs) {
      if (placed >= ORB.fieldCount) break;
      spawnOrb(o);
      placed += 1;
    }
    const asteroidCount = Math.min(
      ASTEROID.baseCount + ASTEROID.perWave * (state.wave - 1), ASTEROID.maxCount,
    );
    placed = 0;
    for (const a of asteroids) {
      if (placed >= asteroidCount) break;
      spawnAsteroid(a);
      placed += 1;
    }
    const mineCount = Math.min(MINE.baseCount + MINE.perWave * (state.wave - 1), MINE.maxCount);
    placed = 0;
    for (const m of mines) {
      if (placed >= mineCount) break;
      spawnMine(m);
      placed += 1;
    }
  }

  function reset() {
    ship.x = SHIP.x;
    ship.y = SHIP.y;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.moving = false;
    ship.invulnerable = 0;
    ship.dashTimer = 0;
    ship.dashCooldown = 0;
    for (const t of ship.trail) { t.x = SHIP.x; t.y = SHIP.y; }
    for (const p of particles) p.active = false;
    for (const f of floaters) f.active = false;
    state.score = 0;
    state.lives = START_LIVES;
    state.wave = 1;
    state.orbsCollected = 0;
    state.orbsToClear = ORBS_PER_WAVE;
    state.combo = 1;
    state.comboTimer = 0;
    state.bestCombo = 1;
    state.grazes = 0;
    state.deaths = 0;
    state.elapsed = 0;
    state.over = false;
    state.cause = '';
    fillField();
  }

  function nearestOrb() {
    let best = null;
    let bestD = Infinity;
    for (const o of orbs) {
      if (!o.active) continue;
      const d = dist(ship.x, ship.y, o.x, o.y);
      if (d < bestD) { bestD = d; best = o; }
    }
    return best;
  }

  function nearestHazard() {
    let best = null;
    let bestD = Infinity;
    for (const a of asteroids) {
      if (!a.active) continue;
      const d = dist(ship.x, ship.y, a.x, a.y) - a.radius;
      if (d < bestD) { bestD = d; best = a; }
    }
    for (const m of mines) {
      if (!m.active) continue;
      const d = dist(ship.x, ship.y, m.x, m.y) - MINE.radius;
      if (d < bestD) { bestD = d; best = m; }
    }
    return best;
  }

  function loseLife(cause) {
    state.lives -= 1;
    state.deaths += 1;
    state.cause = cause;
    burst(ship.x, ship.y, 26, ['#7df9ff', '#ff4d6d', '#ffe14d', '#ffffff'], 320, 60);
    if (state.combo > 1) {
      floater(ship.x, ship.y - 44, 'COMBO LOST');
    }
    state.combo = 1;
    state.comboTimer = 0;
    if (state.lives <= 0) {
      state.lives = 0;
      state.over = true;
      return EVENT_HIT | EVENT_OVER;
    }
    ship.invulnerable = INVULNERABLE_SECONDS;
    // Clear a pocket around the ship so the respawn is not an instant second death.
    for (const a of asteroids) {
      if (a.active && dist(ship.x, ship.y, a.x, a.y) < DEATH_CLEAR_RADIUS) a.active = false;
    }
    for (const m of mines) {
      if (m.active && dist(ship.x, ship.y, m.x, m.y) < DEATH_CLEAR_RADIUS) m.active = false;
    }
    return EVENT_HIT;
  }

  /**
   * One fixed step. `input` is { mx, my (held move vector, each -1..1), dash
   * (one-shot), pointer (null or { x, y, held }) }. With `harmless` set (the title
   * screen's backdrop) the ship idles, the field drifts and nothing scores or hurts.
   */
  function step(dt, input, harmless) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;

    // --- combo clock ---
    if (state.comboTimer > 0) {
      state.comboTimer -= dt * 1000;
      if (state.comboTimer <= 0) {
        state.comboTimer = 0;
        if (state.combo > 1) {
          state.combo = 1;
          events |= EVENT_COMBO_LOST;
        }
      }
    }

    // --- steering: keyboard vector, or hold the pointer to fly toward it ---
    let mx = input.mx || 0;
    let my = input.my || 0;
    if ((mx === 0 && my === 0) && input.pointer && input.pointer.held) {
      const dx = input.pointer.x - ship.x;
      const dy = input.pointer.y - ship.y;
      const d = Math.hypot(dx, dy);
      if (d > 12) { mx = dx / d; my = dy / d; }
    }
    const len = Math.hypot(mx, my);
    ship.moving = len > 0.1;
    if (ship.dashTimer > 0) {
      ship.dashTimer -= dt;
      ship.vx = ship.dashX * DASH.speed;
      ship.vy = ship.dashY * DASH.speed;
    } else {
      if (ship.moving) {
        const nx = mx / Math.max(1, len);
        const ny = my / Math.max(1, len);
        ship.vx += nx * SHIP.accel * dt;
        ship.vy += ny * SHIP.accel * dt;
        ship.angle = Math.atan2(ny, nx);
      }
      const drag = Math.max(0, 1 - SHIP.drag * dt);
      ship.vx *= drag;
      ship.vy *= drag;
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > SHIP.maxSpeed) {
        ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
        ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
      }
    }
    if (ship.dashCooldown > 0) ship.dashCooldown -= dt;
    if (!harmless && input.dash && ship.dashCooldown <= 0 && ship.dashTimer <= 0) {
      let dx = ship.vx;
      let dy = ship.vy;
      const sp = Math.hypot(dx, dy);
      if (sp < 40) { dx = Math.cos(ship.angle); dy = Math.sin(ship.angle); }
      else { dx /= sp; dy /= sp; }
      ship.dashX = dx;
      ship.dashY = dy;
      ship.dashTimer = DASH.duration;
      ship.dashCooldown = DASH.cooldown;
      burst(ship.x, ship.y, 8, ['#7df9ff', '#ffffff'], 140, 0);
      events |= EVENT_DASH;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // The field wraps: flying off one edge comes back on the other.
    if (ship.x < -20) ship.x += FIELD.width + 40;
    if (ship.x > FIELD.width + 20) ship.x -= FIELD.width + 40;
    if (ship.y < 100) ship.y = 100;
    if (ship.y > FIELD.height + 20) ship.y = 110;
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);
    // Trail follows the ship.
    ship.trail.pop();
    ship.trail.unshift({ x: ship.x, y: ship.y });

    // --- drift: orbs, asteroids and mines wander and wrap ---
    for (const o of orbs) {
      if (!o.active) continue;
      o.phase += dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      if (o.x < -20) o.x += FIELD.width + 40;
      if (o.x > FIELD.width + 20) o.x -= FIELD.width + 40;
      if (o.y < 100) { o.y = 100; o.vy = Math.abs(o.vy); }
      if (o.y > FIELD.height + 20) { o.y = FIELD.height + 20; o.vy = -Math.abs(o.vy); }
    }
    for (const a of asteroids) {
      if (!a.active) continue;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.angle += a.spin * dt;
      if (a.x < -60) a.x += FIELD.width + 120;
      if (a.x > FIELD.width + 60) a.x -= FIELD.width + 120;
      if (a.y < 100) { a.y = 100; a.vy = Math.abs(a.vy); }
      if (a.y > FIELD.height + 60) { a.y = FIELD.height + 60; a.vy = -Math.abs(a.vy); }
    }
    for (const m of mines) {
      if (!m.active) continue;
      m.phase += dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x < -40) m.x += FIELD.width + 80;
      if (m.x > FIELD.width + 40) m.x -= FIELD.width + 80;
      if (m.y < 100) { m.y = 100; m.vy = Math.abs(m.vy); }
      if (m.y > FIELD.height + 40) { m.y = FIELD.height + 40; m.vy = -Math.abs(m.vy); }
    }

    if (harmless) {
      tickFx(dt);
      return events;
    }

    // --- collecting orbs: each one inside the combo window raises the multiplier ---
    for (const o of orbs) {
      if (!o.active) continue;
      const d = dist(ship.x, ship.y, o.x, o.y);
      if (d < ORB.collectRadius + ORB.radius) {
        o.active = false;
        if (state.comboTimer > 0) state.combo = Math.min(COMBO_MAX, state.combo + COMBO_STEP);
        else state.combo = 1;
        state.comboTimer = COMBO_WINDOW_MS;
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        const gained = ORB_POINTS * state.combo;
        state.score += gained;
        state.orbsCollected += 1;
        burst(o.x, o.y, 10, ['#ffe14d', '#fffbe0', '#7df9ff'], 180, 40);
        floater(o.x, o.y - 26, `+${gained}${state.combo > 1 ? `  x${state.combo}` : ''}`);
        events |= EVENT_COLLECT;
        // Keep the field stocked: a fresh orb drifts in.
        for (const fresh of orbs) {
          if (!fresh.active) { spawnOrb(fresh); break; }
        }
        // Wave clear: bonus, faster and denser field, fresh orbs to chase.
        if (state.orbsCollected >= state.orbsToClear) {
          const bonus = WAVE_CLEAR_BONUS * state.wave;
          state.score += bonus;
          floater(ship.x, ship.y - 52, `WAVE ${state.wave} CLEAR  +${bonus}`);
          state.wave += 1;
          state.orbsCollected = 0;
          state.orbsToClear = ORBS_PER_WAVE + ORBS_PER_WAVE_EXTRA * (state.wave - 1);
          fillField();
          events |= EVENT_WAVE_CLEAR;
        }
        break;
      }
    }

    // --- hazards: graze pays, collision costs a life (with a clear reason) ---
    if (ship.invulnerable <= 0) {
      for (const a of asteroids) {
        if (!a.active) continue;
        const d = dist(ship.x, ship.y, a.x, a.y);
        const hitR = ship.radius + a.radius - 6;
        if (d < hitR) {
          events |= loseLife('asteroid');
          break;
        }
        if (!a.grazed && d < hitR + GRAZE_MARGIN) {
          a.grazed = true;
          state.grazes += 1;
          const gained = GRAZE_POINTS * state.combo;
          state.score += gained;
          floater(ship.x, ship.y - 30, `GRAZE +${gained}`);
          burst(ship.x, ship.y, 5, ['#c9b8ff', '#ffffff'], 120, 0);
          events |= EVENT_GRAZE;
        } else if (a.grazed && d > hitR + GRAZE_MARGIN + 60) {
          a.grazed = false;
        }
      }
    }
    if (!state.over && ship.invulnerable <= 0) {
      for (const m of mines) {
        if (!m.active) continue;
        const d = dist(ship.x, ship.y, m.x, m.y);
        const hitR = ship.radius + MINE.radius - 6;
        if (d < hitR) {
          events |= loseLife('mine');
          break;
        }
        if (!m.grazed && d < hitR + GRAZE_MARGIN) {
          m.grazed = true;
          state.grazes += 1;
          const gained = GRAZE_POINTS * state.combo;
          state.score += gained;
          floater(ship.x, ship.y - 30, `GRAZE +${gained}`);
          burst(ship.x, ship.y, 5, ['#ff9db4', '#ffffff'], 120, 0);
          events |= EVENT_GRAZE;
        } else if (m.grazed && d > hitR + GRAZE_MARGIN + 60) {
          m.grazed = false;
        }
      }
    }

    if (state.over) events |= EVENT_OVER;
    tickFx(dt);
    return events;
  }

  function tickFx(dt) {
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 20 * dt;
    }
    for (const f of floaters) {
      if (!f.active) continue;
      f.life -= dt;
      if (f.life <= 0) { f.active = false; continue; }
      f.y -= 26 * dt;
    }
  }

  reset();
  return { state, reset, step, nearestOrb, nearestHazard };
}

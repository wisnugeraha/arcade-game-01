// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Everything is drawn with canvas shapes: a neon starfield with nebulae, a
// glowing light-ship with a trail, pulsing lumen orbs, jagged asteroids, spiked mines,
// particles, the HUD (score at the top, lives in a corner, wave number) and the panels.
import {
  ASTEROID, COMBO_WINDOW_MS, FIELD, FONT, MINE, ORB, PALETTE, SHIP,
  START_LIVES,
} from './config.js';
import { KIND_ASTEROID, KIND_MINE, KIND_ORB } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline = 'alphabetic') {
    const key = 'b' + size;
    if (!fonts.has(key)) fonts.set(key, `bold ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }
  function textPlain(value, x, y, size, color, align, baseline = 'alphabetic') {
    const key = 'p' + size;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }
  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }
  function glowCircle(x, y, r, core, glowColor) {
    const grad = context.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0, core);
    grad.addColorStop(0.35, glowColor);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = grad;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  // ---- scenery ----

  function drawScenery(state) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.spaceTop);
    grad.addColorStop(1, PALETTE.spaceBottom);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Nebulae: three slow-breathing colour clouds.
    const breathe = 1 + Math.sin(state.elapsed * 0.4) * 0.08;
    const nebA = context.createRadialGradient(300, 220, 20, 300, 220, 320 * breathe);
    nebA.addColorStop(0, PALETTE.nebulaA);
    nebA.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = nebA;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const nebB = context.createRadialGradient(1020, 480, 20, 1020, 480, 300 * breathe);
    nebB.addColorStop(0, PALETTE.nebulaB);
    nebB.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = nebB;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const nebC = context.createRadialGradient(760, 140, 20, 760, 140, 220 * breathe);
    nebC.addColorStop(0, PALETTE.nebulaC);
    nebC.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = nebC;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Starfield, fixed by index so it never jumps; a few stars twinkle.
    for (let i = 0; i < 130; i += 1) {
      const sx = (i * 173 + 41) % FIELD.width;
      const sy = 80 + ((i * 97 + 23) % (FIELD.height - 90));
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(state.elapsed * 1.4 + i * 1.7));
      context.globalAlpha = tw;
      const s = i % 9 === 0 ? 2.6 : 1.6;
      context.fillStyle = i % 5 === 0 ? '#c9d6ff' : PALETTE.star;
      context.fillRect(sx, sy, s, s);
    }
    context.globalAlpha = 1;
    // Faint perspective grid on the lower field, drifting slowly.
    context.strokeStyle = PALETTE.grid;
    context.lineWidth = 1;
    for (let gx = 0; gx <= FIELD.width; gx += 80) {
      context.beginPath();
      context.moveTo(gx, 90);
      context.lineTo(gx, FIELD.height);
      context.stroke();
    }
    for (let gy = 170; gy <= FIELD.height; gy += 90) {
      context.beginPath();
      context.moveTo(0, gy + ((state.elapsed * 8) % 90) * 0.2);
      context.lineTo(FIELD.width, gy + ((state.elapsed * 8) % 90) * 0.2);
      context.stroke();
    }
  }

  // ---- entities ----

  function drawOrb(orb, state) {
    const bob = Math.sin(orb.phase * ORB.bobPeriod) * 3;
    const pulse = 1 + Math.sin(orb.phase * 3) * 0.12;
    glowCircle(orb.x, orb.y + bob, ORB.radius * 3.4 * pulse, PALETTE.orbCore, PALETTE.orbGlow);
    circle(orb.x, orb.y + bob, ORB.radius * 0.55, PALETTE.orbCore);
    // Four sparkle ticks around the orb.
    context.strokeStyle = 'rgba(255, 225, 77, 0.9)';
    context.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const a = orb.phase + (i * Math.PI) / 2;
      const r0 = ORB.radius * 0.95;
      const r1 = ORB.radius * 1.35;
      context.beginPath();
      context.moveTo(orb.x + Math.cos(a) * r0, orb.y + bob + Math.sin(a) * r0);
      context.lineTo(orb.x + Math.cos(a) * r1, orb.y + bob + Math.sin(a) * r1);
      context.stroke();
    }
    void state;
  }

  function drawAsteroid(a) {
    // Glow warning ring: the eye lands on the nearest threat first.
    glowCircle(a.x, a.y, a.radius * 1.7, 'rgba(140, 120, 220, 0.12)', 'rgba(140, 120, 220, 0.08)');
    context.save();
    context.translate(a.x, a.y);
    context.rotate(a.angle);
    context.fillStyle = PALETTE.asteroidDark;
    context.strokeStyle = PALETTE.asteroidEdge;
    context.lineWidth = 2;
    context.beginPath();
    const n = a.verts.length;
    for (let i = 0; i < n; i += 1) {
      const ang = (i / n) * Math.PI * 2;
      const r = a.radius * a.verts[i];
      if (i === 0) context.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
      else context.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    context.closePath();
    context.fill();
    context.stroke();
    // Crater dots.
    context.fillStyle = PALETTE.asteroid;
    circle(-a.radius * 0.3, -a.radius * 0.2, a.radius * 0.18, PALETTE.asteroid);
    circle(a.radius * 0.35, a.radius * 0.25, a.radius * 0.13, PALETTE.asteroid);
    context.restore();
  }

  function drawMine(m) {
    const pulse = 1 + Math.sin(m.phase * (Math.PI * 2 / MINE.pulsePeriod)) * 0.14;
    glowCircle(m.x, m.y, MINE.radius * 3.2 * pulse, PALETTE.mineCore, PALETTE.mineGlow);
    // Spikes.
    context.strokeStyle = PALETTE.mine;
    context.lineWidth = 3;
    context.lineCap = 'round';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + m.phase * 0.3;
      context.beginPath();
      context.moveTo(m.x + Math.cos(a) * MINE.radius * 0.8, m.y + Math.sin(a) * MINE.radius * 0.8);
      context.lineTo(m.x + Math.cos(a) * MINE.radius * 1.5, m.y + Math.sin(a) * MINE.radius * 1.5);
      context.stroke();
    }
    circle(m.x, m.y, MINE.radius * 0.85, PALETTE.mine);
    circle(m.x, m.y, MINE.radius * 0.45, PALETTE.mineCore);
    // Blinking warning dot.
    if (Math.sin(m.phase * 6) > 0) circle(m.x, m.y, 4, '#ffffff');
  }

  function drawShip(ship, state) {
    // Trail: fading ribbon behind the ship.
    for (let i = ship.trail.length - 1; i >= 1; i -= 1) {
      const t = ship.trail[i];
      const f = 1 - i / ship.trail.length;
      context.globalAlpha = f * 0.5;
      circle(t.x, t.y, 3 + f * 5, PALETTE.trail);
    }
    context.globalAlpha = 1;
    const cx = ship.x;
    const cy = ship.y;
    glowCircle(cx, cy, 52, 'rgba(125, 249, 255, 0.25)', PALETTE.shipGlow);
    // Invulnerability blink: the ship flashes while it cannot be hit.
    if (ship.invulnerable > 0 && Math.floor(ship.invulnerable * 10) % 2 === 0) return;
    const dashing = ship.dashTimer > 0;
    context.save();
    context.translate(cx, cy);
    context.rotate(ship.angle);
    const flame = dashing ? 26 : 12 + Math.sin(state.elapsed * 22) * 3;
    // Engine flame.
    context.fillStyle = dashing ? '#ffffff' : '#ffb347';
    context.beginPath();
    context.moveTo(-14, -5);
    context.lineTo(-14 - flame, 0);
    context.lineTo(-14, 5);
    context.closePath();
    context.fill();
    // Hull: a sleek dart.
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(22, 0);
    context.lineTo(-12, -13);
    context.lineTo(-6, 0);
    context.lineTo(-12, 13);
    context.closePath();
    context.fill();
    // Wing fins.
    context.fillStyle = '#2fa8c9';
    context.beginPath();
    context.moveTo(-4, -8);
    context.lineTo(-18, -20);
    context.lineTo(-14, -4);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(-4, 8);
    context.lineTo(-18, 20);
    context.lineTo(-14, 4);
    context.closePath();
    context.fill();
    // Cockpit.
    circle(6, 0, 5, PALETTE.shipCore);
    context.restore();
    // Dash cooldown ring while recharging.
    if (ship.dashCooldown > 0 && ship.dashTimer <= 0) {
      context.strokeStyle = 'rgba(125, 249, 255, 0.35)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(cx, cy, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - ship.dashCooldown / 1.1));
      context.stroke();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      circle(p.x, p.y, p.size, p.color);
    }
    context.globalAlpha = 1;
    for (const f of state.floaters) {
      if (!f.active) continue;
      context.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
      text(f.text, f.x, f.y, 19, '#fffbe0', 'center');
    }
    context.globalAlpha = 1;
  }

  // ---- HUD ----

  function drawShipIcon(x, y, size, color) {
    context.save();
    context.translate(x, y);
    context.rotate(-Math.PI / 2);
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(size, 0);
    context.lineTo(-size * 0.6, -size * 0.6);
    context.lineTo(-size * 0.3, 0);
    context.lineTo(-size * 0.6, size * 0.6);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawHud(state, best, muted) {
    // Top bar.
    context.fillStyle = 'rgba(6, 2, 24, 0.72)';
    context.fillRect(0, 0, FIELD.width, 76);
    context.fillStyle = 'rgba(125, 249, 255, 0.25)';
    context.fillRect(0, 76, FIELD.width, 2);
    // Left corner: lives as little ships.
    textPlain('LIVES', 24, 22, 13, PALETTE.muted, 'left');
    for (let i = 0; i < START_LIVES; i += 1) {
      drawShipIcon(40 + i * 30, 48, 11, i < state.lives ? PALETTE.ship : 'rgba(125, 249, 255, 0.18)');
    }
    // Centre top: the score, big.
    text('SCORE', FIELD.width / 2, 22, 13, PALETTE.muted, 'center');
    text(String(state.score).padStart(6, '0'), FIELD.width / 2, 56, 34, PALETTE.text, 'center');
    // Combo under the score while it is alive.
    if (state.combo > 1) {
      const frac = clamp(state.comboTimer / COMBO_WINDOW_MS, 0, 1);
      text(`COMBO x${state.combo}`, FIELD.width / 2, 92, 20, PALETTE.combo, 'center');
      context.fillStyle = 'rgba(255, 157, 245, 0.3)';
      context.fillRect(FIELD.width / 2 - 60, 100, 120, 5);
      context.fillStyle = PALETTE.combo;
      context.fillRect(FIELD.width / 2 - 60, 100, 120 * frac, 5);
    }
    // Right corner: wave number + orb progress.
    textPlain('WAVE', FIELD.width - 24, 22, 13, PALETTE.muted, 'right');
    text(String(state.wave), FIELD.width - 24, 56, 34, PALETTE.gold, 'right');
    textPlain(`ORBS ${state.orbsCollected} / ${state.orbsToClear}`, FIELD.width - 150, 48, 15, PALETTE.muted, 'left');
    // Bottom line: hints + best.
    textPlain('WASD / arrows fly  •  hold mouse to steer  •  SPACE dash  •  P pause  •  M sound', 24, FIELD.height - 18, 13, PALETTE.muted, 'left');
    textPlain(`BEST ${Math.max(best, state.score)}`, FIELD.width - 24, FIELD.height - 18, 13, PALETTE.muted, 'right');
    // Dash ready flash.
    if (state.ship.dashCooldown <= 0 && !state.over) {
      textPlain('DASH READY', FIELD.width / 2, FIELD.height - 18, 13, PALETTE.good, 'center');
    }
  }

  function drawField(state) {
    drawScenery(state);
    for (const o of state.orbs) if (o.active) drawOrb(o, state);
    for (const a of state.asteroids) if (a.active) drawAsteroid(a);
    for (const m of state.mines) if (m.active) drawMine(m);
    drawShip(state.ship, state);
    drawParticles(state);
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 700;
    const lineH = 32;
    const height = 158 + lines.length * lineH + 62;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, width, height);
    text(title, FIELD.width / 2, y + 78, 54, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      textPlain(lines[i], FIELD.width / 2, y + 130 + i * lineH, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 24, PALETTE.gold, 'center');
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      drawHud(state, best, muted);
      drawPanel(
        'LUMEN RUSH',
        [
          'Pilot your light-ship through the neon asteroid field.',
          'Collect lumen orbs — chain them fast to raise your combo.',
          'Graze a rock or a mine for bonus points. Never touch one.',
          `Clear ${state.orbsToClear} orbs to finish the wave; each wave is faster.`,
          `Best score: ${best}`,
          '',
          'WASD / arrows fly  •  hold mouse to steer  •  SPACE dash',
          'P pause  •  M sound',
        ],
        'Press Space or click to launch',
      );
      return;
    }
    drawHud(state, best, muted);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The field waits. Your combo is frozen in time.'], 'Press P to keep flying', PALETTE.gold);
    } else if (screen === SCREEN_OVER) {
      const why = state.cause === 'mine'
        ? 'A mine went off right under your hull.'
        : 'An asteroid shattered your light-ship.';
      drawPanel(
        'GAME OVER',
        [
          why,
          `FINAL SCORE  ${state.score}`,
          `Wave ${state.wave}  •  Best combo x${state.bestCombo}  •  Grazes ${state.grazes}`,
          `Best score: ${Math.max(best, state.score)}`,
          '',
          'Tip: graze the rocks for combo — but never kiss one.',
        ],
        'Press Space or click to fly again',
        PALETTE.danger,
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}

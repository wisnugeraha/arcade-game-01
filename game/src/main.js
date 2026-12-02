// Lumen Rush — pilot a light-ship through a neon asteroid field.
// Collect lumen orbs, chain them for combo, graze hazards for bonus points,
// and never touch one. Clear each wave's orbs to climb to the next, faster wave.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_COLLECT, EVENT_DASH, EVENT_GRAZE, EVENT_HIT,
  EVENT_OVER, EVENT_WAVE_CLEAR,
} from './world.js';
import { ACTION_CONFIRM, ACTION_DASH, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest(key) {
  try {
    return Number.parseInt(window.localStorage.getItem(key) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, canvas);
  let screen = SCREEN_TITLE;
  let best = readBest(BEST_KEY);
  let accumulator = 0;
  let last = performance.now();
  let muted = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.start();
    audio.startMusic();
    announce('Playing. Collect the lumen orbs — dodge the asteroids and mines.');
  }

  function finishRun() {
    const score = world.state.score;
    if (score > best) {
      best = score;
      saveBest(BEST_KEY, best);
    }
    audio.stopMusic();
    screen = SCREEN_OVER;
    audio.lose();
    const why = world.state.cause === 'mine' ? 'a mine' : 'an asteroid';
    announce(`Game over. Final score ${score} — ${why} got you on wave ${world.state.wave}. Best ${best}.`);
  }

  function handleActions(actions) {
    let started = false;
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    // Space / click starts (or restarts) as well as dashes: on the title and end screens
    // a dash press counts as confirm.
    if ((actions & (ACTION_CONFIRM | ACTION_DASH)) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      started = true;
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.stopMusic();
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      audio.startMusic();
      announce('Playing.');
    }
    return started;
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { mx: 0, my: 0, dash: false, pointer: null }, true);
      return;
    }
    const move = input.move();
    const events = world.step(STEP, {
      mx: move.mx,
      my: move.my,
      dash: (actions & ACTION_DASH) !== 0,
      pointer: input.pointer(),
    }, false);
    if (events & EVENT_DASH) audio.dash();
    if (events & EVENT_COLLECT) audio.pickup(world.state.combo);
    if (events & EVENT_GRAZE) audio.graze();
    if (events & EVENT_WAVE_CLEAR) {
      audio.waveClear();
      announce(`Wave ${world.state.wave} — faster, denser. ${world.state.orbsToClear} orbs to clear.`);
    }
    if (events & EVENT_OVER) finishRun();
    else if (events & EVENT_HIT) {
      audio.hit();
      const why = world.state.cause === 'mine' ? 'A mine' : 'An asteroid';
      announce(`${why} hit you! ${world.state.lives} ${world.state.lives === 1 ? 'life' : 'lives'} left.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // Take the one-shot presses once per frame: handleActions may start the game with
    // them, and the same press must also reach step() as a dash.
    const actions = input.takeActions();
    const started = handleActions(actions);
    // The press that started the game must not also dash on the first frame.
    const stepActions = started ? actions & ~ACTION_DASH : actions;
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(stepActions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, muted);
  }

  // Leaving the tab pauses a running game rather than letting the rocks hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.stopMusic();
      announce('Paused.');
    }
  });

  announce('Lumen Rush. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

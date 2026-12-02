// All sound is synthesized with WebAudio: no audio files, no network. The context is
// created lazily on the first user gesture (browsers block audio before that) and every
// effect is a short oscillator/noise envelope. A quiet synthwave arpeggio loop runs while
// playing; the pickup chime climbs in pitch with the combo.
export function createAudio() {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let arpStep = 0;

  function ensure() {
    if (ctx !== null) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.12;
      musicGain.connect(master);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, when = 0, lowpass = 1200) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + when;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  // A neon arpeggio loop: a minor-key climb over a low root note.
  const ARP = [220, 261.6, 329.6, 392, 329.6, 261.6, 220, 196, 220, 261.6, 329.6, 440, 392, 329.6, 261.6, 196];
  const BASS = [55, 55, 65.4, 49];
  function musicTick() {
    if (!ctx || muted) return;
    const note = ARP[arpStep % ARP.length];
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = note;
    gain.gain.setValueAtTime(0.32, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
    osc.connect(gain);
    gain.connect(musicGain);
    osc.start(t0);
    osc.stop(t0 + 0.25);
    if (arpStep % 4 === 0) {
      const bass = ctx.createOscillator();
      const bgain = ctx.createGain();
      bass.type = 'sine';
      bass.frequency.value = BASS[(arpStep / 4) % BASS.length];
      bgain.gain.setValueAtTime(0.6, t0);
      bgain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55);
      bass.connect(bgain);
      bgain.connect(musicGain);
      bass.start(t0);
      bass.stop(t0 + 0.6);
    }
    arpStep += 1;
  }

  return {
    unlock() {
      ensure();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master !== null) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    start() {
      tone(440, 0.12, 'triangle', 0.2, 0.05);
      tone(660, 0.2, 'triangle', 0.2, 0.16);
    },
    /** The pickup chime climbs a semitone per combo step, so a hot streak sounds hot. */
    pickup(combo) {
      const base = 660 * Math.pow(2, (Math.min(combo, 8) - 1) / 12);
      tone(base, 0.09, 'triangle', 0.22);
      tone(base * 1.5, 0.14, 'triangle', 0.2, 0.07);
    },
    graze() {
      noise(0.14, 0.22, 0, 4200);
      tone(1180, 0.1, 'sine', 0.14, 0, 1560);
    },
    dash() {
      noise(0.12, 0.25, 0, 3200);
      tone(320, 0.12, 'sawtooth', 0.12, 0, 640);
    },
    hit() {
      noise(0.3, 0.5, 0, 900);
      tone(180, 0.35, 'sawtooth', 0.25, 0, 70);
    },
    waveClear() {
      const seq = [523, 659, 784, 1047];
      seq.forEach((f, i) => tone(f, 0.18, 'triangle', 0.22, i * 0.1));
    },
    lose() {
      const seq = [392, 370, 349, 311, 262];
      seq.forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.18, i * 0.16));
    },
    startMusic() {
      if (!ensure() || musicTimer !== null) return;
      arpStep = 0;
      musicTimer = window.setInterval(musicTick, 230);
    },
    stopMusic() {
      if (musicTimer !== null) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      }
    },
  };
}

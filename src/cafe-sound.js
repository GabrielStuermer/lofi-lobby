// The café's sounds, made in code with Web Audio (no files), quiet under the radio: the fire crackling,
// the espresso machine hissing while the barista makes coffee, and a cup's clink when you get yours.
// Only inside the café, following the radio's mute and volume; silent while the game is paused or the
// tab is hidden. Browsers only start audio after a click or a key on the page.

const LEVEL = 0.35; // at the radio's full volume

export function createCafeSound() {
  let ctx = null, master = null, noise = null, hiss = null, crackleTimer = 0, active = false;
  // the audio context, once the page has had a click or a key (null until then)
  function ready() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return true;
    }
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return false;
    try {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
      return false;
    }
    return true;
  }
  const noiseSource = (loop = false) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = loop;
    return s;
  };
  const filter = (type, freq, q = 1) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  };
  // one crackle of the fire: a tiny filtered pop, then the next one a moment later
  function crackle() {
    if (!active || !ctx) return;
    const t = ctx.currentTime;
    const src = noiseSource();
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.2 + Math.random() * 0.3, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03 + Math.random() * 0.07);
    src.connect(filter("bandpass", 1200 + Math.random() * 2800, 2.5)).connect(g).connect(master);
    src.start(t, Math.random() * 0.8, 0.15);
    crackleTimer = setTimeout(crackle, 80 + Math.random() * (Math.random() < 0.2 ? 900 : 300));
  }
  function setBrewing(on) {
    if (on && !hiss) {
      const src = noiseSource(true);
      const g = ctx.createGain();
      const t = ctx.currentTime;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.07, t + 0.6);
      src.connect(filter("highpass", 2500, 0.7)).connect(g).connect(master);
      src.start();
      hiss = { src, g };
    } else if (!on && hiss) {
      const { src, g } = hiss;
      const t = ctx.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      src.stop(t + 0.55);
      hiss = null;
    }
  }
  // A hidden tab draws no frames, so update() would never hear it should be quiet: the tab says so
  // itself. Everything stops at once; the next frame, with the tab back, starts it again.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden || !ctx) return;
    active = false;
    clearTimeout(crackleTimer);
    setBrewing(false);
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(0, ctx.currentTime);
  });
  return {
    /** Every frame. @param {{active: boolean, muted: boolean, volume: number, brewing: boolean}} o volume 0..100 (the radio's) */
    update({ active: on, muted, volume, brewing }) {
      if (!on && !ctx) return;
      if (!ready()) return;
      const level = on && !muted ? LEVEL * (volume / 100) : 0;
      master.gain.setTargetAtTime(level, ctx.currentTime, 0.3);
      if (on && !active) (active = true), crackle();
      else if (!on && active) (active = false), clearTimeout(crackleTimer);
      setBrewing(on && brewing);
    },
    /** A cup set down on the counter: two short high pings. */
    clink() {
      if (!active || !ready()) return;
      const t = ctx.currentTime;
      for (const [freq, at] of [[2600, 0], [3300, 0.09]]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t + at);
        g.gain.exponentialRampToValueAtTime(0.15, t + at + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.35);
        o.connect(g).connect(master);
        o.start(t + at);
        o.stop(t + at + 0.4);
      }
    },
  };
}

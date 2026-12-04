// Every sound in the book is synthesised on the spot: no samples, nothing to download.

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let verb: ConvolverNode | null = null;
let muted = false;
try {
  muted = localStorage.getItem('trinity-muted') === '1';
} catch {
  /* storage may be unavailable */
}

export const isMuted = () => muted;
export function setMuted(m: boolean) {
  muted = m;
  try {
    localStorage.setItem('trinity-muted', m ? '1' : '0');
  } catch {
    /* fine */
  }
  if (out && ctx) out.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.05);
}

/** Call from a user gesture; browsers keep audio asleep until then. */
export function wake() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    out = ctx.createGain();
    out.gain.value = muted ? 0 : 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    out.connect(comp).connect(ctx.destination);
    // a stone room: decaying noise as an impulse response
    verb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 3.2);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 900 ? i / 900 : 1);
    }
    verb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.22;
    verb.connect(wet).connect(out);
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

const ready = () => !!ctx && !!out && !muted && ctx.state === 'running';

let noiseBuf: AudioBuffer | null = null;
function noise(): AudioBufferSourceNode {
  if (!noiseBuf) {
    noiseBuf = ctx!.createBuffer(1, ctx!.sampleRate * 2, ctx!.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx!.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  return s;
}

function send(node: AudioNode, dry = 1, wet = 0.4) {
  const g = ctx!.createGain();
  g.gain.value = dry;
  node.connect(g).connect(out!);
  if (wet > 0 && verb) {
    const w = ctx!.createGain();
    w.gain.value = wet;
    node.connect(w).connect(verb);
  }
}

/** A leaf going over: a soft lift, a brush of air, and the pat as it lands. No hiss, no crackle. */
export function pageTurn(dur = 0.7) {
  if (!ready()) return;
  const t = ctx!.currentTime;
  const puff = (when: number, len: number, f0: number, f1: number, peak: number, q = 0.6) => {
    const n = noise();
    const bp = ctx!.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = q;
    bp.frequency.setValueAtTime(f0, when);
    bp.frequency.exponentialRampToValueAtTime(f1, when + len);
    const lp = ctx!.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    const g = ctx!.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(peak, when + len * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, when + len);
    n.connect(bp).connect(lp).connect(g);
    send(g, 1, 0.05);
    n.start(when, Math.random());
    n.stop(when + len + 0.02);
  };
  puff(t, dur * 0.45, 900, 1700, 0.07); // the lift
  puff(t + dur * 0.3, dur * 0.5, 1400, 600, 0.045, 0.4); // air under the leaf
  puff(t + dur * 0.86, 0.11, 500, 260, 0.11, 0.9); // it lands
  const o = ctx!.createOscillator();
  o.frequency.setValueAtTime(110, t + dur * 0.86);
  o.frequency.exponentialRampToValueAtTime(62, t + dur * 0.86 + 0.09);
  const og = ctx!.createGain();
  og.gain.setValueAtTime(0.0001, t + dur * 0.86);
  og.gain.exponentialRampToValueAtTime(0.07, t + dur * 0.86 + 0.012);
  og.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.86 + 0.14);
  o.connect(og);
  send(og, 1, 0.05);
  o.start(t + dur * 0.85);
  o.stop(t + dur + 0.2);
}

/** A quill drawn across the skin. */
export function scratch(dur = 0.12, gain = 0.03) {
  if (!ready()) return;
  const t = ctx!.currentTime;
  const n = noise();
  const bp = ctx!.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 2400 + Math.random() * 900;
  bp.Q.value = 1.2;
  const g = ctx!.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.01);
  // stuttering nib
  const steps = Math.max(2, Math.round(dur / 0.03));
  for (let i = 1; i < steps; i++) g.gain.setValueAtTime(gain * (0.3 + Math.random() * 0.9), t + (i * dur) / steps);
  g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  n.connect(bp).connect(g);
  send(g, 1, 0.08);
  n.start(t, Math.random());
  n.stop(t + dur + 0.02);
}

/** Wax and brass meeting oak. */
export function thud() {
  if (!ready()) return;
  const t = ctx!.currentTime;
  const o = ctx!.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(95, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.25);
  const g = ctx!.createGain();
  g.gain.setValueAtTime(0.5, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  o.connect(g);
  send(g, 1, 0.5);
  o.start(t);
  o.stop(t + 0.55);
  const n = noise();
  const lp = ctx!.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  const ng = ctx!.createGain();
  ng.gain.setValueAtTime(0.22, t);
  ng.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  n.connect(lp).connect(ng);
  send(ng, 1, 0.4);
  n.start(t, Math.random());
  n.stop(t + 0.15);
}

/** A church bell: a hum, a prime, a minor-third tierce and the partials above, each dying at its own rate. */
export function bell(f = 98, gain = 0.2) {
  if (!ready()) return;
  const t = ctx!.currentTime;
  const partials: [number, number, number][] = [
    [0.5, 1.0, 9], [1, 0.8, 6], [1.19, 0.55, 4.5], [1.5, 0.4, 3.6], [2, 0.5, 3], [2.51, 0.12, 1.6], [3.01, 0.06, 1.2],
  ];
  for (const [r, a, d] of partials) {
    const o = ctx!.createOscillator();
    o.frequency.value = f * r * (1 + (Math.random() - 0.5) * 0.002);
    const g = ctx!.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain * a * 0.25, t + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0004, t + d);
    o.connect(g);
    send(g, 1, 0.7);
    o.start(t);
    o.stop(t + d + 0.05);
  }
}

/** A held chord: open fifths, a slow swell, like a choir in another room. */
export function choir(gain = 0.16) {
  if (!ready()) return;
  const t = ctx!.currentTime;
  const notes = [130.81, 196.0, 261.63, 329.63, 392.0];
  for (const f of notes)
    for (const det of [-4, 4]) {
      const o = ctx!.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      o.detune.value = det;
      const vib = ctx!.createOscillator();
      vib.frequency.value = 4.6 + Math.random();
      const vg = ctx!.createGain();
      vg.gain.value = 3;
      vib.connect(vg).connect(o.detune);
      const lp = ctx!.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(400, t);
      lp.frequency.linearRampToValueAtTime(1100, t + 2);
      lp.Q.value = 0.7;
      const g = ctx!.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain / notes.length, t + 1.4);
      g.gain.setValueAtTime(gain / notes.length, t + 2.6);
      g.gain.exponentialRampToValueAtTime(0.0003, t + 5.5);
      o.connect(lp).connect(g);
      send(g, 0.8, 0.9);
      o.start(t);
      vib.start(t);
      o.stop(t + 5.6);
      vib.stop(t + 5.6);
    }
}

/** For the jests: a short, rude little bell. */
export function jingle() {
  if (!ready()) return;
  for (let i = 0; i < 3; i++) setTimeout(() => bell(660 + i * 110, 0.05), i * 90);
}

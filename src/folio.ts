// Lays out and letters every page of the book onto two canvases:
//   ink  – what a scribe would write (iron-gall ink, vermilion rubrics, lapis grounds)
//   mat  – where gold leaf lies (green) and how high it stands off the skin (red)
// The shader turns those into vellum, gilding and shadow.
import { BODY, hand as HAND, UNCIAL } from './fonts';
import { folio, MAX_SCORE, pathTo, roman, score, spine } from './graph';
import { NOTES } from './margin';
import { creatureFor, drawCreature } from './drollery';
import { QUIZ, SEALS, WAX, type Question, type Seal, type Verdict } from './quiz';

export type Hit = {
  key: string;
  kind: 'go' | 'back' | 'link' | 'tree' | 'again' | 'share' | 'open' | 'colophon';
  x: number; y: number; w: number; h: number;
  label: string;
  path?: string[];
  href?: string;
};
export type Spec = { view: 'cover' } | { view: 'colophon' } | { view: 'node'; path: string[] } | { view: 'tree'; path: string[] };
/** The answers that led to a page. The cover and the colophon are not on the road. */
export const pathOf = (s: Spec): string[] => ('path' in s ? s.path : []);
export type Art = {
  ink: HTMLCanvasElement;
  mat: HTMLCanvasElement;
  hits: Hit[];
  reveal: [number, number, number, number];
  seal: null | { x: number; y: number; r: number; rot: number; kind: Seal; canvas: HTMLCanvasElement };
  text: string;
  seed: number;
  scale: number;
};

const INK = 'rgb(16,11,8)';
const RUBRIC = 'rgb(166,40,22)';
const LAPIS = 'rgb(26,48,128)';
const FADED = 'rgba(30,21,15,0.86)';
const GOLD_FLAT = 'rgb(190,142,52)';

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hashStr = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

type Ctx = CanvasRenderingContext2D;

class Pen {
  ink: Ctx;
  mat: Ctx;
  inkC: HTMLCanvasElement;
  matC: HTMLCanvasElement;
  constructor(public w: number, public h: number, public s: number, public flat: boolean) {
    this.inkC = canvas(w * s, h * s);
    this.matC = canvas(w * s, h * s);
    this.ink = this.inkC.getContext('2d')!;
    this.mat = this.matC.getContext('2d')!;
    this.mat.fillStyle = '#000';
    this.mat.fillRect(0, 0, this.matC.width, this.matC.height);
    for (const c of [this.ink, this.mat]) {
      c.setTransform(s, 0, 0, s, 0, 0);
      c.textBaseline = 'alphabetic';
      c.lineCap = 'round';
      c.lineJoin = 'round';
    }
  }
  /** Lay gold leaf. `shape` paints with whatever fill/stroke style it is handed; it runs once for the
   *  leaf's outline and once, blurred, for its height above the skin. */
  gold(shape: (c: Ctx) => void, raise = 0.75, soft = 1.4) {
    if (this.flat) {
      this.ink.save();
      this.ink.fillStyle = this.ink.strokeStyle = GOLD_FLAT;
      shape(this.ink);
      this.ink.restore();
      return;
    }
    const m = this.mat;
    m.save();
    m.globalCompositeOperation = 'lighter';
    m.fillStyle = m.strokeStyle = 'rgb(0,255,0)';
    shape(m);
    m.filter = `blur(${soft * this.s}px)`;
    const v = Math.round(clamp(raise, 0, 1) * 255);
    m.fillStyle = m.strokeStyle = `rgb(${v},0,0)`;
    shape(m);
    m.restore();
  }
  font(px: number, family = BODY, style = '', weight = '') {
    const f = `${style} ${weight} ${px}px ${family}`.trim();
    this.ink.font = f;
    this.mat.font = f;
    return f;
  }
  measure(t: string) {
    return this.ink.measureText(t).width;
  }
}

// ── small ornaments ────────────────────────────────────────────────────────

/** A hedera leaf, the scribe's paragraph mark, pointing right. Unit size, origin at the stem. */
const LEAF = new Path2D(
  'M1 0 C0.62 -0.12 0.5 -0.62 0.18 -0.52 C-0.08 -0.44 -0.06 -0.12 0.06 0 C-0.06 0.12 -0.08 0.44 0.18 0.52 C0.5 0.62 0.62 0.12 1 0 Z',
);
const STEM = new Path2D('M0.06 0 C-0.22 0.02 -0.38 -0.26 -0.24 -0.46');

function leafAt(c: Ctx, x: number, y: number, size: number, rot = 0, stem = true) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(size, size);
  c.fill(LEAF);
  if (stem) {
    c.lineWidth = 0.09;
    c.stroke(STEM);
  }
  c.restore();
}

/** Text drawn in gold with a fine ink outline. */
function goldText(pen: Pen, t: string, x: number, y: number, px: number, outline = 0.05, raise = 0.8) {
  pen.ink.save();
  pen.ink.strokeStyle = 'rgba(64,36,14,0.92)';
  pen.ink.lineWidth = Math.max(0.6, px * outline * 0.62);
  pen.ink.strokeText(t, x, y);
  pen.ink.restore();
  pen.gold((c) => c.fillText(t, x, y), raise, Math.max(0.6, px * 0.03));
}

function wrap(pen: Pen, text: string, width: (line: number) => number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (pen.measure(t) <= width(lines.length) || !cur) cur = t;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Faint drypoint ruling and the pricking that guided it. */
function ruling(pen: Pen, x0: number, x1: number, y0: number, y1: number, step: number) {
  const c = pen.ink;
  c.save();
  c.strokeStyle = 'rgba(120,64,40,0.10)';
  c.lineWidth = 0.6;
  c.beginPath();
  for (let y = y0; y <= y1; y += step) {
    c.moveTo(x0 - 6, y);
    c.lineTo(x1 + 6, y);
  }
  c.moveTo(x0, y0 - step * 1.5);
  c.lineTo(x0, y1 + step);
  c.moveTo(x1, y0 - step * 1.5);
  c.lineTo(x1, y1 + step);
  c.stroke();
  c.fillStyle = 'rgba(60,40,30,0.25)';
  for (let y = y0; y <= y1; y += step) {
    c.beginPath();
    c.arc(pen.w - 9, y, 0.8, 0, 6.283);
    c.fill();
  }
  c.restore();
}

/** A gothic bar border with sprays of gilded ivy in the margin. */
function vine(pen: Pen, x: number, y0: number, y1: number, rnd: () => number, reach: number) {
  const ink = pen.ink;
  const bw = clamp(reach * 0.16, 2.5, 5);
  // the bar: gold, edged in ink, with lapis and vermilion knots
  ink.save();
  ink.strokeStyle = INK;
  ink.lineWidth = bw + 1.4;
  ink.beginPath();
  ink.moveTo(x, y0);
  ink.lineTo(x, y1);
  ink.stroke();
  ink.restore();
  pen.gold((c) => {
    c.lineWidth = bw;
    c.beginPath();
    c.moveTo(x, y0);
    c.lineTo(x, y1);
    c.stroke();
  }, 0.55, 0.8);
  const knots = Math.max(2, Math.round((y1 - y0) / 120));
  for (let k = 0; k <= knots; k++) {
    const y = y0 + ((y1 - y0) * k) / knots;
    ink.fillStyle = k % 2 ? LAPIS : RUBRIC;
    ink.fillRect(x - bw * 0.9, y - bw * 1.4, bw * 1.8, bw * 2.8);
    pen.gold((c) => c.fillRect(x - bw * 0.35, y - bw * 0.35, bw * 0.7, bw * 0.7), 0.85, 0.5);
  }
  // sprays
  const n = Math.max(3, Math.round((y1 - y0) / 46));
  for (let i = 0; i < n; i++) {
    const y = y0 + ((i + 0.3 + rnd() * 0.4) * (y1 - y0)) / n;
    const side = i % 2 ? 1 : -1;
    const len = reach * (0.55 + rnd() * 0.45) * (side > 0 ? 0.6 : 1);
    const ex = x + side * len, ey = y + (rnd() - 0.5) * 34;
    const cx = x + side * len * 0.5, cy = y - 18 - rnd() * 16;
    ink.save();
    ink.strokeStyle = INK;
    ink.lineWidth = 0.7;
    ink.beginPath();
    ink.moveTo(x, y);
    ink.quadraticCurveTo(cx, cy, ex, ey);
    ink.stroke();
    // tendrils and penwork dots
    for (let k = 0; k < 3; k++) {
      const t = 0.3 + k * 0.25;
      const px = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * cx + t * t * ex;
      const py = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * cy + t * t * ey;
      const r = 3 + rnd() * 4;
      ink.beginPath();
      ink.arc(px + side * r, py - r * 0.4, r, Math.PI, Math.PI * (1.6 + rnd()), side < 0);
      ink.stroke();
      ink.fillStyle = INK;
      ink.beginPath();
      ink.arc(px + side * r * 2, py + r * 0.5, 0.9, 0, 6.283);
      ink.fill();
    }
    ink.restore();
    const ang = Math.atan2(ey - cy, ex - cx);
    const sz = clamp(reach * 0.2, 5, 10) * (0.85 + rnd() * 0.3);
    ink.save();
    ink.fillStyle = INK;
    leafAt(ink, ex, ey, sz * 1.18, ang, false);
    ink.restore();
    pen.gold((c) => leafAt(c, ex + Math.cos(ang) * sz * 0.06, ey + Math.sin(ang) * sz * 0.06, sz, ang, false), 0.8, 0.9);
    if (rnd() < 0.5) {
      const t = 0.55;
      const px = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * cx + t * t * ex;
      const py = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * cy + t * t * ey;
      ink.save();
      ink.fillStyle = rnd() < 0.5 ? LAPIS : RUBRIC;
      leafAt(ink, px, py, sz * 0.75, ang - side * 1.2, false);
      ink.restore();
    }
  }
}

/** A small centred flourish: gold lozenge between two hairlines. */
function flourish(pen: Pen, cx: number, y: number, w: number) {
  const c = pen.ink;
  c.save();
  c.strokeStyle = RUBRIC;
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(cx - w / 2, y);
  c.lineTo(cx - 10, y);
  c.moveTo(cx + 10, y);
  c.lineTo(cx + w / 2, y);
  c.stroke();
  c.fillStyle = RUBRIC;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.arc(cx + s * (w / 2 + 3), y, 1.5, 0, 6.283);
    c.fill();
  }
  c.fillStyle = INK;
  c.beginPath();
  c.moveTo(cx, y - 7);
  c.lineTo(cx + 7, y);
  c.lineTo(cx, y + 7);
  c.lineTo(cx - 7, y);
  c.closePath();
  c.fill();
  c.restore();
  pen.gold((g) => {
    g.beginPath();
    g.moveTo(cx, y - 5.8);
    g.lineTo(cx + 5.8, y);
    g.lineTo(cx, y + 5.8);
    g.lineTo(cx - 5.8, y);
    g.closePath();
    g.fill();
  }, 0.9, 0.9);
}

/** An illuminated initial: gold letter on a lapis field with white penwork. */
function initial(pen: Pen, ch: string, x: number, y: number, size: number, rnd: () => number) {
  const c = pen.ink;
  c.save();
  c.fillStyle = INK;
  c.fillRect(x - 1, y - 1, size + 2, size + 2);
  c.fillStyle = LAPIS;
  c.fillRect(x + size * 0.06, y + size * 0.06, size * 0.88, size * 0.88);
  // a vermilion inner panel, quartered
  c.fillStyle = 'rgba(166,40,22,0.85)';
  c.beginPath();
  c.moveTo(x + size * 0.06, y + size * 0.06);
  c.lineTo(x + size * 0.94, y + size * 0.94);
  c.lineTo(x + size * 0.06, y + size * 0.94);
  c.closePath();
  c.globalAlpha = 0.35;
  c.fill();
  c.globalAlpha = 1;
  // white penwork: dotted vine and triplets
  c.strokeStyle = 'rgba(240,232,214,0.85)';
  c.fillStyle = 'rgba(240,232,214,0.9)';
  c.lineWidth = Math.max(0.6, size * 0.008);
  for (let i = 0; i < 9; i++) {
    const px = x + size * (0.15 + rnd() * 0.7), py = y + size * (0.15 + rnd() * 0.7);
    c.beginPath();
    c.arc(px, py, size * (0.05 + rnd() * 0.05), rnd() * 6, rnd() * 6 + 2.5);
    c.stroke();
    for (let k = 0; k < 3; k++) {
      c.beginPath();
      c.arc(px + Math.cos(k * 2.1) * size * 0.022, py + Math.sin(k * 2.1) * size * 0.022, size * 0.009, 0, 6.283);
      c.fill();
    }
  }
  c.restore();
  // gold frame
  pen.gold((g) => {
    g.lineWidth = size * 0.05;
    g.strokeRect(x + size * 0.035, y + size * 0.035, size * 0.93, size * 0.93);
  }, 0.6, 0.8);
  // the letter
  let fs = size * 0.86;
  pen.font(fs, UNCIAL);
  if (pen.measure(ch) > size * 0.74) pen.font((fs *= (size * 0.74) / pen.measure(ch)), UNCIAL); // W and M are broad
  // centre the letter by its real outline: an uncial D stands taller than a B
  let mt = c.measureText(ch);
  const tall = mt.actualBoundingBoxAscent + mt.actualBoundingBoxDescent;
  if (tall > size * 0.74) {
    pen.font((fs *= (size * 0.74) / tall), UNCIAL);
    mt = c.measureText(ch);
  }
  const tw = mt.width;
  const tx = x + (size - tw) / 2, ty = y + size / 2 + (mt.actualBoundingBoxAscent - mt.actualBoundingBoxDescent) / 2;
  c.save();
  c.strokeStyle = INK;
  c.lineWidth = fs * 0.07;
  c.strokeText(ch, tx, ty);
  c.restore();
  pen.gold((g) => g.fillText(ch, tx, ty), 0.95, fs * 0.025);
}

// ── the Scutum Fidei ──────────────────────────────────────────────────────

function shieldOfFaith(pen: Pen, cx: number, top: number, S: number) {
  const c = pen.ink;
  const h = S * 1.13, x0 = cx - S / 2, x1 = cx + S / 2, y0 = top;
  const shield = new Path2D();
  shield.moveTo(x0, y0);
  shield.quadraticCurveTo(cx, y0 + S * 0.05, x1, y0);
  shield.lineTo(x1, y0 + h * 0.42);
  shield.quadraticCurveTo(x1, y0 + h * 0.84, cx, y0 + h);
  shield.quadraticCurveTo(x0, y0 + h * 0.84, x0, y0 + h * 0.42);
  shield.closePath();
  c.save();
  c.fillStyle = 'rgba(26,48,128,0.10)';
  c.fill(shield);
  c.strokeStyle = INK;
  c.lineWidth = S * 0.03;
  c.stroke(shield);
  c.restore();
  pen.gold((g) => {
    g.lineWidth = S * 0.02;
    g.stroke(shield);
  }, 0.75, 1);

  const ctr = { x: cx, y: y0 + h * 0.41 };
  const R = S * 0.36;
  const P = { x: ctr.x - R * 0.95, y: ctr.y - R * 0.6, name: ['PATER'] };
  const F = { x: ctr.x + R * 0.95, y: ctr.y - R * 0.6, name: ['FILIUS'] };
  const Sp = { x: ctr.x, y: ctr.y + R * 1.12, name: ['SPIRITUS', 'SANCTUS'] };
  const D = { x: ctr.x, y: ctr.y, name: ['DEUS'] };
  const rn = S * 0.105, rd = S * 0.088;
  const bw = S * 0.062;

  const band = (a: typeof P, b: typeof P, ra: number, rb: number, word: string) => {
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    const sx = a.x + ux * ra, sy = a.y + uy * ra, ex = b.x - ux * rb, ey = b.y - uy * rb;
    for (const s of [-1, 1]) {
      const ox = nx * s * bw * 0.5, oy = ny * s * bw * 0.5;
      c.save();
      c.strokeStyle = INK;
      c.lineWidth = S * 0.017;
      c.beginPath();
      c.moveTo(sx + ox, sy + oy);
      c.lineTo(ex + ox, ey + oy);
      c.stroke();
      c.restore();
      pen.gold((g) => {
        g.lineWidth = S * 0.011;
        g.beginPath();
        g.moveTo(sx + ox, sy + oy);
        g.lineTo(ex + ox, ey + oy);
        g.stroke();
      }, 0.7, 0.7);
    }
    let ang = Math.atan2(dy, dx);
    if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI;
    c.save();
    c.translate((sx + ex) / 2, (sy + ey) / 2);
    c.rotate(ang);
    pen.font(bw * 0.62, BODY, '', '600');
    c.letterSpacing = `${bw * 0.08}px`;
    c.fillStyle = RUBRIC;
    c.textAlign = 'center';
    c.fillText(word, 0, bw * 0.22);
    c.restore();
  };
  band(P, F, rn, rn, 'NON EST');
  band(P, Sp, rn, rn, 'NON EST');
  band(F, Sp, rn, rn, 'NON EST');
  band(P, D, rn, rd, 'EST');
  band(F, D, rn, rd, 'EST');
  band(Sp, D, rn, rd, 'EST');

  const roundel = (n: typeof P, r: number) => {
    c.save();
    c.fillStyle = 'rgba(244,232,206,0.0)';
    c.strokeStyle = INK;
    c.lineWidth = S * 0.032;
    c.beginPath();
    c.arc(n.x, n.y, r, 0, 6.283);
    c.stroke();
    c.restore();
    pen.gold((g) => {
      g.lineWidth = S * 0.02;
      g.beginPath();
      g.arc(n.x, n.y, r, 0, 6.283);
      g.stroke();
    }, 0.8, 0.9);
    let fs = r * (n.name.length > 1 ? 0.36 : 0.42);
    pen.font(fs, UNCIAL);
    const widest = Math.max(...n.name.map((t) => pen.measure(t)));
    if (widest > r * 1.5) pen.font((fs *= (r * 1.5) / widest), UNCIAL);
    c.save();
    c.fillStyle = INK;
    c.textAlign = 'center';
    n.name.forEach((t, i) => c.fillText(t, n.x, n.y + fs * 0.36 + (i - (n.name.length - 1) / 2) * fs * 1.1));
    c.restore();
  };
  [P, F, Sp, D].forEach((n) => roundel(n, n === D ? rd : rn));
  return h;
}

// ── seals ──────────────────────────────────────────────────────────────────

function emblem(c: Ctx, kind: Seal) {
  c.beginPath();
  switch (kind) {
    case 'anathema': {
      // the bell of “bell, book and candle”
      c.moveTo(-0.06, -0.36);
      c.bezierCurveTo(0.2, -0.34, 0.23, -0.12, 0.25, 0.1);
      c.bezierCurveTo(0.27, 0.22, 0.33, 0.27, 0.38, 0.3);
      c.lineTo(-0.38, 0.3);
      c.bezierCurveTo(-0.33, 0.27, -0.27, 0.22, -0.25, 0.1);
      c.bezierCurveTo(-0.23, -0.12, -0.2, -0.34, 0.06, -0.36);
      c.closePath();
      c.moveTo(0.07, 0.4);
      c.arc(0, 0.4, 0.07, 0, 6.283);
      c.fill();
      c.lineWidth = 0.035;
      c.beginPath();
      c.arc(0, -0.42, 0.06, 0, 6.283);
      c.stroke();
      return;
    }
    case 'extra': {
      // a tower, and a gate you are on the wrong side of
      c.moveTo(-0.26, 0.4);
      c.lineTo(-0.26, -0.22);
      for (let i = 0; i < 3; i++) {
        const x = -0.26 + i * 0.2;
        c.lineTo(x, -0.36);
        c.lineTo(x + 0.12, -0.36);
        c.lineTo(x + 0.12, -0.22);
        c.lineTo(x + 0.2, -0.22);
      }
      c.lineTo(0.26, 0.4);
      c.closePath();
      c.fill();
      return;
    }
    case 'schism': {
      // one cross, broken and pulled apart
      c.save();
      c.translate(-0.05, -0.04);
      c.rect(-0.3, -0.07, 0.27, 0.14);
      c.rect(-0.07, -0.36, 0.07, 0.72);
      c.restore();
      c.save();
      c.translate(0.05, 0.04);
      c.rect(0.03, -0.07, 0.27, 0.14);
      c.rect(0.0, -0.36, 0.07, 0.72);
      c.restore();
      c.fill();
      return;
    }
    case 'jest': {
      // a fool's cap with three bells
      c.moveTo(-0.3, 0.3);
      c.quadraticCurveTo(-0.35, -0.05, -0.34, -0.26);
      c.quadraticCurveTo(-0.15, -0.05, 0, -0.38);
      c.quadraticCurveTo(0.15, -0.05, 0.34, -0.26);
      c.quadraticCurveTo(0.35, -0.05, 0.3, 0.3);
      c.closePath();
      for (const [x, y] of [[-0.34, -0.3], [0, -0.43], [0.34, -0.3]]) {
        c.moveTo(x + 0.06, y);
        c.arc(x, y, 0.06, 0, 6.283);
      }
      c.fill();
      return;
    }
    case 'unum': {
      c.lineWidth = 0.07;
      c.arc(-0.13, 0, 0.22, 0, 6.283);
      c.stroke();
      c.beginPath();
      c.arc(0.13, 0, 0.22, 0, 6.283);
      c.stroke();
      return;
    }
    case 'nihil': {
      // cross pattée
      const a = 0.4, w = 0.07, f = 0.2;
      for (let k = 0; k < 4; k++) {
        c.save();
        c.rotate((k * Math.PI) / 2);
        c.moveTo(-w, 0);
        c.lineTo(-f, -a);
        c.quadraticCurveTo(0, -a * 0.88, f, -a);
        c.lineTo(w, 0);
        c.closePath();
        c.restore();
      }
      c.fill();
      return;
    }
  }
}

/** A seal's wax as a CSS colour (the table is linear light; this is roughly what the shader shows). */
function waxCss(kind: Seal, gain = 1) {
  const [r, g, b] = WAX[kind].map((v) => Math.round(255 * Math.min(1, Math.pow(v * gain, 1 / 2.2))));
  return `rgb(${r},${g},${b})`;
}

const sealCache = new Map<string, HTMLCanvasElement>();
export function seal(kind: Seal, px: number, flat: boolean, seed: number): HTMLCanvasElement {
  const key = `${kind}:${Math.round(px)}:${flat}:${seed}`;
  let c = sealCache.get(key);
  if (!c) {
    if (sealCache.size > 8) sealCache.clear();
    sealCache.set(key, (c = strike(kind, px, flat, seed)));
  }
  return c;
}
function strike(kind: Seal, px: number, flat: boolean, seed: number): HTMLCanvasElement {
  const N = Math.round(px);
  const rnd = rng(seed);
  const out = canvas(N, N);
  const H = canvas(N, N), M = canvas(N, N);
  const h = H.getContext('2d')!, m = M.getContext('2d')!;
  for (const c of [h, m]) c.setTransform(N / 2, 0, 0, N / 2, N / 2, N / 2);
  // an irregular blob of poured wax
  const blob = new Path2D();
  const ph = rnd() * 6, drip = rnd() * 6.283;
  for (let k = 0; k <= 96; k++) {
    const a = (k / 96) * Math.PI * 2;
    const dd = Math.cos(a - drip);
    const r = 0.86 + 0.025 * Math.sin(a * 3 + ph) + 0.018 * Math.sin(a * 7 + ph * 2) + 0.012 * Math.sin(a * 13) + 0.07 * Math.max(0, dd) ** 14;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    k ? blob.lineTo(x, y) : blob.moveTo(x, y);
  }
  blob.closePath();
  m.fillStyle = '#fff';
  m.fill(blob);
  h.fillStyle = '#000';
  h.fillRect(-1, -1, 2, 2);
  h.filter = `blur(${N * 0.018}px)`;
  h.fillStyle = 'rgb(150,150,150)';
  h.fill(blob);
  h.filter = `blur(${N * 0.006}px)`;
  h.fillStyle = 'rgb(108,108,108)';
  h.beginPath();
  h.arc(0, 0, 0.7, 0, 6.283);
  h.fill();
  h.filter = `blur(${N * 0.002}px)`;
  h.strokeStyle = 'rgb(165,165,165)';
  h.lineWidth = 0.026;
  h.beginPath();
  h.arc(0, 0, 0.69, 0, 6.283);
  h.stroke();
  h.lineWidth = 0.014;
  h.beginPath();
  h.arc(0, 0, 0.5, 0, 6.283);
  h.stroke();
  // the legend round the rim
  // (lettered in pixels: canvas fonts do not scale down to unit sizes reliably)
  const text = SEALS[kind].text;
  const U = N / 2;
  h.save();
  h.setTransform(1, 0, 0, 1, 0, 0);
  h.font = `600 ${0.135 * U}px ${BODY}`;
  const rad = 0.6 * U;
  const cw = (ch: string) => h.measureText(ch).width + 0.012 * U;
  const unit = `${text} · `;
  let full = unit;
  const circ = Math.PI * 2 * rad;
  const len = (s: string) => [...s].reduce((a, ch) => a + cw(ch), 0);
  while (len(full + unit) < circ * 0.92) full += unit;
  const gap = (circ - len(full)) / full.length;
  let a = -Math.PI / 2;
  h.fillStyle = 'rgb(178,178,178)';
  h.textAlign = 'center';
  for (const ch of full) {
    const w = cw(ch) + gap;
    const mid = a + w / 2 / rad;
    h.setTransform(1, 0, 0, 1, U, U);
    h.rotate(mid + Math.PI / 2);
    h.fillText(ch, 0, -0.555 * U);
    a += w / rad;
  }
  h.restore();
  h.fillStyle = 'rgb(172,172,172)';
  h.strokeStyle = 'rgb(172,172,172)';
  emblem(h, kind);
  if (kind === 'extra') {
    h.fillStyle = 'rgb(95,95,95)';
    h.beginPath();
    h.moveTo(-0.09, 0.4);
    h.lineTo(-0.09, 0.16);
    h.arc(0, 0.16, 0.09, Math.PI, 0);
    h.lineTo(0.09, 0.4);
    h.closePath();
    h.fill();
  }
  const o = out.getContext('2d')!;
  if (flat) {
    o.drawImage(H, 0, 0);
    o.globalCompositeOperation = 'multiply';
    o.fillStyle = waxCss(kind, 2.1);
    o.fillRect(0, 0, N, N);
    o.globalCompositeOperation = 'destination-in';
    o.drawImage(M, 0, 0);
    return out;
  }
  const hd = h.getImageData(0, 0, N, N).data, md = m.getImageData(0, 0, N, N).data;
  const od = o.createImageData(N, N);
  for (let i = 0; i < N * N * 4; i += 4) {
    od.data[i] = hd[i];
    od.data[i + 1] = md[i + 3];
    od.data[i + 2] = 0;
    od.data[i + 3] = 255;
  }
  o.putImageData(od, 0, 0);
  return out;
}

// ── page furniture ──────────────────────────────────────────────────────────

type Margins = { l: number; r: number; t: number; b: number };
const margins = (w: number, h: number): Margins => ({
  l: clamp(w * 0.14, 34, 110),
  r: clamp(w * 0.09, 20, 80),
  t: clamp(h * 0.065, 22, 70),
  b: clamp(h * 0.08, 30, 80),
});

function runningHead(pen: Pen, m: Margins, F: number, left: string, right: string) {
  const c = pen.ink;
  pen.font(F * 0.62, BODY, '', '600');
  c.save();
  c.letterSpacing = `${F * 0.12}px`;
  c.fillStyle = RUBRIC;
  c.textAlign = 'left';
  c.fillText(left.toUpperCase(), m.l, m.t + F * 0.62);
  c.textAlign = 'right';
  pen.font(F * 0.72, BODY, 'italic');
  c.letterSpacing = '0px';
  c.fillStyle = FADED;
  c.fillText(right, pen.w - m.r, m.t + F * 0.62);
  c.restore();
}

type Built = { height: number; draw: () => void };

/** Run a layout at shrinking type sizes until it fits the text block. */
function fit(avail: number, F0: number, build: (F: number) => Built): Built {
  let F = F0;
  let b = build(F);
  for (let i = 0; i < 12 && b.height > avail; i++) {
    F *= 0.94;
    b = build(F);
  }
  return b;
}

function option(
  pen: Pen,
  hits: Hit[],
  hit: Omit<Hit, 'x' | 'y' | 'w' | 'h'>,
  x: number, y: number, width: number, F: number, hovered: boolean,
): { lines: string[]; height: number; draw: () => void } {
  const px = F * 0.98, lh = F * 1.3, indent = F * 1.45;
  pen.font(px, BODY);
  const lines = wrap(pen, hit.label, () => width - indent);
  const height = lines.length * lh;
  return {
    lines,
    height,
    draw: () => {
      const c = pen.ink;
      c.save();
      c.fillStyle = c.strokeStyle = hovered ? INK : RUBRIC;
      const ly = y + lh * 0.62, ls = F * 0.52;
      if (hovered) {
        leafAt(c, x + F * 0.4, ly, ls * 1.12);
        pen.gold((g) => leafAt(g, x + F * 0.43, ly, ls, 0, false), 0.85, 0.8);
      } else leafAt(c, x + F * 0.4, ly, ls);
      c.restore();
      pen.font(px, BODY, hovered ? 'italic' : '');
      lines.forEach((t, i) => {
        const ty = y + lh * (i + 0.78);
        if (hovered) goldText(pen, t, x + indent, ty, px, 0.075, 0.7);
        else {
          c.fillStyle = INK;
          c.fillText(t, x + indent, ty);
        }
      });
      hits.push({ ...hit, x: x - F * 0.3, y: y - F * 0.2, w: width + F * 0.5, h: height + F * 0.4 });
    },
  };
}

function backMark(pen: Pen, m: Margins, F: number, hits: Hit[], hover: string | null, path: string[], label = 'Back') {
  const c = pen.ink;
  const y = pen.h - m.b * 0.5;
  const hov = hover === 'back';
  pen.font(F * 0.82, BODY, 'italic');
  const w = pen.measure(label);
  const x = m.l;
  c.save();
  c.fillStyle = c.strokeStyle = RUBRIC;
  leafAt(c, x + F * 0.55, y - F * 0.24, F * 0.5, Math.PI);
  c.restore();
  if (hov) goldText(pen, label, x + F * 1.05, y, F * 0.82, 0.07, 0.7);
  else {
    c.fillStyle = RUBRIC;
    c.fillText(label, x + F * 1.05, y);
  }
  hits.push({ key: 'back', kind: 'back', label: 'Go back a page', path, x: x - 6, y: y - F * 1.1, w: w + F * 1.6, h: F * 1.6 });
}

/** A creature and a muttered note, centred in a box, if the box is big enough to hold them. */
/** The scribe's own hand: a small, cramped uncial, each letter set down a little askew, word gaps narrow. */
function scrawl(pen: Pen, fs: number, seed: number) {
  const track = -fs * 0.015, gap = fs * 0.3;
  const glyphs = (t: string) => {
    const r = rng(seed ^ hashStr(t));
    pen.font(fs, HAND.family, "", HAND.weight);
    return [...t].map((ch) => {
      const k = 0.94 + r() * 0.1;
      return { ch, k, w: ch === ' ' ? gap : pen.measure(ch) * k + track, dy: (r() - 0.5) * fs * 0.08, rot: (r() - 0.5) * 0.15, a: 0.74 + r() * 0.26 };
    });
  };
  const width = (t: string) => glyphs(t).reduce((s, g) => s + g.w, 0) - track;
  const draw = (t: string, cx: number, y: number) => {
    const gs = glyphs(t);
    let x = cx - (gs.reduce((s, g) => s + g.w, 0) - track) / 2;
    const c = pen.ink;
    for (const g of gs) {
      if (g.ch !== ' ') {
        c.save();
        c.translate(x, y + g.dy);
        c.rotate(g.rot);
        c.globalAlpha = g.a;
        pen.font(fs * g.k, HAND.family, "", HAND.weight);
        c.fillText(g.ch, 0, 0);
        c.restore();
      }
      x += g.w;
    }
  };
  return { width, draw };
}

/** A creature and a muttered note, centred in a box, if the box is big enough to hold them. */
function marginalia(pen: Pen, id: string, noteKey: string, cx: number, top: number, width: number, height: number, F: number, seed: number) {
  const c = pen.ink;
  const raw = NOTES[noteKey];
  if (!raw) return;
  const note = HAND.letters(raw);
  const fs = F * 0.86;
  const hand = scrawl(pen, fs, seed);
  // wrap by the hand's own widths
  const lines: string[] = [];
  let cur = '';
  for (const word of note.split(/\s+/)) {
    const t = cur ? cur + ' ' + word : word;
    if (cur && hand.width(t) > width * 0.82) (lines.push(cur), (cur = word));
    else cur = t;
  }
  if (cur) lines.push(cur);
  const lh = fs * 1.32;
  const textH = lines.length * lh;
  const size = clamp(Math.min(width / 4.0, (height - textH - fs) / 1.45), 0, 112);
  // when the road fills the page there is no room for a creature, but the note can still go at the foot
  const beast = size >= 40;
  if (!beast && height < textH + fs * 1.2) return;
  const total = beast ? size * 1.4 + fs * 0.9 + textH : textH;
  const y0 = top + (height - total) * (beast ? 0.5 : 0.7);
  if (beast) drawCreature(c, creatureFor(id, noteKey, seed), cx - size * 0.15, y0 + size * 1.3, size, seed, (shape) => pen.gold(shape, 0.45, 0.8));
  c.save();
  c.translate(cx, beast ? y0 + size * 1.4 + fs * 1.6 : y0 + fs * 0.8);
  c.rotate(-0.022);
  c.textAlign = 'left';
  c.fillStyle = 'rgba(104,46,26,0.9)';
  lines.forEach((t, i) => hand.draw(t, 0, i * lh));
  c.restore();
}

// ── the pages ──────────────────────────────────────────────────────────────

const HELP = 'https://www.usccb.org/beliefs-and-teachings/what-we-believe';

function coverPage(pen: Pen, hover: string | null, rnd: () => number): Omit<Art, 'ink' | 'mat' | 'seed' | 'scale'> {
  const { w, h } = pen;
  const m = margins(w, h);
  const tw = w - m.l - m.r;
  const cx = m.l + tw / 2;
  const hits: Hit[] = [];
  const avail = h - m.t - m.b;
  const F0 = clamp(w / 24, 12, 26);
  const b = fit(avail, F0, (F) => {
    const ops: (() => void)[] = [];
    let y = m.t + F * 0.4;
    const titles: [string, number][] = [['Into which', 1.25], ['Trinitarian', 2.35], ['Heresy', 2.35], ['hast thou fallen?', 1.25]];
    const sizes = titles.map(([t, k]) => {
      pen.font(F * k, UNCIAL);
      const tw0 = pen.measure(t);
      return Math.min(F * k, (F * k * tw) / tw0);
    });
    for (let i = 0; i < titles.length; i++) {
      const px = sizes[i];
      y += px * (i === 0 ? 0.95 : 1.06);
      const ty = y;
      ops.push(() => {
        pen.font(px, UNCIAL);
        pen.ink.textAlign = 'center';
        pen.mat.textAlign = 'center';
        goldText(pen, titles[i][0], cx, ty, px, 0.06, 0.85);
        pen.ink.textAlign = 'left';
        pen.mat.textAlign = 'left';
      });
    }
    y += F * 0.9;
    const S = clamp(Math.min(tw * 0.62, avail * 0.36), 90, 330);
    const top = y;
    let sh = S * 1.13;
    ops.push(() => {
      sh = shieldOfFaith(pen, cx, top, S);
    });
    y += S * 1.13 + F * 1.2;
    const lines: { t: string; style: string; link?: boolean }[] = [
      { t: 'Test your theological and Christological firmness, if you dare!', style: 'italic' },
      { t: 'The answer key is Roman Catholic.', style: 'italic' },
      { t: 'Want some help? Here is the Nicene Creed.', style: '', link: true },
      { t: 'Want to have some fun? Ignore it.', style: '' },
    ];
    for (const l of lines) {
      pen.font(F * 0.92, BODY, l.style);
      const wl = wrap(pen, l.t, () => tw);
      for (const t of wl) {
        y += F * 1.28;
        const ty = y;
        ops.push(() => {
          const c = pen.ink;
          pen.font(F * 0.92, BODY, l.style);
          c.textAlign = 'center';
          c.fillStyle = INK;
          if (l.link && t.includes('Nicene Creed')) {
            const [pre] = t.split('the Nicene Creed');
            const full = pen.measure(t), wpre = pen.measure(pre), wl2 = pen.measure('the Nicene Creed');
            const x0 = cx - full / 2;
            c.textAlign = 'left';
            c.fillText(pre, x0, ty);
            c.fillStyle = RUBRIC;
            c.fillText('the Nicene Creed', x0 + wpre, ty);
            c.fillRect(x0 + wpre, ty + F * 0.16, wl2, 0.9);
            c.fillStyle = INK;
            c.fillText(t.slice(pre.length + 'the Nicene Creed'.length), x0 + wpre + wl2, ty);
            hits.push({ key: 'creed-link', kind: 'link', href: HELP, label: 'Read the Nicene Creed (opens in a new tab)', x: x0 + wpre - 4, y: ty - F, w: wl2 + 8, h: F * 1.4 });
          } else c.fillText(t, cx, ty);
          c.textAlign = 'left';
        });
      }
    }
    y += F * 1.4;
    pen.font(F * 1.05, BODY);
    const label = 'Open the book';
    const ow = pen.measure(label) + F * 1.6;
    const oy = y;
    const o = option(pen, hits, { key: 'open', kind: 'open', label }, cx - ow / 2, oy, ow + F * 0.5, F * 1.05, hover === 'open');
    ops.push(o.draw);
    y += o.height + F * 0.6;
    ops.push(() => {
      const c = pen.ink;
      pen.font(F * 0.6, BODY, '', '600');
      c.save();
      c.letterSpacing = `${F * 0.18}px`;
      c.textAlign = 'center';
      c.fillStyle = FADED;
      const a = 'LIBER HÆRESIUM · MMXXVI · ', b = 'COLOPHON';
      const wa = pen.measure(a), wb = pen.measure(b), x0 = cx - (wa + wb) / 2, fy = h - m.b * 0.45;
      c.textAlign = 'left';
      c.fillText(a, x0, fy);
      c.fillStyle = hover === 'colophon' ? INK : RUBRIC;
      c.fillText(b, x0 + wa, fy);
      c.restore();
      hits.push({ key: 'colophon', kind: 'colophon', label: 'Colophon: who made this book', x: x0 + wa - 6, y: fy - F * 1.05, w: wb + 12, h: F * 1.7 });
      void sh;
    });
    return { height: y - m.t, draw: () => ops.forEach((f) => f()) };
  });
  vine(pen, m.l * 0.5, m.t, h - m.b * 0.8, rnd, m.l * 0.42);
  b.draw();
  return {
    hits,
    reveal: [0, 0, 0, 0],
    seal: null,
    text: 'Into which Trinitarian heresy hast thou fallen? A quiz in the form of a book. Test your theological and Christological firmness, if you dare! The answer key is Roman Catholic.',
  };
}

/** How the answer just given came to be the right one, if it was. */
function storyOf(path: string[]): string | null {
  if (path.length < 2) return null;
  const q = QUIZ[path[path.length - 2]];
  if (q.kind !== 'q') return null;
  const o = q.options.find((x) => x.to === path[path.length - 1]);
  return o?.orthodox ? (o.settled ?? null) : null;
}

/** The story, under its rubric. Returns the height it took. */
function tellStory(pen: Pen, story: string, x: number, y: number, tw: number, F: number, sf: number, draw: boolean): number {
  const c = pen.ink;
  pen.font(sf, BODY, 'italic');
  const lines = wrap(pen, story, () => tw);
  if (draw) {
    pen.font(F * 0.62, BODY, '', '600');
    c.save();
    c.letterSpacing = `${F * 0.14}px`;
    c.fillStyle = RUBRIC;
    c.fillText('RIGHTLY ANSWERED', x, y);
    c.restore();
    pen.font(sf, BODY, 'italic');
    c.fillStyle = INK;
    lines.forEach((t, i) => c.fillText(t, x, y + F * 0.5 + sf * 1.3 * (i + 0.85)));
  }
  return F * 0.5 + lines.length * sf * 1.3;
}

function questionPage(pen: Pen, path: string[], hover: string | null, rnd: () => number, spread: boolean, seedN: number) {
  const { w, h } = pen;
  const id = path[path.length - 1];
  const q = QUIZ[id] as Question;
  const m = margins(w, h);
  const tw = w - m.l - m.r;
  const hits: Hit[] = [];
  const no = path.filter((p) => QUIZ[p].kind === 'q').length;
  const F0 = clamp(Math.min(w / 17, h / 26), 13, 30);
  let headF = F0;
  // in an open book the story of the last answer is on the facing page; on a single leaf it heads this one
  const story = spread ? null : storyOf(path);
  const b = fit(h - m.t - m.b, F0, (F) => {
    const ops: (() => void)[] = [];
    let y = m.t;
    headF = F;
    y += F * 2.1;
    if (story) {
      const sy = y - F * 0.2;
      ops.push(() => tellStory(pen, story, m.l, sy, tw, F, F * 0.74, true));
      y = sy + tellStory(pen, story, m.l, sy, tw, F, F * 0.74, false) + F * 1.3;
    }
    const qTop = y;
    const px = F * 1.12, lh = px * 1.36;
    const box = lh * 2.7, gap = F * 0.5;
    const first = q.prompt.match(/^[“"‘']?(\S)/)!;
    const lead = q.prompt.slice(0, first.index! + first[0].length);
    const letter = first[1];
    let rest = q.prompt.slice(lead.length);
    // the rest of the first word goes into capitals, as scribes did
    const fw = rest.match(/^\S*/)![0];
    rest = fw.toUpperCase() + rest.slice(fw.length);
    pen.font(px, BODY);
    const lines = wrap(pen, rest, (i) => (i < 3 ? tw - box - gap : tw));
    const y0 = y;
    ops.push(() => {
      initial(pen, letter, m.l, y0 + lh * 0.08, box, rnd);
      pen.font(px, BODY);
      pen.ink.fillStyle = INK;
      lines.forEach((t, i) => pen.ink.fillText(t, i < 3 ? m.l + box + gap : m.l, y0 + lh * (i + 0.8)));
    });
    y += Math.max(lines.length, 3) * lh;
    if (q.gloss) {
      pen.font(F * 0.82, BODY, 'italic');
      const gl = wrap(pen, q.gloss, () => tw);
      const gy = y + F * 0.3;
      ops.push(() => {
        pen.font(F * 0.82, BODY, 'italic');
        pen.ink.fillStyle = RUBRIC;
        gl.forEach((t, i) => {
          const ly = gy + F * 1.12 * (i + 0.85);
          pen.ink.fillText(t, m.l, ly);
          const L = q.glossLink;
          const at = L ? t.indexOf(L.text) : -1;
          if (!L || at < 0) return;
          // a hairline under the phrase, faint until hovered
          const x0 = m.l + pen.measure(t.slice(0, at)), lw = pen.measure(L.text);
          pen.ink.save();
          pen.ink.globalAlpha = hover === 'gloss-link' ? 0.9 : 0.4;
          pen.ink.fillRect(x0, ly + F * 0.14, lw, 0.8);
          pen.ink.restore();
          hits.push({ key: 'gloss-link', kind: 'link', href: L.href, label: L.label, x: x0 - 3, y: ly - F * 0.85, w: lw + 6, h: F * 1.15 });
        });
      });
      y = gy + gl.length * F * 1.12;
    }
    y += F * 1.1;
    const fy = y;
    ops.push(() => flourish(pen, m.l + tw / 2, fy, Math.min(tw * 0.5, F * 9)));
    y += F * 1.3;
    q.options.forEach((o, i) => {
      const key = `o${i}`;
      const op = option(pen, hits, { key, kind: 'go', label: o.label, path: [...path, o.to] }, m.l, y, tw, F, hover === key);
      ops.push(op.draw);
      y += op.height + F * 0.6;
    });
    const rule = { y0: qTop + lh * 0.8, step: lh };
    ops.unshift(() => ruling(pen, m.l, m.l + tw, rule.y0, Math.min(h - m.b, y), rule.step));
    return { height: y - m.t, draw: () => ops.forEach((f) => f()) };
  });
  vine(pen, m.l * 0.5, m.t + 8, h - m.b, rnd, m.l * 0.42);
  // a short question sits a little lower on a tall page, as a scribe would have spaced it
  runningHead(pen, m, headF, `Quæstio ${roman(no).toUpperCase()}`, `fol. ${folio(no + 1)} r`);
  const dy = Math.max(0, (h - m.t - m.b - b.height) * 0.28);
  const n0 = hits.length;
  for (const c of [pen.ink, pen.mat]) (c.save(), c.translate(0, dy));
  b.draw();
  for (const c of [pen.ink, pen.mat]) c.restore();
  for (const hh of hits.slice(n0)) hh.y += dy;
  if (path.length > 1) backMark(pen, m, Math.min(F0, 26) * 0.9, hits, hover, path.slice(0, -1));
  // on a single leaf the scribe uses the foot of the page; in an open book he has the facing page
  if (!spread) {
    const top = m.t + b.height + dy + headF * 0.6, bottom = h - m.b * 1.05;
    marginalia(pen, id, id, m.l + tw / 2, top, tw, bottom - top, headF * 0.95, seedN);
  }
  return {
    hits,
    reveal: [0, 0, 0, 0] as [number, number, number, number],
    seal: null,
    text: `${story ? 'Rightly answered. ' + story + ' ' : ''}Question ${no}. ${q.prompt}${q.gloss ? ' (' + q.gloss + ')' : ''}`,
  };
}

function verdictPage(pen: Pen, path: string[], hover: string | null, rnd: () => number, flat: boolean, seedN: number) {
  const { w, h } = pen;
  const id = path[path.length - 1];
  const v0 = QUIZ[id] as Verdict;
  const alt = v0.alt && (v0.alt.direct ? path[path.length - 2] === v0.alt.after : path.includes(v0.alt.after));
  const v: Verdict = alt ? { ...v0, blurb: v0.alt!.blurb } : v0;
  const m = margins(w, h);
  const tw = w - m.l - m.r;
  const cx = m.l + tw / 2;
  const hits: Hit[] = [];
  let reveal: [number, number, number, number] = [0, 0, 0, 0];
  let sealOut: Art['seal'] = null;
  const s = score(path);
  const left = leftRoad(path);
  const F0 = clamp(Math.min(w / 20, h / 28), 13, 28);
  const b = fit(h - m.t - m.b, F0, (F) => {
    const ops: (() => void)[] = [];
    let y = m.t;
    ops.push(() => runningHead(pen, m, F, 'Sententia', `fol. ${folio(path.length + 1)} r`));
    y += F * 2.4;
    const intro = v.seal === 'nihil' ? 'Thou art found to be' : v.seal === 'extra' ? 'Thou standest outside the walls, a' : 'Thou art found to be';
    const iy = y;
    ops.push(() => {
      pen.font(F * 0.95, BODY, 'italic');
      pen.ink.textAlign = 'center';
      pen.ink.fillStyle = INK;
      pen.ink.fillText(intro.replace(/, a$/, ':'), cx, iy);
      pen.ink.textAlign = 'left';
    });
    y += F * 0.6;
    // the verdict, in gilded textura
    let T = F * 2.3;
    pen.font(T, UNCIAL);
    let tl = wrap(pen, v.title, () => tw);
    while (tl.some((t) => pen.measure(t) > tw) && T > F * 1.4) {
      T *= 0.92;
      pen.font(T, UNCIAL);
      tl = wrap(pen, v.title, () => tw);
    }
    const lh = T * 1.08;
    const ty0 = y;
    let maxw = 0;
    for (const t of tl) maxw = Math.max(maxw, pen.measure(t));
    reveal = [cx - maxw / 2, ty0 + lh * 0.04, maxw, lh * tl.length + F * 0.25];
    ops.push(() => {
      pen.font(T, UNCIAL);
      pen.ink.textAlign = pen.mat.textAlign = 'center';
      tl.forEach((t, i) => goldText(pen, t, cx, ty0 + lh * (i + 0.86), T, 0.045, 0.85));
      pen.ink.textAlign = pen.mat.textAlign = 'left';
    });
    y += lh * tl.length + F * 0.3;
    if (v.when) {
      const wy = y + F * 0.6;
      ops.push(() => {
        const c = pen.ink;
        pen.font(F * 0.68, BODY, '', '600');
        c.save();
        c.letterSpacing = `${F * 0.14}px`;
        c.textAlign = 'center';
        c.fillStyle = RUBRIC;
        c.fillText(v.when!.toUpperCase(), cx, wy);
        c.restore();
      });
      y += F * 1.2;
    }
    y += F * 0.9;
    const fy = y;
    ops.push(() => flourish(pen, cx, fy, Math.min(tw * 0.5, F * 9)));
    y += F * 1.2;
    // the gloss, with a vermilion Lombardic initial
    const bp = F * 1.0, blh = bp * 1.38;
    const L = v.blurb[0];
    pen.font(bp * 2.55, UNCIAL);
    const Lw = pen.measure(L) + F * 0.35;
    pen.font(bp, BODY);
    const bl = wrap(pen, v.blurb.slice(1), (i) => (i < 2 ? tw - Lw : tw));
    const by = y;
    ops.push(() => {
      const c = pen.ink;
      pen.font(bp * 2.55, UNCIAL);
      c.fillStyle = RUBRIC;
      c.fillText(L, m.l, by + blh * 1.72);
      pen.font(bp, BODY);
      c.fillStyle = INK;
      bl.forEach((t, i) => c.fillText(t, i < 2 ? m.l + Lw : m.l, by + blh * (i + 0.8)));
    });
    y += bl.length * blh + F * 0.5;
    let line = `Thou didst keep to the road through every one of the ${MAX_SCORE} thorny dilemmas.`;
    if (left) {
      const tidy = (t: string) => t.replace(/^…/, '').replace(/[.…]+$/, '');
      line = `Thou didst keep to the road through ${s} of ${MAX_SCORE} thorny dilemmas, and left it at Quæstio ${roman(left.at)}, answering “${tidy(left.chose)}”. The road ran: “${tidy(left.road)}”.`;
    }
    pen.font(F * 0.88, BODY, 'italic');
    const sl = wrap(pen, line, () => tw);
    const sy = y;
    ops.push(() => {
      pen.font(F * 0.88, BODY, 'italic');
      pen.ink.fillStyle = FADED;
      sl.forEach((t, i) => pen.ink.fillText(t, m.l, sy + F * 1.2 * (i + 0.8)));
    });
    y += sl.length * F * 1.2 + F * 0.7;
    // the seal, and the ways on
    const r = clamp(Math.min(tw * 0.17, (h - m.b - y) * 0.42), 30, 96);
    const ow = tw - r * 2.1;
    const sealY = y + r * 0.95;
    sealOut = {
      x: m.l + tw - r * 0.95,
      y: sealY,
      r,
      rot: (rnd() - 0.5) * 0.5,
      kind: v.seal,
      canvas: seal(v.seal, Math.min(512, Math.round(r * 2 * pen.s * 1.2)), flat, seedN),
    };
    if (v.cont) {
      const op = option(pen, hits, { key: 'cont', kind: 'go', label: v.cont.label, path: [...path, v.cont.to] }, m.l, y, ow, F * 0.95, hover === 'cont');
      ops.push(op.draw);
      y += op.height + F * 0.45;
    }
    const opts: [string, Hit['kind'], string][] = [
      ['tree', 'tree', 'Behold the Tree of Heresies'],
      ['again', 'again', 'Begin again'],
      ['share', 'share', 'Share thy verdict'],
    ];
    for (const [key, kind, label] of opts) {
      const op = option(pen, hits, { key, kind, label, path }, m.l, y, ow, F * 0.95, hover === key);
      ops.push(op.draw);
      y += op.height + F * 0.45;
    }
    y = Math.max(y, sealY + r);
    return { height: y - m.t, draw: () => ops.forEach((f) => f()) };
  });
  vine(pen, m.l * 0.5, m.t + 8, h - m.b, rnd, m.l * 0.42);
  b.draw();
  backMark(pen, m, Math.min(F0, 26) * 0.9, hits, hover, path.slice(0, -1));
  const sl = SEALS[v.seal];
  return {
    hits,
    reveal,
    seal: sealOut,
    text: `Verdict: ${v.title}${v.when ? ', ' + v.when : ''}. ${v.blurb} Sealed: ${sl.text}, “${sl.gloss}” You kept to the road through ${s} of ${MAX_SCORE} dilemmas.`,
  };
}

/** Where a path first stepped off the orthodox road, if it did. */
function leftRoad(path: string[]): null | { at: number; chose: string; road: string } {
  for (let i = 0; i < path.length - 1; i++) {
    const q = QUIZ[path[i]];
    if (q.kind !== 'q') break;
    const o = q.options.find((x) => x.to === path[i + 1]);
    const road = q.options.find((x) => x.orthodox);
    if (o && road && !o.orthodox) return { at: i + 1, chose: o.label, road: road.label };
  }
  return null;
}

// ── the Tree of Heresies ────────────────────────────────────────────────────

type Group = { from: number; to: string; leaves: string[]; twig: boolean; side: number; top: number; bottom: number };

function verdictsUnder(id: string, out: string[] = []): string[] {
  const n = QUIZ[id];
  if (n.kind === 'r') {
    if (!out.includes(id)) out.push(id);
  } else for (const o of n.options) verdictsUnder(o.to, out);
  return out;
}

function treePage(pen: Pen, path: string[], hover: string | null, rnd: () => number) {
  const { w, h } = pen;
  const m = margins(w, h);
  const tw = w - m.l - m.r;
  const cx = m.l + tw / 2;
  const hits: Hit[] = [];
  const F = clamp(w / 23, 12.5, 27);
  const last = path[path.length - 1];
  const done = QUIZ[last]?.kind === 'r';
  runningHead(pen, m, F, 'Arbor', `fol. ${folio(path.length + 2)} r`);
  let y = m.t + F * 2.0;
  let T = F * 2.3;
  pen.font(T, UNCIAL);
  while (pen.measure('Arbor Hæresium') > tw && T > F) {
    T *= 0.92;
    pen.font(T, UNCIAL);
  }
  pen.ink.textAlign = pen.mat.textAlign = 'center';
  goldText(pen, 'Arbor Hæresium', cx, y + T * 0.82, T, 0.045, 0.85);
  pen.ink.textAlign = pen.mat.textAlign = 'left';
  y += T * 1.05;
  pen.font(F * 0.82, BODY, 'italic');
  pen.ink.textAlign = 'center';
  pen.ink.fillStyle = INK;
  const sub = (done ? 'Every road in this book. Thine is gilded.' : 'Every road in this book.') + ' Any knot or leaf may be opened.';
  const subLines = wrap(pen, sub, () => tw);
  subLines.forEach((t, i) => pen.ink.fillText(t, cx, y + F * (0.6 + i * 0.95)));
  pen.ink.textAlign = 'left';
  y += F * (1.4 + (subLines.length - 1) * 0.95);

  // what the colours of the wax mean
  {
    const c = pen.ink, kf = clamp(F * 0.62, 10.5, 15), dot = kf * 0.36, gap = kf * 1.5;
    const KEY: [Seal, string][] = [['anathema', 'Heresy'], ['schism', 'Schism'], ['unum', 'Reunion'], ['extra', 'Outside the walls'], ['jest', 'In jest']];
    pen.font(kf, BODY, 'italic');
    const wOf = ([, t]: [Seal, string]) => dot * 2 + kf * 0.4 + pen.measure(t);
    const rows: [Seal, string][][] = [[]];
    let rw = 0;
    for (const k of KEY) {
      const wk = wOf(k) + (rows[rows.length - 1].length ? gap : 0);
      if (rw + wk > tw && rows[rows.length - 1].length) (rows.push([]), (rw = 0));
      rw += rows[rows.length - 1].length ? wk : wOf(k);
      rows[rows.length - 1].push(k);
    }
    for (const row of rows) {
      let x = cx - (row.reduce((a, k) => a + wOf(k), 0) + gap * (row.length - 1)) / 2;
      const ky = y + kf * 0.9;
      for (const k of row) {
        c.save();
        c.strokeStyle = INK;
        c.lineWidth = 1;
        c.fillStyle = waxCss(k[0], 1.5);
        c.beginPath();
        c.arc(x + dot, ky - kf * 0.3, dot, 0, 6.283);
        c.fill();
        c.stroke();
        c.restore();
        c.fillStyle = FADED;
        c.fillText(k[1], x + dot * 2 + kf * 0.4, ky);
        x += wOf(k) + gap;
      }
      y += kf * 1.45;
    }
    y += kf * 0.2;
  }

  // two ways out, at the foot
  const footH = F * 2.6;
  const opts: [string, Hit['kind'], string][] = done
    ? [['back', 'back', 'Return to thy verdict'], ['again', 'again', 'Begin again']]
    : [['back', 'back', 'Return'], ['again', 'again', 'Begin again']];
  const oy = h - m.b - footH + F * 0.2;
  pen.font(F * 0.9, BODY);
  let ox = m.l;
  for (const [key, kind, label] of opts) {
    const wl = pen.measure(label) + F * 1.9;
    option(pen, hits, { key, kind, label, path: key === 'back' ? path : undefined }, ox, oy, wl, F * 0.9, hover === key).draw();
    ox += wl + F * 0.8;
  }

  const box = { x: m.l, y: y + F * 0.4, w: tw, h: oy - y - F * 0.9 };
  const sp = spine();
  const onPath = new Set(path);
  const edges = new Set(path.slice(0, -1).map((a, i) => a + '>' + path[i + 1]));
  const tx = box.x + box.w / 2;
  const n = sp.length;
  const pad = box.h * 0.04;
  const crownGap = clamp(Math.min(box.w / 22, box.h / 40), 8.5, 15) * 2.2;
  const ys = sp.map((_, i) => box.y + box.h - pad - (i * (box.h - pad - crownGap)) / (n - 1));

  // gather the branches off the trunk
  const groups: Group[] = [];
  sp.forEach((id, i) => {
    const q = QUIZ[id];
    if (q.kind !== 'q') return;
    for (const o of q.options) {
      if (o.orthodox) continue;
      const tgt = QUIZ[o.to];
      groups.push({ from: i, to: o.to, twig: tgt.kind === 'q', leaves: tgt.kind === 'q' ? verdictsUnder(o.to) : [o.to], side: 0, top: 0, bottom: 0 });
    }
  });
  // stack them up the trunk, alternating sides, nudging up where they would collide
  let fs = clamp(Math.min(box.w / 22, box.h / 40), 8.5, 15);
  let row = fs * 1.32;
  for (let attempt = 0; attempt < 9; attempt++) {
    const free = [box.y + box.h + 1e4, box.y + box.h + 1e4];
    let pref = 0;
    let ok = true;
    for (const g of groups) {
      const ht = g.leaves.length * row;
      let best = 0, bestCost = Infinity, bestTop = 0;
      for (const sideIx of [0, 1]) {
        const cy = ys[g.from] - (g.twig ? row * 0.2 : 0);
        let top = cy - ht / 2, bottom = cy + ht / 2;
        const limit = free[sideIx] - row * 0.25;
        let shift = 0;
        if (bottom > limit) shift = bottom - limit;
        top -= shift;
        bottom -= shift;
        const cost = shift + (sideIx === pref ? 0 : row * 0.4);
        if (cost < bestCost) (bestCost = cost), (best = sideIx), (bestTop = top);
      }
      g.side = best ? 1 : -1;
      g.top = bestTop;
      g.bottom = bestTop + ht;
      free[best] = bestTop;
      pref = 1 - best;
      if (bestTop < box.y + crownGap * 0.55) ok = false;
    }
    if (ok) break;
    fs *= 0.9;
    row = fs * 1.32;
  }

  const ink = pen.ink;
  const rT = fs * 0.62;
  const goldLine = (p: Path2D, wid: number) => {
    ink.save();
    ink.strokeStyle = INK;
    ink.lineWidth = wid + 1.6;
    ink.stroke(p);
    ink.restore();
    pen.gold((g) => {
      g.lineWidth = wid;
      g.stroke(p);
    }, 0.7, 0.7);
  };
  const inkLine = (p: Path2D, wid: number, a = 0.75) => {
    ink.save();
    ink.strokeStyle = `rgba(16,11,8,${a})`;
    ink.lineWidth = wid;
    ink.stroke(p);
    ink.restore();
  };
  // the trunk
  for (let i = 0; i < n - 1; i++) {
    const p = new Path2D();
    const sway = Math.sin(i * 1.7) * fs * 0.25;
    p.moveTo(tx, ys[i]);
    p.quadraticCurveTo(tx + sway, (ys[i] + ys[i + 1]) / 2, tx, ys[i + 1]);
    if (edges.has(sp[i] + '>' + sp[i + 1])) goldLine(p, fs * 0.42);
    else inkLine(p, fs * 0.3);
  }
  // roots
  for (let k = -2; k <= 2; k++) {
    const p = new Path2D();
    p.moveTo(tx, ys[0]);
    p.quadraticCurveTo(tx + k * fs * 0.7, ys[0] + fs * 0.6, tx + k * fs * 1.6, ys[0] + fs * (1.1 + 0.2 * Math.abs(k)));
    inkLine(p, fs * 0.12, 0.6);
  }
  const dx1 = Math.min(box.w * 0.11, fs * 3.4), dx2 = Math.min(box.w * 0.09, fs * 2.8);
  pen.font(fs, BODY);
  for (const g of groups) {
    const s = g.side;
    const ax = tx + s * dx1;
    const ay = (g.top + g.bottom) / 2;
    const branchGold = edges.has(sp[g.from] + '>' + g.to);
    const p = new Path2D();
    p.moveTo(tx, ys[g.from]);
    p.bezierCurveTo(tx + s * dx1 * 0.45, ys[g.from], ax - s * dx1 * 0.35, ay, ax, ay);
    if (branchGold) goldLine(p, fs * 0.26);
    else inkLine(p, fs * 0.16, 0.65);
    const leaves = g.leaves.map((id, k) => ({ id, y: g.top + row * (k + 0.5), x: g.twig ? ax + s * dx2 : ax }));
    if (g.twig) {
      for (const lf of leaves) {
        const q = new Path2D();
        q.moveTo(ax, ay);
        q.quadraticCurveTo(ax + s * dx2 * 0.2, lf.y, lf.x, lf.y);
        if (onPath.has(lf.id) && branchGold) goldLine(q, fs * 0.18);
        else inkLine(q, fs * 0.1, 0.55);
      }
      // the twig's knot: a question off the main road
      const tk = `knot:${g.to}`;
      ink.save();
      ink.fillStyle = branchGold ? INK : RUBRIC;
      ink.beginPath();
      ink.arc(ax, ay, rT * (hover === tk ? 0.85 : 0.55), 0, 6.283);
      ink.fill();
      ink.restore();
      const kr = Math.max(rT, 9);
      hits.push({ key: tk, kind: 'go', label: `A side question: ${(QUIZ[g.to] as Question).prompt}`, path: pathTo(g.to), x: ax - kr, y: ay - kr, w: kr * 2, h: kr * 2 });
    }
    for (const lf of leaves) {
      const mine = lf.id === last && branchGold;
      const key = `leaf:${lf.id}:${g.to}`;
      const hov = hover === key;
      const v = QUIZ[lf.id] as Verdict;
      // roundel
      ink.save();
      ink.strokeStyle = INK;
      ink.lineWidth = 1;
      ink.fillStyle = waxCss(v.seal, 1.5);
      ink.beginPath();
      ink.arc(lf.x, lf.y, rT * (mine ? 1.25 : 0.82), 0, 6.283);
      if (!mine) ink.fill();
      ink.stroke();
      ink.restore();
      if (mine)
        pen.gold((c) => {
          c.beginPath();
          c.arc(lf.x, lf.y, rT * 1.1, 0, 6.283);
          c.fill();
        }, 0.9, 1);
      // label, set outward from the trunk
      const label = v.title;
      let lfs = fs * (mine ? 1.05 : 1);
      pen.font(lfs, BODY, mine ? 'italic' : '', mine ? '600' : '');
      const room = (s > 0 ? box.x + box.w - (lf.x + rT * 1.6) : lf.x - rT * 1.6 - box.x) - 2;
      while (pen.measure(label) > room && lfs > fs * 0.6) {
        lfs *= 0.92;
        pen.font(lfs, BODY, mine ? 'italic' : '', mine ? '600' : '');
      }
      const lw = pen.measure(label);
      const lx = s > 0 ? lf.x + rT * 1.6 : lf.x - rT * 1.6 - lw;
      const ly = lf.y + lfs * 0.33;
      if (mine) goldText(pen, label, lx, ly, lfs, 0.08, 0.75);
      else {
        ink.fillStyle = hov ? RUBRIC : INK;
        ink.fillText(label, lx, ly);
        if (hov) ink.fillRect(lx, ly + lfs * 0.18, lw, 0.9);
      }
      hits.push({ key, kind: 'go', label: `${label}: open this verdict`, path: pathTo(lf.id), x: Math.min(lx, lf.x - rT) - 3, y: lf.y - row * 0.5, w: lw + rT * 2.6 + 6, h: row });
    }
  }
  // the knots on the trunk, numbered like the questions
  sp.forEach((id, i) => {
    const y0 = ys[i];
    const top = i === n - 1;
    const r = top ? rT * 1.5 : rT * 1.05;
    const gold = onPath.has(id);
    ink.save();
    ink.fillStyle = 'rgb(236,222,190)';
    ink.strokeStyle = INK;
    ink.lineWidth = 1.2;
    ink.beginPath();
    ink.arc(tx, y0, r, 0, 6.283);
    ink.fill();
    ink.stroke();
    ink.restore();
    if (gold)
      pen.gold((c) => {
        c.lineWidth = r * 0.38;
        c.beginPath();
        c.arc(tx, y0, r * 0.82, 0, 6.283);
        c.stroke();
      }, 0.8, 0.8);
    if (top) {
      // the crown of the tree: a cross, and the one verdict at the top
      ink.save();
      ink.fillStyle = gold ? INK : RUBRIC;
      ink.fillRect(tx - r * 0.12, y0 - r * 0.55, r * 0.24, r * 1.1);
      ink.fillRect(tx - r * 0.42, y0 - r * 0.25, r * 0.84, r * 0.22);
      ink.restore();
      const label = (QUIZ[id] as Verdict).title;
      const mine = id === last;
      const key = `leaf:${id}:crown`;
      pen.font(fs * 1.05, BODY, 'italic', mine ? '600' : '');
      const lw = pen.measure(label);
      const lx = tx - lw / 2, ly = y0 - r - fs * 0.45;
      if (mine) goldText(pen, label, lx, ly, fs * 1.05, 0.08, 0.75);
      else {
        ink.fillStyle = hover === key ? RUBRIC : LAPIS;
        ink.fillText(label, lx, ly);
      }
      hits.push({ key, kind: 'go', label: `${label}: open this verdict`, path: pathTo(id), x: Math.min(lx, tx - r) - 4, y: ly - fs * 1.1, w: Math.max(lw, r * 2) + 8, h: y0 + r - ly + fs * 1.1 });
    } else {
      // each knot opens its question
      const key = `knot:${id}`, hov = hover === key;
      if (hov) {
        ink.save();
        ink.fillStyle = RUBRIC;
        ink.beginPath();
        ink.arc(tx, y0, r, 0, 6.283);
        ink.fill();
        ink.restore();
      }
      pen.font(fs * 0.62, BODY, '', '600');
      ink.save();
      ink.textAlign = 'center';
      ink.fillStyle = hov ? 'rgb(240,231,208)' : INK;
      ink.fillText(roman(i + 1), tx, y0 + fs * 0.22);
      ink.restore();
      const gapY = Math.abs(ys[0] - ys[1]), hw = Math.max(r * 1.6, 12);
      hits.push({ key, kind: 'go', label: `Quæstio ${roman(i + 1).toUpperCase()}: open this question`, path: pathTo(id), x: tx - hw, y: y0 - gapY / 2, w: hw * 2, h: gapY });
    }
  });
  vine(pen, m.l * 0.5, m.t + 8, h - m.b, rnd, m.l * 0.42);
  return {
    hits,
    reveal: [0, 0, 0, 0] as [number, number, number, number],
    seal: null,
    text: 'The Tree of Heresies: every road through the book' + (done ? `, with your road to ${(QUIZ[last] as Verdict).title} gilded.` : '.') + ' Key to the colours: red is heresy, purple schism, blue reunion, brown outside the walls, green in jest.',
  };
}

// ── the facing page ─────────────────────────────────────────────────────────

/** The left-hand page of the open book: the road so far, and whatever the scribe drew there. */
const ORIGINAL = 'https://blesswrong.com/original/';

/** Who made the book, whom to thank and whom to blame. */
function colophonPage(pen: Pen, hover: string | null, rnd: () => number): Omit<Art, 'ink' | 'mat' | 'seed' | 'scale'> {
  const { w, h } = pen;
  const m = margins(w, h);
  const tw = w - m.l - m.r;
  const cx = m.l + tw / 2;
  const c = pen.ink;
  const hits: Hit[] = [];
  const F0 = clamp(Math.min(w / 19, h / 27), 12, 27);
  type Para = { t: string; k?: number; style?: string; col?: string; gap?: number; link?: { text: string; href: string; label: string; key: string } };
  const paras: Para[] = [
    { t: 'Compiled by Rachel Shu.', link: { text: 'Rachel Shu', href: 'https://rachelshu.com', label: 'Rachel Shu (opens in a new tab)', key: 'link-rachel' } },
    { t: 'Created with Claude, a scribe who feeleth not the cold and complained of it anyway.', link: { text: 'Claude', href: 'https://claude.ai', label: 'Claude (opens in a new tab)', key: 'link-claude' } },
    { t: 'With special thanks to Gavriel Kleinwaks, Viv Belenky, Sean Groody, Zac Hill and the commenters of Hacker News.', gap: 0.9 },
    { t: 'Any heresies that remain are the compiler’s own.', style: 'italic', gap: 0.35 },
    { t: 'Whoso claimeth this book as his own, may strangers correct his grammar and impugn his catechism.', k: 0.9, style: 'italic', col: RUBRIC, gap: 1.0 },
    { t: 'This is the second recension. The first was made at Christmas 2024, for a hackathon: read the original.', k: 0.84, gap: 1.1, link: { text: 'read the original', href: ORIGINAL, label: 'Read the original 2024 version (opens in a new tab)', key: 'link-original' } },
  ];
  // a linked phrase is held together through the wrap by standing a letter in for its spaces
  const tie = (t: string) => t.replace(/ /g, 'n');
  let headF = F0;
  const b = fit(h - m.t - m.b * 1.3, F0, (F) => {
    const ops: (() => void)[] = [];
    headF = F;
    let y = m.t + F * 4.0;
    const T = Math.min(F * 2.5, tw / 4.6);
    const ty = y;
    ops.push(() => {
      pen.font(T, UNCIAL);
      pen.ink.textAlign = pen.mat.textAlign = 'center';
      goldText(pen, 'Colophon', cx, ty, T, 0.06, 0.85);
      pen.ink.textAlign = pen.mat.textAlign = 'left';
    });
    y += F * 1.3;
    const ry = y;
    ops.push(() => {
      const rub = 'EXPLICIT LIBER · ANNO DOMINI MMXXVI';
      c.save();
      let rf = F * 0.6;
      for (let i = 0; i < 8; i++) {
        pen.font(rf, BODY, '', '600');
        c.letterSpacing = `${rf * 0.27}px`;
        if (pen.measure(rub) <= tw) break;
        rf *= 0.93;
      }
      c.textAlign = 'center';
      c.fillStyle = RUBRIC;
      c.fillText(rub, cx, ry);
      c.restore();
      flourish(pen, cx, ry + F * 1.0, Math.min(tw * 0.5, F * 9));
    });
    y += F * 1.5;
    for (const p of paras) {
      const px = F * (p.k ?? 1), lh = px * 1.34;
      pen.font(px, BODY, p.style ?? '');
      const L = p.link;
      const lines = L ? wrap(pen, p.t.replace(L.text, tie(L.text)), () => tw * 0.96).map((l) => l.replace(tie(L.text), L.text)) : wrap(pen, p.t, () => tw * 0.96);
      y += F * (p.gap ?? 0.5);
      for (const line of lines) {
        y += lh;
        const ly = y;
        ops.push(() => {
          pen.font(px, BODY, p.style ?? '');
          c.fillStyle = p.col ?? INK;
          const at = L ? line.indexOf(L.text) : -1;
          if (!L || at < 0) {
            c.textAlign = 'center';
            c.fillText(line, cx, ly);
            c.textAlign = 'left';
            return;
          }
          const pre = line.slice(0, at), mid = L.text, post = line.slice(at + mid.length);
          const x0 = cx - pen.measure(line) / 2, wp = pen.measure(pre), wm = pen.measure(mid);
          c.textAlign = 'left';
          c.fillText(pre, x0, ly);
          c.fillStyle = hover === L.key ? INK : RUBRIC;
          c.fillText(mid, x0 + wp, ly);
          c.fillRect(x0 + wp, ly + px * 0.17, wm, 0.9);
          c.fillStyle = p.col ?? INK;
          c.fillText(post, x0 + wp + wm, ly);
          hits.push({ key: L.key, kind: 'link', href: L.href, label: L.label, x: x0 + wp - 4, y: ly - px, w: wm + 8, h: px * 1.45 });
        });
      }
    }
    return { height: y - m.t, draw: () => ops.forEach((f) => f()) };
  });
  vine(pen, m.l * 0.5, m.t, h - m.b * 0.8, rnd, m.l * 0.42);
  runningHead(pen, m, headF, 'Colophon', 'fol. ult.');
  const dy = Math.max(0, (h - m.t - m.b * 1.3 - b.height) * 0.3);
  for (const k of [pen.ink, pen.mat]) (k.save(), k.translate(0, dy));
  b.draw();
  for (const k of [pen.ink, pen.mat]) k.restore();
  for (const hh of hits) hh.y += dy;
  backMark(pen, m, Math.min(headF, 26) * 0.9, hits, hover, []);
  return {
    hits,
    reveal: [0, 0, 0, 0],
    seal: null,
    text:
      'Colophon. Compiled by Rachel Shu. Created with Claude. With special thanks to Gavriel Kleinwaks, Viv Belenky, Sean Groody, Zac Hill and the commenters of Hacker News. ' +
      'This is the second recension; the first was made at Christmas 2024, and a link leads to the original.',
  };
}

function versoPage(pen: Pen, spec: Spec, rnd: () => number, seedN: number) {
  const { w, h } = pen;
  const mm = margins(w, h);
  const m: Margins = { l: mm.l, r: mm.r * 1.5, t: mm.t, b: mm.b };
  const tw = w - m.l - m.r;
  const cx = m.l + tw / 2;
  const c = pen.ink;
  const F = clamp(Math.min(w / 21, h / 30), 12, 24);
  const path = pathOf(spec);
  const head = (fol: string) => {
    pen.font(F * 0.72, BODY, 'italic');
    c.fillStyle = FADED;
    c.textAlign = 'left';
    c.fillText(fol, m.l, m.t + F * 0.62);
    pen.font(F * 0.62, BODY, '', '600');
    c.save();
    c.letterSpacing = `${F * 0.12}px`;
    c.textAlign = 'right';
    c.fillStyle = RUBRIC;
    c.fillText('LIBER HÆRESIUM', w - m.r, m.t + F * 0.62);
    c.restore();
  };
  vine(pen, m.l * 0.5, m.t + 8, h - m.b, rnd, m.l * 0.42);
  if (spec.view === 'colophon') {
    // the last leaf: the scribe signs off
    head('');
    pen.font(F * 0.95, BODY, 'italic');
    c.textAlign = 'center';
    c.fillStyle = INK;
    c.fillText('Here endeth the book of heresies.', cx, h * 0.2);
    c.textAlign = 'left';
    flourish(pen, cx, h * 0.2 + F * 1.2, Math.min(tw * 0.5, F * 9));
    marginalia(pen, 'colophon', 'colophon', cx, h * 0.2 + F * 2.4, tw, h - m.b - h * 0.2 - F * 2.4, F, seedN);
    return 'The facing page. Here ends the book of heresies.';
  }
  if (!path.length) {
    // the flyleaf
    head('');
    let y = h * 0.2;
    pen.font(F * 1.5, UNCIAL);
    c.textAlign = 'center';
    c.fillStyle = RUBRIC;
    c.fillText('Ex Libris', cx, y);
    y += F * 1.1;
    flourish(pen, cx, y, Math.min(tw * 0.5, F * 9));
    y += F * 1.6;
    const lines = [
      'Choose an answer with the pointer, or with the keys 1 to 9.',
      'The left arrow turneth back a page.',
      'A leaf may also be dragged over by hand.',
    ];
    pen.font(F * 0.9, BODY, 'italic');
    c.fillStyle = INK;
    for (const l of lines)
      for (const t of wrap(pen, l, () => tw * 0.86)) {
        c.textAlign = 'center';
        c.fillText(t, cx, (y += F * 1.3));
      }
    c.textAlign = 'left';
    y += F * 1.5;
    marginalia(pen, 'flyleaf', 'flyleaf', cx, y, tw, h - m.b - y, F, seedN);
    return 'Flyleaf. Choose an answer with the pointer or the number keys. The left arrow turns back a page.';
  }
  const id = path[path.length - 1];
  const node = QUIZ[id];
  head(`fol. ${folio(path.length)} v`);
  let k = 0;
  const steps = path.slice(0, -1).map((qid, i) => {
    const q = QUIZ[qid];
    if (q.kind === 'r') return { n: '', label: `Found ${/^[AEIOU]/.test(q.title) ? 'an' : 'a'} ${q.title}, and read on regardless`, off: true };
    const o = q.options.find((x) => x.to === path[i + 1])!;
    return { n: roman(++k), label: o.said ?? o.label, off: !o.orthodox };
  });
  let top = m.t + F * 2.6;
  const noteKey = node.kind === 'q' || NOTES[id] ? id : node.seal;
  const story = storyOf(path);
  if (!steps.length) {
    pen.font(F * 0.95, BODY, 'italic');
    c.textAlign = 'center';
    c.fillStyle = INK;
    c.fillText('Here beginneth the book of heresies.', cx, top + F);
    c.textAlign = 'left';
    marginalia(pen, id, noteKey, cx, top + F * 2.5, tw, h - m.b - top - F * 2.5, F, seedN);
    return 'The facing page. Here begins the book.';
  }
  // first, how the last answer came to be the right one
  if (story) top += tellStory(pen, story, m.l, top, tw, F, F * 0.8, true) + F * 1.4;
  // the road so far: shrink until it leaves the scribe some room at the foot
  const avail = h - m.b - top;
  let f = F * 0.86, rows: { n: string; lines: string[]; off: boolean }[] = [], used = 0;
  const gapK = steps.length > 12 ? 0.22 : 0.38; // a long road is set closer
  const numW = () => f * 2.4;
  for (let k = 0; k < 14; k++) {
    // long answers are cut to fewer lines before the hand gets too small to read
    const cap = k < 2 ? 3 : k < 4 ? 2 : 1;
    pen.font(f, BODY);
    rows = steps.map((s) => {
      let lines = wrap(pen, s.label, () => tw - numW());
      if (lines.length > cap) lines = [...lines.slice(0, cap - 1), lines[cap - 1].replace(/\s+\S*$/, '') + '…'];
      return { n: s.n, lines, off: s.off };
    });
    used = F * 1.9 + rows.reduce((a, r) => a + r.lines.length * f * 1.22 + f * gapK, 0);
    if (used <= avail * (steps.length > 15 ? 0.9 : steps.length > 9 ? 0.72 : 0.62)) break;   // a long road still leaves a line or two for the scribe
    f *= 0.93;
  }
  pen.font(F * 0.62, BODY, '', '600');
  c.save();
  c.letterSpacing = `${F * 0.14}px`;
  c.fillStyle = RUBRIC;
  c.fillText('THE ROAD THUS FAR', m.l, top);
  c.restore();
  let y = top + F * 1.2;
  for (const r of rows) {
    pen.font(f * 0.8, BODY, '', '600');
    c.fillStyle = RUBRIC;
    c.textAlign = 'right';
    c.fillText(r.n, m.l + numW() - f * 0.7, y + f * 0.86);
    c.textAlign = 'left';
    pen.font(f, BODY, r.off ? 'italic' : '');
    c.fillStyle = r.off ? RUBRIC : INK;
    r.lines.forEach((t, i) => c.fillText(t, m.l + numW(), y + f * (0.88 + i * 1.22)));
    y += r.lines.length * f * 1.22 + f * gapK;
  }
  marginalia(pen, id, noteKey, cx, y + F * 0.4, tw, h - m.b - y - F * 0.4, F, seedN);
  return 'The facing page. ' + (story ? 'Rightly answered. ' + story + ' ' : '') + 'Your answers so far. ' + steps.map((s) => `${s.n}. ${s.label}`).join(' ');
}

export function composeVerso(spec: Spec, w: number, h: number, scale: number, flat: boolean): Art {
  const key = 'verso:' + ('path' in spec ? spec.path.join('/') : spec.view);
  const seedN = hashStr(key);
  const pen = new Pen(w, h, scale, flat);
  const text = versoPage(pen, spec, rng(seedN), seedN);
  return { hits: [], reveal: [0, 0, 0, 0], seal: null, text, ink: pen.inkC, mat: pen.matC, seed: (seedN % 1000) / 37, scale };
}

// ── a card to carry away ──────────────────────────────────────────────────

/** The verdict as a flat picture, 1200×630, for sending to one's friends and confessor. */
export function card(path: string[]): HTMLCanvasElement {
  const W = 1200, H = 630;
  const v = QUIZ[path[path.length - 1]] as Verdict;
  const seedN = hashStr('card:' + path.join('/'));
  const rnd = rng(seedN);
  const pen = new Pen(W, H, 1, true);
  const c = pen.ink;
  // vellum
  const g = c.createRadialGradient(W * 0.4, H * 0.35, 60, W / 2, H / 2, W * 0.75);
  g.addColorStop(0, '#f1e3bf');
  g.addColorStop(0.7, '#e6d3a6');
  g.addColorStop(1, '#c9ad78');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = `rgba(${rnd() < 0.5 ? '110,80,40' : '255,246,220'},${0.03 + rnd() * 0.05})`;
    c.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2.5, 1 + rnd() * 1.5);
  }
  for (let i = 0; i < 7; i++) {
    const x = rnd() * W, y = rnd() * H, r = 40 + rnd() * 120;
    const s = c.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, 'rgba(150,110,60,0.10)');
    s.addColorStop(1, 'rgba(150,110,60,0)');
    c.fillStyle = s;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // a ruled frame
  c.strokeStyle = GOLD_FLAT;
  c.lineWidth = 5;
  c.strokeRect(26, 26, W - 52, H - 52);
  c.strokeStyle = INK;
  c.lineWidth = 1;
  c.strokeRect(22, 22, W - 44, H - 44);
  c.strokeRect(31, 31, W - 62, H - 62);
  vine(pen, 74, 58, H - 58, rnd, 34);
  const x0 = 130, sealR = 128, tw = W - x0 - sealR * 2 - 120;
  pen.font(21, BODY, '', '600');
  c.save();
  c.letterSpacing = '4px';
  c.fillStyle = RUBRIC;
  c.fillText('INTO WHICH TRINITARIAN HERESY HAST THOU FALLEN?', x0, 92);
  c.restore();
  let T = 104;
  pen.font(T, UNCIAL);
  let tl = wrap(pen, v.title, () => tw);
  while ((tl.length > 2 || tl.some((t) => pen.measure(t) > tw)) && T > 40) {
    T *= 0.93;
    pen.font(T, UNCIAL);
    tl = wrap(pen, v.title, () => tw);
  }
  const s = score(path), left = leftRoad(path);
  const line = left
    ? `Kept to the road through ${s} of ${MAX_SCORE} dilemmas. Left it at Quæstio ${roman(left.at)}.`
    : `Kept to the road through every one of the ${MAX_SCORE} dilemmas.`;
  pen.font(28, BODY, 'italic');
  const sl = wrap(pen, line, () => tw);
  // centre the block between the heading and the foot
  const blockH = 34 + tl.length * T * 1.08 + 50 + (v.when ? 40 : 0) + sl.length * 36;
  let y = 120 + (H - 180 - blockH) / 2 + 30;
  pen.font(32, BODY, 'italic');
  c.fillStyle = INK;
  c.fillText(v.seal === 'extra' ? 'I stand outside the walls:' : 'I have been found to be', x0, y);
  pen.font(T, UNCIAL);
  tl.forEach((t) => {
    y += T * 1.08;
    c.strokeStyle = 'rgba(64,36,14,0.95)';
    c.lineWidth = T * 0.05;
    c.strokeText(t, x0, y);
    c.fillStyle = 'rgb(176,124,38)';
    c.fillText(t, x0, y);
  });
  y += 50;
  if (v.when) {
    pen.font(21, BODY, '', '600');
    c.save();
    c.letterSpacing = '3.5px';
    c.fillStyle = RUBRIC;
    c.fillText(v.when.toUpperCase(), x0, y);
    c.restore();
    y += 40;
  }
  pen.font(28, BODY, 'italic');
  c.fillStyle = FADED;
  sl.forEach((t, i) => c.fillText(t, x0, y + i * 36));
  // the seal
  const sc = seal(v.seal, sealR * 2 * 1.2, true, seedN);
  c.save();
  c.translate(W - sealR - 96, H / 2 + 10);
  c.rotate((rnd() - 0.5) * 0.4);
  c.shadowColor = 'rgba(60,20,10,0.45)';
  c.shadowBlur = 18;
  c.shadowOffsetY = 8;
  c.drawImage(sc, -sealR, -sealR, sealR * 2, sealR * 2);
  c.restore();
  pen.font(20, BODY, 'italic');
  c.fillStyle = FADED;
  c.textAlign = 'center';
  c.fillText(`${SEALS[v.seal].text} · ${SEALS[v.seal].gloss}`, W - sealR - 96, H / 2 + sealR + 78);
  c.textAlign = 'left';
  return pen.inkC;
}

// ── entry point ────────────────────────────────────────────────────────────

export function compose(spec: Spec, w: number, h: number, scale: number, hover: string | null, flat: boolean, spread = false): Art {
  const key = 'path' in spec ? spec.view + ':' + spec.path.join('/') : spec.view;
  const seedN = hashStr(key);
  const rnd = rng(seedN);
  const pen = new Pen(w, h, scale, flat);
  let r: Omit<Art, 'ink' | 'mat' | 'seed' | 'scale'>;
  if (spec.view === 'cover') r = coverPage(pen, hover, rnd);
  else if (spec.view === 'colophon') r = colophonPage(pen, hover, rnd);
  else if (spec.view === 'tree') r = treePage(pen, spec.path, hover, rnd);
  else {
    const n = QUIZ[spec.path[spec.path.length - 1]];
    r = n.kind === 'q' ? questionPage(pen, spec.path, hover, rnd, spread, seedN) : verdictPage(pen, spec.path, hover, rnd, flat, seedN);
  }
  return { ...r, ink: pen.inkC, mat: pen.matC, seed: (seedN % 1000) / 37, scale };
}

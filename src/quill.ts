// A quill, as far as a canvas can hold one. Lines swell and thin with the angle of the nib, start
// with a little drag and sometimes end in a blot; colour is laid as flat tempera that pools at its edges.

type Ctx = CanvasRenderingContext2D;
export type P = [number, number];
type M = [number, number, number, number, number, number];

export const PIGMENT = {
  ink: '34,22,14',
  minium: '176,46,24', // red lead
  lapis: '34,58,132',
  verdigris: '58,112,82',
  ochre: '198,150,66',
  umber: '120,78,44',
  lead: '240,231,208', // lead white
  rose: '208,146,122',
  gold: '190,142,52',
};
export type Pigment = keyof typeof PIGMENT;

const NIB = -0.72; // the angle the pen is held at
const THIN = 0.26; // hairline, as a share of the full stroke
const BASE = 0.04; // full stroke width, in units

export function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Points round an ellipse, for a closed spline. */
export function ring(cx: number, cy: number, rx: number, ry = rx, n = 8, rot = 0): P[] {
  const out: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832;
    const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    out.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  return out;
}

/** Catmull-Rom through the points, as a dense polyline. */
function spline(pts: P[], closed: boolean, step: number): P[] {
  const n = pts.length;
  const out: P[] = [];
  const get = (i: number) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const k = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(closed ? out[0] : pts[n - 1]);
  return out;
}

function straight(pts: P[], closed: boolean, step: number): P[] {
  const out: P[] = [];
  const n = pts.length, segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 0; j < k; j++) out.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
  }
  out.push(closed ? pts[0] : pts[n - 1]);
  return out;
}

export type LineOpts = {
  w?: number; // weight, 1 = an ordinary stroke
  closed?: boolean;
  hard?: boolean; // straight segments, not a curve through the points
  taper?: [number, number]; // how far the stroke thins at its start and end, 0–1
  a?: number; // ink density
  col?: Pigment;
  blot?: boolean;
  calm?: boolean; // no wobble
};
export type WashOpts = { a?: number; hard?: boolean; plain?: boolean };

export class Quill {
  private m: M = [1, 0, 0, 1, 0, 0];
  r: () => number;
  /** `gild` lays real leaf where the page has it; without it gold is painted flat. */
  constructor(private c: Ctx, private size: number, seed: number, private gild?: (shape: (c: Ctx) => void) => void) {
    this.r = rng(seed);
  }

  /** Draw `fn` moved, scaled, turned or mirrored. Stroke weights stay what they were. */
  at(x: number, y: number, s: number, fn: () => void, o: { flip?: boolean; rot?: number } = {}) {
    const [a, b, c, d, e, f] = this.m;
    const cs = Math.cos(o.rot ?? 0) * s, sn = Math.sin(o.rot ?? 0) * s, fx = o.flip ? -1 : 1;
    const n: M = [cs * fx, sn * fx, -sn, cs, x, y];
    this.m = [a * n[0] + c * n[1], b * n[0] + d * n[1], a * n[2] + c * n[3], b * n[2] + d * n[3], a * n[4] + c * n[5] + e, b * n[4] + d * n[5] + f];
    fn();
    this.m = [a, b, c, d, e, f];
  }
  private map(pts: P[]): P[] {
    const [a, b, c, d, e, f] = this.m;
    return pts.map(([x, y]) => [a * x + c * y + e, b * x + d * y + f]);
  }
  private poly(pts: P[], closed: boolean, hard?: boolean) {
    const step = Math.max(0.012, 1.5 / this.size);
    return hard ? straight(this.map(pts), closed, step * 2) : spline(this.map(pts), closed, step);
  }
  private trace(c: Ctx, poly: P[]) {
    c.beginPath();
    poly.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  }

  /** One stroke of the pen. */
  line(pts: P[], o: LineOpts = {}) {
    const { w = 1, closed = false, taper = [0.45, 0.8], a = 1, col = 'ink' } = o;
    const c = this.c, r = this.r;
    const poly = this.poly(pts, closed, o.hard);
    const n = poly.length;
    if (n < 2) return;
    const len: number[] = [0];
    for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]));
    const L = len[n - 1] || 1e-6;
    const ph = r() * 100, amp = o.calm ? 0 : 0.0055 + 0.003 * r();
    const min = 0.8 / this.size, W = BASE * w;
    const left: P[] = [], right: P[] = [];
    let endW = 0;
    for (let i = 0; i < n; i++) {
      const p = poly[i], q0 = poly[Math.max(0, i - 1)], q1 = poly[Math.min(n - 1, i + 1)];
      let dx = q1[0] - q0[0], dy = q1[1] - q0[1];
      if (closed && (i === 0 || i === n - 1)) (dx = poly[1][0] - poly[n - 2][0]), (dy = poly[1][1] - poly[n - 2][1]);
      const d = Math.hypot(dx, dy) || 1e-6;
      const nx = -dy / d, ny = dx / d;
      const s = len[i];
      // the hand is not a ruler
      const fade = closed ? 1 : Math.min(1, s / 0.05, (L - s) / 0.05);
      const wob = amp * fade * (Math.sin(s * 11 + ph) + 0.5 * Math.sin(s * 27 + ph * 1.7));
      const x = p[0] + nx * wob, y = p[1] + ny * wob;
      const nib = THIN + (1 - THIN) * Math.abs(Math.sin(Math.atan2(dy, dx) - NIB));
      let press = 1;
      if (!closed) {
        const t = s / L;
        press *= 1 - taper[0] * (1 - Math.min(1, t / 0.1)) ** 2;
        press *= 1 - taper[1] * Math.max(0, (t - 0.7) / 0.3) ** 1.6;
      }
      const hw = Math.max(min, W * nib * press) / 2;
      left.push([x + nx * hw, y + ny * hw]);
      right.push([x - nx * hw, y - ny * hw]);
      endW = hw;
    }
    c.save();
    c.globalAlpha *= a * (0.8 + 0.2 * r());
    c.fillStyle = `rgb(${PIGMENT[col]})`;
    c.beginPath();
    left.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    for (let i = n - 1; i >= 0; i--) c.lineTo(right[i][0], right[i][1]);
    c.closePath();
    c.fill();
    // ink gathers where the pen first touches, and sometimes where it stops
    if (!closed && w >= 0.7) {
      c.beginPath();
      c.arc(poly[0][0], poly[0][1], W * 0.3, 0, 6.2832);
      c.fill();
      if (o.blot ?? r() < 0.16) {
        c.beginPath();
        c.arc(poly[n - 1][0], poly[n - 1][1], Math.max(endW * 1.6, W * 0.42), 0, 6.2832);
        c.fill();
      }
    }
    c.restore();
  }

  /** Flat colour inside a closed shape: a little out of register, uneven, darker at the rim. */
  wash(pts: P[], col: Pigment, o: WashOpts = {}) {
    const c = this.c, r = this.r, a = (o.a ?? 0.78) * 0.93; // the page deepens whatever is laid on it
    const poly = this.poly(pts, true, o.hard);
    const rgb = PIGMENT[col];
    c.save();
    if (!o.plain) c.translate((r() - 0.5) * 0.03, (r() - 0.5) * 0.03);
    this.trace(c, poly);
    c.fillStyle = `rgba(${rgb},${a})`;
    c.fill();
    if (!o.plain) {
      c.save();
      c.clip();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [x, y] of poly) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.ellipse(x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), (x1 - x0) * (0.2 + 0.25 * r()), (y1 - y0) * (0.2 + 0.25 * r()), r() * 3, 0, 6.2832);
        c.fillStyle = `rgba(${rgb},${a * 0.22})`;
        c.fill();
      }
      c.restore();
      this.trace(c, poly);
      c.lineWidth = 0.018;
      c.strokeStyle = `rgba(${rgb},${a * 0.5})`;
      c.stroke();
    }
    c.restore();
  }

  /** Shade a closed shape with parallel pen strokes. */
  hatch(pts: P[], angle: number, gap = 0.055, o: LineOpts & { region?: boolean } = {}) {
    const c = this.c, r = this.r;
    const poly = this.poly(pts, true, o.hard);
    let cx = 0, cy = 0, rad = 0;
    for (const [x, y] of poly) (cx += x / poly.length), (cy += y / poly.length);
    for (const [x, y] of poly) rad = Math.max(rad, Math.hypot(x - cx, y - cy));
    c.save();
    this.trace(c, poly);
    c.clip();
    const keep = this.m;
    this.m = [1, 0, 0, 1, 0, 0];
    const dx = Math.cos(angle), dy = Math.sin(angle);
    for (let t = -rad; t <= rad; t += gap * (0.8 + 0.4 * r())) {
      const ox = cx - dy * t, oy = cy + dx * t;
      this.line([[ox - dx * rad, oy - dy * rad], [ox + dx * rad, oy + dy * rad]], { w: 0.42, a: 0.7, hard: true, taper: [0, 0], blot: false, ...o, closed: false });
    }
    this.m = keep;
    c.restore();
  }

  /** A blob of ink or paint. */
  dot(x: number, y: number, rad: number, col: Pigment = 'ink', a = 0.92) {
    const c = this.c, r = this.r;
    const poly = this.poly(ring(x, y, rad * (0.9 + 0.2 * r()), rad * (0.9 + 0.2 * r()), 6, r() * 3), true);
    this.trace(c, poly);
    c.fillStyle = `rgba(${PIGMENT[col]},${a})`;
    c.fill();
  }

  /** Gold leaf over a closed shape. Leaf hides whatever ink is under it, so draw outlines after and keep detail off it. */
  gold(pts: P[], hard?: boolean) {
    const poly = this.poly(pts, true, hard);
    const T = this.c.getTransform();
    const shape = (g: Ctx) => {
      g.save();
      g.setTransform(T);
      this.trace(g, poly);
      g.fill();
      g.restore();
    };
    if (this.gild) this.gild(shape);
    else {
      this.c.save();
      this.c.fillStyle = `rgb(${PIGMENT.gold})`;
      shape(this.c);
      this.c.restore();
    }
  }
}

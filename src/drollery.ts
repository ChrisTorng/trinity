// What the scribe drew when he should have been copying. Every figure stands on y = 0, y running
// down the page, and is about 2.2 units wide and 1.3 tall.
import { Quill, ring, type P } from './quill';

type Ctx = CanvasRenderingContext2D;

export type Creature =
  | 'joust' | 'snail' | 'fish' | 'bird' | 'cat' // the stock company
  | 'paws' | 'manicule' | 'candle' | 'gourd' | 'bishop' | 'door' | 'sun' | 'jug' | 'cup' | 'bread'; // drawn for one page

const POOL: Creature[] = ['joust', 'snail', 'cat', 'bird', 'fish', 'joust', 'cat'];
const FOR: Record<string, Creature> = {
  kids: 'paws', icons: 'snail', word: 'fish', son: 'manicule', became: 'jug', wills: 'candle', spirit: 'candle',
  divine: 'sun', mystery: 'bread', eastern: 'gourd', anathema: 'bishop', extra: 'door', nihil: 'cup', colophon: 'manicule', mandaean: 'fish',
};
/** The drawing for a page: its own if it has one, then its note's, then one of the stock company. */
export function creatureFor(id: string, noteKey: string, seed: number): Creature {
  return FOR[id] ?? FOR[noteKey] ?? POOL[seed % POOL.length];
}

// ── the company ────────────────────────────────────────────────────────────

function spiral(cx: number, cy: number, r0: number, turns: number, a0: number, n = 44): P[] {
  const out: P[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n, a = a0 + t * turns * 6.2832, r = r0 * (1 - t * 0.93);
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

function snail(Q: Quill, horns = true) {
  const body: P[] = [[-1.0, -0.03], [-1.08, -0.26], [-0.97, -0.5], [-0.78, -0.53], [-0.63, -0.34], [-0.4, -0.22], [0.45, -0.17], [0.86, -0.1], [1.14, -0.01], [0.5, 0.03], [-0.5, 0.03]];
  Q.wash(body, 'rose', { a: 0.36 });
  const sx = 0.14, sy = -0.6, sr = 0.5;
  Q.wash(ring(sx, sy, sr, sr, 10), 'ochre');
  // the red band that follows the whorl
  for (let k = 0; k < 9; k++) {
    const a = 0.3 + k * 0.62, r1 = sr * 0.93, r0 = sr * (0.7 - k * 0.012);
    Q.line([[sx + Math.cos(a) * r0, sy + Math.sin(a) * r0], [sx + Math.cos(a + 0.12) * r1, sy + Math.sin(a + 0.12) * r1]], { w: 1.5, col: 'minium', a: 0.8, taper: [0.2, 0.5], blot: false });
  }
  const arc = (r: number, a0: number, a1: number, n = 7): P[] => Array.from({ length: n }, (_, i) => [sx + Math.cos(a0 + ((a1 - a0) * i) / (n - 1)) * r, sy + Math.sin(a0 + ((a1 - a0) * i) / (n - 1)) * r] as P);
  Q.hatch([...arc(sr * 0.97, -0.5, 2.1), ...arc(sr * 0.6, 2.0, -0.2, 5)], 0.9, 0.05);
  Q.line(body, { closed: true });
  Q.line(ring(sx, sy, sr, sr, 10), { closed: true, w: 1.1 });
  Q.line(spiral(sx, sy, sr * 0.97, 2.4, 0.5), { w: 0.9, taper: [0.2, 0.6] });
  // the skirt of the foot
  for (let k = 0; k < 7; k++) Q.line([[-0.3 + k * 0.17, -0.1], [-0.27 + k * 0.17, -0.02]], { w: 0.45, a: 0.7 });
  if (horns) {
    for (const [x, y] of [[-1.16, -0.9], [-0.84, -0.98]] as P[]) {
      Q.line([[-0.9, -0.52], [(x - 0.9) / 2 - 0.02, (y - 0.52) / 2], [x, y]], { w: 0.8, taper: [0.3, 0.2], blot: false });
      Q.dot(x, y, 0.045);
    }
    Q.line([[-1.04, -0.2], [-0.96, -0.17], [-0.9, -0.2]], { w: 0.5 });
  }
}

function rabbit(Q: Quill) {
  const fur = 'lead' as const;
  const earA: P[] = [[0.12, -1.36], [-0.08, -1.66], [-0.16, -1.98], [0.02, -1.78], [0.22, -1.4]];
  const earB: P[] = [[0.2, -1.38], [0.13, -1.7], [0.18, -2.05], [0.32, -1.8], [0.33, -1.42]];
  const body: P[] = [[-0.42, -0.22], [-0.5, -0.55], [-0.36, -0.9], [-0.1, -1.12], [0.12, -1.14], [0.26, -0.95], [0.24, -0.62], [0.34, -0.34], [0.3, -0.1], [0.0, -0.04], [-0.3, -0.06]];
  const head: P[] = [[0.06, -1.22], [0.14, -1.38], [0.34, -1.42], [0.52, -1.31], [0.61, -1.2], [0.52, -1.1], [0.34, -1.06], [0.14, -1.08]];
  const foot: P[] = [[-0.3, -0.02], [0.0, -0.11], [0.42, -0.07], [0.52, 0.0], [0.1, 0.02]];
  const tail = ring(-0.5, -0.3, 0.12, 0.11, 7);
  Q.wash(earA, fur);
  Q.line(earA, { closed: true, w: 0.8 });
  Q.wash(tail, fur);
  Q.line(tail, { closed: true, w: 0.8 });
  Q.wash(body, fur);
  // a surcoat, as befits a knight
  const coat: P[] = [[-0.47, -0.5], [-0.38, -0.86], [-0.12, -1.1], [0.11, -1.12], [0.24, -0.95], [0.22, -0.62], [0.27, -0.47], [-0.1, -0.52]];
  Q.wash(coat, 'minium', { a: 0.8, plain: true });
  Q.hatch([[-0.5, -0.4], [-0.1, -0.3], [0.0, -0.04], [-0.42, -0.06]], 1.0, 0.05);
  Q.line(body, { closed: true });
  Q.line([[-0.5, -0.46], [-0.1, -0.5], [0.3, -0.44]], { w: 0.8 });
  Q.line([[-0.36, -0.44], [-0.06, -0.58], [0.16, -0.36], [0.1, -0.1]], { w: 0.8 });
  Q.wash(foot, fur);
  Q.line(foot, { closed: true, w: 0.9 });
  Q.wash(earB, fur);
  Q.wash([[0.21, -1.44], [0.19, -1.7], [0.22, -1.92], [0.27, -1.74], [0.27, -1.46]], 'rose', { a: 0.6 });
  Q.line(earB, { closed: true, w: 0.9 });
  Q.wash(head, fur);
  Q.line(head, { closed: true });
  Q.dot(0.37, -1.28, 0.04);
  Q.line([[0.29, -1.33], [0.37, -1.36], [0.45, -1.32]], { w: 0.5 });
  Q.dot(0.6, -1.21, 0.028, 'minium');
  Q.line([[0.6, -1.17], [0.52, -1.13], [0.44, -1.15]], { w: 0.5 });
  for (const dy of [-0.04, 0.03]) Q.line([[0.56, -1.17], [0.78, -1.17 + dy * 2]], { w: 0.35, a: 0.7, hard: true });
  // the lance, couched under one arm
  Q.line([[-0.62, -0.58], [2.32, -0.92]], { w: 1.5, hard: true, taper: [0.1, 0.3], blot: false });
  const pennant: P[] = [[1.78, -0.88], [1.84, -1.2], [2.02, -1.1], [2.2, -1.22], [2.16, -0.92]];
  Q.wash(pennant, 'lapis', { hard: true, a: 0.85 });
  Q.line(pennant, { closed: true, hard: true, w: 0.7 });
  Q.gold(ring(1.99, -1.03, 0.055, 0.055, 6));
  Q.line([[0.1, -0.92], [0.28, -0.84], [0.46, -0.76]], { w: 0.9 });
  const paw = ring(0.47, -0.74, 0.08, 0.07, 6);
  Q.wash(paw, fur);
  Q.line(paw, { closed: true, w: 0.8 });
}

function fish(Q: Quill) {
  const body: P[] = [[-0.98, -0.44], [-0.62, -0.7], [-0.1, -0.8], [0.4, -0.62], [0.64, -0.46], [0.4, -0.24], [-0.1, -0.1], [-0.62, -0.2]];
  const tail: P[] = [[0.6, -0.46], [0.86, -0.66], [1.08, -0.84], [0.96, -0.46], [1.08, -0.08], [0.86, -0.28]];
  const dorsal: P[] = [[-0.34, -0.78], [-0.2, -1.0], [-0.06, -0.86], [0.06, -1.0], [0.18, -0.8], [0.3, -0.9], [0.36, -0.66]];
  Q.wash(dorsal, 'minium', { hard: true, a: 0.75 });
  Q.line(dorsal, { hard: true, w: 0.7 });
  Q.wash(tail, 'minium', { a: 0.75 });
  Q.line(tail, { closed: true, w: 0.8 });
  for (const y of [-0.62, -0.46, -0.3]) Q.line([[0.74, -0.46 + (y + 0.46) * 0.4], [1.0, y - (y + 0.46) * 0.5]], { w: 0.4, a: 0.7 });
  Q.wash(body, 'lead');
  Q.wash([[-0.9, -0.5], [-0.62, -0.7], [-0.1, -0.8], [0.4, -0.62], [0.6, -0.48], [0.1, -0.5], [-0.5, -0.46]], 'lapis', { a: 0.7 });
  Q.line(body, { closed: true });
  // scales, row on row
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 3; j++) {
      const x = -0.28 + i * 0.17 + (j % 2) * 0.085, y = -0.62 + j * 0.15, h = 0.075 * (1 - i * 0.07);
      if (i === 4 && j !== 1) continue;
      Q.line([[x - 0.02, y - h], [x + 0.07, y], [x - 0.02, y + h]], { w: 0.5, a: 0.75, taper: [0.2, 0.3], blot: false });
    }
  Q.line([[-0.52, -0.72], [-0.38, -0.46], [-0.5, -0.17]], { w: 0.9 });
  const fin: P[] = [[-0.36, -0.36], [-0.14, -0.3], [-0.08, -0.14], [-0.3, -0.22]];
  Q.wash(fin, 'minium', { a: 0.75 });
  Q.line(fin, { closed: true, w: 0.7 });
  const eye = ring(-0.68, -0.5, 0.075, 0.075, 7);
  Q.wash(eye, 'lead', { a: 0.95, plain: true });
  Q.line(eye, { closed: true, w: 0.6 });
  Q.dot(-0.69, -0.5, 0.034);
  Q.line([[-0.98, -0.42], [-0.86, -0.36], [-0.78, -0.3]], { w: 0.6 });
  // the water he swims in
  for (const [x, y] of [[-0.9, 0.0], [0.1, -0.02], [-0.4, 0.14]] as P[])
    Q.line([[x, y], [x + 0.16, y - 0.06], [x + 0.32, y], [x + 0.48, y - 0.06], [x + 0.64, y], [x + 0.8, y - 0.05]], { w: 0.6, col: 'lapis', a: 0.75 });
}

function bird(Q: Quill) {
  const body: P[] = [[-0.44, -0.66], [-0.2, -0.86], [0.2, -0.76], [0.52, -0.52], [0.32, -0.32], [-0.1, -0.26], [-0.42, -0.42]];
  const head = ring(-0.52, -0.9, 0.18, 0.17, 8);
  // tail feathers first, so the body sits over their roots
  for (const [x, y, col] of [[1.12, -0.3, 'lapis'], [1.06, -0.14, 'minium'], [0.94, -0.02, 'lapis']] as [number, number, 'lapis' | 'minium'][]) {
    const f: P[] = [[0.36, -0.5], [(0.36 + x) / 2, (y - 0.46) / 2 - 0.1], [x, y], [(0.36 + x) / 2, (y - 0.4) / 2 + 0.03], [0.34, -0.38]];
    Q.wash(f, col, { a: 0.75 });
    Q.line(f, { closed: true, w: 0.7 });
  }
  Q.wash(body, 'lapis', { a: 0.75 });
  Q.wash([[-0.44, -0.62], [-0.28, -0.5], [-0.1, -0.28], [-0.4, -0.4]], 'minium', { a: 0.8 });
  Q.line(body, { closed: true });
  const wing: P[] = [[-0.22, -0.7], [0.1, -0.74], [0.5, -0.5], [0.2, -0.42], [-0.12, -0.5]];
  Q.wash(wing, 'verdigris', { a: 0.7 });
  Q.line(wing, { closed: true, w: 0.9 });
  for (let k = 0; k < 4; k++) Q.line([[-0.08 + k * 0.12, -0.66 + k * 0.03], [0.02 + k * 0.12, -0.48 + k * 0.01]], { w: 0.5, a: 0.75 });
  Q.wash(head, 'lead');
  Q.line(head, { closed: true });
  const beak: P[] = [[-0.68, -0.96], [-0.98, -0.84], [-0.67, -0.82]];
  Q.gold(beak, true);
  Q.line(beak, { closed: true, hard: true, w: 0.6 });
  Q.dot(-0.56, -0.93, 0.036);
  for (const [x, y] of [[-0.52, -1.26], [-0.4, -1.24], [-0.3, -1.16]] as P[]) {
    Q.line([[-0.48, -1.06], [x, y]], { w: 0.6, taper: [0.2, 0.2], blot: false });
    Q.dot(x, y, 0.035, 'minium');
  }
  for (const x of [-0.1, 0.12]) {
    Q.line([[x, -0.27], [x - 0.01, -0.02]], { w: 0.7, hard: true, taper: [0.1, 0.1], blot: false });
    for (const dx of [-0.14, -0.04, 0.09]) Q.line([[x - 0.01, -0.03], [x + dx, 0.02]], { w: 0.5, hard: true, blot: false });
  }
}

function mouse(Q: Quill, fat = false) {
  const b = fat ? 1.25 : 1;
  const body: P[] = [[-0.3, -0.02], [-0.34, -0.2 * b], [-0.1, -0.36 * b], [0.16, -0.3], [0.36, -0.16], [0.44, -0.06], [0.3, 0.0]];
  Q.line([[-0.3, -0.06], [-0.55, -0.02], [-0.72, -0.14], [-0.64, -0.3]], { w: 0.6, taper: [0.1, 0.7] });
  Q.wash(body, 'umber', { a: 0.5 });
  Q.line(body, { closed: true, w: 0.8 });
  const ear = ring(0.12, -0.36, 0.1, 0.1, 6);
  Q.wash(ear, 'rose', { a: 0.8 });
  Q.line(ear, { closed: true, w: 0.6 });
  Q.dot(0.28, -0.17, 0.03);
  for (const dy of [-0.08, 0.02]) Q.line([[0.4, -0.08], [0.58, -0.08 + dy]], { w: 0.3, a: 0.7, hard: true });
}

function cat(Q: Quill) {
  const tail: P[] = [[-0.45, -0.02], [-0.9, 0.0], [-1.12, -0.3], [-1.02, -0.62], [-0.84, -0.68], [-0.78, -0.56], [-0.92, -0.5], [-0.97, -0.3], [-0.85, -0.15], [-0.45, -0.17]];
  const body: P[] = [[-0.55, -0.02], [-0.64, -0.4], [-0.5, -0.8], [-0.22, -1.0], [0.06, -0.94], [0.17, -0.6], [0.2, -0.3], [0.27, -0.02], [-0.1, 0.02]];
  const head = ring(0.02, -1.15, 0.28, 0.235, 9);
  Q.wash(tail, 'lead');
  Q.line(tail, { closed: true, w: 0.9 });
  for (const [x, y] of [[-1.05, -0.36], [-1.0, -0.52], [-0.72, -0.06]] as P[]) Q.line([[x - 0.05, y - 0.03], [x + 0.06, y + 0.03]], { w: 0.9, col: 'umber', a: 0.7 });
  Q.wash(body, 'lead');
  Q.hatch([[-0.6, -0.36], [-0.3, -0.3], [-0.2, 0.0], [-0.55, -0.02]], 1.1, 0.05);
  Q.line(body, { closed: true });
  // tabby marks, though his name is Bán
  for (let k = 0; k < 4; k++) Q.line([[-0.56 + k * 0.03, -0.5 - k * 0.11], [-0.44 + k * 0.04, -0.56 - k * 0.11], [-0.34 + k * 0.05, -0.52 - k * 0.1]], { w: 1.1, col: 'umber', a: 0.7 });
  Q.line([[-0.5, -0.3], [-0.3, -0.48], [-0.1, -0.32], [-0.1, -0.04]], { w: 0.8 });
  Q.line([[0.0, -0.58], [-0.02, -0.3], [0.02, -0.03]], { w: 0.8 });
  for (const x of [-0.02, 0.2]) for (const dx of [-0.04, 0.03]) Q.line([[x + dx, -0.07], [x + dx, -0.01]], { w: 0.4, hard: true, blot: false });
  for (const s of [-1, 1]) {
    const ear: P[] = [[0.02 + s * 0.26, -1.24], [0.02 + s * 0.25, -1.56], [0.02 + s * 0.06, -1.36]];
    Q.wash(ear, 'lead', { hard: true });
    Q.wash([[0.02 + s * 0.22, -1.3], [0.02 + s * 0.22, -1.47], [0.02 + s * 0.12, -1.36]], 'rose', { hard: true, a: 0.7 });
    Q.line(ear, { hard: true, w: 0.9 });
  }
  Q.wash(head, 'lead');
  Q.line(head, { closed: true });
  for (const s of [-1, 1]) {
    const eye = ring(0.02 + s * 0.11, -1.19, 0.06, 0.045, 6);
    Q.wash(eye, 'verdigris', { a: 0.85, plain: true });
    Q.line(eye, { closed: true, w: 0.5 });
    Q.line([[0.02 + s * 0.11, -1.235], [0.02 + s * 0.11, -1.145]], { w: 0.7, hard: true, taper: [0.5, 0.5], blot: false });
    for (const dy of [-0.05, 0.0, 0.05]) Q.line([[0.02 + s * 0.12, -1.06], [0.02 + s * 0.42, -1.07 + dy * 2]], { w: 0.3, a: 0.7, hard: true, blot: false });
  }
  Q.dot(0.02, -1.1, 0.03, 'minium');
  Q.line([[-0.07, -1.02], [-0.02, -1.0], [0.02, -1.06], [0.06, -1.0], [0.11, -1.02]], { w: 0.5 });
}

// ── drawn for one page ─────────────────────────────────────────────────────

function paws(Q: Quill) {
  // the inkhorn, on its side
  Q.at(-1.12, -0.26, 1, () => {
    const pot: P[] = [[-0.2, 0], [-0.27, -0.2], [-0.2, -0.4], [-0.1, -0.46], [-0.13, -0.57], [0.13, -0.57], [0.1, -0.46], [0.2, -0.4], [0.27, -0.2], [0.2, 0]];
    Q.wash(pot, 'umber', { a: 0.7 });
    Q.line(pot, { closed: true });
    Q.line([[-0.2, -0.3], [0, -0.26], [0.2, -0.3]], { w: 0.6 });
    Q.line([[-0.24, -0.14], [0, -0.1], [0.24, -0.14]], { w: 0.6 });
  }, { rot: 1.75 });
  const pool: P[] = [[-0.6, -0.36], [-0.42, -0.2], [-0.5, -0.02], [-0.2, 0.04], [0.0, -0.06], [-0.08, -0.2], [-0.3, -0.28], [-0.4, -0.4]];
  Q.wash(pool, 'ink', { a: 0.82 });
  for (const [x, y, r] of [[0.1, 0.02, 0.03], [-0.02, -0.3, 0.025], [0.2, -0.14, 0.02]]) Q.dot(x, y, r);
  const print = (x: number, y: number, rot: number, a: number) =>
    Q.at(x, y, 1, () => {
      Q.dot(0, 0, 0.12, 'ink', a);
      for (const [tx, ty] of [[-0.15, -0.15], [-0.05, -0.22], [0.06, -0.22], [0.16, -0.15]]) Q.dot(tx, ty, 0.046, 'ink', a);
    }, { rot });
  print(0.3, -0.42, 1.2, 0.72);
  print(0.62, -0.1, 1.4, 0.6);
  print(0.98, -0.5, 1.25, 0.48);
  print(1.3, -0.2, 1.35, 0.36);
  print(1.66, -0.56, 1.3, 0.24);
}

function manicule(Q: Quill) {
  const sleeve: P[] = [[-1.3, -0.86], [-0.74, -0.76], [-0.74, -0.3], [-1.3, -0.16]];
  const cuff: P[] = [[-0.76, -0.8], [-0.6, -0.77], [-0.6, -0.29], [-0.76, -0.26]];
  const hand: P[] = [
    [-0.6, -0.72], [-0.3, -0.76], [-0.05, -0.73], [0.3, -0.67], [0.7, -0.63], [1.0, -0.59], [1.09, -0.54], [1.0, -0.49], [0.7, -0.5], [0.3, -0.5],
    [0.16, -0.46], [0.22, -0.38], [0.12, -0.32], [0.17, -0.25], [0.07, -0.19], [0.06, -0.12], [-0.08, -0.08], [-0.24, -0.14], [-0.42, -0.2], [-0.6, -0.32],
  ];
  Q.wash(sleeve, 'lapis', { hard: true, a: 0.8 });
  Q.line(sleeve, { closed: true, hard: true });
  for (const k of [0, 1, 2]) Q.line([[-1.22 + k * 0.16, -0.8 + k * 0.03], [-1.16 + k * 0.16, -0.5], [-1.22 + k * 0.16, -0.22 - k * 0.03]], { w: 0.5, a: 0.7 });
  Q.wash(cuff, 'minium', { hard: true, a: 0.85 });
  Q.line(cuff, { closed: true, hard: true, w: 0.8 });
  for (const y of [-0.66, -0.53, -0.4]) Q.gold(ring(-0.68, y, 0.035, 0.035, 6));
  Q.wash(hand, 'lead');
  Q.line(hand, { closed: true });
  // the thumb, laid along the top
  const thumb: P[] = [[-0.3, -0.76], [-0.12, -0.9], [0.14, -0.88], [0.24, -0.79], [0.1, -0.71], [-0.1, -0.72]];
  Q.wash(thumb, 'lead');
  Q.line(thumb, { closed: true, w: 0.9 });
  Q.line([[0.3, -0.5], [0.12, -0.52], [-0.02, -0.46]], { w: 0.6 });
  Q.line([[0.12, -0.32], [0.0, -0.36], [-0.1, -0.32]], { w: 0.6 });
  Q.line([[0.07, -0.19], [-0.05, -0.24], [-0.14, -0.2]], { w: 0.6 });
  Q.line([[0.94, -0.6], [1.03, -0.555], [0.95, -0.5]], { w: 0.5 });
  Q.line([[0.52, -0.64], [0.54, -0.58]], { w: 0.4, a: 0.7 });
}

function candle(Q: Quill) {
  const dish = ring(0, -0.09, 0.78, 0.13, 10);
  const stub: P[] = [[-0.23, -0.34], [-0.24, -0.8], [-0.16, -0.87], [0.17, -0.88], [0.24, -0.78], [0.23, -0.34]];
  const flame: P[] = [[0.0, -0.98], [-0.14, -1.14], [-0.05, -1.36], [0.24, -1.66], [0.23, -1.32], [0.16, -1.08]];
  Q.wash(dish, 'ochre');
  Q.line(dish, { closed: true });
  Q.line([[-0.62, -0.03], [0, 0.07], [0.62, -0.03]], { w: 0.7 });
  const knop = ring(0, -0.25, 0.17, 0.11, 7);
  Q.wash(knop, 'ochre');
  Q.line(knop, { closed: true, w: 0.9 });
  Q.wash(stub, 'lead', { hard: true });
  Q.hatch([[-0.23, -0.34], [-0.06, -0.34], [-0.06, -0.84], [-0.24, -0.8]], 0.5, 0.05);
  Q.line(stub, { closed: true, hard: true });
  // it has guttered: wax down the side and across the dish
  const drip: P[] = [[0.24, -0.78], [0.38, -0.7], [0.35, -0.5], [0.42, -0.34], [0.32, -0.25], [0.24, -0.38]];
  Q.wash(drip, 'lead');
  Q.line(drip, { w: 0.7 });
  Q.line([[-0.24, -0.76], [-0.33, -0.62], [-0.29, -0.5], [-0.24, -0.56]], { w: 0.7 });
  const spill = ring(0.42, -0.12, 0.22, 0.055, 7);
  Q.wash(spill, 'lead');
  Q.line(spill, { closed: true, w: 0.5 });
  Q.line([[0.0, -0.86], [0.03, -1.02]], { w: 0.9, hard: true });
  Q.gold(flame);
  Q.line(flame, { closed: true, w: 0.7, col: 'minium' });
  Q.line([[0.27, -1.72], [0.36, -1.84], [0.2, -1.96], [0.38, -2.08], [0.28, -2.2]], { w: 0.5, a: 0.5, taper: [0.3, 0.9] });
}

function gourd(Q: Quill) {
  const g: P[] = [[-0.5, -0.02], [-0.8, -0.3], [-0.72, -0.68], [-0.52, -0.88], [-0.44, -1.06], [-0.48, -1.25], [-0.37, -1.36], [-0.24, -1.26], [-0.27, -1.06], [-0.14, -0.86], [0.03, -0.62], [0.05, -0.26], [-0.2, -0.02]];
  Q.wash(g, 'verdigris', { a: 0.72 });
  Q.wash([[-0.62, -0.4], [-0.56, -0.66], [-0.46, -0.72], [-0.5, -0.4]], 'ochre', { a: 0.6 });
  Q.hatch([[-0.2, -0.7], [0.05, -0.6], [0.06, -0.2], [-0.2, -0.02], [-0.2, -0.3]], 1.0, 0.05);
  Q.line(g, { closed: true });
  Q.line([[-0.4, -1.2], [-0.42, -0.9], [-0.56, -0.5], [-0.46, -0.06]], { w: 0.5, a: 0.75 });
  Q.line([[-0.32, -1.2], [-0.3, -0.9], [-0.22, -0.5], [-0.28, -0.05]], { w: 0.5, a: 0.75 });
  Q.line([[-0.37, -1.36], [-0.35, -1.52], [-0.2, -1.58], [-0.1, -1.48], [-0.16, -1.4], [-0.22, -1.46]], { w: 0.8, col: 'verdigris' });
  // and the shoe, for those of the other party
  const sole: P[] = [[0.3, -0.02], [0.3, -0.14], [0.6, -0.12], [0.96, -0.1], [1.26, -0.12], [1.36, -0.06], [1.26, 0.0], [0.6, 0.0]];
  Q.wash(sole, 'umber', { a: 0.8 });
  Q.line(sole, { closed: true });
  Q.line([[0.32, -0.07], [0.8, -0.05], [1.3, -0.06]], { w: 0.45, a: 0.7 });
  const heel: P[] = [[0.3, -0.14], [0.28, -0.44], [0.4, -0.52], [0.5, -0.46], [0.56, -0.13]];
  Q.wash(heel, 'umber', { a: 0.6 });
  Q.line(heel, { w: 0.9 });
  for (const s of [[[0.5, -0.46], [0.8, -0.4], [1.06, -0.11]], [[0.84, -0.11], [0.96, -0.3], [1.16, -0.12]], [[0.4, -0.52], [0.52, -0.6], [0.6, -0.5], [0.5, -0.46]]] as P[][]) Q.line(s, { w: 1.3, col: 'umber', blot: false });
}

function bishop(Q: Quill) {
  snail(Q, false);
  // where the horns should be, a prelate
  const neck: P[] = [[-1.04, -0.4], [-1.0, -0.66], [-0.82, -0.66], [-0.74, -0.44]];
  Q.wash(neck, 'rose', { a: 0.5 });
  Q.line([[-1.05, -0.36], [-1.02, -0.66]], { w: 0.8 });
  Q.line([[-0.72, -0.4], [-0.8, -0.66]], { w: 0.8 });
  const face = ring(-0.92, -0.82, 0.19, 0.2, 8);
  const mitre: P[] = [[-1.11, -0.94], [-1.08, -1.2], [-0.92, -1.46], [-0.76, -1.2], [-0.73, -0.94]];
  Q.wash(face, 'lead');
  Q.line(face, { closed: true });
  Q.wash(mitre, 'lead', { hard: true });
  Q.gold([[-1.11, -0.94], [-1.1, -1.03], [-0.74, -1.03], [-0.73, -0.94]], true);
  Q.gold([[-0.95, -1.03], [-0.95, -1.4], [-0.92, -1.46], [-0.89, -1.4], [-0.89, -1.03]], true);
  Q.line(mitre, { closed: true, hard: true });
  Q.line([[-1.1, -1.03], [-0.74, -1.03]], { w: 0.5, hard: true });
  // he is not pleased
  Q.line([[-1.06, -0.9], [-0.96, -0.85]], { w: 0.7, hard: true, blot: false });
  Q.line([[-0.78, -0.9], [-0.88, -0.85]], { w: 0.7, hard: true, blot: false });
  Q.dot(-1.0, -0.82, 0.026);
  Q.dot(-0.85, -0.82, 0.026);
  Q.line([[-0.93, -0.82], [-0.95, -0.75], [-0.91, -0.74]], { w: 0.45 });
  Q.line([[-1.01, -0.67], [-0.93, -0.7], [-0.85, -0.67]], { w: 0.6 });
  // crozier
  Q.line([[-1.42, 0.0], [-1.42, -1.2]], { w: 1.2, hard: true, taper: [0.1, 0], blot: false });
  Q.line([[-1.42, -1.2], [-1.4, -1.42], [-1.24, -1.5], [-1.14, -1.38], [-1.22, -1.28], [-1.3, -1.34]], { w: 1.1, taper: [0, 0.6] });
  Q.gold(ring(-1.42, -1.18, 0.05, 0.05, 6));
}

function door(Q: Quill) {
  const wall: P[] = [[-0.8, 0], [-0.8, -1.22], [-0.56, -1.22], [-0.56, -1.36], [-0.3, -1.36], [-0.3, -1.22], [-0.04, -1.22], [-0.04, -1.36], [0.22, -1.36], [0.22, -1.22], [0.48, -1.22], [0.48, -1.36], [0.74, -1.36], [0.74, 0]];
  const arch: P[] = [[-0.36, 0], [-0.36, -0.62], [-0.26, -0.86], [-0.03, -0.97], [0.2, -0.86], [0.3, -0.62], [0.3, 0]];
  const leaf: P[] = [[0.3, -0.01], [0.3, -0.7], [0.4, -0.9], [0.62, -1.0], [0.62, 0.1]];
  Q.wash(wall, 'ochre', { hard: true, a: 0.4 });
  Q.line(wall, { closed: true, hard: true });
  // courses of stone
  for (const [x0, x1, y] of [[-0.8, -0.44, -0.3], [-0.8, -0.44, -0.62], [-0.8, 0.74, -1.08], [-0.6, -0.3, -0.92], [0.34, 0.74, -1.08]]) Q.line([[x0, y], [x1, y]], { w: 0.45, a: 0.7, hard: true });
  for (const [x, y0, y1] of [[-0.62, -0.3, -0.62], [-0.58, 0, -0.3], [-0.6, -0.62, -0.92], [-0.2, -1.08, -1.22], [0.36, -1.08, -1.22], [-0.48, -0.92, -1.08]]) Q.line([[x, y0], [x, y1]], { w: 0.45, a: 0.7, hard: true });
  Q.wash(arch, 'ink', { a: 0.78 });
  Q.line(arch, { w: 1.1 });
  Q.wash(leaf, 'umber', { hard: true, a: 0.8 });
  Q.line(leaf, { closed: true, hard: true });
  for (const x of [0.41, 0.52]) Q.line([[x, -0.92 - (x - 0.4) * 0.3], [x, 0.03 + (x - 0.3) * 0.2]], { w: 0.45, a: 0.75, hard: true });
  for (const y of [-0.66, -0.2]) Q.line([[0.3, y], [0.56, y - 0.04]], { w: 1.2, hard: true, taper: [0, 0.5] });
  const pull = ring(0.56, -0.44, 0.045, 0.05, 6);
  Q.gold(pull);
  Q.line(pull, { closed: true, w: 0.5 });
  Q.line([[-0.36, 0.0], [0.3, 0.0]], { w: 0.6, hard: true });
}

function sun(Q: Quill) {
  const cx = 0, cy = -0.72, R = 0.33;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * 6.2832 - 1.5708;
    const p = (r: number, da = 0): P => [cx + Math.cos(a + da) * r, cy + Math.sin(a + da) * r];
    if (k % 2 === 0) {
      const ray: P[] = [p(R + 0.05, -0.2), p(R + 0.38), p(R + 0.05, 0.2)];
      Q.gold(ray, true);
      Q.line(ray, { hard: true, w: 0.6 });
    } else Q.line([p(R + 0.07), p(R + 0.15, 0.1), p(R + 0.24, -0.09), p(R + 0.33, 0.03)], { w: 0.9, col: 'minium', taper: [0.1, 0.7] });
  }
  const disc = ring(cx, cy, R, R, 10);
  Q.wash(disc, 'ochre', { a: 0.85 });
  Q.line(disc, { closed: true });
  for (const s of [-1, 1]) {
    Q.line([[cx + s * 0.19, cy - 0.1], [cx + s * 0.12, cy - 0.14], [cx + s * 0.05, cy - 0.1]], { w: 0.6 });
    Q.dot(cx + s * 0.12, cy - 0.07, 0.028);
    Q.dot(cx + s * 0.19, cy + 0.07, 0.05, 'minium', 0.6);
  }
  Q.line([[cx + 0.01, cy - 0.06], [cx - 0.03, cy + 0.06], [cx + 0.03, cy + 0.07]], { w: 0.5 });
  Q.line([[cx - 0.12, cy + 0.14], [cx, cy + 0.2], [cx + 0.12, cy + 0.14]], { w: 0.7 });
}

function jugBody(Q: Quill) {
  const jug: P[] = [[-0.3, 0], [-0.43, -0.3], [-0.36, -0.62], [-0.2, -0.8], [-0.19, -0.98], [-0.3, -1.1], [-0.1, -1.08], [0.1, -1.1], [0.16, -1.0], [0.12, -0.8], [0.3, -0.6], [0.37, -0.3], [0.26, 0]];
  Q.line([[0.14, -0.96], [0.46, -0.94], [0.58, -0.66], [0.36, -0.42]], { w: 1.8, taper: [0.1, 0.2], blot: false });
  Q.wash(jug, 'verdigris', { a: 0.72 });
  Q.hatch([[0.1, -0.7], [0.37, -0.5], [0.37, -0.1], [0.26, 0], [0.12, -0.3]], 1.0, 0.05);
  Q.line(jug, { closed: true });
  Q.line([[-0.4, -0.42], [-0.02, -0.36], [0.35, -0.42]], { w: 0.6 });
  Q.line([[-0.42, -0.28], [-0.02, -0.21], [0.37, -0.28]], { w: 0.6 });
  for (let k = 0; k < 5; k++) Q.dot(-0.28 + k * 0.14, -0.32 + Math.abs(k - 2) * -0.012, 0.022, 'lead');
  Q.line([[-0.19, -0.98], [-0.02, -0.94], [0.14, -0.98]], { w: 0.5 });
}

function jug(Q: Quill) {
  // empty, and on its side
  Q.at(-0.1, -0.34, 1, () => jugBody(Q), { rot: -1.4 });
  for (const [x, y, r] of [[-1.2, -0.02, 0.035], [-1.36, -0.08, 0.025], [-1.28, 0.04, 0.02]]) Q.dot(x, y, r, 'minium');
}

function cup(Q: Quill) {
  Q.at(-0.45, 0, 1, () => jugBody(Q));
  const bowl: P[] = [[0.5, -0.56], [0.56, -0.3], [0.7, -0.2], [0.94, -0.2], [1.08, -0.3], [1.14, -0.56]];
  const foot: P[] = [[0.76, -0.2], [0.68, -0.02], [0.96, -0.02], [0.88, -0.2]];
  Q.wash(foot, 'ochre', { hard: true });
  Q.line(foot, { closed: true, hard: true, w: 0.8 });
  Q.wash(bowl, 'ochre');
  const wine = ring(0.82, -0.56, 0.32, 0.07, 8);
  Q.wash(wine, 'minium', { a: 0.9, plain: true });
  Q.line(bowl, {});
  Q.line(wine, { closed: true, w: 0.8 });
  Q.gold([[0.52, -0.5], [0.55, -0.4], [0.82, -0.36], [1.09, -0.4], [1.12, -0.5], [0.82, -0.46]]);
}

function bread(Q: Quill) {
  const loaf: P[] = [[-0.84, -0.02], [-0.96, -0.3], [-0.8, -0.62], [-0.46, -0.82], [-0.08, -0.84], [0.18, -0.7], [0.1, -0.56], [0.26, -0.5], [0.18, -0.36], [0.34, -0.28], [0.26, -0.14], [0.36, -0.02]];
  Q.wash(loaf, 'ochre', { a: 0.9 });
  Q.wash([[-0.84, -0.4], [-0.6, -0.7], [-0.2, -0.8], [0.08, -0.7], [-0.2, -0.6], [-0.6, -0.5]], 'umber', { a: 0.45 });
  // the crumb, where someone has been at it
  Q.wash([[0.18, -0.7], [0.1, -0.56], [0.26, -0.5], [0.18, -0.36], [0.34, -0.28], [0.26, -0.14], [0.36, -0.02], [0.14, -0.04], [0.02, -0.4], [0.06, -0.62]], 'lead', { a: 0.9, plain: true });
  Q.hatch([[-0.84, -0.02], [-0.94, -0.24], [-0.3, -0.16], [0.1, -0.14], [0.14, -0.02]], 0.9, 0.05);
  Q.line(loaf, { closed: true });
  Q.line([[0.14, -0.66], [0.04, -0.4], [0.14, -0.06]], { w: 0.5, a: 0.7 });
  // scored with a cross before it went in the oven
  Q.line([[-0.74, -0.52], [-0.44, -0.6], [-0.1, -0.52]], { w: 0.9 });
  Q.line([[-0.5, -0.8], [-0.44, -0.58], [-0.48, -0.36]], { w: 0.9 });
  for (const [x, y] of [[0.5, -0.02], [0.6, -0.07], [0.44, -0.12], [0.56, 0.04], [0.66, 0.0]] as P[]) Q.dot(x, y, 0.024, 'ochre');
  // and the one who knows about it
  Q.at(1.12, 0, 0.72, () => mouse(Q, true), { flip: true });
}

const DRAW: Record<Creature, [(Q: Quill) => void, number, number, boolean]> = {
  //        figure                                              scale  dx    ground
  joust: [(Q) => (Q.at(-1.0, 0, 0.68, () => rabbit(Q)), Q.at(1.34, 0, 0.56, () => snail(Q))), 1, 0, true],
  snail: [(Q) => snail(Q), 1, 0, true],
  fish: [fish, 1, 0, false],
  bird: [bird, 1, 0, true],
  cat: [(Q) => (Q.at(-0.2, 0, 0.82, () => cat(Q)), Q.at(0.95, 0, 0.6, () => mouse(Q))), 1, 0, true],
  paws: [paws, 1, -0.15, false],
  manicule: [manicule, 1, 0.1, false],
  candle: [candle, 0.62, 0, false],
  gourd: [gourd, 0.84, -0.2, true],
  bishop: [bishop, 0.88, 0.2, true],
  door: [door, 0.95, 0, true],
  sun: [sun, 0.95, 0, false],
  jug: [jug, 1, 0.45, true],
  cup: [cup, 1, -0.3, true],
  bread: [bread, 1, 0, true],
};

/**
 * Draw a creature standing on (x, y), about 2.2·size wide and 1.3·size tall.
 * `gild` lays gold leaf on the page; leave it out and gold is painted flat.
 */
export function drawCreature(c: Ctx, kind: Creature, x: number, y: number, size: number, seed = 1, gild?: (shape: (c: Ctx) => void) => void) {
  const [fig, k, dx, ground] = DRAW[kind];
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  const Q = new Quill(c, size, seed * 7919 + kind.length * 131, gild);
  // the ground they stand on, and what grows there
  if (ground) {
    Q.line([[-1.5, 0.04], [-0.6, 0.07], [0.4, 0.05], [1.8, 0.03]], { w: 0.8, a: 0.55, taper: [0.6, 0.8] });
    for (const gx of [-1.34, 1.52, 1.68]) for (const d of [-0.05, 0, 0.06]) Q.line([[gx, 0.05], [gx + d * 0.5, -0.03], [gx + d * 1.6, -0.12 - Math.abs(d)]], { w: 0.45, col: 'verdigris', a: 0.8 });
  }
  Q.at(dx, 0, k, () => fig(Q));
  c.restore();
}

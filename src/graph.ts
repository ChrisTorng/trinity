import { QUIZ, ROOT, type Node, type Question } from './quiz';

export const node = (id: string): Node => {
  const n = QUIZ[id];
  if (!n) throw new Error(`No such page: ${id}`);
  return n;
};

/** Every problem with the graph, as plain sentences. Empty means the book is sound. */
export function problems(quiz: Record<string, Node> = QUIZ, root = ROOT): string[] {
  const out: string[] = [];
  if (!quiz[root]) out.push(`root "${root}" is missing`);
  const seen = new Set<string>();
  const stack = [root];
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const n = quiz[id];
    if (!n) continue;
    if (n.kind === 'q') {
      if (n.options.length < 2) out.push(`"${id}" has fewer than two answers`);
      if (n.options.filter((o) => o.orthodox).length > 1) out.push(`"${id}" has more than one orthodox answer`);
      for (const o of n.options) {
        if (!quiz[o.to]) out.push(`"${id}" → "${o.label}" points at missing page "${o.to}"`);
        else stack.push(o.to);
      }
    } else if (n.cont) {
      if (!quiz[n.cont.to]) out.push(`"${id}" continues to missing page "${n.cont.to}"`);
      else stack.push(n.cont.to);
    }
  }
  for (const id of Object.keys(quiz)) if (!seen.has(id)) out.push(`"${id}" can never be reached`);
  // every road must end: no cycles
  const state = new Map<string, 1 | 2>();
  const visit = (id: string, trail: string[]): void => {
    if (state.get(id) === 2) return;
    if (state.get(id) === 1) {
      out.push(`cycle: ${[...trail, id].join(' → ')}`);
      return;
    }
    state.set(id, 1);
    const n = quiz[id];
    if (n?.kind === 'q') for (const o of n.options) if (quiz[o.to]) visit(o.to, [...trail, id]);
    if (n?.kind === 'r' && n.cont && quiz[n.cont.to]) visit(n.cont.to, [...trail, id]);
    state.set(id, 2);
  };
  if (quiz[root]) visit(root, []);
  return out;
}

/** Shortest path of page ids from the root to `id` (inclusive), for deep links. */
export function pathTo(id: string): string[] {
  const prev = new Map<string, string | null>([[ROOT, null]]);
  const queue = [ROOT];
  while (queue.length) {
    const cur = queue.shift()!;
    if (cur === id) break;
    const n = QUIZ[cur];
    if (n.kind !== 'q') continue;
    for (const o of n.options)
      if (!prev.has(o.to)) {
        prev.set(o.to, cur);
        queue.push(o.to);
      }
  }
  if (!prev.has(id)) return [ROOT];
  const path: string[] = [];
  for (let c: string | null = id; c; c = prev.get(c) ?? null) path.unshift(c);
  return path;
}

/** The orthodox road, root to the last question. */
export function spine(): string[] {
  const out = [ROOT];
  for (;;) {
    const n = QUIZ[out[out.length - 1]] as Question;
    const next = n.options.find((o) => o.orthodox);
    if (!next || QUIZ[next.to].kind !== 'q') {
      if (next) out.push(next.to);
      return out;
    }
    out.push(next.to);
  }
}

/** How many orthodox answers were given along a path. */
export function score(path: string[]): number {
  let s = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const n = QUIZ[path[i]];
    if (n.kind === 'q' && n.options.some((o) => o.to === path[i + 1] && o.orthodox)) s++;
  }
  return s;
}

export const MAX_SCORE = spine().length - 1;

export function roman(n: number): string {
  const t: [number, string][] = [
    [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'],
    [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i'],
  ];
  let s = '';
  for (const [v, r] of t) while (n >= v) (s += r), (n -= v);
  return s;
}

/** Medieval foliation: the final i of a numeral is written j. */
export const folio = (n: number) => roman(n).replace(/i$/, 'j');

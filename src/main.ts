import * as sfx from './audio';
import { card, compose, composeVerso, type Art, type Hit, type Spec } from './folio';
import { loadFonts, loadUnciala } from './fonts';
import { Book, type Leaf, type LeafDraw, type Rect } from './gl';
import { pathTo } from './graph';
import { QUIZ, ROOT, WAX, type Verdict } from './quiz';

const cvs = document.getElementById('book') as HTMLCanvasElement;
const hitsEl = document.getElementById('hits') as HTMLDivElement;
const live = document.getElementById('live') as HTMLDivElement;
const soundBtn = document.getElementById('sound') as HTMLButtonElement;
const toastEl = document.getElementById('toast') as HTMLDivElement;
const cardEl = document.getElementById('card') as HTMLDivElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const framed = window.top !== window; // inside claude.ai the frame's own address is not one to share

type Shown = {
  spec: Spec;
  art: Art;
  leaf: Leaf | null;
  verso: { art: Art; leaf: Leaf | null } | null; // the facing page, when the book lies open
  sealAt: number | null; // when the seal starts to fall (null: already on the page)
  revealAt: number | null; // when the quill starts on the title
  fx: Set<string>; // sound cues already played
};

/** A page going over. `q` is how far the earlier of the two leaves has gone: 0 lying on the right, 1 turned. */
type Turn = {
  from: Shown;
  to: Shown;
  dir: 1 | -1;
  mode: 'auto' | 'drag' | 'settle';
  t0: number;
  dur: number;
  q: number;
  q0: number;
  q1: number;
  commit: boolean;
  onCommit?: () => void;
};

let book: Book | null = null;
let ctx2d: CanvasRenderingContext2D | null = null;
let view: [number, number] = [innerWidth, innerHeight];
let dpr = 1;
let rect: Rect = [0, 0, 1, 1];
let spread = false;
let shown: Shown;
let turning: Turn | null = null;
let hover: string | null = null;
let histIndex = 0;
const trail: Spec[] = []; // what each history entry shows
let silentPop = false;
let shakeAt = -10;
let clock: number | null = null; // tests can hold time still
const now = () => clock ?? performance.now() / 1000;

// ── layout ─────────────────────────────────────────────────────────────────

function layout() {
  view = [innerWidth, innerHeight];
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const [W, H] = view;
  const m = Math.max(8, Math.min(W, H) * 0.035);
  const asp = 0.72;
  // wide enough, and the book lies open: two leaves and a gutter
  spread = W >= 860 && W / H >= 1.22;
  let pw: number, ph: number;
  if (spread) {
    ph = Math.min(H - 2 * m, (W - 2 * m) / (2 * asp));
    pw = ph * asp;
    rect = [Math.round(W / 2), Math.round((H - ph) / 2), Math.round(pw), Math.round(ph)];
  } else {
    if (W / H < asp) (pw = W - 2 * m), (ph = H - 2 * m);
    else (ph = H - 2 * m), (pw = Math.min(ph * asp, W - 2 * m));
    rect = [Math.round((W - pw) / 2), Math.round((H - ph) / 2), Math.round(pw), Math.round(ph)];
  }
  cvs.width = Math.round(W * dpr);
  cvs.height = Math.round(H * dpr);
  cvs.style.width = W + 'px';
  cvs.style.height = H + 'px';
  hitsEl.style.left = rect[0] + 'px';
  hitsEl.style.top = rect[1] + 'px';
  hitsEl.style.width = rect[2] + 'px';
  hitsEl.style.height = rect[3] + 'px';
}

const leftRect = (): Rect => [rect[0] - rect[2], rect[1], rect[2], rect[3]];
const artScale = () => Math.min(Math.max(window.devicePixelRatio || 1, 1.25), 2, 2600 / Math.max(rect[2], rect[3]));

// ── pages ──────────────────────────────────────────────────────────────────

function upload(art: Art, into?: Leaf | null): Leaf | null {
  if (!book) return null;
  const ink = book.upload(art.ink, true, into?.ink);
  const mat = book.upload(art.mat, false, into?.mat);
  let seal: WebGLTexture | null = into?.seal ?? null;
  if (art.seal) seal = book.upload(art.seal.canvas, true, seal ?? undefined);
  return {
    ink,
    mat,
    seal,
    sealP: art.seal ? [art.seal.x, art.seal.y, art.seal.r, art.seal.rot] : [0, 0, 1, 0],
    wax: WAX[art.seal?.kind ?? 'anathema'],
    reveal: art.reveal,
    seed: art.seed,
  };
}

const draw = (spec: Spec, hov: string | null = null) => compose(spec, rect[2], rect[3], artScale(), hov, !book, spread);

function makeVerso(spec: Spec): Shown['verso'] {
  if (!spread) return null;
  const art = composeVerso(spec, rect[2], rect[3], artScale(), !book);
  return { art, leaf: upload(art) };
}

function make(spec: Spec, arriving: boolean): Shown {
  const art = warm.get(warmKey(spec)) ?? draw(spec);
  const isVerdict = spec.view === 'node' && QUIZ[spec.path[spec.path.length - 1]].kind === 'r';
  // a verdict arriving by a forward turn comes in blank: no title, no seal, until the quill and the wax get to it
  const later = arriving && isVerdict && !reduced ? Infinity : null;
  return { spec, art, leaf: upload(art), verso: makeVerso(spec), sealAt: later, revealAt: later, fx: new Set() };
}

function release(s: Shown) {
  if (!book) return;
  book.free(s.leaf);
  if (s.verso) book.free(s.verso.leaf);
}

// Pages one choice away are lettered while you read, so a turn starts the moment you click.
const warm = new Map<string, Art>();
const warmKey = (spec: Spec) => `${hashFor(spec)}|${rect[2]}x${rect[3]}|${spread}`;
let warmTimer = 0;
function prewarm() {
  clearTimeout(warmTimer);
  const here = warmKey(shown.spec);
  const todo: Spec[] =
    shown.spec.view === 'tree'
      ? [] // dozens of leaves: not worth it
      : shown.art.hits
          .filter((h) => h.kind === 'go' || h.kind === 'open' || h.kind === 'tree')
          .slice(0, 5)
          .map((h) => (h.kind === 'open' ? { view: 'node', path: [ROOT] } : { view: h.kind === 'tree' ? 'tree' : 'node', path: h.path! }) as Spec);
  for (const k of [...warm.keys()]) if (!todo.some((s) => warmKey(s) === k)) warm.delete(k);
  const step = () => {
    if (warmKey(shown.spec) !== here) return;
    const next = todo.find((s) => !warm.has(warmKey(s)));
    if (!next) return;
    if (!turning) warm.set(warmKey(next), draw(next));
    warmTimer = window.setTimeout(step, 60);
  };
  warmTimer = window.setTimeout(step, shown.sealAt !== null ? 2600 : 700); // never while the seal is falling
}

function recompose(s: Shown) {
  s.art = draw(s.spec, hover);
  s.leaf = upload(s.art, s.leaf);
}

const lastId = (s: Spec) => ('path' in s ? s.path[s.path.length - 1] : null);

// ── routing ────────────────────────────────────────────────────────────────

function hashFor(spec: Spec) {
  // plain #names only (claude.ai passes nothing else through): #creed-word-son, #arbor-creed-...
  if (spec.view === 'cover') return '#liber';
  if (spec.view === 'colophon') return '#colophon';
  return '#' + (spec.view === 'tree' ? 'arbor-' : '') + spec.path.join('-');
}

function parseHash(): Spec {
  const raw = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  if (!raw || raw === 'liber') return { view: 'cover' };
  if (raw === 'colophon') return { view: 'colophon' };
  let parts = raw.split(/[-/]/).filter(Boolean);
  const tree = parts[0] === 'arbor';
  if (tree) parts = parts.slice(1);
  if (!parts.length) return { view: 'cover' };
  const valid =
    parts[0] === ROOT &&
    parts.every((id, i) => {
      if (!QUIZ[id]) return false;
      if (i === 0) return true;
      const prev = QUIZ[parts[i - 1]];
      return prev.kind === 'q' ? prev.options.some((o) => o.to === id) : prev.cont?.to === id;
    });
  const path = valid ? parts : QUIZ[parts[parts.length - 1]] ? pathTo(parts[parts.length - 1]) : null;
  if (!path) return { view: 'cover' };
  return tree ? { view: 'tree', path } : { view: 'node', path };
}

function record(spec: Spec, how: 'push' | 'replace' | 'none') {
  if (how === 'push') {
    history.pushState({ i: ++histIndex }, '', hashFor(spec));
    trail.length = histIndex;
  } else if (how === 'replace') history.replaceState({ i: histIndex }, '', hashFor(spec));
  trail[histIndex] = spec;
}

function go(spec: Spec, dir: 1 | -1, push: 'push' | 'replace' | 'none' = 'push') {
  sfx.wake();
  if (turning) endTurn(turning.mode === 'drag' ? false : turning.commit);
  record(spec, push);
  hover = null;
  const to = make(spec, dir === 1);
  clearHits();
  if (!book || reduced) {
    release(shown);
    shown = to;
    arrive(dir);
    if (!book) paint2d();
    return;
  }
  const dur = spread ? 0.72 : 0.62;
  turning = { from: shown, to, dir, mode: 'auto', t0: now(), dur, q: dir === 1 ? 0 : 1, q0: 0, q1: 1, commit: true };
  sfx.pageTurn(dur);
}

/** Where "back" leads from here: the page before this one in the history if we know it, else the page before in the book. */
function backSpec(): Spec | null {
  if (histIndex > 0 && trail[histIndex - 1]) return trail[histIndex - 1];
  const s = shown.spec;
  if (s.view === 'tree') return { view: 'node', path: s.path };
  if (s.view === 'node') return s.path.length > 1 ? { view: 'node', path: s.path.slice(0, -1) } : { view: 'cover' };
  if (s.view === 'colophon') return { view: 'cover' };
  return null;
}

function back() {
  if (turning) return;
  if (histIndex > 0) {
    history.back();
    return;
  }
  const b = backSpec();
  if (b) go(b, -1, 'replace');
}

addEventListener('popstate', (e) => {
  const st = e.state as { i?: number } | null;
  if (silentPop) {
    // a page dragged back by hand: the turn is already done, only the address needed to follow
    silentPop = false;
    if (typeof st?.i === 'number') histIndex = st.i;
    return;
  }
  let dir: 1 | -1;
  if (typeof st?.i === 'number') {
    dir = st.i < histIndex ? -1 : 1;
    histIndex = st.i;
  } else {
    // a hash typed or pasted in: a new page in the history
    dir = 1;
    history.replaceState({ i: ++histIndex }, '', location.hash);
  }
  go(parseHash(), dir, 'none');
});

/** Finish the turn in hand, one way or the other. */
function endTurn(commit: boolean) {
  if (!turning) return;
  const { from, to, dir, onCommit } = turning;
  turning = null;
  if (commit) {
    release(from);
    shown = to;
    onCommit?.();
    arrive(dir);
  } else {
    release(to);
    buildHits(false);
  }
}

function arrive(dir: 1 | -1) {
  const t = now();
  const id = lastId(shown.spec);
  const v = id && shown.spec.view === 'node' ? QUIZ[id] : null;
  if (v?.kind === 'r' && dir === 1 && !reduced) {
    shown.revealAt = t + 0.05;
    shown.sealAt = t + 0.95;
  } else {
    shown.revealAt = null;
    shown.sealAt = null;
  }
  document.title = v?.kind === 'r' ? `${(v as Verdict).title} · Into which Trinitarian heresy hast thou fallen?` : 'Into which Trinitarian heresy hast thou fallen?';
  live.textContent = shown.art.text;
  buildHits();
  prewarm();
}

// ── hit areas: real buttons over the page, so keyboards and screen readers can read the book ────

function clearHits() {
  hitsEl.replaceChildren();
}

function buildHits(focusFirst = document.activeElement?.parentElement === hitsEl) {
  clearHits();
  const els: HTMLElement[] = [];
  shown.art.hits.forEach((h) => {
    const el = h.kind === 'link' ? Object.assign(document.createElement('a'), { href: h.href!, target: '_blank', rel: 'noopener' }) : document.createElement('button');
    el.className = 'hit';
    el.setAttribute('aria-label', h.label);
    el.dataset.key = h.key;
    el.draggable = false;
    Object.assign(el.style, { left: h.x + 'px', top: h.y + 'px', width: h.w + 'px', height: h.h + 'px' });
    const on = () => setHover(h.key);
    const off = () => setHover(null);
    el.addEventListener('pointerenter', (e) => (e as PointerEvent).pointerType === 'mouse' && on());
    el.addEventListener('pointerleave', off);
    el.addEventListener('focus', on);
    el.addEventListener('blur', off);
    if (h.kind !== 'link') el.addEventListener('click', () => act(h));
    els.push(el);
  });
  // reading order: options first, the way back last
  const rank = (e: HTMLElement) => (e.dataset.key === 'back' ? 2 : e.dataset.key === 'gloss-link' ? 1 : 0);
  els.sort((a, b) => rank(a) - rank(b));
  hitsEl.append(...els);
  if (focusFirst) els[0]?.focus({ preventScroll: true });
}

let hoverQueued = false;
function setHover(k: string | null) {
  if (k === hover || turning) return;
  hover = k;
  if (hoverQueued) return;
  hoverQueued = true;
  requestAnimationFrame(() => {
    hoverQueued = false;
    if (turning) return;
    recompose(shown);
    if (!book) paint2d();
  });
}

function act(h: Hit) {
  sfx.wake();
  switch (h.kind) {
    case 'open':
      return go({ view: 'node', path: [ROOT] }, 1);
    case 'go':
      return go({ view: 'node', path: h.path! }, 1);
    case 'tree':
      return go({ view: 'tree', path: h.path! }, 1);
    case 'again':
      return go({ view: 'cover' }, 1);
    case 'colophon':
      return go({ view: 'colophon' }, 1);
    case 'back':
      return back();
    case 'share':
      return showCard(h.path!);
  }
}

// ── the verdict card ───────────────────────────────────────────────────────

let cardBlob: Blob | null = null;
let cardWords = '';
let cardReturn: HTMLElement | null = null;

function showCard(path: string[]) {
  const v = QUIZ[path[path.length - 1]] as Verdict;
  const url = framed ? '' : location.href.split('#')[0] + hashFor({ view: 'node', path });
  const what = v.seal === 'extra' ? `I stand outside the walls: ${v.title}.` : `I have been found to be ${/^[AEIOU]/.test(v.title) ? 'an' : 'a'} ${v.title}.`;
  cardWords = `${what} Into which Trinitarian heresy hast thou fallen?${url ? ' ' + url : ''}`;
  const c = card(path);
  const img = cardEl.querySelector('img')!;
  img.src = c.toDataURL('image/png');
  img.alt = `Verdict card: ${v.title}`;
  cardBlob = null;
  c.toBlob((b) => (cardBlob = b), 'image/png');
  const save = cardEl.querySelector<HTMLAnchorElement>('[data-do=save]')!;
  save.hidden = framed; // a framed page may not start downloads
  save.href = img.src;
  save.download = `heresy-${path[path.length - 1]}.png`;
  cardEl.querySelector<HTMLElement>('[data-do=send]')!.hidden = framed || !navigator.share;
  cardEl.querySelector<HTMLElement>('.hint')!.hidden = !framed;
  cardReturn = document.activeElement as HTMLElement | null;
  cardEl.hidden = false;
  cardEl.querySelector<HTMLElement>('[data-do=image]')!.focus();
}

function hideCard() {
  if (cardEl.hidden) return;
  cardEl.hidden = true;
  cardReturn?.focus?.({ preventScroll: true });
}

cardEl.addEventListener('click', async (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-do]');
  if (!t) {
    if (e.target === cardEl) hideCard();
    return;
  }
  const what = t.dataset.do;
  if (what === 'close') return hideCard();
  if (what === 'image') {
    try {
      if (!cardBlob) throw new Error('not ready');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': cardBlob })]);
      toast('Picture copied. Go forth and confess.');
    } catch {
      toast(framed ? 'This window will not let me copy pictures. Press and hold it, or right-click, to save.' : 'Could not copy the picture here. Save it instead.');
    }
  } else if (what === 'words') {
    try {
      await navigator.clipboard.writeText(cardWords);
      toast('Words copied.');
    } catch {
      toast(cardWords);
    }
  } else if (what === 'send') {
    try {
      const file = cardBlob ? new File([cardBlob], 'heresy.png', { type: 'image/png' }) : null;
      if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ text: cardWords, files: [file] });
      else await navigator.share({ text: cardWords });
    } catch {
      /* dismissed */
    }
  }
});

let toastTimer = 0;
function toast(t: string) {
  toastEl.textContent = t;
  toastEl.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('on'), 3200);
}

// ── input ──────────────────────────────────────────────────────────────────

const pointer = { x: 0, y: 0, at: -100 };
let press: null | { x: number; y: number; id: number; dragging: boolean; lastX: number; lastT: number; vx: number } = null;
let swallowClick = false;

addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' || e.pointerType === 'pen' || press) Object.assign(pointer, { x: e.clientX, y: e.clientY, at: now() });
  if (!press || e.pointerId !== press.id) return;
  const dx = e.clientX - press.x, dy = e.clientY - press.y;
  if (!press.dragging) {
    if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (!beginDrag(dx < 0 ? 1 : -1)) {
      press = null;
      return;
    }
    press.dragging = true;
  }
  const t = performance.now();
  press.vx = (e.clientX - press.lastX) / Math.max(1, t - press.lastT);
  press.lastX = e.clientX;
  press.lastT = t;
  if (turning?.mode === 'drag') {
    const span = rect[2] * (spread ? 1.5 : 0.95);
    const k = Math.max(0, Math.min(1, (Math.abs(dx) - 14) / span));
    turning.q = turning.dir === 1 ? k : 1 - k;
  }
});

addEventListener('pointerdown', (e) => {
  sfx.wake();
  Object.assign(pointer, { x: e.clientX, y: e.clientY, at: now() });
  if (!e.isPrimary || e.button !== 0 || turning || !book || reduced || !cardEl.hidden) return;
  if ((e.target as HTMLElement).closest('#sound')) return;
  press = { x: e.clientX, y: e.clientY, id: e.pointerId, dragging: false, lastX: e.clientX, lastT: performance.now(), vx: 0 };
});

function endPress(e: PointerEvent) {
  if (!press || e.pointerId !== press.id) return;
  const p = press;
  press = null;
  if (!p.dragging || !turning || turning.mode !== 'drag') return;
  swallowClick = true;
  setTimeout(() => (swallowClick = false), 50);
  const T = turning;
  const done = T.dir === 1 ? T.q : 1 - T.q; // how far along the turn this drag has got
  const flick = (T.dir === 1 ? -p.vx : p.vx) > 0.5;
  T.commit = e.type !== 'pointercancel' && (done > 0.32 || flick);
  T.mode = 'settle';
  T.t0 = now();
  T.q0 = T.q;
  T.q1 = T.commit === (T.dir === 1) ? 1 : 0;
  T.dur = 0.16 + 0.4 * Math.abs(T.q1 - T.q0);
  if (T.commit) sfx.pageTurn(T.dur + 0.15);
}
addEventListener('pointerup', endPress);
addEventListener('pointercancel', endPress);
addEventListener('click', (e) => swallowClick && (e.stopPropagation(), e.preventDefault()), true);

/** Take hold of the page. Forward only where there is a single way on; back wherever there is a page behind. */
function beginDrag(dir: 1 | -1): boolean {
  let spec: Spec | null = null;
  if (dir === 1) {
    const ways = shown.art.hits.filter((h) => h.kind === 'go' || h.kind === 'open');
    if (shown.spec.view === 'cover' || (shown.spec.view === 'node' && ways.length === 1 && QUIZ[lastId(shown.spec)!].kind === 'q'))
      spec = { view: 'node', path: ways[0].kind === 'open' ? [ROOT] : ways[0].path! };
  } else spec = backSpec();
  if (!spec) return false;
  hover = null;
  const target = spec;
  const to = make(target, false);
  clearHits();
  turning = {
    from: shown, to, dir, mode: 'drag', t0: now(), dur: 1, q: dir === 1 ? 0 : 1, q0: 0, q1: 1, commit: false,
    onCommit: () => {
      if (dir === 1) record(target, 'push');
      else if (histIndex > 0) {
        silentPop = true;
        history.back();
      } else record(target, 'replace');
    },
  };
  return true;
}

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (!cardEl.hidden) {
    if (e.key === 'Escape') hideCard();
    return;
  }
  if (e.key === 'ArrowLeft' || (e.key === 'Backspace' && !(e.target instanceof HTMLInputElement))) {
    e.preventDefault();
    back();
    return;
  }
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= 9 && !turning) {
    const opts = shown.art.hits.filter((h) => h.kind !== 'back' && h.kind !== 'link');
    if (opts[n - 1]) act(opts[n - 1]);
  }
});

soundBtn.addEventListener('click', () => {
  sfx.wake();
  sfx.setMuted(!sfx.isMuted());
  syncSound();
});
function syncSound() {
  const m = sfx.isMuted();
  soundBtn.setAttribute('aria-pressed', String(!m));
  soundBtn.setAttribute('aria-label', m ? 'Sound is off' : 'Sound is on');
  soundBtn.classList.toggle('muted', m);
}

let resizeTimer = 0;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    if (turning) endTurn(turning.mode === 'drag' ? false : turning.commit);
    press = null;
    warm.clear();
    layout();
    hover = null;
    recompose(shown);
    if (shown.verso && book) book.free(shown.verso.leaf);
    shown.verso = makeVerso(shown.spec);
    buildHits(false);
    prewarm();
    if (!book) paint2d();
  }, 120);
});

// ── the frame ──────────────────────────────────────────────────────────────

const light = { x: 0, y: 0 };
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

function cues(s: Shown, t: number) {
  const once = (k: string, f: () => void) => {
    if (!s.fx.has(k)) {
      s.fx.add(k);
      f();
    }
  };
  if (s.revealAt !== null && t >= s.revealAt && t < s.revealAt + 0.9) {
    // the quill's nib catches as it goes
    const k = 'q' + Math.floor((t - s.revealAt) / 0.16);
    once(k, () => sfx.scratch(0.1 + Math.random() * 0.05));
  }
  if (s.sealAt !== null) {
    const st = t - s.sealAt;
    if (st >= 0.42)
      once('thud', () => {
        sfx.thud();
        if (!reduced) shakeAt = t;
      });
    if (st >= 0.62)
      once('toll', () => {
        const id = lastId(s.spec)!;
        const seal = (QUIZ[id] as Verdict).seal;
        if (seal === 'nihil' || seal === 'unum') sfx.choir();
        else if (seal === 'jest') sfx.jingle();
        else if (seal === 'schism') (sfx.bell(98), setTimeout(() => sfx.bell(92.5), 380));
        else sfx.bell(seal === 'extra' ? 130 : 98);
      });
  }
}

function leafDraw(s: Shown, t: number): LeafDraw {
  let sealScale = 1, sealAlpha = 1, press = 0;
  if (s.sealAt !== null) {
    const st = t - s.sealAt;
    if (st < 0) (sealAlpha = 0), (sealScale = 2.6);
    else if (st < 0.42) {
      const k = st / 0.42;
      sealScale = 2.6 - 1.6 * k * k;
      sealAlpha = Math.min(1, st / 0.1);
    } else press = st - 0.42;
  }
  const revealT = s.revealAt === null ? 1 : clamp01((t - s.revealAt) / 0.9);
  return { leaf: s.leaf!, sealScale, sealAlpha, press, revealT };
}
const plain = (leaf: Leaf): LeafDraw => ({ leaf, sealScale: 1, sealAlpha: 1, press: 0, revealT: 1 });

function flicker(t: number) {
  return 0.95 + 0.03 * Math.sin(t * 7.3) + 0.022 * Math.sin(t * 13.7 + 1.3) + 0.015 * Math.sin(t * 23.1 + 2.1) + 0.02 * Math.sin(t * 1.7) * Math.sin(t * 0.43);
}

let lastT = now();
function frame() {
  const t = now();
  const dt = Math.min(0.1, Math.max(0, t - lastT));
  lastT = t;
  const T = turning;
  if (T && T.mode !== 'drag') {
    const p = clamp01((t - T.t0) / T.dur);
    if (T.mode === 'auto') {
      const e = ease(p);
      T.q = T.dir === 1 ? e : 1 - e;
    } else T.q = T.q0 + (T.q1 - T.q0) * easeOut(p);
    if (p >= 1) endTurn(T.commit);
  }

  // the candle drifts to wherever you are looking
  const [x, y, w, h] = rect;
  const bx = spread ? x - w : x, bw = spread ? w * 2 : w;
  const idle = t - pointer.at > 6;
  const tx = idle ? bx + bw * (0.34 + 0.16 * Math.sin(t * 0.13)) : pointer.x;
  const ty = idle ? y + h * (0.22 + 0.08 * Math.cos(t * 0.11)) : pointer.y;
  if (light.x === 0 && light.y === 0) Object.assign(light, { x: tx, y: ty });
  const k = 1 - Math.exp(-dt * 3.2);
  light.x += (tx - light.x) * k;
  light.y += (ty - light.y) * k;

  cues(shown, t);
  const se = t - shakeAt;
  const shake: [number, number] = se >= 0 && se < 0.6 ? [Math.sin(t * 61) * 7 * Math.exp(-se * 9), Math.cos(t * 53) * 5 * Math.exp(-se * 9)] : [0, 0];

  if (book) {
    let top: LeafDraw = leafDraw(shown, t);
    let under: LeafDraw | null = null;
    let fold: [number, number, number] = [1, 0, 1e6];
    let radius = 40, curl = 0, topAlpha = 1;
    let back: Leaf | null = null;
    let left: { ld: LeafDraw; alpha: number }[] = shown.verso?.leaf ? [{ ld: plain(shown.verso.leaf), alpha: 1 }] : [];
    if (turning) {
      const { from, to, dir, q } = turning;
      // the earlier leaf (a) lifts from its lower corner, straightens, and goes over to the left
      const a = dir === 1 ? from : to, b = dir === 1 ? to : from;
      const tilt = 0.34 + ((spread ? 0 : 0.05) - 0.34) * q, nl = Math.hypot(1, tilt);
      const start = (w + 0.34 * h) / Math.hypot(1, 0.34) + 4;
      const f = start + ((spread ? 0 : -w * 0.2) - start) * q;
      fold = [1 / nl, tilt / nl, f];
      radius = Math.max(2, w * (spread ? 0.13 : 0.06 + 0.075) * Math.sin(Math.PI * q));
      curl = clamp01(Math.min(q, 1 - q) * 8);
      top = leafDraw(a, t);
      under = leafDraw(b, t);
      left = a.verso?.leaf ? [{ ld: plain(a.verso.leaf), alpha: 1 }] : [];
      if (spread) back = b.verso?.leaf ?? null; // it lands as the new facing page: nothing to fade
      else topAlpha = 1 - smooth(clamp01((q - 0.5) / 0.4)); // a single leaf fades as it goes
    }
    book.draw({
      view, dpr, rect,
      light: [light.x, light.y, h * 0.62],
      time: t,
      flicker: flicker(t),
      shake, top, under, fold, radius, curl, topAlpha,
      left,
      leftRect: spread ? leftRect() : null,
      deskRect: spread ? [x - w, y, w * 2, h] : rect,
      back,
    });
  }
  requestAnimationFrame(frame);
}

// ── without WebGL, the book still works: flat pages, flat gold ─────────────

function paint2d() {
  if (!ctx2d) return;
  const c = ctx2d;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#1a0f08';
  c.fillRect(0, 0, view[0], view[1]);
  const [x, y, w, h] = rect;
  c.fillStyle = '#e7d6b0';
  c.fillRect(spread ? x - w : x, y, spread ? w * 2 : w, h);
  if (spread && shown.verso) c.drawImage(shown.verso.art.ink, x - w, y, w, h);
  c.drawImage(shown.art.ink, x, y, w, h);
  const s = shown.art.seal;
  if (s) {
    c.save();
    c.translate(x + s.x, y + s.y);
    c.rotate(s.rot);
    c.drawImage(s.canvas, -s.r, -s.r, s.r * 2, s.r * 2);
    c.restore();
  }
}

// ── boot ───────────────────────────────────────────────────────────────────

async function boot() {
  syncSound();
  layout();
  await loadFonts();
  book = Book.create(cvs);
  if (!book) ctx2d = cvs.getContext('2d');
  const spec = parseHash();
  history.replaceState({ i: 0 }, '', hashFor(spec));
  trail[0] = spec;
  shown = make(spec, false);
  arrive(-1);
  document.body.classList.add('ready');
  if (book) requestAnimationFrame(frame);
  else paint2d();
  // the scribe's own hand, where Adobe will serve it; reletter what is on the desk when it arrives
  void loadUnciala().then((ok) => {
    if (!ok) return;
    warm.clear();
    if (turning) endTurn(turning.mode === 'drag' ? false : turning.commit);
    recompose(shown);
    if (shown.verso && book) book.free(shown.verso.leaf);
    shown.verso = makeVerso(shown.spec);
    if (!book) paint2d();
  });
}
void boot();

// for tests
(window as unknown as { __book: unknown }).__book = {
  state: () => ({ spec: shown?.spec, turning: turning && { mode: turning.mode, q: turning.q }, hits: shown?.art.hits, spread, histIndex }),
  hold: (t: number | null) => (clock = t),
  now,
  card: (path: string[]) => showCard(path),
};

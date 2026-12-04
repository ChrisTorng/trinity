// Marginalia: what the scribe muttered, and what he drew when he should have been copying.

type Ctx = CanvasRenderingContext2D;

/** One complaint per page. */
export const NOTES: Record<string, string> = {
  creed: 'A fair beginning. The ink is thin, but so is the hour.',
  word: 'The Greek hath Logos. The abbot saith not to explain it.',
  melchizedek: 'No father, no mother, no genealogy. Nor any use to me.',
  son: 'Mind thy answer. The parchment is costly.',
  messiah: 'Brother Anselm laughed at this leaf. He is on bread and water.',
  prophet: 'Three questions in, and still he argueth.',
  existed: 'Somebody wrote all this down. My hand can attest it.',
  kids: 'The cat hath walked upon this leaf. Forgive her.',
  became: 'It is cold in the scriptorium, and the abbot hath hidden the wine.',
  born: 'The abbot put this to me at supper. I said Tuesday.',
  incarnate: 'Saint Luke hath the answer, in his first chapter.',
  theotokos: 'They rioted at Ephesus over one word. I only copy them.',
  natures: 'Four adverbs at Chalcedon, and I must gild every one.',
  wills: 'The candle gutters. I shall finish this by Compline.',
  cross: 'Here my pen failed me a while.',
  analogy: 'Every picture of it is a heresy. The abbot checked.',
  divine: 'A longer creed. More vellum. No one asketh the scribe.',
  spirit: 'One word. A thousand years. My candle is nearly out.',
  mystery: 'If thou understandest, thou hast erred somewhere.',
  grace: 'Finished? No. The abbot hath found more.',
  ministers: 'The scribe is a sinner. The book is sound regardless.',
  icons: 'I drew the snail. Venerate it not.',
  // verdicts: by name where there is one, otherwise by seal
  basilidean: 'Crucifixion? Line on the left, one cross each.',
  anathema: 'Take it up with the council. I am only the scribe.',
  extra: 'The door is not locked. I looked.',
  schism: 'Splitters!',
  jest: 'Very droll. That was a whole sheet of calfskin.',
  unum: 'A noble try. It held for a few months.',
  nihil: 'Here endeth the book. Now give the scribe a drink.',
  flyleaf: 'This book belongeth to whoever can answer it.',
};

export type Creature = 'joust' | 'snail' | 'fish' | 'bird' | 'paws';
const POOL: Creature[] = ['joust', 'snail', 'fish', 'bird', 'joust', 'snail'];

export function creatureFor(id: string, seed: number): Creature {
  if (id === 'kids') return 'paws';
  if (id === 'icons') return 'snail';
  if (id === 'word') return 'fish';
  return POOL[seed % POOL.length];
}

const INK = 'rgba(58,40,26,0.9)';
const WASH = 'rgba(166,40,22,0.22)';
const RED = 'rgba(166,40,22,0.9)';

function snail(c: Ctx) {
  // body
  c.beginPath();
  c.moveTo(-0.95, 0);
  c.quadraticCurveTo(-1.08, -0.3, -0.84, -0.5);
  c.quadraticCurveTo(-0.62, -0.5, -0.5, -0.2);
  c.lineTo(0.72, -0.14);
  c.quadraticCurveTo(1.0, -0.06, 1.08, 0);
  c.closePath();
  c.fillStyle = 'rgba(120,96,60,0.18)';
  c.fill();
  c.stroke();
  // shell
  c.beginPath();
  c.arc(0.14, -0.56, 0.5, 0, 6.283);
  c.fillStyle = WASH;
  c.fill();
  c.stroke();
  c.beginPath();
  for (let k = 0; k <= 90; k++) {
    const t = k / 90, a = t * 5.2 * Math.PI + 0.6, r = 0.5 * (1 - t * 0.93);
    const x = 0.14 + Math.cos(a) * r, y = -0.56 + Math.sin(a) * r;
    k ? c.lineTo(x, y) : c.moveTo(x, y);
  }
  c.stroke();
  // eye stalks
  for (const [x, y] of [[-1.08, -0.86], [-0.78, -0.92]]) {
    c.beginPath();
    c.moveTo(-0.86, -0.5);
    c.lineTo(x, y);
    c.stroke();
    c.beginPath();
    c.arc(x, y, 0.035, 0, 6.283);
    c.fillStyle = INK;
    c.fill();
  }
}

function rabbit(c: Ctx) {
  // ears
  for (const r of [-0.45, -0.15]) {
    c.save();
    c.translate(0.38, -1.0);
    c.rotate(r);
    c.beginPath();
    c.ellipse(0, -0.3, 0.075, 0.32, 0, 0, 6.283);
    c.fillStyle = 'rgba(232,218,188,0.9)';
    c.fill();
    c.stroke();
    c.restore();
  }
  // haunch and body
  c.beginPath();
  c.ellipse(-0.05, -0.42, 0.46, 0.34, -0.15, 0, 6.283);
  c.fillStyle = 'rgba(232,218,188,0.9)';
  c.fill();
  c.stroke();
  // tail
  c.beginPath();
  c.arc(-0.52, -0.36, 0.1, 0, 6.283);
  c.fill();
  c.stroke();
  // head
  c.beginPath();
  c.ellipse(0.44, -0.86, 0.21, 0.18, 0.2, 0, 6.283);
  c.fill();
  c.stroke();
  c.beginPath();
  c.arc(0.5, -0.9, 0.025, 0, 6.283);
  c.fillStyle = INK;
  c.fill();
  // feet
  c.beginPath();
  c.ellipse(-0.12, -0.04, 0.3, 0.07, 0, 0, 6.283);
  c.moveTo(0.26, -0.2);
  c.lineTo(0.34, 0);
  c.lineTo(0.46, 0);
  c.stroke();
  // lance and pennant
  c.beginPath();
  c.moveTo(-0.35, -0.5);
  c.lineTo(1.55, -0.72);
  c.stroke();
  c.beginPath();
  c.moveTo(1.2, -0.68);
  c.lineTo(1.32, -0.92);
  c.lineTo(1.44, -0.71);
  c.closePath();
  c.fillStyle = RED;
  c.fill();
  // the paw that holds it
  c.beginPath();
  c.arc(0.2, -0.56, 0.06, 0, 6.283);
  c.fillStyle = 'rgba(232,218,188,0.9)';
  c.fill();
  c.stroke();
}

function fish(c: Ctx) {
  c.beginPath();
  c.moveTo(-0.85, -0.4);
  c.quadraticCurveTo(0, -0.95, 0.6, -0.4);
  c.lineTo(1.0, -0.72);
  c.lineTo(0.92, -0.4);
  c.lineTo(1.0, -0.08);
  c.lineTo(0.6, -0.4);
  c.quadraticCurveTo(0, 0.15, -0.85, -0.4);
  c.closePath();
  c.fillStyle = 'rgba(26,48,128,0.14)';
  c.fill();
  c.stroke();
  c.beginPath();
  c.arc(-0.56, -0.46, 0.04, 0, 6.283);
  c.fillStyle = INK;
  c.fill();
  c.beginPath();
  c.arc(-0.5, -0.4, 0.26, -1.0, 1.0);
  for (let i = 0; i < 3; i++)
    for (let j = -1; j <= 1; j++) {
      const x = -0.1 + i * 0.22, y = -0.4 + j * 0.14 * (1 - i * 0.2);
      c.moveTo(x + 0.08, y - 0.07);
      c.arc(x, y, 0.1, -0.8, 0.8);
    }
  c.stroke();
}

function bird(c: Ctx) {
  c.beginPath();
  c.ellipse(0, -0.5, 0.46, 0.28, -0.25, 0, 6.283);
  c.fillStyle = 'rgba(26,48,128,0.14)';
  c.fill();
  c.stroke();
  c.beginPath();
  c.arc(-0.5, -0.8, 0.17, 0, 6.283);
  c.fillStyle = 'rgba(232,218,188,0.9)';
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(-0.66, -0.84);
  c.lineTo(-0.92, -0.76);
  c.lineTo(-0.65, -0.72);
  c.closePath();
  c.fillStyle = RED;
  c.fill();
  c.beginPath();
  c.arc(-0.54, -0.84, 0.025, 0, 6.283);
  c.fillStyle = INK;
  c.fill();
  c.beginPath();
  // wing, tail, legs
  c.moveTo(-0.2, -0.56);
  c.quadraticCurveTo(0.1, -0.3, 0.36, -0.5);
  c.moveTo(0.4, -0.42);
  c.lineTo(0.92, -0.3);
  c.moveTo(0.42, -0.36);
  c.lineTo(0.86, -0.14);
  c.moveTo(-0.08, -0.24);
  c.lineTo(-0.1, 0);
  c.lineTo(-0.22, 0);
  c.moveTo(0.1, -0.25);
  c.lineTo(0.1, 0);
  c.lineTo(-0.02, 0);
  c.stroke();
}

function paws(c: Ctx) {
  c.fillStyle = 'rgba(58,40,26,0.42)';
  const print = (x: number, y: number, r: number) => {
    c.save();
    c.translate(x, y);
    c.rotate(r);
    c.beginPath();
    c.ellipse(0, 0, 0.13, 0.11, 0, 0, 6.283);
    for (const [tx, ty] of [[-0.15, -0.14], [-0.05, -0.21], [0.06, -0.21], [0.16, -0.14]]) {
      c.moveTo(tx + 0.045, ty);
      c.arc(tx, ty, 0.045, 0, 6.283);
    }
    c.fill();
    c.restore();
  };
  print(-0.9, -0.2, 1.3);
  print(-0.4, -0.62, 1.2);
  print(0.15, -0.3, 1.35);
  print(0.65, -0.74, 1.25);
  print(1.15, -0.42, 1.3);
}

/** Draw a creature standing on (x, y), about 2.2·size wide and 1.3·size tall. */
export function drawCreature(c: Ctx, kind: Creature, x: number, y: number, size: number) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.lineWidth = Math.max(0.035, 1 / size);
  c.strokeStyle = INK;
  c.lineJoin = c.lineCap = 'round';
  if (kind === 'joust') {
    // a knightly rabbit rides against a snail
    c.save();
    c.translate(-0.95, 0);
    c.scale(0.9, 0.9);
    rabbit(c);
    c.restore();
    c.save();
    c.translate(1.15, 0);
    c.scale(0.62, 0.62);
    snail(c);
    c.restore();
  } else if (kind === 'snail') snail(c);
  else if (kind === 'fish') fish(c);
  else if (kind === 'bird') bird(c);
  else paws(c);
  // the ground they stand on
  if (kind !== 'fish' && kind !== 'paws') {
    c.beginPath();
    c.moveTo(-1.5, 0.03);
    c.quadraticCurveTo(0, 0.09, 1.9, 0.02);
    c.strokeStyle = 'rgba(58,40,26,0.35)';
    c.stroke();
  }
  c.restore();
}

// Dev only: a contact sheet of the marginal drawings. Run `npm run dev` and open /scripts/sheet.html
// ?size=130&cols=3 sets the scale and layout; ?only=snail,cat draws just those.
import { drawCreature, type Creature } from '../src/drollery';

const q = new URLSearchParams(location.search);
const ALL: Creature[] = ['joust', 'snail', 'fish', 'bird', 'cat', 'paws', 'manicule', 'candle', 'gourd', 'bishop', 'door', 'sun', 'jug', 'cup', 'bread'];
const kinds = q.get('only') ? (q.get('only')!.split(',') as Creature[]) : ALL;
const cv = document.getElementById('c') as HTMLCanvasElement;
const dpr = 2;
const size = Number(q.get('size') ?? 110), cols = Number(q.get('cols') ?? 4);
const cw = size * 3.9, ch = size * 2.25, rows = Math.ceil(kinds.length / cols);
cv.width = cols * cw * dpr; cv.height = rows * ch * dpr;
cv.style.width = cols * cw + 'px'; cv.style.height = rows * ch + 'px';
const c = cv.getContext('2d')!;
c.scale(dpr, dpr);
c.fillStyle = '#e8dcbb'; c.fillRect(0, 0, cols * cw, rows * ch);
c.textAlign = 'center';
kinds.forEach((k, i) => {
  const x = (i % cols) * cw + cw / 2, y = Math.floor(i / cols) * ch + ch * 0.82;
  drawCreature(c, k, x, y, size, Number(q.get('seed') ?? 3));
  c.fillStyle = 'rgba(60,40,20,.55)'; c.font = '11px Georgia'; c.fillText(k, x, y + size * 0.36);
});
(window as never as { done: boolean }).done = true;

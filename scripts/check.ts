// Fails the build if any page is unreachable, any answer points nowhere, or any road loops.
import { problems, spine, MAX_SCORE } from '../src/graph';
import { QUIZ } from '../src/quiz';

const bad = problems();
const qs = Object.values(QUIZ).filter((n) => n.kind === 'q').length;
const rs = Object.values(QUIZ).length - qs;
if (bad.length) {
  console.error(`The book has ${bad.length} problem(s):\n` + bad.map((b) => '  • ' + b).join('\n'));
  process.exit(1);
}
console.log(`Book is sound: ${qs} questions, ${rs} verdicts, orthodox road ${spine().join(' → ')} (${MAX_SCORE} steps).`);

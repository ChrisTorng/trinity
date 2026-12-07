import {QUIZ,ROOT} from '../src/quiz';
import {problems,MAX_SCORE} from '../src/graph';
import {questions,verdicts,alt,seals} from './translation.js';
import assert from 'node:assert/strict';
assert.deepEqual(problems(),[]);
let q=0,r=0;
for(const [id,n] of Object.entries(QUIZ)){
 if(n.kind==='q'){q++;assert.equal(questions[id]?.length,n.options.length+1,id);assert.ok(questions[id].every(Boolean),id)}
 else {r++;assert.equal(verdicts[id]?.length,2,id);assert.ok(seals[n.seal]);if(n.alt)assert.ok(alt[id],id)}
}
assert.equal(Object.keys(questions).length,q);
assert.equal(Object.keys(verdicts).length,r);
assert.equal(MAX_SCORE,18);
console.log({root:ROOT,questions:q,verdicts:r,maxScore:MAX_SCORE});

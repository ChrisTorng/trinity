import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {QUIZ,ROOT} from '../src/quiz.ts';
const browser=await chromium.launch({headless:true});
try {
  let page=await browser.newPage({viewport:{width:390,height:700},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const url=process.env.TEST_URL||'http://127.0.0.1:4173/';
  await page.goto(url);
  const h=page.locator('#app h2');
  const wait=async text=>{await h.filter({hasText:text}).waitFor({timeout:10000});};
  await wait('從你相信的開始');
  assert.equal(await page.locator('.intro').isVisible(),true);
  await page.locator('#start').click();await wait('繼續作答');
  assert.equal(await page.locator('.intro').isVisible(),false);
  assert.equal(await page.locator('footer').isVisible(),false);
  await page.locator('.choice').nth(0).click();await wait('太初有道');
  await page.locator('.choice').nth(1).click();await wait('耶穌基督是上帝的兒子嗎');
  await page.goBack();await wait('太初有道');
  await page.goForward();await wait('耶穌基督是上帝的兒子嗎');
  await page.locator('#back').click();await wait('太初有道');
  await page.reload();await wait('太初有道');
  await page.locator('.choice').nth(0).click();await wait('一般猶太教徒');
  assert.equal(await page.locator('.result-reason').isVisible(),true);
  await page.getByRole('button',{name:'查看所有可能結果'}).click();await wait('所有可能結果');
  await page.goBack();await wait('一般猶太教徒');
  await page.locator('#reset').click();await wait('從你相信的開始');
  await page.goBack();await wait('一般猶太教徒');
  await page.setViewportSize({width:320,height:640});
  // Reach every distinct question from the original graph, preserving the real navigation.
  const routes=new Map([[ROOT,[]]]),queue=[ROOT];
  while(queue.length){
    const id=queue.shift(),n=QUIZ[id],edges=n.kind==='q'?n.options:n.cont?[n.cont]:[];
    edges.forEach((o,i)=>{if(!routes.has(o.to)){routes.set(o.to,[...routes.get(id),i]);queue.push(o.to)}});
  }
  let tested=0;
  for(const [id,steps] of routes){
    if(QUIZ[id].kind!=='q')continue;
    await page.close();
    page=await browser.newPage({viewport:{width:320,height:640},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    page.on('pageerror',e=>errors.push(String(e)));
    await page.goto(url);
    await page.locator('#start').click();
    let current=ROOT;
    for(const i of steps){
      const n=QUIZ[current];
      if(n.kind==='q'){await page.locator('.choice').nth(i).click();current=n.options[i].to;}
      else {await page.getByRole('button',{name:'仍然繼續作答'}).click();current=n.cont.to;}
    }
    assert.equal(current,id);
    await page.locator('.question .choices').waitFor();
    assert.equal(await page.locator('.choice').count(),QUIZ[id].options.length,id);
    const fits=await page.evaluate(()=>({width:document.documentElement.scrollWidth<=innerWidth,height:document.querySelector('#back').getBoundingClientRect().bottom<=innerHeight+1,chrome:[...document.querySelectorAll('[data-cover]')].every(e=>e.hidden)}));
    assert.ok(fits.width,id+' horizontal overflow');assert.ok(fits.height,id+' question and back button not visible within 640px');assert.ok(fits.chrome,id+' cover chrome visible');tested++;
  }
  assert.equal(tested,22);assert.deepEqual(errors,[]);
  console.log('Passed: cover/history navigation, verdict explanation, and all 22 questions fit 320x640 with no cover chrome.');
} finally {await browser.close();}

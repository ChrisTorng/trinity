import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
try {
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(process.env.TEST_URL||'http://127.0.0.1:4173/');
  const h=page.locator('#app h2');
  const wait=async text=>{await h.filter({hasText:text}).waitFor({timeout:10000});};
  await wait('繼續作答');assert.equal(await page.locator('#back').isDisabled(),true);
  await page.locator('.choice').nth(0).click();await wait('太初有道');
  await page.locator('.choice').nth(1).click();await wait('耶穌基督是上帝的兒子嗎');
  await page.goBack();await wait('太初有道');
  await page.goForward();await wait('耶穌基督是上帝的兒子嗎');
  await page.locator('#back').click();await wait('太初有道');
  await page.reload();await wait('太初有道');
  await page.locator('#tree').click();await wait('所有可能結果');
  await page.goBack();await wait('太初有道');
  await page.locator('.choice').nth(0).click();await wait('一般猶太教徒');
  await page.goBack();await wait('太初有道');
  await page.locator('#reset').click();await wait('繼續作答');
  await page.goBack();await wait('太初有道');
  await page.setViewportSize({width:320,height:640});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile horizontal overflow');
  assert.deepEqual(errors,[]);
  console.log('Passed: mobile quiz, browser Back/Forward, in-page Back, reload, catalog, verdict, restart and 320px layout.');
} finally {await browser.close();}

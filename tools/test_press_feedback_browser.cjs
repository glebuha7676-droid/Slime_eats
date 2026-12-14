/* Run against a local source server (PRESS_URL, or port 8787). Requires Playwright;
 * CHROMIUM_PATH can point to an existing Chromium. PRESS_INJECT=1 tests the module
 * before it is wired into index.html. Normally assert the game's actual integration.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (_) { ({ chromium } = require('playwright-core')); }
const url = process.env.PRESS_URL || 'http://127.0.0.1:8787/';
const source = path.resolve(__dirname, '../js/ui/press-feedback.js');
const qa = process.env.PRESS_QA_OUT;
if (qa) fs.mkdirSync(qa, { recursive:true });
const active = el => {
  const tile = el.id === 'wardrobeTapCase' ? el.closest('.wardrobe-chamber').querySelector('.wardrobe-capsule-shell') : el;
  return tile.getAnimations().some(animation => animation.id === 'slime-press');
};
const playing = locator => locator.evaluate(active);
const settle = locator => locator.evaluate(el => Promise.all(
  el.getAnimations().filter(animation => animation.id === 'slime-press')
    .map(animation => animation.finished.catch(() => {}))
));
const position = async locator => {
  const box = await locator.boundingBox();
  assert(box, 'The control is on screen');
  return [box.x + box.width / 2, box.y + box.height / 2];
};
const scale = locator => locator.evaluate(el => Number.parseFloat(getComputedStyle(el).scale) || 1);
const appearance = locator => locator.evaluate(el => {
  const paint = el.id === 'wardrobeTapCase' ? el.closest('.wardrobe-chamber').querySelector('.wardrobe-capsule-shell') : el;
  const style = getComputedStyle(paint);
  return [style.filter, style.opacity, style.boxShadow, style.backgroundPosition, style.getPropertyValue('--slime-press-depth')];
});
const difference = (before, after) => Math.max(...Object.keys(before).map(k => Math.abs(after[k] - before[k])));
const frameSettled = page => page.waitForTimeout(275);
const centerMouse = async (page, locator) => page.mouse.move(...await position(locator));

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--disable-dev-shm-usage', '--no-sandbox'] });
  const errors = [], metrics = [];
  try {
    async function open(options) {
      const context = await browser.newContext(options);
      await context.addInitScript(() => {
        if (!localStorage.getItem('slime_feed_and_fall_save')) localStorage.setItem('slime_feed_and_fall_save', JSON.stringify({
          schemaVersion: 29, tutorialStep: 'done', onboarding: { version: 7, enabled: false }, unlockedMutations: ['fire'],
          selectedMutation: 'fire', mutationLevels: { fire: 3 }, activeMutationPool: ['fire'], researchUnits: 300, sound: false,
        }));
      });
      if (process.env.PRESS_INJECT === '1') await context.addInitScript({ path: source });
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(url);
      await page.waitForFunction(() => document.documentElement.classList.contains('app-ready'), null, { timeout: 90000 });
      return page;
    }
    async function held(page, locator, label, push, release, opts = {}) {
      if (!opts.keyboard) await locator.scrollIntoViewIfNeeded();
      if (!push) await centerMouse(page, locator);
      const before = await locator.boundingBox(), look = await appearance(locator);
      assert(before, label + ': control has real bounds');
      const proof = qa && ['Home wardrobe rim', 'Home Play skin', 'Settings sound', 'Phone case paint'].includes(label);
      const clip = proof ? {
        x:Math.floor(before.x), y:Math.floor(before.y),
        width:Math.max(1,Math.floor(before.width)), height:Math.max(1,Math.floor(before.height)),
      } : null;
      const shot = name => clip && page.screenshot({ clip, path:path.join(qa,label.replaceAll(' ','-')+'-'+name+'.png') });
      await shot('rest');
      await (push ? push() : page.mouse.down());
      assert(await playing(locator), label + ': actual hold starts feedback');
      if (opts.inspect) await opts.inspect();
      await page.waitForTimeout(104);
      const after = await locator.boundingBox();
      const delta = Number(difference(before, after).toFixed(3));
      metrics.push({ label, delta });
      assert(delta <= .2, label + ': hit area moved ' + delta + ' px');
      assert.notDeepEqual(await appearance(locator), look, label + ': feedback actually changes the paint');
      await shot('held');
      await (release ? release() : page.mouse.up());
    }
    const desktop = await open({ viewport: { width: 1280, height: 900 }, reducedMotion: 'no-preference' });
    const wardrobe = desktop.locator('#wardrobeBtn');
    const wb = await wardrobe.boundingBox();
    // Hit the old vulnerable rim, not the easy centre of the icon.
    const [rimX, rimY] = [wb.x + .7, wb.y + wb.height / 2];
    await desktop.mouse.move(rimX, rimY);
    await held(desktop, wardrobe, 'Home wardrobe rim', () => desktop.mouse.down(), () => desktop.mouse.up(), {
      inspect: async () => assert(await desktop.evaluate(([x, y]) =>
        document.elementFromPoint(x, y)?.closest('button')?.id === 'wardrobeBtn', [rimX, rimY])),
    });
    await desktop.locator('.wardrobe').waitFor();
    assert.equal(await desktop.locator('.wardrobe').count(), 1, 'Press does not duplicate or delay the action');
    await frameSettled(desktop);

    const tab = desktop.locator('#wardrobeSynthesisTab');
    await tab.focus();
    await held(desktop, tab, 'Wardrobe Space tab', () => desktop.keyboard.down('Space'),
      () => desktop.keyboard.up('Space'), { keyboard: true });
    await desktop.waitForFunction(() => document.querySelector('#wardrobeSynthesisTab').getAttribute('aria-selected') === 'true');
    await settle(tab);
    assert.equal(await playing(tab), false, 'Release cleans itself up');
    const mirror = await tab.evaluate(el => {
      const probe = document.createElement('button');
      probe.textContent = 'Press probe';
      Object.assign(probe.style, { position: 'fixed', top: '25px', left: '25px', zIndex: '100000',
        transform: 'translateX(12px) scaleX(-1)', scale: '.9' });
      document.body.append(probe);
      probe.style.setProperty('transform', 'translateX(12px) scaleX(-1)', 'important');
      probe.style.transition = 'none';
      probe.id = 'pressProbe';
      probe.addEventListener('click', () => {
        if (probe.getAttribute('aria-disabled') !== 'true') probe.dataset.clicks = Number(probe.dataset.clicks || 0) + 1;
      });
      return getComputedStyle(probe).transform;
    });
    const probe = desktop.locator('#pressProbe');
    await centerMouse(desktop, probe);
    await desktop.mouse.down();
    const originalBounds = await probe.boundingBox();
    await desktop.waitForFunction(() => parseFloat(getComputedStyle(document.querySelector('#pressProbe')).opacity) < .95);
    assert.equal(await probe.evaluate(el => getComputedStyle(el).transform), mirror, 'Press paint preserves the authored transform/flip');
    assert.equal(await scale(probe), .9, 'Author-authored scale stays unchanged');
    assert(difference(originalBounds, await probe.boundingBox()) <= .1, 'Paint never rescales the target');
    await desktop.mouse.move(1, 1);
    await settle(probe);
    assert(Math.abs(await scale(probe) - .9) < .001, 'Cursor leave returns to authored scale while still held');
    await desktop.mouse.up();
    assert.equal(await probe.getAttribute('data-clicks'), null, 'Cancel does not create an activation');

    for (const disabled of ['aria-disabled', 'disabled', 'inert']) {
      await probe.evaluate((el, disabled) => el.setAttribute(disabled, 'true'), disabled);
      await centerMouse(desktop, probe);
      await desktop.mouse.down();
      assert.equal(await playing(probe), false, disabled + ' ignores feedback');
      await desktop.mouse.up();
      await probe.evaluate((el, disabled) => el.removeAttribute(disabled), disabled);
    }
    // Five real quick pointer activations; an interrupted release stays bounded
    // and a fast tap starts smoothly rather than being forced to its peak.
    await centerMouse(desktop, probe);
    for (let i = 0; i < 5; i++) {
      await desktop.mouse.down();
      await desktop.mouse.up();
      const effect = await probe.evaluate(el => {
        const a = el.getAnimations().filter(x => x.id === 'slime-press');
        return { count:a.length, frames:a[0]?.effect.getKeyframes().map(f => Number(f.opacity)) };
      });
      assert.equal(effect.count, 1, 'Only one feedback track per control during rapid tapping');
      assert(effect.frames[0] > -.064, 'A release begins at the sampled hold level, not full dark');
      assert.equal(effect.frames.at(-1), 0);
    }
    assert.equal(await probe.getAttribute('data-clicks'), '5', 'Rapid taps activate exactly once each');
    await settle(probe);
    assert.equal(await playing(probe), false);
    await centerMouse(desktop, probe);
    await desktop.mouse.down();
    assert(await playing(probe));
    await probe.evaluate(el => { el.disabled = true; });
    await desktop.waitForFunction(() => !document.querySelector('#pressProbe').getAnimations().some(a => a.id === 'slime-press'));
    await desktop.mouse.up();
    assert.equal(await probe.getAttribute('data-clicks'), '5', 'Disabling mid-gesture does not leave a held reaction or action');
    await probe.evaluate(el => { el.disabled = false; });
    // Reduced motion can be enabled in the middle of a press without leaving a held scale.
    await centerMouse(desktop, probe);
    await desktop.mouse.down();
    assert(await playing(probe));
    await desktop.emulateMedia({ reducedMotion: 'reduce' });
    await desktop.waitForFunction(() => !document.querySelector('#pressProbe').getAnimations().some(a => a.id === 'slime-press'));
    await desktop.mouse.up();
    await desktop.emulateMedia({ reducedMotion: 'no-preference' });
    await probe.evaluate(el => el.remove());
    await held(desktop, desktop.locator('#closePanelBtn'), 'Wardrobe close');
    const laboratory = desktop.locator('.mutation-lab-button');
    const rewards = desktop.locator('.header-rewards-btn');
    const cancelMouse = async () => { await desktop.mouse.move(1, 1); await desktop.mouse.up(); };
    await held(desktop, desktop.locator('#homeMutationSelector'), 'Home mutation selector', null, cancelMouse);
    await held(desktop, rewards, 'Home rewards');
    await desktop.locator('.rewards-hub').waitFor();
    await frameSettled(desktop);
    await held(desktop, desktop.locator('#rewardWheelTab'), 'Rewards wheel tab');
    await frameSettled(desktop);
    await held(desktop, desktop.locator('#wheelSpinBtn'), 'Rewards wheel action', null, cancelMouse);
    await held(desktop, desktop.locator('#closePanelBtn'), 'Rewards close');
    await held(desktop, laboratory, 'Home laboratory');
    await desktop.locator('.mutation-lab-v2').waitFor();
    await frameSettled(desktop);
    const synthesis = desktop.locator('#labSynthesisTab');
    await synthesis.focus();
    await held(desktop, synthesis, 'Laboratory Enter tab', () => desktop.keyboard.down('Enter'),
      () => desktop.keyboard.up('Enter'), { keyboard: true });
    await desktop.waitForFunction(() => document.querySelector('#labSynthesisTab').getAttribute('aria-selected') === 'true');
    await frameSettled(desktop);
    const synthButton = desktop.locator('#labSynthesisPane .lab-synth-button');
    await held(desktop, synthButton, 'Laboratory synthesis action', null, async () => {
      await desktop.mouse.move(1, 1);
      await desktop.mouse.up();
    });
    const develop = desktop.locator('#labMutationsTab');
    await held(desktop, develop, 'Development tab');
    await frameSettled(desktop);
    const choose = desktop.locator('#labMutationsPane [data-lab-chooser]');
    await held(desktop, choose, 'Development chooser');
    await desktop.locator('#labMutationPicker[open]').waitFor();
    await desktop.keyboard.press('Escape');
    await desktop.locator('#labMutationPicker[open]').waitFor({state:'hidden'});
    await held(desktop, desktop.locator('#closePanelBtn'), 'Laboratory close');

    await held(desktop, desktop.locator('#worldStartBtn'), 'Home Play skin');
    await desktop.waitForFunction(() => document.body.dataset.screen === 'drop', null, { timeout: 20000 });
    const steer = desktop.locator('#fallLeftBtn');
    await steer.waitFor();
    await held(desktop, steer, 'Live steering', null, null, {
      inspect: async () => assert(await steer.evaluate(el => el.hasAttribute('data-pressed')),
        'Gameplay input still receives pointer immediately'),
    });
    assert.equal(await steer.evaluate(el => el.hasAttribute('data-pressed')), false);
    const pause = desktop.locator('#endRunBtn');
    await held(desktop, pause, 'Gameplay pause');
    const sound = desktop.locator('#toggleRunSoundBtn');
    await sound.waitFor();
    await frameSettled(desktop);
    const soundWas = await sound.innerText();
    await held(desktop, sound, 'Settings sound');
    assert.notEqual(await sound.innerText(), soundWas, 'One tap toggles the setting once');
    await held(desktop, desktop.locator('#resumeRunBtn'), 'Settings resume');
    await desktop.locator('#runMenuOverlay').waitFor({ state:'hidden' });
    await desktop.context().close();

    const mobile = await open({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference',
    });
    const session = await mobile.context().newCDPSession(mobile);
    const touch = (type, points) => session.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    const phoneWardrobe = mobile.locator('#wardrobeBtn');
    const [x, y] = await position(phoneWardrobe);
    await touch('touchStart', [{ x, y, id: 1 }]);
    assert(await playing(phoneWardrobe), 'Touch holds the same feedback');
    const firstBox = await phoneWardrobe.boundingBox();
    await mobile.waitForTimeout(105);
    assert(difference(firstBox, await phoneWardrobe.boundingBox()) <= .12, 'Live touch target has a fixed rectangle');
    await touch('touchMove', [{ x, y: y + 100, id: 1 }]);
    await settle(phoneWardrobe);
    assert.equal(await playing(phoneWardrobe), false, 'Implicit touch capture cancels outside while still held');
    await touch('touchCancel', []);
    await phoneWardrobe.tap();
    await mobile.locator('.wardrobe').waitFor();
    assert.equal(await mobile.locator('.wardrobe').count(), 1, 'A real touch tap still opens the wardrobe once');
    await frameSettled(mobile);
    const mt = mobile.locator('#wardrobeSynthesisTab');
    const touchPress = async (control, label, releaseType = 'touchEnd') => {
      const [x,y] = await position(control);
      await held(mobile, control, label, () => touch('touchStart', [{x,y,id:1}]), () => touch(releaseType, []));
    };
    await touchPress(mt, 'Phone capsule tab');
    await frameSettled(mobile);
    const synth = mobile.locator('#wardrobeSynthesize');
    await synth.evaluate(btn => {
      if (getComputedStyle(btn).backgroundImage.includes('url(')) throw new Error('CTA must not stretch a raster');
    });
    let pressedDepth;
    const [sx,sy]=await position(synth);
    await held(mobile, synth, 'Phone synthesize', () => touch('touchStart', [{x:sx,y:sy,id:1}]), async () => {
      pressedDepth=await synth.evaluate(btn=>{
        const text=btn.querySelector('span'),style=getComputedStyle(btn);
        return {depth:+style.getPropertyValue('--slime-press-depth'),
          translate:getComputedStyle(text).translate, paint:style.boxShadow, borderWidth:style.borderTopWidth};
      });
      await touch('touchEnd', []);
    });
    assert(pressedDepth.depth>.90&&pressedDepth.translate.includes('px')&&pressedDepth.paint.includes('inset'),JSON.stringify(pressedDepth));
    const caseHit = mobile.locator('#wardrobeTapCase');
    await caseHit.waitFor();
    await frameSettled(mobile);
    const state = () => mobile.evaluate(() => {
      const current = JSON.parse(localStorage.getItem('slime_feed_and_fall_save'));
      return current?.data || current;
    });
    const tapsBefore = (await state()).wardrobe.pendingAccessoryTaps;
    await touchPress(caseHit, 'Phone case cancel', 'touchCancel');
    assert.equal((await state()).wardrobe.pendingAccessoryTaps, tapsBefore, 'Cancelled chest touch does not unlock a latch');
    await mobile.waitForTimeout(200);
    await touchPress(caseHit, 'Phone case paint');
    assert.equal((await state()).wardrobe.pendingAccessoryTaps, tapsBefore + 1, 'Chest paint animation does not trigger an extra latch');
    await touchPress(mobile.locator('#closePanelBtn'), 'Phone close');

    await mobile.evaluate(() => {
      const row=document.body.appendChild(document.createElement('div'));
      row.id='pressTwo'; row.style='position:fixed;left:8px;top:80px;z-index:100000;display:flex;gap:12px';
      for(let i=0;i<2;i++){
        const b=row.appendChild(document.createElement('button')); b.textContent='Touch '+i;
        b.style='width:80px;height:40px'; b.addEventListener('click',()=>b.dataset.clicks=Number(b.dataset.clicks||0)+1);
      }
    });
    const p0=mobile.locator('#pressTwo button').nth(0),p1=mobile.locator('#pressTwo button').nth(1);
    const [x0,y0]=await position(p0),[x1,y1]=await position(p1);
    await touch('touchStart',[{x:x0,y:y0,id:1}]);
    await touch('touchStart',[{x:x0,y:y0,id:1},{x:x1,y:y1,id:2}]);
    assert(await playing(p0) && await playing(p1), 'Two independent fingers hold two independent paint tracks');
    await touch('touchCancel',[]);
    await settle(p0); await settle(p1);
    assert(!await playing(p0) && !await playing(p1));
    assert.equal(await p0.getAttribute('data-clicks'),null);
    assert.equal(await p1.getAttribute('data-clicks'),null);
    assert.deepEqual(errors, [], 'Browser stayed free of JavaScript errors');
    await mobile.context().close();
    console.log('Press feedback: home edge, real phone chest, wardrobe and lab tabs, evolution, rewards, mutation picker, live steering, pause, sound, real molded action and glyph depth, rapid taps, multi-touch, cancellation, disabled/reduced motion and cleanup passed.');
    console.log('Maximum visible-target motion (CSS px):', JSON.stringify(metrics));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

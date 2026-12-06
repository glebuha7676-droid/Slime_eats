/* Run against a local source server (PRESS_URL, or port 8787). Requires Playwright;
 * CHROMIUM_PATH can point to an existing Chromium. PRESS_INJECT=1 tests the module
 * before it is wired into index.html. Normally assert the game's actual integration.
 */
const assert = require('node:assert/strict');
const path = require('node:path');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (_) { ({ chromium } = require('playwright-core')); }
const url = process.env.PRESS_URL || 'http://127.0.0.1:8787/';
const source = path.resolve(__dirname, '../js/ui/press-feedback.js');
const active = el => el.getAnimations().some(animation => animation.id === 'slime-press');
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
const centerMouse = async (page, locator) => page.mouse.move(...await position(locator));

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--disable-dev-shm-usage', '--no-sandbox'] });
  const errors = [];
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
    const desktop = await open({ viewport: { width: 1280, height: 900 }, reducedMotion: 'no-preference' });
    const wardrobe = desktop.locator('#wardrobeBtn');
    await centerMouse(desktop, wardrobe);
    await desktop.mouse.down();
    assert(await playing(wardrobe), 'Home control gives immediate press feedback');
    await desktop.waitForFunction(() => parseFloat(getComputedStyle(document.querySelector('#wardrobeBtn')).scale) < .98);
    await desktop.mouse.up();
    await desktop.locator('.wardrobe').waitFor();
    assert.equal(await desktop.locator('.wardrobe').count(), 1, 'Press does not duplicate or delay the action');

    const tab = desktop.locator('#wardrobeSynthesisTab');
    await tab.focus();
    await desktop.keyboard.down('Space');
    assert(await playing(tab), 'Keyboard Space has held feedback on a tab');
    await desktop.keyboard.up('Space');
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
      probe.addEventListener('click', () => { probe.dataset.clicks = Number(probe.dataset.clicks || 0) + 1; });
      return getComputedStyle(probe).transform;
    });
    const probe = desktop.locator('#pressProbe');
    await centerMouse(desktop, probe);
    await desktop.mouse.down();
    await desktop.waitForFunction(() => parseFloat(getComputedStyle(document.querySelector('#pressProbe')).scale) < .88);
    assert.equal(await probe.evaluate(el => getComputedStyle(el).transform), mirror, 'Additive scale preserves authored transform/flip');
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
    // Reduced motion can be enabled in the middle of a press without leaving a held scale.
    await centerMouse(desktop, probe);
    await desktop.mouse.down();
    assert(await playing(probe));
    await desktop.emulateMedia({ reducedMotion: 'reduce' });
    await desktop.waitForFunction(() => !document.querySelector('#pressProbe').getAnimations().some(a => a.id === 'slime-press'));
    await desktop.mouse.up();
    await desktop.emulateMedia({ reducedMotion: 'no-preference' });
    await probe.evaluate(el => el.remove());
    await desktop.locator('#closePanelBtn').click();
    const laboratory = desktop.locator('.mutation-lab-button');
    await centerMouse(desktop, laboratory);
    await desktop.mouse.down();
    assert(await playing(laboratory), 'Laboratory entry uses shared feedback');
    await desktop.mouse.up();
    await desktop.locator('.mutation-lab-v2').waitFor();
    await desktop.locator('#closePanelBtn').click();

    await desktop.locator('#worldStartBtn').click();
    await desktop.waitForFunction(() => document.body.dataset.screen === 'drop', null, { timeout: 20000 });
    const steer = desktop.locator('#fallLeftBtn');
    await steer.waitFor();
    await centerMouse(desktop, steer);
    await desktop.mouse.down();
    assert(await playing(steer), 'Gameplay steering gets shared feedback');
    assert(await steer.evaluate(el => el.hasAttribute('data-pressed')), 'Gameplay input still receives pointer immediately');
    await desktop.mouse.up();
    assert.equal(await steer.evaluate(el => el.hasAttribute('data-pressed')), false);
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
    await touch('touchMove', [{ x, y: y + 100, id: 1 }]);
    await settle(phoneWardrobe);
    assert.equal(await playing(phoneWardrobe), false, 'Implicit touch capture cancels outside while still held');
    await touch('touchCancel', []);
    await phoneWardrobe.tap();
    await mobile.locator('.wardrobe').waitFor();
    assert.equal(await mobile.locator('.wardrobe').count(), 1, 'A real touch tap still opens the wardrobe once');
    assert.deepEqual(errors, [], 'Browser stayed free of JavaScript errors');
    await mobile.context().close();
    console.log('Press feedback: home, wardrobe keyboard, laboratory, live gameplay, preserved transforms, disabled, reduced motion, drag-out, touch and cleanup passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

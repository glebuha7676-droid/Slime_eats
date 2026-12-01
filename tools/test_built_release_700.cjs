const fs = require('node:fs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function checkRelease() {
  const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    const missing = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      const url = new URL(response.url());
      if (response.status() >= 400 && !url.pathname.endsWith('/sdk.js') && !url.hostname.includes('yandex')) {
        missing.push({ url: response.url(), status: response.status() });
      }
    });

    await page.goto(process.env.RELEASE_URL || 'http://127.0.0.1:8766/dist/yandex/');
    await page.waitForFunction(
      () => window.SlimeGameDebug && document.documentElement.classList.contains('app-ready'),
      null, { timeout: 90000 }
    );
    if (await page.evaluate(() => !window.SlimeHomeConsole.tutorialSuspended)) {
      await page.waitForFunction(() => window.SlimeTutorialIntro.active);
      await page.waitForTimeout(1100);
      await page.locator('#slime').click({ force: true });
      await page.waitForFunction(() => document.body.dataset.tutorialIntro === 'emblem');
      await page.waitForTimeout(1100);
      await page.locator('#homeMutationSelector').click();
      await page.waitForFunction(() => !window.SlimeTutorialIntro.active);
    }

    const food = await page.locator('.conveyor-food-pick').boundingBox();
    const slime = await page.locator('#slime').boundingBox();
    assert.ok(food && slime, 'First-run meal and slime must be visible');
    await page.mouse.move(food.x + food.width / 2, food.y + food.height / 2);
    await page.mouse.down();
    await page.mouse.move(slime.x + slime.width / 2, slime.y + slime.height / 2, { steps: 12 });
    await page.mouse.up();
    await page.waitForFunction(() => !document.getElementById('worldStartBtn').disabled);
    await page.locator('#worldStartBtn').click();
    await page.waitForFunction(() => document.body.dataset.screen === 'drop');
    await page.waitForTimeout(700);
    assert.deepEqual(errors, []);
    assert.deepEqual(missing, []);

    const directory = process.env.RELEASE_URL ? 'outputs/release-700/live' : 'outputs/release-700/built';
    fs.mkdirSync(directory, { recursive: true });
    await page.screenshot({ path: directory + '/playing.png' });
    const version = await page.locator('script[src*="game-runtime"]').getAttribute('src');
    fs.writeFileSync(directory + '/checks.json', JSON.stringify({ url: page.url(), errors, missing, version }, null, 2));
    console.log('Assembled release: bootstrap, assets, feeding and playable first run passed.');
  } finally {
    await browser.close();
  }
}

checkRelease().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

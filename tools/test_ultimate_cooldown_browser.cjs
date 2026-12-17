const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const source = fs.readFileSync(process.env.QA_BUNDLE || 'game.js', 'utf8');
const read = (file, pattern) => fs.readFileSync(file, 'utf8').match(pattern)[1];
const fixtures =
  read('tools/test_home_console_browser.cjs', /const hook=`([\s\S]*?)`;/) +
  read('tools/test_run_control_layout.cjs', /const hook=base\+`([\s\S]*?)`;/) + `
window.__cooldownQA = {
  start(id) {
    __controlsQA.start(id, 1, 3);
    run.energy = .5;
    updateRunUI();
  },
  state: () => ({ energy:run.energy, type:run.elementalAbilityType, rolled:run.anomaly?.ultimate,
    active:run.infinity?.cast?.kind || run.ultimateIntro?.type || run.elementalAbilityActive,
    readyAt:run.ultimateReadyAt, pausedAt:run.pausedAt, depth:run.maxDepth }),
  pause: () => pauseRun(),
  resume() { resumeRun();cancelAnimationFrame(run.animationId); }
};`;
const body = source.replace('  init().catch(error => {', () => fixtures + '  init().catch(error => {');
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
  try {
    for (const [width, height] of [[390,844],[1280,900]]) {
      const touch=width===390;
      const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch});
      const errors=[];
      page.on('pageerror', e => errors.push(e.message));
      await page.route(process.env.QA_BUNDLE ? '**/game-runtime.js*' : '**/game.js*', r => r.fulfill({ contentType:'application/javascript',body }));
      await page.goto(process.env.QA_URL || 'http://127.0.0.1:8766/');
      await page.waitForFunction(() => window.__cooldownQA && document.documentElement.classList.contains('app-ready'));
      const ult=page.locator('#abilityBtn');
      const timer=page.locator('#abilityPercent');
      const state=()=>page.evaluate(()=>__cooldownQA.state());
      for (const id of ['fire','frost','electric','telekinesis','nano','infinity','anomaly']) {
        await page.evaluate(id=>__cooldownQA.start(id), id);
        const initial=await state();
        assert.equal(initial.type,id);
        assert.equal(initial.depth,0,id+' ready without any downward travel');
        assert(await ult.isEnabled(),id+' ready below 1 HP');
        if(touch)await ult.tap();else await page.keyboard.press('e');
        const cast=await state();
        assert(cast.active,id+' actually began casting');
        assert.equal(cast.energy,.5,id+' no HP used');
        assert(cast.readyAt>0);
        assert.match((await timer.textContent()).trim(),/^15 с$/);
        assert(await ult.isDisabled());
        await page.keyboard.press('e');
        assert.equal((await state()).readyAt,cast.readyAt,'No extra cast during the cooldown');
        if (id==='fire') {
          if(process.env.QA_OUT)await page.screenshot({path:process.env.QA_OUT+'/fire-cooldown-'+width+'.png'});
          await page.evaluate(()=>__cooldownQA.pause());
          const label=await timer.textContent();
          await page.waitForTimeout(1100);
          assert.equal(await timer.textContent(),label,'Time does not advance in pause');
          await page.evaluate(()=>__cooldownQA.resume());
          assert((await state()).readyAt>cast.readyAt+1000,'Cooldown deadline shifts by time paused');
        }
      }
      await page.evaluate(()=>{__controlsQA.start('cloning',1,3);});
      assert(await ult.isHidden(),'No new ultimate for Spores');
      assert(await page.locator('#fallAttackBtn').isVisible(),'Existing spore attack stays visible');
      assert.deepEqual(errors,[]);
      console.log('PASS',width,'7 equipped ultimates at 0.5 HP, first cast at zero depth, timer, pause, duplicate input, existing spores');
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});

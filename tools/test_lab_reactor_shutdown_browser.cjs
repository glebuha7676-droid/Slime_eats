const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs');
const out = process.env.QA_OUT;
const base = process.env.QA_URL || 'http://127.0.0.1:8787/';
const key = 'slime_feed_and_fall_save';
const owned = ['fire','frost','electric','nano','telekinesis','cloning'];
const art = '.lab-core-reactor img';
const pane = '#labSynthesisPane';
(async () => {
  if (out) fs.mkdirSync(out, { recursive:true });
  const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_PATH, args:['--no-sandbox'] });
  async function open(w,h,{reduced=false,last=true,url=base}={}) {
    const context = await browser.newContext({ viewport:{width:w,height:h}, isMobile:w<600, hasTouch:w<600, reducedMotion:reduced?'reduce':'no-preference' });
    await context.addInitScript(({key,owned,last}) => {
      const ids = last ? owned : ['fire'];
      if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({
        schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},world:1,
        unlockedMutations:ids,mutationLevels:Object.fromEntries(ids.map(id=>[id,1])),
        activeMutationPool:['fire'],researchUnits:90000,sound:false
      }));
      window.YaGames={init:async()=>({environment:{i18n:{lang:'ru'}},getStorage:async()=>localStorage,getPlayer:async()=>null, features:{LoadingAPI:{ready(){}},GameplayAPI:{start(){},stop(){}}}})};
    },{key,owned,last});
    const p = await context.newPage();
    const errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(url);
    await p.waitForFunction(()=>window.SlimeGameDebug&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
    await p.locator('.mutation-lab-button').click();
    await p.locator(pane).waitFor();
    await p.waitForFunction(()=>Number(getComputedStyle(document.querySelector("#panelOverlay .panel-modal")).opacity)>.98);
    return {p,context,errors};
  }
  async function capture(p,name) { if (out) await p.screenshot({path:out+'/'+name+'.png'}); }
  try {
    if (process.env.QA_BASELINE) {
      const {p,context} = await open(390,844,{last:false,url:process.env.QA_BASELINE});
      await capture(p,'baseline-390');
      await context.close();
    }
    const {p,context,errors} = await open(390,844);
    assert.equal(await p.locator('[data-unlock-mutation]').getAttribute('data-unlock-mutation'),'anomaly');
    await capture(p,'reactor-before');
    await p.locator('#labUnlockMutation').click();
    const timing = await p.evaluate(() => new Promise(resolve => {
      const target = document.querySelector('#labSynthesisPane');
      const phases = {};
      const observer = new MutationObserver(() => {
        if (target.dataset.synthesisRevealed && phases.reveal === undefined) phases.reveal=performance.now();
        const state = target.dataset.reactorState;
        if (state && phases[state] === undefined) phases[state]=performance.now();
        if (state==='spent') { observer.disconnect(); resolve(phases); }
      });
      observer.observe(target,{attributes:true});
    }).then(t=>t));
    assert(timing.charging < timing.reveal,JSON.stringify(timing));
    assert(Math.abs(timing.shutdown - timing.reveal) < 35,JSON.stringify(timing));
    assert(timing.spent - timing.reveal >= 500,JSON.stringify(timing));
    const scale=await p.locator(art).evaluate(e=>{
      const t=new DOMMatrix(getComputedStyle(e).transform);
      return [Math.hypot(t.a,t.b),Math.hypot(t.c,t.d)];
    });
    assert(scale.every(v=>Math.abs(v-1)<.001),JSON.stringify(scale));
    await p.locator('#labEquipSynthesized').waitFor();
    assert.equal(await p.locator(pane).getAttribute('data-reactor-state'),'spent');
    assert.equal(await p.locator('.lab-synthesis-status').textContent(),'Ядро иссякло');
    const getCore = () => p.locator(art).evaluate(e=>{
      const css=getComputedStyle(e), r=e.getBoundingClientRect(), m=e.closest('.lab-synthesis-machine').getBoundingClientRect();
      const t=new DOMMatrix(css.transform);
      return { rigid:Math.abs(Math.hypot(t.a,t.b)-1)<.001 && Math.abs(Math.hypot(t.c,t.d)-1)<.001, bottom:(r.bottom-m.y)/m.height, filter:css.filter, animation:css.animationName };
    });
    let core=await getCore();
    assert(core.bottom>.65&&core.bottom<.69,JSON.stringify(core));
    assert.match(core.filter,/grayscale\(1\)/);
    assert.equal(core.animation,'none');
    assert(core.rigid);
    await capture(p,'reactor-resting');
    const saved=await p.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));return s.data||s;},key);
    assert.equal(saved.unlockedMutations.filter(id=>id==='anomaly').length,1);
    await p.reload();
    await p.waitForFunction(()=>document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
    await p.locator('.mutation-lab-button').click();
    assert.equal(await p.locator(pane).getAttribute('data-synthesis-phase'),'exhausted');
    assert.equal(await p.locator(pane).getAttribute('data-reactor-state'),'spent');
    assert.deepEqual(errors,[]);
    await context.close();

    const compact=await open(320,568,{reduced:true});
    await compact.p.locator('#labUnlockMutation').click();
    await compact.p.locator('#labEquipSynthesized').waitFor({timeout:1800});
    assert.equal(await compact.p.locator(pane).getAttribute('data-reactor-state'),'spent');
    assert.deepEqual(compact.errors,[]);
    await compact.context.close();

    const normal=await open(1280,900,{last:false});
    const n=normal.p;
    assert.equal(Math.round((await n.locator('#labSynthesisTab').boundingBox()).height),48);
    const next=n.locator('.lab-synth-arrow:not(.is-prev)');
    assert(Math.round((await next.boundingBox()).height)>=50);
    await next.click();
    assert(await next.evaluate(e=>e.getAnimations().some(a=>a.id==='slime-button-spring')));
    await n.locator('#labMutationsTab').click();
    assert(await n.locator('#labMutationsTab').evaluate(e=>e.getAnimations().some(a=>a.id==='slime-button-spring')));
    await n.locator('#labSynthesisTab').click();
    await n.locator('#labUnlockMutation').click();
    await n.locator('#labEquipSynthesized').waitFor();
    assert.equal(await n.locator(pane).getAttribute('data-reactor-state'),null);
    assert.equal(await n.locator(art).evaluate(e=>getComputedStyle(e).animationName),'lab-anomaly-float');
    assert.deepEqual(normal.errors,[]);
    console.log(JSON.stringify({finalMobile:'charge, flash, land, spent, reload',compact:'reduced-motion',desktop:'rebound, ordinary purchase keeps reactor active',core}));
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require('playwright');
const address = process.env.QA_URL || 'http://127.0.0.1:8827/';
const output = process.env.QA_OUT || 'outputs/ref-body';
const source = fs.readFileSync(process.env.QA_BUNDLE || 'game.js', 'utf8');

const inspector = `
window.__infinityRigProof = {
  state: () => ({stage:menuCategoryLevels().infinity,feed:session?.foods?.length,screen:document.body.dataset.screen,
    settled:!menuMutationReveal&&els.slime.dataset.restForm==='elemental'&&menuCategoryVisual.infinity===menuCategoryLevels().infinity,
    runStage:run?.infinity?.stage, landed: run && performance.now() > (run.launchEntryUntil || 0) + 360}),
  layers: async () => {
    const {drawSlimeAvatar,preloadAppearance,whenReady}=window.SlimeAvatarRenderer;
    await whenReady();
    await preloadAppearance({bodyVariant:'infinity',infinityAura:true});
    const canvas=()=>Object.assign(document.createElement('canvas'),{width:260,height:260});
    const make=extras=>{
      const c=canvas(),ctx=c.getContext('2d',{willReadFrequently:true});
      drawSlimeAvatar(ctx,{x:130,y:125,radius:100,appearance:'cute-v2',skin:'classic',hideFace:true,...extras});
      return ctx.getImageData(0,0,260,260).data;
    };
    const a=make({bodyVariant:'infinity'}),b=make({bodyVariant:'infinity',infinityStage:2});
    const stageI=make({bodyVariant:'infinity',infinityStage:1});
    let bodyMismatches=0, stageMismatches=0;
    for(let i=0;i<a.length;i++){bodyMismatches+=a[i]!==b[i];stageMismatches+=stageI[i]!==b[i];}
    const aura=make({bodyVariant:'infinity',infinityStage:3,reducedMotion:true});
    let source=0, silhouetteMismatches=0, alphaMismatches=0, outer=0, inside=0;
    for(let i=3;i<a.length;i+=4){
      source+=a[i]>127;
      silhouetteMismatches+=(a[i]>127)!==(b[i]>127);
      alphaMismatches+=a[i]!==b[i];
      if(b[i]===0&&aura[i]>16) outer++;
      if(b[i]===255&&(b[i-1]!==aura[i-1]||b[i-2]!==aura[i-2]||b[i-3]!==aura[i-3]))inside++;
    }
    return {source,silhouetteMismatches,alphaMismatches,outer,inside,bodyMismatches,stageMismatches};
  }
};`;
const body=source.replace('  init().catch(error => {',()=>inspector+'  init().catch(error => {');

(async()=>{
  fs.mkdirSync(output,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox']});
  try {
    for(const [w,h,reduced] of [[390,844,false],[320,568,true]].filter(([w])=>!process.env.QA_WIDTH||w===+process.env.QA_WIDTH)){
      for(const stage of [1,2,3]) {
        const c=await browser.newContext({viewport:{width:w,height:h},isMobile:w<400,hasTouch:true,
          reducedMotion:reduced?'reduce':'no-preference',serviceWorkers:'block'});
        await c.addInitScript(s=>{
          const key='slime_feed_and_fall_save';
          if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},
            world:1,unlockedMutations:['fire'],mutationLevels:{fire:1,infinity:s},activeMutationPool:['fire'],researchUnits:300,sound:false,
            rewards:{version:2,dailyClaimed:7,infinityUnlocked:true,infinityEquipped:true}}));
        },stage);
        const p=await c.newPage(),errors=[];
        p.on('pageerror',err=>errors.push(err.message));
        await p.route(process.env.QA_BUNDLE?/\/game-runtime\.js(?:\?|$)/:/\/game\.js(?:\?|$)/,r=>r.fulfill({contentType:'application/javascript',body}));
        await p.goto(address,{waitUntil:'domcontentloaded'});
        await p.waitForFunction(()=>window.__infinityRigProof&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
        if(stage===2&& w===390) {
          const layers=await p.evaluate(()=>__infinityRigProof.layers());
          assert(layers.source>17000&&layers.silhouetteMismatches/layers.source<.0015,JSON.stringify(layers));
          assert(layers.bodyMismatches===0&&layers.stageMismatches===0&&layers.outer>650&&layers.inside===0,JSON.stringify(layers));
          console.log('Geometry and isolated aura:',layers);
        }
        const food = p.locator('#foodChoices .conveyor-food-pick');
        await food.waitFor({state:'visible'});
        if (w===320) await food.tap();
        else { await food.focus(); await p.keyboard.press('Enter'); }
        await p.waitForFunction(stage=>{
          const s=__infinityRigProof.state();
          return s.feed>0&&s.stage===stage&&s.settled&&!document.getElementById('worldStartBtn').disabled;
        },stage,{timeout:22000}).catch(async e=>{
          console.error('Phase state at time-out',await p.evaluate(()=>({...__infinityRigProof.state(),
            focused:document.activeElement?.outerHTML.slice(0,200), willStart:!document.getElementById('worldStartBtn').disabled})));
          throw e;
        });
        await p.screenshot({path:output+'/home-'+w+'-stage-'+stage+'.png'});
        await p.locator('#worldStartBtn').tap();
        await p.waitForFunction(stage=>document.body.dataset.screen==='drop'&&__infinityRigProof.state().runStage===stage&&__infinityRigProof.state().landed,stage);
        const q=p.locator('#fallControls');
        await q.waitFor();
        await p.screenshot({path:output+'/run-'+w+'-stage-'+stage+'.png'});
        assert.deepEqual(errors,[]);
        console.log(w,reduced?'reduced':'animated','fed and started phase',stage);
        await c.close();
      }
    }
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});

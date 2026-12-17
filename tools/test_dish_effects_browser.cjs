/* Native home, drag, laboratory and descent with the actual game UI. */
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const packed=process.env.QA_PACKED==='1',entry=packed?'game-runtime.js':'game.js';
const source=fs.readFileSync(packed?'dist/yandex/'+entry:entry,'utf8');
const prep=fs.readFileSync('tools/test_home_console_browser.cjs','utf8').match(/const hook=\x60([\s\S]*?)\x60;/)[1];
const hook=prep+`window.__dishQA={
 setup(power='fire'){__consoleQA.home(power,3);closePanel();},
 foods(){return FOODS.filter(f=>f.stage<=3&&['fire','ice','electric','nano','telekinesis','cloning','anomaly','infinity'].includes(foodRecipeFamily(f))).map(f=>[f.id,foodRecipeFamily(f),f.stage]);},
 show(id){__consoleQA.showFood(id);},
 unlockInfinity(){save.rewards.infinityUnlocked=true;save.mutationLevels.infinity=3;},
 menu(){showScreen('home');}
};`;
const out=process.env.QA_OUT||'outputs/food-effect-port';
const url=process.env.QA_URL||'http://127.0.0.1:8766/';
const cook=()=>{const r=window.SlimeDishEffects.status(),c=[...document.querySelectorAll('.dish-vfx-anchor:not([hidden])>.dish-vfx-paint')];
 return {...r,surfaces:c.length,ink:c.map(el=>{const b=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
 let n=0;for(let i=3;i<b.length;i+=4)if(b[i]>7)n++;return n;})};};
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN||'.tmp-browser/chrome-headless-shell-linux64/chrome-headless-shell',args:['--no-sandbox']});
 try{
 for(const [width,height,reduced] of (process.env.QA_SHORT?[[390,844,false]]:[[1100,880,false],[390,844,false],[320,590,true]])){
  const page=await b.newPage({viewport:{width,height},reducedMotion:reduced?'reduce':'no-preference',serviceWorkers:'block'});
  const errors=[],bad=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('response',p=>{if(p.status()>=400&&p.url().includes('/assets/'))bad.push(p.url());});
  await page.route('**/'+entry+'*',r=>r.fulfill({contentType:'text/javascript',body:source.replace('  init().catch(error => {',()=>hook+'  init().catch(error => {')}));
  await page.goto(url);
  await page.waitForFunction(()=>window.__dishQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
  await page.evaluate(()=>__dishQA.setup());
  const ids=await page.evaluate(()=>__dishQA.foods());assert.equal(ids.length,24);
  const scan=await page.evaluate(()=>{
    const recipe=SlimeDishArt.recipes.nano,ctx=document.createElement('canvas').getContext('2d');
    function sample(t){
      const xy=[];
      ctx.drawImage=function(image){
        if(!image.src?.includes('/techno/effects/drone.webp'))return;
        const {e,f}=this.getTransform();xy.push([e,f]);
      };
      recipe(ctx,2,{w:228,h:192},t,0,true);
      return xy;
    }
    const wraps=[(2-.43)/.36,2/.36];
    const pairs=wraps.map(t=>[sample(t-1/120),sample(t+1/120)]);
    return {count:pairs[0][0].length,gap:Math.max(...pairs.flatMap(([l,r])=>l.map(([x,y],i)=>Math.hypot(x-r[i][0],y-r[i][1]))))};
  });
  assert(scan.count===2&&scan.gap<.5,JSON.stringify(scan));

  for(const [id,family,stage] of ids){
   await page.evaluate(id=>__dishQA.show(id),id);
   await page.waitForFunction(id=>document.querySelector('#foodChoices [data-dish-id="'+id+'"]')&&[...document.querySelectorAll('#foodChoices .dish-vfx-anchor:not([hidden]) canvas')].some(c=>c.width!==300&&c.width>1&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>8)),id,{timeout:5000});
   const q=await page.evaluate(cook);
   assert(q.ink.some(v=>v>20),JSON.stringify({id,q}));
   const fit=await page.evaluate(([id,fam])=>{
     const root=document.querySelector('#foodChoices'),im=root.querySelector('img.food-model');
     const [w,h,l,t,r,b]=SlimeFoodGroundBounds[id];
     const tray=root.getBoundingClientRect(),box=im.getBoundingClientRect();
     const bottom=box.top+box.height*b/h;
     const visibleW=box.width*(r-l)/w,visibleH=box.height*(b-t)/h;
     const expected=SlimeDishPlacement.scale(id);
     const fitRatio=Math.max(visibleW/tray.width,visibleH/tray.height);
     return {id,fam,expected,fitRatio,fxLeft:box.left+box.width*(l+r)/2/w-tray.left-tray.width/2,bottom:bottom-tray.bottom,visibleW,visibleH};
   },[id,family]);
   assert(Math.abs(fit.fitRatio-fit.expected)<.03,JSON.stringify(fit));
   assert(Math.abs(fit.fxLeft)<1.5&&Math.abs(fit.bottom)<1.5,JSON.stringify(fit));
   if(['nano','cloning','telekinesis'].includes(family))assert.equal(fit.expected,1);
   // Only the largest portions retain a modest reduction.
   const serving={bigBurger:.96,mochi:.92,lavaDessert:.96,
     infinityDaifuku:.97,infinityDaifukuDuo:.95,infinityDaifukuTrio:.94,
     anomalyCore1:.89,anomalyCore2:.89,anomalyCore3:.89};
   assert.equal(fit.expected, serving[id]||1, JSON.stringify(fit));

   assert(q.active<2&&q.surfaces===2,JSON.stringify({id,q}));
   if(width!==320&&stage===3)await page.screenshot({path:out+'/'+width+'-'+family+'.png'});
  }
  let q=await page.evaluate(cook);assert(q.cache<=10);
  if(reduced){
    await page.waitForTimeout(140);q=await page.evaluate(cook);
    assert(!q.pending&&q.active===0);const n=q.painted;
    await page.waitForTimeout(280);assert.equal((await page.evaluate(cook)).painted,n);
  }
  await page.evaluate(()=>__dishQA.setup('fire'));
  await page.waitForFunction(()=>document.querySelector('#foodChoices [data-dish-vfx=fire]'));
  const offer=page.locator('#foodChoices .conveyor-food-pick');
  const box=await offer.boundingBox();
  await page.mouse.move(box.x+box.width*.5,box.y+box.height*.52);
  await page.mouse.down();await page.mouse.move(box.x+box.width*.5+22,box.y+box.height*.52-23,{steps:5});
  await page.waitForFunction(()=>document.querySelector('.food-drag-ghost .dish-vfx-anchor:not([hidden])'),null,{timeout:3500});
  assert.equal(await page.locator('#foodChoices .dish-vfx-anchor:not([hidden])').count(),0);
  await page.mouse.move(2,2,{steps:4});await page.mouse.up();
  await page.waitForFunction(()=>!document.querySelector('.food-drag-ghost')&&document.querySelector('#foodChoices .dish-vfx-anchor:not([hidden])'));
  await page.evaluate(()=>__dishQA.unlockInfinity());
  await page.locator('.mutation-lab-button').click();
  await page.locator('#panelOverlay:not(.hidden)').waitFor();
  await page.waitForFunction(()=>!document.querySelector('#foodChoices .dish-vfx-anchor:not([hidden])'),null,{timeout:5000});
  await page.locator('#labMutationsTab').click();
  await page.locator('[data-lab-chooser]').first().click();
  await page.locator('#labMutationPicker[open] [data-lab-mutation="infinity"]').click();
  await page.waitForFunction(()=>document.querySelector('#labMutationsPane[data-mutation-id="infinity"] .lab-tray:not(.is-locked) .lab-tray-food .dish-vfx-anchor:not([hidden])'),null,{timeout:5000});
  const labDish = await page.evaluate(() => {
    const tray = document.querySelector('#labMutationsPane > .lab-tray');
    const dish = tray.querySelector('.lab-tray-food-art');
    const dishHost = dish.closest('.lab-tray-food');
    const [w,h,l,t,r,b] = SlimeFoodGroundBounds[dishHost.dataset.foodId];
    const pane = tray.getBoundingClientRect(), art = dish.getBoundingClientRect();
    const rows = tray.parentElement.querySelector('.lab-development-list').getBoundingClientRect();
    return {
      name: tray.getAttribute('aria-label'),
      visibleText: tray.textContent.trim(),
      height: art.height * (b-t) / h,
      top: art.top + art.height * t/h - pane.top,
      footDelta: art.top + art.height * b/h - dishHost.getBoundingClientRect().bottom,
      clearance: pane.top - rows.bottom,
      centerDelta: art.left + art.width * (r+l)/2/w - (pane.left + pane.width/2)
    };
  });
  assert(labDish.name?.includes('дайфуку') && labDish.visibleText === '',JSON.stringify(labDish));
  assert(labDish.height >= (width===320 ? 48 : 88) && labDish.top > 5 &&
    Math.abs(labDish.footDelta) < 2 && labDish.clearance >= 3 &&
    Math.abs(labDish.centerDelta) < 2, JSON.stringify(labDish));
  await page.screenshot({path:out+'/'+width+'-laboratory-infinity.png'});
  await page.locator('#closePanelBtn').click();
  await page.waitForFunction(()=>document.querySelector('#foodChoices .dish-vfx-anchor:not([hidden])'));
  await page.waitForFunction(()=>!document.getElementById('worldStartBtn').disabled,null,{timeout:15000});
  await page.locator('#worldStartBtn').click();
  await page.waitForFunction(()=>document.body.dataset.screen==='drop',null,{timeout:14000});
  const stopped=await page.evaluate(cook);assert.equal(stopped.active,0);assert(!stopped.pending);
  await page.waitForTimeout(350);assert.equal((await page.evaluate(cook)).painted,stopped.painted);
  assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
  console.log(width,'24 game dishes, drag, lab overlay, real launch, zero loop underground');
  await page.close();
 }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exit(1);});

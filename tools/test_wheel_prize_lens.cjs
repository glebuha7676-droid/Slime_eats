const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const R=require('../js/config/daily-rewards.js');
const key='slime_feed_and_fall_save',base=process.env.QA_URL||'http://127.0.0.1:8786/';
const out=process.env.QA_OUT||'outputs/wheel-prize-lens';
fs.mkdirSync(out,{recursive:true});
const cases=[
 {w:390,h:844,index:0,tier:'common',parts:['bubble']},
 {w:390,h:844,index:5,tier:'rare',parts:['lens']},
 {w:390,h:844,index:6,tier:'epic',parts:['iris','orbit','star']},
 {w:390,h:844,index:7,tier:'legendary',parts:['charge','suncrest','star']},
 {w:390,h:844,index:8,tier:'prismatic',parts:['spectral-ring','spectrum-fan','mote']},
 {w:320,h:568,index:8,tier:'prismatic',parts:['spectral-ring','spectrum-fan','mote']},
 {w:320,h:568,index:6,tier:'epic',reduced:true},
 {w:1280,h:900,index:8,tier:'prismatic',reduced:true},
 {w:390,h:844,index:9,tier:'epic',health:true,reduced:true},
 {w:390,h:844,index:8,tier:'prismatic',hide:true},
 {w:844,h:390,index:8,tier:'prismatic',reduced:true}
];
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 try{
 for(const {w,h,index,tier,reduced,parts,health,hide} of cases.filter(c=>(!process.env.PROD||!(c.health||c.hide))&&(!process.env.TIER||c.tier===process.env.TIER))){
  const suffix=[tier,w,reduced?'reduce':'normal',health?'health':'shards',hide?'hide':'view'].join('-');
  const c=await b.newContext({viewport:{width:w,height:h},isMobile:w<600,hasTouch:true,reducedMotion:reduced?'reduce':'no-preference',
    ...(process.env.RECORD&&w===390&&!reduced&&!hide?{recordVideo:{dir:out,size:{width:w,height:h}}}:{})});
  if(health)await c.route(/\/js\/config\/daily-rewards.js\?/,async route=>{
    const f=await route.fetch();
    const body=(await f.text()).replace("{id:'shards-100',type:'shards',amount:100,tier:'prismatic'}",
      "{id:'shards-100',type:'shards',amount:100,tier:'prismatic'},\n{id:'health-20',type:'health',amount:20,tier:'epic'}");
    await route.fulfill({response:f,body});
  });
  const p=await c.newPage();p.setDefaultTimeout(7500);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await c.addInitScript(({key,index,size})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},world:1,unlockedMutations:['fire'],mutationLevels:{fire:1},activeMutationPool:['fire'],researchUnits:850,sound:false,rewards:{version:2,dailyClaimed:0,dailyReadyAt:0}}));
    window.YaGames={init:async()=>({environment:{i18n:{lang:'ru'}},getStorage:async()=>localStorage,getPlayer:async()=>null, features:{LoadingAPI:{ready(){}},GameplayAPI:{start(){},stop(){}}}})};
    // Fix only the RNG used during this actual click. The live spin and payout paths are untouched.
    document.addEventListener('click',e=>{
      if(!e.target.closest?.('#wheelSpinBtn'))return;
      const real=Math.random;Math.random=()=> (index+.5)/size;
      setTimeout(()=>Math.random=real,0);
    },true);
  },{key,index,size:health?10:R.WHEEL_PRIZES.length});
  await p.goto(base,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
  const get=(s)=>p.locator(s);
  const read=()=>p.evaluate(key=>{const x=JSON.parse(localStorage.getItem(key));const s=x.data||x;return {r:s.researchUnits,health:s.pendingHealthBoost,p:s.rewards.lastPrize,pending:s.pendingWheel,ready:s.rewards.wheelReadyAt};},key);
  await get('.header-rewards-btn').tap();await get('#rewardWheelTab').tap();
  const button=get('#wheelSpinBtn');
  await p.waitForTimeout(740);
  assert(await button.isVisible()&&await button.isEnabled());
  const modalRect=()=>get('.rewards-modal').evaluate(el=>({h:el.clientHeight,w:el.clientWidth,top:el.getBoundingClientRect().top}));
  const wheelModal=await modalRect();
  await get('#rewardDailyTab').tap();
  assert.deepEqual(await modalRect(),wheelModal,'Both tabs use the same cabinet');
  await get('#rewardWheelTab').tap();
  const diameter=await get('.gift-wheel-stage').evaluate(el=>el.clientWidth);
  assert(diameter>=(w===390?282:w===320?195:w===844?130:270),'Dial fills available space: '+diameter);
  await p.screenshot({path:out+'/ready-'+suffix+'.png'});
  const overlaps=await get('.gift-wheel-stage').evaluate(stage=>{
    const boxes=[...stage.querySelectorAll('.wheel-token,.wheel-sector-gem')].map(e=>e.getBoundingClientRect());
    return boxes.flatMap((a,i)=>boxes.map((b,j)=>[a,b,j]).slice(i+1).filter(([a,b])=>Math.min(a.right,b.right)>Math.max(a.left,b.left)+1&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1).map(([a,b,j])=>[i,j,Math.min(a.right,b.right)-Math.max(a.left,b.left),Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)]));
  });
  assert.deepEqual(overlaps,[],'Prize badges and rarity gems do not overlap');
  assert(await button.evaluate(e=>{
    const b=e.getBoundingClientRect(),m=e.closest('.rewards-modal').getBoundingClientRect();
    return b.bottom<=m.bottom&&b.top>=m.top;
  }),'Spin is above the fold');
  assert.equal(await get('.wheel-token').count(),health?10:R.WHEEL_PRIZES.length);
  assert.deepEqual((await get('.wheel-token').evaluateAll(nodes=>[...new Set(nodes.map(el=>el.dataset.tier))])),['common','rare','epic','legendary','prismatic']);
  assert.equal(await get('.wheel-yoke,.wheel-cradle,.wheel-machine-lights').count(),0);
  assert(await get('.wheel-socket').isVisible());
  assert.equal(await get('.wheel-inlay').count(),6);
  assert.equal(await get('.wheel-bolt').count(),0);
  assert(await get('.wheel-inlay').first().evaluate(el=>getComputedStyle(el,'::after').backgroundImage!=='none'));
  assert(await get('.wheel-display').evaluate(el=>getComputedStyle(el).borderTopWidth==='0px'&&getComputedStyle(el,'::before').content==='none'));

  const centered=await get('.gift-wheel-stage').evaluate(el=>{
    const mid=r=>r.left+r.width/2,wheel=el.getBoundingClientRect();
    const frame=el.querySelector('.gift-wheel-frame').getBoundingClientRect();
    const yoke=el.querySelector('.wheel-socket').getBoundingClientRect();
    const title=el.closest('.wheel-display').querySelector('h3').getBoundingClientRect();
    const pointer=el.querySelector('.gift-wheel-pointer').getBoundingClientRect();
    return [frame,yoke,pointer,...(title.width?[title]:[])].every(b=>Math.abs(mid(wheel)-mid(b))<=.75);
  });
  assert(centered,'Title, pointer, axle and disc share one centerline');
  assert.doesNotMatch(await get('#rewardWheelPane').textContent(),/Что может выпасть/);
  const before=await read();
  const dialRect=()=>get('.gift-wheel-stage').boundingBox();
  const dialBefore=await dialRect();
  await button.tap();
  if(!reduced){
    await get('.gift-wheel-stage.is-spinning').waitFor();
    assert(await button.isDisabled());
    const dialDuring=await dialRect();
    assert(Math.abs(dialBefore.y-dialDuring.y)<1.25&&Math.abs(dialBefore.width-dialDuring.width)<1.25,'Dial does not shift when the timer appears');
    const tracking=await p.evaluate(()=>new Promise(resolve=>{
      const observed=new Set(),mismatches=[];
      const sample=()=>{
        const rotor=document.querySelector('.gift-wheel-rotor');
        if(!rotor)return resolve({count:0,mismatches:['no rotor']});
        const pointer=document.querySelector('.gift-wheel-stage');
        const step=Number(rotor.style.getPropertyValue('--wheel-angle').slice(0,-3));
        const active=rotor.querySelectorAll('.is-tracked');
        const expected=window.SlimeDailyRewards.indexAtAngle(step);
        if(active.length===1){
          const token=active[0];observed.add(token.dataset.sector);
          if(+token.dataset.sector!==expected||token.dataset.tier!==pointer.dataset.pointerTier)mismatches.push(expected);
        }
        if(observed.size>=5||!pointer.classList.contains('is-spinning'))return resolve({count:observed.size,mismatches});
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    }));
    assert(tracking.count>=5&&!tracking.mismatches.length,JSON.stringify(tracking));
    await p.waitForTimeout(350);
    assert.equal((await read()).r,before.r);
    assert.equal(await get('.wheel-reveal [class^=wheel-scene]').count(),0);
  }
  if(hide)await get('#closePanelBtn').tap();
  await p.waitForFunction(key=>{const x=JSON.parse(localStorage.getItem(key));return !!(x.data||x).rewards.lastPrize},key);
  const win=await read(),amount=health?20:R.WHEEL_PRIZES[index].amount;
  assert.equal(win.p.prize.tier,tier);assert.equal(win.p.prize.amount,amount);
  assert.equal(win.p.prize.type,health?'health':'shards');
  assert.equal(win.r-before.r,health?0:amount);
  assert.equal(win.health-before.health,health?20:0);
  assert.equal(win.pending,null);assert(win.ready>0);
  if(!hide){
    assert.equal(await get('#rewardWheelDisc').getAttribute('data-highlight'),String(index));
    assert.equal(await get('.wheel-token.is-winner').count(),1);
    const alignment=await get('.wheel-token.is-winner').evaluate(el=>{
      const rotor=el.closest('.gift-wheel-rotor'), stage=el.closest('.gift-wheel-stage');
      const m=new DOMMatrix(getComputedStyle(rotor).transform).multiply(new DOMMatrix(getComputedStyle(el).transform));
      const b=el.getBoundingClientRect(),r=stage.getBoundingClientRect();
      return {upright:Math.abs(m.b)<.00001&&m.a>.999, offset:Math.abs(b.x+b.width/2-r.x-r.width/2), width:r.width, above:b.y+b.height/2<r.y+r.height*.30};
    });
    assert(alignment.upright&&alignment.above&&alignment.offset<1,JSON.stringify(alignment));
    assert.match(await get('#wheelPrizeCopy').textContent(),{common:/Обычная/,rare:/Редкая/,epic:/Эпическая/,legendary:/Легендарная/,prismatic:/Призматическая/}[tier]);
    const gem=await get('.wheel-tier-stamp').getAttribute('src');
    assert(gem.includes(`mote-${tier}.webp`));
    assert(await get('.wheel-tier-stamp').evaluate(el=>el.complete&&el.naturalWidth>0));
    if(health)assert.match(await get('#wheelPrize img:first-child').getAttribute('src'),/heart-jelly/);
    if(!reduced){
      assert.equal(await get('.wheel-reveal').getAttribute('data-scene'),tier);
      for(const part of parts)assert(await get('.wheel-scene-'+part).count()>0,part);
      assert.equal(await get('.rewards-balance b').textContent(),'850');
      await p.waitForTimeout({common:250,rare:360,epic:480,legendary:620,prismatic:770}[tier]);
      const tint=await get('.wheel-disc-wash').evaluate(el=>+getComputedStyle(el).opacity);
      assert(tint>.5,`The full disc takes the prize color: ${tint}`);
      const lens=await get('.wheel-scene-medal').evaluate(el=>{
        const mid=r=>[r.x+r.width/2,r.y+r.height/2],box=e=>e.getBoundingClientRect();
        const b=box(el),picture=box(el.querySelector('img')),center=mid(b),source=mid(box(el.closest('.gift-wheel-stage').querySelector('.gift-wheel-hub')));
        return {round:Math.abs(b.width-b.height),center:Math.hypot(center[0]-source[0],center[1]-source[1]),sprite:Math.hypot(...mid(picture).map((v,i)=>v-center[i]))};
      });
      assert(lens.round<1&&lens.center<1&&lens.sprite<1,JSON.stringify(lens));
      await p.screenshot({path:out+'/reveal-'+suffix+'.png'});
      await p.waitForFunction(v=>document.querySelector('.rewards-balance b').textContent===String(v),win.r);
      await p.waitForFunction(()=>!document.querySelector('.wheel-reveal').hasChildNodes());
      await p.waitForTimeout(400);
    } else assert.equal(await get('.wheel-scene-medal,.reward-fly').count(),0);
    await get('#closePanelBtn').tap();
  }
  await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
  assert.deepEqual(await read(),win);
  assert.deepEqual(errors,[]);
  console.log('PASS',suffix,amount);
  const video=p.video();await c.close();if(video)console.log('VIDEO',suffix,await video.path());
 }
 } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

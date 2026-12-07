/* Chromium check for claiming one collectible and reserving the next capsule in one action. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {chromium}=require('playwright');

const key='slime_feed_and_fall_save';
const url=process.env.WARDROBE_URL||'http://127.0.0.1:8766/';
const out=process.env.WARDROBE_QA_OUT;
const catalogContext=vm.createContext({window:{}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/config/wardrobe.js'),'utf8'),catalogContext);
const model=catalogContext.window.SlimeWardrobe;
const ids=Array.from(model.catalogs.accessories.filter(x=>!x.comingSoon),x=>x.id);
const cost=model.costs.accessories,old='round',next='moustache';
const base={schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},unlockedMutations:['fire'],
  mutationLevels:{fire:2},activeMutationPool:['fire'],sound:false};
const state=p=>p.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));return s.data||s;},key);

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  const errors=[];
  if(out)fs.mkdirSync(out,{recursive:true});
  async function setup({w=390,h=844,reduce=true,balance=cost*2,final=false}={}){
    const c=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,reducedMotion:reduce?'reduce':'no-preference'});
    await c.addInitScript(({key,seed})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(seed));},{
      key,seed:{...base,researchUnits:balance,wardrobe:{accessories:ids.filter(x=>x!==old&&(final||x!==next)),
        pendingAccessory:old,pendingAccessoryTaps:model.accessoryTaps,accessory:'none'}}
    });
    const page=await c.newPage();page.on('pageerror',err=>errors.push(err.message));
    await page.goto(url);
    await open(page);
    return page;
  }
  async function open(p){
    await p.locator('#wardrobeBtn').click();
    await p.locator('.wardrobe').waitFor();
    await p.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.wardrobe-modal')).opacity)===1);
  }
  async function phase(p,phase){await p.locator(`.wardrobe-appliance[data-phase=${phase}]`).waitFor();}
  async function assertBothFit(p){
    const claim=p.locator('#wardrobeClaim'),repeat=p.locator('#wardrobeAgain');
    assert(await claim.isVisible()&&await repeat.isVisible());
    assert.match(await repeat.getAttribute('aria-label'),new RegExp(`Ещё · ${cost} осколков`));
    const fit=await p.locator('.wardrobe-result-actions').evaluate(row=>{
      const a=row.firstElementChild,b=row.lastElementChild;
      const frame=row.closest('.wardrobe-synthesis-panel').getBoundingClientRect();
      const p=a.getBoundingClientRect(),q=b.getBoundingClientRect();
      return {within:p.left>=frame.left-1&&q.right<=frame.right+1&&q.bottom<=frame.bottom+1,
        sameLine:Math.abs(p.y-q.y)<1&&q.left>p.right,labels:a.scrollWidth<=a.clientWidth+1&&b.scrollWidth<=b.clientWidth+1,
        targets:p.height>=39&&q.height>=39};
    });
    assert(Object.values(fit).every(Boolean),JSON.stringify(fit));
  }
  const assertReserved=async(p,balance)=>{
    const s=await state(p),w=s.wardrobe;
    assert.equal(s.researchUnits,balance);
    assert.equal(w.accessories.filter(x=>x===old).length,1);
    assert.equal(w.pendingAccessory,next);assert.equal(w.pendingAccessoryTaps,0);
    assert.equal(w.lastPrize?.id,old);
    assert(!w.accessories.includes(next));
    assert.equal(await p.locator('#wardrobeSynthesisTab').getAttribute('aria-selected'),'true');
  };
  const capture=(p,name)=>out?p.screenshot({path:path.join(out,name+'.png')}):null;
  try{
    {
      const p=await setup({reduce:false});
      await phase(p,'reveal');await assertBothFit(p);await capture(p,'result-390');
      await p.locator('#wardrobeAgain').tap();
      // Real tap is followed by duplicate synthetic click events to test serialization.
      await p.locator('#wardrobeAgain').evaluate(b=>{for(let i=0;i<4;i++)b.click();});
      await assertReserved(p,cost);
      assert.equal(await p.locator('#wardrobeAccessoriesTab .wardrobe-collection-dock.has-prize').count(),0);
      const sprite=p.locator('.wardrobe-transfer[data-destination="collection-tab"]');await sprite.waitFor();
      assert(!await p.locator('.wardrobe-prize img').isVisible(),'Do not leave a duplicate behind on the platform');
      const metrics=await sprite.evaluate(el=>{
        const a=el.getAnimations()[0],duration=a.effect.getTiming().duration;
        a.pause();a.currentTime=duration-1;
        const card=el.getBoundingClientRect(),dock=document.querySelector('.wardrobe-collection-dock').getBoundingClientRect();
        const dist=Math.hypot(card.x+card.width*.5-dock.x-dock.width*.5,card.y+card.height*.5-dock.y-dock.height*.5);
        a.currentTime=duration*.46;
        return {dist,duration};
      });
      assert(metrics.dist<1.6&&metrics.duration>=640,JSON.stringify(metrics));
      await capture(p,'flight-390');
      await sprite.evaluate(el=>el.getAnimations()[0].play());
      await phase(p,'tapping');await assertReserved(p,cost);
      assert(await p.locator('#wardrobeTapCase').isVisible());
      assert.equal(await p.locator('.wardrobe-tap-count .is-lit').count(),0);
      assert.equal(await p.locator('.wardrobe-collection-dock.has-prize').count(),1);
      const sealed=await p.locator('.wardrobe-capsule-top').evaluate(el=>({visibility:getComputedStyle(el).visibility,
        opacity:getComputedStyle(el).opacity,transform:getComputedStyle(el).transform}));
      assert.equal(sealed.visibility,'visible');assert.equal(sealed.opacity,'1');
      assert(!await p.locator('.wardrobe-prize').isVisible());
      await capture(p,'ready-390');
      await p.getByRole('tab',{name:'Аксессуары',exact:true}).tap();
      assert.match(await p.locator('[data-item="round"]').getAttribute('aria-label'),/новое/i);
      await p.getByRole('tab',{name:'Капсулы',exact:true}).tap();await phase(p,'tapping');
      await p.locator('#wardrobeTapCase').tap();
      assert.equal((await state(p)).wardrobe.pendingAccessoryTaps,1);
      await p.context().close();
    }
    {
      const p=await setup({w:320,h:568,balance:cost});
      await phase(p,'reveal');await assertBothFit(p);await capture(p,'result-320');
      await p.locator('#wardrobeAgain').tap();await phase(p,'tapping');
      await assertReserved(p,0);
      assert.equal(await p.locator('.wardrobe-transfer').count(),0,'Reduced motion skips the flight, not the transaction');
      await p.context().close();
    }
    {
      const p=await setup({w:320,h:568,reduce:false});
      await phase(p,'reveal');await p.locator('#wardrobeAgain').tap();
      await p.locator('.wardrobe-transfer[data-destination="collection-tab"]').waitFor();
      await p.locator('#closePanelBtn').click();
      await p.reload();await open(p);await phase(p,'tapping');await assertReserved(p,cost);
      assert.equal(await p.locator('.wardrobe-transfer').count(),0);
      await p.context().close();
    }
    for(const [balance,final,why] of [[cost-1,false,/Не хватает осколков/],[cost*4,true,/Все аксессуары открыты/]]){
      const p=await setup({w:320,h:568,balance,final});
      await phase(p,'reveal');await assertBothFit(p);
      const repeat=p.locator('#wardrobeAgain');assert(await repeat.isDisabled());assert.match(await repeat.getAttribute('aria-label'),why);
      await repeat.dispatchEvent('click');
      assert.equal((await state(p)).wardrobe.pendingAccessory,old);
      await p.locator('#wardrobeClaim').click();await p.locator('#wardrobeCollection').waitFor();
      const s=await state(p);
      assert.equal(s.researchUnits,balance);assert.equal(s.wardrobe.pendingAccessory,undefined);
      assert.equal(s.wardrobe.lastPrize?.id,old);
      await p.context().close();
    }
    assert.deepEqual(errors,[]);
    console.log('Wardrobe repeat: 320/390 layouts, real tab transfer, one atomic payment, closed next case, reload, normal collection and reduced motion passed.');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});

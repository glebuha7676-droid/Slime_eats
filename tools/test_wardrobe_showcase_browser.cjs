/* Run against a local source or release server. Requires Playwright (and optionally CHROMIUM_PATH). */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const {runInNewContext}=require('node:vm');
const {join}=require('node:path');
const runtime={window:{}};
runInNewContext(fs.readFileSync(join(__dirname,'../js/config/wardrobe.js'),'utf8'),runtime);
const catalogIds=runtime.window.SlimeWardrobe.catalogs.accessories.map(item=>item.id);
const url=process.env.WARDROBE_URL||'http://127.0.0.1:8766/';
const out=process.env.WARDROBE_QA_OUT||'outputs/wardrobe-showcase';
const key='slime_feed_and_fall_save';
const baseline={schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},
  unlockedMutations:['fire'],mutationLevels:{fire:2},activeMutationPool:['fire'],researchUnits:300,sound:false};
const sizes=[[320,480],[320,568],[360,640],[390,844],[430,932],[1280,900],[640,400],[844,390]];
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  const errors=[],measurements=[];
  async function setup(options={}, viewport={width:390,height:844}, touch=true){
    const c=await browser.newContext({viewport,isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
    await c.addInitScript(({key,baseline,options})=>{
      if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({...baseline,...options}));
    },{key,baseline,options});
    const p=await c.newPage();
    p.on('pageerror',err=>errors.push(err.message));
    p.on('response',res=>{
      if(res.url().startsWith(url)&&res.status()>=400)errors.push(`${res.status()} ${res.url()}`);
    });
    await p.goto(url);
    return p;
  }
  async function open(p){
    await p.locator('#wardrobeBtn').click();
    await p.locator('.wardrobe').waitFor({state:'visible'});
  }
  const state=p=>p.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));return s.data||s;},key);
  const tab=(p,id)=>p.getByRole('tab',{name:id,exact:true});
  async function assets(p,selector,n){
    await p.waitForFunction(({selector,n})=>{
      const imgs=[...document.querySelectorAll(selector)];
      return imgs.length===n&&imgs.every(img=>img.complete&&img.naturalWidth>0);
    },{selector,n});
  }
  async function phase(p,phase){
    await p.locator(`.wardrobe-appliance[data-phase=${phase}]`).waitFor();
  }
  async function tapCase(p,useLower=false) {
    await p.locator(useLower?'#wardrobeSynthesize':'#wardrobeTapCase').tap();
  }
  async function openCase(p,useLower=false) {
    await phase(p,'tapping');
    for(let i=0;i<3;i++){
      await tapCase(p,useLower);
      if(i<2)await p.waitForTimeout(205);
    }
    await phase(p,'reveal');
  }
  async function saveImage(p,name){await p.screenshot({path:`${out}/${name}.png`});}
  try {
    for(const [width,height] of sizes){
      const p=await setup(height<=480?{wardrobe:{accessories:['round','moustache','visor','blindfold','aviator','pixel','pirate','lashes','infinityGlasses']}}:{}, {width,height},width<600);
      await open(p);
      const shell=await p.locator('.wardrobe-modal').evaluate(el=>{
        const border=getComputedStyle(el),back=getComputedStyle(el.parentElement);
        const narrow=matchMedia('(max-width: 360px)').matches;
        return {scrim:back.backgroundColor,blur:back.backdropFilter,nineSlice:border.borderImageSource,
          width:border.borderTopWidth,sliceWidth:border.borderImageWidth,narrow};
      });
      assert.equal(shell.scrim,'rgba(18, 49, 67, 0.18)','Game remains visible around the independent modal frame');
      assert.equal(shell.blur,'none');
      assert(shell.nineSlice.includes('lab-panel-metal.webp')&&shell.width===(shell.narrow?'14px':'20px')&&
        shell.sliceWidth===(shell.narrow?'36px':'43px'),'Metal width and nine-slice retain their established values');
      assert.deepEqual(await p.getByRole('tab').allTextContents(),['Капсулы','Аксессуары']);
      assert.equal(await tab(p,'Аксессуары').getAttribute('aria-selected'),'true');
      for(const selector of ['.wardrobe-modal .lab-title-plaque','.wardrobe-tabs','#wardrobeAccessoriesTab']){
        assert(await p.locator(selector).evaluate(node=>node.scrollWidth<=node.clientWidth+2),
          `Label fits ${width}×${height}: ${selector}`);
      }
      await assets(p,'.wardrobe-card .wardrobe-item-art',catalogIds.length);
      const data=await p.locator('.wardrobe').evaluate(el=>{
        const box=q=>{const r=el.querySelector(q).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]};
        const gallery=el.querySelector('.wardrobe-grid-scroll');
        return {root:box('.wardrobe-accessories'),detail:box('.wardrobe-detail'),art:box('.wardrobe-detail-art'),grid:box('.wardrobe-grid-scroll'),
          scroll:gallery.scrollHeight-gallery.clientHeight,
          cards:[...el.querySelectorAll('.wardrobe-card')].map(e=>[e.offsetWidth,e.offsetHeight,e.scrollWidth,e.clientWidth])};
      });
      assert(data.cards.every(([w,h,scroll,client])=>w>=49&&h>=57&&h/w>=.93&&h/w<=1.26&&scroll<=client+2),JSON.stringify({width,data}));
      if(height>=568)assert(data.detail[3]<=data.root[3]+1,JSON.stringify({width,data}));
      const stability=await p.locator('.wardrobe').evaluate(async el=>{
        await document.fonts.ready;
        const boxes=['.wardrobe-scene','.wardrobe-collection','.wardrobe-detail','.wardrobe-detail-art','#wardrobeEquip'];
        const sizes=()=>boxes.map(sel=>{
          const {x,y,width,height}=el.querySelector(sel).getBoundingClientRect();
          return [x,y,width,height];
        });
        const internal=el.querySelector('.wardrobe-grid-scroll'),top=internal.scrollTop;
        const cols=getComputedStyle(el.querySelector('.wardrobe-grid')).gridTemplateColumns.split(' ').length;
        const usableWidth=el.closest('.wardrobe-modal').clientWidth-14;
        const cards=[...el.querySelectorAll('.wardrobe-card')],first=cards.find(card=>card.getAttribute('aria-pressed')==='true');
        const base=sizes(),clipped=[];
        let movement=0;
        for(const card of cards){
          card.click();const rects=sizes();
          movement=Math.max(movement,...rects.flatMap((r,i)=>r.map((v,j)=>Math.abs(v-base[i][j]))));
          for(const sel of ['#wardrobeItemName','#wardrobeItemHint']){
            const n=el.querySelector(sel);
            if(n.scrollHeight>n.clientHeight+1||n.scrollWidth>n.clientWidth+1)clipped.push([card.dataset.item,sel]);
          }
          const label=card.querySelector('.wardrobe-card-label'),row=label.getBoundingClientRect();
          const art=card.querySelector('.wardrobe-art-well').getBoundingClientRect();
          const outer=card.getBoundingClientRect();
          if(row.top<art.bottom-1||row.bottom>outer.bottom-2||label.scrollWidth>label.clientWidth+1)clipped.push([card.dataset.item,'card']);
          const figure=card.querySelector('.wardrobe-item-art').getBoundingClientRect();
          const lock=card.querySelector('.wardrobe-lock').getBoundingClientRect();
          if(card.classList.contains('is-locked')&&(!lock.width||
             Math.hypot(figure.x+figure.width/2-lock.x-lock.width/2,figure.y+figure.height/2-lock.y-lock.height/2)>1))
            clipped.push([card.dataset.item,'lock']);
        }
        first?.click();
        return {movement,cols,usableWidth,clipped,scroll:Math.abs(internal.scrollTop-top)};
      });
      assert.equal(stability.cols,stability.usableWidth>245?4:3,JSON.stringify({width,height,stability}));
      if(width>=320&&height>=480)assert.equal(stability.cols,4,JSON.stringify({width,height,stability}));
      assert(Math.abs(data.art[2]-data.art[0]-data.art[3]+data.art[1])<.1,'The bottom thumbnail is square');
      assert.equal(await p.locator('.wardrobe-card .wardrobe-rarity').count(),0,'Textual rarity appears only in the details');
      assert(stability.movement<.1&&stability.scroll<=.1&&!stability.clipped.length,JSON.stringify({width,height,stability}));

      await p.locator('[data-item=prismGlasses]').scrollIntoViewIfNeeded();
      assert(await p.locator('[data-item=prismGlasses]').evaluate(card=>{
        const area=card.closest('.wardrobe-grid-scroll').getBoundingClientRect(),box=card.getBoundingClientRect();
        return box.top>=area.top-2&&box.bottom<=area.bottom+2;
      }),'Tenth accessory is reachable without clipping');
      const rarityStyles=await p.locator('.wardrobe-card').evaluateAll(nodes=>nodes.map(el=>{
        const s=getComputedStyle(el);return {locked:el.classList.contains('is-locked'),
          tier:el.dataset.rarity,background:s.backgroundImage,border:s.borderTopColor};
      }));
      const lockedPaint=rarityStyles.filter(x=>x.locked),openPaint=rarityStyles.filter(x=>!x.locked);
      const neutral='linear-gradient(154deg, rgb(241, 241, 242) 0%, rgb(217, 218, 221) 46%, rgb(188, 192, 198) 100%)';
      assert(lockedPaint.length&&lockedPaint.every(x=>x.background===neutral&&x.border==='rgb(157, 161, 167)'),
        'Every locked rarity uses the same neutral face and rim');
      assert(openPaint.every(x=>x.background!==neutral&&x.border!=='rgb(157, 161, 167)'), 'Unlocked cards keep their tier colors');
      await saveImage(p,`collection-${width}`);
      const locked=height<=480?'prismGlasses':'infinityGlasses';
      await p.locator('[data-item='+locked+']').click();
      assert.equal(await p.locator('#wardrobeItemName').innerText(),locked==='prismGlasses'?'Очки «Призма»':'Очки Бесконечности');
      const lock=await p.locator('[data-item='+locked+']').evaluate(card=>{
        const art=card.querySelector('.wardrobe-art-well'),lock=art.querySelector('.wardrobe-lock');
        const mid=e=>e.getBoundingClientRect().left+e.getBoundingClientRect().width/2;
        return {offset:Math.abs(mid(art)-mid(lock)),filter:getComputedStyle(art.querySelector('img')).filter};
      });
      assert(lock.offset<1&&lock.filter==='grayscale(1)',JSON.stringify(lock));
      assert.equal(await p.locator('#wardrobeDetailImage').evaluate(e=>getComputedStyle(e).filter),'grayscale(1)');
      assert.equal(await p.locator('#wardrobeDetailRarity').evaluate(e=>getComputedStyle(e).borderColor),'rgb(161, 167, 174)');
      assert(await p.locator('#wardrobeEquip').isDisabled());
      assert.equal(await p.locator('.wardrobe-preview-status').innerText(),'Аксессуар закрыт');
      measurements.push({width,height,...data});
      await tab(p,'Капсулы').click();
      await assets(p,'.wardrobe-platform,.wardrobe-lab-room,.wardrobe-capsule img',4);
      assert.equal(await p.locator('.wardrobe-prize img[src]').count(),0,'Idle capsule does not give away the reward');
      assert(await p.locator('.wardrobe-capsule').isHidden(),'An idle machine contains no pre-existing case');
      const fit=await p.locator('#wardrobeSynthesize').evaluate(button=>{
        const el=button.closest('.wardrobe-synthesis-panel'),panel=el.getBoundingClientRect();
        const deck=el.querySelector('.wardrobe-machine-deck').getBoundingClientRect();
        const region=button.getBoundingClientRect();
        return region.bottom<=panel.bottom+1&&el.scrollHeight-el.clientHeight<=1&&deck.height>90&&deck.top>=panel.top-1;
      });
      assert(fit,'Entire capsule scene and CTA fit without scrolling at '+width+'×'+height);
      await phase(p,'idle');
      await saveImage(p,`synthesis-${width}-${height}`);
      if(height<=480){
        await p.emulateMedia({reducedMotion:'no-preference'});
        await p.locator('#wardrobeSynthesize').click();
        await phase(p,'tapping');
        for(let i=0;i<3;i++){await p.locator('#wardrobeTapCase').click();if(i<2)await p.waitForTimeout(205);}
        await phase(p,'reveal');
        assert(await p.locator('#wardrobeClaim').evaluate(button=>{
          const el=button.closest('.wardrobe-synthesis-panel'),prize=el.querySelector('.wardrobe-prize');
          const header=el.querySelector('.wardrobe-machine-deck header'),deck=header.parentElement.getBoundingClientRect();
          const banner=prize.querySelector('.wardrobe-prize-banner');
          const headerSafe=getComputedStyle(banner).display==='none'||banner.getBoundingClientRect().top>=header.getBoundingClientRect().bottom+1;
          return headerSafe&&el.scrollHeight-el.clientHeight<=1&&button.getBoundingClientRect().bottom<=el.getBoundingClientRect().bottom+1
            &&[...header.children].every(node=>node.getBoundingClientRect().right<=deck.right-1)
            &&prize.getBoundingClientRect().bottom<=deck.bottom;
        }), 'Header, reward and claim fit jointly on '+width+'×'+height);
        const travel=await p.locator('.wardrobe-appliance').evaluate(e=>{
          const tile=e.querySelector('.wardrobe-prize-tile');
          return {dy:Number.parseFloat(e.style.getPropertyValue('--relic-source-y')),
            motion:tile.getAnimations().some(a=>a.animationName==='wardrobeAxialLift')};
        });
        assert(travel.motion&&travel.dy>=10,JSON.stringify({width,height,travel})+' The compact prize rises out of the chest, never falls back into it.');
        await p.waitForTimeout(1360);
        await saveImage(p,`compact-reward-${width}-${height}`);
      }
      await p.context().close();
    }

    const p=await setup({wardrobe:{accessories:['pilot','mask'],accessory:'pilot',emotions:['laugh','love'],emotion:'love',
      lastPrize:{category:'emotions',id:'love'}}});
    await open(p);assert.equal(await tab(p,'Аксессуары').getAttribute('aria-selected'),'true');
    assert.equal(await p.locator('.wardrobe-preview-status').innerText(),'На слайме');
    await p.evaluate(()=>{
      const previous=window.SlimeAccessories;
      window.SlimeAccessories={...previous,draw(ctx,id,...args){
        if(ctx.canvas.closest?.('#wardrobePet'))window.__wardrobeFitted=id;
        return previous.draw(ctx,id,...args);
      }};
      window.__wardrobeFitted=null;
    });
    for(const id of ['moustache','visor']){
      await p.locator('[data-item='+id+']').click();
      await p.waitForFunction(()=>window.__wardrobeFitted==='blindfold');
      assert.equal(await p.locator('.wardrobe-preview-status').innerText(),'Аксессуар закрыт');
      assert(await p.locator('#wardrobeEquip').isDisabled());
    }
    assert.equal(await p.locator('.wardrobe-card[data-rarity]').count(),catalogIds.length,'Each card advertises its rarity without a visual label');
    assert(await p.locator('#wardrobeEquip').isDisabled());
    await p.locator('#wardrobeEquip').evaluate(btn=>btn.click());
    const legacyAccessor=(await state(p)).wardrobe.accessory;
    assert(['pilot','blindfold'].includes(legacyAccessor),'Preview cannot equip or remove');
    await tab(p,'Аксессуары').focus();await p.keyboard.press('ArrowLeft');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'wardrobeSynthesisTab');
    assert.equal(await tab(p,'Капсулы').getAttribute('aria-selected'),'true');

    // With full motion, close during the visible machine cycle. Reopen after reload to claim the same reward.
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.locator('#wardrobeSynthesize').focus();await p.keyboard.press('Enter');
    await phase(p,'mixing');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'wardrobeSynthesize');
    await p.locator('#wardrobeSynthesize').evaluate(button=>{button.click();button.click()});
    const reserved=await state(p),prize=reserved.wardrobe.pendingAccessory;
    assert(prize);assert.equal(reserved.researchUnits,270);assert(!reserved.wardrobe.accessories.includes(prize));
    await p.locator('#closePanelBtn').click();await p.reload();await open(p);
    assert.equal(await tab(p,'Капсулы').getAttribute('aria-selected'),'true');
    await phase(p,'tapping');
    assert.equal((await state(p)).wardrobe.pendingAccessory,prize);
    assert.equal((await state(p)).wardrobe.pendingAccessoryTaps,0);
    await tapCase(p);
    assert.equal((await state(p)).wardrobe.pendingAccessoryTaps,1);
    await tab(p,'Аксессуары').click();await tab(p,'Капсулы').click();
    assert.equal(await p.locator('.wardrobe-tap-count .is-lit').count(),1);
    await p.reload();await open(p);await phase(p,'tapping');
    assert.equal(await p.locator('.wardrobe-tap-count .is-lit').count(),1);
    await p.locator('#wardrobeTapCase').press('Space');await p.waitForTimeout(250);
    assert.equal((await state(p)).wardrobe.pendingAccessoryTaps,2);
    assert(await p.locator('#wardrobeClaim').isHidden());
    await p.locator('#wardrobeTapCase').press('Enter');
    assert.equal((await state(p)).wardrobe.pendingAccessoryTaps,3,'Enter must persist the third keyboard tap');
    await phase(p,'reveal');
    await p.locator('#wardrobeClaim').click();
    await p.waitForFunction(id=>document.activeElement.dataset.item===id,prize);
    assert.equal(await p.locator(`[data-item=${prize}] .wardrobe-item-art`).evaluate(e=>getComputedStyle(e).filter),'none');
    assert(await p.locator('#wardrobeDetailRarity').isVisible());
    assert.equal(await tab(p,'Аксессуары').getAttribute('aria-selected'),'true');
    assert.match(await p.locator(`[data-item=${prize}]`).getAttribute('aria-label'), /новое$/);
    assert.equal(await p.locator('#wardrobeCount').innerText(),`2 / ${catalogIds.length}`);
    const taken=await state(p);assert.equal(taken.researchUnits,270);
    assert(!taken.wardrobe.pendingAccessory);assert(taken.wardrobe.accessories.includes(prize));
    assert.equal(taken.wardrobe.emotion,'love');assert(taken.wardrobe.accessories.includes('mask'));
    assert.equal(taken.wardrobe.accessory,'blindfold');
    await saveImage(p,'after-claim-390');
    await p.locator('#wardrobeEquip').click();assert.equal((await state(p)).wardrobe.accessory,prize);
    await p.reload();await open(p);assert.equal(await p.locator('.wardrobe-preview-status').innerText(),'На слайме');
    await p.locator('#wardrobeEquip').click();assert.equal((await state(p)).wardrobe.accessory,'none');
    await p.locator('#closePanelBtn').click();assert.equal(await p.evaluate(()=>document.activeElement.id),'wardrobeBtn');
    await p.context().close();

    for(const [name,researchUnits,wardrobe,caption] of [
      ['no-funds',29,{},'Не хватает осколков: 1'],
      ['complete',300,{accessories:catalogIds},'Все аксессуары открыты'],
    ]){
      const p=await setup({researchUnits,wardrobe});await open(p);await tab(p,'Капсулы').click();
      assert(await p.locator('#wardrobeSynthesize').isDisabled());
      assert.equal(await p.locator('#wardrobeSynthHint').innerText(),caption);await saveImage(p,name);await p.context().close();
    }

    const demo=await setup();
    await open(demo);await demo.locator('[data-item=moustache]').click();await saveImage(demo,'locked-390');
    await tab(demo,'Капсулы').click();
    await demo.emulateMedia({reducedMotion:'no-preference'});
    await demo.evaluate(roll=>{Math.random=()=>roll;},(catalogIds.indexOf('moustache')+.2)/catalogIds.length); // Roll the existing moustache art for a reproducible capture.
    await demo.locator('#wardrobeSynthesize').focus();await demo.keyboard.press('Enter');await phase(demo,'mixing');
    await openCase(demo,true);assert.equal(await demo.evaluate(()=>document.activeElement.id),'wardrobeClaim');
    await demo.locator('#wardrobeClaim[aria-disabled=false]').waitFor();await saveImage(demo,'reward-390');
    await demo.keyboard.press('Enter');await phase(demo,'collect');
    assert.equal((await state(demo)).wardrobe.pendingAccessory,undefined,'Saved immediately on claim');
    await demo.locator('[data-item=moustache]').waitFor({state:'visible'});
    assert.match(await demo.locator('[data-item=moustache]').getAttribute('aria-label'), /новое$/);
    await demo.locator('.wardrobe-transfer').waitFor({state:'attached'});
    await demo.locator('.wardrobe-transfer').waitFor({state:'detached'});
    await demo.locator('[data-item=moustache]').click();
    const particles=demo.locator('.wardrobe-card-fx .wardrobe-card-glint');
    await particles.first().waitFor({state:'attached'});
    assert.equal(await particles.count(),3);
    const burst=await particles.first().evaluate(p=>new Promise(resolve=>{
      const card=document.querySelector('[data-item=moustache]'),scroller=card.closest('.wardrobe-grid-scroll');
      const bounds=card.getBoundingClientRect(),pill=card.querySelector('.wardrobe-art-well').getBoundingClientRect();
      const f=p.getAnimations()[0], timing=f.effect.getTiming();f.pause();f.currentTime=timing.delay;
      const origin=p.getBoundingClientRect();
      const scrollHeight=scroller.scrollHeight;
      f.currentTime=timing.delay+timing.duration*.70;
      requestAnimationFrame(()=>{
        const tip=p.getBoundingClientRect(),style=getComputedStyle(p);
        const overflows=tip.top<bounds.top-2&&parseFloat(style.opacity)>.55;
        const passThrough=style.pointerEvents==='none'&&!scroller.contains(p);
        f.play();resolve({overflows,passThrough,scrollHeight,unchanged:scroller.scrollHeight===scrollHeight,
          origin:Math.abs(origin.x+origin.width*.5-pill.x-pill.width*.5)+Math.abs(origin.y+origin.height*.5-pill.y-pill.height*.5)});
      });
    }));
    assert(burst.overflows&&burst.passThrough&&burst.unchanged&&burst.origin<1,JSON.stringify(burst));
    await particles.first().waitFor({state:'detached'});
    await demo.waitForTimeout(150);await saveImage(demo,'new-390');await demo.context().close();

    const ids=catalogIds;
    const examples=[['round','common','Обычная'],['aviator','rare','Редкая'],
      ['moustache','epic','Эпическая'],['infinityGlasses','legendary','Легендарная'],['prismGlasses','prismatic','Призматическая']];
    const tiers=[],entrances=new Set(),hinges=new Set(),openedRarityPaint=new Set();
    let opening=null;
    for(const [id,tier,label] of examples){
      const p=await setup({wardrobe:{accessories:ids.filter(x=>x!==id)}});
      await p.emulateMedia({reducedMotion:'no-preference'});
      await open(p);await tab(p,'Капсулы').click();
      await p.evaluate(()=>{
        const draw=CanvasRenderingContext2D.prototype.drawImage,clear=CanvasRenderingContext2D.prototype.clearRect;
        const opalFrames=[];window.__opalFrames=opalFrames;
        CanvasRenderingContext2D.prototype.clearRect=function(...args){
          if(this.canvas.classList.contains('wardrobe-energy')){
            const app=this.canvas.closest('.wardrobe-appliance');
            if(app.dataset.step==='opening'&&app.dataset.rarity==='prismatic'){
              const clock=app.querySelector('.wardrobe-capsule-top').getAnimations().at(-1)?.currentTime;
              opalFrames.push({clock,count:0});
            }
          }
          return clear.apply(this,args);
        };
        window.__starsSeen=[];window.__blueprints=new Set();window.__blueprintPeaks=new Map();window.__glints=0;window.__mouthGlow={a:0,at:0};window.__rewardCores=new Set();window.__ornamentOverflow=0;
        CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
          if(this.canvas.classList.contains('wardrobe-energy')){
            const appliance=this.canvas.closest('.wardrobe-appliance');
            const step=appliance.dataset.step||appliance.dataset.phase;
            if(image.src?.includes('/wardrobe/accessories/')&&step==='launch'){
              const name=image.src.split('/').pop();window.__blueprints.add(name);
              if(this.globalCompositeOperation==='source-over'){
                window.__blueprintPeaks.set(name,Math.max(window.__blueprintPeaks.get(name)||0,args[2]));
              }
            }
            if(step==='reveal'&&/(?:relief\/star-|fx\/mote-)/.test(image.src||'')&&this.globalCompositeOperation==='source-over'){
              window.__rewardCores.add(image.src.split('/').pop());
              const m=this.getTransform(),[x,y,w,h]=args;
              for(const [u,v] of [[x,y],[x+w,y],[x,y+h],[x+w,y+h]]){
                const p=m.transformPoint(new DOMPoint(u,v));
                window.__ornamentOverflow=Math.max(window.__ornamentOverflow,-p.x,-p.y,p.x-this.canvas.width,p.y-this.canvas.height);
              }
            }
            if(step==='opening'&&image.src?.includes('/fx/mote-prismatic')&&this.globalCompositeOperation==='source-over'&&opalFrames.length)opalFrames.at(-1).count++;
            if(image.src?.includes('/fx/mote-')){
              if(step==='reveal')window.__glints++;
              const seen=window.__mouthGlow,now=performance.now();
              if(step==='opening'&&now-seen.at>33){
                const m=appliance.querySelector('.wardrobe-cavity-point').getBoundingClientRect();
                const stage=this.canvas.getBoundingClientRect(),px=(m.left-stage.left)*this.canvas.width/stage.width,
                  py=(m.top-stage.top)*this.canvas.height/stage.height;
                const sample=this.getImageData(Math.round(px),Math.round(py),1,1).data;
                if(sample[3]>seen.a){seen.a=sample[3];seen.rgb=[...sample].slice(0,3);}
                seen.at=now;
              }
              if(window.__starsSeen.filter(s=>s.step===step).length<120){
                window.__starsSeen.push({url:image.src,step,at:performance.now()});
              }
            }
          }
          return draw.call(this,image,...args);
        };
      });
      const clock=Date.now();await p.locator('#wardrobeSynthesize').click();await phase(p,'mixing');
      assert(await p.locator('.wardrobe-prize').isHidden());
      assert.equal(await p.locator('.wardrobe-prize img[src]').count(),0);
      assert.equal(await p.locator('.wardrobe-appliance').getAttribute('data-rarity'),'');
      const poses=await p.locator('.wardrobe-appliance').evaluate(e=>{
        const tracks=q=>e.querySelector(q).getAnimations().map(a=>a.effect.getKeyframes());
        return {case:tracks('.wardrobe-capsule'),paint:tracks('.wardrobe-case-imprint'),
          plate:tracks('.wardrobe-platform'),lower:tracks('.wardrobe-capsule-bottom'),lid:tracks('.wardrobe-capsule-top')};
      });
      if(opening)assert.deepEqual(poses,opening,'Formation never spoils which item is inside');
      else opening=poses;
      assert(poses.case.flat().some(k=>k.transform?.includes('rotateX')),'Continuous axes, no spritesheet');
      assert(poses.paint[0].some(k=>parseFloat(k.opacity)>.5)&&poses.paint[0].every(k=>parseFloat(k.opacity)<.75),'Thin scan mask instead of a white silhouette');
      const contact=poses.plate[0].find(k=>k.filter==='brightness(1.19)');
      assert(contact?.transform?.includes('translateY(3px)')&&poses.case[0][3].offset===contact.offset,
        'Platform compression and chest contact share the same instant');
      const onset=track=>track[0].find(k=>+k.opacity>=1).offset;
      assert(onset(poses.lower)<onset(poses.lid),'The tray is assembled before the lid');
      assert.equal(await p.locator('.wardrobe-machine').count(),0,'No upright synthesizer');
      await phase(p,'tapping');
      const forgeMs=Date.now()-clock;assert(forgeMs>=1300&&forgeMs<3200,forgeMs+'ms forge');
      assert(await p.locator('#wardrobeTapCase').isVisible());
      const mark=p.locator('#wardrobeTapCase .wardrobe-tap-mark img');
      assert(await mark.isVisible()&&await mark.evaluate(e=>e.complete&&e.naturalWidth>0),'Icon cue lands on the case');
      assert.equal((await p.locator('#wardrobeTapCase').textContent()).trim(),'','No tap text over the chest');
      const dots=await p.evaluate(()=>window.__starsSeen);
      assert(dots.length>8&&dots.some(d=>d.url.includes('mote-common'))&&dots.some(d=>d.url.includes('mote-rare')),'Bubbles and stars collect while the case materializes');
      assert.deepEqual((await p.evaluate(()=>[...window.__blueprints])).sort(),
        ['aviator.webp','moustache.webp','pirate.webp','round.webp','visor.webp'],'The same five miniatures are drawn for every forced outcome');
      const readable=await p.evaluate(()=>[...window.__blueprintPeaks.values()]);
      assert(readable.length===5&&Math.min(...readable)>=28,'Each miniature keeps its colours and has a readable full-width pose');
      await p.evaluate(()=>{window.__starsSeen=[]});
      assert(await p.locator('.wardrobe-capsule-shell').evaluate(e=>e.getAnimations().some(a=>
        a.animationName==='wardrobeCaseWait'&&a.effect.getTiming().iterations===Infinity)));

      await p.waitForTimeout(690);
      assert.equal((await state(p)).wardrobe.pendingAccessoryTaps,0,'No automatic reveal');
      assert(await p.locator('.wardrobe-prize').isHidden());
      await tapCase(p);
      await p.locator('#wardrobeTapCase').evaluate(n=>{for(let i=0;i<12;i++)n.click()});
      assert.equal((await state(p)).wardrobe.pendingAccessoryTaps,1,'A burst of clicks cannot skip the ceremony');
      assert.equal(await p.locator('.wardrobe-tap-count .is-lit').count(),1);
      assert(await p.locator('.wardrobe-tap-count .is-lit').evaluate(n=>n.getAnimations().some(a=>a.animationName==='wardrobePipOn')),'Tap lights the next pip with a specific reaction');
      const first=await p.locator('.wardrobe-capsule-top').evaluate(n=>n.getAnimations().at(-1).effect.getKeyframes().at(-1).transform);
      await p.waitForTimeout(210);await tapCase(p);
      const second=await p.locator('.wardrobe-capsule-top').evaluate(n=>n.getAnimations().at(-1).effect.getKeyframes().at(-1).transform);
      assert.equal(first,second,'First two taps keep the lid visually and mechanically closed');
      assert(first.includes('7.25%')&&first.includes('scaleY(1)'),'Lid settles onto the front rim, not suspended above the chest');
      assert.equal(await p.locator('.wardrobe-appliance').getAttribute('data-rarity'),'');
      assert(await p.locator('.wardrobe-prize').isHidden());
      await p.locator('.wardrobe-appliance').evaluate(e=>{
        window.__capsuleTimeline=[];
        const watcher=new MutationObserver(()=>{
          const step=e.dataset.step;
          if(e.dataset.phase==='reveal'){
            window.__capsuleTimeline.push({step:'reveal',at:performance.now()});watcher.disconnect();return;
          }
          if(step!=='windup'&&step!=='opening')return;
          const lid=e.querySelector('.wardrobe-capsule-top').getAnimations().at(-1)?.effect.getKeyframes();
          const lens=e.querySelector('.wardrobe-capsule-top'),computed=getComputedStyle(lens);
          if(window.__capsuleTimeline.at(-1)?.step!==step)window.__capsuleTimeline.push({
            step,at:performance.now(),rarity:e.dataset.rarity,hinge:lid?.[e.dataset.rarity==='prismatic'?4:3]?.transform,
            latch:lid?.[2]?.offset,z:computed.zIndex,clip:computed.clipPath,
            counter:e.querySelector('.wardrobe-capsule').getAnimations().at(-1)?.effect.getKeyframes().some(f=>f.transform?.includes(e.dataset.rarity==='prismatic'?'rotateY(6deg)':'rotateX(6deg)')),
            previewCrack:lid?.[3]?.transform,previewAt:lid?.[3]?.offset,kickAt:lid?.[4]?.offset,
            hingeFrames:lid?.length,
            tracks:e.getAnimations({subtree:true}).length
          });
        });
        watcher.observe(e,{attributes:true,attributeFilter:['data-step','data-phase']});
      });
      await p.waitForTimeout(210);const last=Date.now();await tapCase(p);
      await p.locator('[data-step=windup]').waitFor();
      assert(await p.locator('.wardrobe-energy').evaluate(el=>!el.getContext('2d').getImageData(0,0,el.width,el.height).data.some(Boolean)),
        'No glow and no emitted particles while the lid is closed');
      await phase(p,'reveal');
      const [windup,openingRecord,revealRecord]=await p.evaluate(()=>window.__capsuleTimeline);
      assert.equal(windup?.step,'windup');assert.equal(windup.rarity,'','The closed lift does not expose rarity');
      assert.equal(openingRecord?.step,'opening');assert.equal(openingRecord.rarity,tier);assert(openingRecord.hinge);hinges.add(openingRecord.hinge);
      assert(openingRecord.latch>0&&openingRecord.latch<.11,'The clasp gives a short, distinct first motion');
      assert(windup.z===openingRecord.z&&openingRecord.clip==='none'&&openingRecord.hinge.includes('scaleY('),
        'The whole lid remains visible in one layer and is projected without clipping');
      assert(openingRecord.counter&&openingRecord.hingeFrames>=7,'Lid hits a physical stop and the shell reacts in the opposite direction');
      const aperture=await p.evaluate(()=>window.__mouthGlow);
      assert(aperture.a>=55&&Math.max(...aperture.rgb)>185,JSON.stringify(aperture)+' light reads inside the already open cavity');
      const {tracks}=openingRecord;assert(tracks>0&&tracks<=9,String(tracks));
      const finalMs=Date.now()-last;assert(finalMs>=510&&finalMs<2500,`${tier} ${finalMs}ms`);
      assert.equal(await p.locator('.wardrobe-appliance').getAttribute('data-rarity'),tier);
      await assets(p,'.wardrobe-prize img',1);
      await p.waitForFunction(()=>document.querySelector('.wardrobe-energy').width>300/2);
      assert.equal(await p.locator('#wardrobePrizeRarity').innerText(),label);
      const origin=await p.locator('.wardrobe-appliance').evaluate(e=>{
        const tile=e.querySelector('.wardrobe-prize-tile'),mouth=e.querySelector('.wardrobe-cavity-point');
        const rect=tile.getBoundingClientRect(),cavity=mouth.getBoundingClientRect();
        const lift=tile.getAnimations().find(a=>a.animationName==='wardrobeAxialLift');
        return {source:parseFloat(e.style.getPropertyValue('--relic-source-y')),
          x:Math.abs(rect.x+rect.width*.5-cavity.x-cavity.width*.5),frame:lift?.effect?.getKeyframes()[0]?.transform};
      });
      assert(origin.source>4&&origin.source<160&&origin.x<2&&origin.frame?.includes(origin.source+'px'),
        JSON.stringify(origin)+' reveal starts on the tested cavity axis');
      const firstMote=await p.evaluate(()=>window.__starsSeen.find(s=>s.step==='opening'));
      assert(firstMote&&firstMote.at-openingRecord.at>=60&&firstMote.at<revealRecord.at,
        'The tier motes follow visible hinge motion and precede the item');
      await p.waitForFunction(t=>window.__starsSeen.some(s=>s.step==='reveal'&&s.url.includes('mote-'+t)),tier);
      const core='mote-'+tier+'.webp';
      await p.waitForFunction(id=>window.__rewardCores.has(id),core);
      assert.deepEqual(await p.evaluate(()=>[...window.__rewardCores]),[core],'Only the matching cut gemstone accompanies the prize');
      if(tier==='prismatic'){
        const [partial,full]=[openingRecord.previewCrack,openingRecord.hinge].map(s=>Number(s?.match(/scaleY\(([\d.]+)\)/)?.[1]));
        assert(partial>.86&&partial<.92&&full<.70&&openingRecord.hingeFrames===10&&openingRecord.kickAt-openingRecord.previewAt>.07,
          JSON.stringify(openingRecord)+' Opal lid first opens a crack, then opens fully on its own beat');
        const stages=await p.evaluate(()=>[[338,412,1],[434,514,2],[538,700,3]].map(([from,to,min])=>({
          min,actual:Math.max(0,...window.__opalFrames.filter(f=>f.clock>from&&f.clock<to).map(f=>f.count))
        })));
        assert(stages.every(s=>s.actual===s.min),JSON.stringify(stages)+' One, then two, then three actual optical gemstones lock before the prize.');
        assert(await p.locator('.wardrobe-prize-tile').evaluate(e=>getComputedStyle(e,'::after').maskImage==='none'),
          'Prismatic rarity must not depend on a specific prize texture or silhouette.');
      }
      assert.equal(await p.locator('.wardrobe-prize-tile').evaluate(n=>getComputedStyle(n).backgroundImage),'none','The accessory has no occluding prize tile');
      assert(await p.locator('.wardrobe-prize-tile').evaluate(n=>n.getAnimations().some(a=>a.animationName==='wardrobeRelicFloat'&&a.effect.getTiming().iterations===Infinity)),'Accessory is presented with a sustained gentle float');
      entrances.add(await p.locator('.wardrobe-prize-tile').evaluate(n=>n.getAnimations().find(a=>a.animationName==='wardrobeAxialLift')?.effect?.getTiming().duration));
      assert.equal(await p.locator('#wardrobeClaim').getAttribute('aria-disabled'),'true','Allow the item to become readable before enabling claim');
      const axis=await p.locator('.wardrobe-prize-tile').evaluate(el=>new Promise(resolve=>{
        const first=performance.now(),samples=[];
        const step=now=>{
          const rect=el.getBoundingClientRect();
          samples.push([rect.x+rect.width*.5,rect.y+rect.height*.5]);
          if(now-first<400)requestAnimationFrame(step);
          else resolve({frames:samples.length,span:Math.max(...samples.map(s=>s[0]))-Math.min(...samples.map(s=>s[0])),
            back:Math.max(0,...samples.slice(1).map((s,i)=>s[1]-samples[i][1]))});
        };
        requestAnimationFrame(step);
      }));
      assert(axis.frames>=8&&axis.span<=.65&&axis.back<=.65,JSON.stringify(axis)+' accessory rises with no sideways or reverse step');
      const colors=await p.locator('.wardrobe-energy').evaluate((canvas,tier)=>{
        const app=canvas.closest('.wardrobe-appliance'),layer=app.querySelector('.wardrobe-prize-tile');
        const image=layer.querySelector('img'),rect=layer.getBoundingClientRect(),stage=canvas.getBoundingClientRect();
        const scale=canvas.width/stage.width,s=canvas.height/stage.height;
        const x=(rect.x+rect.width*.5-stage.x)*scale,y=(rect.y+rect.height*.5-stage.y)*s;
        const ctx=canvas.getContext('2d');
        const colorStats=()=>{
          const width=tier==='prismatic'?224:116,above=tier==='prismatic'?130:47;
          const data=ctx.getImageData(Math.round(x-width*scale*.5),Math.round(y-above*s),
            Math.round(width*scale),Math.round((above+36)*s)).data;
          const bins={mint:0,blue:0,violet:0,gold:0,pink:0};
          let seen=0;
          for(let i=0;i<data.length;i+=4){
            const r=data[i],g=data[i+1],b=data[i+2],a=data[i+3];
            if(a<38)continue;seen++;
            if(g-r>24&&g-b>8)bins.mint++;
            if(b-r>29&&b>g*.96)bins.blue++;
            if(b>r&&r-g>20&&b-g>26)bins.violet++;
            if(r-b>35&&g-b>13&&g<r)bins.gold++;
            if(r-g>29&&b-g>14)bins.pink++;
          }
          return {seen,bins};
        };
        if(tier!=='prismatic')return colorStats();
        // Substitute a non-eyewear texture for the same paid prize in this
        // isolated test. The on-stage grade stays prismatic.
        return (async()=>{
          const original=image.src;image.src='assets/ui/wardrobe/accessories/moustache.webp';
          try{await image.decode();await new Promise(r=>requestAnimationFrame(r));return colorStats();}
          finally{image.src=original;}
        })();
      },tier);
      const paletteKey={common:'mint',rare:'blue',epic:'violet',legendary:'gold',prismatic:'blue'}[tier];
      assert(colors.seen>200&&colors.bins[paletteKey]>80&&(tier!=='prismatic'||colors.bins.pink>300),
        JSON.stringify({tier,colors})+' Real stage pixels show the active rarity palette.');
      await p.waitForTimeout(1450);await saveImage(p,`rarity-${tier}`);
      if(tier==='prismatic'){
        const foil=await p.locator('#wardrobePrizeRarity').evaluate(e=>({
          gradient:getComputedStyle(e).backgroundImage,shine:getComputedStyle(e,'::before').animationName
        }));
        assert(foil.gradient.includes('109, 235, 241')&&foil.gradient.includes('246, 151, 212')&&
          foil.shine==='wardrobePrismFoil','Revealed prism badge shows cyan–pink foil without changing the chest animation');
      }
      const beforeIdle=await p.evaluate(()=>window.__glints);
      assert((await p.evaluate(()=>window.__ornamentOverflow))<=1,'Ornaments are fully inside their canvas');
      await p.waitForTimeout(260);
      assert((await p.evaluate(()=>window.__glints))>beforeIdle,'The posed ornaments keep floating after the reveal');

      await p.locator('#wardrobeClaim').click();
      await p.locator('[data-item="'+id+'"]').waitFor({state:'visible'});
      const flyer=p.locator('.wardrobe-transfer');await flyer.waitFor({state:'attached'});
      assert.equal(await p.locator('.wardrobe-preview-status').innerText(),'Не надет','No copy on the slime while the reward is in the air');
      const seamless=await flyer.evaluate((el,id)=>{
        const target=document.querySelector('[data-item="'+id+'"] .wardrobe-item-art');
        const noDouble=Number(getComputedStyle(target).opacity)===0&&Number(getComputedStyle(el).opacity)===1;
        const motion=el.getAnimations()[0];
        motion.pause();motion.currentTime=motion.effect.getTiming().duration-1;
        const box=el.getBoundingClientRect(),end=target.getBoundingClientRect();
        const ratio=target.naturalWidth/target.naturalHeight,w=Math.min(end.width,end.height*ratio);
        const metrics={noDouble,cx:box.x+box.width*.5-end.x-end.width*.5,
          cy:box.y+box.height*.5-end.y-end.height*.5,size:box.width-w};
        motion.play();return metrics;
      },id);
      assert(seamless.noDouble&&Math.abs(seamless.cx)<1.5&&Math.abs(seamless.cy)<1.5&&Math.abs(seamless.size)<1.5,
        JSON.stringify(seamless)+' flyer reaches the exact optical box without a duplicate');
      assert.equal((await state(p)).researchUnits,270);
      await flyer.waitFor({state:'detached'});
      assert.equal(await p.locator('.wardrobe-preview-status').innerText(),'Примерка');
      assert.equal(await p.locator('[data-item="'+id+'"] .wardrobe-item-art').evaluate(n=>getComputedStyle(n).opacity),'1');
      openedRarityPaint.add(await p.locator('[data-item="'+id+'"]').evaluate(n=>getComputedStyle(n).backgroundImage));
      assert.equal(await p.locator('#wardrobeDetailImage').evaluate(n=>getComputedStyle(n).filter),'none');
      if(tier==='prismatic'){
        const foil=()=>p.locator('#wardrobeDetailRarity').evaluate(e=>({
          gradient:getComputedStyle(e).backgroundImage,shine:getComputedStyle(e,'::before').animationName
        }));
        const normal=await foil();
        assert(normal.gradient.includes('109, 235, 241')&&normal.shine==='wardrobePrismFoil');
        await p.emulateMedia({reducedMotion:'reduce'});
        const still=await foil();
        assert.equal(still.gradient,normal.gradient,'Reduced motion preserves the same spectrum colors');
        assert.equal(still.shine,'none','Reduced motion disables only the traveling glint');
      }
      const sequenceMs=Math.round(revealRecord.at-windup.at);assert(sequenceMs>=600&&sequenceMs<=1850,String(sequenceMs));
      tiers.push({id,tier,forgeMs,finalMs,sequenceMs,tracks,axis,colors});
      await p.context().close();
    }
    assert.equal(openedRarityPaint.size,5,'Claiming all five rarity types restores five visibly different palettes');
    assert.equal(entrances.size,5,'Five timings share the same vertical reveal geometry');
    assert.equal(hinges.size,5,'The lid really opens differently for each tier');
    assert(tiers.every((entry,index)=>!index||entry.sequenceMs>tiers[index-1].sequenceMs+40),'The final tap has five visibly distinct pacing profiles');
    const calm=await setup({wardrobe:{accessories:ids.filter(x=>x!=='infinityGlasses')}});
    await open(calm);await tab(calm,'Капсулы').click();const reducedStart=Date.now();
    await calm.locator('#wardrobeSynthesize').click();await phase(calm,'tapping');
    assert(Date.now()-reducedStart<1000);await openCase(calm);
    assert.equal(await calm.locator('.wardrobe-appliance').evaluate(e=>e.getAnimations({subtree:true}).length),0);
    await calm.locator('#wardrobeClaim').click();
    await calm.locator('[data-item=infinityGlasses]').waitFor({state:'visible'});
    assert.equal(await calm.locator('.wardrobe-transfer').count(),0);
    await calm.context().close();
    // The final tap is durable before the emotional reveal, while an unclaimed reward remains reserved.
    const interrupted=await setup({researchUnits:300,wardrobe:{accessories:ids.filter(x=>x!=='infinityGlasses')}},{width:320,height:568});
    await open(interrupted);await tab(interrupted,'Капсулы').click();
    await interrupted.emulateMedia({reducedMotion:'no-preference'});
    await interrupted.locator('#wardrobeSynthesize').tap();await phase(interrupted,'tapping');
    for(let i=0;i<2;i++){await tapCase(interrupted);await interrupted.waitForTimeout(210);}
    await tapCase(interrupted);
    assert(await interrupted.locator('.wardrobe-prize').isHidden());
    assert.equal((await state(interrupted)).wardrobe.pendingAccessoryTaps,3);
    await interrupted.locator('#closePanelBtn').tap();await interrupted.reload();await open(interrupted);
    await phase(interrupted,'reveal');
    const interruptedSave=await state(interrupted);
    assert.equal(interruptedSave.researchUnits,270);assert.equal(interruptedSave.wardrobe.pendingAccessory,'infinityGlasses');
    await interrupted.locator('#wardrobeClaim').click();await interrupted.locator('[data-item=infinityGlasses]').waitFor({state:'visible'});
    assert.equal((await state(interrupted)).wardrobe.pendingAccessory,undefined);
    await interrupted.context().close();
    const recovered=await setup({researchUnits:270,wardrobe:{pendingAccessory:'infinityGlasses'}},{width:320,height:568});
    await open(recovered);await phase(recovered,'reveal');
    await recovered.emulateMedia({reducedMotion:'no-preference'});
    await recovered.evaluate(()=>{
      const button=document.querySelector('#wardrobeClaim');
      button.click();button.click();document.querySelector('#closePanelBtn').click();
    });
    await recovered.reload();await open(recovered);
    assert.match(await recovered.locator('[data-item=infinityGlasses]').getAttribute('aria-label'), /новое$/);
    await recovered.waitForFunction(()=>{
      const scroller=document.querySelector('.wardrobe-grid-scroll');
      const card=document.querySelector('[data-item=infinityGlasses]').getBoundingClientRect(),view=scroller.getBoundingClientRect();
      return scroller.scrollTop>0&&card.top>=view.top-2&&card.bottom<=view.bottom+2;
    });
    const recoveredSave=await state(recovered);
    assert.equal(recoveredSave.researchUnits,270);assert.deepEqual(recoveredSave.wardrobe.accessories,['infinityGlasses']);
    await recovered.context().close();
    const moved=await setup({researchUnits:270,wardrobe:{pendingAccessory:'infinityGlasses'}},{width:320,height:568});
    await moved.emulateMedia({reducedMotion:'no-preference'});await open(moved);
    await phase(moved,'reveal');await moved.locator('#wardrobeClaim').click();
    await moved.locator('.wardrobe-transfer').waitFor({state:'attached'});
    await moved.setViewportSize({width:360,height:624});
    await moved.locator('.wardrobe-transfer').waitFor({state:'detached'});
    assert.equal(await moved.locator('[data-item=infinityGlasses] .wardrobe-item-art').evaluate(n=>getComputedStyle(n).opacity),'1');
    assert.deepEqual((await state(moved)).wardrobe.accessories,['infinityGlasses']);
    await moved.context().close();
    const foley=[];
    for(const [id,chime,matching] of [
      ['infinityGlasses','gold.mp3',[['latch.mp3',62],['hinge.mp3',137],['gold.mp3',467],['seat.mp3',687]]],
      ['prismGlasses','spectrum.mp3',[['latch.mp3',90],['opal-charge.mp3',156],['hinge.mp3',278],['spectrum.mp3',746],['seat.mp3',1112]]]
    ]){
    const audible=await setup({sound:true,researchUnits:270,wardrobe:{pendingAccessory:id,pendingAccessoryTaps:2}},{width:390,height:844});
    await audible.emulateMedia({reducedMotion:'no-preference'});await open(audible);await phase(audible,'tapping');
    await audible.evaluate(()=>{
      window.__foley=[];
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(...args){
        const src=this.currentSrc||this.src;
        if(src?.includes('/audio/wardrobe/')){
          const app=document.querySelector('.wardrobe-appliance');
          const animation=app.querySelector('.wardrobe-capsule-top').getAnimations().at(-1);
          window.__foley.push([new URL(src).pathname.split('/').pop(),animation?.currentTime,app.dataset.phase,performance.now()]);
        }
        return play.apply(this,args);
      };
    });
    await audible.locator('#wardrobeTapCase').tap();await phase(audible,'reveal');
    await audible.waitForFunction(()=>window.__foley.some(([cue])=>cue==='seat.mp3'));
    const beats=await audible.evaluate(()=>window.__foley);
    foley.push({id,beats});
    for(const [name,expected] of matching){
      const samples=beats.filter(([cue])=>cue===name);
      assert.equal(samples.length,1,JSON.stringify(beats));
      assert(Math.abs(samples[0][1]-expected)<=43,JSON.stringify({name,expected,samples}));
    }
    assert.equal(beats.find(([cue])=>cue===chime)[2],'reveal','Rarity chime and prize are published on the same frame');
    await audible.context().close();
    }
    assert.deepEqual(errors,[]);
    fs.writeFileSync(`${out}/checks.json`,JSON.stringify({measurements,tiers,foley,errors,chromium:browser.version()},null,2));
    console.log(`Wardrobe: ${sizes.length} viewports, labels and no locked fitting, tabs and focus, one debit, pending save through reload, claim, equip/remove, legacy save, no funds, full collection, five reveal rarities and capsule-opening phases, reduced motion and no browser errors.`);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

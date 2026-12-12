/* Run against the assembled game or source using QA_URL. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const url=process.env.QA_URL||'http://127.0.0.1:8795/';
const output=process.env.QA_OUT||'outputs/wardrobe-fitting-enamel';
const entries={round:'common',flowerCrown:'rare',moustache:'epic',royalCirclet:'legendary',prismGlasses:'prismatic'};
(async()=>{
  fs.mkdirSync(output,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,ignoreDefaultArgs:['--hide-scrollbars']});
  try {
    for(const [width,height,touch] of [[390,844,true],[320,568,true],[1280,900,false],[844,390,true]]){
      if(process.env.WIDTH&&+process.env.WIDTH!==width)continue;
      const recording=Boolean(process.env.RECORD&&width===390);
      const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:recording?'no-preference':'reduce',
        ...(recording?{recordVideo:{dir:output,size:{width,height}}}:{})});
      await ctx.addInitScript(ids=>localStorage.setItem('slime_feed_and_fall_save',JSON.stringify({
        schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},
        unlockedMutations:['fire'],mutationLevels:{fire:2},activeMutationPool:['fire'],researchUnits:300,sound:false,
        wardrobe:{accessories:ids}
      })),Object.keys(entries));
      const page=await ctx.newPage(),errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      await page.goto(url);
      await page.locator('#wardrobeBtn').click();
      const detail=page.locator('.wardrobe-detail'),status=page.locator('.wardrobe-preview-status');
      const read=()=>detail.evaluate(el=>{
        const art=el.querySelector('.wardrobe-detail-art'),img=art.querySelector('img'),label=el.querySelector('h3');
        const rect=el.getBoundingClientRect();
        return {key:el.dataset.rarity,shell:getComputedStyle(el).backgroundImage,well:getComputedStyle(art).backgroundImage,
          filter:getComputedStyle(img).filter,ink:getComputedStyle(label).color,locked:el.classList.contains('is-locked'),
          width:rect.width,height:rect.height};
      });
      const shells=new Set(),wells=new Set(),boxes=[];
      for(const [id,tier] of Object.entries(entries)){
        await page.locator('[data-item='+id+']').click();
        const match=await read();
        assert.equal(match.key,tier);
        assert.equal(match.locked,false);
        assert.equal(match.filter,'none','Do not recolour accessory art');
        assert.equal(await status.innerText(),'Примерка');
        assert.equal(await page.locator('#wardrobeEquip').isEnabled(),true);
        shells.add(match.shell);wells.add(match.well);boxes.push([match.width,match.height]);
        const plate=await status.evaluate(el=>{
          const frame=el.closest('.wardrobe-scene').getBoundingClientRect(),pill=el.getBoundingClientRect();
          return {width:pill.width,frame:frame.width,center:pill.x+pill.width/2-frame.x-frame.width/2,paint:getComputedStyle(el).backgroundImage};
        });
        assert(plate.width<plate.frame*.75&&Math.abs(plate.center)<1&&plate.paint.includes('gradient'),JSON.stringify(plate));
        if(tier==='rare')await page.screenshot({path:output+'/fitting-'+width+'.png'});
        if(recording)await page.waitForTimeout(1000);
      }
      assert.equal(shells.size,5,'All five detail plates have distinct palettes');
      assert.equal(wells.size,5,'All five wells have distinct palettes');
      assert(boxes.every(([w,h])=>Math.abs(w-boxes[0][0])<1&&Math.abs(h-boxes[0][1])<1),'Inspection does not reflow the panel');
      await page.locator('[data-item=pirate]').click();
      const locked=await read();
      assert.equal(locked.locked,true);
      assert.equal(locked.filter,'grayscale(1)');
      assert(!shells.has(locked.shell));
      assert.equal(await status.innerText(),'Аксессуар закрыт');
      assert.equal(await page.locator('#wardrobeEquip').isDisabled(),true);
      await page.locator('[data-item=flowerCrown]').click();
      await page.locator('#wardrobeEquip').click();
      assert.equal(await status.innerText(),'На слайме');
      await page.locator('#wardrobeEquip').click();
      assert.equal(await page.locator('#wardrobeEquip').innerText(),'Надеть');
      assert.deepEqual(errors,[]);
      console.log(width,height,'PASS',shells.size,'palettes, preview, equip and locked');
      const video=page.video();
      await ctx.close();
      if(video)console.log(await video.path());
    }
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});

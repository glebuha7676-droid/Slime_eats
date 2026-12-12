/* Verify the native scrollbar and decorative hint share an axis in the real wardrobe. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const url=process.env.QA_URL||'http://127.0.0.1:8795/';
const output=process.env.QA_OUT||'outputs/wardrobe-scroll-hint';
const viewports=[[1280,900,false],[390,844,true],[320,568,true],[844,390,true]];
(async()=>{
  fs.mkdirSync(output,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,ignoreDefaultArgs:['--hide-scrollbars']});
  try {
    for(const [width,height,touch] of viewports){
      const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
      await ctx.addInitScript(()=>localStorage.setItem('slime_feed_and_fall_save',JSON.stringify({
        schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},
        unlockedMutations:['fire'],mutationLevels:{fire:2},activeMutationPool:['fire'],researchUnits:300,sound:false
      })));
      const page=await ctx.newPage(),errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      await page.goto(url);
      await page.locator('#wardrobeBtn').click();
      const grid=page.locator('.wardrobe-grid-scroll'),hint=page.locator('.wardrobe-scroll-hint');
      const read=()=>grid.evaluate(el=>{
        const area=el.getBoundingClientRect(),hint=el.parentElement.querySelector('.wardrobe-scroll-hint').getBoundingClientRect();
        const gutter=el.offsetWidth-el.clientWidth;
        const axis=area.right-(gutter||9)*area.width/el.offsetWidth/2;
        return {offset:hint.x+hint.width/2-axis,gutter,width:hint.width};
      });
      await grid.waitFor({state:'visible'});
      if(await grid.evaluate(el=>el.scrollHeight-el.clientHeight<=3)){
        assert.equal(width,844,'The regular gallery has more rows to scroll');
        await hint.waitFor({state:'hidden'});
        assert.deepEqual(errors,[]);
        console.log(width,height,'PASS, hint hidden when all rows fit');
        await ctx.close();
        continue;
      }
      await hint.waitFor({state:'visible'});
      const initial=await read();
      assert(initial.width>0&&Math.abs(initial.offset)<1.1,JSON.stringify({width,height,initial}));
      await page.screenshot({path:output+'/wardrobe-axis-'+width+'.png'});
      await grid.evaluate(el=>{el.scrollTop=el.scrollHeight;});
      await hint.waitFor({state:'hidden'});
      await grid.evaluate(el=>{el.scrollTop=0;});
      await hint.waitFor({state:'visible'});
      assert(Math.abs((await read()).offset)<1.1);
      if(!touch){
        await page.setViewportSize({width:980,height:740});
        await page.waitForFunction(()=>{
          const el=document.querySelector('.wardrobe-grid-scroll'),hint=document.querySelector('.wardrobe-scroll-hint');
          if(!el||hint.hidden)return false;
          const a=el.getBoundingClientRect(),h=hint.getBoundingClientRect();
          return Math.abs(h.x+h.width/2-(a.right-((el.offsetWidth-el.clientWidth)||9)*a.width/el.offsetWidth/2))<1.1;
        });
      }
      assert.deepEqual(errors,[]);
      console.log(width,height,'PASS',initial);
      await ctx.close();
    }
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});

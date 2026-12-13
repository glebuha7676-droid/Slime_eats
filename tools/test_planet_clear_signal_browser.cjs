const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const dest=process.env.QA_OUTPUT||'/tmp/planet-signal-media';
fs.mkdirSync(dest,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined});
 try{
   for(const [w,h] of [[320,568],[390,844],[1280,900]]){
     const p=await browser.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'});
     const errors=[];p.on('pageerror',err=>errors.push(err.message));
     await p.addInitScript(()=>localStorage.setItem('slime_feed_and_fall_save',JSON.stringify({
       schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},world:1,
       planetCampaign:{cores:{home:0},selected:'home',unlocked:['home']},
       unlockedMutations:['fire'],mutationLevels:{fire:1},activeMutationPool:['fire'],researchUnits:300,sound:false
     })));
     await p.goto(process.env.QA_URL||'http://127.0.0.1:8910/');
     const cleared=p.locator('.planet-cleared-status');
     await cleared.waitFor();
     assert.equal(await cleared.innerText(),'Планета очищена');
     assert.equal(await cleared.locator('svg path').count(),1);
     assert(await p.locator('.planet-core').isHidden());
     const gift=p.locator('.header-rewards-btn');
     const dot=gift.locator('.rewards-notification');
     await dot.waitFor();
     const g=await gift.boundingBox(),d=await dot.boundingBox();
     const rim=g.x+g.width;
     assert(d.width>=8&&d.width<=10&&d.x<rim&&d.x+d.width>=rim+2&&d.y>=g.y&&d.y<g.y+8);
     const icon=await gift.locator('img').boundingBox();
     assert(d.x>icon.x+icon.width-2,JSON.stringify({d,icon,g}));
     assert.equal(await gift.evaluate(el=>getComputedStyle(el).overflow),'visible');
     assert.match(await gift.getAttribute('aria-label'),/доступна бесплатная награда/);
     await p.screenshot({path:dest+'/home-'+w+'.png'});
     if(w===390){
       await cleared.screenshot({path:dest+'/cleared.png'});
       await p.screenshot({path:dest+'/gift.png',clip:{
         x:Math.floor(g.x-6),y:Math.floor(g.y-4),width:Math.ceil(g.width+14),height:Math.ceil(g.height+8)
       }});
       await gift.click();await p.locator('.rewards-hub').waitFor();
     }
     assert.deepEqual(errors,[]);
     console.log(w,h,'PASS',d.width,'px badge, status and Gifts');
     await p.close();
   }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

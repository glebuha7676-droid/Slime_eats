const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const base=process.env.QA_URL||'http://127.0.0.1:8790/';
const browserPath=process.env.CHROMIUM_PATH;
(async()=>{
  const browser=await chromium.launch({executablePath:browserPath,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
  try {
    for(const config of [{width:390,height:844,mobile:true},{width:1280,height:900},{width:320,height:568,mobile:true,reduce:true}]){
      const ctx=await browser.newContext({viewport:{width:config.width,height:config.height},hasTouch:!!config.mobile,isMobile:!!config.mobile,reducedMotion:config.reduce?'reduce':'no-preference'});
      await ctx.addInitScript(()=>{
        localStorage.setItem('slime_feed_and_fall_save',JSON.stringify({schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},world:1,unlockedMutations:['fire'],mutationLevels:{fire:1},activeMutationPool:['fire'],sound:true}));
        window.YaGames={init:async()=>({environment:{i18n:{lang:'ru'}},getStorage:async()=>localStorage,getPlayer:async()=>null, features:{LoadingAPI:{ready(){}},GameplayAPI:{start(){},stop(){}}}})};
        window.qa={gloves:0,hearts:0,phrases:[],sounds:[],fingers:[]};
        const draw=CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage=function(image,...rest){
          if(this.canvas.closest('#slime')){
            const src=image?.src||'';
            if(src.includes('petpet-grip'))qa.gloves++;
            if(src.includes('heart-jelly'))qa.hearts++;
            if(src.includes('tutorial-pointer')) {
              const t=this.getTransform();
              qa.fingers.push([performance.now(),t.a,t.b,t.e/this.canvas.width]);
            }
          }
          return draw.call(this,image,...rest);
        };
        const fill=CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText=function(text,...rest){
          if(this.canvas.closest('#slime')&&/Ой|Щекотно|Пальчик|кнопоч|погладь/i.test(text))qa.phrases.push(text);
          return fill.call(this,text,...rest);
        };
        const play=HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play=function(){if(this.src.includes('/arcade-foley/slime-'))qa.sounds.push(this.src);return play.call(this);};
      });
      const p=await ctx.newPage(),errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.goto(base);
      await p.waitForFunction(()=>document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
      const slime=p.locator('#slime');
      const box=await slime.boundingBox(),x=box.x+box.width*.50,y=box.y+box.height*.52;
      const reaction=(kind)=>p.waitForFunction(k=>document.querySelector('#slime')?.dataset.reaction===k,kind,{timeout:2000});
      const tap=()=>config.mobile?p.touchscreen.tap(x,y):p.mouse.click(x,y);
      const cdp=await ctx.newCDPSession(p);
      const touch=(type,px,py)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x:px,y:py,id:5,radiusX:2,radiusY:2}]});
      if(config.mobile) await touch('touchStart',x,y); else {await p.mouse.move(x,y);await p.mouse.down();}
      await p.waitForTimeout(620);
      assert.equal(await slime.getAttribute('data-reaction'),null);
      if(config.mobile) await touch('touchEnd',x,y);else await p.mouse.up();
      assert.equal(await slime.getAttribute('data-reaction'),null);
      await tap();await reaction('surprised');
      assert.equal((await p.evaluate(()=>qa)).gloves,0);
      assert((await p.evaluate(()=>qa)).fingers.length>0,'original pointing finger is visible for taps');
      assert.equal((await p.evaluate(()=>qa)).hearts,0);
      for(let i=0;i<3;i++){await p.waitForTimeout(130);await tap();}
      await reaction('annoyed');
      for(let i=0;i<4;i++){await p.waitForTimeout(130);await tap();}
      await reaction('scolding');
      await p.waitForFunction(()=>qa.phrases.includes('Пальчик, отдыхай!'));
      const pokeFrames=await p.evaluate(()=>qa.fingers);
      assert(pokeFrames.some(f=>f[3]<.39)&&pokeFrames.some(f=>f[3]>.61),'tapping same spot still approaches from both sides');
      assert(new Set(pokeFrames.map(f=>Math.round(Math.atan2(f[2],f[1])*10))).size>=3,'three or more distinct angles');
      if(process.env.QA_OUT&&config.width===390)await p.screenshot({path:process.env.QA_OUT+'/slime-scolds.png'});
      const tapLog=await p.evaluate(()=>qa.sounds.map(s=>s.split('/').at(-1).split('?')[0]));
      assert(tapLog.includes('slime-poke.ogg')&&tapLog.includes('slime-grump.ogg')&&tapLog.includes('slime-scold.ogg'),JSON.stringify(tapLog));
      const initialGlove=(await p.evaluate(()=>qa)).gloves;
      if(config.mobile) await touch('touchStart',x,y); else {await p.mouse.move(x,y);await p.mouse.down();}
      for(let i=0;i<21;i++){
        const px=x+Math.sin(i*.65)*box.width*.34,py=y+Math.cos(i*.65)*box.height*.14;
        if(config.mobile) await touch('touchMove',px,py);else await p.mouse.move(px,py);
        await p.waitForTimeout(42);
      }
      await reaction('petting');
      await p.waitForFunction(()=>qa.hearts>0);
      const q=await p.evaluate(()=>qa);
      if(config.reduce)assert.equal(q.gloves,initialGlove);else assert(q.gloves>initialGlove);
      if(process.env.QA_OUT&&config.width===390)await p.screenshot({path:process.env.QA_OUT+'/slime-petting.png'});
      if(config.mobile) await touch('touchEnd',x,y);else await p.mouse.up();
      await p.waitForFunction(()=>!document.querySelector('#slime')?.dataset.reaction,null,{timeout:3500});
      await slime.focus();
      await p.keyboard.press('Enter');await reaction('surprised');
      assert.deepEqual(errors,[]);
      console.log(config.width+'x'+config.height,JSON.stringify({scold:q.phrases.find(s=>s.includes('Пальчик')),gloveFrames:q.gloves,heartFrames:q.hearts}));
      await ctx.close();
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

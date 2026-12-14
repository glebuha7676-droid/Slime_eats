const assert=require('node:assert/strict'),fs=require('fs');const {chromium}=require('playwright');
const address=process.env.FACE_URL||'http://127.0.0.1:8763/';
const key='slime_feed_and_fall_save';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 const cases=process.env.FULL?[{width:1280,height:840},{width:390,height:844},{width:320,height:568}]:[{width:1280,height:840}];
 try{
 for(const view of cases){
  const page=await browser.newPage({viewport:view,deviceScaleFactor:1,isMobile:view.width<500,hasTouch:view.width<500});
  await page.addInitScript(key=>{
   localStorage.setItem(key,JSON.stringify({schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},world:1,unlockedMutations:['fire'],mutationLevels:{fire:3},activeMutationPool:['fire'],researchUnits:900,sound:false,wardrobe:{accessories:['animeFace','emojiFace','robloxFace','sigmaFace','catHeadphones']}}));
   const native=CanvasRenderingContext2D.prototype.drawImage;
   const frames=[];
   let current=null;
   CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
    if(this.canvas.id==='menuSlimeCanvas'&&window.captureFoodFace){
      const el=document.querySelector('#slime');
      const path=typeof image.src==='string'?new URL(image.src).pathname:'';
      const face=path.match(/\/(\w+)-(?:rig|brows-clean)\.webp$/)?.[1];
      if(face){
       if(!current)current={at:performance.now(),art:[],classes:el.className};
       current.art.push([face,args.slice(0,4),this.globalAlpha]);
      }else if(image instanceof HTMLCanvasElement&&args[0]===0&&args[1]===0&&image.width===260&&image.height===260){
       frames.push(current??{at:performance.now(),art:[],classes:el.className});current=null;
      }
    }
    return native.call(this,image,...args);
   };
   const fill=CanvasRenderingContext2D.prototype.fillRect, flashes=[];
   CanvasRenderingContext2D.prototype.fillRect=function(x,y,w,h){
    if(window.captureFoodFace&&this.globalCompositeOperation==='source-atop'&&this.fillStyle==='#ffffff'&&x===0&&y===0&&w===this.canvas.width&&h===this.canvas.height)
      flashes.push(this.globalAlpha);
    return fill.call(this,x,y,w,h);
   };
   window.readFoodFace=()=>({frames,flashes});
  },key);
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.goto(address,{timeout:60000});
  await page.waitForFunction(()=>document.documentElement.classList.contains('app-ready'),null,{timeout:55000});
  await page.locator('#wardrobeBtn').click();
  await page.locator('#wardrobeAccessoriesTab').click();
  await page.locator('[data-item=robloxFace]').click();
  await page.locator('#wardrobeEquip').click();
  await page.locator('#closePanelBtn').click();
  const offer=page.locator('#foodChoices [data-offer-index]').first();
  await offer.waitFor({state:'visible',timeout:20000});
  await page.evaluate(()=>window.captureFoodFace=true);
  await page.waitForTimeout(100);
  await offer.click();
  const slime=page.locator('#slime');
  await page.waitForFunction(()=>document.querySelector('#slime').classList.contains('chewing'),null,{timeout:5000});
  let folder=process.env.FACE_PROOF;if(folder){
   fs.mkdirSync(folder,{recursive:true});
   const box=await page.locator('#menuSlimeCanvas').boundingBox();
   await page.screenshot({path:folder+'/'+view.width+'-feeding.png',clip:box});
  }
  await page.waitForTimeout(1850);
  const {frames,flashes}=await page.evaluate(()=>window.readFoodFace());
  const feeding=frames.filter(f=>/\bchewing\b/.test(f.classes));
  const catching=frames.filter(f=>/\beat\b/.test(f.classes));
  const count=group=>group.filter(f=>f.art.some(([name,,alpha])=>name==='glam'&&alpha>.045)).length;
  const mouths=new Set(feeding.flatMap(f=>f.art.filter(([n,g])=>n==='glam'&&g[3]===84).map(([,g])=>JSON.stringify(g))));
  console.log(view.width,JSON.stringify({before:frames[0],catching:[count(catching),catching.length],feeding:[count(feeding),feeding.length],distinctMouths:mouths.size,whitePeak:Math.max(...flashes),reveal:frames.filter(f=>/form-discovering|mutation-evolving/.test(f.classes)).length,errors}));
  assert(feeding.length>=8,'Too few live feeding frames');
  assert.equal(count(feeding),feeding.length,'Every real chewing frame keeps the equipped face');
  assert(catching.length>=3&&count(catching)===catching.length,'Equipped face must stay visible approaching dish');
  assert(mouths.size>=2,'Mouth must animate while feeding');
  assert(flashes.length>0&&Math.max(...flashes)<=.27,'Transformation flash must not erase the selected face');
  assert.deepEqual(errors,[]);
  await page.close();
 }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

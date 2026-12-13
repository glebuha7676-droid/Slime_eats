/* Run against the packed release: CHROME_BIN=... node tools/test_mine_readiness_browser.cjs URL */
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=process.argv[2]||'http://127.0.0.1:8153/';
const baseline=process.argv.includes('--baseline');
const delayed=!baseline&&!fs.readFileSync('index.html','utf8').includes('boot-loader.js?v=full-boot-');
const seedHook=fs.readFileSync('tools/test_home_console_browser.cjs','utf8').match(/const hook=`([\s\S]*?)`;/)[1];
const hook=seedHook+`window.__mineReadiness={
 stage(id,worldId){
   __consoleQA.home(id,3);
   save.planetCampaign=PLANETS.normalize({unlocked:PLANETS.ids,selected:PLANETS.forWorld(1).id});
   session.foods=[foodForMutation(id,3)];recalcStats();
   selectHomePlanet(PLANETS.forWorld(worldId).id);
 },
 state(){return {world:run?.worldId, screen:document.body.dataset.screen,
   pending:menuLaunchInProgress, art:run && Object.values(WORLD_SPRITES[run.worldId]).every(x=>x.complete&&x.naturalWidth)};},
 bench(){
   if(!run)throw Error('No run');
   run.paused=true;cancelAnimationFrame(run.animationId);
   run.rowCount=180;
   run.blocks=Array.from({length:run.rowCount*run.columns},(_,id)=>{
     const row=Math.floor(id/run.columns),col=id%run.columns,cell=run.cellSize;
     return {id,row,col,x:col*cell,y:285+row*cell,w:cell,h:cell,hp:3,maxHp:3,
       tier:'hard',dead:false};
   });
   indexRunBlocks();
   const center=run.blocks[80*run.columns+1];
   const before=performance.now();
   for(let i=0;i<1000;i++)explodeAt(center.x,center.y,2);
   const elapsed=performance.now()-before;
   const hit=explodeGridArea(center);
   return {elapsed, destroyed:hit.destroyed, eligible:run.blocks.filter(b=>b.dead).map(b=>b.id),
     expected:run.blocks.filter(b=>b!==center&&Math.abs(center.row-b.row)<=1&&Math.abs(center.col-b.col)<=1).map(b=>b.id)};
 }
};`;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox']});
 try{
 for (const [width,height,world,form,retry] of [[320,568,3,'frost',false],[390,844,4,'fire',true],[1280,900,5,'electric',false]]){
  const c=await browser.newContext({viewport:{width,height},hasTouch:width<500,isMobile:width<500,deviceScaleFactor:1});
  const p=await c.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/game-runtime.js?*',async r=>{
    const response=await r.fetch(),text=await response.text();
    const body=text.replace('  init().catch(error => {',()=>hook+'  init().catch(error => {');
    assert.notEqual(body,text);
    await r.fulfill({response,body});
  });
  const dir={3:'candy',4:'magma',5:'sky'}[world];
  let release,seen=0;
  let delay=new Promise(resolve=>{release=resolve;});
  let fail=retry;
  if(delayed)await p.route(new RegExp('/worlds/'+dir+'/blocks/normal\\.webp'),async r=>{
    seen++;
    await delay;
    if(fail){fail=false;return r.abort();}
    await r.continue();
  });
  await p.goto(url);
  await p.waitForFunction(()=>window.SlimeGameDebug&&document.documentElement.classList.contains('app-ready'));
  await p.evaluate(({world,form})=>__mineReadiness.stage(form,world),{world,form});
  await p.locator('#worldStartBtn').click();
  if(delayed)await p.waitForTimeout(1400);
  const waiting=await p.evaluate(()=>__mineReadiness.state());
  if(delayed){
    assert(seen>0);
    assert.equal(waiting.screen,'home');
    assert.equal(waiting.pending,true);
    release();
  }
  if(delayed&&retry){
    await p.waitForFunction(()=>!__mineReadiness.state().pending);
    assert.equal(await p.evaluate(()=>__mineReadiness.state().screen),'home');
    await p.locator('#worldStartBtn').click();
  }
  await p.waitForFunction(()=>__mineReadiness.state().screen==='drop');
  const landed=await p.evaluate(()=>__mineReadiness.state());
  assert.equal(landed.world,world);
  if(!baseline)assert.equal(landed.art,true);
  const local=await p.evaluate(()=>__mineReadiness.bench());
  assert.equal(local.destroyed,8);
  assert.deepEqual(local.eligible,local.expected);
  assert.deepEqual(errors,[]);
  console.log({viewport:[width,height],world,form,requests:seen,retry:delayed&&retry,waiting,landed,localBlastMs:local.elapsed});
  await c.close();
 }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

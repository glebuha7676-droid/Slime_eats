/* CHROME_BIN=… node tools/test_full_asset_boot_browser.cjs [hosted URL] */
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve('dist/yandex');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp',
 '.png':'image/png','.wav':'audio/wav','.ogg':'audio/ogg','.mp3':'audio/mpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
let release,waiting=false,uploads=0;
const held = new Promise(resolve=>{release=resolve;});
const external=process.argv[2];
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 let file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
 if(file===root)file=path.join(root,'index.html');
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 if(url.searchParams.has('slime-release')){
   uploads++;
   if(url.pathname==='/assets/worlds/magma/blocks/normal.webp'){waiting=true;await held;}
 }
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream',
  'Content-Length':fs.statSync(file).size});
 fs.createReadStream(file).pipe(res);
});
const seed=fs.readFileSync('tools/test_home_console_browser.cjs','utf8').match(/const hook=`([\s\S]*?)`;/)[1];
const hook=seed+`window.__bootQA={
 setup(id){
   __consoleQA.home('fire',3);
   save.planetCampaign=PLANETS.normalize({unlocked:PLANETS.ids,selected:PLANETS.forWorld(1).id});
   session.foods=[foodForMutation('fire',3)];recalcStats();
   selectHomePlanet(PLANETS.forWorld(id).id);
 },
 state(){return {world:run?.worldId,screen:document.body.dataset.screen,
   loaded:run && Object.values(WORLD_SPRITES[run.worldId]).every(x=>x.complete&&x.naturalWidth)};}
};`;
(async()=>{
 if(!external)await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url=external||('http://127.0.0.1:'+server.address().port+'/');
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 try{
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await c.addInitScript(()=>{
    window.__ready=0;
    window.YaGames={init:async()=>({environment:{i18n:{lang:'ru'}},getStorage:async()=>localStorage,getPlayer:async()=>null,features:{
      LoadingAPI:{ready(){window.__ready++;}},GameplayAPI:{start(){},stop(){}}
    }})};
  });
  const p=await c.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/game-runtime.js?*',async r=>{
    const response=await r.fetch(),text=await response.text();
    const body=text.replace('  init().catch(error => {',()=>hook+'  init().catch(error => {');
    assert.notEqual(body,text);
    await r.fulfill({response,body});
  });
  await p.goto(url,{waitUntil:'domcontentloaded'});
  if(!external) {
    for(let i=0;!waiting&&i<200;i++)await new Promise(r=>setTimeout(r,45));
    assert(waiting,'Reached the deliberately stalled asset from a different planet');
    const before=await p.evaluate(()=>({hidden:document.querySelector('#bootScreen').hidden,ready:window.__ready}));
    assert.deepEqual(before,{hidden:false,ready:0});
    release();
  }
  await p.waitForFunction(()=>window.SlimeGameDebug&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
  const first=await p.evaluate(async()=>{
    const s=document.documentElement.dataset;
    const cache=await caches.open('slime-game-assets:'+new URL('./',document.baseURI).pathname+':'+SlimeBootManifest.release);
    return {assets:+s.bootAssets,bytes:+s.bootBytes,ms:+s.bootMs,kind:s.bootAssetCache,entries:(await cache.keys()).length,
      expected:SlimeBootManifest.assets.length,ready:window.__ready};
  });
  assert.equal(first.kind,'worker');
  assert.equal(first.assets,first.expected);
  assert.equal(first.entries,first.expected);
  assert(first.bytes>30000000);
  assert.equal(first.ready,1);
  const completedRequests=uploads;
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.SlimeGameDebug&&document.documentElement.classList.contains('app-ready'),null,{timeout:25000});
  const repeat=await p.evaluate(()=>Number(document.documentElement.dataset.bootMs));
  assert.equal(uploads,completedRequests,'No asset preload redownloads in a warm session');
  await c.setOffline(true);
  const requests=await p.evaluate(async()=>{
    const paths=['assets/worlds/magma/blocks/normal.webp?v=mine-art-1','assets/worlds/sky/hazards/gravity-stabilizer.webp?art=grape1&v=20261022-v700',
      'assets/ui/wardrobe/reactive/animeFace.webp?test=version','assets/audio/coin.ogg?v=range-test'];
    return await Promise.all(paths.map(async (url,i)=>{
      const response=await fetch(url,i===3?{headers:{range:'bytes=0-63'}}:{});
      return [response.status,(await response.arrayBuffer()).byteLength];
    }));
  });
  assert(requests.slice(0,3).every(([status,bytes])=>status===200&&bytes>1000));
  assert.deepEqual(requests[3],[206,64]);
  for(const world of [1,3,4,5,6]){
    await p.evaluate(id=>__bootQA.setup(id),world);
    await p.locator('#worldStartBtn').click();
    await p.waitForFunction(()=>__bootQA.state().screen==='drop');
    assert.deepEqual(await p.evaluate(()=>__bootQA.state()),{world,screen:'drop',loaded:true});
  }
  assert.deepEqual(errors,[]);
  console.log({first,warmBootMs:repeat,networkAssetDownloads:completedRequests,offlineEntrances:[1,3,4,5,6],requests});
  await c.close();
 }finally{await browser.close();if(!external)server.close();}
})().catch(err=>{release();server.close();console.error(err);process.exitCode=1;});

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const address=process.env.FACE_URL||'http://127.0.0.1:8760/';
const payload=fs.readFileSync(process.env.FACE_OLD_EMOJI).toString('base64');
const {createHash}=require('node:crypto');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const correct=hash(fs.readFileSync('assets/ui/wardrobe/faces/emoji-reactions-crosses.webp'));
assert.notEqual(correct,hash(Buffer.from(payload,'base64')));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  await page.route(address+'face-cache-fixture.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Asset cache regression</title>'}));
  await page.goto(address+'face-cache-fixture.html');
  await page.evaluate(async payload=>{
   const revision='old-face-art';
   await navigator.serviceWorker.register('asset-cache-sw.js?rev='+revision);
   const dir=new URL('.',location.href).pathname;
   const cache=await caches.open('slime-game-assets:'+dir+':'+revision);
   const old=Uint8Array.from(atob(payload),c=>c.charCodeAt(0));
   await cache.put(new URL('assets/ui/wardrobe/faces/emoji-rig.webp',location.href),
       new Response(old,{headers:{'Content-Type':'image/webp'}}));
   await navigator.serviceWorker.ready;
  },payload);
  await page.waitForFunction(()=>navigator.serviceWorker.controller);
  // Confirm the exact failure path: a versioned query on the old filename STILL returns the old bytes.
  const old=await page.evaluate(async()=>Array.from(new Uint8Array(await (await fetch('assets/ui/wardrobe/faces/emoji-rig.webp?v=some-new-version')).arrayBuffer())));
  assert.equal(hash(Buffer.from(old)),hash(Buffer.from(payload,'base64')));
  for(const route of ['preview/faces/','preview/face-studio/']){
   const responses=[];
   const onResponse=async r=>{if(r.url().includes('emoji-reactions-crosses.webp'))responses.push(r);};
   page.on('response',onResponse);
   await page.goto(address+route);
   await page.waitForFunction(()=>document.documentElement.dataset.ready==='true'&&navigator.serviceWorker.controller);
   const sources=await page.locator('script[src]').evaluateAll(nodes=>nodes.map(el=>el.getAttribute('src')));
   assert(sources.some(s=>/^preview\/face-studio\/renderer-[a-f0-9]{16}\.js$/.test(s)), 'Renderer must have an immutable URL');
   await page.locator('#face').selectOption('emojiFace');
   await page.waitForFunction(()=>document.getElementById('look').textContent==='Эмодзи-лицо');
   await page.locator('[data-do=chewing]').click();
   await page.waitForFunction(()=>document.getElementById('reaction').textContent==='Жуёт');
   assert.equal(responses.length,1);
   assert.equal(hash(await responses[0].body()),correct,'Stand must render the approved art under an old worker');
   page.off('response',onResponse);
  }
  console.log('Both stand URLs used the approved emoji bytes despite a controlling service worker with the rejected art cached.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

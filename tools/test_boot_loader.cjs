const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const loader = fs.readFileSync(path.join(root, 'js/core/boot-loader.js'), 'utf8');
async function scenario(broken = '') {
  let announced = 0, decoded=[];
  const elements = new Map();
  for (const id of ['bootScreen','bootFill','bootPercent','bootStatus','bootRetry']) elements.set(id,{style:{},dataset:{},textContent:'',hidden:false,setAttribute(){},addEventListener(){}});
  const image = (id,{hidden=false,lazy=false,missing=false}={}) => ({
    complete:true,naturalWidth:missing?0:512,loading:lazy?'lazy':'eager',getAttribute:()=> `assets/${id}.webp`,
    closest:()=>hidden?{}:null,decode:async()=>{decoded.push(id);}
  });
  const context = {console:{error(){}},setTimeout,clearTimeout,
    performance:{now:()=>10},location:{reload(){}},
    document:{images:[image('home',{missing:broken==='home'}),image('hidden-menu',{hidden:true}),
      image('lazy-finish',{lazy:true})],getElementById:id=>elements.get(id),documentElement:{dataset:{},classList:{add(){},remove(){}}}},
    requestAnimationFrame:callback=>setImmediate(callback),
    fetch:async()=>{throw new Error('No catalog-wide fetch belongs on the startup path');},
    window:{SlimeBootManifest:{revision:'test',assets:broken==='manifest'?[]:[
      {url:'assets/home.webp',bytes:10},{url:'assets/alternate-mutation.webp',bytes:1000},
      {url:'assets/audio/music/title.ogg',bytes:1000}
    ]},addEventListener(){},SlimeAvatarRenderer:{whenReady:async id=>{assert.equal(id,'pilot');decoded.push('avatar');}},
    MenuPetpet:{whenReady:async()=>{decoded.push('glove');}}}
  };
  vm.runInNewContext(loader, context);
  const api=context.window.SlimeBootLoader;
  const platform={ready:()=>{assert.equal(decoded.length,4);announced++;}};
  if (broken) {
    await assert.rejects(api.finish(platform,[image('selected-mine')],{accessory:'pilot'}));
    assert.equal(announced,0,'Never report SDK ready after a critical resource failure');
    assert.equal(elements.get('bootScreen').hidden,false);
    assert.equal(elements.get('bootRetry').hidden,false);
    assert.equal(elements.get('bootScreen').dataset.state,'error');
  } else {
    assert.equal(announced,0);
    const mine=image('selected-mine');
    await Promise.all([api.finish(platform,[mine,mine],{accessory:'pilot'}),api.finish(platform,[mine],{accessory:'pilot'})]);
    assert.deepEqual(decoded.sort(),['avatar','glove','home','selected-mine']);
    assert.equal(elements.get('bootPercent').textContent,'100%');
    assert.equal(elements.get('bootScreen').hidden,true);
    await api.finish(platform);
    assert.equal(announced,1,'Finishing startup is idempotent');
  }
}
async function platformScenario() {
  let ready=0,start=0,stop=0;
  const callbacks={};
  const context={setTimeout,clearTimeout,document:{documentElement:{dataset:{}}},window:{
    location:{hostname:'localhost'},localStorage:{},
    YaGames:{init:async()=>({environment:{i18n:{lang:'ru'}},getStorage:async()=>({}),getPlayer:async options=>{assert.equal(options.scopes,false);return null;},
      features:{LoadingAPI:{ready:()=>ready++},GameplayAPI:{start:()=>start++,stop:()=>stop++}},on:(name,callback)=>callbacks[name]=callback})}
  }};
  vm.runInNewContext(fs.readFileSync(path.join(root,'js/platform/yandex-platform.js'),'utf8'),context);
  const platform=await context.window.SlimeYandexReady;
  platform.ready();platform.ready();platform.gameplay.start();platform.gameplay.start();platform.gameplay.stop();platform.gameplay.stop();
  assert.deepEqual([ready,start,stop],[1,1,1]);
  assert.equal(context.document.documentElement.dataset.platformLanguage,'ru');
  let paused=false;
  platform.subscribe({onPause:()=>paused=true,onResume:()=>paused=false});
  callbacks.game_api_pause();assert.equal(paused,true);callbacks.game_api_resume();assert.equal(paused,false);
}
(async()=>{await scenario();await scenario('home');await scenario('manifest');await platformScenario();console.log('Boot: only first-view decoding, readiness once, retry on critical failure, SDK readiness, language and lifecycle passed');})().catch(error=>{console.error(error);process.exitCode=1;});

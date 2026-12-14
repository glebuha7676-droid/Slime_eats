/* Faces use two independently anchored channels. An expression never replaces
 * this cosmetic with the native face, and changing a mouth never moves eyes. */
(() => {
  'use strict';
  const tile={w:224,h:192,eye:108};
  const base='assets/ui/wardrobe/faces/';
  const configs={
    animeFace:{file:base+'anime-rig.webp',columns:3,w:1.55,eyes:.061,mouth:.365,mouthScale:1.14,map:{calm:0,blink:1,joy:2,power:3,poke:4,annoyed:5,scold:5,hurt:6,chew:7,chewEyes:0,content:8}},
    emojiFace:{file:base+'emoji-reactions-clean.webp',columns:3,w:1.43,eyes:.008,mouth:.365,nativeCheeks:false,detail:{tile:11,y:.282},anger:16,map:{calm:0,blink:1,joy:2,poke:3,annoyed:4,scold:5,hurt:6,chew:7,chewEyes:0,content:8,power:13,chewClosed:10,talkClosed:9,talkOpen:5,expect:12}},
    robloxFace:{file:base+'glam-brows-clean.webp',columns:2,w:1.48,eyes:.055,mouth:.460,mouthScale:.94,map:{calm:0,blink:1,chew:2,chewEyes:0,chewClosed:6,poke:3,annoyed:4,scold:4,talkOpen:5,hurt:7,expect:3}},
    sigmaFace:{file:base+'sigma-portraits-soft.webp',columns:3,w:1.64,eyes:.016,mouth:.586,nativeCheeks:false,whole:true,map:{calm:0,blink:1,chew:2,chewClosed:5,poke:3,hurt:7,annoyed:4,scold:4,talkOpen:6,joy:8,content:8,power:4,expect:9}}
  };
  const assets=new Map(),timeline=new WeakMap();
  const mq=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
  const owned=id=>Object.hasOwn(configs,id);
  const event={
    focused:'calm',idle:'calm',
    // Legacy "hungry" is emitted during a dish throw, not a hunger system.
    anticipating:'expect',hungry:'expect',chewing:'chew',savoring:'content',
    petting:'content',pleased:'content',joy:'joy',surprised:'poke',
    annoyed:'annoyed',scolding:'scold',hurt:'hurt',impact:'impact',power:'power'
  };
  const semantic=e=>event[e]||'calm';
  function preload(id){
    if(!owned(id))return;
    if(!assets.has(id)){
      const image=new Image(),ref={image,ready:false};assets.set(id,ref);
      image.decoding='async';
      ref.done=new Promise(resolve=>{
        image.onload=()=>{ref.ready=true;resolve([true]);};
        image.onerror=()=>resolve([false]);
        image.src=window.SlimeGameAssets.versionedAsset(configs[id].file);
      });
    }
    return assets.get(id).done;
  }
  function frame(id,state){
    const map=configs[id].map;
    if(state==='scold')return map.scold??map.annoyed??map.poke??map.calm;
    if(state==='impact')return map.hurt??map.poke??map.calm;
    if(state==='expect')return map.expect??map.poke??map.calm;
    return map[state]??map.calm;
  }
  function pose(ctx,id,o){
    preload(id);
    const now=o.timestamp||0,state=semantic(o.emotion);
    let list=timeline.get(ctx);
    if(!list){list=new Map();timeline.set(ctx,list);}
    let previous=list.get(id);
    if(!previous||now<previous.last||now-previous.last>350)previous={state,old:state,at:now,last:now};
    else if(previous.state!==state)previous={state,old:previous.state,at:now,last:now};
    previous.last=now;list.set(id,previous);
    // Always own both channels, including while its assets are loading.
    return {...previous,nativeEyes:0,nativeMouth:0,nativeCheeks:configs[id].nativeCheeks!==false};
  }
  function anchor(o,id){
    const f=o.cuteV2===false?.83:1,r=o.radius;
    const offset=o.cuteV2===false?-.123:0;
    const cfg=configs[id],eyesY=r*(cfg.eyes+offset);
    return {f,r,eyesY,mouthY:cfg.whole?eyesY+(150-tile.eye*.61)*r*cfg.w*f/tile.w:r*(cfg.mouth+offset)};
  }
  function paint(ctx,ref,cfg,i,eyes,x,y,unit,sx=1,sy=1){
    const h=eyes?tile.eye:tile.h-tile.eye;
    const px=i%cfg.columns*tile.w,py=Math.floor(i/cfg.columns)*tile.h+(eyes?0:tile.eye);
    const w=tile.w*unit*sx, hh=h*unit*sy;
    ctx.drawImage(ref.image,px,py,tile.w,h,x-w/2,y-(eyes?tile.eye*.61*unit*sy:hh/2),w,hh);
  }
  function draw(ctx,id,o,p){
    if(!p)return;
    const ref=assets.get(id),cfg=configs[id];
    if(!ref?.ready)return; // Never show a different character's face.
    const {r,f,eyesY,mouthY}=anchor(o,id), motion=!mq?.matches;
    const age=Math.max(0,o.timestamp-p.at), state=p.state;
    const snappy=state==='hurt'||state==='impact'||state==='poke'||state==='annoyed';
    const windowMs=snappy?77:132,phase=motion?clamp(age/windowMs):1;
    const mouthing=state==='chew'||state==='scold';
    const active=phase<.30&&!snappy&&!mouthing?p.old:state;
    const settle=phase<1&&!mouthing?Math.sin(phase*Math.PI)*.07:0;
    const closing=Math.max(o.blink?1:0,clamp(o.eyeClosure||0));
    const blink=closing>.70;
    const unit=r*cfg.w*f/tile.w;
    if(cfg.whole){
      // These expression plates are full paintings, not eye and mouth
      // layers. Switching mouth pose never overlays a second set of lips.
      let portrait=frame(id,active);
      if(active==='chew'){
        const ms=Number.isFinite(o.emotionTime)&&o.emotionTime>0?o.emotionTime:age;
        const cycle=clamp(o.chewCycleMs||210,130,320);
        portrait=motion&&(ms%cycle)/cycle<.42?cfg.map.chew:cfg.map.chewClosed;
      }else if(active==='scold'){
        const syllable=motion?(1-Math.cos(age/244*Math.PI*2))*.5:0;
        portrait=syllable>.56?cfg.map.talkOpen:cfg.map.scold;
      }else if(active==='poke'&&motion&&age>325)portrait=cfg.map.expect;
      else if((active==='hurt'||active==='impact')&&motion&&age>270)portrait=cfg.map.annoyed;
      // Paired art keeps the entire active expression outside the eyes identical.
      if(blink&&active!=='hurt'&&active!=='impact')portrait+=10;
      const sx=(portrait%cfg.columns)*tile.w,sy=Math.floor(portrait/cfg.columns)*tile.h;
      ctx.drawImage(ref.image,sx,sy,tile.w,tile.h,-tile.w*unit/2,eyesY-tile.eye*.61*unit,tile.w*unit,tile.h*unit);
      return;
    }
    const face=frame(id,active);
    const eyes=blink?cfg.map.blink:active==='chew'?(cfg.map.chewEyes??cfg.map.calm):face;
    const gazeX=clamp(o.gazeX||0,-1,1)*r*.035;
    const gazeY=clamp(o.gazeY||0,-1,1)*r*.022;
    // Face details have their own fixed anchor, unaffected by gaze, blink or jaw squash.
    const d=cfg.detail;
    if(d){
      const offset=o.cuteV2===false?-.123:0;
      paint(ctx,ref,cfg,d.tile,false,0,r*(d.y+offset),unit,d.scale??1);
    }
    paint(ctx,ref,cfg,eyes,true,gazeX,eyesY+gazeY,unit,1,blink?1:1-.51*closing-settle);
    let mouth=face, stretch=1;
    if(active==='chew'){
      const ms=Number.isFinite(o.emotionTime)&&o.emotionTime>0?o.emotionTime:age;
      const duration=clamp(o.chewCycleMs||210,130,320);
      const turn=motion?(ms%duration)/duration:.63;
      // Bite → press food closed → swallow. Keep neutral brows throughout.
      mouth=turn<.43?cfg.map.chew:(cfg.map.chewClosed??cfg.map.calm);
      const beat=(1+Math.cos(turn*Math.PI*2))*.5;
      stretch=turn<.43?.85+beat*.15:.91+beat*.09;
    }else if(active==='scold'){
      const talk=motion?(1-Math.cos(age/174*Math.PI*2))*.5:0;
      mouth=talk>.48?(cfg.map.talkOpen??cfg.map.chew):(cfg.map.talkClosed??frame(id,'scold'));
      stretch=talk>.48?.90+talk*.10:1;
    }else if(active==='expect'){
      stretch=.85;
    }
    paint(ctx,ref,cfg,mouth,false,0,mouthY,unit,(cfg.mouthScale??1)*(1+settle*.12),stretch);
    if(cfg.anger&&(state==='annoyed'||state==='scold')){
      const i=cfg.anger;
      // Manga mark: fast spring-in, then two small throbs above the temple.
      // Keep the color change isolated to this mark, never the slime's face.
      const rise=clamp(age/205);
      const pop=1+2.55*(rise-1)**3+1.55*(rise-1)**2;
      const beat=t=>Math.max(0,1-Math.abs(t));
      const pulse=motion?.10*(beat((age-315)/85)+beat((age-505)/103)):0;
      const size=r*f*.51*(motion?(.49+.51*pop+pulse):1);
      const x=r*f*.708,y=eyesY-r*f*.50;
      ctx.save();
      ctx.translate(x,y);
      if(motion)ctx.rotate(-.16*(1-rise)+.06*Math.sin(age*.028)*Math.max(0,1-age/530));
      ctx.drawImage(ref.image,i%cfg.columns*tile.w+80,Math.floor(i/cfg.columns)*tile.h+64,
        64,64,-size/2,-size/2,size,size);
      ctx.restore();
    }
  }
  window.SlimeFaceRig=Object.freeze({owned,preload,pose,draw,semantic,anchor});
})();

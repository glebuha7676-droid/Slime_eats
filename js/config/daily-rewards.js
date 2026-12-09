/* Reward rules are independent of the panel, animation and ad provider. */
(() => {
  'use strict';
  const DAILY = Object.freeze([10,15,20,25,30,40,60]);
  const WHEEL = Object.freeze([10,15,20,25,30,40,50,75]);
  const AD_LIMIT=2, AD_COOLDOWN=5*60*1000, SPIN_MS=4200;
  // Daily missions are an optional save field; previous gifts and free spins keep their own clocks.
  const TASKS=Object.freeze([
    Object.freeze({id:'depth',value:180,amount:4,title:'Спустись на 180 м',icon:'assets/ui/endless-depth.webp',unit:' м'}),
    Object.freeze({id:'blocks',value:35,amount:4,title:'Разбей 35 блоков',icon:'assets/ui/endless-score.webp',unit:''}),
    Object.freeze({id:'shards',value:18,amount:5,title:'Собери 18 осколков',icon:'assets/worlds/shared/ores/currency.webp',unit:''}),
    Object.freeze({id:'runs',value:2,amount:3,title:'Соверши 2 спуска глубже 40 м',icon:'assets/ui/endless-runs.webp',unit:''})
  ]);
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const integer=(v,fallback=0)=>Number.isFinite(+v)?Math.max(0,Math.floor(+v)):fallback;
  const dayKey=(now=Date.now())=>{const d=new Date(now);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
  const nextDay=now=>{const d=new Date(now);d.setHours(24,0,0,0);return d.getTime()};
  const legacyReady=key=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(key||''))return 0;
    const [y,m,d]=key.split('-').map(Number),time=new Date(y,m-1,d).getTime();
    return Number.isFinite(time)?nextDay(time):0;
  };
  const missionDate=key=>typeof key==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(key);
  function normalizeMissions(state){
    if(!missionDate(state?.day))return null;
    return {day:state.day,progress:Object.fromEntries(TASKS.map(task=>[task.id,clamp(integer(state.progress?.[task.id]),0,task.value)])),
      claimed:TASKS.filter(task=>Array.isArray(state.claimed)&&state.claimed.includes(task.id)).map(task=>task.id)};
  }
  function missionStatus(model,now=Date.now()){
    const today=dayKey(now),stored=model.missions;
    // Never rewind a claimed day after a clock correction or westbound travel.
    const state=stored?.day>=today?stored:{day:today,progress:{},claimed:[]};
    const [year,month,day]=state.day.split('-').map(Number);
    // Civil day index (not elapsed hours): stable through daylight-saving changes.
    const omitted=Math.floor(Date.UTC(year,month-1,day)/86400000)%TASKS.length;
    const tasks=TASKS.filter((_,index)=>index!==omitted).map(task=>{
      const progress=state.progress[task.id]||0,claimed=state.claimed.includes(task.id);
      return {...task,progress,claimed,ready:!claimed&&progress>=task.value};
    });
    const wait=Math.max(0,nextDay(new Date(year,month-1,day).getTime())-now);
    return {state,tasks,wait,ready:tasks.filter(task=>task.ready).length};
  }
  function recordMissions(model,run,now=Date.now()){
    if(!run||run.tutorialPhase||run.corePreview)return model;
    const {state,tasks}=missionStatus(model,now);
    const depth=integer(run.maxDepth),blocks=integer(run.blocksDestroyed),shards=integer(run.researchData);
    if(!depth&&!blocks&&!shards)return model;
    const increments={depth,blocks,shards,runs:+(depth>40)};
    const progress={...state.progress};
    let changed=false;
    for(const task of tasks){
      const next=Math.min(task.value,task.id==='depth'?Math.max(task.progress,depth):task.progress+increments[task.id]);
      if(next===task.progress)continue;
      progress[task.id]=next;changed=true;
    }
    return changed?{...model,missions:{...state,progress}}:model;
  }
  function claimMission(model,id,now=Date.now()){
    const {state,tasks}=missionStatus(model,now),task=tasks.find(entry=>entry.id===id);
    if(!task?.ready)return null;
    return {amount:task.amount,model:{...model,missions:{...state,claimed:[...state.claimed,id]}}};
  }
  function normalize(value,legacy={}){
    if(!value||value.version!==2)return {version:2,dailyClaimed:clamp(integer(legacy.dailyStreak),0,7),dailyReadyAt:legacyReady(legacy.lastDailyDate),wheelReadyAt:legacyReady(legacy.lastWheelDate),adDay:legacy.wheelAdDate||'',adSpins:clamp(integer(legacy.wheelAdSpins),0,2),adResetAt:legacyReady(legacy.wheelAdDate),adReadyAt:0,wheelAngle:0,lastPrize:null};
    return {version:2,dailyClaimed:clamp(integer(value.dailyClaimed),0,7),dailyReadyAt:integer(value.dailyReadyAt),wheelReadyAt:integer(value.wheelReadyAt),adDay:/^\d{4}-\d{2}-\d{2}$/.test(value.adDay||'')?value.adDay:'',adSpins:clamp(integer(value.adSpins),0,2),adResetAt:integer(value.adResetAt)||legacyReady(value.adDay),adReadyAt:integer(value.adReadyAt),wheelAngle:((+value.wheelAngle||0)%360+360)%360,
      ...(value.infinityUnlocked === true ? {infinityUnlocked:true,infinityEquipped:value.infinityEquipped===true} : {}),
      missions:normalizeMissions(value.missions),
      lastPrize:value.lastPrize&&[...DAILY,...WHEEL].includes(+value.lastPrize.amount)?{id:String(value.lastPrize.id||''),amount:+value.lastPrize.amount,kind:value.lastPrize.kind==='daily'?'daily':'wheel',at:integer(value.lastPrize.at)}:null};
  }
  function status(model,now=Date.now()){
    const dailyAvailable=now>=model.dailyReadyAt,freeAvailable=now>=model.wheelReadyAt;
    const day=dailyAvailable?model.dailyClaimed%7+1:Math.max(1,model.dailyClaimed);
    const adSpins=now>=(model.adResetAt||0)?0:model.adSpins;
    const adRemaining=AD_LIMIT-adSpins;
    return {dailyAvailable,freeAvailable,day,amount:DAILY[day-1],dailyWait:Math.max(0,model.dailyReadyAt-now),wheelWait:Math.max(0,model.wheelReadyAt-now),adRemaining,adWait:Math.max(0,model.adReadyAt-now),adAvailable:adRemaining>0&&now>=model.adReadyAt};
  }
  function claim(model,now=Date.now()){
    const s=status(model,now);if(!s.dailyAvailable)return null;
    const next={...model,dailyClaimed:s.day,dailyReadyAt:nextDay(now)};
    return {amount:s.amount,day:s.day,model:s.day===7?unlockInfinity(next):next};
  }
  function unlockInfinity(model){
    return model.infinityUnlocked?model:{...model,infinityUnlocked:true,infinityEquipped:false};
  }
  function reserve(model,source,now=Date.now()){
    const s=status(model,now);
    if(source==='free')return s.freeAvailable?{...model,wheelReadyAt:nextDay(now)}:null;
    if(source!=='ad'||!s.adAvailable)return null;
    return {...model,adDay:dayKey(now),adSpins:(now>=(model.adResetAt||0)?0:model.adSpins)+1,adResetAt:nextDay(now),adReadyAt:now+AD_COOLDOWN};
  }
  const mod=angle=>(angle%360+360)%360;
  function createSpin(index,{now=Date.now(),from=0,random=Math.random}={}){
    index=clamp(integer(index),0,WHEEL.length-1);
    const jitter=(clamp(random(),0,1)-.5)*14;
    const to=from+4*360+mod(-index*45+jitter-mod(from));
    return {version:2,id:`wheel-${now}-${index}-${Math.floor(random()*1e6)}`,rewardIndex:index,amount:WHEEL[index],startedAt:now,endsAt:now+SPIN_MS,fromAngle:from,toAngle:to};
  }
  function normalizePending(value){
    if(!value||!Number.isInteger(value.rewardIndex))return null;
    if(value.version!==2)return value.rewardIndex>=0&&value.rewardIndex<6?{rewardIndex:value.rewardIndex,startedAt:integer(value.startedAt)}:null;
    if(value.rewardIndex<0||value.rewardIndex>=WHEEL.length)return null;
    const startedAt=integer(value.startedAt);
    return {...createSpin(value.rewardIndex,{now:startedAt,from:0,random:()=>.5}),id:String(value.id||`wheel-${startedAt}`),fromAngle:Number.isFinite(+value.fromAngle)?+value.fromAngle:0,toAngle:Number.isFinite(+value.toAngle)?+value.toAngle:-value.rewardIndex*45,endsAt:startedAt+SPIN_MS};
  }
  const indexAtAngle=angle=>Math.floor(mod(-angle+22.5)/45)%8;
  const spinAngle=(pending,now)=>{
    const t=clamp((now-pending.startedAt)/(pending.endsAt-pending.startedAt||SPIN_MS),0,1);
    // Smooth ramp-up, a fast middle and a long readable ratchet settle. Zero slope at both ends.
    const progress=t*t*(10+t*(-20+t*(15-4*t)));
    return pending.fromAngle+(pending.toAngle-pending.fromAngle)*progress;
  };
  const formatWait=ms=>{const seconds=Math.max(0,Math.ceil(ms/1000));return [Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(v=>String(v).padStart(2,'0')).join(':')};
  const api=Object.freeze({DAILY,WHEEL,AD_LIMIT,AD_COOLDOWN,SPIN_MS,TASKS,missionStatus,recordMissions,claimMission,dayKey,nextDay,normalize,status,claim,unlockInfinity,reserve,createSpin,normalizePending,indexAtAngle,spinAngle,formatWait,mod});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(typeof window!=='undefined')window.SlimeDailyRewards=api;
})();

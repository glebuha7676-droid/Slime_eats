/* Reward rules are independent of the panel, animation and ad provider. */
(() => {
  'use strict';
  const DAILY = Object.freeze([10,15,20,25,30,40,60]);
  // Legacy amount/index order is retained only for old saves and diagnostics.
  const WHEEL = Object.freeze([10,15,20,25,30,40,50,75]);
  const WHEEL_TYPES = Object.freeze({
    shards:Object.freeze({icon:'assets/worlds/shared/ores/currency.webp',label:'осколков'}),
    health:Object.freeze({icon:'assets/ui/heart-jelly.webp',label:'к запасу в спуске'})
  });
  const wheelTiers=['common','rare','epic','legendary','prismatic'];
  const legacyWheelPrize=amount=>WHEEL_PRIZES.find(p=>p.type==='shards'&&p.amount===amount)||null;
  // Equal-sized sectors have equal odds. Replace or append entries here without editing the UI.
  const WHEEL_PRIZES = Object.freeze([
    {id:'shards-10',type:'shards',amount:10,tier:'common'},
    {id:'shards-15',type:'shards',amount:15,tier:'common'},
    {id:'shards-20',type:'shards',amount:20,tier:'common'},
    {id:'shards-25',type:'shards',amount:25,tier:'common'},
    {id:'shards-30',type:'shards',amount:30,tier:'common'},
    {id:'shards-40',type:'shards',amount:40,tier:'rare'},
    {id:'shards-50',type:'shards',amount:50,tier:'epic'},
    {id:'shards-75',type:'shards',amount:75,tier:'legendary'},
    {id:'shards-100',type:'shards',amount:100,tier:'prismatic'}
  ].map(p=>Object.freeze(p)));
  const sectorArc=()=>360/WHEEL_PRIZES.length;
  const wheelIndex=prize=>prize?WHEEL_PRIZES.findIndex(p=>p.id===prize.id):-1;
  const prizeData=p=>{
    if(!p||typeof p.id!=='string'||!/^[a-z0-9-]{1,48}$/.test(p.id)||!Object.hasOwn(WHEEL_TYPES,p.type)
      ||!Number.isInteger(p.amount)||p.amount<1||p.amount>(p.type==='health'?100:999))return null;
    const samePrize=WHEEL_PRIZES.find(q=>q.id===p.id&&q.type===p.type&&q.amount===p.amount);
    const tier=samePrize?.tier||({mint:'common',gold:'prismatic'}[p.tier]||p.tier);
    return wheelTiers.includes(tier)?{id:p.id,type:p.type,tier,amount:p.amount}:null;
  };
  function prizeTitle(p) {
    return p.type==='health'?`+${p.amount} ${WHEEL_TYPES.health.label}`:`+${p.amount} ${WHEEL_TYPES.shards.label}`;
  }
  function applyWheelPrize(save,prize) {
    const p=prizeData(prize);if(!p)return false;
    if(p.type==='shards')save.researchUnits+=p.amount;
    if(p.type==='health')save.pendingHealthBoost+=p.amount;
    return true;
  }
  function normalizeLastPrize(value) {
    if(!value)return null;
    const base={id:String(value.id||''),at:integer(value.at)};
    if(value.kind==='daily'&&DAILY.includes(+value.amount))return {...base,kind:'daily',amount:+value.amount};
    if(value.kind!=='wheel')return null;
    const prize=prizeData(value.prize)||legacyWheelPrize(+value.amount);
    return prize?{...base,kind:'wheel',amount:prize.amount,prize}:null;
  }
  const AD_LIMIT=2, AD_COOLDOWN=5*60*1000, SPIN_MS=4600;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const integer=(v,fallback=0)=>Number.isFinite(+v)?Math.max(0,Math.floor(+v)):fallback;
  const dayKey=(now=Date.now())=>{const d=new Date(now);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
  const nextDay=now=>{const d=new Date(now);d.setHours(24,0,0,0);return d.getTime()};
  const legacyReady=key=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(key||''))return 0;
    const [y,m,d]=key.split('-').map(Number),time=new Date(y,m-1,d).getTime();
    return Number.isFinite(time)?nextDay(time):0;
  };
  function normalize(value,legacy={}){
    if(!value||value.version!==2)return {version:2,dailyClaimed:clamp(integer(legacy.dailyStreak),0,7),dailyReadyAt:legacyReady(legacy.lastDailyDate),wheelReadyAt:legacyReady(legacy.lastWheelDate),adDay:legacy.wheelAdDate||'',adSpins:clamp(integer(legacy.wheelAdSpins),0,2),adResetAt:legacyReady(legacy.wheelAdDate),adReadyAt:0,wheelAngle:0,lastPrize:null};
    const lastPrize=normalizeLastPrize(value.lastPrize),slot=wheelIndex(lastPrize?.prize);
    const oldAngle=Number.isFinite(+value.wheelAngle)?mod(+value.wheelAngle):0;
    const wheelAngle=slot>=0&&!centeredAt(oldAngle,slot)?mod(-slot*sectorArc()):oldAngle;
    return {version:2,dailyClaimed:clamp(integer(value.dailyClaimed),0,7),dailyReadyAt:integer(value.dailyReadyAt),wheelReadyAt:integer(value.wheelReadyAt),adDay:/^\d{4}-\d{2}-\d{2}$/.test(value.adDay||'')?value.adDay:'',adSpins:clamp(integer(value.adSpins),0,2),adResetAt:integer(value.adResetAt)||legacyReady(value.adDay),adReadyAt:integer(value.adReadyAt),wheelAngle,
      ...(value.infinityUnlocked === true ? {infinityUnlocked:true,infinityEquipped:value.infinityEquipped===true} : {}),
      lastPrize};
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
    index=clamp(integer(index),0,WHEEL_PRIZES.length-1);
    const prize=WHEEL_PRIZES[index],arc=sectorArc();
    // Settle directly on the sector center, so pointer, prize and axle line up.
    const to=from+6*360+mod(-index*arc-mod(from));
    return {version:2,id:`wheel-${now}-${index}-${Math.floor(random()*1e6)}`,rewardIndex:index,
      amount:prize.amount,prize,startedAt:now,endsAt:now+SPIN_MS,fromAngle:from,toAngle:to};
  }
  function normalizePending(value){
    if(!value||!Number.isInteger(value.rewardIndex))return null;
    if(value.version!==2)return value.rewardIndex>=0&&value.rewardIndex<6?{rewardIndex:value.rewardIndex,startedAt:integer(value.startedAt)}:null;
    const prize=prizeData(value.prize)||legacyWheelPrize(WHEEL[value.rewardIndex]);if(!prize)return null;
    const startedAt=integer(value.startedAt),rewardIndex=wheelIndex(prize);
    const fromAngle=Number.isFinite(+value.fromAngle)?+value.fromAngle:0;
    let toAngle=Number.isFinite(+value.toAngle)?+value.toAngle:fromAngle;
    // Keep an earned prize even if a future catalog reorders or removes its sector.
    if(rewardIndex>=0&&!centeredAt(toAngle,rewardIndex))
      toAngle=createSpin(rewardIndex,{from:fromAngle,random:()=>.5}).toAngle;
    return {version:2,id:String(value.id||`wheel-${startedAt}`),rewardIndex,prize,amount:prize.amount,
      fromAngle,toAngle,startedAt,endsAt:startedAt+SPIN_MS};
  }
  const centeredAt=(angle,slot)=>Math.abs(mod(angle+slot*sectorArc()+180)-180)<=7.001;
  const indexAtAngle=angle=>Math.floor(mod(-angle+sectorArc()/2)/sectorArc())%WHEEL_PRIZES.length;
  const spinAngle=(pending,now)=>{const t=clamp((now-pending.startedAt)/SPIN_MS,0,1);return pending.fromAngle+(pending.toAngle-pending.fromAngle)*(1-Math.pow(1-t,4))};
  const formatWait=ms=>{const seconds=Math.max(0,Math.ceil(ms/1000));return [Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(v=>String(v).padStart(2,'0')).join(':')};
  const api=Object.freeze({DAILY,WHEEL,WHEEL_PRIZES,WHEEL_TYPES,sectorArc,wheelIndex,prizeTitle,applyWheelPrize,AD_LIMIT,AD_COOLDOWN,SPIN_MS,dayKey,nextDay,normalize,status,claim,unlockInfinity,reserve,createSpin,normalizePending,indexAtAngle,spinAngle,formatWait,mod});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(typeof window!=='undefined')window.SlimeDailyRewards=api;
})();

(() => {
  'use strict';
  // Clock in simulated time. It does not refill while the renderer is stalled
  // or paused, so delayed particles cannot pile up and all start on resume.
  const STEP=.11, SLOTS=10;
  const levels=[
    {live:26,accentLive:2,window:12,lead:8,full:1,mini:2},
    {live:38,accentLive:3,window:19,lead:11,full:1,mini:3},
    {live:64,accentLive:5,window:32,lead:15,full:2,mini:4}
  ];
  // Veins keep a separate, smaller visual lane. The real reward and
  // combined HUD credit are unconditional and never consume these tokens.
  const veins=[
    {live:12,accentLive:1,window:6,lead:5,full:1,mini:1},
    {live:18,accentLive:2,window:9,lead:6,full:1,mini:2},
    {live:26,accentLive:3,window:13,lead:8,full:1,mini:2}
  ];
  const denied=Object.freeze({count:0,accent:false,compact:true});
  function create(essence=false){
    return {limits:essence?veins:levels,time:0,lastWindow:0,tiles:0,used:0,slot:0,live:0,accents:0,
      particles:new Uint8Array(SLOTS),effects:new Uint8Array(SLOTS)};
  }
  function advance(s,dt){
    if(!(dt>0))return;
    s.time+=dt;
    const target=Math.floor(s.time/STEP);
    while(s.slot<target){
      const i=++s.slot%SLOTS;
      s.live-=s.particles[i];s.particles[i]=0;
      s.accents-=s.effects[i];s.effects[i]=0;
    }
  }
  function grant(s,requested,tier,withAccent){
    const limit=s.limits[tier];
    if(s.time-s.lastWindow>=.052){s.lastWindow=s.time;s.tiles=0;s.used=0;}
    const available=Math.min(limit.live-s.live,limit.window-s.used);
    if(available<=0||requested<=0)return denied;
    const compact=s.tiles>=limit.full||available<4;
    const count=Math.max(0,Math.min(requested,available,compact?limit.mini:limit.lead));
    if(!count)return denied;
    const accent=Boolean(withAccent&&!compact&&s.accents<limit.accentLive);
    const i=s.slot%SLOTS;
    s.tiles++;s.used+=count;s.live+=count;s.particles[i]+=count;
    if(accent){s.accents++;s.effects[i]++;}
    return {count,accent,compact};
  }
  window.SlimeDestructionBudget=Object.freeze({create,advance,grant,limits:levels.map(Object.freeze),veinLimits:veins.map(Object.freeze)});
})();

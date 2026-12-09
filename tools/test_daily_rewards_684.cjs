const assert=require('node:assert/strict'),R=require('../js/config/daily-rewards.js');
const noon=(day,hour=12)=>new Date(2026,9,day,hour).getTime();
let model=R.normalize(null),total=0;
for(let i=0;i<8;i++){
 const now=noon(21+i*2),s=R.status(model,now),claim=R.claim(model,now);
 assert.equal(s.day,i%7+1);assert(claim);assert.equal(claim.amount,R.DAILY[i%7]);total+=claim.amount;model=claim.model;
 assert.equal(R.claim(model,now+1000),null,'No duplicate daily claim');
 assert.equal(R.status(model,now-86400000).dailyAvailable,false,'Rewinding the clock does not issue another gift');
}
assert.equal(total,R.DAILY.reduce((a,b)=>a+b)+10);
model=R.normalize(null);
model=R.reserve(model,'free',noon(21));assert(model);assert.equal(R.reserve(model,'free',noon(21,23)),null);
assert(R.status(model,noon(22,0)).freeAvailable);
model=R.reserve(model,'ad',noon(21));assert.equal(R.status(model,noon(21)+1).adRemaining,1);
assert.equal(R.reserve(model,'ad',noon(21)+R.AD_COOLDOWN-1),null);
model=R.reserve(model,'ad',noon(21)+R.AD_COOLDOWN);assert(model);
assert.equal(R.status(model,noon(21)+R.AD_COOLDOWN*2).adRemaining,0);
assert.equal(R.status(model,noon(20)).adRemaining,0,'Rewinding the date does not reset the daily ad quota');
assert.equal(R.reserve(model,'ad',noon(21)+R.AD_COOLDOWN*3),null);
assert.equal(R.status(model,noon(22)).adRemaining,2);
for(let index=0;index<8;index++)for(const jitter of [0,.2,.5,.8,1])for(const from of [0,83,275,359]){
 const spin=R.createSpin(index,{now:noon(21),from,random:()=>jitter});
 assert.equal(R.indexAtAngle(spin.toAngle),index,'Pointer agrees with the issued reward');
 assert.equal(R.spinAngle(spin,spin.startedAt),from);assert.equal(R.spinAngle(spin,spin.endsAt),spin.toAngle);
 const normalized=R.normalizePending(JSON.parse(JSON.stringify(spin)));assert.equal(normalized.toAngle,spin.toAngle);assert.equal(normalized.amount,R.WHEEL[index]);
}
model=R.normalize(null,{dailyStreak:6,lastDailyDate:'2026-10-21',lastWheelDate:'2026-10-21',wheelAdDate:'2026-10-21',wheelAdSpins:2});
assert.equal(R.status(model,noon(21)).dailyAvailable,false);assert.equal(R.status(model,noon(21)).freeAvailable,false);assert.equal(R.status(model,noon(22)).day,7);
assert.equal(R.status(model,noon(21)).adRemaining,0);
assert.equal(R.normalizePending({rewardIndex:99}),null);assert.equal(R.normalizePending({rewardIndex:4}).version,undefined);
assert.equal(R.formatWait(3600001),'01:00:01');
console.log('Seven-day cycle without missed-day resets, midnight timers, ad limits/cooldown, migration and 160 exact wheel landings passed.');

// Daily missions rotate independently of the seven gifts and the wheel.
const day=noon(23),fresh=R.normalize(null),times=[];
for(let i=0;i<4;i++)times.push(R.missionStatus(fresh,day+i*86400000).tasks.map(t=>t.id).join('/'));
assert.equal(new Set(times).size,4);
assert.equal(R.recordMissions(fresh,{tutorialPhase:1,maxDepth:300,blocksDestroyed:40},day),fresh);
assert.equal(R.recordMissions(fresh,{corePreview:true,maxDepth:300,blocksDestroyed:40},day),fresh);
assert.equal(R.recordMissions(fresh,{maxDepth:0,blocksDestroyed:0,researchData:0},day),fresh);
assert.equal(R.claimMission(fresh,'depth',day),null);
let missionRun=R.recordMissions(fresh,{maxDepth:90,blocksDestroyed:19,researchData:11},day);
missionRun=R.recordMissions(missionRun,{maxDepth:80,blocksDestroyed:16,researchData:7},day);
for(const task of R.missionStatus(missionRun,day).tasks){
  assert.equal(task.progress,({depth:90,blocks:35,shards:18,runs:2})[task.id]);
}
const candidate=R.missionStatus(missionRun,day).tasks.find(t=>t.ready);
assert(candidate);
const missionReward=R.claimMission(missionRun,candidate.id,day);
assert.equal(missionReward.amount,candidate.amount);
assert.equal(missionReward.model.dailyClaimed,0);
assert.equal(missionReward.model.wheelReadyAt,0);
const saved=R.normalize(JSON.parse(JSON.stringify(missionReward.model)));
assert.equal(R.claimMission(saved,candidate.id,day),null,'No second payout after reload');
assert.equal(R.claimMission(saved,candidate.id,day-86400000),null,'Clock rollback cannot reopen a claimed reward');
assert(R.missionStatus(saved,day+86400000).tasks.every(t=>!t.progress&&!t.claimed));
assert.equal(R.status(saved,day).dailyAvailable,true);
assert.equal(R.status(saved,day).freeAvailable,true);
for(let i=0;i<R.WHEEL.length;i++){
  const spin=R.createSpin(i,{now:day,from:353,random:()=>.79});
  let previous=spin.fromAngle;
  for(let ms=1;ms<=R.SPIN_MS;ms++){
    const next=R.spinAngle(spin,day+ms);
    assert(next>=previous-1e-8,'Spin never backs up or jumps');previous=next;
  }
  assert.equal(R.indexAtAngle(previous),i);
}
console.log('Daily task rotation, real-run counters, save/reload, clock rollback and monotonic wheel motion passed.');

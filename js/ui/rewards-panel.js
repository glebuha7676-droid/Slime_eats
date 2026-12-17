(() => {
  'use strict';
  const rules=window.SlimeDailyRewards;
  const CURRENCY='assets/worlds/shared/ores/currency.webp';
  const GIFT='assets/ui/gift.webp';
  const dayTier=day=>day===7?'prismatic':day===6?'legendary':day===4?'epic':day===3?'rare':'common';
  const tiers=()=>window.SlimeWardrobe.rarities;
  const tierArt=tier=>window.SlimeWardrobeFX.motes[tier];
  function clock(id,title) {
    return `<div id="${id}" class="reward-clock" role="timer" aria-label="${title}" hidden>
      <i class="reward-clock-face" aria-hidden="true"></i><span>${title}</span>
      <time class="reward-clock-digits"><b>00</b><i>:</i><b>00</b><i>:</i><b>00</b></time>
    </div>`;
  }
  function tickClock(el,ms) {
    el.hidden=ms<=0;
    if(el.hidden)return;
    const value=rules.formatWait(ms).split(':');
    const time=el.querySelector('time');
    if(time.dateTime===`PT${Math.ceil(ms/1000)}S`)return;
    time.dateTime=`PT${Math.ceil(ms/1000)}S`;
    time.querySelectorAll('b').forEach((part,i)=>part.textContent=value[i]);
  }
  const GOLD_PET='assets/powers/infinity/slime/body.webp';
  function paintPetPose(canvas,emotion='happy',gazeX=0){
    const ctx=canvas.getContext('2d'),radius=74;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    window.SlimeAvatarRenderer.drawSlimeAvatar(ctx,{x:96,y:105,radius,skin:'classic',appearance:'cute-v2',
      bodyVariant:'infinity',emotion,emotionTime:.35,gazeX,faceColor:'#092d53',faceOffsetY:-radius*.075});
  }
  function paintSpecial(root){
    // The reward card floats a small prepainted bitmap on the compositor.
    for(const orb of root?.querySelectorAll('canvas[data-reward-orb]:not([data-painted])')||[]){
      const ctx=orb.getContext('2d'),blue=orb.dataset.rewardOrb==='blue';
      const x=orb.width/2,y=orb.height/2,r=31;
      const tones=blue
        ? ['#e4fdff','#9befff','#39baff','#286af1','#203390','62,150,255']
        : ['#fff0f8','#ffb3cf','#ff646f','#ed3153','#8d164b','255,62,107'];
      // A softly lit cartoon volume, not the thin combat crescents or streaks.
      const halo=ctx.createRadialGradient(x,y,0,x,y,r*1.72);
      halo.addColorStop(0,'rgba('+tones[5]+',.66)');
      halo.addColorStop(.63,'rgba('+tones[5]+',.35)');
      halo.addColorStop(1,'rgba('+tones[5]+',0)');
      ctx.fillStyle=halo;ctx.fillRect(0,0,orb.width,orb.height);
      const volume=ctx.createRadialGradient(x-r*.36,y-r*.41,r*.02,x,y,r);
      tones.slice(0,5).forEach((color,index)=>volume.addColorStop([0,.27,.54,.79,1][index],color));
      ctx.fillStyle=volume;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
      const lip=ctx.createRadialGradient(x+r*.36,y+r*.60,0,x+r*.36,y+r*.60,r*.60);
      lip.addColorStop(0,'rgba('+tones[5]+',.90)');lip.addColorStop(1,'rgba('+tones[5]+',0)');
      ctx.save();ctx.clip();ctx.fillStyle=lip;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
      orb.dataset.painted='';
    }
    const canvas=root?.querySelector('.reward-infinity-pet canvas');
    const renderer=window.SlimeAvatarRenderer;
    if(!canvas||!renderer)return;
    renderer.preloadAppearance({bodyVariant:'infinity'}).then(()=>{
      if(!canvas.isConnected)return;
      paintPetPose(canvas);
      canvas.parentElement.classList.add('is-painted');
    }).catch(()=>{});
  }
  function markup({model,tab,asset}) {
    const s=rules.status(model),flask=asset(CURRENCY),gift=asset(GIFT),emblem=asset(window.SlimeInfinity.EMBLEM);
    const claimedInCycle=s.dailyAvailable&&model.dailyClaimed===7?0:model.dailyClaimed;
    const days=rules.DAILY.map((amount,i)=>{
      const day=i+1,received=day<=claimedInCycle,current=day===s.day,final=day===7;
      const isAvailable=current&&s.dailyAvailable,marked=received?'Забрано':isAvailable?'Получить':'Закрыто',tier=dayTier(day);
      const unlocked=final&&model.infinityUnlocked;
      return `<div class="reward-day ${received?'is-received':isAvailable?'is-today':'is-future'} ${final?'is-final':''}" data-reward-day="${day}" data-reward-tier="${tier}" role="group" ${isAvailable?'aria-current="true"':''}
        aria-label="День ${day}: ${tiers()[tier]} награда, ${amount} осколков${final?(unlocked?', Бесконечность уже открыта':', сила Бесконечность'):''}. ${marked}">
        <div class="reward-cell-label"><small>День ${day}</small><span class="reward-cell-medallion"><img class="reward-rarity-gem" src="${asset(tierArt(tier))}" alt=""></span></div>
        <div class="reward-cell-stage" aria-hidden="true">
          <i class="reward-prize-shadow"></i>
          ${final?`<div class="reward-infinity-pair">
              <img class="reward-day-infinity" src="${emblem}" alt="">
              <span class="reward-infinity-pet"><img src="${asset(GOLD_PET)}" alt=""><canvas width="192" height="192"></canvas></span>
              <canvas class="reward-infinity-orb orb-blue" data-reward-orb="blue" width="116" height="116"></canvas>
              <canvas class="reward-infinity-orb orb-red" data-reward-orb="red" width="116" height="116"></canvas>
            </div>
            ${received?'':'<span class="reward-spectrum-neon"></span>'}`:''}
          <div class="reward-cell-prize">
            ${final?`<strong>Бесконечность</strong>`:''}
            <span class="reward-day-loot"><img src="${flask}" data-reward-origin alt=""><b>+${amount}</b></span>
          </div>
          ${!received&&['epic','legendary'].includes(tier)?`<span class="reward-idle-fx reward-idle-fx--${tier}">${tier==='epic'?'<i></i><i></i><i></i><i></i>':''}</span>`:''}
          <span class="reward-cell-fx"></span>
        </div>
        ${isAvailable?`<button id="dailyClaimBtn" type="button" class="reward-cell-claim" data-press-feedback="off" aria-label="Получить: день ${day}, ${amount} осколков${final&&!unlocked?' и сила Бесконечность':''}"><span class="reward-day-state">Получить</span></button>`:`<span class="reward-day-state"><i aria-hidden="true"></i>${marked}</span>`}
      </div>`;
    }).join('');
    return `<section class="rewards-hub" aria-label="Ежедневные подарки и колесо">
      <div class="rewards-tabs" role="tablist" aria-label="Подарки"><button id="rewardDailyTab" role="tab" aria-controls="rewardDailyPane" aria-selected="${tab==='daily'}" tabindex="${tab==='daily'?0:-1}" data-rewards-tab="daily">Подарки <i class="rewards-notification" data-daily-dot aria-hidden="true" ${s.dailyAvailable?'':'hidden'}></i></button><button id="rewardWheelTab" role="tab" aria-controls="rewardWheelPane" aria-selected="${tab==='wheel'}" tabindex="${tab==='wheel'?0:-1}" data-rewards-tab="wheel">Колесо <i class="rewards-notification" data-wheel-dot aria-hidden="true" ${s.freeAvailable?'':'hidden'}></i></button></div>
      <div class="rewards-pane" id="rewardDailyPane" role="tabpanel" aria-labelledby="rewardDailyTab" ${tab==='daily'?'':'hidden'}>
        <div class="reward-week">${days}</div>
        <div class="reward-dock daily-dock"><div id="dailyReadyNote" class="reward-clock reward-ready-note" ${s.dailyAvailable?'':'hidden'}><i class="reward-clock-face" aria-hidden="true"></i><span>Подарки обновляются в полночь</span></div>${clock('dailyTimer','До следующего подарка')}</div>
      </div>
      <div class="rewards-pane" id="rewardWheelPane" role="tabpanel" aria-labelledby="rewardWheelTab" ${tab==='wheel'?'':'hidden'}>
        <div class="wheel-display">
          <div class="wheel-machine-header"><h3>Колесо подарков</h3></div>
          <div class="wheel-playfield">
          <div class="gift-wheel-stage" role="img" aria-label="Колесо подарков">
            <i class="wheel-socket" aria-hidden="true"></i>
            <div class="gift-wheel-frame" aria-hidden="true"><i class="wheel-rim-alloy"></i><div class="gift-wheel-rotor">
              <canvas id="rewardWheelDisc" width="640" height="640"></canvas><i class="wheel-disc-wash"></i>
              ${rules.WHEEL_PRIZES.map((prize,i)=>{
                const a=(-Math.PI/2+i*rules.sectorArc()*Math.PI/180), x=50+29.3*Math.cos(a), y=50+29.3*Math.sin(a);
                const icon=asset(rules.WHEEL_TYPES[prize.type].icon);
                const jewel=prize.tier==='common'?'':`<span class="wheel-sector-gem"
                  style="--gx:${(50+43.4*Math.cos(a)).toFixed(2)}%;--gy:${(50+43.4*Math.sin(a)).toFixed(2)}%"><img class="reward-rarity-gem" src="${asset(tierArt(prize.tier))}" alt=""></span>`;
                return `<div class="wheel-token" data-sector="${i}" data-tier="${prize.tier}" style="--token-x:${x.toFixed(2)}%;--token-y:${y.toFixed(2)}%;--token-delay:${-i*241}ms"><span class="wheel-token-prize"><img src="${icon}" alt=""><b>${prize.amount}</b></span></div>${jewel}`;
              }).join('')}
            </div><div class="gift-wheel-hub"><img src="${gift}" alt=""></div>
            ${[30,90,150,210,270,330].map(a=>`<i class="wheel-inlay" style="--inlay-angle:${a}deg"></i>`).join('')}</div>
            <span class="gift-wheel-pointer" aria-hidden="true"></span>
            <div class="wheel-reveal" aria-hidden="true"></div>
          </div>
          </div>
          <div id="wheelPrize" class="wheel-prize" role="status" aria-live="polite" data-reward-tier="common">
            <img src="${gift}" data-gift-icon="${gift}" alt=""><div><strong id="wheelPrizeTitle">Испытай удачу</strong><small id="wheelPrizeCopy">Один бесплатный запуск в день</small></div><img class="reward-rarity-gem wheel-tier-stamp" alt="" hidden>
          </div>
        </div>
        <div class="reward-dock">
          <button id="wheelSpinBtn" class="reward-action" type="button"><span></span></button>
          <div id="wheelReadyNote" class="reward-clock reward-ready-note" ${s.freeAvailable?'':'hidden'}><i class="reward-clock-face" aria-hidden="true"></i><span>Бесплатный запуск доступен</span></div>
          ${clock('wheelTimer','До бесплатного запуска')}
        </div>
      </div>
      <div class="reward-unlock-status" role="status"></div><div class="reward-flights" aria-hidden="true"></div>
    </section>`;
  }
  const wheelArt=new WeakMap();
  const enamel={
    common:['#226b79','#54bdb0','#b9f1d7','#ebfff2','#7efbdd'],
    rare:['#1b528e','#358dd1','#a2e3ff','#e0f9ff','#80d7ff'],
    epic:['#542d8e','#9b58df','#e3adfa','#ffebff','#e7a2ff'],
    legendary:['#8f441d','#d68624','#ffda67','#fff7cc','#ffd55e'],
    prismatic:['#4b5498','#7499d6','#bdf3fb','#f2fdff','#9befff']
  };
  const wheelXY=(radius,a)=>[320+radius*Math.cos(a),320+radius*Math.sin(a)];
  function wheelBay(a,b,outer,inner,round=10) {
    const d=round/outer,k=round/inner*.7,shape=new Path2D();
    shape.moveTo(...wheelXY(outer-round,a));
    shape.quadraticCurveTo(...wheelXY(outer,a),...wheelXY(outer,a+d));
    shape.arc(320,320,outer,a+d,b-d);
    shape.quadraticCurveTo(...wheelXY(outer,b),...wheelXY(outer-round,b));
    shape.lineTo(...wheelXY(inner+round,b-.03));
    shape.quadraticCurveTo(...wheelXY(inner,b-.03),...wheelXY(inner,b-.03-k));
    shape.arc(320,320,inner,b-.03-k,a+.03+k,true);
    shape.quadraticCurveTo(...wheelXY(inner,a+.03),...wheelXY(inner+round,a+.03));
    shape.closePath();return shape;
  }
  function drawWheel(canvas) {
    if(!canvas)return;
    const c=320,outer=306,inner=99;
    const plate=document.createElement('canvas');
    plate.width=plate.height=640;
    const ctx=plate.getContext('2d');
    const axle=ctx.createRadialGradient(c,c,95,c,c,320);
    axle.addColorStop(0,'#1c5975');axle.addColorStop(.85,'#123854');axle.addColorStop(1,'#0e293f');
    ctx.fillStyle=axle;ctx.fillRect(0,0,640,640);
    const half=rules.sectorArc()*Math.PI/360;
    const bays=rules.WHEEL_PRIZES.map(({tier},i)=>{
      const mid=-Math.PI/2+i*half*2,a=mid-half+.023,b=mid+half-.023;
      const [dark,body,light,bright,led]=enamel[tier];
      const tray=wheelBay(a,b,outer,inner);
      const face=wheelBay(a+.012,b-.012,outer-6,inner+8,9);
      const g=ctx.createLinearGradient(...wheelXY(inner,mid),...wheelXY(outer,mid));
      g.addColorStop(0,dark);g.addColorStop(.27,body);g.addColorStop(.79,light);g.addColorStop(.97,bright);g.addColorStop(1,body);
      ctx.fillStyle=dark;ctx.fill(tray);
      ctx.fillStyle=g;ctx.fill(face);
      ctx.save();ctx.clip(face);
      if(tier==='prismatic'){
        const foil=ctx.createLinearGradient(...wheelXY(outer,a),...wheelXY(outer,b));
        foil.addColorStop(0,'#8efff598');foil.addColorStop(.48,'#bb98ff9c');foil.addColorStop(1,'#ffb8cecf');
        ctx.fillStyle=foil;ctx.fillRect(0,0,640,640);
      }
      const [x,y]=wheelXY(279,mid-.095);
      const glaze=ctx.createRadialGradient(x,y,0,x,y,88);
      glaze.addColorStop(0,'#ffffff8c');glaze.addColorStop(.64,'#ffffff1d');glaze.addColorStop(1,'#ffffff00');
      ctx.fillStyle=glaze;ctx.fillRect(0,0,640,640);
      ctx.restore();
      return {a,b,face,bright,led,tier};
    });
    ctx.beginPath();ctx.arc(c,c,313,0,Math.PI*2);
    ctx.strokeStyle='#5eabbd';ctx.lineWidth=3;ctx.stroke();
    wheelArt.set(canvas,{plate,bays});
    showWheelSector(canvas,-1);
  }
  function showWheelSector(canvas,index) {
    const art=wheelArt.get(canvas);
    if(!art)return;
    const ctx=canvas.getContext('2d'),bay=art.bays[index];
    ctx.drawImage(art.plate,0,0);
    if(!bay)return;
    const {a,b,face,bright,led}=bay;
    // The light follows the physical detent, not the reserved prize.
    ctx.save();ctx.clip(face);
    const bloom=ctx.createRadialGradient(320,320,115,320,320,312);
    bloom.addColorStop(0,'#ffffff10');bloom.addColorStop(.68,led+'48');bloom.addColorStop(1,bright+'b0');
    ctx.fillStyle=bloom;ctx.fillRect(0,0,640,640);ctx.restore();
    for(const [color,width] of [[led+'9a',15],[bright,7]]){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(face);
    }
    ctx.lineCap='round';
    ctx.beginPath();ctx.arc(320,320,303,a+.085,b-.085);
    ctx.lineWidth=8;ctx.strokeStyle=led;ctx.stroke();
    ctx.beginPath();ctx.arc(320,320,303,a+.202,b-.202);
    ctx.lineWidth=4;ctx.strokeStyle='#fff';ctx.stroke();
  }
  function setWheelSector(canvas,index,spinning) {
    if(!canvas)return;
    const stage=canvas.closest('.gift-wheel-stage'),rotor=canvas.parentElement;
    const mode=spinning?'tracking':'highlight',other=spinning?'highlight':'tracking';
    if(Number(canvas.dataset[mode]??-1)===index&&!(other in canvas.dataset))return;
    if(other in canvas.dataset)delete canvas.dataset[other];
    canvas.dataset[mode]=String(index);
    stage.dataset.pointerTier=rules.WHEEL_PRIZES[index]?.tier||'common';
    showWheelSector(canvas,index);
    rotor.querySelector('.is-tracked')?.classList.remove('is-tracked');
    rotor.querySelector('.is-winner')?.classList.remove('is-winner');
    if(index>=0)rotor.querySelector('[data-sector="'+index+'"]')?.classList.add(spinning?'is-tracked':'is-winner');
  }
  function moveWheel(canvas,angle) {
    if(!canvas||!Number.isFinite(angle))return;
    // The textured rotor turns; its badges counter-rotate around their own centers.
    canvas.parentElement.style.setProperty('--wheel-angle', angle+'deg');
    if(canvas.closest('.gift-wheel-stage').classList.contains('is-spinning'))setWheelSector(canvas,rules.indexAtAngle(angle),true);
  }

  function wheelPrizeOrigin(canvas,index) {
    return canvas?.parentElement.querySelector('[data-sector="'+index+'"] .wheel-token-prize');
  }
  function update(root,{model,pending,busy,asset,now=Date.now()}){
    if(!root)return;const s=rules.status(model,now),q=sel=>root.querySelector(sel);
    root.querySelectorAll('[data-daily-dot]').forEach(e=>e.hidden=!s.dailyAvailable);
    root.querySelectorAll('[data-wheel-dot]').forEach(e=>e.hidden=!s.freeAvailable);
    q('#dailyReadyNote').hidden=!s.dailyAvailable;
    tickClock(q('#dailyTimer'),s.dailyWait);
    const button=q('#wheelSpinBtn');button.disabled=!!pending||busy||(!s.freeAvailable&&!s.adAvailable);
    button.classList.toggle('is-video',!s.freeAvailable);
    const spinText=pending?'ВРАЩАЕТСЯ…':busy?'ОТКРЫВАЕМ ВИДЕО…':s.freeAvailable?'КРУТИТЬ БЕСПЛАТНО':s.adRemaining===0?'НА СЕГОДНЯ ВСЁ':s.adWait>0?`ПОДОЖДИ ${rules.formatWait(s.adWait)}`:'▶ ЕЩЁ ЗАПУСК ЗА ВИДЕО';
    if(button.firstElementChild.textContent!==spinText)button.firstElementChild.textContent=spinText;
    q('#wheelReadyNote').hidden=!s.freeAvailable;
    tickClock(q('#wheelTimer'),s.wheelWait);
    const prize=!pending&&model.lastPrize?.kind==='wheel'?model.lastPrize.prize:null;
    const slot=rules.wheelIndex(prize),pane=q('#wheelPrize'),wheelStage=q('.gift-wheel-stage');
    pane.classList.toggle('has-prize',!!prize);
    pane.dataset.rewardTier=prize?.tier||'common';
    wheelStage.classList.toggle('is-spinning',!!pending);
    wheelStage.dataset.wheelTier=prize?.tier||'common';
    if(!pending)setWheelSector(q('#rewardWheelDisc'),slot,false);
    const title=pending?'Выбираем подарок…':prize?rules.prizeTitle(prize):'Испытай удачу';
    const copy=pending?'Следи за указателем':prize?`${tiers()[prize.tier]} награда`:'Один бесплатный запуск в день';
    const icon=pane.firstElementChild,src=prize?asset(rules.WHEEL_TYPES[prize.type].icon):icon.dataset.giftIcon;
    if(icon.getAttribute('src')!==src)icon.src=src;
    const stamp=q('.wheel-tier-stamp');
    stamp.hidden=!prize;
    if(prize){
      const gemSrc=asset(tierArt(prize.tier));
      if(stamp.getAttribute('src')!==gemSrc)stamp.src=gemSrc;
    }
    // The live region announces a new prize once, not every countdown tick.
    if(q('#wheelPrizeTitle').textContent!==title)q('#wheelPrizeTitle').textContent=title;
    if(q('#wheelPrizeCopy').textContent!==copy)q('#wheelPrizeCopy').textContent=copy;
    if(!pending)moveWheel(q('#rewardWheelDisc'),slot>=0&&rules.indexAtAngle(model.wheelAngle)!==slot?-slot*rules.sectorArc():model.wheelAngle);
  }
  // One common tactile press. The rarity changes what the cell does back.
  const CAST={charge:630,combine:2190,launch:2880,impact:3330,reveal:3500,
    tail:4650,shards:4160,land:4940,end:5230};
  const WELL_SCENES={
    common:['plain',224,895,3],rare:['plain',224,895,3],epic:['foil',350,1010,3],
    legendary:['crown',425,1160,4],prismatic:['fusion',CAST.combine,CAST.land,4]
  };
  function animateBay(tile,scene,play) {
    const [mode,impact]=scene;
    const well=tile.querySelector('.reward-cell-stage'),fx=well.querySelector('.reward-cell-fx');
    fx.dataset.scene=mode;
    play(well,[{scale:1},{scale:'.977 .958',offset:.27},{scale:'1.006 1.014',offset:.62},{scale:1}],
      {duration:255,easing:'cubic-bezier(.27,.64,.27,1)'});
    const put=(kind,frames,options)=>{
      const part=document.createElement('i');part.className='reward-well-fx fx-'+kind;
      fx.append(part);play(part,frames,{fill:'both',...options}).then(()=>part.remove());
      return part;
    };
    if(mode==='crown'){
      put('legend-sweep',[
        {opacity:0,translate:'-66% 0'},{opacity:.93,translate:'0 0',offset:.48},
        {opacity:0,translate:'62% 0'}
      ],{delay:impact-155,duration:620,easing:'ease-in-out'});
    } else if(mode==='foil'){
      for(const [x,y,delay,size] of [[15,27,0,1.08],[84,64,92,.88],[69,18,177,.65]]){
        const part=put('foil-glint',[
          {scale:.25,opacity:0,rotate:'-14deg'},
          {scale:size,opacity:1,rotate:'6deg',offset:.33},
          {scale:.36,opacity:0,rotate:'15deg'}
        ],{delay:impact+delay,duration:410,easing:'ease-out'});
        part.style.left=x+'%';part.style.top=y+'%';
      }
    }
  }

  // Timing shared by character, effects, and audio. No game state is written here.
  const PI2=Math.PI*2;
  const unit=t=>Math.max(0,Math.min(1,t));
  const span=(t,a,b)=>unit((t-a)/(b-a));
  const blend=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>t*t*(3-2*t);
  const smoothSpan=(t,a,b)=>smooth(span(t,a,b));
  const dye=(rgb,a)=>`rgba(${rgb},${unit(a)})`;
  const ENERGY={
    blue:{rgb:'57,170,255',rim:'#91f7ff',inward:true},
    red:{rgb:'255,55,103',rim:'#ff8f9e',inward:false},
    purple:{rgb:'178,81,255'}
  };

  function light(ctx,x,y,r,tone,strength){
    if(strength<=0||r<1)return;
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,dye(tone,strength));
    g.addColorStop(.38,dye(tone,strength*.46));
    g.addColorStop(1,dye(tone,0));
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  function ring(ctx,x,y,rx,ry,angle,start,sweep,stroke,width,alpha){
    if(rx<1||ry<1||alpha<=0)return;
    ctx.globalAlpha=unit(alpha);ctx.strokeStyle=stroke;ctx.lineWidth=width;
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,start,start+sweep);ctx.stroke();
  }
  function poleField(ctx,x,y,r,kind,t,alpha){
    if(alpha<=0||r<1)return;
    const {rgb,rim,inward}=ENERGY[kind],sign=inward?-1:1;
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
    light(ctx,x,y,r*3.4,rgb,alpha*.29);
    for(let i=0;i<3;i++){
      const phase=((t/(680+i*65)+i*.33)%1+1)%1;
      const scale=inward?2.45-phase*1.35:1.04+phase*1.4;
      ring(ctx,x,y,r*scale,r*scale*.72,sign*.50,sign*t*.0021+i*2.15,1.9,rim,1.05,Math.sin(phase*Math.PI)*alpha*.56);
    }
    for(let i=0;i<11;i++){
      const phase=((t/(480+(i%4)*110)+i*.19)%1+1)%1;
      const a=i*2.399+t*.00064*sign;
      const rr=r*(inward?2.82-1.83*phase:1.08+1.79*phase);
      const tail=Math.min(13,r*(.11+i%3*.065))*Math.sin(phase*Math.PI);
      const sx=x+Math.cos(a)*rr,sy=y+Math.sin(a)*rr*.74;
      ctx.globalAlpha=Math.sin(phase*Math.PI)*alpha*.82;
      ctx.strokeStyle=i%4?rim:'#e7f8ff';ctx.lineWidth=i%3?.95:1.65;
      ctx.beginPath();ctx.moveTo(sx,sy);
      ctx.lineTo(sx-Math.cos(a-sign*.28)*tail*sign,sy-Math.sin(a-sign*.28)*tail*.74*sign);ctx.stroke();
    }
    ctx.restore();
    window.SlimeInfinity.drawEnergyOrb(ctx,x,y,r,kind,t,false,alpha);
  }
  function converge(ctx,pole,kind,t,alpha){
    const progress=span(t,1770,CAST.combine+100);
    if(progress<=0||progress>=1||alpha<=0)return;
    const sign=kind==='blue'?-1:1, {rgb,rim}=ENERGY[kind];
    const length=blend(13,86,progress);
    const tx=pole.x+sign*length,ty=pole.y+sign*(length*.42);
    const gradient=ctx.createLinearGradient(tx,ty,pole.x,pole.y);
    gradient.addColorStop(0,dye(rgb,0));gradient.addColorStop(.64,dye(rgb,.83));gradient.addColorStop(1,rim);
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';ctx.strokeStyle=gradient;
    const a=alpha*Math.sin(Math.PI*progress)**.76;
    for(const [width,intensity] of [[11,.32],[3,.82]]){
      ctx.globalAlpha=a*intensity;ctx.lineWidth=width;ctx.beginPath();
      ctx.moveTo(tx,ty);ctx.bezierCurveTo(tx-sign*13,ty-sign*36,pole.x+sign*24,pole.y,pole.x,pole.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function plasmaFilament(ctx,x,y,r,t,phase,alpha){
    if(alpha<=0)return;
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.translate(x,y);
    ctx.rotate(phase+t*.0031);
    const gradient=ctx.createLinearGradient(-r*1.25,0,r*1.25,0);
    gradient.addColorStop(0,'#52dfff00');gradient.addColorStop(.24,'#77c9ff');
    gradient.addColorStop(.49,'#ecd3ff');gradient.addColorStop(.73,'#f596ff');gradient.addColorStop(1,'#ff84f900');
    const curl=Math.sin(t*.0103+phase);
    for(const [width,opacity] of [[r*.115,.33],[r*.034,.92]]){
      ctx.globalAlpha=alpha*opacity;ctx.strokeStyle=gradient;ctx.lineWidth=Math.max(.7,width);
      ctx.beginPath();
      for(let j=0;j<=12;j++){
        const a=-.70+j*.245;
        const rad=r*(1.12+.05*Math.sin(j*2.64+t*.022+phase));
        const sx=rad*Math.cos(a),sy=rad*Math.sin(a)*(.65+.16*curl);
        if(!j)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  function purpleOrb(ctx,x,y,r,t,alpha){
    if(alpha<=0||r<1)return;
    ctx.save();ctx.globalCompositeOperation='lighter';
    light(ctx,x,y,r*2.75,ENERGY.purple.rgb,alpha*.45);
    ring(ctx,x,y,r*1.44,r*.88,-.43,t*-.002,4.0,'#c9a5ff',1.8,alpha*.71);
    ring(ctx,x,y,r*1.31,r*.64,.77,t*.003,2.1,'#8bd9ff',1.1,alpha*.57);
    ctx.restore();
    window.SlimeInfinity.drawEnergyOrb(ctx,x,y,r,'purple',t,false,alpha);
    // Keep a dark violet center so the electric rim and the silhouette read
    // even on the large perspective hit, rather than bleaching to white.
    ctx.save();ctx.globalCompositeOperation='source-over';ctx.globalAlpha=alpha*.91;
    const eye=ctx.createRadialGradient(x-r*.13,y+r*.08,0,x,y,r*.79);
    eye.addColorStop(0,'#130e33');eye.addColorStop(.28,'#261451');
    eye.addColorStop(.59,'#511d85a8');eye.addColorStop(1,'#6c2ab200');
    ctx.fillStyle=eye;ctx.beginPath();ctx.arc(x,y,r*.84,0,PI2);ctx.fill();
    ctx.restore();
    plasmaFilament(ctx,x,y,r,t,.16,alpha);
    plasmaFilament(ctx,x,y,r*.88,-t*.77,2.83,alpha*.88);
    plasmaFilament(ctx,x,y,r*.68,t*.59,4.97,alpha*.73);
  }
  function burst(ctx,x,y,r,t,alpha){
    if(t<=0||t>=1||alpha<=0)return;
    const a=alpha*(1-t)*(1-t),reach=r*(.20+Math.sqrt(t)*.98);
    ctx.save();ctx.globalCompositeOperation='lighter';
    light(ctx,x,y,reach*1.9,ENERGY.purple.rgb,a*.43);
    ring(ctx,x,y,reach,reach*.80,-.3,0,PI2,'#d7c1ff',1.2+a*3,a*.9);
    ring(ctx,x,y,reach*.91,reach*.64,.44,.7,4.2,'#92caff',1.15,a*.72);
    for(let i=0;i<12;i++){
      const k=i*2.399,dist=reach*(.62+(i%5)*.11),wide=(4+(i%4)*2)*(1-t);
      ctx.globalAlpha=a;ctx.strokeStyle=i%3===0?'#99e7ff':i%3===1?'#ff88bb':'#e7c7ff';
      ctx.lineCap='round';ctx.lineWidth=1+i%3*.5;ctx.beginPath();
      ctx.moveTo(x+Math.cos(k)*dist,y+Math.sin(k)*dist*.8);
      ctx.lineTo(x+Math.cos(k)*(dist+wide),y+Math.sin(k)*(dist+wide)*.8);ctx.stroke();
    }
    ctx.restore();
  }

  function paintInfinityCast(ctx,w,h,t,medal){
    const u=Math.min(w/385,h/350,1.42),oy=h*.44;
    ctx.save();ctx.translate(w*.5,oy);ctx.scale(u,u);
    const reveal=smoothSpan(t,135,498),exit=1-smoothSpan(t,CAST.impact-65,CAST.reveal+75);
    const ready=smoothSpan(t,320,720),wind=Math.sin(Math.PI*span(t,1640,CAST.combine));
    const fuse=smoothSpan(t,1750,CAST.combine);
    const compress=Math.sin(Math.PI*span(t,CAST.combine-200,CAST.combine+125));
    const kick=Math.sin(Math.PI*span(t,CAST.launch-65,CAST.launch+372));
    const charge=Math.max(smoothSpan(t,600,1540),smoothSpan(t,CAST.combine,2660));
    const alpha=reveal*exit;
    const left={x:blend(-103-14*wind,0,fuse),y:blend(9+Math.sin(t*.005)*4,-46,fuse)-25*wind};
    const right={x:blend(103+14*wind,0,fuse),y:blend(3+Math.sin(t*.004+1.3)*5,-46,fuse)+11*wind};
    const birthL=smoothSpan(t,515,876),birthR=smoothSpan(t,815,1159);
    const poleFade=1-smoothSpan(t,CAST.combine-65,CAST.combine+105);
    const leftGlow=alpha*birthL*poleFade,rightGlow=alpha*birthR*poleFade;
    const buildL=blend(10,25,smoothSpan(t,645,1570)),buildR=blend(11,26,smoothSpan(t,952,1690));

    if(alpha>0){
      const pan=(1-reveal)*-12;
      ctx.save();ctx.translate(pan,5);ctx.globalAlpha=alpha*.26;
      if(medal.complete&&medal.naturalWidth){
        ctx.filter='saturate(.58) brightness(.77)';ctx.drawImage(medal,-150,-155,300,300);ctx.filter='none';
      }
      ctx.restore();
      ctx.save();ctx.globalCompositeOperation='lighter';
      light(ctx,left.x,left.y,143,ENERGY.blue.rgb,leftGlow*.29);
      light(ctx,right.x,right.y,149,ENERGY.red.rgb,rightGlow*.27);
      light(ctx,0,-38,168,ENERGY.purple.rgb,alpha*.24*smoothSpan(t,CAST.combine,2490));
      ctx.restore();
      ctx.save();ctx.globalAlpha=alpha;
      const ground=ctx.createRadialGradient(0,0,0,0,0,127);
      ground.addColorStop(0,'#080e33de');ground.addColorStop(.45,'#0c153a9c');ground.addColorStop(1,'#0d153400');
      ctx.translate(0,147);ctx.scale(1,.17);ctx.fillStyle=ground;ctx.fillRect(-127,-127,254,254);
      ctx.restore();

      const petY=71+(1-ready)*7+kick*13-compress*10+Math.sin(t*.003)*1.6;
      const petX=-2+Math.sin(t*.004)*1.5+Math.sin(t*.089)*kick*1.7;
      const concentrated=t>=437&&t<CAST.launch+225;
      // The expression and body deform together. The brows draw over the
      // native blue eyes, not a second face or a character swap.
      ctx.save();ctx.translate(petX,petY);
      const sx=1+.07*ready+.12*kick-.085*compress,sy=1-.09*ready-.16*kick+.14*compress;
      ctx.scale(sx,sy);
      const r=80,faceY=-r*.075;
      const renderer=window.SlimeAvatarRenderer;
      renderer.drawSlimeAvatar(ctx,{x:0,y:0,radius:r,skin:'classic',appearance:'cute-v2',bodyVariant:'infinity',
        emotion:t<300?'happy':t<437?'anticipating':concentrated?'focused':'joy',
        eyeClosure:concentrated?.29+.12*compress:0,mouthStyle:concentrated?'concentrated':'',
        faceColor:'#102a53',faceOffsetY:faceY,alpha,
        emotionTime:t,timestamp:t,gazeY:concentrated?-.28:0,
        gazeX:.43*(1-fuse)*(smoothSpan(t,800,1230)-smoothSpan(t,460,800))});
      if(concentrated){
        ctx.globalAlpha=alpha*smoothSpan(t,437,565);
        ctx.strokeStyle='#182a56';ctx.lineWidth=4.2;ctx.lineCap='round';
        for(const s of [-1,1]){
          ctx.beginPath();ctx.moveTo(s*37,faceY-14);ctx.quadraticCurveTo(s*29,faceY-13,s*17,faceY-8);ctx.stroke();
        }
      }
      if(charge>0){
        ctx.globalCompositeOperation='source-atop';
        light(ctx,-49,-8,64,ENERGY.blue.rgb,leftGlow*.19);
        light(ctx,46,-7,63,ENERGY.red.rgb,rightGlow*.16);
      }
      ctx.restore();
    }

    converge(ctx,left,'blue',t,alpha);converge(ctx,right,'red',t,alpha);
    poleField(ctx,left.x,left.y,buildL*(.48+.52*birthL)*(1-.37*fuse),'blue',t,leftGlow);
    poleField(ctx,right.x,right.y,buildR*(.48+.52*birthR)*(1-.37*fuse),'red',t-140,rightGlow);
    if(t>=CAST.combine-45&&t<CAST.impact+150){
      const settle=smoothSpan(t,CAST.combine-30,CAST.combine+230),held=smoothSpan(t,CAST.combine+150,CAST.launch-30);
      const travel=span(t,CAST.launch,CAST.impact),depth=travel**1.74;
      const pullback=Math.sin(Math.PI*span(t,CAST.launch-190,CAST.launch+15));
      const y=blend(-46,-2,depth)-8*pullback;
      const born=blend(13,40,settle)+held*5+Math.sin(t*.017)*1.05;
      const radius=born*(1-.12*pullback)+depth*150;
      const shotAlpha=(1-smoothSpan(t,CAST.impact-48,CAST.impact+130))*reveal*settle;
      if(travel>0&&travel<.96){
        ctx.save();ctx.globalCompositeOperation='lighter';
        for(let i=1;i<=3;i++){
          const v=Math.max(0,travel-i*.062)**1.74;
          ring(ctx,0,blend(-46,-2,v),(born+v*150)*.97,(born+v*150)*.65,
            i*.36,t*.005+i*.50,2.55,i%2?'#73dbff':'#fa80ff',2.2,shotAlpha*.23*(4-i)/3);
        }
        ctx.restore();
      }
      purpleOrb(ctx,0,y,radius,t-CAST.combine,shotAlpha);
    }
    burst(ctx,0,-46,112,span(t,CAST.combine,CAST.combine+415),reveal*.90);
    burst(ctx,0,-2,184,span(t,CAST.impact-18,CAST.impact+510),reveal*.93);
    ctx.restore();
  }

  function animateInfinity(root,tile,layer,play,signal,asset){
    const viewport=root.getBoundingClientRect(),origin=layer.getBoundingClientRect();
    const overlay=document.createElement('div');overlay.className='reward-fusion-layer';layer.prepend(overlay);
    const stage=document.createElement('div');stage.className='reward-fusion-stage';
    Object.assign(stage.style,{left:(viewport.left-origin.left)+'px',top:(viewport.top-origin.top)+'px',
      width:viewport.width+'px',height:viewport.height+'px'});
    const canvas=document.createElement('canvas');canvas.className='reward-fusion-art';
    stage.append(canvas);overlay.append(stage);
    const medal=tile.querySelector('.reward-day-infinity');
    const receipt=document.createElement('div');receipt.className='reward-fusion-receipt';
    const image=document.createElement('img');image.src=asset(window.SlimeInfinity.EMBLEM);image.alt='';
    const label=document.createElement('small');label.textContent='Новая сила';
    const name=document.createElement('strong');name.textContent='Бесконечность';
    receipt.append(image,label,name);stage.append(receipt);
    play(stage,[{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.91},{opacity:0}],
      {duration:CAST.tail,fill:'both'});
    play(receipt,[
      {opacity:0,scale:.66,transform:'translateY(12px)'},
      {opacity:1,scale:1.055,transform:'translateY(-3px)',offset:.23},
      {opacity:1,scale:1,transform:'translateY(0)',offset:.43},
      {opacity:1,scale:1,transform:'translateY(0)'}],
    {delay:CAST.reveal,duration:CAST.tail-CAST.reveal,fill:'both',easing:'cubic-bezier(.15,.55,.3,1)'});

    const canvasCtx=canvas.getContext('2d');
    const {width:w,height:h}=viewport;
    const dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    const start=performance.now();
    const paint=now=>{
      if(!overlay.isConnected||document.hidden){overlay.remove();return;}
      const t=now-start;
      const phase=t<CAST.charge?'focus':t<CAST.combine?'charge':t<CAST.launch?'fusion':
        t<CAST.impact?'launch':t<CAST.reveal?'impact':'receipt';
      if(overlay.dataset.phase!==phase)overlay.dataset.phase=phase;
      canvasCtx.setTransform(dpr,0,0,dpr,0,0);
      canvasCtx.clearRect(0,0,w,h);
      paintInfinityCast(canvasCtx,w,h,t,medal);
      if(t<CAST.impact+550)requestAnimationFrame(paint);
    };
    requestAnimationFrame(paint);
    signal(CAST.charge,'charge');signal(CAST.launch,'launch');signal(CAST.reveal+160,'unlocked');
    setTimeout(()=>overlay.remove(),CAST.tail+20);
  }

  // The pointer locks first. The prize travels off its own sector into the
  // center lens; only there does each tier reveal its distinct light pattern.
  const WHEEL_SCENES={common:{open:172,launch:325,land:1000,count:3},
    rare:{open:282,launch:455,land:1160,count:3},
    epic:{open:400,launch:680,land:1390,count:4},
    legendary:{open:550,launch:910,land:1690,count:5},
    prismatic:{open:685,launch:1080,land:1870,count:6}};
  function animateWheel(source,originNode,tier,play,icon,gemSrc) {
    const machine=source.closest('.wheel-display'),wheel=machine.querySelector('.gift-wheel-stage');
    const overlay=wheel.querySelector('.wheel-reveal'),pointer=wheel.querySelector('.gift-wheel-pointer');
    const hub=wheel.querySelector('.gift-wheel-hub'),token=originNode.closest('.wheel-token');
    const {open,launch,land}=WHEEL_SCENES[tier];
    overlay.getAnimations({subtree:true}).forEach(a=>a.cancel());
    overlay.replaceChildren();
    machine.classList.add('is-winning');
    overlay.dataset.scene=tier;
    const snap=wheel.querySelector('.wheel-disc-wash'),alloy=wheel.querySelector('.wheel-rim-alloy');
    const lightOn={common:125,rare:160,epic:192,legendary:245,prismatic:283}[tier];
    const pulse=[{opacity:0},{opacity:1,offset:.21},{opacity:.93,offset:.69},{opacity:0}];
    play(snap,pulse,{delay:lightOn,duration:land-lightOn+110,fill:'both'});
    play(alloy,pulse,{delay:lightOn,duration:land-lightOn+150,fill:'both'});
    const recoil=[{rotate:'0deg'},{rotate:'-11deg',offset:.22},{rotate:'5deg',offset:.54},{rotate:'0deg'}];
    play(pointer,recoil,{duration:280,easing:'ease-out'});
    const o=originNode.getBoundingClientRect(),b=hub.getBoundingClientRect();
    const dx=o.x+o.width/2-b.x-b.width/2,dy=o.y+o.height/2-b.y-b.height/2;
    const add=(name,element='i')=>{
      const part=document.createElement(element);part.className='wheel-scene-'+name;overlay.append(part);return part;
    };
    const effect=(name,frames,options)=>play(add(name),frames,{fill:'both',...options});
    const badge=add('medal','span'),img=document.createElement('img');img.src=icon;img.alt='';badge.append(img);
    const scale={common:.86,rare:.94,epic:1,legendary:1.06,prismatic:1.13}[tier];
    const displayMs=launch+230,floatEnd={common:155,rare:236,epic:310,legendary:450,prismatic:627}[tier];
    const windup=tier==='prismatic'?.22:.10;
    const revealFrames=[
      {translate:`${dx}px ${dy}px`,scale:.34,opacity:0,easing:'ease-out'},
      {translate:`${dx*.90}px ${dy*.76}px`,scale:.56,rotate:tier==='prismatic'?'y 55deg':'0deg',opacity:1,offset:windup,easing:'cubic-bezier(.14,.66,.23,1)'},
      {translate:'0 0',scale:scale*1.09,rotate:'0deg',opacity:1,offset:floatEnd/displayMs,easing:'ease-out'},
      {translate:'0 0',scale,rotate:'0deg',opacity:1,offset:(floatEnd+100)/displayMs},
      {translate:'0 0',scale,opacity:1,offset:(launch+65)/displayMs,easing:'ease-in'},
      {translate:'0 0',scale:.84,opacity:0}
    ];
    play(badge,revealFrames,{duration:displayMs,fill:'both'});
    play(hub.firstElementChild,[{opacity:1},{opacity:0,offset:.14},{opacity:0,offset:.75},{opacity:1}],
      {delay:tier==='prismatic'?230:56,duration:tier==='prismatic'?launch+40:launch+240,fill:'backwards'});
    if(token)play(token.firstElementChild,[{scale:1},{scale:.92,offset:.28},{scale:1.04,offset:.64},{scale:1}],
      {duration:255,easing:'ease-out'});
    const burst=[{scale:.55,opacity:0},{scale:1,opacity:1,offset:.3},{scale:1.45,opacity:0}];
    if(tier==='common'){
      effect('bubble',burst,{delay:open,duration:410,easing:'ease-out'});
    } else if(tier==='rare'){
      for(const dir of [-1,1]){
        effect('lens wheel-scene-lens--'+(dir<0?'left':'right'),[
          {translate:'0 0',scale:.59,opacity:0},
          {translate:`${dir*15}% 0`,scale:1,opacity:1,offset:.34},
          {translate:`${dir*32}% 0`,scale:1.14,opacity:0}
        ],{delay:open-42,duration:575,easing:'ease-out'});
      }
    } else if(tier==='epic'){
      effect('iris',[
        {scale:.49,opacity:0},{scale:.82,opacity:.8,offset:.20},
        {scale:1.01,opacity:1,offset:.54},{scale:1.12,opacity:0}
      ],{delay:97,duration:800,easing:'ease-out'});
      effect('orbit',[
        {rotate:'-60deg',scale:.82,opacity:0},{rotate:'-20deg',scale:.97,opacity:1,offset:.33},
        {rotate:'35deg',scale:1.04,opacity:.83,offset:.69},{rotate:'110deg',scale:1.13,opacity:0}
      ],{delay:open-177,duration:965,easing:'cubic-bezier(.25,.55,.3,1)'});
      for(const [i,[x,y]] of [[-36,-25],[37,-25],[-33,23],[32,24],[0,38]].entries()){
        effect('star',[
          {translate:'0 0',scale:.2,rotate:'-22deg',opacity:0},
          {translate:`${x*.83}% ${y*.83}%`,scale:1,opacity:1,offset:.40},
          {translate:`${x}% ${y}%`,scale:.15,rotate:'35deg',opacity:0}
        ],{delay:open-14+i*36,duration:570,easing:'ease-out'});
      }
    }
    if(tier==='legendary'){
      // Two contacts run down the actual rim from the pointer. The medal
      // turns face-on only after the housing starts to fill with warm light.
      for(const dir of [-1,1]){
        effect('charge wheel-scene-charge--'+(dir<0?'left':'right'),[
          {opacity:0,rotate:`${dir*4}deg`},{opacity:1,rotate:`${dir*32}deg`,offset:.29},
          {opacity:.85,rotate:`${dir*119}deg`,offset:.68},{opacity:0,rotate:`${dir*177}deg`}
        ],{delay:72,duration:650,easing:'cubic-bezier(.19,.62,.28,1)'});
      }
      effect('suncrest',[
        {opacity:0,scale:.64},{opacity:1,scale:.99,offset:.28},
        {opacity:.69,scale:1.09,offset:.62},{opacity:0,scale:1.21}
      ],{delay:open-95,duration:730,easing:'ease-out'});
      for(const [i,[x,y]] of [[-36,-26],[36,-26],[-27,29],[27,29],[0,-36]].entries()){
        effect('star wheel-scene-star--gold',[
          {translate:'0 0',scale:.2,opacity:0},
          {translate:`${x*.76}% ${y*.76}%`,scale:1,opacity:1,offset:.32},
          {translate:`${x}% ${y}%`,scale:.2,rotate:'38deg',opacity:0}
        ],{delay:open-30+i*46,duration:650,easing:'ease-out'});
      }
    }
    if(tier==='prismatic'){
      // Two spectral fans unfold behind the medal; delayed reflections
      // run around the rim instead of covering the item in a flat flash.
      for(const [i,dir] of [-1,1].entries()){
        effect('spectrum-fan wheel-scene-spectrum-fan--'+(dir<0?'left':'right'),[
          {opacity:0,scale:.56,rotate:`${23*dir}deg`},
          {opacity:1,scale:1.04,rotate:'0deg',offset:.36},
          {opacity:0,scale:1.09,rotate:`${-12*dir}deg`}
        ],{delay:open-145+105*i,duration:799,easing:'ease-out'});
        effect('spectral-ring wheel-scene-spectral-ring--'+(dir<0?'left':'right'),[
          {opacity:0,rotate:`${dir*4}deg`},{opacity:1,rotate:`${dir*56}deg`,offset:.29},
          {opacity:.79,rotate:`${dir*143}deg`,offset:.72},{opacity:0,rotate:`${dir*178}deg`}
        ],{delay:143+i*88,duration:870,easing:'ease-out'});
      }
      for(const [i,[x,y]] of [[-36,-23],[32,-28],[-32,21],[34,21],[0,38]].entries()){
        const mote=add('mote','img');mote.src=gemSrc;mote.alt='';
        const r=wheel.clientWidth;
        play(mote,[{scale:.22,opacity:0},{translate:`${r*x*.008}px ${r*y*.008}px`,scale:1,opacity:1,offset:.36},
          {translate:`${r*x*.011}px ${r*y*.011}px`,scale:.32,opacity:0,rotate:'42deg'}],
          {delay:open+i*59,duration:670,easing:'ease-out',fill:'both'});
      }
    }
    play(source,[{filter:'brightness(1)'},{filter:'brightness(1.23)',offset:.33},{filter:'brightness(1)'}],
      {delay:open,duration:355,easing:'ease-out'});
    setTimeout(()=>{
      if(overlay.dataset.scene!==tier||badge.parentElement!==overlay)return;
      overlay.replaceChildren();delete overlay.dataset.scene;machine.classList.remove('is-winning');
    },land+390);
    return hub;
  }

  // This layer plays a receipt from the committed reward; it never awards anything.
  function celebrate(root,source,{asset,tier='common',items=[],reduced=false,cue=()=>{},originNode=source,wheelPrize=null,newPower=false}) {
    const target=document.querySelector('#panelTitle .rewards-balance'),layer=root?.querySelector('.reward-flights');
    if(!source||!target||!layer)return;
    const alive=()=>root.isConnected&&source.getClientRects().length&&!root.closest('.hidden');
    const signal=(at,event)=>setTimeout(()=>cue(event,Boolean(alive())&&(!isFusion||source.classList.contains('is-revealing'))),at);
    const isBay=originNode.classList.contains('reward-day');
    const isFusion=isBay&&tier==='prismatic'&&newPower;
    if(reduced){
      if(isFusion){
        const live=root.querySelector('.reward-unlock-status');
        live.textContent='Открыта новая сила: Бесконечность';
        source.querySelector('.reward-day-state').replaceChildren('Сила открыта');
      }
      cue('land',true);return;
    }
    const play=(el,keyframes,options)=>el.animate(keyframes,options).finished.catch(()=>{});
    if(isBay){
      originNode.classList.add('is-revealing');
      setTimeout(()=>originNode.classList.remove('is-revealing'),isFusion?CAST.end:1400);
    }
    const scene=isBay?WELL_SCENES[tier==='prismatic'&&!isFusion?'common':tier]:null,wheel=wheelPrize?WHEEL_SCENES[tier]:null;
    const reveal=scene?.[1]??wheel?.open??110;
    const duration=scene?.[2]??wheel?.land??845;
    if(scene){animateBay(originNode,scene,play);cue('press',true);}
    if(isFusion){
      animateInfinity(root,originNode,layer,play,signal,asset);
      setTimeout(()=>{
        if(alive()&&source.classList.contains('is-revealing'))
          root.querySelector('.reward-unlock-status').textContent='Открыта новая сила: Бесконечность';
      },CAST.reveal+230);
    }
    const sourceArt=wheel?animateWheel(source,originNode,tier,play,asset(rules.WHEEL_TYPES[wheelPrize.type].icon),asset(tierArt(tier))):
      originNode.querySelector('[data-reward-origin]')||originNode;
    const center=node=>{const b=node.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2};};
    const origin=center(sourceArt),layerOrigin=layer.getBoundingClientRect();
    const spot=(el,x,y)=>{el.style.left=`${x-layerOrigin.left}px`;el.style.top=`${y-layerOrigin.top}px`;};
    signal(reveal,'open');

    let firstArrival=Infinity;
    for(const item of items) {
      if(item.kind!=='currency')continue;
      const count=scene?.[3]??wheel?.count??3;
      const endpoint=target,launch=origin;
      for(let i=0;i<count;i++){
        const img=document.createElement('img');img.src=asset(item.src);img.className=`reward-fly reward-fly--${item.kind}`;
        spot(img,launch.x,launch.y);layer.append(img);
        const dir=i-(count-1)/2,destination=center(endpoint),dx=destination.x-launch.x,dy=destination.y-launch.y;
        const pose=(x,y,k,r)=>`translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) rotate(${r}deg) scale(${k})`;
        const hold=isFusion?CAST.shards-CAST.combine:0;
        const launchAt=wheel?.launch??(reveal+hold);
        const delay=launchAt+i*46,flight=duration-launchAt+i*7;
        firstArrival=Math.min(firstArrival,delay+flight);
        const spread=dir*(isBay?10:tier==='prismatic'?18:tier==='legendary'?16:tier==='epic'?14:10);
        const lift=(isBay?-25:-33)-Math.max(0,11-Math.abs(dir)*4);
        const deviate=i%2===0?-1:1, bend=deviate*12+spread*.21;
        play(img,[
          {transform:pose(0,0,.4,0),opacity:0,easing:'cubic-bezier(.15,.55,.3,1)'},
          {transform:pose(spread,lift,1.06,dir*11),opacity:1,offset:.26,easing:'ease-in-out'},
          {transform:pose(spread+bend*.28,lift-7,1.02,dir*8),opacity:1,offset:.41,easing:'cubic-bezier(.42,0,.21,1)'},
          {transform:pose(dx*.56+bend,dy*.54-18,.78,dir*4),opacity:1,offset:.71,easing:'ease-in'},
          {transform:pose(dx,dy,.38,0),opacity:.94,offset:.95},
          {transform:pose(dx,dy,.31,0),opacity:0}
        ],{duration:flight,delay,fill:'both'}).then(()=>img.remove());
      }
    }
    if(Number.isFinite(firstArrival)){
      const arrival=firstArrival;
      signal(arrival,'land');
      setTimeout(()=>{
        if(!alive())return;
        if(items.some(item=>item.kind==='currency'))play(target,[{scale:1},{scale:1.10,filter:'brightness(1.16)',offset:.33},{scale:1}],{duration:280,easing:'ease-out'});
      },arrival);
    }

  }
  function settle(root) {
    const status=root?.querySelector('.reward-unlock-status');if(status)status.textContent='';
    const layer=root?.querySelector('.reward-flights');
    layer?.getAnimations({subtree:true}).forEach(fx=>fx.cancel());
    layer?.replaceChildren();
    root?.querySelectorAll('.reward-cell-stage').forEach(bay=>{bay.getAnimations({subtree:true}).filter(a=>!(a instanceof CSSAnimation)).forEach(a=>a.cancel());bay.querySelector('.reward-cell-fx').replaceChildren();const canvas=bay.querySelector('.reward-infinity-pet.is-painted canvas');if(canvas)paintPetPose(canvas)});
    root?.querySelectorAll('.wheel-display').forEach(machine=>{
      machine.getAnimations({subtree:true}).filter(a=>!(a instanceof CSSAnimation)).forEach(a=>a.cancel());
      const overlay=machine.querySelector('.wheel-reveal');
      overlay.replaceChildren();delete overlay.dataset.scene;
    });
    root?.querySelectorAll('.is-winning,.is-revealing').forEach(el=>el.classList.remove('is-winning','is-revealing'));
  }

  window.SlimeRewardsPanel=Object.freeze({markup,paintSpecial,drawWheel,moveWheel,wheelPrizeOrigin,update,celebrate,settle,dayTier});
})();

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
              <i class="reward-infinity-orb orb-blue"></i><i class="reward-infinity-orb orb-red"></i>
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
          <i class="wheel-socket" aria-hidden="true"></i>
          <div class="gift-wheel-stage" role="img" aria-label="Колесо подарков">
            <div class="gift-wheel-frame" aria-hidden="true"><i class="wheel-rim-alloy"></i><div class="gift-wheel-rotor">
              <canvas id="rewardWheelDisc" width="640" height="640"></canvas><i class="wheel-disc-wash"></i>
              ${rules.WHEEL_PRIZES.map((prize,i)=>{
                const a=(-Math.PI/2+i*rules.sectorArc()*Math.PI/180), x=50+34.0*Math.cos(a), y=50+34.0*Math.sin(a);
                const icon=asset(rules.WHEEL_TYPES[prize.type].icon);
                const jewel=prize.tier==='common'?'':`<img class="wheel-sector-gem reward-rarity-gem" src="${asset(tierArt(prize.tier))}" alt=""
                  style="--gx:${(50+44*Math.cos(a)).toFixed(2)}%;--gy:${(50+44*Math.sin(a)).toFixed(2)}%">`;
                return `<div class="wheel-token" data-sector="${i}" data-tier="${prize.tier}" style="--token-x:${x.toFixed(2)}%;--token-y:${y.toFixed(2)}%;--token-delay:${-i*241}ms"><span class="wheel-token-prize"><img src="${icon}" alt=""><b>${prize.amount}</b></span></div>${jewel}`;
              }).join('')}
            </div><div class="gift-wheel-hub"><img src="${gift}" alt=""></div>
            <i class="wheel-bolt bolt-a"></i><i class="wheel-bolt bolt-b"></i><i class="wheel-bolt bolt-c"></i><i class="wheel-bolt bolt-d"></i></div>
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
          ${clock('wheelTimer','До бесплатного запуска')}
        </div>
      </div>
      <div class="reward-unlock-status" role="status"></div><div class="reward-flights" aria-hidden="true"></div>
    </section>`;
  }
  function paintWheel(canvas,highlight=-1) {
    if(!canvas)return;
    const ctx=canvas.getContext('2d'),c=320,r=306;
    const faces={
      common:['#c0fff0','#59cfc3','#237b86','#d7fff1'],
      epic:['#f7ddff','#b98afa','#7443b7','#fff2ff'],
      legendary:['#fff0ae','#f5b948','#ae5b34','#fff7cc'],
      prismatic:['#e4fffd','#a6b0fc','#546ace','#fff1ff']
    };
    ctx.clearRect(0,0,640,640);
    const disc=ctx.createRadialGradient(c,c,95,c,c,318);
    disc.addColorStop(0,'#2d6c86');disc.addColorStop(.85,'#153f63');disc.addColorStop(1,'#0c294d');
    ctx.fillStyle=disc;ctx.beginPath();ctx.arc(c,c,319,0,Math.PI*2);ctx.fill();
    function bay(a,b,outer,inner) {
      ctx.beginPath();
      ctx.arc(c,c,outer,a,b);
      ctx.arc(c,c,inner,b-.028,a+.028,true);
      ctx.closePath();
    }
    const half=rules.sectorArc()*Math.PI/360;
    rules.WHEEL_PRIZES.forEach(({tier},i)=>{
      const mid=-Math.PI/2+i*half*2,a=mid-half+.023,b=mid+half-.023;
      const [top,base,edge,highlightTone]=faces[tier],win=i===highlight;
      const g=ctx.createRadialGradient(c,c,100,c,c,r);
      g.addColorStop(0,edge);g.addColorStop(.52,base);g.addColorStop(.94,top);g.addColorStop(1,win?highlightTone:base);
      bay(a,b,r,102);
      ctx.fillStyle=g;ctx.fill();ctx.lineJoin='round';ctx.lineWidth=7;ctx.strokeStyle=edge;ctx.stroke();
      bay(a+.012,b-.012,r-9,110);ctx.lineWidth=win?7:2;ctx.strokeStyle=win?highlightTone:'#e5fdff9d';ctx.stroke();
      ctx.beginPath();ctx.arc(c,c,r-21,a+.03,b-.03);ctx.strokeStyle=win?highlightTone:'#e9ffff80';ctx.lineWidth=win?10:4;ctx.stroke();
      if(tier==='prismatic'){
        const spectrum=ctx.createLinearGradient(c+Math.cos(a)*r,c+Math.sin(a)*r,c+Math.cos(b)*r,c+Math.sin(b)*r);
        ['#6be8f780','#a387ff15','#ffb9f08f','#fff2be9c'].forEach((color,i)=>spectrum.addColorStop(i/3,color));
        bay(a+.012,b-.012,r-11,110);ctx.fillStyle=spectrum;ctx.fill();
      }
    });
    for(const rad of [101,312]){
      ctx.beginPath();ctx.arc(c,c,rad,0,Math.PI*2);
      ctx.strokeStyle=rad===101?'#61b8d2':'#4c91b3';ctx.lineWidth=5;ctx.stroke();
    }
  }

  function drawWheel(canvas) {
    if(!canvas)return;
    paintWheel(canvas,Number(canvas.dataset.highlight??-1));
  }

  function moveWheel(canvas,angle) {
    if(!canvas||!Number.isFinite(angle))return;
    // The textured rotor turns; its badges counter-rotate around their own centers.
    canvas.parentElement.style.setProperty('--wheel-angle', angle+'deg');
  }

  function markWheelSector(canvas,index) {
    if(!canvas||Number(canvas.dataset.highlight??-1)===index)return;
    canvas.dataset.highlight=String(index);
    paintWheel(canvas,index);
    canvas.parentElement.querySelectorAll('.wheel-token').forEach((el,i)=>el.classList.toggle('is-winner',i===index));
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
    tickClock(q('#wheelTimer'),s.wheelWait);
    const prize=!pending&&model.lastPrize?.kind==='wheel'?model.lastPrize.prize:null;
    const slot=rules.wheelIndex(prize),pane=q('#wheelPrize'),wheelStage=q('.gift-wheel-stage');
    pane.classList.toggle('has-prize',!!prize);
    pane.dataset.rewardTier=prize?.tier||'common';
    wheelStage.classList.toggle('is-spinning',!!pending);
    wheelStage.dataset.wheelTier=prize?.tier||'common';
    markWheelSector(q('#rewardWheelDisc'),slot);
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
  const WELL_SCENES={
    common:['plain',224,895,3],rare:['plain',224,895,3],epic:['foil',350,1010,3],
    legendary:['crown',425,1160,4],prismatic:['fusion',770,2290,4]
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

  // The two energies start in the actual day-seven bay. The outgoing shot
  // is picked up by the same non-interactive layer as the currency receipt.
  const FUSION_LAUNCH=1050,FUSION_END=2580;
  function animateInfinity(root,tile,layer,play,signal,asset){
    const pair=tile.querySelector('.reward-infinity-pair'),pet=pair.querySelector('.reward-infinity-pet');
    const canvas=pet.querySelector('canvas'),emb=pair.querySelector('.reward-day-infinity');
    const box=pair.getBoundingClientRect(),stage=tile.querySelector('.reward-cell-stage');
    const x=box.x+box.width*.5,y=box.y+box.height*.32;
    const viewport=root.getBoundingClientRect(),origin=layer.getBoundingClientRect();
    const cx=viewport.x+viewport.width*.5,cy=viewport.y+viewport.height*.48;
    const center=(el,left,top)=>{el.style.left=left-origin.left+'px';el.style.top=top-origin.top+'px';};
    const overlay=document.createElement('div');overlay.className='reward-fusion-layer';layer.prepend(overlay);
    const add=(name,element='i')=>{
      const part=document.createElement(element);part.className='reward-fusion-'+name;overlay.append(part);return part;
    };
    const effect=(el,keys,opts)=>play(el,keys,{fill:'both',...opts});
    const delta=(x,y)=>x+'px '+y+'px';
    const initialPose=(nx,ny)=>`calc(-50% + ${nx}px) ${ny}px`;
    const easing='cubic-bezier(.18,.71,.30,1)';
    for(const orb of pair.querySelectorAll('.reward-infinity-orb')){
      const r=orb.getBoundingClientRect(),sign=orb.classList.contains('orb-blue')?-1:1;
      const dx=x-r.x-r.width/2,dy=y-r.y-r.height/2;
      effect(orb,[
        {translate:delta(0,0),scale:1,opacity:1},
        {translate:delta(sign*5,4),scale:1.04,opacity:1,offset:.21,easing},
        {translate:delta(dx*.29,dy-10),scale:1.28,opacity:1,offset:.50},
        {translate:delta(dx*.70,dy-8*sign),scale:1.12,opacity:1,offset:.75,easing:'ease-in'},
        {translate:delta(dx,dy),scale:.57,opacity:.94,offset:.95},
        {translate:delta(dx,dy),scale:.4,opacity:0}
      ],{duration:790});
    }
    effect(emb,[{opacity:.44},{opacity:.66,offset:.65},{opacity:.52,offset:.81},{opacity:.44}],{duration:1050});
    effect(pet,[
      {translate:initialPose(0,0),scale:'1'},
      {translate:initialPose(0,3),scale:'1.08 .89',offset:.19},
      {translate:initialPose(0,-2),scale:'.93 1.09',offset:.54},
      {translate:initialPose(0,1),scale:'1.075 .93',offset:.64},
      {translate:initialPose(0,4),scale:'1.12 .84',offset:.72},
      {translate:initialPose(0,-2),scale:'.96 1.05',offset:.83},
      {translate:initialPose(0,0),scale:'1'}
    ],{duration:1530});
    const face=(time,emotion,gaze)=>setTimeout(()=>{
      if(overlay.isConnected&&pet.classList.contains('is-painted'))paintPetPose(canvas,emotion,gaze)
    },time);
    face(110,'anticipating',-.28);face(420,'anticipating',.27);
    face(710,'surprised',0);face(1190,'joy',0);face(1860,'happy',0);
    const charge=add('charge');center(charge,x,y);
    effect(charge,[{opacity:0,scale:.5},{opacity:.82,scale:1,offset:.82},{opacity:0,scale:1.4}],
      {delay:265,duration:710,easing});
    const shot=add('shot');center(shot,x,y);
    const dx=cx-x,dy=cy-y;
    effect(shot,[
      {opacity:0,scale:.34,translate:'0 0',rotate:'-20deg'},
      {opacity:1,scale:.71,translate:'0 0',rotate:'0deg',offset:.12},
      {opacity:1,scale:.89,translate:'0 0',rotate:'18deg',offset:.35},
      {opacity:1,scale:1.08,translate:delta(dx*.30,dy*.36),rotate:'37deg',offset:.57,easing:'cubic-bezier(.53,.03,.69,.34)'},
      {opacity:.96,scale:5.7,translate:delta(dx,dy),rotate:'86deg',offset:.86,easing:'ease-out'},
      {opacity:0,scale:7.3,translate:delta(dx,dy),rotate:'105deg'}
    ],{delay:766,duration:610});
    const halo=add('halo');center(halo,cx,cy);
    for(const [xOffset,yOffset,t,tone] of [[-98,-65,0,'blue'],[100,49,56,'red'],[71,-79,105,'ice'],[-72,68,124,'ice']]){
      const gleam=add('gleam');
      gleam.dataset.tone=tone;center(gleam,cx,cy);
      const spread=Math.min(.96,viewport.width/375);
      effect(gleam,[
        {opacity:0,translate:delta(xOffset*.54*spread,yOffset*.54),scale:.45},
        {opacity:1,translate:delta(xOffset*.92*spread,yOffset*.92),scale:1,offset:.36},
        {opacity:0,translate:delta(xOffset*1.12*spread,yOffset*1.12),scale:.45}
      ],{delay:1270+t,duration:505,easing:'ease-out'});
    }
    effect(halo,[{opacity:0,scale:.2},{opacity:.88,scale:1.1,offset:.22},{opacity:0,scale:2.6}],
      {delay:1220,duration:570,easing:'ease-out'});
    const scrim=add('scrim');center(scrim,viewport.x,viewport.y);
    scrim.style.width=viewport.width+'px';scrim.style.height=viewport.height+'px';
    effect(scrim,[{opacity:0},{opacity:1,offset:.28},{opacity:1,offset:.80},{opacity:0}],
      {delay:980,duration:1450,easing:'ease-in-out'});
    const receipt=add('receipt','div');center(receipt,cx,cy);
    const image=document.createElement('img');image.src=asset(window.SlimeInfinity.EMBLEM);image.alt='';
    const label=document.createElement('small');label.textContent='Новая сила';
    const name=document.createElement('strong');name.textContent='Бесконечность';
    receipt.append(image,label,name);
    effect(receipt,[
      {opacity:0,scale:.69,transform:'translateY(12px)'},
      {opacity:1,scale:1.07,transform:'translateY(-3px)',offset:.18},
      {opacity:1,scale:1,transform:'translateY(0)',offset:.36},
      {opacity:1,scale:1,transform:'translateY(0)',offset:.80},
      {opacity:0,scale:.97,transform:'translateY(-5px)'}
    ],{delay:1280,duration:1160,easing:'ease-out'});
    effect(stage,[{filter:'brightness(1)'},{filter:'brightness(1.23)',offset:.28},{filter:'brightness(1)'}],
      {delay:FUSION_LAUNCH,duration:410});
    signal(100,'charge');signal(FUSION_LAUNCH,'launch');
    setTimeout(()=>{
      if(!overlay.isConnected)return;
      overlay.remove();
      for(const el of [pet,emb,...pair.querySelectorAll('.reward-infinity-orb')])
        el.getAnimations().filter(a=>!(a instanceof CSSAnimation)).forEach(a=>a.cancel());
    },FUSION_END);
  }

  // The pointer locks first. The prize travels off its own sector into the
  // center lens; only there does each tier reveal its distinct light pattern.
  const WHEEL_SCENES={common:{open:172,launch:325,land:1000,count:3},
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
    const lightOn={common:125,epic:192,legendary:245,prismatic:283}[tier];
    const pulse=[{opacity:0},{opacity:1,offset:.21},{opacity:.84,offset:.61},{opacity:0}];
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
    const badge=add('medal'),img=document.createElement('img');img.src=icon;img.alt='';badge.append(img);
    const scale={common:.86,epic:1,legendary:1.10,prismatic:1.18}[tier];
    const displayMs=launch+230,floatEnd={common:155,epic:310,legendary:450,prismatic:627}[tier];
    const windup=tier==='prismatic'?.22:.10;
    const revealFrames=[
      {translate:`${dx}px ${dy}px`,scale:.34,opacity:0,easing:'ease-out'},
      {translate:`${dx*.90}px ${dy*.76}px`,scale:.56,rotate:tier==='prismatic'?'y 55deg':'0deg',opacity:1,offset:windup,easing:'cubic-bezier(.14,.66,.23,1)'},
      {translate:'0 0',scale:scale*1.14,opacity:1,offset:floatEnd/displayMs,easing:'ease-out'},
      {translate:'0 0',scale,opacity:1,offset:(floatEnd+100)/displayMs},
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
          {opacity:.94,scale:1,rotate:'0deg',offset:.36},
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
      setTimeout(()=>originNode.classList.remove('is-revealing'),isFusion?FUSION_END:1400);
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
      },1280);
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
        const hold=isFusion?820:0;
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

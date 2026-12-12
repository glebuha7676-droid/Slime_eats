(() => {
  'use strict';
  const rules=window.SlimeDailyRewards;
  const CURRENCY='assets/worlds/shared/ores/currency.webp';
  const GIFT='assets/ui/gift.webp';
  const dayTier=day=>day===7?'gold':day===4?'silver':'mint';
  const wheelTier=amount=>amount===75?'gold':amount>=40?'silver':'mint';
  const tiers={mint:'',silver:'Серебро',gold:'Золото'};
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
  // The wall is one machine, but each dock is cut differently. Highlights,
  // fasteners and physical load LEDs are drawn into the face, not over the loot.
  const BAY_SKINS=[
    ['#93e7e8','#328faa','#195272','#092c49','#62e9e3'],
    ['#a0f5eb','#3eaeae','#1c627d','#0d3854','#9dffe7'],
    ['#a3eeff','#549fd3','#255b92','#122f58','#86dfff'],
    ['#f2fcff','#8eb1cd','#415f91','#172e57','#d0f9ff'],
    ['#b2f3be','#5aaf94','#2b6879','#113c55','#aafdc4'],
    ['#d3bdff','#8971cb','#4b4d99','#212d5b','#e2c6ff'],
    ['#fff0ad','#db9d56','#92553d','#462c48','#ffda7c']
  ];
  const BAY_WIDTHS=[30,33,38,43,43,49,76];
  function bayArt(day) {
    const [rim,face,low,channel,lamp]=BAY_SKINS[day-1],wide=day===7,large=day>=4;
    const h=BAY_WIDTHS[day-1],a=80-h,b=80+h,x=wide?326:160,center=wide?83:80;
    const id=`bay${day}`,u=part=>`url(#${id}-${part})`;
    const side=wide?24:large?16:21;
    const lipRight=wide?118:b,lipLeft=wide?29:a;
    const lipY=large?71:75;
    const shapes=[
      'M27 81V46Q27 29 44 24H116Q133 30 133 46V81Q127 92 116 93H44Q32 92 27 81Z',
      'M21 79V43Q25 23 43 21H116Q136 25 139 43V79Q131 91 119 92H41Q29 91 21 79Z',
      'M18 77V42L31 28Q38 18 47 17H113Q122 18 129 28L142 42V77L130 91H30Z',
      'M16 79V37L31 21L40 13H120L129 21L144 37V79L132 92H28Z',
      'M14 79V33Q14 24 31 16L38 19Q80 13 122 19L129 16Q146 24 146 33V79 Q135 94 118 94H42Q25 94 14 79Z',
      'M13 68V35L35 13L48 24H112L125 13L147 35V68L136 86L108 94H52L24 86Z',
      'M15 75V34L39 15H124L147 26H285L310 38V75L297 91H29Z'
    ];
    const shape=shapes[day-1];
    const backing=wide
      ? 'M23 74V38L43 22H121L145 33H283L302 42V73L294 82H31Z'
      : day===6 ? 'M21 68V39L36 24L48 32H112L124 24L139 39V68L130 82L105 88H55L30 82Z'
      : day===5 ? 'M21 75V35Q25 28 36 25Q80 19 124 25Q135 28 139 35V75L123 87H37Z'
      : day===1 ? 'M34 79V48Q34 34 49 30H111Q126 34 126 48V79L116 85H44Z'
      : `M${side+7} 76V39L42 25H118L${153-side} 39V76L125 84H35Z`;
    const brackets=wide
      ? `<path d="M22 37 L39 19 52 21 28 44Z M127 22 L147 30 157 39 143 37Z M287 32 L305 41 302 51 292 44Z" fill="${face}" stroke="${channel}" stroke-width="2"/><path d="M27 37L43 23M133 27L146 34M289 35L302 43" fill="none" stroke="${rim}" stroke-width="2.4" stroke-linecap="round"/>`
      : day===6 ? `<path d="M22 35L35 19 43 26 30 40Z M138 35L125 19 117 26 130 40Z" fill="${face}" stroke="${channel}" stroke-width="2"/><path d="M29 33L35 27M131 33L125 27" stroke="${lamp}" stroke-width="3" stroke-linecap="round"/>`
      : day===5 ? `<circle cx="23" cy="33" r="6" fill="${face}" stroke="${channel}" stroke-width="2"/><circle cx="137" cy="33" r="6" fill="${face}" stroke="${channel}" stroke-width="2"/><path d="M22 32l2 -1M136 32l2 -1" stroke="${lamp}" stroke-width="3" stroke-linecap="round"/>`
      : large ? `<path d="M13 57L14 40 29 32 34 39 22 58Z M147 57L146 40 131 32 126 39 138 58Z" fill="${u('metal')}" stroke="${channel}" stroke-width="2.5"/><path d="M18 45L27 38M142 45L133 38" stroke="${rim}" stroke-width="3" stroke-linecap="round"/>` : '';
    const n=wide?5:day===4?2:day>=5?4:day;
    const leds=Array.from({length:n},(_,i)=>`<rect x="${center-(n*9-3)/2+i*9}" y="84" width="6" height="3" rx="1.5" fill="${lamp}"/>`).join('');
    return `<svg class="reward-bay-art" aria-hidden="true" viewBox="0 0 ${x} 100" preserveAspectRatio="none">
      <defs>
        <linearGradient id="${id}-metal" x2="0" y2="100%"><stop stop-color="${rim}"/><stop offset=".29" stop-color="${face}"/><stop offset=".90" stop-color="${low}"/></linearGradient>
        <radialGradient id="${id}-well" cx="48%" cy="91%" r="73%"><stop stop-color="${low}"/><stop offset="1" stop-color="${channel}"/></radialGradient>
        <linearGradient id="${id}-deck" x2="0" y2="100%"><stop stop-color="${rim}"/><stop offset=".63" stop-color="${face}"/><stop offset="1" stop-color="${low}"/></linearGradient>
      </defs>
      <path d="${shape}" stroke="#062b44" stroke-width="4" fill="${u('metal')}"/>
      <path d="${backing}" fill="${u('well')}" stroke="${low}" stroke-width="2"/>
      <path d="${['M46 26H114','M47 22H113','M45 19H115','M42 15H118','M40 22Q80 16 120 22','M51 26H109','M39 17H124L149 28H281'][day-1]}" fill="none" stroke="${rim}" stroke-width="2.4" opacity=".84" stroke-linecap="round"/>
      ${brackets}
      <ellipse cx="${center}" cy="89" rx="${wide?65:h+9}" ry="8" fill="#051c34" opacity=".44"/>
      <path d="M${lipLeft-9} ${lipY}Q${center} ${lipY-15} ${lipRight+9} ${lipY}L${lipRight+8} 83Q${center} 101 ${lipLeft-8} 83Z" fill="${u('metal')}" stroke="${channel}" stroke-width="2.5"/>
      <ellipse cx="${center}" cy="${lipY+1}" rx="${wide?55:h+9}" ry="${wide?10:9}" fill="${u('deck')}" stroke="${rim}" stroke-width="1.4"/>
      <path d="M${center-(wide?34:h*.63)} ${lipY-2}Q${center} ${lipY-11} ${center+(wide?34:h*.63)} ${lipY-2}" fill="none" stroke="#f8ffff" stroke-width="1.45" stroke-linecap="round" opacity=".65"/>
      <rect x="${center-n*4.5-2}" y="81" width="${n*9+4}" height="9" rx="4" fill="${channel}"/>
      ${leds}
    </svg>`;
  }
  function markup({model,tab,asset}) {
    const s=rules.status(model),flask=asset(CURRENCY),gift=asset(GIFT),emblem=asset(window.SlimeInfinity.EMBLEM);
    const claimedInCycle=s.dailyAvailable&&model.dailyClaimed===7?0:model.dailyClaimed;
    const days=rules.DAILY.map((amount,i)=>{
      const day=i+1,received=day<=claimedInCycle,current=day===s.day,final=day===7;
      const isAvailable=current&&s.dailyAvailable,marked=received?'Забрано':isAvailable?'Сегодня':'Закрыто',tier=dayTier(day);
      const unlocked=final&&model.infinityUnlocked;
      return `<div class="reward-day ${received?'is-received':isAvailable?'is-today':'is-future'} ${final?'is-final':''}" data-reward-day="${day}" data-reward-tier="${tier}" role="group" ${isAvailable?'aria-current="true"':''}
        aria-label="День ${day}: ${amount} осколков${final?(unlocked?', Бесконечность уже открыта':', сила Бесконечность'):''}. ${marked}">
        <div class="reward-cell-label"><small>День ${day}</small>${tiers[tier]?`<small class="reward-cell-metal">${tiers[tier]}</small>`:''}</div>
        <div class="reward-cell-stage" aria-hidden="true">
          <i class="reward-platform-light"></i>
          ${bayArt(day)}
          ${final?`<img class="reward-day-infinity" src="${emblem}" alt="">`:''}
          <div class="reward-cell-prize">
            ${final?`<strong>Бесконечность</strong>`:''}
            <span class="reward-day-loot"><img src="${flask}" data-reward-origin alt=""><b>+${amount}</b></span>
          </div>
          <span class="reward-cell-fx"></span>
        </div>
        <span class="reward-day-state"><i aria-hidden="true"></i>${marked}</span>
      </div>`;
    }).join('');
    return `<section class="rewards-hub" aria-label="Ежедневные подарки и колесо">
      <div class="rewards-tabs" role="tablist" aria-label="Подарки"><button id="rewardDailyTab" role="tab" aria-controls="rewardDailyPane" aria-selected="${tab==='daily'}" tabindex="${tab==='daily'?0:-1}" data-rewards-tab="daily">Подарки <i class="rewards-notification" data-daily-dot aria-hidden="true" ${s.dailyAvailable?'':'hidden'}></i></button><button id="rewardWheelTab" role="tab" aria-controls="rewardWheelPane" aria-selected="${tab==='wheel'}" tabindex="${tab==='wheel'?0:-1}" data-rewards-tab="wheel">Колесо <i class="rewards-notification" data-wheel-dot aria-hidden="true" ${s.freeAvailable?'':'hidden'}></i></button></div>
      <div class="rewards-pane" id="rewardDailyPane" role="tabpanel" aria-labelledby="rewardDailyTab" ${tab==='daily'?'':'hidden'}>
        <div class="reward-week">${days}</div>
        <div class="reward-dock daily-dock"><button id="dailyClaimBtn" class="reward-action" type="button" ${s.dailyAvailable?'':'disabled hidden'}><span></span></button>${clock('dailyTimer','До следующего подарка')}</div>
      </div>
      <div class="rewards-pane" id="rewardWheelPane" role="tabpanel" aria-labelledby="rewardWheelTab" ${tab==='wheel'?'':'hidden'}>
        <div class="wheel-display">
          <div class="wheel-machine-header"><h3>Колесо подарков</h3><span class="wheel-machine-lights" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></div>
          <div class="wheel-playfield">
          <i class="wheel-cradle" aria-hidden="true"></i>
          <div class="gift-wheel-stage" role="img" aria-label="Колесо подарков">
            <div class="gift-wheel-frame" aria-hidden="true"><div class="gift-wheel-rotor">
              <canvas id="rewardWheelDisc" width="640" height="640"></canvas>
              ${rules.WHEEL.map((amount,i)=>{
                const a=(-Math.PI/2+i*Math.PI/4), x=50+34.0*Math.cos(a), y=50+34.0*Math.sin(a);
                return '<div class="wheel-token" data-sector="'+i+'" data-tier="'+wheelTier(amount)+'" style="--token-x:'+x.toFixed(2)+'%;--token-y:'+y.toFixed(2)+'%;--token-delay:'+-i*241+'ms"><span class="wheel-token-prize"><img src="'+flask+'" alt=""><b>'+amount+'</b></span></div>';
              }).join('')}
            </div><div class="gift-wheel-hub"><img src="${gift}" alt=""></div>
            <i class="wheel-bolt bolt-a"></i><i class="wheel-bolt bolt-b"></i><i class="wheel-bolt bolt-c"></i><i class="wheel-bolt bolt-d"></i></div>
            <span class="gift-wheel-pointer" aria-hidden="true"></span>
          </div>
          </div>
          <div id="wheelPrize" class="wheel-prize" role="status" aria-live="polite" data-reward-tier="mint">
            <img src="${flask}" alt=""><div><strong id="wheelPrizeTitle">До 75 осколков</strong><small id="wheelPrizeCopy">Один бесплатный запуск в день</small></div>
          </div>
        </div>
        <div class="reward-dock">
          <button id="wheelSpinBtn" class="reward-action" type="button"><span></span></button>
          ${clock('wheelTimer','До бесплатного запуска')}<p id="wheelAdHint" class="reward-footnote"></p>
        </div>
      </div>
      <div class="reward-flights" aria-hidden="true"></div>
    </section>`;
  }
  function paintWheel(canvas,highlight=-1) {
    if(!canvas)return;
    const ctx=canvas.getContext('2d'),c=320,r=306;
    const faces=[
      ['#b2f6ec','#42a9be','#235878'],['#cdf5ac','#65b995','#307b76'],
      ['#b3e4ff','#6ba3e2','#3f61a5'],['#edceff','#b68adc','#7755a6'],
      ['#a4f0e2','#51b5b4','#2e7998'],['#ddf5ff','#9dc6df','#5579a0'],
      ['#eff8ff','#a8c9e8','#5a76a2'],['#fff2a1','#f6ba65','#ae6b48']
    ];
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
    for(let i=0;i<8;i++){
      const mid=-Math.PI/2+i*Math.PI/4,a=mid-Math.PI/8+.013,b=mid+Math.PI/8-.013,[top,base,edge]=faces[i];
      const win=i===highlight;
      const g=ctx.createRadialGradient(c,c,100,c,c,r);
      g.addColorStop(0,edge);g.addColorStop(.36,base);g.addColorStop(.90,top);g.addColorStop(1,win?'#fffbd9':base);
      bay(a,b,r,102);
      ctx.fillStyle=g;ctx.fill();ctx.lineJoin='round';ctx.lineWidth=7;ctx.strokeStyle=edge;ctx.stroke();
      bay(a+.012,b-.012,r-9,110);ctx.lineWidth=2;ctx.strokeStyle=win?'#fff9ca':'#e5fdff87';ctx.stroke();
      ctx.beginPath();ctx.arc(c,c,r-21,a+.03,b-.03);ctx.strokeStyle=win?'#fffbd4':'#e9ffff80';ctx.lineWidth=win?10:4;ctx.stroke();
      if(win) {
        bay(a+.018,b-.018,r-11,110);
        ctx.fillStyle='#fffcde36';ctx.fill();
        ctx.beginPath();ctx.arc(c,c,r-7,a+.06,b-.06);
        ctx.strokeStyle='#ffffdb';ctx.lineWidth=5;ctx.stroke();
      }
    }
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
  function update(root,{model,pending,busy,tab,now=Date.now()}){
    if(!root)return;const s=rules.status(model,now),q=sel=>root.querySelector(sel);
    root.querySelectorAll('[data-daily-dot]').forEach(e=>e.hidden=!s.dailyAvailable);
    root.querySelectorAll('[data-wheel-dot]').forEach(e=>e.hidden=!s.freeAvailable);
    const daily=q('#dailyClaimBtn');
    daily.hidden=daily.disabled=!s.dailyAvailable;
    const claimText=s.day===7&&!model.infinityUnlocked?'Забрать Бесконечность':`Забрать: +${s.amount} осколков`;
    if(daily.firstElementChild.textContent!==claimText)daily.firstElementChild.textContent=claimText;
    tickClock(q('#dailyTimer'),s.dailyWait);
    const button=q('#wheelSpinBtn');button.disabled=!!pending||busy||(!s.freeAvailable&&!s.adAvailable);
    button.classList.toggle('is-video',!s.freeAvailable);
    const spinText=pending?'ВРАЩАЕТСЯ…':busy?'ОТКРЫВАЕМ ВИДЕО…':s.freeAvailable?'КРУТИТЬ БЕСПЛАТНО':s.adRemaining===0?'НА СЕГОДНЯ ВСЁ':s.adWait>0?`ПОДОЖДИ ${rules.formatWait(s.adWait)}`:'▶ ЕЩЁ ЗАПУСК ЗА ВИДЕО';
    if(button.firstElementChild.textContent!==spinText)button.firstElementChild.textContent=spinText;
    tickClock(q('#wheelTimer'),s.wheelWait);
    q('#wheelAdHint').hidden=s.freeAvailable;
    q('#wheelAdHint').textContent=s.freeAvailable?'':s.adRemaining>0?`По желанию: ещё ${s.adRemaining} ${s.adRemaining===1?'запуск':'запуска'} за видео сегодня`:'Дополнительные запуски обновятся завтра';
    const prize=model.lastPrize?.kind==='wheel'?model.lastPrize:null;
    q('#wheelPrize').classList.toggle('has-prize',!!prize&&!pending);
    q('#wheelPrize').dataset.rewardTier=prize&&!pending?wheelTier(prize.amount):'mint';
    const wheelStage=root.querySelector('.gift-wheel-stage');
    wheelStage.classList.toggle('is-spinning',!!pending);
    wheelStage.dataset.wheelTier=prize&&!pending?wheelTier(prize.amount):'mint';
    markWheelSector(q('#rewardWheelDisc'),prize&&!pending?rules.WHEEL.indexOf(prize.amount):-1);
    const title=pending?'Выбираем подарок…':prize?`Твой приз: +${prize.amount} осколков`:'До 75 осколков';
    const copy=pending?'Указатель покажет выигрыш':prize?(wheelTier(prize.amount)==='gold'?'Золотой приз':wheelTier(prize.amount)==='silver'?'Серебряный приз':'Осколки начислены'):'Один бесплатный запуск в день';
    // The live region announces a new prize once, not every countdown tick.
    if(q('#wheelPrizeTitle').textContent!==title)q('#wheelPrizeTitle').textContent=title;
    if(q('#wheelPrizeCopy').textContent!==copy)q('#wheelPrizeCopy').textContent=copy;
    if(!pending)moveWheel(q('#rewardWheelDisc'),model.wheelAngle);
  }
  function animateBay(tile,tier,play,delay) {
    const bay=tile.querySelector('.reward-cell-stage'),fx=bay.querySelector('.reward-cell-fx');
    const light=bay.querySelector('.reward-platform-light');
    const featured=bay.querySelector('.reward-day-infinity')||bay.querySelector('[data-reward-origin]');
    const left=tile.classList.contains('is-final')?27:50;
    // The prize starts in an open dock. The seat compresses without ever
    // putting a lid or a screen over the object.
    const art=bay.querySelector('.reward-bay-art');
    play(art,[{scale:1,filter:'brightness(1)'},{scale:'.97 .93',filter:'brightness(.97)',offset:.22},
      {scale:'1.01 1.035',filter:'brightness(1.29)',offset:.55},{scale:1,filter:'brightness(1)'}],
      {duration:530,easing:'ease-out'});
    play(light,[{opacity:.40},{opacity:1,offset:.34},{opacity:.68,offset:.68},{opacity:.35}],{duration:830,delay,fill:'backwards'});
    const emblem=featured.classList.contains('reward-day-infinity');
    const rise=(y)=>`${emblem?'-50%':'0'} ${y}px`;
    play(featured,[{translate:rise(0),scale:1},{translate:rise(3),scale:.95,offset:.23},
      {translate:rise(tier==='gold'?-11:-7),scale:1.14,offset:.54},
      {translate:rise(-3),scale:1.06,offset:.76},{translate:rise(0),scale:1}],
      {duration:tier==='gold'?770:620,easing:'cubic-bezier(.3,.57,.36,1)'});
    const add=(name,keyframes,options)=>{
      const node=document.createElement('i');node.className=name;fx.append(node);
      play(node,keyframes,options).then(()=>node.remove());return node;
    };
    add('reward-bay-pulse',[{scale:.56,opacity:0},{scale:1,opacity:.88,offset:.27},{scale:1.32,opacity:0}],
      {duration:485,delay,fill:'both',easing:'ease-out'});
    const n=tier==='gold'?12:tier==='silver'?8:5;
    for(let i=0;i<n;i++){
      const side=i%2===0?-1:1,j=Math.floor(i/2),range=bay.clientWidth;
      const x=side*Math.min(range*.24,15+j*11),up=-Math.min(bay.clientHeight*.61,20+(j%3)*12);
      let path=tier==='gold'?[x,up-5]:tier==='silver'?[x*1.1,up+3]:[x*.66,up];
      if(tier==='gold'&&left===27&&side<0)path[0]*=.74;
      const node=add('reward-bay-particle',[{transform:'translate(0,0) scale(.35)',opacity:0},
        {transform:`translate(${path[0]*.63}px,${path[1]*.83}px) rotate(${side*18}deg) scale(1)`,opacity:1,offset:.36},
        {transform:`translate(${path[0]}px,${path[1]}px) rotate(${side*48}deg) scale(.43)`,opacity:0}],
        {delay:delay+j*28,duration:tier==='gold'?650:475,fill:'both',easing:'cubic-bezier(.21,.62,.34,1)'});
      node.style.left=left+'%';node.style.top='69%';
    }
  }

  // The animation consumes a receipt from the committed reward, never awards anything.
  // Non-currency payloads can use the same reveal, with a different icon and landing tile.
  function celebrate(root,source,{asset,tier='mint',items=[],reduced=false,cue=()=>{},originNode=source}) {
    const target=document.querySelector('#panelTitle .rewards-balance'),layer=root?.querySelector('.reward-flights');
    if(!source||!target||!layer)return;
    const alive=()=>root.isConnected&&source.getClientRects().length&&!root.closest('.hidden');
    const signal=(at,event)=>setTimeout(()=>cue(event,Boolean(alive())),at);
    if(reduced){cue('land',true);return;}
    const isBay=originNode.classList.contains('reward-day');
    if(isBay){
      originNode.classList.add('is-revealing');
      setTimeout(()=>originNode.classList.remove('is-revealing'),1400);
    }
    if(originNode.closest('.wheel-display')){
      const machine=originNode.closest('.wheel-display');
      machine?.classList.add('is-winning');
      setTimeout(()=>machine?.classList.remove('is-winning'),1450);
    }
    const sourceArt=originNode.querySelector('[data-reward-origin]')||originNode;
    const center=node=>{const b=node.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2};};
    const origin=center(sourceArt),layerOrigin=layer.getBoundingClientRect();
    const spot=(el,x,y)=>{el.style.left=`${x-layerOrigin.left}px`;el.style.top=`${y-layerOrigin.top}px`;};
    const stage=document.createElement('div');
    stage.className='reward-burst';
    stage.dataset.rewardTier=tier;
    spot(stage,origin.x,origin.y);
    if(!isBay)layer.append(stage);
    const play=(el,keyframes,options)=>el.animate(keyframes,options).finished.catch(()=>{});
    const reveal=isBay?(tier==='gold'?325:tier==='silver'?272:230):(tier==='gold'?185:tier==='silver'?150:110);
    const duration=isBay?(tier==='gold'?1280:tier==='silver'?1100:960):(tier==='gold'?1140:tier==='silver'?960:845);
    if(isBay){animateBay(originNode,tier,play,reveal-38);cue('press',true);}
    const featured=sourceArt.querySelector('img,canvas')||sourceArt;
    if(originNode.classList.contains('gift-wheel-pointer')) play(originNode,[{rotate:'0deg'},{rotate:'-11deg',offset:.27},{rotate:'4deg',offset:.58},{rotate:'0deg'}],{duration:360,easing:'ease-out'});
    if(!isBay)play(featured,[{scale:1},{scale:.87,offset:.21},{scale:1.13,offset:.55},{scale:.98,offset:.81},{scale:1}],{duration:420,easing:'ease-out'});
    signal(reveal,'open');

    // The wheel has its own wider reveal; daily effects stay inside the bay.
    if(!isBay){
      if(tier!=='mint'){
        const crest=document.createElement('i');
        crest.className='reward-crest';
        stage.append(crest);
        play(crest,[{scale:.45,opacity:0},{scale:1,opacity:.85,offset:.36},{scale:1.28,opacity:0}],
          {delay:reveal,duration:tier==='gold'?710:575,easing:'ease-out',fill:'both'});
      }
      const count=tier==='gold'?12:tier==='silver'?8:5;
      for(let i=0;i<count;i++){
        const spark=document.createElement('i');
        spark.className='reward-spark';
        const angle=tier==='silver'?(i<4?-2.60:(-.54))+(i%4-.6)*.23:
          (-Math.PI*.98+(i+.5)*Math.PI*1.83/count);
        const distance=(tier==='gold'?83:tier==='silver'?69:46)+(i%3)*11;
        spark.style.setProperty('--spark-color',tier==='gold'?(i%3===0?'#fff7cf':'#ffd765'):tier==='silver'?(i%2?'#9ae9ff':'#eafaff'):'#9fffe0');
        stage.append(spark);
        play(spark,[{transform:'translate(0,0) scale(.3)',opacity:0},{opacity:1,offset:.18},
          {transform:`translate(${Math.cos(angle)*distance}px,${Math.sin(angle)*distance}px) rotate(${55+i*13}deg) scale(.5)`,opacity:0}],
          {delay:reveal+(i%3)*21,duration:450+(i%3)*37,easing:'cubic-bezier(.16,.68,.26,1)',fill:'both'});
      }
      const ring=document.createElement('i');
      ring.className='reward-wave';
      stage.append(ring);
      play(ring,[{scale:.45,opacity:0},{scale:1,opacity:.9,offset:.24},{scale:1.72,opacity:0}],{delay:reveal,duration:510,easing:'ease-out',fill:'both'});

    }

    let firstArrival=Infinity,firstCurrency=Infinity;
    for(const item of items) {
      const coin=item.kind==='currency',count=coin?(isBay?(tier==='gold'?5:tier==='silver'?4:3):(tier==='gold'?7:tier==='silver'?5:4)):1;
      const endpoint=item.target?.getClientRects().length?item.target:coin?target:sourceArt;
      const arriveCell=coin?null:endpoint.closest('.reward-day');
      arriveCell?.classList.add('is-presenting-emblem');
      const launch=isBay&&!coin?center(endpoint):origin;
      for(let i=0;i<count;i++){
        const img=document.createElement('img');img.src=asset(item.src);img.className=`reward-fly reward-fly--${item.kind}`;
        spot(img,launch.x,launch.y);layer.append(img);
        const dir=i-(count-1)/2,destination=center(endpoint),dx=destination.x-launch.x,dy=destination.y-launch.y;
        const pose=(x,y,k,r)=>`translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) rotate(${r}deg) scale(${k})`;
        const delay=reveal+i*37,flight=duration-reveal+i*5-(coin?0:30);
        firstArrival=Math.min(firstArrival,delay+flight);
        if(coin)firstCurrency=Math.min(firstCurrency,delay+flight);
        const spread=coin?dir*(tier==='gold'?16:tier==='silver'?19:12):0;
        const lift=coin?-33-Math.max(0,16-Math.abs(dir)*4):-22;
        const deviate=i%2===0?-1:1, bend=deviate*12+spread*.21;
        play(img,[
          {transform:pose(0,0,.4,0),opacity:0,easing:'cubic-bezier(.15,.55,.3,1)'},
          {transform:pose(spread,lift,coin?1.06:1.35,dir*11),opacity:1,offset:.26,easing:'ease-in-out'},
          {transform:pose(spread+bend*.28,lift-7,coin?1.02:1.29,dir*8),opacity:1,offset:.41,easing:'cubic-bezier(.42,0,.21,1)'},
          {transform:pose(dx*.56+bend,dy*.54-18,coin?.78:1.03,dir*4),opacity:1,offset:.71,easing:'ease-in'},
          {transform:pose(dx,dy,coin?.38:1.05,0),opacity:.94,offset:.95},
          {transform:pose(dx,dy,coin?.31:1.05,0),opacity:0}
        ],{duration:flight,delay,fill:'both'}).then(()=>{
          img.remove();
          if(arriveCell?.isConnected){
            arriveCell.classList.remove('is-presenting-emblem');
            if(alive())play(endpoint,[{scale:.86,filter:'brightness(1.37)'},{scale:1.14,offset:.45},{scale:1,filter:'none'}],{duration:280,easing:'ease-out'});
          }
        });
      }
    }
    if(Number.isFinite(firstArrival)){
      const arrival=Number.isFinite(firstCurrency)?firstCurrency:firstArrival;
      signal(arrival,'land');
      setTimeout(()=>{
        if(!alive())return;
        if(items.some(item=>item.kind==='currency'))play(target,[{scale:1},{scale:1.10,filter:'brightness(1.16)',offset:.33},{scale:1}],{duration:280,easing:'ease-out'});
      },arrival);
    }
    setTimeout(()=>stage.remove(),duration+440);
  }
  function settle(root) {
    const layer=root?.querySelector('.reward-flights');
    layer?.getAnimations({subtree:true}).forEach(fx=>fx.cancel());
    layer?.replaceChildren();
    root?.querySelectorAll('.reward-cell-stage').forEach(bay=>{bay.getAnimations({subtree:true}).filter(a=>!(a instanceof CSSAnimation)).forEach(a=>a.cancel());bay.querySelector('.reward-cell-fx').replaceChildren()});
    root?.querySelectorAll('.is-winning,.is-revealing,.is-presenting-emblem').forEach(el=>el.classList.remove('is-winning','is-revealing','is-presenting-emblem'));
  }

  window.SlimeRewardsPanel=Object.freeze({markup,drawWheel,moveWheel,wheelPrizeOrigin,update,celebrate,settle,dayTier,wheelTier});
})();

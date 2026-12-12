(() => {
  'use strict';
  const rules=window.SlimeDailyRewards;
  const CURRENCY='assets/worlds/shared/ores/currency.webp';
  const GIFT='assets/ui/gift.webp';
  const dayTier=day=>day===7?'gold':day===4?'silver':'mint';
  const wheelTier=amount=>amount===75?'gold':amount>=40?'silver':'mint';
  const grade={mint:'Ежедневный подарок',silver:'Серебряный подарок',gold:'Золотой подарок'};
  function previewItem({kind,src,alt='',amount},asset) {
    return `<span class="reward-loot reward-loot--${kind}"><img src="${asset(src)}" alt="${alt}">${amount? `<b>+${amount}</b>` : ''}</span>`;
  }
  function markup({model,tab,asset}) {
    const s=rules.status(model),flask=asset(CURRENCY),gift=asset(GIFT),emblem=asset(window.SlimeInfinity.EMBLEM);
    const claimedInCycle=s.dailyAvailable&&model.dailyClaimed===7?0:model.dailyClaimed;
    const final=s.day===7,tier=dayTier(s.day);
    const days=rules.DAILY.map((amount,i)=>{
      const day=i+1,received=day<=claimedInCycle,current=day===s.day,final=day===7;
      const isAvailable=current&&s.dailyAvailable,marked=received?'Получено':isAvailable?'Сегодня':'Позже';
      return `<div class="reward-day ${received?'is-received':isAvailable?'is-today':'is-future'} ${final?'is-final':''}" data-reward-day="${day}" data-reward-tier="${dayTier(day)}" role="group" ${isAvailable?'aria-current="true"':''}
        aria-label="День ${day}: ${amount} осколков${final&&!model.infinityUnlocked?', слайм Бесконечность':''}. ${marked}">
        <small>День ${day}</small>
        <span class="reward-day-loot" data-reward-origin><img src="${flask}" alt=""><b>${amount}</b>${final?`<img class="reward-day-infinity" src="${emblem}" alt="">`:''}</span>
        <span class="reward-day-state">${received?'✓ Получено':isAvailable?'Сегодня':final?'Золотой':day===4?'Серебряный':'Позже'}</span>
      </div>`;
    }).join('');
    return `<section class="rewards-hub" aria-label="Ежедневные подарки и колесо">
      <div class="rewards-tabs" role="tablist" aria-label="Подарки"><button id="rewardDailyTab" role="tab" aria-controls="rewardDailyPane" aria-selected="${tab==='daily'}" tabindex="${tab==='daily'?0:-1}" data-rewards-tab="daily">Подарки <i class="rewards-notification" data-daily-dot aria-hidden="true" ${s.dailyAvailable?'':'hidden'}></i></button><button id="rewardWheelTab" role="tab" aria-controls="rewardWheelPane" aria-selected="${tab==='wheel'}" tabindex="${tab==='wheel'?0:-1}" data-rewards-tab="wheel">Колесо <i class="rewards-notification" data-wheel-dot aria-hidden="true" ${s.freeAvailable?'':'hidden'}></i></button></div>
      <div class="rewards-pane" id="rewardDailyPane" role="tabpanel" aria-labelledby="rewardDailyTab" ${tab==='daily'?'':'hidden'}>
        <div class="daily-feature" data-reward-tier="${tier}" data-reward-feature>
          <div class="daily-display" data-reward-origin aria-hidden="true">
            <i class="daily-display-ring"></i><i class="daily-display-platform"></i>
            <img src="${final?emblem:gift}" alt="">
          </div>
          <div class="daily-feature-copy">
            <small>${grade[tier]}</small>
            <h3 id="dailyTitle">${!s.dailyAvailable?'Подарок получен':final&&!model.infinityUnlocked?'Бесконечность':s.day===4?'Серебряный запас':'Подарок дня'}</h3>
            <div class="daily-feature-loot">${previewItem({kind:'currency',src:CURRENCY,alt:'Осколки',amount:s.amount},asset)}${final&&!model.infinityUnlocked?previewItem({kind:'slime',src:window.SlimeInfinity.EMBLEM,alt:'Слайм Бесконечность'},asset):''}</div>
            ${final&&model.infinityUnlocked?'<span class="reward-owned">✓ Бесконечность в коллекции</span>':''}
          </div>
        </div>
        <div class="reward-week">${days}</div>
        <div class="reward-dock"><button id="dailyClaimBtn" class="reward-action" type="button" ${s.dailyAvailable?'':'disabled'}></button><p id="dailyTimer" class="reward-timer"></p></div>
      </div>
      <div class="rewards-pane" id="rewardWheelPane" role="tabpanel" aria-labelledby="rewardWheelTab" ${tab==='wheel'?'':'hidden'}>
        <div class="wheel-display">
          <div class="wheel-machine-header"><h3>Колесо подарков</h3><span class="wheel-machine-lights" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></div>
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
          <div id="wheelPrize" class="wheel-prize" role="status" aria-live="polite" data-reward-tier="mint">
            <img src="${flask}" alt=""><div><strong id="wheelPrizeTitle">До 75 осколков</strong><small id="wheelPrizeCopy">Один бесплатный запуск каждый день</small></div>
          </div>
        </div>
        <div class="reward-dock">
          <button id="wheelSpinBtn" class="reward-action" type="button"></button>
          <p id="wheelTimer" class="reward-timer"></p><p id="wheelAdHint" class="reward-footnote"></p>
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
    daily.disabled=!s.dailyAvailable;
    daily.textContent=s.dailyAvailable?(s.day===7&&!model.infinityUnlocked?'Забрать слайма и осколки':`Забрать ${s.amount} осколков`):'✓ Подарок получен';
    q('#dailyTimer').hidden=s.dailyAvailable;
    q('#dailyTimer').textContent=s.dailyAvailable?'':`Следующий подарок через ${rules.formatWait(s.dailyWait)}`;
    const button=q('#wheelSpinBtn');button.disabled=!!pending||busy||(!s.freeAvailable&&!s.adAvailable);
    button.classList.toggle('is-video',!s.freeAvailable);
    button.textContent=pending?'ВРАЩАЕТСЯ…':busy?'ОТКРЫВАЕМ ВИДЕО…':s.freeAvailable?'КРУТИТЬ БЕСПЛАТНО':s.adRemaining===0?'НА СЕГОДНЯ ВСЁ':s.adWait>0?`ПОДОЖДИ ${rules.formatWait(s.adWait)}`:'▶ ЕЩЁ ЗАПУСК ЗА ВИДЕО';
    q('#wheelTimer').hidden=s.freeAvailable;
    q('#wheelTimer').textContent=s.freeAvailable?'':'Бесплатный запуск через '+rules.formatWait(s.wheelWait);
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
    const copy=pending?'Указатель покажет выигрыш':prize?(wheelTier(prize.amount)==='gold'?'Золотой приз':wheelTier(prize.amount)==='silver'?'Серебряный приз':'Осколки начислены'):'Один бесплатный запуск каждый день';
    // The live region announces a new prize once, not every countdown tick.
    if(q('#wheelPrizeTitle').textContent!==title)q('#wheelPrizeTitle').textContent=title;
    if(q('#wheelPrizeCopy').textContent!==copy)q('#wheelPrizeCopy').textContent=copy;
    if(!pending)moveWheel(q('#rewardWheelDisc'),model.wheelAngle);
  }
  // The animation consumes a receipt from the committed reward, never awards anything.
  // Non-currency payloads can use the same reveal, with a different icon and landing tile.
  function celebrate(root,source,{asset,tier='mint',items=[],reduced=false,cue=()=>{},originNode=source}) {
    const target=document.querySelector('#panelTitle .rewards-balance'),layer=root?.querySelector('.reward-flights');
    if(!source||!target||!layer)return;
    const alive=()=>root.isConnected&&source.getClientRects().length&&!root.closest('.hidden');
    const signal=(at,event)=>setTimeout(()=>cue(event,Boolean(alive())),at);
    if(reduced){cue('land',true);return;}
    if(originNode.classList.contains('reward-day')){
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
    layer.append(stage);
    const play=(el,keyframes,options)=>el.animate(keyframes,options).finished.catch(()=>{});
    const reveal=tier==='gold'?185:tier==='silver'?150:110, duration=tier==='gold'?1140:tier==='silver'?960:845;
    const featured=sourceArt.querySelector('img,canvas')||sourceArt;
    if(originNode.classList.contains('gift-wheel-pointer')) play(originNode,[{rotate:'0deg'},{rotate:'-11deg',offset:.27},{rotate:'4deg',offset:.58},{rotate:'0deg'}],{duration:360,easing:'ease-out'});
    play(featured,[{scale:1},{scale:.87,offset:.21},{scale:1.13,offset:.55},{scale:.98,offset:.81},{scale:1}],{duration:420,easing:'ease-out'});
    signal(reveal,'open');

    // Silver throws two ice-blue fans; gold opens a crown of longer amber rays.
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

    let firstArrival=Infinity,firstCurrency=Infinity;
    for(const item of items) {
      const coin=item.kind==='currency',count=coin?(tier==='gold'?7:tier==='silver'?5:4):1;
      const endpoint=item.target?.getClientRects().length?item.target:coin?target:sourceArt;
      const arriveCell=coin?null:endpoint.closest('.reward-day');
      arriveCell?.classList.add('is-presenting-emblem');
      for(let i=0;i<count;i++){
        const img=document.createElement('img');img.src=asset(item.src);img.className=`reward-fly reward-fly--${item.kind}`;
        spot(img,origin.x,origin.y);layer.append(img);
        const dir=i-(count-1)/2,destination=center(endpoint),dx=destination.x-origin.x,dy=destination.y-origin.y;
        const pose=(x,y,k,r)=>`translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) rotate(${r}deg) scale(${k})`;
        const delay=reveal+i*37,flight=duration-reveal+i*5-(coin?0:30);
        firstArrival=Math.min(firstArrival,delay+flight);
        if(coin)firstCurrency=Math.min(firstCurrency,delay+flight);
        const spread=coin?dir*(tier==='gold'?16:tier==='silver'?19:12):0;
        const lift=coin?-33-Math.max(0,16-Math.abs(dir)*4):-46;
        const deviate=i%2===0?-1:1, bend=deviate*12+spread*.21;
        play(img,[
          {transform:pose(0,0,.4,0),opacity:0,easing:'cubic-bezier(.15,.55,.3,1)'},
          {transform:pose(spread,lift,coin?1.06:1.35,dir*11),opacity:1,offset:.26,easing:'ease-in-out'},
          {transform:pose(spread+bend*.28,lift-7,coin?1.02:1.29,dir*8),opacity:1,offset:.41,easing:'cubic-bezier(.42,0,.21,1)'},
          {transform:pose(dx*.56+bend,dy*.54-18,coin?.78:1.07,dir*4),opacity:1,offset:.71,easing:'ease-in'},
          {transform:pose(dx,dy,coin?.38:.63,0),opacity:.94,offset:.95},
          {transform:pose(dx,dy,.31,0),opacity:0}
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
    root?.querySelectorAll('.is-winning,.is-revealing,.is-presenting-emblem').forEach(el=>el.classList.remove('is-winning','is-revealing','is-presenting-emblem'));
  }

  window.SlimeRewardsPanel=Object.freeze({markup,drawWheel,moveWheel,wheelPrizeOrigin,update,celebrate,settle,dayTier,wheelTier});
})();

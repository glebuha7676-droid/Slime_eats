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
        <span class="reward-day-state">${received?'✓ Получено':isAvailable?'Сегодня':final?'Золотой':day===4?'Серебряный':'<span aria-label="Недоступно">•</span>'}</span>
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
        <div class="wheel-heading"><h3>Колесо подарков</h3><p>Один бесплатный запуск каждый день</p></div>
        <div class="wheel-display"><div class="wheel-machine-lights" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><i class="wheel-machine-rail is-left" aria-hidden="true"></i><i class="wheel-machine-rail is-right" aria-hidden="true"></i><div class="gift-wheel-stage"><div class="gift-wheel-frame"><canvas id="rewardWheelDisc" width="640" height="640" role="img" aria-label="Колесо: ${rules.WHEEL.join(', ')} осколков, шансы равные"></canvas><div class="gift-wheel-hub"><img src="${gift}" alt=""></div><i class="wheel-bolt bolt-a"></i><i class="wheel-bolt bolt-b"></i><i class="wheel-bolt bolt-c"></i><i class="wheel-bolt bolt-d"></i></div><span class="gift-wheel-pointer" aria-hidden="true"></span></div></div>
        <div id="wheelPrize" class="wheel-prize" role="status" aria-live="polite" data-reward-tier="mint"><img src="${flask}" alt="" data-reward-origin><div><strong id="wheelPrizeTitle">До 75 осколков</strong><small id="wheelPrizeCopy">Осколки для новых форм и сил</small></div></div>
        <div class="reward-dock">
          <button id="wheelSpinBtn" class="reward-action" type="button"></button>
          <p id="wheelTimer" class="reward-timer"></p><p id="wheelAdHint" class="reward-footnote"></p>
        </div>
      </div>
      <div class="reward-flights" aria-hidden="true"></div>
    </section>`;
  }
  let currencyImage;
  function paintWheel(canvas,image,highlight=-1) {
    if(!canvas)return;
    const ctx=canvas.getContext('2d'),size=640,c=size/2,r=305;
    const faces=[
      ['#b0effb','#2d8ab8','#194c77'],['#a0f4d0','#31a18a','#1d645e'],
      ['#9ed0ff','#426bc2','#344c8b'],['#e3ceff','#8865bc','#583984'],
      ['#afece7','#479eae','#276078'],['#e5faff','#89b0ca','#476b8c'],
      ['#edf7ff','#9cbadc','#4d6899'],['#fff2a3','#efa84d','#a4543d']
    ];
    ctx.clearRect(0,0,size,size);
    const disc=ctx.createRadialGradient(c,c,95,c,c,318);
    disc.addColorStop(0,'#2d6279');disc.addColorStop(.85,'#113350');disc.addColorStop(1,'#09223c');
    ctx.fillStyle=disc;ctx.beginPath();ctx.arc(c,c,319,0,Math.PI*2);ctx.fill();
    function bay(a,b,outer,inner) {
      ctx.beginPath();
      ctx.arc(c,c,outer,a,b);
      ctx.arc(c,c,inner,b-.028,a+.028,true);
      ctx.closePath();
    }
    for(let i=0;i<8;i++){
      const mid=-Math.PI/2+i*Math.PI/4,a=mid-Math.PI/8+.010,b=mid+Math.PI/8-.010,[top,base,edge]=faces[i];
      const win=i===highlight;
      const g=ctx.createRadialGradient(c,c,108,c,c,r);
      g.addColorStop(0,edge);g.addColorStop(.38,base);g.addColorStop(.86,top);g.addColorStop(1,win?'#fffbd9':base);
      bay(a,b,r,104);
      ctx.fillStyle=g;ctx.fill();ctx.lineJoin='round';ctx.lineWidth=7;ctx.strokeStyle=edge;ctx.stroke();
      bay(a+.012,b-.012,r-9,112);ctx.lineWidth=2;ctx.strokeStyle=win?'#fffbd4':'#e5fdff86';ctx.stroke();
      ctx.beginPath();ctx.arc(c,c,r-21,a+.03,b-.03);ctx.strokeStyle=win?'#fffbd4':'#e9ffff80';ctx.lineWidth=win?10:4;ctx.stroke();
      if(win) {
        bay(a+.018,b-.018,r-11,113);
        ctx.fillStyle='#fffcde36';ctx.fill();
      }
      ctx.save();
      ctx.translate(c+Math.cos(mid)*225,c+Math.sin(mid)*225);
      ctx.rotate(mid+Math.PI/2);
      const capsule=ctx.createLinearGradient(0,-29,0,38);
      capsule.addColorStop(0, win?'#ffffee':'#e6faff');capsule.addColorStop(1,win?'#f6d984':'#afd7e4');
      ctx.beginPath();
      if(ctx.roundRect) ctx.roundRect(-58,-30,116,69,20);
      else ctx.rect(-58,-30,116,69);
      ctx.shadowColor='#1229428a';ctx.shadowOffsetY=5;ctx.fillStyle=capsule;ctx.fill();ctx.shadowColor='transparent';
      ctx.fillStyle=capsule;ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=win?'#fff3a7':'#326681';ctx.stroke();
      if(image?.naturalWidth)ctx.drawImage(image,-52,-20,45,46);
      ctx.font='1000 36px "Slime Nunito",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillStyle='#123b56';ctx.fillText(String(rules.WHEEL[i]),22,6);
      ctx.restore();
    }
    for(const rad of [105,312]){
      ctx.beginPath();ctx.arc(c,c,rad,0,Math.PI*2);
      ctx.strokeStyle=rad===105?'#61b8d2':'#4c91b3';ctx.lineWidth=5;ctx.stroke();
    }
  }

  async function drawWheel(canvas,asset) {
    if(!canvas)return;
    if(!currencyImage){currencyImage=new Image();currencyImage.src=asset(CURRENCY);}
    await document.fonts.ready;
    try{await currencyImage.decode();}catch(_){}
    paintWheel(canvas,currencyImage,Number(canvas.dataset.highlight??-1));
  }

  function markWheelSector(canvas,index) {
    if(!canvas||Number(canvas.dataset.highlight??-1)===index)return;
    canvas.dataset.highlight=String(index);
    paintWheel(canvas,currencyImage,index);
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
    q('#wheelTimer').textContent=s.freeAvailable?'Бесплатный запуск доступен':`Бесплатно через ${rules.formatWait(s.wheelWait)}`;
    q('#wheelAdHint').textContent=s.freeAvailable?'Каждый запуск приносит осколки.':s.adRemaining>0?`По желанию: ещё ${s.adRemaining} ${s.adRemaining===1?'запуск':'запуска'} за видео сегодня`:'Дополнительные запуски обновятся завтра';
    const prize=model.lastPrize?.kind==='wheel'?model.lastPrize:null;
    q('#wheelPrize').classList.toggle('has-prize',!!prize&&!pending);
    q('#wheelPrize').dataset.rewardTier=prize&&!pending?wheelTier(prize.amount):'mint';
    const wheelStage=root.querySelector('.gift-wheel-stage');
    wheelStage.classList.toggle('is-spinning',!!pending);
    wheelStage.dataset.wheelTier=prize&&!pending?wheelTier(prize.amount):'mint';
    markWheelSector(q('#rewardWheelDisc'),prize&&!pending?rules.WHEEL.indexOf(prize.amount):-1);
    const title=pending?'Выбираем подарок…':prize?`Твой приз: +${prize.amount} осколков`:'До 75 осколков';
    const copy=pending?'Указатель покажет выигрыш':prize?'Осколки уже на счёте':'Для новых форм и сил';
    // The live region announces a new prize once, not every countdown tick.
    if(q('#wheelPrizeTitle').textContent!==title)q('#wheelPrizeTitle').textContent=title;
    if(q('#wheelPrizeCopy').textContent!==copy)q('#wheelPrizeCopy').textContent=copy;
    if(!pending)q('#rewardWheelDisc').style.transform=`rotate(${model.wheelAngle}deg)`;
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
    if(originNode.classList.contains('gift-wheel-pointer')){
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
      for(let i=0;i<count;i++){
        const img=document.createElement('img');img.src=asset(item.src);img.className=`reward-fly reward-fly--${item.kind}`;
        spot(img,origin.x,origin.y);layer.append(img);
        const dir=i-(count-1)/2,destination=center(endpoint),dx=destination.x-origin.x,dy=destination.y-origin.y;
        const pose=(x,y,k,r)=>`translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) rotate(${r}deg) scale(${k})`;
        const delay=reveal+i*37,flight=duration-reveal+i*5-(coin?0:30);
        firstArrival=Math.min(firstArrival,delay+flight);
        if(coin)firstCurrency=Math.min(firstCurrency,delay+flight);
        const spread=coin?dir*(tier==='gold'?18:tier==='silver'?21:13):0;
        const lift=coin?-31-Math.max(0,15-Math.abs(dir)*5):-49;
        const deviate=i%2===0?-1:1;
        play(img,[{transform:pose(0,0,.4,0),opacity:0},{transform:pose(spread,lift,coin?1.06:1.42,dir*11),opacity:1,offset:.28},
          {transform:pose(dx*.42+spread*.55+deviate*12,dy*.36-25,coin?.86:1.10,dir*4),opacity:1,offset:.65},
          {transform:pose(dx,dy,coin?.36:.52,0),opacity:.94,offset:.95},{transform:pose(dx,dy,.28,0),opacity:0}],
          {duration:flight,delay,easing:'cubic-bezier(.39,.20,.27,1)',fill:'both'}).then(()=>img.remove());
      }
    }
    if(Number.isFinite(firstArrival)){
      const arrival=Number.isFinite(firstCurrency)?firstCurrency:firstArrival;
      signal(arrival,'land');
      setTimeout(()=>{
        if(!alive())return;
        if(items.some(item=>item.kind==='currency'))play(target,[{scale:1},{scale:1.10,filter:'brightness(1.16)',offset:.33},{scale:1}],{duration:280,easing:'ease-out'});
        for(const item of items) if(item.kind!=='currency'&&item.target?.isConnected)play(item.target,[{filter:'brightness(1.3)'},{filter:'none'}],{duration:440,easing:'ease-out'});
      },arrival);
    }
    setTimeout(()=>stage.remove(),duration+440);
  }
  window.SlimeRewardsPanel=Object.freeze({markup,drawWheel,update,celebrate,dayTier,wheelTier});
})();

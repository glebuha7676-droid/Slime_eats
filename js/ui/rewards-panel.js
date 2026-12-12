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
        <span class="reward-day-loot"><img src="${flask}" alt=""><b>${amount}</b>${final?`<img class="reward-day-infinity" src="${emblem}" alt="">`:''}</span>
        <span class="reward-day-state">${received?'✓ Получено':isAvailable?'Сегодня':final?'Золотой':day===4?'Серебряный':'<span aria-label="Недоступно">•</span>'}</span>
      </div>`;
    }).join('');
    return `<section class="rewards-hub" aria-label="Ежедневные подарки и колесо">
      <div class="rewards-tabs" role="tablist" aria-label="Подарки"><button id="rewardDailyTab" role="tab" aria-controls="rewardDailyPane" aria-selected="${tab==='daily'}" tabindex="${tab==='daily'?0:-1}" data-rewards-tab="daily">Подарки <i class="rewards-notification" data-daily-dot aria-hidden="true" ${s.dailyAvailable?'':'hidden'}></i></button><button id="rewardWheelTab" role="tab" aria-controls="rewardWheelPane" aria-selected="${tab==='wheel'}" tabindex="${tab==='wheel'?0:-1}" data-rewards-tab="wheel">Колесо <i class="rewards-notification" data-wheel-dot aria-hidden="true" ${s.freeAvailable?'':'hidden'}></i></button></div>
      <div class="rewards-pane" id="rewardDailyPane" role="tabpanel" aria-labelledby="rewardDailyTab" ${tab==='daily'?'':'hidden'}>
        <div class="daily-feature" data-reward-tier="${tier}" data-reward-feature>
          <div class="daily-display" data-reward-origin aria-hidden="true">
            <i class="daily-display-ring"></i><i class="daily-display-platform"></i>
            ${final?'<canvas id="rewardInfinityAvatar" width="192" height="192"></canvas>':`<img src="${gift}" alt="">`}
          </div>
          <div class="daily-feature-copy">
            <small>${grade[tier]}</small>
            <h3 id="dailyTitle">${!s.dailyAvailable?'Подарок получен':final&&!model.infinityUnlocked?'Бесконечность':s.day===4?'Серебряный запас':'Подарок дня'}</h3>
            <div class="daily-feature-loot">${previewItem({kind:'currency',src:CURRENCY,alt:'Осколки',amount:s.amount},asset)}${final&&!model.infinityUnlocked?previewItem({kind:'slime',src:window.SlimeInfinity.EMBLEM,alt:'Слайм Бесконечность'},asset):''}</div>
            ${final&&model.infinityUnlocked?'<span class="reward-owned">✓ Бесконечность в коллекции</span>':''}
          </div>
        </div>
        <div class="reward-route"><div><b>Серия подарков</b><span>${claimedInCycle} из 7</span></div><div class="reward-route-track" aria-hidden="true">${rules.DAILY.map((_,i)=>`<i class="${i<claimedInCycle?'is-complete':s.dailyAvailable&&i===s.day-1?'is-next':''}"></i>`).join('')}</div></div>
        <div class="reward-week">${days}</div>
        <div class="reward-dock"><button id="dailyClaimBtn" class="reward-action" type="button" ${s.dailyAvailable?'':'disabled'}></button><p id="dailyTimer" class="reward-timer"></p></div>
      </div>
      <div class="rewards-pane" id="rewardWheelPane" role="tabpanel" aria-labelledby="rewardWheelTab" ${tab==='wheel'?'':'hidden'}>
        <div class="wheel-heading"><h3>Колесо подарков</h3><p>Один бесплатный запуск каждый день</p></div>
        <div class="wheel-display"><div class="gift-wheel-stage"><div class="gift-wheel-frame"><canvas id="rewardWheelDisc" width="640" height="640" role="img" aria-label="Колесо: ${rules.WHEEL.join(', ')} осколков, шансы равные"></canvas><div class="gift-wheel-hub"><img src="${gift}" alt=""></div><i class="wheel-bolt bolt-a"></i><i class="wheel-bolt bolt-b"></i><i class="wheel-bolt bolt-c"></i><i class="wheel-bolt bolt-d"></i></div><span class="gift-wheel-pointer" aria-hidden="true"></span></div></div>
        <div id="wheelPrize" class="wheel-prize" role="status" aria-live="polite" data-reward-tier="mint"><img src="${flask}" alt="" data-reward-origin><div><strong id="wheelPrizeTitle">До 75 осколков</strong><small id="wheelPrizeCopy">Осколки для новых форм и сил</small></div></div>
        <div class="reward-dock">
          <button id="wheelSpinBtn" class="reward-action" type="button"></button>
          <p id="wheelTimer" class="reward-timer"></p><p id="wheelAdHint" class="reward-footnote"></p>
          <details class="reward-odds"><summary>Что может выпасть?</summary><p>${rules.WHEEL.map(n=>`${n} осколков`).join(' · ')}.<br>8 равных секторов, по 12,5% каждый.</p></details>
        </div>
      </div>
      <div class="reward-flights" aria-hidden="true"></div>
    </section>`;
  }
  async function drawWheel(canvas,asset){
    if(!canvas)return;await document.fonts.ready;
    const image=new Image();image.src=asset('assets/worlds/shared/ores/currency.webp');try{await image.decode()}catch(_){}
    const ctx=canvas.getContext('2d'),size=640,c=size/2,r=c-3;
    const colors=[
      ['#80e2ef','#267baf'],['#94edc5','#368c85'],['#7cc4ff','#5267aa'],['#cdb7fb','#7954af'],
      ['#9de9d7','#338487'],['#d9f0ff','#6288a6'],['#f1f8ff','#7aa1c7'],['#ffed9c','#d57c36']
    ];
    ctx.clearRect(0,0,size,size);
    for(let i=0;i<8;i++){
      const mid=-Math.PI/2+i*Math.PI/4,a=mid-Math.PI/8,b=mid+Math.PI/8;
      const g=ctx.createRadialGradient(c,c,50,c,c,r);g.addColorStop(0,colors[i][1]);g.addColorStop(1,colors[i][0]);
      ctx.beginPath();ctx.moveTo(c,c);ctx.arc(c,c,r,a,b);ctx.closePath();ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='#d8f5ec';ctx.lineWidth=3;ctx.stroke();
      ctx.beginPath();ctx.arc(c,c,r-12,a+.016,b-.016);ctx.strokeStyle=i===7?'#fff5b4':i>=5?'#e9faff':'#d7faffab';ctx.lineWidth=i>=5?9:5;ctx.stroke();
      ctx.save();ctx.translate(c+Math.cos(mid)*r*.66,c+Math.sin(mid)*r*.66);ctx.rotate(mid+Math.PI/2);
      if(image.naturalWidth)ctx.drawImage(image,-31,-57,62,62);
      ctx.font='1000 44px "Slime Nunito",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=5;ctx.strokeStyle='#e9fbfb';ctx.fillStyle='#12455c';ctx.strokeText(String(rules.WHEEL[i]),0,27);ctx.fillText(String(rules.WHEEL[i]),0,27);ctx.restore();
    }
    ctx.beginPath();ctx.arc(c,c,r-2,0,Math.PI*2);ctx.strokeStyle='#327a91';ctx.lineWidth=7;ctx.stroke();
  }
  function update(root,{model,pending,busy,tab,now=Date.now()}){
    if(!root)return;const s=rules.status(model,now),q=sel=>root.querySelector(sel);
    root.querySelectorAll('[data-daily-dot]').forEach(e=>e.hidden=!s.dailyAvailable);
    root.querySelectorAll('[data-wheel-dot]').forEach(e=>e.hidden=!s.freeAvailable);
    const daily=q('#dailyClaimBtn');
    daily.disabled=!s.dailyAvailable;
    daily.textContent=s.dailyAvailable?(s.day===7&&!model.infinityUnlocked?'Забрать слайма и осколки':`Забрать ${s.amount} осколков`):'✓ Подарок получен';
    q('#dailyTimer').textContent=s.dailyAvailable?'Пропущенные дни не сбрасывают серию':`Следующий подарок через ${rules.formatWait(s.dailyWait)}`;
    const button=q('#wheelSpinBtn');button.disabled=!!pending||busy||(!s.freeAvailable&&!s.adAvailable);
    button.classList.toggle('is-video',!s.freeAvailable);
    button.textContent=pending?'ВРАЩАЕТСЯ…':busy?'ОТКРЫВАЕМ ВИДЕО…':s.freeAvailable?'КРУТИТЬ БЕСПЛАТНО':s.adRemaining===0?'НА СЕГОДНЯ ВСЁ':s.adWait>0?`ПОДОЖДИ ${rules.formatWait(s.adWait)}`:'▶ ЕЩЁ ЗАПУСК ЗА ВИДЕО';
    q('#wheelTimer').textContent=s.freeAvailable?'Бесплатный запуск доступен':`Бесплатно через ${rules.formatWait(s.wheelWait)}`;
    q('#wheelAdHint').textContent=s.freeAvailable?'Каждый запуск приносит осколки.':s.adRemaining>0?`По желанию: ещё ${s.adRemaining} ${s.adRemaining===1?'запуск':'запуска'} за видео сегодня`:'Дополнительные запуски обновятся завтра';
    const prize=model.lastPrize?.kind==='wheel'?model.lastPrize:null;
    q('#wheelPrize').classList.toggle('has-prize',!!prize&&!pending);
    q('#wheelPrize').dataset.rewardTier=prize&&!pending?wheelTier(prize.amount):'mint';
    root.querySelector('.gift-wheel-stage').classList.toggle('is-spinning',!!pending);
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

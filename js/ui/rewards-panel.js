(() => {
  'use strict';
  const rules=window.SlimeDailyRewards;
  const CURRENCY='assets/worlds/shared/ores/currency.webp';
  const GIFT='assets/ui/gift.webp';
  const dayTier=day=>day===7?'gold':day===6?'epic':day===4?'rare':'mint';
  const wheelTier=amount=>amount===75?'gold':amount>=40?'silver':'mint';
  const tiers={mint:'',rare:'Редкая',epic:'Эпическая',gold:'Особая'};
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
          <i class="reward-prize-shadow"></i>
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
  // Visual routines are tied to the day, not its rarity or its payout. All
  // positions are fractions of the real inset so the effect survives reflow.
  const WELL_SCENES=[
    ['bubbles',315,1025,3],['ripples',355,1070,3],['sparks',342,1050,3],
    ['frost',398,1115,4],['jelly',390,1130,4],['orbit',445,1190,4],['crown',490,1310,5]
  ];
  function animateBay(tile,scene,play) {
    const [mode,reveal]=scene;
    const well=tile.querySelector('.reward-cell-stage'),fx=well.querySelector('.reward-cell-fx');
    const shadow=well.querySelector('.reward-prize-shadow'),prize=well.querySelector('.reward-day-infinity')||well.querySelector('[data-reward-origin]');
    const w=well.clientWidth,h=well.clientHeight,cx=mode==='crown'?.27:.5;
    fx.dataset.scene=mode;
    const lift=(y,scale,rotate,offset)=>({translate:`${mode==='crown'?'-50%':'0'} ${y}px`,scale:String(scale),rotate:rotate+'deg',offset});
    const bump={
      bubbles:[1,-5,0],ripples:[2,-6,-5],sparks:[0,-8,7],frost:[1,-7,-3],
      jelly:[3,-7,4],orbit:[1,-8,-10],crown:[1,-10,0]
    }[mode];
    play(prize,[lift(0,1,0,0),lift(bump[0],.94,0,.24),lift(bump[1],1.13,bump[2],.59),
      lift(-2,1.04,-bump[2]*.23,.81),lift(0,1,0,1)],{duration:reveal+200,easing:'ease-out'});
    play(shadow,[{opacity:.9,scale:1},{opacity:.43,scale:.75,offset:.60},{opacity:.95,scale:1}],{duration:reveal+190});
    play(well,[{filter:'brightness(1)'},{filter:'brightness(.93)',offset:.18},{filter:'brightness(1.16)',offset:.53},{filter:'brightness(1)'}],
      {duration:reveal+280,easing:'ease-out'});
    function draw(shape,x,y,knots,delay,duration,easing='cubic-bezier(.15,.55,.3,1)') {
      const part=document.createElement('i');part.className='reward-well-fx fx-'+shape;
      part.style.left=x*100+'%';part.style.top=y*100+'%';
      const last=knots.length-1,frames=knots.map(([dx,dy,k,r,o,t],i)=>({
        transform:`translate(-50%,-50%) translate(${dx*w}px,${dy*h}px) rotate(${r}deg) scale(${k})`,opacity:o,offset:t??i/last
      }));
      fx.append(part);
      play(part,frames,{delay,duration,easing,fill:'both'}).then(()=>part.remove());
    }
    const start=reveal-180;
    if(mode==='bubbles'){
      [-1,1,-1,1,-1,1].forEach((side,i)=>draw('bubble',.5+side*(.08+(i%3)*.07),.74,
        [[0,0,.24,0,0],[side*.05,-.21,1,0,.98],[side*.02,-.50,.82,0,0]],start+i*35,480+(i%3)*50));
    } else if(mode==='ripples'){
      for(let i=0;i<3;i++)draw('ripple',.50,.72,[[0,0,.36,0,0],[0,0,.78,0,.92,.32],[0,0,1.42,0,0]],start+i*94,530);
      [-1,1].forEach(side=>draw('gleam',.5+side*.24,.44,
        [[0,.09,.22,0,0],[0,0,.87,10,1],[side*.06,-.12,.25,28,0]],start+155,375));
    } else if(mode==='sparks'){
      for(let i=0;i<5;i++){
        const side=i%2?-1:1;
        draw('bolt',.5+side*(.20+(i%3)*.04),.62-(i%3)*.08,
          [[side*.02,.10,.46,side*-28,0],[0,0,1.03,side*-19,1,.29],[side*.02,-.16,.60,side*3,0]],start+i*42,260);
      }
    } else if(mode==='frost'){
      for(let i=0;i<10;i++){
        const side=i%2?-1:1,j=i>>1;
        draw('ice',.5+side*(.12+j*.027),.67,
          [[0,.05,.22,side*20,0],[side*.10,-.27-j*.015,1.12,side*25,1,.38],[side*.15,-.43-j*.016,.48,side*88,0]],start+j*30,490+j*15);
      }
      draw('shimmer',.20,.50,[[0,0,.76,22,0],[.30,0,1,22,.86],[.61,0,.8,22,0]],start+56,390,'ease-out');
    } else if(mode==='jelly'){
      for(let i=0;i<7;i++){
        const offset=(i-3),side=offset<0?-1:1;
        draw('jelly',.50+offset*.063,.78,
          [[0,.04,.32,0,0],[0,-.40+Math.abs(offset)*.056,1,side*16,.95,.37],[side*.061,.025,.75,side*28,.8,.66],
            [side*.07,-.10,.62,side*30,.65,.82],[side*.09,0,.19,side*31,0]],start+i*22,620,'ease-in-out');
      }
    } else if(mode==='orbit'){
      for(let i=0;i<8;i++){
        const angle=i*Math.PI/4;
        const p=(turn,radius,k,o,t)=>[Math.cos(angle+turn)*radius,Math.sin(angle+turn)*radius*1.72,k,turn*120,o,t];
        draw('star',.50,.53,[p(0,.35,.32,0,0),p(.58,.29,.88,.97,.27),
          p(1.8,.22,1,1,.57),p(2.42,.34,.56,0,1)],start+i*12,560,'ease-in-out');
      }
    } else {
      for(let i=0;i<11;i++){
        const j=i-5,side=j<0?-1:1,span=Math.abs(j);
        draw(i%3===0?'star':'ray',cx+j*.022,.73,
          [[0,.02,.28,side*span*7,0],[j*.027,-.47+span*.046,1.15,side*span*10,1,.40],
            [j*.040,-.59+span*.04,.49,side*span*16,0]],start+span*32,590);
      }
      draw('ripple',cx,.76,[[0,0,.45,0,0],[0,0,.88,0,.82,.29],[0,0,1.42,0,0]],start+83,560);
      for(const x of [.63,.77,.89])draw('gleam',x,.50,[[0,.13,.31,0,0],[0,0,1,0,1],[0,-.16,.45,24,0]],start+157+x*95,410);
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
    const scene=isBay?WELL_SCENES[Number(originNode.dataset.rewardDay)-1]:null;
    const reveal=scene?.[1]??(tier==='gold'?185:tier==='silver'?150:110);
    const duration=scene?.[2]??(tier==='gold'?1140:tier==='silver'?960:845);
    if(scene){animateBay(originNode,scene,play);cue('press',true);}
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
      const coin=item.kind==='currency',count=coin?(scene?.[3]??(tier==='gold'?7:tier==='silver'?5:4)):1;
      const endpoint=item.target?.getClientRects().length?item.target:coin?target:sourceArt;
      const arriveCell=coin?null:endpoint.closest('.reward-day');
      const launch=isBay&&!coin?center(endpoint):origin;
      for(let i=0;i<count;i++){
        const img=document.createElement('img');img.src=asset(item.src);img.className=`reward-fly reward-fly--${item.kind}`;
        spot(img,launch.x,launch.y);layer.append(img);
        if(arriveCell)setTimeout(()=>{if(alive()&&layer.contains(img))arriveCell.classList.add('is-presenting-emblem')},reveal+42);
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

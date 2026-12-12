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
        aria-label="День ${day}: ${amount} осколков${final?(unlocked?', Бесконечность уже открыта':', сила Бесконечность'):''}. ${marked}">
        <div class="reward-cell-label"><small>День ${day}</small>${tiers[tier]?`<small class="reward-cell-metal">${tiers[tier]}</small>`:''}</div>
        <div class="reward-cell-stage" aria-hidden="true">
          <i class="reward-prize-shadow"></i>
          ${final?`<div class="reward-infinity-pair">
              <span class="reward-infinity-pet"><img src="${asset(GOLD_PET)}" alt=""><canvas width="192" height="192"></canvas></span>
              <img class="reward-day-infinity" src="${emblem}" alt="">
            </div>
            ${received?'':'<span class="reward-gold-neon"></span>'}
            <span class="reward-gold-sheen"><i></i><i></i><i></i><i></i></span>`:''}
          <div class="reward-cell-prize">
            ${final?`<strong>Бесконечность</strong>`:''}
            <span class="reward-day-loot"><img src="${flask}" data-reward-origin alt=""><b>+${amount}</b></span>
          </div>
          ${!received&&tier==='rare'?'<span class="reward-idle-fx reward-idle-fx--rare"></span>':
            !received&&tier==='epic'?'<span class="reward-idle-fx reward-idle-fx--epic"><i></i><i></i><i></i><i></i></span>':''}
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
    q('#dailyReadyNote').hidden=!s.dailyAvailable;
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
  // One common tactile press. The rarity changes what the cell does back.
  const WELL_SCENES={
    mint:['plain',224,895,3],rare:['prism',325,1010,3],
    epic:['foil',400,1110,3],gold:['relay',430,1260,3]
  };
  function animateBay(tile,scene,play) {
    const [mode,impact]=scene;
    const well=tile.querySelector('.reward-cell-stage'),fx=well.querySelector('.reward-cell-fx');
    fx.dataset.scene=mode;
    play(well,[{scale:1},{scale:'.977 .958',offset:.27},{scale:'1.006 1.014',offset:.62},{scale:1}],
      {duration:255,easing:'cubic-bezier(.27,.64,.27,1)'});
    if(mode==='plain')return;
    const put=(kind,frames,options)=>{
      const part=document.createElement('i');part.className='reward-well-fx fx-'+kind;
      fx.append(part);play(part,frames,{fill:'both',...options}).then(()=>part.remove());
      return part;
    };
    const position=(node,x,y)=>{node.style.left=x+'%';node.style.top=y+'%';};
    const shot=(scale,opacity)=>({scale:String(scale),opacity});
    if(mode==='prism'){
      // A clean glass reflection on the face, then a pair of facets at the edge.
      put('prism-scan',[
        {opacity:0,translate:'-50% 0'},{opacity:.83,translate:'-10% 0',offset:.32},
        {opacity:.76,translate:'53% 0',offset:.67},{opacity:0,translate:'110% 0'}
      ],{delay:impact-150,duration:505,easing:'ease-in-out'});
      for(const [x,y,a] of [[15,68,-31],[86,27,31]]){
        const part=put('prism-facet',[{...shot(.24,0),rotate:a+'deg'},{...shot(1.12,.97),offset:.31},{...shot(.41,0),rotate:-a+'deg'}],
          {delay:impact,duration:445,easing:'ease-out'});
        position(part,x,y);
      }
    } else if(mode==='foil'){
      // Iridescent foil stays behind the prize. Only two little reflections
      // catch the lip of the housing; there is no screen full of stars.
      put('foil-arc',[{opacity:0,rotate:'-28deg',scale:'.8'},
        {opacity:.98,rotate:'-5deg',scale:'1',offset:.4},
        {opacity:.56,rotate:'13deg',scale:'1.06',offset:.72},
        {opacity:0,rotate:'20deg',scale:'1.1'}
      ],{delay:impact-105,duration:670,easing:'ease-out'});
      put('foil-sweep',[
        {opacity:0,translate:'-72% 0'},{opacity:.75,translate:'8% 0',offset:.4},
        {opacity:0,translate:'102% 0'}
      ],{delay:impact-115,duration:590,easing:'ease-in-out'});
      for(const [x,y,delay] of [[14,20,0],[84,79,105]]){
        const part=put('foil-glint',[shot(.24,0),{...shot(1.3,1),offset:.34},shot(.42,0)],
          {delay:impact+delay,duration:440,easing:'ease-out'});
        position(part,x,y);
      }
    } else {
      const pet=tile.querySelector('.reward-infinity-pet'),emblem=tile.querySelector('.reward-day-infinity');
      const p=pet.getBoundingClientRect(),m=emblem.getBoundingClientRect(),b=well.getBoundingClientRect();
      // Match the distance to the medal on every screen. Neither asset
      // leaves its cell, and the medal pivots around its own center.
      const petCenter=p.x+p.width/2,medalCenter=m.x+m.width/2;
      const travel=Math.max(4,Math.min(well.clientWidth*.072,medalCenter-petCenter-(Math.min(p.width,p.height)*.37+m.width*.42)));
      const tx=(x,y)=>`calc(-50% + ${x}px) ${y}px`;
      play(pet,[
        {translate:tx(0,0),scale:'1',rotate:'0deg',offset:0},
        {translate:tx(-3,2),scale:'1.08 .89',rotate:'-5deg',offset:.20},
        {translate:tx(travel*.64,-4),scale:'.96 1.09',rotate:'6deg',offset:.39},
        {translate:tx(travel,-2),scale:'1.09 .95',rotate:'5deg',offset:.49},
        {translate:tx(travel*.36,2),scale:'1.045 .93',rotate:'-3deg',offset:.64},
        {translate:tx(-2,-1),scale:'.99 1.04',rotate:'1deg',offset:.82},
        {translate:tx(0,0),scale:'1',rotate:'0deg',offset:1}
      ],{duration:880,easing:'linear'});
      play(emblem,[
        {rotate:'0deg',scale:'1'},{rotate:'7deg',scale:'.94 1.03',offset:.23},
        {rotate:'-4deg',scale:'1.12',offset:.51},{rotate:'1.5deg',scale:'.98',offset:.78},
        {rotate:'0deg',scale:'1'}
      ],{delay:impact,duration:435,easing:'ease-out'});
      play(tile,[
        {translate:'0 0'},{translate:'1.6px 0',offset:.16},{translate:'-1.6px 0',offset:.36},
        {translate:'.65px 0',offset:.61},{translate:'0 0'}
      ],{delay:impact,duration:270,easing:'ease-out'});
      const canvas=pet.querySelector('canvas');
      const face=(time,emotion,gaze)=>setTimeout(()=>{
        if(tile.isConnected&&tile.classList.contains('is-revealing')&&pet.classList.contains('is-painted'))
          paintPetPose(canvas,emotion,gaze);
      },time);
      face(105,'anticipating',.31);face(295,'surprised',.36);face(493,'joy',.05);face(850,'happy',0);

      const spark=put('relay-flare',[shot(.25,0),{...shot(1.26,1),offset:.24},{...shot(.74,.58),offset:.56},shot(.32,0)],
        {delay:impact-12,duration:485,easing:'ease-out'});
      const contactX=(m.x-b.x+m.width*.07)/b.width*100;
      const contactY=(m.y-b.y+m.height*.43)/b.height*100;
      position(spark,contactX,contactY);
      put('relay-rim',[
        {opacity:0,filter:'brightness(.9)'},{opacity:1,filter:'brightness(1.38)',offset:.21},
        {opacity:.72,filter:'brightness(1.13)',offset:.55},{opacity:0,filter:'brightness(1)'}
      ],{delay:impact,duration:740,easing:'ease-out'});
      const wake=put('relay-wake',[shot(.65,0),{...shot(1,1),offset:.24},shot(1.18,0)],
        {delay:impact+30,duration:590,easing:'ease-out'});
      position(wake,(medalCenter-b.x)/b.width*100,contactY+8);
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
    const scene=isBay?WELL_SCENES[tier]:null;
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

    let firstArrival=Infinity;
    for(const item of items) {
      if(item.kind!=='currency')continue;
      const count=scene?.[3]??(tier==='gold'?7:tier==='silver'?5:4);
      const endpoint=target,launch=origin;
      for(let i=0;i<count;i++){
        const img=document.createElement('img');img.src=asset(item.src);img.className=`reward-fly reward-fly--${item.kind}`;
        spot(img,launch.x,launch.y);layer.append(img);
        const dir=i-(count-1)/2,destination=center(endpoint),dx=destination.x-launch.x,dy=destination.y-launch.y;
        const pose=(x,y,k,r)=>`translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) rotate(${r}deg) scale(${k})`;
        const hold=isBay&&tier==='gold'?185:0;
        const delay=reveal+hold+i*50,flight=duration-reveal-hold+i*5;
        firstArrival=Math.min(firstArrival,delay+flight);
        const spread=dir*(isBay?10:tier==='gold'?16:tier==='silver'?19:12);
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
    setTimeout(()=>stage.remove(),duration+440);
  }
  function settle(root) {
    const layer=root?.querySelector('.reward-flights');
    layer?.getAnimations({subtree:true}).forEach(fx=>fx.cancel());
    layer?.replaceChildren();
    root?.querySelectorAll('.reward-cell-stage').forEach(bay=>{bay.getAnimations({subtree:true}).filter(a=>!(a instanceof CSSAnimation)).forEach(a=>a.cancel());bay.querySelector('.reward-cell-fx').replaceChildren();const canvas=bay.querySelector('.reward-infinity-pet.is-painted canvas');if(canvas)paintPetPose(canvas)});
    root?.querySelectorAll('.is-winning,.is-revealing').forEach(el=>el.classList.remove('is-winning','is-revealing'));
  }

  window.SlimeRewardsPanel=Object.freeze({markup,paintSpecial,drawWheel,moveWheel,wheelPrizeOrigin,update,celebrate,settle,dayTier,wheelTier});
})();

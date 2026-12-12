(() => {
  'use strict';
  function mount({root,title,getSave,commit,onChange,drawAvatar,sound,primeSound,formatBalance=String}) {
    const model=window.SlimeWardrobe, catalog=model.catalogs.accessories, cost=model.costs.accessories;
    const initial=getSave().wardrobe;
    let tab=initial.pendingAccessory?'synthesis':'accessories',viewId=(initial.lastPrize?.category==='accessories'?initial.lastPrize.id:initial.accessory);
    if(!catalog.some(entry=>entry.id===viewId))viewId=catalog[0].id;
    let previewId=viewId,frame=0,lastFrame=0,busy=false,timeout=0,destroyed=false;
    let happyUntil=0,flight=null,readyCue=0,openingFrame=0,openingFallback=0,claimLocked=false,collectTimer=0,collectItem=null,cardMotion=null;
    const fabTimers=[];
    const tapEmotion=window.SlimeTapEmotions.create();
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const artUrl=entry=>window.SlimeGameAssets.versionedAsset(entry.image);
    const shortNames={infinityGlasses:'Очки ∞',pixel:'Пикс. очки',prismGlasses:'Очки Призма',prankGlasses:'Розыгрыш',royalCirclet:'Корона',catHeadphones:'Наушники',flowerCrown:'Венок'};
    const lock='<img class="wardrobe-lock" src="assets/ui/lock.webp" alt="" draggable="false">';
    const flask='<img src="assets/worlds/shared/ores/currency.webp?v=20261022-v700" alt="" aria-hidden="true">';
    root.innerHTML=`<section class="wardrobe" aria-label="Гардероб слайма">
      <div class="wardrobe-tabs" role="tablist" aria-label="Разделы гардероба">
        <button type="button" role="tab" id="wardrobeSynthesisTab" aria-controls="wardrobeSynthesis" data-tab="synthesis">Капсулы</button>
        <button type="button" role="tab" id="wardrobeAccessoriesTab" aria-controls="wardrobeCollection" data-tab="accessories">Аксессуары<span class="wardrobe-collection-dock" aria-hidden="true"></span></button>
      </div>
      <section id="wardrobeCollection" class="wardrobe-accessories" role="tabpanel" aria-labelledby="wardrobeAccessoriesTab">
        <div class="wardrobe-scene">
          <img class="wardrobe-room" src="assets/ui/wardrobe/room-pedestal.webp?v=687" alt="">
          <button type="button" id="wardrobePet" aria-label="Погладить слайма в примерочной"><canvas width="720" height="480"></canvas></button>
          <span class="wardrobe-preview-note">ПРИМЕРОЧНАЯ</span>
          <div class="wardrobe-preview-status" role="status"><img class="wardrobe-lock" src="assets/ui/lock.webp" alt=""><span></span></div>
        </div>
        <section class="wardrobe-collection" aria-labelledby="wardrobeCollectionTitle">
          <header><h3 id="wardrobeCollectionTitle">Коллекция</h3><span id="wardrobeCount"></span></header>
          <div class="wardrobe-grid-scroll" tabindex="0" role="group" aria-label="Коллекция аксессуаров"><div class="wardrobe-grid">
            ${catalog.map(entry=>`<button type="button" class="wardrobe-card" data-item="${entry.id}" data-rarity="${entry.rarity}">
              <span class="wardrobe-art-well"><img class="wardrobe-item-art" data-art="${entry.id}" src="${artUrl(entry)}" alt="" draggable="false">${lock}</span>
              <span class="wardrobe-card-label">${shortNames[entry.id]?'<span class="wardrobe-label-full">'+entry.name+'</span><span class="wardrobe-label-short">'+shortNames[entry.id]+'</span>':entry.name}</span>
            </button>`).join('')}
          </div></div><span class="wardrobe-scroll-hint" aria-hidden="true" hidden>⌄</span>
        </section>
        <section class="wardrobe-detail" aria-labelledby="wardrobeItemName">
          <div class="wardrobe-detail-art"><img class="wardrobe-item-art" id="wardrobeDetailImage" alt="" draggable="false">${lock}</div>
          <div class="wardrobe-item-info">
            <div class="wardrobe-detail-name"><h3 id="wardrobeItemName"></h3><span class="wardrobe-rarity" id="wardrobeDetailRarity" hidden></span></div><p id="wardrobeItemHint"></p>
            <button type="button" id="wardrobeEquip">${lock}<span></span></button>
          </div>
        </section>
        <div class="wardrobe-card-fx" aria-hidden="true"></div>
      </section>
      <section id="wardrobeSynthesis" class="wardrobe-synthesis-panel" role="tabpanel" aria-labelledby="wardrobeSynthesisTab" hidden>
        <div class="wardrobe-synthesis">
          <div class="wardrobe-machine-deck">
            <header><span>ПЛАТФОРМА<span class="wardrobe-deck-heading-detail"> СИНТЕЗА</span></span><span id="wardrobeSynthCount"></span></header>
            <div class="wardrobe-appliance" data-phase="idle">
              <img class="wardrobe-lab-room" src="assets/ui/wardrobe/workbench/lab-room.webp" alt="" draggable="false">
              <div class="wardrobe-chamber">
                <img class="wardrobe-platform" src="assets/ui/wardrobe/workbench/platform.webp" alt="" draggable="false">
                <span class="wardrobe-chest-shadow" aria-hidden="true"></span>
                <canvas class="wardrobe-energy" aria-hidden="true"></canvas>
                <div class="wardrobe-capsule" aria-hidden="true">
                  <div class="wardrobe-capsule-shell">
                    <img class="wardrobe-capsule-top" src="assets/ui/wardrobe/pad/chest-lid.webp" alt="" draggable="false">
                    <img class="wardrobe-capsule-bottom" src="assets/ui/wardrobe/pad/chest-base.webp" alt="" draggable="false">
                    <span class="wardrobe-cavity-point"></span>
                  </div>
                  <span class="wardrobe-case-imprint"></span>
                </div>
                <button class="wardrobe-case-hit" id="wardrobeTapCase" type="button" aria-label="Открыть кейс" hidden><span class="wardrobe-tap-mark" aria-hidden="true"><img src="assets/ui/tutorial-pointer.webp" alt="" draggable="false"></span></button>
                <div class="wardrobe-prize" hidden>
                  <span class="wardrobe-prize-banner">Новый аксессуар!</span>
                  <span class="wardrobe-prize-tile"><img class="wardrobe-item-art" alt="" draggable="false"></span>
                  <span class="wardrobe-prize-info"><strong id="wardrobePrizeName"></strong><span class="wardrobe-rarity" id="wardrobePrizeRarity"></span></span>
                </div>
              </div>
            </div>
          </div>
          <div class="wardrobe-synth-controls">
            <div class="wardrobe-synth-tip"><h3>Синтез аксессуара</h3><p id="wardrobeSynthHint" aria-live="polite"></p><span class="wardrobe-tap-count" hidden aria-hidden="true"><i></i><i></i><i></i></span></div>
            <button type="button" class="wardrobe-lab-action" id="wardrobeSynthesize"><span></span><span class="wardrobe-price">${flask}<b>${cost}</b></span></button>
            <div class="wardrobe-result-actions" hidden>
              <button type="button" id="wardrobeClaim">Получить</button>
              <button type="button" id="wardrobeAgain"><span>Ещё</span><span class="wardrobe-price">${flask}<b>${cost}</b></span></button>
            </div>
          </div>
        </div>
      </section>
    </section>`;
    title.innerHTML=`<span class="lab-title-plaque">Гардероб</span><span class="wardrobe-balance mutation-panel-balance">${flask}<b></b></span>`;
    const $=selector=>root.querySelector(selector),scene=$('.wardrobe-scene'),canvas=$('#wardrobePet canvas'),ctx=canvas.getContext('2d');
    const appliance=$('.wardrobe-appliance'),claim=$('#wardrobeClaim'),again=$('#wardrobeAgain'),
      resultActions=$('.wardrobe-result-actions'),dock=$('.wardrobe-collection-dock'),fxKit=window.SlimeWardrobeFX;
    const fx=fxKit.mount(appliance),caseButton=$('#wardrobeTapCase');
    let waitingTap=Boolean(initial.pendingAccessory&&initial.pendingAccessoryTaps<model.accessoryTaps),lastTap=-Infinity;
    if(tab==='synthesis'){fx.preload();primeSound?.();}
    if(waitingTap)fx.restore(initial.pendingAccessoryTaps,reduce.matches);
    const cards=[...root.querySelectorAll('[data-item]')],tabs=[...root.querySelectorAll('[data-tab]')];
    const scroller=$('.wardrobe-grid-scroll'),hint=$('.wardrobe-scroll-hint'),cardFX=$('.wardrobe-card-fx');
    let restorePrize=tab==='accessories'&&initial.lastPrize?.category==='accessories';
    function revealSelectedCard(){
      const card=cards.find(button=>button.dataset.item===viewId);
      if(!card||!scroller.clientHeight)return;
      const item=card.getBoundingClientRect(),list=scroller.getBoundingClientRect();
      // Scroll the collection, never shift the fitting room or steal focus on open.
      if(item.bottom>list.bottom-3)scroller.scrollTop+=item.bottom-list.bottom+3;
      else if(item.top<list.top+3)scroller.scrollTop+=item.top-list.top-3;
    }
    let hintCenter=-1;
    function updateScrollHint(){
      const hidden=!scroller.clientHeight||scroller.scrollTop+scroller.clientHeight>=scroller.scrollHeight-3;
      hint.hidden=hidden;
      if(hidden)return;
      // The hint and scroller share an offset parent. Use the actual browser
      // gutter when present, and the 9px overlay track on touch browsers.
      const gutter=scroller.offsetWidth-scroller.clientWidth;
      const center=scroller.offsetLeft+scroller.offsetWidth-(gutter||9)/2;
      if(center!==hintCenter){
        hintCenter=center;
        hint.style.setProperty('--wardrobe-hint-center',center+'px');
      }
    }
    const currentItem=()=>catalog.find(entry=>entry.id===viewId);
    function animateCard(card){
      cardMotion?.stop();if(reduce.matches||!card)return;
      const locked=card.classList.contains('is-locked'),tier=card.dataset.rarity;
      const well=card.querySelector('.wardrobe-art-well');
      const target=well.querySelector(locked?'.wardrobe-lock':'.wardrobe-item-art');
      const [duration,count]=locked?[340,0]:{common:[490,1],rare:[610,2],epic:[720,3],legendary:[840,4],prismatic:[960,5]}[tier];
      // Measure the resting artwork well; the press only animates its contents.
      const motion=target.animate([{scale:'1'},{scale:locked?'1.07':'1.068',offset:.36},{scale:'1'}],{duration,easing:'ease-out'});
      const actions=[motion],accents=[];
      if(!locked){
        card.classList.add('is-reacting');
        const bounds=cardFX.getBoundingClientRect(),art=well.getBoundingClientRect(),tile=card.getBoundingClientRect();
        const cx=art.left+art.width/2-bounds.left,cy=art.top+art.height/2-bounds.top;
        const sign=cx<bounds.width/2?1:-1;
        const left=Math.max(9,tile.left-bounds.left-13),right=Math.min(bounds.width-9,tile.right-bounds.left+13);
        const limit=x=>Math.min(right,Math.max(left,x));
        for(let i=0;i<count;i++){
          const img=new Image();img.alt='';img.src=fxKit.motes[tier];img.className='wardrobe-card-glint';
          img.style.left=`${cx}px`;img.style.top=`${cy}px`;
          cardFX.append(img);accents.push(img);
          const side=i%2?-sign:sign,reach=tile.width*(.29+(i%3)*.10);
          const dx=limit(cx+side*reach)-cx,dy=-tile.height*(.47+(i%3)*.07);
          const pose=(x,y,s,a)=>`translate3d(calc(-50% + ${x}px),calc(-50% + ${y}px),0) rotate(${a}deg) scale(${s})`;
          actions.push(img.animate([
            {opacity:0,transform:pose(0,0,.32,0),easing:'cubic-bezier(.22,.62,.48,1)'},
            {opacity:1,transform:pose(dx*.53,dy*.56,1,side*12),offset:.32,easing:'ease-out'},
            {opacity:.78,transform:pose(dx*.89,dy*.98,.92,side*22),offset:.70,easing:'ease-in'},
            {opacity:0,transform:pose(dx,dy-9,.55,side*28)}
          ],{duration:duration-44-i*40,delay:18+i*24,easing:'linear'}));
        }
      }
      const clean=()=>{accents.forEach(img=>img.remove());card.classList.remove('is-reacting');if(cardMotion?.card===card)cardMotion=null;};
      cardMotion={card,stop(){actions.forEach(a=>a.cancel());clean();}};
      motion.finished.then(clean,()=>{});
    }
    function refresh() {
      if(destroyed)return;
      const save=getSave(),state=save.wardrobe,pool=model.remaining(state,'accessories');
      const pending=collectItem||catalog.find(entry=>entry.id===state.pendingAccessory),prize=!busy&&!waitingTap&&pending;
      const current=currentItem(),owned=state.accessories.includes(current.id),worn=state.accessory===current.id;
      const balance=title.querySelector('.wardrobe-balance');
      balance.querySelector('b').textContent=formatBalance(save.researchUnits);
      balance.setAttribute('aria-label',`Осколков: ${save.researchUnits}`);
      for(const button of tabs){
        const selected=button.dataset.tab===tab;
        button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
        // Keep the active tab focused during synthesis, but never switch away mid-reveal.
        button.setAttribute('aria-disabled',String(busy||Boolean(collectItem)));
        $('#'+button.getAttribute('aria-controls')).hidden=!selected;
      }
      const newPrize=state.lastPrize?.category==='accessories'&&!collectItem;
      dock.classList.toggle('has-prize',newPrize);
      const collectionTab=dock.parentElement;
      if(newPrize)collectionTab.setAttribute('aria-description','В коллекции новый аксессуар');
      else collectionTab.removeAttribute('aria-description');
      const status=$('.wardrobe-preview-status');
      status.classList.toggle('is-locked',!owned);status.classList.toggle('is-equipped',worn);
      status.querySelector('span').textContent=worn?'На слайме':!owned?'Аксессуар закрыт':previewId===viewId?'Примерка':'Не надет';
      $('.wardrobe-preview-note').textContent=state.lastPrize?.category==='accessories'&&state.lastPrize.id===current.id?'НОВЫЙ АКСЕССУАР':'ПРИМЕРОЧНАЯ';
      $('#wardrobeItemName').textContent=current.name;
      $('#wardrobeItemHint').textContent=owned?current.description:'Откроется из капсулы';
      const detail=$('.wardrobe-detail');detail.classList.toggle('is-locked',!owned);detail.dataset.rarity=current.rarity;
      const rarity=$('#wardrobeDetailRarity');rarity.hidden=false;rarity.textContent=model.rarities[current.rarity];
      const detailImage=$('#wardrobeDetailImage');detailImage.src=artUrl(current);detailImage.dataset.art=current.id;
      const apply=$('#wardrobeEquip');apply.disabled=!owned||busy;
      apply.classList.toggle('is-equipped',worn);
      apply.querySelector('span').textContent=worn?'Снять':'Надеть';
      const openCount=catalog.filter(entry=>state.accessories.includes(entry.id)).length;
      $('#wardrobeCount').textContent=`${openCount} / ${catalog.length}`;
      $('#wardrobeCount').setAttribute('aria-label',`Открыто ${openCount} из ${catalog.length}`);
      $('#wardrobeSynthCount').textContent=`Открыто ${openCount} / ${catalog.length}`;
      for(const [index,card] of cards.entries()){
        const entry=catalog[index],selected=entry.id===viewId,open=state.accessories.includes(entry.id),active=state.accessory===entry.id;
        card.classList.toggle('is-locked',!open);card.classList.toggle('is-viewed',selected);
        card.classList.toggle('is-equipped',active);
        const fresh=open&&state.lastPrize?.category==='accessories'&&state.lastPrize.id===entry.id;
        card.classList.toggle('is-prize',fresh);
        const label=active?'Надето':fresh?'Новое':open?'Открыто':'Закрыто';
        card.setAttribute('aria-label',`${entry.name}, ${model.rarities[entry.rarity].toLowerCase()} редкость, ${label.toLowerCase()}`);
        card.setAttribute('aria-pressed',String(selected));
      }
      const missing=Math.max(0,cost-save.researchUnits),button=$('#wardrobeSynthesize');
      appliance.dataset.phase=collectItem?'collect':busy?'mixing':waitingTap?'tapping':prize?'reveal':!pool.length?'complete':'idle';
      appliance.dataset.rarity=prize||appliance.dataset.step==='opening'?pending?.rarity||'':'';
      const taps=state.pendingAccessoryTaps??0,showProgress=waitingTap||busy&&taps>0;
      caseButton.hidden=!waitingTap;
      caseButton.setAttribute('aria-label',`Нажать на кейс: ${taps} из ${model.accessoryTaps}`);
      const counter=$('.wardrobe-tap-count');counter.hidden=!showProgress;
      [...counter.children].forEach((dot,index)=>dot.classList.toggle('is-lit',index<taps));
      $('.wardrobe-prize').hidden=!prize;
      if(prize){
        const art=$('.wardrobe-prize img');
        if(art.dataset.art!==prize.id){art.src=artUrl(prize);art.dataset.art=prize.id;}
        $('.wardrobe-prize-banner').textContent=prize.rarity==='prismatic'?'Спектр собран!':'Новый аксессуар!';
        $('#wardrobePrizeName').textContent=prize.name;
        $('#wardrobePrizeRarity').textContent=model.rarities[prize.rarity];
      }
      $('.wardrobe-synth-tip h3').textContent=prize?'Аксессуар найден':waitingTap?'Открой кейс':'Синтез аксессуара';
      const fabHint={power:'Платформа запускается…',scan:'Сборка корпуса…',lock:'Фиксируем крышку…',land:'Кейс на платформе'};
      const stageHint={launch:fabHint[appliance.dataset.fab]??fabHint.power,windup:'Замки открываются…',opening:'Кейс открывается…'};
      $('#wardrobeSynthHint').textContent=collectItem?'Отправляем в коллекцию…':busy?stageHint[appliance.dataset.step]:waitingTap?
        ['Коснись кейса на платформе.','Есть! Нажми ещё раз.','Последний замок!'][taps]:
        prize?'Забери его в свою коллекцию.':!pool.length?'Все аксессуары открыты':missing?`Не хватает осколков: ${missing}`:'Собери новый аксессуар. Без повторов.';
      const collecting=Boolean(collectItem),repeatUnavailable=!pool.length||missing>0;
      resultActions.hidden=!prize;
      claim.setAttribute('aria-disabled',String(collecting||claimLocked));
      again.disabled=!collecting&&repeatUnavailable;
      again.setAttribute('aria-disabled',String(collecting||claimLocked||repeatUnavailable));
      const repeatHint=!pool.length?'Все аксессуары открыты':missing?`Не хватает осколков: ${missing}`:'';
      again.setAttribute('aria-label',`Ещё · ${cost} осколков${repeatHint?`. ${repeatHint}`:''}`);
      if(repeatHint)again.title=repeatHint;
      else again.removeAttribute('title');
      button.hidden=!!prize;
      button.disabled=!busy&&!waitingTap&&(!pool.length||missing>0);
      button.setAttribute('aria-disabled',String(busy||button.disabled));
      button.querySelector('span').textContent=busy?(appliance.dataset.step==='launch'?'Синтезируем…':'Открываем…'):waitingTap?'Нажать на кейс':pool.length?'Купить кейс':'Коллекция собрана';
      button.setAttribute('aria-label',busy?'Кейс готовится':waitingTap?`Нажать на кейс: ${taps} из ${model.accessoryTaps}`:!pool.length?'Коллекция собрана':`Купить кейс за ${cost} осколков`);
      button.querySelector('.wardrobe-price').hidden=!pool.length||busy||waitingTap;
      updateScrollHint();
    }
    function selectTab(next,focus=false) {
      if(busy||collectItem)return;
      if(next==='synthesis'){flight?.stop();fx.preload();primeSound?.();}
      if(next==='synthesis'&&waitingTap)fx.restore(getSave().wardrobe.pendingAccessoryTaps,noMotion());
      if(next==='accessories')fx.stop();
      tab=next;cardMotion?.stop();refresh();wake();
      if(tab==='synthesis'&&appliance.dataset.phase==='reveal')fx.idleReward(appliance.dataset.rarity);
      if(focus)tabs.find(button=>button.dataset.tab===tab).focus({preventScroll:true});
      if(tab==='accessories'){
        const card=cards.find(button=>button.dataset.item===viewId);
        card?.scrollIntoView({block:'nearest',inline:'nearest'});
      }
      sound('uiTab');
    }
    function handleTabs(event) {
      const activation=event.key==='Enter'||event.key===' ';
      if(activation&&event.target===caseButton){
        // Some touch browsers suppress the synthetic button click for Space
        // after a restored modal. Route each physical key press exactly once.
        event.preventDefault();
        if(!event.repeat&&!caseButton.hidden&&!caseButton.disabled&&!collectItem)tapCase();
        return;
      }
      if(event.repeat&&activation&&(event.target===again||event.target.id==='wardrobeSynthesize')){
        event.preventDefault();return;
      }
      const current=tabs.indexOf(event.target);if(current<0||busy||collectItem)return;
      const index={ArrowLeft:1-current,ArrowRight:1-current,Home:0,End:1}[event.key];
      if(index===undefined)return;event.preventDefault();selectTab(tabs[index].dataset.tab,true);
    }
    const noMotion=()=>reduce.matches||document.hidden;
    function synthesize() {
      if(busy||collectItem||waitingTap)return;
      const result=model.beginAccessorySynthesis(getSave());
      if(!result.ok){refresh();return;}
      launchSynthesis(result.item,{persist:true});
    }
    function launchSynthesis(item,{persist=false,focus=false}={}) {
      busy=true;lastTap=-Infinity;appliance.dataset.step='launch';appliance.dataset.fab='power';
      if(persist){commit();onChange();}
      primeSound?.();sound('wardrobeTension');refresh();
      if(focus&&(root.contains(document.activeElement)||document.activeElement===document.body)){
        $('#wardrobeSynthesize').focus({preventScroll:true});
      }
      const art=new Image();art.src=artUrl(item);
      const still=noMotion();
      let started=performance.now();
      if(!still){
        started=fx.synthesize();
        for(const [at,state,cue] of [[fxKit.scanMs,'scan','wardrobeScanner'],[fxKit.lockMs,'lock','wardrobeLatch'],[fxKit.contactMs,'land','wardrobeSeat']]){
          fabTimers.push(setTimeout(()=>{
            if(destroyed)return;
            appliance.dataset.fab=state;refresh();
            if(!document.hidden)sound(cue);
          },Math.max(0,started+at-performance.now())));
        }
      }
      timeout=setTimeout(()=>{
        if(destroyed)return;
        busy=false;waitingTap=true;delete appliance.dataset.step;delete appliance.dataset.fab;fabTimers.length=0;
        if(still)fx.restore(0,true);
        refresh();
      },still?0:Math.max(0,started+fxKit.chargeMs-performance.now()));
    }
    function tapCase() {
      if(!waitingTap||busy||performance.now()-lastTap<185)return;
      const pointerWasCase=document.activeElement===caseButton;
      const {ok,taps}=model.tapAccessoryCase(getSave());if(!ok)return;
      lastTap=performance.now();commit();onChange();
      const still=noMotion();
      const pending=catalog.find(entry=>entry.id===getSave().wardrobe.pendingAccessory);
      const started=fx.tap(taps,still,pending.rarity);
      if(!document.hidden)sound(taps===1?'wardrobeTapLight':taps===2?'wardrobeTapDeep':'wardrobeTension');
      if(taps<model.accessoryTaps){refresh();return;}
      const timing=fxKit.looks[pending.rarity];
      if(!still){
        const art=$('.wardrobe-prize img');
        art.src=artUrl(pending);art.dataset.art=pending.id;
        art.decode?.().catch(()=>{});
      }
      waitingTap=false;busy=true;appliance.dataset.step='windup';refresh();
      if(pointerWasCase)$('#wardrobeSynthesize').focus({preventScroll:true});
      const show=()=>{
        if(destroyed)return;
        const animated=!noMotion();
        if(!animated)fx.stop();
        busy=false;claimLocked=animated;delete appliance.dataset.step;refresh();
        if(animated)fx.present(pending.rarity);
        if(!document.hidden)sound(timing.cue);
        if(claimLocked)readyCue=setTimeout(()=>{
          if(destroyed)return;claimLocked=false;refresh();
        },timing.hold);
        if(root.contains(document.activeElement)||document.activeElement===document.body)claim.focus({preventScroll:true});
      };
      if(still){fx.stop();show();return;}
      timeout=setTimeout(()=>{
        if(destroyed)return;
        if(noMotion()){show();return;}
        appliance.dataset.step='opening';refresh();
        const opened=fx.open(pending.rarity,false);
        const cues=[[timing.unseal,'wardrobeLatch'],
          ...(pending.rarity==='prismatic'?[[timing.unseal+66,'wardrobeOpalCharge']]:[]),
          [timing.kick,'wardrobeHinge'],[timing.split,show],[timing.split+timing.land,'wardrobeSeat']];
        let i=0,shown=false;
        const publish=()=>{if(!shown){shown=true;show();}};
        // Use the animation timeline (not independent relative timers) for the
        // cue sequence. If the tab is backgrounded, publish the saved reward
        // without playing stale mechanical sounds on return.
        const step=now=>{
          openingFrame=0;if(destroyed)return;
          const elapsed=now-opened;
          while(i<cues.length&&cues[i][0]<=elapsed+.25){
            const [at,cue]=cues[i++];
            if(cue===show)publish();
            else if(!noMotion()&&elapsed-at<95)sound(cue);
          }
          if(i<cues.length)openingFrame=requestAnimationFrame(step);
          else clearTimeout(openingFallback);
        };
        openingFrame=requestAnimationFrame(step);
        openingFallback=setTimeout(()=>{if(!destroyed)publish();},Math.max(0,opened+timing.split+135-performance.now()));
      },Math.max(0,(started??performance.now())+timing.wind-performance.now()));
    }

    function receivePreview(item){
      if(destroyed||tab!=='accessories'||viewId!==item.id)return;
      previewId=item.id;happyUntil=performance.now()+1200;refresh();wake();
    }
    function flyToCollection(source,card,item,{destination=null,onArrival}={}) {
      const finish=()=>{
        if(onArrival){onArrival();return;}
        receivePreview(item);sound('wardrobePocket');
      };
      if(noMotion()||!source?.width||!card){finish();return}
      const target=card.querySelector('.wardrobe-item-art'),end=(destination||target).getBoundingClientRect();
      if(!end.width||!end.height){finish();return}
      const ratio=target.naturalWidth&&target.naturalHeight?target.naturalWidth/target.naturalHeight:1;
      const artBox=rect=>{
        const w=Math.min(rect.width,rect.height*ratio),h=w/ratio;
        return {cx:rect.left+rect.width*.5,cy:rect.top+rect.height*.5,w,h};
      };
      const from=artBox(source),to=artBox(end),x=to.cx-from.cx,y=to.cy-from.cy,scale=to.w/from.w;
      const modal=root.getBoundingClientRect();
      const direction=x===0?(from.cx<(modal.left+modal.right)*.5?1:-1):Math.sign(x);
      const arc=Math.min(Math.max(19,Math.abs(y)*.13+26),55,Math.max(14,from.cy-modal.top-from.h*.75));
      const bank=Math.min(33,modal.width*.09)*direction;
      const limit=offset=>Math.max(modal.left+from.w*.43-from.cx,Math.min(modal.right-from.w*.43-from.cx,offset));
      const point=(t,a,b,c)=>(3*(1-t)*(1-t)*t*a)+(3*(1-t)*t*t*b)+(t*t*t*c);
      const pose=(dx,dy,s,a)=>`translate3d(${dx}px,${dy}px,0) scale(${s}) rotate(${a}deg)`;
      const wrap=document.createElement('span'),copy=target.cloneNode();
      wrap.className='wardrobe-transfer';wrap.dataset.rarity=item.rarity;
      wrap.setAttribute('aria-hidden','true');wrap.append(copy);
      Object.assign(wrap.style,{left:`${from.cx-from.w*.5}px`,top:`${from.cy-from.h*.5}px`,width:`${from.w}px`,height:`${from.h}px`});
      const spriteUrl=fxKit.motes[item.rarity],sparks=[];
      const count={common:2,rare:3,epic:4,legendary:5,prismatic:5}[item.rarity];
      for(let i=0;i<count;i++){
        const sprite=new Image();sprite.alt='';sprite.src=spriteUrl;
        sprite.className='wardrobe-transfer-spark';wrap.prepend(sprite);sparks.push(sprite);
      }
      if(!destination)card.classList.add('is-arriving');
      else wrap.dataset.destination='collection-tab';
      document.body.append(wrap);
      const duration=item.rarity==='prismatic'?845:item.rarity==='legendary'?780:660;
      const keys=Array.from({length:21},(_,i)=>{
        const offset=i/20,u=.5-.5*Math.cos(offset*Math.PI);
        const dx=point(u,limit(x*.10+bank),limit(x*.58+bank*.60),x);
        const dy=point(u,-arc,y*.72-arc*.44,y);
        const size=offset<.23?1+Math.sin(offset/.23*Math.PI)*.07:1+(scale-1)*Math.pow((offset-.23)/.77,1.15);
        const tilt=direction*8*Math.sin(u*Math.PI)*(1-u*.58);
        return {offset,transform:pose(dx,dy,size,tilt),opacity:1};
      });
      const animation=wrap.animate(keys,{duration,easing:'linear',fill:'both'});
      const back=y===0?1:-Math.sign(y);
      sparks.forEach((s,i)=>s.animate([
        {opacity:0,transform:pose(0,0,.25,0)},
        {opacity:.70,transform:pose(-direction*(7+i*2),back*(9+i*5),.82,i*18),offset:.40},
        {opacity:0,transform:pose(-direction*(14+i*4),back*(17+i*7),.30,i*25)}
      ],{duration:270,delay:58+i*32,easing:'ease-out'}));
      const previousScroll=scroller.scrollTop,previousColumn=scroller.scrollLeft;
      const geometryChanged=()=>{
        if(flight?.wrap!==wrap)return;
        flight.stop();
        if(destination)finish();
        else receivePreview(item);
      };
      const galleryMoved=()=>{
        if(Math.abs(scroller.scrollTop-previousScroll)+Math.abs(scroller.scrollLeft-previousColumn)>1)geometryChanged();
      };
      const detach=()=>{
        window.removeEventListener('resize',geometryChanged);scroller.removeEventListener('scroll',galleryMoved);
      };
      const cleanup=()=>{detach();wrap.remove();card.classList.remove('is-arriving','has-landed');if(flight?.wrap===wrap)flight=null;};
      let settle=0;
      flight={wrap,stop(){clearTimeout(settle);animation.cancel();cleanup();}};
      window.addEventListener('resize',geometryChanged,{passive:true});
      scroller.addEventListener('scroll',galleryMoved,{passive:true});
      animation.finished.then(()=>{
        if(flight?.wrap!==wrap)return;
        if(destination){cleanup();finish();return;}
        detach();wrap.remove();card.classList.remove('is-arriving');card.classList.add('has-landed');
        receivePreview(item);animateCard(card);sound('wardrobePocket');settle=setTimeout(cleanup,640);
      },cleanup);
      return duration;
    }
    function collect(repeat=false) {
      if(collectItem||claimLocked||busy||waitingTap||tab!=='synthesis')return;
      const save=getSave(),before=save.wardrobe,balance=save.researchUnits;
      if(repeat&&(!Number.isFinite(balance)||balance<cost||!model.remaining(before,'accessories').length)){
        refresh();return;
      }
      const result=model.claimAccessory(save);
      if(!result.ok)return;
      const next=repeat?model.beginAccessorySynthesis(save):null;
      if(next&&!next.ok){save.wardrobe=before;save.researchUnits=balance;refresh();return;}
      const tile=$('.wardrobe-prize-tile');
      if(!noMotion())tile.style.setProperty('--wardrobe-collect-from',getComputedStyle(tile).transform);
      // The claimed item and the new paid reservation are committed together.
      // Closing, resizing or reloading cannot lose either or charge a second time.
      collectItem=result.item;commit();onChange();refresh();sound('wardrobeSend');
      const transfer=()=>{
        if(destroyed)return;
        const source=$('.wardrobe-prize img').getBoundingClientRect();
        fx.stop();viewId=result.item.id;previewId=getSave().wardrobe.accessory;
        const card=cards.find(card=>card.dataset.item===viewId);
        flight?.stop();
        if(next){
          appliance.dataset.collectionFlight='';
          const arrival=()=>{
            if(destroyed||!collectItem)return;
            clearTimeout(collectTimer);collectItem=null;delete appliance.dataset.collectionFlight;
            // Keep the new-card highlight and scroll the item into view if the
            // player visits the collection after opening the next capsule.
            restorePrize=true;
            if(!document.hidden){
              if(!reduce.matches)dock.animate([{scale:1},{scale:1.55,offset:.36},{scale:1}],
                {duration:420,easing:'cubic-bezier(.16,.71,.26,1)'});
              sound('wardrobePocket');
            }
            launchSynthesis(next.item,{focus:true});
          };
          const duration=flyToCollection(source,card,result.item,{destination:dock,onArrival:arrival});
          if(duration)collectTimer=setTimeout(()=>{
            flight?.stop();arrival();
          },duration+160);
        }else{
          collectItem=null;selectTab('accessories',true);
          card?.focus({preventScroll:true});flyToCollection(source,card,result.item);
        }
      };
      if(noMotion())transfer();
      else collectTimer=setTimeout(transfer,250);
    }
    function handle(event) {
      const button=event.target.closest('button');if(!button||button.disabled||busy||collectItem)return;
      if(button.dataset.tab)selectTab(button.dataset.tab);
      else if(button.dataset.item){
        viewId=button.dataset.item;const state=getSave().wardrobe;
        previewId=state.accessories.includes(viewId)?viewId:state.accessory;
        refresh();animateCard(button);sound('uiTab');
      }
      else if(button.id==='wardrobePet'){
        window.SlimeTapEmotions.trigger(tapEmotion,getSave().wardrobe.emotion,performance.now());sound('happy');
      }else if(button.id==='wardrobeSynthesize'){if(waitingTap)tapCase();else synthesize();}
      else if(button===caseButton)tapCase();
      else if(button===claim)collect();
      else if(button===again)collect(true);
      else if(button.id==='wardrobeEquip'){
        const save=getSave();if(!save.wardrobe.accessories.includes(viewId))return;
        save.wardrobe.accessory=save.wardrobe.accessory===viewId?'none':viewId;
        previewId=save.wardrobe.accessory;
        if(save.wardrobe.lastPrize?.category==='accessories')save.wardrobe.lastPrize=null;
        commit();onChange();refresh();sound('uiPress');
      }
    }
    let frameSize=null;
    function fitFrame(){
      const w=scene.clientWidth,h=scene.clientHeight;
      if(!w||!h){frameSize=null;return;}
      const dpr=Math.min(devicePixelRatio||1,2);
      const cover=Math.max(w/1536,h/1024),foot=1024*.76*cover+(h-1024*cover)/2;
      const radius=Math.min(w*.265,h*.31,(foot-7)/2.15),y=foot-radius*.98;
      if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
        canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
      }
      canvas.style.setProperty('--wardrobe-foot',`${foot/h*100}%`);
      frameSize={w,h,dpr,y,radius};
    }
    function draw(now) {
      frame=0;if(destroyed||!root.isConnected||!window.SlimeUIActivity.isActive(root))return;
      if(tab!=='accessories')return;
      frame=requestAnimationFrame(draw);if(document.hidden||now-lastFrame<32)return;lastFrame=now;
      if(!frameSize||frameSize.dpr!==Math.min(devicePixelRatio||1,2))fitFrame();
      if(!frameSize)return;
      const {w,h,dpr,y,radius}=frameSize;
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
      ctx.save();
      const blinkPhase=now%4700,reaction=window.SlimeTapEmotions.sample(tapEmotion,now);
      const wardrobe=getSave().wardrobe;
      const fitted=wardrobe.accessories.includes(previewId)?previewId:wardrobe.accessory;
      // The gray tile can be selected to learn how to unlock it, never for fitting.
      // Fire's tall crest plus the heart row need more headroom, without moving the footing.
      const fitRadius=fitted==='pixelHearts'?Math.min(radius,(y+radius*.98-7)/2.69):radius;
      drawAvatar(ctx,{x:w/2,y:y+(radius-fitRadius)*.98,radius:fitRadius,accessory:fitted,scaleX:reaction.scaleX,scaleY:reaction.scaleY,
        emotion:reaction.active?reaction.emotion:now<happyUntil?'pleased':'focused',
        blink:!reaction.active&&now>=happyUntil&&blinkPhase>4420&&blinkPhase<4530,timestamp:now},now);
      ctx.restore();
      if(fitted!=='emojiFace')window.SlimeTapEmotions.draw(ctx,tapEmotion,{x:w/2,y,radius,now,reducedMotion:reduce.matches});
    }
    const wake=()=>{if(tab==='accessories'&&!destroyed&&!frame&&window.SlimeUIActivity.isActive(root))frame=requestAnimationFrame(draw)};
    document.addEventListener('slime:ui-visibility',wake);
    root.addEventListener('click',handle);root.addEventListener('keydown',handleTabs);
    const galleryScroll=()=>{cardMotion?.stop();updateScrollHint();};
    scroller.addEventListener('scroll',galleryScroll,{passive:true});
    scroller.closest('.wardrobe-accessories').addEventListener('scroll',galleryScroll,{passive:true});
    const observer=new ResizeObserver(entries=>{
      if(entries.some(entry=>entry.target===scene))fitFrame();
      if(restorePrize&&tab==='accessories'&&scroller.clientHeight){
        restorePrize=false;revealSelectedCard();
      }
      updateScrollHint();
    });
    observer.observe(scroller);observer.observe(scene);
    refresh();wake();
    if(tab==='synthesis'&&appliance.dataset.phase==='reveal')fx.idleReward(appliance.dataset.rarity);
    return {refresh,destroy(){
      destroyed=true;flight?.stop();cardMotion?.stop();fx.destroy();fabTimers.forEach(clearTimeout);clearTimeout(readyCue);cancelAnimationFrame(openingFrame);clearTimeout(openingFallback);clearTimeout(collectTimer);document.removeEventListener('slime:ui-visibility',wake);
      window.SlimeTapEmotions.clear(tapEmotion);cancelAnimationFrame(frame);clearTimeout(timeout);
      root.removeEventListener('click',handle);root.removeEventListener('keydown',handleTabs);
      observer.disconnect();scroller.removeEventListener('scroll',galleryScroll);
      scroller.closest('.wardrobe-accessories').removeEventListener('scroll',galleryScroll);
    }};
  }
  window.SlimeWardrobePanel=Object.freeze({mount});
})();

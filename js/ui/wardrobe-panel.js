(() => {
  'use strict';
  function mount({root,title,getSave,commit,onChange,drawAvatar,sound,formatBalance=String}) {
    const model=window.SlimeWardrobe, catalog=model.catalogs.accessories, cost=model.costs.accessories;
    const initial=getSave().wardrobe;
    let tab=initial.pendingAccessory?'synthesis':'accessories',viewId=(initial.lastPrize?.category==='accessories'?initial.lastPrize.id:initial.accessory);
    if(!catalog.some(entry=>entry.id===viewId))viewId=catalog[0].id;
    let previewId=viewId,frame=0,lastFrame=0,busy=false,timeout=0,destroyed=false;
    let happyUntil=0,flight=null;
    const tapEmotion=window.SlimeTapEmotions.create();
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const artUrl=entry=>window.SlimeGameAssets.versionedAsset(entry.image);
    const lock='<img class="wardrobe-lock" src="assets/ui/lock.webp" alt="" draggable="false">';
    const flask='<img src="assets/worlds/shared/ores/currency.webp?v=20261022-v700" alt="" aria-hidden="true">';
    root.innerHTML=`<section class="wardrobe" aria-label="Гардероб слайма">
      <div class="wardrobe-tabs" role="tablist" aria-label="Разделы гардероба">
        <button type="button" role="tab" id="wardrobeSynthesisTab" aria-controls="wardrobeSynthesis" data-tab="synthesis">Синтез</button>
        <button type="button" role="tab" id="wardrobeAccessoriesTab" aria-controls="wardrobeCollection" data-tab="accessories">Аксессуары</button>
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
            ${catalog.map(entry=>`<button type="button" class="wardrobe-card" data-item="${entry.id}">
              <span class="wardrobe-art-well"><img class="wardrobe-item-art" data-art="${entry.id}" src="${artUrl(entry)}" alt="" draggable="false">${lock}<span class="wardrobe-equipped-mark" aria-hidden="true">✓</span></span>
              <span class="wardrobe-card-label">${entry.name}</span><small></small>
            </button>`).join('')}
          </div></div><span class="wardrobe-scroll-hint" aria-hidden="true" hidden>⌄</span>
        </section>
        <section class="wardrobe-detail" aria-labelledby="wardrobeItemName">
          <div class="wardrobe-detail-art"><img class="wardrobe-item-art" id="wardrobeDetailImage" alt="" draggable="false">${lock}</div>
          <div class="wardrobe-item-info">
            <h3 id="wardrobeItemName"></h3><p id="wardrobeItemHint"></p>
            <button type="button" id="wardrobeEquip">${lock}<span></span></button>
          </div>
        </section>
      </section>
      <section id="wardrobeSynthesis" class="wardrobe-synthesis-panel" role="tabpanel" aria-labelledby="wardrobeSynthesisTab" hidden>
        <div class="wardrobe-synthesis">
          <div class="wardrobe-machine-deck">
            <header><span>МАСТЕРСКАЯ</span><span id="wardrobeSynthCount"></span></header>
            <div class="wardrobe-appliance" data-phase="idle">
            <img class="wardrobe-machine" src="assets/ui/wardrobe/accessory-machine.webp" alt="" draggable="false">
            <div class="wardrobe-chamber">
              <img class="wardrobe-chamber-icon" src="assets/ui/wardrobe/accessories/round.webp" alt="" draggable="false">
              <img class="wardrobe-chamber-burst" src="assets/ui/wardrobe/accessory-reveal.webp" alt="" draggable="false">
              <div class="wardrobe-prize" hidden>
                <span>Новый аксессуар!</span>
                <img class="wardrobe-item-art" alt="" draggable="false">
                <strong id="wardrobePrizeName"></strong>
              </div>
            </div>
          </div>
          </div>
          <div class="wardrobe-synth-controls">
            <div class="wardrobe-synth-tip"><h3>Синтез аксессуара</h3><p id="wardrobeSynthHint" aria-live="polite"></p></div>
            <button type="button" class="wardrobe-lab-action" id="wardrobeSynthesize"><span></span><span class="wardrobe-price">${flask}<b>${cost}</b></span></button>
            <button type="button" id="wardrobeClaim" hidden>Получить</button>
          </div>
        </div>
      </section>
    </section>`;
    title.innerHTML=`<span class="lab-title-plaque">Гардероб</span><span class="wardrobe-balance mutation-panel-balance">${flask}<b></b></span>`;
    const $=selector=>root.querySelector(selector),scene=$('.wardrobe-scene'),canvas=$('#wardrobePet canvas'),ctx=canvas.getContext('2d');
    const appliance=$('.wardrobe-appliance'),claim=$('#wardrobeClaim');
    const cards=[...root.querySelectorAll('[data-item]')],tabs=[...root.querySelectorAll('[data-tab]')];
    const scroller=$('.wardrobe-grid-scroll'),hint=$('.wardrobe-scroll-hint');
    function updateScrollHint(){hint.hidden=scroller.scrollTop+scroller.clientHeight>=scroller.scrollHeight-3;}
    const currentItem=()=>catalog.find(entry=>entry.id===viewId);
    function refresh() {
      if(destroyed)return;
      const save=getSave(),state=save.wardrobe,pool=model.remaining(state,'accessories');
      const pending=catalog.find(entry=>entry.id===state.pendingAccessory),prize=!busy&&pending;
      const current=currentItem(),owned=state.accessories.includes(current.id),worn=state.accessory===current.id;
      const balance=title.querySelector('.wardrobe-balance');
      balance.querySelector('b').textContent=formatBalance(save.researchUnits);
      balance.setAttribute('aria-label',`Осколков: ${save.researchUnits}`);
      for(const button of tabs){
        const selected=button.dataset.tab===tab;
        button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
        // Keep the active tab focused during synthesis, but never switch away mid-reveal.
        button.setAttribute('aria-disabled',String(busy));
        $('#'+button.getAttribute('aria-controls')).hidden=!selected;
      }
      const status=$('.wardrobe-preview-status');
      status.classList.toggle('is-locked',!owned);status.classList.toggle('is-equipped',worn);
      status.querySelector('span').textContent=worn?'На слайме':!owned?'Аксессуар закрыт':previewId===viewId?'Примерка':'Не надет';
      $('.wardrobe-preview-note').textContent=state.lastPrize?.category==='accessories'&&state.lastPrize.id===current.id?'НОВЫЙ АКСЕССУАР':'ПРИМЕРОЧНАЯ';
      $('#wardrobeItemName').textContent=current.name;
      $('#wardrobeItemHint').textContent=owned?current.description:'Откроется в синтезе';
      const detail=$('.wardrobe-detail');detail.classList.toggle('is-locked',!owned);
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
        card.setAttribute('aria-label',`${entry.name}, ${label.toLowerCase()}`);
        card.setAttribute('aria-pressed',String(selected));card.querySelector('small').textContent=label;
      }
      const missing=Math.max(0,cost-save.researchUnits),button=$('#wardrobeSynthesize');
      appliance.dataset.phase=busy?'mixing':prize?'reveal':!pool.length?'complete':'idle';
      $('.wardrobe-prize').hidden=!prize;
      if(prize){
        const art=$('.wardrobe-prize img');art.src=artUrl(prize);art.dataset.art=prize.id;
        $('#wardrobePrizeName').textContent=prize.name;
      }
      $('.wardrobe-synth-tip h3').textContent=prize?'Аксессуар готов':'Синтез аксессуара';
      $('#wardrobeSynthHint').textContent=busy?'Собираем детали…':prize?'Забери его в свою коллекцию.':!pool.length?'Все аксессуары открыты':missing?`Не хватает осколков: ${missing}`:'Один новый аксессуар без повторов.';
      claim.hidden=!prize;button.hidden=!!prize;
      // Keep focus on the same button until the reward is ready to claim.
      button.disabled=!busy&&(!pool.length||missing>0);
      button.setAttribute('aria-disabled',String(busy||button.disabled));
      button.querySelector('span').textContent=busy?'Синтез…':pool.length?'Синтезировать':'Коллекция собрана';
      button.setAttribute('aria-label',busy?'Идёт синтез':!pool.length?'Коллекция собрана':`Синтезировать аксессуар за ${cost} осколков`);
      button.querySelector('.wardrobe-price').hidden=!pool.length||busy;
      updateScrollHint();
    }
    function selectTab(next,focus=false) {
      if(busy)return;
      tab=next;refresh();wake();
      if(focus)tabs.find(button=>button.dataset.tab===tab).focus({preventScroll:true});
      if(tab==='accessories'){
        const card=cards.find(button=>button.dataset.item===viewId);
        card?.scrollIntoView({block:'nearest',inline:'nearest'});
      }
      sound('uiTab');
    }
    function handleTabs(event) {
      const current=tabs.indexOf(event.target);if(current<0||busy)return;
      const index={ArrowLeft:1-current,ArrowRight:1-current,Home:0,End:1}[event.key];
      if(index===undefined)return;event.preventDefault();selectTab(tabs[index].dataset.tab,true);
    }
    function synthesize() {
      if(busy)return;
      const result=model.beginAccessorySynthesis(getSave());
      if(!result.ok){refresh();return}
      busy=true;commit();onChange();sound('synth');
      const preload=new Image();preload.src=artUrl(result.item);refresh();
      timeout=setTimeout(()=>{
        if(destroyed)return;
        const retainFocus=document.activeElement===$('#wardrobeSynthesize');
        busy=false;refresh();sound('coin');
        if(retainFocus)claim.focus({preventScroll:true});
      },reduce.matches?160:1200);
    }
    function flyToCollection(source,card) {
      if(reduce.matches||!source?.width||!card)return;
      const target=card.querySelector('.wardrobe-item-art'),end=target.getBoundingClientRect();
      if(!end.width||!end.height)return;
      const copy=target.cloneNode();
      copy.classList.add('wardrobe-transfer');copy.setAttribute('aria-hidden','true');
      Object.assign(copy.style,{left:`${source.left}px`,top:`${source.top}px`,width:`${source.width}px`,height:`${source.height}px`});
      document.body.append(copy);
      const x=end.x+end.width/2-source.x-source.width/2,y=end.y+end.height/2-source.y-source.height/2;
      const scale=Math.min(end.width/source.width,end.height/source.height);
      const animation=copy.animate([
        {transform:'translate(0,0) scale(1)',opacity:1},
        {transform:`translate(${x*.6}px,${y*.55-28}px) scale(${(1+scale)/2})`,offset:.56,opacity:1},
        {transform:`translate(${x}px,${y}px) scale(${scale})`,opacity:0}
      ],{duration:420,easing:'cubic-bezier(.27,.55,.36,1)'});
      card.classList.add('is-arriving');
      const finish=()=>{copy.remove();card.classList.remove('is-arriving');if(flight?.copy===copy)flight=null;};
      flight={copy,stop(){animation.cancel();finish();}};
      animation.finished.then(finish,finish);
    }
    function collect() {
      const source=$('.wardrobe-prize img').getBoundingClientRect();
      const result=model.claimAccessory(getSave());
      if(!result.ok)return;
      viewId=previewId=result.item.id;happyUntil=performance.now()+850;
      commit();onChange();selectTab('accessories',true);sound('coin');
      const card=cards.find(card=>card.dataset.item===viewId);
      card?.focus({preventScroll:true});flight?.stop();flyToCollection(source,card);
    }
    function handle(event) {
      const button=event.target.closest('button');if(!button||button.disabled||busy)return;
      if(button.dataset.tab)selectTab(button.dataset.tab);
      else if(button.dataset.item){viewId=previewId=button.dataset.item;refresh();sound('uiTab')}
      else if(button.id==='wardrobePet'){
        window.SlimeTapEmotions.trigger(tapEmotion,getSave().wardrobe.emotion,performance.now());sound('happy');
      }else if(button.id==='wardrobeSynthesize')synthesize();
      else if(button===claim)collect();
      else if(button.id==='wardrobeEquip'){
        const save=getSave();if(!save.wardrobe.accessories.includes(viewId))return;
        save.wardrobe.accessory=save.wardrobe.accessory===viewId?'none':viewId;
        previewId=save.wardrobe.accessory;
        if(save.wardrobe.lastPrize?.category==='accessories')save.wardrobe.lastPrize=null;
        commit();onChange();refresh();sound('uiPress');
      }
    }
    function draw(now) {
      frame=0;if(destroyed||!root.isConnected||!window.SlimeUIActivity.isActive(root))return;
      if(tab!=='accessories')return;
      frame=requestAnimationFrame(draw);if(document.hidden||now-lastFrame<32)return;lastFrame=now;
      const w=scene.clientWidth,h=scene.clientHeight;if(!w||!h)return;
      const dpr=Math.min(devicePixelRatio||1,2);
      if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
      const cover=Math.max(w/1536,h/1024),foot=1024*.76*cover+(h-1024*cover)/2;
      const radius=Math.min(w*.265,h*.31,(foot-7)/2.15),y=foot-radius*.98;
      canvas.style.setProperty('--wardrobe-foot',`${foot/h*100}%`);
      ctx.save();
      const blinkPhase=now%4700,reaction=window.SlimeTapEmotions.sample(tapEmotion,now);
      // A locked item is still a fitting-room preview. Only Equip writes the save.
      drawAvatar(ctx,{x:w/2,y,radius,accessory:previewId,scaleX:reaction.scaleX,scaleY:reaction.scaleY,
        emotion:reaction.active?reaction.emotion:now<happyUntil?'pleased':'focused',
        blink:!reaction.active&&now>=happyUntil&&blinkPhase>4420&&blinkPhase<4530,timestamp:now},now);
      ctx.restore();
      window.SlimeTapEmotions.draw(ctx,tapEmotion,{x:w/2,y,radius,now,reducedMotion:reduce.matches});
    }
    const wake=()=>{if(tab==='accessories'&&!destroyed&&!frame&&window.SlimeUIActivity.isActive(root))frame=requestAnimationFrame(draw)};
    document.addEventListener('slime:ui-visibility',wake);
    root.addEventListener('click',handle);root.addEventListener('keydown',handleTabs);
    scroller.addEventListener('scroll',updateScrollHint,{passive:true});
    const observer=new ResizeObserver(updateScrollHint);observer.observe(scroller);
    refresh();wake();
    return {refresh,destroy(){
      destroyed=true;flight?.stop();document.removeEventListener('slime:ui-visibility',wake);
      window.SlimeTapEmotions.clear(tapEmotion);cancelAnimationFrame(frame);clearTimeout(timeout);
      root.removeEventListener('click',handle);root.removeEventListener('keydown',handleTabs);
      observer.disconnect();scroller.removeEventListener('scroll',updateScrollHint);
    }};
  }
  window.SlimeWardrobePanel=Object.freeze({mount});
})();

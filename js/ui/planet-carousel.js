/* Circular planet selector and deferred, resumable core-damage presentation. */
(() => {
  'use strict';
  const model=window.SlimePlanetCampaign,reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let root,stage,title,subtitle,number,health,clearedStatus,bar,coreName,phaseLabel,fill,trail,count,notice,state,active=null,frame=0,serial=0;
  const cards=new Map(),visualHp=new Map(),loaded=new Map();
  const unit=t=>Math.max(0,Math.min(1,t));
  const ease=t=>{t=unit(t);return t*t*(3-2*t);};
  const revealDuration=1330;
  const phaseAt=hp=>model.artStage(Math.ceil(hp));
  const phaseRoman={100:'I',50:'II',0:'–'};
  const territoryRoman={100:'I',75:'II',50:'III',25:'IV',0:'–'};
  const territoryCount=hp=>window.SlimeTerritoryArt.count(hp);
  const territoryEnabled=planet=>planet.id!=='source'&&!!window.SlimeTerritoryArt?.enabled(planet);
  const asset=path=>window.SlimeGameAssets?.versionedAsset(path)||path;
  function preload(path){
    if(!path)return Promise.resolve();
    if(!loaded.has(path)){const image=new Image();image.decoding='async';image.src=asset(path);loaded.set(path,image.decode().catch(()=>{}));}
    return loaded.get(path);
  }
  function mount(parent){
    if(root)return;
    root=document.createElement('section');root.id='homePlanetsPanel';root.className='home-planets-panel';root.setAttribute('aria-label','Планеты');
    root.innerHTML='<div class="planet-stage" role="group" aria-label="Выбор планеты"></div><div class="planet-caption"><div class="planet-title-line"><b class="planet-title"></b><small class="planet-number"></small></div><span class="planet-subtitle"></span></div><div class="planet-core"><div class="planet-core-value"><small><span class="planet-core-name">ЯДРО</span><i class="planet-core-phase" aria-hidden="true">I</i></small><b>100%</b></div><div class="planet-core-meter"><div class="planet-hp-track" role="progressbar" aria-label="Здоровье заражённого ядра" aria-valuemin="0" aria-valuemax="100"><i class="planet-hp-trail"></i><i class="planet-hp-fill"></i><i class="planet-hp-contact" aria-hidden="true"></i><i class="planet-hp-pin" aria-hidden="true"></i></div></div></div><div class="planet-cleared-status" role="status" hidden><span class="planet-cleared-check" aria-hidden="true"><svg viewBox="0 0 20 20" focusable="false"><path d="M4.6 10.1 8.3 13.8 15.6 6.3"/></svg></span><b>Планета очищена</b></div><div class="planet-locked-info" hidden></div><span class="planet-damage-notice" role="status" aria-live="polite"></span>';
    parent.append(root);stage=root.querySelector('.planet-stage');title=root.querySelector('.planet-title');subtitle=root.querySelector('.planet-subtitle');number=root.querySelector('.planet-number');health=root.querySelector('.planet-core');clearedStatus=root.querySelector('.planet-cleared-status');fill=root.querySelector('.planet-hp-fill');trail=root.querySelector('.planet-hp-trail');count=root.querySelector('.planet-core-value>b');notice=root.querySelector('.planet-damage-notice');
    bar=root.querySelector('.planet-hp-track');coreName=root.querySelector('.planet-core-name');phaseLabel=root.querySelector('.planet-core-phase');
    bar.querySelector('.planet-hp-pin').dataset.threshold='50';
    for(const threshold of [25,75]){
      const pin=document.createElement('i');pin.className='planet-hp-pin planet-hp-pin-quarter';
      pin.hidden=true;pin.dataset.threshold=threshold;pin.setAttribute('aria-hidden','true');bar.append(pin);
    }
    root.append(number);
    for(const planet of model.planets){
      const button=document.createElement('button');button.type='button';button.className='planet-card';button.dataset.planet=planet.id;
      button.innerHTML='<span class="planet-focus-light" aria-hidden="true"></span><span class="planet-sphere"><img class="planet-image" alt="" draggable="false"><img class="planet-image planet-image-fading" alt="" draggable="false" aria-hidden="true" hidden><span class="planet-phase-bloom" aria-hidden="true"></span><span class="planet-unknown" aria-hidden="true"></span><img class="planet-lock" src="assets/ui/lock.webp" alt="Закрыто"></span>';
      const motes=document.createElement('span');motes.className='planet-cleansing-motes';motes.setAttribute('aria-hidden','true');
      for(let i=0;i<8;i++){const mote=document.createElement('i'),angle=i*Math.PI/4;mote.style.cssText=`left:${50+Math.cos(angle)*32}%;top:${50+Math.sin(angle)*32}%;--mote-x:${Math.cos(angle)*20}px;--mote-y:${Math.sin(angle)*20-8}px;--mote-delay:${i%3*65}ms`;motes.append(mote);}button.append(motes);
      // Pointer input belongs to stable side regions, not to a moving hitbox.
      // Native keyboard/assistive clicks still select this button's planet.
      button.addEventListener('click',event=>{if(event.detail===0&&!active&&!state?.busy&&planet.id!==state.campaign.selected)state.onSelect(planet.id);});
      cards.set(planet.id,button);stage.append(button);
    }
    stage.addEventListener('pointerdown',event=>{
      if(event.button!==0||!event.isPrimary||active||state?.busy)return;
      const bounds=stage.getBoundingClientRect(),x=(event.clientX-bounds.left)/bounds.width;
      const direction=x<.23?-1:x>.77?1:0;
      // Prevent native focus scrolling and respond before pointer-up.
      event.preventDefault();
      const hit=event.target.closest('.planet-card');
      if(hit?.classList.contains('is-selected')){
        const box=hit.getBoundingClientRect();
        if(Math.abs(box.left+box.width/2-bounds.left-bounds.width/2)<.75)return;
      }
      if(direction)step(direction);
      else if(hit&&Math.abs(Number(hit.dataset.slot))===1)state.onSelect(hit.dataset.planet);
    });
    root.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight'].includes(event.key)||active||state?.busy)return;
      event.preventDefault();const id=step(event.key==='ArrowLeft'?-1:1);
      requestAnimationFrame(()=>cards.get(id)?.focus({preventScroll:true}));
    });
    new ResizeObserver(layout).observe(root);
    document.addEventListener('slime:ui-visibility',syncVisibility);document.addEventListener('visibilitychange',syncVisibility);
    if(!document.documentElement.classList.contains('app-ready')){
      const bootObserver=new MutationObserver(()=>{if(document.documentElement.classList.contains('app-ready')){bootObserver.disconnect();wake();}});
      bootObserver.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
    }
  }
  function step(direction){
    const index=model.ids.indexOf(state.campaign.selected),id=model.ids[(index+direction+model.ids.length)%model.ids.length];
    state.onSelect(id);return id;
  }
  function layout(){
    if(!root?.offsetParent)return;
    root.classList.toggle('is-compact',root.clientHeight<220);
    const width=stage.clientWidth,height=stage.clientHeight;if(!width||!height)return;
    stage.style.setProperty('--planet-size',`${Math.min(height*1.12,width*.68)}px`);
    for(const button of cards.values())button.style.setProperty('--planet-shift',`${Number(button.dataset.slot||0)*width*.36}px`);
  }
  function updateMeter(hp,ghost=hp,ghostOpacity=1){
    const shown=Math.max(0,Math.min(100,hp)),integer=Math.ceil(shown);
    const territory=root.classList.contains('has-territories');
    const phase=territory?100-territoryCount(shown)*25:phaseAt(shown);
    const roman=(territory?territoryRoman:phaseRoman)[phase];
    const tone=model.tone(integer);
    if(root.dataset.tone!==tone)root.dataset.tone=tone;
    if(bar.dataset.phase!==String(phase))bar.dataset.phase=String(phase);
    if(phaseLabel.textContent!==roman)phaseLabel.textContent=roman;
    const value=`${integer}%`;
    if(count.textContent!==value)count.textContent=value;
    if(bar.getAttribute('aria-valuenow')!==String(integer))bar.setAttribute('aria-valuenow',String(integer));
    const label=phase?`${value} · фаза ${roman}`:'Ядро очищено';
    if(bar.getAttribute('aria-valuetext')!==label)bar.setAttribute('aria-valuetext',label);
    const lost=Math.max(0,ghost-shown);
    fill.style.width=`${shown}%`;
    trail.style.left=`${shown}%`;
    trail.style.width=`${lost}%`;
    trail.style.opacity=ghostOpacity;
    bar.classList.toggle('has-damage-trail',!reduced.matches&&lost>.04&&ghostOpacity>0);
  }
  function updateHealth(hp,ghost=hp,ghostOpacity=1){
    const planet=model.get(state.campaign.selected),unlocked=model.isUnlocked(state.campaign,planet.id);
    root.dataset.sourceAlive=String(planet.id==='source'&&hp>0);
    coreName.textContent=planet.id==='source'?'ОЧАГ':'ЯДРО';
    clearedStatus.querySelector('b').textContent=planet.id==='source'?'Очаг уничтожен':'Планета очищена';
    const cleared=unlocked&&!!planet.frames&&hp===0&&!active;
    clearedStatus.hidden=!cleared;health.hidden=!unlocked||!planet.frames||cleared;
    const locked=root.querySelector('.planet-locked-info');
    locked.hidden=unlocked&&!!planet.frames;
    const index=model.ids.indexOf(planet.id),previous=model.planets[index-1];
    locked.textContent=!planet.frames?'После четырёх планет':!unlocked?previous?`Очисти ${previous.name.toLocaleLowerCase('ru-RU')}`:'Пока закрыто':'';
    updateMeter(hp,ghost,ghostOpacity);
  }
  function resetFadingImage(button){
    const fading=button.querySelector('.planet-image-fading');
    if(!fading.hidden){fading.hidden=true;fading.removeAttribute('src');}
  }
  function showRestoredPhase(a,planet,button,phase,t){
    a.shownPhase=phase;
    a.restoring=true;
    a.restoreStarted=t;
    visualHp.set(planet.id,phase);
    root.classList.add('is-cleansing');
    button.classList.add('is-restoring');
    const image=button.querySelector('.planet-image');
    const before=image.getAttribute('src'),after=asset(planet.frames[phase]);
    if(before&&before!==after&&!reduced.matches){
      const fading=button.querySelector('.planet-image-fading');
      fading.src=before;fading.hidden=false;
    }
    if(before!==after)image.src=after;
    subtitle.textContent=phase===0?'ПЛАНЕТА ОЧИЩЕНА!':'АНОМАЛИЯ ОТСТУПАЕТ';
  }
  function clearReveal(button){
    button.classList.remove('is-revealing','is-territory-revealing');
    for(const key of ['--planet-reveal-y','--planet-reveal-scale-x','--planet-reveal-scale-y','--planet-reveal-light','--planet-reveal-old']) button.style.removeProperty(key);
  }
  // Old form lifts into the light, then lands as the new form with one
  // smaller rebound. All phases sample the same clock as the shard flight.
  const revealPose=[
    [0,0,1,1],[.39,-18,1.15,1.15],[.50,-16,1.13,1.13],
    [.71,1.7,1.055,.946],[.82,-6,1.014,1.041],[.94,.5,1.01,.993],[1,0,1,1]
  ];
  function drawPhaseReveal(button,q,light=1){
    const upper=Math.min(revealPose.length-1,revealPose.findIndex((point,index)=>index>0&&q<=point[0]));
    const i=Math.max(1,upper),from=revealPose[i-1],to=revealPose[i],f=ease((q-from[0])/(to[0]-from[0]));
    const mix=n=>from[n]+(to[n]-from[n])*f;
    const compact=button.classList.contains('is-territory-revealing')&&root.classList.contains('is-compact');
    const lift=compact?.46:button.classList.contains('is-territory-revealing')?.76:1;
    const spread=compact?.72:1;
    button.style.setProperty('--planet-reveal-y',`${(mix(1)*lift).toFixed(2)}px`);
    button.style.setProperty('--planet-reveal-scale-x',(1+(mix(2)-1)*spread).toFixed(4));
    button.style.setProperty('--planet-reveal-scale-y',(1+(mix(3)-1)*spread).toFixed(4));
    const flash=ease(q/.43)*(1-ease((q-.43)/.33));
    button.style.setProperty('--planet-reveal-light',(flash*light).toFixed(3));
    button.style.setProperty('--planet-reveal-old',(1-ease((q-.43)/.155)).toFixed(3));
  }
  function resetStrike(){
    root.classList.remove('is-returning','is-cleansing','is-struck','is-phase-turn');
    for(const name of ['--planet-strike-edge','--planet-strike-light','--planet-seam-light','--planet-seam-spread'])bar.style.removeProperty(name);
    delete bar.dataset.territoryPulse;
    notice.textContent='';notice.classList.remove('is-visible');
    cards.forEach(button=>{clearReveal(button);resetFadingImage(button);});
  }
  function showTerritory(button,planet,hp,live){
    if(!territoryEnabled(planet))return;
    const cleared=live?.cleared??territoryCount(hp);
    window.SlimeTerritoryArt.show(button,planet,cleared,{progress:live?.progress??null,effects:!reduced.matches});
  }
  function updateScene(){
    const selected=state.campaign.selected,index=model.ids.indexOf(selected);
    root.dataset.selected=selected;root.setAttribute('aria-busy',String(!!active));
    const territories=territoryEnabled(model.get(selected));
    root.classList.toggle('has-territories',territories);
    for(const pin of bar.querySelectorAll('.planet-hp-pin-quarter'))pin.hidden=!territories;
    for(const [id,button] of cards){
      const planet=model.get(id),hp=visualHp.get(id)??state.campaign.cores[id];let slot=(model.ids.indexOf(id)-index+model.ids.length)%model.ids.length;if(slot>2)slot-=model.ids.length;
      const locked=!model.isUnlocked(state.campaign,id),central=slot===0;
      const previousSlot=Number(button.dataset.slot),recycling=Number.isFinite(previousSlot)&&Math.abs(previousSlot-slot)>2;
      if(recycling)button.classList.add('is-recycling');
      button.dataset.slot=slot;button.classList.toggle('is-selected',central);button.classList.toggle('is-locked',locked);button.classList.toggle('is-unknown',!planet.frames);
      button.setAttribute('aria-pressed',String(central));button.setAttribute('aria-disabled',String(!!active||!!state.busy));button.setAttribute('aria-label',`${planet.name}${locked?', закрыто':''}${central?', выбрана':''}`);
      button.tabIndex=Math.abs(slot)<=1?0:-1;button.style.setProperty('--planet-scale',central?'1':Math.abs(slot)===1?'.66':'.35');button.style.setProperty('--planet-alpha',Math.abs(slot)<=1?'1':'0');
      button.style.setProperty('--planet-shift',`${slot*stage.clientWidth*.36}px`);
      // A hidden item wraps behind the carousel, never across the center.
      if(recycling){void button.offsetWidth;button.classList.remove('is-recycling');}
      const image=button.querySelector('.planet-image');
      image.hidden=!planet.frames;
      if(planet.frames&&Math.abs(slot)<=1){
        const source=asset(planet.frames[model.artStage(hp)]);if(image.getAttribute('src')!==source)image.src=source;
        showTerritory(button,planet,hp,active?.event.planetId===id?active.territory:null);
      }
      if(!active||active.event.planetId!==id){button.classList.remove('is-impacting','is-restoring');resetFadingImage(button);}
    }
    const planet=model.get(selected),hp=visualHp.get(selected)??state.campaign.cores[selected];
    title.textContent=planet.name;number.textContent=`${index+1} из ${model.ids.length}`;
    subtitle.textContent=active?.restoreMessage??(active?.restoring?(active.event.to===0?'ПЛАНЕТА ОЧИЩЕНА!':'АНОМАЛИЯ ОТСТУПАЕТ'):!model.isUnlocked(state.campaign,selected)?'ПЛАНЕТА ЗАКРЫТА':hp===0?'':planet.theme);
    updateHealth(active?.displayHp??hp,active?.ghostHp??hp,active?.ghostOpacity);layout();
    // Only the current planet and its visible neighbors need their pictures now.
    for(const offset of [-1,0,1]){const p=model.planets[(index+offset+model.planets.length)%model.planets.length];preload(p.frames?.[model.artStage(visualHp.get(p.id)??state.campaign.cores[p.id])]);}
  }
  function visible(){return root?.isConnected&&!document.hidden&&document.documentElement.classList.contains('app-ready')&&document.body.dataset.screen==='home'&&window.SlimeUIActivity?.isActive(root);}
  function wake(){if(active?.imageReady&&!frame&&visible())frame=requestAnimationFrame(tick);}
  function syncVisibility(){
    if(!visible()){cancelAnimationFrame(frame);frame=0;if(active)active.last=0;return;}
    wake();
  }
  function begin(event){
    const token=++serial;active={event,token,elapsed:0,last:0,imageReady:false,shownPhase:model.artStage(event.from)};
    const planet=model.get(event.planetId),source=planet.frames?.[model.artStage(event.to)];
    if(territoryEnabled(planet)){
      const from=territoryCount(event.from),to=territoryCount(event.to);
      const current=active.territory={from,to,cleared:from,progress:null};
      if(to>from&&!reduced.matches){
        // Warm only the affected planet's moving art; never delay the core hit
        // and reward burst while waiting for the first animated frame.
        window.SlimeTerritoryArt.prepare(planet,true).then(ready=>{
          current.motionReady=!!ready;
        },()=>{current.motionReady=false;});
      }
    }
    resetStrike();
    visualHp.set(event.planetId,event.from);updateScene();state.onBusy?.(true);
    const finishPreparation=()=>{if(active?.token!==token)return;active.imageReady=true;wake();};
    Promise.race([preload(source),new Promise(resolve=>setTimeout(resolve,5000))]).then(finishPreparation);
  }
  function finish(){
    const done=active;if(!done)return;
    const planet=model.get(done.event.planetId),button=cards.get(planet.id);visualHp.set(planet.id,done.event.to);
    button.classList.remove('is-impacting','is-restoring');resetStrike();
    state.onAcknowledge?.(done.event.id);active=null;state.onBusy?.(false);updateScene();
  }
  function drawTerritoryReveal(a,planet,button,t,earliest){
    const u=a.territory,total=u.to-u.from;
    if(total<=0||t<earliest)return Infinity;
    if(u.motionReady==null&&t<earliest+1350)return Infinity;
    const start=u.start??=t;
    const duration=Math.min(revealDuration,Math.round(2460/total)),elapsed=t-start,end=start+duration*total;
    const index=Math.min(total-1,Math.floor(elapsed/duration)),zone=u.from+index,q=unit(elapsed/duration-index);
    if(u.zone!==zone){
      button.classList.remove('is-impacting');
      button.classList.add('is-revealing','is-territory-revealing');
      root.classList.add('is-cleansing');
      a.restoring=true;u.zone=zone;
      const name=window.SlimeTerritoryArt.name(planet,zone);
      a.restoreMessage=name?`${name.toLocaleUpperCase('ru-RU')} · ${zone+1}/4`:`ОЧИСТКА ОЧАГА ${zone+1} ИЗ 4`;
      subtitle.textContent=a.restoreMessage;
      if(index===0)state.onTerritoryCue?.('charge',{zone,total});
    }
    const pulse=ease(q/.17)*(1-ease((q-.17)/.52));
    const threshold=model.milestones[zone];
    if(threshold>0){
      bar.dataset.territoryPulse=String(threshold);
      bar.style.setProperty('--planet-seam-light',pulse.toFixed(3));
      bar.style.setProperty('--planet-seam-spread',String(1+(1-pulse)*.55));
      root.classList.add('is-phase-turn');
    }else{
      delete bar.dataset.territoryPulse;root.classList.remove('is-phase-turn');
    }
    // The painter can still blend the neighboring registered atlas cells
    // when the more detailed live effect could not be prepared.
    u.cleared=zone;u.progress=unit((q-.10)/.79);
    drawPhaseReveal(button,q,.31);
    showTerritory(button,planet,a.event.from,u);
    if(q>=.42&&u.cued!==zone){
      u.cued=zone;state.onTerritoryCue?.('clear',{zone,total});
    }
    if(q===1){
      u.cleared=u.to;u.progress=null;a.revealDone=true;
      showTerritory(button,planet,a.event.to,u);
      clearReveal(button);delete bar.dataset.territoryPulse;root.classList.remove('is-phase-turn');
      a.restoreMessage=a.event.to===0?'ПЛАНЕТА ОЧИЩЕНА!':'АНОМАЛИЯ ОТСТУПАЕТ';subtitle.textContent=a.restoreMessage;
    }
    return end+150;
  }
  function tick(at){
    frame=0;if(!active)return;
    if(!visible()){active.last=0;return;}
    const a=active;a.elapsed+=a.last?Math.min(50,at-a.last):0;a.last=at;
    const reducedScale=reduced.matches?.3:1,e=a.event,planet=model.get(e.planetId),button=cards.get(e.planetId);
    const t=a.elapsed/reducedScale;
    const hitAt=320,traceStart=hitAt+285,traceEnd=hitAt+1800,dropMs=350;
    const u=a.territory;
    const changed=u?u.to>u.from:!!planet.frames&&model.artStage(e.from)!==model.artStage(e.to);
    if(u&&reduced.matches){
      // Respect reduced motion without skipping reward settlement or acknowledgement.
      if(!a.hit){a.hit=true;state.onRewardImpact?.(e,button.querySelector('.planet-sphere'));}
      if(!a.rewardFinished)state.onRewardProgress?.(e,1);
      finish();return;
    }
    if(!a.intro){a.intro=true;root.classList.add('is-returning');}
    if(t>=hitAt&&!a.hit){
      a.hit=true;
      root.classList.add('is-struck');
      button.classList.add('is-impacting');
      notice.textContent=`−${e.damage}%`;
      notice.classList.add('is-visible');
      state.onRewardImpact?.(e,button.querySelector('.planet-sphere'));
    }
    const drop=reduced.matches?Number(a.hit):ease((t-hitAt)/dropMs);
    const trace=ease((t-traceStart)/(traceEnd-traceStart));
    a.displayHp=e.from+(e.to-e.from)*drop;
    a.ghostHp=e.from+(e.to-e.from)*trace;
    a.ghostOpacity=1-.56*trace;
    updateMeter(a.displayHp,a.ghostHp,a.ghostOpacity);
    if(a.hit&&!reduced.matches){
      // Contact is sampled from the same unrounded value as the visible tube.
      bar.style.setProperty('--planet-strike-edge',`${a.displayHp}%`);
      const contact=Math.max(0,Math.min(1,(t-hitAt)/440));
      bar.style.setProperty('--planet-strike-light',String(Math.sin(contact*Math.PI)**.72));
    }
    const phase=phaseAt(a.displayHp);
    if(!u&&changed&&phase!==a.shownPhase&&a.hit&&!a.phaseTriggered){
      a.phaseTriggered=true;
      if(reduced.matches) showRestoredPhase(a,planet,button,phase,t);
      else {
        if(phase===50){a.seamAt=t;root.classList.add('is-phase-turn');}
        a.revealAt=Math.max(t,hitAt+765);
      }
    }
    if(Number.isFinite(a.revealAt)&&t>=a.revealAt&&!a.revealDone){
      if(!button.classList.contains('is-revealing')){
        button.classList.remove('is-impacting');
        button.classList.add('is-revealing');
      }
      const q=unit((t-a.revealAt)/revealDuration);
      drawPhaseReveal(button,q);
      if(q>=.43&&!a.restoring)showRestoredPhase(a,planet,button,phaseAt(e.to),t);
      if(q>=.59)resetFadingImage(button);
      if(q>=1){clearReveal(button);a.revealDone=true;}
    }
    if(Number.isFinite(a.seamAt)){
      const pulse=Math.max(0,Math.min(1,(t-a.seamAt)/250));
      bar.style.setProperty('--planet-seam-light',String((1-pulse)**2));
      bar.style.setProperty('--planet-seam-spread',String(1+pulse*.85));
      if(pulse===1){a.seamAt=undefined;root.classList.remove('is-phase-turn');}
    }
    if(!u&&a.restoring&&!Number.isFinite(a.revealAt)&&t-a.restoreStarted>=200)resetFadingImage(button);
    if(a.hit&&!a.rewardFinished){
      const flightProgress=Math.min(1,(t-hitAt)/(traceEnd-hitAt));
      state.onRewardProgress?.(e,flightProgress);
      a.rewardFinished=flightProgress===1;
    }
    let end=traceEnd+100;
    if(changed){
      if(u){
        if(!a.revealDone)a.territoryEnd=drawTerritoryReveal(a,planet,button,t,hitAt+765);
        end=a.territoryEnd;
      }else end=Number.isFinite(a.revealAt)?a.revealAt+revealDuration+170:a.restoring?a.restoreStarted+400:Infinity;
    }
    if(t>=Math.max(traceEnd+100,end)){finish();return;}wake();
  }
  function render(next){
    state=next;mount(document.getElementById('homeScreen'));
    if(active&&!state.campaign.pending.some(e=>e.id===active.event.id)){
      const cancelled=active.event;
      cancelAnimationFrame(frame);frame=0;active=null;serial++;state.onBusy?.(false);resetStrike();
      state.onRewardProgress?.(cancelled,1);
    }
    for(const planet of model.planets){if(active?.event.planetId===planet.id)continue;const pending=state.campaign.pending.find(e=>e.planetId===planet.id);visualHp.set(planet.id,pending?.from??state.campaign.cores[planet.id]);}
    updateScene();
    const pending=state.campaign.pending[0];if(!active&&pending&&pending.planetId===state.campaign.selected)begin(pending);
    wake();
  }
  window.SlimePlanetCarousel=Object.freeze({mount,render,layout,isBusy:()=>!!active});
})();

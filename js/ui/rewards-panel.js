(() => {
  'use strict';
  const rules=window.SlimeDailyRewards;
  const shardPath='assets/worlds/shared/ores/currency.webp';
  const shardWord=n=>n%100>=11&&n%100<=14?'осколков':n%10===1?'осколок':n%10>=2&&n%10<=4?'осколка':'осколков';
  const amountLabel=n=>`${n} ${shardWord(n)}`;
  const clock=(ms)=>rules.formatWait(ms);
  const tabNames={daily:'Подарки',tasks:'Задания',wheel:'Колесо'};
  const wheelCache=new Map();
  function markup({model,tab,asset}){
    const now=Date.now(),s=rules.status(model,now),missions=rules.missionStatus(model,now);
    const shard=asset(shardPath),gift=asset('assets/ui/gift.webp'),lock=asset('assets/ui/lock.webp'),emblem=asset(window.SlimeInfinity.EMBLEM);
    const claimed=s.dailyAvailable&&model.dailyClaimed===7?0:model.dailyClaimed;
    const nextDay=claimed+1;
    const panels={daily:'Daily',tasks:'Tasks',wheel:'Wheel'};
    const dots={daily:s.dailyAvailable,tasks:missions.ready>0,wheel:s.freeAvailable};
    const tabs=Object.keys(tabNames).map(key=>`<button type="button" id="reward${panels[key]}Tab" role="tab" aria-controls="reward${panels[key]}Pane" aria-selected="${tab===key}" tabindex="${tab===key?0:-1}" data-rewards-tab="${key}">${tabNames[key]}<i aria-hidden="true" data-reward-dot="${key}" ${dots[key]?'':'hidden'}></i></button>`).join('');
    const days=rules.DAILY.map((amount,i)=>{
      const day=i+1,done=day<=claimed,today=day===nextDay&&s.dailyAvailable,upcoming=day===nextDay+Number(s.dailyAvailable),final=day===7;
      const status=done?'Получено':today?'Сегодня':upcoming?'Следующий':'Закрыто';
      const marker=done?'<span class="reward-day-mark reward-check" aria-hidden="true">✓</span>':today||upcoming?`<span class="reward-day-mark">${status}</span>`:`<img class="reward-day-mark reward-day-lock" src="${lock}" alt="">`;
      if(final)return `<li class="reward-day reward-day--final ${done?'is-received':today?'is-today':upcoming?'is-next':'is-locked'}" aria-label="День 7: ${amountLabel(amount)}, Бесконечность; ${status}"><img class="reward-day-emblem" src="${emblem}" alt=""><div><small>День 7</small><strong>Бесконечность</strong></div><b class="reward-day-finale"><img src="${shard}" alt="">+${amount}</b>${marker}</li>`;
      return `<li class="reward-day ${done?'is-received':today?'is-today':upcoming?'is-next':'is-locked'}" aria-label="День ${day}: ${amountLabel(amount)}; ${status}"><small>День ${day}</small><img class="reward-day-shard" src="${shard}" alt=""><b>+${amount}</b>${marker}</li>`;
    }).join('');
    const tasks=missions.tasks.map(task=>`<article class="reward-task ${task.claimed?'is-received':task.ready?'is-ready':''}" data-task="${task.id}"><div class="reward-task-icon"><img src="${asset(task.icon)}" alt=""></div><div class="reward-task-body"><h4>${task.title}</h4><div class="reward-task-track" role="progressbar" aria-label="${task.title}" aria-valuemin="0" aria-valuemax="${task.value}" aria-valuenow="${task.progress}"><i style="--progress:${100*task.progress/task.value}%"></i></div><small>${task.progress} / ${task.value}${task.unit}</small></div><button class="reward-task-claim" type="button" data-mission-claim="${task.id}" aria-label="${task.claimed?'Получено':task.ready?'Забрать':'Награда'}: ${amountLabel(task.amount)}" ${task.ready?'':'disabled'}><span><img src="${shard}" alt="">+${task.amount}</span>${task.claimed?'<small>✓</small>':task.ready?'<small>Забрать</small>':''}</button></article>`).join('');
    const wheelLabels=rules.WHEEL.map((amount,i)=>{
      const a=i*Math.PI/4;
      return `<span class="gift-wheel-label" style="left:${50+Math.sin(a)*34}%;top:${50-Math.cos(a)*34}%"><img src="${shard}" alt=""><b>+${amount}</b></span>`;
    }).join('');
    const pips=Array.from({length:8},(_,i)=>`<i style="--rotation:${22.5+i*45}deg"></i>`).join('');
    const heroInfinity=nextDay===7&&s.dailyAvailable;
    return `<section class="rewards-hub" aria-label="Награды">
      <div class="rewards-tabs" role="tablist" aria-label="Награды">${tabs}</div>
      <div class="rewards-pane" id="rewardDailyPane" role="tabpanel" aria-labelledby="rewardDailyTab" ${tab==='daily'?'':'hidden'}>
        <section class="daily-feature ${s.dailyAvailable?'':'is-received'}">
          <div class="daily-feature-art">${heroInfinity?`<img class="reward-infinity-fallback" src="${emblem}" alt=""><canvas id="rewardInfinityAvatar" width="192" height="192" aria-hidden="true"></canvas>`:`<img src="${gift}" alt="">`}<i class="reward-spark reward-spark--a"></i><i class="reward-spark reward-spark--b"></i><i class="reward-spark reward-spark--c"></i></div>
          <div class="daily-feature-copy"><small id="dailyDayCaption">День ${s.day} из 7</small><h3 id="dailyTitle">${s.dailyAvailable?heroInfinity?'Бесконечность':'Подарок дня':'Подарок получен'}</h3><div class="daily-amount"><img src="${shard}" alt="Осколки"><b id="dailyAmount">+${s.amount}</b></div></div>
        </section>
        <ol class="reward-week" aria-label="Подарки за семь дней">${days}</ol>
        <div class="reward-daily-controls">
          <button id="dailyClaimBtn" class="reward-action" type="button" ${s.dailyAvailable?'':'disabled'}>${s.dailyAvailable?heroInfinity&&!model.infinityUnlocked?'Забрать слайма и осколки':'Забрать подарок':'Получено'}</button>
          <p id="dailyTimer" class="reward-timer" ${s.dailyAvailable?'hidden':''}></p>
          ${model.infinityUnlocked?`<button id="rewardInfinityBtn" class="reward-infinity-select" type="button" aria-pressed="${model.infinityEquipped}"><img src="${emblem}" alt=""><span>${model.infinityEquipped?'Бесконечность выбрана':'Выбрать Бесконечность'}</span></button>`:''}
        </div>
      </div>
      <div class="rewards-pane" id="rewardTasksPane" role="tabpanel" aria-labelledby="rewardTasksTab" ${tab==='tasks'?'':'hidden'}>
        <div class="reward-task-heading"><div><h3>Задания на сегодня</h3><p id="rewardTaskTimer">Новые через ${clock(missions.wait)}</p></div><img src="${asset('assets/ui/player-level-star.webp')}" alt=""></div>
        <div class="reward-task-list">${tasks}</div>
      </div>
      <div class="rewards-pane" id="rewardWheelPane" role="tabpanel" aria-labelledby="rewardWheelTab" ${tab==='wheel'?'':'hidden'}>
        <div class="gift-wheel-stage"><div class="gift-wheel-plinth" aria-hidden="true"></div><div class="gift-wheel-frame"><div id="rewardWheelDisc" role="img" aria-label="Колесо: ${rules.WHEEL.join(', ')} осколков, шансы равные"><canvas width="640" height="640" aria-hidden="true"></canvas><div class="gift-wheel-labels" aria-hidden="true">${wheelLabels}</div></div><div class="gift-wheel-target" aria-hidden="true"></div><div class="gift-wheel-hub"><img src="${gift}" alt=""></div><div class="gift-wheel-pips" aria-hidden="true">${pips}</div></div><span class="gift-wheel-pointer" aria-hidden="true"></span><div class="gift-wheel-sparks" aria-hidden="true">${Array.from({length:8},()=>'<i class="reward-spark"></i>').join('')}</div></div>
        <div id="wheelPrize" class="wheel-prize" role="status" aria-live="polite"><img src="${shard}" alt=""><div><strong id="wheelPrizeTitle">До 75 осколков</strong><small id="wheelPrizeCopy" hidden></small></div></div>
        <button id="wheelSpinBtn" class="reward-action" type="button"></button>
        <div class="wheel-info"><p id="wheelTimer" class="reward-timer"></p><details class="reward-odds"><summary>Шансы</summary><p>${rules.WHEEL.join(' · ')}<br>По 12,5% на каждый сектор.</p></details></div>
      </div>
      <div class="reward-flights" aria-hidden="true"></div>
    </section>`;
  }
  function roundedSegment(context,c,r,a,b){
    context.beginPath();context.arc(c,c,r,a,b);context.arc(c,c,r*.20,b,a,true);context.closePath();
  }
  function drawWheel(disc){
    const canvas=disc?.querySelector('canvas');if(!canvas)return;
    const key=canvas.width;
    if(wheelCache.has(key)){canvas.getContext('2d').drawImage(wheelCache.get(key),0,0);return}
    const size=canvas.width,ctx=canvas.getContext('2d'),c=size/2,r=c-1;
    const colors=[['#bafaed','#45c4ce'],['#cdf5ab','#70bb5e'],['#91e7ff','#45a7e4'],['#ecd6ff','#a88be5'],['#ffc0d8','#e878a3'],['#9bf1e8','#42beae'],['#ffcc9e','#ee985a'],['#fff1a7','#e7b945']];
    for(let i=0;i<8;i++){
      const mid=-Math.PI/2+i*Math.PI/4,a=mid-Math.PI/8,b=mid+Math.PI/8;
      roundedSegment(ctx,c,r,a+.007,b-.007);
      const gradient=ctx.createRadialGradient(c,c,r*.11,c,c,r);
      gradient.addColorStop(0,colors[i][1]);gradient.addColorStop(.68,colors[i][0]);gradient.addColorStop(1,colors[i][1]);ctx.fillStyle=gradient;ctx.fill();
      ctx.strokeStyle='#21748f';ctx.lineWidth=5;ctx.stroke();
      roundedSegment(ctx,c,r-11,a+.023,b-.023);ctx.strokeStyle='#fffbec8e';ctx.lineWidth=4;ctx.stroke();
      ctx.save();ctx.translate(c,c);ctx.rotate(mid);ctx.fillStyle='#fffcde96';ctx.beginPath();ctx.ellipse(r*.89,0,8,6,0,0,Math.PI*2);ctx.fill();ctx.restore();
    }
    const copy=document.createElement('canvas');copy.width=copy.height=key;copy.getContext('2d').drawImage(canvas,0,0);wheelCache.set(key,copy);
  }
  function paintAngle(disc,angle){
    if(!disc)return;
    disc.style.transform=`rotate(${angle.toFixed(3)}deg)`;
    disc.style.setProperty('--reward-counter',`${-angle.toFixed(3)}deg`);
  }
  function setText(el,copy){if(el.textContent!==copy)el.textContent=copy}
  function update(root,{model,pending,busy,tab,now=Date.now()}){
    if(!root)return;
    const s=rules.status(model,now),missions=rules.missionStatus(model,now),q=selector=>root.querySelector(selector);
    q('[data-reward-dot="daily"]').hidden=!s.dailyAvailable;
    q('[data-reward-dot="tasks"]').hidden=!missions.ready;
    q('[data-reward-dot="wheel"]').hidden=!s.freeAvailable;
    const timer=q('#dailyTimer');timer.hidden=s.dailyAvailable;
    if(!timer.hidden)setText(timer,`Следующий через ${clock(s.dailyWait)}`);
    setText(q('#rewardTaskTimer'),`Новые через ${clock(missions.wait)}`);
    const button=q('#wheelSpinBtn');button.disabled=!!pending||busy||(!s.freeAvailable&&!s.adAvailable);
    button.classList.toggle('is-video',!pending&&!s.freeAvailable&&s.adAvailable);
    setText(button,pending?'Колесо крутится…':busy?'Открываем видео…':s.freeAvailable?'Крутить бесплатно':s.adRemaining===0?'На сегодня всё':s.adWait>0?'Следующий запуск позже':'▶ Крутить за видео');
    const wheelTimer=q('#wheelTimer');wheelTimer.hidden=s.freeAvailable||!!pending;
    if(!wheelTimer.hidden)setText(wheelTimer,s.adRemaining===0?`Бесплатно через ${clock(s.wheelWait)}`:s.adWait>0?`Видео через ${clock(s.adWait)}`:`За видео: ${s.adRemaining} из ${rules.AD_LIMIT}`);
    const prize=model.lastPrize?.kind==='wheel'?model.lastPrize:null;
    q('.gift-wheel-stage').classList.toggle('is-spinning',!!pending);
    q('.gift-wheel-stage').classList.toggle('has-result',!!prize&&!pending);
    if(prize&&!pending){
      const center=rules.mod(model.wheelAngle+45*rules.indexAtAngle(model.wheelAngle)+180)-180;
      q('.gift-wheel-target').style.setProperty('--result-jitter',`${center}deg`);
    }
    q('#wheelPrize').classList.toggle('has-prize',!!prize&&!pending);
    const title=pending?'Колесо крутится…':prize?`+${amountLabel(prize.amount)}`:'До 75 осколков';
    const copy=q('#wheelPrizeCopy');copy.hidden=!prize||!!pending;
    setText(q('#wheelPrizeTitle'),title);setText(copy,copy.hidden?'':'Получено');
    if(!pending)paintAngle(q('#rewardWheelDisc'),model.wheelAngle);
  }
  function animateWheelResult(root){
    const stage=root?.querySelector('.gift-wheel-stage');
    if(!stage?.isConnected)return;
    stage.querySelector('.gift-wheel-hub').animate([{scale:'1'},{scale:'1.14',offset:.27},{scale:'.985',offset:.66},{scale:'1'}],{duration:420,easing:'ease-out'});
    stage.querySelector('.gift-wheel-target').animate([{opacity:0},{opacity:1,offset:.21},{opacity:.64}],{duration:660,easing:'ease-out'});
    stage.querySelectorAll('.gift-wheel-sparks .reward-spark').forEach((spark,i)=>{
      const a=Math.PI*(.11+i*.247),x=Math.cos(a),y=Math.sin(a),distance=i%2?54:69;
      spark.animate([{opacity:0,translate:'0 0',scale:'.35'},{opacity:1,offset:.23},{opacity:0,translate:`${x*distance}px ${y*distance}px`,scale:'.55'}],{duration:500+i*24,delay:i*19,easing:'cubic-bezier(.15,.55,.31,1)'});
    });
  }
  function celebrate(root,source,asset,reduced){
    if(!root)return;
    const target=document.querySelector('#panelTitle .rewards-balance'),layer=root.querySelector('.reward-flights');
    if(!source||!target||!layer)return;
    if(reduced){target.animate([{opacity:.78},{opacity:1}],{duration:180});return}
    if(source.id==='wheelPrize')animateWheelResult(root);
    source.animate([{scale:'.975'},{scale:'1.034',offset:.42},{scale:'1'}],{duration:430,easing:'cubic-bezier(.2,.8,.25,1)'});
    const a=source.querySelector('.daily-amount img,.reward-task-claim img, #wheelPrize > img')?.getBoundingClientRect()||source.getBoundingClientRect(),b=target.getBoundingClientRect();
    const dx=b.left+b.width*.5-a.left-a.width*.5,dy=b.top+b.height*.5-a.top-a.height*.5;
    for(let i=0;i<5;i++){
      const img=document.createElement('img');img.src=asset(shardPath);img.style.left=`${a.left+a.width*.5}px`;img.style.top=`${a.top+a.height*.5}px`;layer.append(img);
      const animation=img.animate([{transform:'translate(-50%,-50%) scale(.6)',opacity:0},{transform:`translate(calc(-50% + ${(i-2)*14}px),calc(-50% - ${25+i%2*10}px)) rotate(${(i-2)*16}deg) scale(1)`,opacity:1,offset:.24},{transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.27)`,opacity:0}],{duration:650,delay:125+i*47,easing:'cubic-bezier(.17,.57,.3,1)'});
      animation.finished.then(()=>img.remove(),()=>img.remove());
    }
    target.animate([{scale:'1'},{scale:'1.09',offset:.35},{scale:'1'}],{duration:270,delay:690,easing:'ease-out'});
  }
  window.SlimeRewardsPanel=Object.freeze({markup,drawWheel,paintAngle,update,celebrate});
})();

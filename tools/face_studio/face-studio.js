/* Isolated experiment. No save access and no game/session initialization. */
(() => {
  'use strict';
  const by=id=>document.getElementById(id);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const R=window.SlimeAvatarRenderer, A=window.SlimeAccessories, reactive=window.SlimeReactiveAccessories;
  const forms={
    classic:['Обычный',{}],fireUltra:['Феникс',{fireEyes:true}],frostUltra:['Мороз',{frostEyes:true}],
    electricUltra:['Электро',{electricEyes:true}],technoUltra:['Техно',{nanoEyeOpenness:0}],
    psionicsUltra:['Псионика',{psionicsEyes:true}],sporesUltra:['Споры',{sporesEyes:true}],
    anomalyAbsolute:['Аномалия',{faceColor:'#25112e'}],infinity:['Бесконечность',{}],
    cosmosUltra:['Космос',{cosmosEyes:true}],phantomUltra:['Фантом',{phantomEyes:true}],glitchUltra:['Глитч',{glitchEyes:true,glitchFaceLevel:3}]
  };
  const faces={animeFace:['Аниме-лицо','Легендарное'],emojiFace:['Эмодзи-лицо','Легендарное'],
    robloxFace:['Модное лицо','Эпическое'],sigmaFace:['Сигма','Эпическое'],none:['Родное лицо','']};
  const wear={none:'Без аксессуара',round:'Круглые очки',catHeadphones:'Кото-наушники',royalCirclet:'Корона',angelHalo:'Нимб',mouseEars:'Круглые ушки',prismGlasses:'Очки «Призма»'};
  const fill=(el,data)=>Object.entries(data).forEach(([id,label])=>el.add(new Option(Array.isArray(label)?label[0]:label,id)));
  fill(by('form'),forms);fill(by('face'),faces);fill(by('wear'),wear);
  const panes=['original','styled'].map(id=>by(id));
  const map={focused:'Спокойствие',surprised:'Удивление',annoyed:'Слайм сердится',scolding:'Слайм ворчит',petting:'Поглаживание',
    anticipating:'Ждёт кусочек',chewing:'Жуёт',savoring:'Смакует',blink:'Моргание',impact:'Удар о блок',power:'Применяет силу',hurt:'Получает урон',joy:'Радость'};
  let form='classic',face='animeFace',accessory='none',ready=false,reload=0,scene=[],started=0,look=[0,0],target=[0,0];
  const play=window.HomeSlimePlay.create();
  const timeline=Object.freeze({
    demo:[[0,'focused'],[480,'blink'],[1050,'anticipating'],[1460,'chewing'],[2800,'savoring'],[3600,'petting'],
      [4750,'surprised'],[5350,'annoyed'],[6150,'scolding'],[7300,'impact'],[7850,'hurt'],[8450,'power'],[9350,'joy'],[10300,'focused']],
    chewing:[[0,'anticipating'],[340,'chewing'],[1540,'savoring'],[2250,'focused']],
    blink:[[0,'blink'],[185,'focused']],petting:[[0,'petting'],[1350,'focused']],hurt:[[0,'hurt'],[730,'focused']],
    annoyed:[[0,'annoyed'],[960,'focused']],scolding:[[0,'scolding'],[1150,'focused']],
    joy:[[0,'joy'],[950,'focused']],power:[[0,'power'],[890,'focused']],impact:[[0,'impact'],[505,'focused']]
  });
  async function update(){
    const token=++reload;
    form=by('form').value;face=by('face').value;accessory=by('wear').value;
    by('look').textContent=faces[face][0];by('tier').textContent=faces[face][1];by('tier').hidden=face==='none';
    await Promise.all([R.preloadAppearance({bodyVariant:form==='classic'?'':form,...forms[form][1]}),
      R.whenReady(face),A.whenReady(accessory)]);
    if(token===reload)ready=true;
  }
  for(const name of ['form','face','wear'])by(name).addEventListener('change',()=>{update().catch(error=>{by('reaction').textContent=error.message;});});
  function run(action){
    if(action==='poke'){scene=[];window.HomeSlimePlay.poke(play,performance.now(),{x:0,y:0});return;}
    window.HomeSlimePlay.calm(play);
    scene=timeline[action]||[];started=performance.now();
  }
  for(const key of document.querySelectorAll('[data-do]'))key.addEventListener('click',()=>run(key.dataset.do));
  for(const canvas of panes){
    let press=null;
    const pos=e=>{const box=canvas.getBoundingClientRect();return [(e.clientX-box.left)/box.width*360-180,(e.clientY-box.top)/box.height*300-157];};
    canvas.addEventListener('pointermove',e=>{
      const [x,y]=pos(e);target=[Math.max(-1,Math.min(1,x/98)),Math.max(-1,Math.min(1,y/85))];
      if(press&&!press.pet&&Math.hypot(x-press.x,y-press.y)>16){press.pet=true;run('petting');}
    });
    canvas.addEventListener('pointerleave',()=>target=[0,0]);
    canvas.addEventListener('pointerdown',e=>{const [x,y]=pos(e);press={x,y,pet:false};canvas.setPointerCapture(e.pointerId);});
    canvas.addEventListener('pointerup',e=>{if(press&&!press.pet){scene=[];const [x,y]=pos(e);window.HomeSlimePlay.poke(play,performance.now(),{x,y});}press=null;});
    canvas.addEventListener('pointercancel',()=>press=null);
  }
  function sample(now){
    const poke=window.HomeSlimePlay.sample(play,now,reduce.matches);
    const elapsed=now-started;
    const step=scene.findLast(([at])=>at<=elapsed)??[0,'focused'];
    const name=poke.active?poke.emotion:step[1];
    const age=poke.active?poke.age:Math.max(0,elapsed-step[0]);
    const f=reduce.matches?0:Math.exp(-age/260);
    const hit=!poke.active&&['impact','hurt'].includes(name)?f*Math.sin(age/36)*.10:0;
    const idle=reduce.matches||form==='classic'?0:Math.sin(now/600)*.014;
    const twist=poke.active?poke.tilt:name==='petting'&&!reduce.matches?Math.sin(age/230)*.060:0;
    const blink=name==='blink'||name==='focused'&&(now%4550)>4380&&(now%4550)<4484;
    look=look.map((v,i)=>v+(target[i]-v)*.19);
    return {name,poke,age,blink,twist,gazeX:look[0],gazeY:look[1],
      sx:(poke.scaleX||1)+hit+idle,sy:(poke.scaleY||1)-hit-idle,dx:poke.x||0,dy:poke.y||0};
  }
  function contactLayers(o,id){
    if(id==='none')return {};
    return {
      backLayer:(ctx,p)=>reactive.drawBehind(ctx,id,p),
      frontLayer:(ctx,p)=>reactive.drawBodyFront(ctx,id,{...p,...o})
    };
  }
  function render(now){
    requestAnimationFrame(render);
    if(!ready||document.hidden)return;
    const s=sample(now),x=180,y=160,radius=85;
    if(by('reaction').textContent!==map[s.name])by('reaction').textContent=map[s.name]||map.focused;
    const variant=form==='classic'?'':form;
    const common={radius,timestamp:now,bodyVariant:variant,appearance:'cute-v2',skin:'classic',cuteV2:true,
      emotion:s.name==='blink'?'focused':s.name,emotionTime:s.age,blink:s.blink,gazeX:s.gazeX,gazeY:s.gazeY};
    for(const [i,canvas] of panes.entries()){
      const ctx=canvas.getContext('2d');ctx.clearRect(0,0,360,300);
      ctx.fillStyle='#061d42a0';ctx.beginPath();ctx.ellipse(x,y+radius+2,radius*1.04,10,0,0,Math.PI*2);ctx.fill();
      const cosmetic=i?face:'none';
      ctx.save();ctx.translate(x+s.dx,y+s.dy);ctx.rotate(s.twist);ctx.scale(s.sx,s.sy);
      R.drawSlimeAvatar(ctx,{...common,...forms[form][1],...contactLayers(common,accessory),
        x:0,y:0,accessory:cosmetic});
      // Separate top layer in the bench: glasses may sit above a cosmetic.
      A.draw(ctx,accessory,common);
      if(accessory==='prismGlasses')reactive.drawFace(ctx,accessory,common,null,A.info(accessory));
      if(by('guide').checked){
        ctx.strokeStyle='#e3faff90';ctx.lineWidth=1;ctx.setLineDash([4,4]);
        const placement=window.SlimeFaceRig.owned(cosmetic)?window.SlimeFaceRig.anchor(common,cosmetic):{eyesY:radius*.008,mouthY:radius*.365};
        for(const py of [placement.eyesY,placement.mouthY]){ctx.beginPath();ctx.moveTo(-radius*.86,py);ctx.lineTo(radius*.86,py);ctx.stroke();}
        ctx.beginPath();ctx.moveTo(0,-radius*.68);ctx.lineTo(0,radius*.65);ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
      if(s.poke.active)window.HomeSlimePlay.draw(ctx,play,s.poke,{x,y,radius,now,reduced:reduce.matches});
    }
  }
  update().then(()=>{document.documentElement.dataset.ready='true';requestAnimationFrame(render);}).catch(error=>{by('reaction').textContent=error.message;});
})();

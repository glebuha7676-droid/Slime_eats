/* One contact clock for the original pointing glove, body recoil and squeak. */
(() => {
  'use strict';
  const unit=n=>Math.max(0,Math.min(1,n));
  const ease=n=>{const t=unit(n);return t*t*(3-2*t);};
  const CONTACT=74, END=254;
  const idle={active:false,emotion:'focused',scaleX:1,scaleY:1,x:0,y:0,tilt:0,speech:0,age:0};
  const sectors=[-2.70,-.44,2.56,.58,3.05,.09];
  const lines=[
    ['Ой!','Ип!','Плюп?','Ой, ты тут!','Пип!','Я не ожидал!'],
    ['Щекотно!','Ой, бочок!','Я же щекотный!','Тише-тише!','Я сейчас лопну!','Ну чуточку хватит!'],
    ['Пальчик, отдыхай!','Я не кнопочка!','Лучше погладь!','Ой, ну всё!','Я тебе тоже ткну!','У меня бока щекотные!','Пощади пузико!','Сдаюсь! Только не в бок!']
  ];
  function create(){
    return {hits:[],streak:0,last:-Infinity,mood:'focused',moodAt:0,until:0,lastScold:-Infinity,lastSector:-1,
      choices:[-1,-1,-1],caption:'',captionAt:0,captionFor:0,captionTier:0};
  }
  function calm(s){
    const choices=s.choices;
    Object.assign(s,create(),{choices});
  }
  function say(s,tier,now){
    const group=lines[tier];
    s.choices[tier]=(s.choices[tier]+1)%group.length;
    s.caption=group[s.choices[tier]];
    s.captionAt=now;s.captionFor=[630,970,1460][tier];s.captionTier=tier;
  }
  function poke(s,now,point){
    let sector;
    if(Math.hypot(point.x,point.y)>15){
      const theta=Math.atan2(point.y,point.x);
      sector=sectors.reduce((best,a,i)=>Math.cos(theta-a)>Math.cos(theta-sectors[best])?i:best,0);
    }else sector=(s.lastSector+1)%sectors.length;
    if(s.lastSector>=0 && Math.cos(sectors[sector]-sectors[s.lastSector])>.69) sector=(sector+1)%sectors.length;
    s.lastSector=sector;
    const angle=sectors[sector],nx=Math.cos(angle),ny=Math.sin(angle);
    s.hits=s.hits.filter(hit=>now-hit.at<END).slice(-4);
    s.hits.push({at:now,angle,nx,ny,landed:false,mood:'surprised'});
  }
  function land(s,hit,onContact){
    const now=hit.at+CONTACT;
    if(now-s.last>780)s.streak=0;
    s.streak++;
    s.last=now;
    let cue='slimePoke';
    if(s.streak>=8&&now-s.lastScold>1850){
      s.mood='scolding';s.moodAt=now;s.until=now+1510;s.lastScold=now;
      say(s,2,now);cue='slimeScold';
    }else if(s.mood==='scolding'&&now<s.until){
      cue=null;
    }else{
      const mood=s.streak>=4?'annoyed':'surprised';
      if(s.mood!==mood||s.streak===1){
        s.moodAt=now;
        if(mood==='annoyed'){ say(s,1,now);cue='slimeGrump'; }
        else say(s,0,now);
      }
      s.mood=mood;s.until=now+(mood==='annoyed'?1030:455);
    }
    hit.mood=s.mood;hit.landed=true;
    if(cue)onContact?.(cue,now);
  }
  function sample(s,now,reduced,onContact){
    s.hits=s.hits.filter(hit=>now-hit.at<END);
    for(const hit of s.hits) if(!hit.landed&&now-hit.at>=CONTACT)land(s,hit,onContact);
    const speechAge=now-s.captionAt;
    const speech=s.caption&&speechAge<s.captionFor?ease(speechAge/96)*(1-ease((speechAge-s.captionFor+215)/215)):0;
    if(now>=s.until&&!s.hits.length&&!speech)return idle;
    const age=now-s.moodAt;
    const hit=s.hits.findLast(h=>h.landed),t=hit?Math.max(0,now-hit.at-CONTACT):Infinity;
    const press=hit ? .16*Math.exp(-t/34) : 0;
    const release=t>25&&hit?Math.sin((t-25)/27)*Math.exp(-(t-25)/61)*.10:0;
    const strength=reduced?.28:1, jelly=(press-release)*strength;
    const emotion=now<s.until?s.mood:'focused',annoyed=emotion==='annoyed'||emotion==='scolding';
    const puff=annoyed?.028*unit(age/120)*(1-unit((now-s.until+230)/230)):0;
    const shake=annoyed&&!reduced?Math.sin(age*.065)*2.1*Math.exp(-age/190):0;
    const nx=hit?.nx??0,ny=hit?.ny??0,axis=nx*nx-ny*ny;
    return {active:true,emotion,scaleX:1-jelly*axis+puff,scaleY:1+jelly*axis*.90+puff*.35,
      x:-nx*jelly*48+shake,y:-ny*jelly*28,tilt:-(nx*ny)*jelly*.22,
      age,speech,speechAge,line:s.caption,tier:s.captionTier};
  }
  function drawBubble(ctx,pose,{x,y,radius,reduced}){
    if(!pose.speech||!pose.line)return;
    const sy=Math.max(24,y-radius-8), rise=reduced?0:4*ease(pose.speechAge/145),h=29;
    ctx.save();ctx.globalAlpha=pose.speech;ctx.translate(0,-rise);
    ctx.textBaseline='middle';ctx.textAlign='center';ctx.font='900 15px Nunito, sans-serif';
    const w=Math.min(192,Math.max(49,ctx.measureText(pose.line).width+29)), a=x-w/2,b=x+w/2, top=sy-h/2, bottom=sy+h/2;
    const hot=pose.tier===2;
    const fill=ctx.createLinearGradient(0,top,0,bottom);
    fill.addColorStop(0,hot?'#fffef3':'#f9ffff');fill.addColorStop(.52,hot?'#fff3d4':'#e9fbff');fill.addColorStop(1,hot?'#ffdab1':'#c6ebfc');
    ctx.fillStyle=fill;ctx.strokeStyle=hot?'#ab7159':'#367993';ctx.lineWidth=2;ctx.lineJoin='round';
    ctx.shadowColor='#103c5863';ctx.shadowOffsetY=3;ctx.shadowBlur=5;
    ctx.beginPath();ctx.roundRect(a,top,w,h,12);ctx.fill();
    ctx.shadowColor='transparent';
    // Single outline around the capsule and the short rounded tail.
    ctx.beginPath();ctx.moveTo(a+12,top);ctx.lineTo(b-12,top);ctx.quadraticCurveTo(b,top,b,top+12);
    ctx.lineTo(b,bottom-12);ctx.quadraticCurveTo(b,bottom,b-12,bottom);ctx.lineTo(x+10,bottom);
    ctx.quadraticCurveTo(x+4,bottom+7,x-2,bottom+7);ctx.lineTo(x-3,bottom);
    ctx.lineTo(a+12,bottom);ctx.quadraticCurveTo(a,bottom,a,bottom-12);ctx.lineTo(a,top+12);
    ctx.quadraticCurveTo(a,top,a+12,top);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.strokeStyle='#ffffffd0';ctx.lineWidth=1.5;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(a+12,top+3);ctx.lineTo(b-14,top+3);ctx.stroke();
    ctx.fillStyle=hot?'#784451':'#184963';ctx.fillText(pose.line,x,sy+.6,w-13);
    ctx.restore();
  }
  function draw(ctx,s,pose,{x,y,radius,now,reduced}){
    for(const hit of s.hits){
      const dt=now-hit.at;if(dt<0||dt>=END)continue;
      const flight=dt<=CONTACT?1-ease(dt/CONTACT):ease((dt-CONTACT)/153);
      const dx=hit.nx*radius,dy=hit.ny*radius;
      const px=x+dx*(.79+(reduced?.14:.43)*flight);
      const py=y+dy*(.66+(reduced?.13:.40)*flight);
      const appear=ease(dt/25)*(1-ease((dt-155)/(END-155)));
      if(hit.landed){
        const p=unit((dt-CONTACT)/130),tx=x+dx*.79,ty=y+dy*.66;
        if(p<1){
          ctx.save();ctx.translate(tx,ty);ctx.rotate(hit.angle);ctx.globalAlpha=(1-p)**1.55*.89;
          ctx.strokeStyle=hit.mood==='surprised'?'#f4fff5':'#ffdba2';ctx.lineWidth=2.2*(1-p)+.8;
          ctx.beginPath();ctx.ellipse(0,0,(3+p*(reduced?4:11)),(5+p*(reduced?4:17)),0,0,Math.PI*2);ctx.stroke();
          if(!reduced){
            ctx.lineCap='round';
            for(const sign of [-1,1]){
              const d=9+p*17;
              ctx.beginPath();ctx.moveTo(-2,sign*d);ctx.lineTo(-7,sign*(d+6*(1-p)));ctx.stroke();
            }
          }
          ctx.restore();
        }
      }
      window.SlimeTapEmotions.drawPointer(ctx,{x:px,y:py,angle:hit.angle,size:radius*.89,alpha:appear});
    }
    drawBubble(ctx,pose,{x,y,radius,reduced});
  }
  window.HomeSlimePlay=Object.freeze({create,calm,poke,sample,draw});
})();

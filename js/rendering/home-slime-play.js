/* Gesture state for the home slime. The hand uses the original MenuPetpet rig. */
(() => {
  'use strict';
  const unit = n => Math.max(0, Math.min(1, n));
  const idle = {active:false, emotion:'focused', scaleX:1, scaleY:1, x:0, y:0, tilt:0, speech:0, age:0};
  const lines = ['Эй, хватит!', 'Я не кнопка!', 'Ну всё!'];
  function create() {
    return {hits:[], streak:0, last:-Infinity, mood:'focused', moodAt:0, until:0, lastScold:-Infinity, line:-1};
  }
  function calm(s) {
    Object.assign(s,{hits:[],streak:0,last:-Infinity,mood:'focused',moodAt:0,until:0,lastScold:-Infinity,line:-1});
  }
  function poke(s, now, point) {
    if (now-s.last > 780) s.streak=0;
    s.streak++;
    s.last=now;
    let cue='slimePoke';
    if (s.streak>=8 && now-s.lastScold>1850) {
      s.mood='scolding'; s.moodAt=now; s.until=now+1510; s.lastScold=now;
      s.line=(s.line+1)%lines.length;
      cue='slimeScold';
    } else if (s.mood==='scolding' && now<s.until) {
      cue=null;
    } else {
      const mood=s.streak>=4?'annoyed':'surprised';
      if (s.mood!==mood) {
        s.moodAt=now;
        if(mood==='annoyed') cue='slimeGrump';
      }
      s.mood=mood;
      s.until=now+(mood==='annoyed'?1030:455);
    }
    s.hits=s.hits.filter(hit=>now-hit.at<260).slice(-3);
    s.hits.push({at:now, x:point.x, y:point.y, mood:s.mood});
    return cue;
  }
  function sample(s, now, reduced) {
    s.hits=s.hits.filter(hit=>now-hit.at<260);
    if(now>=s.until && !s.hits.length) return idle;
    const age=now-s.moodAt, hit=s.hits.at(-1), impact=hit?now-hit.at:Infinity;
    const t=Math.max(0,impact);
    const press=hit ? Math.sin(Math.min(t/76,1)*Math.PI) * .17 : 0;
    const release=t>58 && hit ? Math.sin((t-58)/35)*Math.exp(-(t-58)/77)*.115 : 0;
    const atten=reduced?.30:1;
    const jelly=(press-release)*atten;
    const annoyed=s.mood==='annoyed' || s.mood==='scolding';
    const puff=annoyed?.028*unit(age/120)*(1-unit((now-s.until+230)/230)):0;
    const shake=annoyed && !reduced ? Math.sin(age*.065)*2.5*Math.exp(-age/190) : 0;
    const speech=s.mood==='scolding'?unit(age/95)*(1-unit((age-1120)/390)):0;
    return {active:true, emotion:s.mood, scaleX:1+jelly+puff, scaleY:1-jelly*.88+puff*.35,
      x:-(hit?.x??0)*jelly*.40+shake,y:jelly*11,tilt:-(hit?.x??0)*jelly*.006,
      age,speech,line:lines[s.line]};
  }
  function draw(ctx, s, pose, {x,y,radius,now,reduced}) {
    for(const hit of s.hits){
      const p=unit((now-hit.at)/220);
      if(p>=1)continue;
      const tx=x+hit.x,ty=y+hit.y;
      ctx.save();ctx.translate(tx,ty);ctx.globalAlpha=(1-p)**1.55*.88;
      ctx.strokeStyle=hit.mood==='surprised'?'#f4fff5':'#ffd39a';ctx.lineWidth=2.2*(1-p)+.8;
      ctx.beginPath();ctx.ellipse(0,0,(4+p*(reduced?4:20)),(3+p*(reduced?3:12)),-.25,0,Math.PI*2);ctx.stroke();
      if(!reduced){
        ctx.lineCap='round';ctx.strokeStyle=hit.mood==='surprised'?'#aefff1':'#fff3c9';
        for(let i=0;i<4;i++){
          const a=i*Math.PI*.5+.35,d=8+p*25;
          ctx.beginPath();ctx.moveTo(Math.cos(a)*d,Math.sin(a)*d*.75);
          ctx.lineTo(Math.cos(a)*(d+7*(1-p)),Math.sin(a)*(d+7*(1-p))*.75);ctx.stroke();
        }
      }
      ctx.restore();
    }
    if(!pose.speech||!pose.line)return;
    const sy=Math.max(22,y-radius-8), left=x-63, width=126;
    ctx.save();ctx.globalAlpha=pose.speech;
    const lift=reduced?0:Math.min(1,pose.age/150)*5;
    ctx.translate(0,-lift);
    ctx.fillStyle='#fff7e2';ctx.strokeStyle='#884552';ctx.lineWidth=2.7;
    ctx.beginPath();ctx.roundRect(left,sy-13,width,29,11);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(x-9,sy+15);ctx.quadraticCurveTo(x-5,sy+23,x+3,sy+24);ctx.lineTo(x+10,sy+15);
    ctx.stroke();ctx.fill();
    ctx.fillStyle='#753443';ctx.textBaseline='middle';ctx.textAlign='center';ctx.font='900 16px Nunito, sans-serif';
    ctx.fillText(pose.line,x,sy+2);
    ctx.restore();
  }
  window.HomeSlimePlay=Object.freeze({create,calm,poke,sample,draw});
})();

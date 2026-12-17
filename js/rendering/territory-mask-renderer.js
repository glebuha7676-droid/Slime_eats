(() => {
'use strict';
const S=512,N=S*S,TAU=Math.PI*2;
const clamp=(t)=>Math.min(1,Math.max(0,t)),mix=(a,b,t)=>a+(b-a)*t;
const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
function surface(){const c=document.createElement('canvas');c.width=c.height=S;return {c,g:c.getContext('2d',{alpha:true,willReadFrequently:true})};}
function imageData(img){const {g}=surface();g.drawImage(img,0,0,S,S);return g.getImageData(0,0,S,S).data;}
function solve(a,b){
  a=a.map((r,i)=>[...r,b[i]]);
  for(let i=0;i<3;i++){
    let p=i;for(let j=i+1;j<3;j++)if(Math.abs(a[j][i])>Math.abs(a[p][i]))p=j;
    [a[i],a[p]]=[a[p],a[i]];
    if(Math.abs(a[i][i])<1e-10)return [0,0,0];
    const v=a[i][i];for(let j=i;j<4;j++)a[i][j]/=v;
    for(let k=0;k<3;k++)if(k!==i){const w=a[k][i];for(let j=i;j<4;j++)a[k][j]-=a[i][j]*w;}
  }return a.map(r=>r[3]);
}
function registered(data,anchors){
 const normal=[[0,0,0],[0,0,0],[0,0,0]],vx=[0,0,0],vy=[0,0,0];
 for(const [sx,sy,tx,ty] of anchors){
  const u=[tx/S,ty/S,1];for(let j=0;j<3;j++){vx[j]+=u[j]*sx;vy[j]+=u[j]*sy;for(let i=0;i<3;i++)normal[j][i]+=u[j]*u[i];}
 }
 const bx=solve(normal,vx),by=solve(normal,vy),predict=(q,x,y)=>q[0]*x/S+q[1]*y/S+q[2];
 const residual=anchors.map(([sx,sy,tx,ty])=>[tx,ty,sx-predict(bx,tx,ty),sy-predict(by,tx,ty)]);
 const b=new Uint8ClampedArray(data.length);
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){
   let fx=predict(bx,x,y),fy=predict(by,x,y),w=0,rx=0,ry=0;
   for(const [tx,ty,dx,dy] of residual){const v=1/Math.pow(800+(x-tx)**2+(y-ty)**2,1.65);w+=v;rx+=v*dx;ry+=v*dy;}
   if(w){fx+=rx/w;fy+=ry/w;}
   const xx=Math.floor(fx),yy=Math.floor(fy);if(xx<0||yy<0||xx>=S-1||yy>=S-1)continue;
   const i=(y*S+x)*4,j=(yy*S+xx)*4;
   const u=fx-xx,v=fy-yy,one=(1-u)*(1-v),two=u*(1-v),three=(1-u)*v,four=u*v;
   const a0=data[j+3]*one,a1=data[j+7]*two,a2=data[j+S*4+3]*three,a3=data[j+S*4+7]*four,alpha=a0+a1+a2+a3;
   if(alpha<.08)continue;b[i+3]=alpha;
   for(let q=0;q<3;q++)b[i+q]=(data[j+q]*a0+data[j+4+q]*a1+data[j+S*4+q]*a2+data[j+S*4+4+q]*a3)/alpha;
 }
 return b;
}
function polygon(zone){
 const {g}=surface(),points=zone.poly;
 g.beginPath();g.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i++)g.lineTo(...points[i]);g.closePath();
 g.filter='blur(3px)';g.fill();
 return g.getImageData(0,0,S,S).data;
}
function mixPixel(t,i,a,b,z){
 if(t<=0){z[i]=a[i];z[i+1]=a[i+1];z[i+2]=a[i+2];z[i+3]=a[i+3];return;}
 if(t>=1){z[i]=b[i];z[i+1]=b[i+1];z[i+2]=b[i+2];z[i+3]=b[i+3];return;}
 const aw=a[i+3]*(1-t),bw=b[i+3]*t,total=aw+bw;
 z[i+3]=total;if(total<.05){z[i]=z[i+1]=z[i+2]=0;return;}
 for(let k=0;k<3;k++)z[i+k]=(a[i+k]*aw+b[i+k]*bw)/total;
}
function front(z,x,y){
 const [cx,cy]=z.anchor, dx=x-cx,dy=y-cy,theta=z.angle||0;
 if(z.mode==='scan')return (dx*Math.cos(theta)+dy*Math.sin(theta))*.9+Math.hypot(dx,dy)*.26;
 if(z.mode==='collapse')return -Math.hypot(dx*.9,dy*1.14)+dy*.20;
 if(z.mode==='drain')return -Math.hypot(dx*.94,dy*1.08)+11*Math.sin(Math.atan2(dy,dx)*2+Math.hypot(dx,dy)*.025);
 return Math.hypot(dx*.92,dy)+dy*.10;
}
function beamFraction(beam,x,y){
 if(!beam)return null;const [a,b]=beam, dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;
 const t=((x-a[0])*dx+(y-a[1])*dy)/l,d=Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);
 return t>-.03&&t<1.10&&d<13? 1-clamp(t):null;
}
function prepare(def,clean,infection,alreadyRegistered=false){
 const hot=imageData(infection),unwarped=imageData(clean),healthy=alreadyRegistered?unwarped:registered(unwarped,def.anchors);
 const weights=def.zones.map(()=>new Float32Array(N)),remain=new Float32Array(N).fill(1);
 const cumulative=def.zones.map(()=>new Float32Array(N)),ranks=[],metas=[];
 const masks=def.zones.map(polygon);
 const rect={minx:S,miny:S,maxx:0,maxy:0};
 for(let i=0;i<N;i++){
  const p=i*4;
  if(hot[p+3]>35||healthy[p+3]>35){
   const x=i%S,y=(i/S)|0;rect.minx=Math.min(rect.minx,x);rect.maxx=Math.max(rect.maxx,x);rect.miny=Math.min(rect.miny,y);rect.maxy=Math.max(rect.maxy,y);
  }
  let sum=0;
  for(let j=0;j<4;j++){
   const w=j===3?remain[i]:remain[i]*(masks[j][p+3]/255);
   weights[j][i]=w;remain[i]-=w;sum+=w;cumulative[j][i]=sum;
  }
 }
 for(let z=0;z<4;z++){
  const spec=def.zones[z],w=weights[z],metric=new Float32Array(N);
  let min=Infinity,max=-Infinity,x0=S,y0=S,x1=0,y1=0;
  for(let i=0;i<N;i++){
   if(w[i]<.009||hot[i*4+3]+healthy[i*4+3]<8)continue;
   const x=i%S,y=(i/S)|0,v=front(spec,x,y)+Math.sin(x*.17+y*.111)*4+Math.sin(y*.21-x*.09)*2.1;
   metric[i]=v;if(w[i]>.15){min=Math.min(min,v);max=Math.max(max,v);}
   x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
  }
  const span=max-min||1;
  for(let i=0;i<N;i++){
   const x=i%S,y=(i/S)|0,bf=beamFraction(spec.beam,x,y);
   metric[i]=bf===null?mix(spec.beam?.23:.15,.88,clamp((metric[i]-min)/span)):mix(.03,.25,bf);
  }
  ranks.push(metric);metas.push({x0,y0,x1,y1});
 }
 const stills=[];
 for(let j=0;j<=4;j++){
  const {c,g}=surface(),d=g.createImageData(S,S);
  if(j===0)d.data.set(hot);else if(j===4)d.data.set(healthy);else{
    for(let i=0;i<N;i++)mixPixel(cumulative[j-1][i],4*i,hot,healthy,d.data);
  }
  g.putImageData(d,0,0);stills.push({c,bytes:d.data});
 }
 const active=surface(),work=active.g.createImageData(S,S);
 const map=!alreadyRegistered?surface():null;
 if(map){
 const mapData=map.g.createImageData(S,S);
 for(let y=1;y<S-1;y++)for(let x=1;x<S-1;x++){
  const i=y*S+x, p=i*4;if(hot[p+3]<40)continue;
  const local=weights.map(w=>w[i]);const owner=local.indexOf(Math.max(...local));
  const edge=[i-1,i+1,i-S,i+S].some(k=>weights[owner][k]<.50);
  const c=edge?[255,235,184]:def.zones[owner].color;
  mapData.data.set([...c,edge?175:26],p);
 }
 map.g.putImageData(mapData,0,0);
 }
 const fx=def.zones.map((zone,j)=>{
   const m=metas[j],w=weights[j],c=[];
   for(let k=0;k<260&&c.length<34;k++){
    const seed= (n)=>{const v=Math.sin(n*127.1+j*11.41)*43758.5453;return v-Math.floor(v);};
    const x=(mix(m.x0,m.x1,seed(k+1)))|0,y=(mix(m.y0,m.y1,seed(k+824)))|0,i=y*S+x;
    if(w[i]<.8||hot[i*4+3]<130)continue;
    c.push({x,y,r:2.5+seed(k+534)*7,at:ranks[j][i],d:(seed(k+722)-.5)*34,l:18+seed(k+656)*34});
   } return c;
 });
 return {hot,healthy,weights,cumulative,ranks,metas,stills,active,work,map:map?.c,def,fx,rect};
}
function glow(g,x,y,r,color,a){
 if(a<=.001||r<=0)return;const gr=g.createRadialGradient(x,y,0,x,y,r);
 const rgb=color.join(',');gr.addColorStop(0,'rgba(255,249,226,'+a+')');
 gr.addColorStop(.24,'rgba('+rgb+','+(a*.87)+')');gr.addColorStop(.59,'rgba('+rgb+','+(a*.32)+')');gr.addColorStop(1,'rgba('+rgb+',0)');
 g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r);
}
function moving(g,obj,z,t){
 const {def,fx}=obj,k=def.zones[z], [x,y]=k.anchor,c=k.color;
 const seed= (n)=>{const v=Math.sin(n*127.1+z*11.41)*43758.5453;return v-Math.floor(v);};
 g.save();g.globalCompositeOperation='screen';
 const charge=ease(.01,.12,t)*(1-ease(.14,.37,t));
 if(k.mode==='drain'||k.mode==='collapse'){
   glow(g,x,y,40-21*t,c,charge*.36);
 } else if(k.mode==='beam'&&k.beam){
   const [a,b]=k.beam,p=ease(.035,.28,t), x2=mix(b[0],a[0],p),y2=mix(b[1],a[1],p);
   glow(g,x2,y2,11,c,(1-p)*.67);
 }
 for(let i=0;i<fx[z].length;i++){
  const d=fx[z][i],step=(t-d.at+.025)*2.8;
  if(step<=0||step>=1)continue;
  const amp=Math.sin(Math.PI*step)**1.25,sign=i%2?1:-1;
  let xx=d.x+d.d*step,yy=d.y-d.l*step;
  if(k.mode==='drain'){const spin=sign*.25*step;const dx=d.x-x,dy=d.y-y;
     xx=x+(dx*Math.cos(spin)-dy*Math.sin(spin))*(1-step*.48);
     yy=y+(dx*Math.sin(spin)+dy*Math.cos(spin))*(1-step*.48);}
  if(k.mode==='collapse'){xx=mix(d.x,x,step*.24);yy=d.y+step*d.l*.62;}
  glow(g,xx,yy,d.r*(1-step*.34),c,amp*.68);
  if(i%4===0)glow(g,xx,yy,d.r*.51,[255,224,156],amp*.72);
 }
 g.restore();
}
function render(g,obj,stage,t=null,map=false,motion=true){
 g.clearRect(0,0,S,S);
 if(t===null||t<=0||stage>=4)g.drawImage(obj.stills[stage].c,0,0);
 else if(t>=1)g.drawImage(obj.stills[stage+1].c,0,0);
 else{
  const {hot,healthy,weights,cumulative,active,work,metas,ranks,def,stills}=obj;
  const m=metas[stage], w=weights[stage],z=def.zones[stage],previous=stage?cumulative[stage-1]:null,bytes=work.data;
  bytes.set(stills[stage].bytes);
  const f=ranks[stage], c=z.color;
  for(let y=m.y0;y<=m.y1;y++)for(let x=m.x0;x<=m.x1;x++){
   const i=y*S+x;if(w[i]<.008)continue;
   const k=i*4, e=ease(f[i]-.099,f[i]+.095,t);
   mixPixel((previous?previous[i]:0)+w[i]*e,k,hot,healthy,bytes);
   if(motion&&bytes[k+3]>18){const light=Math.max(0,1-Math.abs(t-f[i])/.081)**2*w[i]*.37;
    bytes[k]=mix(bytes[k],c[0],light);bytes[k+1]=mix(bytes[k+1],c[1],light);bytes[k+2]=mix(bytes[k+2],c[2],light);}
  }
  active.g.putImageData(work,0,0);g.drawImage(active.c,0,0);
  if(motion)moving(g,obj,stage,t);
 }
 if(map&&obj.map){
  g.drawImage(obj.map,0,0);g.save();g.textAlign='center';g.textBaseline='middle';g.font='900 16px Slime, sans-serif';
  obj.def.zones.forEach((zone,i)=>{const [x,y]=zone.anchor;g.beginPath();g.arc(x,y,13,0,TAU);g.fillStyle=i<stage?'#3c9b68':'#15354f';g.strokeStyle='#ffedbe';g.lineWidth=2;g.fill();g.stroke();g.fillStyle='#fffbec';g.fillText(i+1,x,y+.5);});
  g.restore();
 }
}
window.PlanetClearRender=Object.freeze({prepare,render});
})();

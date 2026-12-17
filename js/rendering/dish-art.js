(() => {
 'use strict';
 const TAU=Math.PI*2, C=x=>Math.max(0,Math.min(1,x)),f=x=>x-Math.floor(x),s=x=>C(x)*C(x)*(3-2*C(x));
 const sin=Math.sin,cos=Math.cos,seed=(a,b)=>f(sin(a*15.1341+b*43.7839)*38923.41341);
 const palettes={
   honey:[[255,250,198],[255,186,69],[255,91,22]], ember:[[255,225,164],[255,133,48],[221,50,18]],
   vapor:[[255,247,213],[255,188,121],[193,86,71]], ice:[[246,255,255],[119,215,255],[54,115,233]],
   mist:[[233,255,255],[133,200,239],[56,102,168]], electric:[[240,255,255],[53,219,255],[35,96,226]],
   candy:[[255,255,217],[255,223,105],[208,113,35]], cobalt:[[224,251,255],[54,154,255],[35,83,205]],
   psi:[[255,227,255],[197,138,242],[108,56,192]], lilac:[[246,242,255],[140,155,255],[70,76,191]],
   mint:[[246,255,212],[179,248,112],[65,153,41]], moss:[[253,254,202],[203,204,108],[86,144,63]],
   red:[[255,236,230],[254,122,134],[213,54,93]], blue:[[231,252,255],[116,188,255],[64,100,227]],
   junction:[[255,236,255],[216,148,255],[155,60,205]], vortex:[[227,253,255],[67,214,252],[59,64,208]],
   voltage:[[255,231,255],[228,102,246],[126,33,213]]
 };
 const stamp=new Map();
 function sprite(key,fog){
   const id=key+(fog?':fog':':glow');if(stamp.has(id))return stamp.get(id);
   const cv=document.createElement('canvas'),n=cv.width=cv.height=128,p=cv.getContext('2d'),
     g=p.createRadialGradient(64,64,0,64,64,64),[a,b,c]=palettes[key];
   const rgba=(v,A)=>'rgba('+v.join(',')+','+A+')';
   for(const [x,v,k] of (fog?[[0,a,.58],[.28,b,.39],[.66,b,.115],[1,c,0]]:[[0,a,1],[.14,a,.96],[.35,b,.71],[.62,c,.20],[1,c,0]]))g.addColorStop(x,rgba(v,k));
   p.fillStyle=g;p.fillRect(0,0,n,n);stamp.set(id,cv);return cv;
 }
 function point(c,key,x,y,size,alpha,ratio=1,angle=0,fog=false){
   if(alpha<.006||size<.1)return;
   c.save();c.translate(x,y);if(angle)c.rotate(angle);
   c.globalAlpha=C(alpha);c.drawImage(sprite(key,fog),-size*0.5,-size*ratio*.5,size,size*ratio);c.restore();
 }
 function star(c,key,x,y,size,alpha,angle=0,cross=.64){
   if(alpha<.015)return;
   point(c,key,x,y,size*2.9,alpha*.67);
   point(c,key,x,y,size*2.15,alpha,.18,angle);
   if(cross>0)point(c,key,x,y,size*2.15*cross,alpha*.87,.17,angle+Math.PI*.5);
 }
 const frac=(t,k,n,rate)=>f(t*rate+(k+.33)/n);
 function bubble(c,key,x,y,r,a,seed0=1){
   if(a<.015)return;
   point(c,key,x,y,r*3.1,a*.35);
   c.save();c.globalAlpha=a;
   c.lineWidth=Math.max(.65,r*.135);c.strokeStyle='rgba('+palettes[key][1].join(',')+',.68)';
   c.beginPath();c.ellipse(x,y,r,r*.94,0,0,TAU);c.stroke();
   point(c,key,x-r*.28,y-r*.46,r*1.12,.66*a,.51,-.47);
   point(c,key,x+r*.50,y+r*.24,r*.78,.40*a,.69,seed0);
   c.restore();
 }
 function flake(c,key,x,y,r,a,k){
   if(a<.015)return;
   point(c,key,x,y,r*3.3,a*.54);
   const angle=k*2.399;
   c.save();c.translate(x,y);c.rotate(angle);
   const g=c.createLinearGradient(-r,0,r,r);g.addColorStop(0,'rgb('+palettes[key][0].join(',')+')');g.addColorStop(1,'rgba('+palettes[key][1].join(',')+',0.25)');
   c.fillStyle=g;c.globalAlpha=a;
   c.beginPath();c.moveTo(-r*.54,0);c.lineTo(r*.07,-r);c.lineTo(r*.54,-r*.09);c.lineTo(-r*.19,r*.67);c.closePath();c.fill();
   c.restore();
 }
 function trail(c,key,path,u,len,mag,a){
   for(let k=9;k>=0;k--){
     const q=k/9,p=path(u-q*len);
     point(c,key,p[0],p[1],mag*(1-q*.59),a*(1-q)**1.6*.62,.89);
   }
 }
 // Dish V7 art. Shared by the actual game surfaces; no stand or demo assets.
 const recipes={telekinesis(c,L,B,t,hot,low){
   const {w,h}=B;
   const orbit=u=>[w*.63*cos(u),h*.27*sin(u)-.1*h+.22*w*cos(u)];
   const a=t*1.84;
   if(L===0){
     point(c,'psi',0,h*.26,w*1.45,.31+hot*.16,.51);
     for(let i=0;i<2;i++){
       const p=a+i*Math.PI; if(sin(p)>-.09)continue;
       trail(c,i?'lilac':'psi',orbit,p,1.16,w*.21,.65+hot*.24);
     }
   }else if(L===1){
     const q=.55+.45*sin(t*1.65);
     point(c,'psi',0,-h*.02,w*.76,.37+hot*.22,.72,.24);
     point(c,'lilac',w*(q-.5)*.38,h*(q-.5)*.44,w*.54,.32,.49,.21);
   }else{
     for(let i=0;i<2;i++){
       const p=a+i*Math.PI;if(sin(p)<-.09)continue;
       trail(c,i?'lilac':'psi',orbit,p,1.17,w*.19,.66+hot*.24);
       const v=orbit(p);bubble(c,i?'lilac':'psi',v[0],v[1],3.1,.82);
     }
     for(let j=0,n=low?3:6;j<n;j++){
       const v=frac(t,j,n,.41),d=j%2?-1:1;
       flake(c,j%2?'psi':'lilac',d*w*(.35+.23*sin(v*3.14)),h*(.38-.89*v),2.6+seed(j,7)*2.2,sin(v*Math.PI)*(.63+hot*.24),j+t*.65);
     }
   }
 }};
 Object.assign(palettes,{
   toast:[[255,249,180],[255,157,48],[248,62,18]],
   iceTip:[[250,255,255],[149,231,255],[91,145,237]],
   sunshine:[[255,255,214],[255,212,64],[249,131,31]],
   sea:[[230,254,255],[73,202,255],[37,116,218]],
   honeyLed:[[255,250,209],[255,190,67],[215,102,32]],
   butter:[[255,252,205],[232,201,101],[174,126,37]],
   leaf:[[244,255,204],[147,233,108],[75,160,52]],
   roseViolet:[[254,230,253],[217,116,243],[100,39,211]],
   cyanViolet:[[234,254,255],[79,221,255],[74,71,219]],
   popBlue:[[243,254,255],[92,155,255],[49,85,224]],
   popRed:[[255,243,235],[251,107,129],[195,36,89]],
   popMix:[[255,243,255],[217,157,255],[150,70,221]]
 });
 const hand=new Map();
 function brush(id,draw){
   if(hand.has(id))return hand.get(id);
   const cv=document.createElement('canvas');cv.width=cv.height=128;
   const pc=cv.getContext('2d');pc.scale(1.28,1.28);draw(pc);hand.set(id,cv);return cv;
 }
 function lay(c,im,x,y,w,h,ang,a){
   if(a<.013||w<=0||h<=0)return;
   c.save();c.translate(x,y);if(ang)c.rotate(ang);
   c.globalAlpha=C(a);c.drawImage(im,-w*.5,-h*.5,w,h);c.restore();
 }
 function linear(c,x,y,xx,yy,stops){
   const g=c.createLinearGradient(x,y,xx,yy);for(const [a,b] of stops)g.addColorStop(a,b);return g;
 }
 function mark(c,fill,path,stroke=null,sw=0){
   c.beginPath();path(c);c.fillStyle=fill;c.fill();
   if(stroke){c.lineWidth=sw;c.strokeStyle=stroke;c.lineJoin='round';c.lineCap='round';c.stroke();}
 }
 function snowBrush(){
   return brush('clear snow',c=>{
     c.translate(50,50);
     function branches(color,width){
       c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';
       for(let i=0;i<6;i++){
         c.save();c.rotate(i*TAU/6);
         c.beginPath();c.moveTo(0,0);c.lineTo(0,-39);c.moveTo(-9,-25);c.lineTo(0,-17);c.lineTo(9,-25);
         c.moveTo(-5,-33);c.lineTo(0,-28);c.lineTo(5,-33);c.stroke();c.restore();
       }
     }
     c.shadowColor='#6ed8ff75';c.shadowBlur=5;branches('#337fc3',8.8);
     c.shadowBlur=0;branches('#9cdefd',6.3);branches('#f8fdff',4.0);
   });
 }
 function sporeBrush(warm){
   return brush('cap '+warm,c=>{
     const p=warm?[[0,'#fff5b4'],[.40,'#edc662'],[1,'#a87320']]:[[0,'#e1ffb1'],[.40,'#8bd85b'],[1,'#307934']];
     mark(c,linear(c,30,22,63,82,p),z=>{
       z.moveTo(19,54);z.bezierCurveTo(19,39,26,31,38,33);z.bezierCurveTo(42,19,67,21,73,37);
       z.bezierCurveTo(84,39,88,54,79,63);z.bezierCurveTo(84,75,63,84,53,76);
       z.bezierCurveTo(42,87,24,75,26,67);z.bezierCurveTo(19,65,17,60,19,54);z.closePath();
     },warm?'#926026bd':'#4c843abb',2.0);
     mark(c,warm?'#ffffc8dd':'#edffd2dd',z=>{z.ellipse(43,38,10,5,-.51,0,TAU);});
     mark(c,warm?'#fff7aa6e':'#d7ff946e',z=>{z.ellipse(65,49,7,3.8,.47,0,TAU);});
   });
 }
 const edgeFade=u=>s(u/.16)*(1-s((u-.73)/.27));
 function track(c,key,x,y,len,th,angle,alpha){
   point(c,key,x,y,len,alpha,th/len,angle);
 }
 recipes.ice=(c,L,B,t,hot,low)=>{
   if(L!==2)return;const {w,h}=B,fl=snowBrush(),n=low?7:12;
   // Constant, gentle downward fall; every flake fades in and out away from the bounds.
   for(let j=0;j<n;j++){
     const u=frac(t,j,n,.32+.06*seed(j,13)),d=j%2?1:-1,k=seed(j,3);
     const lane=j%5===0?.14:.27+.22*k;
     const x=d*w*lane+sin(t*.77+j*.94+u*3.1)*(4+3*k),y=h*(-.59+u*1.17);
     const a=edgeFade(u)*(.75+.23*k+hot*.08),size=10+12*k;
     const m=j%4===0?size*.55:size;
     lay(c,fl,x,y,m,m,j*.52+t*(j%2?-.33:.31),a);
   }
 };
 // Fire is one vertically advected volume, not separately animated art-cutouts.
 // Two cached low-resolution rasters keep the same continuous flow in the back and in front.
 const fireShapes=new WeakMap();
 const grid=new Float32Array(4096);
 for(let i=0;i<grid.length;i++)grid[i]=seed(i,187)*2-1;
 function noise(x,y){
   const ix=Math.floor(x),iy=Math.floor(y),u=x-ix,v=y-iy,ux=u*u*(3-2*u),vy=v*v*(3-2*v);
   const p=(ix&63)+(iy&63)*64,px=((ix+1)&63)+(iy&63)*64;
   const q=(ix&63)+((iy+1)&63)*64,qx=((ix+1)&63)+((iy+1)&63)*64;
   const a=grid[p]+(grid[px]-grid[p])*ux,b=grid[q]+(grid[qx]-grid[q])*ux;
   return a+(b-a)*vy;
 }
 const warmRamp=[[197,33,19],[243,57,15],[255,102,20],[255,151,35],[255,200,60],[255,232,121],[255,249,190]];
 const heatColors=new Uint8Array(256*3);
 for(let i=0;i<256;i++){
   const k=i/255*6,j=Math.min(5,Math.floor(k)),u=k-j;
   for(let ch=0;ch<3;ch++)heatColors[i*3+ch]=warmRamp[j][ch]+(warmRamp[j+1][ch]-warmRamp[j][ch])*u;
 }
 // Read from the same prebuilt author silhouettes as laboratory morphing
 // when file:// disallows reading pixels from a local image canvas.
 function tryAlpha(ctx,w,h){
   if(location.protocol==='file:')return null;
   try{return ctx.getImageData(0,0,w,h).data;}catch{return null;}
 }
 function knownAlpha(B,x,y){
   if(x<0||y<0||x>=1||y>=1)return 0;
   if(!B.shape)return ((x-.5)**2+(y-.5)**2)<.219 ? 255 : 0;
   const n=B.shapeSize,i=Math.floor(y*n)*n+Math.floor(x*n);
   return (B.shape.charCodeAt(i>>3)&(1<<(i&7)))?255:0;
 }
 function fireShape(B,low){
   let variants=fireShapes.get(B.food);
   if(!variants){variants=new Map();fireShapes.set(B.food,variants);}
   if(variants.has(low))return variants.get(low);
   const detail=112,shape=canvasFor(detail,detail),k=shape.getContext('2d',{willReadFrequently:true});
   const {w,h,food,uv}=B;
   k.drawImage(food,...uv,0,0,detail,detail);
   const mask=tryAlpha(k,detail,detail);
   const lower=new Float32Array(detail).fill(-1),left=new Float32Array(detail).fill(detail),right=new Float32Array(detail).fill(-1);
   for(let j=0;j<detail;j++)for(let i=0;i<detail;i++)if((mask?mask[(j*detail+i)*4+3]:knownAlpha(B,(i+.5)/detail,(j+.5)/detail))>106){
     lower[i]=j;left[j]=Math.min(left[j],i);right[j]=Math.max(right[j],i);
   }
   const mean=(arr,at,span,valid,otherwise)=>{
     let sum=0,n=0;
     for(let i=0;i<detail;i++){
       const dis=Math.abs(i-at),x=arr[i];if(dis>span||!valid(x))continue;
       const weight=(1-dis/(span+1))**2;sum+=weight*x;n+=weight;
     }
     return n?sum/n:otherwise;
   };
   const nx=low?86:124,ny=low?93:132,picture=canvasFor(nx,ny),ctx=picture.getContext('2d');
   const wide=w*1.13+43,tall=h*1.18+27,top=-h*.60-12;
   const origin=new Float32Array(nx),bounds=new Float32Array(ny*2);
   for(let i=0;i<nx;i++){
     const x=wide*(i/(nx-1)-.5),ix=(x/w+.5)*detail;
     const at=Math.min(detail-6,Math.max(5,ix)),extent=Math.max(0,Math.abs(ix-detail*.5)-detail*.48)/detail;
     origin[i]=(mean(lower,at,8,a=>a>=0,detail*.73)/detail-.5)*h-(extent**.65)*h*.34;
   }
   for(let j=0;j<ny;j++){
     const y=top+tall*j/(ny-1),row=Math.min(detail-10,Math.max(10,(y/h+.5)*detail));
     const lowerJoin=s((y/h-.19)/.39);
     const l=mean(left,row,10,a=>a<detail,detail*.22)/detail-.5;
     const r=mean(right,row,10,a=>a>=0,detail*.78)/detail-.5;
     bounds[j*2]=(l*(1-lowerJoin)-.38*lowerJoin)*w-17;
     bounds[j*2+1]=(r*(1-lowerJoin)+.38*lowerJoin)*w+17;
   }
   const data={origin,bounds,picture,ctx,buf:ctx.createImageData(nx,ny),wide,tall,top,nx,ny,w,h,last:NaN};
   variants.set(low,data);
   return data;
 }
 function fireVolume(B,t,low,hot){
   const o=fireShape(B,low),{origin,bounds,picture,ctx,buf,wide,tall,top,nx,ny,w,h}=o;
   if(o.last===t&&o.hot===hot)return o;
   o.last=t;o.hot=hot;
   const p=buf.data;
   for(let j=0,k=0;j<ny;j++){
     const y=top+tall*j/(ny-1),yn=y/h,phase=yn*5.7+t*3.43;
     const release=s((.11-yn)/.51),blend=s((.23-yn)/.45);
     for(let i=0;i<nx;i++,k+=4){
       const x=wide*(i/(nx-1)-.5),u=x/w;
       const rise=(origin[i]-y)/h,baseFeather=1-s((-rise-.016)/.101);
       if(baseFeather<.004){p[k+3]=0;continue;}
       const wiggle=noise(u*5.86+16,phase*.63)*.92*release;
       const adv=6.9*u+wiggle+7.13;
       const roll=noise(adv,phase),detail=noise(adv*1.71+8,phase*1.54+20);
       const bright=noise(adv*2.89+9,phase*1.8);
       const push=(roll*.073+detail*.031+wiggle*.035)*w;
       // The lower half hugs the visible art; only up the sides does it
       // bloom outward, break into wisps and lift away from the contour.
       const l=bounds[j*2]*(1-blend)+(-w*.54-18)*blend+push-11*release;
       const r=bounds[j*2+1]*(1-blend)+(w*.54+18)*blend+push+11*release;
       const side=s((Math.min(x-l,r-x)+4)/25);
       const edge=s((.50-Math.abs(x)/wide)/.108);
       const plume=.68+.13*sin(u*8.6+.84)+.27*roll+.093*detail+hot*.061;
       const tip=s((plume-rise)/(.22+release*.15));
       const upper=1-s((-.40-yn)/.20);
       const contour=1-.28*release+.15*roll;
       const a=baseFeather*side*edge*tip*upper*contour;
       if(a<.006){p[k+3]=0;continue;}
       const heat=C(.67-.75*Math.max(0,rise)+roll*.21+detail*.16+bright*.058+hot*.07-.085*Math.abs(u));
       const m=Math.round(heat*255)*3;
       p[k]=heatColors[m];p[k+1]=heatColors[m+1];p[k+2]=heatColors[m+2];p[k+3]=Math.min(255,Math.round(a*255));
     }
   }
   ctx.putImageData(buf,0,0);return o;
 }
 recipes.fire=(c,L,B,t,hot,low)=>{
   const {w,h}=B,shape=fireShape(B,low);
   if(L===0){
     point(c,'ember',0,h*.25,w*1.31,.24+hot*.08,.59);
     point(c,'toast',0,0,w*1.22,.19+hot*.10,.87);
     const {picture,wide,tall,top}=fireVolume(B,t,low,hot);
     c.save();c.globalCompositeOperation='source-over';c.globalAlpha=.93;
     c.drawImage(picture,-wide/2,top,wide,tall);c.restore();
   }else if(L===1){
     point(c,'honey',0,h*.52,w*.86,.115+hot*.06,.24);
     point(c,'toast',-w*.41,h*.08,w*.43,.21,.65);
     point(c,'ember',w*.44,h*.14,w*.46,.23,.69);
   }else{
     const n=low?10:17;
     for(let j=0;j<n;j++){
       const z=seed(j,3),u=f(t*(.32+z*.23)+seed(j,21)),sign=j%2?1:-1,start=seed(j,42)*.44;
       const initial=sign*w*start;
       const index=Math.max(0,Math.min(shape.nx-1,Math.round((initial/shape.wide+.5)*(shape.nx-1))));
       const pull=s(u/.61);
       const x=initial+sign*(w*(.56-start))*pull+(8+z*13)*u*sin(j*2.9+u*5.4);
       const y=shape.origin[index]+9-(h*.68+37+z*41)*u+7*sin(j+u*3.7);
       const a=edgeFade(u)*(.51+.42*z),m=(6+8*z)*(1-.37*u);
       point(c,'toast',x,y,m*2.7,a*.28,.88);
       track(c,j%4?'honey':'ember',x,y,m*(1.21-.25*z),m*.47,-1.31-sign*.29,a*.96);
       if(j%6===0)star(c,'sunshine',x,y,4.0,a*.57,.64,.44);
     }
   }
 };
 // This is the original yellow cartoon bolt from the game's food effect,
 // with rounder tips, lit bevels, staggered scales, and short outward motion.
 function classicBolt(variant){
   return brush('original-gold-bolt-'+variant,c=>{
     const x=variant===1?5:variant===2?-4:0;
     const g=linear(c,0,13,16,92,[[0,'#fffac4'],[.28,'#ffec68'],[.60,'#ffcf22'],[1,'#ff9b23']]);
     mark(c,g,z=>{
       z.moveTo(53+x,12);z.quadraticCurveTo(55,10,61,11);z.lineTo(84,13);
       z.quadraticCurveTo(91,13,86,19);z.lineTo(65+x,43);z.lineTo(82,42);
       z.quadraticCurveTo(87,41,84,48);z.lineTo(31-x,90);
       z.quadraticCurveTo(25,94,27,86);z.lineTo(38+x,59);z.lineTo(20,59);
       z.quadraticCurveTo(13,59,18,53);z.closePath();
     },'#a85216',3.3);
     mark(c,'#fff7b2dc',z=>{z.moveTo(57+x,17);z.lineTo(79,16);z.lineTo(62+x,23);z.lineTo(36,47);z.lineTo(27,51);z.closePath();});
   });
 }
 const flashDirections=[-2.99,-.48,-1.87,.42,-2.51,-1.15];
 recipes.electric=(c,L,B,t,hot,low)=>{
   const {w,h}=B,n=low?5:6;
   if(L===0){
     point(c,'sunshine',0,h*.38,w*1.18,.29+.16*hot,.43);
     point(c,'honey',0,-h*.10,w*1.12,.15+.10*hot,.74);
   }else if(L===1){
     point(c,'sunshine',w*.25*sin(t*2.6),-h*.08,w*.59,.15+.12*hot,.72);
   }else for(let j=0;j<n;j++){
     const time=t*(.38+seed(j,87)*.067)+[0,.34,.68,.17,.51,.84][j],beat=Math.floor(time);
     const z=seed(beat+j*7.7,51),q=f(time);
     const pop=s(q/.093)*(1-s((q-.288)/.125));
     const growth=s(q/.166), bounce=sin(Math.PI*C((q-.07)/.27))*.16,settle=1-s((q-.16)/.23)*.10;
     const reach=s(q/.35);
     const angle=flashDirections[j]+(z-.5)*.37,d=cos(angle),v=sin(angle);
     const edgeX=w*.45+6,edgeY=h*.435+4,travel=18+z*11;
     const x=d*(edgeX+travel*reach)+sin(q*7+j)*4*reach;
     const y=v*(edgeY+travel*.65*reach)-reach*(2+z*6);
     if(pop>.006){
       const size=(26+z*14)*(1+.10*(j%3===0))*(.56+.44*growth+bounce+.10*hot)*settle;
       point(c,'sunshine',x,y,size*1.47,pop*.63,.89);
       c.save();c.globalCompositeOperation='source-over';
       lay(c,classicBolt(j%3),x,y,size*.85,size,angle-2.04+Math.PI+sin(j+q*6)*.16,pop);
       c.restore();
     }
     const age=(q-.26)/.29;
     if(age<=0||age>=1||j%2===0)continue;
     const fade=s(age/.11)*(1-s(age));
     for(let k=0;k<2;k++){
       const theta=angle+(k?-.52:.70),cx=x+cos(theta)*age*(13+5*k),cy=y+sin(theta)*age*18+age*age*10;
       track(c,'honey',cx,cy,8+4*(1-age),2.6,theta,fade*.9);
       if(k===1&&j%3===0)star(c,'sunshine',cx,cy,3.8,fade*.84,.58,.54);
     }
   }
 };
 // Techno A: an amber request flashes, two real Techno drones answer,
 // briefly inspect the food, then lift away. No full-size bar across the dish.
 let probeArt;
 // The scan envelope and the return both settle before the cycle wraps.
 // Keep position AND velocity continuous at the next pass.
 const scannerFocus=u=>s((u-.17)/.23)*(1-s((u-.59)/.30));
 function probeCone(c,x,y,xx,yy,alpha){
   if(alpha<.006)return;
   const length=Math.hypot(xx-x,yy-y);
   c.save();c.translate(x,y);c.rotate(Math.atan2(yy-y,xx-x));
   const g=linear(c,0,0,length,0,[[0,'#d9fbffdd'],[.29,'#98f1ffad'],[.68,'#6be8ff7e'],[1,'#54e7ff11']]);
   c.globalAlpha=alpha*.91;
   mark(c,g,p=>{p.moveTo(0,-2.8);p.quadraticCurveTo(length*.5,-6,length,-12);p.quadraticCurveTo(length+5,0,length,12);p.quadraticCurveTo(length*.52,6,0,2.8);p.closePath();});
   c.restore();
 }
 recipes.nano=(c,L,B,t,hot,low)=>{
   const {w,h}=B;
   if(L===0){
     point(c,'sea',0,h*.36,w*1.39,.38+hot*.11,.50);
     point(c,'honeyLed',0,h*.51,w*.82,.40,.19);
   }
   for(const d of [-1,1]){
     const phase=f(t*.36+(d>0?.43:0)),focus=scannerFocus(phase);
     const x=d*(w*.54+20-13*focus)+7*sin(t*1.42+d),
       y=h*(-.25+.27*focus+.075*d)+sin(t*1.78+d)*7;
     const sx=d*w*.35,sy=h*(-.11+.32*focus)+5*d;
     if(L===0){
       point(c,'sea',x,y,62,.32+focus*.36);
       point(c,'honeyLed',x+d*8,y+8,29,.26+focus*.27);
     }else if(L===1){
       point(c,'sea',sx,sy,45,.28*focus,.83);
       track(c,'honey',sx,sy+3,33,3,-.24*d,.37*focus);
     }else {
       probeCone(c,x-d*6,y+4,sx,sy,focus*(.87+hot*.13));
       point(c,'sea',sx,sy,37,.57*focus);
       track(c,'honeyLed',sx,sy,23,4,.63*d,.52*focus);
       if(probeArt?.complete && probeArt.naturalWidth){
         c.save();c.globalCompositeOperation='source-over';
         lay(c,probeArt,x,y,51-4*focus,32-2*focus,d*(-.12+.31*focus),.91);
         c.restore();
       }
       point(c,'sea',x,y+3,24,.24+.38*focus,.76);
       point(c,'honeyLed',x+d*11,y-3,13,.4+focus*.29,.83);
       const pulse=s((phase-.39)/.12)*(1-s((phase-.62)/.16));
       for(let j=0;j<(low?2:4);j++){
         const k=f(t*.70+j*.245),e=edgeFade(k);
         const px=sx+d*(12+k*(27+j*7)),py=sy+(j-1.6)*8-16*k;
         star(c,j%2?'honeyLed':'sea',px,py,3.8+j*.40,pulse*e,.39,.61);
       }
     }
   }
 };
 recipes.cloning=(c,L,B,t,hot,low)=>{
   const {w,h}=B;
   if(L===0){point(c,'leaf',0,h*.21,w*1.51,.44,.55);point(c,'mint',w*.29,-h*.20,w*.79,.24+hot*.09,.86);}
   else if(L===1){point(c,'mint',-w*.32,h*.12,w*.66,.24,.68);point(c,'leaf',w*.39,-h*.15,w*.59,.31);}
   else{
     for(let j=0,n=low?8:14;j<n;j++){
       const group=Math.floor(j/3),z=seed(j,50),d=group%2===0?-1:1;
       const u=f(t*(.20+seed(group,4)*.26)+seed(group,2)+z*.175),a=edgeFade(u);
       const swirl=sin(u*(4.4+seed(j,15)*3)+group*.88),turn=cos(u*5.8+seed(group,8)*TAU);
       const x=d*(w*(.34+.20*sin(u*2.7))) + (z-.5)*w*.29 + swirl*w*(.04+z*.10);
       const y=h*(.38-u*1.03)+9*turn,sz=(12+z*15)*(1+.11*swirl-.15*u);
       const warm=j===8;
       point(c,warm?'butter':'leaf',x,y,sz*1.85,a*.30);
       c.save();c.globalCompositeOperation='source-over';
       lay(c,sporeBrush(warm),x,y,sz,sz*(.85+.22*turn),swirl*.41,a*(.77+.22*z));
       c.restore();
     }
   }
 };
 function anomalyLobe(c,x,y,width,length,turn,unfold,tone,a){
   c.save();c.translate(x,y);c.rotate(turn);c.scale(width,length);c.globalAlpha=a;
   const bend=.52*unfold,tip=.94+.30*unfold,inner=.15+.11*unfold;
   const paint=tone?[[0,'#e8c1ff00'],[.29,'#dd9bffb4'],[.56,'#ac78f9e9'],[.80,'#6956e2b9'],[1,'#6a36ad00']]:[[0,'#d7ffff00'],[.28,'#a2edffa8'],[.57,'#66ddfbd3'],[.80,'#6280ffb3'],[1,'#5449be00']];
   mark(c,linear(c,0,-1.17,0,.16,paint),z=>{
     z.moveTo(-.04,.05);z.bezierCurveTo(.83,-.09,.90,-.59,bend,-tip);
     z.quadraticCurveTo(bend-.37,-tip+.14,bend-.17,-tip+.31);
     z.bezierCurveTo(.45,-.76,.49,-.37,inner,-.20);
     z.quadraticCurveTo(-.23,-.09,-.04,.05);z.closePath();
   });
   mark(c,linear(c,0,-1.07,0,.04,tone?[[0,'#fff1ff00'],[.35,'#ffd9ffc4'],[.56,'#dec1ffbf'],[1,'#b88ef900']]:[[0,'#f1ffff00'],[.35,'#d2faffc4'],[.56,'#aaf4ffbf'],[1,'#73bcff00']]),z=>{
     z.moveTo(.10,-.01);z.bezierCurveTo(.72,-.16,.85,-.54,bend+.02,-tip+.03);
     z.bezierCurveTo(.70,-.47,.67,-.23,.10,-.01);z.closePath();
   });
   c.restore();
 }
 recipes.anomaly=(c,L,B,t,hot,low)=>{
   const {w,h}=B,p=t*.88,u=.5+.5*sin(p*1.75),curl=s(u),open=.64+.36*curl;
   if(L===0){
     point(c,'roseViolet',w*.22,h*.01,w*1.28,.44,.90);
     point(c,'cyanViolet',-w*.31,-h*.13,w*.91,.42,.80);
     c.save();c.globalCompositeOperation='source-over';
     for(let j=0;j<3;j++){
       const a=p*.58+j*TAU/3,r=w*(.21+.11*open);
       anomalyLobe(c,cos(a)*r,sin(a)*h*.24,w*.45,h*(.28+.13*open)+13,a+1.42+curl*1.12,curl,j%2,.85);
     }
     c.restore();
   }else if(L===1){
     point(c,'cyanViolet',w*.43*cos(p),h*.30*sin(p),w*.70,.31+.19*curl,.83);
     point(c,'roseViolet',-w*.43*cos(p),-h*.36*sin(p),w*.62,.44-.15*curl,.81);
   }else{
     const n=low?4:7;
     for(let j=0;j<n;j++){
       const v=frac(t,j,n,.26+.12*seed(j,31)),a=p+j*2.39+v*(.8+curl*.94);
       const x=cos(a)*w*(.41+.30*v),y=sin(a)*h*(.32+.25*v);
       const k=j%2?'roseViolet':'cyanViolet',alpha=edgeFade(v)*(.58+hot*.18);
       star(c,k,x,y,4.6+3*curl,alpha,a,.45+.26*curl);
     }
   }
 };
 Object.assign(palettes,{
   limitIce:[[250,255,255],[142,218,255],[76,99,237]],
   limitTint:[[243,241,255],[173,172,255],[99,79,224]]
 });
 // The refraction now lives on the actual outline of each dish, not on a
 // pre-drawn ring. Prepare the normals and signed-distance alpha only once.
 recipes.infinity=(c,L,B,t,hot,low)=>{
   const {w,h}=B;
   if(L===0){
     point(c,'limitTint',0,-h*.04,w*1.51,.38+hot*.13,1.10,0,true);
     point(c,'limitIce',0,h*.48,w*1.08,.29+hot*.10,.30);
   } else if(L===1){
     point(c,'limitIce',0,-h*.43,w*.65,.10+.07*hot,.60);
   }
 };
 const shells=new WeakMap();
 function canvasFor(w,h){
   const b=document.createElement('canvas');b.width=w;b.height=h;return b;
 }
 function prepareShell(food,uv,B){
   if(shells.has(food))return shells.get(food);
   const ratio=1.5,pad=21,gap=Math.ceil(pad*ratio),w=Math.ceil(B.w*ratio)+gap*2,h=Math.ceil(B.h*ratio)+gap*2;
   const source=canvasFor(w,h),c=source.getContext('2d',{willReadFrequently:true});
   const n=w*h;
   c.drawImage(food,...uv,gap,gap,B.w*ratio,B.h*ratio);
   const rgba=tryAlpha(c,w,h),solid=new Uint8Array(n);
   for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
     const i=y*w+x;
     solid[i]=(rgba?rgba[i*4+3]:knownAlpha(B,(x+.5-gap)/(B.w*ratio),(y+.5-gap)/(B.h*ratio)))>97?1:0;
   }
   function distance(inside){
     const d=new Float32Array(n);
     for(let i=0;i<n;i++)d[i]=(Boolean(solid[i])===inside)?0:200;
     for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
       const i=y*w+x;
       d[i]=Math.min(d[i],d[i-1]+1,d[i-w]+1,d[i-w-1]+1.4142,d[i-w+1]+1.4142);
     }
     for(let y=h-2;y>=1;y--)for(let x=w-2;x>=1;x--){
       const i=y*w+x;
       d[i]=Math.min(d[i],d[i+1]+1,d[i+w]+1,d[i+w+1]+1.4142,d[i+w-1]+1.4142);
     }
     return d;
   }
   const inside=distance(false),outside=distance(true),rim=new Float32Array(n);
   for(let i=0;i<n;i++){
     if(inside[i]>0)rim[i]=-(inside[i]-.50)/ratio;
     else rim[i]=(outside[i]-.50)/ratio;
   }
   const glass=canvasFor(w,h),edge=canvasFor(w,h),silk=canvasFor(w,h),veil=canvasFor(w,h);
   const mask=(b,level)=>{
     const p=b.getContext('2d'),im=p.createImageData(w,h),d=im.data;
     for(let y=0;y<h;y++)for(let x=0;x<w;x++){
       const i=y*w+x,k=i*4,dist=rim[i];
       if(dist>15||dist< -3)continue;
       // The surface normal brightens the top and the left independently.
       const z=.5+.5*C((rim[i+1]-rim[i-1])*.25-(rim[i+w]-rim[i-w])*.30+.45);
       const pressure=.90+.18*z+.16*sin(x/31-y/44);
       let a;
       if(level===0)a=s((dist+.65)/3.2)*(1-s((dist-3.8*pressure)/3.6))*(.69+.31*z);
       else if(level===1)a=s((dist-2.7*pressure)/2.45)*(1-s((dist-5.45*pressure)/1.65))*(.36+.64*z);
       else if(level===2)a=s((dist+2.55)/1.42)*(1-s((dist-.72)/1.7))*(.44+.56*z);
       else a=s((dist+.1)/3.28)*(1-s((dist-5)/10))*.68;
       d[k]=255;d[k+1]=255;d[k+2]=255;d[k+3]=Math.round(a*255);
     }
     p.putImageData(im,0,0);
   };
   mask(glass,0);mask(edge,1);mask(silk,2);mask(veil,3);
   const paint=canvasFor(w,h),ctx=paint.getContext('2d');
   const points=[];
   for(let j=0;j<90;j++){
     const a=j*TAU/90,dx=cos(a),dy=sin(a);let point=[w*.5,h*.5];
     for(let step=0;step<1;step+=.005){
       const x=Math.round(w*(.5+(.483-step*.475)*dx)),y=Math.round(h*(.5+(.483-step*.475)*dy));
       if(rim[y*w+x]<3.8){point=[x,y];break;}
     }
     points.push(point);
   }
   const out={glass,edge,silk,veil,paint,ctx,w,h,pad:gap/ratio,ratio,points};
   shells.set(food,out);return out;
 }
 function armor(c,room,x,y,B,food,uv,t,hot,low){
   const {glass,edge,silk,veil,paint,ctx:k,w,h,pad,ratio,points}=prepareShell(food,uv,B);
   const lx=x-B.w/2-pad,ly=y-B.h/2-pad;
   const wave=.5+.5*sin(t*2.03),beat=.5+.5*sin(t*2.8+.6);
   function layer(mask,color,alpha){
     k.globalCompositeOperation='source-over';k.clearRect(0,0,w,h);
     k.fillStyle=color;k.fillRect(0,0,w,h);
     k.globalCompositeOperation='destination-in';k.drawImage(mask,0,0);
     c.globalAlpha=alpha;c.drawImage(paint,lx,ly,w/ratio,h/ratio);
   }
   c.save();
   let g=linear(k,w*.18,h*.07,w*.93,h*.97,[[0,'#91d9ff'],[.34,'#578be7'],[.61,'#7572e0'],[1,'#aa8cea']]);
   layer(veil,g,.48+hot*.13);
   // UV shift only within the thin glass layer and its existing apertures.
   k.globalCompositeOperation='source-over';k.clearRect(0,0,w,h);
   if(room)k.drawImage(room,(lx+6*sin(1.7*t))*2,(ly-8+4*wave)*2,w*2/ratio,h*2/ratio,0,0,w,h);
   // The game has its own scene, not the mockup room. The glass reflects an
   // expanded, shifted bit of this very dish; only its thin rim is visible.
   else {
     const f=1.054+.024*wave;
     k.drawImage(food,...uv,(w-B.w*ratio*f)/2+sin(t*1.7)*1.5,(h-B.h*ratio*f)/2-1,B.w*ratio*f,B.h*ratio*f);
   }
   k.globalCompositeOperation='destination-in';k.drawImage(glass,0,0);
   c.globalAlpha=.77;c.drawImage(paint,lx,ly,w/ratio,h/ratio);
   g=linear(k,w*(.10+wave*.23),h*.10,w*.78,h*.94,[[0,'#bbefff'],[.28,'#7ecaff'],[.58,'#6874e8'],[.80,'#8e82e5'],[1,'#d4b8ff']]);
   layer(glass,g,.58+hot*.12);
   g=linear(k,0,h*.14,w,h*.75,[[0,'#aecbff23'],[.27,'#a2d4ffbd'],[.48,'#d8f6ffdf'],[.65,'#aeb2fb91'],[1,'#c5a5ff48']]);
   layer(edge,g,.84+beat*.12);
   g=linear(k,0,h*.04,w*.78,h*.97,[[0,'#e4faffc3'],[.20,'#a1f2ffc2'],[.42,'#e6f4ff31'],[.63,'#7ba1ff14'],[1,'#c8afffb2']]);
   layer(silk,g,.79);
   const i=f(.65+t*.29)*points.length,pi=Math.floor(i),mix=i-pi;
   const hit=points[pi],next=points[(pi+1)%points.length];
   const gx=hit[0]+(next[0]-hit[0])*mix,gy=hit[1]+(next[1]-hit[1])*mix;
   const scan=k.createRadialGradient(gx,gy,0,gx,gy,w*.31);
   scan.addColorStop(0,'#ffffff');scan.addColorStop(.26,'#d9f9fff3');scan.addColorStop(.54,'#bbc7fb86');scan.addColorStop(1,'#a5cafb00');
   c.globalCompositeOperation='lighter';
   layer(veil,scan,.36+hot*.15);
   layer(edge,scan,.91+hot*.08);
   if(!low)layer(silk,scan,.42);
   // Three or four little motes approach the surface, then nearly stop.
   // Their target is sampled from this dish's real contour.
   c.globalAlpha=1;
   for(let j=0,n=low?4:7;j<n;j++){
     const run=t*(.35+.10*seed(j,99))+j/n,age=f(run),turn=seed(Math.floor(run)+j*.34,11);
     const z=Math.floor(turn*points.length),[px,py]=points[z],a=turn*TAU;
     const push=22*(1-s(age/.77))+3;
     const u=lx+px/ratio+cos(a)*push,v=ly+py/ratio+sin(a)*push;
     const alpha=edgeFade(age)*.6;
     if(j%3===0)star(c,j%2?'limitIce':'limitTint',u,v,3+.82*turn,alpha,a,.49);
     else point(c,j%2?'limitIce':'limitTint',u,v,11+5*turn,alpha);
   }
   c.restore();
 }
 window.SlimeDishArt=Object.freeze({recipes,point,armor,setTechnoDrone(image){probeArt=image;}});
})();

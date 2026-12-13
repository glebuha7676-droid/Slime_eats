/* Slime Eats: prototype crack atlas. Transparent 80x80 px overlays, baked once on demand.
   Optional prewarm(kinds) belongs in a loading phase; paint() has no path construction,
   canvas allocation, readback, pixel filters or timers once warm. */
(() => {
 'use strict';
 const N=80;
 const patterns={
  gel:{name:'Натяжение плёнки',edge:'#e5ffbd',ink:'#478a41',flash:'#fbffda',w:1.55,axis:'center',groups:[
   ['M22 30 Q29 24 38 26 T56 24'],
   ['M38 26 Q43 34 36 41 Q30 47 35 56','M22 30 Q15 34 12 41','M56 24 Q65 21 70 27'],
   ['M35 56 Q41 63 48 67','M36 41 Q46 39 51 46 Q58 53 66 50','M51 46 Q53 41 59 39','M12 41 Q7 43 2 41']]},
  stone:{name:'Излом по мягким пластам',edge:'#faf0ff',ink:'#5d4b88',flash:'#fff0ff',w:2.45,axis:'down',groups:[
   ['M34 1 L29 17 Q28 21 38 26 L49 35'],
   ['M49 35 L43 48 Q39 54 48 58 L62 64','M35 23 L22 31 L10 27','M49 35 L62 32 L78 36'],
   ['M62 64 L68 79','M43 48 L31 50 L23 64 L6 68','M62 64 L71 62 L79 66','M23 64 L28 74']]},
  quartz:{name:'Вилки по граням',edge:'#f9c5ff',ink:'#3a184e',flash:'#fff2ff',w:2.35,axis:'center',groups:[
   ['M42 38 L31 22 L25 13 L23 2','M42 38 L51 31 L64 29'],
   ['M42 38 L38 49 L41 60 L38 78','M42 38 L52 47 L59 54 L77 59','M31 22 L11 22 L4 14'],
   ['M42 38 L29 40 L18 51 L2 54','M64 29 L72 18 L78 16','M59 54 L60 70 L68 78','M38 49 L27 61 L20 75']]},
  wafer:{name:'Сухие ступеньки и поры',edge:'#fff4bb',ink:'#9d5225',flash:'#ffffd9',w:1.85,axis:'right',groups:[
   ['M3 29 L12 30 L18 34 L32 33 L37 39 L45 40'],
   ['M45 40 L53 36 L64 38 L77 33','M5 51 L17 53 L24 50 L40 54','M32 33 L31 23 L28 18'],
   ['M40 54 L46 53 L56 57 L65 53 L76 55','M45 40 L42 47 L40 54','M56 57 L53 65 L57 72','M12 30 L13 20','M65 53 L70 45']]},
  chocolate:{name:'Густые швы между дольками',edge:'#f5ac75',ink:'#432518',flash:'#ffc79a',w:2.85,axis:'right',groups:[
   ['M2 42 C21 42 21 37 33 41 L45 48'],
   ['M45 48 Q59 41 78 46','M45 48 Q50 31 43 23 T44 3'],
   ['M45 48 Q37 55 42 65 Q46 74 40 77','M30 40 Q23 28 31 24','M61 44 Q63 55 70 56']]},
  candy:{name:'Спираль сахарного стекла',edge:'#ffefbb',ink:'#a72054',flash:'#fff8e4',w:1.86,axis:'center',groups:[
   ['M38 37 Q44 29 49 37 Q53 44 45 49 Q34 55 28 46'],
   ['M28 46 Q21 32 33 23 Q45 14 60 24 Q71 33 67 49','M45 49 L49 60 L63 72'],
   ['M67 49 L74 54 L79 54','M28 46 L18 48 L9 42 L3 44','M33 23 L25 14 L27 2','M60 24 L67 16 L71 6','M49 60 L42 69 L42 78']]},
  ash:{name:'Сетка рыхлых зёрен',edge:'#fff1df',ink:'#895f60',flash:'#ffeadc',w:1.55,axis:'down',groups:[
   ['M24 7 L29 15 L27 19 L36 27 L34 34','M39 11 L43 16 M47 18 L49 22'],
   ['M34 34 L26 39 L28 45 L21 54','M34 34 L46 39 L50 49 L59 52','M54 26 L56 30 L65 33'],
   ['M21 54 L19 65 L12 74','M59 52 L63 60 L70 58 L76 66','M50 49 L45 56 L47 61 L42 68','M12 30 L15 35 M19 38 L22 44','M6 57 L11 57 M65 18 L68 20']]},
  magma:{name:'Раскалённая сеть жил',edge:'#ffa343',ink:'#702114',flash:'#fff9aa',w:2.85,axis:'right',lit:true,groups:[
   ['M1 43 L16 46 L25 35 L36 41 L46 33'],
   ['M46 33 L55 40 L64 35 L78 38','M25 35 L20 22 L30 13 L26 1','M36 41 L33 52 L41 59'],
   ['M41 59 L39 67 L49 78','M64 35 L60 28 L66 20 L76 18','M55 40 L59 55 L69 59 L71 74','M20 22 L13 20 L7 13']]},
  basalt:{name:'Ступенчатый разлом глыб',edge:'#c2b9e8',ink:'#221c37',flash:'#e5dcff',w:3.35,axis:'down',groups:[
   ['M52 0 L50 18 L41 19 L37 35 L30 37'],
   ['M30 37 L32 51 L22 54 L18 72 L16 80','M63 1 L60 17 L54 19 L52 31'],
   ['M52 31 L53 45 L44 50 L41 65 L34 69 L33 80','M30 37 L16 36 L12 41 L1 42','M53 45 L65 48 L72 45 L80 48']]},
  cloud:{name:'Разрыв светлой дымки',edge:'#fffbed',ink:'#7292ca',flash:'#ffffff',w:1.75,axis:'center',groups:[
   ['M18 34 C23 22 43 22 43 33 C43 38 38 40 34 36'],
   ['M18 34 C14 45 31 49 35 53 C38 57 32 59 28 59','M43 33 C47 24 59 23 64 29 C70 37 59 41 55 37'],
   ['M8 41 Q10 52 21 54','M56 48 Q66 52 74 44','M40 51 C44 59 59 63 63 57 Q66 52 59 52']]},
  sky:{name:'Грани небесных пластинок',edge:'#f5eaff',ink:'#6353a2',flash:'#ffffff',w:2.15,axis:'down',groups:[
   ['M24 1 L33 16 L46 20 L50 38'],
   ['M50 38 L62 43 L78 33','M50 38 L39 49 L22 46 L17 34 L1 35'],
   ['M39 49 L45 63 L36 75 L35 80','M62 43 L65 59 L60 72 L68 80','M22 46 L12 57 L1 57','M46 20 L64 10 L73 12']]},
  gold:{name:'Чистая диагональ и блик металла',edge:'#fff9c1',ink:'#ad6916',flash:'#ffffe4',w:2.25,axis:'right',groups:[
   ['M1 58 L21 50 L31 42 L42 39'],
   ['M42 39 L53 31 L66 27 L78 18','M31 42 L34 29 L29 16 L31 2'],
   ['M53 31 L60 45 L55 59 L69 77','M21 50 L19 64 L7 75','M66 27 L75 35 L78 46','M42 39 L40 49 L45 57']]},
  porous:{name:'Трещины между кавернами',edge:'#e6ceff',ink:'#574177',flash:'#f1e7ff',w:2.05,axis:'center',dashes:[5.5,2],groups:[
   ['M23 6 Q20 16 31 21 L43 30 Q47 35 44 41'],
   ['M44 41 Q35 38 29 47 L13 54','M44 41 Q48 48 55 49 L69 56 L78 54','M31 21 Q37 12 48 11'],
   ['M29 47 Q25 60 32 66 L33 77','M55 49 Q54 37 66 36 L78 25','M13 54 L9 66 L2 68','M69 56 L61 65 Q56 72 62 77']]},
  veined:{name:'Разбег по светлой жиле',edge:'#cfb3ff',ink:'#33214e',flash:'#f2dcff',w:2.55,axis:'right',lit:true,groups:[
   ['M3 46 L14 43 L21 45 L27 38 L40 39'],
   ['M40 39 L50 33 L62 37 L78 29','M27 38 L24 30 L29 20 L19 13'],
   ['M50 33 L53 25 L46 19 L51 3','M40 39 L47 48 L46 55 L57 63 L55 78','M62 37 L67 48 L77 52','M14 43 L16 53 L6 65']]},
  core:{name:'Фиолетовый звёздный скол',edge:'#dcacff',ink:'#24183e',flash:'#ffeaff',w:2.3,axis:'center',lit:true,groups:[
   ['M40 31 L48 39 L41 48 L33 40 Z','M40 31 L42 20 L39 8'],
   ['M48 39 L59 34 L65 36 L78 30','M41 48 L41 60 L45 64 L41 78','M33 40 L24 37 L18 41 L3 35'],
   ['M42 20 L54 15 L61 3','M59 34 L62 25 L72 20','M24 37 L23 26 L10 14 L5 3','M41 60 L28 57 L18 69 L18 79','M65 36 L67 53 L79 65']]}
 };
 const atlases=new Map();
 function stroke(c, paths, color, width, offset=0, opacity=1){
  c.save();c.translate(0,offset);c.globalAlpha=opacity;c.strokeStyle=color;c.lineWidth=width;
  for(const p of paths)c.stroke(p);c.restore();
 }
 function bake(k){
  if(atlases.has(k))return atlases.get(k);
  const x=patterns[k];if(!x)return null;
  const sets=x.groups.map(group=>group.map(s=>new Path2D(s)));
  const sheet=(stage,flash=false)=>{
   const a=document.createElement('canvas');a.width=a.height=N;const c=a.getContext('2d',{alpha:true});
   c.lineJoin=c.lineCap='round';if(x.dashes)c.setLineDash(x.dashes);
   for(let layer=0;layer<=stage;layer++){
    const paths=sets[layer],w=x.w-(layer===0?0:layer===1?.36:.74),op=layer===2?.90:1;
    if(flash)stroke(c,paths,x.flash,Math.max(.7,w*.66),0,op);
    else{
     stroke(c,paths,x.edge,w+1.6,1.02,op*.86);
     stroke(c,paths,x.ink,w,0,op);
     if(x.lit)stroke(c,paths,x.edge,Math.max(.65,w*.49),0,op*(.62+stage*.13));
     if(k==='gel'||k==='cloud')stroke(c,paths,x.edge,Math.max(.73,w*.51),0,op*.74);
    }
   }
   return a;
  };
  const entry={axis:x.axis,stages:[sheet(0),sheet(1),sheet(2)],edge:sheet(2,true)};
  atlases.set(k,entry);return entry;
 }
 function slice(c,im,axis,x,y,size,progress){
  if(progress>=.999){c.drawImage(im,x,y,size,size);return}
  let l=0,t=0,w=N,h=N;
  if(axis==='down')h=Math.ceil(N*progress);
  else if(axis==='right')w=Math.ceil(N*progress);
  else{w=h=Math.ceil(N*progress);l=t=(N-w)>>1}
  if(!w||!h)return;
  const s=size/N;
  c.drawImage(im,l,t,w,h,x+l*s,y+t*s,w*s,h*s);
 }
 // Age and duration in ms. From stage stays visible as the new outline grows.
 function paint(c,k,x,y,size,stage,motion){
  if(!stage)return;
  const entry=bake(k);if(!entry)return;
  const n=Math.min(3,stage);
  const frac=!motion||motion.low?1:Math.max(0,Math.min(1,motion.age/motion.duration));
  const from=motion?.from||0;
  if(frac===1){c.drawImage(entry.stages[n-1],x,y,size,size);return}
  // Draw only what's new in the growing window; keep prior damage at the sides.
  if(from>0){
   if(frac<=0){c.drawImage(entry.stages[Math.min(from-1,2)],x,y,size,size);return}
   const start=entry.stages[Math.min(from-1,2)];
   c.drawImage(start,x,y,size,size);
  }
  const p=.22+.78*(1-(1-frac)**1.95);
  if(from===0)slice(c,entry.stages[n-1],entry.axis,x,y,size,p);
  else{
   // Old face receives visible travelling edge; new static sprite replaces it at the end.
   const saved=c.globalAlpha;c.globalAlpha=saved*(.22+.58*Math.sin(Math.PI*frac));
   slice(c,entry.edge,entry.axis,x,y,size,p);c.globalAlpha=saved;
  }
  if(from===0&&frac>.12&&frac<.66&&n===3){
   const saved=c.globalAlpha;c.globalAlpha=saved*.48*Math.sin(Math.PI*(frac-.12)/.54);
   slice(c,entry.edge,entry.axis,x,y,size,p);c.globalAlpha=saved;
  }
 }
 function prewarm(kinds){kinds.forEach(bake)}
 window.SlimeCrackOverlays=Object.freeze({
  paint,prewarm,name:k=>patterns[k]?.name||'',
  stats:()=>({materials:atlases.size,overlays:atlases.size*4,residentRGBABytes:atlases.size*4*N*N*4})
 });
})();

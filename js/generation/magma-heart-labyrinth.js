/* Dynamic Sky Heart planning (historic runtime filename). */
(() => {
  'use strict';
  function safe({columns,from,last,anchor,blocked}){
    if(last<from||columns<2)return false;
    const start=Math.max(0,Math.min(columns-1,Math.floor(anchor)));
    const clear=(y,x)=>!blocked(y,x)&&!blocked(y,x+1);
    let options=[];
    for(const c of [start-1,start])if(c>=0&&c<columns-1&&clear(from,c))options.push(c);
    for(let y=from+1;y<=last&&options.length;y++){
      const next=new Set();
      for(const before of options)for(let c=Math.max(0,before-1);c<=Math.min(columns-2,before+1);c++)
        if(clear(y,c)&&clear(y,before)&&clear(y-1,c))next.add(c);
      options=[...next];
    }
    return options.length>0;
  }
  function build({columns,from,last,anchor,aim=anchor,blocked,available,limit=6,random=Math.random}){
    const picked=[],key=(row,col)=>row*columns+col,used=new Set();
    if(limit<=0||!safe({columns,from,last,anchor,blocked}))return picked;
    for(const offset of [3,5,4,6,2]){
      const row=from+offset;if(row>=last||picked.length>=limit)continue;
      const options=[];
      for(let span=1;span<=Math.min(3,limit-picked.length);span++)for(let col=0;col+span<=columns;col++){
        const cells=[];
        for(let i=0;i<span;i++){
          const x=col+i;if(blocked(row,x)||used.has(key(row,x))||!available(row,x))break;
          cells.push({row,col:x});
        }
        if(cells.length!==span)continue;
        // Put pressure on the lane the player is actually falling toward.
        // Leave enough side room for a different lane and vary the group lengths.
        const distance=Math.abs(col+(span-1)*.5-aim);
        options.push({cells,score:random()*2.2-distance*.48+(span===2?.22:span===3?-.20:0)});
      }
      options.sort((a,b)=>b.score-a.score);
      for(const {cells} of options){
        cells.forEach(b=>used.add(key(b.row,b.col)));
        if(safe({columns,from,last,anchor,blocked:(r,c)=>blocked(r,c)||used.has(key(r,c))})){
          picked.push(...cells);break;
        }
        cells.forEach(b=>used.delete(key(b.row,b.col)));
      }
      // Two local groups per pulse. Later pulses adapt to the moved slime.
      if(picked.length&&new Set(picked.map(b=>b.row)).size>=2)break;
    }
    return picked;
  }
  const api=Object.freeze({build,safe});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(typeof window!=='undefined')window.SlimeSkyHeartLabyrinth=api;
})();

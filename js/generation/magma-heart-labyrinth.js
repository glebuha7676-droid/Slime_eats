/* Each local turn reserves the union of two-cell lanes above and below it. */
(() => {
  'use strict';
  function build({row,col,columns,rowCount,random=Math.random}) {
    if(!Number.isInteger(columns)||columns<6||!Number.isInteger(rowCount)||rowCount<7||
      !Number.isInteger(row)||row<0||row>=rowCount||!Number.isInteger(col)||col<0||col>=columns)
      throw new RangeError('Illegal Crystal Heart shaft cell');
    const firstRow=Math.min(rowCount-7,Math.max(0,row-3)),lastRow=firstRow+6,m=row-firstRow;
    const pick=a=>a[Math.min(a.length-1,Math.floor(random()*a.length))];
    const starts=Array.from({length:columns-1},(_,i)=>i);
    const lane=Array(7).fill(pick(starts.filter(c=>c+2===col||c-1===col)));
    function extend(from,end,step){
      for(let i=from+step;i!==end;i+=step){const p=lane[i-step];lane[i]=pick(starts.filter(x=>Math.abs(x-p)<=1&&(i!==from+step||x!==p)));}
    }
    if(m>1)extend(m-1,-1,-1);
    if(m<5)extend(m+1,7,1);
    const route=lane.map((start,i)=>({row:firstRow+i,start,end:start+1}));
    const cells=[];
    const rows=route.map(({row:y,start},i)=>{
      const adj=[lane[i-1]??start,start,lane[i+1]??start],lo=Math.min(...adj),hi=Math.max(...adj)+1;
      const available=Array.from({length:columns},(_,c)=>c<lo||c>hi),heart=y===row;
      function group(size,accept){
        for(;size;size--){
          const a=[];
          for(let from=0;from+size<=columns;from++){
            const to=from+size-1;if(available.slice(from,to+1).every(Boolean)&&accept(from,to))a.push({from,to});
          }
          if(a.length){const q=pick(a);for(let c=q.from;c<=q.to;c++)available[c]=false;return q;}
        }
      }
      const roll=random(),p=group(roll<.42?1:roll<.89?2:3,(f,t)=>!heart||f<=col&&col<=t),groups=p?[p]:[];
      if(p&&random()<.24){const q=group(1,(f,t)=>p.to<lo?f>hi:t<lo);if(q)groups.push(q);}
      groups.sort((a,b)=>a.from-b.from);
      for(const {from,to} of groups)for(let c=from;c<=to;c++)cells.push({row:y,col:c,kind:heart&&c===col?'crystalHeart':'crystalWall'});
      return {row:y,groups,laneStart:start,openFrom:lo,openTo:hi};
    });
    return {heart:{row,col},firstRow,lastRow,rows,cells,route};
  }
  const api=Object.freeze({build});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(typeof window!=='undefined')window.SlimeMagmaHeartLabyrinth=api;
})();

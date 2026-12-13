/* Exact integer clock. This implementation steps through each lane's clock
   in arrival order. The separate Python reference schedules with heaps. */
const Replay=(()=>{
'use strict';
const valid=(ok,msg='scenario')=>{if(!ok)throw Error(msg)};
function randomize(src,seed) {
  valid(Number.isInteger(seed)&&seed>=1&&seed<=4294967295);
  let tmp=src.slice(),x=seed>>>0;
  for(let i=tmp.length;i>1;i--){
    x^=x<<13;x^=x>>>17;x^=x<<5;
    const j=Math.floor((x>>>0)*i/4294967296),y=tmp[i-1];
    tmp[i-1]=tmp[j];tmp[j]=y
  }
  return tmp
}
function first(values){
  let j=0;
  for(let i=1;i<values.length;i++)if(values[i]<values[j])j=i;
  return j
}
function work(count,pad,cutoff) {
  valid(Number.isSafeInteger(count)&&count>0&&count<=128&&Number.isSafeInteger(pad)&&pad>=0&&Number.isSafeInteger(cutoff)&&cutoff>=0);
  const release=Array(count).fill(0),jobs=[],waits=[];
  let total=0,busy=0,late=0;
  function serve(at,duration,lane=0,serial=0) {
    const who=first(release),start=Math.max(at,release[who]),end=start+duration+pad,wait=start-at;
    release[who]=end;
    jobs.push({at,start,end,lane,serial,who});
    total+=wait;busy+=duration+pad;
    waits.push(wait);
    if(wait>cutoff)late++;
    return end
  }
  function close(span,base) {
    valid([span,total,busy,base].every(Number.isSafeInteger),'overflow');
    waits.sort((a,b)=>a-b);
    return {requests:jobs.length,over:late,p95:waits[Math.ceil(0.95*waits.length)-1]||0,worst:waits.at(-1)||0,wait:total,busy,span,base,jobs}
  }
  return {serve,close}
}
function closed(rows,lanes,count,pad,cutoff,gap,seed) {
  valid(Number.isInteger(lanes)&&lanes>0&&lanes<=128&&Number.isSafeInteger(gap)&&gap>=0);
  const src=randomize(rows,seed),pool=work(count,pad,cutoff);
  const chains=Array.from({length:lanes},()=>[]);
  const duration=Array(lanes).fill(0);
  src.forEach((r,i)=>{
    const l=i%lanes,chain=chains[l]; 
    if(i>=lanes){chain.push(gap,0);duration[l]+=gap}
    let cursor=0;
    for(let j=1;j<r.length;j+=2){
      chain.push(r[j]-cursor,r[j+1]);
      cursor=r[j]+r[j+1];
      duration[l]+=pad
    }
    chain.push(r[0]-cursor,0);
    duration[l]+=r[0]
  });
  const time=Array(lanes).fill(0),active=Array(lanes).fill(Infinity),pos=Array(lanes).fill(0);
  function advance(l){
    const q=chains[l];
    while(pos[l]<q.length){
      time[l]+=q[pos[l]];
      if(q[pos[l]+1]>0){active[l]=time[l]; return}
      pos[l]+=2
    }
    active[l]=Infinity
  }
  for(let l=0;l<lanes;l++)advance(l);
  let serial=0;
  for(;;) {
    const l=first(active);
    if(!Number.isFinite(active[l]))break;
    time[l]=pool.serve(time[l],chains[l][pos[l]+1],l,serial++);
    pos[l]+=2;advance(l)
  }
  return {...pool.close(Math.max(...time),Math.max(...duration)),nominal:duration.reduce((a,b)=>a+b,0)}
}
function fixed(events,count,pad,cutoff) {
  const pool=work(count,pad,cutoff);
  let base=0,span=0;
  for(const [at,duration,n] of events) {
    base=Math.max(base,at+duration+pad);
    span=Math.max(span,pool.serve(at,duration,0,n))
  }
  return pool.close(span,base)
}
function parseCsv(content){
  valid(typeof content==='string'&&content.length<=2000000,'size');
  const lines=content.replace(/^\uFEFF/,'').trim().split(/\r\n?|\n/);
  valid(lines.length>=2&&lines.length<=50001,'size');
  valid(/^arrival_s\s*,\s*service_s$/i.test(lines[0].trim()),'header');
  const items=lines.slice(1).map((s,i)=>{
    const col=s.split(',').map(x=>x.trim());
    const why='line '+(i+2);
    valid(col.length===2&&col.every(x=>/^\d{1,8}(?:\.\d{1,3})?$/.test(x)),why);
    const [a,d]=col.map(x=>Math.round(Number(x)*1000));
    valid(a>=0&&a<=31*86400000&&d>=1&&d<=86400000,why);
    return [a,d,i]
  }).sort((x,y)=>x[0]-y[0]||x[2]-y[2]);
  const offset=items[0][0];
  return items.map(([a,d,i])=>[a-offset,d,i])
}
return {parseCsv,closed,fixed,randomize}
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Replay;

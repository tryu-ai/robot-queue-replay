'use strict';
const Sequence=(()=>{
const modes=['anchored','carry','flexible'];
const hdr='group,kind,ready_s,start_s,end_s,due_s,success';
const sample=[
 hdr,
 '1,T,0,0,90,95,1',
 '1,T,30,92,142,120,1',
 '1,X,38,145,180,,',
 '1,T,82,182,215,206,1',
 '1,T,168,218,222,236,0',
 '2,T,5,11,46,39,1',
 '2,T,45,50,68,95,1'
].join('\n')+'\n';
function csv(raw){
 if(typeof raw!=='string'||raw.length>3000000)return {error:'size'};
 const lines=raw.replace(/^\uFEFF/,'').replaceAll('\r\n','\n').replace(/\n$/,'').split('\n');
 if(lines.shift()!==hdr)return {error:'header'};
 if(lines.length>30000||!lines.length)return {error:'count'};
 const data=[],ends=new Map(),order=new Map(),targets=new Map();
 function sec(x){
  if(!/^(?:0|[1-9]\d{0,5})(?:\.\d{1,3})?$/.test(x))return NaN;
  const n=Math.round(Number(x)*1000);return n<=604800000?n:NaN
 }
 let total=0;
 for(let n=0;n<lines.length;n++){
  let cells=lines[n].split(','),line=n+2;
  if(cells.length!==7)return {error:'columns',line};
  const [group,k,r,s,e,d,o]=cells;
  if(!/^[1-9]\d?$/.test(group)||!['T','X'].includes(k))return {error:'kind',line};
  let [floor,start,end]=[r,s,e].map(sec),due=k==='T'?sec(d):0;
  if(![floor,start,end,due].every(Number.isSafeInteger)||floor>start||end<=start)return {error:'clock',line};
  if((k==='T'&&!/^[01]$/.test(o))||(k==='X'&&(o!==''||d!=='')))return {error:'outcome',line};
  if(start<(ends.get(group)||0))return {error:'overlap',line};
  ends.set(group,end);
  order.set(group,(order.get(group)||0)+1);
  if(k==='T'){total++;targets.set(group,(targets.get(group)||0)+1)}
  const id=k==='T'?targets.get(group):0;
  data.push([+group,order.get(group),id,1,+o,start,end-start,floor,due,floor,0,1]);
 }
 if(!total)return {error:'targets'};
 return {rows:data}
}
// [group, job, target, step, successful, begin, duration, floor, due, release, logLag, last]
// Times in input rows are integer milliseconds. Calculations are in 0.01 ms.
function simulate(rows,pct,part=0){
 if(!Number.isInteger(pct)||pct<0||pct>50||!Number.isInteger(part)||part<0||part>4)throw Error('Out of range');
 const groups=new Map(),jobs=[],gained=[0,0,0],rescued=[0,0,0],earlier=[0,0,0];
 let n=0,okCount=0,late=0,lateFirst=0;
 for(const [g,job,id,step,ok,base,span,limit,due,ready,lag,last] of rows){
  if(!groups.has(g))groups.set(g,{shift:[0,0,0]});
  const cur=groups.get(g);
  const saved=(id&&ok&&(!part||part===step))?span*pct:0;
  const room=(base-limit)*100;
  const advance=cur.shift.map((s,i)=>step===1&&(i===0||i===1&&!id)?0:Math.min(s,room));
  if(step===1){cur.initial=base*100;cur.got=advance}
  cur.shift=advance.map(s=>s+saved);
  if(last&&id){
   n++;okCount+=ok;
   const end=(base+span+lag)*100,d=due*100;
   const first=cur.initial,already=first>d;
   if(ok&&end>d){late++;if(already)lateFirst++}
   let times=[[first,end]];
   for(let m=0;m<3;m++){
    const finish=end-cur.shift[m];
    if(cur.got[m]>0)earlier[m]++;
    if(ok&&end>d&&finish<=d){gained[m]++;if(already)rescued[m]++}
    times.push([first-cur.got[m],finish]);
   }
   jobs.push({group:g,id,ok,ready:ready*100,due:d,times,late:!!ok&&end>d});
  }
 }
 return {n,ok:okCount,late,lateFirst,gained,rescued,earlier,jobs,on:okCount-late};
}
return {modes,hdr,sample,csv,simulate}
})();
if(typeof module==='object')module.exports=Sequence;

'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const Q=require('./compute.js');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const data=JSON.parse(read('index.html').match(/const TRACE=(.*);\n/)[1]);
const stats=read('cuts.csv').trim().split('\n').slice(1).map(v=>v.split(','));
assert.equal(data.rows.length,4815);
assert.equal(data.labels.length,9);
let trials=0;
for(let k=0;k<=4;k++){
 let previous=[];
 for(let cut=0;cut<=50;cut++){
  const r=Q.simulate(data.rows,cut,k);
  assert.deepEqual([r.n,r.ok,r.late,r.on,r.lateFirst],[1038,1030,190,840,144]);
  for(const [mode,pc,step,...num] of stats)if(+pc===cut&&+step===k){
   const i=Q.modes.indexOf(mode);
   assert.deepEqual([r.n,r.late,r.lateFirst,r.gained[i],r.rescued[i],r.on+r.gained[i],r.earlier[i]],num.map(Number));
   trials++;
  }
  for(let id=0;id<r.jobs.length;id++){
   const j=r.jobs[id];
   for(let i=0;i<j.times.length;i++){
    const [start,end]=j.times[i];
    assert(start>=j.ready&&end>=start);
    if(i)assert(start<=j.times[i-1][0]&&end<=j.times[i-1][1]);
    if(cut)assert(end<=previous[id].times[i][1]);
    if(!cut)assert.deepEqual(j.times[i],j.times[0]);
   }
  }
  previous=r.jobs;
  if(cut===20&&k===0){
   const e=r.jobs.find(j=>j.id===70&&j.group===2);
   assert.deepEqual(e.times.map(t=>t[1]-e.due),[10640000,7841800,-1820000,-12149000]);
  }
 }
}
assert.equal(trials,30);
const parse=(text)=>Q.csv(Q.hdr+'\n'+text);
const sample=Q.csv(Q.sample).rows;
assert.deepEqual(Q.simulate(sample,20).gained,[1,2,3]);
assert.deepEqual(Q.csv('\ufeff'+Q.sample.replaceAll('\n','\r\n')).rows,sample);
for(const [key,lines] of [
 ['kind','0,T,0,0,2,1,1'],['kind','1,other,0,0,2,1,1'],['clock','1,T,0,0,2,1e3,1'],
 ['columns','1,T,0,0,2,1,1,3'],['clock','1,T,0,0,2,-1,1'],['clock','1,T,0,0,604801,2,1'],
 ['clock','1,T,1,0,2,1,1'],['clock','1,T,0,2,2,1,1'],['clock','1,T,0,0,2.3334,1,1'],
 ['outcome','1,T,0,0,2,1,'],['targets','1,X,0,0,2,,'],['outcome','1,X,0,0,2,0,1'],
 ['overlap','1,T,0,0,2,1,1\n2,T,1,1,4,4,0\n1,X,0,1.999,3,,'],
 ['kind','=SUM(A1),T,0,0,2,1,1'],['count','1,T,0,0,1,1,1\n'.repeat(30001)]
])assert.equal(parse(lines).error,key);
assert.equal(Q.csv('x'.repeat(3000001)).error,'size');
assert.deepEqual(Q.simulate(parse('1,T,0,0,2,1.6,1').rows,20).gained,[1,1,1]);
assert.equal(Q.simulate(parse('1,T,0,0,2,2,1').rows,0).on,1);
assert.equal(Q.simulate(parse('1,T,2,2,3,1,1').rows,20).lateFirst,1);
assert.equal(Q.simulate(parse('1,T,0,0,2,1,0').rows,20).late,0);
const large=Array.from({length:30000},(_,i)=>[1,'T',0,i,i+1,i+1,1].join(',')).join('\n');
assert.equal(Q.simulate(parse(large).rows,50).on,30000);
console.log('Checked 255 × 1,038 timelines × 4 lanes, 30 aggregate rows, CSV rejection cases and 30,000 activities.');

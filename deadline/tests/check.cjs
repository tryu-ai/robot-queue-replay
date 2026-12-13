'use strict';
const A=require('node:assert/strict'),B=require('../ui/metrics.js'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const f=JSON.parse(source.match(/const FIXTURE=([^\n]+);/)[1]);
const r=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/summary.json'))),q=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/timing.json')));
const calc=(c,rows=f.rows)=>B.calculate(rows,c).total;
A.deepEqual(calc({cut:50}),{n:1038,ontime:840,before:144,during:46,failed:8,rescued:21});
let groups=0,states=0;
for(const group of [0,1,2,3,4,5,6,7,8,9]){
 const name=group&&('2026_'+f.labels[group-1].replace('/','_').replace(' m','_morning').replace(' e','_evening'));
 for(const grace of [0,30,60])for(const mid of [true,false]){
   const x=calc({grace,mid,group}),h=r.analysis[grace*1000],y=group?h.shifts[name]:h.all;
   A.equal(x.ontime,mid?y.c:y.b);A.equal(x.n,y.n);
   if(!mid){A.equal(x.failed,y.failed);A.equal(x.before+x.during,y.finished_late)}
   if(grace===0){
     const p=group?q.shifts[name]:q.all;
     A.equal(x.before,mid?p.station_late_at_op:p.late_at_start);
     A.equal(x.before+x.during,mid?p.station_late:p.late)
   }
   groups++;
 }
 for(const grace of [0,15,30,60,120,300,900,1800,3600])for(const mid of [false,true]){
  let prev=-1;
  for(const cut of [0,1,10,20,25,33,50,75,90,99,100]){
    const x=calc({group,mid,grace,cut}),s=B.summary(x);
    A.equal(x.n,x.ontime+x.failed+x.before+x.during);
    A.ok(x.rescued>=prev&&s.would<=s.cap&&s.cap<=s.success);
    const ref=f.rows.filter(([g,b,a,e,ok,m,h])=>(g===group||!group)&&(mid?h:ok)&&BigInt(mid?m:e)*BigInt(100-cut)+BigInt(a)*BigInt(cut)<=BigInt(b+1000*grace)*100n).length;
    A.equal(s.would,ref);
    if(!cut)A.equal(x.rescued,0);
    if(cut===100)A.equal(x.rescued,x.during);
    prev=x.rescued;states++;
  }
 }
}
const sample=B.parse('\ufeff'+B.sample);
A.equal(sample.rows.length,6);
A.equal(calc({},sample.rows).before,1);
const min=B.columns+'\n';
for(const line of ['0,1,1,1,1','01,1,1,1,1','1,3,4,2,1','1,1e2,0,4,0','1,0,1,2,-1','1,0,0,1.1234,1','1,1,1,2,','x,2,0,1,1','1,1,2,3,1,1','1,1,-1,0,1','1,1,2,700000,0','1,2,=1,2,1','1,2,3,4,2','1,2,3,4,1\n\n'])A.throws(()=>B.parse(min+line));
for(const raw of [B.columns+B.extra+'\n1,1,0,3,1,4,1',min+'1,1,1,1,1\n'.repeat(50001),'','file,name,key,value\n1,2,3,4,5','x'.repeat(3000001)])A.throws(()=>B.parse(raw));
const t=B.parse(min+'1,1,1,1,1\n1,1,1,1.001,1\n1,1,1.001,2,1\n1,2,0,2,0');
A.deepEqual(calc({cut:100},t.rows),{n:4,ontime:1,before:1,during:1,failed:1,rescued:1});
A.throws(()=>calc({mid:true},t.rows));
const max=B.parse(min+'1,1,0,2,1\n'.repeat(50000));A.equal(calc({cut:50},max.rows).rescued,50000);
console.log('OK',groups,'pairs',states,'states with integer cross-check, CSV limits and endpoint ties');

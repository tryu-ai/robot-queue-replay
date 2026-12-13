'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const E=require('../ui/engine.js'),raw=require('../data/tapes.json');
const all=raw.tasks.flatMap(x=>x.tapes);
const sets={all,...Object.fromEntries(raw.tasks.map(t=>[t.en,t.tapes]))};
const rows=fs.readFileSync(process.argv[2]||path.join(__dirname,'../data/primary.csv'),'utf8').trim().split(/\r?\n/);
const keys=rows.shift().split(',');
const combos=new Set();
for(const line of rows){
  const r=Object.fromEntries(line.split(',').map((x,i)=>[keys[i],i===0?x:Number(x)]));
  const id=[r.task,r.lanes,r.helpers,r.setup_s,r.gap_s,r.seed].join('/');
  assert(!combos.has(id));combos.add(id);
  const x=E.closed(sets[r.task],r.lanes,r.helpers,r.setup_s*15,75,r.gap_s*15,r.seed);
  for(const key of ['requests','over','p95','worst','wait','busy','base','span'])assert.equal(x[key],r[key],id+' '+key);
}
assert([200,7400].includes(combos.size));
for(let i=1;i<=100;i++)for(let n of [1,2])assert(combos.has(['all',6,n,0,0,i].join('/')));
const equal=(a,b)=>assert.deepStrictEqual(a,b);
const fixed=(d,h=1,p=0,t=5000)=>E.fixed(E.parseCsv('arrival_s,service_s\n'+d),h,p,t);
for(const x of ['0,0','0,10\n\n1,2','3,4,xyz','4.1200,5','-1,1','1e1,1','0,Infinity','1,=3+2','0,86401','2678401,2','0,0.000','0,1/2','0,2\n0,'])assert.throws(()=>fixed(x));
assert.throws(()=>E.parseCsv('first,second\n1,2'));
assert.throws(()=>E.parseCsv('arrival_s,service_s\n'+'1,1\n'.repeat(50001)));
equal(E.parseCsv('\ufeffarrival_s,service_s\r\n51,1.001\r\n50,1\r\n50,5'),[[0,1000,1],[0,5000,2],[1000,1001,0]]);
equal(fixed('0,5\n0,4\n0,4').over,1);
equal(fixed('0,5\n0,4').over,0);
equal(fixed('0,5.001\n0,4').over,1);
equal(fixed('2,2\n2,2\n2,2',2).jobs.map(j=>j.who),[0,1,0]);
equal(fixed('1,3\n4,2\n6,4',1,1000).wait,3000);
equal(fixed('0,5\n0,4',2).wait,0);
const simple=(r,h=1,g=0)=>E.closed(r,2,h,0,75,g,1);
equal(simple([[30],[20]]).requests,0);
equal(simple([[30],[20]]).span,30);
equal(simple([[30,5,20],[30,5,20]]).wait,20);
equal(simple([[30,5,20],[30,5,20]],2).span,30);
equal(simple([[30,5,20],[30,5,20],[30],[30]],2,5).span,65);
for(const h of [1,2,3,4,5,6]){const r=E.closed(all,6,h,0,75,0,9);assert(r.base<=r.span);if(h===6)assert.equal(r.wait,0)}
console.log(combos.size+' scenarios × 8 integer outcomes matched. Timing, ties, no requests, paths, limits and CSV rejections passed.')

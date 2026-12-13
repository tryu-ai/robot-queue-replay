// Independent checks against Python summary rows, browser input contract and timing.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const assert=require('node:assert/strict'),zlib=require('node:zlib')
const calc=require('./stats.js'),visual=require('./map.js')
const file=f=>fs.readFileSync(path.join(__dirname,f),'utf8')
const page=JSON.parse(file('index.html').split('<script>const study=')[1].split(';</script>')[0])
const a=JSON.parse(file('summary.json')),b=JSON.parse(file('second.json'))
let pairs=0,steps=0,batches=0,poses=0
function verify(rows,i,j,obj){
 for(const min of [15,30]){
  const got=calc.compare(calc.sample(rows,i,j,min)),ref=obj['m'+min]
  for(const k of Object.keys(ref))assert.equal(got[k],ref[k])
  pairs++
 }
}
function cell(rows,i,v){
 const r=calc.side(rows,i,30)
 assert.equal(r.jobs,v.by30);assert.equal(calc.side(rows,i,15).jobs,v.by15)
 assert.equal(r.offered,v.offered);assert.equal(r.cycles,v.cycle_runs);assert.equal(r.stuck,v.unresolved_runs)
 assert.equal(r.full,v.cleared);assert.equal(r.overlaps,v.overlap_runs)
 assert.deepEqual(r.backlog.slice(1),v.backlog);batches++
}
const choice=n=>Number(n)/4-1
for(const c of a.comparisons){
 if(!/^\d+$/.test(c.base))continue
 const rows=calc.select(page.raw,{all:'both',a:1,b:2}[c.group],c.rate,c.rule)
 verify(rows,choice(c.base),choice(c.choice),c)
}
for(const v of a.cases){
 if(!/^\d+$/.test(v.cell))continue
 const rows=calc.select(page.raw,{all:'both',a:1,b:2}[v.group],v.rate,v.rule)
 cell(rows,choice(v.cell),v)
}
for(const v of b.blocks){
 const rows=calc.select(page.alt,v.group==='c'?3:4,v.rate,v.rule)
 for(let m=0;m<3;m++){
  const name=['original','unused','assigned'][m],d=v.cells[name]
  cell(rows,2*m,d['12']);cell(rows,2*m+1,d['16'])
  verify(rows,2*m,2*m+1,d)
 }
 verify(rows,2,4,v.switch['12']);verify(rows,3,5,v.switch['16'])
}
for(const scene of page.scenes){
 for(const name of Object.keys(scene.runs)){
  const s=scene.runs[name],bin=zlib.gunzipSync(Buffer.from(s.positions,'base64'))
  assert.equal(crypto.createHash('sha256').update(bin).digest('hex'),s.sha256)
  const buf=new DataView(bin.buffer,bin.byteOffset,bin.byteLength)
  const group=s.variant==='main'?page.raw:page.alt,seed=s.variant==='main'?101:301
  const idx=(s.variant==='main'?choice(s.size):(s.size===12?0:1)+(s.variant==='unused'?2:4))
  const base=group['300-'+s.rule].find(r=>r[0]===seed)
  let prev=0,seen=0
  for(let j=0;j<=7200;j++){
    const m=visual.frame(scene,s,j/4)
    assert(m.done>=prev&&m.offered>=seen&&m.active>=0&&m.active<=s.size&&m.wait>=0)
    if(j>0&&j%240===0){assert.equal(m.done,base[idx+2][j/240+2]);assert.equal(m.offered,base[1][Math.min(15,j/240)-1])}
    prev=m.done;seen=m.offered;steps++
    for(let r=0;r<s.size;r++){
     const [x,y,h,t]=visual.pos(buf,j*s.size+r)
     assert(Number.isFinite(h)&&x>=-8&&x<=64&&t>=0&&t<=6)
     assert(s.variant==='main'?(y>=0&&y<=40):(y>=-8&&y<=48))
     poses++
    }
  }
 }
}
assert.equal(steps,86412)
assert.equal(poses,979336)
const r=calc.parse(calc.full+'\n100,95,94,85,84,5,5\n10,10,10,84.99,84.98,5,4')
assert.deepEqual(calc.checks(r,'95','85','5'),[
 {passed:1,badCount:0,badUse:1,badPeak:0,open:0,failed:1},{passed:1,badCount:1,badUse:0,badPeak:0,open:0,failed:1}])
assert.equal(calc.cost(r.report,'0.01','0').avg,'−0.01')
assert.equal(calc.cost(r.report,'1.20','1.55').avg,'−2.15')
const t=calc.parse('\uFEFF'+calc.basic+'\r\n100,85,95\r\n100,100,100\r\n')
assert.equal(calc.checks(t,'95','85','1')[0].open,1)
assert.equal(calc.checks(t,'95','85','1')[1].open,2)
assert.equal(calc.cost(t.report,'0.50','2.50').greater,0)
for(const x of ['1,2,3','1,1','0,0,0','10,11,0','2,-1,1','3,1.2,2','1e5,0,1','17,1,=2+3','1,0,0,','2, 2,1','2,2,1\n\n3,3,0','1000001,1,2']){
 assert.throws(()=>calc.parse(calc.basic+'\n'+x),x)
}
for(const x of ['1,0,0,0,0,0,2','2,1,1,85.001,9,0,0','1,1,1,1,100.1,0,0'])assert.throws(()=>calc.parse(calc.full+'\n'+x))
for(const x of ['00.001','0x55','1+1','-1','1,000','100000000'])assert.throws(()=>calc.cost(t.report,x,'0'))
assert.throws(()=>calc.checks(t,'101','85','5'))
assert.throws(()=>calc.checks(t,'89','0','3'))
const lots=calc.basic+'\n'+'1000000,0,1000000\n'.repeat(10000)
assert.equal(calc.cost(calc.parse(lots).report,'99999999.99','0').total,'999999999900000000.00')
assert.throws(()=>calc.parse(lots+'1,1,1\n'))
console.log('Verified',batches,'aggregates,',pairs,'comparisons,',steps,'replay times,',poses,'poses, and 10,000 paired batches.')

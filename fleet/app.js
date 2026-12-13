'use strict'
const $=id=>document.getElementById(id), all=query=>[...document.querySelectorAll(query)]
const put=(k,s)=>{$(k).textContent=s}, val=k=>$(k).value, num=k=>Number(val(k))
let zh=location.hash==='#zh'||(location.hash!=='#en'&&/^zh/i.test(navigator.language))
let mode='size',zoom=0,pose=[null,null],cache=[null,null],batchA=null,batchB=null,localSource='fixture',localContext='',note=''
let clock=300,playing=false,previous=0,anim=0
const T=(cn,en)=>zh?cn:en
const robot=n=>T(n+' 台',n+' robots'),ruleName=r=>r==='baseline'?T('先到先行','First come'):T('协调通行','Ordered passage')
const labelMode=k=>({original:T('原布局','Original'),unused:T('加支路，未指定用途','Spurs, no assignment'),assigned:T('指定为等候位','Assigned waiting')})[k]
const fmt=(v,k=2)=>v.toFixed(k).replace('-','−'), sign=(v,k=2)=>(v>0?'+':'')+fmt(v,k)
const pct=v=>fmt(v*100,1)+'%'
const pad=x=>String(x).padStart(2,'0')
let broken=false
function opts(id,entries,initial){
 const target=$(id),last=target.value
 target.replaceChildren(...entries.map(e=>new Option(e[1],String(e[0]))))
 target.value=entries.some(e=>String(e[0])===last)?last:String(initial??entries[0][0])
}
function pick(query,active){all(query).forEach(b=>b.setAttribute('aria-pressed',String(b===active)))}
function table(id,header,rows){
 const cell=(tag,x)=>{const c=document.createElement(tag);c.textContent=x;return c}
 const tbl=$(id),tr=tbl.querySelector('thead tr');tr.replaceChildren(...header.map(v=>cell('th',v)))
 const body=tbl.tBodies[0];body.replaceChildren()
 rows.forEach(([cls,vals])=>{
   const line=body.insertRow();line.className=cls
   vals.forEach((x,i)=>line.appendChild(cell(i?'td':'th',x)))
 })
}
function paragraph(e,t){const el=document.createElement('p');el.textContent=t;e.append(el)}
function setMode(kind,reset=false) {
 mode=kind
 pick('[data-scene]',document.querySelector('[data-scene="'+mode+'"]'))
 const seat=mode==='park',n=mode==='size',r=mode==='rule'
 put('vary',n?T('通行规则','Rule'):T('车数','Fleet'))
 opts('variant',n?[['traffic',ruleName('traffic')],['baseline',ruleName('baseline')]]:(r?[4,8,12,16]:[12,16]).map(x=>[x,robot(x)]),n?'traffic':12)
 if(reset){clock=seat?1100:r?310:830;previous=0}
 const v=val('variant'), keys=seat?['unused'+v,'assigned'+v]:n?[v+'12',v+'16']:['baseline'+v,'traffic'+v]
 const box=study.scenes[seat?1:0]
 const shots=keys.map(k=>box.runs[k])
 put('headline',seat?T('空车去哪儿等？','Where should idle robots go?'):r?T('只改通行规则呢？','Same fleet. Different traffic rule.'):T('多加四台车，能多做几单？','Four more robots. More jobs?'))
 put('explain',T('同一批模拟订单，前 15 分钟陆续到达。随后不再接单，再给 15 分钟清理积压。','Both sides get the same simulated orders over 15 minutes. Then new orders stop, with 15 minutes left to finish.'))
 put('sceneCaption',T('演示批次 '+(seat?301:101)+'　·　共 '+box.arrivals.length+' 单　·　设定到单率 300 单 / 小时',
  'Example '+(seat?301:101)+'   /   '+box.arrivals.length+' jobs   /   arrivals set to 300 per hour'))
 put('sceneHint',seat?T('两侧都有 16 个支路位置。B 把它们指定为空车等候位。A 未指定，车仍可能进入。下方比较含本批。','Both layouts have 16 spurs. Only B assigns them for idle waiting. Robots may still enter in A. Block C below includes this example.'):
 r?T('红圈表示模拟器报告的循环等待。没有红圈也可能有未完成的单。两侧都是同一批车和初始位置。','Rings mark a reported waiting cycle. Unfinished jobs can remain without a ring. Same fleet and initial positions.'):
 T('单场演示不能代替多次测试。B 比 A 多一排初始车辆。图标放大，计数按 0.25 秒更新。','A single example can mislead. B starts with one extra row. Enlarged glyphs, counts every 0.25 seconds.'))
 shots.forEach((q,i)=>put('name'+i,seat?(i?T('指定等候位','Assigned waiting'):T('无指定等候位','No assignment')):r?ruleName(q.rule):robot(q.size)))
 $('sim').dataset.status='opening';pose=[null,null];cache=[box,shots];const token=++zoom;show()
 Promise.all(shots.map(q=>warehouse.unpack(q))).then(bits=>{
  if(token===zoom){pose=bits;show();$("sim").dataset.status="ready"}
 }).catch(()=>{broken=true;$("sim").dataset.status="unavailable";$('unsupported').hidden=false;put('unsupported',T('此浏览器不能解压位置记录。计数和下方比较仍可用，可换用新版浏览器。','Position traces need a browser with gzip decompression. Counters and the comparisons below still work.'))})
}
function show(){
 const [scene,shots]=cache
 const s=Math.floor(clock)
 put('clock',pad(Math.floor(s/60))+':'+pad(s%60))
 $('at').value=String(clock);$('at').setAttribute('aria-valuetext',$('clock').textContent)
 shots.forEach((q,i)=>{
   warehouse.draw($('canvas'+i),scene,q,pose[i],clock,i)
   const m=warehouse.frame(scene,q,clock)
   put('done'+i,m.done);put('arr'+i,m.offered);put('wait'+i,m.wait);put('active'+i,m.active)
 })
}
function button(){put('play',playing?T('暂停','Pause'):clock>=1800?T('重播','Replay'):T('播放','Play'))}
function loop(stamp){
 if(!playing)return
 if(previous)clock=Math.min(1800,clock+Math.max(0,Math.min(.12,(stamp-previous)*.001))*parseInt(val('speed')))
 previous=stamp;show()
 if(clock>=1800){play(false);return}
 anim=requestAnimationFrame(loop)
}
function play(start){
 cancelAnimationFrame(anim);previous=0;playing=start
 if(start){if(clock>=1800){clock=0;show()}anim=requestAnimationFrame(loop)}
 button()
}
function seek(s){play(false);clock=s;show();button()}
$('play').onclick=()=>play(!playing)
$('at').oninput=()=>seek(num('at'))
all('[data-t]').forEach(b=>b.onclick=()=>seek(Number(b.dataset.t)))
all('[data-scene]').forEach(b=>b.onclick=()=>{play(false);setMode(b.dataset.scene,true);button()})
$('variant').onchange=()=>setMode(mode)
document.addEventListener('visibilitychange',()=>{if(document.hidden)play(false)})
if('IntersectionObserver' in window)new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)play(false)}).observe($('sim'))
function chart(first,other,minute) {
 const hi=Math.max(5,5*Math.ceil(Math.max(...first,...other)/5))
 const path=data=>data.map((v,i)=>[i*22+48,199-174*v/hi].join(',')).join(' ')
 const labels=[0,.5,1].map(t=>'<path d="M48 '+(199-174*t)+'h660" stroke="#d1d9e1"/><text x="38" y="'+(205-174*t)+'" text-anchor="end">'+hi*t+'</text>').join('')
 const steps=[0,5,10,15,20,25,30].map(v=>'<text x="'+(48+22*v)+'" y="230" text-anchor="middle">'+v+'</text>').join('')
 $('backlog').innerHTML='<g font-size="17" fill="#526373"><rect x="378" y="25" width="330" height="174" fill="#edf3f5"/>'+labels+steps+'<path d="M378 25V202" stroke="#8290a0" stroke-dasharray="5 4"/><path d="M'+(48+22*minute)+' 22V202" stroke="#12273b" stroke-width="2"/><polyline points="'+path(first)+'" stroke="#2369a8" fill="none" stroke-width="4"/><polyline points="'+path(other)+'" stroke="#007966" fill="none" stroke-width="4" stroke-dasharray="10 5"/></g>'
 put('bLegend',T('实线 A　'+fmt(first[minute])+' 单　 /　 虚线 B　'+fmt(other[minute])+' 单　·　横轴为分钟，阴影区停止接单',
  'Solid A  '+fmt(first[minute])+'   /   dashed B  '+fmt(other[minute])+'   ·   minutes along x, shaded after orders stop'))
 $('backlog').setAttribute('aria-label',$('bLegend').textContent)
}
let lastPair=[2,3]
function comparison(){
 const batch=judge.select(study.raw,val('group')==='both'?'both':num('group'),val('rate'),val('policy'))
 const a=num('base'),b=num('choice'),m=num('minute'),n=batch.length
 lastPair=[a,b]
 const sizes=[4,8,12,16],stats=sizes.map((_,i)=>judge.side(batch,i,m))
 batchA=judge.sample(batch,a,b,m)
 const v=judge.compare(batchA)
 put('lift',sign(v.mean))
 put('wins',T('B 多做 '+v.more+' 批　·　持平 '+v.same+' 批　·　少做 '+v.less+' 批','B ahead '+v.more+'   /   tied '+v.same+'   /   behind '+v.less))
 put('spread',T('按每批差值排序，中位数 '+sign(v.median,1)+' 单，范围 '+sign(v.min,0)+' 至 '+sign(v.max,0)+' 单。',
 'Median paired difference '+sign(v.median,1)+' jobs. Range '+sign(v.min,0)+' to '+sign(v.max,0)+'.'))
 const strip=$('stripe');strip.replaceChildren();strip.style.setProperty('--n',n)
 v.ds.forEach((d,i)=>{
   const item=document.createElement('i');item.className=d===0?'tie':d>0?'plus':'loss'
   item.title=String(batch[i][0])+' / '+sign(d,0);strip.append(item)
 })
 put('countTitle',T('每批平均　 /　 共 '+n+' 批','Mean over '+n+' batches'))
 chart(stats[a].backlog,stats[b].backlog,m)
 table('results',zh?['车辆','平均完成','总完单率','全清批次','有循环等待¹']:['Fleet','Mean done','Done / offered','Cleared','Cycles¹'],
 stats.map((r,i)=>[a===i?'a':b===i?'b':'',[(a===i?'A ':b===i?'B ':'')+robot(sizes[i]),fmt(r.jobs/n),pct(r.jobs/r.offered),r.full+' / '+n,r.cycles+' / '+n]]))
 put('resultNote',T('平均每批 '+fmt(v.offered/n)+' 单。色条按批次排列，绿为 B 多做，灰为持平，橙为少做。¹ 循环等待按整个 30 分钟内是否曾报告计。下方可改变等候方式。','Average '+fmt(v.offered/n)+' arrivals. Green means B completed more, grey tied, orange fewer. Stripes follow seed order. ¹ Runs with any cycle reported over the entire 30 minutes.'))
}
function setWait(){
 const repeat=num('wRate')===300
 opts('wGroup',repeat?[[3,T('复测 C','Block C')],[4,T('复测 D','Block D')]]:[[3,T('复测 C','Block C')]],3)
 $('wGroup').disabled=!repeat
 waiting()
}
function waiting(){
 const group=num('wGroup'),r=val('wRate'),p=val('wRule'),rows=judge.select(study.alt,group,r,p),i=num('wCount')===12?0:1
 const n=rows.length
 const records=['original','unused','assigned'].map((v,j)=>{
    const idx=j*2+i
    return {v,now:judge.side(rows,idx,15),end:judge.side(rows,idx,30)}
 })
 batchB=judge.sample(rows,2+i,4+i,30)
 const early=judge.compare(judge.sample(rows,2+i,4+i,15)),late=judge.compare(batchB)
 put('wStatement',T('在同一张有支路的图上，指定等候位后，第 15 分钟平均差 '+sign(early.mean)+' 单，第 30 分钟平均差 '+sign(late.mean)+' 单。',
 'On the same layout with spurs, assigning waiting places changes mean completions by '+sign(early.mean)+' at minute 15 and '+sign(late.mean)+' at minute 30.'))
 put('wValue',records[1].end.full+' → '+records[2].end.full)
 put('wUnit',T(n+' 批中全部做完的批数','Batches cleared out of '+n))
 table('controls',zh?['条件','15 分钟平均','30 分钟平均','全清批次','有循环等待']:['Setting','Mean at 15','Mean at 30','Cleared','Cycles'],
 records.map(({v,now,end},k)=>[k===2?'b':k===1?'a':'',[labelMode(v),fmt(now.jobs/n),fmt(end.jobs/n),end.full+' / '+n,end.cycles+' / '+n]]))
 put('controlsNote',T('同一张支路图，指定等候位后多做的有 '+late.more+' 批，持平 '+late.same+' 批，少做 '+late.less+' 批。未指定也可能进支路。匹配主实验负荷的 300 单 / 小时另有 D 组。','With assigned waiting, '+late.more+' batches finish more, '+late.same+' tie and '+late.less+' finish fewer. Unassigned spurs can still be used. Block D repeats the 300/hour setting only.'))
}
for(const id of ['base','choice','group','rate','policy','minute'])$(id).onchange=()=>{
 if((id==='base'||id==='choice')&&num('base')===num('choice'))$(id==='base'?'choice':'base').value=String(lastPair[id==='base'?0:1])
 comparison()
}
$('wRate').onchange=setWait
for(const id of ['wRule','wGroup','wCount'])$(id).onchange=waiting

const fixture=judge.full+'\n100,95,98,81,82,6,3\n100,97,99,83,85,4,4\n100,92,98,82,83,3,4\n100,98,98,83,82,5,5\n'
function download(name,s,mime='text/plain'){
 const u=URL.createObjectURL(new Blob([s],{type:mime+';charset=utf-8'})),a=document.createElement('a')
 a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1200)
}
function ratio(id){return val(id).replace(/^0+(?=\d)/,'')}
function local(){
 const input=val('input'),cash=$('cash'),err=$('bad')
 note='';err.hidden=true;$('note').disabled=true;$('print').disabled=true
 cash.replaceChildren()
 $('requirements').hidden=true;put('gRead','');put('equation','')
 const origin=localSource==='fixture'?T('虚构示例。所有金额及门槛均可改。','Fictional example. Edit the values and limits.'):localSource==='test'?T('模拟配对　','Simulated pair  ')+localContext:T('本地输入。金额和门槛为假设，数据未核验。','Local entry. Assumed values and thresholds, unverified inputs.')
 put('inputMode',origin)
 if(!input.trim()){put('cash',T('等待匿名计数。','Waiting for anonymous counts.'));return}
 try{
   const b=judge.parse(input),q=b.report,c=judge.cost(q,val('unit'),val('cost')),checks=judge.checks(b,val('floor'),val('busy'),val('peak'))
   const out=[T('比较记录　 /　 仅供复测','Comparison record   /   Re-test only'),origin]
   const totals=T('共 '+q.n+' 批、'+q.offered+' 单。A 完成 '+q.left+'，B 完成 '+q.right+'。','Across '+q.n+' batches, '+q.offered+' offered. A finished '+q.left+', B '+q.right+'.')
   const d=T('每批平均差 '+sign(q.mean)+' 单。B 多做 '+q.more+' 批，持平 '+q.same+' 批，少做 '+q.less+' 批。','Mean difference '+sign(q.mean)+' jobs. B ahead '+q.more+', tied '+q.same+', behind '+q.less+'.')
   paragraph(cash,totals);paragraph(cash,d)
   const amount=T('每批假设净差额','Illustrative net difference per batch')
   const number=document.createElement('strong');number.textContent=c.avg;cash.append(number)
   paragraph(cash,amount)
   const example=T('算法为每批平均完单差 × 每单净贡献 − B 每批额外成本。按未舍入的差值计算。只应计确实多实现的价值，延后完成未必损失整单。','Average extra jobs × contribution per job − extra B cost per batch. Uses unrounded differences. A later finish may still earn revenue.')
   put('equation',example)
   const columns=zh?['方案','满足','未过','待核','完单不足','利用率高','峰值高']:['Plan','Pass','Miss','Open','Too few','Busy','Peak']
   const cells=checks.map((r,i)=>[i?'b':'a',[i?'B':'A',r.passed,r.failed,r.open,r.badCount,r.badUse??'—',r.badPeak??'—']])
   table('requirements',columns,cells);$('requirements').hidden=false
   const qualify=b.evidence?T('同一批可能没过多项。各项失败数量不能相加。','A batch can miss several limits. Do not sum the last columns.'):T('只收到三列，缺利用率和待接峰值。完单已不足的批次可判未过，其他批次待核。','Only three columns. Utilization and peak queue are missing. Only a clear completion miss can be classified.')
   put('gRead',qualify)
   const params=T('完单 ≥ '+val('floor')+'%，利用率 < '+val('busy')+'%，待接峰值 ≤ '+val('peak')+' 单。','Completion ≥ '+val('floor')+'%, utilization < '+val('busy')+'%, peak unassigned ≤ '+val('peak')+'.')
   out.push(totals,d,params,columns.join('  '),...cells.map(v=>v[1].join('  ')),qualify,
     T('每单净贡献 '+ratio('unit')+'，B 每批额外成本 '+ratio('cost')+'。','Contribution per job '+ratio('unit')+', extra B cost per batch '+ratio('cost')+'.'),
     amount+'  '+c.avg,example,$('handoff').textContent,T('按有权使用的匿名计数复核。未核对任务原件或现场可行性。不构成验收签发。','Anonymous counts only. No independent check of matching or site feasibility. No sign-off.'),'tryu-ai.github.io/robot-queue-replay/fleet/')
   note=out.join('\n')+'\n';$('note').disabled=false;$('print').disabled=false
 }catch(e){
   const [msg,row]=String(e.message).split(' ')
   const errors={
     count:T('请输入 1 至 10,000 批。','Use 1–10,000 batches.'),length:T('输入超过 600,000 字符。','Limit 600,000 characters.'),
     header:T('首行请使用三列或七列示例表头。','Use the three- or seven-column example header.'),
     row:T('第 '+row+' 行格式有误。使用英文逗号，数字间不要留空格。','Invalid row '+row+'. Use commas and no spaces.'),
     limit:T('第 '+row+' 行数量超限，或完单、待接峰值超过该批总数。','Out of bounds at row '+row+'. Completions and queue cannot exceed offers.'),
     price:T('金额须为非负数，整数至多 8 位，小数至多 2 位。','Costs must be nonnegative. At most 8 whole and 2 decimal digits.'),
     cutoff:T('利用率上限要大于零，待接峰值须为 0 至 100 万的整数。','Use a positive busy limit and a peak from 0 to 1,000,000.'),
     percentage:T('百分比须为 0 到 100，最多两位小数。','Percentages must be 0–100 with up to two decimals.')
   }
   err.textContent=errors[msg]||T('输入无效。','Invalid input.');err.hidden=false
   put('cash',T('请先修正输入。','Correct the inputs to compare.'))
 }
}
let revision=0
function putRows(text,kind='custom',context=''){
 revision++;localSource=kind;localContext=context;$('input').value=text;local()
}
const fields=['unit','cost','floor','busy','peak']
function restore(reset=false){
 for(const id of fields)if(reset||!val(id))$(id).value=$(id).defaultValue
}
function usePair(alt){
 restore()
 const context=alt?['C/D',val('wGroup'),val('wRate')+'/h',val('wRule'),val('wCount'),'unassigned → assigned','30 min']:[val('group'),val('rate')+'/h',val('policy'),[4,8,12,16][num('base')]+' → '+[4,8,12,16][num('choice')],val('minute')+' min']
 if(alt)context.splice(0,2,val('wGroup')==='3'?'C':'D')
 if(!alt)context[0]=({'1':'101-132','2':'201-232',both:'101-132 + 201-232'})[context[0]]
 putRows(judge.text(alt?batchB:batchA),'test',context.join(' · '))
 $('local').scrollIntoView({block:'start'})
}
$('input').oninput=()=>{revision++;localSource='custom';local()}
for(const id of ['floor','busy','peak','unit','cost'])$(id).oninput=local
$('file').onchange=async()=>{
 const file=$('file').files[0];$('file').value='';if(!file)return
 const stamp=++revision
 try{
   if(file.size>600000)throw Error('size')
   const body=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
   if(stamp!==revision)return
   putRows(body)
 }catch{
   if(stamp!==revision)return
   putRows('');$('bad').hidden=false
   put('bad',T('未加载。只接收 600,000 字节以内的 UTF-8 CSV。','Not loaded. Use UTF-8 CSV up to 600,000 bytes.'))
 }
}
$('fiction').onclick=()=>{restore(true);putRows(fixture,'fixture')}
$('clear').onclick=()=>{for(const k of fields)$(k).value='';putRows('');$('requirements').tBodies[0].replaceChildren()}
$('downloadExample').onclick=()=>download('fictional-pairs.csv',fixture,'text/csv')
$('sample').onclick=()=>download('simulated-fleet-pair.csv',judge.text(batchA),'text/csv')
$('sample2').onclick=()=>download('simulated-waiting-pair.csv',judge.text(batchB),'text/csv')
$('take').onclick=()=>usePair(false)
$('take2').onclick=()=>usePair(true)
$('note').onclick=()=>{if(note)download('batch-comparison.txt',note)}
$('print').onclick=()=>{if(note)window.print()}
function language(){
 document.documentElement.lang=zh?'zh-CN':'en'
 document.title=T('加四台车，多做几单？','Four more robots. More jobs?')+' · Robot Queue Replay'
 $('lang-en').setAttribute('aria-pressed',String(!zh));$('lang-zh').setAttribute('aria-pressed',String(zh))
 $('home').href='../index.html#'+(zh?'zh':'en')
 $('sheet').href='review.html#'+(zh?'zh':'en')
 $('sequence').href='../deadline/sequence/index.html#'+(zh?'zh':'en')
 all('[data-zh]').forEach(n=>n.textContent=zh?n.dataset.zh:n.dataset.en)
 all('a:not([href^="#"])').forEach(a=>a.rel='noreferrer noopener')
 $('at').setAttribute('aria-label',T('模拟时间','Simulation time'));$('speed').setAttribute('aria-label',T('播放速度','Playback speed'))
 for(const i of [0,1])$('canvas'+i).setAttribute('aria-label',T('模拟车队 ','Simulated fleet ')+'AB'[i])
 const rules=['traffic','baseline'].map(r=>[r,ruleName(r)])
 for(const id of ['policy','wRule'])opts(id,rules)
 opts('group',[['both',T('合计 64 批','All 64')],[1,T('101–132','101–132')],[2,T('201–232','201–232')]])
 opts('minute',Array.from({length:16},(_,j)=>[15+j,T((15+j)+' 分钟',(15+j)+' min')]),30)
 for(const [i,id] of ['base','choice'].entries())opts(id,[4,8,12,16].map((n,k)=>[k,robot(n)]),i+2)
 put('studyIntro',T('选两种规模，每批都用完全相同的订单。两组各 32 批。上面的回放只取第一批。先到先行和协调通行是模拟器的两套规则。','Pick two sizes. Each pair gets identical jobs. Two blocks of 32 streams. The fleet-size replay shows the first. First come and Ordered passage are the simulator’s two policies.'))
 put('singleRun',T('第一批有个陷阱。切换到先到先行，再跳到 30 分钟，16 台会以 9 比 4 领先。但把同一规则放到 64 批里，16 台有 46 批落后。', 'Try First come, then jump to 30 minutes. The 16-robot fleet wins the first example 9 to 4, yet finishes behind in 46 of 64 batches under that rule.'))
 put('waitIntro',T('在原路网外加 16 条支路。先不指定用途，再把它们设为空车等候位。车队和到单不变。比较相同布局里的变化，同时保留原布局作对照。','Add 16 spurs. Compare them without and with an idle-waiting assignment. Hold the fleet and orders constant. Keep the original layout for comparison.'))
 put('parkingMethod',T('在 640 对原图和未指定用途的比较里，34 对的逐分钟完单数发生变化。每 4 秒抽样，这 34 对都观察到车辆进入支路。','In 34 of 640 matched comparisons, adding unassigned spurs changed the minute-by-minute completion counts. Vehicles appeared on spurs in all 34, sampled every four seconds.'))
 put('localIntro',T('只用有权使用的匿名数字。同一批内，两边必须有相同任务和统计时间。不要填客户、设备或订单标识。浏览器本地计算。','Use authorized anonymous counts only. Same jobs and time window on each side per batch. No customer names, device or order identifiers. Runs in the browser.'))
 put('pairsNote',T('三列依次为到单数、A 完单数、B 完单数。七列版再加 A、B 利用率百分数和 A、B 待接峰值。无期初积压。1 至 10,000 行，每批 1 至 100 万单。','Three columns for offered, A done and B done. Seven add A and B utilization in percent, then their peak unassigned counts. No starting backlog. 1–10,000 rows, 1–1,000,000 offers each.'))
 put('inputLabel',T('三列表头','Basic header')+'　'+judge.basic)
 put('unitLabel',T('每单净贡献','Contribution / job'));put('costLabel',T('B 每批额外成本','Added B cost / batch'))
 put('gIntro',T('默认值仅为示例。在比较前确定利用率的定义、分母、采样和排队口径。上面的模拟配对只带完单数。','Defaults are examples. Define utilization, its denominator, sampling and queue counting before comparison. Simulated pairs above include counts only.'))
 put('handoff',T('提前约定订单范围和到达顺序、班次时长、是否接收尾单、起点和终点、重试与报废处理、是否算人工接管、启动位置、空车等候和充电规则、同时运行的其他业务、利用率及队列定义。重复测试每个方案。导出记录仅含汇总和假设。','Agree on job scope and order, shift length, late arrivals, start and completion events, retries, failures, manual help, start positions, idle movement, charging, other work, utilization and queue definitions. Repeat each proposal. Saved notes contain summaries and assumptions only.'))
 const el=$('caveats');el.replaceChildren()
 const copy=zh?[
 '主实验 2,688 次，追加 1,920 次。共 416 条不同订单流在多种配置中反复使用。全部来自一个简化路网及其支路变体，不能当成 4,608 个真实仓库。',
 '事先选定的主比较是每小时 300 单、先到先行、观察至 30 分钟。16 台相对 12 台在 101–132 和 201–232 两组平均少做 9.59 和 15.38 单。协调通行下分别少 3.44 和 3.81 单。不能由此推断实际车越多越慢。',
 '延长窗口、启用其他规则、设置等候位、引入其他路网或改变任务都可能改变结论。两种规模的初始车位存在差异。未包含长期充电、换班、故障维修、人工或厂房造价。不能据此采购、认证或控制设备。',
 '位置每 0.25 秒采样，坐标和方向经取整及插值，仅作回放。到单和完成按时间段归入，恰好在 15 分钟完成的单计入下一段。没有上传或分析脚本。打开网站会向托管方发起普通请求。需要隔离时下载单个 HTML 离线打开。'
 ]:[
 '2,688 primary and sensitivity runs plus 1,920 follow-ups. The same 416 distinct job streams were reused across configurations. One synthetic grid and a variation with spurs, not 4,608 sites.',
 'Planned contrast at 300 jobs/hour after 30 minutes under First come. Adding four to twelve averaged 9.59 and 15.38 fewer completions in blocks 101–132 and 201–232. Under Ordered passage it averaged 3.44 and 3.81 fewer. This cannot establish a general relationship.',
 'Windows, policy, waiting, layout and task mix can change the answer. Starting positions differ with fleet size. No long-term charging model, staffing, maintenance or floor-space costs. No purchasing, certification or robot control decisions.',
 'Poses sampled every quarter second, rounded and interpolated for display. Jobs finished at exactly minute 15 count in the next period. No uploads or analytics. A hosted visit makes an ordinary request. Open the HTML offline for isolation.'
 ]
 copy.forEach(t=>paragraph(el,t))
 setMode(mode);button();comparison();setWait();local()
}
for(const k of ['zh','en'])$('lang-'+k).onclick=()=>{
 zh=k==='zh';try{history.replaceState(null,'','#'+k)}catch{}language()
}
$('input').value=fixture
language()
if(!matchMedia('(prefers-reduced-motion: reduce)').matches)play(true)

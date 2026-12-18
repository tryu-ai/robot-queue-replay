'use strict';
const $=id=>document.getElementById(id), put=(id,x)=>{$(id).textContent=x};
const dict={
  how:['Method','看方法'],
  intro:['Robot operations   /   Interactive study','机器人运营　/　交互实验'],
  heading:['One operator, six robots?','一个人能照看六台机器人吗？'],
  lede:['At 11.4% recorded hands-on time, six lanes look like 68.5% of one person’s time. Then two requests arrive together. Explore the queue with 6,408 recorded segments on simulated lanes.','记录中人工控制占 11.4%。按平均数算，六条作业线需要一人约 68.5% 的时间。如果同时请求接管呢？用 6,408 段真实片段模拟排队。'],
  baseStudy:['Six simulated lanes · waits over 5 s','六条模拟作业线 · 等待超过 5 秒的请求'],
  band:['1 vs 2 helpers · median of 100 shuffles · no extra time','1 人与 2 人 · 100 次重排的中位数 · 无额外耗时'],
  tape:['Replay robots','模拟机器人'],burst:['Burst vs even','请求扎堆'],own:['Local CSV','本地 CSV'],
  scenario:['Change the shift','调整场景'],reset:['Reset','重置'],
  task:['Recorded task','片段来源'],lanes:['Simulated lanes','模拟作业线数量'],
  burstNote:['Seven requests, six seconds each, 60 seconds between first and last arrival. Change only the timing.','7 次请求，每次 6 秒，首尾相隔 60 秒。只改变它们出现的时间。'],
  compressed:['In bursts','扎堆到达'],even:['Evenly spaced','均匀到达'],
  only:['Two anonymous columns only. Relative arrival and service duration in seconds. Up to 50,000 rows, 2 MB. No IDs or real timestamps.','仅限两列匿名数字。相对到达时间和处理时长，单位秒。最多 5 万行、2 MB。请勿输入标识符或真实时间戳。'],
  sample:['Sample CSV ↓','下载示例 ↓'],choose:['Open CSV','选择文件'],paste:['Or paste CSV','或粘贴 CSV'],apply:['Run locally','本机计算'],clear:['Clear','清除'],
  poolA:['A · helpers','A · 人数'],poolB:['B · helpers','B · 人数'],cut:['Wait above','等候超过'],setup:['Handoff per job','每次交接耗时'],
  gap:['Between episodes','每组之间休息'],shuffle:['Shuffle order','重排编号'],
  privacy:['Local calculation. No uploads, cookies or trackers.','本机计算，无上传、跟踪或 Cookie。'],
  held:['Local only','仅在本地'],empty:['How often would your requests wait?','换成你的请求，会有多少等待？'],
  example:['Use elapsed seconds from a common start and the time spent serving each request. Do not use service start as arrival time, or include queue time in service. The first arrival is shifted to zero.','用统一起点后的秒数记录到达时刻。处理时长只计实际服务，不含排队。不要把开始服务当成到达。首个请求会平移到零秒。'],
  loadsample:['Try seven fictional requests','先试 7 条虚构请求'],export:['Export counts ↓','导出汇总 ↓'],
  peek:['A · a close look','A · 局部回放'],waiting:['Waiting','等待'],busy:['In service','处理中'],
  compare:['All results and total waiting time','查看完整对比与累计等待'],
  seconds:['Wait ends when a helper starts. Handoff adds time to service. Total wait adds all request delays. Elapsed time ends when the final lane or request finishes.','等到有人开始处理即停止计时。交接占用处理时间。累计等待加总所有请求的等候，完工耗时计到最后一条作业线或最后一个请求结束。'],
  money:['What would make B pay for itself?','多付钱选 B，怎样才能回本？'],
  budget:['Extra cost for this run','整批新增成本'],
  calc:['Enter the full cost difference, including any extra work. Divide it by the total hours of waiting avoided. Only use this if each waiting hour costs money independently.','输入整批新增的全部成本，除以减少的累计等待小时数。仅适用于各次等待的损失可独立相加的情况。'],
  one:['01 / Replay','01 / 回放方式'],two:['02 / Boundaries','02 / 适用边界'],three:['03 / Provenance','03 / 数据来源'],
  why:['An average hides a queue','平均数看不到拥堵'],
  whyText:['We shuffle episodes and deal them across lanes. Each lane pauses when it needs a helper, shifting its later requests. First come, first served. Ties go to the lower lane number. No preemption.','将片段组打乱后轮流分给各线。需要接管时本线停下等候，之后的请求随之顺延。先到先服务，同时到达按作业线编号，不中断正在处理的请求。'],
  whyText2:['The headline is fixed at six lanes, one vs two helpers, zero handoff and reset time. The controls show one specific ordering. All waits include zeros. Five seconds is an example threshold.','页首固定为六线、一人与两人、交接和组间间隔均为零的汇总。下方显示一次具体重排。等待分布包含零。5 秒是示例阈值。'],
  scopeTitle:['Limits on interpretation','模拟的适用范围'],
  caution:['These episodes were selected for intervention. Their clocks are separate. Actual intervention rates, correlated incidents, operator attention, breaks and safety limits require site data. No real-time control or staffing advice.','数据偏向需要接管的情形，各片段组没有统一时钟。现场接管率、共同故障、注意力、休息和安全限制都需实地验证。仅供离线比较，不提供生产排班或控制建议。'],
  scopeOwn:['CSV and the timing demo use fixed arrivals. Changing staffing leaves those arrivals unchanged. This differs from the robot replay.','CSV 和时序示例固定每条请求的到达时刻。改变人数不会移动后续到达时间。机器人回放则会顺延。'],
  source:['Traceable inputs','可复验的输入'],
  credit:['3,347 episodes from BodenAI RW-RL-HIL, a subset of RW-RL by Boden Intelligence, Junpu Innovation Center and MINT Lab at SJTU. We converted 15 Hz ranges to durations, then simulated new timelines.','3,347 组片段来自 BodenAI 发布的 RW-RL-HIL。母集 RW-RL 由 Boden Intelligence、Junpu Innovation Center 和MINT Lab（SJTU） 提供。我们把 15 Hz 区间换算为时长，再模拟新的时间线。'],
  report:['Study ↗','研究记录 ↗'],footer:['Independent study with AI assistance. External links open only on click.','独立实验，AI 辅助完成。外链只在点击后打开。']
};
let zh=location.hash==='#zh'||(!location.hash&&navigator.language.toLowerCase().startsWith('zh'));
let mode='tape', compressed=true, imported=null, run=null, lastMsg='', rev=0;
const T=(en,cn)=>zh?cn:en;
const num=(n,d=1)=>n.toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d});
const plain=n=>n.toLocaleString('en-US',{maximumFractionDigits:3});
const percent=(n,d=1)=>n>0&&n<10**-d?'<'+num(10**-d,d)+'%':n<100&&n>100-0.5*10**-d?'>'+num(100-10**-d,d)+'%':num(n,d)+'%';
const E=(name,txt,cls='')=>{let x=document.createElement(name);x.className=cls;x.textContent=txt;return x};
const pick=(id,values,label,initial)=>{
 const x=$(id),v=x.value||String(initial);
 x.replaceChildren(...values.map(k=>new Option(label(k),k)));
 x.value=values.map(String).includes(v)?v:String(initial)
};
const val=id=>Number($(id).value), set=(id,v)=>$(id).value=String(v);
const series=(n,begin=1)=>Array.from({length:n},(_,i)=>i+begin);
function localize(){
 document.documentElement.lang=zh?'zh-Hans':'en';
 document.title=T('One operator, six robots?','一个人能照看六台机器人吗？')+' · Robot Queue Replay';
 document.querySelectorAll('[data-i]').forEach(x=>x.textContent=dict[x.dataset.i][Number(zh)]);
 put('language',T('中文','English'));
 put('deadline',T('Also try · 99.2% successful but only 80.9% on time →','另一项实验 · 成功率 99.2%，为什么准时成功率只有 80.9%？→'));
 $('deadline').href='deadline/index.html'+(zh?'#zh':'#en');
 put('carts',T('219 parts in place. How many clean carts? →','219 件放对了。哪几车全程顺利？ →'));
 $('carts').href='carts/'+(zh?'zh/':'')+'index.html';
 put('hour',T('Every minute checked. One whole hour missed? →','每分钟查一次，怎么还会漏掉一小时？ →'));
 $('hour').href='hour/'+(zh?'zh/':'')+'index.html';
 put('fleet',T('12 vs 16 · Replay both fleets on the same orders →','12 台对 16 台 · 同一批订单，两支车队并排回放 →'));
 $('fleet').href='fleet/index.html'+(zh?'#zh':'#en');
 $('modes').setAttribute('aria-label',T('Data source','数据来源'));
 pick('task',series(DATA.tasks.length+1,0),i=>i?(DATA.tasks[i-1][zh?'zh':'en']+' · '+DATA.tasks[i-1].tapes.length):T('All nine tasks · 3,347','全部九项 · 3,347'),0);
 for(const id of ['poolA','poolB'])pick(id,series(12),x=>String(x),id==='poolA'?1:2);
 const sec=n=>n+T(' s',' 秒');
 pick('gap',[0,5,10,15,30,60],sec,0);pick('pad',[0,1,2,3,5,10,20],sec,0);pick('limit',[0,1,2,3,5,10,15,30,60,120],sec,5);
 pick('seed',series(100),n=>'#'+n,1);
 refresh()
}
function burstText(burst){return 'arrival_s,service_s\n'+(burst?[0,0,0,30,30,30,60]:[0,10,20,30,40,50,60]).map(t=>t+',6').join('\n')}
function duration(t,rate){
  const s=t/rate;
  if(s<60)return (s>0&&s<.01?'<0.01':plain(Math.round(s*100)/100))+T(' s',' 秒');
  if(s<3600)return num(s/60,2)+T(' min',' 分');
  return num(s/3600,2)+T(' h',' 小时')
}
function stat(x,rate,tag,helpers){
 const card=E('div','','stat'),value=x.requests?x.over/x.requests*100:0;
 const h=T(helpers+(helpers===1?' helper':' helpers'),helpers+' 人');
 const meter=E('div','','meter'),bar=E('i','');
 bar.style.width=value+'%';meter.append(bar);
 card.append(E('small',tag+' · '+h),E('strong',x.requests?percent(value):'—'),E('small',plain(x.over)+' / '+plain(x.requests)+T(' requests',' 次请求')),E('small','P95  '+duration(x.p95,rate)),meter);
 return card
}

function trace(x,hz,n){
 const trace=$('trace');trace.replaceChildren();
 if(!x.requests){put('traceNote',T('No requests.','没有请求。'));return}
 let anchor=x.jobs[0];
 for(const j of x.jobs)if(j.start-j.at>anchor.start-anchor.at)anchor=j;
 const delay=anchor.start-anchor.at;
 const width=Math.max(hz*60,Math.ceil((anchor.end-anchor.at)*1.28));
 const t0=Math.max(0,Math.min(Math.floor(anchor.at-.12*width),x.span-width)),t1=t0+width;
 let tracks=[];
 const fixed=mode!=='tape';
 if(fixed){
   const visible=x.jobs.filter(j=>j.end>t0&&j.at<t1);
   const k=visible.indexOf(anchor);
   const first=Math.max(0,Math.min(k-2,visible.length-6));
   tracks=visible.slice(first,first+6).map(j=>['#'+(j.serial+1),[j]])
 }else{
   tracks=series(n,0).map(l=>[T('L','线 ')+(l+1),x.jobs.filter(j=>j.lane===l&&j.end>t0&&j.at<t1)])
 }
 for(const [label,jobs] of tracks){
   const row=E('div','','lane'),strip=E('div','','stripe');
   row.append(E('span',label),strip);trace.append(row);
   function piece(a,b,cls){
     const lo=Math.max(t0,a),hi=Math.min(b,t1);
     if(hi<=lo)return;
     const item=E('span','',cls);
     item.style.left=(lo-t0)/width*100+'%';item.style.width=(hi-lo)/width*100+'%';
     item.title=(cls==='busy'?T('Service ','处理 '):T('Wait ','等待 '))+duration(b-a,hz);
     strip.append(item)
   }
   for(const j of jobs){piece(j.at,j.start,'queue');piece(j.start,j.end,'busy')}
 }
 const scale=E('div','','scale');
 for(const f of [0,.5,1])scale.append(E('span','+'+duration(f*width,hz)));trace.append(scale);
 const w=duration(delay,hz),t=duration(t0,hz);
 const base=fixed?T('Up to six requests near the longest wait, numbered by input row.', '最长等待附近的至多 6 次请求，按输入数据行编号。'):T('Each row is one simulated lane.','每行是一条模拟作业线。');
 put('traceNote',base+' '+T('Window starts at '+t+'. Longest wait '+w+'.','窗口从 '+t+' 开始。最长等候 '+w+'。'))
}
function table(a,b,hz){
  const table=$('table');table.replaceChildren();
  const titles=document.createElement('thead'),head=E('tr',''),body=E('tbody','');
  for(const name of [T('Measure','指标'),'A','B'])head.append(E('th',name));
  titles.append(head);table.append(titles,body);
  const summaries=[
    [T('Requests with any wait','发生等待'),x=>plain(x.jobs.filter(j=>j.start>j.at).length)],
    [T('P95 wait','第 95 百分位等待'),x=>duration(x.p95,hz)],
    [T('Longest wait','最长等待'),x=>duration(x.worst,hz)],
    [T('Sum of all waits','累计等待'),x=>duration(x.wait,hz)],
    [T('Total helper time','合计处理时间'),x=>duration(x.busy,hz)],
    [T('Elapsed, unlimited helpers','无限人手下耗时'),x=>duration(x.base,hz)],
    [T('Elapsed, simulated','模拟完工耗时'),x=>duration(x.span,hz)],
    [T('Longer than unlimited','比无限人手多用时'),x=>x.base?percent(100*(x.span-x.base)/x.base):'—']
  ];
  for(const [name,fn] of summaries){const row=E('tr','');row.append(E('td',name),E('td',fn(a)),E('td',fn(b)));body.append(row)}
}
function budget(){
 if(!run)return;
 const {a,b,hz}=run,saved=(a.wait-b.wait)/hz/3600;
 const cost=val('cost');
 if(saved<=0){put('value',T('B saves no total wait here.','此时 B 没有减少累计等待。'));return}
 const clock=duration(a.wait-b.wait,hz);
 if(!$('cost').value||!$('cost').checkValidity()||!Number.isFinite(cost)){put('value',T('Avoided wait: '+clock,'减少累计等待 '+clock));return}
 const money=cost/saved,v=money>0&&money<.01?'<0.01':num(money,2);
 put('value',T('Break-even ≈ '+v+' per hour of wait avoided','每减少一小时等待约需值 '+v+' 才能回本'))
}
function refresh(){
 const tape=mode==='tape',isCsv=mode==='own',has=!isCsv||!!imported;
 for(const x of document.querySelectorAll('[data-mode]'))x.setAttribute('aria-pressed',String(x.dataset.mode===mode));
 for(const key of ['tape','burst','own'])$(key+'Controls').hidden=mode!==key;
 $('tapeTail').hidden=!tape;$('full').hidden=!has;$('empty').hidden=has;
 $('even').setAttribute('aria-pressed',String(!compressed));$('compressed').setAttribute('aria-pressed',String(compressed));
 const lanes=val('lanes'),seed=val('seed'),gap=val('gap'),pad=val('pad'),cut=val('limit'),ha=val('poolA'),hb=val('poolB');
 put('laneValue',lanes);
 const hz=tape?15:1000;
 const label=lastMsg===''?'':lastMsg==='ok'?T('Valid anonymous timing data.','已读取两列时间数字。'):lastMsg==='edit'?T('Apply edits to see results.','请重新计算以使用修改后的输入。'):lastMsg==='size'?T('Use 1–50,000 rows, up to 2 MB.','仅允许 1–50,000 行，最多 2 MB。'):lastMsg==='overflow'?T('Total wait exceeds exact range. Split into smaller periods.','累计等待超过精确计算范围，请按时段拆分。'):lastMsg==='header'?T('Required header: arrival_s,service_s','表头须为 arrival_s,service_s'):lastMsg.startsWith('line ')?T('Check line '+lastMsg.slice(5)+'. Up to 3 decimals.','请检查第 '+lastMsg.slice(5)+' 行。小数最多 3 位。'):T('Unable to read this file.','无法读取该文件。');
 put('validation',label);$('mini').hidden=!has;
 if(!has){run=null;put('tips',T('Arrival 0–31 days. Service >0 to 24 hours. Enter seconds with up to three decimals.','到达时间为 0 至 31 天内，处理时长大于 0 且至多 24 小时。以秒输入，最多三位小数。'));return}
 const tid=val('task');
 const src=tape?(tid?DATA.tasks[tid-1].tapes:DATA.tasks.flatMap(r=>r.tapes)):isCsv?imported:Replay.parseCsv(burstText(compressed));
 const calc=h=>tape?Replay.closed(src,lanes,h,pad*hz,cut*hz,gap*hz,seed):Replay.fixed(src,h,pad*hz,cut*hz);
 let a,b;
 try{a=calc(ha);b=calc(hb)}
 catch(e){
   if(e.message!=='overflow'||!isCsv)throw e;
   imported=null;lastMsg='overflow';refresh();return
 }
 run={a,b,hz,ha,hb,lanes,seed,gap,pad,cut,tid};
 put('mini',T('Over '+cut+'s','超过 '+cut+' 秒')+'　A '+percent(100*a.over/a.requests)+' → B '+percent(100*b.over/b.requests));
 const id=tape?T('Simulated · order #','模拟 · 重排 #')+seed+' · '+plain(src.length)+T(' episodes',' 组'):isCsv?T('Local · fixed arrivals','本地 · 到达固定'):T('Fictional · fixed arrivals','虚构 · 到达固定');
 put('context',id);
 put('outTitle',T('Requests waiting over '+cut+' s','等待超过 '+cut+' 秒的请求'));
 $('stats').replaceChildren(stat(a,hz,'A',ha),stat(b,hz,'B',hb));
 const s1=T('A and B use the same work. P95 is the 95th percentile wait, including zeros.','两组处理同一批工作。P95 为包含零等待在内的第 95 百分位数。');
 put('scope',T('Total wait: ','累计等待 ')+duration(a.wait,hz)+' → '+duration(b.wait,hz)+T('. ','。')+s1);
 const baseline=tape?a.busy*lanes/a.nominal:0;
 put('tips',tape?T('Before queuing, average demand equals '+num(baseline,3)+' helpers. An episode is a recorded attempt. Simulated lanes pause while waiting.','排队前，名义平均需求相当于 '+num(baseline,3)+' 人。每组是一次记录的尝试。模拟作业线在排队时暂停。'):T('Service takes '+duration(a.busy,hz)+' in total. Requests with identical times follow input order.','合计处理用时 '+duration(a.busy,hz)+'。同时到达时按输入顺序处理。'));
 trace(a,hz,lanes);table(a,b,hz);budget()
}

function saveCsv(text,name){
 const href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.download=name;a.href=href;a.click();setTimeout(()=>URL.revokeObjectURL(href),4000)
}
function wipe(){
 rev++;imported=null;run=null;lastMsg='';$('file').value='';$('raw').value='';$('cost').value='';
 $('trace').replaceChildren();$('table').replaceChildren();$('stats').replaceChildren();
 for(const id of ['mini','value','traceNote','context','scope','tips','validation'])put(id,'')
}
function enter(m){
 if(m!==mode){wipe();mode=m}
 refresh()
}
function apply(){
 rev++;imported=null;
 try{imported=Replay.parseCsv($('raw').value);lastMsg='ok'}
 catch(e){lastMsg=String(e.message)}
 refresh()
}
function reset(){
 wipe();
 for(const [k,v] of Object.entries({lanes:6,task:0,limit:5,pad:0,seed:1,poolA:1,poolB:2,gap:0}))set(k,v);
 compressed=true;refresh()
}
for(const x of document.querySelectorAll('[data-mode]'))x.onclick=()=>enter(x.dataset.mode);
for(const x of document.querySelectorAll('select,#lanes'))x.addEventListener('input',refresh);
$('cost').addEventListener('input',budget);
$('language').onclick=()=>{zh=!zh;try{history.replaceState(null,'',zh?'#zh':'#en')}catch{}localize()};
$('how').addEventListener('click',e=>{e.preventDefault();$('method').scrollIntoView()});
$('apply').onclick=apply;
$('raw').oninput=()=>{rev++;imported=null;lastMsg='edit';refresh()};
$('defaults').onclick=reset;$('wipe').onclick=()=>{wipe();refresh()};
$('compressed').onclick=()=>{compressed=true;refresh()};
$('even').onclick=()=>{compressed=false;refresh()};
$('choose').onclick=()=>$('file').click();
$('sample').onclick=()=>saveCsv(burstText(true)+'\n','timing-sample.csv');
$('loadsample').onclick=()=>{$('raw').value=burstText(true);apply()};
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 wipe();const seq=rev;refresh();
 try{
   if(f.size>2000000)throw Error('size');
   const s=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
   if(seq!==rev)return;
   $('raw').value=s;apply()
 }catch(err){if(seq!==rev)return;lastMsg=err.message==='size'?'size':'file';refresh()}
};
$('csv').onclick=()=>{
 if(!run)return;
 const {a,b,hz,ha,hb,lanes,seed,gap,pad,cut,tid}=run,tape=mode==='tape';
 const data=[['scenario','source','task_id','lanes','seed','gap_s','handoff_s','threshold_s','helpers','requests','over','p95_s','max_s','total_wait_s','service_s','elapsed_s','unlimited_s','ticks_per_s']];
 for(const [label,x,n] of [['A',a,ha],['B',b,hb]]){
   data.push([label,tape?'simulated':mode==='own'?'fixed_local':compressed?'burst':'even',tape?tid:'',tape?lanes:'',tape?seed:'',tape?gap:'',pad,cut,n,x.requests,x.over,...['p95','worst','wait','busy','span','base'].map(k=>(x[k]/hz).toFixed(4)),hz])
 }
 saveCsv(data.map(r=>r.join(',')).join('\r\n')+'\r\n','queue-summary.csv')
};
window.addEventListener('pagehide',()=>{wipe();refresh()});
window.addEventListener('pageshow',e=>{if(e.persisted){wipe();refresh()}});
localize();

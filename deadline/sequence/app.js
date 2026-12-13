'use strict';
const $=id=>document.getElementById(id);
const put=(k,s)=>$(k).textContent=s;
const node=(tag,text='',cls='')=>{const elem=document.createElement(tag);elem.textContent=text;if(cls)elem.className=cls;return elem};
const fmt=n=>n.toLocaleString('en-US'), sec=t=>Number((t/100000).toFixed(5)).toString(),pct=(v,b)=>b?(100*v/b).toFixed(1)+'%':'—';
let zh=location.hash==='#zh'||location.hash!=='#en'&&navigator.language.startsWith('zh');
let own=false,input=null,problem=null,last=null,current=null,epoch=0;
const l=(a,b)=>zh?b:a;
const faults={
 size:['File over 3 MB.','超过 3 MB。'],header:['Use the example header, unchanged.','使用示例的完整表头。'],
 count:['Use 1 to 30,000 rows.','应有 1 至 30,000 行。'],columns:['Use seven cells and no quotes.','请用七列纯文本，不要引号。'],
 kind:['Group must be 1–99 and kind T or X.','组号 1 至 99，类别 T 或 X。'],
 clock:['Check times and order. Use up to 3 decimals.','检查时间和顺序，最多三位小数。'],outcome:['T needs 1 or 0. Leave X deadline and outcome blank.','T 的结果需为 1 或 0，X 的截止与结果须留空。'],
 overlap:['Overlapping or out of order in this group.','同一组内时间重叠或未排序。'],targets:['Include a target row.','至少需要一行目标任务。'],read:['Cannot read UTF-8.','无法读取，请用 UTF-8。']};
const modes=()=>[l('A · Fixed starts','A · 起点都不动'),l('B · Targets may move','B · 目标可提前'),l('C · Support may move too','C · 辅助也可提前')];
const units=()=>l(' s',' 秒');
function lang(){
 document.documentElement.lang=l('en','zh-Hans');
 document.title=l('Who gets the time you save?','省下的时间，下一单用得上吗？')+' · Robot Queue Replay';
 document.querySelectorAll('[data-en]').forEach(a=>a.textContent=l(a.dataset.en,a.dataset.zh));
 $('parent').href=$('back').href='../index.html'+l('#en','#zh');
 put('lang',l('中文','English'));
 $('lab').setAttribute('aria-pressed',String(!own));$('file').setAttribute('aria-pressed',String(own));
 $('local').hidden=!own;$('only').hidden=own;$('source').hidden=own;
 put('lead',own?l('Find out which deadlines depend on a previous job. Use an invented example first.','哪些任务能否准时，取决于前面的工作？先用虚构样例试一遍。'):l('One mobile robot, nine lab shifts and 1,038 kit requests. 190 succeeded late. How many would finish on time if each step took less time?','一台移动机器人、九个实验班次、1,038 笔配送。其中 190 笔成功但超期。每一步耗时缩短，能救回多少单？'));
 put('subject',own?l('Successful target durations','成功目标的时长'):l('Within successful kit jobs','成功配送的步骤'));
 render();
}
function render(){
 const data=own?input:TRACE.rows;
 $('results').hidden=!data;
 $('status').className=problem?'warn':'';
 put('status',problem?((problem.line?l('Row ','第 ')+problem.line+l('. ',' 行。'):'')+l(...faults[problem.error])+l(' No rows loaded.',' 没有载入任何行。')):own&&data?l('Read '+fmt(data.length)+' rows.','已读 '+fmt(data.length)+' 行。'):'');
 if(!data){last=null;$('timeline').replaceChildren();$('columns').replaceChildren();for(const k of ['baseline','case','which','message','denom'])put(k,'');return}
 const cut=+$('cut').value,part=own?0:+$('part').value;
 const s=last=Sequence.simulate(data,cut,part);
 put('pct',cut+'%');
 put('selection',own?l('Local CSV · Whole target intervals','本地 CSV · 目标整段'):l('Lab · ','公开数据 · ')+$('part').selectedOptions[0].textContent);
 put('baseline',l(fmt(s.on)+' of '+fmt(s.n)+' originally on time. '+fmt(s.n-s.ok)+' failed. Outcomes stay fixed.','原本 '+fmt(s.on)+' / '+fmt(s.n)+' 单准时，失败 '+fmt(s.n-s.ok)+' 单。保持结果不变。'));
 put('denom',l('Extra on-time jobs　/　'+fmt(s.late)+' late successes','多准时几单　/　原有 '+fmt(s.late)+' 单成功但超期'));
 const out=$('columns');out.replaceChildren();
 modes().forEach((title,i)=>{
  const row=node('div','','result'),rail=node('div','','rail'),fill=node('div','','fill');
  fill.style.width=(s.late?100*s.gained[i]/s.late:0)+'%';rail.append(fill);rail.setAttribute('aria-hidden','true');
  const total=s.on+s.gained[i],ratio=pct(total,s.n);
  const txt=l(fmt(total)+' on time ('+ratio+') · '+fmt(s.rescued[i])+' saved among '+fmt(s.lateFirst)+' already late at start','合计 '+fmt(total)+' 单准时（'+ratio+'） · 原本开工时已迟的 '+fmt(s.lateFirst)+' 单中救回 '+fmt(s.rescued[i])+' 单');
  row.append(node('h3',title),node('b','+'+fmt(s.gained[i])),rail,node('span',txt,'tiny'));out.append(row)
 });
 const a=s.gained[1]-s.gained[0],b=s.gained[2]-s.gained[1];
 put('message',s.late?l('B adds '+fmt(a)+' over A. C adds '+fmt(b)+' over B. Check whether support work can actually move.','B 比 A 多 '+fmt(a)+' 单。C 比 B 再多 '+fmt(b)+' 单。先核对辅助工作的起点能不能变。'):l('No successful job was late. Shorter durations cannot resolve a failure here.','本批没有成功但超期的任务。时长缩短无法改变失败的结果。'));
 if(!current||!s.jobs.some(j=>same(j,current)))pick();
 one()
}
function same(j,v){return j.id===v.id&&j.group===v.group}
function pick(){
 if(!last)return;
 const j=(!own&&last.jobs.find(x=>x.group===2&&x.id===70))||last.jobs.find(x=>x.late&&x.times[1][1]>x.due&&x.times[2][1]<=x.due)||last.jobs.find(x=>x.late)||last.jobs[0];
 current={id:j.id,group:j.group}
}
function one(){
 if(!last)return;
 const j=last.jobs.find(r=>same(r,current));
 $('next').disabled=last.jobs.length<2||last.late===1&&j.late;
 put('next',last.late?l('Next late job →','下一笔超期 →'):l('Next job →','下一单 →'));
 const date=own?l('Group ','第 ')+j.group+l('',' 组'):TRACE.labels[j.group-1].replace(' m',l(' AM',' 早班')).replace(' e',l(' PM',' 晚班'));
 const unit=units(),title=date+l(' · Job ',' · 第 ')+j.id+l(' · ',' 单 · ');
 const origin=Math.min(j.ready,j.due),max=Math.max(j.times[0][1],j.due);
 const rel=v=>(v-origin)/(max-origin)*100+'%';
 const ref=own?l('readiness','就绪'):l('release','释放');
 put('which',title+l('Deadline relative to '+ref+' ','截止相对'+ref+'时间 ')+sec(j.due-j.ready)+unit+l('. Times shown relative to the same event.','。以下时间都以同一个事件为零点。'));
 const cards=$('timeline');cards.replaceChildren();
 const names=[l('Recorded','原记录'),'A','B','C'];
 j.times.forEach(([a,b],i)=>{
  const bar=node('div','','bar'),r=node('div','','lane'),v=b-j.due;
  const wait=node('span','','waiting'),run=node('span','','working'),line=node('span','','line');
  wait.style.left=rel(j.ready);wait.style.width=(a-j.ready)/(max-origin)*100+'%';
  run.style.left=rel(a);run.style.width=(b-a)/(max-origin)*100+'%';line.style.left=rel(j.due);
  bar.append(wait,run,line);bar.setAttribute('aria-hidden','true');
  const key=node('div',names[i]);
  const txt=!j.ok?l('Failed','失败'):v===0?l('On the dot','刚好准时'):(v>0?l('Late ','迟 '):l('Early ','早 '))+sec(Math.abs(v))+unit;
  const val=node('strong',txt,!j.ok||v>0?'late':'early');
  key.append(node('small',l('Start ','开始 ')+sec(a-j.ready)+unit));val.append(node('small',l('End ','结束 ')+sec(b-j.ready)+unit));
  r.append(key,bar,val);cards.append(r)
 });
 const extra=j.times[1][0]-j.times[2][0];
 put('case',j.ok?l('B starts '+sec(extra)+' s earlier than A. Its duration rules are identical. C also lets support work start earlier.','B 比 A 提前 '+sec(extra)+' 秒开工。两种情景缩短时长的规则相同。C 还允许辅助工作提前开始。'):l('This job failed. Even an earlier start cannot change its outcome in this replay.','这单失败了。本次重放中即使开工提前也无法改变结果。'));
}
function download(filename,body){
 const a=node('a');a.href=URL.createObjectURL(new Blob([body],{type:'text/csv;charset=utf-8'}));a.download=filename+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1600)
}
function useLocal(change){
 own=change;epoch++;current=input=problem=null;$('upload').value='';$('part').value=0;$('cut').value=20;lang()
}
$('cut').oninput=render;$('part').onchange=render;
$('reset').onclick=()=>{$('cut').value=20;$('part').value='0';render()};
$('startHere').onclick=()=>{pick();one()};
$('next').onclick=()=>{
 const options=last.late?last.jobs.filter(j=>j.late):last.jobs;
 const j=options[(options.findIndex(r=>same(r,current))+1)%options.length];
 current={group:j.group,id:j.id};one()
};
$('lab').onclick=()=>{if(own)useLocal(false)};
$('file').onclick=()=>{if(!own)useLocal(true)};
$('clear').onclick=()=>useLocal(true);
$('lang').onclick=()=>{zh=!zh;location.hash=l('en','zh');lang()};
window.onhashchange=()=>{if(['#en','#zh'].includes(location.hash)){zh=location.hash==='#zh';lang()}};
$('example').onclick=()=>download('sequence-example',Sequence.sample);
$('demo').onclick=()=>{useLocal(true);input=Sequence.csv(Sequence.sample).rows;render()};
$('pick').onclick=()=>$('upload').click();
$('upload').onchange=async()=>{
 const f=$('upload').files[0];if(!f)return;
 const key=++epoch;
 input=current=problem=null;render();
 $('upload').value='';
 let result;
 try{
  result=f.size>3000000?{error:'size'}:Sequence.csv(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()))
 }catch{result={error:'read'}}
 if(key!==epoch||!own)return;
 if(result.error)problem=result;else input=result.rows;
 render()
};
$('save').onclick=()=>{
 if(!last)return;
 const csv=['source,cut_pct,step,case,targets,failed,recorded_on_time,late_successes,extra_on_time,extra_from_late_start'];
 Sequence.modes.forEach((m,i)=>csv.push([own?'local':'MoRoOp',+$('cut').value,own?0:+$('part').value,m,last.n,last.n-last.ok,last.on,last.late,last.gained[i],last.rescued[i]].join(',')));
 download('sequence-counts',csv.join('\n')+'\n')
};
$('print').onclick=()=>window.print();
lang();

'use strict';
let zh=location.hash==='#zh'||(location.hash!=='#en'&&navigator.language.startsWith('zh'));
let privateMode=false,own=null,serial=0,chosen='before',item=0,visible=null,problem=null;
const $=id=>document.getElementById(id);
const say=(en,cn)=>zh?cn:en,t=k=>messages[k][+zh],put=(key,text)=>$(key).textContent=text;
const el=(tag,text='',className='')=>{const h=document.createElement(tag);h.textContent=text;if(className)h.className=className;return h};
const fmt=(v,d=0)=>v.toLocaleString('en-US',{maximumFractionDigits:d});
const pct=(a,b,d=1)=>b?(a*100/b).toFixed(d)+'%':'—';
const sec=v=>fmt(v/1000,5)+say(' s',' 秒');
const dataset=()=>privateMode?own:FIXTURE;
const label=g=>!g?t('all'):privateMode?say('Group ','第 ')+g+say('',' 组'):
  FIXTURE.labels[g-1].replace(' m',say(' morning',' 早班')).replace(' e',say(' evening',' 晚班'));
const tags=()=>({
  ontime:t('on'),before:say('Late by start','开工时已超期'),during:say('Late after start','开工后超期'),failed:t('fail')
});
const opts=()=>({group:Number($('shift').value),grace:Number($('grace').value),cut:Number($('cut').value),mid:$('end').value==='handoff'});
const config=()=>({threshold:Number($('target').value),...opts()});
const options=(key,values)=>{
 const a=$(key),selected=a.value;
 a.replaceChildren(...values.map(([k,s])=>new Option(s,k)));
 if([...a.options].some(i=>i.value===selected))a.value=selected;
};
function localize(){
 document.documentElement.lang=zh?'zh-Hans':'en';
 document.title=t('question')+' · Robot Queue Replay';
 for(const n of document.querySelectorAll('[data-t]'))n.textContent=t(n.dataset.t);
 for(const n of document.links)if(n.protocol==='https:'&&n.origin!==location.origin){n.target='_blank';n.rel='noopener noreferrer'}
 $('back').href=$('home').href='../index.html'+(zh?'#zh':'#en');
 $('sequence').href='sequence/index.html'+(zh?'#zh':'#en');
 put('sequence',say('What if later jobs could start earlier too? Try a separate queue replay →','如果后一单也能提前开工？单独重放整条队列 →'));
 $('sequence').hidden=privateMode;
 put('lang',say('中文','English'));
 $('lab').setAttribute('aria-pressed',String(!privateMode));$('file').setAttribute('aria-pressed',String(privateMode));
 $('local').hidden=!privateMode;
 put('lead',privateMode?say('See which jobs had already run out of time at their recorded start. Counts stay in this tab.','找出哪些作业在记录的开工时刻就已用完时间。数字只留在当前页面内。'):t('lead'));
 options('grace',[0,15,30,60,120,300,900,1800,3600].map(x=>[x,sec(x*1000)]));
 options('target',[90,80,85,95,98,99,100].map(x=>[x,x+'%']));
 const d=dataset();
 const tabs=d?[...new Set(d.rows.map(r=>r[0]))].sort((a,b)=>a-b):[];
 options('shift',[0,...tabs].map(g=>[g,label(g)]));
 const both=!privateMode||!!d?.both;
 options('end',[['end',t('end1')],...(both?[['handoff',privateMode?t('end2'):t('asm')]]:[])]);
 $('end').disabled=!both;
 $('results').hidden=!d;
 $('forget').disabled=!own;
 $('status').className=problem?'error':'';
 const message=problem?(problem.line?say('Row ','第 ')+problem.line+say(' · ',' 行 · '):'')+t('err_'+problem.reason)+say(' File rejected.',' 文件未采用。'):'';
 put('status',message+(own?say(' Loaded rows · ',' 当前已加载 ')+fmt(own.rows.length)+say('',' 行'):''));
 render();
}
function setDefaults(){
 $('shift').value='0';$('end').value='end';$('grace').value='0';$('target').value='90';$('cut').value='50';
 chosen='before';item=0
}
function fillHero(a,cfg){
 const s=BeforeStart.summary(a);
 put('scenario',[privateMode?t('private'):say('Lab','实验数据'),label(cfg.group),$('end').selectedOptions[0].textContent,say('Grace ','宽限 ')+sec(cfg.grace*1000)].join(' · '));
 $('pair').replaceChildren(el('span',s.late?fmt(a.before):'—'),el('span','/ '+fmt(s.late)));
 put('mainPoint',s.late?say('missed the deadline before starting','这些请求在开工前就已超期'):say('No successful jobs finished late','这组没有成功但迟到的请求'));
 put('explain',s.late?say(
  'Of the jobs that succeeded late, '+pct(a.before,s.late)+' started past the deadline. Holding starts fixed, even an instant run would miss those deadlines.',
  '在最终成功却迟到的请求中占 '+pct(a.before,s.late)+'。固定开工时刻，哪怕本单瞬间做完，也无法让这部分变准时。'):
  say('There is no late denominator. Check failures separately.','分母为零，比例不适用。失败单仍需另查。'));
 $('distribution').replaceChildren();$('legend').replaceChildren();
 for(const [code,name] of Object.entries(tags())){
   const stripe=el('div','',code);stripe.style.width=(100*a[code]/a.n)+'%';$('distribution').append(stripe);
   const entry=el('div');entry.append(el('i','',code),el('span',name),el('b',fmt(a[code])),el('small',pct(a[code],a.n)));$('legend').append(entry)
 }
 put('total',say('All requests ','全部请求 ')+fmt(a.n)+' · '+t('success')+' '+pct(s.success,a.n)+' · '+t('on')+' '+pct(a.ontime,a.n));
}
function decision(a,cfg){
  const d=BeforeStart.summary(a),meets=x=>x*100>=cfg.threshold*a.n;
  put('pct',cfg.cut+'%');
  put('doesIt',say('Recover '+fmt(a.rescued)+' of '+fmt(d.late)+' late jobs','迟到 '+fmt(d.late)+' 笔，可追回 '+fmt(a.rescued)+' 笔')+' · '+pct(a.ontime,a.n,2)+' → '+pct(d.would,a.n,2));
  $('base').style.width=a.ontime*100/a.n+'%';$('added').style.width=a.rescued*100/a.n+'%';$('mark').style.left='calc('+cfg.threshold+'% - 3px)';
  put('current',say('Target ','目标 ')+cfg.threshold+'%');put('limit',say('Instant ceiling ','瞬间完成上限 ')+pct(d.cap,a.n,2));
  let msg=meets(a.ontime)?say('The observed share already meets the target.','现有准时成功率已经达到目标。'):
  meets(d.would)?say('This hypothetical cut would reach the target.','按本次假设可以达到目标。'):
  !meets(d.cap)?say('Even zero run time would miss the target. Check pre-start waits and failed jobs.','即使执行时间为零也达不到目标。先查开工前等待和失败原因。'):
  say('This cut falls short. Some jobs still have enough time at the start.','当前缩短幅度还不够。部分迟到单在开工时仍有剩余时间。');
  put('decision',msg+say(' Requires ',' 达标至少需 ')+fmt(Math.ceil(cfg.threshold*a.n/100))+'/'+fmt(a.n)+say(' on-time successes.',' 笔准时成功。'))
}
function example(){
  if(!visible)return;
  const {examples}=visible;
  const cfg=config();
  const classes=tags(),codes=['before','during','failed','ontime'].filter(code=>visible.total[code]);
  if(!codes.includes(chosen)){chosen=codes[0];item=0}
  const select=examples.filter(v=>v.code===chosen);
  item=item%select.length;
  const r=select[item],elapsed=r.end-r.start,reduced=elapsed*(100-cfg.cut)/100,after=r.start+reduced;
  put('oneTitle',classes[chosen]+' · '+fmt(item+1)+' / '+fmt(select.length));
  put('example',say('Switch to ','切换到')+classes[codes[(codes.indexOf(chosen)+1)%codes.length]]);
  $('example').disabled=codes.length<2;$('next').disabled=select.length<2;
  const track=$('track');track.replaceChildren();
  const max=Math.max(1,r.deadline,r.end)*1.04;
  track.append(el('div',say('Deadline ','期限 ')+sec(r.deadline),'flag'));
  for(const [txt,end] of [[say('Recorded','记录值'),r.end],[say('After cut','假设缩短后'),after]]){
   const line=el('div','','lane'),wait=el('div','','wait'),run=el('div','',r.code==='failed'?'failed':'exec'+(end>r.deadline?' late':'')),tick=el('div','','tick');
   wait.style.width=(100*r.start/max)+'%';run.style.width=(100*(end-r.start)/max)+'%';
   tick.style.left=(100*r.deadline/max)+'%';line.append(wait,run,tick);track.append(el('div',label(r.g)+' · '+txt+' · '+sec(end),'caption'),line)
  }
  const box=$('caseFacts');box.replaceChildren();
  for(const [label0,v] of [[say('Start','开工'),r.start],[say('Run','执行用时'),elapsed],[say('Time left at start','开工时剩余'),r.deadline-r.start]]){
    const s=el('span',label0);s.append(el('strong',sec(v)));box.append(s)
  }
  put('verdict',r.code==='failed'?say('Failed job. Finishing earlier cannot change the recorded outcome here.','这笔失败。缩短时间不改变已记录的结果。'):
    r.code==='before'?say('Already late by '+sec(r.start-r.deadline)+' at start.','开工时已经超期 '+sec(r.start-r.deadline)+'。'):
    r.code==='ontime'?say('Originally within the deadline.','原本就按时完成。'):
    r.fits?say('This job would make the deadline.','按假设，这笔能追回。'):say('Still late by '+sec(after-r.deadline)+'.','缩短后仍超期 '+sec(after-r.deadline)+'。'))
}

function table(cfg,d){
 const b=$('tbody');b.replaceChildren();
 put('endNote',$('end').selectedOptions[0].textContent+' · '+t('extra')+' '+sec(cfg.grace*1000));
 for(const [g,u] of [[0,visible.total],...([...visible.byGroup].sort((a,b)=>a[0]-b[0]))]){
  if(g&&visible.byGroup.size===1)continue;
  const row=el('tr'),m=BeforeStart.summary(u);
  for(const value of [g?label(g):say('Total','合计'),fmt(u.n),pct(m.success,u.n),fmt(u.ontime)+' · '+pct(u.ontime,u.n),fmt(u.before),fmt(u.during),fmt(u.failed),pct(m.would,u.n,2)])row.append(el('td',value));
  b.append(row)
 }
 if(privateMode&&!d.both){put('compare',say('Only one endpoint provided. A second endpoint needs both handoff columns.','当前只提供了一个终点。比较两种终点，需要补齐交付节点的两列。'));return}
 const curr=visible.total,alt=BeforeStart.calculate(d.rows,{...cfg,mid:!cfg.mid}).total;
 const [a,b2]=cfg.mid?[curr,alt]:[alt,curr];
 const result=BeforeStart.interval(a,b2);
 const flip=(a.ontime*100>=cfg.threshold*a.n)!==(b2.ontime*100>=cfg.threshold*b2.n);
 const interval=result.diff?say('Targets above '+pct(result.low,result.n,3)+' through '+pct(result.high,result.n,3)+' can flip the decision (rounded).',
 '高于 '+pct(result.low,result.n,3)+'、不高于 '+pct(result.high,result.n,3)+' 的目标可能改变结论（显示值经舍入）。'):say('Both endpoints give the same count.','两种终点计数相同。');
 put('compare',say('Recorded handoff ','记录中的交付节点 ')+fmt(a.ontime)+'/'+fmt(a.n)+say(' vs whole job ','，整单完成 ')+fmt(b2.ontime)+'/'+fmt(b2.n)+' · '+cfg.threshold+'% '+(flip?say('decision changes. ','目标下验收结论改变。'):say('decision unchanged. ','目标下验收结论不变。'))+interval);
}
function render(){
 const d=dataset();if(!d){visible=null;return}
 const c=config();visible=BeforeStart.calculate(d.rows,c);
 fillHero(visible.total,c);decision(visible.total,c);table(c,d);example()
}
function save(raw,name){
 const a=el('a');a.download=name;a.href=URL.createObjectURL(new Blob([raw],{type:'text/csv;charset=utf-8'}));
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function mode(v){
 serial++;privateMode=v;own=null;visible=null;problem=null;$('csv').value='';
 // Clear rendered values before returning to a blank input.
 for(const id of ['scenario','pair','mainPoint','explain','distribution','legend','total','doesIt','current','limit','decision','oneTitle','track','caseFacts','verdict','compare','tbody','endNote'])$(id).replaceChildren();
 for(const id of ['base','added','mark'])$(id).removeAttribute('style');
 put('example','');setDefaults();localize()
}
document.querySelector('a[href="#notes"]').onclick=e=>{e.preventDefault();$('notes').scrollIntoView()};
$('lang').onclick=()=>{zh=!zh;try{history.replaceState(null,'',zh?'#zh':'#en')}catch{}localize()};
$('lab').onclick=()=>{if(privateMode)mode(false)};
$('file').onclick=()=>{if(!privateMode)mode(true)};
$('forget').onclick=()=>mode(true);
$('sample').onclick=()=>save(BeforeStart.sample,'example.csv');
$('load').onclick=()=>$('csv').click();
$('csv').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;const thisLoad=++serial;$('csv').value='';
 try{
   if(f.size>3000000)throw Error('size');
   const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
   if(thisLoad!==serial||!privateMode)return;
   const parsed=BeforeStart.parse(text);
   mode(true);own=parsed;
 }catch(e){
   if(thisLoad!==serial||!privateMode)return;
   mode(true);problem={line:e.line||0,reason:messages['err_'+e.message]?e.message:'read'};
 }
 localize()
};
for(const id of ['shift','end','grace','target','cut'])$(id).oninput=()=>{if(id!=='cut'&&id!=='target'){chosen='before';item=0}render()};
$('reset').onclick=()=>{setDefaults();render()};
$('example').onclick=()=>{if(!visible)return;const codes=['before','during','failed','ontime'].filter(c=>visible.total[c]);chosen=codes[(codes.indexOf(chosen)+1)%codes.length];item=0;example()};
$('next').onclick=()=>{item++;example()};
$('export').onclick=()=>{
 if(!visible)return;
 const c=config();
 save(BeforeStart.exportText(visible,c.mid?'handoff':'end',c.grace,c.cut,c.threshold,privateMode?'local':'demo'),'deadline-summary.csv')
};
$('print').onclick=()=>{if(visible)window.print()};
localize();

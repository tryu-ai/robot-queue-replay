'use strict';
// Time is stored as integer milliseconds from a job's release. No wall clocks or identifiers.
const BeforeStart=(()=>{
  const columns='group,budget_s,start_s,end_s,success';
  const extra=',handoff_s,handoff_success';
  const fail=(line,reason)=>{const e=new Error(reason);e.line=line;throw e};
  function parse(raw){
    if(typeof raw!=='string'||raw.length>3000000)fail(0,'size');
    const lines=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n');
    if(lines[lines.length-1]==='')lines.pop();
    const header=lines.shift()?.trim();
    const both=header===columns+extra;
    if(!both&&header!==columns)fail(1,'header');
    if(lines.length<1||lines.length>50000)fail(0,'size');
    const rows=[];
    for(let i=0;i<lines.length;i++){
      const num=i+2,x=lines[i].split(',').map(y=>y.trim());
      if(x.length!==(both?7:5)||!/^[1-9]\d?$/.test(x[0]))fail(num,'columns');
      const ms=t=>{
        if(!/^(?:0|[1-9]\d{0,6})(?:\.\d{1,3})?$/.test(t))fail(num,'time');
        const [sec,frac='']=t.split('.');
        const v=Number(sec)*1000+Number(frac.padEnd(3,'0'));
        if(v>604800000)fail(num,'time');
        return v;
      };
      const bit=t=>/^[01]$/.test(t)?Number(t):fail(num,'flag');
      const due=ms(x[1]),start=ms(x[2]),end=ms(x[3]),ok=bit(x[4]);
      const mid=both?ms(x[5]):null,midOK=both?bit(x[6]):null;
      if(end<start||(both&&(mid<start||mid>end)))fail(num,'order');
      rows.push([+x[0],due,start,end,ok,mid,midOK])
    }
    return {rows,both};
  }
  function calculate(rows,{group=0,grace=0,cut=0,mid=false}={}){
    if(!Number.isInteger(grace)||grace<0||grace>3600||!Number.isInteger(cut)||cut<0||cut>100)fail(0,'params');
    const bins=()=>({n:0,ontime:0,before:0,during:0,failed:0,rescued:0});
    const total=bins(),byGroup=new Map(),examples=[];
    for(const r of rows){
      const [g,allow,start]=r;
      if(group&&g!==group)continue;
      const deadline=allow+1000*grace;
      const end=r[mid?5:3],ok=r[mid?6:4];
      if(end==null||ok==null)fail(0,'missing');
      const code=!ok?'failed':end<=deadline?'ontime':start>deadline?'before':'during';
      const fits=code==='during'&&(end-start)*(100-cut)<=(deadline-start)*100;
      if(!byGroup.has(g))byGroup.set(g,bins());
      for(const b of [total,byGroup.get(g)]){
        b.n++;b[code]++;if(fits)b.rescued++
      }
      examples.push({g,deadline,start,end,code,fits});
    }
    if(!total.n)fail(0,'empty');
    return {total,byGroup,examples}
  }
  function interval(a,b){
    if(a.n!==b.n||!a.n)fail(0,'params');
    const diff=a.ontime-b.ontime;
    return {diff,low:Math.min(a.ontime,b.ontime),high:Math.max(a.ontime,b.ontime),n:a.n};
  }
  function summary(a){
    const late=a.before+a.during;
    return {late,success:a.n-a.failed,would:a.ontime+a.rescued,cap:a.ontime+a.during};
  }
  function exportText(curr,mode,grace,cut,threshold,source){
    if(!['handoff','end'].includes(mode)||!['demo','local'].includes(source))fail(0,'params');
    const keys=['n','ontime','before','during','failed','rescued'];
    const header='source,group,endpoint,grace_s,cut_pct,target_pct,count,on_time,already_late_at_start,passed_due_after_start,failed,extra_on_time_if_fixed_starts';
    return [header,...[[0,curr.total],...curr.byGroup].map(([g,b])=>
      [source,g,mode,grace,cut,threshold,...keys.map(k=>b[k])].join(',')
    )].join('\r\n')+'\r\n';
  }
  const sample=columns+extra+'\r\n1,180,10,150,1,124,1\r\n1,180,75,200,1,167,1\r\n1,180,230,350,1,312,1\r\n1,180,25,204,0,133,1\r\n2,180,70,180,1,152,1\r\n2,180,101.125,207.375,1,186.5,1\r\n';
  return {columns,extra,parse,calculate,interval,summary,exportText,sample};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=BeforeStart;

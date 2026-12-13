// A matched round uses two completed counts for one offered workload.
const judge = (() => {
  function compare(rows){
    if (!rows.length || rows.length>10000) throw Error('count')
    let offered=0,left=0,right=0,more=0,less=0,aFull=0,bFull=0
    const ds=[]
    for(const row of rows){
      if(!Array.isArray(row)||row.length!==3||!row.every(x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000))throw Error('numbers')
      const [n,a,b]=row
      if(!n||a>n||b>n)throw Error('limit')
      offered+=n;left+=a;right+=b;aFull+=a===n;bFull+=b===n;more+=b>a;less+=b<a
      ds.push(b-a)
    }
    const n=ds.length,order=ds.slice().sort((a,b)=>a-b)
    return {n,offered,left,right,aFull,bFull,more,less,same:n-more-less,ds,
       mean:(right-left)/n,median:(order[(n-1)>>1]+order[n>>1])/2,min:order[0],max:order[n-1]}
  }
  const basic='offered,reference,alternative',full=basic+',a_use_pct,b_use_pct,a_peak,b_peak'
  function bp(s){
    if(typeof s!=='string'||!/^\d{1,3}(?:\.\d{1,2})?$/.test(s))throw Error('percentage')
    const [a,b='']=s.split('.'), v=Number(a)*100+Number(b.padEnd(2,'0'))
    if(v>10000)throw Error('percentage')
    return v
  }
  function parse(s){
    if(typeof s!=='string'||s.length>600000)throw Error('length')
    const lines=s.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim().split('\n')
    const head=lines.shift(), has=head===full
    if(!has&&head!==basic)throw Error('header')
    if(lines.length<1||lines.length>10000)throw Error('count')
    let evidence=has?[]:null
    const rows=lines.map((line,j)=>{
      const cols=line.split(',')
      if(cols.length!==(has?7:3)||!cols.slice(0,3).every(v=>/^\d{1,7}$/.test(v)))throw Error('row '+(j+2))
      const [n,a,b]=cols.slice(0,3).map(Number)
      if(n>1000000||n===0||a>n||b>n)throw Error('limit '+(j+2))
      if(has){
        let u,v
        try{u=bp(cols[3]);v=bp(cols[4])}catch{throw Error('row '+(j+2))}
        if(!cols.slice(5).every(q=>/^\d{1,7}$/.test(q)&&Number(q)<=n))throw Error('limit '+(j+2))
        evidence.push([u,v,Number(cols[5]),Number(cols[6])])
      }
      return [n,a,b]
    })
    return {rows,evidence,report:compare(rows)}
  }
  function checks(batch,q,u,k) {
    const floor=bp(q), ceiling=bp(u)
    if(typeof k!=='string'||!/^\d{1,7}$/.test(k)||Number(k)>1000000||ceiling===0)throw Error('cutoff')
    return [0,1].map(side=>{
       let passed=0,badCount=0,badUse=0,badPeak=0,open=0
       batch.rows.forEach((r,j)=>{
         const fail=r[side+1]*10000<floor*r[0]
         badCount+=fail
         if(!batch.evidence){open+=!fail;return}
         const e=batch.evidence[j],busy=e[side]>=ceiling,queue=e[side+2]>Number(k)
         badUse+=busy;badPeak+=queue
         if(!fail&&!busy&&!queue)passed++
       })
       return {passed,badCount,badUse:batch.evidence?badUse:null,badPeak:batch.evidence?badPeak:null,open,failed:batch.rows.length-passed-open}
    })
  }
  function cents(s){
    if(typeof s!=='string'||!/^\d{1,8}(?:\.\d{1,2})?$/.test(s))throw Error('price')
    const parts=s.split('.')
    return BigInt(parts[0])*100n+BigInt((parts[1]||'').padEnd(2,'0'))
  }
  function average(x,n){
    const neg=x<0n
    const r=((neg?-x:x)*2n+BigInt(n))/(2n*BigInt(n))
    return (neg&&r!==0n?'−':'')+(r/100n).toString()+'.'+String(r%100n).padStart(2,'0')
  }
  function cost(report,unit,perRound){
    const cm=cents(unit),overhead=cents(perRound)
    const sum=BigInt(report.right-report.left)*cm-BigInt(report.n)*overhead
    return {avg:average(sum,report.n),total:average(sum,1),greater:sum>0n?1:sum<0n?-1:0}
  }
  function select(book,group,rate,policy){
    const filtered=book[rate+'-'+policy].filter(r=>group==='both'||Math.floor(r[0]/100)===group)
    if(!filtered.length)throw Error('empty group')
    return filtered
  }
  // seed, cumulative offers, then one array for each variant with 3 flags and 30 cumulative counts.
  function side(rows,index,minute){
    if(!Number.isInteger(minute)||minute<1||minute>30)throw Error('clock')
    let jobs=0,full=0,cycles=0,stuck=0,overlaps=0,offered=0
    const backlog=Array(31).fill(0)
    for(const r of rows){
      const a=r[1],v=r[index+2],b=v[2+minute]
      for(let m=1;m<=30;m++){backlog[m]+=a[Math.min(m,15)-1]-v[m+2]}
      offered+=a[Math.min(minute,15)-1];jobs+=b;full+=b===a[Math.min(minute,15)-1]
      cycles+=v[0]>0;stuck+=v[1]>0;overlaps+=v[2]>0
    }
    return {jobs,offered,full,cycles,stuck,overlaps,backlog:backlog.map(x=>x/rows.length)}
  }
  function sample(rows,x,y,m){
    if(m<15||m>30||!Number.isInteger(m))throw Error('window')
    return rows.map(r=>[r[1][14],r[x+2][m+2],r[y+2][m+2]])
  }
  function text(rows){
    return ['offered,reference,alternative',...rows.map(r=>r.join(','))].join('\n')+'\n'
  }
  return {parse,compare,cost,select,side,sample,text,checks,basic,full}
})()
if(typeof module!=='undefined')module.exports=judge

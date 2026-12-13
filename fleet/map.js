// Browser-only viewer of recorded poses. A larger glyph makes heading legible.
const warehouse=(()=>{
 const tracks=new WeakMap(),covers=new Map(),full=7200
 const W=920,H=604
 function color(s,i){return s===6?'#ff786c':s===0?'#b4c5d6':s===3?'#f4e182':s>=4?'#f2aa50':i?'#b5ed77':'#6edaf3'}
 function pos(buf,index){
  const t=buf.getUint32(index*4,true)
  return [(t&2047)/20-8,((t>>>11)&1023)/16-8,((t>>>21)&255)*Math.PI/128,t>>>29]
 }
 async function unpack(shot){
  if(tracks.has(shot))return tracks.get(shot)
  if(!globalThis.DecompressionStream)throw Error('browser')
  const work=(async()=>{
   const packed=Uint8Array.from(atob(shot.positions),s=>s.charCodeAt(0))
   const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
   const raw=await new Response(stream).arrayBuffer()
   if(raw.byteLength!==(full+1)*shot.size*4)throw Error('positions')
   return new DataView(raw)
  })()
  tracks.set(shot,work);return work
 }
 function shape(g,x,y,w,h,r,c,b=null,l=1){
  g.beginPath();g.roundRect(x,y,w,h,r)
  g.fillStyle=c;g.fill()
  if(b){g.strokeStyle=b;g.lineWidth=l;g.stroke()}
 }
 function path(g,x,y,u,v,w,col){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v)
  g.lineWidth=w;g.strokeStyle=col;g.stroke()
 }
 function base(scene){
  if(covers.has(scene))return covers.get(scene)
  const c=document.createElement('canvas');c.width=W;c.height=H
  const g=c.getContext('2d'),m=scene.map,extra=m.nodes.length>56,scale=extra?9.65:10.8
  const X=x=>W/2+(x-28)*scale,Y=y=>H/2-(y-20)*scale
  const nodes=m.nodes.map(([x,y])=>[X(x),Y(y)])
  g.fillStyle='#101f30';g.fillRect(0,0,W,H)
  for(let i=9;i<W;i+=19)for(let j=10;j<H;j+=19){g.fillStyle='#203347';g.fillRect(i,j,2,2)}
  for(let i=0;i<7;i++)for(let j=0;j<5;j++){
   const nx=X(8*i+4),ny=Y(8*j+4),w=4.35*scale
   shape(g,nx-w/2,ny-w/2,w,w,5,'#172a3b','#314253',1)
   for(let k=-1;k<=1;k++)path(g,nx-w*.32,ny+k*w*.23,nx+w*.32,ny+k*w*.23,3,'#263d4d')
  }
  g.lineCap='round'
  for(let j=0;j<2;j++)for(const [a,b] of m.paths){
   const [x,y]=nodes[a],[u,v]=nodes[b]
   path(g,x,y,u,v,j?17:22,j?'#2b4257':'#344b5c')
  }
  for(const [a,b] of m.paths){
   if(a>=56||b>=56)continue
   const [x,y]=nodes[a],[u,v]=nodes[b]
   g.save();g.translate((x+u)/2,(y+v)/2);g.rotate(Math.atan2(v-y,u-x))
   path(g,-3,-4,2,0,2.6,'#7591a5');path(g,-3,4,2,0,2.6,'#7591a5');g.restore()
  }
  g.textAlign='center';g.textBaseline='middle'
  for(let i=0;i<nodes.length;i++){
    const [x,y]=nodes[i]
    if(i<48){shape(g,x-3,y-3,6,6,2,'#59748b');continue}
    if(i<56){
      shape(g,x-12,y-12,24,24,7,'#ae8eff','#ddc8ff',2)
      g.fillStyle='#cbb5ff';g.font='bold 21px Menlo,monospace'
      g.fillText((i%2?'E':'W')+(Math.floor((i-48)/2)+1),x+(i%2?39:-39),y)
    }else{
      shape(g,x-15,y-14,30,28,6,'#152836','#80b6c2',2)
      g.fillStyle='#8fc2ce';g.font='bold 19px Menlo,monospace';g.fillText('P',x,y+1)
    }
  }
  if(!extra){
   g.fillStyle='#7993ad';g.font='bold 17px Menlo,monospace';g.textAlign='left'
   g.fillText('W   ·   01 — 04',48,38);g.textAlign='right';g.fillText('01 — 04   ·   E',W-48,38)
   path(g,66,H-41,66+8*scale,H-41,3,'#829bad')
   path(g,66,H-46,66,H-36,3,'#829bad');path(g,66+8*scale,H-46,66+8*scale,H-36,3,'#829bad')
   g.textAlign='left';g.fillText('8 m',66+8*scale+16,H-40)
  }
  const entry={c,X,Y};covers.set(scene,entry);return entry
 }
 function mark(g,x,y,theta,status,i,shadow=false){
  g.save()
  g.translate(x,y);g.rotate(-theta)
  const col=color(status,i)
  if(shadow){shape(g,-9,-6,18,12,4,col);g.restore();return}
  if(status===6){
    g.beginPath();g.arc(0,0,22,0,Math.PI*2);g.strokeStyle='#ff786c';g.lineWidth=2.9;g.stroke()
  }
  shape(g,-15,-11,30,22,6,'#081421')
  shape(g,-13,-9,26,18,4,col)
  shape(g,-8,-5,11,10,2,'#18374b')
  g.fillStyle='#142d43';g.beginPath();g.moveTo(4,-5);g.lineTo(10,0);g.lineTo(4,5);g.fill()
  g.restore()
 }
 function draw(cv,scene,shot,buf,time,i){
  const f=Math.min(full,Math.max(0,time*4)),tick=Math.floor(f),mix=f-tick
  const g=cv.getContext('2d'),{c,X,Y}=base(scene)
  g.drawImage(c,0,0)
  if(!buf)return
  for(let j=0;j<shot.size;j++){
    const k=tick*shot.size+j
    const [x,y,h,s]=pos(buf,k)
    let a=x,b=y,t=h
    if(mix){
      const [u,v,r]=pos(buf,k+shot.size)
      a+=(u-x)*mix;b+=(v-y)*mix;t+=Math.atan2(Math.sin(r-t),Math.cos(r-t))*mix
    }
    if(s===1){
      for(let d=3;d>0&&k>=d*shot.size;d--){
        const [p,q,w]=pos(buf,k-d*shot.size)
        g.globalAlpha=.25/(d+.25);mark(g,X(p),Y(q),w,s,i,true)
      }
      g.globalAlpha=1
    }
    mark(g,X(a),Y(b),t,s,i)
  }
 }
 function frame(scene,shot,time){
  const j=Math.max(0,Math.min(full,Math.floor(time*4)))
  const count=seq=>{let l=0,h=seq.length;while(l<h){const m=(l+h)>>1;if(seq[m]<j)l=m+1;else h=m}return l}
  let wait=0
  for(const [k,v] of shot.queue){if(k>j)break;wait=v}
  const offered=count(scene.arrivals),done=count(shot.marks)
  return {offered,done,wait,active:offered-done-wait}
 }
 return {unpack,draw,frame,pos}
})()
if(typeof module!=='undefined')module.exports=warehouse

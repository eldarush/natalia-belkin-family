'use strict'
function completeTree(root){
 const coords=window.ARCHIVE.positions
 const columns=Math.max(...ids.map(k=>coords[k][0]))+1,rows=Math.max(...ids.map(k=>coords[k][1]))+1
 const body=$('#treebody')
 body.innerHTML=`<div class="atlasbar"><strong>${namesCount(ids.length)} · ${plural(E.length,'connection','connections','connections')}</strong><div class="atlasControl"><button class="textbtn" data-map="focus">${icon('search',17)} Focus</button><button class="textbtn" data-map="fit">${icon('fit',17)} Full tree</button>${button('less','sub','Zoom out')}${button('more','add','Zoom in')}<button class="ib" id="expandAtlas" aria-label="Full screen" title="Full screen">${icon('fit')}</button></div></div>
 <div class="atlasWrap"><canvas id="mapCanvas" tabindex="0" role="img" aria-label="All people and relationships. Use arrow keys to move, plus and minus to zoom, and Enter to open a profile."></canvas><div class="mapTip" hidden></div><div class="locate" hidden></div></div><div class="legendMap"><span>Choose a dot or search for a name.</span><span class="mapLines"><i></i>Parents and children <i class="spousal"></i>Couple <i class="other"></i>Other relationships</span></div><div class="mapPerson" aria-live="polite"></div><details id="allNames" class="personal"><summary>All names in alphabetical order <small>${ids.length}</small></summary><div class="atlasList"></div></details>${treeFiles()}`
 const frame=$('.atlasWrap'),cv=$('#mapCanvas'),c=cv.getContext('2d'),tip=$('.mapTip'),locator=$('.locate'),profileBox=$('.mapPerson')
 const rtl=document.documentElement.dir==='rtl',dpr=Math.min(2,devicePixelRatio||1)
 let w=0,h=0,z=1,x=columns/2,y=rows/2,sel=root,sx=1,sy=1,drawId=0,live=true,hover='',exact=true
 const snapshots=new Map(),positions={},active=new Set()
 const point=(k)=>[coords[k][0]+.5,coords[k][1]+.5]
 const schedule=()=>{if(!drawId&&live)drawId=requestAnimationFrame(draw)}
 function resize(){
  w=frame.clientWidth;h=frame.clientHeight
  if(!w||!h)return
  cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)
  c.setTransform(dpr,0,0,dpr,0,0)
  if(exact)fit()
  else schedule()
 }
 function units(){
  const step=(w-30)/columns,vert=(h-38)/rows
  sx=Math.min(315,step*z);sy=Math.min(Math.max(vert,188),Math.max(vert,sx*.78+10))
  const clamp=(center,total,span)=>span>=total?total/2:Math.min(total-span/2+.35,Math.max(span/2-.35,center))
  x=clamp(x,columns,(w-20)/sx);y=clamp(y,rows,(h-20)/sy)
 }
 function fit(){x=columns/2;y=rows/2;z=1;exact=true;units();schedule()}
 function zoom(f,atX=w/2,atY=h/2){
  const before=[sx,sy]
  z=Math.max(1,Math.min(315*columns/(w-30),z*f));exact=z===1
  units()
  if(exact){fit();return}
  x+=(atX-w/2)*(1/before[0]-1/sx)
  y+=(atY-h/2)*(1/before[1]-1/sy)
  units();schedule()
 }
 function choose(k,center=true){
  sel=k;active.clear();active.add(sel);graph[sel].forEach(e=>active.add(e.k))
  if(center){
   exact=false;[x,y]=point(sel);z=Math.min(234,Math.max(146,w/4.7))*columns/(w-30)
  }
  const linked=uniq([...parentIds(k),...kin(k,'partner','engaged'),...childIds(k),...siblings(k),...graph[k].map(e=>e.k)])
  profileBox.innerHTML=`<div class="mapPick">${profile(k)}<div class="actions">${btn('person/'+k,'Biography','','secondary')}${btn('tree/'+k,'Family','tree','secondary')}</div></div><div class="mapKin">${linked.map(v=>`<button data-kin="${v}"><small>${provenance(kinMark(k,v))}${html(relationLabel(v,directionLabel(k,v)||'sibling',graph[k].find(edge=>edge.k===v)?.e))}</small>${html(name(v))}</button>`).join('')}</div>`
  profileBox.querySelectorAll('[data-kin]').forEach(b=>b.onclick=()=>choose(b.dataset.kin))
  const u=new URL(location.href);u.hash='tree/'+k+'/all';history.replaceState(null,'',u)
  for(const a of $$('.treePage .tabs a'))a.hash=a.hash.replace(/^#tree\/[^/]+/,'#tree/'+k)
  tip.hidden=true;hover='';units();schedule()
 }
 function draw(){
  drawId=0
  if(!live||!w||!h)return
  units()
  c.clearRect(0,0,w,h)
  const detail=sx>=96,close=sx>=164
  const bw=Math.min(280,Math.max(4,sx*.915)),bh=Math.min(114,sy*.74)
  const dot=Math.min(10,Math.max(1.15,sx*.38))
  for(const k of ids){
   const [a,b]=point(k);positions[k]=[w/2+(a-x)*sx,h/2+(b-y)*sy]
  }
  const inSight=([a,b])=>a>=-bw/2&&a<=w+bw/2&&b>=-bh&&b<=h+bh
  const selected=k=>k===sel||k===hover
  function edge(e,hot){
   const [x1,y1]=positions[e.a],[x2,y2]=positions[e.b]
   if((x1<0&&x2<0)||(x1>w&&x2>w)||(y1<0&&y2<0)||(y1>h&&y2>h))return
   const pair=['partner','engaged'].includes(e.t),lineal=e.t==='parent'
   const color=dualPaint(c,e.origin,x1,y1,x2,y2)
   c.lineWidth=hot?(detail?2.9:1.9):(detail?1.4:.82)
   c.strokeStyle=color;c.globalAlpha=hot?1:(detail?.6:.38)
   c.setLineDash(lineal?[]:e.t==='partner'?[7,2]:[2,4])
   c.beginPath()
   if(y1===y2){
    c.moveTo(x1,y1)
    if(Math.abs(x1-x2)<1.1*sx&&pair)c.lineTo(x2,y2)
    else {
     const bend=(detail?bh*.83:sy*.43)*(pair?1:-1)
     c.moveTo(x1,y1+(detail?(pair?1:-1)*bh*.4:0))
     c.bezierCurveTo(x1,y1+bend,x2,y2+bend,x2,y2+(detail?(pair?1:-1)*bh*.4:0))
    }
   }else{
    const mid=(y1+y2)/2,delta=detail?Math.sign(y2-y1)*bh*.49:0
    c.moveTo(x1,y1+delta);c.bezierCurveTo(x1,mid,x2,mid,x2,y2-delta)
   }
   c.stroke();c.globalAlpha=1;c.setLineDash([])
  }
  const strong=[]
  for(const e of E)if(selected(e.a)||selected(e.b))strong.push(e);else edge(e,false)
  for(const e of strong)edge(e,true)
  function node(k){
   const [a,b]=positions[k];if(!inSight([a,b]))return
   const hot=selected(k),nearby=active.has(k)
   c.save();c.translate(a,b)
   if(!detail){
    const r=hot?Math.max(5,dot+2):nearby?dot+.85:dot
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=dualPaint(c,P[k].origin,-r,0,r,0);c.fill()
    c.strokeStyle=hot?'#ad551d':'#fffdf9';c.lineWidth=hot?2.4:.55;c.stroke()
    if(sx>40){
     c.font='600 10px "Segoe UI",Arial';c.fillStyle='#1a4231';c.textAlign='center';c.direction=rtl?'rtl':'ltr';c.fillText(initial(k),0,dot+13)
    }
    c.restore();return
   }
   c.beginPath();c.roundRect(-bw/2,-bh/2,bw,bh,7)
   c.fillStyle=hot?(P[k].origin===2?'#164167':'#17412e'):nearby?'#edf2e7':'#fffefb';c.fill()
   c.strokeStyle=dualPaint(c,P[k].origin,-bw/2,0,bw/2,0);c.lineWidth=hot?3:1.7;c.stroke()
   const photo=P[k].photos[0],has=!!(photo&&close)
   const rad=Math.min(23,bh*.26),side=has?rad*2+9:0
   if(has){
    if(!snapshots.has(photo)){
     const im=new Image();snapshots.set(photo,im);im.onload=schedule;im.src=imagePath(photo)
    }
    const im=snapshots.get(photo)
    if(im.complete&&im.naturalWidth){
     const x=rtl?bw/2-rad-8:-bw/2+rad+8
     c.save();c.beginPath();c.arc(x,0,rad,0,7);c.clip()
     const f=Math.min(im.naturalWidth,im.naturalHeight)
     const frame=k==='M114'&&photo==='bbf5a22045b59a93'?[1934,995,201,201]:[(im.naturalWidth-f)*.5,(im.naturalHeight-f)*.25,f,f]
     c.drawImage(im,...frame,x-rad,-rad,rad*2,rad*2);c.restore()
    }
   }
   const tx=(rtl?-1:1)*side/2,available=bw-side-12,fs=close?14:12
   c.textAlign='center';c.direction=rtl?'rtl':'ltr';c.textBaseline='middle'
   c.font=`600 ${fs}px "Segoe UI",Arial`
   const parts=simple(name(k)).split(' '),lines=['']
   for(const word of parts){
    let a=lines.at(-1);const l=a?a+' '+word:word
    if(a&&c.measureText(l).width>available&&lines.length<(bh>=70?3:2))lines.push(word)
    else lines[lines.length-1]=l
   }
   const step=fs+2,life=years(k),top=-step*(lines.length-1)/2-(life?8:0)
   c.fillStyle=hot?'#fff':'#143622'
   lines.forEach((s,i)=>c.fillText(s,tx,top+i*step,available))
   if(life){c.font=`${fs-1}px "Segoe UI",Arial`;c.fillStyle=hot?'#e4edd6':'#575e52';c.fillText(life,tx,top+lines.length*step+1,available)}
   c.restore()
  }
  for(const k of ids)if(!selected(k))node(k)
  node(sel);if(hover&&hover!==sel)node(hover)
  locator.hidden=exact
  if(!exact){
   const lp=Math.max(0,(x-w/(2*sx))/columns),rp=Math.min(1,(x+w/(2*sx))/columns)
   locator.style.setProperty('--map-left',lp*100+'%');locator.style.setProperty('--map-span',Math.max(.7,(rp-lp)*100)+'%')
  }
  cv.dataset.people=ids.length;cv.dataset.links=E.length;cv.dataset.zoom=String(Math.round(sx));cv.dataset.focus=sel
 }
 function hit(px,py){
  let k='',min=Infinity
  for(const key of ids){
   if(!positions[key])continue
   let [a,b]=positions[key],dx=Math.abs(px-a),dy=Math.abs(py-b),d=dx*dx+dy*dy
   if(dx<(sx<96?Math.max(9,Math.min(19,sx*.5)):sx*.46)&&dy<(sx<96?Math.max(9,Math.min(19,sy*.3)):sy*.37)&&d<min){k=key;min=d}
  }
  return k
 }
 const xy=e=>{const r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
 const fingers=new Map()
 const dist=()=>{const [a,b]=[...fingers.values()];return b?Math.hypot(a[0]-b[0],a[1]-b[1]):0}
 let drag=false,travel=0
 cv.onpointerdown=e=>{fingers.set(e.pointerId,xy(e));cv.setPointerCapture(e.pointerId);travel=0;drag=fingers.size>1;tip.hidden=true;hover=''}
 cv.onpointermove=e=>{
  const [a,b]=xy(e)
  if(fingers.has(e.pointerId)){
   const prev=fingers.get(e.pointerId),d=dist(),dx=a-prev[0],dy=b-prev[1]
   fingers.set(e.pointerId,[a,b]);travel+=Math.hypot(dx,dy);drag=drag||travel>4
   if(d>0&&fingers.size===2){
    const [p1,p2]=[...fingers.values()];zoom(dist()/d,(p1[0]+p2[0])/2,(p1[1]+p2[1])/2)
   }else if(drag){x-=dx/sx;y-=dy/sy;schedule()}
  }else if(e.pointerType!=='touch'){
   const k=hit(a,b);tip.hidden=!k
   if(k){tip.textContent=[name(k),years(k)].filter(Boolean).join(' · ');tip.style.left=Math.max(5,Math.min(w-tip.offsetWidth-6,a+14))+'px';tip.style.top=(b>tip.offsetHeight+25?b-tip.offsetHeight-13:b+14)+'px'}
   if(hover!==k){hover=k;cv.style.cursor=k?'pointer':'grab';schedule()}
  }
 }
 cv.onpointerup=e=>{
  const [a,b]=xy(e);fingers.delete(e.pointerId)
  if(drag)return
  const k=hit(a,b);if(k)choose(k);else if(sx<96)zoom(3,a,b)
 }
 cv.onlostpointercapture=cv.onpointercancel=e=>fingers.delete(e.pointerId)
 cv.onpointerleave=()=>{tip.hidden=true;hover='';schedule()}
 cv.onwheel=e=>{e.preventDefault();zoom(Math.exp(-Math.min(380,Math.max(-380,e.deltaY))*.0025),...xy(e))}
 cv.onkeydown=e=>{
  if(e.key==='Enter'){location.hash='person/'+sel;return}
  const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
  if(delta){
   e.preventDefault();if(exact)choose(sel)
   x+=delta[0]*w*.18/sx;y+=delta[1]*h*.2/sy;schedule()
  }else if(['+','='].includes(e.key))zoom(1.7)
  else if(e.key==='-')zoom(1/1.7)
  else if(e.key==='0'||e.key==='Home'){e.preventDefault();fit()}
 }
 locator.onpointerdown=e=>{const r=locator.getBoundingClientRect();x=columns*(e.clientX-r.left)/r.width;schedule()}
 finder('treeSearch','',root,k=>{const f=$('#treeSearch');f.blur();f.value='';choose(k)})
 $('.atlasbar').onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  if(b.dataset.map==='fit')fit()
  else if(b.dataset.map==='focus')choose(sel)
  else if(b.id==='expandAtlas'){
   const on=$('.treePage').classList.toggle('bigAtlas')
   document.body.classList.toggle('atlasFull',on);b.setAttribute('aria-pressed',String(on))
   b.title=on?'Exit full screen':'Full screen';b.setAttribute('aria-label',b.title)
   b.innerHTML=icon(on?'close':'fit')
   resize()
  }else if(b.dataset.act)zoom(b.dataset.act==='more'?1.85:1/1.85)
 }
 const allList=$('#allNames')
 allList.ontoggle=()=>{if(allList.open&&!$('.atlasList').childElementCount)$('.atlasList').innerHTML=ids.map(k=>`<button data-to="${k}">${html(name(k))}<small>${years(k)}</small></button>`).join('')}
 allList.onclick=e=>{const k=e.target.closest('button')?.dataset.to;if(k){choose(k);cv.focus();frame.scrollIntoView({block:'center'})}}
 const exit=e=>{if(e.key==='Escape'&&document.body.classList.contains('atlasFull')&&!viewer.open)$('#expandAtlas').click()}
 document.addEventListener('keydown',exit)
 const ob=new ResizeObserver(resize);ob.observe(frame);choose(root,false);resize()
 cleanup=()=>{live=false;cancelAnimationFrame(drawId);ob.disconnect();document.body.classList.remove('atlasFull');document.removeEventListener('keydown',exit)}
}


'use strict'
function completeTree(root){
 const {keys,links,adj,include}=atlasSelection()
 const {columns,rows,points}=atlasCoordinates(keys)
 if(!adj[root])root=ids[0]
 const context=loc('Для связи','Connecting relative','קרוב מקשר')
 const scrollX=loc('Сдвинуть по горизонтали','Pan horizontally','הזזה אופקית')
 const scrollY=loc('Сдвинуть по вертикали','Pan vertically','הזזה אנכית')
 const hint=loc('Прокрутка или перетаскивание для перемещения. Масштаб меняется жестом двумя пальцами, кнопками + и − или Ctrl и колёсиком.','Scroll or drag to move. Zoom with a pinch, + and −, or Ctrl and the wheel.','גלילה או גרירה להזזה. לשינוי גודל התצוגה השתמשו בצביטה, בלחצני + ו־− או בגלגלת עם Ctrl.')
 const body=$('#treebody')
 body.innerHTML=`${atlasFilterInfo(keys,links,include)}<div class="atlasbar"><strong>${namesCount(ids.length)} · ${plural(links.filter(e=>inSource(e.origin)).length,'connection','connections','connections')}</strong><div class="atlasControl"><button class="textbtn" data-map="focus">${icon('search',17)} Focus</button><button class="textbtn" data-map="fit">${icon('fit',17)} Full tree</button>${button('less','sub','Zoom out')}${button('more','add','Zoom in')}<button class="ib" id="expandAtlas" aria-label="Full screen" title="Full screen">${icon('fit')}</button></div></div>
 <div class="atlasWrap"><canvas id="mapCanvas" tabindex="0" role="img" aria-describedby="mapHelp" aria-label="All people and relationships. Use arrow keys to move, plus and minus to zoom, and Enter to open a profile."></canvas><div class="mapTip" hidden></div><input hidden type="range" min="0" max="1000" step="1" value="500" class="atlasSlide horizontal" aria-label="${scrollX}" aria-controls="mapCanvas"><input hidden type="range" min="0" max="1000" step="1" value="500" class="atlasSlide vertical" aria-label="${scrollY}" aria-orientation="vertical" aria-controls="mapCanvas"></div><div class="legendMap"><span id="mapHelp">${hint} Choose a dot or search for a name.</span><span class="mapLines"><i></i>Parents and children <i class="spousal"></i>Couple <i class="other"></i>Other relationships</span></div><div class="mapPerson" aria-live="polite"></div><details id="allNames" class="personal"><summary>All names in alphabetical order <small>${keys.length}</small></summary><div class="atlasList"></div></details>${treeFiles()}`
 const frame=$('.atlasWrap'),cv=$('#mapCanvas'),c=cv.getContext('2d'),tip=$('.mapTip'),horizontal=$('.atlasSlide.horizontal'),vertical=$('.atlasSlide.vertical'),profileBox=$('.mapPerson')
 const rtl=document.documentElement.dir==='rtl',dpr=Math.min(2,devicePixelRatio||1)
 let w=0,h=0,z=1,x=columns/2,y=rows/2,sel=root,sx=1,sy=1,drawId=0,live=true,hover='',exact=true
 const snapshots=new Map(),positions={},active=new Set()
 const point=k=>points[k]
 const more=$('#atlasLinks')
 if(more)more.onchange=toggleTreeLinks
 const schedule=()=>{if(!drawId&&live)drawId=requestAnimationFrame(draw)}
 function resize(){
  w=frame.clientWidth;h=frame.clientHeight
  if(!w||!h)return
  cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)
  c.setTransform(dpr,0,0,dpr,0,0)
  if(exact)fit()
  else schedule()
 }
 const fitX=()=>Math.min(315,Math.max(1,w-48)/columns)
 const fitY=()=>Math.min(188,Math.max(1,h-56)/rows)
 const maxZoom=()=>Math.max(315/fitX(),188/fitY())
 const bounds=(total,len,step)=>{
  const side=Math.min(total/2,Math.max(0,(len/2-26)/step))
  return [side,total-side]
 }
 function units(){
  z=Math.max(1,Math.min(maxZoom(),z))
  exact=z===1
  // Both scales start at the actual extent and grow continuously until
  // detailed profiles fit. No row is pinned to the old zero baseline.
  const t=maxZoom()===1?1:Math.log(z)/Math.log(maxZoom())
  sx=fitX()*Math.pow(315/fitX(),t)
  sy=fitY()*Math.pow(188/fitY(),t)
  const [left,right]=bounds(columns,w,sx),[top,bottom]=bounds(rows,h,sy)
  x=exact?columns/2:Math.min(right,Math.max(left,x))
  y=exact?rows/2:Math.min(bottom,Math.max(top,y))
 }
 function fit(){x=columns/2;y=rows/2;z=1;units();schedule()}
 function zoom(f,atX=w/2,atY=h/2,dx=0,dy=0){
  const anchorX=x+(atX-dx-w/2)/sx,anchorY=y+(atY-dy-h/2)/sy
  z*=f;units()
  x=anchorX-(atX-w/2)/sx;y=anchorY-(atY-h/2)/sy
  units();schedule()
 }
 function pan(dx,dy){
  const beforeX=x,beforeY=y
  x+=dx/sx;y+=dy/sy;units()
  if(x===beforeX&&y===beforeY)return false
  tip.hidden=true;hover='';schedule();return true
 }
 function syncSlider(input,center,[lo,hi]){
  input.hidden=exact||hi===lo
  if(input.hidden)return
  input.value=String(Math.round(1000*(center-lo)/(hi-lo)))
  input.setAttribute('aria-valuetext',Math.round(input.value/10)+'%')
 }
 function slide(input,[lo,hi]){
  tip.hidden=true;hover='';schedule()
  return lo+(hi-lo)*input.valueAsNumber/1000
 }
 horizontal.oninput=()=>{x=slide(horizontal,bounds(columns,w,sx))}
 vertical.oninput=()=>{y=slide(vertical,bounds(rows,h,sy))}
 function choose(k,center=true){
  sel=k;active.clear();active.add(sel);adj[sel].forEach(e=>active.add(e.k))
  if(center){
   [x,y]=point(sel)
   const target=Math.min(234,Math.max(146,w/4.7))
   const level=(base,end,goal)=>base>=goal?0:Math.log(goal/base)/Math.log(end/base)
   z=Math.pow(maxZoom(),Math.max(level(fitX(),315,target),level(fitY(),188,107)))
  }
  const linked=uniq([...parentIds(k),...kin(k,'partner','engaged'),...childIds(k),...siblings(k),...adj[k].map(e=>e.k)])
  profileBox.innerHTML=`<div class="mapPick">${profile(k)}<div class="actions">${btn('person/'+k,'Biography','','secondary')}${btn('tree/'+k,'Family','tree','secondary')}</div></div><div class="mapKin">${linked.map(v=>`<button data-kin="${v}" class="${inSourcePerson(v)?'':'viaPerson'}"><small>${inSourcePerson(v)?'':context+' · '}${provenance(adj[k].find(edge=>edge.k===v)?.e.origin||kinMark(k,v))}${html(relationLabel(v,adj[k].find(edge=>edge.k===v)?.t||'sibling',adj[k].find(edge=>edge.k===v)?.e))}</small>${html(name(v))}</button>`).join('')}</div>`
  profileBox.insertAdjacentHTML('beforeend',atlasEvidence(k,adj[k]))
  if(!inSourcePerson(k)){
   $('.mapPick',profileBox).insertAdjacentHTML('afterbegin',`<small class="viaPerson">${context}</small>`)
   for(const a of $$('.mapPick a',profileBox)){
    const u=new URL(a.href);u.searchParams.delete('sources');u.searchParams.delete('links');a.href=u
   }
  }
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
  for(const k of keys){
   const [a,b]=point(k);positions[k]=[w/2+(a-x)*sx,h/2+(b-y)*sy]
  }
  const inSight=([a,b])=>a>=-bw/2&&a<=w+bw/2&&b>=-bh&&b<=h+bh
  const selected=k=>k===sel||k===hover
  function edge(e,hot){
   const [x1,y1]=positions[e.a],[x2,y2]=positions[e.b]
   if((x1<0&&x2<0)||(x1>w&&x2>w)||(y1<0&&y2<0)||(y1>h&&y2>h))return
   const pair=['partner','engaged'].includes(e.t),lineal=e.t==='parent'
   const color=inSource(e.origin)?dualPaint(c,e.origin,x1,y1,x2,y2):'#747984'
   c.lineWidth=hot?(detail?2.9:1.9):(detail?1.4:.82)
   c.strokeStyle=color;c.globalAlpha=hot?1:(detail?.6:.38)
   c.setLineDash(lineal?[]:e.t==='partner'?[7,2]:[2,4])
   c.beginPath()
   if(y1===y2){
    c.moveTo(x1,y1)
    if(Math.abs(x1-x2)<1.1*sx&&pair)c.lineTo(x2,y2)
    else {
     const bend=(detail?bh*.76:sy*.43)*(pair?1:-1)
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
  for(const e of links)if(selected(e.a)||selected(e.b))strong.push(e);else edge(e,false)
  for(const e of strong)edge(e,true)
  function node(k){
   const [a,b]=positions[k];if(!inSight([a,b]))return
   const hot=selected(k),nearby=active.has(k),via=!inSourcePerson(k)
   c.save();c.translate(a,b)
   if(!detail){
    const r=hot?Math.max(5,dot+2):nearby?dot+.85:dot
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=via?'#747984':dualPaint(c,P[k].origin,-r,0,r,0);c.fill()
    c.strokeStyle=hot?'#ad551d':'#fffdf9';c.lineWidth=hot?2.4:.55;c.stroke()
    if(sx>40){
     c.font='600 10px "Segoe UI",Arial';c.fillStyle='#1a4231';c.textAlign='center';c.direction=rtl?'rtl':'ltr';c.fillText(initial(k),0,dot+13)
    }
    c.restore();return
   }
   c.beginPath();c.roundRect(-bw/2,-bh/2,bw,bh,7)
   c.fillStyle=via?(hot?'#525b67':'#f3f4f5'):hot?hotNodeFill(P[k].origin):nearby?'#edf2e7':'#fffefb';c.fill()
   c.strokeStyle=via?'#747984':dualPaint(c,P[k].origin,-bw/2,0,bw/2,0);c.lineWidth=hot?3:1.7;c.stroke()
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
  for(const k of keys)if(!selected(k))node(k)
  node(sel);if(hover&&hover!==sel)node(hover)
  syncSlider(horizontal,x,bounds(columns,w,sx));syncSlider(vertical,y,bounds(rows,h,sy))
  Object.assign(cv.dataset,{people:keys.length,matches:ids.length,links:links.length,focus:sel,
   zoom:Math.round(sx),zoomY:Math.round(sy),centerX:x,centerY:y,
   inView:keys.filter(k=>inSight(positions[k])).length})
 }
 function hit(px,py){
  let k='',min=Infinity
  for(const key of keys){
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
    const [p1,p2]=[...fingers.values()];zoom(dist()/d,(p1[0]+p2[0])/2,(p1[1]+p2[1])/2,dx/2,dy/2)
   }else if(drag)pan(-dx,-dy)
  }else if(e.pointerType!=='touch'){
   const k=hit(a,b);tip.hidden=!k
   if(k){tip.textContent=[name(k),years(k),inSourcePerson(k)?'':context].filter(Boolean).join(' · ');tip.style.left=Math.max(5,Math.min(w-tip.offsetWidth-6,a+14))+'px';tip.style.top=(b>tip.offsetHeight+25?b-tip.offsetHeight-13:b+14)+'px'}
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
 cv.onwheel=e=>{
  const unit=e.deltaMode===1?18:e.deltaMode===2?h:1
  const dx=e.deltaX*unit,dy=e.deltaY*unit
  if(e.ctrlKey||e.metaKey){
   e.preventDefault();tip.hidden=true;hover=''
   zoom(Math.exp(-Math.min(380,Math.max(-380,dy))*.003),...xy(e))
   return
  }
  if(pan(e.shiftKey&&!dx?dy:dx,e.shiftKey?0:dy))e.preventDefault()
 }
 cv.onkeydown=e=>{
  if(e.key==='Enter'){$('.mapPick a',profileBox).click();return}
  const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
  if(delta){
   e.preventDefault();if(exact)choose(sel)
   pan(delta[0]*w*.18,delta[1]*h*.2)
  }else if(['+','='].includes(e.key))zoom(1.7)
  else if(e.key==='-')zoom(1/1.7)
  else if(e.key==='0'||e.key==='Home'){e.preventDefault();fit()}
 }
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
 allList.ontoggle=()=>{if(allList.open&&!$('.atlasList').childElementCount)$('.atlasList').innerHTML=keys.map(k=>`<button data-to="${k}">${html(name(k))}<small>${inSourcePerson(k)?years(k):context}</small></button>`).join('')}
 allList.onclick=e=>{const k=e.target.closest('button')?.dataset.to;if(k){choose(k);cv.focus();frame.scrollIntoView({block:'center'})}}
 const exit=e=>{if(e.key==='Escape'&&document.body.classList.contains('atlasFull')&&!viewer.open)$('#expandAtlas').click()}
 document.addEventListener('keydown',exit)
 const ob=new ResizeObserver(resize);ob.observe(frame);choose(root,false);resize()
 cleanup=()=>{live=false;cancelAnimationFrame(drawId);ob.disconnect();document.body.classList.remove('atlasFull');document.removeEventListener('keydown',exit)}
}


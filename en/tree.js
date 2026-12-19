'use strict'
function relationPath(from,to,mode='all'){
 if(mode==='blood'){
  const paths=[[{k:from}]],seen=new Set([from+'-up'])
  for(const chain of paths){
   const tail=chain.at(-1)
   if(tail.k===to)return chain
   for(const edge of graph[tail.k]){
    const down=['child','grandchild'].includes(edge.t)
    if(!down&&(tail.down||!['parent','grand','sibling','uncle','nibling','cousin','second_cousin'].includes(edge.t)))continue
    const next=down||['sibling','uncle','nibling','cousin','second_cousin'].includes(edge.t)
    const key=edge.k+(next?'-down':'-up')
    if(seen.has(key)||chain.some(v=>v.k===edge.k))continue
    seen.add(key)
    paths.push([...chain,{...edge,down:next}])
   }
  }
  return []
 }
 const queue=[from],visited=new Map([[from,null]])
 for(let k of queue){
  if(k===to)break
  for(let edge of graph[k]){
   if(visited.has(edge.k))continue
   visited.set(edge.k,{via:k,...edge});queue.push(edge.k)
  }
 }
 const route=[]
 if(!visited.has(to))return route
 let s=to
 while(s!==from){const item=visited.get(s);route.unshift(item);s=item.via}
 return [{k:from},...route]
}
const directionLabel=(from,k)=>graph[from].find(e=>e.k===k)?.t
function edgeSources(e){
 if(!e)return ''
 const line=ref=>ref===e.divorceRef&&e.divorceLine?'/'+e.divorceLine:ref===e.separationRef&&e.separationLine?'/'+e.separationLine:ref===e.dateRef&&e.dateLine?'/'+e.dateLine:''
 return list(e.sources.map(ref=>ref.startsWith('s')?`<a href="#story/${ref.slice(1)}">${provenance(R[+ref.slice(1)].origin)}${html(R[+ref.slice(1)].title)}</a>`:ref.startsWith('c')||ref.startsWith('C')?contributionEdgeLink(ref):ref.startsWith('d')?`<a href="#${B[ref.slice(1)]?'read':'source'}/${ref.slice(1)}${line(ref)}">${provenance(1)}${html(T[ref.slice(1)])}</a>`:`<a href="#register/${ref}">${provenance(1)}MyHeritage · ${['','Family','The Danzigs','The Yudin family'][' MDY'.indexOf(ref[0])]||''} · ${ref.slice(1)}</a>`))
}
function finder(code,ph,current,handler){
 const input=$('#'+code),box=$('#'+code+'Res')
 let index=0
 const pick=k=>{box.hidden=true;handler(k)}
 const show=()=>{
  let q=input.value.trim(),choices=q?findNames(q).slice(0,12):uniq([current,'M76','M234','M235','M77','M73','M74','M66','M68','M91','Y15']).filter(inSourcePerson)
  index=0
  box.hidden=false;box.innerHTML=choices.length?choices.map((k,i)=>`<button type="button" data-pick="${k}" class="profile ${i===0?'chosen':''}">${portrait(k)}<span><strong>${html(name(k))}</strong><small>${[years(k),html(P[k].birthplace)].filter(Boolean).join(' · ')}</small></span></button>`).join(''):empty()
  box.querySelectorAll('[data-pick]').forEach(btn=>btn.onclick=()=>pick(btn.dataset.pick))
 }
 input.addEventListener('focus',()=>{input.select();show()})
 input.addEventListener('input',show)
 input.addEventListener('keydown',e=>{
  let rows=$$('[data-pick]',box)
  if(e.key==='Escape'){box.hidden=true;input.blur();return}
  if(!rows.length)return
  if(e.key==='Enter'&&!box.hidden){e.preventDefault();pick(rows[index].dataset.pick)}
  if(e.key.startsWith('Arrow')&&!box.hidden&&['ArrowDown','ArrowUp'].includes(e.key)){
   e.preventDefault();index=(index+(e.key==='ArrowDown'?1:rows.length-1))%rows.length
   rows.forEach((v,i)=>v.classList.toggle('chosen',i===index));rows[index].scrollIntoView({block:'nearest'})
  }
 })
 input.closest('.picker').addEventListener('focusout',e=>{if(!input.closest('.picker').contains(e.relatedTarget))box.hidden=true})
}
function pickHTML(id,ph,k=''){
 return `<div class="picker">${field(id,ph,k?name(k):'')}<div class="pickresults" id="${id}Res" hidden></div></div>`
}
function drawRelations(k,to,blood){
 let target=$('#treebody')
 const path=inSourcePerson(k)&&inSourcePerson(to)?relationPath(k,to,blood?'blood':'all'):[]
 target.innerHTML=`<div class="paths"><div class="pair"><div><label for="start">From</label>${pickHTML('start','Start typing a name',k)}</div><a class="ib" aria-label="Swap people" href="#tree/${to}/path/${k}${blood?'/kin':''}">⇄</a><div><label for="end">To</label>${pickHTML('end','Start typing a name',to)}</div></div><label class="check"><input id="blood" type="checkbox" ${blood?'checked':''}> Blood relatives only</label>
 ${path.length?`<h2>${path.length===1?'One person selected':plural(path.length-1,'connection','connections','connections')}</h2><div class="chain">${path.map(({k,t,e})=>`<div class="pathnode">${e?`<div class="via"><span>${provenance(e.origin)}${relationLabel(k,t,e)}</span><div>${edgeSources(e)}</div></div>`:''}${profile(k)}</div>`).join('')}</div>`:empty('No path in this mode. Try including all family relationships.')}</div>`
 const nav=(a,b,on=blood)=>location.hash=`tree/${a}/path/${b}${on?'/kin':''}`
 finder('start','',k,a=>nav(a,to));finder('end','',to,b=>nav(k,b));$('#blood').onchange=e=>nav(k,to,e.target.checked)
}
function treePanel(k,mode,root){
 const p=P[k],bp=p.birthplace
 const linked=uniq([...parentIds(k),...kin(k,'partner','engaged'),...childIds(k),...siblings(k),...graph[k].map(r=>r.k)])
 const desc=v=>relationLabel(v,directionLabel(k,v)||'sibling',graph[k].find(edge=>edge.k===v)?.e)
 const content=linked.map(v=>`<a class="mini" href="#${treeURL(v,mode)}"><small>${provenance(kinMark(k,v))}${desc(v)}</small><span>${html(name(v))}</span></a>`).join('')
 return `<div class="panelIntro">${p.photos.length?viewPhoto(p.photos[0],name(k),'person/'+k,'faceWrap',true):portrait(k,true)}<div><h2>${provenance(p.origin)}${html(name(k))}</h2><p class="life">${years(k)}</p></div></div>${bp?`<div class="birthplace">${icon('pin',23)}<span><b>Place of birth</b><br>${html(bp)}</span></div>`:''}<div class="panelActions">${btn('person/'+k,'Open biography')}${k!==root?btn(treeURL(k,mode),'Center in tree','tree','secondary'):''}</div>${p.notes[0]?`<p class="excerpt">${provenance(p.noteLinks[0][0])}${html(p.notes[0])}</p>`:''}${content?`<h3>Close family</h3>${content}`:''}`
}
function layoutTree(root,mode,depth){
 const compact=window.innerWidth<=600
 const w=compact?158:300,h=compact?107:114,dy=compact?141:191,gap=compact?17:44,margin=compact?5:42,nodes=[],lines=[]
 const box=(k,x,y)=>{const n={k,x,y,id:nodes.length};nodes.push(n);return n}
 const line=(d,type='',origin=1)=>lines.push({d,type,origin})
 const r=box(root,0,0)
 let groups=[]
 if(mode==='family'){
  const pa=parentIds(root),sp=kin(root,'partner','engaged')
  // Encode each co-parent separately. A shared child line always belongs to the displayed pair.
  const children=childIds(root)
  const shared=sp.filter(k=>children.some(c=>parentIds(c).includes(k)))
  const first=shared[0]||sp[0]
  let spouse=first?box(first,w+gap,0):null
  if(spouse)line(`M${w/2} 0H${spouse.x-w/2}`,directionLabel(root,first),kinMark(root,first))
  const top=pa.map((p,i)=>box(p,(i-(pa.length-1)/2)*(w+gap)+(compact&&first?(w+gap)/2:0),-dy))
  for(const n of top){
   let t=directionLabel(root,n.k)
   line(`M${n.x} ${n.y+h/2}V${-dy/2}H0V${-h/2}`,t,kinMark(root,n.k))
  }
  if(top.length===2&&kin(pa[0],'partner').includes(pa[1]))line(`M${top[0].x+w/2} ${-dy}H${top[1].x-w/2}`,'partner',kinMark(pa[0],pa[1]))
  const co=spouse?children.filter(c=>parentIds(c).includes(first)):[]
  const other=children.filter(c=>!co.includes(c))
  let offset=co.length?(w+gap)/2:0
  function kids(ids,origin,mid){
   ids.forEach((k,i)=>{
    const n=box(k,origin+(i-(ids.length-1)/2)*(w+gap),dy)
    let t=directionLabel(root,k)
    line(`M${mid?offset:0} ${mid?0:h/2}V${dy/2+(mid?0:14)}H${n.x}V${dy-h/2}`,t,kinMark(root,k)|(mid?kinMark(first,k):0))
   })
  }
  kids(co,offset,true)
  kids(other,co.length?(offset-(co.length+other.length)*(w+gap)/2):0,false)
  const otherKin=uniq([...sp.slice(1),...kin(root,'adopt','adopted','step','stepchild','uncle','nibling','grand','grandchild','cousin','second_cousin'),...siblings(root)]).filter(k=>!nodes.some(n=>n.k===k))
  if(otherKin.length)groups.push(['More relatives',otherKin])
 }else{
  const upward=mode==='ancestors',rel=upward?parentIds:childIds
  const build=(k,level,seen)=>{
   const sub=level>=depth?[]:rel(k).filter(i=>!seen.includes(i)).map(i=>build(i,level+1,[...seen,k]))
   return {k,sub,width:Math.max(1,sub.reduce((s,n)=>s+n.width,0))}
  }
  const place=(node,plan,level)=>{
   let left=node.x-plan.width*(w+gap)/2
   for(let z of plan.sub){
    let n=box(z.k,left+z.width*(w+gap)/2,(upward?-1:1)*level*dy)
    left+=z.width*(w+gap)
    const sign=upward?-1:1
    line(`M${node.x} ${node.y+sign*h/2}V${(node.y+n.y)/2}H${n.x}V${n.y-sign*h/2}`,directionLabel(node.k,n.k),kinMark(node.k,n.k))
    place(n,z,level+1)
   }
  }
  place(r,build(root,0,[]),1)
 }
 let l=Math.min(...nodes.map(n=>n.x))-w/2-margin,u=Math.min(...nodes.map(n=>n.y))-h/2-margin
 let width=Math.max(...nodes.map(n=>n.x))+w/2+margin-l,height=Math.max(...nodes.map(n=>n.y))+h/2+margin-u
 const svg=`<svg class="edges" viewBox="${l} ${u} ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">${list(lines.map(v=>`<path class="${v.type}" data-origin="${v.origin}" d="${v.d}"/>${[3,5,6,7].includes(v.origin)?`<path class="mixed ${v.type}" data-origin="${v.origin}" d="${v.d}"/>`:''}`))}</svg>`
 let cards=nodes.map(({x,y,k})=>{
  let label=simple(name(k)),words=label.split(' '),surname=words.length>1?words.pop()+' ':'',rest=words.join(' ')
  if(compact&&label.length>18&&words.length>1)rest=words[0]
  return `<button type="button" class="node mark${P[k].origin} ${k===root?'selected':''}" data-node="${k}" title="${html(name(k))} · ${sourceTitle(P[k].origin)}" aria-pressed="${k===root}" style="left:${x-l-w/2}px;top:${y-u-h/2}px;width:${w}px;height:${h}px">${portrait(k)}<span><strong>${html(surname)}${surname?'<br>':''}${html(rest)}</strong>${years(k)?`<small>${years(k)}</small>`:''}</span></button>`
 }).join('')
 return {width,height,html:svg+cards,groups,nodes,lines,x:-l,y:-u}
}
function treePage(k,mode='family',other,option){
 if(!P[k])k='M76'
 if(mode!=='path'&&mode!=='all'&&ids.length&&!inSourcePerson(k)&&!graph[k].length)k=ids[0]
 const modes=[['family','Family'],['ancestors','Ancestors'],['descendants','Descendants'],['path','Connections'],['all','Full tree']]
 if(!modes.some(([id])=>id===mode))mode='family'
 const path=mode==='path',to=path&&P[other]?other:'M76'
 const depth=[2,3,4,5,20].includes(+other)?+other:3
 main.innerHTML=`<div class="treePage">${pageTitle('Family tree','',!path?pickHTML('treeSearch','Find a person'):'')}<nav class="tabs">${modes.map(([id,label])=>`<a href="#tree/${k}/${id}${id==='path'?'/'+to:''}" ${id===mode?'aria-current="page"':''}>${label}</a>`).join('')}</nav><div id="treebody"></div></div>`
 if(!ids.length){
  $('#treebody').innerHTML=empty(loc('Нет выбранных источников.','No sources selected.','לא נבחרו מקורות.'))
  if($('#treeSearch'))$('#treeSearch').disabled=true
  return
 }
 if(mode==='all'){completeTree(k);return}
 if(path){drawRelations(k,to,option==='kin');return}
 finder('treeSearch','',k,i=>{if(i===k){$('#treeSearch').value='';$('#treeSearch').blur();selectNode(k)}else location.hash=treeURL(i,mode)})
 const layout=layoutTree(k,mode,depth),isComplex=mode!=='family'
 const div=$('#treebody')
 div.innerHTML=`<div class="treegrid"><div class="treemain">${isComplex?`<div class="generation">${select('depth','Generations to show',[['2','2 generations'],['3','3 generations'],['4','4 generations'],['5','5 generations'],['20','All generations']],String(depth))}<small>${namesCount(new Set(layout.nodes.map(n=>n.k)).size)}</small></div>`:''}<div class="viewport" tabindex="0" aria-label="Family tree. Use the arrow keys to move, plus and minus to zoom"><div class="treeTools">${button('plus','add','Zoom in')}${button('minus','sub','Zoom out')}${button('fit','fit','Fit all')}</div><div class="plot" style="width:${layout.width}px;height:${layout.height}px">${layout.html}</div></div><div class="treelegend"><span>Select a person to open their profile.</span><span id="percent"></span></div>${layout.lines.some(l=>['adopt','adopted','engaged'].includes(l.type))?'<p class="muted">Dotted lines mark adoptions and engagements.</p>':''}${layout.groups.map(([title,arr])=>section(title,profiles(arr,'','tree'))).join('')}</div><aside id="treepanel" aria-live="polite"></aside></div>`
 if(isComplex)$('#depth').onchange=e=>location.hash=treeURL(k,mode)+'/'+e.target.value
 let selected=k
 const viewport=$('.viewport'),plot=$('.plot'),panel=$('#treepanel')
 let zoom=1,tx=0,ty=0,moved=false
 function selectNode(id){
  selected=id
  $$('.node',plot).forEach(b=>{const v=b.dataset.node===id;b.classList.toggle('selected',v);b.setAttribute('aria-pressed',v)})
  panel.innerHTML=treePanel(id,mode,k)
 }
 selectNode(k)
 function paint(){
  tx=Math.min(viewport.clientWidth-65,Math.max(tx,65-layout.width*zoom))
  ty=Math.min(viewport.clientHeight-65,Math.max(ty,65-layout.height*zoom))
  plot.style.transform=`translate(${tx}px,${ty}px) scale(${zoom})`;$('#percent').textContent=Math.round(zoom*100)+' %'
 }
 function fit(all=true){
  const vw=viewport.clientWidth,vh=viewport.clientHeight
  zoom=Math.min((vw-8)/layout.width,(vh-4)/layout.height,1.35)
  if(!all&&zoom<0.44&&isComplex)zoom=vw<620?0.65:0.66
  if(!all&&!isComplex&&zoom<.65)zoom=.65
  tx=vw/2-(all||layout.width*zoom<=vw?layout.width/2:layout.x)*zoom
  ty=vh/2-(all||layout.height*zoom<=vh?layout.height/2:layout.y)*zoom
  paint()
 }
 const adjust=(factor,x=viewport.clientWidth/2,y=viewport.clientHeight/2)=>{
  let next=Math.max(Math.min(.16,viewport.clientWidth/layout.width),Math.min(2.6,zoom*factor))
  tx=x-(x-tx)*next/zoom;ty=y-(y-ty)*next/zoom;zoom=next;paint()
 }
 let points=new Map(),pinch=0
 const dist=()=>{const [a,b]=[...points.values()];return a&&b?Math.hypot(b.x-a.x,b.y-a.y):0}
 viewport.onpointerdown=e=>{
  if(e.target.closest('.treeTools')||e.button!==0)return
  if(!points.size)moved=false
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});pinch=dist()
 }
 viewport.onpointermove=e=>{
  const prev=points.get(e.pointerId);if(!prev)return
  const dx=e.clientX-prev.x,dy=e.clientY-prev.y
  if(!moved&&Math.hypot(dx,dy)<5)return
  moved=true
  if(!viewport.hasPointerCapture(e.pointerId))viewport.setPointerCapture(e.pointerId)
  points.set(e.pointerId,{x:e.clientX,y:e.clientY})
  if(points.size===2&&pinch){
   const next=dist(),b=viewport.getBoundingClientRect(),[p1,p2]=[...points.values()]
   adjust(next/pinch,(p1.x+p2.x)/2-b.left,(p1.y+p2.y)/2-b.top);pinch=next
  }else{tx+=dx;ty+=dy;paint()}
 }
 viewport.onpointercancel=viewport.onpointerup=viewport.onlostpointercapture=e=>{points.delete(e.pointerId);pinch=dist()}
 viewport.onpointerleave=e=>{if(!viewport.hasPointerCapture(e.pointerId))points.delete(e.pointerId)}
 viewport.onwheel=e=>{
  if(!e.ctrlKey&&!e.metaKey)return
  e.preventDefault();const r=viewport.getBoundingClientRect();adjust(e.deltaY>0?.87:1.15,e.clientX-r.left,e.clientY-r.top)
 }
 viewport.onkeydown=e=>{
  const a={'ArrowLeft':[45,0],'ArrowRight':[-45,0],'ArrowUp':[0,45],'ArrowDown':[0,-45]}[e.key]
  if(a){e.preventDefault();tx+=a[0];ty+=a[1];paint()}
  if(e.key==='+'||e.key==='=')adjust(1.2)
  if(e.key==='-')adjust(1/1.2)
  if(e.key==='0')fit()
 }
 viewport.onclick=e=>{
  let cmd=e.target.closest('[data-act]')?.dataset.act
  if(cmd){if(cmd==='fit')fit();else if(['plus','minus'].includes(cmd))adjust(cmd==='plus'?1.25:.8);return}
  let id=e.target.closest('[data-node]')?.dataset.node
  if(!id||(moved&&e.detail!==0))return
  if(selected===id&&id!==k){location.hash=treeURL(id,mode);return}
  selectNode(id)
  if(innerWidth<901)panel.scrollIntoView({block:'nearest'})
 }
 viewport.addEventListener('focusin',e=>{
  if(!e.target.matches('.node:focus-visible'))return
  const r=e.target.getBoundingClientRect(),b=viewport.getBoundingClientRect()
  if(r.left<b.left||r.right>b.right||r.top<b.top||r.bottom>b.bottom){tx+=(b.left+b.right-r.left-r.right)/2;ty+=(b.top+b.bottom-r.top-r.bottom)/2;paint()}
 })
 const observer=new ResizeObserver(()=>fit(false))
 observer.observe(viewport);fit(false)
 cleanup=()=>observer.disconnect()
}

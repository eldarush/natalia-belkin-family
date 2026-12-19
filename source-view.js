'use strict'

// Only the current view is filtered. Original records, indexes and reference IDs stay intact.
const sourceViews=new Set(['people','person','tree','stories','timeline','search','albums','sources'])
const completeArchive={P,E,ids,graph,cachePeople}
let sourceMask=7
const inSource=(n=1)=>Boolean(n&sourceMask)
const inSourcePerson=k=>inSource(completeArchive.P[k]?.origin)
function sourcePerson(p){
 const v={...p,notes:[],noteLinks:[],ruNotes:[]}
 p.noteLinks.forEach((link,i)=>{
  if(!inSource(link[0]))return
  v.notes.push(p.notes[i]);v.noteLinks.push(link)
  if(p.ruNotes)v.ruNotes.push(p.ruNotes[i])
 })
 for(const field of ['birth','birthplace','death','deathplace','burial','married']){
  if(!inSource(p.origins[field]||p.origin))v[field]=''
 }
 v.sources=p.sources.filter(i=>inSource(R[i].origin))
 v.photos=p.photos.filter(h=>inSource(M[h].origin))
 v.related=(p.related||[]).filter(h=>inSource(M[h].origin))
 if(!inSource(1)){v.docs=[];v.refs=[];v.passages=[]}
 if(!inSource(2))v.pictureRefs=[]
 if(!inSource(4))v.addedBy={}
 return v
}
function sourceEdge(e){
 const v={...e}
 if(!inSource(e.dateOrigin||e.origin)){v.date='';v.city=''}
 if(!inSource(e.divorceOrigin||e.origin)){v.divorce='';v.former=false}
 if(!inSource(e.separationOrigin||e.origin))v.separated=false
 return v
}
function configureSources(){
 const url=new URL(location.href)
 let raw=url.searchParams.get('sources')
 // Keep old single-source People bookmarks usable.
 if(route==='people'&&['1','2','4'].includes(params.get('proof'))){
  raw=params.get('proof');params.delete('proof')
  url.searchParams.set('sources',raw)
  history.replaceState(history.state,'',url)
 }
 sourceMask=sourceViews.has(route)&&/^[0-7]$/.test(raw)?Number(raw):7
 ;({P,E,ids,graph,cachePeople}=completeArchive)
 if(sourceMask===7)return
 P={};graph={};cachePeople={}
 ids=ids.filter(inSourcePerson)
 for(const [k,record] of Object.entries(completeArchive.P)){
  const v=P[k]=sourcePerson(record)
  cachePeople[k]=norm([cacheNames[k],year(v.birth),year(v.death),v.birthplace,v.deathplace,v.burial,...v.notes,...(v.photoNotes||[]).filter(x=>inSource(x.origin)).map(x=>x.text)].join(' '))
  graph[k]=[]
 }
 E=E.filter(e=>inSource(e.origin)&&inSourcePerson(e.a)&&inSourcePerson(e.b)).map(sourceEdge)
 for(const e of E){
  graph[e.a].push({k:e.b,t:rev[e.t],e})
  graph[e.b].push({k:e.a,t:e.t,e})
 }
 // Follow the same links when switching to the relationship or family tabs.
 if(route==='tree'&&ids.length&&location.hash.split('/')[2]!=='all'){
  const view=atlasSelection()
  Object.assign(graph,view.adj)
 }
}
function mountSources(){
 if(!sourceViews.has(route))return
 const heading=loc('Источники','Sources','מקורות')
 const help=loc('Достаточно одного из отмеченных источников.','Matches any checked source.','מספיק מקור אחד שסומן.')
 const reset=loc('Выбрать все','Select all','בחירת הכול')
 const buttons=[1,2,4].map(bit=>`<label class="sourceChoice"><input type="checkbox" name="source" value="${bit}" style="accent-color:${palette[bit]}" ${inSource(bit)?'checked':''}><span>${provenance(bit,true)}</span></label>`).join('')
 const markup=`<fieldset class="sourceChoices" aria-describedby="sourceHint"><legend>${heading}</legend><div>${buttons}<button type="button" class="textbtn" id="allSources" ${sourceMask===7?'disabled':''}>${reset}</button></div><small id="sourceHint">${help}</small></fieldset>`
 const anchor=route==='sources'?$('.pagetitle',main):$('.treePage .tabs, .filters',main)
 if(anchor)anchor.insertAdjacentHTML('afterend',markup)
 else main.insertAdjacentHTML('afterbegin',markup)
 const block=$('.sourceChoices',main)
 if(route==='tree'&&sourceMask&&sourceMask!==7&&!$('#mapCanvas')){
  const {include}=atlasSelection()
  block.insertAdjacentHTML('afterend',atlasFilterInfo(ids,E,include))
  $('#atlasLinks').onchange=toggleTreeLinks
 }
 function update(mask,focus){
  const fullscreen=$('.bigAtlas'),top=fullscreen?.scrollTop,prev=window.scrollY,wasOpen=$('#allNames')?.open,url=new URL(location.href)
  // Keep the latest input even if its debounced search has not rendered yet.
  const field=$('.filters input:not([type=checkbox])',main)
  if(field){
   const [key,raw]=url.hash.split('?')
   const query=new URLSearchParams(raw)
   if(field.value)query.set('q',field.value)
   else query.delete('q')
   url.hash=key+(query.size?'?'+query:'')
  }
  if(mask===7)url.searchParams.delete('sources')
  else url.searchParams.set('sources',mask)
  history.replaceState(history.state,'',url)
  routePage()
  if(fullscreen&&$('#expandAtlas')){
   $('#expandAtlas').click()
   $('.bigAtlas').scrollTop=top
  }
  if(wasOpen&&$('#allNames'))$('#allNames').open=true
  const target=$(`.sourceChoice input[value="${focus}"]`)
  target.focus({preventScroll:true})
  window.scrollTo(0,prev)
 }
 block.onchange=e=>{
  const mask=$$('input:checked',block).reduce((m,el)=>m|Number(el.value),0)
  update(mask,e.target.value)
 }
 $('#allSources').onclick=()=>update(7,1)
 if(!sourceMask){
  const msg=loc('Выберите хотя бы один источник.','Choose at least one source.','יש לבחור לפחות מקור אחד.')
  block.querySelector('small').textContent=msg
 }
}
function sourceSuggestions(){
 const usual=['M76','M77','M73','M74','M66','M68','M4','M5'].filter(inSourcePerson)
 const picks=uniq([...usual,...ids.slice(0,8)]).slice(0,8)
 return picks.length?profiles(picks):''
}

// Keep source filters strict in lists. The full map also needs the endpoints of
// every matching edge, plus the shortest documented paths between isolated groups.
function atlasSelection(){
 const include=new URL(location.href).searchParams.get('links')!=='0'
 const all=completeArchive
 if(sourceMask===7)return {keys:ids,links:E,adj:graph,include}
 const direct=all.E.filter(e=>inSource(e.origin)),keep=new Set(ids)
 for(const {a,b} of direct){keep.add(a);keep.add(b)}
 if(include&&keep.size){
  // Flood through visible people first. Cross a gap only as far as the
  // nearest unreached group. Nothing here infers an edge or writes to the archive.
  const reached=new Set()
  function visit(start){
   const q=[start];reached.add(start)
   for(const a of q)for(const {k} of all.graph[a]){
    if(keep.has(k)&&!reached.has(k)){reached.add(k);q.push(k)}
   }
  }
  visit(ids[0]||keep.values().next().value)
  while(reached.size<keep.size){
   const q=[...reached],prev=new Map(q.map(k=>[k,null]))
   let target
   outer:for(const a of q)for(const {k} of all.graph[a]){
    if(prev.has(k))continue
    prev.set(k,a)
    if(keep.has(k)){target=k;break outer}
    q.push(k)
   }
   if(!target)break
   let k=prev.get(target)
   while(!reached.has(k)){keep.add(k);k=prev.get(k)}
   visit(target)
  }
 }
 const keys=all.ids.filter(k=>keep.has(k)),adj=Object.fromEntries(keys.map(k=>[k,[]]))
 const links=(include?all.E.filter(e=>keep.has(e.a)&&keep.has(e.b)):direct).map(sourceEdge)
 for(const e of links){
  adj[e.a].push({k:e.b,t:rev[e.t],e})
  adj[e.b].push({k:e.a,t:e.t,e})
 }
 return {keys,links,adj,include}
}
function atlasFilterInfo(keys,links,include){
 if(sourceMask===7)return ''
 const extras=keys.length-ids.length,muted=links.filter(e=>!inSource(e.origin)).length
 const text=loc('Показать соединяющие ветви из других источников','Include connections from other sources','הצגת קשרים ממקורות נוספים')
 const more=loc('Серым показаны дополнительные данные','Additional context in gray','מידע נוסף באפור')
 const people=loc('люди','people','אנשים'),ties=loc('связи','links','קשרים')
 return `<div class="atlasContext"><label><input id="atlasLinks" type="checkbox" ${include?'checked':''}> ${text}</label>
 ${extras||muted?`<small>${more} · ${people} +${extras} · ${ties} +${muted}</small>`:''}</div>`
}
function atlasCoordinates(keys){
 const original=window.ARCHIVE.positions
 // Preserve distances within each cluster while removing long stretches of
 // empty space in sparse source views. A stored coordinate can be negative.
 function axis(dim){
  const ticks=[...new Set(keys.map(k=>original[k][dim]))].sort((a,b)=>a-b)
  let cursor=.5
  const map=new Map()
  ticks.forEach((v,i)=>{
   if(i)cursor+=Math.min(sourceMask===7?Infinity:2.5,v-ticks[i-1])
   map.set(v,cursor)
  })
  return [map,cursor+.5]
 }
 const [xs,columns]=axis(0),[ys,rows]=axis(1)
 const points=Object.fromEntries(keys.map(k=>[k,[xs.get(original[k][0]),ys.get(original[k][1])]]))
 return {columns,rows,points}
}
function atlasEvidence(k,entries){
 const title=loc('Источники связей','Relationship sources','מקורות הקשרים')
 const other=loc('Другой источник','Other source','מקור אחר')
 return entries.length?`<details class="atlasEvidence"><summary>${title} · ${entries.length}</summary>${entries.map(({k:v,t,e})=>`<div><strong>${provenance(e.origin)}${html(name(v))}</strong> · ${html(relationLabel(v,t,e))}${inSource(e.origin)?'':` · ${other}`}<div>${edgeSources(e)}</div></div>`).join('')}</details>`:''
}

function toggleTreeLinks(event){
 const u=new URL(location.href),full=$('.bigAtlas'),top=full?.scrollTop,prev=window.scrollY
 if(event.target.checked)u.searchParams.delete('links')
 else u.searchParams.set('links','0')
 history.replaceState(history.state,'',u)
 routePage()
 if(full){$('#expandAtlas').click();$('.bigAtlas').scrollTop=top}
 $('#atlasLinks').focus({preventScroll:true});window.scrollTo(0,prev)
}

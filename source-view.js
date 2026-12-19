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
  cachePeople[k]=norm([cacheNames[k],year(v.birth),year(v.death),v.birthplace,v.deathplace,v.burial,...v.notes].join(' '))
  graph[k]=[]
 }
 E=E.filter(e=>inSource(e.origin)&&inSourcePerson(e.a)&&inSourcePerson(e.b)).map(sourceEdge)
 for(const e of E){
  graph[e.a].push({k:e.b,t:rev[e.t],e})
  graph[e.b].push({k:e.a,t:e.t,e})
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
 function update(mask,focus){
  const prev=window.scrollY,wasOpen=$('#allNames')?.open,url=new URL(location.href)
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

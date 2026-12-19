'use strict'
function eventSummary(k){
 const p=P[k],arr=V.filter(v=>inSource(v.origin)&&v.ids.includes(k)).map(v=>({origin:v.origin,year:v.year,place:v.place,title:v.title,to:v.story!=null?'story/'+v.story:'read/'+v.doc}))
 for(const {t,e,k:v} of near(k,'partner','child')){
  if(t==='partner'&&e.date)arr.push({origin:e.dateOrigin,year:+year(e.date),title:'Marriage · '+name(v),place:[e.date.length>4?dateText(e.date):'',e.city].filter(Boolean).join(' · '),to:eventTarget(e,'tree/'+k+'/path/'+v)})
  if(t==='partner'&&e.divorce)arr.push({origin:e.divorceOrigin,year:+year(e.divorce),title:divorceName()+' · '+name(v),place:dateText(e.divorce),to:eventTarget(e,'tree/'+k+'/path/'+v,'divorce')})
  if(t==='child'&&year(P[v].birth))arr.push({origin:P[v].origins.birth,year:+year(P[v].birth),title:(P[v].sex==='U'?'Child':P[v].sex==='F'?'Birth of daughter':'Birth of son')+' · '+name(v),place:P[v].birthplace,to:'person/'+v})
 }
 if(year(p.birth))arr.push({origin:p.origins.birth,year:+year(p.birth),title:'Birth',place:p.birthplace})
 if(year(p.death))arr.push({origin:p.origins.death,year:+year(p.death),title:'Death',place:p.deathplace})
 if(arr.length<2&&!arr[0]?.to)return ''
 return `<details class="personal"><summary>Life events <small>${arr.length}</small></summary><div class="personalTime">${arr.sort((a,b)=>a.year-b.year).map(e=>`<div><time>${e.year}</time><div>${provenance(e.origin)}${e.to?`<a href="#${e.to}">${html(e.title)} ${icon('right',15)}</a>`:html(e.title)}${e.place?`<small>${html(e.place)}</small>`:''}</div></div>`).join('')}</div></details>`
}
function individualPassages(k){
 const passages=P[k].passages||[]
 if(!passages.length)return ''
 const groups=uniq(passages.map(([n])=>n))
 return `<details class="personal" id="references"><summary>In the manuscripts <small>${plural(passages.length,'passage','passages','passages')}</small></summary><div>${groups.map(n=>`<details class="bookmentions" data-no="${n}" data-person="${k}"><summary>${html(B[n].title)} <small>${passages.filter(x=>x[0]===n).length}</small></summary><div class="fragments"></div></details>`).join('')}</div></details>`
}
document.addEventListener('toggle',async e=>{
 const d=e.target
 if(!(d instanceof HTMLDetailsElement)||!d.matches('.bookmentions')||!d.open||d.dataset.ready)return
 const n=+d.dataset.no,k=d.dataset.person,target=$('.fragments',d)
 target.innerHTML='<p>Opening passages…</p>'
 try{
  const lib=await loadLibrary()
  target.innerHTML=P[k].passages.filter(x=>x[0]===n).map(([n,j,range])=>{
   const word=passageTerm(k,lib[n][j],range)
   return `<a class="hit" href="#read/${n}/${j}${word?'?q='+encodeURIComponent(word):''}"><small>${html(chapter(n,j))} · paragraph ${j+1}</small><p>${highlight(excerpt(lib[n][j],word,220),word)}</p></a>`
  }).join('')
  d.dataset.ready='1'
 }catch(e){target.innerHTML=empty('Unable to open the passages. Please reload the page.')}
},true)
function sitesByPerson(k){
 const rows=Array.from(new Map(P[k].sources.flatMap(i=>R[i].sources.filter(source=>inSource(source.origin||2)).map(source=>[source.url,source]))).values())
 if(!rows.length)return ''
 return `<details class="personal"><summary>Archives and publications <small>${refsCount(rows.length)}</small></summary><div class="sourcelist">${rows.map(sourceUrl).join('')}</div></details>`
}
function biography(k){
 const p=P[k],path=relationPath('M76',k),explicit=p.notes.length>0
 const index=uniq(p.sources.map(i=>R[i].title))
 let context=''
 if(path.length>1){
  const routeText=path.map(({k})=>`<a href="#person/${k}">${html(simple(name(k)))}</a>`).join('<span aria-hidden="true"> → </span>')
  context=`<details class="personal"><summary>Connection to Natalia <small>${plural(path.length-1,'connection','connections','connections')}</small></summary><div class="routeText">${routeText}</div>${btn('tree/M76/path/'+k,'Show relationships and sources','tree','secondary')}</details>`
 }
 const note=explicit?p.notes.map((t,i)=>evidenceLine(k,i,t)).join(''):''
 const entries=personPictures(k)+eventSummary(k)+extendedFamily(k)+individualPassages(k)+sitesByPerson(k)+context
 return `<div class="biography">${note?`<article class="prose bio">${note}</article>`:''}${entries?`<div class="evidenceMenu">${entries}</div>`:''}</div>`
}


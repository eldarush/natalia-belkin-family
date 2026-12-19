'use strict'
let {people:P,edges:E}=window.ARCHIVE
const {media:M,albums:A,stories:R,books:B,bookorder:O,texts:T,events:V,featured:F}=window.ARCHIVE
const $=(s,root=document)=>root.querySelector(s)
const $$=(s,root=document)=>[...root.querySelectorAll(s)]
const html=(s='')=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const norm=(s='')=>String(s).toLowerCase().replace(/ё/g,'е').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const matches=(s,q)=>!q||norm(q).split(' ').every(w=>s.includes(w))
const uniq=arr=>[...new Set(arr.filter(Boolean))]
const list=arr=>arr.filter(Boolean).join('')
const size=n=>Number(n).toLocaleString('ru')
const plural=(n,a,b,c)=>`${size(n)} ${n%100>=11&&n%100<=14?c:n%10===1?a:n%10>=2&&n%10<=4?b:c}`
const namesCount=n=>plural(n,'человек','человека','человек')
const itemsCount=n=>plural(n,'снимок','снимка','снимков')
const countText=n=>plural(n,'текст','текста','текстов')
const refsCount=n=>plural(n,'источник','источника','источников')
const icons={search:'<circle cx="10" cy="10" r="7.4"/><path d="m16 16 6 6"/>',left:'<path d="m15 4-8 8 8 8"/>',right:'<path d="m9 4 8 8-8 8"/>',prev:'<path d="M21 12H3m8-8-8 8 8 8"/>',next:'<path d="M3 12h18m-8-8 8 8-8 8"/>',link:'<path d="M5 19 19 5M6 5h13v13"/>',close:'<path d="m5 5 14 14M19 5 5 19"/>',add:'<path d="M3 12h18M12 3v18"/>',sub:'<path d="M3 12h18"/>',fit:'<path d="M9 3H3v6M15 3h6v6M3 15v6h6m6 0h6v-6"/>',pin:'<path d="M12 22s8-8.4 8-13a8 8 0 1 0-16 0c0 4.6 8 13 8 13Z"/><circle cx="12" cy="9" r="2.8"/>',menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',tree:'<path d="M10 3h4v4h-4zm2 4v5m-8 5v-5h16v5M2 17h4v4H2zm16 0h4v4h-4zm-8 0h4v4h-4zm2-5v5"/>',book:'<path d="M12 6c-2-2-8-2-10-1v14c3-1 8-1 10 1 2-2 7-2 10-1V5c-3-1-8-1-10 1v14"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',up:'<path d="m4 12 8-8 8 8M12 4v16"/>',save:'<path d="M5 4h14v17l-7-5-7 5z"/>',print:'<path d="M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6zM17 11h1"/>',edit:'<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'}
const icon=(t,w=21)=>`<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${icons[t]}</svg>`
const button=(act,ic,label,attr='')=>`<button type="button" class="ib" aria-label="${html(label)}" title="${html(label)}" data-act="${act}" ${attr}>${icon(ic)}</button>`
const imagePath=h=>`i/${h}.webp`
const img=(h,alt='',cls='',eager=false)=>h?`<img src="${imagePath(h)}" alt="${html(alt)}" loading="${eager?'eager':'lazy'}" decoding="async" class="${cls}" ${M[h]?`width="${M[h].w}" height="${M[h].height}"`:''}>`:''
const name=k=>P[k].preferred||P[k].name
const simple=s=>s.replace(/\s*\([^)]*\)/g,'').replace(/\s+/g,' ').trim()
const familyName=k=>simple(name(k)).split(' ').at(-1)
const initial=k=>simple(name(k)).split(' ').filter((v,i,a)=>i===0||i===a.length-1).map(v=>v[0]).join('')
const year=s=>s?.match(/\d{4}/)?.[0]||''
const mo='января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ')
const dateText=s=>s?s.replace(/^ABT /,aroundYear()+' ').replace(/^0/,'').replace(/[A-Z]{3}/g,m=>mo['JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ').indexOf(m)]||m):''
const years=k=>{const p=P[k],b=year(p.birth),d=year(p.death);return b&&d?`${b} — ${d}`:b?`р. ${b}`:d?`ум. ${d}`:''}
const byYear=(a,b)=>Number(year(P[a].birth)||9999)-Number(year(P[b].birth)||9999)
const byName=(a,b)=>familyName(a).localeCompare(familyName(b),'ru')||simple(name(a)).localeCompare(simple(name(b)),'ru')||byYear(a,b)
let ids=Object.keys(P).sort(byName)
const portrait=(k,big=false)=>P[k].photos[0]?img(P[k].photos[0],name(k),big?'face':'avatar',big):`<span class="${big?'face':'avatar'} initials" aria-hidden="true">${html(initial(k))}</span>`
const cacheNames={}
let cachePeople={},graph={}
for(let k of ids){
 const p=P[k]
 cacheNames[k]=norm([name(k),p.name,p.married,...p.aliases].join(' '))
 cachePeople[k]=norm([cacheNames[k],...(p.indexTerms||[]),year(p.birth),year(p.death),p.birthplace,p.deathplace,p.burial,...p.notes,...(p.photoNotes||[]).map(x=>x.text)].join(' '))
 graph[k]=[]
}
const rev={cousin:'cousin',second_cousin:'second_cousin',partner:'partner',sibling:'sibling',engaged:'engaged',parent:'child',adopt:'adopted',step:'stepchild',uncle:'nibling',grand:'grandchild'}
for(let e of E){
 graph[e.a].push({k:e.b,t:rev[e.t],e})
 graph[e.b].push({k:e.a,t:e.t,e})
}
const label=(k,t)=>{
 if(P[k].sex==='U')return ({child:'Ребёнок',sibling:'Брат или сестра',grandchild:'Внуки'})[t]||'Родственная связь'
 const f=P[k].sex==='F'
 return ({cousin:f?'Двоюродная сестра':'Двоюродный брат',second_cousin:f?'Троюродная сестра':'Троюродный брат',partner:f?'Супруга':'Супруг',sibling:f?'Сестра':'Брат',parent:f?'Мать':'Отец',child:f?'Дочь':'Сын',adopt:f?'Приёмная мать':'Приёмный отец',adopted:f?'Приёмная дочь':'Приёмный сын',step:f?'Мачеха':'Отчим',stepchild:f?'Падчерица':'Пасынок',grand:f?'Бабушка':'Дедушка',grandchild:f?'Внучка':'Внук',uncle:f?'Тётя':'Дядя',nibling:f?'Племянница':'Племянник',engaged:f?'Невеста':'Жених'})[t]||'Родственные связи'
}
const near=(k,...rels)=>graph[k].filter(v=>rels.includes(v.t)).sort((a,b)=>byYear(a.k,b.k))
const kin=(k,...rels)=>uniq(near(k,...rels).map(v=>v.k))
const parentIds=k=>kin(k,'parent','adopt')
const childIds=k=>kin(k,'child','adopted')
const siblings=k=>uniq([...kin(k,'sibling'),...parentIds(k).flatMap(childIds)]).filter(v=>v!==k).sort(byYear)
const findNames=(q='',pool=ids)=>pool.filter(k=>matches(cachePeople[k],q)).sort((a,b)=>+matches(cacheNames[b],q)-+matches(cacheNames[a],q))
const profile=(k,label='',base='person',origin=P[k].origin,fact=null)=>`<a class="profile" href="#${base}/${k}">${portrait(k)}<span>${label?`<small>${fact?.former||fact?.divorce?provenance(fact.divorceOrigin):fact?.separated?provenance(fact.separationOrigin):''}${html(label)}</small>`:''}<strong>${provenance(origin)}${html(name(k))}</strong>${fact?.date||fact?.city?`<small>${provenance(fact.dateOrigin||fact.origin)}${html([dateText(fact.date),fact.city].filter(Boolean).join(' · '))}</small>`:''}${fact?.divorce?`<small>${provenance(fact.divorceOrigin)}${divorceName()} ${dateText(fact.divorce)}</small>`:''}${years(k)?`<small>${years(k)}</small>`:''}</span></a>`
const profiles=(arr,cls='',base='person')=>`<div class="profiles ${cls}">${arr.map(k=>profile(k,'',base)).join('')}</div>`
const section=(title,content,more='',url='',cls='')=>content?`<section class="section ${cls}"><div class="sectionTitle"><h2>${html(title)}</h2>${more?`<a class="more" href="#${url}">${html(more)} ${icon('next')}</a>`:''}</div>${content}</section>`:''
const pageTitle=(text,lead='',action='')=>`<div class="pagetitle"><div><h1>${html(text)}</h1>${lead?`<p class="lead">${html(lead)}</p>`:''}</div>${action}</div>`
const back=(href,txt)=>`<a href="#${href}" class="back">${icon('prev',18)} ${html(txt)}</a>`
const field=(id,ph,value='',extra='')=>`<label class="input">${icon('search',21)}<input id="${id}" type="search" autocapitalize="none" autocomplete="off" aria-label="${html(ph)}" placeholder="${html(ph)}" value="${html(value)}" ${extra}></label>`
const options=(items,selected='')=>items.map(v=>{let [key,name]=Array.isArray(v)?v:[v,v];return `<option value="${html(key)}" ${key===selected?'selected':''}>${html(name)}</option>`}).join('')
const select=(id,label,arr,value='')=>`<select id="${id}" aria-label="${html(label)}">${options(arr,value)}</select>`
const empty=(msg='Совпадений нет. Попробуйте другую фамилию или год.')=>`<p class="empty">${html(msg)}</p>`
const docLink=n=>`<a class="doc" href="#${B[n]?'read':'source'}/${n}">${icon('book',18)}<span>${provenance(1)}${html(T[n])}</span>${icon('right',16)}</a>`
const docList=ns=>ns.length?`<div class="doclist">${uniq(ns).map(docLink).join('')}</div>`:''
const summaryPic=(h,alt)=>h?img(h,alt):`<div class="emblem"><img alt="" src="mark.svg"></div>`
const articleCard=n=>{const r=R[n];return `<a href="#story/${n}" class="storycard">${summaryPic(r.pic,r.title)}<div><h3>${provenance(r.origin)}${html(r.title)}</h3><p>${html(r.summary)}</p></div></a>`}
const stories=indices=>indices.length?`<div class="stories">${indices.map(articleCard).join('')}</div>`:''
const sourceUrl=(src)=>`<a href="${html(src.url)}" class="sourceUrl" target="_blank" rel="noreferrer noopener"><strong>${provenance(src.origin||2)}${html(src.title)} ${icon('link',17)}</strong><span>${html(src.evidence)}</span></a>${originalCitation(src)}`
const btn=(href,text,ic='',cls='primary')=>`<a class="${cls}" href="#${href}">${ic?icon(ic,20):''}${html(text)}</a>`
const treeURL=(k,mode='family')=>`tree/${k}/${mode}`
const viewPhoto=(h,alt='',context='',cls='',eager=false)=>`<button type="button" class="photoOpen ${cls}" data-photo="${h}" data-set="${html(context)}" aria-label="${html(alt||M[h]?.caption||'Открыть снимок')}">${img(h,alt||M[h]?.caption||'', '',eager)}</button>`
const mediaText=h=>[M[h].caption,M[h].place,M[h].year].filter(Boolean).join(' · ')
const photoGrid=(hs,context='',withCaptions=true)=>`<div class="photogrid">${hs.map(h=>`<figure>${viewPhoto(h,mediaText(h),context)}${withCaptions?`<figcaption>${provenance(M[h].origin)}${window.MEDIA_NOTES?.[h]?.transcript?'<span class="noteTag">Текст</span>':''}${html(mediaText(h))}${mediaContributionCaption(M[h])}</figcaption>`:''}</figure>`).join('')}</div>`
const albumCard=a=>`<a class="albumcard" href="#album/${a.slug}">${img(a.cover||a.rows[0],a.title)}<h3>${provenance(a.origin)}${html(a.title)}</h3><small>${itemsCount(a.rows.length)} · ${html(a.category)}</small></a>`
const albumGrid=arr=>arr.length?`<div class="albumgrid">${arr.map(albumCard).join('')}</div>`:''
const sourceCount=new Set(R.flatMap(r=>r.sources.map(s=>s.url))).size
const routes=[['home','Главная'],['tree/M76','Древо'],['people','Люди'],['timeline','Хроника'],['albums','Альбомы'],['library','Читальня'],['folders','Папки'],['sources','Источники'],['gaps','Вопросы'],['contribute','Дополнить']]
let route,params,cleanup=()=>{},pageNo=0
const main=$('#content')
function frame(active){
 originBar()
 $('#header').innerHTML=`<a href="#home" class="brand"><img src="mark.svg" alt="">Семейный архив</a><nav id="menu" aria-label="Разделы">${routes.map(([url,t])=>`<a href="#${url}" ${url.split('/')[0]===active?'aria-current="page"':''}>${t}</a>`).join('')}</nav><a href="#search" class="searchLink" aria-label="Поиск" ${active==='search'?'aria-current="page"':''}>${icon('search',25)}<span>Поиск</span></a><button class="ib mobile" id="navBtn" aria-controls="menu" aria-expanded="false" aria-label="Меню">${icon('menu',26)}</button>`
 $('#navBtn').onclick=()=>{let on=$('#menu').classList.toggle('open');$('#navBtn').setAttribute('aria-expanded',on);$('#navBtn').innerHTML=icon(on?'close':'menu',24)}
 $('#foot').innerHTML=`<a class="brand" href="#home"><img src="mark.svg" alt="">Люди и годы</a><a class="muted" href="#contribute">${icon('edit',16)} Прислать документ или правку</a><a class="muted" href="#about">${icon('lock',16)} О семейном архиве</a><button class="textbtn" data-act="up">Наверх ${icon('up',17)}</button>`
}

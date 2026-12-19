'use strict'
function encoded(obj){
 const q=new URLSearchParams()
 Object.entries(obj).forEach(([k,v])=>{if(v||v===0)q.set(k,v)})
 return q.size?'?'+q:''
}
function routePage(){
 if(location.hash==='#content'){main.focus();return}
 if(viewer.open)viewer.close()
 cleanup();cleanup=()=>{};pageNo++
 const val=(location.hash.slice(1)||'home').split('?')
 const [key,...parts]=val[0].split('/')
 route=key;params=new URLSearchParams(val.slice(1).join('?'))
 configureSources()
 const [a,b,c,d]=parts.map(s=>/^[a-zA-Z0-9-]{1,36}$/.test(s)&&!Object.hasOwn(Object.prototype,s)?s:'')
 const isNum=/^\d+$/.test(a||'')
 const active=({file:'folders',register:'sources',album:'albums',person:'people',story:'timeline',stories:'timeline',read:'library',source:'sources',contribution:'sources',about:'sources'})[route]||route
 frame(route==='films'?'albums':active);main.className='page '+(route==='home'?'home':'inside')
 const siteTitle='Люди и годы'
 let title=routes.find(([url])=>url.split('/')[0]===active)?.[1]||''
 window.scrollTo(0,0)
 main.focus({preventScroll:true})
 switch(route){
  case 'folders':directoryPage(isNum?+a:0);title='Семейные папки';break
  case 'file':filePage(isNum?+a:-1);title=files[+a]?.title||'Семейные папки';break
  case 'register':registerPage(a);title='MyHeritage';break
  case 'tree':treePage(a,b,c,d);break
  case 'people':peoplePage();break
  case 'person':person(a);if(P[a])title=name(a);break
  case 'timeline':timeline();break
  case 'albums':albumsPage();break
  case 'films':title=filmPage(a);break
  case 'album':albumPage(a,b);title=A.find(v=>v.slug===a)?.title||title;break
  case 'library':libraryPage();break
  case 'read':reading(isNum?+a:0,b);title=B[+a]?.title||title;break
  case 'stories':storiesPage();title='Истории семьи';break
  case 'story':storyPage(isNum?+a:-1);title=R[+a]?.title||title;break
  case 'sources':sourcesPage();break
  case 'source':sourceDetail(a);title=T[+a]||title;break
  case 'gaps':gapsPage();title='Открытые вопросы';break
  case 'contribute':contributePage();title='Дополнить архив';break
  case 'contribution':contributionDetailPage(a);title=contributionById(a)?'Дополнение · '+contributionById(a).author:'Дополнения родных';break
  case 'search':searchPage();title='Поиск';break
  case 'about':aboutPage();title='О семейном архиве';break
  default:home();title='Семейный архив'
 }
 mountSources()
 editionContext(route,a)
 document.title=route==='home'?siteTitle+' · Семейный архив':title+' · '+siteTitle
}
window.addEventListener('hashchange',routePage)
window.addEventListener('DOMContentLoaded',routePage)
document.addEventListener('click',e=>{
 let p=e.target.closest('[data-photo]')
 if(p){showPhoto(p.dataset.photo,p.dataset.set);return}
 if(e.target.closest('[data-act="up"]'))window.scrollTo({top:0,behavior:'smooth'})
 if(e.target.closest('.skip')){e.preventDefault();main.focus()}
 if($('#menu.open')&&!e.composedPath().includes($('#navBtn')))$('#navBtn').click()
})
document.addEventListener('keydown',e=>{
 if(viewer.open||e.metaKey||e.ctrlKey||e.altKey)return
 if(e.key==='Escape'&&$('#menu.open'))$('#navBtn').click()
 if(e.key==='/'&&!e.target.matches('input,textarea,select')){
  e.preventDefault()
  if(route==='search')$('#search').focus()
  else location.hash='search'
 }
})

const replacePath=(path,obj={})=>{const next='#'+path+encoded(obj);if(location.hash!==next)history.replaceState(null,'',next)}
const replaceQuery=obj=>replacePath(location.hash.slice(1).split('?')[0],obj)
function debounce(fn,ms){
 let timer,p=pageNo
 return (...args)=>{clearTimeout(timer);timer=setTimeout(()=>{if(pageNo===p)fn(...args)},ms)}
}
function home(){
 main.innerHTML=`<div class="hero"><div class="herotext"><h1>Люди и годы</h1><p>История нашей семьи в воспоминаниях, письмах и фотографиях.</p><div class="actions">${btn('tree/M76','Открыть древо')}${btn('read/64','Читать воспоминания','','simple')}</div></div>
 <div class="heroart"><div class="photoStack">${img(F.building,'','behind',true)}${img(F.letter,'','behind script',true)}<div class="paper" id="slide"></div></div><div class="legend"><a href="#story/13" id="caption"></a><div class="dots">${button('prevSlide','left','Предыдущий снимок')}${[0,1,2].map(n=>`<button class="dot" data-slide="${n}" aria-label="Снимок ${n+1}"></button>`).join('')}${button('nextSlide','right','Следующий снимок')}</div></div></div></div>
 ${section('Из семейного альбома',`<div class="homegallery">${[[F.building,'Армавир. Почтово-телеграфная контора, 1912–1913'],[F.couple,'Маргарита и Алексей. Новочеркасск, 1927'],[F.museum,'В Музее истории медицины. Рига, 1964'],[F.lab,'Маргарита Андреева в лаборатории']].map(([h,txt])=>`<figure>${viewPhoto(h,txt,'home','',true)}<figcaption>${provenance(1)}${html(txt)}</figcaption></figure>`).join('')}</div>`,'Все альбомы','albums','home-albums')}
 <section class="openingNote"><div>${img(P.M76.photos[0],'Наталья Алексеевна Белкина')}</div><blockquote>«Хочу спасти и сохранить то, что дорого для памяти о нашей семье…»<cite><a href="#person/M76">Наталья Белкина</a> · <a href="#read/125">Своим детям. Из «Памятки»</a></cite></blockquote></section>
 <nav class="featureLinks"><a href="#tree/M76/all">${icon('tree',28)}<span><strong>Всё древо</strong><small>${namesCount(ids.length)} · ${plural(E.length,'связь','связи','связей')}</small></span>${icon('right',18)}</a><a href="#folders">${icon('book',27)}<span><strong>Семейные папки</strong><small>${numFiles(files[0].n)} · ${numFolders(filenums.filter(i=>files[i].folder).length)}</small></span>${icon('right',18)}</a></nav>
 ${section('С кого начать',profiles(['M76','M77','M234','M235','M73','M74','M66','M68']),'Все люди','people')}
 ${section('Истории семьи',stories([13,3,0,10,19,8]),'Все истории','stories')}
 ${section('Из читальни',shelf([125,64,70,62,37,17]),'Все тексты','library')}
 ${contributeCallout()}
 <div class="stats">${[[ids.length,'people','Люди'],[A.length,'albums','Альбомы'],[O.length,'library','Рукописи'],[R.length,'stories','Истории'],[sourceCount,'sources','Внешние источники']].map(([n,link,t])=>`<a href="#${link}"><strong>${size(n)}</strong>${t}</a>`).join('')}</div>`
 const slides=[[F.hero,'Станица Кавказская, 1915 год',13],[F.sisters,'Григорий и Анна Андреевы с дочерьми',0],[F.chile,'В саду у Липшицев. Чили, 1969 год',10]]
 let active=0
 function show(n){
  active=(n+slides.length)%slides.length
  const [h,t,link]=slides[active]
  $('#slide').innerHTML=viewPhoto(h,t,'slides','',true)
  $('#caption').textContent=t;$('#caption').href='#story/'+link
  $$('.dot').forEach((b,i)=>b.setAttribute('aria-pressed',i===active))
 }
 $('.dots').onclick=e=>{
  const b=e.target.closest('button')
  if(b)show(b.hasAttribute('data-slide')?+b.dataset.slide:active+(b.dataset.act==='nextSlide'?1:-1))
 }
 show(0)
}
function peoplePage(){
 const selected=params.get('letter')||''
 const letters=uniq(ids.map(k=>familyName(k)[0].toUpperCase())).sort((a,b)=>a.localeCompare(b,'ru'))
 const lineages=[['','Все ветви'],['M76','Предки Натальи'],['M77','Предки Израиля'],['M1','Фридманы'],['M5','Берманы'],['D1','Данциги'],['A1','Андреевы'],['Y1','Юдины'],['M16','Липшицы'],['M99','Шубы'],['B1','Радомысльские'],['AS11','Асланбековы и Асланбейли']]
 main.innerHTML=pageTitle('Люди',`${namesCount(ids.length)} в семейном архиве. Ищите по фамилии, месту, году или варианту имени.`)+`<div class="filters">${field('q','Имя, фамилия, город, год',params.get('q')||'')}${select('branch','Ветвь семьи',lineages,params.get('branch'))}${originOptions()}<label class="check"><input type="checkbox" id="hasPhoto" ${params.get('photo')?'checked':''}> С портретом</label></div>
 <div class="abc">${['',...letters].map(l=>`<button data-letter="${html(l)}" aria-pressed="${l===selected}">${l||'Все'}</button>`).join('')}</div><div id="persons"></div>`
 let cur=selected,limit=60
 function render(){
  const q=$('#q').value,branch=$('#branch').value,photo=$('#hasPhoto').checked,proof=$('#proofFilter').value
  let pool=ids
  if(branch){
   const ancestors=['M76','M77'].includes(branch),neighbors=new Set([branch])
   for(let id of neighbors)for(let key of (ancestors?parentIds:childIds)(id))neighbors.add(key)
   const all=ancestors?neighbors:new Set([...neighbors,...[...neighbors].flatMap(k=>kin(k,'partner'))])
   pool=pool.filter(id=>all.has(id))
  }
  const found=findNames(q,pool).filter(k=>sourceTest(k,proof)&&(!cur||familyName(k)[0].toUpperCase()===cur)&&(!photo||P[k].photos.length||P[k].pictureRefs?.length))
  replaceQuery({q,branch,proof,photo:photo?'1':'',letter:cur})
  $$('.abc button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.letter===cur))
  $('#persons').innerHTML=`<p class="resultCount" aria-live="polite">${namesCount(found.length)}</p>`+(found.length?profiles(found.slice(0,limit)):empty())+(found.length>limit?`<div class="load"><button class="secondary" id="nextPage">Показать ещё ${Math.min(60,found.length-limit)}</button></div>`:'')
  if($('#nextPage'))$('#nextPage').onclick=()=>{limit+=60;render()}
 }
 $('.abc').onclick=e=>{if(!e.target.hasAttribute('data-letter'))return;cur=e.target.dataset.letter;limit=60;render()}
 $('#q').oninput=debounce(()=>{cur='';limit=60;render()},100)
 $('#proofFilter').onchange=$('#branch').onchange=$('#hasPhoto').onchange=()=>{cur='';limit=60;render()}
 render()
}
function person(k){
 if(!P[k]){peoplePage();return}
 if(!inSourcePerson(k)){
  main.innerHTML=pageTitle(name(k))+empty(loc('Для этого человека нет сведений из отмеченных источников.','This profile has no records from the selected sources.','אין מידע על אדם זה במקורות שנבחרו.'))
  return
 }
 const p=P[k],dates=[['Рождение',dateText(p.birth),p.birthplace,'birth','birthplace'],['Смерть',dateText(p.death),p.deathplace,'death','deathplace'],['Место захоронения','',p.burial,'','burial']].filter(([,a,b])=>a||b)
 const alt=uniq([p.name,p.married&&!name(k).endsWith(' '+p.married)?p.married:'',...p.aliases.filter(x=>/[а-яё]/i.test(x)&&(language==='ru'||x===p.originalName))]).filter(v=>v!==name(k))
 const other=kin(k,'step','stepchild','uncle','nibling','grand','grandchild','engaged','cousin','second_cousin')
 const groups=[['Родители',parentIds(k)],['Браки и семья',kin(k,'partner')],['Дети',childIds(k)],['Братья и сёстры',siblings(k)],['Другие связи',other]]
 const mediaItems=uniq([...p.photos.slice(1),...p.related||[]]).filter(h=>inSource(M[h].origin))
 const shots=mediaItems.filter(h=>!M[h].contextIds?.includes(k))
 const possible=mediaItems.filter(h=>M[h].possibleIds?.includes(k))
 const contextual=mediaItems.filter(h=>M[h].contextIds?.includes(k)&&!M[h].possibleIds?.includes(k))
 const facts=(p.photoNotes||[]).filter(n=>inSource(n.origin)).map(n=>`<article class="photoFact"><p>${provenance(n.origin)}${html(n.text)}</p><div>${n.media.map(h=>viewPhoto(h,mediaText(h),'person/'+k)).join('')}</div></article>`).join('')
 const articles=p.sources.map(Number),albums=A.filter(a=>inSource(a.origin)&&a.ids.includes(k))
 const paths='M76'
 main.innerHTML=`${back('people','Все люди')}<div class="personIntro"><div>${p.photos.length?viewPhoto(p.photos[0],name(k),'person/'+k,'profilephoto',true):portrait(k,true)}</div><div><div class="nameSource">${provenance(p.origin,true)}</div><h1>${html(name(k))}</h1>${alt.length?`<p class="alt">${html(alt.join(' · '))}</p>`:''}<div class="lifedates">${dates.map(([t,a,b,x,y])=>`<div><small>${t}</small><span>${[a&&provenance(p.origins[x])+html(a),b&&(a&&p.origins[x]===p.origins[y]?'':provenance(p.origins[y]))+html(b)].filter(Boolean).join(' · ')}${x?fieldContributionTag(p,x):''}${y&&p.addedBy?.[y]!==p.addedBy?.[x]?fieldContributionTag(p,y):''}</span></div>`).join('')}</div>
 <div class="actions">${btn(treeURL(k),'В центре древа','tree')}${k!=='M76'?btn('tree/'+k+'/path/'+paths,`Связь с Натальей`,'','secondary'):''}</div></div></div>
 ${biography(k)}
 <div class="familygroups">${groups.map(([title,arr])=>arr.length?`<section><h2>${title}</h2>${arr.map(v=>{let direction=graph[k].find(e=>e.k===v);const d=direction?.e
 return `<div class="relative">${profile(v,relationLabel(v,direction?.t||'sibling',d),'person',kinMark(k,v),d)}<a class="ib" href="#tree/${v}" aria-label="Древо · ${html(name(v))}">${icon('tree')}</a></div>`}).join('')}</section>`:'').join('')}</div>
 ${section('Сведения со снимков',facts)}
 ${section('Фотографии и документы',shots.length?photoGrid(shots,'person/'+k):'')}
 ${possible.length?`<details class="contextPhotos possiblePhotos"><summary>Предположительные опознания · ${possible.length}</summary><p>Эти предположения основаны на семейных рассказах и деталях снимков. Откройте фотографию, чтобы увидеть основания.</p>${photoGrid(possible,'person/'+k)}</details>`:''}
 ${contextual.length?`<details class="contextPhotos"><summary>Из связанных альбомов · ${contextual.length}</summary><p>Здесь человек упомянут в связи с альбомом, событием или документом. Он может не быть в кадре.</p>${photoGrid(contextual,'person/'+k)}</details>`:''}
 ${section('Истории',stories(articles))}
 ${section('Семейные источники',docList(p.docs))}
 ${section('Альбомы',albumGrid(albums))}
 <div class="provenance"><div class="linkMap">${btn('tree/'+k+'/all','Всё древо','tree','secondary')}</div><h3>О записи</h3>${personContributionsBlock(k)}${p.refs.length?`<p>${provenance(1)}Семейная база MyHeritage · ${p.refs.map(prevVersions).join(' ')}</p>`:''}${p.aliases.some(v=>/[A-Za-z]/.test(v))?`<p>Варианты в документах · ${html(p.aliases.filter(v=>/[a-z]/i.test(v)).join(' · '))}</p>`:''}<details><summary>Источники родственных связей</summary>${graph[k].map(e=>`<div class="edgeref"><a href="#person/${e.k}">${provenance(e.e.origin)}${relationLabel(e.k,e.t,e.e)} · ${html(name(e.k))}</a><div>${edgeSources(e.e)}</div></div>`).join('')}</details><div class="personContribAction">${contributeActionLink('person='+k)}</div></div>`
}

'use strict'
const idxStories=R.map((r,i)=>i)
const indexedStories=R.map(r=>norm([r.title,r.summary,...r.sources.flatMap(s=>[s.title,s.evidence]),...r.ids.map(k=>cacheNames[k])].join(' ')))
const searchStories=q=>idxStories.filter(i=>inSource(R[i].origin)&&matches(indexedStories[i],q))
const extSources=Array.from(new Map(R.flatMap((r,i)=>r.sources.map(v=>[v.url,{...v,i}]))).values())
const txts=Object.keys(T).map(Number).sort((a,b)=>T[a].localeCompare(T[b],'ru'))
const edition=(r,n)=>`<a class="hit" href="#story/${n}"><strong>${html(r.title)}</strong><p>${html(r.summary.slice(0,180))}…</p></a>`
function storiesPage(){
 main.innerHTML=pageTitle('Истории семьи','Воспоминания, старые фотографии и находки в открытых архивах.',btn('sources','Источники','','secondary'))+`<div class="filters">${field('rq','Человек, место или тема',params.get('q')||'')}${select('rType','Вид источника',[['','Все истории'],['web','С внешними источниками'],['archive','С семейными документами']],params.get('type'))}</div><div id="stories"></div>`
 const render=()=>{
  const q=$('#rq').value,type=$('#rType').value
  replaceQuery({q,type})
  const arr=searchStories(q).filter(i=>!type||(type==='web'?R[i].sources.length:R[i].docs.length))
  $('#stories').innerHTML=`<p class="resultCount">${plural(arr.length,'история','истории','историй')}</p>`+(stories(arr)||empty())
 }
 $('#rq').oninput=debounce(render,125);$('#rType').onchange=render;render()
}
function storyPage(n){
 const r=R[n]
 if(!r){storiesPage();return}
 const next=idxStories.filter(i=>i!==+n&&R[i].ids.some(k=>r.ids.includes(k))).sort((a,b)=>R[b].ids.filter(k=>r.ids.includes(k)).length-R[a].ids.filter(k=>r.ids.includes(k)).length).slice(0,3)
 const pic=M[r.pic],ratio=pic?pic.w/pic.height:1
 main.innerHTML=`${back('stories','Все истории')}<article class="storyintro ${pic?'':'solo'}"><div><small>${provenance(r.origin)}${html(r.confidence)}</small><h1>${html(r.title)}</h1>${storyContributionBlock(r)}<div class="prose">${r.summary.split('\n').map(t=>`<p>${html(t)}</p>`).join('')}</div><div class="personContribAction">${contributeActionLink('story='+n)}</div></div>${pic?`<figure class="${ratio<.9?'vertical':''}">${viewPhoto(r.pic,pic.caption,'','',true)}<figcaption>${html(mediaText(r.pic))}</figcaption></figure>`:''}</article>
 ${r.sources.length?section('Свидетельства и публикации',`<div class="sourcelist">${r.sources.map(sourceUrl).join('')}</div>`):''}
 ${section('Семейные документы',docList(r.docs))}${section('Люди этой истории',r.ids.length?profiles(r.ids):'')}${section('Связанные истории',stories(next))}`
}
function sourcesPage(){
 const publications=extSources.filter(s=>inSource(s.origin||2))
 main.innerHTML=pageTitle('Источники','Рукописи из семейных папок, метрические книги, архивные записи и публикации.','<div class="actions">'+btn('folders','Папки','book','secondary')+btn('about','О собрании','','secondary')+'</div>')+
 `<div class="tabs"><button data-tab="external">Внешние · ${publications.length}</button><button data-tab="local">Семейные · ${txts.length}</button><button data-tab="contributions">${provenance(4)}Дополнения родных · ${getContributions().length}</button><button data-tab="trees">MyHeritage</button></div><div id="filterSource" class="filters">${field('sq','Название, фамилия или архив',params.get('q')||'')}</div><div id="sourceRows"></div>`
 const types={external:2,local:1,contributions:4,trees:1}
 const available=Object.keys(types).filter(tab=>inSource(types[tab]))
 for(const button of $$('[data-tab]',main))if(!available.includes(button.dataset.tab))button.remove()
 let tab=available.includes(params.get('tab'))?params.get('tab'):available[0]
 if(!tab){
  $('#filterSource').remove()
  $('.tabs',main).remove()
  return
 }
 const render=()=>{
  const q=$('#sq').value
  replaceQuery({q,tab});$$('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===tab))
  $('#filterSource').hidden=tab==='trees'
  if(tab==='external'){
   const arr=publications.filter(s=>matches(norm([s.title,s.evidence,s.url,indexedStories[s.i]].join(' ')),q))
   $('#sourceRows').innerHTML=arr.length?`<div class="sourcelist">${arr.map(s=>`<div>${sourceUrl(s)}<a class="sourceStory" href="#story/${s.i}">${html(R[s.i].title)} ${icon('right',16)}</a></div>`).join('')}</div>`:empty()
  }else if(tab==='local'){
   const arr=txts.filter(n=>matches(norm([T[n],B[n]?.desc,...(B[n]?.ids||[]).map(k=>cacheNames[k])].join(' ')),q))
   $('#sourceRows').innerHTML=arr.length?`<div class="sourcelist">${arr.map(n=>`<div class="sourceIndex"><a href="#source/${n}"><strong>${provenance(1)}${html(T[n])}</strong></a>${B[n]?`<a href="#read/${n}" class="sourceStory">Читать ${icon('right',15)}</a>`:''}</div>`).join('')}</div>`:empty()
  }else if(tab==='contributions'){
   $('#sourceRows').innerHTML=contributionsTabHtml(q)
  }else{
   $('#sourceRows').innerHTML='<div class="prose"><p>Архив сохранил 115 версий трёх семейных проектов. <a href="#folders?kind=version">Посмотреть все сохранения</a></p><p> У одного человека может быть несколько номеров, если его включили в разные родословные. Номера из каждого проекта сохранились в карточке.</p></div>'+[['M','Моя семья','MyFamily'],['D','Данциги','Danzigi'],['Y','Юдины','Youdins']].map(([key,title,orig])=>{
    const pool=ids.filter(k=>P[k].refs.some(v=>v.startsWith(key)))
    return `<details class="project"><summary>${title} · ${orig} · ${namesCount(pool.length)}</summary>${profiles(pool)}</details>`
   }).join('')
  }
 }
 $('#sq').oninput=debounce(render,160)
 $$('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;$('#sq').value='';render()})
 render()
}
function sourceDetail(n){
 n=+n
 if(!T[n]){sourcesPage();return}
 const b=B[n],rs=idxStories.filter(i=>R[i].docs.includes(n)),arr=A.filter(a=>a.docs.includes(n)),ppl=ids.filter(k=>P[k].docs.includes(n))
 const tag=b?.abridged?'Избранные фрагменты. В электронной версии опущены служебные сведения и часть приложений.':'Электронная версия семейной рукописи.'
 main.innerHTML=back('sources?tab=local','Семейные источники')+pageTitle(T[n],b?.desc||'Из собрания семьи.',b?btn('read/'+n,'Читать','book'):'')+`<div class="prose"><p>${b?html([b.author,tag].filter(Boolean).join(' · ')):'Содержание представлено в связанных материалах.'}</p></div>`+readingNote(n)+relatedFolders(n)+section('Альбомы',albumGrid(arr))+section('По этому источнику',stories(rs))+section('Связанные записи',ppl.length?profiles(ppl):'')
}
function searchPage(){
 main.innerHTML=pageTitle('Поиск по архиву')+`<div class="filters">${field('search','Имя, город, год или фраза из письма',params.get('q')||'')}</div><div id="found"></div><div id="passages"></div>`
 function render(){
  const q=$('#search').value.trim()
  replaceQuery({q});$('#passages').innerHTML=''
  if(!q){$('#found').innerHTML=section('Часто встречаются в архиве',sourceSuggestions())+section('Открыть раздел',`<div class="browse">${[['people','Все люди'],['tree/M76/all','Всё древо'],['folders','Папки'],['stories','Истории семьи'],['timeline','Хроника'],['albums','Альбомы'],['library','Читальня'],['sources','Источники'],['contribute','Дополнить архив']].map(([u,t])=>btn(u,t,'','secondary')).join('')}</div>`);return}
  const results=findNames(q),arts=searchStories(q),books=O.filter(n=>inSource(1)&&matches(norm([B[n].title,B[n].author,B[n].desc].join(' ')),q))
  const MN=window.MEDIA_NOTES||{}
  const hs=Object.keys(M).filter(h=>inSource(M[h].origin)&&matches(norm([mediaText(h),MN[h]?.desc,MN[h]?.transcript,MN[h]?.originalTranscript,MN[h]?.cameraDate,MN[h]?.imprint,MN[h]?.filePeriod,MN[h]?.albumPeriod,MN[h]?.file].filter(Boolean).join(' ')),q))
  const group=(title,rows,content,url)=>rows.length?section(`${title} · ${rows.length}`,content,rows.length>6?'Показать все':'',url+'?q='+encodeURIComponent(q)):''
  $('#found').innerHTML=group('Люди',results,profiles(results.slice(0,8)),'people')+group('Истории',arts,stories(arts.slice(0,6)),'stories')+group('Читальня',books,shelf(books.slice(0,6)),'library')+group('Снимки и документы',hs,photoGrid(hs.slice(0,8)),'albums')||empty('В названиях и карточках совпадений нет.')
  const videos=films.filter(f=>inSource(f.origin)&&matches(norm(f.title+' '+f.desc+' Армавир видео'),q))
  if(videos.length){
   if(!arts.length&&!results.length&&!books.length&&!hs.length)$('#found').innerHTML=''
   $('#found').insertAdjacentHTML('beforeend',section('Видео',filmLinks(videos)))
  }
  if(inSource(1))searchBooks(q,$('#passages'),O,60)
 }
 $('#search').oninput=debounce(render,190);render();$('#search').focus({preventScroll:true})
}
function aboutPage(){
 main.innerHTML=back('home','Главная')+`<div class="about prose"><h1>О семейном архиве</h1><p>У этого собрания есть свой голос. Наталья Алексеевна Белкина записывала воспоминания родителей, разыскивала близких в разных странах, переписывала письма и подписывала старые фотографии. Её рукопись «Люди и годы» дала название всему архиву.</p>
 <h2>Семейное древо</h2><p>В древе собраны ${namesCount(ids.length)}. Основой стали три семейных проекта MyHeritage и их резервные копии. К ним добавились люди из писем и рукописей, метрических книг, свидетельских листов, воспоминаний родственников и архивных публикаций.</p>
 <p>Кнопка «Как связаны» показывает путь между двумя людьми. В обычном режиме учитываются супруги и приёмная семья. В режиме кровного родства путь проходит через общих предков или прямо засвидетельствованное родство. Каждый переход можно проверить по ссылке рядом с ним.</p>
 <h2>Письма и воспоминания</h2><p>В читальне сохранена авторская речь. Вёрстка и пробелы приведены к единому виду. В ряде текстов опущены адресные строки, повторы, приложения и отдельные фрагменты. Фотографии вынесены в альбомы. В источниках можно открыть список материалов, связанных с каждой рукописью.</p>
 <p>Тексты раздела «Истории семьи» составлены по документам и воспоминаниям. Указания на родство в мемуарах отражают рассказ автора. Дни в исторических выписках могут следовать принятому тогда календарю. У ряда современных записей указан только год рождения.</p>
 <h2>Личный доступ</h2><p>Внутренний поиск работает в браузере. На страницах нет внешней аналитики. Ссылки на архивы и публикации ведут на сайты этих учреждений.</p>
 <div class="actions">${btn('sources','Источники')}${btn('stories','Истории семьи','','secondary')}</div></div>`
}

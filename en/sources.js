'use strict'
const idxStories=R.map((r,i)=>i)
const indexedStories=R.map(r=>norm([r.title,r.summary,...r.sources.flatMap(s=>[s.title,s.evidence]),...r.ids.map(k=>cacheNames[k])].join(' ')))
const searchStories=q=>idxStories.filter(i=>inSource(R[i].origin)&&matches(indexedStories[i],q))
const extSources=Array.from(new Map(R.flatMap((r,i)=>r.sources.map(v=>[v.url,{...v,i}]))).values())
const txts=Object.keys(T).map(Number).sort((a,b)=>T[a].localeCompare(T[b],'en'))
const edition=(r,n)=>`<a class="hit" href="#story/${n}"><strong>${html(r.title)}</strong><p>${html(r.summary.slice(0,180))}…</p></a>`
function storiesPage(){
 main.innerHTML=pageTitle('Family stories','Memories, old photographs and discoveries in public archives.',btn('sources','Sources','','secondary'))+`<div class="filters">${field('rq','Person, place or subject',params.get('q')||'')}${select('rType','Source type',[['','All stories'],['web','With external sources'],['archive','With family documents']],params.get('type'))}</div><div id="stories"></div>`
 const render=()=>{
  const q=$('#rq').value,type=$('#rType').value
  replaceQuery({q,type})
  const arr=searchStories(q).filter(i=>!type||(type==='web'?R[i].sources.length:R[i].docs.length))
  $('#stories').innerHTML=`<p class="resultCount">${plural(arr.length,'story','stories','stories')}</p>`+(stories(arr)||empty())
 }
 $('#rq').oninput=debounce(render,125);$('#rType').onchange=render;render()
}
function storyPage(n){
 const r=R[n]
 if(!r){storiesPage();return}
 const next=idxStories.filter(i=>i!==+n&&R[i].ids.some(k=>r.ids.includes(k))).sort((a,b)=>R[b].ids.filter(k=>r.ids.includes(k)).length-R[a].ids.filter(k=>r.ids.includes(k)).length).slice(0,3)
 const pic=M[r.pic],ratio=pic?pic.w/pic.height:1
 main.innerHTML=`${back('stories','All stories')}<article class="storyintro ${pic?'':'solo'}"><div><small>${provenance(r.origin)}${html(r.confidence)}</small><h1>${html(r.title)}</h1>${storyContributionBlock(r)}<div class="prose">${r.summary.split('\n').map(t=>`<p>${html(t)}</p>`).join('')}</div><div class="personContribAction">${contributeActionLink('story='+n)}</div></div>${pic?`<figure class="${ratio<.9?'vertical':''}">${viewPhoto(r.pic,pic.caption,'','',true)}<figcaption>${html(mediaText(r.pic))}</figcaption></figure>`:''}</article>
 ${r.sources.length?section('Records and publications',`<div class="sourcelist">${r.sources.map(sourceUrl).join('')}</div>`):''}
 ${section('Family documents',docList(r.docs))}${section('People in this story',r.ids.length?profiles(r.ids):'')}${section('Related stories',stories(next))}`
}
function sourcesPage(){
 const publications=extSources.filter(s=>inSource(s.origin||2))
 main.innerHTML=pageTitle('Sources','Family manuscripts, vital registers, archival records and publications.','<div class="actions">'+btn('folders','Folders','book','secondary')+btn('about','About the collection','','secondary')+'</div>')+
 `<div class="tabs"><button data-tab="external">External · ${publications.length}</button><button data-tab="local">Family · ${txts.length}</button><button data-tab="contributions">${provenance(4)}Family contributions · ${getContributions().length}</button><button data-tab="trees">MyHeritage</button></div><div id="filterSource" class="filters">${field('sq','Title, surname or archive',params.get('q')||'')}</div><div id="sourceRows"></div>`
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
   $('#sourceRows').innerHTML=arr.length?`<div class="sourcelist">${arr.map(n=>`<div class="sourceIndex"><a href="#source/${n}"><strong>${provenance(1)}${html(T[n])}</strong></a>${B[n]?`<a href="#read/${n}" class="sourceStory">Read ${icon('right',15)}</a>`:''}</div>`).join('')}</div>`:empty()
  }else if(tab==='contributions'){
   $('#sourceRows').innerHTML=contributionsTabHtml(q)
  }else{
   $('#sourceRows').innerHTML='<div class="prose"><p>The archive preserves 115 versions of three family projects. <a href="#folders?kind=version">See all versions</a></p><p> The same person may have a different number in each tree. Their profile preserves each original reference.</p></div>'+[['M','My family','MyFamily'],['D','The Danzigs','Danzigi'],['Y','The Yudin family','Youdins']].map(([key,title,orig])=>{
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
 const tag=b?.abridged?'Selected passages. This reading edition omits administrative details and some appendices.':'Digital edition of a family manuscript.'
 main.innerHTML=back('sources?tab=local','Family sources')+pageTitle(T[n],b?.desc||'From the family collection.',b?btn('read/'+n,'Read','book'):'')+`<div class="prose"><p>${b?html([b.author,tag].filter(Boolean).join(' · ')):'Explore this item in the related material below.'}</p></div>`+readingNote(n)+relatedFolders(n)+section('Albums',albumGrid(arr))+section('Based on this source',stories(rs))+section('Related records',ppl.length?profiles(ppl):'')
}
function searchPage(){
 main.innerHTML=pageTitle('Search the archive')+`<div class="filters">${field('search','Name, city, year or phrase from a letter',params.get('q')||'')}</div><div id="found"></div><div id="passages"></div>`
 function render(){
  const q=$('#search').value.trim()
  replaceQuery({q});$('#passages').innerHTML=''
  if(!q){$('#found').innerHTML=section('Often mentioned in the archive',sourceSuggestions())+section('Browse by section',`<div class="browse">${[['people','Everyone'],['tree/M76/all','Full tree'],['folders','Folders'],['stories','Family stories'],['timeline','Timeline'],['albums','Albums'],['library','Library'],['sources','Sources'],['contribute','Contribute']].map(([u,t])=>btn(u,t,'','secondary')).join('')}</div>`);return}
  const results=findNames(q),arts=searchStories(q),books=O.filter(n=>inSource(1)&&matches(norm([B[n].title,B[n].author,B[n].desc].join(' ')),q))
  const MN=window.MEDIA_NOTES||{}
  const hs=Object.keys(M).filter(h=>inSource(M[h].origin)&&matches(norm([mediaText(h),MN[h]?.desc,MN[h]?.transcript,MN[h]?.originalTranscript,MN[h]?.cameraDate,MN[h]?.imprint,MN[h]?.filePeriod,MN[h]?.albumPeriod,MN[h]?.file].filter(Boolean).join(' ')),q))
  const group=(title,rows,content,url)=>rows.length?section(`${title} · ${rows.length}`,content,rows.length>6?'Show all':'',url+'?q='+encodeURIComponent(q)):''
  $('#found').innerHTML=group('People',results,profiles(results.slice(0,8)),'people')+group('Stories',arts,stories(arts.slice(0,6)),'stories')+group('Library',books,shelf(books.slice(0,6)),'library')+group('Photos and documents',hs,photoGrid(hs.slice(0,8)),'albums')||empty('No matching titles or profiles.')
  const videos=films.filter(f=>inSource(f.origin)&&matches(norm(f.title+' '+f.desc+' Armavir on film'),q))
  if(videos.length){
   if(!arts.length&&!results.length&&!books.length&&!hs.length)$('#found').innerHTML=''
   $('#found').insertAdjacentHTML('beforeend',section('Video',filmLinks(videos)))
  }
  if(inSource(1))searchBooks(q,$('#passages'),O,60)
 }
 $('#search').oninput=debounce(render,190);render();$('#search').focus({preventScroll:true})
}
function aboutPage(){
 main.innerHTML=back('home','Home')+`<div class="about prose"><h1>About the archive</h1><p>Natalia Alexeyevna Belkina wrote down her parents’ memories, searched for relatives in different countries, copied letters and put names to old photographs. Her manuscript “People and Years” gave this archive its name.</p>
 <h2>Family tree</h2><p>The tree includes ${namesCount(ids.length)}. Three MyHeritage projects and their backups form the foundation of the tree. Letters, manuscripts, vital records, Pages of Testimony, family memories and archival publications helped identify additional relatives.</p>
 <p>“Connections” shows the path between two people. By default it includes spouses and adoptive relatives. “Blood relatives only” traces shared ancestors and documented blood relationships. Each step links to its source.</p>
 <h2>Letters and memoirs</h2><p>The Russian edition keeps the authors’ words with consistent spacing and formatting. Some addresses, repetitions, appendices and passages have been omitted. Photographs appear in the albums. Each source page links to the related material.</p>
 <p>Family stories draw on records and memories. Accounts of kinship in memoirs reflect the writer’s recollections. Historical dates may use the calendar of the time. Some recent profiles show only the year of birth.</p>
 <h2>Private access</h2><p>Search runs in your browser. The site uses no external analytics. Links to archives and publications take you to the institutions’ own websites.</p>
 <div class="actions">${btn('sources','Sources')}${btn('stories','Family stories','','secondary')}</div></div>`
}

'use strict'
function albumsPage(){
 const cats=[...uniq(A.map(a=>a.category)),'Видео']
 main.innerHTML=pageTitle('Альбомы','Семейные портреты, рукописные письма, старые улицы и страницы метрических книг.')+`<div class="filters">${field('aq','Альбом, подпись или имя',params.get('q')||'')}${select('category','Тип альбома',[['','Все альбомы'],...cats,['portraits',portraitLabel()]],params.get('group'))}</div><div id="arows"></div>`
 function render(){
  const q=$('#aq').value,group=$('#category').value,filtered=A.filter(a=>inSource(a.origin)&&(!group||a.category===group))
  const results=filtered.filter(a=>matches(norm([a.title,a.desc,...a.ids.map(name)].join(' ')),q))
  const MN=window.MEDIA_NOTES||{}
  let hs=q.trim()?uniq(filtered.flatMap(a=>a.rows)).filter(h=>matches(norm([mediaText(h),MN[h]?.desc,MN[h]?.transcript,MN[h]?.originalTranscript,MN[h]?.cameraDate,MN[h]?.imprint,MN[h]?.filePeriod,MN[h]?.albumPeriod,MN[h]?.file,...M[h].ids.map(name)].filter(Boolean).join(' ')),q)):[]
  replaceQuery({q,group})
  const videos=films.filter(f=>inSource(f.origin)&&(!group||group==='Видео')&&matches(norm([f.title,f.desc,'Армавир видео'].join(' ')),q))
  const shelf=inSource(2)?pictureShelf(q,group):''
  $('#arows').innerHTML=shelf+filmLinks(videos)+albumGrid(results)+(hs.length?section('По подписям',photoGrid(hs.slice(0,120))):'')+(!results.length&&!hs.length&&!videos.length&&!shelf?empty():'')
 }
 $('#aq').oninput=debounce(render,130);$('#category').onchange=render;render()
}
function lessonIndex(album){
 const notes=window.MEDIA_NOTES||{}
 const starts=album.rows.filter((h,i)=>notes[h]?.lesson&&notes[h].lesson!==notes[album.rows[i-1]]?.lesson)
 if(!starts.length)return ''
 const links=starts.map(h=>`<button type="button" class="secondary" data-photo="${h}" data-set="album/${album.slug}"><bdi>${html(M[h].caption)}</bdi></button>`)
 return `<details class="lessonIndex" open><summary>${loc('К уроку','Jump to a lesson','מעבר לשיעור')}</summary><div>${links.join('')}</div></details>`
}
function albumPage(slug,photo){
 const a=A.find(a=>a.slug===slug)
 if(!a){albumsPage();return}
 main.innerHTML=back('albums','Все альбомы')+pageTitle(a.title,a.desc)+`<div class="fileSlide"><span class="count">${itemsCount(a.rows.length)}</span> <button type="button" class="secondary" data-photo="${a.rows[0]}" data-set="album/${a.slug}">${icon('next',18)} Листать альбом</button></div>`+lessonIndex(a)+photoGrid(a.rows,'album/'+slug)+section('Люди этой главы',a.ids.length?profiles(a.ids):'')+section('Из семейного архива',docList(a.docs))
 returnAlbum='#album/'+slug
 if(photo&&a.rows.includes(photo))showPhoto(photo,'album/'+slug)
}
const viewer=$('#viewer')
let currentSet=[],currentPhoto=0,scale=1,origin=''
let displayedPhotoHash='',returnAlbum=''
function photoRole(h,k){
 if(M[h].possibleIds?.includes(k))return 'possible'
 return M[h].contextIds?.includes(k)?'context':'direct'
}
function showPhoto(h,set=''){
 if(!Object.hasOwn(M,h))return
 const [group,id]=set.split('/')
 let hs=group==='file'&&files[+id]?.gallery?files[+id].gallery:group==='contrib'&&contributionById(id)?.media?contributionById(id).media:group==='person'&&P[id]?[...P[id].photos,...P[id].related||[]].filter(x=>inSource(M[x].origin)&&photoRole(x,id)===photoRole(h,id)):group==='home'?[F.building,F.couple,F.museum,F.lab]:group==='slides'?[F.hero,F.sisters,F.chile]:A.find(a=>a.slug===(id||M[h].albums[0]))?.rows||[h]
 origin=set;currentSet=uniq(hs.includes(h)?hs:[h,...hs]);currentPhoto=currentSet.indexOf(h)
 if(!viewer.open)viewer.showModal()
 document.body.classList.add('locked')
 photoSlide(0)
}
function photoSlide(delta){
 currentPhoto=(currentPhoto+delta+currentSet.length)%currentSet.length
 const h=currentSet[currentPhoto],m=M[h],a=A.find(a=>a.slug===m.albums[0]),mn=(window.MEDIA_NOTES||{})[h]||{}
 const album=origin.startsWith('album/')&&A.find(v=>'album/'+v.slug===origin&&v.rows.includes(h))||a
 const link=album?'#album/'+album.slug+'/'+h:''
 if(route==='album'&&link){
  displayedPhotoHash=link
  history.replaceState(history.state,'',link)
 }
 const copyButton=link?`<button type="button" class="otherFrame" data-act="copyPhoto" data-link="${html(link)}" aria-live="polite">Скопировать ссылку на снимок</button>`:''
 scale=1
 const st=R.findIndex(r=>r.pic===h)
 const storyIds=uniq([st>=0?st:null,...(mn.stories||[])].filter(x=>x!=null&&R[x]))
 const [diary,entry]=mn.diaryEntry||[]
 const diaryLink=B[diary]&&Number.isInteger(entry)?`<a class="diarySource" href="#read/${diary}/${entry}">В дневнике Натальи</a>`:''
 const otherFrame=(key,label)=>M[key]&&inSource(M[key].origin)?`<button type="button" class="otherFrame" data-photo="${key}" data-set="${html(origin)}">${label}</button>`:''
 const detailLabel=k=>{
  const detail=window.MEDIA_NOTES?.[k]
  if(detail?.unresolved)return 'Имя уточняется'
  if(detail?.sceneDetail)return html(M[k]?.caption||'Отдельный кадр')
  return detail?.portraitOf?'Фрагмент снимка · '+html(name(detail.portraitOf)):'Фрагмент снимка'
 }
 const pages=(mn.companionPages||[]).map(k=>otherFrame(k,html(M[k]?.caption||''))).join('')
 const extraFrames=pages+otherFrame(mn.reverse,'Оборотная сторона')+otherFrame(mn.front,'Лицевая сторона')+otherFrame(mn.fullFrame,'Полный снимок')+(mn.portraitDetails||[]).map(k=>otherFrame(k,detailLabel(k))).join('')+(mn.copies||[]).map(k=>otherFrame(k,'Другая копия')).join('')
 const [book,page,paragraph]=mn.citation||[]
 const citation=B[book]&&Number.isInteger(paragraph)?`<a class="captionSource" href="#read/${book}/${paragraph}">Источник, с. <bdi>${html(page)}</bdi></a>`:''
 const dates=[['Дата на снимке',mn.imprint],['Дата камеры',mn.cameraDate],['Период папки',mn.albumPeriod],['В названии файла',mn.filePeriod]]
  .filter(([,value])=>value)
  .map(([label,value])=>`${label} <bdi>${html(value)}</bdi>`).join(' · ')
 const dateLine=dates?`<p class="photoDating">${dates}</p>`:''
 const landmark=mn.landmark&&/^https:\/\//.test(mn.landmark)&&inSource(2)?`<a href="${html(mn.landmark)}" target="_blank" rel="noopener noreferrer">${provenance(2)}О месте ${icon('link',14)}</a>`:''
 const linkedPeople=m.ids.map(k=>{
  const label=m.possibleIds?.includes(k)?'<small>Возможно · </small>':m.contextIds?.includes(k)?'<small>Связано с записью · </small>':''
  return `<a href="#person/${k}">${label}${html(name(k))}</a>`
 }).join('')
 const photoLinks=m.ids.length>10?`<details class="linkedProfiles"><summary>Связанные профили · ${m.ids.length}</summary><div>${linkedPeople}</div></details>`:linkedPeople
 const origTx=mn.lesson&&mn.originalTranscript&&mn.originalTranscript!==mn.transcript?`<details class="transcriptOrig"><summary>Текст тетради</summary><div class="transcriptBody" dir="auto">${html(mn.originalTranscript)}</div></details>`:''
 const txHtml=mn.transcript?`<details class="lightTranscript"${mn.transcript.length<=1200?' open':''}><summary>${mn.lesson?'Перевод и словарь':'Расшифровка текста'}</summary><div class="transcriptBody" dir="auto">${html(mn.transcript)}</div>${origTx}</details>`:''
 viewer.innerHTML=`<div class="lightTop"><span>${currentPhoto+1} / ${currentSet.length}</span><div>${button('smaller','sub','Уменьшить')}${button('original','fit','По размеру окна')}${button('larger','add','Увеличить')}${button('close','close','Закрыть')}</div></div>
 <div class="lightStage">${currentSet.length>1?button('prev','left','Предыдущий снимок'):''}<div class="lightImage" tabindex="0">${img(h,m.caption,'',true)}</div>${currentSet.length>1?button('next','right','Следующий снимок'):''}</div>
 <div class="lightLegend"><h2>${provenance(m.origin)}${html(mediaText(h))}</h2>${mn.desc?`<p class="lightDesc">${html(mn.desc)}</p>`:''}${dateLine}${txHtml}<div>${copyButton}${citation}${diaryLink}${extraFrames}${landmark}${m.mini?'<span>Сохранившаяся миниатюра</span>':''}${mediaContributionLink(m)}${m.archive?`<a href="${html(m.archive)}" target="_blank" rel="noopener noreferrer">${provenance(2)}Архивная запись${m.archiveTab?' · '+loc('запись ','record ','רשומה ')+m.archiveTab:''} ${icon('link',14)}</a>`:''}${mediafiles[h]?.length?`<a href="#file/${mediafiles[h][0]}">В папке ${html(m.original||'')}</a>`:(mn.folder?`<span class="lightFolder">${html(mn.folder)}${mn.file?' / '+html(mn.file):''}</span>`:'')}${storyIds.map(i=>`<a href="#story/${i}">${html(R[i].title)}</a>`).join('')}${a?`<a href="#album/${a.slug}">${html(a.title)}</a>`:''}${photoLinks}${m.docs.filter(n=>T[n]).map(n=>`<a href="#${B[n]?'read':'source'}/${n}">${html(T[n])}</a>`).join('')}</div></div>`
 if(delta)$('#viewer [data-act="'+(delta>0?'next':'prev')+'"]')?.focus({preventScroll:true})
 else $('#viewer [data-act="close"]').focus({preventScroll:true})
 let x=0,y=0
 const view=$('.lightImage')
 view.ontouchstart=e=>{x=e.touches[0].clientX;y=e.touches[0].clientY}
 view.ontouchend=e=>{
  let dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y
  if(scale===1&&Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy))photoSlide(dx>0?-1:1)
 }
}
function zoomPhoto(amount){
 const el=$('.lightImage'),image=$('img',el),factor=Math.min(5,Math.max(1,scale+amount))
 if(factor===1){scale=1;image.removeAttribute('style');image.className='';return}
 const m=M[currentSet[currentPhoto]],initial=Math.min(el.clientWidth/m.w,el.clientHeight/m.height)
 const fx=(el.scrollLeft+el.clientWidth/2)/el.scrollWidth,fy=(el.scrollTop+el.clientHeight/2)/el.scrollHeight
 scale=factor
 image.className='zoomed'
 image.style.width=m.w*initial*scale+'px';image.style.height=m.height*initial*scale+'px'
 el.scrollLeft=el.scrollWidth*fx-el.clientWidth/2;el.scrollTop=el.scrollHeight*fy-el.clientHeight/2
}
viewer.onclose=()=>{
 if(viewer.open)return
 if(displayedPhotoHash&&location.hash===displayedPhotoHash){
  history.replaceState(history.state,'',returnAlbum)
 }
 displayedPhotoHash=''
 document.body.classList.remove('locked')
 viewer.innerHTML=''
}
async function copyPhotoLink(button){
 const url=new URL(button.dataset.link,location.href)
 url.searchParams.delete('sources')
 try{
  await navigator.clipboard.writeText(url.href)
  button.textContent='Ссылка скопирована'
 }catch{
  const field=document.createElement('input')
  field.readOnly=true
  field.setAttribute('aria-label','Ссылка на снимок')
  field.value=url.href
  button.replaceWith(field)
  field.select()
 }
}
viewer.onclick=e=>{
 if(e.target.closest('a')){viewer.close();return}
 const cmd=e.target.closest('[data-act]')?.dataset.act
 if(cmd==='copyPhoto')copyPhotoLink(e.target.closest('[data-act]'))
 if(cmd==='next'||cmd==='prev')photoSlide(cmd==='next'?1:-1)
 if(cmd==='larger'||cmd==='smaller')zoomPhoto(cmd==='larger'?.75:-.75)
 if(cmd==='original')zoomPhoto(-10)
 if(cmd==='close')viewer.close()
 if(e.target.matches('.lightImage img'))zoomPhoto(scale>1?-10:1)
}
viewer.onkeydown=e=>{
 if(['ArrowRight','ArrowLeft'].includes(e.key)&&scale===1){e.preventDefault();photoSlide(e.key==='ArrowRight'?1:-1)}
 if(e.key==='+'||e.key==='=')zoomPhoto(.75)
 if(e.key==='-')zoomPhoto(-.75)
}
function timeline(){
 let rows=[]
 for(let k of ids){
  const p=P[k]
  for(let [field,t,city] of [['birth','Рождение','birthplace'],['death','Смерть','deathplace']]){
   const y=year(p[field])
   if(y)rows.push({origin:p.origins[field]|p.origins[city],year:+y,date:p[field],place:p[city],kind:t,title:name(k),to:'person/'+k,ids:[k]})
  }
 }
 for(let e of E)if(e.t==='partner'&&year(e.date))rows.push({origin:e.dateOrigin||e.origin,year:+year(e.date),date:e.date,place:e.city,kind:'Свадьба',title:name(e.a)+' и '+name(e.b),to:eventTarget(e,'tree/'+e.a+'/path/'+e.b),ids:[e.a,e.b]})
 for(let item of V)rows.push({...item,kind:'История',to:item.story!=null?'story/'+item.story:'read/'+item.doc})
 const sortrow=r=>{const parts=r.date?.split(' ')||[],m=parts.at(-2),d=parts.at(-3);return r.year*10000+Math.max(0,['','JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'].indexOf(m))*100+(d?.length<3?+d||0:0)}
 rows.sort((a,b)=>sortrow(a)-sortrow(b))
 let places=uniq(rows.map(r=>r.place)).sort((a,b)=>a.localeCompare(b,'ru')),categories=['История','Рождение','Свадьба','Смерть']
 main.innerHTML=pageTitle('Семейная хроника',`${rows[0].year} — ${rows.at(-1).year} · События, сохранившиеся в документах и воспоминаниях.`,btn('stories','Читать истории','book','secondary'))+`<div class="filters">${field('tquery','Имя или событие',params.get('q')||'')}${select('era','Время',[['','Все годы'],['0','До 1900 года'],['1','1900–1939'],['2','1940–1959'],['3','1960–1999'],['4','С 2000 года']],params.get('era'))}${select('location','Город',[['','Все места'],...places],params.get('place'))}${select('kind','Событие',[['','Все события'],...categories],params.has('kind')?params.get('kind'):'История')}</div><div id="events"></div>`
 function render(){
  const q=$('#tquery').value,era=$('#era').value,place=$('#location').value,kind=$('#kind').value
  const arr=rows.filter(r=>inSource(r.origin)&&(!era||String([1900,1940,1960,2000,9999].findIndex(x=>r.year<x))===era)&&(!place||r.place===place)&&(!kind||r.kind===kind)&&matches(norm([r.title,r.place,r.year,...r.ids.map(k=>cacheNames[k])].join(' ')),q))
  replaceQuery({q,era,place,kind:kind||'all'})
  let displayed=0
  $('#events').innerHTML=arr.length?`<p class="resultCount">${plural(arr.length,'событие','события','событий')}</p><div class="timeline">${arr.map(r=>{
   const show=displayed!==r.year;displayed=r.year
   return `<div class="event"><time>${show?r.year:''}</time><a href="#${r.to}"><div><small>${provenance(r.origin)}${html([r.kind,year(r.date)&&r.date.length>4?dateText(r.date):'',r.place].filter(Boolean).join(' · '))}</small><h3>${html(r.title)}</h3></div>${r.pic?img(r.pic,r.title):icon('right',20)}</a></div>`
  }).join('')}</div>`:empty('Для выбранного периода и места записей нет. Измените фильтры.')
 }
 $('#tquery').oninput=debounce(render,130)
 for(const el of $$('.filters select'))el.onchange=render
 render()
}

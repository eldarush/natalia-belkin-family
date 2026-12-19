'use strict'
const idxStories=R.map((r,i)=>i)
const indexedStories=R.map(r=>norm([r.title,r.summary,...r.sources.flatMap(s=>[s.title,s.evidence]),...r.ids.map(k=>cacheNames[k])].join(' ')))
const searchStories=q=>idxStories.filter(i=>inSource(R[i].origin)&&matches(indexedStories[i],q))
const extSources=Array.from(new Map(R.flatMap((r,i)=>r.sources.map(v=>[v.url,{...v,i}]))).values())
const txts=Object.keys(T).map(Number).sort((a,b)=>T[a].localeCompare(T[b],'he'))
const edition=(r,n)=>`<a class="hit" href="#story/${n}"><strong>${html(r.title)}</strong><p>${html(r.summary.slice(0,180))}…</p></a>`
function storiesPage(){
 main.innerHTML=pageTitle('סיפורי המשפחה','זיכרונות, תצלומים ישנים ותגליות מארכיונים פתוחים.',btn('sources','מקורות','','secondary'))+`<div class="filters">${field('rq','אדם, מקום או נושא',params.get('q')||'')}${select('rType','סוג המקור',[['','כל הסיפורים'],['web','עם מקורות חיצוניים'],['archive','עם מסמכים משפחתיים']],params.get('type'))}</div><div id="stories"></div>`
 const render=()=>{
  const q=$('#rq').value,type=$('#rType').value
  replaceQuery({q,type})
  const arr=searchStories(q).filter(i=>!type||(type==='web'?R[i].sources.length:R[i].docs.length))
  $('#stories').innerHTML=`<p class="resultCount">${plural(arr.length,'סיפור','סיפורים','סיפורים')}</p>`+(stories(arr)||empty())
 }
 $('#rq').oninput=debounce(render,125);$('#rType').onchange=render;render()
}
function storyPage(n){
 const r=R[n]
 if(!r){storiesPage();return}
 const next=idxStories.filter(i=>i!==+n&&R[i].ids.some(k=>r.ids.includes(k))).sort((a,b)=>R[b].ids.filter(k=>r.ids.includes(k)).length-R[a].ids.filter(k=>r.ids.includes(k)).length).slice(0,3)
 const pic=M[r.pic],ratio=pic?pic.w/pic.height:1
 main.innerHTML=`${back('stories','כל הסיפורים')}<article class="storyintro ${pic?'':'solo'}"><div><small>${provenance(r.origin)}${html(r.confidence)}</small><h1>${html(r.title)}</h1>${storyContributionBlock(r)}<div class="prose">${r.summary.split('\n').map(t=>`<p>${html(t)}</p>`).join('')}</div><div class="personContribAction">${contributeActionLink('story='+n)}</div></div>${pic?`<figure class="${ratio<.9?'vertical':''}">${viewPhoto(r.pic,pic.caption,'','',true)}<figcaption>${html(mediaText(r.pic))}</figcaption></figure>`:''}</article>
 ${r.sources.length?section('תעודות ופרסומים',`<div class="sourcelist">${r.sources.map(sourceUrl).join('')}</div>`):''}
 ${section('מסמכי המשפחה',docList(r.docs))}${section('אנשים בסיפור',r.ids.length?profiles(r.ids):'')}${section('סיפורים קשורים',stories(next))}`
}
function sourcesPage(){
 const publications=extSources.filter(s=>inSource(s.origin||2))
 main.innerHTML=pageTitle('מקורות','כתבי יד משפחתיים, פנקסי קהילה, רשומות ארכיוניות ופרסומים.','<div class="actions">'+btn('folders','תיקיות','book','secondary')+btn('about','על האוסף','','secondary')+'</div>')+
 `<div class="tabs"><button data-tab="external">מקורות חיצוניים · ${publications.length}</button><button data-tab="local">מקורות משפחתיים · ${txts.length}</button><button data-tab="contributions">${provenance(4)}תרומות המשפחה · ${getContributions().length}</button><button data-tab="trees">MyHeritage</button></div><div id="filterSource" class="filters">${field('sq','כותרת, שם משפחה או ארכיון',params.get('q')||'')}</div><div id="sourceRows"></div>`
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
   $('#sourceRows').innerHTML=arr.length?`<div class="sourcelist">${arr.map(n=>`<div class="sourceIndex"><a href="#source/${n}"><strong>${provenance(1)}${html(T[n])}</strong></a>${B[n]?`<a href="#read/${n}" class="sourceStory">לקריאה ${icon('right',15)}</a>`:''}</div>`).join('')}</div>`:empty()
  }else if(tab==='contributions'){
   $('#sourceRows').innerHTML=contributionsTabHtml(q)
  }else{
   $('#sourceRows').innerHTML='<div class="prose"><p>בארכיון נשמרו 115 גרסאות של שלושה אילנות משפחה. <a href="#folders?kind=version">לכל הגרסאות</a></p><p> לאדם אחד עשויים להיות מספרים שונים באילנות נפרדים. בכרטיס האישי נשמרו המספרים המקוריים מכל אילן.</p></div>'+[['M','המשפחה שלי','MyFamily'],['D','משפחת דנציג','Danzigi'],['Y','משפחת יודין','Youdins']].map(([key,title,orig])=>{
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
 const tag=b?.abridged?'קטעים נבחרים. מהדורה זו משמיטה פרטים מנהליים וחלק מהנספחים.':'מהדורה דיגיטלית של כתב יד משפחתי.'
 main.innerHTML=back('sources?tab=local','מקורות משפחתיים')+pageTitle(T[n],b?.desc||'מתוך האוסף המשפחתי.',b?btn('read/'+n,'לקריאה','book'):'')+`<div class="prose"><p>${b?html([b.author,tag].filter(Boolean).join(' · ')):'החומרים המקושרים בהמשך מביאים את תוכן הפריט.'}</p></div>`+readingNote(n)+relatedFolders(n)+section('אלבומים',albumGrid(arr))+section('על פי מקור זה',stories(rs))+section('רשומות קשורות',ppl.length?profiles(ppl):'')
}
function searchPage(){
 main.innerHTML=pageTitle('חיפוש בארכיון')+`<div class="filters">${field('search','שם, עיר, שנה או משפט מתוך מכתב',params.get('q')||'')}</div><div id="found"></div><div id="passages"></div>`
 function render(){
  const q=$('#search').value.trim()
  replaceQuery({q});$('#passages').innerHTML=''
  if(!q){$('#found').innerHTML=section('שמות המופיעים לעיתים קרובות בארכיון',sourceSuggestions())+section('מעבר למדור',`<div class="browse">${[['people','כל האנשים'],['tree/M76/all','האילן המלא'],['folders','תיקיות'],['stories','סיפורי המשפחה'],['timeline','ציר הזמן'],['albums','אלבומים'],['library','ספרייה'],['sources','מקורות'],['contribute','הוספה ותיקון']].map(([u,t])=>btn(u,t,'','secondary')).join('')}</div>`);return}
  const results=findNames(q),arts=searchStories(q),books=O.filter(n=>inSource(1)&&matches(norm([B[n].title,B[n].author,B[n].desc].join(' ')),q))
  const MN=window.MEDIA_NOTES||{}
  const hs=Object.keys(M).filter(h=>inSource(M[h].origin)&&matches(norm([mediaText(h),MN[h]?.desc,MN[h]?.transcript,MN[h]?.originalTranscript,MN[h]?.cameraDate,MN[h]?.imprint,MN[h]?.filePeriod,MN[h]?.albumPeriod,MN[h]?.file].filter(Boolean).join(' ')),q))
  const group=(title,rows,content,url)=>rows.length?section(`${title} · ${rows.length}`,content,rows.length>6?'הצגת הכול':'',url+'?q='+encodeURIComponent(q)):''
  $('#found').innerHTML=group('אנשים',results,profiles(results.slice(0,8)),'people')+group('סיפורים',arts,stories(arts.slice(0,6)),'stories')+group('ספרייה',books,shelf(books.slice(0,6)),'library')+group('תמונות ומסמכים',hs,photoGrid(hs.slice(0,8)),'albums')||empty('לא נמצאו כותרות או כרטיסים תואמים.')
  const videos=films.filter(f=>inSource(f.origin)&&matches(norm(f.title+' '+f.desc+' ארמוויר בסרטים'),q))
  if(videos.length){
   if(!arts.length&&!results.length&&!books.length&&!hs.length)$('#found').innerHTML=''
   $('#found').insertAdjacentHTML('beforeend',section('וידאו',filmLinks(videos)))
  }
  if(inSource(1))searchBooks(q,$('#passages'),O,60)
 }
 $('#search').oninput=debounce(render,190);render();$('#search').focus({preventScroll:true})
}
function aboutPage(){
 main.innerHTML=back('home','בית')+`<div class="about prose"><h1>על הארכיון המשפחתי</h1><p>נטליה אלכסייבנה בלקינה העלתה על הכתב את זיכרונות הוריה, חיפשה קרובי משפחה בארצות שונות, העתיקה מכתבים והוסיפה שמות לתצלומים ישנים. הארכיון נקרא על שם כתב היד שלה ״אנשים ושנים״.</p>
 <h2>אילן היוחסין</h2><p>באילן היוחסין מופיעים ${namesCount(ids.length)}. בסיס האילן הוא שלושה מיזמי משפחה ב־MyHeritage ועותקי הגיבוי שלהם. קרובי משפחה נוספים זוהו בעזרת מכתבים, כתבי יד, פנקסי קהילה, דפי עד, זיכרונות ופרסומים ארכיוניים.</p>
 <p>בלשונית ״מה הקשר״ אפשר לראות את הדרך בין שני אנשים. כברירת מחדל נכללים בני זוג וקשרי אימוץ. הבחירה ״קרבת דם בלבד״ מציגה אבות משותפים וקשרי דם מתועדים. לצד כל שלב יש קישור למקור.</p>
 <h2>מכתבים וזיכרונות</h2><p>המהדורה הרוסית שומרת על לשונם של הכותבים בעריכה אחידה של העימוד והרווחים. הושמטו כתובות, חזרות, נספחים וקטעים מסוימים. התמונות מופיעות באלבומים ובדף של כל מקור יש קישורים לחומרים הקשורים אליו.</p>
 <p>סיפורי המשפחה מבוססים על תעודות וזיכרונות. קשרי המשפחה בכתבי הזיכרונות משקפים את עדות הכותבים. תאריכים היסטוריים עשויים להופיע לפי הלוח שהיה נהוג אז. בחלק מהכרטיסים של בני זמננו מופיעה רק שנת הלידה.</p>
 <h2>גישה פרטית</h2><p>החיפוש פועל בדפדפן. באתר אין מעקב חיצוני אחר השימוש. קישורים לארכיונים ולפרסומים מובילים לאתרים של המוסדות עצמם.</p>
 <div class="actions">${btn('sources','מקורות')}${btn('stories','סיפורי המשפחה','','secondary')}</div></div>`
}

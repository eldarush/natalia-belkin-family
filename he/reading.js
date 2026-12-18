'use strict'
let requested,wordcache={},fontSize=22,bookMode=false
function loadLibrary(){
 if(window.LIBRARY)return Promise.resolve(window.LIBRARY)
 if(!requested)requested=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='he/library.js'
  script.onload=()=>resolve(window.LIBRARY)
  script.onerror=()=>{requested=null;script.remove();reject(new Error('לא ניתן לטעון את כתבי היד.'))}
  document.head.append(script)
 })
 return requested
}
function highlight(line,q){
 if(!q.trim())return html(line)
 const safe=norm(q).split(' ').filter(Boolean).map(x=>x.replace(/[её]/g,'[её]')).join('|')
 if(!safe)return html(line)
 const exp=new RegExp('('+safe+')','giu')
 return line.split(exp).map((t,i)=>i%2?`<mark>${html(t)}</mark>`:html(t)).join('')
}
const bookCard=n=>{
 const b=B[n]
 return `<a href="#read/${n}" class="bookcard"><small>${provenance(1)}${html(b.genre)} <span>·</span> ${Math.ceil(b.count/220)} דקות</small><h3>${html(b.title)}</h3><p>${html(b.desc)}</p>${readingNote(n)}${b.author?`<span class="by">${html(b.author)}</span>`:''}</a>`
}
const shelf=arr=>arr.length?`<div class="shelf">${arr.map(bookCard).join('')}</div>`:''
const chapter=(n,i)=>B[n].chapters.filter(([j])=>j<=i).at(-1)?.[1]||''
const bookIndex=n=>wordcache[n]||(wordcache[n]=window.LIBRARY[n].map(norm))
const excerpt=(line,q,len=185)=>{
 const i=Math.max(0,norm(line).indexOf(norm(q).split(' ')[0])-60),start=i>10?i:0
 return `${start?'…':''}${line.slice(start,start+len)}${line.length>start+len?'…':''}`
}
function textHits(q,items=O,maxPerBook=3,cap=100){
 const qq=norm(q),words=qq.split(' '),hits=[]
 if(qq.length<2)return []
 for(let n of items){
  let count=0,l=bookIndex(n)
  for(let j=0;j<l.length&&count<maxPerBook;j++){
   if(words.every(w=>l[j].includes(w))){
    count++;hits.push({n,j,line:window.LIBRARY[n][j]})
    if(hits.length>=cap)return hits
   }
  }
 }
 return hits
}
const hitsHTML=(hits,q)=>hits.map(({n,j,line})=>`<a class="hit" href="#read/${n}/${j}?q=${encodeURIComponent(q)}"><strong>${html(B[n].title)} <span>· ${html(chapter(n,j))}</span></strong><p>${highlight(excerpt(line,q),q)}</p></a>`).join('')
function libraryPage(){
 main.innerHTML=pageTitle('ספרייה',`${countText(O.length)} מתיקיות המשפחה. זיכרונות, אילנות יוחסין, מכתבים ואגדות.`)+`<div class="filters">${field('bookq','כותרת, שם המחבר או ביטוי',params.get('q')||'')}${select('genre','מדור',[['','כל המדורים'],...uniq(O.map(n=>B[n].genre))],params.get('genre')||'')}</div><div id="shelves"></div><div id="lines"></div>`
 const render=()=>{
  let q=$('#bookq').value.trim(),g=$('#genre').value,pool=O.filter(n=>!g||B[n].genre===g)
  const arr=pool.filter(n=>matches(norm([B[n].title,B[n].ruTitle,B[n].author,B[n].desc,...B[n].ids.map(name)].join(' ')),q))
  $('#shelves').innerHTML=shelf(arr)||empty('לא נמצאו כותרות או מחברים מתאימים.')
  replaceQuery({q,genre:g});searchBooks(q,$('#lines'),pool)
 }
 $('#bookq').oninput=debounce(render,180);$('#genre').onchange=render;render()
}
let pendingSearch=0
function searchBooks(q,target,pool=O,limit=60){
 const id=++pendingSearch
 if(norm(q).length<2){target.innerHTML='';return}
 target.innerHTML=`<p class="empty">חיפוש בכתבי היד…</p>`
 loadLibrary().then(()=>{
  if(id!==pendingSearch||!target.isConnected)return
  const hits=textHits(q,pool,3,limit)
  target.innerHTML=section('בתוך הטקסטים',hits.length?`<div class="hits">${hitsHTML(hits,q)}</div>`:empty('לא נמצאו תוצאות בטקסטים.'))
 }).catch(()=>{target.innerHTML=empty('לא ניתן לטעון את כתבי היד. נא לרענן את העמוד.')})
}
async function reading(n,start){
 const b=B[n],pageno=pageNo
 if(!b){sourcesPage();return}
 main.innerHTML=back('library','ספרייה')+pageTitle(b.title)+`<p>פתיחת כתב היד…</p>`
 try{await loadLibrary()}catch(err){main.innerHTML=back('library','ספרייה')+empty(err.message);return}
 if(pageNo!==pageno)return
 const lines=window.LIBRARY[n],chapters=b.chapters,images=A.filter(a=>a.docs.includes(n)),more=R.map((r,i)=>r.docs.includes(n)?i:-1).filter(i=>i>=0)
 const text=lines.map((x,i)=>`<p id="p${i}" data-line="${i}"${i===0?' class="opening"':''}>${html(x)}</p>`).join('')
 const pos=O.indexOf(+n),next=O[(pos+1)%O.length]
 main.innerHTML=`<div class="reader">${back('library','ספרייה')}<div class="readerTitle"><small>${provenance(1)}${html(b.genre)} · ${size(b.count)} מילים${b.abridged?' · נוסח מקוצר':''}</small><h1>${html(b.title)}</h1><p>${html(b.author||b.desc)}</p>${readingNote(n)}</div><div class="readTools">${select('chap','מעבר לפרק',chapters.map(([i,l])=>[String(i),l]),'0')}<div>${button('smaller','sub','הקטנת הגופן')}<span aria-hidden="true">אב</span>${button('larger','add','הגדלת הגופן')}${button('readfind','search','חיפוש בטקסט')}${button('print','print','הדפסה')}</div><div id="findtext" hidden>${field('readq','מילה או ביטוי',params.get('q')||'')}<span id="readCount" aria-live="polite"></span>${button('prevmatch','left','התוצאה הקודמת')}${button('nextmatch','right','התוצאה הבאה')}${button('clearfind','close','סגירת החיפוש')}</div><div id="bar"></div></div>
 <div class="readlayout"><aside class="toc">${chapters.length>1?`<h3>תוכן העניינים</h3>${chapters.map(([i,l])=>`<a href="#read/${n}/${i}" data-jump="${i}">${html(l)}</a>`).join('')}`:''}
 ${images.length?`<h3>איורים ותמונות</h3>${images.map(a=>`<a href="#album/${a.slug}">${html(a.title)} ${icon('right',15)}</a>`).join('')}`:''}<a href="#source/${n}">על המקור ${icon('right',15)}</a></aside>
 <article class="prose manuscript" style="font-size:${fontSize}px">${text}<span class="endmark">❦</span></article><aside class="readerAside">${images[0]?`<a href="#album/${images[0].slug}">${img(images[0].rows[0],images[0].title)}${itemsCount(images[0].rows.length)} מתוך האלבום</a>`:''}</aside></div>
 <div class="aftertext">${relatedFolders(n)}${section('אנשים בסיפור',b.ids.length?profiles(b.ids):'')}${section('תמונות ומסמכים',albumGrid(images))}${section('סיפורים הקשורים לכתב היד',stories(more))}${section('המשך קריאה',shelf([next]),'כל הספרים','library')}</div></div>`
 activateReader(n)
 let at=0,hits=[],current=-1
 const paragraphs=$$('.manuscript p'),article=$('.manuscript'),ch=$('#chap'),q=$('#readq')
 const jump=i=>{
  if(!paragraphs[i])return
  paragraphs[i].scrollIntoView({block:'start'})
  replacePath('read/'+n+'/'+i,{q:$('#findtext').hidden?'':q.value})
  paragraphs[i].classList.add('flash')
  setTimeout(()=>paragraphs[i]?.classList.remove('flash'),1500)
 }
 const track=()=>{
  const r=article.getBoundingClientRect(),delta=130-r.top,travel=Math.max(1,article.offsetHeight-innerHeight+130)
  $('#bar').style.width=`${Math.max(0,Math.min(100,delta/travel*100))}%`
  const cur=chapters.filter(([j])=>paragraphs[j]?.getBoundingClientRect().top<180).at(-1)?.[0]||0
  if(ch.value!==String(cur))ch.value=String(cur)
  $$('.toc [data-jump]').forEach(a=>a.classList.toggle('current',+a.dataset.jump===cur))
 }
 ch.onchange=()=>jump(+ch.value)
 $$('.toc [data-jump]').forEach(a=>a.onclick=e=>{e.preventDefault();jump(+a.dataset.jump)})
 const reflect=()=>{
  $('#readCount').textContent=hits.length?`${current+1} / ${hits.length}`:q.value?'0':''
  if(hits.length)jump(hits[current].j)
 }
 const search=(point=-1)=>{
  for(const {j} of hits)paragraphs[j].textContent=lines[j]
  hits=textHits(q.value,[n],Infinity,Infinity)
  for(const {j} of hits)paragraphs[j].innerHTML=highlight(lines[j],q.value)
  current=Math.max(0,hits.findIndex(h=>h.j===point))
  reflect()
 }
 const advance=d=>{if(hits.length){current=(current+d+hits.length)%hits.length;reflect()}}
 q.oninput=debounce(()=>search(),220)
 q.onkeydown=e=>{if(e.key==='Enter')advance(e.shiftKey?-1:1);if(e.key==='Escape')$('#findtext').hidden=true}
 $('.readTools').onclick=e=>{
  const act=e.target.closest('[data-act]')?.dataset.act
  if(['smaller','larger'].includes(act)){
   const anchor=paragraphs.find(p=>p.getBoundingClientRect().top>110)
   const old=anchor?.getBoundingClientRect().top
   fontSize=Math.max(16,Math.min(34,fontSize+(act==='larger'?2:-2)))
   article.style.fontSize=fontSize+'px'
   if(anchor)scrollBy(0,anchor.getBoundingClientRect().top-old)
  }
  if(act==='print')print()
  if(act==='readfind'){$('#findtext').hidden=!$('#findtext').hidden;if(!$('#findtext').hidden)q.focus()}
  if(act==='clearfind'){q.value='';search();$('#findtext').hidden=true;replaceQuery({})}
  if(act==='prevmatch')advance(-1)
  if(act==='nextmatch')advance(1)
 }
 window.addEventListener('scroll',track,{passive:true})
 cleanup=()=>window.removeEventListener('scroll',track)
 if(q.value){$('#findtext').hidden=false;search(+start)}
 if(start!==undefined&&!hits.length)jump(+start)
 track()
}

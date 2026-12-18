'use strict'
// Deployed Google Apps Script Web App URL (see scripts/google-apps-script/Code.gs)
const CONTRIBUTE_APPS_SCRIPT_URL='https://script.google.com/macros/s/AKfycby3RqwPfPMi3ivT23FlJexodtyDaC3D4joRx3TuNpyg5nRntyuFKgtECUBKDM9XCfyg/exec'
const CONTRIBUTE_MAX_FILES=15
const CONTRIBUTE_MAX_FILE_BYTES=25*1024*1024
const CONTRIBUTE_ALLOWED_EXT=/\.(jpe?g|png|webp|gif|pdf|docx?|txt|rtf|odt)$/i

async function prepareUploadFile(file){
 // Re-encoding images through Canvas strips client-side EXIF/GPS metadata before upload.
 if(!/\.(webp|jpe?g|png)$/i.test(file.name))return {blob:file,name:file.name,mimeType:file.type||'application/octet-stream'}
 let url=''
 try{
  url=URL.createObjectURL(file)
  const imgEl=await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(new Error('Image decode timeout')),6000)
   const im=new Image()
   im.onload=()=>{clearTimeout(timer);resolve(im)}
   im.onerror=err=>{clearTimeout(timer);reject(err)}
   im.src=url
  })
  URL.revokeObjectURL(url);url=''
  const maxDim=3000
  const scale=Math.min(1,maxDim/Math.max(imgEl.naturalWidth||1,imgEl.naturalHeight||1))
  const w=Math.max(1,Math.round(imgEl.naturalWidth*scale))
  const h=Math.max(1,Math.round(imgEl.naturalHeight*scale))
  const cv=document.createElement('canvas')
  cv.width=w;cv.height=h
  const ctx=cv.getContext('2d')
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,w,h)
  ctx.drawImage(imgEl,0,0,w,h)
  const blob=await new Promise(resolve=>{
   const timer=setTimeout(()=>resolve(null),6000)
   cv.toBlob(b=>{clearTimeout(timer);resolve(b)},'image/jpeg',0.9)
  })
  if(blob){
   const cleanName=file.name.replace(/\.(webp|png|jpe?g)$/i,'.jpg')
   return {blob,name:cleanName,mimeType:'image/jpeg'}
  }
 }catch{
  if(url)URL.revokeObjectURL(url)
 }
 return {blob:file,name:file.name,mimeType:file.type||'application/octet-stream'}
}
function blobToBase64(blob){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader()
  reader.onload=()=>{
   const res=String(reader.result||'')
   const comma=res.indexOf(',')
   resolve(comma>=0?res.slice(comma+1):res)
  }
  reader.onerror=()=>reject(new Error('Failed to read file'))
  reader.readAsDataURL(blob)
 })
}
async function postAppsScript(payload,timeoutMs=45000){
 const ctrl=new AbortController()
 const timer=setTimeout(()=>ctrl.abort(),timeoutMs)
 try{
  // text/plain avoids CORS preflight OPTIONS on Google Apps Script Web Apps
  const res=await fetch(CONTRIBUTE_APPS_SCRIPT_URL,{
   method:'POST',
   headers:{'Content-Type':'text/plain;charset=utf-8'},
   body:JSON.stringify(payload),
   signal:ctrl.signal
  })
  const raw=await res.text()
  let data={}
  try{data=JSON.parse(raw)}catch{throw new Error('Unexpected response from server')}
  if(!res.ok||!data.ok)throw new Error(data.error||'HTTP '+res.status)
  return data
 }finally{
  clearTimeout(timer)
 }
}

function getContributions(){
 return Array.isArray(window.ARCHIVE?.contributions)?window.ARCHIVE.contributions:[]
}
function contributionById(id){
 if(!id)return null
 const key=String(id).toUpperCase()
 return getContributions().find(c=>String(c.id).toUpperCase()===key)||null
}
function contribKindLabel(kind){
 const map={
  correction:loc('Исправление','Correction','תיקון'),
  document:loc('Новый документ или снимок','New document or photo','מסמך או תמונה חדשה'),
  addition:loc('Дополнение к архиву','Archive addition','תוספת לארכיון'),
  gap_answer:loc('Ответ на открытый вопрос','Answer to an open question','תשובה לשאלה פתוחה'),
  note:loc('Заметка или воспоминание','Note or memory','הערה או זיכרון')
 }
 return map[kind]||loc('Дополнение родных','Family contribution','תרומת המשפחה')
}
function getGaps(){
 return Array.isArray(window.ARCHIVE?.gaps)?window.ARCHIVE.gaps:[]
}
function gapById(id){
 if(!id)return null
 const key=String(id).toUpperCase()
 return getGaps().find(g=>String(g.id).toUpperCase()===key)||null
}
function gapBranchLabel(b){
 if(b==='mother')return loc('Линия матери (Мария)','Mother’s side (Maria)','צד האם (מריה)')
 if(b==='father')return loc('Линия отца (Раффи)','Father’s side (Raffy)','צד האב (רפי)')
 return loc('Обе линии','Both sides','שני הצדדים')
}
function gapCategoryLabel(c){
 const map={
  dates:loc('Даты','Dates','תאריכים'),
  kinship:loc('Родство','Kinship','קרבה משפחתית'),
  identity:loc('Имя и личность','Identity','זהות ושם'),
  photo:loc('Фотография','Photograph','תצלום'),
  document:loc('Документ','Document','מסמך'),
  place:loc('Место','Place','מקום'),
  story:loc('История','Story','סיפור'),
  verification:loc('Сверка данных','Verification','אימות פרטים')
 }
 return map[c]||c
}
function gapPriorityLabel(p){
 if(p==='high')return loc('Важно','High','גבוה')
 if(p==='low')return loc('Дополнительно','Low','נמוך')
 return loc('Обычно','Medium','בינוני')
}
function personGapsBlock(k){
 const listG=getGaps().filter(g=>g.status==='open'&&(g.ids||[]).includes(k))
 if(!listG.length)return ''
 const title=loc('Что ещё предстоит уточнить','Open questions to verify','שאלות פתוחות לאימות')
 return `<div class="gapInlineBlock"><h4>${html(title)}</h4><ul>${listG.map(g=>`<li><strong>${html(g.id)}</strong>: ${html(g.question)} <a class="gapReplyLink" href="#contribute?gap=${html(g.id)}&person=${html(k)}">${html(loc('Ответить','Answer','מענה'))}</a></li>`).join('')}</ul></div>`
}
function gapsPage(){
 const all=getGaps()
 const openList=all.filter(g=>g.status==='open')
 const closedList=all.filter(g=>g.status==='closed')
 const motherOpen=openList.filter(g=>g.branch==='mother'||g.branch==='both').length
 const fatherOpen=openList.filter(g=>g.branch==='father'||g.branch==='both').length
 const initStatus=params.get('status')||'open'
 const initBranch=params.get('branch')||''
 const initCat=params.get('cat')||''
 const initQ=params.get('q')||''
 const statusOpts=[['open',loc('Открытые вопросы','Open questions','שאלות פתוחות')],['closed',loc('Закрытые','Closed','שאלות שנסגרו')],['all',loc('Все','All','הכל')]]
 const branchOpts=[['',loc('Обе ветви','Both sides','שני הצדדים')],['mother',gapBranchLabel('mother')],['father',gapBranchLabel('father')],['both',gapBranchLabel('both')]]
 const catOpts=[['',loc('Все темы','All topics','כל הנושאים')],['dates',gapCategoryLabel('dates')],['kinship',gapCategoryLabel('kinship')],['identity',gapCategoryLabel('identity')],['photo',gapCategoryLabel('photo')],['document',gapCategoryLabel('document')],['place',gapCategoryLabel('place')],['story',gapCategoryLabel('story')],['verification',gapCategoryLabel('verification')]]
 main.innerHTML=back('home',loc('Главная','Home','בית'))+
 pageTitle(
  loc('Открытые вопросы и пробелы','Open questions & unverified gaps','שאלות פתוחות ופערים לאימות'),
  loc('Места в семейном древе, которые пока не удалось подтвердить по документам и открытым архивам. Вы можете ответить на любой вопрос — ответ придёт на проверку по почте, добавится с вашим именем, а вопрос автоматически закроется.','Places in the family archive that could not yet be verified from documents or public records. Click Answer on any item to send what you know via the same reviewed submission form — once verified, your name is credited and the gap closes automatically.','מקומות בארכיון המשפחתי שטרם ניתן היה לאמת ממסמכים או מארכיונים גלויים. לחצו על ״לשליחת תשובה״ כדי למלא פרטים באותו טופס בדיקה — לאחר אימות שמכם יופיע והפער ייסגר אוטומטית.'),
  btn('contribute?type=gap_answer',loc('Предложить уточнение','Submit an answer','שליחת מידע'),'edit')
 )+
 `<div class="gapStats">
   <div class="gapStat"><strong>${size(openList.length)}</strong><span>${html(loc('Открыто','Open','פתוחות'))}</span></div>
   <div class="gapStat"><strong>${size(closedList.length)}</strong><span>${html(loc('Закрыто','Closed','נסגרו'))}</span></div>
   <div class="gapStat"><strong>${size(motherOpen)}</strong><span>${html(loc('Линия матери (Мария)','Mother’s side (Maria)','צד האם (מריה)'))}</span></div>
   <div class="gapStat"><strong>${size(fatherOpen)}</strong><span>${html(loc('Линия отца (Раффи)','Father’s side (Raffy)','צד האב (רפי)'))}</span></div>
  </div>
  <div class="filters">
   ${field('gQ',loc('Имя, фамилия, город, номер вопроса…','Name, surname, place, gap ID…','שם, משפחה, עיר, מזהה…'),initQ)}
   ${select('gStatus',loc('Статус','Status','מצב'),statusOpts,initStatus)}
   ${select('gBranch',loc('Ветвь','Side','ענף'),branchOpts,initBranch)}
   ${select('gCat',loc('Тема','Topic','נושא'),catOpts,initCat)}
  </div>
  <p class="resultCount" id="gCount" aria-live="polite"></p>
  <div id="gList" class="gapGrid"></div>`
 function render(){
  const q=$('#gQ').value,st=$('#gStatus').value,br=$('#gBranch').value,cat=$('#gCat').value
  const found=all.filter(g=>{
   if(st!=='all'&&g.status!==st)return false
   if(br&&g.branch!==br&&!(br!=='both'&&g.branch==='both'))return false
   if(cat&&g.category!==cat)return false
   const hay=norm([g.id,g.title,g.question,g.context,g.resolution,...(g.ids||[]).map(k=>cacheNames[k]||k)].join(' '))
   return matches(hay,q)
  })
  const order={high:0,medium:1,low:2}
  found.sort((a,b)=>(a.status===b.status?((order[a.priority]??1)-(order[b.priority]??1)||(+a.id.slice(1)-+b.id.slice(1))):(a.status==='open'?-1:1)))
  replaceQuery({q,status:st==='open'?'':st,branch:br,cat})
  $('#gCount').textContent=plural(found.length,loc('вопрос','question','שאלה'),loc('вопроса','questions','שאלות'),loc('вопросов','questions','שאלות'))
  if(!found.length){$('#gList').innerHTML=empty(loc('По выбранным фильтрам вопросов нет.','No matching questions found.','לא נמצאו שאלות מתאימות.'));return}
  $('#gList').innerHTML=found.map(g=>{
   const ppl=(g.ids||[]).filter(k=>P[k])
   const pics=(g.media||[]).filter(h=>M[h])
   const docs=(g.docs||[]).filter(n=>T[n])
   const primaryPerson=ppl[0]||''
   const cObj=g.closedBy?contributionById(g.closedBy):null
   return `<article class="gapCard ${g.status==='closed'?'closed':'open'} pri-${html(g.priority||'medium')}">
    <div class="gapMeta">
     <span class="gapId">${html(g.id)}</span>
     <span class="gapStatus ${html(g.status)}">${html(g.status==='closed'?loc('Закрыт','Closed','סגור'):loc('Открыт','Open','פתוח'))}</span>
     <span class="gapTag">${html(gapBranchLabel(g.branch))}</span>
     <span class="gapTag">${html(gapCategoryLabel(g.category))}</span>
     ${g.status==='open'?`<span class="gapPri pri-${html(g.priority||'medium')}">${html(gapPriorityLabel(g.priority))}</span>`:''}
    </div>
    <h3>${html(g.title)}</h3>
    <p class="gapQuestion">${html(g.question)}</p>
    ${g.context?`<p class="gapContext">${html(g.context)}</p>`:''}
    ${ppl.length?`<div class="gapLinks">${ppl.map(k=>`<a class="gapChip" href="#person/${html(k)}">${html(name(k))}${years(k)?` <small>${html(years(k))}</small>`:''}</a>`).join('')}</div>`:''}
    ${pics.length?`<div class="gapThumbs">${pics.slice(0,4).map(h=>viewPhoto(h,M[h]?.caption||g.title,'gap/'+g.id)).join('')}</div>`:''}
    ${docs.length?`<div class="gapDocs">${docs.map(n=>`<a href="#${B[n]?'read':'source'}/${n}">${icon('book',15)} ${html(T[n])}</a>`).join('')}</div>`:''}
    ${g.status==='closed'?`<div class="gapResolved">${provenance(cObj?4:2)}<div><strong>${html(loc('Закрыто','Resolved','נסגר'))}${g.closedDate?' · '+html(g.closedDate):''}</strong><p>${html(g.resolution||'')}</p>${cObj?`<a href="#contribution/${html(cObj.id)}">${html(loc('Открыть вклад ','View contribution ','לפתיחת התרומה ')+cObj.id+' · '+cObj.author)}</a>`:''}</div></div>`:
    `<div class="gapAction"><a class="primary" href="#contribute?gap=${html(g.id)}&type=gap_answer${primaryPerson?'&person='+html(primaryPerson):''}">${icon('edit',17)} ${html(loc('Заполнить / ответить','Fill in / answer','למילוי תשובה'))}</a></div>`}
   </article>`
  }).join('')
 }
 $('#gQ').oninput=debounce(render,120)
 $('#gStatus').onchange=render
 $('#gBranch').onchange=render
 $('#gCat').onchange=render
 render()
}
function contributionByline(ids){
 const list=uniq((ids||[]).map(id=>contributionById(id)?.author).filter(Boolean))
 if(!list.length)return ''
 return `<span class="contribBy"> · ${loc('Добавил(а): ','Added by ','הוסיף/ה: ')}${html(list.join(', '))}</span>`
}
function contributionEdgeLink(ref){
 const id=String(ref).toUpperCase()
 const c=contributionById(id)
 const label=c?`${loc('Дополнение родных','Family contribution','תרומת המשפחה')} · ${c.author}`:id
 return `<a href="#contribution/${html(id)}">${provenance(4)}${html(label)}</a>`
}
function mediaContributionLink(m){
 if(!m)return ''
 const c=m.contrib?contributionById(m.contrib):null
 const author=c?.author||m.contributor
 if(!author)return ''
 const text=`${loc('Добавил(а): ','Added by ','הוסיף/ה: ')}${author}`
 return c?`<a href="#contribution/${html(c.id)}">${provenance(4)}${html(text)}</a>`:`<span>${provenance(4)}${html(text)}</span>`
}
function mediaContributionCaption(m){
 if(!m)return ''
 const c=m.contrib?contributionById(m.contrib):null
 const author=c?.author||m.contributor
 if(!author)return ''
 const text=`${loc('Добавил(а): ','Added by ','הוסיף/ה: ')}${author}`
 return c?`<small class="contribCap"><a href="#contribution/${html(c.id)}">${html(text)}</a></small>`:`<small class="contribCap">${html(text)}</small>`
}
function fieldContributionTag(p,field){
 const cid=p?.addedBy?.[field]
 if(!cid)return ''
 const c=contributionById(cid)
 const author=c?.author||cid
 return `<a class="contribInline" href="#contribution/${html(c?.id||cid)}" title="${html(loc('Источник дополнения','Contribution source','מקור התרומה'))}">${html(loc('Добавил(а): ','Added by ','הוסיף/ה: ')+author)}</a>`
}
function contributionSourceHtml(src){
 const file=src.file||src.url||''
 const isImage=/\.(webp|jpe?g|png|gif)$/i.test(file)
 const label=src.title||file||loc('Приложенный источник','Attached source','מקור מצורף')
 if(!file)return `<div class="contribSourceItem"><strong>${provenance(4)}${html(label)}</strong>${src.note?`<span>${html(src.note)}</span>`:''}</div>`
 return `<a href="${html(file)}" class="sourceUrl contribSourceLink" target="_blank" rel="noreferrer noopener"><strong>${provenance(4)}${html(label)} ${icon('link',16)}</strong>${src.note?`<span>${html(src.note)}</span>`:''}${isImage?`<img class="contribThumb" src="${html(file)}" alt="${html(label)}" loading="lazy">`:''}</a>`
}
function personContributionsBlock(k){
 const p=P[k]
 if(!p)return ''
 const linkedIds=uniq([
  ...(p.contributions||[]),
  ...Object.values(p.addedBy||{}),
  ...getContributions().filter(c=>(c.ids||[]).includes(k)).map(c=>c.id)
 ])
 const rows=linkedIds.map(contributionById).filter(Boolean)
 const openGapsHtml=personGapsBlock(k)
 if(!rows.length)return openGapsHtml
 const title=loc('Дополнения и исправления родных','Family contributions & corrections','תרומות ותיקונים מבני משפחה')
 return `${openGapsHtml}<div class="contribSection"><h4>${provenance(4,true)} · ${html(title)}</h4><div class="contribList">${rows.map(c=>`<div class="contribCard"><div class="contribHead"><a href="#contribution/${html(c.id)}"><strong>${html(c.author)}</strong></a><small>${html([contribKindLabel(c.kind),c.date].filter(Boolean).join(' · '))}</small></div><p>${html(c.summary)}</p>${(c.sources||[]).length?`<div class="contribFiles">${c.sources.map(contributionSourceHtml).join('')}</div>`:''}</div>`).join('')}</div></div>`
}
function storyContributionBlock(r){
 if(!r)return ''
 const c=r.contrib?contributionById(r.contrib):null
 const author=c?.author||r.contributor
 if(!author)return ''
 const label=`${loc('Добавил(а): ','Added by ','הוסיף/ה: ')}${author}${c?.date?' · '+c.date:''}`
 return `<div class="storyContrib">${provenance(4)}${c?`<a href="#contribution/${html(c.id)}">${html(label)}</a>`:`<span>${html(label)}</span>`}${c?.sources?.length?`<div class="contribFiles">${c.sources.map(contributionSourceHtml).join('')}</div>`:''}</div>`
}
function contributionsTabHtml(q=''){
 const all=getContributions()
 if(!all.length){
  return `<div class="contribEmpty"><p>${provenance(4,true)}</p><p>${html(loc('Здесь появятся проверенные исправления, воспоминания и документы, присланные родственниками и читателями — с указанием имени автора и сохранёнными источниками.','Verified corrections, memories and documents sent by relatives and readers will appear here, credited by name together with their saved sources.','כאן יופיעו תיקונים, זיכרונות ומסמכים מאומתים שנשלחו בידי קרובי משפחה וקוראים, בציון שם התורם ובצירוף המקורות שנשמרו.'))}</p><div class="actions">${btn('contribute',loc('Прислать документ или правку','Submit a document or correction','שליחת מסמך או תיקון'),'edit')}</div></div>`
 }
 const arr=all.filter(c=>matches(norm([c.id,c.author,c.relation,c.summary,c.date,...(c.ids||[]).map(k=>cacheNames[k]||''),...(c.sources||[]).flatMap(s=>[s.title,s.note])].join(' ')),q))
 if(!arr.length)return empty()
 return `<div class="sourcelist">${arr.map(c=>`<div class="sourceIndex contribEntry"><a href="#contribution/${html(c.id)}"><strong>${provenance(4)}${html(c.author)} · ${html(contribKindLabel(c.kind))}</strong></a><p class="contribSummary">${html(c.summary)}</p><small>${html([c.date,(c.sources||[]).length?loc('Источников: ','Sources: ','מקורות: ')+c.sources.length:''].filter(Boolean).join(' · '))}</small><a href="#contribution/${html(c.id)}" class="sourceStory">${html(loc('Открыть запись и источники','Open record and sources','פתיחת הרשומה והמקורות'))} ${icon('right',15)}</a></div>`).join('')}</div>`
}
function contributionDetailPage(id){
 const c=contributionById(id)
 if(!c){sourcesPage();return}
 const ppl=(c.ids||[]).filter(k=>P[k])
 const pics=(c.media||[]).filter(h=>M[h])
 const rs=(c.stories||[]).filter(i=>R[i])
 const sub=[loc('Добавил(а): ','Added by ','הוסיף/ה: ')+c.author,c.relation,c.date].filter(Boolean).join(' · ')
 main.innerHTML=back('sources?tab=contributions',loc('Дополнения родных','Family contributions','תרומות המשפחה'))+
 `<div class="contribDetailHead"><div class="nameSource">${provenance(4,true)}</div><h1>${html(contribKindLabel(c.kind))} · ${html(c.id)}</h1><p class="lead">${html(sub)}</p></div>`+
 `<div class="prose contribDetailBody"><p>${html(c.summary)}</p></div>`+
 ((c.sources||[]).length?section(loc('Сохранённые источники','Saved sources','מקורות שנשמרו'),`<div class="sourcelist">${c.sources.map(contributionSourceHtml).join('')}</div>`):'')+
 (pics.length?section(loc('Добавленные снимки и сканы','Added photographs and scans','תצלומים וסריקות שנוספו'),photoGrid(pics,'contrib/'+c.id)):'')+
 (ppl.length?section(loc('Связанные люди','Related people','אנשים קשורים'),profiles(ppl)):'')+
 (rs.length?section(loc('Связанные истории','Related stories','סיפורים קשורים'),stories(rs)):'')
}
function contributeActionLink(query='',cls='secondary'){
 const label=loc('Предложить правку или документ','Suggest a correction or document','הצעת תיקון או הוספת מסמך')
 return btn('contribute'+(query?'?'+query:''),label,'edit',cls)
}
function contributeCallout(){
 return `<section class="contribBanner"><div><div class="nameSource">${provenance(4,true)}</div><h2>${html(loc('Есть фотографии, письма или уточнения?','Have photographs, letters or corrections?','יש לכם תמונות, מכתבים או תיקונים?'))}</h2><p>${html(loc('Пришлите документы, даты, имена или воспоминания. Все материалы проходят проверку, сохраняются вместе с источником и отмечаются в архиве вашим именем.','Share documents, dates, names or family memories. Every submission is verified, archived with its source and credited under your name.','שלחו מסמכים, תאריכים, שמות או זיכרונות. כל פנייה עוברת בדיקה, נשמרת עם המקור שלה ומופיעה בארכיון בציון שמכם.'))}</p></div><div class="actions">${btn('contribute',loc('Дополнить архив','Contribute to the archive','הוספה או תיקון לארכיון'),'edit')}</div></section>`
}
function formatBytes(bytes){
 if(bytes<1024)return bytes+' B'
 if(bytes<1024*1024)return (bytes/1024).toFixed(1)+' KB'
 return (bytes/(1024*1024)).toFixed(2)+' MB'
}
function luhnValid(digits){
 let sum=0,alt=false
 for(let i=digits.length-1;i>=0;i--){
  let d=Number(digits[i])
  if(alt){d*=2;if(d>9)d-=9}
  sum+=d;alt=!alt
 }
 return sum%10===0
}
function scanClientSensitive(text){
 const found=[]
 if(!text)return found
 if(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(text)){
  found.push(loc('адрес электронной почты','an email address','כתובת דוא״ל'))
 }
 if(/(?:\+972|\+7|\+1|\+44|\+49|\+33|\+380)[\s().-]*\d[\d\s().-]{6,14}\d/.test(text)||/\b0(?:5[0-9]|7[2-9]|[23489])[-.\s]?\d{3}[-.\s]?\d{4}\b/.test(text)||/\b8[-.\s]?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{2}[-.\s]?\d{2}\b/.test(text)||/(?:тел\.?|телефон|моб\.?|phone|mobile|whatsapp|טלפון|נייד)[\s:№#-]{0,8}[+\d][\d\s().-]{5,18}/i.test(text)){
  found.push(loc('номер телефона','a phone number','מספר טלפון'))
 }
 if(/\b\d{3}-\d{2}-\d{4}\b/.test(text)||/(?:паспорт|серия\s+\d|инн\b|снилс|теудат|т\.?з\.?|passport|ssn|social security|national\s*id|id\s*(?:no|number|#)|תעודת זהות|ת\.?ז\.?|דרכון)[\s:№#-]{0,10}[A-ZА-Я0-9-]{6,18}/i.test(text)){
  found.push(loc('номер паспорта или удостоверения личности','an ID or passport number','מספר תעודת זהות או דרכון'))
 }
 const cards=text.match(/\b(?:\d[\s-]?){13,19}\b/g)||[]
 if(cards.some(c=>{const d=c.replace(/\D/g,'');return d.length>=13&&d.length<=19&&luhnValid(d)})||/\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/.test(text)){
  found.push(loc('номер банковской карты или счёта','a bank card or IBAN number','מספר כרטיס אשראי או חשבון בנק'))
 }
 if(/(?:ghp_|gho_|AIza[0-9A-Za-z-_]{35}|sk-[a-zA-Z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN .*PRIVATE KEY-----)/.test(text)){
  found.push(loc('секретный ключ или пароль','a secret key or password','מפתח סודי או סיסמה'))
 }
 return uniq(found)
}
function contributePage(){
 const preGapObj=gapById(params.get('gap'))
 const preGap=preGapObj?preGapObj.id:''
 const rawPerson=params.get('person')||(preGapObj?.ids?.[0]||'')
 const prePerson=rawPerson&&P[rawPerson]?rawPerson:''
 const preStory=params.get('story')&&R[+params.get('story')]?+params.get('story'):-1
 const preSubject=prePerson?name(prePerson):preStory>=0?R[preStory].title:(preGapObj?.title||params.get('subject')||'')
 const preContext=preGap?`#gaps?gap=${preGap}`:prePerson?`#person/${prePerson}`:preStory>=0?`#story/${preStory}`:(params.get('from')||location.hash)
 const types=[
  ['gap_answer',loc('Ответить на открытый вопрос (пробел в архиве)','Answer an open question / knowledge gap','מענה לשאלה פתוחה (פער בארכיון)')],
  ['correction',loc('Исправить ошибку или уточнить данные','Correct existing information','תיקון מידע קיים')],
  ['document',loc('Прислать документ, письмо или фотографию','Submit a new document, letter or photo','שליחת מסמך, מכתב או תמונה חדשה')],
  ['addition',loc('Добавить нового родственника или историю','Add a new relative or family story','הוספת קרוב משפחה או סיפור חדש')],
  ['note',loc('Написать заметку или воспоминание в свободной форме','Share a free-text note or memory','כתיבת הערה או זיכרון בטקסט חופשי')]
 ]
 const defaultType=preGap?'gap_answer':(params.get('type')||'correction')
 const gapBanner=preGapObj?`<div class="gapFormBanner"><strong>${html(loc('Ответ на вопрос ','Answering open question ','מענה לשאלה פתוחה ')+preGapObj.id)} · ${html(gapBranchLabel(preGapObj.branch))}</strong><p>${html(preGapObj.question)}</p>${preGapObj.context?`<small>${html(preGapObj.context)}</small>`:''}</div>`:''
 main.innerHTML=back('home',loc('Главная','Home','בית'))+
 pageTitle(
  loc('Дополнить семейный архив','Contribute to the archive','הוספה ותיקון בארכיון'),
  loc('Пришлите новые документы, фотографии, исправления или любые воспоминания в свободной форме. После проверки изменения появятся на сайте с особой отметкой и вашим именем.','Submit new documents, photographs, corrections or any free-text memories. After verification, approved updates appear on the site with a dedicated mark, your name and the saved source.','שלחו מסמכים חדשים, תמונות, תיקונים או כל הערה בטקסט חופשי. לאחר בדיקה ואימות, העדכונים שאושרו יופיעו באתר עם סימון ייעודי, שמכם והמקור שנשמר.')
 )+
 gapBanner+
 `<div class="privacyNotice" role="note">
   <strong>${icon('lock',18)} ${html(loc('Защита личных данных — пожалуйста, прочтите перед отправкой','Privacy notice — please read before submitting','שמירה על פרטיות — אנא קראו לפני השליחה'))}</strong>
   <p>${html(loc('Архив доступен в интернете, поэтому не указывайте и не загружайте ничего личного или секретного.','This archive is published online, so please never write or upload private or sensitive information.','הארכיון זמין באינטרנט, ולכן אנא אל תכתבו ואל תעלו מידע פרטי או רגיש.'))}</p>
   <ul>
    <li class="okItem"><b>${html(loc('Подходит для архива:','Welcome to share:','מה מתאים לשליחה:'))}</b> ${html(loc('семейные истории, родственные связи, имена, исторические даты и города, семейные фотографии, письма и воспоминания.','family stories, relationships and connections, names, historical dates and places, family photographs, letters and memories.','סיפורים משפחתיים, קשרי משפחה, שמות, תאריכים ומקומות היסטוריים, תמונות משפחתיות, מכתבים וזיכרונות.'))}</li>
    <li class="noItem"><b>${html(loc('Не загружайте и не пишите:','Do NOT include or upload:','אין להעלות או לכלול:'))}</b> ${html(loc('номера паспортов, теудат зеутов или удостоверений, номера телефонов, домашние адреса, email, банковские и медицинские документы, пароли, обнажённые или любые личные снимки, которым не место в открытом доступе.','personal ID / passport / Teudat Zehut / social security numbers, phone numbers, home street addresses, email addresses, financial or medical records, passwords/secrets, nude images, or anything that should remain private.','מספרי תעודת זהות, דרכון או מסמכים אישיים, מספרי טלפון, כתובות מגורים, כתובות דוא״ל, מסמכים פיננסיים או רפואיים, סיסמאות, תמונות עירום או כל תוכן שאמור להישאר פרטי.'))}</li>
   </ul>
  </div>
 <div class="contribLayout">
  <form id="contribForm" class="contribForm" method="POST" action="${CONTRIBUTE_APPS_SCRIPT_URL}" enctype="multipart/form-data" novalidate>
   <input type="text" name="_honey" class="hpField" tabindex="-1" autocomplete="off" aria-hidden="true">
   <input type="hidden" name="_subject" value="[Natalia Belkin Archive] New Family Submission">
   <input type="hidden" name="_template" value="table">
   <input type="hidden" name="_captcha" value="false">
   <input type="hidden" name="archive_language" value="${html(language)}">
   <input type="hidden" name="target_person_id" id="cPersonId" value="${html(prePerson)}">
   <input type="hidden" name="gap_id" id="cGapId" value="${html(preGap)}">
   <input type="hidden" name="page_context" value="${html(preContext)}">

   <div class="formGrid">
    <div class="formField">
     <label for="cName">${html(loc('Ваше имя','Your name','שמכם המלא'))} <span class="req" aria-hidden="true">*</span></label>
     <input id="cName" name="contributor_name" type="text" required maxlength="120" autocomplete="name" placeholder="${html(loc('Например: Мария Белкина','For example: Maria Belkina','לדוגמה: מריה בלקינה'))}">
     <small>${html(loc('Указывается в архиве рядом с вашим дополнением.','Shown on the archive next to your approved addition.','יופיע בארכיון לצד המידע או המסמך שהוספתם.'))}</small>
    </div>
    <div class="formField">
     <label for="cRelation">${html(loc('Родство с семьёй','Relationship to family','קרבה למשפחה'))}</label>
     <input id="cRelation" name="contributor_relation" type="text" maxlength="120" placeholder="${html(loc('Например: внучка, троюродный брат, друг семьи','For example: granddaughter, cousin, family friend','לדוגמה: נכדה, בן דוד, חבר משפחה'))}">
     <small>${html(loc('Необязательно. Помогает понять контекст.','Optional. Helps give context to the record.','לא חובה. עוזר להבין את ההקשר.'))}</small>
    </div>
   </div>

   <div class="formField">
    <label for="cType">${html(loc('Что вы хотите отправить?','What are you submitting?','מה ברצונכם לשלוח?'))}</label>
    <select id="cType" name="submission_type">${options(types,defaultType)}</select>
   </div>

   <div class="formField">
    <label for="cTarget">${html(loc('Кого или какой страницы это касается (необязательно)','Which person or page is this about? (optional)','במי או באיזה עמוד מדובר? (לא חובה)'))}</label>
    <div class="picker">${field('cTarget',loc('Начните вводить имя из древа или напишите тему','Start typing a name from the tree or enter a topic','התחילו להקליד שם מהאילן או כתבו נושא'),preSubject,'name="target_subject"')}<div class="pickresults" id="cTargetRes" hidden></div></div>
    <small id="cPickedNote">${prePerson?html(loc('Выбрана карточка: ','Selected profile: ','נבחר כרטיס: ')+name(prePerson)+' ('+prePerson+')'):html(loc('Можно выбрать человека из списка или оставить поле пустым.','Pick a person from the archive or leave blank for a new entry.','אפשר לבחור אדם מהרשימה או להשאיר ריק עבור רשומה חדשה.'))}</small>
   </div>

   <div class="formField">
    <label for="cDetails">${html(loc('Подробности: что нужно добавить или исправить','Details: what should be added or changed','פרטים: מה יש להוסיף או לתקן'))} <span class="req" aria-hidden="true">*</span></label>
    <textarea id="cDetails" name="details" rows="6" required maxlength="8000" placeholder="${html(loc('Опишите всё в свободной форме: правильные даты, имена, места, истории, подписи к фотографиям или что именно нужно поправить на странице… Не указывайте телефоны, адреса и номера документов.','Write freely: correct dates, names, places, family stories, photo captions, or what should be updated on the site… Do not include phone numbers, home addresses or ID numbers.','כתבו בחופשיות: תאריכים נכונים, שמות, מקומות, סיפורים, כיתובים לתמונות או מה צריך לעדכן באתר… אנא אל תכללו מספרי טלפון, כתובות מגורים או מספרי זהות.'))}"></textarea>
   </div>

   <div class="formField">
    <label for="cSource">${html(loc('Источник сведений (необязательно)','Source of this information (optional)','מקור המידע (לא חובה)'))}</label>
    <textarea id="cSource" name="source_notes" rows="3" maxlength="2000" placeholder="${html(loc('Например: надпись на обороте снимка, личное воспоминание, архивная публикация…','For example: inscription on the back of a photo, personal memory, archival publication…','לדוגמה: כיתוב בגב התמונה, זיכרון אישי, פרסום ארכיוני…'))}"></textarea>
   </div>

   <div class="formField">
    <label for="cFiles">${html(loc('Приложить документы или фотографии (необязательно)','Attach documents or photographs (optional)','צירוף מסמכים או תמונות (לא חובה)'))}</label>
    <div class="uploadBox" id="cDrop">
     <input id="cFiles" type="file" multiple accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,.doc,.docx,.txt,.rtf,.odt">
     <p><strong>${html(loc('Выберите файлы или перетащите их сюда','Choose files or drag them here','בחרו קבצים או גררו אותם לכאן'))}</strong></p>
     <small>${html(loc('Фото (JPG, PNG, WebP), PDF или тексты · до 15 файлов, до 25 МБ каждый. Все файлы проверяются на личные данные, а GPS/EXIF удаляются.','Images (JPG, PNG, WebP), PDF or text docs · up to 15 files, up to 25 MB each. All files are scanned for sensitive info and GPS/EXIF metadata is stripped.','תמונות (JPG, PNG, WebP), קובצי PDF או מסמכים · עד 15 קבצים, עד 25 מ״ב לכל קובץ. כל הקבצים נסרקים למידע רגיש ומטא-דאטה של מיקום/EXIF מוסרת.'))}</small>
    </div>
    <ul class="fileQueue" id="cFileList" aria-live="polite"></ul>
   </div>

   <label class="privacyCheck">
    <input type="checkbox" id="cPrivacyOk" required>
    <span>${html(loc('Подтверждаю, что текст и приложенные файлы не содержат номеров документов, телефонов, домашних адресов, финансовых или медицинских сведений, а также интимных или частных фотографий.','I confirm this submission and any attached files contain no personal ID numbers, phone numbers, home addresses, financial/medical secrets, or nude/private images.','אני מאשר/ת שהפנייה והקבצים המצורפים אינם כוללים מספרי זהות או דרכון, טלפונים, כתובות מגורים, מידע פיננסי או רפואי, או תמונות עירום ופרטיות.'))}</span>
   </label>

   <div class="formActions">
    <button type="submit" class="primary" id="cSubmit">${icon('edit',19)} ${html(loc('Отправить в архив','Send to the archive','שליחה לארכיון'))}</button>
    <span class="formHint">${html(loc('Личные контакты не сохраняются. Перед публикацией всё проверяется.','No personal contact info is saved. Every item is audited before publishing.','פרטי קשר אישיים אינם נשמרים. כל פנייה נבדקת לפני פרסום.'))}</span>
   </div>
   <div id="cStatus" class="formStatus" role="status" aria-live="polite" hidden></div>
  </form>

  <aside class="contribAside">
   <div class="contribGuide">
    <h3>${html(loc('Как это работает','How it works','איך זה עובד'))}</h3>
    <ol>
     <li>${html(loc('Вы отправляете текст, исправление или скан документа с указанием своего имени.','You submit a correction, story or document scan with your name.','אתם שולחים תיקון, סיפור או סריקה של מסמך בציון שמכם.'))}</li>
     <li>${html(loc('Все тексты и файлы проверяются на достоверность и на отсутствие личных, секретных или неуместных данных.','Every text and attached file is cross-checked for accuracy and scanned to block private, sensitive or inappropriate content.','כל טקסט וקובץ מצורף נבדקים לדיוק ונסרקים כדי לחסום מידע פרטי, רגיש או בלתי הולם.'))}</li>
     <li>${html(loc('После подтверждения данные и очищенные источники добавляются на сайт с терракотовой отметкой и вашим именем.','Once verified, the update and safe sources appear on the site with the terracotta mark and your name.','לאחר האימות, המידע והמקורות המאומתים מתווספים לאתר עם סימון הטרקוטה ושמכם.'))}</li>
    </ol>
    <div class="legendSample">${provenance(4,true)}</div>
   </div>
   <div class="contribGuide">
    <h3>${html(loc('Крупные альбомы и сканы','Large albums and scans','אלבומים וסריקות גדולות'))}</h3>
    <p>${html(loc('Вы можете прикрепить до 15 фотографий или документов (до 25 МБ каждый) за одну отправку. Пожалуйста, предварительно закрасьте на сканах номера документов и домашние адреса.','You can attach up to 15 photographs or documents (up to 25 MB each) in a single submission. Please mask any personal ID numbers or home addresses on scans before uploading.','אפשר לצרף עד 15 תמונות או מסמכים (עד 25 מ״ב לכל קובץ) בשליחה אחת. אנא טשטשו מספרי זהות או כתובות מגורים על סריקות לפני ההעלאה.'))}</p>
   </div>
  </aside>
 </div>`

 const form=$('#contribForm'),fileInput=$('#cFiles'),fileList=$('#cFileList'),drop=$('#cDrop'),status=$('#cStatus'),submitBtn=$('#cSubmit')
 let queuedFiles=[]

 finder('cTarget','',prePerson,k=>{
  $('#cTarget').value=name(k)
  $('#cPersonId').value=k
  $('#cPickedNote').textContent=loc('Выбрана карточка: ','Selected profile: ','נבחר כרטיס: ')+name(k)+' ('+k+')'
 })
 $('#cTarget').addEventListener('input',()=>{
  const currentId=$('#cPersonId').value
  if(currentId&&$('#cTarget').value.trim()!==name(currentId)){
   $('#cPersonId').value=''
   $('#cPickedNote').textContent=loc('Будет указано как свободная тема.','Will be sent as a custom topic.','יישלח כנושא חופשי.')
  }
 })

 function renderFiles(){
  if(!queuedFiles.length){fileList.innerHTML='';return}
  const total=queuedFiles.reduce((s,f)=>s+f.size,0)
  fileList.innerHTML=queuedFiles.map((f,i)=>`<li><span><strong>${html(f.name)}</strong> <small>${formatBytes(f.size)}</small></span><button type="button" class="textbtn" data-rm="${i}" aria-label="${html(loc('Удалить файл','Remove file','הסרת קובץ'))}">${icon('close',16)}</button></li>`).join('')+
  `<li class="fileTotal"><small>${html(loc('Всего файлов: ','Total files: ','סה״כ קבצים: ')+queuedFiles.length+' · '+formatBytes(total))}</small></li>`
 }
 function addFiles(listFiles){
  status.hidden=true
  for(const f of listFiles){
   if(!CONTRIBUTE_ALLOWED_EXT.test(f.name)){
    showStatus('err',loc(`Формат файла «${f.name}» не поддерживается.`,`File format “${f.name}” is not supported.`,`סוג הקובץ ״${f.name}״ אינו נתמך.`))
    continue
   }
   if(queuedFiles.length>=CONTRIBUTE_MAX_FILES){
    showStatus('err',loc('Можно приложить не более 15 файлов за один раз.','You can attach up to 15 files per submission.','אפשר לצרף עד 15 קבצים בכל שליחה.'))
    break
   }
   if(queuedFiles.some(x=>x.name===f.name&&x.size===f.size))continue
   if(f.size>CONTRIBUTE_MAX_FILE_BYTES){
    showStatus('err',loc(`Файл «${f.name}» превышает 25 МБ. Пожалуйста, уменьшите размер файла перед отправкой.`,`File “${f.name}” exceeds the 25 MB per-file limit. Please resize or compress it first.`,`הקובץ ״${f.name}״ חורג ממגבלת 25 מ״ב לקובץ. אנא הקטינו אותו לפני השליחה.`))
    continue
   }
   queuedFiles.push(f)
  }
  fileInput.value=''
  renderFiles()
 }
 fileInput.onchange=e=>addFiles(e.target.files)
 fileList.onclick=e=>{
  const rm=e.target.closest('[data-rm]')
  if(!rm)return
  queuedFiles.splice(+rm.dataset.rm,1)
  renderFiles()
 }
 drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')}
 drop.ondragleave=()=>drop.classList.remove('over')
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');addFiles(e.dataTransfer.files)}

 function showStatus(kind,msg,extraHtml=''){
  status.hidden=false
  status.className='formStatus '+kind
  status.innerHTML=`<p>${html(msg)}</p>${extraHtml}`
 }

 form.onsubmit=async e=>{
  e.preventDefault()
  status.hidden=true
  const author=$('#cName').value.trim()
  const details=$('#cDetails').value.trim()
  const sourceNotes=$('#cSource').value.trim()
  const relation=$('#cRelation').value.trim()
  if(!author){
   showStatus('err',loc('Пожалуйста, укажите ваше имя — оно нужно для подписи в архиве.','Please enter your name so we can credit your contribution.','נא להזין את שמכם כדי שנוכל לציין מי הוסיף את המידע.'))
   $('#cName').focus();return
  }
  if(details.length<5){
   showStatus('err',loc('Пожалуйста, опишите, что именно нужно добавить или исправить.','Please describe what should be added or corrected.','נא לתאר מה צריך להוסיף או לתקן.'))
   $('#cDetails').focus();return
  }
  if(!$('#cPrivacyOk').checked){
   showStatus('err',loc('Пожалуйста, подтвердите, что сообщение и файлы не содержат личных номеров, адресов и частной информации.','Please confirm that your submission and files do not contain sensitive personal numbers, addresses or private imagery.','נא לאשר שהפנייה והקבצים אינם כוללים מספרי זהות, טלפונים, כתובות או תוכן פרטי ורגיש.'))
   $('#cPrivacyOk').focus();return
  }

  // Client-side pre-scan of form fields and attached text files for sensitive personal data
  let combinedText=[author,relation,details,sourceNotes].join('\n')
  for(const f of queuedFiles){
   if(/\.(txt|rtf)$/i.test(f.name)&&f.size<=512*1024){
    try{combinedText+='\n'+(await f.text())}catch{}
   }
  }
  const sensitiveHits=scanClientSensitive(combinedText)
  if(sensitiveHits.length){
   showStatus('err',loc(
    `Обнаружены возможные личные данные (${sensitiveHits.join(', ')}). Пожалуйста, удалите их перед отправкой — архив не хранит номера документов, телефоны, email и секреты.`,
    `Possible sensitive personal data detected (${sensitiveHits.join(', ')}). Please remove it before submitting — this archive does not accept personal IDs, phone numbers, emails or secrets.`,
    `זוהה מידע אישי רגיש אפשרי (${sensitiveHits.join(', ')}). אנא הסירו אותו לפני השליחה — הארכיון אינו שומר מספרי זהות, טלפונים, כתובות דוא״ל או מידע סודי.`
   ))
   return
  }

  const honeyVal=$('input[name="_honey"]',form)?.value||''
  const submissionId='sub-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7)

  submitBtn.disabled=true
  const originalLabel=submitBtn.innerHTML
  submitBtn.textContent=loc('Отправка…','Sending…','שולח…')
  try{
   const uploadedFiles=[]
   let folderUrl='',folderId=''
   for(let i=0;i<queuedFiles.length;i++){
    submitBtn.textContent=loc(`Загрузка файла ${i+1} из ${queuedFiles.length}…`,`Uploading file ${i+1} of ${queuedFiles.length}…`,`מעלה קובץ ${i+1} מתוך ${queuedFiles.length}…`)
    const prepared=await prepareUploadFile(queuedFiles[i])
    const dataBase64=await blobToBase64(prepared.blob)
    const up=await postAppsScript({
     action:'uploadFile',
     honey:honeyVal,
     submissionId,
     filename:prepared.name,
     mimeType:prepared.mimeType,
     dataBase64
    },60000)
    if(up.folderUrl)folderUrl=up.folderUrl
    if(up.folderId)folderId=up.folderId
    uploadedFiles.push({fileId:up.fileId,fileUrl:up.fileUrl,name:up.name,size:up.size})
   }
   submitBtn.textContent=loc('Сохранение и отправка…','Finishing submission…','מסיים שליחה…')
   const gapIdVal=$('#cGapId')?.value||''
   const emailDetails=gapIdVal?`[Gap ID: ${gapIdVal}] ${preGapObj?.title||''}\n\n${details}`:details
   await postAppsScript({
    action:'submit',
    honey:honeyVal,
    submissionId,
    archive_language:language,
    contributor_name:author,
    contributor_relation:relation,
    submission_type:$('#cType').value,
    target_subject:$('#cTarget').value.trim(),
    target_person_id:$('#cPersonId').value,
    gap_id:gapIdVal,
    page_context:preContext,
    details:emailDetails,
    source_notes:sourceNotes,
    submitted_at:new Date().toISOString(),
    folderUrl,
    folderId,
    uploadedFiles
   },35000)
   showStatus(
    'ok',
    loc(`Спасибо, ${author}! Сообщение отправлено на проверку. После подтверждения изменения появятся в архиве с вашим именем.`,`Thank you, ${author}! Your submission has been sent for review. Once verified, the update will appear in the archive under your name.`,`תודה, ${author}! הפנייה נשלחה לבדיקה. לאחר אימות העדכון יופיע בארכיון בציון שמכם.`),
    `<div class="actions"><button type="button" class="secondary" id="cReset">${html(loc('Отправить ещё одно дополнение','Send another submission','שליחת פנייה נוספת'))}</button></div>`
   )
   form.reset();queuedFiles=[];renderFiles()
   $('#cPersonId').value=''
   $('#cReset')?.addEventListener('click',()=>{status.hidden=true;$('#cName').focus()})
  }catch(err){
   console.error('Archive submission error:',err)
   showStatus(
    'err',
    loc('Не удалось отправить форму сейчас. Пожалуйста, проверьте подключение к интернету и попробуйте ещё раз через минуту.','Could not send the form right now. Please check your internet connection and try again in a moment.','לא הצלחנו לשלוח את הטופס כרגע. אנא בדקו את החיבור לאינטרנט ונסו שוב בעוד רגע.')
   )
  }finally{
   submitBtn.disabled=false
   submitBtn.innerHTML=originalLabel
  }
 }
}

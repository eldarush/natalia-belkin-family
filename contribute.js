'use strict'
const CONTRIBUTE_ENDPOINT='https://formsubmit.co/ajax/eldar.aslanbeily@gmail.com'
const CONTRIBUTE_EMAIL='eldar.aslanbeily@gmail.com'
const CONTRIBUTE_MAX_FILES=5
const CONTRIBUTE_MAX_BYTES=4.2*1024*1024
const CONTRIBUTE_ALLOWED_EXT=/\.(jpe?g|png|webp|gif|pdf|docx?|txt|rtf|odt)$/i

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
  note:loc('Заметка или воспоминание','Note or memory','הערה או זיכרון')
 }
 return map[kind]||loc('Дополнение родных','Family contribution','תרומת המשפחה')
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
 if(!rows.length)return ''
 const title=loc('Дополнения и исправления родных','Family contributions & corrections','תרומות ותיקונים מבני משפחה')
 return `<div class="contribSection"><h4>${provenance(4,true)} · ${html(title)}</h4><div class="contribList">${rows.map(c=>`<div class="contribCard"><div class="contribHead"><a href="#contribution/${html(c.id)}"><strong>${html(c.author)}</strong></a><small>${html([contribKindLabel(c.kind),c.date].filter(Boolean).join(' · '))}</small></div><p>${html(c.summary)}</p>${(c.sources||[]).length?`<div class="contribFiles">${c.sources.map(contributionSourceHtml).join('')}</div>`:''}</div>`).join('')}</div></div>`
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
function contributePage(){
 const prePerson=params.get('person')&&P[params.get('person')]?params.get('person'):''
 const preStory=params.get('story')&&R[+params.get('story')]?+params.get('story'):-1
 const preSubject=prePerson?name(prePerson):preStory>=0?R[preStory].title:(params.get('subject')||'')
 const preContext=prePerson?`#person/${prePerson}`:preStory>=0?`#story/${preStory}`:(params.get('from')||location.hash)
 const types=[
  ['correction',loc('Исправить ошибку или уточнить данные','Correct existing information','תיקון מידע קיים')],
  ['document',loc('Прислать документ, письмо или фотографию','Submit a new document, letter or photo','שליחת מסמך, מכתב או תמונה חדשה')],
  ['addition',loc('Добавить нового родственника или историю','Add a new relative or family story','הוספת קרוב משפחה או סיפור חדש')],
  ['note',loc('Написать заметку или воспоминание в свободной форме','Share a free-text note or memory','כתיבת הערה או זיכרון בטקסט חופשי')]
 ]
 main.innerHTML=back('home',loc('Главная','Home','בית'))+
 pageTitle(
  loc('Дополнить семейный архив','Contribute to the archive','הוספה ותיקון בארכיון'),
  loc('Пришлите новые документы, фотографии, исправления или любые воспоминания в свободной форме. После проверки изменения появятся на сайте с особой отметкой и вашим именем.','Submit new documents, photographs, corrections or any free-text memories. After verification, approved updates appear on the site with a dedicated mark, your name and the saved source.','שלחו מסמכים חדשים, תמונות, תיקונים או כל הערה בטקסט חופשי. לאחר בדיקה ואימות, העדכונים שאושרו יופיעו באתר עם סימון ייעודי, שמכם והמקור שנשמר.')
 )+
 `<div class="contribLayout">
  <form id="contribForm" class="contribForm" method="POST" action="${CONTRIBUTE_ENDPOINT}" enctype="multipart/form-data" novalidate>
   <input type="text" name="_honey" class="hpField" tabindex="-1" autocomplete="off" aria-hidden="true">
   <input type="hidden" name="_subject" value="[Natalia Belkin Archive] New Family Submission">
   <input type="hidden" name="_template" value="table">
   <input type="hidden" name="_captcha" value="false">
   <input type="hidden" name="archive_language" value="${html(language)}">
   <input type="hidden" name="target_person_id" id="cPersonId" value="${html(prePerson)}">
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

   <div class="formGrid">
    <div class="formField">
     <label for="cEmail">${html(loc('Ваш email','Your email','כתובת דוא״ל'))}</label>
     <input id="cEmail" name="email" type="email" maxlength="160" autocomplete="email" placeholder="name@example.com">
     <small>${html(loc('Необязательно. Не публикуется на сайте — только для уточнений.','Optional. Never published — used only if we need to confirm a detail.','לא חובה. לא יפורסם באתר — רק לצורך בירורים.'))}</small>
    </div>
    <div class="formField">
     <label for="cType">${html(loc('Что вы хотите отправить?','What are you submitting?','מה ברצונכם לשלוח?'))}</label>
     <select id="cType" name="submission_type">${options(types,params.get('type')||'correction')}</select>
    </div>
   </div>

   <div class="formField">
    <label for="cTarget">${html(loc('Кого или какой страницы это касается (необязательно)','Which person or page is this about? (optional)','במי או באיזה עמוד מדובר? (לא חובה)'))}</label>
    <div class="picker">${field('cTarget',loc('Начните вводить имя из древа или напишите тему','Start typing a name from the tree or enter a topic','התחילו להקליד שם מהאילן או כתבו נושא'),preSubject,'name="target_subject"')}<div class="pickresults" id="cTargetRes" hidden></div></div>
    <small id="cPickedNote">${prePerson?html(loc('Выбрана карточка: ','Selected profile: ','נבחר כרטיס: ')+name(prePerson)+' ('+prePerson+')'):html(loc('Можно выбрать человека из списка или оставить поле пустым.','Pick a person from the archive or leave blank for a new entry.','אפשר לבחור אדם מהרשימה או להשאיר ריק עבור רשומה חדשה.'))}</small>
   </div>

   <div class="formField">
    <label for="cDetails">${html(loc('Подробности: что нужно добавить или исправить','Details: what should be added or changed','פרטים: מה יש להוסיף או לתקן'))} <span class="req" aria-hidden="true">*</span></label>
    <textarea id="cDetails" name="details" rows="6" required maxlength="8000" placeholder="${html(loc('Опишите всё в свободной форме: правильные даты, имена, места, истории, подписи к фотографиям или что именно нужно поправить на странице…','Write freely: correct dates, names, places, family stories, photo captions, or exactly what should be updated on the site…','כתבו בחופשיות: תאריכים נכונים, שמות, מקומות, סיפורים, כיתובים לתמונות או מה בדיוק צריך לעדכן באתר…'))}"></textarea>
   </div>

   <div class="formField">
    <label for="cSource">${html(loc('Источник сведений (необязательно)','Source of this information (optional)','מקור המידע (לא חובה)'))}</label>
    <textarea id="cSource" name="source_notes" rows="3" maxlength="2000" placeholder="${html(loc('Например: свидетельство о рождении, надпись на обороте снимка, личное воспоминание, ссылка на архив…','For example: birth certificate, caption on the back of a photo, personal memory, archive URL…','לדוגמה: תעודת לידה, כיתוב בגב התמונה, זיכרון אישי, קישור לארכיון…'))}"></textarea>
   </div>

   <div class="formField">
    <label for="cFiles">${html(loc('Приложить документы или фотографии (необязательно)','Attach documents or photographs (optional)','צירוף מסמכים או תמונות (לא חובה)'))}</label>
    <div class="uploadBox" id="cDrop">
     <input id="cFiles" type="file" multiple accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,.doc,.docx,.txt,.rtf,.odt">
     <p><strong>${html(loc('Выберите файлы или перетащите их сюда','Choose files or drag them here','בחרו קבצים או גררו אותם לכאן'))}</strong></p>
     <small>${html(loc('Фото (JPG, PNG, WebP), PDF или тексты · до 5 файлов, суммарно до 4 МБ.','Images (JPG, PNG, WebP), PDF or text docs · up to 5 files, 4 MB total.','תמונות (JPG, PNG, WebP), קובצי PDF או מסמכים · עד 5 קבצים, עד 4 מ״ב יחד.'))}</small>
    </div>
    <ul class="fileQueue" id="cFileList" aria-live="polite"></ul>
   </div>

   <div class="formActions">
    <button type="submit" class="primary" id="cSubmit">${icon('edit',19)} ${html(loc('Отправить в архив','Send to the archive','שליחה לארכיון'))}</button>
    <span class="formHint">${html(loc('Письмо отправляется Эльдару на проверку.','Sent to Eldar for verification.','נשלח לאלדר לבדיקה ולאימות.'))}</span>
   </div>
   <div id="cStatus" class="formStatus" role="status" aria-live="polite" hidden></div>
  </form>

  <aside class="contribAside">
   <div class="contribGuide">
    <h3>${html(loc('Как это работает','How it works','איך זה עובד'))}</h3>
    <ol>
     <li>${html(loc('Вы отправляете текст, исправление или скан документа с указанием своего имени.','You submit a correction, story or document scan with your name.','אתם שולחים תיקון, סיפור או סריקה של מסמך בציון שמכם.'))}</li>
     <li>${html(loc('Материалы проверяются и сопоставляются с архивом, чтобы сохранить точность и защитить семейную историю.','Every submission is cross-checked against existing records to keep the archive accurate and safe.','כל שליחה נבדקת ומוצלבת מול הארכיון כדי לשמור על דיוק ולהגן על הסיפור המשפחתי.'))}</li>
     <li>${html(loc('После подтверждения данные и приложенные источники добавляются на сайт с терракотовой отметкой и вашим именем.','Once verified, the update and saved sources appear on the site with the terracotta mark and your name.','לאחר האימות, המידע והמקורות שנשמרו מתווספים לאתר עם סימון הטרקוטה ושמכם.'))}</li>
    </ol>
    <div class="legendSample">${provenance(4,true)}</div>
   </div>
   <div class="contribGuide">
    <h3>${html(loc('Крупные файлы','Larger files','קבצים גדולים'))}</h3>
    <p>${html(loc('Если у вас много фотографий или большой архив (более 4 МБ), можно отправить их напрямую на почту:','If you have many photographs or files larger than 4 MB, you can email them directly to:','אם יש לכם תמונות רבות או קבצים מעל 4 מ״ב, אפשר לשלוח אותם ישירות בדוא״ל אל:'))}</p>
    <p><a class="directMail" href="mailto:${CONTRIBUTE_EMAIL}?subject=${encodeURIComponent('[Natalia Belkin Archive] New Family Submission')}">${CONTRIBUTE_EMAIL}</a></p>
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
  `<li class="fileTotal"><small>${html(loc('Всего: ','Total: ','סה״כ: ')+formatBytes(total)+' / 4.2 MB')}</small></li>`
 }
 function addFiles(listFiles){
  status.hidden=true
  for(const f of listFiles){
   if(!CONTRIBUTE_ALLOWED_EXT.test(f.name)){
    showStatus('err',loc(`Формат файла «${f.name}» не поддерживается.`,`File format “${f.name}” is not supported.`,`סוג הקובץ ״${f.name}״ אינו נתמך.`))
    continue
   }
   if(queuedFiles.length>=CONTRIBUTE_MAX_FILES){
    showStatus('err',loc('Можно приложить не более 5 файлов за один раз.','You can attach up to 5 files per submission.','אפשר לצרף עד 5 קבצים בכל שליחה.'))
    break
   }
   if(queuedFiles.some(x=>x.name===f.name&&x.size===f.size))continue
   const nextTotal=queuedFiles.reduce((s,x)=>s+x.size,0)+f.size
   if(nextTotal>CONTRIBUTE_MAX_BYTES){
    showStatus('err',loc(`Общий размер файлов превышает 4.2 МБ. Уменьшите объём или отправьте крупные файлы на ${CONTRIBUTE_EMAIL}.`,`Total attachment size exceeds 4.2 MB. Please attach smaller files or email them directly to ${CONTRIBUTE_EMAIL}.`,`הנפח הכולל של הקבצים חורג מ־4.2 מ״ב. אפשר לשלוח קבצים קטנים יותר או לשלוח ישירות אל ${CONTRIBUTE_EMAIL}.`))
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
  if(!author){
   showStatus('err',loc('Пожалуйста, укажите ваше имя — оно нужно для подписи в архиве.','Please enter your name so we can credit your contribution.','נא להזין את שמכם כדי שנוכל לציין מי הוסיף את המידע.'))
   $('#cName').focus();return
  }
  if(details.length<5){
   showStatus('err',loc('Пожалуйста, опишите, что именно нужно добавить или исправить.','Please describe what should be added or corrected.','נא לתאר מה צריך להוסיף או לתקן.'))
   $('#cDetails').focus();return
  }
  const fd=new FormData(form)
  fd.set('submitted_at',new Date().toISOString())
  fd.set('contributor_name',author)
  fd.set('details',details)
  const emailVal=$('#cEmail').value.trim()
  if(emailVal)fd.set('_replyto',emailVal)
  queuedFiles.forEach((f,i)=>fd.append(i===0?'attachment':'attachment'+(i+1),f,f.name))

  submitBtn.disabled=true
  const originalLabel=submitBtn.innerHTML
  submitBtn.textContent=loc('Отправка…','Sending…','שולח…')
  try{
   const res=await fetch(CONTRIBUTE_ENDPOINT,{method:'POST',headers:{Accept:'application/json'},body:fd})
   let body={}
   try{body=await res.json()}catch{}
   if(!res.ok||body.success==='false'||body.success===false){
    throw new Error(body.message||'HTTP '+res.status)
   }
   showStatus(
    'ok',
    loc(`Спасибо, ${author}! Сообщение отправлено на проверку. После подтверждения изменения появятся в архиве с вашим именем.`,`Thank you, ${author}! Your submission has been sent for review. Once verified, the update will appear in the archive under your name.`,`תודה, ${author}! הפנייה נשלחה לבדיקה. לאחר אימות העדכון יופיע בארכיון בציון שמכם.`),
    `<div class="actions"><button type="button" class="secondary" id="cReset">${html(loc('Отправить ещё одно дополнение','Send another submission','שליחת פנייה נוספת'))}</button></div>`
   )
   form.reset();queuedFiles=[];renderFiles()
   $('#cPersonId').value=''
   $('#cReset')?.addEventListener('click',()=>{status.hidden=true;$('#cName').focus()})
  }catch(err){
   const mailBody=[
    `Name: ${author}`,
    `Relation: ${$('#cRelation').value.trim()}`,
    `Type: ${$('#cType').value}`,
    `Target: ${$('#cTarget').value.trim()} ${$('#cPersonId').value?'('+$('#cPersonId').value+')':''}`,
    `Source: ${$('#cSource').value.trim()}`,
    '',
    details
   ].join('\n')
   const mailHref=`mailto:${CONTRIBUTE_EMAIL}?subject=${encodeURIComponent('[Natalia Belkin Archive] New Family Submission')}&body=${encodeURIComponent(mailBody)}`
   showStatus(
    'err',
    loc('Не удалось отправить форму автоматически. Вы можете попробовать ещё раз или отправить текст напрямую по электронной почте — текст уже сохранён в ссылке ниже.','Could not send the form automatically. You can try again or send your note directly by email using the pre-filled link below.','לא הצלחנו לשלוח את הטופס אוטומטית. אפשר לנסות שוב או לשלוח את הטקסט ישירות בדוא״ל דרך הקישור המוכן למטה.'),
    `<p><a class="directMail" href="${mailHref}">${html(loc('Открыть письмо в почтовом клиенте','Open pre-filled email','פתיחת הודעת דוא״ל מוכנה'))}</a></p>`
   )
  }finally{
   submitBtn.disabled=false
   submitBtn.innerHTML=originalLabel
  }
 }
}

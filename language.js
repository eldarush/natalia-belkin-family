'use strict'
window.readingRU=language!=='ru'
function relationLabel(k,t,e){
 if(t==='partner'&&e?.separated)return loc('Супруги расстались','Spouses separated','בני הזוג נפרדו')
 if(t==='partner'&&(e?.divorce||e?.former))return P[k].sex==='F'?loc('Бывшая супруга','Former wife','אישה לשעבר'):loc('Бывший супруг','Former husband','בעל לשעבר')
 return label(k,t)
}
const aroundYear=()=>loc('около','around','בסביבות')
function eventTarget(e,fallback,why='date'){
 const ref=e[why+'Ref']
 if(!ref)return fallback
 return ref[0]==='s'?'story/'+ref.slice(1):'read/'+ref.slice(1)+(Number.isInteger(e.dateLine)?'/'+e.dateLine:'')
}
const divorceName=()=>loc('Расторжение брака','Divorce','גירושין')
const comparisonText=()=>loc('Сравнить с русским текстом','Compare with Russian','השוואה לטקסט ברוסית')
const languageNotice=()=>loc('Русская читательская версия','Machine-assisted translation. The Russian edition is available for comparison.','התרגום נעשה בסיוע תרגום מכונה. אפשר להשוות לנוסח הרוסי.')
function translationHash(){
 const fallback=location.hash
 if(!/^#read\/\d+/.test(fallback))return fallback
 const parts=fallback.split('?')[0].split('/'),point=$$('.manuscript [data-line]').find(p=>p.getBoundingClientRect().bottom>118)
 if(!point||scrollY<100)return parts.join('/')
 return parts.slice(0,2).join('/')+'/'+point.dataset.line
}
let ruRequested
function originalText(){
 if(window.ORIGINAL)return Promise.resolve(window.ORIGINAL)
 if(!ruRequested)ruRequested=new Promise((resolve,reject)=>{
  const el=document.createElement('script')
  el.src='library.js'
  el.onload=()=>{if(window.ORIGINAL)resolve(window.ORIGINAL);else{ruRequested=null;reject(new Error('library'))}}
  el.onerror=()=>{el.remove();ruRequested=null;reject(new Error('library'))}
  document.head.append(el)
 })
 return ruRequested
}
// Passage offsets refer to the original Russian line. Translations share the line index only.
function passageTerm(k,line,range){
 if(language==='ru'){
  const text=Array.isArray(range)?line.slice(...range):range
  return norm(text).length>=2?text:''
 }
 const words=' '+norm(line)+' '
 const candidates=[P[k].name,...(P[k].aliases||[])].map(norm).filter(s=>s.length>=3&&s.includes(' '))
 return candidates.find(s=>words.includes(' '+s+' '))||''
}
function linkPassages(n){
 const article=$('.manuscript'),rows=$$('[data-line]',article),mentions=new Map()
 for(const k of ids){
  for(const [book,line] of P[k].passages||[]){
   if(book!==Number(n)||!rows[line])continue
   if(!mentions.has(line))mentions.set(line,new Set())
   mentions.get(line).add(k)
  }
 }
 if(!mentions.size)return
 const label=loc('Люди в этом фрагменте','People in this passage','אנשים בקטע הזה')
 const show=loc('Показывать ссылки на людей в тексте','Show profile links in the text','הצגת קישורים לפרופילים בטקסט')
 $('.readerTitle').insertAdjacentHTML('beforeend',`<label class="showPeople"><input type="checkbox" checked> ${show}</label>`)
 $('.showPeople input').onchange=e=>article.classList.toggle('plainText',!e.target.checked)
 for(const [i,keys] of mentions){
  const group=document.createElement('div')
  group.className='passagePeople'
  group.setAttribute('role','group')
  group.setAttribute('aria-label',label)
  group.innerHTML=[...keys].map(k=>`<a href="#person/${k}"><bdi>${html(name(k))}</bdi></a>`).join('')
  rows[i].after(group)
 }
}
function activateReader(n){
 linkPassages(n)
 const print=location.protocol==='file:'&&window.LOCALPRINTS?.[n]
 if(print){
  const [url,count,size]=print
  const pages=loc('Страниц','Pages','עמודים')
  const title=loc('Печатная копия оригинала','Original page layout','העמודים בעימוד המקורי')
  const tip=loc('Личная копия на этом компьютере. Может содержать частные сведения.','Private copy on this computer. It may contain personal details.','עותק פרטי במחשב זה. ייתכן שיש בו מידע אישי.')
  $('.readerTitle').insertAdjacentHTML('beforeend',`<div class="printOriginal"><a rel="noopener noreferrer" class="textbtn" target="_blank" href="${html(url)}">${provenance(1)}${title} · PDF · ${pages} ${count} · <bdi dir="ltr">${Math.max(.1,size/1048576).toFixed(1)} MB</bdi> ↗</a><small>${tip}</small></div>`)
 }
 if(language==='ru')return
 const box=$('.readerTitle'),edition=document.createElement('aside')
 edition.className='compareText'
 const intro=+n===125?loc('','A translation of Natalia’s own words.','תרגום דבריה של נטליה.'):language==='en'&&+n===82?'Selected passages from the original English essay.':languageNotice()
 edition.innerHTML=`<span>${intro}</span><button class="textbtn" type="button" aria-pressed="false">${comparisonText()}</button>`
 box.after(edition)
 const button=$('button',edition)
 button.onclick=async()=>{
  const hide=button.getAttribute('aria-pressed')==='true'
  const current=$('.manuscript')
  if(hide){
   $$('.russianText',current).forEach(t=>t.remove())
   button.setAttribute('aria-pressed','false');button.textContent=comparisonText();return
  }
  button.disabled=true
  try{
   const src=await originalText()
   if(!current.isConnected)return
   const rows=src[n]
   for(const p of $$('[data-line]',current)){
    const row=document.createElement('div')
    row.lang='ru';row.dir='ltr';row.className='russianText'
    row.textContent=rows[p.dataset.line];p.after(row)
   }
   button.setAttribute('aria-pressed','true')
   button.textContent=loc('','Hide Russian text','הסתרת הטקסט ברוסית')
  }catch(err){
   button.textContent=loc('','Try again','ניסיון נוסף')
  }finally{button.disabled=false}
 }
}
function localFolder(id){
 if(location.protocol!=='file:'||!window.LOCALFILES)return ''
 const path=window.LOCALFILES[id]||'../../Babushka/'
 return `<a class="textbtn" target="_blank" rel="noopener noreferrer" href="${html(path)}">${icon('link',18)} ${loc('Открыть исходную папку','Open original folder','פתיחת התיקייה המקורית')}</a>`
}
function editionContext(route,id){
 document.querySelectorAll('aside.translated,details.ruCompare').forEach(el=>el.remove())
 if(route==='about'){
  const title=loc('Три языка','Three languages','שלוש שפות')
  const msg=loc('Русский текст служит основой для чтения. В английской и ивритской версиях имена, заголовки и отдельные письма переведены и отредактированы вручную. Длинные тексты и описания переведены также с помощью локальных языковых моделей. В переводах возможны ошибки в именах и смысле. В читальне рядом с каждым абзацем можно открыть русский текст. Сканированные документы и фильмы сохранены на исходном языке.','The reading edition is based on the Russian archive. Names, titles and selected letters have been translated and edited individually. Longer texts and descriptions also use local machine translation. Names and wording may be rendered imperfectly. Compare a passage with the Russian text in the reader. Scans and films keep their original language.','המהדורה מבוססת על הארכיון ברוסית. שמות, כותרות ומכתבים נבחרים תורגמו ונערכו בנפרד. לתרגום טקסטים ארוכים ותיאורים נעשה שימוש גם בתרגום מכונה מקומי. ייתכנו שגיאות בשמות ובניסוח. בחדר הקריאה אפשר להציג את הנוסח הרוסי לצד כל פסקה. הסריקות והסרטים נשמרו בשפת המקור.')
  main.insertAdjacentHTML('beforeend',`<section class="section translations"><h2>${title}</h2><p>${msg}</p><small dir="ltr"><a target="_blank" rel="noreferrer noopener" href="https://github.com/Helsinki-NLP/OPUS-MT-train/tree/master/models/ru-en">Helsinki-NLP · OPUS-MT ru–en</a> · <a target="_blank" rel="noreferrer noopener" href="https://github.com/Helsinki-NLP/Tatoeba-Challenge/tree/master/models/rus-heb">OPUS-MT rus–heb</a> · <a target="_blank" rel="noreferrer noopener" href="https://huggingface.co/facebook/nllb-200-distilled-600M">Meta · NLLB-200</a></small></section>`)
 }
 if(['folders','file','register','album','films'].includes(route)){
  const h=$('h1',main)
  if(h)h.insertAdjacentHTML('afterend',`<div class="documentMark">${provenance(1,true)}</div>`)
 }
 if(language==='ru')return
 const anchor=route==='person'?$('.biography'):route==='story'?$('.storyintro .prose'):route==='read'?null:$('#foot')
 if(anchor){
  const link=document.createElement('aside')
  link.className='translated'
  const ru=loc('','Russian edition','המהדורה ברוסית')
  link.innerHTML=`<a href="#about">${languageNotice()}</a> <a href="index.html${html(location.hash)}" lang="ru" title="${ru}">Русский</a>`
  anchor.before(link)
  const originals=route==='person'?P[id]?.ruNotes:route==='story'&&R[id]?[R[id].originalSummary,R[id].ruEvidence]:null
  if(originals?.length){
   const panel=document.createElement('details')
   panel.className='ruCompare'
   panel.innerHTML='<summary>'+comparisonText()+'</summary><div class="russianText" lang="ru" dir="ltr">'+originals.filter(Boolean).map(s=>'<p>'+html(s)+'</p>').join('')+'</div>'
   link.after(panel)
  }
 }
 const original=['file','folders'].includes(route)&&files[+id]?.original
 if(original&&$('h1',main))$('h1',main).insertAdjacentHTML('afterend',`<p class="originalFile" lang="ru" dir="auto">${html(original)}</p>`)
}


function originalCitation(source){
 if(!source.originalTitle)return ''
 return '<details class="ruCompare citationCompare"><summary>'+loc('','Source note in Russian','הערת מקור ברוסית')+'</summary><div class="russianText" lang="ru" dir="ltr"><strong>'+html(source.originalTitle)+'</strong><p>'+html(source.originalEvidence)+'</p></div></details>'
}

function readingNote(n){
 const k=+n
 let body=''
 if(k===51)body=loc('В письмах семья рассказывает о голоде, потере близких и мыслях о самоубийстве. Если читаете с детьми, лучше сначала прочесть письма самим.','The letters describe hunger, bereavement and thoughts of suicide. If you’re reading with children, you may want to read the letters first.','במכתבים מתוארים רעב, אובדן בני משפחה ומחשבות אובדניות. לפני קריאה עם ילדים כדאי לקרוא את המכתבים תחילה לבד.')
 else if(k===59)body=loc('В книге есть воспоминания о насилии и упоминание о самоубийстве.','The book includes memories of violence and a reference to suicide.','הספר כולל זיכרונות ממעשי אלימות ואזכור של התאבדות.')
 else if([36,35,96,145,77,64].includes(k))body=loc('Встречаются рассказы о преследованиях и гибели близких.','Some passages describe persecution and the loss of loved ones.','בחלק מהקטעים מסופר על רדיפות ועל אובדן קרובים.')
 else if([68,97,54].includes(k))body=loc('Детские воспоминания о войне и утрате близких.','Childhood memories of war and the loss of loved ones.','זיכרונות ילדות מהמלחמה ומאובדן קרובים.')
 else if(k===49)body=loc('В книге есть воспоминания о погромах.','The book includes memories of pogroms.','בספר יש זיכרונות מפרעות.')
 else if(k===99)body=loc('В письме говорится о тюрьме и каторге.','The letter discusses prison and hard labour.','המכתב עוסק במאסר ובעבודת פרך.')
 else if(k===117)body=loc('В одном из рассказов упоминается казнь.','One of the stories briefly mentions an execution.','באחד הסיפורים יש אזכור קצר של הוצאה להורג.')
 if(!body)return ''
 return `<span class="readingNote" role="note"><strong>${loc('Перед чтением','Before reading','לפני הקריאה')}</strong> ${body}</span>`
}


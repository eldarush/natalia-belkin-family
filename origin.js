'use strict'
const language=document.documentElement.lang
const loc=(ru,en,he)=>language==='en'?en:language==='he'?he:ru
const palette={1:'#206344',2:'#235b99',4:'#a84a1b'}
const bitTitle=b=>b===1?loc('Семейный архив','Family archive','הארכיון המשפחתי'):b===2?loc('Исследование','Research','מחקר'):loc('Дополнение родных','Family contribution','תרומת המשפחה')
function sourceTitle(n){
 if(n===3)return loc('Оба источника','Both sources','שני המקורות')
 const parts=[1,2,4].filter(b=>n&b).map(bitTitle)
 return parts.length?parts.join(' · '):bitTitle(1)
}
function provenance(n,show=false){
 if(!n)return ''
 const title=sourceTitle(n)
 const dots=[1,2,4].filter(b=>n&b).map(b=>`<b class="o${b}"></b>`).join('')
 return `<i class="origin mark${n}${show?' written':''}" ${show?'':`role="img" aria-label="${title}" `}title="${title}"><i aria-hidden="true">${dots}</i>${show?title:''}</i>`
}
const kinSource=(a,b)=>graph[a].find(item=>item.k===b)?.e.origin
function kinMark(a,b){
 let n=kinSource(a,b)
 if(!n)for(const root of parentIds(a).filter(k=>parentIds(b).includes(k)))n|=kinSource(a,root)|kinSource(b,root)
 return n
}
function evidenceLine(k,i,t){
 const [tag,docs,stories,contribs=[],families=[]]=P[k].noteLinks[i]
 const contribSources=contribs.map(id=>{
  const c=typeof contributionById==='function'?contributionById(id):null
  const label=c?`${loc('Добавил(а): ','Added by ','הוסיף/ה: ')}${c.author}${c.date?' · '+c.date:''}`:id
  return ['#contribution/'+id,label,4]
 })
 const sources=[...docs.map(n=>[`#${B[n]?'read':'source'}/${n}`,T[n],1]),...stories.map(n=>['#story/'+n,R[n].title,R[n].origin]),...families.filter(ref=>register[ref]).map(ref=>[`#register/${ref}`,`MyHeritage · ${familySets[ref[0]]} · ${register[ref].original}`,1]),...contribSources]
 const byline=contribs.length&&typeof contributionByline==='function'?contributionByline(contribs):''
 const refs=sources.length?`<details class="noteRefs"><summary>${provenance(tag,true)}${byline} ${icon('right',14)}</summary><div>${sources.map(([path,label,origin])=>`<a href="${path}">${provenance(origin)}${html(label)}</a>`).join('')}</div></details>`:provenance(tag,true)+byline
 return `<div class="noteLine mark${tag}"><p>${html(t)}</p>${refs}</div>`
}
const pagePath=lang=>({en:'en.html',he:'he.html',ru:'index.html'}[lang])
function changeEdition(lang){
 const current=new URL(location.href)
 const hash=(typeof translationHash==='function'?translationHash():location.hash)
 current.pathname=current.pathname.replace(/[^/]*$/,pagePath(lang));current.hash=hash
 if(['library','albums','folders'].includes(hash.slice(1).split('?')[0])){
  const [path,q]=hash.split('?'),options=new URLSearchParams(q)
  for(const key of ['genre','cat','kind'])options.delete(key)
  current.hash=path+(options.size?'?'+options:'')
 }
 location.assign(current)
}
function originBar(){
 const title=loc('Язык','Language','שפה')
 const msg=loc('Зелёный круг отмечает сведения из семейных файлов и MyHeritage. Синий ромб означает дополнение из внешнего исследования. Терракотовый квадрат отмечает правки, документы и воспоминания, добавленные родственниками и читателями — рядом указано имя автора и приложенный источник. Сочетание знаков показывает, что на странице собраны материалы нескольких видов. Нажмите на подпись под абзацем, чтобы увидеть его источники.','A green circle marks material from the family files and MyHeritage. A blue diamond marks material added from outside research. A terracotta square marks corrections, documents and memories contributed by family members and readers, credited by name with saved sources. Combined symbols mean the entry draws on more than one kind of source. Select a label below a paragraph to see its sources.','עיגול ירוק מציין מידע מקובצי המשפחה ומ־MyHeritage. מעוין כחול מציין מידע נוסף ממחקר חיצוני. ריבוע בצבע טרקוטה מציין תיקונים, מסמכים וזיכרונות שנשלחו בידי בני משפחה וקוראים, בציון שם התורם והמקור שנשמר. שילוב סימנים מופיע כשנעשה שימוש ביותר מסוג מקור אחד. לחצו על התווית מתחת לפסקה כדי לראות את המקורות שלה.')
 $('#edition').innerHTML=`<details class="originKey"><summary>${provenance(1,true)}${provenance(2,true)}${provenance(4,true)}<span aria-hidden="true">?</span></summary><p>${msg}</p></details><div class="languages" role="group" aria-label="${title}" dir="ltr">${[['ru','Русский','РУС'],['en','English','EN'],['he','עברית','עב׳']].map(([lang,label,short])=>`<button type="button" lang="${lang}" title="${label}" aria-label="${label}" data-language="${lang}" aria-pressed="${language===lang}"><span>${label}</span><b>${short}</b></button>`).join('')}</div>`
 $('#edition').onclick=e=>{let lang=e.target.closest('[data-language]')?.dataset.language;if(lang&&lang!==language)changeEdition(lang)}
}
function originOptions(){
 return select('proofFilter',loc('Происхождение сведений','Filter by source','סינון לפי מקור'),[['',loc('Все источники','All sources','כל המקורות')],['1',sourceTitle(1)],['2',sourceTitle(2)],['4',sourceTitle(4)],['3',sourceTitle(3)],['new',loc('Только новые имена','Research additions only','שמות שנוספו במחקר')]],params.get('proof')||'')
}
function sourceTest(k,type){
 if(type==='new')return P[k].origins.name===2
 return !type||(P[k].origin&+type)===+type
}
function dualPaint(context,n,x1,y1,x2,y2){
 const cols=[1,2,4].filter(b=>n&b).map(b=>palette[b])
 if(cols.length<=1)return cols[0]||palette[1]
 const gradient=context.createLinearGradient(x1,y1,x2,y2)
 const step=1/cols.length
 cols.forEach((col,i)=>{gradient.addColorStop(i*step,col);gradient.addColorStop((i+1)*step,col)})
 return gradient
}
function hotNodeFill(n){
 if(n===4)return '#7c3210'
 if(n===2)return '#164167'
 return '#17412e'
}


const portraitLabel=()=>loc('Портреты в других собраниях','Portraits in other collections','דיוקנאות באוספים נוספים')
const photoRecords=R.flatMap(r=>r.sources).filter(s=>s.pictured)
function personPictures(k){
 const rows=(P[k].pictureRefs||[]).map(([i,j])=>R[i].sources[j])
 if(!rows.length)return ''
 return `<details class="personal elsewhere"${!P[k].photos.length&&rows.length<=2?' open':''}><summary>${portraitLabel()} <small>${rows.length}</small></summary><div class="sourcelist">${rows.map(sourceUrl).join('')}</div></details>`
}
function pictureShelf(q,group){
 if(group&&group!=='portraits')return ''
 const active=group==='portraits'
 const rows=photoRecords.filter(s=>matches(norm([s.title,s.evidence,...s.pictured.map(k=>cacheNames[k])].join(' ')),q))
 if(!rows.length)return ''
 const list=rows.map(s=>`<div class="picSource">${sourceUrl(s)}<div>${s.pictured.map(k=>`<a href="#person/${k}">${html(name(k))}</a>`).join('')}</div></div>`).join('')
 const short=`<a class="picIndex" href="#albums?group=portraits${q?'&amp;q='+encodeURIComponent(q):''}">${provenance(2)} ${portraitLabel()} <b>${rows.length}</b> ${icon('next',16)}</a>`
 return active?`<section class="shelf"><div class="sectionTitle"><h2>${portraitLabel()}</h2><b>${rows.length}</b></div><p>${loc('Каждая ссылка ведёт к снимку или публикации. Подпись поможет найти нужную страницу.','Each link opens a photograph or a publication. The caption helps you locate the right page.','כל קישור מוביל לתצלום או לפרסום. הכיתוב עוזר למצוא את העמוד המתאים.')}</p><div class="picSources">${list}</div></section>`:short
}
function treeFiles(){
 if(!window.LOCALTREES||location.protocol!=='file:')return ''
 const t=window.LOCALTREES[language]
 if(!t)return ''
 return `<div class="takeaway">${t.map(([kind,url])=>`<a href="${html(url)}" target="_blank" rel="noopener">${icon(kind==='Family'?'tree':'print',17)} ${html(kind==='Family'?loc('Родословная · GEDCOM 7','Family data · GEDCOM 7','נתוני המשפחה · GEDCOM 7'):kind==='Tree'?loc('Всё древо · PDF','Whole tree · PDF','כל העץ · PDF'):loc('Указатель на А4 · PDF','A4 family directory · PDF','מפתח משפחתי בגודל A4 · PDF'))}</a>`).join('')}</div>`
}


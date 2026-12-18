'use strict'
const films=[
 {slug:'armavir',title:'ארמוויר בגלויות ובתצלומים ישנים',duration:'2 דקות ו־51 שניות',desc:'מראות ארמוויר של היום מחליפים את תמונות הנוף, הגשרים והרחובות של העיר הישנה.',file:'VID-20200401-WA0003.mp4',cues:[
 [0,'מוזיקה מתנגנת על רקע תצלומי נוף ישנים בשחור־לבן.'],
 [14,'רחובות וכיכרות של ארמוויר בגלויות.'],
 [38,'מבנים היסטוריים וגשר העיר.'],
 [59,'אחרי הגלויות הישנות מופיעים תצלומים עכשוויים של העיר.'],
 [88,'אנדרטאות, ערוגות פרחים וחזיתות בתים.'],
 [114,'מבט מלמעלה על העיר וכנסייה בחזית.'],
 [138,'תושבים חוגגים. שבילים ופרחים בפארק.']
 ]},
 {slug:'memory',title:'לזיכרון אין תאריך תפוגה',duration:'1 דקות ו־22 שניות',desc:'סרט לזכר האזרחים שנספו בחבל קובאן בזמן הכיבוש. בכותרות מוזכרת האוטונומיה הלאומית־תרבותית היהודית של מחוז קרסנודאר.',file:'VID-20200409-WA0020.mp4',cues:[
 [0,'שיר מתנגן. שם המיזם מופיע על רקע שעון, גדר תיל ושקיעה.'],
 [10,'דיוקנאות ישנים. היוצרים מקדישים את הסרט לזכר האזרחים בחבל קובאן.'],
 [20,'אתר ההנצחה בקרסנאיה פוליאנה ליד ארמוויר.'],
 [30,'פרחים וזרים לרגלי האנדרטה.'],
 [41,'אנשים נאספים ליד האנדרטה ופרחים בידיהם.'],
 [51,'אש התמיד. היוצרים מבקשים לזכור את סיפורם של אתרי ההנצחה.'],
 [61,'כיכר העיר מלאה באנשים.'],
 [72,'חמניות עד האופק ושמיים מעל השדה.']
 ]}
]
function filmLinks(items=films){
 return items.length?`<div class="filmLinks">${items.map(f=>`<a href="#films/${f.slug}"><span aria-hidden="true">▷</span><div><strong>${html(f.title)}</strong><small>וידאו · ${f.duration}</small></div>${icon('right',18)}</a>`).join('')}</div>`:''
}
function filmPage(slug){
 const f=films.find(v=>v.slug===slug)||films[0]
 main.innerHTML=back('albums','חזרה לאלבומים')+pageTitle(f.title,f.desc)+`
 <div class="theatre">
  <div class="screen"><video aria-label="${html(f.title)}" controls playsinline preload="metadata" poster="v/${f.slug}.jpg"></video><p role="status" id="movieStatus">הסרט נטען…</p></div>
  <div class="reel"><h2>מה רואים בסרט</h2>
  <p>מוזיקה · ${f.duration}</p>
  ${f.cues.map(([t,label])=>`<button type="button" data-sec="${t}"><time>${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}</time><span>${html(label)}</span></button>`).join('')}
  <p class="filmCredit">מתוך תיקיית המיזם המשפחתי על ארמוויר. <br>${html(f.file)}</p>
  </div>
 </div>`+section('עוד על ארמוויר',filmLinks(films.filter(v=>v!==f))+`<div class="browse">${btn('album/armavir','תצלומי העיר','','secondary')}${btn('album/letters','מכתבים מארמוויר','','secondary')}${btn('story/19','שני רופאים תחת קורת גג אחת','','secondary')}</div>`)
 const el=$('video',main)
 const file='v/'+f.slug+'.mp4',status=$('#movieStatus')
 const stop=new AbortController()
 let objectUrl='',pending=null
 el.onloadedmetadata=()=>{
  status.hidden=true
  if(pending!==null){el.currentTime=pending;pending=null}
 }
 el.onerror=()=>{
  if(!el.isConnected||stop.signal.aborted)return
  if(objectUrl&&el.src===objectUrl){el.src=file;return}
  status.hidden=false
  status.innerHTML=`אפשר לפתוח את הקובץ בנגן הווידאו. <a href="${file}">הורדת הסרט</a>`
 }
 async function start(){
  if(location.protocol==='file:'){el.src=file;return}
  try{
   const res=await fetch(file,{headers:{Range:'bytes=0-0'},signal:stop.signal})
   if(res.status===206||!res.ok){await res.body?.cancel();if(el.isConnected)el.src=file;return}
   const videoData=await res.blob()
   if(stop.signal.aborted)return
   objectUrl=URL.createObjectURL(videoData.type==='video/mp4'?videoData:new Blob([videoData],{type:'video/mp4'}))
   el.src=objectUrl
  }catch(err){if(!stop.signal.aborted)el.src=file}
 }
 const movieReady=start()
 if(el.addTextTrack&&window.VTTCue){
  const track=el.addTextTrack('captions','תיאור הקטעים','he')
  track.mode='hidden'
  f.cues.forEach(([t,label],i)=>track.addCue(new VTTCue(t,f.cues[i+1]?.[0]??(f.slug==='memory'?82:170.55),label)))
 }
 const marks=$$('[data-sec]',main)
 for(const b of marks)b.onclick=async()=>{
  pending=+b.dataset.sec
  await movieReady
  if(stop.signal.aborted)return
  if(el.readyState>=1){el.currentTime=pending;pending=null}
  el.focus({preventScroll:true})
  if(innerWidth<760)el.scrollIntoView({block:'center'})
  el.play().catch(()=>el.focus())
 }
 el.ontimeupdate=()=>{for(let i=0;i<marks.length;i++)marks[i].setAttribute('aria-current',el.currentTime>=+marks[i].dataset.sec&&el.currentTime<+(marks[i+1]?.dataset.sec||Infinity)?'true':'false')}
 cleanup=()=>{stop.abort();el.pause();el.removeAttribute('src');el.load();if(objectUrl)URL.revokeObjectURL(objectUrl)}
 return f.title
}


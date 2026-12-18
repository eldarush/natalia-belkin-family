'use strict'
const films=[
 {slug:'armavir',title:'Армавир в старых открытках и фотографиях',duration:'2 мин 51 с',desc:'Панорамы, мосты и улицы старого города сменяются видами современного Армавира.',file:'VID-20200401-WA0003.mp4',cues:[
 [0,'Под музыку появляются старые чёрно-белые панорамы.'],
 [14,'Улицы и площади Армавира на открытках.'],
 [38,'Старинные здания и городской мост.'],
 [59,'На смену старым открыткам приходят современные фотографии города.'],
 [88,'Памятники, цветники и фасады домов.'],
 [114,'Вид на город сверху. Впереди видна церковь.'],
 [138,'Горожане на празднике. Аллеи и цветы в парке.']
 ]},
 {slug:'memory',title:'Память без срока давности',duration:'1 мин 22 с',desc:'Фильм о мирных жителях Кубани, погибших в годы оккупации. В титрах названа Краснодарская краевая еврейская национально-культурная автономия.',file:'VID-20200409-WA0020.mp4',cues:[
 [0,'Звучит песня. Название проекта на фоне часов, проволоки и заката.'],
 [10,'Старые портреты. Авторы посвящают фильм памяти мирных жителей Кубани.'],
 [20,'Мемориал в Красной Поляне под Армавиром.'],
 [30,'На памятнике — цветы и венки.'],
 [41,'Люди собрались у мемориала, в руках у них цветы.'],
 [51,'Вечный огонь. Авторы призывают помнить историю памятных мест.'],
 [61,'Городская площадь, полная людей.'],
 [72,'Подсолнухи до горизонта и небо над полем.']
 ]}
]
function filmLinks(items=films){
 return items.length?`<div class="filmLinks">${items.map(f=>`<a href="#films/${f.slug}"><span aria-hidden="true">▷</span><div><strong>${html(f.title)}</strong><small>Видео · ${f.duration}</small></div>${icon('right',18)}</a>`).join('')}</div>`:''
}
function filmPage(slug){
 const f=films.find(v=>v.slug===slug)||films[0]
 main.innerHTML=back('albums','К альбомам')+pageTitle(f.title,f.desc)+`
 <div class="theatre">
  <div class="screen"><video aria-label="${html(f.title)}" controls playsinline preload="metadata" poster="v/${f.slug}.jpg"></video><p role="status" id="movieStatus">Загружаем видео…</p></div>
  <div class="reel"><h2>Что в кадре</h2>
  <p>Музыкальная запись · ${f.duration}</p>
  ${f.cues.map(([t,label])=>`<button type="button" data-sec="${t}"><time>${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}</time><span>${html(label)}</span></button>`).join('')}
  <p class="filmCredit">Из семейной папки «Армавир», проект. <br>${html(f.file)}</p>
  </div>
 </div>`+section('Ещё об Армавире',filmLinks(films.filter(v=>v!==f))+`<div class="browse">${btn('album/armavir','Фотографии города','','secondary')}${btn('album/letters','Письма из Армавира','','secondary')}${btn('story/19','Два врача в одном доме','','secondary')}</div>`)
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
  status.innerHTML=`Откройте файл в проигрывателе. <a href="${file}">Скачать видео</a>`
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
  const track=el.addTextTrack('captions','Описание кадров','ru')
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


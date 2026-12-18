'use strict'
const films=[
 {slug:'armavir',title:'Armavir in old postcards and photographs',duration:'2 min 51 sec',desc:'Old panoramas, bridges and streets give way to views of Armavir today.',file:'VID-20200401-WA0003.mp4',cues:[
 [0,'Music plays over old black-and-white panoramas.'],
 [14,'Streets and squares of Armavir on postcards.'],
 [38,'Historic buildings and the city bridge.'],
 [59,'Recent photographs of the city follow the old postcards.'],
 [88,'Monuments, flower beds and house fronts.'],
 [114,'A view from above with a church in the foreground.'],
 [138,'People celebrating. Paths and flowers in the park.']
 ]},
 {slug:'memory',title:'Memory Has No Time Limit',duration:'1 min 22 sec',desc:'A film in memory of civilians who died in the Kuban region during the occupation. The credits name the Jewish National Cultural Autonomy of Krasnodar Krai.',file:'VID-20200409-WA0020.mp4',cues:[
 [0,'A song plays. The project title appears against a clock, wire and a sunset.'],
 [10,'Old portraits. The filmmakers dedicate the film to civilians of the Kuban region.'],
 [20,'Memorial at Krasnaya Polyana near Armavir.'],
 [30,'Flowers and wreaths at the monument.'],
 [41,'People gather at the memorial holding flowers.'],
 [51,'An eternal flame. The filmmakers ask viewers to remember the history of these places.'],
 [61,'A crowded city square.'],
 [72,'Sunflowers stretching to the horizon, sky above the field.']
 ]}
]
function filmLinks(items=films){
 return items.length?`<div class="filmLinks">${items.map(f=>`<a href="#films/${f.slug}"><span aria-hidden="true">▷</span><div><strong>${html(f.title)}</strong><small>Video · ${f.duration}</small></div>${icon('right',18)}</a>`).join('')}</div>`:''
}
function filmPage(slug){
 const f=films.find(v=>v.slug===slug)||films[0]
 main.innerHTML=back('albums','Back to albums')+pageTitle(f.title,f.desc)+`
 <div class="theatre">
  <div class="screen"><video aria-label="${html(f.title)}" controls playsinline preload="metadata" poster="v/${f.slug}.jpg"></video><p role="status" id="movieStatus">Loading video…</p></div>
  <div class="reel"><h2>On screen</h2>
  <p>Music · ${f.duration}</p>
  ${f.cues.map(([t,label])=>`<button type="button" data-sec="${t}"><time>${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}</time><span>${html(label)}</span></button>`).join('')}
  <p class="filmCredit">From the family’s Armavir project folder. <br>${html(f.file)}</p>
  </div>
 </div>`+section('More about Armavir',filmLinks(films.filter(v=>v!==f))+`<div class="browse">${btn('album/armavir','Photographs of the city','','secondary')}${btn('album/letters','Letters from Armavir','','secondary')}${btn('story/19','Two doctors under one roof','','secondary')}</div>`)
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
  status.innerHTML=`Open the file in your video player. <a href="${file}">Download video</a>`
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
  const track=el.addTextTrack('captions','Scene descriptions','en')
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


'use strict'
const {rows:files,records:register,versions:editions,docfiles,mediafiles}=window.CATALOGUE
const filenums=files.map((v,i)=>i).slice(1)
const childrenByFolder=new Map()
for(const i of filenums){
 const v=files[i]
 if(!childrenByFolder.has(v.par))childrenByFolder.set(v.par,[])
 childrenByFolder.get(v.par).push(i)
}
const familySets={M:'My family',D:'The Danzigs',Y:'The Yudin family'}
const fileHref=i=>`#${files[i].folder?'folders':'file'}/${i}`
const pathKeys=n=>{const a=[];for(let i=n;i;i=files[i].par)a.unshift(i);return a}
const keypath=n=>pathKeys(n).map(i=>files[i].title).join(' / ')
const suffix=n=>files[n].ext?.toUpperCase()||''
const byteSize=b=>b>=1048576?(b/1048576).toLocaleString('en',{maximumFractionDigits:1})+' MB':b>=1024?Math.round(b/1024)+' KB':b+' B'
const numFiles=n=>plural(n,'file','files','files')
const numFolders=n=>plural(n,'folder','folders','folders')
const versionCount=n=>plural(n,'version','versions','versions')
const foldersCrumbs=n=>`<nav class="crumbs" aria-label="Folder path">${[0,...pathKeys(n)].map(i=>`<a href="${fileHref(i)}">${html(i===0?'Folders':files[i].title)}</a>`).join(icon('right',14))}</nav>`
const relatedFolders=n=>docfiles[n]?.length?`<details class="personal linked"><summary>In the family folders <small>${numFiles(docfiles[n].length)}</small></summary>${fileGrid(docfiles[n],true)}</details>`:''
function fileKind(i){
 const f=files[i]
 if(f.folder)return 'folder'
 if(f.version)return 'version'
 if(f.tech)return 'tech'
 if(f.ext==='url')return 'url'
 if(f.ext==='mp4')return 'movie'
 if(['jpg','jpeg','gif','bmp','png'].includes(f.ext))return 'photo'
 return 'doc'
}
const fileFormats={folder:'Folders',version:'MyHeritage',doc:'Documents',movie:'Films',photo:'Photographs',url:'Bookmarks',tech:'System files'}
const fileArt=i=>{
 const r=files[i]
 if(r.h)return r.h
 if(r.gallery?.length)return r.gallery[0]
 if(!r.folder)return ''
 if(r.pic!==undefined)return r.pic
 r.pic=(childrenByFolder.get(i)||[]).map(x=>files[x].h).find(Boolean)||''
 return r.pic
}
const fileSymbol=(i,preview=true)=>{
 const r=files[i],h=preview?fileArt(i):null
 return h?img(h,'','fileIcon'):`<span class="fileIcon">${r.folder?'<svg viewBox="0 0 28 23" fill="none" stroke="currentColor" stroke-width="1.4" width="28" height="23" aria-hidden="true"><path d="M2 20V3a1 1 0 0 1 1-1h8l3 3h11v5M2 21l3-12h22l-3 12z" stroke-linejoin="round"/></svg>':r.version?icon('tree'):r.tech?icon('lock',18):html(suffix(i))}</span>`
}
const fileGrid=(nums,deep=false)=>`<div class="fileGrid">${nums.map(i=>{
 const f=files[i],tag=f.folder?numFiles(f.n):f.version?dateText(editions[i].date)+' · '+namesCount(editions[i].count):[suffix(i),f.h&&M[f.h].mini?'Thumbnail':f.go?.startsWith('read/')?'Read':byteSize(f.bytes)].join(' · ')
 return `<a class="fileRow" href="${fileHref(i)}">${fileSymbol(i)}<span>${deep&&f.par?`<small>${html(keypath(f.par))}</small>`:''}<strong dir="auto">${html(f.title)}</strong><small>${html(tag)}</small></span>${icon('right',17)}</a>`
}).join('')}</div>`
const fileJump=(i,t)=>`<a class="doc" href="${fileHref(i)}">${icon(files[i].version?'tree':'book',18)}<span>${html(t||files[i].title)}</span>${icon('right',16)}</a>`
function prevVersions(ref){
 const r=register[ref]
 if(!r)return ''
 return `<a class="refLink" href="#register/${ref}">${html(familySets[ref[0]])} · ${html(r.original)} ${icon('right',15)}</a>`
}
const namesByRef={}
for(const k of ids)for(const rr of P[k].refs)namesByRef[rr]=k
function versionFiles(n,ref){
 const info=editions[n],r=register[ref]
 const dates=info?`${dateText(info.date)} · ${namesCount(info.count)} · ${plural(info.family,'family','families','families')}`:''
 if(!info)return ''
 const all=ids.filter(k=>P[k].refs.some(v=>register[v].history.includes(n)))
 return `<article class="infoBlock"><h2>${familySets[info.branch]}</h2><p>${html(dates)}</p>${info.main?'<p>The main copy of this branch in the family archive.</p>':''}<p>These numbers refer to the original project. The full tree combines duplicate profiles.</p>${btn('tree/'+(all.includes('M76')?'M76':all[0]||'M76')+'/all','Full tree','tree','secondary')}</article>${all.length?`<details class="personal"><summary>Profiles in this version <small>${all.length}</small></summary>${profiles(all)}</details>`:''}`
}
function registerPage(code){
 const v=register[code]
 if(!v){sourcesPage();return}
 const k=namesByRef[code],members=uniq(E.filter(e=>e.sources.includes(code)).flatMap(e=>[e.a,e.b]))
 const header=k?name(k):familySets[code[0]]+' · '+v.original,history=v.history.slice().reverse()
 const version=editions[v.file]
 main.innerHTML=back(k?'person/'+k:'sources?tab=trees',k?'Back to biography':'Family projects')+pageTitle(header,'MyHeritage · '+familySets[code[0]]+' · '+v.original)+`<div class="recordSheet"><div><h3>Main record</h3><p>${html(dateText(version.date))} · ${html(v.original)}${v.rin?' · '+html(v.rin):''}</p>${fileJump(v.file)}</div><div><h3>Earliest surviving copy</h3><p>${html(dateText(v.earliest))} · ${html(v.firstId)}</p>${fileJump(v.history[0])}</div></div>`+section('People in this family record',members.length?profiles(members):'')+`<details class="personal" open><summary>Record history <small>${versionCount(history.length)}</small></summary><p class="filenote">Multiple copies show how the project changed. They represent one family source.</p>${fileGrid(history)}</details>`
}
const indexTerms={}
const folderScopes=i=>indexTerms[i]??=norm([keypath(i),...pathKeys(i).map(j=>files[j].original),files[i].subject,files[i].h?mediaText(files[i].h):'',...files[i].h?M[files[i].h].ids.map(k=>cacheNames[k]):[],files[i].doc?T[files[i].doc]:''].filter(Boolean).join(' '))
function directoryPage(n){
 if(!files[n]?.folder)n=0
 const original=files[n],immediate=childrenByFolder.get(n)||[]
 const trail=n?foldersCrumbs(original.par):''
 const lead=n?numFiles(original.n):numFiles(files[0].n)+' · '+numFolders(filenums.filter(i=>files[i].folder).length)
 const head=n?original.title:'Family folders'
 const actions=n?btn('folders','All folders','','secondary'):btn('read/125','To my children','book','secondary')
 main.innerHTML=trail+pageTitle(head,lead,actions)+localFolder(n)+`<div class="filters">${field('fq','Title, caption or person',params.get('q')||'')}${select('ftype','Material type',[['','All materials'],...Object.entries(fileFormats)],params.get('kind')||'')}</div><div id="folderResults"></div>`
 const q=$('#fq'),filter=$('#ftype'),dest=$('#folderResults')
 let limit=100
 function render(){
  const term=q.value.trim(),kind=filter.value,deep=!!term||!!kind
  const scope=deep?filenums.filter(i=>!n||pathKeys(i).slice(0,-1).includes(n)):immediate
  const items=scope.filter(i=>(!kind||fileKind(i)===kind)&&(!term||matches(folderScopes(i),term)))
  const clean=items.filter(i=>!files[i].tech||kind==='tech'||term),technical=items.filter(i=>!clean.includes(i))
  const order=clean.filter(i=>files[i].folder).concat(clean.filter(i=>!files[i].folder)),sel=order.slice(0,limit)
  const pictureSet=uniq(clean.map(i=>files[i].h))
  let intro=''
  if(!n&&!deep){
   const tops=immediate.filter(i=>files[i].folder)
   intro=`<div class="mainFolders">${tops.map((i,j)=>`<a href="${fileHref(i)}">${img([A.find(a=>a.slug==='mark').cover,F.letter,F.hero,A.find(a=>a.slug==='friends').rows[0]][j],files[i].title)}<div><h3>${html(files[i].title)}</h3><small>${numFiles(files[i].n)}</small></div></a>`).join('')}</div><h2 class="otherFiles">Documents and archives</h2>`
  }else if(!deep&&original.who){intro=profile(original.who)}
  const more=order.length>limit?`<button class="secondary" id="moreFiles">Show more</button>`:''
  let hint=!order.length&&!technical.length?empty(deep?'No matches. Try another title.':'This folder was empty in the original collection.'):''
  dest.innerHTML=intro+(deep?`<p aria-live="polite" class="filenote">${plural(clean.length,'match','matches','matches')}</p>`:'')+hint+(pictureSet.length>1?`<button class="secondary fileSlide" data-start="${pictureSet[0]}">${icon('next',18)} Browse photos · ${pictureSet.length}</button>`:'')+fileGrid(sel.filter(i=>n||deep||!files[i].folder),deep)+more+(technical.length?`<details class="personal"><summary>System files and copies <small>${technical.length}</small></summary>${fileGrid(technical,deep)}</details>`:'')
  const next=$('#moreFiles')
  if(next)next.onclick=()=>{limit+=100;render()}
  const slide=$('[data-start]',dest)
  if(slide)slide.onclick=()=>openSeries(pictureSet)
  replaceQuery({q:term,kind})
 }
 q.oninput=debounce(()=>{limit=100;render()},150)
 filter.onchange=()=>{limit=100;render()}
 render()
}
function openSeries(images){
 if(!images.length)return
 showPhoto(images[0],'files')
 currentSet=images;currentPhoto=0;photoSlide(0)
}
function filePage(i){
 const f=files[i]
 if(!f||f.folder){directoryPage(0);return}
 const lead=[suffix(i),byteSize(f.bytes),f.members?numFiles(f.members):'',f.subject].filter(Boolean).join(' · ')
 const title=f.go?.startsWith('read/')?'Read':f.go?.startsWith('films/')?'Watch film':f.go?.startsWith('folders/')?'Open folder':f.go?.startsWith('album/')?'Open album':'Open item'
 const local=location.protocol==='file:'&&window.LOCALFILES?.[i]
 const open=local?`<a class="secondary" href="${html(local)}" target="_blank" rel="noreferrer noopener">${icon('link',19)} ${['lnk','url'].includes(f.ext)?'Shortcut in folder':'Open original'}</a>`:''
 const actions=`<div class="actions filePrimary">${f.go?btn(f.go,title,f.go.startsWith('read/')?'book':'next'):''}${f.link?`<a class="secondary" href="${html(f.link)}" target="_blank" rel="noreferrer noopener">Open link ${icon('link',18)}</a>`:''}${open}</div>`
 const m=f.h?M[f.h]:null,others=f.copy?filenums.filter(j=>i!==j&&files[j].copy===f.copy):[]
 const albumList=m?A.filter(a=>m.albums.includes(a.slug)):[]
 const cards=m?.ids?.length?m.ids:f.who?[f.who]:[]
 const panel=m?`<figure class="photoFile">${viewPhoto(f.h,m.caption,'files','',true)}<figcaption>${html(mediaText(f.h))}</figcaption></figure>`:f.version?versionFiles(i):''
 const available=panel||f.go||f.link||f.gallery?.length||f.articles?.length||local
 const summary=f.tech?'A system file from the original folder.':f.ext==='url'?'A bookmark from the family collection. The original file holds the address.':'The original is in the family folder on the computer.'
 const related=f.related?section('On this subject',docList([f.related])):''
 const gallery=f.gallery||[]
 main.innerHTML=foldersCrumbs(f.par)+pageTitle(f.title,lead)+actions+panel+(available?'':`<p class="filenote">${summary}</p>`)+related+section('People',cards.length?profiles(cards):'')+section('Albums',albumGrid(albumList))+section('Illustrations',gallery.length?photoGrid(gallery,'file/'+i):'')+section('Family stories',stories(f.articles||[]))+section('Other copies',others.length?fileGrid(others,true):'')
}

'use strict'

// Each path uses recorded, sourced steps. Never add inferred edges to the archive.
function extendedKin(k){
 const rows=new Map()
 const start=[{k}]
 const walk=(path,types,visit)=>{
  for(const step of graph[path.at(-1).k]){
   if(!types.includes(step.t)||!step.e.sources.length||path.some(x=>x.k===step.k))continue
   visit([...path,step])
  }
 }
 const parents=['parent','adopt'],children=['child','adopted']
 const brothersAndSisters=(path,visit)=>{
  walk(path,['sibling'],visit)
  walk(path,parents,p=>walk(p,children,visit))
 }
 function record(group,path){
  const id=path.at(-1).k
  if(graph[k].some(x=>x.k===id&&[...parents,...children,'partner','sibling','step','stepchild'].includes(x.t)))return
  const key=group+'/'+id,seen=rows.get(key)
  if(!seen||path.length<seen.path.length)rows.set(key,{group,id,path})
 }
 const aunt=path=>{
  record(2,path)
  walk(path,children,c=>record(3,c))
  walk(path,['partner'],c=>{if(!c.at(-1).e.former&&!c.at(-1).e.divorce&&!c.at(-1).e.separated)record(6,c)})
 }
 walk(start,['grand'],p=>record(0,p))
 walk(start,['grandchild'],p=>record(4,p))
 walk(start,['uncle'],aunt)
 walk(start,['cousin'],p=>record(3,p))
 walk(start,['nibling'],p=>record(5,p))
 walk(start,parents,p=>{
  walk(p,parents,g=>{
   record(0,g)
   walk(g,parents,v=>record(1,v))
   brothersAndSisters(g,v=>record(7,v))
  })
  brothersAndSisters(p,aunt)
 })
 walk(start,children,p=>walk(p,children,g=>record(4,g)))
 brothersAndSisters(start,p=>walk(p,children,c=>record(5,c)))
 return [...rows.values()].sort((a,b)=>a.group-b.group||byYear(a.id,b.id))
}
function extendedFamily(k){
 const rows=extendedKin(k)
 if(!rows.length)return ''
 const titles=[
  loc('Бабушки и дедушки','Grandparents','סבים וסבתות'),
  loc('Прабабушки и прадедушки','Great-grandparents','סבים וסבתות רבא'),
  loc('Тёти и дяди','Aunts and uncles','דודות ודודים'),
  loc('Двоюродные братья и сёстры','First cousins','בני ובנות דודים'),
  loc('Внуки и внучки','Grandchildren','נכדים ונכדות'),
  loc('Племянники и племянницы','Nieces and nephews','אחייניות ואחיינים'),
  loc('Супруги тёть и дядей','Partners of aunts and uncles','בני ובנות זוג של דודים ודודות'),
  loc('Братья и сёстры бабушек и дедушек','Great-aunts and great-uncles','אחים ואחיות של סבים וסבתות')
 ]
 const personLink=id=>'<a href="#person/'+id+'">'+html(name(id))+'</a>'
 const row=({id,path})=>{
  const mask=path.slice(1).reduce((n,x)=>n|x.e.origin,0)
  const steps=path.slice(1).map(x=>'<li>'+provenance(x.e.origin)+' '+html(relationLabel(x.k,x.t,x.e))+' · '+personLink(x.k)+edgeSources(x.e)+'</li>').join('')
  const label=loc('Как связаны','Trace the connection','הקשר המשפחתי')
  return '<div class="kinLine"><div>'+provenance(mask)+personLink(id)+'</div><details><summary>'+label+'</summary><ol>'+steps+'</ol></details></div>'
 }
 const sections=titles.map((label,i)=>{
  const group=rows.filter(r=>r.group===i)
  return group.length?'<section><h3>'+label+'</h3>'+group.map(row).join('')+'</section>':''
 }).join('')
 return '<details class="personal extendedKin"><summary>'+loc('Родня в нескольких поколениях','Extended family','המשפחה המורחבת')+' <small>'+new Set(rows.map(r=>r.id)).size+'</small></summary>'+sections+'</details>'
}

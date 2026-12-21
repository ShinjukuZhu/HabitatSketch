
const $=id=>document.getElementById(id), canvas=$('map'), c=canvas.getContext('2d')
const toolNames=['画笔','路径','文字','选择','橡皮']
const terrainColor='#19212c',routeColor='#2563eb'
let floor=1
const onFloor=m=>(m.floor??1)===floor
const wide=m=>m.kind==='画笔'&&m.width===48
const isRoute=m=>m.kind==='路径'
const inkColor=m=>wide(m)?'#99cdc7':isRoute(m)?routeColor:line(m)?terrainColor:m.color||colors[m.kind]
const layer=m=>wide(m)?-1:isRoute(m)?1:line(m)?0:2
const visible=m=>onFloor(m)&&(!isRoute(m)||$('showRoute').checked)
const caption=m=>m.label||(wide(m)?'色块':isRoute(m)?'轨迹':m.kind==='画笔'?'地形':m.kind)
const colors={文字:'#19212c',画笔:'#19212c',选择:'#405164',墙:'#243951',门:'#009482',路径:'#3375d6',房间:'#7350ae',地标:'#096bcc',物体:'#c46315',自身:'#ce416b',橡皮:'#91424b'}
const tools={},line=m=>['画笔','墙','门','路径'].includes(m.kind)
let zoom=1,ox=0,oy=0,online=false,locked=true
const say=t=>$('feedback').textContent=t
let s,mode='画笔',drag,selected,busy=false,loading=false,queue=[],hover
const current=()=>s?.marks.find(m=>m.id===selected)
function draw(ms=s?.marks||[],all=false){
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,800,520)
 c.fillStyle='#fff';c.fillRect(0,0,800,520)
 c.scale(zoom,zoom);c.translate(-ox,-oy)
 // Older backends store only the original sheet. Its boundary limits ink, never the camera.
 if(s&&!s.worldLimit){
  c.fillStyle='#e8eef4';c.fillRect(ox,oy,800/zoom,520/zoom)
  c.fillStyle='#fff';c.fillRect(0,0,800,520)
 }
 c.lineCap='round';c.lineJoin='round'
 function ink(pts,w,col){
  if(pts.length===1){dot(...pts[0],w/2,col);return}
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(...pts[0])
  for(let i=1;i<pts.length;i++)c.lineTo(...pts[i])
  c.stroke()
 }
 function segment(x,y,u,v,w,col){
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
 }
 function dot(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
 const marks=ms.filter(m=>all?onFloor(m):visible(m)).sort((a,b)=>layer(a)-layer(b))
 // Reserve space for direction indicators and old point symbols.
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
 function include(l,t,r,b){
  left=Math.min(left,l);right=Math.max(right,r);top=Math.min(top,t);bottom=Math.max(bottom,b)
 }
 const obstacles=[]
 for(const m of marks){
  if(isRoute(m)){
   obstacles.push([m.x,m.y,11,11],[m.u,m.v,23,23])
   const points=m.points||[[m.x,m.y],[m.u,m.v]]
   for(let i=1;i<points.length;i+=Math.max(1,Math.ceil(points.length/12))){
    const [x,y]=points[i-1],[u,v]=points[i]
    obstacles.push([(x+u)/2,(y+v)/2,8,8])
   }
  }else if(!line(m))obstacles.push([m.x,m.y,11,11])
 }
 for(const m of marks){
  let {x,y,u,v,kind:k,label}=m,col=inkColor(m),sel=!all&&m.id&&m.id===(hover||selected)
  c.save()
  if(m.uncertain)c.globalAlpha=.72
  const box=m.points?bounds(m.points):{l:Math.min(x,u??x),r:Math.max(x,u??x),t:Math.min(y,v??y),b:Math.max(y,v??y)}
  include(box.l,box.t,box.r,box.b)
  if(line(m)){
   const pts=m.points||[[x,y],[u,v]],w=m.width||5
   if(sel)ink(pts,w+10/zoom,'#72c8ff')
   if(isRoute(m)){
    // White casing keeps the route readable over dark walls.
    ink(pts,w+4,'white')
    c.setLineDash([13,8]);ink(pts,w,col);c.setLineDash([])
    dot(x,y,w+3,col);dot(x,y,w/2+1,'white')
    if(pts.length>1){
     let j=pts.length-2
     while(j>0&&Math.hypot(u-pts[j][0],v-pts[j][1])<12)j--
     const t=Math.atan2(v-pts[j][1],u-pts[j][0])
     c.save();c.translate(u,v);c.rotate(t)
     const len=15+w
     c.beginPath();c.moveTo(0,0);c.lineTo(-len,-len*.50);c.lineTo(-len*.75,0);c.lineTo(-len,len*.50);c.closePath()
     c.strokeStyle='white';c.lineWidth=2;c.stroke();c.fillStyle=col;c.fill();c.restore()
    }
   }else ink(pts,w,col)
   if(m.points){[x,y]=pts[Math.floor(pts.length/2)];y-=22}
   else{x=(x+u)/2;y=(y+v)/2-22}
  }else if(k!=='文字'){if(sel)dot(x,y,19,'#baddff');dot(x,y,12,'white');dot(x,y,9,col);if(k==='地标'||k==='自身')dot(x,y,4,'white')}
  let text=(label||(!line(m)?k:''))+(m.uncertain?' ?':'')
  if(text){
   c.font='600 20px system-ui'
   let w=c.measureText(text).width+16,tx=line(m)?x-w/2:k==='文字'?x:x+15
   let ty=y
   if(k!=='文字'){
    const options=[[tx,ty],[x-w-15,y],[x-w/2,y+32],[x-w/2,y-32],[x+15,y-35],[x+15,y+35]]
    const room=options.find(([a,b])=>
      obstacles.every(([cx,cy,rx,ry])=>Math.abs(b-cy)>=16+ry||Math.abs(a+w/2-cx)>=w/2+rx))
    if(room)[tx,ty]=room
    obstacles.push([tx+w/2,ty,w/2,16])
   }
   include(tx,ty-16,tx+w,ty+16)
   c.fillStyle=sel?'#d8ebff':'#ffffffef';c.fillRect(tx,ty-16,w,32);c.fillStyle=col;c.fillText(text,tx+8,ty+7)
  }
  c.restore()
 }

 return marks.length?{left:left-44,top:top-44,right:right+44,bottom:bottom+44}:{left:0,top:0,right:800,bottom:520}
}
function choose(k,m){
 $('pan').setAttribute('aria-pressed',String(k==='平移'))
 hover=null;mode=k;selected=m?.id;drag=null
 for(let [name,b] of Object.entries(tools)){b.classList.toggle('on',k===name);b.setAttribute('aria-pressed',k===name)}
 Array.from($('items').children).forEach((b,i)=>b.classList.toggle('active',!!m&&s.marks[i]?.id===m.id))
 $('label').value=m?.label||'';$('maybe').checked=!!m?.uncertain
 $('label').hidden=k!=='文字'&&!m
 $('label').placeholder=m?'备注（可选）':'输入文字，再点白纸'
 $('rubSize').hidden=k!=='橡皮'
 $('size').hidden=!line({kind:k})
 if(k==='路径')revealRoutes()
 $('maybe').parentElement.hidden=k==='平移'||k==='橡皮'||(k==='选择'&&!m)
 $('apply').hidden=$('del').hidden=!m
 $('help').textContent={
  画笔:'左键画地形，右键画轨迹。任意倍率点「平移」拖一次，或双指滑动、Option + 拖动。',
  平移:'平移中 · 左键拖动一次后回到地形，右键不落笔。Esc 取消，「全图」找回笔迹。',
  路径:'下一笔为蓝色轨迹，松开后自动回到地形。圆点是起点，箭头是前进方向。',
  选择:'点选后可修改或删除，拖动完成后回到地形。',橡皮:'拖动局部擦除，点击文字删除。整笔删除请用「选择」。',
  文字:'放置一次后自动回到地形。'
 }[k]
 updateCursor();draw()
}
const legends=[
 '<svg viewBox="0 0 28 16" aria-hidden="true"><path d="M2 12 L9 5 L16 10 L25 3" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/></svg>地形 <span class="gesture">左键</span>',
 '<svg viewBox="0 0 28 16" aria-hidden="true"><path d="M1 8H21" stroke="currentColor" stroke-width="2.8" stroke-dasharray="5 3"/><path d="M28 8L17 2L19 8L17 14Z" fill="currentColor"/></svg>轨迹 <span class="gesture">右键</span>',
 '文字','选择','橡皮']
for(let [i,k] of toolNames.entries()){
 const b=document.createElement('button');tools[k]=b
 b.innerHTML=legends[i]
 if(i<2)b.classList.add('pen')
 if(i===1)b.classList.add('route')
 b.onclick=()=>{choose(k);if(k==='文字')$('label').focus()}
 b.title=['1 · 左键画地形，右键画轨迹','2 · 用左键画一笔轨迹，随后恢复地形','3 · 添加文字','4 · 选择与移动','5 · 局部擦除'][i]
 $('tools').append(b)
}
$('showRoute').onchange=()=>{
 if(!$('showRoute').checked&&(mode==='路径'||current()?.kind==='路径'))choose('画笔')
 for(let [i,b] of Array.from($('items').children).entries())b.hidden=!visible(s.marks[i])
 draw()
}
function revealRoutes(){
 $('showRoute').checked=true
 for(const [i,b] of Array.from($('items').children).entries())b.hidden=!onFloor(s.marks[i])
}
// Positions describe the sketch only. Panning and zooming leave them unchanged.
function renderItems(){
 const list=$('items'),scroll=list.scrollTop
 hover=null
 list.replaceChildren()
 if(!s.marks.length)return
 const centers=s.marks.map(m=>{
  const box=bounds(m.points||[[m.x,m.y],[m.u??m.x,m.v??m.y]])
  return [(box.l+box.r)/2,(box.t+box.b)/2]
 })
 const {l,r,t,b}=bounds(centers.filter((_,i)=>onFloor(s.marks[i])))
 const zones=[['左上','上方','右上'],['左侧','中间','右侧'],['左下','下方','右下']]
 const third=(n,min,max)=>max===min?1:Math.min(2,Math.floor(3*(n-min)/(max-min)))
 for(const [i,m] of s.marks.entries()){
  const [x,y]=centers[i],zone=onFloor(m)?zones[third(y,t,b)][third(x,l,r)]:""
  const btn=document.createElement('button')
  btn.hidden=!visible(m);btn.disabled=locked;btn.style.color=inkColor(m)
  btn.textContent=(i+1)+' '+caption(m)+(m.uncertain?' ?':'')+' · '+zone
  btn.title='相对整张草图的位置，点击定位'
  btn.classList.toggle('active',selected===m.id)
  btn.onpointerenter=()=>{if(!drag){hover=m.id;draw()}}
  btn.onpointerleave=()=>{if(hover===m.id){hover=null;if(!drag)draw()}}
  btn.onclick=()=>{
   choose('选择',m)
   if(x<ox+24/zoom||x>ox+776/zoom||y<oy+24/zoom||y>oy+496/zoom)view(zoom,x,y)
  }
  list.append(btn)
 }
 list.scrollTop=scroll
}
const views=new Map()
let renameId=null
const pageName=()=>s.pages?.find(p=>p.id===floor)?.name||String(floor)
function endName(){
 $('pageForm').hidden=true;$('pageError').textContent='';renameId=null
}
function startName(rename){
 if(busy||locked||drag)return
 renameId=rename?floor:null
 $('pageName').value=rename?pageName():''
 $('pageOK').textContent=rename?'保存':'创建'
 $('pageError').textContent=''
 $('pageForm').hidden=false;$('pageName').focus();$('pageName').select()
}
$('addPage').onclick=()=>startName(false)
$('renamePage').onclick=()=>startName(true)
$('pageCancel').onclick=endName
$('pageForm').onsubmit=e=>{
 e.preventDefault()
 const name=$('pageName').value.trim()
 if(!name||s.pages.some(p=>p.id!==renameId&&p.name===name)){
  $('pageError').textContent=name?'已有同名图页':'请输入名称';return
 }
 if(renameId&&name===pageName())return endName()
 send(renameId?'page_rename':'page_add',renameId?{id:renameId,name}:{name})
}
function changeFloor(n){
 if(drag||busy)return
 endName();render(s,n)
}
function renderPages(){
 const pages=s.pages||(s.floors?[{id:1,name:'1F'},{id:2,name:'2F'}]:[])
 $('pages').hidden=!pages.length
 $('wide').hidden=!pages.length
 $('addPage').hidden=$('renamePage').hidden=!s.pages
 for(const id of ['addPage','renamePage','pageOK'])$(id).disabled=locked
 const tabs=$('tabs')
 const scroll=tabs.scrollLeft
 tabs.replaceChildren()
 for(const p of pages){
  const b=document.createElement('button')
  b.textContent=p.name;b.setAttribute('aria-pressed',String(p.id===floor))
  b.onclick=()=>changeFloor(p.id);tabs.append(b)
 }
 tabs.scrollLeft=scroll
 const active=tabs.children[pages.findIndex(p=>p.id===floor)]
 if(active&&active.getBoundingClientRect){
  const r=active.getBoundingClientRect(),v=tabs.getBoundingClientRect()
  if(r.right>v.right)tabs.scrollLeft+=r.right-v.right
  else if(r.left<v.left)tabs.scrollLeft-=v.left-r.left
 }
}
function render(next,target=floor){
 const first=!s
 if(s?.id!==next.id)selected=null
 if(s?.frame!==next.frame)$('eye').src='data:image/png;base64,'+next.rgb
 if(s&&next.rev!==s.rev&&['undo','redo'].includes(next.last)){
  const before=new Map(s.marks.map(m=>[m.id,m]))
  const changed=next.marks.find(m=>JSON.stringify(m)!==JSON.stringify(before.get(m.id)))||
    s.marks.find(m=>!next.marks.some(n=>n.id===m.id))
  if(changed)target=changed.floor??1
  const restored=next.pages?.find(p=>!s.pages?.some(q=>p.id===q.id&&p.name===q.name))
  if(restored)target=restored.id
 }
 if(next.pages&&!next.pages.some(p=>p.id===target))target=next.pages[0].id
 const switched=target!==floor
 if(switched){
  views.set(floor,[zoom,ox+400/zoom,oy+260/zoom])
  floor=target;selected=null;endName()
 }
 s=next
 let [scene,name]=s.task.split('　')
 $('scene').textContent=name?scene:'Studio';$('title').textContent=name||scene
 document.title=$('scene').textContent+' · Habitat Sketch'
 $('hint').textContent=s.hint
 $('count').textContent='导航 '+s.steps+' / '+s.limit+' 步';$('progress').value=s.steps
 $('msg').textContent=s.status==='进行中'&&s.blocked?'前方受阻':s.status
 $('msg').className=s.blocked&&s.status==='进行中'||!['进行中','成功'].includes(s.status)?'warn':''
 online=true;document.body.classList.remove('lost')
 const active=s.status==='进行中'
 const legacy=s.drawings==null
 $('drawCount').textContent=legacy?'旧服务 · 需重启':'绘图 '+s.drawings+' 次'
 locked=!s.freehand||s.paused
 renderPages()
 document.body.classList.toggle('locked',locked)
 if(s.paused)$('msg').textContent='已暂停'
 $('reset').disabled=false
 $('pause').disabled=!active
 $('pause').textContent=s.paused?'继续':'暂停'
 for(let b of $('pad').children)b.disabled=!active||locked
 for(let b of document.querySelectorAll('#edit > button,#tools button'))b.disabled=locked
 $('foot').textContent='Episode  /  '+s.id
 $('saved').textContent='已保存 · '+s.marks.filter(onFloor).length
 $('undo').disabled=locked||!s.undo;$('redo').disabled=locked||!s.redo;$('clear').disabled=locked||!s.marks.some(onFloor)
 $('trail').replaceChildren();$('action').textContent=s.events.filter(a=>a!=="start"&&a!=="reset").length?'最近 '+s.events.filter(a=>a!=="start"&&a!=="reset").length+' 次':'等待出发'
 for(let a of s.events.filter(a=>a!=="start"&&a!=="reset")){let b=document.createElement('span');b.textContent=({turn_left:'↶',turn_right:'↷',move_forward:'↑',stop:'■',add:'＋',edit:'✎',erase:'◌',delete:'×',page_add:'＋',page_rename:'✎',clear:'清',undo:'↶',redo:'↷'})[a];$('trail').append(b)}
 const names={move_forward:'前进',turn_right:'右转',turn_left:'左转',stop:'停止',edit:'已更新标记',add:'已保存标记',erase:'已局部擦除',delete:'已删除标记',undo:'已撤销',redo:'已重做',clear:'已清空本页',page_add:'已新建图页',page_rename:'已更新图页名称'}
 say(!active?s.status+' · 可继续绘图':s.paused?'已暂停 · 点击继续恢复操作':(names[s.last]||'观察周围，随时记录空间线索'))
 if(!s.freehand)say('请重启住宅服务以启用手绘')
 renderItems()
 if(switched){
  choose(mode==='平移'&&['undo','redo'].includes(s.last)?'平移':'画笔')
  if(views.has(floor))view(...views.get(floor))
  else fitAll()
 }else if(selected&&!current())choose('画笔')
 else if(first)fitAll()
 else if(!drag)draw()
}
async function fetchLocal(url,options={}){
 const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),9000)
 try{return await fetch(url,{...options,signal:controller.signal})}finally{clearTimeout(timer)}
}
function lost(){
 online=false;queue=[];drag=null
 document.body.classList.add('lost')
 $('msg').textContent='连接中断'
 say('正在重连 · 如服务已关闭，请双击住宅启动文件')
 for(const b of document.querySelectorAll('button:not(#png):not(#export)'))b.disabled=true
}
async function sync(){
 if(loading||busy||drag)return
 loading=true
 const old=s?.rev
 try{
  if(online&&s&&(await (await fetchLocal('/rev')).json())===old)return
  const next=await (await fetchLocal('/state')).json()
  if(!busy&&!drag&&old===s?.rev){
   if(!online)for(const b of document.querySelectorAll('.zoom button'))b.disabled=false
   render(next)
   if(selected)choose('选择',current())
  }
 }catch{if(!busy&&old===s?.rev)lost()}finally{loading=false}
}
// Running v4 servers accept only single-mark edits. Group their undo history locally.
const undoGroups=[],redoGroups=[]
let historyRev
async function submit(a,extra){
 let steps=[{a,...extra}]
 if(historyRev!==s.rev){undoGroups.length=0;redoGroups.length=0}
 if(a==='erase'&&!s.localErase){
  steps=[]
  for(const [id,parts] of Object.entries(extra.cuts)){
   const old=s.marks.find(m=>m.id===id)
   if(!parts.length)steps.push({a:'delete',id})
   else parts.forEach((points,i)=>{
    const mark={...old,points,width:old.width||5,label:i?'':old.label}
    steps.push(i?{a:'add',mark}:{a:'edit',id,mark})
   })
  }
  steps.sort((x,y)=>Number(x.a==='add')-Number(y.a==='add'))
 }
 const from=a==='undo'?undoGroups:redoGroups,to=a==='undo'?redoGroups:undoGroups
 const history=a==='undo'||a==='redo'
 if(history&&from.length)steps=Array.from({length:from[from.length-1]},()=>({a}))
 if(s.drawings==null&&(steps.length>100||
    s.marks.length+steps.reduce((n,d)=>n+(d.a==='add'?1:d.a==='delete'?-1:0),0)>400)){
  draw();$('saved').textContent='已保存 · '+s.marks.length
  say('剩余额度不足，请缩小擦除范围');return
 }
 let state=s
 for(const step of steps){
  const r=await fetchLocal('/step',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...step,rev:state.rev})})
  if(!r.ok){historyRev=null;return r}
  state=await r.json()
 }
 if(history){from.pop();to.push(steps.length)}
 else if(['add','edit','delete','erase','clear','page_add','page_rename'].includes(a)){
  undoGroups.push(steps.length);redoGroups.length=0
  while(undoGroups.reduce((x,y)=>x+y,0)>100)undoGroups.shift()
 }
 historyRev=state.rev
 return {ok:true,json:()=>state}
}
async function send(a,extra={}){
 if(!s||!online||locked&&!['reset','pause'].includes(a))return
 if(a==='pause'){drag=null;queue=[]}
 if(drag)return
 if(busy){
  if(a==='pause'||a==='stop')queue=[a]
  else if(['turn_left','turn_right','move_forward'].includes(a)&&queue.length<3&&!queue.includes('pause')&&!queue.includes('stop'))queue.push(a)
  else say('正在处理上一操作，请稍后再试')
  return
 }
 busy=true
 if(['add','edit','delete','erase'].includes(a))$('saved').textContent='保存中…'
 try{
  const r=await submit(a,extra)
  if(!r)return
  if(!r.ok){
    queue=[];render(await (await fetchLocal('/state')).json())
    say(r.status===409?'其他窗口已操作，已刷新，请重新确认':'操作被拒绝，已恢复保存状态')
    if(selected)choose('选择',current())
    return
  }
  const next=await r.json()
  if(a==='page_add'||a==='page_rename')endName()
  render(next,a==='page_add'?next.pages[next.pages.length-1].id:floor)
  if(a==='erase')say('已局部擦除')
  if(a==='reset')choose('画笔')
  else if(['undo','redo'].includes(a)&&mode!=='平移')choose(mode)
  if((a==='edit'||a==='delete')&&mode==='选择'&&selected===extra.id)choose('画笔')
  if(a==='add'&&mode==='文字'&&extra.mark.kind==='文字')choose('画笔')
  if(s.status!=='进行中'||s.paused)queue=[]
 }catch{lost()}
 finally{busy=false;if(queue.length)send(queue.shift())}
}
$('pause').onclick=()=>send('pause')
for(let [id,a] of Object.entries({left:'turn_left',right:'turn_right',go:'move_forward',stop:'stop',reset:'reset',undo:'undo',redo:'redo'}))$(id).onclick=()=>send(a)
$('clear').onclick=()=>{if(confirm('清空「'+pageName()+'」？可以撤销。'))send('clear',{floor})}
const fields=()=>({label:$('label').value.trim(),uncertain:$('maybe').checked})
$('apply').onclick=()=>current()&&send('edit',{id:selected,mark:fields()})
$('del').onclick=()=>current()&&send('delete',{id:selected})
$('export').onclick=()=>{
 if(!s)return
 const a=document.createElement('a')
 a.download=s.id+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify({scene:s.scene,episode:s.id,pages:s.pages,activePage:floor,viewport:{x:ox,y:oy,width:800/zoom,height:520/zoom},bounds:draw(s.marks,true),marks:s.marks},null,2)],{type:'application/json'}))
 draw();a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('png').onclick=()=>{
 if(!s)return
 const prev=[zoom,ox,oy,$('fit').textContent]
 try{
  fitAll(true)
  const link=document.createElement('a')
  link.download=s.id+'-'+pageName()+'.png';link.href=canvas.toDataURL();link.click()
 }finally{
  ;[zoom,ox,oy,$('fit').textContent]=prev;draw()
 }
}
function view(z,x=ox+400/zoom,y=oy+260/zoom,all=false){
 zoom=Math.max(.00001,Math.min(6,z))
 const cap=s?.worldLimit||10000000
 ox=Math.max(-cap,Math.min(cap-800/zoom,x-400/zoom))
 oy=Math.max(-cap,Math.min(cap-520/zoom,y-260/zoom))
 $('fit').textContent='全图 · '+(zoom<.01?'<1':Math.round(zoom*100))+'%'
 draw(s?.marks,all)
}
function fitAll(all=false){
 const {left,top,right,bottom}=draw(s.marks,true)
 const z=Math.min(1,800/(right-left),520/(bottom-top))
 if(left>=0&&top>=0&&right<=800&&bottom<=520)view(1,400,260,all)
 else view(z,(left+right)/2,(top+bottom)/2,all)
}
$('plus').onclick=()=>view(zoom*1.25)
$('minus').onclick=()=>view(zoom/1.25)
$('fit').onclick=()=>{fitAll();if(mode==='平移')choose('画笔')}
$('pan').onclick=()=>choose(mode==='平移'?'画笔':'平移')
canvas.onwheel=e=>{
 if(!s||drag)return
 e.preventDefault()
 const unit=e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1
 if(e.ctrlKey||e.metaKey){
  const [x,y]=xy(e),z=Math.min(6,Math.max(.00001,zoom*Math.exp(-e.deltaY*unit*.01)))
  view(z,x+(400-(x-ox)*zoom)/z,y+(260-(y-oy)*zoom)/z)
 }else if(e.deltaX||e.deltaY){
  view(zoom,ox+(400+e.deltaX*unit*800/canvas.clientWidth)/zoom,oy+(260+e.deltaY*unit*520/canvas.clientHeight)/zoom)
  if(mode==='平移')choose('画笔')
 }
}
canvas.oncontextmenu=e=>e.preventDefault()
const clamp=(v,max)=>Math.max(0,Math.min(max,v))
function xy(e){
 const r=canvas.getBoundingClientRect()
 return [Math.round(ox+(e.clientX-r.left-canvas.clientLeft)*800/canvas.clientWidth/zoom),
         Math.round(oy+(e.clientY-r.top-canvas.clientTop)*520/canvas.clientHeight/zoom)]
}
function hit(x,y){
 let best=Infinity,item
 for(const m of [...s.marks].sort((a,b)=>layer(b)-layer(a))){
  if(!visible(m))continue
  if(m.kind==='文字'){
   c.font='600 20px system-ui'
   const w=c.measureText(m.label+(m.uncertain?' ?':'')).width+16
   const left=m.x,top=m.y-16
   if(x>=left&&x<=left+w&&y>=top&&y<=top+32)return m
  }
  const pts=m.points||[[m.x,m.y],[m.u??m.x,m.v??m.y]]
  for(let i=0;i<pts.length;i++){
   const [a,b]=pts[i],[u,v]=pts[i+1]||pts[i],dx=u-a,dy=v-b
   const t=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1),1)
   const d=Math.hypot(x-a-t*dx,y-b-t*dy)
   if((!wide(m)||!item||wide(item))&&d<=best&&d<=9/zoom+(line(m)?(m.width||5)/2:10)){best=d;item=m}
  }
 }
 return item
}
function updateCursor(){
 if(mode==='平移'){canvas.style.cursor='grab';return}
 if(mode!=='橡皮'){canvas.style.cursor=mode==='选择'?'default':'crosshair';return}
 const r=Number($('rub').value)||10,d=2*r+4
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+d+'" height="'+d+'"><circle cx="'+d/2+'" cy="'+d/2+'" r="'+r+'" stroke="#34465b" fill="#ffffff" fill-opacity=".4"/></svg>'
 canvas.style.cursor='url("data:image/svg+xml,'+encodeURIComponent(svg)+'") '+d/2+' '+d/2+', crosshair'
}
$('rub').onchange=updateCursor
// Clip each segment against the eraser disk, including long two-point legacy lines.
function cutDisk(pts,x,y,r){
 const inside=([a,b])=>(a-x)**2+(b-y)**2<r*r
 if(pts.length===1)return inside(pts[0])?[]:[pts]
 const result=[]
 let part=[],changed=false
 const finish=()=>{if(part.length)result.push(part);part=[]}
 const append=p=>{const last=part[part.length-1];if(!last||last[0]!==p[0]||last[1]!==p[1])part.push(p)}
 if(!inside(pts[0]))append(pts[0])
 for(let i=1;i<pts.length;i++){
  const [a,b]=pts[i-1],[u,v]=pts[i],dx=u-a,dy=v-b,len=dx*dx+dy*dy
  if(!len)continue
  const t=((x-a)*dx+(y-b)*dy)/len
  const h=r*r-(a+t*dx-x)**2-(b+t*dy-y)**2
  const delta=h>0?Math.sqrt(h/len):0
  if(h<=0||t+delta<=0||t-delta>=1){append(pts[i]);continue}
  changed=true
  const at=f=>[Math.round(a+dx*f),Math.round(b+dy*f)]
  if(t-delta>0)append(at(t-delta))
  finish()
  if(t+delta<1){append(at(t+delta));append(pts[i])}
 }
 finish()
 return changed?result:[pts]
}
const rubBounds=new WeakMap()
function bounds(pts){
 if(!rubBounds.has(pts)){
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity
  for(const [x,y] of pts){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
  rubBounds.set(pts,{l,r,t,b})
 }
 return rubBounds.get(pts)
}
function rubTo(e){
 const d=drag
 for(const sample of [...(e.getCoalescedEvents?.()||[]),e]){
  const [x,y]=xy(sample),dx=x-d.x,dy=y-d.y
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/Math.max(1,d.radius*.4)))
  for(const m of s.marks){
   if(!line(m)||!visible(m))continue
   const radius=d.radius+(m.width||5)/2
   const original=m.points||[[m.x,m.y],[m.u,m.v]]
   const box=bounds(original)
   if(box.l>Math.max(x,d.x)+radius||box.r<Math.min(x,d.x)-radius||
      box.t>Math.max(y,d.y)+radius||box.b<Math.min(y,d.y)-radius)continue
   let parts=d.cuts[m.id]||[original]
   for(let i=1;i<=steps&&parts.length;i++){
    const next=parts.flatMap(p=>cutDisk(p,d.x+dx*i/steps,d.y+dy*i/steps,radius))
    if(next.length!==parts.length||next.some((p,j)=>p!==parts[j]))d.cuts[m.id]=next
    parts=next
   }
  }
  d.x=x;d.y=y
 }
 const ms=s.marks.flatMap(m=>d.cuts[m.id]?.map((points,i)=>({
  ...m,points,x:points[0][0],y:points[0][1],u:points[points.length-1][0],v:points[points.length-1][1],label:i?'':m.label
 }))??[m])
 draw(ms)
}
canvas.onpointerdown=e=>{
 if(!s||!online||drag)return
 if(mode==='平移'&&e.button!==0&&e.button!==1){e.preventDefault();return}
 if(e.button===1||(e.button===0&&(e.altKey||mode==='平移'))){
  e.preventDefault()
  canvas.style.cursor='grabbing'
  drag={pan:true,once:mode==='平移',ox,oy,x:e.clientX,y:e.clientY,p:e.pointerId};canvas.setPointerCapture(e.pointerId);return
 }
 if(locked||![0,2].includes(e.button))return
 e.preventDefault()
 if(document.activeElement===$('label'))$('label').blur()
 const right=e.button===2
 const kind=right?'路径':mode
 if(busy){say('请等待上一步完成后再绘制');return}
 const [x,y]=xy(e)
 if(!s.worldLimit&&(x<0||x>800||y<0||y>520)){
  say('旧服务仅支持在白纸内绘图，点「全图」返回');return
 }
 if(kind==='文字'&&!$('label').value.trim()){say('请先输入文字，再点击放置');$('label').focus();return}
 if(kind==='橡皮'){
  const m=hit(x,y)
  drag={rub:true,x,y,p:e.pointerId,cuts:{},radius:(Number($('rub').value)||10)*800/canvas.clientWidth/zoom,
        text:m&&!line(m)?m:null,origin:[x,y]}
  canvas.setPointerCapture(e.pointerId)
  if(!drag.text)rubTo(e)
  return
 }
 let m
 if(kind==='选择'){m=hit(x,y);choose(m?mode:'画笔',m);if(!m)return}
 if(kind==='路径')revealRoutes()
 drag={kind,oneShot:mode==='路径',x,y,m,p:e.pointerId,points:[[x,y]],width:kind==='路径'&&$('width').value==='48'?4:Number($('width').value)}
 canvas.setPointerCapture(e.pointerId)
 if(!m&&line({kind}))draw([...s.marks,preview(e)])
}
function inkPoint(e){
 const [x,y]=xy(e)
 return s.worldLimit?[x,y]:[clamp(x,800),clamp(y,520)]
}
function preview(e){
 const [u,v]=inkPoint(e),{kind,x,y,m,width}=drag
 if(m){
  const pts=m.points||[[m.x,m.y],[m.u??m.x,m.v??m.y]]
  let dx=u-x,dy=v-y
  if(!s.worldLimit){
   const box=bounds(pts)
   dx=Math.max(-box.l,Math.min(800-box.r,dx))
   dy=Math.max(-box.t,Math.min(520-box.b,dy))
  }
  return {...m,x:m.x+dx,y:m.y+dy,...(line(m)?{u:m.u+dx,v:m.v+dy}:{}),
          ...(m.points?{points:pts.map(([a,b])=>[a+dx,b+dy])}:{})}
 }
 if(!line({kind}))return {floor,kind,...fields(),color:terrainColor,x:u,y:v}
 let points=drag.points
 for(const sample of [...(e.getCoalescedEvents?.()||[]),e]){
  const p=sample===e?[u,v]:inkPoint(sample),last=points[points.length-1]
  if(p[0]===last[0]&&p[1]===last[1])continue
  if(points.length>=4096){points=points.filter((_,i)=>i%2===0);drag.points=points}
  points.push(p)
 }
 return {floor,kind,label:'',uncertain:mode===kind&&$('maybe').checked,x,y,u,v,points,width,color:kind==='路径'?routeColor:terrainColor}
}
let pendingDraw=0
canvas.onpointermove=e=>{
 if(!drag||drag.p!==e.pointerId)return
 if(drag.rub){
  if(!drag.text)rubTo(e)
  return
 }
 if(drag.pan){
  view(zoom,drag.ox+(400-(e.clientX-drag.x)*800/canvas.clientWidth)/zoom,drag.oy+(260-(e.clientY-drag.y)*520/canvas.clientHeight)/zoom);return
 }
 drag.preview=preview(e)
 if(!pendingDraw)pendingDraw=requestAnimationFrame(()=>{
  pendingDraw=0
  const m=drag?.preview
  if(m)draw(m.id?s.marks.map(n=>n.id===m.id?m:n):[...s.marks,m])
 })
}
canvas.onpointerup=e=>{
 if(!drag||drag.p!==e.pointerId)return
 if(drag.rub){
  const {text,cuts,origin}=drag
  if(!text)rubTo(e)
  drag=null
  if(text){
   const [x,y]=xy(e)
   if(Math.hypot(x-origin[0],y-origin[1])<6/zoom)send('delete',{id:text.id})
  }else if(Object.keys(cuts).length)send('erase',{cuts})
  else draw()
  return
 }
 if(drag.pan){
  canvas.onpointermove(e)
  const done=drag.once&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=2
  drag=null
  if(done){choose('画笔');say('已平移 · 已回到地形')}
  else updateCursor()
  return
 }
 const m=preview(e),old=drag.m,oneShot=drag.oneShot;drag=null
 if(!old&&isRoute(m)&&m.points.length<2){say('按住并拖动绘制轨迹');draw();return}
 if(oneShot)choose('画笔')
 if(old&&m.x===old.x&&m.y===old.y)return draw()
 draw(old?s.marks.map(n=>n.id===m.id?m:n):[...s.marks,m])
 send(old?'edit':'add',{id:m.id,mark:m})
}
canvas.onpointercancel=()=>{drag=null;updateCursor();draw()}
window.onkeydown=e=>{
 if(e.isComposing)return
 if(!$('pageForm').hidden){if(e.key==='Escape')endName();return}
 if(['width','rub'].includes(e.target.id))return
 if(e.target.id==='label'){if(e.key==='Escape')return choose('画笔');if(e.key==='Enter'){if(current())$('apply').click();e.target.blur()}return}
 if(e.repeat||!online||drag&&e.key!=='Escape')return
 let k=e.key.toLowerCase()
 if(k==='escape'){say('已回到地形');return choose('画笔')}
 if(e.metaKey||e.ctrlKey){if(k==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}return}
 if(k==='delete'||k==='backspace'){e.preventDefault();$('del').click();return}
 if(k===' '&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible')&&!$('pad').contains(e.target))return
 let id={w:'go',a:'left',d:'right',' ':'stop'}[k]
 if(id){e.preventDefault();$(id).click()}
 if(/^[1-5]$/.test(k))choose(toolNames[+k-1])
}
window.onblur=()=>{drag=null;queue=[];updateCursor();draw()}
choose('画笔');sync();setInterval(sync,800)

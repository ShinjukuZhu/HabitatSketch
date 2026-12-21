
const $=id=>document.getElementById(id), canvas=$('map'), c=canvas.getContext('2d')
const toolNames=['画笔','文字','选择','橡皮']
let color='#19212c'
const colors={文字:'#19212c',画笔:'#19212c',选择:'#405164',墙:'#243951',门:'#009482',路径:'#3375d6',房间:'#7350ae',地标:'#096bcc',物体:'#c46315',自身:'#ce416b',橡皮:'#91424b'}
const tools={},line=m=>['画笔','墙','门','路径'].includes(m.kind)
let zoom=1,ox=0,oy=0,online=false,locked=true
const say=t=>$('feedback').textContent=t
let s,mode='画笔',drag,selected,busy=false,loading=false,queue=[],hover
const current=()=>s?.marks.find(m=>m.id===selected)
function draw(ms=s?.marks||[]){
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,800,520)
 c.fillStyle='#fff';c.fillRect(0,0,800,520)
 c.scale(zoom,zoom);c.translate(-ox,-oy)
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
 for(const m of [...ms].sort((a,b)=>Number(line(b))-Number(line(a)))){
  let {x,y,u,v,kind:k,label}=m,col=m.color||colors[k],sel=m.id&&m.id===selected
  c.save()
  if(m.uncertain)c.globalAlpha=.72
  if(line(m)){
   const pts=m.points||[[x,y],[u,v]],w=m.width||5
   if(sel)ink(pts,w+10,'#b5d2ff')
   c.setLineDash(m.uncertain?[6,8]:[])
   ink(pts,w,col);c.setLineDash([])
   if(k==='路径'&&pts.length>1){
    let j=pts.length-2
    while(j>0&&Math.hypot(u-pts[j][0],v-pts[j][1])<10)j--
    const t=Math.atan2(v-pts[j][1],u-pts[j][0])
    for(let a of [t-.52,t+.52])segment(u,v,u-15*Math.cos(a),v-15*Math.sin(a),w,col)
   }
   if(m.points){[x,y]=pts[Math.floor(pts.length/2)];y-=22}
   else{x=(x+u)/2;y=(y+v)/2-22}
  }else if(k!=='文字'){if(sel)dot(x,y,19,'#baddff');dot(x,y,12,'white');dot(x,y,9,col);if(k==='地标'||k==='自身')dot(x,y,4,'white')}
  let text=(label||(!line(m)?k:''))+(m.uncertain?' ?':'')
  if(text){
   c.font='600 20px system-ui'
   let w=c.measureText(text).width+16,tx=line(m)?x-w/2:k==='文字'?x:x+15
   if(!line(m)&&k!=='文字'&&tx+w>800)tx=x-w-15
   tx=Math.max(1,Math.min(tx,799-w));let ty=Math.min(502,Math.max(18,y))
   c.fillStyle=sel?'#d8ebff':'#ffffffef';c.fillRect(tx,ty-16,w,32);c.fillStyle=col;c.fillText(text,tx+8,ty+7)
  }
  c.restore()
 }

}
function choose(k,m){
 mode=k;selected=m?.id;drag=null
 for(let [name,b] of Object.entries(tools)){b.classList.toggle('on',k===name);b.setAttribute('aria-pressed',k===name)}
 Array.from($('items').children).forEach((b,i)=>b.classList.toggle('active',!!m&&s.marks[i]?.id===m.id))
 $('label').value=m?.label||'';$('maybe').checked=!!m?.uncertain
 $('label').hidden=k!=='文字'&&!m
 $('label').placeholder=m?'备注（可选）':'输入文字，再点白纸'
 $('size').hidden=k!=='画笔'
 $('palette').hidden=!['画笔','文字'].includes(k)
 $('maybe').parentElement.hidden=k==='橡皮'||(k==='选择'&&!m)
 $('apply').hidden=$('del').hidden=!m
 $('help').textContent=k==='选择'?'按住笔迹或标记拖动，修改名称后点更新。':k==='橡皮'?'点击笔迹或标记整笔擦除，可撤销。':line({kind:k})?'按住鼠标自由绘制，松开保存 · Esc 取消 · 放大后右键平移':'在下方输入文字，再点击白纸放置。'
 canvas.style.cursor=k==='选择'?'default':'crosshair';draw()
}
for(let [i,k] of toolNames.entries()){
 let b=document.createElement('button');tools[k]=b
 b.textContent=['✎','T','↖','◇'][i]+' '+k
 b.onclick=()=>choose(k);b.title=((i+1)%10)+' · '+k;$('tools').append(b)
}
for(const [name,value] of Object.entries({黑:'#19212c',蓝:'#2563eb',绿:'#0b8870',红:'#cf472c'})){
 const b=document.createElement('button')
 b.style.background=value;b.title=name;b.setAttribute('aria-label',name+'色')
 b.setAttribute('aria-pressed',value===color)
 b.onclick=()=>{color=value;for(const el of $('palette').children)el.setAttribute('aria-pressed',el===b)}
 $('palette').append(b)
}
function render(next){
 if(s?.id!==next.id){selected=null;zoom=1;ox=oy=0;$('fit').textContent='100%'}
 if(s?.frame!==next.frame)$('eye').src='data:image/png;base64,'+next.rgb
 s=next
 let [scene,name]=s.task.split('　')
 $('scene').textContent=name?scene:'Studio';$('title').textContent=name||scene
 document.title=$('scene').textContent+' · Habitat Sketch'
 $('hint').textContent=s.hint
 $('count').textContent=s.steps+' / 100 步';$('progress').value=s.steps
 $('msg').textContent=s.status==='进行中'&&s.blocked?'前方受阻':s.status
 $('msg').className=s.blocked&&s.status==='进行中'||!['进行中','成功'].includes(s.status)?'warn':''
 online=true;document.body.classList.remove('lost')
 const active=s.status==='进行中'
 locked=!s.freehand||s.paused||!!s.cap&&!active
 document.body.classList.toggle('locked',locked)
 if(s.paused)$('msg').textContent='已暂停'
 $('guard').textContent=s.cap?'试跑 '+s.used+' / '+s.cap:'开启试跑'
 $('guard').disabled=!!s.cap||!active||s.paused
 $('reset').disabled=!!s.cap&&active&&!s.paused
 $('pause').disabled=!active
 $('pause').textContent=s.paused?'继续':'暂停'
 for(let b of $('pad').children)b.disabled=!active||locked
 for(let b of document.querySelectorAll('#edit > button,#tools button,#palette button'))b.disabled=locked
 $('foot').textContent='Episode  /  '+s.id
 $('saved').textContent='已保存 · '+s.marks.length
 $('undo').disabled=locked||!s.undo;$('redo').disabled=locked||!s.redo;$('clear').disabled=locked||!!s.cap||!s.marks.length
 $('trail').replaceChildren();$('action').textContent=s.events.filter(a=>a!=="start"&&a!=="reset").length?'最近 '+s.events.filter(a=>a!=="start"&&a!=="reset").length+' 次':'等待出发'
 for(let a of s.events.filter(a=>a!=="start"&&a!=="reset")){let b=document.createElement('span');b.textContent=({turn_left:'↶',turn_right:'↷',move_forward:'↑',stop:'■',add:'＋',edit:'✎',delete:'×',clear:'清',undo:'↶',redo:'↷'})[a];$('trail').append(b)}
 const names={move_forward:'前进',turn_right:'右转',turn_left:'左转',stop:'停止',edit:'已更新标记',add:'已保存标记',delete:'已删除标记',undo:'已撤销',redo:'已重做',clear:'已清空'}
 say(!active?s.status:s.paused?'已暂停 · 点击继续恢复操作':s.cap&&s.used===0?'试跑中 · 导航和绘图共 40 次，停止也计入':(names[s.last]||'观察周围，随时记录空间线索'))
 if(!s.freehand)say('请重启住宅服务以启用手绘')
 $('items').replaceChildren()
 for(let [i,m] of s.marks.entries()){
  let b=document.createElement('button');b.style.color=m.color||colors[m.kind];b.textContent=(i+1)+' '+(m.label||m.kind)+(m.uncertain?' ?':'')
  b.disabled=locked;b.onclick=()=>{choose('选择',m);if(zoom>1)view(zoom,m.x,m.y)};$('items').append(b)
 }
 if(selected&&!current())choose('选择')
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
 if(['add','edit','delete'].includes(a))$('saved').textContent='保存中…'
 try{
  const r=await fetchLocal('/step',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({a,rev:s.rev,...extra})})
  if(!r.ok){
    queue=[];render(await (await fetchLocal('/state')).json())
    say(r.status===409?'其他窗口已操作，已刷新，请重新确认':'操作被拒绝，已恢复保存状态')
    if(selected)choose('选择',current())
    return
  }
  render(await r.json())
  if(['undo','redo','reset'].includes(a))choose(mode)
  if(a==='add'&&mode===extra.mark.kind)$('label').value=''
  if(s.status!=='进行中'||s.paused)queue=[]
 }catch{lost()}
 finally{busy=false;if(queue.length)send(queue.shift())}
}
$('guard').onclick=()=>send('guard')
$('pause').onclick=()=>send('pause')
for(let [id,a] of Object.entries({left:'turn_left',right:'turn_right',go:'move_forward',stop:'stop',reset:'reset',undo:'undo',redo:'redo'}))$(id).onclick=()=>send(a)
$('clear').onclick=()=>{if(confirm('清空本住宅的草图？可以撤销。'))send('clear')}
const fields=()=>({label:$('label').value.trim(),uncertain:$('maybe').checked})
$('apply').onclick=()=>current()&&send('edit',{id:selected,mark:fields()})
$('del').onclick=()=>current()&&send('delete',{id:selected})
$('export').onclick=()=>{
 if(!s)return
 const a=document.createElement('a')
 a.download=s.id+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify({scene:s.scene,episode:s.id,size:[800,520],marks:s.marks},null,2)],{type:'application/json'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('png').onclick=()=>{
 if(!s)return
 const prev=[zoom,ox,oy,selected]
 zoom=1;ox=oy=0;selected=null;draw()
 const link=document.createElement('a');link.download=s.id+'.png';link.href=canvas.toDataURL();link.click()
 ;[zoom,ox,oy,selected]=prev;draw()
}
function view(z,x=ox+400/zoom,y=oy+260/zoom){
 zoom=Math.max(1,Math.min(3,z));ox=clamp(x-400/zoom,800-800/zoom);oy=clamp(y-260/zoom,520-520/zoom)
 $('fit').textContent=Math.round(zoom*100)+'%';draw()
}
$('plus').onclick=()=>view(zoom+.5)
$('minus').onclick=()=>view(zoom-.5)
$('fit').onclick=()=>view(1)
canvas.oncontextmenu=e=>e.preventDefault()
const clamp=(v,max)=>Math.max(0,Math.min(max,v))
function xy(e){
 const r=canvas.getBoundingClientRect()
 return [clamp(Math.round(ox+(e.clientX-r.left-canvas.clientLeft)*800/canvas.clientWidth/zoom),800),
         clamp(Math.round(oy+(e.clientY-r.top-canvas.clientTop)*520/canvas.clientHeight/zoom),520)]
}
function hit(x,y){
 let best=Infinity,item
 for(const m of s.marks){
  if(m.kind==='文字'){
   c.font='600 20px system-ui'
   const w=c.measureText(m.label+(m.uncertain?' ?':'')).width+16
   const left=clamp(m.x,799-w),top=clamp(m.y-16,486)
   if(x>=left&&x<=left+w&&y>=top&&y<=top+32)return m
  }
  const pts=m.points||[[m.x,m.y],[m.u??m.x,m.v??m.y]]
  for(let i=0;i<pts.length;i++){
   const [a,b]=pts[i],[u,v]=pts[i+1]||pts[i],dx=u-a,dy=v-b
   const t=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1),1)
   const d=Math.hypot(x-a-t*dx,y-b-t*dy)
   if(d<=best&&d<=9/zoom+(line(m)?(m.width||5)/2:10)){best=d;item=m}
  }
 }
 return item
}
canvas.onpointerdown=e=>{
 if(!s||!online||drag)return
 if(e.button===2&&zoom>1){
  drag={pan:true,ox,oy,x:e.clientX,y:e.clientY,p:e.pointerId};canvas.setPointerCapture(e.pointerId);return
 }
 if(locked||e.button!==0)return
 if(busy){say('请等待上一步完成后再绘制');return}
 const [x,y]=xy(e)
 if(mode==='文字'&&!$('label').value.trim()){say('请先输入文字，再点击放置');$('label').focus();return}
 if(mode==='橡皮'){const m=hit(x,y);if(m)send('delete',{id:m.id});return}
 let m
 if(mode==='选择'){m=hit(x,y);choose(mode,m);if(!m)return}
 drag={x,y,m,p:e.pointerId,points:[[x,y]],width:Number($('width').value)}
 canvas.setPointerCapture(e.pointerId)
 if(!m&&line({kind:mode}))draw([...s.marks,preview(e)])
}
function preview(e){
 const [u,v]=xy(e),{x,y,m,width}=drag
 if(m){
  const pts=m.points||[[m.x,m.y],[m.u??m.x,m.v??m.y]]
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1])
  const dx=Math.max(-Math.min(...xs),Math.min(800-Math.max(...xs),u-x))
  const dy=Math.max(-Math.min(...ys),Math.min(520-Math.max(...ys),v-y))
  return {...m,x:m.x+dx,y:m.y+dy,...(line(m)?{u:m.u+dx,v:m.v+dy}:{}),
          ...(m.points?{points:pts.map(([a,b])=>[a+dx,b+dy])}:{})}
 }
 if(!line({kind:mode}))return {kind:mode,...fields(),color,x:u,y:v}
 let points=drag.points
 for(const sample of [...(e.getCoalescedEvents?.()||[]),e]){
  const p=sample===e?[u,v]:xy(sample),last=points[points.length-1]
  if(p[0]===last[0]&&p[1]===last[1])continue
  if(points.length>=4096){points=points.filter((_,i)=>i%2===0);drag.points=points}
  points.push(p)
 }
 return {kind:mode,...fields(),x,y,u,v,points,width,color}
}
let pendingDraw=0
canvas.onpointermove=e=>{
 if(!drag||drag.p!==e.pointerId)return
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
 if(drag.pan){drag=null;return}
 const m=preview(e),old=drag.m;drag=null
 if(old&&m.x===old.x&&m.y===old.y)return draw()
 draw(old?s.marks.map(n=>n.id===m.id?m:n):[...s.marks,m])
 send(old?'edit':'add',{id:m.id,mark:m})
}
canvas.onpointercancel=()=>{drag=null;draw()}
window.onkeydown=e=>{
 if(e.isComposing)return
 if(e.target.id==='label'){if(e.key==='Enter'){if(current())$('apply').click();e.target.blur()}return}
 if(e.repeat||!online)return
 let k=e.key.toLowerCase()
 if(k==='escape'){say('已取消绘制');return choose(mode)}
 if(e.metaKey||e.ctrlKey){if(k==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}return}
 if(k==='delete'||k==='backspace'){e.preventDefault();$('del').click();return}
 if(k===' '&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible')&&!$('pad').contains(e.target))return
 let id={w:'go',a:'left',d:'right',' ':'stop'}[k]
 if(id){e.preventDefault();$(id).click()}
 if(/^[1-4]$/.test(k))choose(toolNames[+k-1])
}
window.onblur=()=>{drag=null;queue=[];draw()}
choose('画笔');sync();setInterval(sync,800)

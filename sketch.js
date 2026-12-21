
const $=id=>document.getElementById(id), canvas=$('map'), c=canvas.getContext('2d')
const colors={选择:'#405164',墙:'#243951',门:'#009482',路径:'#3375d6',房间:'#7350ae',地标:'#096bcc',物体:'#c46315',自身:'#ce416b'}
const tools={},line=m=>['墙','门','路径'].includes(m.kind)
let anchor=null,zoom=1,ox=0,oy=0,online=false,locked=true
const say=t=>$('feedback').textContent=t
let s,mode='墙',drag,selected,busy=false,loading=false,queue=[],hover
const current=()=>s?.marks.find(m=>m.id===selected)
function draw(ms=s?.marks||[]){
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,800,520)
 c.fillStyle='#f8fbff';c.fillRect(0,0,800,520)
 c.scale(zoom,zoom);c.translate(-ox,-oy)
 c.fillStyle='#bfcee0'
 for(let x=20;x<800;x+=20)for(let y=20;y<520;y+=20)c.fillRect(x-1,y-1,x%100||y%100?2:3,2)
 c.font='16px system-ui';c.fillStyle='#7189a4'
 for(let n=100;n<800;n+=100)c.fillText(n,n-13,16)
 for(let n=100;n<520;n+=100)c.fillText(n,5,n+5)
 c.lineCap='round'
 function segment(x,y,u,v,w,col){
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
 }
 function dot(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
 for(const m of [...ms].sort((a,b)=>Number(line(b))-Number(line(a)))){
  let {x,y,u,v,kind:k,label}=m,col=colors[k],sel=m.id&&m.id===selected
  c.save()
  if(sel)line(m)?segment(x,y,u,v,19,'#a3d1ff'):dot(x,y,19,'#baddff')
  if(m.uncertain)c.globalAlpha=.75
  if(line(m)){
   if(k==='门')segment(x,y,u,v,13,'#f8fbff')
   c.setLineDash(m.uncertain?[6,8]:k==='路径'?[12,9]:[])
   segment(x,y,u,v,k==='墙'?8:5,col);c.setLineDash([])
   if(k==='路径'){let t=Math.atan2(v-y,u-x);for(let a of [t-.52,t+.52])segment(u,v,u-15*Math.cos(a),v-15*Math.sin(a),4,col)}
   if(k==='门'||sel){dot(x,y,6,col);dot(u,v,6,col)}
   x=(x+u)/2;y=(y+v)/2-22
  }else{dot(x,y,12,'white');dot(x,y,9,col);if(k==='地标'||k==='自身')dot(x,y,4,'white')}
  let text=(label||(!line(m)?k:''))+(m.uncertain?' ?':'')
  if(text){
   c.font='600 20px system-ui'
   let w=c.measureText(text).width+16,tx=line(m)?x-w/2:x+15
   if(!line(m)&&tx+w>800)tx=x-w-15
   tx=Math.max(1,Math.min(tx,799-w));let ty=Math.min(502,Math.max(18,y))
   c.fillStyle='#ffffffef';c.fillRect(tx,ty-16,w,32);c.fillStyle=col;c.fillText(text,tx+8,ty+7)
  }
  c.restore()
 }
 if(anchor){dot(anchor[0],anchor[1],11,'#205cdc');dot(anchor[0],anchor[1],5,'#fff')}
 if(!ms.length&&!drag&&!anchor&&zoom===1){c.textAlign='center';c.fillStyle='#6884a4';c.font='500 21px system-ui';c.fillText('点击起点和终点画墙，或拖动绘制',400,251);c.textAlign='start'}
}
function choose(k,m){
 anchor=null;mode=k;selected=m?.id;drag=null
 for(let [name,b] of Object.entries(tools)){b.classList.toggle('on',k===name);b.setAttribute('aria-pressed',k===name)}
 Array.from($('items').children).forEach((b,i)=>b.classList.toggle('active',!!m&&s.marks[i]?.id===m.id))
 $('label').value=m?.label||'';$('maybe').checked=!!m?.uncertain
 $('apply').hidden=$('del').hidden=!m
 $('help').textContent=k==='选择'?'拖动中心移动，拖动端点改长度。修改名称后点更新。':line({kind:k})?'两次点击或拖动画'+k+' · Shift 正交 · Esc 取消 · 右键拖动平移':'输入名称，在画布上点击放置。选择工具可移动已有标记。'
 canvas.style.cursor=k==='选择'?'default':'crosshair';draw()
}
for(let [i,k] of Object.keys(colors).entries()){
 let b=document.createElement('button');tools[k]=b
 b.textContent=['↖','━','⊢','⇢','▢','◆','●','◎'][i]+' '+k
 b.onclick=()=>choose(k);b.title=(i+1)+' · '+k;$('tools').append(b)
}
function render(next){
 if(s?.id!==next.id){anchor=null;selected=null;zoom=1;ox=oy=0;$('fit').textContent='100%'}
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
 locked=s.paused||!!s.cap&&!active
 document.body.classList.toggle('locked',locked)
 if(s.paused)$('msg').textContent='已暂停'
 $('guard').textContent=s.cap?'试跑 '+s.used+' / '+s.cap:'开启试跑'
 $('guard').disabled=!!s.cap||!active||s.paused
 $('reset').disabled=!!s.cap&&active&&!s.paused
 $('pause').disabled=!active
 $('pause').textContent=s.paused?'继续':'暂停'
 for(let b of $('pad').children)b.disabled=!active||locked
 for(let b of document.querySelectorAll('#edit button,#tools button'))b.disabled=locked
 $('foot').textContent='Episode  /  '+s.id
 $('saved').textContent='已保存 · '+s.marks.length
 $('undo').disabled=locked||!s.undo;$('redo').disabled=locked||!s.redo;$('clear').disabled=locked||!!s.cap||!s.marks.length
 $('trail').replaceChildren();$('action').textContent=s.events.filter(a=>a!=="start"&&a!=="reset").length?'最近 '+s.events.filter(a=>a!=="start"&&a!=="reset").length+' 次':'等待出发'
 for(let a of s.events.filter(a=>a!=="start"&&a!=="reset")){let b=document.createElement('span');b.textContent=({turn_left:'↶',turn_right:'↷',move_forward:'↑',stop:'■',add:'＋',edit:'✎',delete:'×',clear:'清',undo:'↶',redo:'↷'})[a];$('trail').append(b)}
 const names={move_forward:'前进',turn_right:'右转',turn_left:'左转',stop:'停止',edit:'已更新标记',add:'已保存标记',delete:'已删除标记',undo:'已撤销',redo:'已重做',clear:'已清空'}
 say(!active?s.status:s.paused?'已暂停 · 点击继续恢复操作':s.cap&&s.used===0?'试跑中 · 导航和绘图共 40 次，停止也计入':(names[s.last]||'观察周围，随时记录空间线索'))
 $('items').replaceChildren()
 for(let [i,m] of s.marks.entries()){
  let b=document.createElement('button');b.style.color=colors[m.kind];b.textContent=(i+1)+' '+(m.label||m.kind)+(m.uncertain?' ?':'')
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
 online=false;queue=[];anchor=null;drag=null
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
 if(a==='pause'){drag=null;anchor=null;queue=[]}
 if(drag)return
 if(busy){
  if(a==='pause'||a==='stop')queue=[a]
  else if(['turn_left','turn_right','move_forward'].includes(a)&&queue.length<3&&!queue.includes('pause')&&!queue.includes('stop'))queue.push(a)
  else say('正在处理上一操作，请稍后再试')
  return
 }
 busy=true;anchor=null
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
  if(a==='add')$('label').value=''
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
 const prev=[zoom,ox,oy,selected,anchor]
 zoom=1;ox=oy=0;selected=anchor=null;draw()
 const link=document.createElement('a');link.download=s.id+'.png';link.href=canvas.toDataURL();link.click()
 ;[zoom,ox,oy,selected,anchor]=prev;draw()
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
 const r=canvas.getBoundingClientRect(),step=$('snap').checked&&mode!=='选择'?20:1
 return [clamp(Math.round((ox+(e.clientX-r.left)*800/r.width/zoom)/step)*step,800),clamp(Math.round((oy+(e.clientY-r.top)*520/r.height/zoom)/step)*step,520)]
}
function hit(x,y){
 let best=21,item
 for(let m of s.marks){
  let dx=(m.u??m.x)-m.x,dy=(m.v??m.y)-m.y,t=clamp(((x-m.x)*dx+(y-m.y)*dy)/(dx*dx+dy*dy||1),1)
  let d=Math.hypot(x-m.x-t*dx,y-m.y-t*dy)
  if(d<=best){best=d;item=m}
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
 let [x,y]=xy(e),m
 if(mode==='选择'){m=hit(x,y);choose(mode,m);if(!m)return}
 if(anchor)[x,y]=anchor
 const end=m&&line(m)?(Math.hypot(m.x-x,m.y-y)<15?'start':Math.hypot(m.u-x,m.v-y)<15?'end':null):null
 drag={x,y,m,end,p:e.pointerId};canvas.setPointerCapture(e.pointerId)
}
function preview(e){
 let [u,v]=xy(e),{x,y,m}=drag
 if(m){
  const step=$('snap').checked?20:1
  let dx=Math.round((u-x)/step)*step,dy=Math.round((v-y)/step)*step
  if(drag.end==='start')return {...m,x:clamp(m.x+dx,800),y:clamp(m.y+dy,520)}
  if(drag.end==='end')return {...m,u:clamp(m.u+dx,800),v:clamp(m.v+dy,520)}
  dx=Math.max(-Math.min(m.x,m.u??m.x),Math.min(800-Math.max(m.x,m.u??m.x),dx))
  dy=Math.max(-Math.min(m.y,m.v??m.y),Math.min(520-Math.max(m.y,m.v??m.y),dy))
  return {...m,x:m.x+dx,y:m.y+dy,...(line(m)?{u:m.u+dx,v:m.v+dy}:{})}
 }
 if(e.shiftKey){if(Math.abs(u-x)>Math.abs(v-y))v=y;else u=x}
 return {kind:mode,...fields(),...(line({kind:mode})?{x,y,u,v}:{x:u,y:v})}
}
canvas.onpointermove=e=>{
 if(!drag||drag.p!==e.pointerId)return
 if(drag.pan){
  view(zoom,drag.ox+(400-(e.clientX-drag.x)*800/canvas.clientWidth)/zoom,drag.oy+(260-(e.clientY-drag.y)*520/canvas.clientHeight)/zoom);return
 }
 let m=preview(e);draw(m.id?s.marks.map(n=>n.id===m.id?m:n):[...s.marks,m])
}
canvas.onpointerup=e=>{
 if(!drag||drag.p!==e.pointerId)return
 if(drag.pan){drag=null;return}
 let m=preview(e),old=drag.m;drag=null
 if(!old&&line(m)&&m.x===m.u&&m.y===m.v){
  anchor=[m.x,m.y];say('起点已选 · 请点击终点');draw();return
 }
 anchor=null
 if(old&&m.x===old.x&&m.y===old.y&&m.u===old.u&&m.v===old.v||line(m)&&m.x===m.u&&m.y===m.v)return draw()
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
 if(+k>0&&+k<=8)choose(Object.keys(colors)[+k-1])
}
window.onblur=()=>{drag=null;queue=[];draw()}
choose('墙');sync();setInterval(sync,800)

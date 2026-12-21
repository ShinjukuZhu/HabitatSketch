"""Local RGB harness. Simulator poses stay in evaluation logs."""
import base64, io, json, math, os, time, uuid
from pathlib import Path
from http.server import BaseHTTPRequestHandler, HTTPServer
from sceneset import key, port, title, hint, goal, radius
from rgb import sim, pos, reset, Image

port=int(os.environ.get('HS_PORT',port))
host = f'127.0.0.1:{port}'
runs = Path(os.getenv('HS_RUNS','runs'))
runs.mkdir(exist_ok=True)
memory = runs / (key + '-paper.json')
legacy = runs / (key + '-sketch.json')
marks = json.loads(memory.read_text()) if memory.exists() else []
past, future = [], []
state = dict(freehand=True,scene=key, task=title, hint=hint, limit=100, marks=marks)
moves = ('turn_left','turn_right','move_forward')
lines = ('墙','门','路径','画笔')
types = lines + ('文字','房间','地标','物体','自身')
def token():
    return uuid.uuid4().hex[:16]

def frame(obs):
    buf = io.BytesIO()
    Image.fromarray(obs['rgb'][:,:,:3]).save(buf,format='PNG',compress_level=1)
    (runs/state['id']).mkdir(exist_ok=True)
    (runs/state['id']/f"{state['steps']:03d}.png").write_bytes(buf.getvalue())
    state.update(rgb=base64.b64encode(buf.getvalue()).decode(), frame=token())

def begin():
    global start
    reset()
    start=time.monotonic()
    state.update(id=time.strftime('%Y%m%d-%H%M%S')+'-'+token()[:6], steps=0,
                 status='进行中',blocked=False,actions=[], cap=0,used=0,paused=False,events=[])
    frame(sim.get_sensor_observations())

def record(a):
    state.update(rev=token(),seconds=round(time.monotonic()-start,3),
                 undo=bool(past),redo=bool(future),last=a)
    if a!='guard' and a!='pause':
        state['events']=(state['events']+[a])[-10:]
    q=sim.get_agent(0).get_state().rotation
    row={k:v for k,v in state.items() if k not in ('rgb','actions')}
    row.update(action=a,x=float(pos()[0]),z=float(pos()[2]),yaw=2*math.atan2(q.y,q.w))
    with (runs/(state['id']+'.jsonl')).open('a') as f:
        print(json.dumps(row,ensure_ascii=False),file=f)

def checked(m):
    if not isinstance(m,dict) or m['kind'] not in types: raise ValueError
    k=m['kind']
    stroke={}
    if 'points' in m:
        pts=m['points']
        if k not in lines or not isinstance(pts,list) or not 1<=len(pts)<=4096: raise ValueError
        for point in pts:
            if not isinstance(point,list) or len(point)!=2: raise ValueError
            if any(type(v)!=int or not 0<=v<=limit for v,limit in zip(point,(800,520))): raise ValueError
        width=m.get('width',4)
        if type(width)!=int or not 1<=width<=20: raise ValueError
        stroke=dict(points=pts,width=width)
        m=dict(m,x=pts[0][0],y=pts[0][1],u=pts[-1][0],v=pts[-1][1])
    elif k=='画笔': raise ValueError
    coords={i:m[i] for i in ('x','y','u','v') if i in ('x','y') or k in lines}
    for i,n in coords.items():
        if type(n)!=int or not 0<=n<=(800 if i in 'xu' else 520): raise ValueError
    if not stroke and k in lines and (m['x'],m['y'])==(m['u'],m['v']): raise ValueError
    label=m.get('label','')
    if not isinstance(label,str) or len(label)>24: raise ValueError
    if k=='文字' and not label.strip(): raise ValueError
    if 'color' in m:
        if m['color'] not in ('#19212c','#2563eb','#0b8870','#cf472c'): raise ValueError
        stroke['color']=m['color']
    return dict(coords,**stroke,kind=k,label=label.strip(),uncertain=m.get('uncertain') is True)

def edit(d):
    a=d['a']
    old=state['marks']
    new=old.copy()
    if a=='undo' or a=='redo':
        src,dst=(past,future) if a=='undo' else (future,past)
        if not src: raise ValueError
        new=src[-1]
    elif a=='add':
        if len(old)>=400: raise ValueError
        new.append(dict(checked(d['mark']),id=token()))
    elif a in ('edit','delete'):
        i=next((i for i,m in enumerate(old) if m['id']==d['id']),None)
        if i is None: raise ValueError
        item=new.pop(i)
        if a=='edit':
            if not isinstance(d['mark'],dict): raise ValueError
            new.insert(i,dict(checked({**item,**d['mark']}),id=item['id']))
    elif a=='clear': new=[]
    else: raise ValueError
    tmp=memory.with_suffix('.tmp')
    tmp.write_text(json.dumps(new,ensure_ascii=False))
    tmp.replace(memory)
    if a in ('undo','redo'):
        dst.append(old)
        src.pop()
    else:
        past.append(old)
        del past[:-100]
        future.clear()
    state['marks']=new

def command(d):
    a=d['a']
    if a=='guard':
        if state['cap'] or state['status']!='进行中': raise ValueError
        state.update(cap=40,used=0)
    elif a=='pause':
        if state['status']!='进行中': raise ValueError
        state['paused']=not state['paused']
    elif a=='reset':
        if state['cap'] and state['status']=='进行中' and not state['paused']: raise ValueError
        begin()
    elif state['paused'] or (state['cap'] and (state['used']>=state['cap'] or state['status']!='进行中' or a=='clear')):
        raise ValueError
    elif a in moves or a=='stop':
        if state['status']!='进行中': raise ValueError
        if a=='stop':
            state['status']='成功' if math.dist((pos()[0],pos()[2]),goal)<=radius else '未到目标'
        else:
            old=pos().copy()
            obs=sim.step(a)
            state['steps']+=1
            frame(obs)
            state['blocked']=bool(a=='move_forward' and math.dist(pos(),old)<.02)
            if state['steps']>=100:state['status']='已达步数上限'
        state['actions']=(state['actions']+[a])[-10:]
    else: edit(d)
    if state['cap'] and a not in ('guard','pause'):
        state['used']+=1
        if state['used']>=state['cap'] and state['status']=='进行中':
            state['status']='试跑已达上限'
    record(a)

class Handler(BaseHTTPRequestHandler):
    timeout=2
    def log_message(self,*args): pass
    def reply(self,data,mime='application/json',code=200):
        if not isinstance(data,bytes): data=json.dumps(data,ensure_ascii=False).encode()
        self.send_response(code)
        for k,v in [('Content-Type',mime),('Cache-Control','no-store'),('Content-Length',str(len(data))),('X-Frame-Options','DENY')]:
            self.send_header(k,v)
        self.end_headers()
        try:self.wfile.write(data)
        except (BrokenPipeError,ConnectionResetError):pass
    def do_GET(self):
        if self.headers.get('Host')!=host:return self.send_error(403)
        if self.path=='/state':return self.reply(state)
        if self.path=='/health':return self.reply({'app':'habitat-sketch-v4','scene':key,'ready':bool(state.get('rgb'))})
        if self.path=='/rev':return self.reply(state['rev'])
        if self.path=='/sketch.js':return self.reply(Path('sketch.js').read_bytes(),'text/javascript; charset=utf-8')
        if self.path=='/':return self.reply(Path('native.html').read_bytes(),'text/html; charset=utf-8')
        self.send_error(404)
    def do_POST(self):
        if self.path!='/step' or self.headers.get('Host')!=host or self.headers.get('Origin')!='http://'+host:return self.send_error(403)
        try:
            n=int(self.headers['Content-Length'])
            if not 0<n<131072: raise ValueError
            d=json.loads(self.rfile.read(n))
            if not isinstance(d,dict):raise ValueError
            if d.get('rev')!=state['rev']:return self.reply({'error':'refresh state'},code=409)
            command(d)
        except (KeyError,TypeError,ValueError,RecursionError):return self.send_error(400)
        self.reply(state)
try:
    with HTTPServer(('127.0.0.1',port),Handler) as server:
        if not memory.exists() and legacy.exists():
            marks=json.loads(legacy.read_text())
            state['marks']=marks
            tmp=memory.with_suffix('.tmp')
            tmp.write_text(json.dumps(marks,ensure_ascii=False))
            tmp.replace(memory)
        begin()
        record('start')
        server.serve_forever()
finally:sim.close()

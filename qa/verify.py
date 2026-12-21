import sys,os,tempfile,subprocess,time,json,urllib.request,urllib.error,base64
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1])
for key,port in [('cad',20766),('apt',20767)]:
    url=f'http://127.0.0.1:{port}'
    def call(d=None):
        r=urllib.request.Request(url+('/state' if d is None else '/step'),json.dumps(d).encode() if d else None,{'Origin':url})
        with urllib.request.urlopen(r,timeout=10) as f: return json.load(f)
    def act(a,**kw):
        global s
        s=call(dict(a=a,rev=s['rev'],**kw))
        assert not {'x','z','yaw','depth','goal'} & s.keys()
        assert base64.b64decode(s['rgb']).startswith(b'\x89PNG')
    def reject(a,code=400,**kw):
        try: call({'a':a,'rev':s['rev'],**kw})
        except urllib.error.HTTPError as e: assert e.code==code
        else: raise AssertionError(a)
    with tempfile.TemporaryDirectory() as tmp:
        for phase in range(2):
            server=subprocess.Popen(['./run-native','desk.py'],env={**os.environ,'HS_PORT':str(port),'HS_SCENE':key,'HS_RUNS':tmp},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            try:
                for i in range(200):
                    if server.poll()!=None: raise RuntimeError('server failed')
                    try:s=call();break
                    except OSError:time.sleep(.2)
                else: raise TimeoutError
                if not phase:
                    pts=[[i%800,i%520] for i in range(2048)]+[[0,0]]
                    act('add',mark=dict(kind='画笔',points=pts,width=4,color='#2563eb'))
                    ink=s['marks'][-1]
                    assert ink['points']==pts
                    reject('add',mark=dict(kind='画笔',points=[[801,0]]))
                    act('delete',id=ink['id'])
                    act('undo')
                    assert s['marks'][-1]==ink
                    act('add',mark=dict(kind='文字',x=425,y=101,label='这里可能有门'))
                    act('guard')
                    reject('reset');reject('clear')
                    act('pause');reject('turn_right');act('pause')
                    old=s['rev']
                    act('add',mark={'kind':'墙','x':10,'y':20,'u':150,'v':20})
                    reject('move_forward',409,rev=old)
                    act('add',mark={'kind':'物体','x':200,'y':220,'label':'杯子','uncertain':True})
                    uid=s['marks'][-1]['id']
                    act('edit',id=uid,mark={'x':240,'uncertain':False})
                    act('undo');assert s['marks'][-1]['x']==200
                    act('redo');assert s['marks'][-1]['x']==240
                    for i in range(35):act('edit',id=uid,mark={'y':i})
                    assert s['used']==40 and s['status']=='试跑已达上限'
                    reject('turn_left');reject('undo')
                    act('reset')
                    assert s['marks'][-1]['id']==uid
                else:
                    assert s['marks'][0]==ink and s['marks'][1]['kind']=='文字'
                    assert s['marks'][-1]['id']==uid and s['marks'][-1]['y']==34
                    act('guard')
                    rgb=s['rgb']
                    for a in (['turn_right']*6+['move_forward']*10 if key=='cad' else ['move_forward']*11):act(a)
                    assert s['rgb']!=rgb
                    act('stop')
                    assert s['status']=='成功'
                    folder=Path(tmp)/s['id']
                    assert len(list(folder.glob('*.png')))==s['steps']+1
                    assert json.loads(folder.with_suffix('.jsonl').read_text().splitlines()[-1])['status']=='成功'
                    print(key,'PASS',s['steps'],'steps',flush=True)
            finally:
                server.terminate();server.wait(timeout=8)

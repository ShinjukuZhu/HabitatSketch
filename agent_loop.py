"""Pass run() a callable that takes (PNG bytes, context dict) and returns one action dict."""
from bridge import request
from base64 import b64decode
from urllib.error import HTTPError

PROMPT = """只操作当前 Habitat Sketch 任务。从第一视角 RGB 和已有草图判断相对位置。
每次只执行一个导航或绘图动作，再看新画面。把出发时的正前方画成上方。
优先记下看见的墙、门、显著物体与通路。坐标是草图网格，左上角为原点，
向右 0 到 800，向下 0 到 520，不代表米。推断内容标待确认，未看到不等于消失。
同一实体位置改变时按原 ID 更新，不重复创建。受阻时换方向。到达目标后停止。
不访问其他页面或文件，不清空、不重置。"""
ALLOWED=('turn_left','turn_right','move_forward','stop','add','edit','delete')
SCHEMA={'a':ALLOWED,'mark.kind':['墙','门','路径','房间','地标','物体','自身'],
        'add':{'a':'add','mark':{'kind':'墙','x':200,'y':160,'u':500,'v':160,'uncertain':False}},
        'point':{'a':'add','mark':{'kind':'物体','x':400,'y':240,'label':'名称','uncertain':True}},
        'edit':{'a':'edit','id':'existing id','mark':{'x':420,'y':200}},
        'delete':{'a':'delete','id':'existing id'},
        'motion':'move_forward 0.25 m, turn_left/right 15 degrees. u,v are endpoints for 墙/门/路径 only.'}

def run(decide,scene='cad',budget=24):
    if not 1<=budget<=100: raise ValueError('budget')
    s=request(scene)
    episode=s['id']
    for i in range(budget):
        if s['status']!='进行中': break
        ctx={k:s[k] for k in ('task','hint','steps','limit','actions','blocked','marks','last')}
        ctx.update(instruction=PROMPT,schema=SCHEMA,remaining=budget-i)
        a=decide(b64decode(s['rgb']),ctx)
        if not isinstance(a,dict) or a.get('a') not in ALLOWED or set(a)-{'a','mark','id'}:
            raise ValueError('unexpected action')
        try:s=request(scene,dict(a,rev=s['rev']))
        except HTTPError as e:
            if e.code!=409:raise
            s=request(scene)
            if s['id']!=episode:raise RuntimeError('episode changed')
    return {k:s[k] for k in ('id','status','steps','marks')}

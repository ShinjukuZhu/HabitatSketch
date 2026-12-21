"""Pass run() a callable that takes (PNG bytes, context dict) and returns one action dict."""
from bridge import request
from base64 import b64decode
from urllib.error import HTTPError

PROMPT = """只操作当前 Habitat Sketch 任务。从第一视角 RGB 和已有草图判断相对位置。
每次只执行一个导航或绘图动作，再看新画面。把出发时的正前方画成上方。
用画笔画地形，用路径按行进方向画自身轨迹，二者均使用 points 点列。优先记下看见的墙、门、显著物体与通路。坐标是白纸上的相对位置，初始视窗左上角为原点，
向右和向下为正，初始视窗 800 × 520，可向四周扩展并使用负坐标，不代表米。推断内容标待确认，未看到不等于消失。
同一实体位置改变时按原 ID 更新，不重复创建。受阻时换方向。到达目标后停止。
图页可自由创建与命名。新增笔迹时 mark.floor 填 pages 中的图页 id，省略则使用第一页。
不访问其他页面或文件，不清空、不重置。"""
ALLOWED=('turn_left','turn_right','move_forward','stop','add','edit','delete','page_add','page_rename')
SCHEMA={'a':ALLOWED,'mark.kind':['画笔','路径','文字'],
        'add':{'a':'add','mark':{'kind':'画笔','points':[[200,160],[220,168],[245,177]],'width':4}},
        'point':{'a':'add','mark':{'kind':'文字','x':400,'y':240,'label':'名称','uncertain':True}},
        'edit':{'a':'edit','id':'existing id','mark':{'x':420,'y':200}},
        'delete':{'a':'delete','id':'existing id'},
        'page_add':{'a':'page_add','name':'自定名称'},
        'page_rename':{'a':'page_rename','id':1,'name':'新名称'},
        'motion':'move_forward 0.25 m, turn_left/right 15 degrees. Use points for strokes, x,y for text.'}

def run(decide,scene='cad',budget=24):
    if not 1<=budget<=100: raise ValueError('budget')
    s=request(scene)
    episode=s['id']
    for i in range(budget):
        if s['status']!='进行中': break
        ctx={k:s[k] for k in ('task','hint','steps','limit','actions','blocked','marks','last')}
        ctx.update(pages=s.get('pages',[]),drawings=s.get('drawings'),instruction=PROMPT,schema=SCHEMA,remaining=budget-i)
        a=decide(b64decode(s['rgb']),ctx)
        if not isinstance(a,dict) or a.get('a') not in ALLOWED or set(a)-{'a','mark','id','name'}:
            raise ValueError('unexpected action')
        try:s=request(scene,dict(a,rev=s['rev']))
        except HTTPError as e:
            if e.code!=409:raise
            s=request(scene)
            if s['id']!=episode:raise RuntimeError('episode changed')
    return {k:s[k] for k in ('id','status','steps','marks','pages') if k in s}

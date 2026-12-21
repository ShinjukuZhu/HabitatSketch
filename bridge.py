"""Local action client. No external calls or model credentials."""
import json, sys, urllib.request
def request(scene='cad',action=None):
    url='http://127.0.0.1:'+dict(cad='8776',apt='8777',studio='8775')[scene]
    data=json.dumps(action).encode() if action else None
    req=urllib.request.Request(url+('/step' if data else '/state'),data,
        {'Origin':url,'Content-Type':'application/json'})
    with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req,timeout=15) as r:
        return json.load(r)
if __name__=='__main__':
    print(json.dumps(request(sys.argv[1],json.loads(sys.argv[2]) if len(sys.argv)>2 else None),ensure_ascii=False))

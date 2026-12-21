from pathlib import Path
import json,struct
def build():
    colors=['e7dfd2','207a79','cc402b','262f40','cf9662','faf6eb','799597','4a7454','dbad39','556790','aed9e2']
    data=bytearray()
    g=dict(asset={'version':'2.0'},scene=0,scenes=[{'nodes':[]}],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[])
    for c in colors:
        g['materials'].append(dict(doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=[(v/255)**2.2 for v in bytes.fromhex(c)]+[1],metallicFactor=0,roughnessFactor=1)))
    def buf(v):
        n=len(g['accessors']);b=b''.join(struct.pack('<3f',p[0],-p[2],p[1]) for p in v)
        g['bufferViews'].append(dict(buffer=0,byteOffset=len(data),byteLength=len(b)))
        data.extend(b)
        g['accessors'].append(dict(bufferView=n,componentType=5126,count=len(v),type='VEC3',min=list(map(min,zip(*v))),max=list(map(max,zip(*v)))))
        return n
    def box(x,y,z,w,h,d,c):
        v=[];norm=[]
        for i in range(3):
            for s in [-1,1]:
                for a,b in [(-1,-1),(1,-1),(1,1),(-1,-1),(1,1),(-1,1)]:
                    p=[0]*3;p[i]=s;p[(i+1)%3]=a;p[(i+2)%3]=b*s
                    v.append([u+t*r/2 for u,t,r in zip((x,y,z),p,(w,h,d))])
                    norm.append([s if j==i else 0 for j in range(3)])
        n=len(g['nodes']);g['scenes'][0]['nodes'].append(n);g['nodes'].append(dict(mesh=n))
        g['meshes'].append(dict(primitives=[dict(attributes=dict(POSITION=buf(v),NORMAL=buf(norm)),material=c)]))
    box(0,-.1,0,8,.2,10,4);box(0,3.1,0,8,.2,10,5)
    for s in [-1,1]:
        box(4*s,1.5,0,.16,3,10,0);box(0,1.5,5*s,8,3,.16,1 if s<0 else 0)
        box(2.4*s,1.5,0,3.2,3,.16,0)
        box(.84*s,1.16,0,.1,2.32,.26,1)
        for z in [-2,2]:
            box(3.89*s,1.65,z,.06,1.55,2.1,3);box(3.84*s,1.65,z,.05,1.42,1.98,10)
            box(3.80*s,1.65,z,.05,1.45,.05,5)
    box(0,2.7,0,1.6,.6,.16,0);box(0,2.34,0,1.8,.12,.26,1)
    for i in range(-9,10):box(0,.002,i*.5,7.9,.004,.012,6)
    box(-2.45,.025,2.5,2.55,.02,3.4,6)
    box(-3,.38,2.45,1,.68,2.65,9);box(-3.5,.72,2.45,.25,.95,2.65,9)
    for z in [1.55,2.45,3.35]:box(-2.94,.73,z,.83,.16,.84,6)
    box(-1.72,.46,2.5,.77,.09,1.7,5);box(-1.72,.22,2.5,.4,.44,1.25,3)
    box(2.6,.7,1.38,1.5,1.4,.58,4)
    for y in [.5,1,1.42]:box(2.6,y,1.38,1.55,.06,.62,3)
    box(0,.7,-3.55,1.26,1.4,.94,2)
    for y in [.26,.72,1.18]:
        box(0,y,-3.06,1.19,.424,.05,2);box(0,y+.12,-3.02,.37,.047,.045,3)
    box(0,1.43,-3.55,1.32,.06,1,5)
    box(0,1.64,-3.55,.3,.36,.3,8)
    for x in [-2.6,2.6]:
        box(x,.39,-3.75,.6,.78,.6,5);box(x,1.13,-3.75,.5,.8,.5,7)
        box(x,1.7,-3.75,.34,.53,.34,7)
    g['buffers']=[dict(byteLength=len(data))]
    j=json.dumps(g).encode();j+=b' '*(-len(j)%4)
    Path('studio.glb').write_bytes(struct.pack('<4s4I',b'glTF',2,28+len(j)+len(data),len(j),0x4e4f534a)+j+struct.pack('<I4s',len(data),b'BIN\0')+data)
if __name__=='__main__':build()

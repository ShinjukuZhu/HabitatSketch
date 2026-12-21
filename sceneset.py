import os
key=os.environ.get('HS_SCENE','studio')
# Path, start, yaw (quarter turns), goal x/z, radius, instruction, detail
options={
'studio':('studio.glb',(0.,0.,3.5),0,(0,-3.55),1.55,'穿过门洞，在红柜前停下','靠近顶上放着黄色方块的红柜'),
'cad':('scenes/cad.stage_config.json',(3.45,0.,2.15),1,(3.35,-.45),.68,'ReplicaCAD　找到木楼梯','从客厅出发，走到带深色扶手的楼梯底部'),
'apt':('scenes/apt.glb',(3.75,-1.6,-.32),1,(.84,-.5),.65,'Apartment 1　找到挂画','靠近门旁的黑白抽象挂画')}
asset,spawn,heading,goal,radius,title,hint=options[key]
port={'studio':8775,'cad':8776,'apt':8777}[key]

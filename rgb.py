from PIL import Image
import os,quaternion
from sceneset import asset,spawn,heading
os.environ.update(HABITAT_SIM_LOG='quiet',MAGNUM_LOG='quiet',NUMBA_CACHE_DIR=os.path.abspath('.numba'),MPLCONFIGDIR=os.path.abspath('.mpl'))
import habitat_sim as h,numpy as np
cfg=h.SimulatorConfiguration();cfg.create_renderer=True
cfg.scene_id=os.path.abspath(asset)
agent=h.agent.AgentConfiguration();cam=h.CameraSensorSpec()
cam.uuid='rgb';cam.sensor_type=h.SensorType.COLOR;cam.resolution=[360,640];cam.position=(0.,1.25,0.)
agent.sensor_specifications=[cam]
for k,v in agent.action_space.items():v.actuation.amount=.25 if k=='move_forward' else 15
sim=h.Simulator(h.Configuration(cfg,[agent]))
nav=h.NavMeshSettings();nav.set_defaults();nav.agent_radius=.18;nav.agent_height=1.55
assert sim.recompute_navmesh(sim.pathfinder,nav)
def reset():
    st=h.AgentState();st.position=sim.pathfinder.snap_point(spawn);st.rotation=quaternion.from_rotation_vector([0,heading*np.pi/2,0]);sim.initialize_agent(0,st)
def pos():return sim.get_agent(0).get_state().position
reset()
if __name__=='__main__':
    print(pos());Image.fromarray(sim.get_sensor_observations()['rgb']).save(f'frame{pos()[2]}.png')
    for i in range(23):sim.step('move_forward')
    print(pos());Image.fromarray(sim.get_sensor_observations()['rgb']).save(f'frame{pos()[2]}.png');sim.close()

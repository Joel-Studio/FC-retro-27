const assert = require('node:assert/strict');
const poses = require('../js/rig2d-poses.js');
global.window = global;
global.fetch = async () => ({json:async()=>({players:{demo:{}}})});
global.Rig2DPoses = poses;
global.RUT = {RigView:{on:true,state:()=>2,model:()=>({})}};
global.Rig2D = {bake:(m,pose,opts)=>({canvas:{pose,opts},ox:0,oy:0})};
require('../js/rig2d-game.js');
setImmediate(()=>{
  const player={card:{baseId:'demo'},cool:{}};
  const draw=(anim,t,yaw=0,time=0)=>RUT.Rig2DGame.sprite(player,{},anim,t,yaw,1,time);
  assert.equal(Math.abs(draw('idle',0,4*Math.PI).opts.yaw),0);
  assert.equal(draw('idle',0,Math.PI/16).opts.yaw,Math.PI/16);
  assert.equal(draw('tackle',.42).pose.plant,'leftBoot');
  assert.equal(draw('tackle_m',.42).pose.plant,'rightBoot');
  player.cool.kick=.35;
  assert.deepEqual(draw('shot',.42).pose.rot,poses.get('shoot',.5,{}).rot);
  assert.deepEqual(draw('shot',1).pose.rot,poses.get('shoot',1,{}).rot);
  player.cool.kick=0;
  const walk=draw('walk',.25).pose;
  const start=draw('sprint',.25,0,.1).pose.rot; for(const joint in walk.rot) assert.ok(Math.abs(start[joint]-walk.rot[joint])<1e-8);
  assert.deepEqual(draw('sprint',.25,0,.3).pose.rot,poses.get('sprint',.25,{}).rot);
  assert.ok(draw('dive_hi',.22).pose.air>draw('dive_lo',.22).pose.air);
  assert.deepEqual(draw('dive_hi',1).pose.rot,poses.get('gk-ready',0,{}).rot);
  assert.equal(RUT.Rig2DGame.stats.fails,0);
  console.log('PASS motion bridge');
});



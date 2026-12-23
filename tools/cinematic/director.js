// Injected only in a private, rebuilt copy of URBAN HAVOC v14.2.2.
let uhCinemaCamera = null;
if (new URLSearchParams(location.search).get('reel') === '1' &&
    new URLSearchParams(location.search).has('test') && window.__UH_TEST_SANDBOX === true &&
    ['127.0.0.1','localhost'].includes(location.hostname)) {
  let stagedEnemies=[], currentShot=null;
  const active=()=>walker||s;
  function resetPose(p,x,z,yaw,alt=0) {
    let g=Terrain.surface(x,z,0);
    Object.assign(p,{x,z,y:g+alt,groundY:g,yaw,v:0,actual:0,steer:0,slideX:0,slideZ:0,slip:0,hit:0});
    if(arcade)Object.assign(arcade,{y:g+alt,vy:0,pitch:0,flight:null,drift:null,boost:false});
    camera=null;camYaw=yaw;SmoothSim.clear();
  }
  function findVehicle(id) {
    const cand=vehicles.filter(v=>Vehicles.classes[v.classId].id===id && Math.hypot(v.x+1840,v.z+1840)<300);
    if(!cand.length)throw Error('Missing military vehicle '+id);
    return cand[0];
  }
  function stageBoard(id) {
    let c=findVehicle(id);
    if(Vehicles.classes[c.classId].air)Air.restore(c);
    c.v=c.actual=0;
    let offsets=[[3.5,0],[-3.5,0],[0,4],[0,-4],[5,0],[-5,0]];
    for(let [dx,dz] of offsets) {
      let w=Pedestrian.spawn(c.x+dx,c.z+dz,Math.atan2(dx,dz));
      if(!Pedestrian.blocked(w.x,w.z,world.boxes,[],null,w.groundY)&&Vehicles.nearest(w,vehicles,world.boxes)===c){
        walker=w;root.dataset.activity='walk';traffic.parked=vehicles.slice();camera=null;SmoothSim.clear();return c;
      }
    }
    throw Error('No safe boarding position '+id);
  }
  function board(id) {
    interactionCooldown=0;interact();
    if(walker||Vehicles.classes[s.classId].id!==id)throw Error('Boarding failed for '+id);
    SmoothSim.clear();
  }
  function setup(q) {
    if(mode!=='PLAYING')throw Error('Not in gameplay: '+mode);
    currentShot=q; k={};held.clear(); Combat.P.hp=100;Combat.P.down=false;Combat.P.dead=0;
    for(let e of stagedEnemies){let i=Combat.enemies.indexOf(e);if(i>=0)Combat.enemies.splice(i,1);}stagedEnemies=[];
    if(q.kind==='gate'){
      walker=null;root.dataset.activity='drive';s=vehicles[0];Vehicles.configure(s,Vehicles.byId('mil_apc').index);
      resetPose(s,-1840,-1668,0);s.v=s.actual=15;traffic.parked=vehicles.filter(v=>v!==s);
      arcade.capacity=s.nitro;arcade.nitro=s.nitro;
    }else if(q.kind==='board'){
      stageBoard(q.vehicle);
    }else if(q.kind==='heli'){
      if(walker||Vehicles.classes[s.classId].id!=='heli_mil'){stageBoard('heli_mil');board('heli_mil');}
      Air.init(s);resetPose(s,-1775,-1795,Math.PI);s.sp=0;
    }else if(q.kind==='jet'){
      if(walker||Vehicles.classes[s.classId].id!=='falcon_jet'){stageBoard('falcon_jet');board('falcon_jet');}
      // Cut ahead to a runway roll; actual Air.step handles the takeoff/flight.
      Air.init(s);resetPose(s,-235,2058,-Math.PI/2);s.sp=66;s.thr=1;s.v=s.actual=66;
    }else if(q.kind==='tank'){
      if(walker||Vehicles.classes[s.classId].id!=='tank'){stageBoard('tank');board('tank');}
      resetPose(s,-1840,-1660,Math.PI);s.v=s.actual=13;
      for(let z of [-1639,-1618,-1596]){let e=Combat.makeEnemy('sniper',-1840,z,null);if(e){e.state='combat';e.contract=true;e.alert=true;e.T={...Combat.TYPES.sniper,sp:0};stagedEnemies.push(e);}}
    }else if(q.kind==='sky'){
      let jet=vehicles.find(v=>Vehicles.classes[v.classId].id==='falcon_jet');if(!jet)throw Error('Missing jet');s=jet;walker=null;root.dataset.activity='drive';traffic.parked=vehicles.filter(v=>v!==s);Air.init(s);resetPose(s,-350,100,-Math.PI/2,170);
      s.fly=true;s.sp=105;s.thr=.65;s.v=s.actual=105;
    }else throw Error('Unknown shot '+q.kind);
    uhCinemaCamera={...q.camera,t:0};camera=null;SmoothSim.clear();return state();
  }
  function drive(t){
    let q=currentShot;k={};held.clear();uhCinemaCamera.t=t;
    if(q.kind==='gate')k.forward=true;
    if(q.kind==='board'&&t>=q.boardAt&&walker)board(q.vehicle);
    if(q.kind==='heli'){k.handbrake=true;k.forward=t>1.35;}
    if(q.kind==='jet'){k.forward=true;k.handbrake=t<3.5;}
    if(q.kind==='tank')k.forward=true;
    if(q.kind==='sky'){k.forward=true;k.left=t>1.0;}
  }
  function state(){
    return {mode,sandbox:window.__UH_TEST_SANDBOX===true,vehicle:walker?'foot':Vehicles.classes[s.classId].id,
      x:active().x,z:active().z,y:active().y||0,alt:walker?0:(s.y||0)-(s.groundY||0),speed:Math.abs(active().actual||0),fly:!!s.fly,
      gate:City.barricades[1].broken,targets:stagedEnemies.length,hits:stagedEnemies.filter(e=>e.state==='dead').length,
      damaged:stagedEnemies.filter(e=>e.hp<e.max).length, quality:TierSys.resolved()};
  }
  window.__UH_CINEMA={
    ready:()=>!!world&&!!r&&mode==='MENU',
    start(preset){if(mode!=='MENU')throw Error('Expected menu');TierSys.choose(preset);settings.adaptive=false;settings.perf=false;settings.musicVolume=0;begin('free');root.classList.add('zen');return state();},
    setup,drive,state
  };
}

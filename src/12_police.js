// URBAN HAVOC v0.10 Master — Tactical A* 5-Star Police Pursuit (Branch A AI + Branch B Units & Gadgets)
const Police=(()=>{
 const EQUIP=['PULSE BATON','EMP STUNNER'];
 const wa=a=>Math.atan2(Math.sin(a),Math.cos(a)),cl=Physics.clamp;
 const copShape={h:1.4,r:1.1};
 function create(){
  return {stars:0,heat:0,peak:0,escapeTime:0,bust:0,grace:0,units:[],queue:[],dispatched:false,lkp:null,unseen:0,searching:false,knownVeh:null,plateClean:false,senseT:0,spawnCd:0,flash:0,equipIdx:0,empCd:0,batonCd:0,lastEscapeReward:0,pursuitTime:0,closestDist:999,closestCop:null};
 }

 function addHeat(p,amount,notify){
  if(p.grace>0)return;
  p.heat=Math.min(500,p.heat+amount);
  let target=p.heat>=380?5:p.heat>=270?4:p.heat>=175?3:p.heat>=95?2:p.heat>=35?1:0;
  if(target>p.stars){
   p.stars=target;p.peak=Math.max(p.peak,p.stars);p.escapeTime=0;
   if(notify)notify('WANTED LEVEL '+p.stars+' ★ — EVADE HARBOUR POLICE!','bad');
  }
 }

 function clear(p){p.queue=[];p.dispatched=false;p.lkp=null;p.unseen=0;p.searching=false;p.knownVeh=null;p.plateClean=false;p.stars=0;p.heat=0;p.peak=0;p.escapeTime=0;p.bust=0;p.units.length=0;p.pursuitTime=0;p.closestDist=999;p.closestCop=null;}

 function spawnUnit(p,target,boxes,trafficCars=[]){
  for(let tries=0;tries<6;tries++){
   let ang=(typeof Wanted!=='undefined')?Wanted.precinctAngle(target)+(Math.random()-.5)*1.1:Math.random()*Math.PI*2,dist=(typeof Wanted!=='undefined')?110+Math.random()*70:72+Math.random()*54;
   let x=cl(target.x+Math.cos(ang)*dist,-2950,2950);
   let z=cl(target.z+Math.sin(ang)*dist,-2950,2950);
   let near=Navigation.nearest({x,z});
   if(near){x=near.x;z=near.z;}
   let y=Terrain.surface(x,z,0);
   if(Physics.collides(x,z,0,boxes,copShape,y))continue;
   let isSuv=p.stars>=3&&p.units.length%2===1;
   let u={
    id:'cop-'+Math.floor(Math.random()*1e6),classId:isSuv?22:21,
    x,z,y,yaw:Math.atan2(-(target.x-x),-(target.z-z)),
    v:12,vx:0,vz:0,omega:0,recover:0,mass:isSuv?2350:1780,hp:isSuv?140:100,
    maxV:isSuv?32:37+p.stars*2.6,stunned:0,wheelAngle:0,
    route:null,routeT:Math.random(),stuck:0,total:0,rev:0,dead:false,deadT:0,hitCd:0,shape:copShape
   };
   if(Traffic.colliding(u,[...trafficCars,...p.units,target]))continue;
   p.units.push(u);return true;
  }
  return false;
 }

 function useEquipment(p,walker,activeCar,wallet,notify){
  let item=EQUIP[p.equipIdx];
  if(item==='EMP STUNNER'){
   if(p.empCd>0){notify('EMP RECHARGING ('+Math.ceil(p.empCd)+'s)','info');return false;}
   p.empCd=12;let hit=0;
   for(let u of p.units)if(!u.dead&&Math.hypot(u.x-walker.x,u.z-walker.z)<34){u.stunned=6.5;u.v=0;hit++;}
   notify(hit?'EMP PULSE! '+hit+' PURSUIT UNIT(S) DISABLED':'EMP PULSE FIRED (NO UNITS IN RANGE)','good');
   return true;
  }
  if(p.batonCd>0)return false;
  p.batonCd=1.0;let hits=0;
  for(let u of p.units)if(!u.dead&&Math.hypot(u.x-walker.x,u.z-walker.z)<6.8){u.stunned=2.5;u.hp-=35;u.v=0;hits++;}
  notify(hits?'PULSE BATON HIT! UNIT STAGGERED':'ARCADE PULSE SWING','good');
  return true;
 }

 function aim(u,t,dt){
  u.routeT-=dt;
  let d=Navigation.dist(u,t);
  if(d<28&&Navigation.swept(u,t)){u.route=null;return t;}
  if(u.routeT<=0||!Number.isFinite(u.routeT)){
   let rt=Navigation.route(u,t);
   u.route=rt.blocked?null:rt.points.slice();
   u.routeT=1.1+Math.random()*.6;
  }
  while(u.route&&u.route.length>1&&Navigation.dist(u,u.route[0])<9)u.route.shift();
  return u.route&&u.route.length?u.route[0]:t;
 }

 function step(p,target,boxes,dt,wallet,notify,survivalMode=false,traffic=null,particles=null){
  p.empCd=Math.max(0,p.empCd-dt);p.batonCd=Math.max(0,p.batonCd-dt);p.grace=Math.max(0,p.grace-dt);p.flash=p.stars>0?1:0;
  if(Terrain.district(target.x,target.z)==='Military'&&p.stars<3)addHeat(p,120*dt,notify);
  if(survivalMode){
   p.pursuitTime+=dt;
   let minStars=Math.min(5,2+Math.floor(p.pursuitTime/28));
   if(p.stars<minStars)addHeat(p,120,notify);
  }
  if(p.stars<=0){p.heat=Math.max(0,p.heat-8*dt);p.units.length=0;p.closestDist=999;p.closestCop=null;return {closestDist:999,closestPos:null,busted:false};}

  let maxUnits=Math.min(5,p.stars+(p.stars>=3?1:0)),tCars=traffic?.cars||[],parked=traffic?.parked||[];
  p.spawnCd-=dt;
  let alive=p.units.filter(u=>!u.dead&&!u.block).length;
  if(alive+p.queue.length<maxUnits&&p.escapeTime<2&&p.spawnCd<=0){p.queue.push({t:p.dispatched?1.2+Math.random()*1.4:3.2+Math.random()*1.2});if(!p.dispatched){p.dispatched=true;if(notify)notify('POLICE DISPATCH · '+(typeof Wanted!=='undefined'?Wanted.precinctName(target):'PRECINCT')+' SENDING UNITS','info');}p.spawnCd=survivalMode?2.0:2.8;}
  for(let qi=p.queue.length-1;qi>=0;qi--){let q=p.queue[qi];q.t-=dt;if(q.t<=0){p.queue.splice(qi,1);spawnUnit(p,target,boxes,tCars);}}
  if(typeof Wanted!=='undefined')Wanted.sense(p,target,dt,notify);

  let closestDist=999,closestPos=null,closestCop=null,close=0,pv=Math.abs(target.actual||0);
  for(let i=p.units.length-1;i>=0;i--){
   let u=p.units[i];u.hitCd=Math.max(0,u.hitCd-dt);
   if(u.dead){
    u.deadT-=dt;u.v*=.96;
    if(particles&&particles.length<44&&Math.random()<.22)particles.push({x:u.x,y:(u.y||0)+1.0,z:u.z,vx:0,vz:0,vy:.9,life:.6,spark:false});
    if(u.deadT<=0)p.units.splice(i,1);
    continue;
   }
   let dist=Math.hypot(target.x-u.x,target.z-u.z);
   if(dist<closestDist){closestDist=dist;closestCop=u;closestPos=[u.x,(u.y||0)+1.5,u.z];}
   if(dist>(survivalMode?210:290)||u.total>8){p.units.splice(i,1);continue;}
   if(u.stunned>0){u.stunned-=dt;u.v*=Math.exp(-dt*5);continue;}

   if(u.recover>0){
    u.recover-=dt;
    let nx=u.x+u.vx*dt,nz=u.z+u.vz*dt,ny=Terrain.surface(nx,nz,u.y||0);
    if(!Physics.collides(nx,nz,u.yaw,boxes,copShape,ny)){u.x=nx;u.z=nz;u.y=ny;}else{u.vx*=-.2;u.vz*=-.2;}
    let ya=u.yaw+u.omega*dt;if(!Physics.collides(u.x,u.z,ya,boxes,copShape,u.y||0))u.yaw=ya;
    let dm=Math.exp(-dt*2.2);u.vx*=dm;u.vz*=dm;u.omega*=dm;u.v=Math.hypot(u.vx,u.vz);
    if(u.recover<=0){u.v=Math.min(u.v,8);u.vx=u.vz=u.omega=0;}
   }else if(!u.block){
    let chase=target;
    if(!p.searching&&!target.onFoot&&dist>18&&pv>5){
     let lead=Math.min(38,dist*.44,pv*(i%2?1.3:.65)),fx=-Math.sin(target.yaw),fz=-Math.cos(target.yaw);
     let q={x:target.x+fx*lead,z:target.z+fz*lead,y:target.y};
     if(Navigation.swept(target,q))chase=q;
    }
    let wp=aim(u,(p.searching&&typeof Wanted!=='undefined')?Wanted.searchPoint(p,u,dt):chase,dt),dx=wp.x-u.x,dz=wp.z-u.z,err=wa(Math.atan2(-dx,-dz)-u.yaw);
    if(u.rev>0){
     u.rev-=dt;u.v=-5.5;u.yaw+=cl(-err,-1,1)*1.5*dt;
     let nx=u.x-Math.sin(u.yaw)*u.v*dt,nz=u.z-Math.cos(u.yaw)*u.v*dt,ny=Terrain.surface(nx,nz,u.y||0);
     if(!Physics.collides(nx,nz,u.yaw,boxes,copShape,ny)){u.x=nx;u.z=nz;u.y=ny;}
     if(u.rev<=0){u.v=0;u.stuck=0;}
    }else{
     let rate=Math.min(2.7,20/Math.max(u.v,5)),nyYaw=u.yaw+cl(err*3,-1,1)*rate*dt;
     if(!Physics.collides(u.x,u.z,nyYaw,boxes,copShape,u.y||0))u.yaw=nyYaw;
     let tv=u.maxV*(1-Math.min(.68,Math.abs(err)*.55));
     if(dist<11)tv=Math.max(9,Math.min(u.maxV,pv+(dist<6?6:2)));
     u.v+=cl(tv-u.v,-26*dt,12*dt);
     let nx=u.x-Math.sin(u.yaw)*u.v*dt,nz=u.z-Math.cos(u.yaw)*u.v*dt,ny=Terrain.surface(nx,nz,u.y||0);
     if(Physics.collides(nx,nz,u.yaw,boxes,copShape,ny)||Traffic.colliding({...u,x:nx,z:nz,y:ny},parked)){u.v*=.35;u.stuck+=dt;u.total+=dt;}
     else{u.x=nx;u.z=nz;u.y=ny;u.stuck=Math.max(0,u.stuck-dt*.6);}
     if(u.stuck>1.05)u.rev=.9;
    }
   }

   u.wheelAngle=(u.wheelAngle+u.v*dt/.36)%(Math.PI*2);
   // Cop vs Traffic impulse & damage
   let o=Traffic.colliding(u,tCars);
   if(o){Traffic.impulse(u,o,boxes,null,[u,...tCars]);if(u.hitCd<=0&&(u.lastImpact||0)>6){u.hp-=u.lastImpact*1.2;u.hitCd=.4;}}
   // Cop vs Cop separation
   for(let b of p.units)if(b!==u&&!b.dead&&Math.hypot(b.x-u.x,b.z-u.z)<3.1){
    let sdx=u.x-b.x,sdz=u.z-b.z,sn=Math.hypot(sdx,sdz)||1,snx=u.x+sdx/sn*.07,snz=u.z+sdz/sn*.07;
    if(!Physics.collides(snx,snz,u.yaw,boxes,copShape,u.y||0)){u.x=snx;u.z=snz;}
   }
   // Cop vs Player vehicle impulse, ramming damage & takedowns
   if(!target.onFoot){
    let h=Traffic.colliding(target,[u]);
    if(h){
     let imp=Traffic.impulse(target,u,boxes,target,[target,...p.units]);
     if(u.hitCd<=0&&imp>0){
      let cl2=Math.max(u.lastImpact||0,target.lastImpact||0);
      u.hp-=Math.max(0,cl2-4)*3.2;
      u.hitCd=.45;if(cl2>6)addHeat(p,14,notify);
     }
    }
   }
   if(u.hp<=0){
    u.dead=true;u.deadT=3;u.v=0;
    if(wallet)wallet.awardMode(50,0,40,'takedown',1);
    if(notify)notify('UNIT DOWN! +50 COINS · +40 XP','good');
    addHeat(p,24,notify);
   }
   if(dist<8.0)close++;
  }
  p.closestDist=closestDist;p.closestCop=closestCop;

  {
   if(close&&pv<3.5)p.bust+=dt*(close>1?1.4:1);else p.bust=Math.max(0,p.bust-dt*1.5);
   if(p.bust>=3.2){
    if(notify)notify('BUSTED · PURSUIT OVER','bad');
    if(survivalMode)return {closestDist,closestPos,busted:true};
    clear(p);p.grace=6;return {closestDist:999,closestPos:null,busted:true};
   }
   if(survivalMode)return {closestDist,closestPos,busted:false};
   if(closestDist>85||!p.units.some(u=>!u.dead)){
    p.escapeTime+=dt*(p.plateClean?2:1)*(p.searching&&p.unseen>6?1.5:1);
    if(p.escapeTime>=10){
     let reward=Math.min(750,p.peak*150);p.lastEscapeReward=reward;
     if(wallet)wallet.awardPursuit(reward,p.peak);
     if(notify)notify('PURSUIT EVADED! +'+reward+' COINS · +'+(p.peak*60)+' XP','good');
     clear(p);p.grace=4;
    }
   }else p.escapeTime=Math.max(0,p.escapeTime-dt*1.5);
  }
  return {closestDist,closestPos,busted:false};
 }
 return {EQUIP,create,addHeat,clear,useEquipment,step};
})();
if(typeof module!=='undefined')module.exports=Police;



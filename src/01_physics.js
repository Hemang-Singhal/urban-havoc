// URBAN HAVOC v0.06 — Deterministic arcade physics preserving v0.05 steering & drifting,
// extended for 6x6 km world bounds, terrain elevation, slopes, motorcycles and vehicle health.
const Physics=(()=>{
 const DT=1/60, MAX=160/3.6, REV=25/3.6, BOUND=3600;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const spawn=()=>({
  x:3.7,z:54,y:0,groundY:0,yaw:0,v:0,steer:0,roll:0,pitch:0,bikeLean:0,
  hit:0,distance:0,contacts:0,actual:0,load:0,brakeHold:0,
  slip:0,sIn:0,grip:16,driftAngle:0,yawRate:0,
  hp:100,maxHp:100,durability:1,isMoto:false,slideX:0,slideZ:0,impactSpin:0
 });
 const indexes=new WeakMap();
 function nearby(boxes,x,z,r){
  if(!boxes||boxes.length<24)return boxes||[];
  let grid=indexes.get(boxes);
  if(!grid){
   grid=new Map();
   for(let b of boxes){
    for(let i=Math.floor(b[0]/30);i<=Math.floor(b[2]/30);i++){
     for(let j=Math.floor(b[1]/30);j<=Math.floor(b[3]/30);j++){
      let key=i+','+j;
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push(b);
     }
    }
   }
   indexes.set(boxes,grid);
  }
  let out=[];
  for(let i=Math.floor((x-r)/30);i<=Math.floor((x+r)/30);i++){
   for(let j=Math.floor((z-r)/30);j<=Math.floor((z+r)/30);j++){
    let a=grid.get(i+','+j);
    if(a)out.push(...a);
   }
  }
  return out;
 }
 function collides(x,z,yaw,boxes,shape,curY=0){
  let candidates=nearby(boxes,x,z,shape?shape.h+shape.r+1:2.6);
  const offsets=shape?[-shape.h,0,shape.h]:[-1.34,0,1.34];
  const r=shape?shape.r:1.06;
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  for(const off of offsets){
   const px=x-sin*off,pz=z-cos*off;
   if(Math.abs(px)>BOUND-r||Math.abs(pz)>BOUND-r)return true;
   for(const b of candidates){
    if(b.length>=6&&(curY>=b[5]-0.25||curY+1.4<=b[4]))continue;
    let dx=px-clamp(px,b[0],b[2]),dz=pz-clamp(pz,b[1],b[3]);
    if(dx*dx+dz*dz<r*r)return true;
   }
  }
  return false;
 }
 function step(s,k,boxes,dt=DT){
  const v0=s.v;
  const up=!!k.forward,down=!!k.back;
  if(s.raceBoostT>0)s.raceBoostT=Math.max(0,s.raceBoostT-dt);
  const base=MAX*(s.speedFactor||1),overB=(s.raceBoostT||0)>0,cap=base*(overB?1.44:k.boost?1.34:1),accel=s.accelFactor||1,wasOver=s.v>base;
  const demand=up!==down?(up?1:-1):0;
  let slopeGrad=0;
  if(typeof Terrain!=='undefined'){
   const h0=Terrain.surface(s.x,s.z,s.y||0);
   const fx=s.x-Math.sin(s.yaw)*2.2,fz=s.z-Math.cos(s.yaw)*2.2;
   const h1=Terrain.surface(fx,fz,s.y||0);
   if(Math.abs(h1-h0)<2.2)slopeGrad=clamp((h1-h0)/2.2,-0.32,0.32);
  }
  if(demand){
   if(s.v*demand<-.001){
    s.v+=demand*Math.min(Math.abs(s.v),13.8*(s.brakeFactor||1)*dt);
    s.brakeHold=.16;
   }else if(s.brakeHold>0){
    s.brakeHold=Math.max(0,s.brakeHold-dt);
    s.v=0;
   }else{
    s.v+=demand*(demand>0?8.3*accel*(overB?2.15:k.boost?1.78:1)*(1-.75*Math.max(0,s.v)/cap):4.7*accel)*dt;
   }
  }else{
   s.brakeHold=0;
   let drag=(.38+.023*Math.abs(s.v)+.0011*s.v*s.v)*dt;
   s.v=Math.sign(s.v)*Math.max(0,Math.abs(s.v)-drag);
  }
  if(Math.abs(slopeGrad)>0.015)s.v-=slopeGrad*5.2*dt;
  s.load+=(Number(up&&!down)-s.load)*(1-Math.exp(-dt*8));
  if(s.v>cap&&!k.boost&&!overB&&wasOver)s.v=Math.max(cap,s.v-8*dt);
  else s.v=Math.min(cap,s.v);
  if(k.drift)s.v*=Math.exp(-dt*.28);
  s.v=Math.max(-REV,s.v);

  // Unified v7.0 handling: v6.8 weight-transfer + wall-alignment + v6.6 comfort assist & analog steering
  const av=Math.abs(s.v),rawIn=(typeof k.steerAxis==='number'&&Math.abs(k.steerAxis)>0.01)?clamp(k.steerAxis,-1,1):(Number(!!k.left)-Number(!!k.right)),steerF=s.steerFactor||1,gripF=s.gripFactor||1;
  const assist=k.assist!==false;
  const input=assist?(rawIn*(1-Math.min(0.24,av/115))):rawIn;
  const drift=!!k.drift&&av>5&&!s.isMoto;
  s.steer+=(input*.5*steerF/(1+av*.05)-s.steer)*(1-Math.exp(-dt*13));
  const rate=(Math.abs(input)<0.05||Math.sign(input)!==Math.sign(s.sIn||0))?(assist?10.5:9.2):(drift?7.2:(assist?4.5:5.0));
  s.sIn=(s.sIn||0)+clamp(input-(s.sIn||0),-rate*dt,rate*dt);
  const loose=typeof Terrain!=='undefined'&&['Forest','Countryside'].includes(Terrain.district(s.x,s.z));
  let brakeDemand=demand*s.v<0?1:0;
  let lateralReserve=Math.sqrt(1-.42*brakeDemand)*(loose?.82:1);
  if(loose)s.v*=Math.exp(-.024*dt);
  const aLat=(drift?24:21)*lateralReserve*gripF*(s.isMoto?1.22:1),kMax=Math.min((s.isMoto?.27:.215)*steerF,aLat/Math.max(av*av,1));
  let vf=s.v,vs=s.slip||0,yawRate=s.sIn*kMax*vf*(drift?1.5:1);
  if(drift)yawRate+=-(vs/Math.max(Math.abs(vf),5))*.8;
  else if(assist&&Math.abs(vs)>2.2&&av>6)yawRate-=clamp(vs*0.09,-0.65,0.65);
  yawRate=clamp(yawRate,-2.85,2.85);
  const dpsi=yawRate*dt,cs=Math.cos(dpsi),sn=Math.sin(dpsi);
  let nvf=vf*cs-vs*sn,nvs=vs*cs+vf*sn;
  const braking=demand!==0&&s.v*demand<-.001&&av>8;
  s.brakeLoad=(s.brakeLoad||0)+((braking?1:0)-(s.brakeLoad||0))*(1-Math.exp(-dt*7));
  const powerSlide=(up&&!down&&av>12&&Math.abs(s.sIn||0)>.65)?.94:1;
  const gTarget=(drift?.65:16)*gripF*(loose?.73:1)*(drift?1:(1-.2*s.brakeLoad*Math.min(1,Math.abs(s.sIn||0)))*powerSlide);
  s.grip=s.grip||16;
  s.grip+=(gTarget-s.grip)*(1-Math.exp(-dt*(gTarget<s.grip?30:5)));
  const before=nvs;
  nvs*=Math.exp(-dt*s.grip);
  nvf-=Math.sign(nvf||1)*Math.abs(before-nvs)*.1;
  if(drift&&up&&!down)nvf+=Math.abs(nvs)*.55*dt;
  const lim=1.4*Math.abs(nvf)+1;
  nvs=clamp(nvs,-lim,lim);
  s.v=nvf;
  s.slip=Math.abs(nvs)<.01?0:nvs;
  s.driftAngle=Math.atan2(Math.abs(s.slip),Math.max(.1,Math.abs(s.v)));
  s.yawRate=yawRate;
  const targetLean=s.isMoto?clamp(-yawRate*0.36,-0.58,0.58):clamp(yawRate*av*0.0038,-0.11,0.11);
  s.bikeLean=(s.bikeLean||0)+(targetLean-(s.bikeLean||0))*(1-Math.exp(-dt*10));
  s.roll=s.bikeLean;

  const ny=s.yaw+dpsi;
  const vx=-Math.sin(ny)*s.v+Math.cos(ny)*s.slip;
  const vz=-Math.cos(ny)*s.v-Math.sin(ny)*s.slip;
  let nx=s.x+vx*dt,nz=s.z+vz*dt;
  const ox=s.x,oz=s.z,curY=s.y||0;
  let impact=false;
  if(!collides(nx,nz,ny,boxes,s.shape,curY)){
   s.x=nx;s.z=nz;s.yaw=ny;
  }else{
   impact=true;
   const canX=Math.abs(nx-s.x)>1e-6&&!collides(nx,s.z,ny,boxes,s.shape,curY);
   const canZ=Math.abs(nz-s.z)>1e-6&&!collides(s.x,nz,ny,boxes,s.shape,curY);
   const impactSpd=Math.abs(s.actual||s.v);
   let slid=0,sdx=0,sdz=0;
   const fric=(mx,mz)=>{let vm=Math.hypot(vx,vz)||1,sm=Math.hypot(mx,mz)||1,c=clamp((vx*mx+vz*mz)/(vm*sm),-1,1),ang=Math.acos(c),baseF=s.hit>0?.97:.65,kk=clamp(ang/.6,.1,1);s.v*=1-(1-baseF)*kk;};
   if(canX&&(!canZ||Math.abs(nx-s.x)>Math.abs(nz-s.z))){sdx=nx-s.x;fric(sdx,0);s.x=nx;s.yaw=ny;slid=1;}
   else if(canZ){sdz=nz-s.z;fric(0,sdz);s.z=nz;s.yaw=ny;slid=1;}
   else{s.v=(impactSpd>6&&s.hit<=0)?-Math.sign(s.v||1)*Math.min(Math.abs(s.v)*.2,4.5):0;}
   if(slid&&Math.abs(s.v)>2){
    let ty=Math.atan2(-sdx,-sdz)+(s.v<0?Math.PI:0),dy=Math.atan2(Math.sin(ty-s.yaw),Math.cos(ty-s.yaw)),adj=clamp(dy*.2,-.06,.06);
    if(Math.abs(dy)<1.2&&!collides(s.x,s.z,s.yaw+adj,boxes,s.shape,curY))s.yaw+=adj;
   }
   s.slip=(s.slip||0)*.45;
   if(impactSpd>1.2&&s.hit<=0){
    s.contacts++;s.hit=.24;
   }
  }
  const travelled=Math.hypot(s.x-ox,s.z-oz);
  s.distance+=travelled;
  s.actual=travelled/dt*(s.v<0?-1:1);
  if(!travelled&&impact)s.actual=0;
  s.yaw=Math.atan2(Math.sin(s.yaw),Math.cos(s.yaw));
  s.hit=Math.max(0,s.hit-dt);
  {const aLong=clamp((s.v-v0)/dt,-16,12),tp=clamp(aLong*.0042,-.055,.05);
   s.suspV=(s.suspV||0)+((tp-(s.squat||0))*110-(s.suspV||0)*13)*dt;
   s.squat=clamp((s.squat||0)+s.suspV*dt,-.12,.1);}
  return s;
 }
 function gear(v){return v<-.15?'R':Math.abs(v)<.15?'N':'D'+Math.min(6,1+Math.floor(v/8.5));}
 return {DT,MAX,REV,BOUND,spawn,step,collides,gear,clamp,nearby};
})();
if(typeof module!=='undefined')module.exports=Physics;



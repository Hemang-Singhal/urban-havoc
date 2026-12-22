// URBAN HAVOC v0.06 — Main Application, Live 3D Menu & Garage, 9 Cameras, Weather, Police & 7 Modes
(()=>{'use strict';
 const $=id=>document.getElementById(id), canvas=$('view'), root=$('app');
 const qualities={
  Ultra: {scale:1.0,dpr:1.5, pixels:3800000,far:1060,fog:.0014,lod:340,wheel:36,rainN:0,shadow:3072,defShadows:true,defBloom:true,defPbr:true}
 };
 
 const makeDefaultSettings=()=>{const mob=document.documentElement.classList.contains('mob');return {
  quality:'Ultra',weather:'day',
  volume:.55,muted:false,diagnostics:false,chevrons:true,
  shadows:true,bloom:!mob,pbr:true,perf:false,
  shake:.25,engineVolume:1,effectsVolume:.8,musicVolume:.45,density:mob?16:22,adaptive:true,driveAssist:true,touchPad:mob,showHints:false,tier:'auto',autoTier:null,contrast:false
 };};
 let settings=makeDefaultSettings();
 try{
  const a=JSON.parse(localStorage.getItem('uh.settings.v9')||localStorage.getItem('uh.settings.v8')||'null');
  if(a){
   settings.quality='Ultra';
   for(let k2 of ['volume','shake','engineVolume','effectsVolume','musicVolume'])if(Number.isFinite(a[k2]))settings[k2]=Physics.clamp(a[k2],0,1);
   settings.weather='day';
   for(let k2 of ['muted','diagnostics','chevrons','adaptive','shadows','bloom','pbr','perf','driveAssist','touchPad','showHints','contrast'])if(typeof a[k2]==='boolean')settings[k2]=a[k2];
   if(['auto','low','balanced','high','ultra'].includes(a.tier))settings.tier=a.tier;
   if(['low','balanced','high','ultra'].includes(a.autoTier))settings.autoTier=a.autoTier;
   if([16,22,30].includes(a.density))settings.density=a.density;
  }
 }catch(e){console.warn('UH:',e&&e.message);}

 function persist(){
  try{localStorage.setItem('uh.settings.v9',JSON.stringify(settings));$('storage').textContent='Settings saved locally.';}
  catch(err){console.warn('UH:',err&&err.message);$('storage').textContent='Session-only settings; storage unavailable.';}
 }

 let storage=null;try{storage=localStorage;}catch(e){console.warn('UH:',e&&e.message);}
 const wallet=Missions.wallet(storage);
  let wrongWayT=0,wrongWayLast=0;
  const BestTimes=(()=>{
   const KEY='uh.best.v1';let d={};
   try{let old=JSON.parse(localStorage.getItem(KEY)||'{}');if(!wallet.state.records&&old&&typeof old==='object')d=Object.fromEntries(Object.entries(old).filter(([k,v])=>/^(street|ops):/.test(k)&&Number.isFinite(v)&&v>0));}catch{}
   function sync(){d=wallet.state.records??d;wallet.state.records=d;wallet.markDirty();}
   sync();
   const get=id=>(Number.isFinite(d[id])&&d[id]>0)?d[id]:0;
   function record(id,secs){
    if(!Number.isFinite(secs)||secs<=0)return {best:get(id),isNew:false,prev:0};
    secs=Math.max(.1,Math.round(secs*10)/10);const prev=get(id),isNew=!prev||secs<prev;
    if(isNew){d[id]=Math.round(secs*10)/10;wallet.save();}
    return {best:get(id),isNew,prev};
   }
   const tag=r=>r.isNew?(r.prev?' \u2605 NEW BEST (was '+r.prev.toFixed(1)+'s)':' \u2605 FIRST TIME SET'):(r.best?' \u00b7 BEST '+r.best.toFixed(1)+'s':'');
   const info=(r,secs)=>({isNew:!!r.isNew,best:r.best,prev:r.prev||0,time:secs});
   const forget=id=>{if(Object.prototype.hasOwnProperty.call(d,id)){delete d[id];wallet.save();}};
   return {sync,get,record,tag,info,forget};
  })();
  function racingNow(){return !!(isAnyRaceActive()||(typeof RaceProps!=='undefined'&&RaceProps.active));}

 // Dirty-checked HUD cache: avoids redundant DOM writes every frame
 const HUD=(()=>{
  const txt=new Map(),wid=new Map(),hid=new Map(),cls=new Map();
  return {
   txt(id,val){let s=String(val);if(txt.get(id)===s)return;txt.set(id,s);let e=$(id);if(e)e.textContent=s;},
   w(id,pct){let s=pct.toFixed(1)+'%';if(wid.get(id)===s)return;wid.set(id,s);let e=$(id);if(e)e.style.width=s;},
   hide(id,v){let b=!!v;if(hid.get(id)===b)return;hid.set(id,b);let e=$(id);if(e)e.hidden=b;},
   cls(id,c,on){let k=id+':'+c,b=!!on;if(cls.get(k)===b)return;cls.set(k,b);let e=$(id);if(e)e.classList.toggle(c,b);},
   stats:()=>({cached:txt.size+wid.size+hid.size+cls.size})
  };
 })();

 let r,world,sky,shadow,trafficShadow,signalMeshes,markerMesh,arrowMesh,passengerMesh,chevronMesh,sparkMesh,dustMesh,hubMesh,arcadeMeshes,brakeTaxi,motoRiderMesh,driverSeatMesh,fareSeatMesh,birdMesh,personMeshes;
 let garageFloorMesh,wheelMeshes={},vehicleBodyCache=new Map(),parkedCache=new Map(),trafficMeshes,brakeMeshes,vehicleBrakes=[],liveEnv='day',headlightConeMesh,nitroSparkMesh,taxiShotgunMesh=null;
 let mode='MENU',from='MENU',mapFrom='PLAYING',garageFrom='MENU';
 let s=Physics.spawn(),k={},held=new Set(),camera=null,acc=0,last=0,wheelAngle=0;
 const IS_MOB=document.documentElement.classList.contains('mob');
 if(IS_MOB){   // phone / tablet profile: lighter fill-rate, shadows and draw distance so it holds a smooth frame rate on mobile GPUs
  Object.assign(qualities.Ultra,{dpr:1.25,pixels:1250000,far:780,lod:260,wheel:20,shadow:1536});
  if(window.__UH_FIRST_RUN){settings.touchPad=true;settings.bloom=false;settings.density=16;}
 }
 let fps=0,frames=0,frameTime=0,longFrames=0,worstMs=0,hudTime=0,menuTime=0,worldTime=0,frameSamples=[],frameAvg=0,adaptiveScale=1;
 let arcade=null,walker=null,vehicles=[],citizens=[],traffic=null,mission=null,police=Police.create();
 let interactionCooldown=0,footSound=0,footState={stamina:100,exhausted:false,distance:0,hp:100};
 let jumpQueued=false,hornHeld=false,effectCooldown=0,shakeTime=0,shakePower=0,renderFrame=0,boostView=0,lastPaint=-1000,lastPaintMode='';
 let garageIdx=0,garageOrbit=0.55,garageDragging=false,garageLastX=0,garageTab='upgrades',garageFilter='all',garageQuery='';
 let survivalPayClock=0,lastBusted=false,fareToastUntil=0,unlockToastUntil=0,radioToastUntil=0,lastNotifiedRideId='';
 // Fixed-capacity pre-allocated pools (particles + volumetric smoke billboards)
 const PARTICLE_CAP=96,_pSlots=Array.from({length:PARTICLE_CAP},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,life:0,spark:false,nitro:false}));
 let _pCount=0;
 const particles={
  get length(){return _pCount;},
  set length(n){_pCount=Math.max(0,Math.min(PARTICLE_CAP,n|0));},
  cap:PARTICLE_CAP,slots:_pSlots,
  spawn(x,y,z,vx,vy,vz,life,spark,nitro=false){
   let idx=_pCount<PARTICLE_CAP?_pCount++:0,p=_pSlots[idx];
   p.x=x;p.y=y;p.z=z;p.vx=vx;p.vy=vy;p.vz=vz;p.life=life;p.spark=!!spark;p.nitro=!!nitro;
  },
  push(o){this.spawn(o.x,o.y,o.z,o.vx||0,o.vy||0,o.vz||0,o.life||.3,o.spark,o.nitro);return _pCount;},
  shift(){if(_pCount>0){_pCount--;let t=_pSlots[0];_pSlots[0]=_pSlots[_pCount];_pSlots[_pCount]=t;}}
 };
 function pfx(x,y,z,vx,vy,vz,life,spark,nitro){particles.spawn(x,y,z,vx,vy,vz,life,spark,nitro);}
 const SMOKE_CAP=96,_sSlots=Array.from({length:SMOKE_CAP},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,size:0,grow:0,life:0,maxLife:1,rot:0,spin:0,r:1,g:1,b:1,a0:0,add:false}));
 let _sCount=0;
 function spawnSmoke(x,y,z,vx,vy,vz,size,life,col,add=false){
  let idx=_sCount<SMOKE_CAP?_sCount++:0,b=_sSlots[idx];
  b.x=x;b.y=y;b.z=z;b.vx=vx;b.vy=vy;b.vz=vz;b.size=size;b.grow=size*2.3;b.life=life;b.maxLife=life;
  b.rot=Math.random()*6.283;b.spin=(Math.random()-.5)*1.4;b.r=col[0];b.g=col[1];b.b=col[2];b.a0=col[3];b.add=!!add;
 }
 const birds=Array.from({length:14},(_,i)=>({cx:(i%2?24:-24)+Math.sin(i*3.1)*80,cz:10+Math.cos(i*2.7)*90,rad:18+i*3.5,y:16+(i%5)*4.5,spd:0.35+(i%4)*0.12,ph:i*1.7}));
 function clearWheelMeshes(){for(let k2 in wheelMeshes)dropGPU(wheelMeshes[k2]);wheelMeshes={};}
 const rainDrops=Array.from({length:140},()=>({ox:(Math.random()-.5)*44,oy:Math.random()*22,oz:(Math.random()-.5)*44,spd:26+Math.random()*12}));

 const player=()=>walker||s;

 function dropGPU(m){if(m&&m.buf){r.gl.deleteBuffer(m.buf);r.gl.deleteVertexArray(m.vao);}}
 function getBodyMesh(classId){
  let v=Vehicles.classes[classId]||Vehicles.classes[0];
  let paintId=wallet.state.paints[v.id]||'default';
  let paintObj=Vehicles.PAINTS.find(p=>p.id===paintId);
  let hex=paintObj&&paintObj.hex?paintObj.hex:v.color;
  let key=classId+':'+hex;
  if(!vehicleBodyCache.has(key)){
   if(vehicleBodyCache.size>=24){let firstKey=vehicleBodyCache.keys().next().value;dropGPU(vehicleBodyCache.get(firstKey));vehicleBodyCache.delete(firstKey);}
   vehicleBodyCache.set(key,r.upload(Vehicles.body(classId,false,hex)));
  }
  return vehicleBodyCache.get(key);
 }
 function getWheelMesh(classId,qualityName){
  let v=Vehicles.classes[classId]||Vehicles.classes[0];
  let styleIdx=wallet.state.wheels[v.id]||0;
  let key=qualityName+':'+styleIdx;
  if(!wheelMeshes[key])wheelMeshes[key]=r.upload(Taxi.wheel(qualities[qualityName].wheel,styleIdx));
  return wheelMeshes[key];
 }
 function getParkedMesh(classId,low){
  let key=classId+':'+(low?1:0);
  if(!parkedCache.has(key))parkedCache.set(key,r.upload(Vehicles.combined(classId,low)));
  return parkedCache.get(key);
 }

 const Controls=(()=>{
  const ACTIONS=[['forward','FORWARD','KeyW'],['back','BRAKE / REVERSE','KeyS'],['left','STEER LEFT','KeyA'],['right','STEER RIGHT','KeyD'],['nitro','NITRO / SPRINT','ShiftLeft'],['handbrake','HANDBRAKE / JUMP','Space']],RESERVED=['Escape','KeyR','KeyM','KeyE','KeyC','KeyH','KeyF','KeyQ','Tab','F5','F11','F12','F1','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftRight','Digit1','Digit2','Digit3','Digit4',...'ZJVGBXKLPNOU'.split('').map(c=>'Key'+c)];
  let bind={},listening=null,hs=100,reduced=false;const gid=i=>document.getElementById(i);
  const defaults=()=>Object.fromEntries(ACTIONS.map(([a,,d])=>[a,d]));
  const name=c=>c.replace(/^Key/,'').replace(/^Digit/,'').replace(/^Shift(Left|Right)$/,'SHIFT').replace('Space','SPACE').toUpperCase();
  function apply(){for(let key of Object.keys(keymap))delete keymap[key];Object.assign(keymap,{ArrowUp:'forward',ArrowDown:'back',ArrowLeft:'left',ArrowRight:'right'});for(let [a,c] of Object.entries(bind))keymap[c]=a;if(bind.nitro==='ShiftLeft')keymap.ShiftRight='nitro';held.clear();syncKeys();hints();}
  function save(){try{localStorage.setItem('uh.keys.v1',JSON.stringify({bind,hs,reduced}));}catch(e){console.warn('UH:',e&&e.message);}}
  function load(){bind=defaults();try{let o=JSON.parse(localStorage.getItem('uh.keys.v1')||'{}')||{};if(o.bind&&ACTIONS.every(([a])=>typeof o.bind[a]==='string'&&/^[A-Za-z0-9]{1,16}$/.test(o.bind[a]))&&new Set(Object.values(o.bind)).size===ACTIONS.length&&Object.values(o.bind).every(c=>!RESERVED.includes(c)))bind=o.bind;if(o.hs>=70&&o.hs<=130)hs=o.hs;reduced=!!o.reduced;}catch(e){console.warn('UH:',e&&e.message);}}
  function setBind(action,code){if(!/^(Key[A-Z]|Digit[0-9]|ShiftLeft|Space|Numpad[0-9]|Comma|Period|Slash|Semicolon|Quote|BracketLeft|BracketRight|Backquote|Minus|Equal)$/.test(code)||RESERVED.includes(code))return 'RESERVED KEY';if(Object.entries(bind).some(([a,c])=>c===code&&a!==action))return 'KEY ALREADY USED';bind[action]=code;apply();save();return '';}
  function render(){gid('keyBinds').replaceChildren(...ACTIONS.map(([a,label])=>{let b=document.createElement('button');b.textContent=label+': '+(listening===a?'PRESS A KEY…':name(bind[a]));b.className=listening===a?'listen':'';b.onclick=()=>{listening=listening===a?null:a;gid('keyMsg').textContent='';render();};return b;}));}
  function hints(){let n=a=>name(bind[a]),kb=document.querySelectorAll('#controlPanel kbd');if(kb.length>=6){[n('forward'),n('left'),n('back'),n('right'),n('nitro'),n('handbrake')].forEach((t,i)=>kb[i].textContent=t);}let mh=document.querySelector('.menuhint');if(mh)mh.textContent=n('forward')+n('left')+n('back')+n('right')+' / ARROWS Drive · '+n('nitro')+' Nitro · '+n('handbrake')+' Drift/Jump · E Exit/Enter · F Horn/Use · C Camera · M Map · ESC Pause';}
  function style(){document.documentElement.style.setProperty('--hs',hs/100);document.body.classList.toggle('reduced',reduced);gid('hudScale').value=hs;hints();gid('hudScaleLabel').textContent=hs+'%';gid('reduced').checked=reduced;}
  function init(){load();apply();style();render();
   window.addEventListener('keydown',e=>{if(mode!=='SETTINGS'){listening=null;return;}if(!listening)return;e.preventDefault();e.stopImmediatePropagation();if(e.code==='Escape'){listening=null;render();return;}let msg=setBind(listening,e.code);gid('keyMsg').textContent=msg;if(!msg)listening=null;render();},true);
   gid('keyDefaults').onclick=()=>{bind=defaults();listening=null;apply();save();gid('keyMsg').textContent='DEFAULT KEYS RESTORED';render();};
   gid('hudScale').oninput=e=>{hs=+e.target.value;style();save();};gid('reduced').onchange=e=>{reduced=e.target.checked;style();save();};}
  return {init,setBind,get bind(){return bind;},get reduced(){return reduced;}};
 })();
 const Extras=(()=>{const g=i=>document.getElementById(i);let o={viewDist:1,resScale:1,camDist:1};
  function save(){try{localStorage.setItem('uh.extra.v1',JSON.stringify(o));}catch(e){console.warn('UH:',e.message);}}
  function apply(){Object.assign(settings,o);g('viewDist').value=String(o.viewDist);g('resScale').value=String(o.resScale);g('camDist').value=Math.round(o.camDist*100);g('camDistLabel').textContent=Math.round(o.camDist*100)+'%';}
  function init(){try{let a=JSON.parse(localStorage.getItem('uh.extra.v1')||'{}');if([.7,1,1.3].includes(a.viewDist))o.viewDist=a.viewDist;if([.7,.85,1].includes(a.resScale))o.resScale=a.resScale;if(a.camDist>=.7&&a.camDist<=1.3)o.camDist=a.camDist;}catch(e){console.warn('UH:',e.message);}apply();
   g('viewDist').onchange=e=>{o.viewDist=+e.target.value;apply();save();};g('resScale').onchange=e=>{o.resScale=+e.target.value;apply();save();};g('camDist').oninput=e=>{o.camDist=+e.target.value/100;apply();save();};
   g('fullscreenBtn').onclick=()=>{try{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen();}catch(e){console.warn('UH:',e.message);}};}
  function reset(){o={viewDist:1,resScale:1,camDist:1};apply();save();}return {init,reset,get state(){return o;}};})();


 const Air=(()=>{
  const clamp=Physics.clamp;
  const SPEC={
   plane:{vmax:78,acc:12,vr:32,stall:25,pr:1.0,bank:.7,turn:.9,gT:.55,fric:1.4,brake:16,half:7,name:'CLOUDWING'},
   airliner:{vmax:96,acc:10,vr:48,stall:38,pr:.6,bank:.45,turn:.55,gT:.4,fric:1.2,brake:14,half:13,name:'SKYLINER'},
   jet:{vmax:230,acc:36,vr:62,stall:44,pr:1.4,bank:1.0,turn:1.3,gT:.5,fric:1.0,brake:22,half:6,name:'FALCON'},
   heli:{vmax:62,climb:14,half:7,name:'HAWK'}
  };
  function key(c){return c.cat==='heli'?'heli':c.id==='airliner'?'airliner':c.cat;}
  function spec(s){let c=Vehicles.classes[s.classId];return c&&c.air?SPEC[key(c)]:null;}
  function init(s){s.sp=0;s.thr=0;s.pitchA=0;s.rollA=0;s.vs=0;s.fly=false;s.spin=0;}
  function step(s,k,dt,boxes,others){
   let c=Vehicles.classes[s.classId],P=SPEC[key(c)];
   if(s.sp===undefined)init(s);
   let g=Terrain.surface(s.x,s.z,0),steer=(k.left?1:0)-(k.right?1:0),hs=0,crash=null,heli=c.cat==='heli',landed=false;
   if(heli){
    let up=(k.handbrake?1:0)-(k.nitro?1:0);
    s.vs+=(up*P.climb-s.vs)*Math.min(1,dt*2.0);
    if(s.y<=g+.05&&s.vs<0)s.vs=0;
    s.y=Math.max(g,(s.y||g)+s.vs*dt);
    s.fly=s.y>g+.35;
    let tgt=s.fly?((k.forward?1:0)-(k.back?.4:0))*P.vmax:0;
    s.sp+=(tgt-s.sp)*Math.min(1,dt*.7);
    s.yaw+=steer*(s.fly?1.25:.5)*dt;
    s.pitchA+=((s.fly?(k.forward?.30:k.back?-.2:0):0)-s.pitchA)*Math.min(1,dt*2.5);
    s.rollA+=(steer*.3-s.rollA)*Math.min(1,dt*2.5);
    hs=s.sp;
   }else{
    let ground=!s.fly;
    s.thr=clamp(s.thr+((k.forward?1:0)*.55-(k.back?1:0)*.9)*dt,0,1);
    let drag=P.acc/(P.vmax*P.vmax),climb=s.fly?Math.sin(s.pitchA)*9.8*.5:0,fr=ground?(P.fric+(k.back?P.brake:0)):0;
    s.sp=Math.max(0,s.sp+(s.thr*P.acc-drag*s.sp*s.sp-climb-fr)*dt);
    if(ground){
     s.yaw+=steer*P.gT*Math.min(1,s.sp/8)*dt;
     s.pitchA=0;s.rollA=0;s.y=g;s.vs=0;
     if(k.handbrake&&s.sp>=P.vr){s.fly=true;s.vs=3;s.pitchA=.12;}
    }else{
     let tp=(k.handbrake?.5:0)+(k.nitro?-.45:0);if(s.sp<P.stall)tp=-.4;
     s.pitchA+=(tp-s.pitchA)*Math.min(1,dt*P.pr*2.2);
     s.rollA+=(steer*P.bank-s.rollA)*Math.min(1,dt*2.6);
     s.yaw+=s.rollA*P.turn*Math.min(1,s.sp/40)*dt;
     s.vs=s.sp*Math.sin(s.pitchA)-(s.sp<P.stall?(P.stall-s.sp)*.8:0)-Math.max(0,.35-s.thr)*8;
     s.y+=s.vs*dt;
     if(s.y<=g+.05){
      if(s.vs>-6.5&&Math.abs(s.pitchA)<.38&&Math.abs(s.rollA)<.45){s.y=g;s.fly=false;s.vs=0;s.pitchA=0;s.rollA=0;landed=true;}
      else crash='CRASHED INTO THE GROUND';
     }
    }
    hs=s.sp*(s.fly?Math.cos(s.pitchA):1);
   }
   let nx=s.x-Math.sin(s.yaw)*hs*dt,nz=s.z-Math.cos(s.yaw)*hs*dt,r=P.half*.5;
   if(!s.fly){
    if(Physics.collides(nx,nz,s.yaw,boxes,{h:r*.8,r:Math.min(3.6,P.half*.5)},s.y)){s.sp=0;s.thr=0;nx=s.x;nz=s.z;}
   }else if(!crash){
    for(let b of Physics.nearby(boxes,nx,nz,r+4)){
     if(nx>b[0]-r&&nx<b[2]+r&&nz>b[1]-r&&nz<b[3]+r){
      let top=b.length>=6?b[5]:70,bot=b.length>=6?b[4]:0;
      if(s.y<top+1&&s.y+3>bot){crash='CRASHED INTO A STRUCTURE';break;}
     }
    }
    if(!crash&&Terrain.height(nx,nz)>s.y+.6)crash='CRASHED INTO TERRAIN';
   }
   if(others&&!crash){
    for(let o of others){
     if(o===s||Math.abs(o.x-nx)>P.half+4||Math.abs(o.z-nz)>P.half+4)continue;
     let dxo=o.x-nx,dzo=o.z-nz;
     if(dxo*dxo+dzo*dzo<(r*.9+2.6)**2&&Math.abs((o.y||0)-s.y)<4){
      if(s.fly&&s.y-g>3)continue;
      if(s.fly)crash='HIT A VEHICLE';else{s.sp=0;s.thr=0;nx=s.x;nz=s.z;}
      break;
     }
    }
   }
   s.x=clamp(nx,-2980,2980);s.z=clamp(nz,-2980,2980);
   s.v=s.sp;s.actual=s.sp;s.groundY=g;s.spin=(s.spin+dt*(heli?(s.fly?30:s.sp>0?30:10):s.thr*50+8))%(Math.PI*2000);
   if(landed)return 'landed';
   return crash;
  }
  function restore(s){
   let h=s.home||{x:s.x,z:s.z,yaw:s.yaw};
   s.x=h.x;s.z=h.z;s.yaw=h.yaw;s.y=s.groundY=Terrain.surface(h.x,h.z,0);init(s);s.v=s.actual=0;
  }
  return {step,restore,spec,init,SPEC};
 })();

 const barMeshes={};
 function getBarricade(len){
  if(barMeshes[len])return barMeshes[len];
  let m=new G.Mesh(),C=G.C,conc=C('c9c6bb'),red=C('d9323c'),white=C('f2f4f0'),yel=C('ffc107'),dark=C('2a3038');
  let n=Math.max(2,Math.round(len/3.2)),bw=len/n;
  for(let i=0;i<n;i++){let x=-len/2+bw*(i+.5);m.box(x,.55,0,bw-.15,1.1,1.1,conc,.3);m.box(x,.82,.56,bw*.45,.32,.04,i%2?red:yel,.9);m.box(x,.82,-.56,bw*.45,.32,.04,i%2?red:yel,.9);}
  for(let sx of [-1,1])m.box(sx*(len/2-.4),1.5,0,.4,2.0,.4,dark,.3);
  let segs=8;for(let i=0;i<segs;i++){let x=-len/2+.5+(len-1)*(i+.5)/segs;m.box(x,2.2,0,(len-1)/segs-.04,.22,.2,i%2?white:red,.5);}
  m.box(0,3.0,0,3.6,1.1,.16,yel,.9);m.box(0,3.0,.1,3.2,.8,.04,dark,.3);
  return barMeshes[len]=r.upload(m);
 }
 let barCool=0;
 function checkBarricades(vBefore){
  if(!City.barricades.length||s.y-(s.groundY||0)>.6)return;
  let cl=Vehicles.classes[s.classId],thr=cl.tank?6:(cl.id==='mil_apc'||cl.id==='mil_truck')?9:11.1;
  let L=cl.length/2,dir=vBefore>=0?1:-1,px=s.x-Math.sin(s.yaw)*L*dir,pz=s.z-Math.cos(s.yaw)*L*dir;
  for(let b of City.barricades){
   if(b.broken)continue;
   let bx=b.box,dx=px-Physics.clamp(px,bx[0],bx[2]),dz=pz-Physics.clamp(pz,bx[1],bx[3]);
   if(Math.hypot(dx,dz)>1.0)continue;
   if(Math.abs(vBefore)>=thr){
    smashBarricade(b);s.v=vBefore*.72;
   }else if(Math.abs(vBefore)>3&&barCool<=0){barCool=3;Fever.callout('TOO SLOW','hot','HIT THE BARRICADE AT 40+ KM/H');}
  }
 }

 const shells=[];let shellCool=0,baseAlarm=false;
 function smashBarricade(b,why){
  if(b.broken)return;
  if(typeof Phys!=='undefined')Phys.debris(b.x,Terrain.surface(b.x,b.z,0)+.7,b.z,18,8,.45);
  b.broken=true;b.box[4]=1e6;b.box[5]=1e6+1;
  City.unlockRoad(b);Navigation.configure(world.boxes);
  for(let q=0;q<28&&particles.length<80;q++)particles.push({x:b.x+(Math.random()-.5)*b.len,y:.6+Math.random()*1.4,z:b.z+(Math.random()-.5)*3,vx:(Math.random()-.5)*12,vy:2+Math.random()*7,vz:(Math.random()-.5)*12,life:.9,spark:q%3===0});
  EngineAudio.cue('impact',settings.effectsVolume);if(!Controls.reduced){shakeTime=.4;shakePower=1.0;}
  for(let q=0;q<8;q++)spawnSmoke(b.x+(Math.random()-.5)*b.len,1.2,b.z+(Math.random()-.5)*4,(Math.random()-.5)*4,1.6+Math.random()*2,(Math.random()-.5)*4,1.1,1.1,[.92,.86,.74,.52],false);
  Fever.hit(why||'BARRICADE SMASHED!',120,'hot');
  Police.addHeat(police,170,t=>Missions.notify(mission,t,'bad'));
 }
 function fireShell(){
  let cl=Vehicles.classes[s.classId];
  if(!cl||!cl.tank||walker||shellCool>0||mode!=='PLAYING')return;
  shellCool=1.2;
  let fx=-Math.sin(s.yaw),fz=-Math.cos(s.yaw),off=cl.length*.5+2.2;
  shells.push({x:s.x+fx*off,y:(s.y||0)+1.9,z:s.z+fz*off,vx:fx*95,vy:.4,vz:fz*95,life:3});
  EngineAudio.cue('impact',settings.effectsVolume*.8);if(!Controls.reduced){shakeTime=.18;shakePower=.5;}
  for(let q=0;q<10&&particles.length<80;q++)particles.push({x:s.x+fx*off,y:(s.y||0)+2.4,z:s.z+fz*off,vx:fx*8+(Math.random()-.5)*6,vy:Math.random()*3,vz:fz*8+(Math.random()-.5)*6,life:.4,spark:true});
 }
 function explodeShell(sh){
  for(let q=0;q<26&&particles.length<85;q++)particles.push({x:sh.x,y:sh.y+.5,z:sh.z,vx:(Math.random()-.5)*16,vy:2+Math.random()*9,vz:(Math.random()-.5)*16,life:.9,spark:q%2===0});
  let d=Math.hypot(sh.x-s.x,sh.z-s.z);
  if(d<90){EngineAudio.cue('impact',settings.effectsVolume*Math.max(.2,1-d/90));if(!Controls.reduced&&d<60){shakeTime=.35;shakePower=.7*(1-d/60);}}
  for(let b of City.barricades)if(!b.broken&&Math.hypot(sh.x-b.x,sh.z-b.z)<b.len/2+5)smashBarricade(b,'CANNON HIT!');
  for(let q=0;q<6;q++)spawnSmoke(sh.x+(Math.random()-.5)*3,sh.y+.9,sh.z+(Math.random()-.5)*3,(Math.random()-.5)*4,2.2+Math.random()*2,(Math.random()-.5)*4,1.4,1.0,[1.0,.52,.14,.78],true);
  Gangs.blast(sh.x,sh.z,9,220);
  if(typeof Phys!=='undefined')Phys.blast(sh.x,sh.z,15,13);
  Police.addHeat(police,50,t=>Missions.notify(mission,t,'bad'));
 }
 function stepShells(dt){
  shellCool=Math.max(0,shellCool-dt);
  for(let i=shells.length-1;i>=0;i--){
   let sh=shells[i],hit=false;sh.life-=dt;
   for(let sub=0;sub<2&&!hit;sub++){
    sh.x+=sh.vx*dt/2;sh.y+=sh.vy*dt/2;sh.z+=sh.vz*dt/2;sh.vy-=2*dt;
    if(Terrain.surface(sh.x,sh.z,sh.y)>sh.y){hit=true;break;}
    for(let b of Physics.nearby(world.boxes,sh.x,sh.z,4)){
     if(sh.x>b[0]&&sh.x<b[2]&&sh.z>b[1]&&sh.z<b[3]&&(b.length<6||(sh.y<b[5]&&sh.y>b[4]-1))){hit=true;break;}
    }
    if(!hit&&traffic)for(let c of traffic.cars)if(Math.hypot(c.x-sh.x,c.z-sh.z)<3&&sh.y<4){hit=true;break;}
    if(!hit&&Gangs.hit(sh.x,sh.y,sh.z))hit=true;
    if(!hit&&typeof Wanted!=='undefined'){let wh=Wanted.hit(sh.x,sh.y,sh.z);if(wh){Wanted.damage(wh,180);hit=true;}}
    if(!hit&&typeof PoliceChopper!=='undefined'&&PoliceChopper.hitTest(sh.x,sh.y,sh.z,5.5)){PoliceChopper.damage(120);hit=true;}
   }
   if(hit||sh.life<=0){explodeShell(sh);shells.splice(i,1);}
  }
 }
 const Fever=(()=>{
  const gid=id=>document.getElementById(id);
  const TIERS=[[0,1,'×1'],[3,2,'×2'],[6,3,'×3'],[10,5,'×5'],[15,10,'FEVER ×10']],DATA_TIER=[0,2,3,4,5];
  let chain=0,timer=0,kick=0,driftAcc=0,stuntAcc=0,lastCollected=0,known=new Set(),unlockT=0,hintT=0,prevBoost=false,uprightT=0,lastShown='';
  function tierIdx(){let i=0;for(let k=0;k<TIERS.length;k++)if(chain>=TIERS[k][0])i=k;return i;}
  function mult(){return TIERS[tierIdx()][1];}
  const RACE_QUIET=/^(SAFEHOUSE|PATCHED UP|PARAMEDIC|PARTNER|NEW WEAPON|MEDKIT|AMMO ·|RECRUIT|THE FIXER|NO SITE|PAY & SPRAY|MECHANIC|\u{1F3E2}|\u{1F3AE}|\u26A1 FAST)/u;
  function callout(text,cls='',sub=''){
   let box=gid('callouts');if(!box)return;
   if(typeof racingNow==='function'&&racingNow()&&RACE_QUIET.test(String(text)))return;
   while(box.children.length>=2)box.firstChild.remove();
   let d=document.createElement('div'),c=(cls||'').trim();d.className=c?('callout '+c):'callout';d.textContent=text;
   if(sub){let sm=document.createElement('small');sm.textContent=sub;d.appendChild(sm);}
   box.appendChild(d);setTimeout(()=>{if(d.parentNode)d.remove();},1600);
  }
  function addCoins(n){if(n>0){wallet.state.coins+=n;wallet.save();}}
  function hit(label,base=0,cls=''){
   let before=tierIdx();chain++;timer=chain>=15?8:6;
   let m=mult(),extra=Math.round(base*(m-1));addCoins(extra);
   let after=tierIdx();
   callout(label+(m>1?'  ×'+m:''),cls||(after>=4?'hot':after>=2?'':'good'),extra>0?'+$'+extra+' COMBO BONUS':'');
   EngineAudio.chime(Math.min(7,chain>>1),settings.effectsVolume);
   if(after>before){
    if(after===4){callout('FEVER! ×10','hot');EngineAudio.whoosh(settings.effectsVolume);}
    EngineAudio.cue('level',settings.effectsVolume*.6);
   }
  }
  function tick(){chain++;timer=chain>=15?8:6;EngineAudio.chime(Math.min(7,chain>>1),settings.effectsVolume*.6);}
  function skill(driftDelta,stuntDelta){
   if(driftDelta>0){driftAcc+=driftDelta;if(driftAcc>=60){driftAcc-=60;hit('SICK DRIFT!',30,'cyan');}}
   if(stuntDelta>0){stuntAcc+=stuntDelta;if(stuntAcc>=40){stuntAcc-=40;hit('BIG AIR!',50,'cyan');if(!Controls.reduced){shakeTime=.2;shakePower=.5;}}}
  }
  function fare(rw){
   if(!rw)return;
   let tip=rw.tipPct?'SPEEDY TIP +'+rw.tipPct+'%':'';
   hit('FARE DELIVERED',Math.round(rw.total/5),'good');
   callout('+$'+rw.total,'',tip||(rw.destination||''));
   EngineAudio.cue('completed',settings.effectsVolume);
  }
  function zen(){
   let on=root.classList.toggle('zen');
   callout(on?'ZEN MODE':'HUD ON','cyan');
  }
  function resetHints(){hintT=0;['controlPanel','interactHint'].forEach(i=>{let e=gid(i);if(e)e.classList.remove('fade');});}
  function reset(){
   chain=0;timer=0;kick=0;driftAcc=stuntAcc=0;lastCollected=wallet.state.collected.length;unlockT=0;uprightT=0;prevBoost=false;
   known=new Set();for(let v of Vehicles.classes)if(v.price>0&&!wallet.state.ownedVehicles.includes(v.id)&&wallet.state.coins>=v.price)known.add(v.id);
   let box=gid('callouts');if(box)box.textContent='';resetHints();
  }
  function update(dt){
   if(mode!=='PLAYING')return;
   stepShells(dt);Combat.update(Math.min(dt,.1));Gangs.update(Math.min(dt,.1));Wanted.update(Math.min(dt,.1));Companion.update(Math.min(dt,.1));Phys.update(Math.min(dt,.1));Ops.update(Math.min(dt,.1));HealHub.update();
   {let me=Combat.who(),zb=RESTRICTED[0],inBase=me.x>zb.x1&&me.x<zb.x2&&me.z>zb.z1&&me.z<zb.z2&&((me.y||0)-(me.groundY||0))<60;
    if(inBase&&!baseAlarm){baseAlarm=true;callout('RESTRICTED MILITARY BASE','hot','ALARM TRIGGERED · WANTED HEAT');EngineAudio.cue('failed',settings.effectsVolume);Police.addHeat(police,140,t=>Missions.notify(mission,t,'bad'));}
    else if(!inBase&&baseAlarm&&Math.hypot(me.x+1840,me.z+1840)>260)baseAlarm=false;}
   {let me=Combat.who(),zn=RESTRICTED[1],inAir=me.x>zn.x1&&me.x<zn.x2&&me.z>zn.z1&&me.z<zn.z2&&((me.y||0)-(me.groundY||0))<40;
    if(inAir&&!airAlarm&&(Ops.licensed||(Ops.active&&Ops.active.type==='lesson'))){airAlarm=true;}
    if(inAir&&!airAlarm){airAlarm=true;callout('RESTRICTED AIRPORT AIRSIDE','hot','ALARM TRIGGERED · WANTED HEAT');EngineAudio.cue('failed',settings.effectsVolume*.85);Police.addHeat(police,90,t=>Missions.notify(mission,t,'bad'));}
    else if(!inAir&&airAlarm&&Math.hypot(me.x,me.z-2025)>330)airAlarm=false;}
   if(chain>0){timer-=dt;if(timer<=0){chain=0;}}
   kick+=((tierIdx()>=4?1:0)-kick)*(1-Math.exp(-dt*4));
   let col=wallet.state.collected.length;if(col>lastCollected){tick();lastCollected=col;}
   if(police)for(let u of police.units)if(u.dead&&!u._fv){u._fv=true;hit('UNIT DOWN!',50,'hot');if(!Controls.reduced){shakeTime=.22;shakePower=.6;}}
   if(!walker&&arcade){
    if(arcade.boost&&!prevBoost)EngineAudio.whoosh(settings.effectsVolume);
    prevBoost=!!arcade.boost;
    if(Math.abs(arcade.pitch||0)>1.2&&!arcade.flight){uprightT+=dt;if(uprightT>1.5){arcade.pitch=0;uprightT=0;callout('UPRIGHT!','cyan');}}else uprightT=0;
   }
   unlockT+=dt;
   if(unlockT>2){unlockT=0;for(let v of Vehicles.classes)if(v.price>0&&!wallet.state.ownedVehicles.includes(v.id)&&wallet.state.coins>=v.price&&!known.has(v.id)){known.add(v.id);callout('NEW RIDE UNLOCKABLE IN GARAGE!','cyan',v.name);break;}}
   if(!walker){hintT+=dt;if(hintT>5){['controlPanel','interactHint'].forEach(i=>{let e=gid(i);if(e)e.classList.add('fade');});}}else resetHints();
   let idx=tierIdx(),win=chain>=15?8:6,frac=chain>0?Math.max(0,Math.min(1,timer/win)):0;
   let ring=gid('comboRing'),badge=gid('comboBadge'),txt=gid('comboMult');
   if(ring)ring.style.strokeDashoffset=String(119.4*(1-frac));
   let sig=idx+':'+(chain>0?1:0);
   if(badge&&sig!==lastShown){lastShown=sig;badge.dataset.tier=String(chain>0?DATA_TIER[idx]:0);if(txt)txt.textContent=idx>=4?'×10':'×'+TIERS[idx][1];}
  }
  return {hit,skill,fare,zen,reset,update,callout,resetHints,get kick(){return kick;},get chain(){return chain;},get mult(){return mult();}};
 })();

 const Combat=(()=>{
  const gid=id=>document.getElementById(id);
  const W={
   pistol:{n:'SIDEARM',dmg:24,rate:3.6,mag:12,spread:.018,range:75,pellets:1,auto:false,res:48,rl:1.2},
   smg:{n:'KRAIT SMG',dmg:12,rate:11,mag:30,spread:.05,range:60,pellets:1,auto:true,res:90,rl:1.6},
   shotgun:{n:'BREAKER 12G',dmg:9,rate:1.15,mag:6,spread:.11,range:32,pellets:8,auto:false,res:24,rl:2.2},
   rifle:{n:'VIPER RIFLE',dmg:36,rate:5,mag:20,spread:.012,range:150,pellets:1,auto:true,res:80,rl:1.8}
  };
  const ORDER=['pistol','smg','shotgun','rifle'];
  const KEY='uh.combat.v1',REVIVE_FEE=150;
  const TYPES={thug:{hp:60,sp:3.4,pref:16,view:42,dmg:5,cd:.9,range:38,reward:60,acc:.7},boss:{hp:260,sp:3.6,pref:20,view:70,dmg:9,cd:.5,range:55,reward:0,acc:.8},sniper:{hp:55,sp:2.6,pref:55,view:115,dmg:22,cd:2.6,range:130,reward:90,acc:.9,tele:.9},shield:{hp:120,sp:2.7,pref:7,view:46,dmg:7,cd:.8,range:34,reward:110,acc:.7,shield:true},runner:{hp:45,sp:6.4,pref:0,view:48,dmg:0,cd:99,range:0,reward:70,acc:0,melee:true,windup:.35,mdmg:14},swat:{hp:150,sp:3.4,pref:16,view:62,dmg:6,cd:.28,range:52,reward:120,acc:.6,armor:.55},heavy:{hp:260,sp:2.1,pref:20,view:44,dmg:5,cd:.22,range:46,reward:200,acc:.55,armor:.45,noflinch:true},guard:{hp:110,sp:3.0,pref:26,view:62,dmg:7,cd:.7,range:60,reward:140,acc:.8}};
  const GROUPS=[
   {id:'docks',x:-1840,z:40,types:['thug','thug','runner']},{id:'steel',x:-1860,z:-900,types:['thug','shield','sniper']},{id:'quarry',x:-2300,z:-440,types:['thug','thug','heavy']},
   {id:'marina',x:1830,z:-60,types:['thug','runner']},{id:'airport',x:60,z:1780,types:['thug','sniper']},{id:'core',x:-250,z:-60,types:['thug','shield']},
   {id:'baseN',x:-1840,z:-1962,types:['guard']},{id:'baseS',x:-1840,z:-1718,types:['guard']},{id:'baseW',x:-1992,z:-1840,types:['guard']},{id:'baseE',x:-1688,z:-1840,types:['guard']},
   {id:'baseC',x:-1900,z:-1760,types:['heavy']},{id:'baseC2',x:-1780,z:-1920,types:['sniper']}
  ];
  const P={rush:0,convoy:0,races:0,podium:0,wrecks:0,comp:{on:false,stance:0,weapon:'pistol',armor:0},lessons:0,league:0,armoryDone:0,sw:0,bosses:[],gren:{frag:2,smoke:2,flash:2},gSel:'frag',aim:false,charge:0,flash:0,coverT:0,tdT:0,tdReady:false,coverBox:null,coverN:[0,0],exposed:0,upg:{pistol:{d:0,m:0},smg:{d:0,m:0},shotgun:{d:0,m:0},rifle:{d:0,m:0}},skills:{vit:0,arm:0,mark:0,quick:0,scav:0,end:0,medic:0,hack:0,haggle:0},contracts:0,bountyDone:0,heistDone:0,ach:[],cover:false,hp:100,max:100,armor:0,down:false,bleed:0,reviving:0,dead:0,idle:0,cur:'pistol',own:{pistol:true},ammo:{pistol:{mag:12,res:48}},med:1,kills:0,deaths:0,cool:0,reload:0,fire:false,fireHeld:false,para:0,dbAim:false,dbYawOff:0,dbBlend:0,dbSide:-1,secondWinds:0,grace:0};
  const arcs=[{x:0,z:0,t:0,max:1},{x:0,z:0,t:0,max:1},{x:0,z:0,t:0,max:1}];let arcCursor=0;
  function damageBearing(eye,at,me,ax,az){
   let fx=at[0]-eye[0],fz=at[2]-eye[2],fl=Math.hypot(fx,fz)||1;fx/=fl;fz/=fl;
   let rx=-fz,rz=fx,dx=ax-me.x,dz=az-me.z;
   return Math.atan2(dx*rx+dz*rz,dx*fx+dz*fz)*180/Math.PI;
  }
  function addArc(ax,az){
   if(!Number.isFinite(ax)||!Number.isFinite(az))return;
   let slot=arcs.find(a=>a.t>0&&Math.hypot(a.x-ax,a.z-az)<6)||arcs[arcCursor++%arcs.length];
   slot.x=ax;slot.z=az;slot.t=0.95;slot.max=0.95;
  }
  function updateArcs(cam,dt){
   let me=who();
   for(let i=0;i<arcs.length;i++){
    let a=arcs[i],el=gid('dmgArc'+i);
    if(a.t>0)a.t=Math.max(0,a.t-dt);
    if(!el)continue;
    if(a.t<=0||!cam||!me||mode!=='PLAYING'){el.style.opacity='0';continue;}
    let deg=damageBearing(cam.eye,cam.at,me,a.x,a.z);
    el.style.transform=`rotate(${deg.toFixed(1)}deg)`;
    el.style.opacity=(Math.min(1,a.t/a.max)*0.92).toFixed(2);
   }
  }
  function setDriveBy(on){
   if(!on){P.dbAim=false;return;}
   if(walker||P.down||P.dead||mode!=='PLAYING'||Ops.isOpen||(typeof HealHub!=='undefined'&&HealHub.isOpen))return;
   let cl=Vehicles.classes[s.classId];
   if(!cl||cl.tank||(cl.air&&cl.cat!=='heli'))return;
   if(P.cur!=='pistol'&&P.cur!=='smg')P.cur=P.own.smg?'smg':'pistol';
   P.dbAim=true;
  }
  function panDriveBy(dx){if(!P.dbAim)return;P.dbYawOff=Physics.clamp(P.dbYawOff-dx*0.0055,-2.35,2.35);if(Math.abs(P.dbYawOff)>0.12)P.dbSide=P.dbYawOff>0?-1:1;}
  const enemies=[],pickups=[],feed=[];let groupsState=GROUPS.map(g=>({g,list:[],cool:0,spawned:false}));
  let lastSniperWarn=-99,vaultLatch=false,saveT=0,achT=0,dirty=false,meshes=null,ready=false,aiClock=0;
  function snapshot(){return {own:{...P.own},ammo:Object.fromEntries(Object.entries(P.ammo).map(([k,v])=>[k,{mag:v.mag,res:v.res}])),med:P.med,kills:P.kills,deaths:P.deaths,contracts:P.contracts,bountyDone:P.bountyDone,heistDone:P.heistDone,ach:P.ach.slice(),skills:{...P.skills},upg:Object.fromEntries(ORDER.map(k=>[k,{d:P.upg[k].d,m:P.upg[k].m}])),gren:{...P.gren},bosses:P.bosses.slice(),lessons:P.lessons|0,league:P.league|0,armoryDone:P.armoryDone|0,convoy:P.convoy|0,rush:P.rush|0,races:P.races|0,podium:P.podium|0,wrecks:P.wrecks|0,sw:(P.secondWinds||P.sw||0)|0,comp:{on:!!P.comp.on,stance:P.comp.stance|0,weapon:P.comp.weapon||'pistol',armor:P.comp.armor|0}};}
  function applyData(a){
   P.own={pistol:true};P.ammo={pistol:{mag:12,res:48}};P.med=1;P.kills=0;P.deaths=0;P.contracts=0;P.bountyDone=0;P.heistDone=0;P.ach=[];P.bosses=[];P.gren={frag:2,smoke:2,flash:2};P.lessons=0;P.league=0;P.armoryDone=0;P.convoy=0;P.rush=0;P.races=0;P.podium=0;P.wrecks=0;P.sw=0;P.secondWinds=0;P.comp={on:false,stance:0,weapon:'pistol',armor:0};
   for(let k of Object.keys(P.skills))P.skills[k]=0;
   for(let k of ORDER)P.upg[k]={d:0,m:0};
   if(a){
    for(let k of ORDER){
     if(a.own&&a.own[k])P.own[k]=true;
     if(a.upg&&a.upg[k])P.upg[k]={d:Math.max(0,Math.min(3,a.upg[k].d|0)),m:Math.max(0,Math.min(3,a.upg[k].m|0))};
    }
    for(let k of ORDER){
     let mCap=Math.round(W[k].mag*(1+.25*(P.upg[k].m||0)));
     if(a.ammo&&a.ammo[k]&&Number.isFinite(a.ammo[k].mag)&&Number.isFinite(a.ammo[k].res))P.ammo[k]={mag:Math.max(0,Math.min(mCap,a.ammo[k].mag|0)),res:Math.max(0,Math.min(999,a.ammo[k].res|0))};
    }
    if(Number.isFinite(a.med))P.med=Math.max(0,Math.min(9,a.med|0));
    P.kills=a.kills|0;P.deaths=a.deaths|0;P.contracts=a.contracts|0;P.bountyDone=a.bountyDone|0;P.heistDone=a.heistDone|0;
    if(Array.isArray(a.ach))P.ach=a.ach.filter(x=>typeof x==='string').slice(0,30);
    if(a.skills)for(let k of Object.keys(P.skills))P.skills[k]=Math.max(0,Math.min(3,a.skills[k]|0));
    if(Array.isArray(a.bosses))P.bosses=a.bosses.filter(x=>['dominic','viper','kane'].includes(x));
    P.lessons=Math.max(0,Math.min(5,a.lessons|0));P.league=a.league|0;P.armoryDone=a.armoryDone|0;P.convoy=a.convoy|0;P.rush=a.rush|0;P.races=(a.races|0)&7;P.podium=a.podium|0;P.wrecks=a.wrecks|0;P.sw=Math.max(0,a.sw|0);P.secondWinds=P.sw;
    if(a.comp&&typeof a.comp==='object'){P.comp={on:!!a.comp.on,stance:[0,1,2].includes(a.comp.stance)?a.comp.stance:0,weapon:ORDER.includes(a.comp.weapon)?a.comp.weapon:'pistol',armor:[0,1,2].includes(a.comp.armor)?a.comp.armor:0};}
    if(a.gren)for(let g of ['frag','smoke','flash'])if(Number.isFinite(a.gren[g]))P.gren[g]=Math.max(0,Math.min(9,a.gren[g]|0));
   }
   for(let k of ORDER)if(P.own[k]&&!P.ammo[k])P.ammo[k]={mag:W[k].mag,res:W[k].res};
   P.max=100+15*(P.skills.vit||0);
  }
  function load(){
   let a=wallet.state.combat;

   applyData(a);
   wallet.setCombat(snapshot());
  }
  function save(){
   dirty=false;let snap=snapshot();wallet.setCombat(snap);wallet.save();
   try{localStorage.setItem(KEY,JSON.stringify(snap));}catch(e){console.warn('UH:',e&&e.message);}
  }
  function mark(){dirty=true;}
  load();
  const rnd=Math.random;
  const nades=[],smokes=[];
  const GREN={frag:{n:'FRAG',fuse:2.4,price:200},smoke:{n:'SMOKE',fuse:.45,price:120},flash:{n:'FLASHBANG',fuse:1.5,price:150}},GORDER=['frag','smoke','flash'];
  const sk=k=>P.skills[k]||0,SKILLS=[['vit','VITALITY','+15 max health per rank'],['arm','ARMOR PLATING','+25% armor pickups per rank'],['mark','MARKSMAN','+8% damage and tighter spread per rank'],['quick','QUICK HANDS','12% faster reload per rank'],['scav','SCAVENGER','+25% ammo pickups and +10% cash per rank'],['end','ENDURANCE','+6 s bleed-out time per rank'],['medic','FIELD MEDIC','+15 medkit healing per rank'],['hack','HACKER','15% faster vault cracking per rank'],['haggle','HAGGLER','5% off every shop price per rank']];
  const spent=()=>Object.values(P.skills).reduce((a,v)=>a+v*(v+1)/2,0),points=()=>Math.floor(P.kills/4)+P.contracts*2-spent();
  const magOf=k=>Math.round(W[k].mag*(1+.25*((P.upg[k]&&P.upg[k].m)||0)));
  function buySkill(k){let r=sk(k);if(r>=3)return false;let cost=r+1;if(points()<cost)return false;P.skills[k]=r+1;mark();P.max=100+15*sk('vit');return true;}
  function who(){return walker||s;}
  function tgtH(){return (P.cover&&P.exposed<=0&&walker)?.65:1.3;}
  function scaleY(f){return new Float32Array([1,0,0,0,0,f,0,0,0,0,1,0,0,0,0,1]);}
  function bodyMat(o,fy,fxz){let gy=o.groundY||0;return G.mul(G.model(o.x,gy,o.z,0),G.mul(new Float32Array([fxz,0,0,0,0,fy,0,0,0,0,fxz,0,0,0,0,1]),G.model(-o.x,-gy,-o.z,0)));}
  function crouchMat(o,f=.72){let gy=o.groundY||0;return G.mul(G.model(o.x,gy,o.z,0),G.mul(scaleY(f),G.model(-o.x,-gy,-o.z,0)));}
  function enterCover(b){
   let cx=Physics.clamp(walker.x,b[0],b[2]),cz=Physics.clamp(walker.z,b[1],b[3]),vx=walker.x-cx,vz=walker.z-cz,vl=Math.hypot(vx,vz);
   if(vl<.05){vx=walker.x-(b[0]+b[2])/2;vz=walker.z-(b[1]+b[3])/2;vl=Math.hypot(vx,vz)||1;}
   let nx=vx/vl,nz=vz/vl,ax=cx+nx*.75,az=cz+nz*.75;
   if(!Pedestrian.blocked(ax,az,world.boxes,[],null,walker.groundY)){walker.x=ax;walker.z=az;}
   P.cover=true;P.coverBox=b;P.coverN=[nx,nz];P.exposed=0;walker.vx=walker.vz=0;walker.yaw=Math.atan2(nx,nz);
   Fever.callout('IN COVER','cyan','A/D SLIDE · J PEEK & FIRE · S EXIT');
  }
  function whoY(){return walker?py():(s.y||0);}
  function py(){return (walker.groundY||0)+(walker.y||0);}
  function feedAdd(t){feed.push(t);if(feed.length>4)feed.shift();let box=gid('killFeed');if(!box)return;let d=document.createElement('div');d.textContent=t;box.appendChild(d);while(box.children.length>4)box.firstChild.remove();setTimeout(()=>{if(d.parentNode)d.remove();},4100);}
  function los(ax,ay,az,bx,by,bz){
   for(let sm of smokes){let sx=bx-ax,sz=bz-az,sl=sx*sx+sz*sz,tt=sl>0?Math.max(0,Math.min(1,((sm.x-ax)*sx+(sm.z-az)*sz)/sl)):0,px=ax+sx*tt,pz=az+sz*tt;if(Math.hypot(px-sm.x,pz-sm.z)<sm.r&&Math.min(ay,by)<sm.y+5)return false;}
   let dx=bx-ax,dy=by-ay,dz=bz-az,len=Math.hypot(dx,dy,dz),n=Math.max(2,Math.ceil(len/.9));
   for(let i=1;i<n;i++){let t=i/n,x=ax+dx*t,y=ay+dy*t,z=az+dz*t;
    for(let b of Physics.nearby(world.boxes,x,z,1.5)){
     if(x>b[0]&&x<b[2]&&z>b[1]&&z<b[3]){let top=b.length>=6?b[5]:70,bot=b.length>=6?b[4]:0;if(top>5e5)continue;if(y<top&&y>bot-.5)return false;}
    }}
   return true;
  }
  function validSpot(x,z){if(Math.abs(x)>3500||Math.abs(z)>3500)return false;if(Terrain.height(x,z)<-.05)return false;return !Pedestrian.blocked(x,z,world.boxes,[],null,Terrain.surface(x,z,0));}
  function makeEnemy(type,x,z,g){
   let T=TYPES[type];
   for(let i=0;i<14;i++){let ox=x+(i?(rnd()-.5)*10:0),oz=z+(i?(rnd()-.5)*10:0);if(validSpot(ox,oz)){x=ox;z=oz;break;}if(i===13)return null;}
   let e={id:enemies.length+':'+Math.round(rnd()*1e6),type,x,z,y:0,groundY:Terrain.surface(x,z,0),yaw:rnd()*6.28,hp:T.hp,max:T.hp,state:'idle',t:rnd()*3,phase:0,animSpeed:0,actual:0,ground:true,home:{x,z},cd:rnd(),los:false,losT:0,lostT:0,strafe:rnd()<.5?-1:1,strafeT:0,deadT:0,wx:x,wz:z,group:g,alert:false,wander:2,coverCd:0,hitT:0,crouch:false,cover:null,supp:0,tele:0,scale:1,melee:0,meleeCd:0,stun:0,noise:0,grenCd:3+rnd()*5};
   enemies.push(e);return e;
  }
  function spawnGroup(gs){gs.list.length=0;let ts=gs.g.types;for(let i=0;i<ts.length;i++){let off=ts[i]==='sniper'?30:0;let e=makeEnemy(ts[i],gs.g.x+(i?(i%2?1:-1)*3*i:0)+off,gs.g.z+(i?2*i:0),gs);if(e)gs.list.push(e);}gs.spawned=true;}
  function despawnGroup(gs){for(let e of gs.list){let k=enemies.indexOf(e);if(k>=0)enemies.splice(k,1);}gs.list.length=0;gs.spawned=false;}
  function hurt(dmg,ax,az){
   if(P.down||P.dead||P.grace>0)return;
   addArc(ax,az);
   if(!walker){dmg*=.4;}
   let a=Math.min(P.armor,dmg*.7);P.armor-=a;dmg-=a;P.hp-=dmg;P.idle=0;
   if(!walker&&P.hp<20)P.hp=Math.max(P.hp,20);
   let fx=gid('hurtFx');if(fx){fx.classList.add('on');setTimeout(()=>fx.classList.remove('on'),90);}
   if(!Controls.reduced){shakeTime=.12;shakePower=.35;}
   if(P.hp<=0){P.hp=0;goDown();}
  }
  function goDown(){
   P.down=true;P.dbAim=false;P.bleed=25+6*sk('end');P.cover=false;P.reviving=0;P.para=0;P.fire=false;
   P.cur='pistol';P.reload=0;
   if(P.ammo.pistol&&P.ammo.pistol.mag<6)P.ammo.pistol.mag=6;
   if(walker){walker.vx=walker.vz=0;}
   EngineAudio.cue('failed',settings.effectsVolume);
   Fever.callout('FIGHT FOR YOUR LIFE!','hot','KILL 1 ENEMY FOR SECOND WIND');
  }
  function revive(hp,why){P.down=false;P.hp=hp;P.bleed=0;P.reviving=0;P.para=0;Fever.callout(why,'good');EngineAudio.cue('completed',settings.effectsVolume);let d=gid('downFx');if(d)d.hidden=true;}
  function die(){
   P.dead=3;P.down=false;P.deaths++;mark();
   let lost=Math.min(500,Math.floor(wallet.state.coins*.1));wallet.state.coins-=lost;wallet.save();
   P.lostCoins=lost;
   let hosp=Navigation.nearest({x:-460,z:140})||{x:-460,z:140},sh=Ops.dealer,me=who();P.respawnSafe=Math.hypot(sh.x-me.x,sh.z-me.z)<Math.hypot(hosp.x-me.x,hosp.z-me.z);
   let w=gid('wastedFx');if(w){w.hidden=false;gid('wastedSub').textContent='RESPAWNING AT '+(P.respawnSafe?'YOUR SAFEHOUSE':'CITY HOSPITAL')+' · -$'+lost;}
   let d=gid('downFx');if(d)d.hidden=true;
  }
  function respawn(){
   P.dead=0;P.hp=100;P.armor=0;P.down=false;
   let w=gid('wastedFx');if(w)w.hidden=true;
   let q=P.respawnSafe?Ops.dealer:(Navigation.nearest({x:-460,z:140})||{x:-460,z:140});
   let x=q.x+3,z=q.z+3;
   if(!walker){let fp=Pedestrian.spawn(x,z,0);walker=fp;root.dataset.activity='walk';if(traffic)traffic.parked=vehicles.slice();}
   else{walker.x=x;walker.z=z;walker.vx=walker.vz=0;walker.groundY=Terrain.surface(x,z,0);walker.y=0;}
   if(typeof abortAllRaces==='function'&&isAnyRaceActive())abortAllRaces();
   Police.clear(police);
   for(let e of enemies)if(e.state==='combat'){e.state='idle';e.alert=false;}
   Fever.callout('PATCHED UP','good',P.respawnSafe?'SAFEHOUSE':'HOSPITAL RELEASE');
  }
  function payRevive(){
   if(!P.down)return false;
   if(P.para<1){Fever.callout('PARAMEDIC EN ROUTE','cyan');return true;}
   if(wallet.state.coins<REVIVE_FEE){Fever.callout('NOT ENOUGH CASH','hot','NEED $'+REVIVE_FEE);return true;}
   wallet.state.coins-=REVIVE_FEE;wallet.save();revive(60,'PARAMEDIC REVIVE  -$'+REVIVE_FEE);return true;
  }
  function useMedkit(){
   if(P.dead||P.med<=0)return;
   if(P.down){P.med--;P.reviving=1.2;mark();return;}
   if(!walker)return;
   if(P.hp>=P.max)return;
   P.med--;P.hp=Math.min(P.max,P.hp+60+15*sk('medic'));mark();Fever.callout('MEDKIT +'+(60+15*sk('medic')),'good');
  }
  function selectWeapon(i){let k=ORDER[i];if(!k||!P.own[k]||P.cur===k||P.dead)return;P.cur=k;P.reload=0;P.cool=.2;}
  function startReload(){
   let w=W[P.cur],a=P.ammo[P.cur];if(!a||P.reload>0||a.mag>=magOf(P.cur)||a.res<=0)return;P.reload=w.rl*(1-.12*sk('quick'));
  }
  function targetsFor(){return enemies.filter(e=>e.state!=='dead');}
  function shoot(){
   let me=who();
   if(!me||P.dead||P.cool>0||P.reload>0||mode!=='PLAYING'||Ops.isOpen||(typeof HealHub!=='undefined'&&HealHub.isOpen)||P.flash>.8)return;
   let heliGun=false,downShot=!!(P.down&&walker),dbManual=!!(!walker&&P.dbAim);
   if(downShot)P.cur='pistol';
   if(!walker){
    let cl=Vehicles.classes[s.classId];if(!cl||cl.tank||(cl.air&&cl.cat!=='heli'))return;
    heliGun=cl.cat==='heli';
    if(dbManual&&P.cur!=='pistol'&&P.cur!=='smg')P.cur=P.own.smg?'smg':'pistol';
   }
   let w=W[P.cur],a=P.ammo[P.cur];
   if(a.mag<=0){if(a.res>0)startReload();else{P.cool=.4;Fever.callout('OUT OF AMMO','hot');}return;}
   a.mag--;P.cool=1/w.rate;const blind=!!(walker&&!downShot&&P.cover&&k.nitro);if(!blind)P.exposed=.8;mark();noise(38);
   let ox=me.x,oz=me.z,oy=whoY()+(downShot?.55:1.35),yaw=downShot?(walker.camYaw||walker.yaw):dbManual?(s.yaw+P.dbYawOff):me.yaw;
   if(dbManual){
    let sgn=P.dbSide||-1;
    ox+=Math.cos(s.yaw)*sgn*1.05;oz-=Math.sin(s.yaw)*sgn*1.05;
   }
   let tgt=null,best=downShot?.46:dbManual?.26:(walker?.61:heliGun?Math.PI:1.05);
   for(let e of (blind?[]:targetsFor())){let dx=e.x-ox,dz=e.z-oz,d=Math.hypot(dx,dz);if(d>w.range||d<.5)continue;let ang=Math.abs(Math.atan2(Math.sin(Math.atan2(-dx,-dz)-yaw),Math.cos(Math.atan2(-dx,-dz)-yaw)));if(ang<best&&los(ox,oy,oz,e.x,e.groundY+1.2,e.z)){best=ang;tgt=e;}}
   if(!walker&&!dbManual&&!tgt){P.cool=.25;a.mag++;return;}
   let vy=0;
   if(tgt){let dx=tgt.x-ox,dz=tgt.z-oz;yaw=Math.atan2(-dx,-dz);if(walker)walker.yaw=yaw;vy=(tgt.groundY+1.25*(tgt.crouch?.72:1)-oy)/Math.max(1,Math.hypot(dx,dz));}
   else if(dbManual){
    let gBest=null,gAng=.22;
    for(let gv of Gangs.list){let dx=gv.x-ox,dz=gv.z-oz,d=Math.hypot(dx,dz);if(d>w.range||d<2)continue;let ang=Math.abs(Math.atan2(Math.sin(Math.atan2(-dx,-dz)-yaw),Math.cos(Math.atan2(-dx,-dz)-yaw)));if(ang<gAng){gAng=ang;gBest=gv;}}
    if(gBest){let dx=gBest.x-ox,dz=gBest.z-oz;yaw=Math.atan2(-dx,-dz);vy=((gBest.y||0)+1.0-oy)/Math.max(1,Math.hypot(dx,dz));}
   }
   EngineAudio.cue('gun',settings.effectsVolume*.5);
   if(!Controls.reduced){shakeTime=.07;shakePower=.15;}
   let hitAny=false,head=false,spr=w.spread*(1-.1*sk('mark'))*(downShot?1.35:dbManual?1.22:(walker?1:1.6))*(blind?3.2:1),dmul=(1+.08*sk('mark'))*(1+.1*((P.upg[P.cur]&&P.upg[P.cur].d)||0))*(blind?.6:1);
   for(let p=0;p<w.pellets;p++){
    let yy=yaw+(rnd()-.5)*2*spr,dvy=vy+(rnd()-.5)*spr,dx=-Math.sin(yy),dz=-Math.cos(yy);
    let res=ray(ox,oy,oz,dx,dvy,dz,w.range);
    if(res.veh){Gangs.damage(res.veh,w.dmg*dmul*(w.pellets>1?.5:1));hitAny=true;}
    if(res.heli){Wanted.damage(res.heli,w.dmg*dmul*(w.pellets>1?.5:1));hitAny=true;}
    if(res.e){let dm=w.dmg*dmul*(res.head?2.2:1)*(w.pellets>1?Math.max(.35,1-res.d/w.range):1);damageEnemy(res.e,dm,res.head,ox,oz);hitAny=true;head=head||res.head;}
    if(p<3||w.pellets===1){for(let q=1;q<=3&&particles.length<85;q++){let t=res.d*q/4;particles.push({x:ox+dx*t,y:oy+dvy*t,z:oz+dz*t,vx:0,vy:0,vz:0,life:.07,spark:true});}}
    if(res.d<w.range-.5&&particles.length<85)particles.push({x:ox+dx*res.d,y:oy+dvy*res.d,z:oz+dz*res.d,vx:(rnd()-.5)*2,vy:1+rnd()*2,vz:(rnd()-.5)*2,life:.35,spark:false});
   }
   for(let u of police.units)if(!u.dead&&Math.hypot(u.x-ox,u.z-oz)<90){Police.addHeat(police,3,()=>{});break;}
   if(hitAny){let hm=gid('hitMarker');if(hm){hm.classList.toggle('head',head);hm.classList.add('on');setTimeout(()=>hm.classList.remove('on'),70);}}
   if(a.mag<=0&&a.res>0)startReload();
  }
  function ray(ox,oy,oz,dx,dy,dz,range){
   let step=.5,best=null,bestHead=false;
   for(let d=.6;d<=range;d+=step){
    let x=ox+dx*d,y=oy+dy*d,z=oz+dz*d;
    if(Terrain.surface(x,z,y)>y+.05)return {d,e:null};
    for(let b of Physics.nearby(world.boxes,x,z,1.2)){
     if(x>b[0]&&x<b[2]&&z>b[1]&&z<b[3]){let top=b.length>=6?b[5]:70,bot=b.length>=6?b[4]:0;if(top>5e5)continue;if(y<top&&y>bot-.2)return {d,e:null};}
    }
    {let gv=Gangs.hit(x,y,z);if(gv)return {d,e:null,veh:gv};if(typeof Wanted!=='undefined'){let wh=Wanted.hit(x,y,z);if(wh)return {d,e:null,heli:wh};}}
    if(typeof PoliceChopper!=='undefined'&&PoliceChopper.hitTest(x,y,z,4.8)){PoliceChopper.damage(18);return {d,e:null};}
    for(let e of enemies){
     if(e.state==='dead')continue;
     let ex=x-e.x,ez=z-e.z,h=y-e.groundY;if(ex*ex+ez*ez<1.44&&h>-.3&&h<2.2)e.supp=1.6;
     let sc0=e.scale||1,hf=(e.crouch?.72:1)*sc0;if(h<-.1||h>1.9*hf)continue;
     let r2=ex*ex+ez*ez;
     if(h>1.45*hf&&h<1.85*hf&&r2<(.2*sc0)**2)return {d,e,head:true};
     if(r2<(.4*sc0)**2)return {d,e,head:false};
    }
   }
   return {d:range,e:null};
  }
  function damageEnemy(e,dm,head,sx,sz){
   let T0=e.T||TYPES[e.type];
   if(T0.shield&&e.stun<=0&&sx!==undefined){let d0=Math.hypot(sx-e.x,sz-e.z)||1,f0=(-Math.sin(e.yaw)*(sx-e.x)-Math.cos(e.yaw)*(sz-e.z))/d0;if(f0>.5){dm*=.12;head=false;for(let q=0;q<3&&particles.length<85;q++)particles.push({x:e.x-Math.sin(e.yaw)*.8,y:e.groundY+1.2,z:e.z-Math.cos(e.yaw)*.8,vx:(rnd()-.5)*5,vy:rnd()*3,vz:(rnd()-.5)*5,life:.25,spark:true});}}
   if(T0.armor)dm*=head?1.2:T0.armor;
   if(sx!==undefined){e.lsx=sx;e.lsz=sz;}e.lastDm=dm;
   e.hp-=dm;e.alert=true;if(e.state!=='dead')e.state='combat';e.lostT=0;if(!T0.noflinch)e.stagger=.28;e.hitT=2;showDmg(dm,head);
   for(let o of enemies)if(o!==e&&o.state==='idle'&&Math.hypot(o.x-e.x,o.z-e.z)<32){o.state='combat';o.alert=true;o.lostT=0;}
   if(e.type==='thug'&&!e.fled&&e.hp>0&&e.hp<e.max*.25){e.fled=true;e.flee=4;}
   if(e.hp<=0)killEnemy(e,head);
  }
  const _dmgPool=[];let _dmgCursor=0;
  function showDmg(dm,head){
   let box=gid('dmgNums');if(!box)return;
   if(!_dmgPool.length){for(let i=0;i<10;i++){let el=document.createElement('div');el.style.display='none';box.appendChild(el);_dmgPool.push(el);}}
   let d=_dmgPool[_dmgCursor];_dmgCursor=(_dmgCursor+1)%_dmgPool.length;
   d.textContent=Math.round(dm)+(head?'!':'');
   d.className='';d.style.display='block';
   d.style.left=(46+Math.random()*8)+'%';d.style.top=(40+Math.random()*6)+'%';
   void d.offsetWidth;
   d.className=head?'dn head':'dn';
   if(d._t)clearTimeout(d._t);
   d._t=setTimeout(()=>{d.style.display='none';},700);
  }
  function drop(kind,x,z,w){pickups.push({kind,x,z,w,t:0,life:120});}
  function killEnemy(e,head){
   e.state='dead';e.deadT=0;P.kills++;mark();
   if(e.lsx!==undefined&&typeof Phys!=='undefined'){let ux=e.x-e.lsx,uz=e.z-e.lsz,dl=Math.hypot(ux,uz)||1;Phys.knock(e,ux/dl,uz/dl,Math.max(2.5,Math.min(8,2.5+(e.lastDm||0)*.04)));}
   if((e.type==='swat'||e.wanted)&&police)Police.addHeat(police,18,()=>{});
   if(P.down){P.secondWinds=(P.secondWinds||0)+1;P.sw=P.secondWinds;P.grace=2.0;revive(50,'SECOND WIND! +50 HP');EngineAudio.whoosh(settings.effectsVolume);achCheck();}if(!e.contract&&e.type!=='boss'&&typeof Gangs!=='undefined')Gangs.heatUp(1);
   let T=e.T||TYPES[e.type],pay=Math.round((T.reward+(head?25:0))*(1+.1*sk('scav')));wallet.state.coins+=pay;wallet.save();
   if(!e.silent){feedAdd((({guard:'GUARD',boss:'TARGET',sniper:'SNIPER',shield:'RIOT UNIT',runner:'RUNNER',heavy:'HEAVY'})[e.type]||e.name||'THUG')+' ELIMINATED'+(head?' · HEADSHOT':'')+(pay?'  +$'+pay:''));
   Fever.hit(head?'HEADSHOT!':'ELIMINATED',Math.max(20,T.reward/2),'hot');}if(e.onKill)e.onKill(e);
   if(e.type==='guard'&&!e.silent)Police.addHeat(police,90,t=>Missions.notify(mission,t,'bad'));
   let x=e.x,z=e.z;
   if(e.type==='heavy'){drop('armor',x,z);drop('ammo',x+1.2,z,P.cur);}
   if(e.type==='sniper'&&!P.own.rifle)drop('weapon',x,z,'rifle');
   if(e.type==='guard'){drop(!P.own.rifle?'weapon':'ammo',x,z,'rifle');}
   else if(!P.own.smg)drop('weapon',x,z,'smg');
   else if(!P.own.shotgun)drop('weapon',x,z,'shotgun');
   else{let q=rnd();if(q<.4)drop('ammo',x,z,ORDER.filter(k=>P.own[k])[Math.floor(rnd()*ORDER.filter(k=>P.own[k]).length)]);else if(q<.55)drop('med',x,z);else if(q<.7)drop('armor',x,z);else if(q<.85)drop('gren',x,z,GORDER[Math.floor(rnd()*3)]);}
   if(e.group&&e.group.list.every(en=>en.state==='dead'))e.group.cool=150;
  }
  function collect(p){
   if(p.kind==='med'){if(P.med>=9)return false;P.med++;Fever.callout('MEDKIT','good');}
   else if(p.kind==='armor'){if(P.armor>=100)return false;let ad=Math.round(50*(1+.25*sk('arm')));P.armor=Math.min(100,P.armor+ad);Fever.callout('ARMOR +'+ad,'cyan');}
   else if(p.kind==='gren'){if(P.gren[p.w]>=9)return false;P.gren[p.w]++;Fever.callout('GRENADE · '+GREN[p.w].n,'');}
   else if(p.kind==='ammo'){let k=P.own[p.w]?p.w:P.cur,w=W[k];P.ammo[k].res=Math.min(300,P.ammo[k].res+Math.round(w.res*.5*(1+.25*sk('scav'))));Fever.callout('AMMO · '+w.n,'');}
   else if(p.kind==='weapon'){let w=W[p.w];if(!P.own[p.w]){P.own[p.w]=true;P.ammo[p.w]={mag:w.mag,res:w.res};P.cur=p.w;Fever.callout('NEW WEAPON','cyan',w.n);}else{P.ammo[p.w].res=Math.min(300,P.ammo[p.w].res+w.res);Fever.callout('AMMO · '+w.n,'');}}
   mark();EngineAudio.cue('coin',settings.effectsVolume);return true;
  }
  function enemyShoot(e,T,d){
   let me=who(),acc=Math.max(.12,T.acc-d*.012-Math.min(.25,Math.abs(me.actual||0)*(walker?.04:.012)));if(e.supp>0)acc*=.55;
   EngineAudio.cue('gun',settings.effectsVolume*Math.max(.12,.3-d*.004));
   let ox=e.x,oz=e.z,oy=e.groundY+1.3;
   for(let q=1;q<=3&&particles.length<85;q++){let t=d*q/4;particles.push({x:ox+(me.x-ox)*t/d,y:oy+(whoY()+tgtH()-.2-oy)*t/d,z:oz+(me.z-oz)*t/d,vx:0,vy:0,vz:0,life:.07,spark:true});}
   if(rnd()<acc){if(!(typeof Companion!=='undefined'&&Companion.redirect(e,T.dmg)))hurt(T.dmg,e.x,e.z);}
  }
  function findCover(e,tgt){
   let tx=tgt.x,tz=tgt.z,ty=whoY()+tgtH(),best=null,bs=1e9;
   for(let b of Physics.nearby(world.boxes,e.x,e.z,16)){
    let top=b.length>=6?b[5]:70;if(top<.8||top>8||(b.length>=6&&(b[4]>1||b[5]>5e5)))continue;
    let w=b[2]-b[0],dd=b[3]-b[1];if(w>40||dd>40)continue;
    let cx=(b[0]+b[2])/2,cz=(b[1]+b[3])/2,dx=cx-tx,dz=cz-tz,dl=Math.hypot(dx,dz)||1,ux=dx/dl,uz=dz/dl;
    let sx=cx,sz=cz;
    for(let i=0;i<60;i++){sx+=ux*.5;sz+=uz*.5;if(sx<b[0]-.95||sx>b[2]+.95||sz<b[1]-.95||sz>b[3]+.95)break;}
    if(!validSpot(sx,sz))continue;
    let de=Math.hypot(sx-e.x,sz-e.z),dp=Math.hypot(sx-tx,sz-tz);
    if(de>16||dp<7)continue;
    if(los(sx,e.groundY+.65,sz,tx,ty,tz))continue;
    let sc=de+(top>2?6:0)-(top<1.4?2:0);
    if(sc<bs){bs=sc;best={x:sx,z:sz};}
   }
   return best;
  }
  function findPeek(spot,tgt){
   let dx=tgt.x-spot.x,dz=tgt.z-spot.z,dl=Math.hypot(dx,dz)||1,tx=-dz/dl,tz=dx/dl,ty=whoY()+1.3;
   for(let off of [1.3,-1.3,2.6,-2.6,3.9,-3.9,5.2,-5.2]){
    let px=spot.x+tx*off,pz=spot.z+tz*off;
    if(validSpot(px,pz)&&los(px,Terrain.surface(px,pz,0)+1.3,pz,tgt.x,ty,tgt.z))return {x:px,z:pz};
   }
   return null;
  }
  function stepEnemy(e,dt,T,tgt){
   e.t+=dt;e.crouch=false;e.coverCd-=dt;e.hitT-=dt;e.meleeCd-=dt;e.grenCd-=dt;if(e.supp>0)e.supp-=dt;
   if(e.state==='dead'){e.deadT+=dt;return;}
   let dx=tgt?tgt.x-e.x:0,dz=tgt?tgt.z-e.z:0,d=tgt?Math.hypot(dx,dz):1e9;
   e.losT-=dt;
   if(tgt&&e.losT<=0){e.losT=.3;e.los=d<T.view*2.2&&los(e.x,e.groundY+((e.cover&&e.cover.phase==='hold')?.7:1.5),e.z,tgt.x,whoY()+tgtH(),tgt.z);}
   let guardAlarm=e.type==='guard'&&baseAlarm;
   let view=guardAlarm?130:T.view;
   if(tgt&&e.state==='idle'&&e.los&&d<view){
    let facing=Math.abs(Math.atan2(Math.sin(Math.atan2(-dx,-dz)-e.yaw),Math.cos(Math.atan2(-dx,-dz)-e.yaw)));
    if(facing<1.15||(d<3.5&&facing<2.2)||e.alert||guardAlarm){e.state='combat';e.alert=true;e.lostT=0;}
   }
   let mvx=0,mvz=0,sp=0;
   if(e.state==='combat'){
    if(!tgt){e.state='idle';e.alert=false;}
    else{
     if(e.los)e.lostT=0;else e.lostT+=dt;
     if(e.lostT>6||d>view*2.3){e.state='idle';e.alert=false;}
     let face=Math.atan2(-dx,-dz);e.yaw+=Math.atan2(Math.sin(face-e.yaw),Math.cos(face-e.yaw))*(1-Math.exp(-dt*9));
     let nx=dx/d,nz=dz/d;
     e.strafeT-=dt;if(e.strafeT<=0){e.strafeT=1.2+rnd()*2;e.strafe=rnd()<.5?-1:1;}
     let rusher=!!T.melee;
     if(!rusher&&!e.cover&&e.los&&d>9&&e.coverCd<=0&&(e.hp<e.max*.75||e.hitT>0||T.tele)){e.coverCd=3.5;if(rnd()<.6){let c=findCover(e,tgt);if(c)e.cover={spot:c,phase:'move',t:0,hold:2,cycles:0,shots:0,peek:null};}}
     let cv=e.cover,mayShoot=!(e.stun>0);
     if(e.melee>0){e.melee-=dt;mayShoot=false;if(e.melee<=0){e.meleeCd=2.6;if(d<2.8){hurt(T.mdmg||12,e.x,e.z);Fever.callout('HIT','hot');}}}
     else if(d<2.2&&e.meleeCd<=0&&!(e.stagger>0)&&!(e.stun>0)){e.melee=T.windup||.55;e.cover=null;cv=null;}
     if(P.cover&&P.coverT>2&&d>8&&d<26&&e.grenCd<=0&&e.stun<=0&&e.melee<=0&&(e.type!=='thug'||rnd()<.4)){e.grenCd=e.type==='boss'?6:e.type==='guard'?9:14;enemyGrenade(e,tgt,d);}
     if(cv){
      cv.t+=dt;
      if(cv.phase==='move'){
       let hx=cv.spot.x-e.x,hz=cv.spot.z-e.z,hd=Math.hypot(hx,hz);
       if(hd<.9){cv.phase='hold';cv.t=0;cv.hold=1.8+rnd()*2.2;}else{mvx=hx/hd;mvz=hz/hd;sp=T.sp*1.25;}
       if(cv.t>6)e.cover=null;mayShoot=false;
      }else if(cv.phase==='hold'){
       sp=0;e.crouch=true;mayShoot=false;
       if(e.supp>0)cv.t=Math.min(cv.t,cv.hold-.4);
       if(e.los&&cv.t>1.2){e.cover=null;e.coverCd=2;}
       else if(cv.t>cv.hold){cv.peek=findPeek(cv.spot,tgt);if(cv.peek){cv.phase='peek';cv.t=0;cv.shots=0;}else if(cv.t>cv.hold+4)e.cover=null;}
      }else if(cv.phase==='peek'){
       let hx=cv.peek.x-e.x,hz=cv.peek.z-e.z,hd=Math.hypot(hx,hz);
       if(hd>.6){mvx=hx/hd;mvz=hz/hd;sp=T.sp*.9;}
       if(cv.shots>=3||cv.t>3.4){cv.phase='back';cv.t=0;}
      }else if(cv.phase==='back'){
       let hx=cv.spot.x-e.x,hz=cv.spot.z-e.z,hd=Math.hypot(hx,hz);mayShoot=false;
       if(hd<.9){cv.cycles++;if(cv.cycles>=4)e.cover=null;else{cv.phase='hold';cv.t=0;cv.hold=1.5+rnd()*2;}}else{mvx=hx/hd;mvz=hz/hd;sp=T.sp*1.1;}
      }
     }else if(rusher){mvx=nx-nz*Math.sin(e.t*5)*.55;mvz=nz+nx*Math.sin(e.t*5)*.55;sp=d>1.6?T.sp:0;mayShoot=false;}
     else if(e.flee>0){e.flee-=dt;mvx=-nx;mvz=-nz;sp=T.sp*1.1;}
     else if(d>T.pref+5){mvx=nx;mvz=nz;sp=T.sp;}
     else if(d<T.pref-5){mvx=-nx;mvz=-nz;sp=T.sp*.7;}
     else{mvx=-nz*e.strafe;mvz=nx*e.strafe;sp=T.sp*.55;}
     e.cd-=dt;
     if(T.tele){
      if(e.tele>0){e.tele-=dt;sp=0;if(!e.los||e.stun>0||e.stagger>0)e.tele=0;else if(e.tele<=0){e.cd=T.cd;if(cv)cv.shots++;enemyShoot(e,T,d);}}
      else if(mayShoot&&e.los&&d<T.range&&e.cd<=0&&!(e.stagger>0)){e.tele=T.tele;if(worldTime-lastSniperWarn>9){lastSniperWarn=worldTime;Fever.callout('SNIPER!','hot','RED LASER · MOVE OR TAKE COVER');EngineAudio.cue('failed',settings.effectsVolume*.6);}}
     }
     else if(mayShoot&&e.los&&d<T.range&&e.cd<=0&&!(e.flee>0)&&!(e.stagger>0)){e.cd=(cv?.35:T.cd*(.8+rnd()*.5));if(cv)cv.shots++;enemyShoot(e,T,d);}
    }
   }else{
    e.cover=null;if(e.noise>0){e.noise-=dt;if(e.noise<=0){e.state='combat';e.alert=true;e.lostT=0;}}e.wander-=dt;
    if(e.wander<=0){e.wander=2+rnd()*4;e.wx=e.home.x+(rnd()-.5)*10;e.wz=e.home.z+(rnd()-.5)*10;}
    let hx=e.wx-e.x,hz=e.wz-e.z,hd=Math.hypot(hx,hz);
    if(hd>1.2){mvx=hx/hd;mvz=hz/hd;sp=1.3;let face=Math.atan2(-hx,-hz);e.yaw+=Math.atan2(Math.sin(face-e.yaw),Math.cos(face-e.yaw))*(1-Math.exp(-dt*5));}
   }
   if(e.stagger>0){e.stagger-=dt;sp=0;}
   if(e.stun>0){e.stun-=dt;sp=Math.min(sp,.8);e.yaw+=dt*2.4;}
   if(e.melee>0)sp=0;
   if(sp>0){
    let nx=e.x+mvx*sp*dt,nz=e.z+mvz*sp*dt,moved=false;
    if(!Pedestrian.blocked(nx,nz,world.boxes,[],null,e.groundY)){e.x=nx;e.z=nz;moved=true;}
    else if(!Pedestrian.blocked(nx,e.z,world.boxes,[],null,e.groundY)){e.x=nx;moved=true;}
    else if(!Pedestrian.blocked(e.x,nz,world.boxes,[],null,e.groundY)){e.z=nz;moved=true;}
    e.actual=moved?sp:0;
   }else e.actual=0;
   e.animSpeed+=(e.actual-e.animSpeed)*(1-Math.exp(-dt*9));e.phase+=e.actual*dt*2.4;
   e.groundY+=(Terrain.surface(e.x,e.z,0)-e.groundY)*(1-Math.exp(-dt*12));
  }

  function throwVel(ch){let yaw=walker.yaw,el=.62,sp=10+12*Math.max(0,Math.min(1,ch));return {vx:-Math.sin(yaw)*Math.cos(el)*sp,vz:-Math.cos(yaw)*Math.cos(el)*sp,vy:Math.sin(el)*sp};}
  function arcPoints(){
   if(!walker)return [];
   let v=throwVel(P.charge),x=walker.x,y=py()+1.5,z=walker.z,vy=v.vy,out=[];
   for(let i=0;i<46;i++){
    let dt=.05;vy-=18*dt;x+=v.vx*dt;z+=v.vz*dt;y+=vy*dt;
    let gh=Terrain.surface(x,z,y),hit=false;
    for(let b of Physics.nearby(world.boxes,x,z,2)){if(x>b[0]&&x<b[2]&&z>b[1]&&z<b[3]){let top=b.length>=6?b[5]:70,bot=b.length>=6?b[4]:0;if(top<5e5&&y<top&&y>bot-.2){hit=true;break;}}}
    if(y<=gh+.1||hit){out.push({x,y:Math.max(y,gh+.1),z,end:true});break;}
    out.push({x,y,z,end:false});
   }
   return out;
  }
  function noise(r){let me=who();for(let e of enemies)if(e.state==='idle'&&e.noise<=0&&Math.hypot(e.x-me.x,e.z-me.z)<r)e.noise=.6+rnd()*.5;}
  function throwNade(kind,x,y,z,vx,vy,vz,hostile){nades.push({kind,x,y,z,vx,vy,vz,t:GREN[kind].fuse,hostile:!!hostile,spin:0});}
  function aimStart(){if(!walker||P.down||P.dead||Ops.isOpen)return;if(P.gren[P.gSel]<=0){Fever.callout('NO '+GREN[P.gSel].n,'hot','B TO SWITCH');return;}P.aim=true;P.charge=0;}
  function aimRelease(){
   if(!P.aim)return;P.aim=false;let k2=P.gSel;
   if(!walker||P.down||P.dead||P.flash>1||Ops.isOpen||P.gren[k2]<=0){P.charge=0;return;}
   P.gren[k2]--;mark();let v=throwVel(P.charge);throwNade(k2,walker.x,py()+1.5,walker.z,v.vx,v.vy,v.vz,false);P.charge=0;P.exposed=.8;noise(30);EngineAudio.cue('foot',settings.effectsVolume*.6);
  }
  function cycleNade(){let i=GORDER.indexOf(P.gSel);P.gSel=GORDER[(i+1)%3];Fever.callout(GREN[P.gSel].n,'cyan','x'+P.gren[P.gSel]);}
  function enemyGrenade(e,tgt,d){
   let T2=Math.max(.9,d/13),sy=e.groundY+1.6,ty=Terrain.surface(tgt.x,tgt.z,0)+.3;
   throwNade('frag',e.x,sy,e.z,(tgt.x-e.x)/T2,(ty-sy+.5*18*T2*T2)/T2,(tgt.z-e.z)/T2,true);
   Fever.callout('GRENADE!','hot','LEAVE COVER');EngineAudio.cue('failed',settings.effectsVolume*.8);
  }
  function explode(g){
   let by=g.y,me=who();
   if(g.kind==='smoke'){smokes.push({x:g.x,y:Terrain.surface(g.x,g.z,0),z:g.z,r:7,t:13,age:0});for(let q=0;q<10&&particles.length<85;q++)particles.push({x:g.x,y:by+.4,z:g.z,vx:(rnd()-.5)*5,vy:1+rnd()*2,vz:(rnd()-.5)*5,life:.8,spark:false});EngineAudio.cue('boost',settings.effectsVolume*.5);return;}
   if(g.kind==='flash'){
    EngineAudio.cue('impact',settings.effectsVolume*.8);
    for(let q=0;q<14&&particles.length<85;q++)particles.push({x:g.x,y:by+.5,z:g.z,vx:(rnd()-.5)*14,vy:rnd()*6,vz:(rnd()-.5)*14,life:.35,spark:true});
    for(let e of enemies){if(e.state==='dead')continue;let d=Math.hypot(e.x-g.x,e.z-g.z);if(d<14&&los(g.x,by+.5,g.z,e.x,e.groundY+1.3,e.z)){e.stun=Math.max(e.stun,3.6*(1-d/20));e.cover=null;e.state='combat';e.alert=true;}}
    let dp=Math.hypot(me.x-g.x,me.z-g.z);
    if(dp<14&&los(g.x,by+.5,g.z,me.x,whoY()+1.3,me.z)){let fx=-Math.sin(me.yaw),fz=-Math.cos(me.yaw),vx=(g.x-me.x)/(dp||1),vz=(g.z-me.z)/(dp||1);if(fx*vx+fz*vz>-.25)P.flash=Math.max(P.flash,2.4*(1-dp/18));}
    return;
   }
   EngineAudio.cue('impact',settings.effectsVolume);
   for(let q=0;q<30&&particles.length<85;q++)particles.push({x:g.x,y:by+.5,z:g.z,vx:(rnd()-.5)*18,vy:2+rnd()*9,vz:(rnd()-.5)*18,life:.9,spark:q%2===0});
   if(Math.hypot(me.x-g.x,me.z-g.z)<70&&!Controls.reduced){shakeTime=.4;shakePower=.9;}
   for(let e of enemies){if(e.state==='dead')continue;let d=Math.hypot(e.x-g.x,e.z-g.z);if(d<9){let blocked=!los(g.x,by+.6,g.z,e.x,e.groundY+.8,e.z),dmg=170*(1-d/9)*(blocked?.2:1);if(dmg>2){if(!g.hostile)damageEnemy(e,dmg,false);else{e.hp-=dmg*.5;if(e.hp<=0)killEnemy(e,false);}}}}
   let dp=Math.hypot(me.x-g.x,me.z-g.z);
   if(dp<9){let blocked=!los(g.x,by+.6,g.z,me.x,whoY()+.8,me.z);hurt(80*(1-dp/9)*(blocked?.25:1),g.x,g.z);}
   for(let b of City.barricades)if(!b.broken&&Math.hypot(g.x-b.x,g.z-b.z)<b.len/2+4)smashBarricade(b,'GRENADE BLAST!');
   Gangs.blast(g.x,g.z,9,170);
   if(typeof Phys!=='undefined')Phys.blast(g.x,g.z,12,11);
   if(!g.hostile)Police.addHeat(police,40,()=>{});
  }
  function stepNades(dt){
   for(let i=nades.length-1;i>=0;i--){
    let g=nades[i],steps=Math.max(1,Math.ceil(dt/.02)),h=dt/steps;
    for(let s2=0;s2<steps;s2++){
     let px=g.x,pz=g.z;g.vy-=18*h;g.x+=g.vx*h;g.z+=g.vz*h;g.y+=g.vy*h;
     for(let b of Physics.nearby(world.boxes,g.x,g.z,2)){
      if(g.x>b[0]&&g.x<b[2]&&g.z>b[1]&&g.z<b[3]){
       let top=b.length>=6?b[5]:70,bot=b.length>=6?b[4]:0;if(top>5e5||!(g.y<top&&g.y>bot-.2))continue;
       if(g.y>top-.35&&top<2){g.y=top;g.vy=Math.abs(g.vy)*.3;g.vx*=.6;g.vz*=.6;}
       else{let ox=Math.min(g.x-b[0],b[2]-g.x),oz=Math.min(g.z-b[1],b[3]-g.z);if(ox<oz){g.x=px;g.vx=-g.vx*.4;}else{g.z=pz;g.vz=-g.vz*.4;}}
      }
     }
     let gh=Terrain.surface(g.x,g.z,g.y);
     if(g.y<=gh+.12){g.y=gh+.12;if(g.vy<-2){g.vy=-g.vy*.3;g.vx*=.55;g.vz*=.55;}else{g.vy=0;g.vx*=.9;g.vz*=.9;}}
    }
    g.spin+=dt*9;g.t-=dt;
    if(g.t<=0){explode(g);nades.splice(i,1);}
   }
   for(let i=smokes.length-1;i>=0;i--){smokes[i].t-=dt;smokes[i].age+=dt;if(smokes[i].t<=0)smokes.splice(i,1);}
  }
  function tdTarget(){
   if(!walker)return null;let best=null,bd=2.5;
   for(let e of enemies){
    if(e.state==='dead')continue;let dx=walker.x-e.x,dz=walker.z-e.z,d=Math.hypot(dx,dz);if(d>bd)continue;
    let fx=-Math.sin(e.yaw),fz=-Math.cos(e.yaw),dot=(fx*dx+fz*dz)/(d||1),behind=dot<-.25,stunned=e.stun>0||e.stagger>.5;
    if(stunned||(behind&&(e.state==='idle'||(e.state==='combat'&&!e.los)||d<1.8))){best=e;bd=d;}
   }
   return best;
  }
  function counter(e){e.melee=0;e.stagger=1.5;e.stun=1.3;e.cover=null;e.hp-=30;showDmg(30,false);Fever.callout('COUNTER!','good','X AGAIN FOR A TAKEDOWN');Fever.hit('COUNTER',40,'good');EngineAudio.cue('impact',settings.effectsVolume*.7);if(e.hp<=0)killEnemy(e,false);}
  function melee(){
   if(!walker||P.down||P.dead||Ops.isOpen)return;
   let w=enemies.find(e=>e.state!=='dead'&&e.melee>0&&Math.hypot(e.x-walker.x,e.z-walker.z)<3.3);
   if(w){counter(w);return;}
   let t=tdTarget();
   if(!t){Fever.callout('NO TAKEDOWN','hot','GET BEHIND AN UNAWARE ENEMY');return;}
   let fx=-Math.sin(t.yaw),fz=-Math.cos(t.yaw);
   walker.x=t.x-fx*.9;walker.z=t.z-fz*.9;walker.yaw=Math.atan2(-(t.x-walker.x),-(t.z-walker.z));walker.vx=walker.vz=0;
   t.silent=true;t.hp=0;killEnemy(t,false);
   wallet.state.coins+=25;wallet.save();feedAdd('SILENT TAKEDOWN  +$25');Fever.hit('TAKEDOWN',40,'cyan');EngineAudio.cue('foot',settings.effectsVolume*.7);
   if(P.cover){P.cover=false;P.coverBox=null;}
  }
  function vault(){
   let b=P.coverBox;if(!b)return;let top=b.length>=6?b[5]:70;
   if(top>1.5){P.cover=false;P.coverBox=null;return;}
   let n=P.coverN,depth=Math.abs(n[0])>Math.abs(n[1])?b[2]-b[0]:b[3]-b[1];
   let nx=walker.x-n[0]*(1.5+depth),nz=walker.z-n[1]*(1.5+depth);
   if(!Pedestrian.blocked(nx,nz,world.boxes,[],null,walker.groundY)){walker.x=nx;walker.z=nz;P.coverN=[-n[0],-n[1]];walker.yaw=Math.atan2(-n[0],-n[1]);P.exposed=.3;Fever.callout('VAULTED','cyan');}
  else{P.cover=false;P.coverBox=null;}
  }

  const BOSSES={
   dominic:{name:'IRON DOMINIC',base:'heavy',hp:720,arena:[-1840,40],reward:4000,gems:8,unlock:2,scale:1.25},
   viper:{name:'VIPER-7',base:'sniper',hp:480,arena:[-1860,-900],reward:5500,gems:10,unlock:'dominic',scale:1.12},
   kane:{name:'GENERAL KANE',base:'guard',hp:560,arena:[-1840,-1840],reward:7500,gems:14,unlock:'viper',scale:1.2}
  };
  function spawnBoss(id,x,z){
   let B=BOSSES[id];if(!B)return null;let e=makeEnemy('boss',x,z,null);if(!e)return null;
   e.T={...TYPES[B.base],reward:0,hp:B.hp};e.hp=e.max=B.hp;e.name=B.name;e.bossId=id;e.bph=1;e.scale=B.scale;e.arena={x:B.arena[0],z:B.arena[1],r:30};e.contract=true;e.state='idle';e.home={x,z};
   return e;
  }
  function minion(type,x,z){let sp=validSpot(x,z)?{x,z}:{x:x+3,z:z+3};let m=makeEnemy(type,sp.x,sp.z,null);if(m){m.minion=true;m.contract=true;m.state='combat';m.alert=true;}return m;}
  function clearMinions(){for(let i=enemies.length-1;i>=0;i--)if(enemies[i].minion)enemies.splice(i,1);}
  function onPhase(e,ph){
   Fever.callout('PHASE '+ph,'hot',e.name);EngineAudio.cue('failed',settings.effectsVolume);
   let a=e.arena;
   if(e.bossId==='dominic'){
    if(ph===2){minion('runner',a.x+12,a.z+4);minion('runner',a.x-12,a.z-4);e.grenCd=0;e.T={...e.T,cd:e.T.cd*.8};}
    else e.T={...e.T,sp:e.T.sp*1.7,pref:3,mdmg:18,windup:.4,cd:e.T.cd*.8};
   }else if(e.bossId==='viper'){
    if(ph===2){throwNade('smoke',e.x,e.groundY+1,e.z,0,2,0,true);minion('thug',a.x+14,a.z);minion('thug',a.x-14,a.z);e.T={...e.T,cd:1.8};}
    else{Gangs.callWave();e.T={...e.T,cd:1.3,tele:.6};}
   }else if(e.bossId==='kane'){
    if(ph===2){minion('guard',a.x+13,a.z+5);minion('guard',a.x-13,a.z-5);minion('guard',a.x,a.z+15);e.grenCd=0;e.T={...e.T,cd:e.T.cd*.8};}
    else e.T={...e.T,armor:.5,cd:.25,dmg:8};
   }
  }
  function bossStep(dt,tgt){
   for(let e of enemies){
    if(!e.bossId||e.state==='dead')continue;
    let fr=e.hp/e.max,ph=fr>.66?1:fr>.33?2:3;
    if(ph>e.bph){e.bph=ph;onPhase(e,ph);}
    if(e.arena&&tgt){let da=Math.hypot(tgt.x-e.arena.x,tgt.z-e.arena.z);if(da>e.arena.r+30){if(e.state!=='idle'){Fever.callout('RETURN TO THE ARENA','hot',e.name);}e.state='idle';e.alert=false;e.hp=Math.min(e.max,e.hp+e.max*.04*dt);e.wx=e.arena.x;e.wz=e.arena.z;}}
   }
  }
  function update(dt){
   if(!ready){ready=true;}
   // enemy lifecycle
   let px=who().x,pz=who().z;P.max=100+15*sk('vit');if(P.hp>P.max)P.hp=P.max;
   for(let gs of groupsState){
    gs.cool=Math.max(0,gs.cool-dt);
    let d=Math.hypot(gs.g.x-px,gs.g.z-pz);
    if(!gs.spawned&&gs.cool<=0&&d<230)spawnGroup(gs);
    else if(gs.spawned&&d>360)despawnGroup(gs);
    else if(gs.spawned&&gs.list.length&&gs.list.every(e=>e.state==='dead')&&gs.list[0].deadT>40){despawnGroup(gs);}
   }
   let tgt=(!P.dead&&!(!walker&&(Vehicles.classes[s.classId].air)))?who():null;
   bossStep(dt,tgt);
   for(let e of enemies){let T=e.T||TYPES[e.type];if(Math.hypot(e.x-px,e.z-pz)<260)stepEnemy(e,dt,T,tgt);}
   // player
   P.cool=Math.max(0,P.cool-dt);P.exposed=Math.max(0,P.exposed-dt);P.flash=Math.max(0,P.flash-dt);P.grace=Math.max(0,P.grace-dt);P.coverT=P.cover?P.coverT+dt:0;
   if(walker||P.down||P.dead)P.dbAim=false;
   P.dbBlend+=((P.dbAim?1:0)-P.dbBlend)*(1-Math.exp(-dt*10));
   if(!P.dbAim)P.dbYawOff*=Math.exp(-dt*7);
   if(P.aim)P.charge=Math.min(1,P.charge+dt*1.1);
   stepNades(dt);P.tdReady=!!tdTarget();
   {let fx=gid('flashFx');if(fx)fx.style.opacity=String(Math.min(1,P.flash*.8));}
   if(!(k.handbrake))vaultLatch=false;
   if(P.reload>0){P.reload-=dt;if(P.reload<=0){let w=W[P.cur],a=P.ammo[P.cur],n=Math.min(magOf(P.cur)-a.mag,a.res);a.mag+=n;a.res-=n;mark();}}
   if(walker&&!P.down&&!P.dead){
    P.idle+=dt;
    if(P.idle>6&&P.hp<P.max)P.hp=Math.min(P.max,P.hp+4*dt);
    if(P.fire&&(W[P.cur].auto||P.cool<=0))shoot();
    if(P.cover){
     if(k.forward||k.back){P.cover=false;P.coverBox=null;}
     else if(k.handbrake&&!vaultLatch){vaultLatch=true;vault();}
     else{
      let sl=(k.right?1:0)-(k.left?1:0);
      if(sl&&P.coverBox){
       let b=P.coverBox,n=P.coverN,t=[-n[1],n[0]],cy=walker.camYaw||0,sg=Math.sign(Math.cos(cy)*t[0]-Math.sin(cy)*t[1])||1;
       let nx2=walker.x+t[0]*sg*sl*2.2*dt,nz2=walker.z+t[1]*sg*sl*2.2*dt;
       let cx=Physics.clamp(nx2,b[0],b[2]),cz=Physics.clamp(nz2,b[1],b[3]),vx=nx2-cx,vz=nz2-cz,vl=Math.hypot(vx,vz);
       if(vl>.01&&vl<1.4){let ux=vx/vl,uz=vz/vl,ax=cx+ux*.75,az=cz+uz*.75;if(!Pedestrian.blocked(ax,az,world.boxes,[],null,walker.groundY)){walker.x=ax;walker.z=az;P.coverN=[ux,uz];if(!P.fire)walker.yaw=Math.atan2(ux,uz);}}
      }
      walker.vx=walker.vz=0;
     }
    }
   }else if(!walker&&!P.down&&!P.dead&&P.fire&&(W[P.cur].auto||P.cool<=0))shoot();
   if(P.down){
    P.bleed-=dt;P.para+=dt/6;
    if(P.fire&&P.cool<=0)shoot();
    if(P.reviving>0){P.reviving-=dt;if(P.reviving<=0)revive(50,'REVIVED');}
    else if(P.bleed<=0)die();
   }
   if(P.dead>0){P.dead-=dt;if(P.dead<=0)respawn();}
   // pickups
   for(let i=pickups.length-1;i>=0;i--){let p=pickups[i];p.t+=dt;p.life-=dt;if(p.life<=0){pickups.splice(i,1);continue;}
    if(walker&&!P.down){let dd=Math.hypot(p.x-walker.x,p.z-walker.z);if(dd<6&&dd>1){p.x+=(walker.x-p.x)/dd*8*dt;p.z+=(walker.z-p.z)/dd*8*dt;}if(dd<2.4&&collect(p))pickups.splice(i,1);}}
   saveT+=dt;achT+=dt;if(achT>1){achT=0;achCheck();}if(dirty&&saveT>1.5){saveT=0;save();}
   updateHud();
  }
  function updateHud(){
   let ret=gid('dbReticle');
   let showRet=(P.dbAim||P.down)&&!P.dead&&mode==='PLAYING'&&!Ops.isOpen&&!(typeof HealHub!=='undefined'&&HealHub.isOpen);
   if(ret){
    ret.hidden=!showRet;
    if(showRet){
     ret.classList.toggle('downed',!!P.down);
     let w0=W[P.cur],a0=P.ammo[P.cur];
     gid('dbTag').textContent=(P.down?'FIGHT FOR YOUR LIFE · ':'DRIVE-BY · ')+w0.n+' · '+a0.mag+'/'+a0.res;
    }
   }
   let on=!!walker||P.down||P.dead||P.dbAim;
   let hud=gid('combatHud');if(hud)hud.hidden=!on;
   if(!on)return;
   let w=W[P.cur],a=P.ammo[P.cur];
   gid('hpFill').style.width=Math.max(0,P.hp/P.max*100)+'%';gid('hpText').textContent=Math.ceil(P.hp);
   gid('arFill').style.width=Math.max(0,P.armor)+'%';gid('arText').textContent=Math.ceil(P.armor);
   gid('wName').textContent=w.n+(P.reload>0?' · RELOADING':P.dbAim?' · DRIVE-BY':'');
   gid('wAmmo').textContent=a.mag+' / '+a.res;
   gid('wMed').textContent=P.dbAim?'HOLD RMB AIM · LMB/J FIRE · WASD STEER · K RELOAD':'MEDKITS '+P.med+' · G '+GREN[P.gSel].n+' x'+P.gren[P.gSel]+' · B SWITCH · X TAKEDOWN · K RELOAD';
   {let bb=gid('bossBar'),bo=enemies.find(e=>e.bossId&&e.state!=='dead');if(bb){bb.hidden=!bo;if(bo){gid('bbName').textContent=bo.name;gid('bbPhase').textContent='PHASE '+bo.bph+' / 3';gid('bbFill').style.width=Math.max(0,bo.hp/bo.max*100)+'%';}}}
   let d=gid('downFx');
   if(d){d.hidden=!P.down;if(P.down){gid('downTitle').textContent='FIGHT FOR YOUR LIFE';let sec=Math.max(0,Math.ceil(P.bleed));let paraTxt=P.para>=1?'E · PARAMEDIC ($'+REVIVE_FEE+')':'PARAMEDIC EN ROUTE…';gid('downSub').textContent='BLEED-OUT '+sec+'s · KILL 1 ENEMY FOR SECOND WIND!\nWASD CRAWL · LMB / J FIRE PISTOL'+(P.reviving>0?' · REVIVING…':(P.med>0?' · L MEDKIT ('+P.med+')':'')+' · '+paraTxt);}}
  }
  const ACH=[['firstblood','FIRST BLOOD',3,()=>P.kills>=1],['sharp','SHARPSHOOTER',10,()=>P.kills>=50],['arsenal','FULL ARSENAL',5,()=>ORDER.every(k=>P.own[k])],['bounty','BOUNTY HUNTER',8,()=>P.bountyDone>=1],['heist','HEIST CREW',15,()=>P.heistDone>=1],['contracts3','CONTRACT KILLER',10,()=>P.contracts>=3],['boss1','BOSS SLAYER',12,()=>P.bosses.length>=1],['pilot','PILOT LICENSE',12,()=>P.lessons>=5],['secondwind','SECOND WIND',10,()=>(P.secondWinds||0)>=1||(P.sw||0)>=1],['convoy','CONVOY BREAKER',15,()=>P.convoy>=1],['rush','STUNT RUSH ACE',12,()=>P.rush>=3000],['race1','STREET RACER',15,()=>P.races>0],['race3','CIRCUIT CHAMPION',30,()=>P.races===7],['podium','ON THE PODIUM',10,()=>P.podium>=3],['wrecker','WRECKING CREW',12,()=>P.wrecks>=10],['allround','DISTRICT KING',40,()=>P.lessons>=5&&P.league>=1&&P.armoryDone>=1&&P.convoy>=1&&P.races>0],['league','STUNT LEGEND',12,()=>P.league>=1],['armory','ARMORY RAIDER',20,()=>P.armoryDone>=1],['boss3','KINGPIN',30,()=>P.bosses.length>=3]];
  function achCheck(){for(let [id,label,gems,ok] of ACH){if(!P.ach.includes(id)&&ok()){P.ach.push(id);wallet.state.diamonds+=gems;wallet.save();mark();Fever.callout('ACHIEVEMENT','cyan',label+' · +'+gems+' GEMS');EngineAudio.cue('level',settings.effectsVolume);}}}
  function initMeshes(){
   if(meshes)return;
   const C=G.C;let m={};
   const gun=(len,h,col)=>{let g=new G.Mesh();g.box(0,0,-len/2,.06,h,len,C(col),.4);g.box(0,-h*.9,-len*.1,.05,h*1.4,.07,C('1b222b'),.3);return r.upload(g);};
   m.gun={pistol:gun(.26,.09,'30363d'),smg:gun(.5,.11,'2a2f35'),shotgun:gun(.95,.09,'4a3a2a'),rifle:gun(.98,.11,'33402f')};
   let mk=(col)=>{let g=new G.Mesh();g.tri([0,.22,0],[.13,0,0],[0,0,.13],C(col),1.5);g.tri([0,.22,0],[0,0,.13],[-.13,0,0],C(col),1.5);g.tri([0,.22,0],[-.13,0,0],[0,0,-.13],C(col),1.5);g.tri([0,.22,0],[0,0,-.13],[.13,0,0],C(col),1.5);g.tri([0,-.22,0],[0,0,.13],[.13,0,0],C(col),1.5);g.tri([0,-.22,0],[-.13,0,0],[0,0,.13],C(col),1.5);g.tri([0,-.22,0],[0,0,-.13],[-.13,0,0],C(col),1.5);g.tri([0,-.22,0],[.13,0,0],[0,0,-.13],C(col),1.5);return r.upload(g);};
   m.mark={thug:mk('ff3d4a'),guard:mk('ffb02e'),boss:mk('ffd23f'),alert:mk('ffe066'),swat:mk('3a7bff'),ally:mk('39ff65'),sniper:mk('4de0ff'),shield:mk('4d8bff'),runner:mk('ff8a2e'),heavy:mk('b24dff')};
   {let g=new G.Mesh();g.box(0,.2,-.62,.95,1.25,.09,C('58656f'),.5);g.box(0,.5,-.67,.7,.18,.03,C('4de0ff'),1.4);m.shield=r.upload(g);}
   {let g=new G.Mesh();g.box(0,1.28,-.15,.62,.58,.32,C('2c3238'),.4);g.box(.32,1.52,0,.22,.18,.3,C('2c3238'),.4);g.box(-.32,1.52,0,.22,.18,.3,C('2c3238'),.4);g.box(0,.98,-.16,.5,.24,.22,C('3a4148'),.4);m.plate=r.upload(g);}
   let pk=(col,acc)=>{let g=new G.Mesh();g.box(0,.2,0,.5,.34,.34,C(col),.6);g.box(0,.2,0,.52,.08,.36,C(acc),1.2);return r.upload(g);};
   m.pick={gren:pk('4a6b3a','1b222b'),ammo:pk('d6a018','2a2f35'),med:pk('f2f4f0','d9323c'),armor:pk('2a7bd9','b9dcff'),weapon:pk('2f9e5a','1b222b')};
   m.gren={frag:(()=>{let g=new G.Mesh();g.box(0,0,0,.2,.28,.2,C('4a6b3a'),.5);g.box(0,.17,0,.08,.08,.08,C('c8cdd0'),.8);return r.upload(g);})(),smoke:(()=>{let g=new G.Mesh();g.box(0,0,0,.2,.3,.2,C('9aa3a8'),.5);g.box(0,.17,0,.1,.06,.1,C('3a3f44'),.5);return r.upload(g);})(),flash:(()=>{let g=new G.Mesh();g.box(0,0,0,.2,.3,.2,C('e8eaee'),.7);g.box(0,.17,0,.1,.06,.1,C('ffd23f'),1.4);return r.upload(g);})()};
   {let g=new G.Mesh();for(let [x,y,z,s] of [[0,1.2,0,3],[1.4,.9,.6,2.4],[-1.3,1,-.5,2.6],[.4,2.2,.3,2.2],[-.6,.8,1.5,2],[1,1.8,-1.2,2.1]])g.box(x,y,z,s,s*.85,s,C('b3b9bd'),.1);m.smoke=r.upload(g);}
   {let g=new G.Mesh();for(let i=0;i<24;i++){let a=i*Math.PI/12,b=(i+1)*Math.PI/12,p=(rr,t)=>[Math.cos(t)*rr,.06,Math.sin(t)*rr];g.quad(p(1.1,a),p(1.1,b),p(1.35,b),p(1.35,a),C('ffd23f'),1.4);}m.landing=r.upload(g);}
   {let g=new G.Mesh();g.box(0,.55,0,2.6,1.1,1.1,C('b9b6aa'),.3);g.box(0,.9,.56,2.4,.22,.04,C('d9323c'),.9);g.box(0,.9,-.56,2.4,.22,.04,C('d9323c'),.9);g.box(0,1.12,0,2.7,.06,1.2,C('8f8c82'),.3);m.cover=r.upload(g);}
   meshes=m;
  }
  function layMat(e){let yaw=e.yaw||0;return G.mul(G.mul(G.mul(G.model(e.x,e.groundY||0,e.z,yaw),G.rx(-Math.PI/2)),G.model(0,0,0,-yaw)),G.model(-e.x,-(e.groundY||0),-e.z,0));}
  function draw(cam,range=140){
   initMeshes();
   for(let e of enemies){
    if(Math.hypot(e.x-cam.eye[0],e.z-cam.eye[2])>range)continue;
    let parts=Pedestrian.parts(e);
    if(e.state==='dead'){let lm=layMat(e),k=Math.min(1,e.deadT*3);let lm2=k>=1?lm:G.mul(G.mul(G.mul(G.model(e.x,e.groundY||0,e.z,e.yaw||0),G.rx(-Math.PI/2*k)),G.model(0,0,0,-(e.yaw||0))),G.model(-e.x,-(e.groundY||0),-e.z,0));for(let [name,m] of parts)r.draw(personMeshes[name],G.mul(lm2,m));continue;}
    let cm=(e.crouch||(e.scale||1)>1)?bodyMat(e,(e.crouch?.72:1)*(e.scale||1),e.scale||1):null;
    for(let [name,m] of parts)r.draw(personMeshes[name],cm?G.mul(cm,m):m);
    let base=G.model(e.x,(e.groundY||0),e.z,e.yaw);
    {let gm=G.mul(base,G.model(.24,1.18,-.22,0)),gk=(e.type==='guard'||e.type==='boss'||e.type==='sniper')?'rifle':e.type==='shield'?'pistol':'smg';if(e.type!=='runner')r.draw(meshes.gun[gk],cm?G.mul(cm,gm):gm);
     if(e.type==='shield'||(e.T&&e.T.shield)){let sm=G.mul(base,G.model(0,0,0,0));r.draw(meshes.shield,cm?G.mul(cm,sm):sm);}
     if(e.type==='heavy'||(e.T&&e.T.armor))r.draw(meshes.plate,cm?G.mul(cm,base):base);
     if(e.tele>0){let me=who(),px2=me.x,pz2=me.z,py2=whoY()+1.1;for(let q=1;q<=10;q++){let t=q/10;r.draw(sparkMesh,G.model(e.x+(px2-e.x)*t,e.groundY+1.3+(py2-e.groundY-1.3)*t,e.z+(pz2-e.z)*t));}}}
    let mk=e.melee>0?meshes.mark.alert:e.state==='combat'?meshes.mark[e.type]:e.alert?meshes.mark.alert:null;
    if(mk)r.draw(mk,G.model(e.x,(e.groundY||0)+2.25+Math.sin(worldTime*4)*.05,e.z,worldTime*2));
   }
   for(let cp of City.coverProps){if(Math.hypot(cp.x-cam.eye[0],cp.z-cam.eye[2])>range*1.6)continue;r.draw(meshes.cover,G.model(cp.x,Terrain.surface(cp.x,cp.z,0),cp.z,cp.yaw));}
   for(let p of pickups){if(Math.hypot(p.x-cam.eye[0],p.z-cam.eye[2])>range)continue;r.draw(meshes.pick[p.kind],G.model(p.x,Terrain.surface(p.x,p.z,0)+.45+Math.sin(p.t*3)*.08,p.z,p.t*1.6));}
   for(let g of nades)r.draw(meshes.gren[g.kind],G.model(g.x,g.y,g.z,g.spin));
   for(let sm of smokes){if(Math.hypot(sm.x-cam.eye[0],sm.z-cam.eye[2])>range*1.6)continue;let grow=Math.min(1,.35+sm.age*.9),fade=Math.min(1,sm.t/2.5),sc=sm.r/4.2*grow*(.55+.45*fade);r.draw(meshes.smoke,G.mul(G.model(sm.x,sm.y,sm.z,sm.age*.12),new Float32Array([sc,0,0,0,0,sc,0,0,0,0,sc,0,0,0,0,1])));}
   if(P.aim&&walker){let pts=arcPoints();for(let i=0;i<pts.length;i+=2){let q=pts[i];r.draw(sparkMesh,G.model(q.x,q.y,q.z));}if(pts.length){let q=pts[pts.length-1];r.draw(meshes.landing,G.model(q.x,q.y+.05,q.z,worldTime));}}
   if(walker&&!P.dead){
    let base=G.model(walker.x,py(),walker.z,walker.yaw);
    if(P.down){let gm=G.mul(base,G.model(.22,.56,-.32,0));r.draw(meshes.gun.pistol,gm);}
    else{let gm=G.mul(base,G.model(.24,1.18,-.22,0));r.draw(meshes.gun[P.cur],(P.cover&&P.exposed<=0)?G.mul(crouchMat(walker),gm):gm);}
   }
  }
  function drawDriveBy(mat,car){
   if(P.dbBlend<0.05)return;initMeshes();
   let v=Vehicles.classes[car.classId]||Vehicles.classes[0];
   let sgn=P.dbSide||-1,out=(v.width*.5+.26)*P.dbBlend,hy=Math.min(1.32,v.height*.78);
   let gm=G.mul(mat,G.model(sgn*out,hy,-.12,P.dbYawOff));
   r.draw(personMeshes.arm,G.mul(gm,G.mul(G.model(0,.04,.16,0),G.rx(Math.PI/2))));
   r.draw(meshes.gun[P.cur==='smg'?'smg':'pistol'],G.mul(gm,G.model(0,.02,-.24,0)));
  }
  function resetRun(){nades.length=0;smokes.length=0;P.aim=false;P.charge=0;P.flash=0;P.hp=100;P.armor=0;P.down=false;P.dead=0;P.fire=false;P.reload=0;P.cool=0;P.bleed=0;P.reviving=0;P.dbAim=false;P.dbYawOff=0;P.dbBlend=0;P.grace=0;for(let a of arcs)a.t=0;for(let gs of groupsState){gs.cool=0;gs.spawned=false;gs.list.length=0;}enemies.length=0;pickups.length=0;let d=gid('downFx');if(d)d.hidden=true;let w=gid('wastedFx');if(w)w.hidden=true;let box=gid('killFeed');if(box)box.textContent='';}
  return {W,ORDER,P,enemies,pickups,update,draw,drawDriveBy,updateArcs,damageBearing,setDriveBy,panDriveBy,shoot,startReload,selectWeapon,useMedkit,payRevive,hurt,revive,resetRun,layMat,save,load,syncFromWallet:()=>applyData(wallet.state.combat),dmgPoolCap:10,makeEnemy,drop,get dbAim(){return P.dbAim;},get dbBlend(){return P.dbBlend;},get dbYawOff(){return P.dbYawOff;},get dbSide(){return P.dbSide;},
   get down(){return P.down;},get dead(){return P.dead>0;},setFire(v){P.fire=!!v&&!P.dead;},toggleCover(){if(!walker||P.down||P.dead)return;if(P.cover){P.cover=false;P.coverBox=null;Fever.callout('COVER OFF','');return;}let best=null,bd=1.9;for(let b of Physics.nearby(world.boxes,walker.x,walker.z,3)){let top=b.length>=6?b[5]:70;if(top<.8||top>5e5)continue;if(b.length>=6&&b[4]>1)continue;let cx=Physics.clamp(walker.x,b[0],b[2]),cz=Physics.clamp(walker.z,b[1],b[3]);let d=Math.hypot(walker.x-cx,walker.z-cz);if(d<bd){bd=d;best=b;}}if(!best){Fever.callout('NO COVER NEARBY','hot');return;}enterCover(best);},get crouched(){return P.cover&&P.exposed<=0&&!!walker;},crouchMat,get cover(){return P.cover;},sk,SKILLS,points,buySkill,feedAdd,TYPES,los,validSpot,mark,save,achCheck,ACH,who,whoY,damageEnemy,magOf,showDmg,findCover,findPeek,BOSSES,spawnBoss,clearMinions,getMark(n){initMeshes();return meshes.mark[n];},getSmokeMesh(){initMeshes();return meshes.smoke;},getGun(k2){initMeshes();return meshes.gun[k2];},getPlate(){initMeshes();return meshes.plate;},getLanding(){initMeshes();return meshes.landing;},GREN,GORDER,nades,smokes,aimStart,aimRelease,cycleNade,melee,tdTarget,arcPoints,throwNade,get tdReady(){return P.tdReady;},get aiming(){return P.aim;},cycle(dir){let i=ORDER.indexOf(P.cur);for(let n=1;n<=4;n++){let k=ORDER[(i+dir*n+8)%4];if(P.own[k]){P.cur=k;P.reload=0;return;}}}};
 })();


 const Gangs=(()=>{
  const list=[];let heat=0,cool=25,wave=0;
  const CARS=['muscle','muscle_ss','sedan','pickup'];
  const cidOf=id=>Vehicles.classes.findIndex(v=>v.id===id);
  function spawn(kind){
   let me=Combat.who();
   for(let tries=0;tries<40;tries++){
    let ang=Math.random()*6.283,dist=120+Math.random()*70,x=me.x+Math.cos(ang)*dist,z=me.z+Math.sin(ang)*dist;
    let ax=City.axes.reduce((b,a)=>Math.abs(a-x)<Math.abs(b-x)?a:b),az=City.axes.reduce((b,a)=>Math.abs(a-z)<Math.abs(b-z)?a:b);
    if(Math.abs(ax-x)<Math.abs(az-z))x=ax+(Math.random()-.5)*8;else z=az+(Math.random()-.5)*8;
    if(Math.abs(x)>3500||Math.abs(z)>3500)continue;
    let yaw=Math.atan2(-(me.x-x),-(me.z-z)),id=kind==='bike'?'moto_sport':kind==='apc'?'mil_apc':kind==='swat'?'van':kind==='tank'?'tank':CARS[Math.floor(Math.random()*CARS.length)],ci=cidOf(id),cl=Vehicles.classes[ci];
    let shape={h:Math.max(.5,cl.length/2-cl.width/2),r:cl.width/2+.08},y=Terrain.surface(x,z,0);
    if(Physics.collides(x,z,yaw,world.boxes,shape,y))continue;
    list.push({kind,cid:ci,x,z,y,yaw,v:0,hp:kind==='bike'?60:kind==='apc'?320:kind==='swat'?220:kind==='tank'?520:130,max:kind==='bike'?60:kind==='apc'?320:kind==='swat'?220:kind==='tank'?520:130,tele:null,shape,len:cl.length,wid:cl.width,fire:.5+Math.random(),stuck:0,side:Math.random()<.5?-1:1,life:110,mark:0});
    return true;
   }
   return false;
  }
  function callWave(){
   if(list.length>=3)return false;
   let a=spawn('car'),b=spawn('bike');
   if(a||b){Fever.callout('GANG VEHICLES INBOUND','hot','CARS AND BIKES ARE CHASING YOU');EngineAudio.cue('failed',settings.effectsVolume);return true;}
   return false;
  }
  function spawnAt(kind,id,x,z,yaw,hp,extra){
   let ci=cidOf(id);if(ci<0)return null;let cl=Vehicles.classes[ci];
   let g={kind,cid:ci,x,z,y:Terrain.surface(x,z,0),yaw,v:0,hp,max:hp,shape:{h:Math.max(.5,cl.length/2-cl.width/2),r:cl.width/2+.08},len:cl.length,wid:cl.width,fire:1+Math.random(),stuck:0,side:1,life:1e9,mark:0,tele:null,...extra};
   list.push(g);return g;
  }
  function clearRoute(){for(let i=list.length-1;i>=0;i--)if(list[i].route)list.splice(i,1);}
  function routeStep(g,dt,me,d,meV,tgtOk){
   let R=g.route,n=R.length,wp=R[g.wi%n];
   if(Math.hypot(wp[0]-g.x,wp[1]-g.z)<16){g.wi=(g.wi+1)%n;wp=R[g.wi];}
   let want=Math.atan2(-(wp[0]-g.x),-(wp[1]-g.z)),diff=Math.atan2(Math.sin(want-g.yaw),Math.cos(want-g.yaw));
   g.yaw+=Math.max(-1.6*dt,Math.min(1.6*dt,diff));
   let vt=g.cv*(1-Math.min(.45,Math.abs(diff)*.5));
   g.v+=(vt-g.v)*Math.min(1,dt*1.2);
   let nx=g.x-Math.sin(g.yaw)*g.v*dt,nz=g.z-Math.cos(g.yaw)*g.v*dt;
   if(Physics.collides(nx,nz,g.yaw,world.boxes,g.shape,g.y)){g.v*=.3;g.stuck+=dt;}else{g.x=nx;g.z=nz;g.stuck=Math.max(0,g.stuck-dt*2);}
   g.y=Terrain.surface(g.x,g.z,g.y);
   if(!walker&&meV>8&&d<3.8&&!Vehicles.classes[s.classId].air){damage(g,meV*5);g.v*=.4;if(!list.includes(g))return;}
   g.fire-=dt;
   if(g.armed&&tgtOk&&d<55&&g.fire<=0&&Combat.los(g.x,g.y+1.6,g.z,me.x,whoYSafe(me)+1.1,me.z)){
    g.fire=.32;let acc=Math.max(.08,.5-d*.007-Math.abs(meV-g.v)*.01);
    EngineAudio.cue('gun',settings.effectsVolume*.2);
    for(let q=1;q<=3&&particles.length<85;q++){let t=q/4;pfx(g.x+(me.x-g.x)*t,g.y+1.6+(whoYSafe(me)+1.1-g.y-1.6)*t,g.z+(me.z-g.z)*t,0,0,0,.07,true,false);}
    if(Math.random()<acc)Combat.hurt(7,g.x,g.z);
   }
  }
  function callArmy(){let a=spawn('apc'),b=spawn('apc');if(a||b){Fever.callout('ARMY APCs INBOUND','hot','HEAVY PURSUIT');EngineAudio.cue('failed',settings.effectsVolume);}return a||b;}
  function heatUp(n){heat+=n;}
  function hit(x,y,z){
   for(let g of list){
    if(Math.abs(g.x-x)>g.len||Math.abs(g.z-z)>g.len)continue;
    let dx=x-g.x,dz=z-g.z,lng=dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw),side=dx*Math.cos(g.yaw)-dz*Math.sin(g.yaw);
    if(Math.abs(lng)<g.len/2&&Math.abs(side)<g.wid/2+.15&&y>g.y-.1&&y<g.y+(g.kind==='bike'?1.7:1.6))return g;
   }
   return null;
  }
  const fires=[];
  function wreck(g){
   let i=list.indexOf(g);if(i>=0)list.splice(i,1);fires.push({x:g.x,z:g.z,y:g.y,t:0});if(fires.length>4)fires.shift();
   for(let q=0;q<26&&particles.length<85;q++)pfx(g.x,g.y+1,g.z,(Math.random()-.5)*16,2+Math.random()*9,(Math.random()-.5)*16,.9,q%2===0,false);
   EngineAudio.cue('impact',settings.effectsVolume);if(!Controls.reduced&&Math.hypot(g.x-Combat.who().x,g.z-Combat.who().z)<80){shakeTime=.3;shakePower=.6;}
   Phys.blast(g.x,g.z,(g.kind==='apc'||g.kind==='tank'||g.kind==='truck')?9:6,7,{size:.4});
   let pay=g.kind==='bike'?80:g.kind==='apc'?300:g.kind==='swat'?250:g.kind==='tank'?600:g.kind==='truck'?0:140;Combat.P.wrecks++;Combat.achCheck();wallet.state.coins+=pay;wallet.save();Combat.feedAdd((g.kind==='bike'?'GANG BIKE':g.kind==='apc'?'ARMY APC':g.kind==='swat'?'SWAT VAN':g.kind==='tank'?'ARMY TANK':g.kind==='truck'?'CONVOY TRUCK':'GANG CAR')+' DESTROYED  +$'+pay);Fever.hit('WRECKED',60,'hot');
   Combat.drop('ammo',g.x,g.z,Combat.P.cur);
  }
  function damage(g,dm){g.hp-=dm;g.mark=1.2;if(g.hp<=0)wreck(g);}
  function blast(x,z,r,dm){for(let g of list.slice()){let d=Math.hypot(g.x-x,g.z-z);if(d<r)damage(g,dm*(1-d/r)+10);}}
  function dismount(g){
   let i=list.indexOf(g);if(i>=0)list.splice(i,1);
   let n=g.kind==='bike'?1:g.kind==='swat'?3:2,ty=g.kind==='swat'?'swat':'thug';
   for(let k2=0;k2<n;k2++){let e=Combat.makeEnemy(ty,g.x+(k2?2.5:-2.5),g.z+2,null);if(e){e.state='combat';e.alert=true;}}
   Fever.callout('GUNMEN DISMOUNT','hot');
  }
  function update(dt){
   cool-=dt;heat=Math.max(0,heat-.03*dt);
   if(heat>=3&&list.length===0&&cool<=0&&!walkerInAir()){heat=0;cool=80;callWave();}
   let me=Combat.who(),tgtOk=!Combat.down&&!Combat.dead&&!walkerInAir();
   for(let i=list.length-1;i>=0;i--){
    let g=list[i];g.life-=dt;g.mark=Math.max(0,g.mark-dt);
    let dx=me.x-g.x,dz=me.z-g.z,d=Math.hypot(dx,dz);
    if(g.life<=0||(!g.route&&(d>420||g.stuck>4))){list.splice(i,1);continue;}
    let meV=walker?0:Math.abs(me.actual||0);
    if(g.route){routeStep(g,dt,me,d,meV,tgtOk);continue;}
    if(walker&&d<24&&tgtOk&&g.kind!=='tank'){dismount(g);continue;}
    // road-following chase: stay on the nearest road line and turn at crossings toward the player
    let nearAx=(arr,v)=>arr.reduce((b,a)=>Math.abs(a-v)<Math.abs(b-v)?a:b);
    if(!g.axis){g.axis=Math.abs(nearAx(City.axes,g.x)-g.x)<Math.abs(nearAx(City.axes,g.z)-g.z)?'z':'x';}
    let lane=g.side*5.25,onX=g.axis==='x';
    let roadC=onX?nearAx(City.axes,g.z):nearAx(City.axes,g.x);
    let along=onX?g.x:g.z,pAlong=onX?me.x:me.z,pAcross=onX?me.z:me.x,across=onX?g.z:g.x;
    let dirS=Math.sign(pAlong-along)||1;
    // decide to turn at an upcoming crossing when the player is off this road
    if(Math.abs(pAcross-roadC)>30){
     let cross=nearAx(City.axes,along+dirS*14);
     if(Math.abs(cross-(along+dirS*14))<6&&Math.abs(cross-along)>3&&(g.turnCd||0)<=0){g.axis=onX?'z':'x';g.turnCd=4;}
    }
    g.turnCd=(g.turnCd||0)-dt;
    let lx=onX?along+dirS*22:roadC+lane,lz=onX?roadC+lane:along+dirS*22;
    if(d<34){lx=me.x+Math.cos(me.yaw)*g.side*6;lz=me.z-Math.sin(me.yaw)*g.side*6;}
    let want=Math.atan2(-(lx-g.x),-(lz-g.z));
    let ahead=8,px2=g.x-Math.sin(g.yaw)*ahead,pz2=g.z-Math.cos(g.yaw)*ahead;
    if(Physics.collides(px2,pz2,g.yaw,world.boxes,g.shape,g.y)){for(let off of [.7,-.7,1.3,-1.3]){let a2=g.yaw+off,qx=g.x-Math.sin(a2)*ahead,qz=g.z-Math.cos(a2)*ahead;if(!Physics.collides(qx,qz,a2,world.boxes,g.shape,g.y)){want=a2;break;}}}
    let diff=Math.atan2(Math.sin(want-g.yaw),Math.cos(want-g.yaw));
    g.yaw+=Math.max(-2.4*dt,Math.min(2.4*dt,diff))*Math.min(1,.3+g.v/6);
    let vt=d>60?(g.kind==='bike'?31:g.kind==='apc'?20:g.kind==='tank'?9:g.kind==='swat'?24:26):d>20?Math.max(8,meV+4):Math.max(6,meV+2);
    if(!tgtOk)vt=8;
    if(g.kind==='tank')vt=Math.min(vt,9);
    g.v+=(vt-g.v)*Math.min(1,dt*1.5);
    let nx=g.x-Math.sin(g.yaw)*g.v*dt,nz=g.z-Math.cos(g.yaw)*g.v*dt;
    if(Physics.collides(nx,nz,g.yaw,world.boxes,g.shape,g.y)){g.v*=.3;g.stuck+=dt;}else{g.x=nx;g.z=nz;g.stuck=Math.max(0,g.stuck-dt);}
    g.y=Terrain.surface(g.x,g.z,g.y);
    // ramming by the player
    if(!walker&&meV>8&&d<3.4&&(Vehicles.classes[s.classId].air!==true)){damage(g,meV*5);g.v*=.4;if(!list.includes(g))continue;}
    // gunfire
    g.fire-=dt;
    if(g.kind==='tank'){
     if(tgtOk&&d<120&&g.fire<=0&&!g.tele&&Combat.los(g.x,g.y+2.2,g.z,me.x,whoYSafe(me)+1.1,me.z)){g.fire=5.2;g.tele={x:me.x-(walker?0:Math.sin(me.yaw)*meV*1.0),z:me.z-(walker?0:Math.cos(me.yaw)*meV*1.0),t:1.4};Fever.callout('TANK SHELL INCOMING','hot','MOVE!');EngineAudio.cue('failed',settings.effectsVolume*.7);}
     if(g.tele){g.tele.t-=dt;if(g.tele.t<=0){let tx=g.tele.x,tz=g.tele.z;g.tele=null;for(let q=0;q<22&&particles.length<85;q++)pfx(tx,.5,tz,(Math.random()-.5)*18,2+Math.random()*9,(Math.random()-.5)*18,.8,q%2===0,false);EngineAudio.cue('impact',settings.effectsVolume);if(!Controls.reduced){shakeTime=.4;shakePower=1;}let dd=Math.hypot(me.x-tx,me.z-tz);if(dd<8)Combat.hurt(60*(1-dd/8)+10,g.x,g.z);Gangs.blast(tx,tz,7,120);Phys.blast(tx,tz,13,11);}}
    }
    else if(tgtOk&&d<48&&g.fire<=0&&Combat.los(g.x,g.y+1.4,g.z,me.x,whoYSafe(me)+1.1,me.z)){
     g.fire=g.kind==='bike'?.65:g.kind==='apc'?.3:.42;
     let acc=Math.max(.08,.5-d*.008-Math.abs(meV-g.v)*.012);
     EngineAudio.cue('gun',settings.effectsVolume*.2);
     for(let q=1;q<=3&&particles.length<85;q++){let t=q/4;pfx(g.x+(me.x-g.x)*t,g.y+1.4+(whoYSafe(me)+1.1-g.y-1.4)*t,g.z+(me.z-g.z)*t,0,0,0,.07,true,false);}
     if(Math.random()<acc)Combat.hurt(g.kind==='bike'?4:g.kind==='apc'?7:5,g.x,g.z);
    }
   }
  }
  function walkerInAir(){return !walker&&Vehicles.classes[s.classId]&&Vehicles.classes[s.classId].air;}
  function whoYSafe(me){return walker?(walker.groundY||0)+(walker.y||0):(me.y||0);}
  function draw(cam,q){
   for(let f of fires){f.t+=1/60;}
   for(let k2=fires.length-1;k2>=0;k2--)if(fires[k2].t>14)fires.splice(k2,1);
   for(let f of fires){if(Math.hypot(f.x-cam.eye[0],f.z-cam.eye[2])>q.far)continue;for(let p=0;p<4;p++){let age=(f.t*.6+p*.9)%3.6,sc=(.35+age*.32)*(1-f.t/16);r.draw(Combat.getSmokeMesh(),G.mul(G.model(f.x+Math.sin(p*2+f.t)*.4,f.y+.8+age*2.4,f.z+Math.cos(p*3)*.4,age),new Float32Array([sc,0,0,0,0,sc,0,0,0,0,sc,0,0,0,0,1])));}}
   for(let g of list){
    if(Math.hypot(g.x-cam.eye[0],g.z-cam.eye[2])>q.far)continue;
    r.draw(getParkedMesh(g.cid,false),G.model(g.x,g.y,g.z,g.yaw));
    if(g.tele){let lm=Combat.getLanding();if(lm){let sc=6+Math.sin(worldTime*14)*.5;r.draw(lm,G.mul(G.model(g.tele.x,Terrain.surface(g.tele.x,g.tele.z,0)+.1,g.tele.z,0),new Float32Array([sc,0,0,0,0,1,0,0,0,0,sc,0,0,0,0,1])));}}
    let mk=Combat.getMark('thug');if(mk)r.draw(mk,G.model(g.x,g.y+2.6+Math.sin(worldTime*4)*.05,g.z,worldTime*2));
   }
  }
  function reset(){list.length=0;heat=0;cool=25;}
  return {list,spawn,spawnAt,clearRoute,callWave,callArmy,heatUp,hit,damage,blast,update,draw,reset,get heat(){return heat;}};
 })();
 const Ops=(()=>{
  const gid=id=>document.getElementById(id);
  const PRICE={smg:1500,shotgun:2500,rifle:4000,ammo:200,armor:300,med:150};
  const SITES=[{n:'Old Town Lot',x:-250,z:-60},{n:'Riverside Yard',x:420,z:-420},{n:'Container Docks',x:-1840,z:40},{n:'Steelworks Yard',x:-1860,z:-900},{n:'Quarry Rim',x:-2300,z:-440},{n:'Marina Backlot',x:1830,z:-60},{n:'Airport Apron',x:60,z:1780}];
  const px=n=>Math.max(1,Math.round(n*(1-.05*Combat.sk('haggle'))));
  let tierSel=1;
  let isOpen=false,tab='arms',meshes=null,dealer=null,vault=null,C=null,ctClock=0,msg='',healT=0,inSafe=false;
  function findSpot(x,z){for(let r=0;r<90;r+=3)for(let a=0;a<14;a++){let px=x+Math.cos(a*.449)*r,pz=z+Math.sin(a*.449)*r;if(Combat.validSpot(px,pz))return {x:px,z:pz};}return {x,z};}
  function init(){if(dealer)return;dealer=findSpot(16.8,30);vault=findSpot(140,-140);for(let st of SITES)Object.assign(st,findSpot(st.x,st.z));initHubs();}
  function dist(o,p){return Math.hypot(o.x-p.x,o.z-p.z);}
  function nearKiosk(){init();return !!walker&&!Combat.down&&!Combat.dead&&(dist(dealer,walker)<5||!!nearHub());}
  function open(){init();isOpen=true;tab='arms';msg='';render();gid('opsPanel').hidden=false;Combat.setFire(false);}
  function close(){isOpen=false;let p=gid('opsPanel');if(p)p.hidden=true;}
  function money(){return wallet.state.coins;}
  function pay(n){if(money()<n){msg='NOT ENOUGH CASH';return false;}wallet.state.coins-=n;wallet.save();return true;}
  function buy(id){
   let P=Combat.P;msg='';
   if(['smg','shotgun','rifle'].includes(id)){if(P.own[id]){msg='ALREADY OWNED';return;}if(!pay(px(PRICE[id])))return;P.own[id]=true;P.ammo[id]={mag:Combat.W[id].mag,res:Combat.W[id].res};P.cur=id;msg=Combat.W[id].n+' PURCHASED';}
   else if(id==='ammo'){if(!pay(px(PRICE.ammo)))return;for(let k of Combat.ORDER)if(P.own[k])P.ammo[k].res=Math.min(300,P.ammo[k].res+Math.round(Combat.W[k].res*.5));msg='AMMO RESTOCKED';}
   else if(id==='armor'){if(P.armor>=100){msg='ARMOR FULL';return;}if(!pay(px(PRICE.armor)))return;P.armor=Math.min(100,P.armor+50);msg='BODY ARMOR +50';}
   else if(id==='med'){if(P.med>=9){msg='MEDKITS FULL';return;}if(!pay(px(PRICE.med)))return;P.med++;msg='MEDKIT PURCHASED';}
   Combat.mark();render();
  }
  function buyUpg(code){
   let [k,t]=code.split(':'),P=Combat.P;if(!P.own[k]||!P.upg[k])return;let lv=P.upg[k][t];if(lv>=3){msg='MAX LEVEL';render();return;}
   let cost=px((t==='d'?600:500)*(lv+1));if(!pay(cost))return render();
   P.upg[k][t]=lv+1;
   msg=Combat.W[k].n+(t==='d'?' DAMAGE LV ':' MAGAZINE LV ')+(lv+1);Combat.mark();render();
  }
  function render(){
   let el=gid('opsBody');if(!el)return;let P=Combat.P;
   gid('opsCash').textContent='$'+money().toLocaleString('en-US');gid('opsPts').textContent='SKILL POINTS '+Combat.points();
   for(let t of ['arms','skills','contracts','comp'])gid('tab_'+t).classList.toggle('on',tab===t);
   let h='';
   if(tab==='arms'){
    for(let id of ['smg','shotgun','rifle']){let own=P.own[id];h+=`<button class="opsRow" data-b="${id}" ${own?'disabled':''}><b>${Combat.W[id].n}</b><small>${Combat.W[id].dmg} dmg × ${Combat.W[id].pellets} · ${Combat.W[id].rate}/s · ${Combat.W[id].mag} mag</small><span>${own?'OWNED':'$'+px(PRICE[id]).toLocaleString('en-US')}</span></button>`;}
    for(let k of Combat.ORDER)if(P.own[k]){let u=P.upg[k];for(let [t,label,base] of [['d','DAMAGE KIT +10%',600],['m','EXTENDED MAG +25%',500]]){let lv=u[t];h+=`<button class="opsRow" data-u="${k}:${t}" ${lv>=3?'disabled':''}><b>${Combat.W[k].n} · ${label}</b><small>Level ${lv} / 3</small><span>${lv>=3?'MAX':'$'+px(base*(lv+1)).toLocaleString('en-US')}</span></button>`;}}
    for(let g of Combat.GORDER)h+=`<button class="opsRow" data-g="${g}"><b>${Combat.GREN[g].n} GRENADE</b><small>${P.gren[g]} / 9 carried</small><span>$${px(Combat.GREN[g].price)}</span></button>`;
    h+=`<button class="opsRow" data-b="ammo"><b>AMMO PACK</b><small>+50% reserve for every owned weapon</small><span>$${px(PRICE.ammo)}</span></button>`;
    h+=`<button class="opsRow" data-b="armor"><b>BODY ARMOR</b><small>+50 armor (now ${Math.round(P.armor)})</small><span>$${px(PRICE.armor)}</span></button>`;
    h+=`<button class="opsRow" data-b="med"><b>MEDKIT</b><small>${P.med} / 9 carried</small><span>$${px(PRICE.med)}</span></button>`;
   }else if(tab==='comp'){
    h+=Companion.panelHtml(px);
   }else if(tab==='skills'){
    for(let [id,name,desc] of Combat.SKILLS){let r=Combat.sk(id);h+=`<button class="opsRow" data-s="${id}" ${r>=3?'disabled':''}><b>${name}  ${'●'.repeat(r)}${'○'.repeat(3-r)}</b><small>${desc}</small><span>${r>=3?'MAX':r+1+' PT'}</span></button>`;}
    h+=`<small class="opsNote">Points come from kills (1 per 4) and contracts (2 each).</small>`;
   }else{
    if(!C)h+=`<div class="opsTiers">${[['1','★ ROOKIE','x1'],['2','★★ PRO','x1.6'],['3','★★★ ELITE','x2.4']].map(([n,l,m])=>`<button data-t="${n}" class="${tierSel===Number(n)?'on':''}">${l}<small>${m}</small></button>`).join('')}</div>`;
    if(C)h+=`<button class="opsRow" data-c="abandon"><b>ACTIVE: ${C.title}</b><small>${C.obj}</small><span>ABANDON</span></button>`;
    else{
     h+=`<button class="opsRow" data-c="bounty"><b>BOUNTY HUNT</b><small>Find and eliminate a wanted gang boss and his crew</small><span>$${Math.round(1500*[1,1.6,2.4][tierSel-1]).toLocaleString('en-US')} + ${Math.round(3*[1,1.6,2.4][tierSel-1])} GEMS</span></button>`;
     h+=`<button class="opsRow" data-c="ambush"><b>SUPPLY AMBUSH</b><small>Clear six armed raiders guarding a supply stash</small><span>$${Math.round(900*[1,1.6,2.4][tierSel-1]).toLocaleString('en-US')} + ${Math.round(2*[1,1.6,2.4][tierSel-1])} GEMS</span></button>`;
     for(let id of ['dominic','viper','kane']){let B=Combat.BOSSES[id],un=typeof B.unlock==='number'?Combat.P.contracts>=B.unlock:Combat.P.bosses.includes(B.unlock),done=Combat.P.bosses.includes(id);h+=`<button class="opsRow" data-c="boss:${id}" ${un?'':'disabled'}><b>BOSS · ${B.name}${done?' ✔':''}</b><small>${un?'3-phase fight in a marked arena':(typeof B.unlock==='number'?'Unlocks after '+B.unlock+' contracts':'Defeat '+Combat.BOSSES[B.unlock].name+' first')}</small><span>${un?'$'+B.reward.toLocaleString('en-US')+' + '+B.gems+' GEMS':'LOCKED'}</span></button>`;}
     h+=`<button class="opsRow" data-c="heist"><b>VAULT HEIST</b><small>Crack the Downtown Mall vault, then escape to the safehouse with 4-star heat</small><span>$${Math.round(6000*[1,1.6,2.4][tierSel-1]).toLocaleString('en-US')} + ${Math.round(5*[1,1.6,2.4][tierSel-1])} GEMS</span></button>`;
    }
    h+=`<small class="opsNote">Contracts done: ${P.contracts} · Bounties ${P.bountyDone} · Heists ${P.heistDone}</small>`;
   }
   h+=`<div class="opsMsg">${msg}</div>`;
   el.innerHTML=h;
   el.querySelectorAll('[data-cp]').forEach(b=>b.onclick=()=>{msg=Companion.action(b.dataset.cp,pay,px);render();});
   el.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>buy(b.dataset.b));
   el.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>buyUpg(b.dataset.u));
   el.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{let g=b.dataset.g,P2=Combat.P;if(P2.gren[g]>=9){msg='FULL';}else if(pay(px(Combat.GREN[g].price))){P2.gren[g]++;msg=Combat.GREN[g].n+' GRENADE PURCHASED';Combat.mark();}render();});
   el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{let t=Number(b.dataset.t);if(t===3&&Combat.P.contracts<3){msg='ELITE UNLOCKS AFTER 3 CONTRACTS';}else{tierSel=t;msg='';}render();});
   el.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{msg=Combat.buySkill(b.dataset.s)?'SKILL UPGRADED':'NOT ENOUGH POINTS';render();});
   el.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{if(b.dataset.c==='abandon'){abandon('CONTRACT ABANDONED');close();}else if(b.dataset.c.startsWith('boss:')){startBoss(b.dataset.c.slice(5));close();}else{start(b.dataset.c);close();}});
  }
  function setTab(t){tab=t;msg='';render();}
  function spawnAround(type,x,z,n,combat){let list=[];for(let i=0;i<n;i++){let e=Combat.makeEnemy(type,x+(i%3-1)*5,z+Math.floor(i/3)*5-4,null);if(e){e.contract=true;if(combat){e.state='combat';e.alert=true;}list.push(e);}}return list;}
  function start(type){
   init();if(C)return;
   let tier=tierSel,mult=[1,1.6,2.4][tier-1],stars='★'.repeat(tier);
   if(tier===3&&Combat.P.contracts<3){Fever.callout('ELITE LOCKED','hot','COMPLETE 3 CONTRACTS');return;}
   if(type==='heist'){C={type,tier,title:stars+' VAULT HEIST',stage:'go',prog:0,crackT:8*(1-.15*Combat.sk('hack')),obj:'REACH THE DOWNTOWN MALL VAULT (GOLD PIN)',reward:Math.round(6000*mult),gems:Math.round(5*mult)};Fever.callout('HEIST STARTED','hot','GO TO THE VAULT');return;}
   let site=null,boss=null,crew=[];
   let me0=Combat.who(),order=SITES.slice().sort((a,b)=>dist(a,me0)-dist(b,me0)).slice(0,3);
   for(let tries=0;tries<order.length&&!(crew.length>=2);tries++){site=order[(Math.floor(Math.random()*Math.min(2,order.length))+tries)%order.length];
    if(type==='bounty'){boss=Combat.makeEnemy('boss',site.x,site.z,null);if(boss){boss.contract=true;if(boss.max<260*(1+.4*(tier-1))){boss.hp=boss.max=Math.round(260*(1+.4*(tier-1)));}crew=[boss,...spawnAround('thug',site.x,site.z+6,2+tier,false)];}}
    else crew=spawnAround('thug',site.x,site.z,4+2*tier,false);}
   if(crew.length<2){Fever.callout('NO SITE AVAILABLE','hot');return;}
   if(type==='bounty')C={type,tier,title:stars+' BOUNTY: '+site.n.toUpperCase(),stage:'hunt',site,boss,crew,obj:'ELIMINATE THE TARGET AT '+site.n.toUpperCase()+' (RED PIN)',reward:Math.round(1500*mult),gems:Math.round(3*mult)};
   else C={type,tier,title:stars+' AMBUSH: '+site.n.toUpperCase(),stage:'hunt',site,crew,total:crew.length,obj:'CLEAR THE RAIDERS AT '+site.n.toUpperCase(),reward:Math.round(900*mult),gems:Math.round(2*mult)};
   Fever.callout(type==='bounty'?'BOUNTY ACCEPTED':'AMBUSH ACCEPTED','hot',site.n.toUpperCase());
  }
  function startBoss(id){
   init();if(C)return;let B=Combat.BOSSES[id];if(!B)return;
   let un=typeof B.unlock==='number'?Combat.P.contracts>=B.unlock:Combat.P.bosses.includes(B.unlock);if(!un){Fever.callout('BOSS LOCKED','hot');return;}
   let sp=findSpot(B.arena[0],B.arena[1]),boss=Combat.spawnBoss(id,sp.x,sp.z);
   if(!boss){Fever.callout('ARENA UNAVAILABLE','hot');return;}
   C={type:'boss',bossId:id,tier:1,title:'BOSS: '+B.name,stage:'hunt',site:{x:B.arena[0],z:B.arena[1],n:B.name},boss,crew:[boss],obj:'DEFEAT '+B.name+' IN THE ARENA (GOLD RING)',reward:B.reward,gems:B.gems};
   Fever.callout('BOSS FIGHT','hot',B.name);
  }
  function finish(ok,note){
   if(!C)return;let c=C;if(c.type==='race'){restoreMissionState(c);lastRaceLaunch=null;}C=null;if(c.type==='convoy')Gangs.clearRoute();if(c.type==='race'||c.type==='rush')abortRace();
   for(let e of c.crew||[])e.contract=false;
   if(ok){wallet.state.coins+=c.reward;wallet.state.diamonds+=c.gems;wallet.save();Combat.P.contracts++;if(c.type==='bounty')Combat.P.bountyDone++;if(c.type==='heist')Combat.P.heistDone++;if(c.type==='boss'){if(!Combat.P.bosses.includes(c.bossId))Combat.P.bosses.push(c.bossId);Combat.clearMinions();}if(c.type==='lesson')Combat.P.lessons=Math.max(Combat.P.lessons,c.n);if(c.type==='stunt')Combat.P.league++;if(c.type==='armory')Combat.P.armoryDone++;if(c.type==='convoy')Combat.P.convoy++;Combat.mark();Combat.save();Fever.callout('CONTRACT COMPLETE','good','+$'+c.reward.toLocaleString('en-US')+' · +'+c.gems+' GEMS');EngineAudio.cue('completed',settings.effectsVolume);Fever.hit('CONTRACT',200,'good');Combat.achCheck();}
   else Fever.callout('CONTRACT FAILED','hot',note||'');
   let hud=gid('contractHud');if(hud)hud.hidden=true;
  }
  function abandon(note){if(C){if(C.type==='convoy')Gangs.clearRoute();if(C.type==='race'||C.type==='rush')abortRace();Combat.clearMinions();for(let e of C.crew||[]){let k=Combat.enemies.indexOf(e);if(k>=0)Combat.enemies.splice(k,1);}let hud=gid('contractHud');if(hud)hud.hidden=true;let c=C;C=null;Fever.callout('CONTRACT ENDED','hot',note||'');}}

  // ---------------- district mechanics: Flight School, Quarry Stunt League, Armory Heist ----------------
  const LESSONS=[
   {n:'TAKEOFF',obj:'BOARD A PLANE ON THE RUNWAY (E) · TAKE OFF · CLIMB TO 60 M',rings:[],heli:false},
   {n:'RING FLIGHT',obj:'FLY THROUGH THE GOLD RINGS',rings:[[-60,2070,32],[120,2070,42],[300,2085,55],[480,2062,48],[660,2070,38]],r:13,heli:false},
   {n:'LANDING',obj:'TAKE OFF, CIRCLE, THEN LAND SMOOTHLY ON THE RUNWAY AND STOP',rings:[],heli:false},
   {n:'LOW GATES',obj:'FLY LOW THROUGH ALL SIX GATES',rings:[[-150,2070,12],[0,2092,14],[150,2050,16],[300,2078,15],[450,2056,14],[600,2070,16]],r:11,heli:false},
   {n:'HELICOPTER',obj:'TAKE OFF IN THE TRAINING HELICOPTER · HOVER IN THE RING · LAND ON THE PAD',rings:[[272,1850,28]],r:12,heli:true}
  ];
  const RADAR={x:-1920,z:-1910};
  const GATES=[[-2250,-452],[-2200,-468],[-2150,-452],[-2100,-468],[-2050,-452],[-2000,-468]];
  const STUNT_RAMPS=[[-2294.75,-505],[-2294.75,-550],[-2294.75,-595]];
  let hubs=null,armory=null,leagueRamps=false,jumpPrev=false,jumpStart=null,landedFlag=null;
  function initHubs(){
   if(hubs)return;
   hubs=[{id:'school',n:'FLIGHT SCHOOL',...findSpot(262,2062),col:'#4da3ff',letter:'F'},{id:'stunt',n:'QUARRY STUNT LEAGUE',...findSpot(-2280,-438),col:'#ff9a3c',letter:'Q'},{id:'fixer',n:'THE FIXER',...findSpot(-1600,-1832),col:'#ff3d4a',letter:'X'},{id:'convoy',n:'CONVOY BROKER',...findSpot(430,-420),col:'#b24dff',letter:'V'},{id:'race0',n:'PRO SPRINT · DOWNTOWN SPRINT',...findSpot(2318,1820),col:'#39ff65',letter:'R'},{id:'race1',n:'PRO SPRINT · NEON CIRCUIT',...findSpot(-1362,1820),col:'#39ff65',letter:'R'},{id:'race2',n:'PRO SPRINT · INDUSTRIAL RUN',...findSpot(-1362,1132),col:'#39ff65',letter:'R'}];
   armory=findSpot(-1790,-1880);
  }
  function nearHub(){initHubs();if(!walker||Combat.down||Combat.dead)return null;return hubs.find(h=>dist(h,walker)<5.5)||null;}
  function hubHint(){let h=nearHub();if(h)return 'E · '+h.n+(h.id==='school'?'  ('+Math.min(5,Combat.P.lessons+1)+'/5)':h.id==='fixer'?'  (ARMORY HEIST)':h.id==='stunt'&&Combat.P.league>=1?'  (90 S RUSH · BEST '+Combat.P.rush+')':h.id==='convoy'?'  (DESTROY THE CARGO TRUCK)':h.id.startsWith('race')?'  ('+(Combat.P.races>>Number(h.id[4])&1?'WON ✔':'PRO STRAIGHT SPRINT VS 4 RIVALS')+')':'');return null;}
  function hubInteract(h){
   if(C){Fever.callout('FINISH YOUR CURRENT CONTRACT','hot');return;}
   if(h.id==='school'){
    let n=Combat.P.lessons+1;
    if(n>5){Fever.callout('LICENSED PILOT','good','NO MORE LESSONS · FLY FREELY');return;}
    let L=LESSONS[n-1];
    C={type:'lesson',n,title:'FLIGHT LESSON '+n+': '+L.n,stage:'go',ring:0,hold:0,flew:false,landedOk:0,total:Math.max(1,L.rings.length),obj:L.obj,reward:400*n+(n===5?3000:0),gems:n+(n===5?5:0),crew:[]};
    Fever.callout('LESSON '+n,'cyan',L.n);return;
   }
   if(h.id==='stunt'&&Combat.P.league>=1){startRush();return;}
   if(h.id==='stunt'){
    if(!leagueRamps&&arcade){STUNT_RAMPS.forEach(([rx,rz],ri)=>arcade.ramps.push({x:rx,z:rz,yaw:0,y:Terrain.surface(rx,rz,0),district:'Industrial',id:'league-'+ri}));leagueRamps=true;}
    C={type:'stunt',title:'QUARRY STUNT LEAGUE',stage:'jumps',jumps:0,gate:0,timer:0,total:3,obj:'STAGE 1 · LAND 3 JUMPS OF 12 M+ OFF THE RAMPS (NORTH ON THE ROAD)',reward:3500,gems:6,crew:[]};
    Fever.callout('STUNT LEAGUE','hot','GET IN A CAR · HIT THE RAMPS');return;
   }
   if(h.id==='convoy'){startConvoy();return;}
   if(h.id.startsWith('race')){if(typeof RaceBrief!=='undefined')RaceBrief.open('ops',Number(h.id[4]));else startRace(Number(h.id[4]),true);return;}
   if(h.id==='fixer'){
    if(Combat.P.heistDone<1||Combat.P.contracts<3){Fever.callout('THE FIXER: NOT YET','hot','FINISH THE VAULT HEIST AND 3 CONTRACTS FIRST');return;}
    C={type:'armory',title:'MILITARY ARMORY HEIST',stage:'go',prog:0,crackT:12*(1-.15*Combat.sk('hack')),obj:'STAGE 1 · BREAK INTO THE MILITARY BASE',reward:12000,gems:12,crew:[]};
    Fever.callout('ARMORY HEIST','hot','THE BASE IS RESTRICTED · BREAK IN');return;
   }
  }
  function onLanded(){landedFlag={t:0};}
  function onCrash(){
   if(!C||C.type!=='lesson')return;
   C.ring=0;C.hold=0;C.flew=false;C.landedOk=0;landedFlag=null;Fever.callout('LESSON RESET','hot','TRY AGAIN');
  }
  function updateLesson(dt){
   let L=LESSONS[C.n-1],cl=Vehicles.classes[s.classId],inAc=!walker&&cl&&cl.air&&(L.heli?cl.cat==='heli':cl.cat==='plane');
   if(!inAc){C.obj=(L.heli?'BOARD THE TRAINING HELICOPTER AT THE SCHOOL (E)':'BOARD A PLANE ON THE RUNWAY (E)');C.hold=0;return 0;}
   let alt=(s.y||0)-(s.groundY||0);
   if(alt>8)C.flew=true;
   if(C.n===1){C.obj='CLIMB TO 60 M · NOW '+Math.max(0,Math.round(alt))+' M';if(alt>=60&&s.fly){finish(true);return 0;}return Math.min(1,alt/60);}
   if(C.n===3){
    C.obj=C.flew?'LAND SMOOTHLY ON THE RUNWAY AND STOP':'TAKE OFF FIRST · CLIMB ABOVE 25 M';
    if(landedFlag){landedFlag.t+=dt;if(!s.fly&&Math.abs(s.x)<215&&Math.abs(s.z-2070)<24){if(s.sp<2){C.landedOk+=dt;if(C.landedOk>.8){finish(true);return 1;}}}else if(landedFlag.t>.5&&!s.fly){Fever.callout('MISSED THE RUNWAY','hot');landedFlag=null;C.flew=false;}}
    return C.flew?.5:0;
   }
   let rings=L.rings.map(([x,z,h])=>({x,z,y:Terrain.surface(x,z,0)+h}));
   if(C.n===5){
    if(C.stage!=='land'){
     let ring=rings[0],d=Math.hypot(s.x-ring.x,s.z-ring.z,(s.y||0)-ring.y);
     if(d<L.r){C.hold+=dt;C.obj='HOVER IN THE RING · '+Math.max(0,(4-C.hold)).toFixed(1)+' S';if(C.hold>=4){C.stage='land';Fever.callout('HOVER COMPLETE','good','NOW LAND ON THE PAD');}}
     else{C.hold=Math.max(0,C.hold-dt);C.obj='FLY TO THE GOLD RING (NORTH OF THE SCHOOL) AND HOVER';}
     return C.hold/4*.5;
    }
    C.obj='LAND ON THE PAD NEXT TO THE FLIGHT SCHOOL';
    if(!s.fly&&Math.hypot(s.x-272,s.z-2020)<40&&alt<1){finish(true);return 1;}
    return .75;
   }
   let ring=rings[C.ring];
   if(ring){let d=Math.hypot(s.x-ring.x,s.z-ring.z,(s.y||0)-ring.y);C.obj=L.obj+' · '+C.ring+'/'+rings.length;if(d<(L.r||12)){C.ring++;EngineAudio.cue('coin',settings.effectsVolume);Fever.callout('GATE '+C.ring+'/'+rings.length,'cyan');if(C.ring>=rings.length){finish(true);return 1;}}}
   return C.ring/rings.length;
  }
  function updateStunt(dt){
   let cl=Vehicles.classes[s.classId],inCar=!walker&&cl&&!cl.air&&!cl.tank;
   let hub=hubs[1],atQuarry=dist(hub,Combat.who())<360;
   // jump tracking
   let fl=!!(arcade&&arcade.flight);
   if(fl&&!jumpPrev&&inCar){jumpStart={x:s.x,z:s.z};}
   if(!fl&&jumpPrev&&jumpStart){let dd=Math.hypot(s.x-jumpStart.x,s.z-jumpStart.z);jumpStart=null;
    if(inCar&&atQuarry){
     if(C.stage==='jumps'){if(dd>=12){C.jumps++;Fever.callout('JUMP '+C.jumps+'/3','cyan',Math.round(dd)+' M');if(C.jumps>=3){C.stage='gates';C.gate=0;C.timer=45;C.obj='STAGE 2 · SLALOM THROUGH 6 GATES IN 45 S (EAST ON THE ROAD)';Fever.callout('STAGE 2','hot','SPEED GATES');}}else Fever.callout('TOO SHORT','hot',Math.round(dd)+' M · NEED 12 M');}
     else if(C.stage==='mega'){if(dd>=26){finish(true);jumpPrev=fl;return 1;}else Fever.callout('MEGA JUMP TOO SHORT','hot',Math.round(dd)+' M · NEED 26 M · USE NITRO');}
    }}
   jumpPrev=fl;
   if(!inCar){C.obj=C.stage==='jumps'?'GET IN A CAR · STAGE 1: LAND 3 JUMPS OF 12 M+':C.obj;return C.stage==='jumps'?C.jumps/3:C.stage==='gates'?.33+C.gate/6*.33:.66;}
   if(C.stage==='jumps'){C.obj='STAGE 1 · JUMPS '+C.jumps+'/3 (12 M+) · USE THE RAMPS NORTH OF THE HUB';return C.jumps/3*.33;}
   if(C.stage==='gates'){
    C.timer-=dt;
    let g=GATES[C.gate];if(g&&Math.hypot(s.x-g[0],s.z-g[1])<7.5){C.gate++;EngineAudio.cue('coin',settings.effectsVolume);Fever.callout('GATE '+C.gate+'/6','cyan');if(C.gate>=6){C.stage='mega';C.obj='STAGE 3 · MEGA JUMP 26 M+ · FULL SPEED + NITRO OFF THE LAST RAMP';Fever.callout('STAGE 3','hot','MEGA JUMP');}}
    if(C.timer<=0){Fever.callout('TIME UP','hot','RETRYING STAGE 2');C.gate=0;C.timer=45;}
    C.obj='STAGE 2 · GATES '+C.gate+'/6 · '+Math.max(0,C.timer).toFixed(0)+' S';
    return .33+C.gate/6*.33;
   }
   C.obj='STAGE 3 · MEGA JUMP 26 M+ OFF THE RAMPS · USE NITRO';return .8;
  }
  function updateArmory(dt){
   let me=Combat.who();
   if(C.stage==='go'){
    let inside=zoneAt(me.x,me.z,0)&&zoneAt(me.x,me.z,0).n==='MILITARY BASE';
    C.obj='STAGE 1 · BREAK INTO THE MILITARY BASE · SMASH A GATE OR FLY IN';
    if(inside){C.stage='radar';C.prog=0;Fever.callout('BREACH','good','STAGE 2 · HACK THE RADAR (BLUE PIN)');}
    return .05;
   }
   if(C.stage==='radar'){
    let hackT=6*(1-.15*Combat.sk('hack'));
    if(walker&&dist(RADAR,walker)<14&&!Combat.down){C.prog+=dt;C.obj='STAGE 2 · HACKING RADAR… '+Math.max(0,hackT-C.prog).toFixed(1)+' S';
     if(C.prog>=hackT){C.stage='vault';Police.addHeat(police,150,t=>Missions.notify(mission,t,'bad'));for(let t2 of ['guard','guard','guard']){let sp=findSpot(armory.x+(Math.random()-.5)*40,armory.z+(Math.random()-.5)*40);let e=Combat.makeEnemy(t2,sp.x,sp.z,null);if(e){e.state='combat';e.alert=true;e.contract=true;C.crew.push(e);}}Fever.callout('RADAR DOWN','good','STAGE 3 · REACH THE ARMORY (GOLD PIN)');}}
    else{C.prog=Math.max(0,C.prog-dt*2);C.obj='STAGE 2 · GO ON FOOT TO THE RADAR TOWER (BLUE PIN) AND STAY CLOSE';}
    return .1+C.prog/hackT*.15;
   }
   if(C.stage==='vault'){C.obj='STAGE 3 · REACH THE ARMORY (GOLD PIN) AND PRESS E';return .3;}
   if(C.stage==='crack'){
    if(walker&&dist(armory,walker)<7&&!Combat.down){C.prog+=dt;if(C.prog>=C.crackT){C.stage='escape';C.obj='STAGE 4 · EXTRACT: REACH THE SAFEHOUSE, LOSE THE ARMY 700 M OUT, OR FLY/DRIVE A JET, HELI OR TANK 500 M AWAY';Fever.callout('ARMORY OPEN','good','LOOT $'+C.reward.toLocaleString('en-US'));Police.addHeat(police,430,t=>Missions.notify(mission,t,'bad'));Gangs.callArmy();C.escapeT=0;Fever.callout('5★ MILITARY PURSUIT','hot','ATTACK HELIS · APCs · TANKS NEAR THE BASE');}}
    else C.prog=Math.max(0,C.prog-dt*2);
    return .3+C.prog/C.crackT*.4;
   }
   C.escapeT+=dt;
   if(C.escapeT>35&&Gangs.list.length===0&&C.waves<2){C.waves=(C.waves||0)+1;C.escapeT=0;Gangs.callArmy();}
   let far=Math.hypot(me.x+1840,me.z+1840)>700,heavy=!walker&&Vehicles.classes[s.classId]&&(Vehicles.classes[s.classId].air||Vehicles.classes[s.classId].tank)&&Math.hypot(me.x+1840,me.z+1840)>500;
   if(dist(dealer,me)<14||(far&&police.stars<=0)||heavy){if(heavy)Fever.callout('HEAVY EXTRACTION','good','NO ONE FOLLOWS');finish(true);return 1;}
   return .75+Math.min(.2,Math.hypot(me.x+1840,me.z+1840)/3500);
  }

  // ---------------- v6.5: Convoy Ambush + Street-Race Circuit ----------------
  const RING_L=3680;
  function ringPt(s){
   s=((s%RING_L)+RING_L)%RING_L;let side=Math.floor(s/920),t=s-side*920;
   if(side===0)return {x:-460+t,z:-460,dx:1,dz:0};
   if(side===1)return {x:460,z:-460+t,dx:0,dz:1};
   if(side===2)return {x:460-t,z:460,dx:-1,dz:0};
   return {x:-460,z:460-t,dx:0,dz:-1};
  }
  const RING=Array.from({length:40},(_,k)=>{let p=ringPt(k*92);return [p.x,p.z];});
  const COURSES=[
   {n:'DOWNTOWN SPRINT · COASTAL EXPRESS',district:'Coast',laps:1,axis:'x',axisVal:2300,desc:'2.76 km oceanfront super-straight along the Marina Coastal Highway past Ferris Wheel & Sunset Pier. Zero sharp turns — dodge barriers & launch stunt ramps!',pts:[[2300,1840],[2303.2,1440],[2296.8,1040],[2303.2,640],[2296.8,240],[2303.2,-160],[2296.8,-560],[2300,-920]],spd:[.87,.92,.97,1.02],reward:2400,hub:[2318,1820]},
   {n:'NEON CIRCUIT · SKYWAY BLITZ',district:'Airport',laps:1,axis:'z',axisVal:1840,desc:'3.22 km coast-to-coast south highway blitz skirting the International Airport. Pure top-speed weaving with staggered boost pads & double-barrier jumps.',pts:[[-1380,1840],[-920,1843.2],[-460,1836.8],[0,1843.2],[460,1836.8],[920,1843.2],[1380,1837],[1840,1840]],spd:[.89,.94,.99,1.04],reward:3400,hub:[-1362,1820]},
   {n:'INDUSTRIAL RUN · FREIGHT CORRIDOR',district:'Industrial',laps:1,axis:'x',axisVal:-1380,desc:'2.53 km high-speed industrial freight straightaway past Container Docks & Steelworks with rolling traffic, roadblocks, and nitro ramps.',pts:[[-1380,1150],[-1376.8,780],[-1383.2,410],[-1376.8,40],[-1383.2,-330],[-1376.8,-700],[-1383.2,-1050],[-1380,-1380]],spd:[.90,.95,1.00,1.05],reward:4800,hub:[-1362,1132]}
  ];
  const RACER_CARS=['sport','muscle_ss','hot_hatch','drift_coupe'];
  const ordinal=n=>['1ST','2ND','3RD','4TH','5TH'][n-1]||n+'TH';
  function courseLen(c){let L=0,n=c.pts.length;for(let i=0;i<n;i++){let a=c.pts[i],b=c.pts[(i+1)%n];L+=Math.hypot(b[0]-a[0],b[1]-a[1]);}return L;}

  function ensureRamps(){if(!leagueRamps&&arcade){STUNT_RAMPS.forEach(([rx,rz],ri)=>arcade.ramps.push({x:rx,z:rz,yaw:0,y:Terrain.surface(rx,rz,0),district:'Industrial',id:'league-'+ri}));leagueRamps=true;}}
  function rushState(){return (C&&C.type==='rush')?{started:!!C.started,score:C.score|0,mult:C.mult,mT:Math.max(0,C.mT||0),t:Math.max(0,C.t)}:null;}
  function startRush(){
   ensureRamps();jumpPrev=false;jumpStart=null;
   C={type:'rush',title:'STUNT RUSH · 90 S',t:90,score:0,mult:1,mT:0,jumps:0,gate:0,obj:'GET IN A CAR · 12 M+ JUMPS AND GATES BUILD A ×5 MULTIPLIER',reward:0,gems:0,crew:[],started:false};
   Fever.callout('STUNT RUSH','hot','90 SECONDS · SCORE 900 / 1800 / 3000');
  }
  function updateRush(dt){
   let cl=Vehicles.classes[s.classId],inCar=!walker&&cl&&!cl.air&&!cl.tank;
   const hud=()=>{};   // score + timer are shown by the contract HUD via C.obj
   let fl=!!(arcade&&arcade.flight);
   if(inCar&&!C.started&&Math.hypot(s.x-hubs[1].x,s.z-hubs[1].z)<420)C.started=true;
   if(!C.started){C.obj='GET IN A CAR · DRIVE INTO THE QUARRY TO START THE CLOCK';jumpPrev=fl;return 0;}
   C.t-=dt;C.mT-=dt;if(C.mT<=0&&C.mult>1){C.mult=1;}
   if(fl&&!jumpPrev&&inCar)jumpStart={x:s.x,z:s.z};
   if(!fl&&jumpPrev&&jumpStart){let dd=Math.hypot(s.x-jumpStart.x,s.z-jumpStart.z);jumpStart=null;
    if(inCar&&dd>=8){let pts=Math.round(dd*7*C.mult);C.score+=pts;C.jumps++;Fever.callout('+'+pts+'  ×'+C.mult,'cyan',Math.round(dd)+' M JUMP');C.mult=Math.min(5,C.mult+1);C.mT=8;}}
   jumpPrev=fl;
   let g=GATES[C.gate%6];
   if(inCar&&Math.hypot(s.x-g[0],s.z-g[1])<7.5){let pts=120*C.mult;C.score+=pts;C.gate++;C.mT=Math.max(C.mT,6);C.mult=Math.min(5,C.mult+(C.gate%2?0:1));EngineAudio.cue('coin',settings.effectsVolume);Fever.callout('GATE +'+pts,'cyan');}
   hud();
   C.obj='SCORE '+C.score+' ×'+C.mult+' · '+Math.max(0,Math.ceil(C.t))+' S · TARGETS 900 / 1800 / 3000';
   if(C.t<=0){
    let sc=C.score;Combat.P.rush=Math.max(Combat.P.rush,sc);
    let tier=sc>=3000?3:sc>=1800?2:sc>=900?1:0;
    
    if(tier){C.reward=[0,1200,3000,6000][tier];C.gems=[0,2,4,8][tier];Fever.callout('RUSH SCORE '+sc,'good',['','BRONZE','SILVER','GOLD'][tier]);finish(true);}
    else finish(false,'SCORE '+sc+' · NEED 900');
    return 1;
   }
   return Math.min(1,C.score/3000);
  }
  function startConvoy(){
   let me=Combat.who(),best=0,bd=1e9;
   RING.forEach((p,i)=>{let d=Math.hypot(p[0]-me.x,p[1]-me.z);if(d<bd){bd=d;best=i;}});
   let s0=best*92+184,cars=[];
   const mk=(kind,id,off,hp,extra)=>{let p=ringPt(s0-off),g=Gangs.spawnAt(kind,id,p.x,p.z,Math.atan2(-p.dx,-p.dz),hp,{route:RING,wi:(Math.floor((s0-off)/92)+1)%40,cv:12.5,...extra});return g;};
   let lead=mk('apc','mil_apc',0,320,{armed:true,convoy:true}),truck=mk('truck','mil_truck',26,380,{armed:false,convoy:true,cv:12,isTruck:true}),rear=mk('apc','mil_apc',52,320,{armed:true,convoy:true});
   if(!lead||!truck||!rear){Gangs.clearRoute();Fever.callout('CONVOY UNAVAILABLE','hot');return;}
   C={type:'convoy',title:'CONVOY AMBUSH',stage:'hunt',truck,t:300,obj:'DESTROY THE CARGO TRUCK (RED PIN)',reward:5000,gems:6,crew:[]};
   Fever.callout('CONVOY AMBUSH','hot','ARMORED ESCORTS · RING ROAD');
  }
  function updateConvoy(dt){
   if(!Gangs.list.includes(C.truck)){finish(true);return 1;}
   C.t-=dt;let me=Combat.who(),d=Math.hypot(C.truck.x-me.x,C.truck.z-me.z),esc=Gangs.list.filter(g=>g.convoy&&!g.isTruck).length;
   if(C.t<=0){Gangs.clearRoute();finish(false,'THE CONVOY ESCAPED');return 0;}
   C.obj='DESTROY THE CARGO TRUCK · '+Math.round(d)+' M · ESCORTS '+esc+' · '+Math.max(0,Math.ceil(C.t))+' S';
   return Math.max(0,Math.min(1,1-C.truck.hp/C.truck.max));
  }
  function raceSetup(ci){
   let c=COURSES[ci],pts=c.pts,a=pts[0],b=pts[1],dl=Math.hypot(b[0]-a[0],b[1]-a[1])||1,fx=(b[0]-a[0])/dl,fz=(b[1]-a[1])/dl;
   let rx=-fz,rz=fx,pTop=(Physics.MAX||44.44)*(s?.speedFactor||1);
   let neons=['cyan','magenta','gold','green'];
   let racers=RACER_CARS.map((id,i)=>{
    let back=8+(i>>1)*9,side=(i&1?3.8:-3.8),x=a[0]-fx*back+rx*side,z=a[1]-fz*back+rz*side;
    let cid=Vehicles.classes.findIndex(v=>v.id===id);if(cid<0)cid=15;
    return {cid,classId:cid,neonId:neons[i%4],x,z,y:Terrain.surface(x,z,0),yaw:Math.atan2(-fx,-fz),v:0,wheelAngle:0,g:1,spd:Math.max(30,pTop*c.spd[i]),fin:0,name:['VIPER','RAVEN','KOBRA','NOVA'][i],laneOff:side,curLane:side,boostT:0};
   });
   return racers;
  }
  function startRace(ci,warpToStart=false){
   if(C)abandon('');
   if(typeof StreetRace!=='undefined'&&StreetRace.active)StreetRace.cancel();
   if(typeof cancelTimeTrial==='function')cancelTimeTrial();
   lastRaceLaunch={kind:'ops',key:ci};
   let c=COURSES[ci]||COURSES[0],a=c.pts[0],b=c.pts[1];
   let objPts=c.pts.map(p=>({x:p[0],z:p[1]}));
   let spec=typeof RaceProps!=='undefined'?RaceProps.buildSpec('ops-'+ci,c.n,objPts,{reward:c.reward,gems:2+ci*2,rivals:4,kind:'ops',idx:ci,desc:c.desc,axis:c.axis,axisVal:c.axisVal}):null;
   let priorMis=mission?{suspended:mission.suspended,customWaypoint:mission.customWaypoint}:null;
   C={type:'race',title:'PRO SPRINT · '+c.n,ci,stage:'grid',t:0,cd:0,lastCd:4,g:1,pi:1,place:5,total:c.pts.length-1,racers:raceSetup(ci),finT:0,fins:0,reward:c.reward,gems:2+ci*2,crew:[],spec,priorMis,obj:'DRIVE TO THE START ARCH'};
   C.start={x:a[0],z:a[1]};
   if(warpToStart){
    Phone.close();HealHub.close();close();
    if(walker){walker=null;root.dataset.activity='drive';}
    if(Vehicles.classes[s.classId]?.air||Vehicles.classes[s.classId]?.tank){let eq=Vehicles.byId(wallet.state.equippedVehicle);Vehicles.configure(s,(eq.air||eq.tank)?0:eq.index,wallet.state.upgrades);}
    let sy=Terrain.surface(a[0],a[1],0),stYaw=Math.atan2(-(b[0]-a[0]),-(b[1]-a[1]));
    Object.assign(s,{x:a[0],z:a[1],y:sy,groundY:sy,yaw:stYaw,v:0,actual:0,slip:0,slideX:0,slideZ:0,steer:0,raceBoostT:0});
    if(arcade){arcade.y=sy;arcade.vy=arcade.pitch=0;arcade.flight=arcade.drift=null;arcade.nitro=arcade.capacity;}
    camera=null;camYaw=stYaw;Police.clear(police);C.stage='count';C.cd=3.0;C.lastCd=4;
    if(mission){mission.suspended=true;mission.customWaypoint=null;}
    if(typeof RaceProps!=='undefined'&&spec)RaceProps.activate(spec);
   }
   Fever.callout('🏁 '+c.n,'good','STRAIGHT SPRINT vs 4 RIVALS · $'+c.reward.toLocaleString('en-US'));
  }
  function raceProg(c,x,z,g){
   if(c.spec&&typeof RaceProps!=='undefined')return RaceProps.along(c.spec,x,z,Math.max(0,g-1));
   let pts=COURSES[c.ci].pts,n=pts.length,idx=Math.min(n-1,Math.max(1,g)),A=pts[idx-1],B=pts[idx],len=Math.hypot(B[0]-A[0],B[1]-A[1])||1,d=Math.hypot(B[0]-x,B[1]-z);
   return (idx-1)*400+Math.max(0,len-d);
  }
  function syncUnifiedRaceHud(c,course,n,pDist,totLen){
   let cpDone=Math.max(0,c.pi-1),cpTot=Math.max(1,n-1);
   let mm=Math.floor(c.t/60),ss=(c.t%60).toFixed(1).padStart(4,'0');
   HUD.hide('raceHud',false);
   HUD.txt('racePos',ordinal(c.place));
   HUD.txt('raceName',course.n+' (5 CARS)');
   HUD.txt('raceLap',`SPRINT · CP ${cpDone}/${cpTot} · ${Math.round(Math.min(100,(pDist/Math.max(1,totLen))*100))}%`);
   HUD.txt('raceClock',`${String(mm).padStart(2,'0')}:${ss}`);
   if(typeof RaceProps!=='undefined')RaceProps.updateProgressBar(pDist,totLen,c.racers.map(r2=>raceProg(c,r2.x,r2.z,r2.g)));
  }
  function restoreMissionState(c){
   if(c&&c.priorMis&&mission){
    mission.suspended=c.priorMis.suspended;mission.customWaypoint=c.priorMis.customWaypoint;
   }
  }
  function updateRace(dt){
   let c=C,course=COURSES[c.ci],pts=course.pts,n=pts.length,me=Combat.who(),cl=Vehicles.classes[s.classId],inCar=!walker&&cl&&!cl.air&&!cl.tank;
   let totLen=c.spec?c.spec.totalLen:2500;
   if(c.stage==='grid'){
    HUD.hide('raceHud',true);HUD.hide('raceCount',true);
    let d=Math.hypot(me.x-c.start.x,me.z-c.start.z);
    c.obj=inCar?(d<30?'HOLD ON THE START LINE…':'DRIVE TO THE GREEN START GATE · '+Math.round(d)+' M'):'GET IN A CAR AND DRIVE TO THE START GATE';
    if(inCar&&d<30){
     let a=pts[0],b=pts[1],stYaw=Math.atan2(-(b[0]-a[0]),-(b[1]-a[1])),sy=Terrain.surface(a[0],a[1],0);
     Object.assign(s,{x:a[0],z:a[1],y:sy,groundY:sy,yaw:stYaw,v:0,actual:0,slip:0,steer:0,raceBoostT:0});
     camera=null;camYaw=stYaw;Police.clear(police);
     if(mission){mission.suspended=true;mission.customWaypoint=null;}
     if(typeof RaceProps!=='undefined'&&c.spec)RaceProps.activate(c.spec);
     c.stage='count';c.cd=3.0;c.lastCd=4;
    }
    return 0;
   }
   if(c.stage==='count'){
    c.cd=Math.max(0,c.cd-dt);let num=Math.ceil(c.cd);
    HUD.hide('raceCount',false);HUD.txt('raceCount',num>0?String(num):'GO!');
    if(num<c.lastCd){c.lastCd=num;EngineAudio.cue(num>0?'coin':'boost',settings.effectsVolume);}
    if(inCar){s.v=0;s.actual=0;}
    syncUnifiedRaceHud(c,course,n,0,totLen);c.obj='GET READY… HOLD GAS ON GO FOR LAUNCH BOOST!';
    if(c.cd<=0){
     c.stage='race';c.t=0;
     setTimeout(()=>{if(!isRaceCountdown())HUD.hide('raceCount',true);},650);
     if(typeof window!=='undefined'&&window.__uhRawGas&&inCar){
      s.raceBoostT=1.25;s.v=Math.max(s.v,22);
      Fever.callout('🚀 PERFECT LAUNCH!','cyan',course.n);
      EngineAudio.cue('boost',settings.effectsVolume);
     }else Fever.callout('GO! GO! GO!','good',course.n);
    }
    return 0;
   }
   c.t+=dt;
   let mp=raceProg(c,me.x,me.z,c.pi);
   let slipstream=false;
   for(let ri=0;ri<c.racers.length;ri++){
    let r2=c.racers[ri];
    if(r2.fin){r2.v*=Math.exp(-dt*2.4);continue;}
    if(r2.boostT>0)r2.boostT=Math.max(0,r2.boostT-dt);
    // Rival-vs-rival separation
    for(let rj=ri+1;rj<c.racers.length;rj++){
     let o=c.racers[rj];if(o.fin)continue;
     let ddx=o.x-r2.x,ddz=o.z-r2.z,dd=Math.hypot(ddx,ddz);
     if(dd<3.5&&dd>0.01){let p=(3.5-dd)*0.35;r2.x-=ddx/dd*p;r2.z-=ddz/dd*p;o.x+=ddx/dd*p;o.z+=ddz/dd*p;}
    }
    if(inCar){
     let dxp=r2.x-me.x,dzp=r2.z-me.z,bd=Math.hypot(dxp,dzp);
     let fwd=-Math.sin(s.yaw)*dxp-Math.cos(s.yaw)*dzp,lat=Math.abs(Math.cos(s.yaw)*dxp-Math.sin(s.yaw)*dzp);
     if(fwd>4&&fwd<24&&lat<2.7&&s.v>25&&r2.v>18)slipstream=true;
     if(bd<3.8&&bd>0.01){
      let push=(3.8-bd)*0.52,nx=dxp/bd,nz=dzp/bd;
      if(typeof RaceProps!=='undefined'){RaceProps.safeNudge(r2,nx*push,nz*push);RaceProps.safeNudge(s,-nx*push*0.45,-nz*push*0.45);}
      else{r2.x+=nx*push;r2.z+=nz*push;}
      r2.v*=0.95;s.v*=0.96;
      if(!c.bumpT||c.t-c.bumpT>0.75){c.bumpT=c.t;EngineAudio.cue('impact',settings.effectsVolume*.35);if(!Controls.reduced){shakeTime=.1;shakePower=.3;}}
     }
    }
    if(typeof RaceProps!=='undefined')RaceProps.checkRivalBoost(r2);
    let pp=raceProg(c,r2.x,r2.z,r2.g);
    let la=c.spec&&typeof RaceProps!=='undefined'?RaceProps.sampleAt(c.spec.segs,totLen,Math.min(totLen,pp+55),c.spec.axis,c.spec.axisVal):null;
    let tgtLane=typeof RaceProps!=='undefined'?RaceProps.avoidLane(r2.x,r2.z,r2.laneOff||0,la?la.cyaw:r2.yaw):0;
    r2.curLane=(r2.curLane??r2.laneOff??0)+(tgtLane-(r2.curLane??r2.laneOff??0))*(1-Math.exp(-dt*5.5));
    let idx=Math.min(n-1,r2.g),tp=pts[idx];
    let tx=la?(la.cx+la.crx*r2.curLane):tp[0],tz=la?(la.cz+la.crz*r2.curLane):tp[1];
    let want=Math.atan2(-(tx-r2.x),-(tz-r2.z)),diff=Math.atan2(Math.sin(want-r2.yaw),Math.cos(want-r2.yaw));
    r2.yaw+=Math.max(-3.2*dt,Math.min(3.2*dt,diff));
    let rb=Physics.clamp((mp-pp)/320,-0.14,0.16);
    let vt=r2.spd*(1+rb)*(r2.boostT>0?1.18:1)*(1-Math.min(.32,Math.abs(diff)*.42));
    r2.v+=(vt-r2.v)*(1-Math.exp(-dt*2.4));
    r2.x-=Math.sin(r2.yaw)*r2.v*dt;r2.z-=Math.cos(r2.yaw)*r2.v*dt;
    if(c.spec&&typeof RaceProps!=='undefined')RaceProps.clampToCorridor(c.spec,r2,11.2);
    r2.y=Terrain.surface(r2.x,r2.z,r2.y);
    r2.wheelAngle=((r2.wheelAngle||0)+r2.v*dt/.36)%(Math.PI*2);
    let rCross=c.spec&&pp>=c.spec.cumLen[Math.min(n-1,r2.g)]-8;
    if(Math.hypot(tp[0]-r2.x,tp[1]-r2.z)<22||rCross){r2.g++;if(r2.g>=n){r2.fin=++c.fins;r2.finT=c.t;}}
   }
   if(slipstream&&inCar&&arcade){
    arcade.nitro=Math.min(arcade.capacity,arcade.nitro+14*dt);
    s.raceBoostT=Math.max(s.raceBoostT||0,0.22);
   }
   HUD.txt('raceBonusTag',(s.raceBoostT||0)>0.35?'⚡ TURBO':slipstream?'💨 SLIPSTREAM':'');
   let tgt=pts[Math.min(n-1,c.pi)];
   let crossed=c.spec&&typeof RaceProps!=='undefined'&&RaceProps.passedGate(c.spec,me.x,me.z,c.pi,mp);
   if(inCar&&crossed){
    EngineAudio.chime(Math.min(7,c.pi%8),settings.effectsVolume);
    if(c.pi>=n-1){
     let place=1+c.fins;c.place=place;
     let rew=place===1?c.reward:place===2?Math.round(c.reward*.5):place===3?Math.round(c.reward*.25):Math.max(150,Math.round(c.reward*.06));
     let tBonus=place===1?350:0,totPay=rew+tBonus;
     let gemsWon=place===1?c.gems:place===2?Math.max(1,Math.floor(c.gems/2)):0;
     let elapsed=c.t,cName=course.n,xpWon=Math.round(250+rew*.25);
     HUD.hide('raceHud',true);HUD.hide('raceCount',true);
     let chud=gid('contractHud');if(chud)chud.hidden=true;
     if(typeof RaceProps!=='undefined')RaceProps.clear();
     restoreMissionState(c);
     C=null;
     if(place<=3){
      Combat.P.podium++;Combat.P.contracts++;if(place===1)Combat.P.races|=(1<<c.ci);
      Combat.mark();Combat.save();Combat.achCheck();
      wallet.awardMode(totPay,gemsWon,xpWon,'ops-race:'+c.ci,Math.max(1,Math.round(6000-elapsed*10)));
      EngineAudio.cue('completed',settings.effectsVolume);
     }else{
      wallet.awardMode(totPay,0,Math.round(xpWon*.4),'ops-race:'+c.ci,Math.max(1,Math.round(3000-elapsed*10)));
      EngineAudio.cue('failed',settings.effectsVolume);
     }
     let btO=BestTimes.record('ops:'+c.ci,elapsed);
      showRewardModal({title:'PRO SPRINT · '+ordinal(place)+' PLACE',destination:cName+' ('+elapsed.toFixed(1)+'s)'+(place>3?' · PARTICIPATION PAYOUT':''),pb:BestTimes.info(btO,elapsed),fare:rew,nearMiss:arcade?.sessionNearMiss||0,timeBonus:tBonus,driftBonus:arcade?.sessionDrift||0,stuntBonus:arcade?.sessionStunt||0,total:totPay,diamonds:gemsWon,xp:place<=3?xpWon:Math.round(xpWon*.4),achievements:[]});
     return 1;
    }
    c.pi++;
   }
   let ahead=c.racers.filter(r2=>r2.fin||raceProg(c,r2.x,r2.z,r2.g)>mp).length;
   c.place=1+ahead;
   syncUnifiedRaceHud(c,course,n,mp,totLen);
   c.obj='POSITION '+ordinal(c.place)+' OF 5 · CHECKPOINT '+(c.pi-1)+'/'+(n-1);
   if(c.t>420){HUD.hide('raceHud',true);HUD.hide('raceCount',true);if(typeof RaceProps!=='undefined')RaceProps.clear();restoreMissionState(c);lastRaceLaunch=null;finish(false,'RACE TIMED OUT');return 0;}
   return Math.min(1,mp/Math.max(1,totLen));
  }
  function drawRace(cam,q){
   if(!C||C.type!=='race')return;
   if(C.stage==='grid'&&C.spec&&typeof RaceProps!=='undefined')RaceProps.drawStartArch(cam,q,C.spec);
   for(let r2 of C.racers){
    if(Math.hypot(r2.x-cam.eye[0],r2.z-cam.eye[2])<Math.min(q.far,700)){
     drawVehicle(r2,settings.quality,r2.wheelAngle||0,false);
    }
   }
  }
  function abortRace(){if(C&&C.type==='race')restoreMissionState(C);if(typeof RaceProps!=='undefined'&&!StreetRace.active)RaceProps.clear();if(!StreetRace.active){HUD.hide('raceHud',true);HUD.hide('raceCount',true);}}
  function interact(){
   if(C&&C.type==='heist'&&C.stage==='go'&&walker&&dist(vault,walker)<7){
    C.stage='crack';C.prog=0;C.obj='CRACKING VAULT… STAY WITHIN 7 M';
    Police.addHeat(police,260,t=>Missions.notify(mission,t,'bad'));
    let g=spawnAround('thug',vault.x+20,vault.z+10,2+C.tier,true).concat(spawnAround('thug',vault.x-22,vault.z-12,1+C.tier,true));C.crew=g;
    Fever.callout('ALARM!','hot','VAULT CRACKING · DEFEND THE SPOT');return true;
   }
   if(C&&C.type==='armory'&&C.stage==='vault'&&walker&&dist(armory,walker)<7){
    C.stage='crack';C.prog=0;C.waves=0;C.obj='STAGE 3 · CRACKING THE ARMORY… STAY WITHIN 7 M';
    Police.addHeat(police,320,t=>Missions.notify(mission,t,'bad'));
    for(let t of ['heavy','heavy','sniper','guard','guard','guard']){let sp=findSpot(armory.x+(Math.random()-.5)*50,armory.z+(Math.random()-.5)*50);let e=Combat.makeEnemy(t,sp.x,sp.z,null);if(e){e.state='combat';e.alert=true;e.contract=true;C.crew.push(e);}}
    Fever.callout('ALARM!','hot','ARMORY CRACKING · DEFEND THE SPOT');return true;
   }
   {let h=nearHub();if(h&&!C){hubInteract(h);return true;}}
   if(nearKiosk()&&dist(dealer,walker)<5){open();return true;}
   return false;
  }
  function markers(){
   init();let m=[{x:dealer.x,z:dealer.z,col:'#2a9dff',letter:'$',pulse:false}];
   for(let h of hubs)m.push({x:h.x,z:h.z,col:h.col,letter:h.letter,pulse:false});
   if(C&&C.type==='lesson'){let L=LESSONS[C.n-1];if(L.rings.length){let rg=L.rings[Math.min(C.ring,L.rings.length-1)];m.push({x:rg[0],z:rg[1],col:'#ffd23f',letter:'○',pulse:true});}else m.push({x:0,z:2070,col:'#ffd23f',letter:'R',pulse:true});}
   else if(C&&C.type==='stunt'){if(C.stage==='gates'&&GATES[C.gate])m.push({x:GATES[C.gate][0],z:GATES[C.gate][1],col:'#ffd23f',letter:'○',pulse:true});else m.push({x:STUNT_RAMPS[1][0],z:STUNT_RAMPS[1][1],col:'#ff9a3c',letter:'^',pulse:true});}
   else if(C&&C.type==='convoy'){if(Gangs.list.includes(C.truck))m.push({x:C.truck.x,z:C.truck.z,col:'#ff3d4a',letter:'!',pulse:true});}
   else if(C&&C.type==='race'){if(C.stage==='race'){let pp=COURSES[C.ci].pts[C.pi%COURSES[C.ci].pts.length];m.push({x:pp[0],z:pp[1],col:'#ffd23f',letter:'○',pulse:true});}else m.push({x:C.start.x,z:C.start.z,col:'#39ff65',letter:'S',pulse:true});}
   else if(C&&C.type==='armory'){if(C.stage==='radar')m.push({x:RADAR.x,z:RADAR.z,col:'#4de0ff',letter:'R',pulse:true});else if(C.stage==='escape')m.push({x:dealer.x,z:dealer.z,col:'#39ff65',letter:'S',pulse:true});else m.push({x:armory.x,z:armory.z,col:'#ffc107',letter:'A',pulse:true});}
   else if(C){
    if(C.type==='heist'){if(C.stage==='go'||C.stage==='crack')m.push({x:vault.x,z:vault.z,col:'#ffc107',letter:'V',pulse:true});else m.push({x:dealer.x,z:dealer.z,col:'#39ff65',letter:'S',pulse:true});}
    else if(C.boss&&C.boss.state!=='dead')m.push({x:C.boss.x,z:C.boss.z,col:'#ff3d4a',letter:'!',pulse:true});
    else if(C.site)m.push({x:C.site.x,z:C.site.z,col:'#ff3d4a',letter:'!',pulse:true});
   }
   return m;
  }
  function update(dt){
   init();
   let me=Combat.who();
   // safehouse
   let near=dist(dealer,me)<14;
   if(near&&!inSafe){inSafe=true;if(!racingNow())Fever.callout('SAFEHOUSE','cyan','HEALING · ARMS DEALER NEARBY');}else if(!near)inSafe=false;
   if(near&&police&&police.stars>0&&police.stars<=2&&(police.unseen||0)>=3){Police.clear(police);police.grace=4;if(!racingNow())Fever.callout('SAFEHOUSE','good','HEAT CLEARED · LAY LOW');}
   if(near&&walker&&!Combat.down&&!Combat.dead){let P=Combat.P;if(P.hp<P.max)P.hp=Math.min(P.max,P.hp+22*dt);healT+=dt;if(healT>1){healT=0;let pa=P.ammo.pistol;if(pa&&pa.res<24){pa.res=Math.min(24,pa.res+4);Combat.mark();}}}
   if(isOpen&&(!walker||Combat.down||Combat.dead||dist(dealer,walker)>8))close();
   if(!C){let hud=gid('contractHud');if(hud&&!hud.hidden)hud.hidden=true;return;}
   if(Combat.dead){finish(false,'YOU DIED');return;}
   let hud=gid('contractHud'),fill=0;
   if(C.type==='lesson'){fill=updateLesson(dt);if(!C)return;}
   else if(C.type==='stunt'){fill=updateStunt(dt);if(!C)return;}
   else if(C.type==='armory'){fill=updateArmory(dt);if(!C)return;}
   else if(C.type==='convoy'){fill=updateConvoy(dt);if(!C)return;}
   else if(C.type==='rush'){fill=updateRush(dt);if(!C)return;}
   else if(C.type==='race'){fill=updateRace(dt);if(!C)return;}
   else if(C.type==='heist'){
    if(C.stage==='crack'){
     if(walker&&dist(vault,walker)<7&&!Combat.down){C.prog+=dt;fill=C.prog/C.crackT;if(C.prog>=C.crackT){C.stage='escape';C.obj='LOOT SECURED $'+C.reward.toLocaleString('en-US')+' · ESCAPE TO THE SAFEHOUSE (GREEN PIN)';Fever.callout('VAULT OPEN','good','RUN FOR THE SAFEHOUSE');Police.addHeat(police,120,t=>Missions.notify(mission,t,'bad'));}}
     else C.prog=Math.max(0,C.prog-dt*2),fill=C.prog/C.crackT;
    }else if(C.stage==='escape'){fill=1;if(dist(dealer,me)<14&&(!walker||true)){finish(true);return;}}
   }else{
    let left=C.crew.filter(e=>e.state!=='dead').length;
    if(C.type==='boss'){if(C.boss.state==='dead'){finish(true);return;}C.obj='DEFEAT '+C.boss.name+' · PHASE '+C.boss.bph+'/3';}
    else if(C.type==='bounty'){if(C.boss.state==='dead'){finish(true);return;}C.obj='ELIMINATE THE TARGET · CREW LEFT '+Math.max(0,left-1);}
    else{if(left===0){for(let i=0;i<3;i++)Combat.drop(['ammo','med','armor'][i],C.site.x+i*1.5,C.site.z,Combat.P.cur);finish(true);return;}C.obj='RAIDERS LEFT '+left;}
    if(dist(C.site,me)>3600){abandon('TOO FAR AWAY');return;}
    fill=C.type==='boss'?1-C.boss.hp/C.boss.max:C.type==='ambush'?1-left/(C.total||6):C.boss.hp/C.boss.max>0?1-C.boss.hp/C.boss.max:1;
   }
   if(hud){hud.hidden=false;gid('ctTitle').textContent=C.title;gid('ctObj').textContent=C.obj;gid('ctFill').style.width=Math.max(0,Math.min(100,fill*100))+'%';}
  }
  function initMeshes(){
   if(meshes)return;const Cc=G.C;let m={};
   let k=new G.Mesh();
   k.box(0,1.3,0,2.6,2.6,1.7,Cc('1d6a8f'),.5);k.box(0,2.75,0,2.9,.25,2.0,Cc('2a9dff'),1.1);k.box(0,2.2,.88,1.8,.9,.05,Cc('0b2a3a'),.9);k.box(0,2.3,.92,1.5,.18,.03,Cc('ffd23f'),1.6);
   k.tube([0,2.9,0],[0,34,0],.14,.08,Cc('7fd0ff'),8,1.5);
   m.kiosk=r.upload(k);
   let ring=new G.Mesh();for(let i=0;i<48;i++){let a=i*Math.PI/24,b=(i+1)*Math.PI/24,p=(rr,t)=>[Math.cos(t)*rr,.08,Math.sin(t)*rr];ring.quad(p(13.4,a),p(13.4,b),p(14,b),p(14,a),Cc('2a9dff'),1.3);}
   m.ring=r.upload(ring);
   let v=new G.Mesh();v.box(0,1.2,0,3.2,2.4,3.2,Cc('55606a'),.4);v.box(0,1.2,1.62,1.5,1.5,.12,Cc('ffc107'),1.2);v.tube([0,2.5,0],[0,34,0],.16,.08,Cc('ffdc5e'),8,1.5);
   m.vault=r.upload(v);
   const mkKiosk=(acc)=>{let k2=new G.Mesh();k2.box(0,1.3,0,2.6,2.6,1.7,Cc('1f2f3a'),.5);k2.box(0,2.75,0,2.9,.25,2.0,Cc(acc),1.1);k2.box(0,2.2,.88,1.8,.9,.05,Cc('0b2a3a'),.9);k2.box(0,2.3,.92,1.5,.18,.03,Cc('ffd23f'),1.6);k2.tube([0,2.9,0],[0,34,0],.14,.08,Cc(acc),8,1.5);return r.upload(k2);};
   m.hubK={school:mkKiosk('4da3ff'),stunt:mkKiosk('ff9a3c'),fixer:mkKiosk('ff3d4a'),convoy:mkKiosk('b24dff')};m.hubK.race0=m.hubK.race1=m.hubK.race2=mkKiosk('39ff65');
   const mkRing=(col)=>{let g=new G.Mesh(),R=12;for(let i=0;i<32;i++){let a=i*Math.PI/16,b=(i+1)*Math.PI/16,p=(rr,t,x)=>[x,Math.cos(t)*rr,Math.sin(t)*rr];g.quad(p(R-1,a,.2),p(R-1,b,.2),p(R,b,.2),p(R,a,.2),Cc(col),1.5);g.quad(p(R,a,-.2),p(R,b,-.2),p(R-1,b,-.2),p(R-1,a,-.2),Cc(col),1.5);}return r.upload(g);};
   m.ringGold=mkRing('ffd23f');m.ringBlue=mkRing('4de0ff');
   m.gate=(()=>{let g=new G.Mesh();for(let i=0;i<32;i++){let a=i*Math.PI/16,b=(i+1)*Math.PI/16,p=(rr,t)=>[Math.cos(t)*rr,.12,Math.sin(t)*rr];g.quad(p(6.2,a),p(6.2,b),p(7.4,b),p(7.4,a),Cc('ffd23f'),1.5);}g.tube([0,0,0],[0,16,0],.18,.1,Cc('ffe27a'),8,1.5);return r.upload(g);})();
   m.arena=(()=>{let g=new G.Mesh();for(let i=0;i<72;i++){let a=i*Math.PI/36,b=(i+1)*Math.PI/36,p=(rr,t)=>[Math.cos(t)*rr,.1,Math.sin(t)*rr];g.quad(p(29.2,a),p(29.2,b),p(30.6,b),p(30.6,a),Cc('ffd23f'),1.4);}return r.upload(g);})();
   m.beamRed=(()=>{let b=new G.Mesh();b.tube([0,0,0],[0,34,0],.2,.1,Cc('ff4a55'),8,1.5);return r.upload(b);})();
   m.beamGreen=(()=>{let b=new G.Mesh();b.tube([0,0,0],[0,34,0],.2,.1,Cc('4dff7a'),8,1.5);return r.upload(b);})();
   meshes=m;
  }
  function draw(cam,q){
   init();initMeshes();
   let gy=(o)=>Terrain.surface(o.x,o.z,0);
   if(Math.hypot(dealer.x-cam.eye[0],dealer.z-cam.eye[2])<q.far){r.draw(meshes.kiosk,G.model(dealer.x,gy(dealer),dealer.z,0));r.draw(meshes.ring,G.model(dealer.x,gy(dealer),dealer.z,0));}
   if(C&&C.type==='heist'&&Math.hypot(vault.x-cam.eye[0],vault.z-cam.eye[2])<q.far)r.draw(meshes.vault,G.model(vault.x,gy(vault),vault.z,0));
   if(C&&C.type==='boss'&&C.boss&&C.boss.arena)r.draw(meshes.arena,G.model(C.boss.arena.x,Terrain.surface(C.boss.arena.x,C.boss.arena.z,0),C.boss.arena.z,0));
   for(let h of hubs){if(Math.hypot(h.x-cam.eye[0],h.z-cam.eye[2])<q.far)r.draw(meshes.hubK[h.id],G.model(h.x,gy(h),h.z,0));}
   drawRace(cam,q);
   if(C&&C.type==='lesson'){let L=LESSONS[C.n-1];L.rings.forEach(([x,z,hh],i)=>{if(i<C.ring||i>C.ring+1||(C.n===5&&C.stage==='land'))return;let y=Terrain.surface(x,z,0)+hh;r.draw(i===C.ring?meshes.ringGold:meshes.ringBlue,G.model(x,y,z,0));});if(C.n===5&&C.stage==='land')r.draw(meshes.beamGreen,G.model(272,Terrain.surface(272,2020,0),2020,0));}
   if(C&&C.type==='stunt'&&C.stage==='gates'){GATES.forEach((g2,i)=>{if(i<C.gate||i>C.gate+1)return;r.draw(meshes.gate,G.model(g2[0],Terrain.surface(g2[0],g2[1],0),g2[1],0));});}
   if(C&&C.type==='armory'){if(C.stage!=='escape'&&Math.hypot(armory.x-cam.eye[0],armory.z-cam.eye[2])<q.far)r.draw(meshes.vault,G.model(armory.x,gy(armory),armory.z,0));if(C.stage==='escape')r.draw(meshes.beamGreen,G.model(dealer.x+4,gy(dealer),dealer.z,0));}
   if(C&&C.type==='heist'&&C.stage==='escape')r.draw(meshes.beamGreen,G.model(dealer.x+4,gy(dealer),dealer.z,0));
   if(C&&C.type!=='heist'){let t=C.boss&&C.boss.state!=='dead'?C.boss:C.site;if(t&&Math.hypot(t.x-cam.eye[0],t.z-cam.eye[2])<q.far)r.draw(meshes.beamRed,G.model(t.x,gy(t),t.z,0));}
  }
  function reset(){abandon('');leagueRamps=false;jumpPrev=false;jumpStart=null;landedFlag=null;isOpen=false;let p=gid('opsPanel');if(p)p.hidden=true;inSafe=false;}
  return {init,findSpot,open,close,render,setTab,nearKiosk,hubHint,hubInteract,startRush,rushState,COURSES,RING,ringPt,startConvoy,startRace,abortRace,raceSetup,courseLen,onLanded,onCrash,LESSONS,GATES,get hubs(){init();return hubs;},get armory(){init();return armory;},get licensed(){return Combat.P.lessons>=5;},interact,markers,update,draw,reset,start,startBoss,finish,get isOpen(){return isOpen||HealHub.isOpen;},get active(){return C;},get dealer(){init();return dealer;},get vault(){init();return vault;},PRICE};
 })();

 const Phys=(()=>{
  const N=48,chunks=Array.from({length:N},()=>({on:false,x:0,y:0,z:0,vx:0,vy:0,vz:0,rx:0,ry:0,wx:0,wy:0,life:0,s:1,t:0}));
  let ci=0,meshes=null;
  function build(){
   if(meshes)return;let C=G.C,a=new G.Mesh(),b=new G.Mesh();
   a.box(0,0,0,1,.55,.8,C('9a948a'),.1);a.box(.1,.2,.05,.5,.3,.45,C('6f6a62'),.1);
   b.box(0,0,0,1,.5,.7,C('c9c2b4'),.1);b.box(-.12,.18,0,.4,.28,.5,C('8d8678'),.1);
   meshes=[r.upload(a),r.upload(b)];
  }
  function chunk(x,y,z,vx,vy,vz,sz,life){
   let c=chunks[ci];ci=(ci+1)%N;
   c.on=true;c.x=x;c.y=y;c.z=z;c.vx=vx;c.vy=vy;c.vz=vz;c.rx=Math.random()*6.28;c.ry=Math.random()*6.28;c.wx=(Math.random()-.5)*14;c.wy=(Math.random()-.5)*10;c.life=life;c.s=sz;c.t=Math.random()<.5?0:1;
  }
  function debris(x,y,z,n,pw,size){
   for(let i=0;i<n;i++){let a=Math.random()*6.283,sp=pw*(.35+Math.random()*.65);chunk(x+(Math.random()-.5)*1.2,y,z+(Math.random()-.5)*1.2,Math.cos(a)*sp,2.5+Math.random()*pw*.55,Math.sin(a)*sp,size*(.5+Math.random()*.9),3.5+Math.random()*2.5);}
  }
  function knock(o,ux,uz,imp){
   o.kx=(o.kx||0)+ux*imp;o.kz=(o.kz||0)+uz*imp;
   let m=Math.hypot(o.kx,o.kz);if(m>14){o.kx*=14/m;o.kz*=14/m;}
  }
  function slide(o,dt,shape,y,setG){
   if(!o.kx&&!o.kz)return;
   let nx=o.x+o.kx*dt,nz=o.z+o.kz*dt;
   if(!Physics.collides(nx,nz,0,world.boxes,shape,y)){o.x=nx;o.z=nz;}
   else if(!Physics.collides(nx,o.z,0,world.boxes,shape,y)){o.x=nx;o.kz*=.3;}
   else if(!Physics.collides(o.x,nz,0,world.boxes,shape,y)){o.z=nz;o.kx*=.3;}
   else{o.kx=o.kz=0;return;}
   if(setG)setG(o);
   let f=Math.exp(-dt*(o.state==='dead'?3.2:4));o.kx*=f;o.kz*=f;
   if(o.kx*o.kx+o.kz*o.kz<.0064)o.kx=o.kz=0;
  }
  function bump(u,x,z,power,radius){
   if(u.block)return;let ux=u.x-x,uz=u.z-z,dd=Math.hypot(ux,uz);if(dd>=radius)return;
   let f=1-dd/radius,n=dd||1;
   u.vx=(u.vx||0)+ux/n*power*f*1.2;u.vz=(u.vz||0)+uz/n*power*f*1.2;
   u.omega=Physics.clamp((u.omega||0)+(Math.random()-.5)*power*f*.35,-3.8,3.8);
   u.recover=Math.max(u.recover||0,1.3+f*2);u.recoveryClock=0;u.v=Math.hypot(u.vx,u.vz);
  }
  function blast(x,z,power,radius,opt){
   opt=opt||{};build();let gy=Terrain.surface(x,z,0);
   debris(x,gy+.4,z,Math.min(16,5+Math.round(power*.7)),power*.75,opt.size||.34);
   let me=Combat.who(),dx=me.x-x,dz=me.z-z,d=Math.hypot(dx,dz);
   if(d<radius){
    let f=1-d/radius,ux=dx/(d||1),uz=dz/(d||1);
    if(walker)knock(walker,ux,uz,power*f);
    else{let cl=Vehicles.classes[s.classId];if(!(cl&&(cl.air||cl.tank))){
     let along=ux*-Math.sin(s.yaw)+uz*-Math.cos(s.yaw),lat=ux*Math.cos(s.yaw)-uz*Math.sin(s.yaw);
     s.v=Physics.clamp(s.v+along*power*f*.6,-12,70);s.slip=(s.slip||0)+lat*power*f*.55;s.suspV=(s.suspV||0)+f*1.6;}}
   }
   for(let e of Combat.enemies){
    let ex=e.x-x,ez=e.z-z,dd=Math.hypot(ex,ez);if(dd>=radius)continue;
    let f=1-dd/radius;knock(e,ex/(dd||1),ez/(dd||1),power*f*(e.state==='dead'?1.25:1));
    if(e.state!=='dead')e.stagger=Math.max(e.stagger||0,.1+.45*f);
   }
   if(traffic){for(let c of traffic.cars)bump(c,x,z,power,radius);for(let c of (traffic.parked||[])){let cl=Vehicles.classes[c.classId];if(cl&&(cl.air||cl.tank))continue;bump(c,x,z,power*.8,radius);}}
   if(police)for(let u of police.units)bump(u,x,z,power,radius);
   for(let g of Gangs.list){
    if(g.route)continue;let gx=g.x-x,gz=g.z-z,dd=Math.hypot(gx,gz);if(dd>=radius)continue;
    knock(g,gx/(dd||1),gz/(dd||1),power*(1-dd/radius)*((g.kind==='apc'||g.kind==='tank'||g.kind==='swat')?.15:.45));
   }
   if(Companion.active&&Companion.ally&&!Companion.riding){let A=Companion.ally,ax=A.x-x,az=A.z-z,dd=Math.hypot(ax,az);if(dd<radius)knock(A,ax/(dd||1),az/(dd||1),power*(1-dd/radius));}
   if(!Controls.reduced&&d<70){shakeTime=Math.max(shakeTime,.3);shakePower=Math.max(shakePower,Math.min(1,power/14)*(1-d/70));}
  }
  function update(dt){
   // knockback slides
   if(walker)slide(walker,dt,{h:0,r:.34},(walker.groundY||0)+(walker.y||0),o=>{o.groundY=Terrain.surface(o.x,o.z,o.groundY||0);});
   for(let e of Combat.enemies)slide(e,dt,{h:0,r:.34},e.groundY||0,o=>{o.groundY=Terrain.surface(o.x,o.z,o.groundY||0);});
   if(Companion.active&&Companion.ally)slide(Companion.ally,dt,{h:0,r:.34},Companion.ally.groundY||0,o=>{o.groundY=Terrain.surface(o.x,o.z,o.groundY||0);});
   for(let g of Gangs.list)if(g.kx||g.kz)slide(g,dt,g.shape,g.y,o=>{o.y=Terrain.surface(o.x,o.z,o.y);});
   // run-over
   if(!walker&&mode==='PLAYING'){
    let sp=Math.abs(s.actual),cl=Vehicles.classes[s.classId];
    if(sp>6&&cl&&!cl.air){
     let sg=s.actual<0?-1:1,fx=-Math.sin(s.yaw)*sg,fz=-Math.cos(s.yaw)*sg;
     for(let e of Combat.enemies){
      if(e.state==='dead'||(e._runT&&worldTime-e._runT<.7))continue;
      let d=Math.hypot(e.x-s.x,e.z-s.z);
      if(d<2.3&&Math.abs((e.groundY||0)-(s.y||0))<2){
       e._runT=worldTime;let ex=(e.x-s.x)/(d||1),ez=(e.z-s.z)/(d||1);
       Combat.damageEnemy(e,sp*6,false,s.x,s.z);
       knock(e,fx*.8+ex*.2,fz*.8+ez*.2,sp*.85);e.stagger=Math.max(e.stagger||0,.8);
       s.v*=.985;EngineAudio.cue('impact',settings.effectsVolume*.5);Fever.hit('ROAD RAGE',30,'hot');
       if(!Controls.reduced){shakeTime=Math.max(shakeTime,.12);shakePower=Math.max(shakePower,.35);}
      }
     }
    }
   }
   // debris
   for(let c of chunks){
    if(!c.on)continue;c.life-=dt;if(c.life<=0){c.on=false;continue;}
    c.vy-=18*dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt;
    let gy=Terrain.surface(c.x,c.z,c.y)+.08;
    if(c.y<gy){c.y=gy;if(c.vy<-1.2){c.vy=-c.vy*.32;c.vx*=.7;c.vz*=.7;c.wx*=.6;c.wy*=.6;}else{c.vy=0;let f=Math.exp(-dt*6);c.vx*=f;c.vz*=f;c.wx*=.8;c.wy*=.8;}}
    c.rx+=c.wx*dt;c.ry+=c.wy*dt;
   }
  }
  function draw(cam,q){
   build();
   for(let c of chunks){
    if(!c.on||Math.hypot(c.x-cam.eye[0],c.z-cam.eye[2])>Math.min(q.far,260))continue;
    let sz=c.s*Math.min(1,c.life*1.5);
    r.draw(meshes[c.t],G.mul(G.mul(G.model(c.x,c.y,c.z,c.ry),G.rx(c.rx)),new Float32Array([sz,0,0,0,0,sz,0,0,0,0,sz,0,0,0,0,1])));
   }
  }
  function reset(){for(let c of chunks)c.on=false;}
  return {blast,debris,knock,slide,update,draw,reset,chunks};
 })();

 const Companion=(()=>{
  const STANCES=['FOLLOW','HOLD & COVER','AGGRESSIVE'],ARMOR=[1,.7,.5],ARMOR_N=['NONE','LIGHT VEST','HEAVY VEST'];
  let A=null,riding=false,reviveT=0,tick=0,hurtT=0,coverPt=null;
  const P=()=>Combat.P;
  const shape={h:0,r:.34};
  function spawnNear(x,z){
   for(let i=0;i<24;i++){let a=i*2.4,d=2.5+i*.45,px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;if(Combat.validSpot(px,pz))return {x:px,z:pz};}
   return {x,z};
  }
  function make(x,z){
   let q=spawnNear(x,z);
   A={x:q.x,z:q.z,y:0,groundY:Terrain.surface(q.x,q.z,0),yaw:0,vx:0,vz:0,phase:0,animSpeed:0,actual:0,ground:true,hp:120,max:120,down:0,cd:.5,reload:0,mag:0,t:0,state:'idle',tgt:null};
   return A;
  }
  function cost(){return Combat.P.contracts>=2?0:500;}
  function recruit(pay,px){
   if(P().comp.on)return 'ALREADY RECRUITED';
   let c=cost();if(c>0&&!pay(px(c)))return 'NEED $'+px(c);
   P().comp.on=true;Combat.mark();make(who().x,who().z);Fever.callout('PARTNER RECRUITED','good','U · CYCLE STANCE');return 'PARTNER JOINED YOUR CREW';
  }
  function who(){return Combat.who();}
  function action(cmd,pay,px){
   let c=P().comp;
   if(cmd==='recruit')return recruit(pay,px);
   if(cmd==='dismiss'){c.on=false;A=null;Combat.mark();return 'PARTNER DISMISSED';}
   if(!c.on)return 'RECRUIT A PARTNER FIRST';
   if(cmd.startsWith('st')){c.stance=Number(cmd[2]);Combat.mark();return 'STANCE: '+STANCES[c.stance];}
   if(cmd.startsWith('w:')){let k2=cmd.slice(2);if(!P().own[k2])return 'YOU DO NOT OWN THAT WEAPON';c.weapon=k2;Combat.mark();return 'PARTNER WEAPON: '+Combat.W[k2].n;}
   if(cmd.startsWith('armor')){let lv=Number(cmd[5]);if(c.armor>=lv)return 'ALREADY EQUIPPED';let price=lv===1?300:700;if(!pay(px(price)))return 'NEED $'+px(price);c.armor=lv;Combat.mark();return 'PARTNER ARMOR: '+ARMOR_N[lv];}
   return '';
  }
  function panelHtml(px){
   let c=P().comp,h='';
   if(!c.on){
    let cs=cost();
    h+=`<button class="opsRow" data-cp="recruit"><b>RECRUIT AI PARTNER</b><small>Rides shotgun, gives covering fire and revives you when downed. Free after 2 contracts.</small><span>${cs?'$'+px(cs):'FREE'}</span></button>`;
    h+=`<small class="opsNote">Contracts done: ${P().contracts} · U cycles the stance once recruited.</small>`;
    return h;
   }
   h+=`<small class="opsNote">PARTNER · ${STANCES[c.stance]} · ${Combat.W[c.weapon].n} · ARMOR ${ARMOR_N[c.armor]}</small>`;
   STANCES.forEach((n,i)=>{h+=`<button class="opsRow" data-cp="st${i}" ${c.stance===i?'disabled':''}><b>STANCE · ${n}</b><small>${['Stay close and shoot what you shoot','Hold near you, take cover behind barriers','Push toward enemies, faster fire'][i]}</small><span>${c.stance===i?'ACTIVE':'SET'}</span></button>`;});
   for(let k2 of Combat.ORDER)if(P().own[k2])h+=`<button class="opsRow" data-cp="w:${k2}" ${c.weapon===k2?'disabled':''}><b>GEAR · ${Combat.W[k2].n}</b><small>Uses ${Math.round(Combat.W[k2].dmg*.6)} dmg per hit at 60% of your damage</small><span>${c.weapon===k2?'EQUIPPED':'EQUIP'}</span></button>`;
   h+=`<button class="opsRow" data-cp="armor1" ${c.armor>=1?'disabled':''}><b>GEAR · LIGHT VEST</b><small>-30% damage taken</small><span>${c.armor>=1?'OWNED':'$'+px(300)}</span></button>`;
   h+=`<button class="opsRow" data-cp="armor2" ${c.armor>=2?'disabled':''}><b>GEAR · HEAVY VEST</b><small>-50% damage taken</small><span>${c.armor>=2?'OWNED':'$'+px(700)}</span></button>`;
   h+=`<button class="opsRow" data-cp="dismiss"><b>DISMISS PARTNER</b><small>Free · you can recruit again later</small><span>DISMISS</span></button>`;
   return h;
  }
  function cycle(){
   let c=P().comp;if(!c.on)return;c.stance=(c.stance+1)%3;Combat.mark();Fever.callout('PARTNER: '+STANCES[c.stance],'cyan');
  }
  function redirect(e,dmg){
   if(!A||!P().comp.on||riding||A.down>0||Math.random()>.4)return false;
   let d=Math.hypot(e.x-A.x,e.z-A.z);if(d>55||!Combat.los(e.x,(e.groundY||0)+1.3,e.z,A.x,A.groundY+1.1,A.z))return false;
   A.hp-=dmg*ARMOR[P().comp.armor];hurtT=2;
   if(A.hp<=0){A.hp=0;A.down=14;Fever.callout('PARTNER DOWN','hot','THEY RECOVER IN A MOMENT');}
   return true;
  }
  function moveTo(tx,tz,sp,dt){
   let dx=tx-A.x,dz=tz-A.z,d=Math.hypot(dx,dz);
   if(d<.4){A.vx=A.vz=0;A.actual*=.8;return d;}
   let st=Math.min(sp*dt,d),nx=A.x+dx/d*st,nz=A.z+dz/d*st,gy=A.groundY;
   if(!Physics.collides(nx,nz,0,world.boxes,shape,gy)){A.x=nx;A.z=nz;}
   else if(!Physics.collides(nx,A.z,0,world.boxes,shape,gy))A.x=nx;
   else if(!Physics.collides(A.x,nz,0,world.boxes,shape,gy))A.z=nz;
   A.yaw=Math.atan2(-dx,-dz);A.actual=sp;A.groundY=Terrain.surface(A.x,A.z,A.groundY);
   return d;
  }
  function pickTarget(me,range){
   let best=null,bd=1e9;
   for(let e of Combat.enemies){
    if(e.state==='dead'||!(e.state==='combat'||e.alert))continue;
    let d=Math.hypot(e.x-A.x,e.z-A.z);if(d>range||d>bd)continue;
    if(Combat.los(A.x,A.groundY+1.3,A.z,e.x,(e.groundY||0)+1.2,e.z)){best=e;bd=d;}
   }
   return best;
  }
  function shootAt(e,mul){
   let c=P().comp,w=Combat.W[c.weapon];
   if(A.mag<=0){A.reload-=0;if(A.reload<=0)A.reload=1.6;return;}
   A.mag--;A.cd=(1/w.rate)/mul*1.35;
   A.yaw=Math.atan2(-(e.x-A.x),-(e.z-A.z));
   EngineAudio.cue('gun',settings.effectsVolume*.22);
   let d=Math.hypot(e.x-A.x,e.z-A.z),acc=Math.max(.25,.78-d*.008);
   for(let q=1;q<=3&&particles.length<85;q++){let t=q/4;pfx(A.x+(e.x-A.x)*t,A.groundY+1.3+((e.groundY||0)+1.2-A.groundY-1.3)*t,A.z+(e.z-A.z)*t,0,0,0,.06,true,false);}
   if(Math.random()<acc){let pel=w.pellets>1?Math.max(.4,1-d/w.range):1;Combat.damageEnemy(e,w.dmg*.6*pel,false,A.x,A.z);}
  }
  function update(dt){
   let c=P().comp;
   if(!c.on){riding=false;let h=document.getElementById('compHud');if(h&&!h.hidden)h.hidden=true;return;}
   let me=who();
   if(!A)make(me.x,me.z);
   tick+=dt;hurtT=Math.max(0,hurtT-dt);
   let cl=Vehicles.classes[s.classId],inVeh=!walker;
   // riding
   if(inVeh){
    if(!riding){riding=true;if(A.down>0){A.down=0;A.hp=Math.max(A.hp,40);}}
    A.x=me.x;A.z=me.z;A.groundY=me.groundY||0;A.actual=0;A.mag=A.mag||Combat.W[c.weapon].mag;
    A.cd-=dt;
    if(!(cl&&(cl.air||cl.tank))&&A.cd<=0&&!P().dead){let t=pickTarget(me,Math.min(60,Combat.W[c.weapon].range));if(t&&Math.abs(me.actual||0)>0){A.mag--;shootAt(t,.8);A.mag=Math.max(A.mag,1);}else A.cd=.2;}
   }else{
    if(riding){riding=false;let q=spawnNear(me.x+Math.cos(me.yaw)*2.8,me.z-Math.sin(me.yaw)*2.8);A.x=q.x;A.z=q.z;A.groundY=Terrain.surface(q.x,q.z,0);A.state='idle';}
    // downed ally
    if(A.down>0){A.down-=dt;A.actual=0;if(A.down<=0){A.hp=A.max*.5;Fever.callout('PARTNER BACK UP','good');}}
    else{
     let dp=Math.hypot(me.x-A.x,me.z-A.z);
     // teleport when far
     if(dp>90){let q=spawnNear(me.x-Math.sin(me.yaw)*5,me.z-Math.cos(me.yaw)*5);A.x=q.x;A.z=q.z;A.groundY=Terrain.surface(q.x,q.z,0);dp=Math.hypot(me.x-A.x,me.z-A.z);}
     // revive
     if(Combat.down&&!Combat.dead){
      if(dp>1.8)moveTo(me.x,me.z,8,dt);
      else{A.actual=0;reviveT+=dt;if(reviveT>=2.5){reviveT=0;Combat.revive(60,'PARTNER REVIVE');}}
      if(dp>1.8)reviveT=0;
     }else{
      reviveT=0;
      A.cd-=dt;if(A.reload>0){A.reload-=dt;if(A.reload<=0)A.mag=Combat.W[c.weapon].mag;}
      let w=Combat.W[c.weapon],range=Math.min(c.stance===2?70:50,w.range),t=pickTarget(me,range);
      let mul=c.stance===2?1.25:1;
      if(t&&A.cd<=0&&A.reload<=0)shootAt(t,mul);
      // movement
      let want=null,sp=3.6;
      if(c.stance===1){
       let near=null,nd=1e9;for(let cp of City.coverProps){let d=Math.hypot(cp.x-me.x,cp.z-me.z);if(d<16&&d<nd){nd=d;near=cp;}}
       if(near){let ex=t?t.x:me.x-Math.sin(me.yaw)*-10,ez=t?t.z:me.z-Math.cos(me.yaw)*-10,dx=near.x-ex,dz=near.z-ez,l=Math.hypot(dx,dz)||1;want={x:near.x+dx/l*1.4,z:near.z+dz/l*1.4};sp=dp>25?7:4.5;}
       else if(dp>9)want={x:me.x,z:me.z};
       if(!hurtT&&!t&&dp>14)want={x:me.x,z:me.z},sp=6.5;
      }else if(c.stance===2){
       if(t){let d=Math.hypot(t.x-A.x,t.z-A.z);if(d>14)want={x:t.x,z:t.z},sp=5;}
       else{let fe=null,fd=45;for(let e of Combat.enemies)if(e.state==='combat'||e.alert){if(e.state==='dead')continue;let d=Math.hypot(e.x-A.x,e.z-A.z);if(d<fd){fd=d;fe=e;}}
        if(fe&&Math.hypot(fe.x-me.x,fe.z-me.z)<60)want={x:fe.x,z:fe.z},sp=5;else if(dp>5)want={x:me.x,z:me.z},sp=dp>14?7:4;}
      }else{
       if(dp>4.5)want={x:me.x,z:me.z},sp=dp>16?7.2:dp>9?5.4:3.8;
      }
      if(want&&!(c.stance===0&&dp<=4.5))moveTo(want.x,want.z,sp,dt);else{A.actual*=.8;}
     }
    }
    if(A.actual<.1)A.actual=0;
    A.animSpeed=A.actual;A.phase+=A.actual*dt*1.9;
   }
   // regen out of combat
   if(!inVeh&&A.down<=0&&hurtT<=0&&A.hp<A.max)A.hp=Math.min(A.max,A.hp+3*dt);
   if(!A.mag&&A.reload<=0)A.mag=Combat.W[c.weapon].mag;
   // HUD
   let h=document.getElementById('compHud');
   if(h){h.hidden=false;let txt='PARTNER · '+(A.down>0?'DOWN '+Math.ceil(A.down)+'S':STANCES[c.stance])+' · '+Math.round(A.hp/A.max*100)+'%'+(riding?' · RIDING':'');if(h.textContent!==txt)h.textContent=txt;h.classList.toggle('down',A.down>0);}
  }
  function draw(cam,q){
   if(!A||!P().comp.on||riding)return;
   if(Math.hypot(A.x-cam.eye[0],A.z-cam.eye[2])>Math.min(q.far,260))return;
   let parts=Pedestrian.parts(A),lay=A.down>0;
   let base=G.model(A.x,A.groundY,A.z,A.yaw),cm=null;
   if(lay){let k2=1;cm=G.mul(G.mul(G.mul(G.model(A.x,A.groundY,A.z,A.yaw),G.rx(-Math.PI/2*k2)),G.model(0,0,0,-A.yaw)),G.model(-A.x,-A.groundY,-A.z,0));}
   for(let [name,m] of parts)r.draw(personMeshes[name],cm?G.mul(cm,m):m);
   if(!lay){
    r.draw(Combat.getGun(P().comp.weapon),G.mul(base,G.model(.24,1.18,-.22,0)));
    if(P().comp.armor>0)r.draw(Combat.getPlate(),base);
    let mk=Combat.getMark('ally');if(mk)r.draw(mk,G.model(A.x,A.groundY+2.25+Math.sin(worldTime*4)*.05,A.z,worldTime*2));
   }
  }
  function reset(){riding=false;reviveT=0;hurtT=0;A=null;if(P().comp.on){let me=Combat.who();make(me.x,me.z);}}
  return {update,draw,redirect,cycle,action,panelHtml,reset,STANCES,get riding(){return riding&&P().comp.on;},get ally(){return A;},get active(){return P().comp.on;},recruit};
 })();

 const Wanted=(()=>{
  const PRECINCTS=[{n:'CENTRAL PRECINCT',x:60,z:-110},{n:'HARBOUR PRECINCT',x:1840,z:100},{n:'INDUSTRIAL PRECINCT',x:-1380,z:-460},{n:'NEON PRECINCT',x:460,z:880},{n:'AIRPORT PRECINCT',x:300,z:1830}];
  const HELI_CLASS=()=>Vehicles.classes.findIndex(v=>v.id==='heli_mil');
  const strips=Array.from({length:4},()=>({on:false,x:0,z:0,yaw:0,t:0}));
  const helis=Array.from({length:2},()=>({on:false,kind:'police',x:0,y:60,z:0,yaw:0,hp:0,max:0,cd:2,burst:0,bt:0,ang:0,respawn:0,tele:null,spin:0}));
  let stripCd=6,swatCd=25,sniperCd=15,roadCd=20,tankCd=25,heliCd=4,atkCd=20,spin=0,spinCd=0,senseTimer=0,meshes=null,lastStars=0,snipers=[];
  const nearP=t=>PRECINCTS.reduce((b,p)=>Math.hypot(p.x-t.x,p.z-t.z)<Math.hypot(b.x-t.x,b.z-t.z)?p:b);
  function precinctAngle(t){let p=nearP(t);return Math.atan2(p.z-t.z,p.x-t.x);}
  function precinctName(t){return nearP(t).n;}
  function viewDist(p,t){return (p.plateClean&&!t.onFoot)?42:98;}
  function sense(p,t,dt,notify){
   senseTimer-=dt;if(senseTimer>0)return p.unseenSeen;senseTimer=.25;
   let ty=t.onFoot?(t.groundY||0)+1.2:(t.y||0)+1.0,seen=false,vd=viewDist(p,t),near=999;
   for(let u of p.units){if(u.dead||u.block)continue;let d=Math.hypot(u.x-t.x,u.z-t.z);near=Math.min(near,d);if(d<vd&&Combat.los(u.x,(u.y||0)+1.4,u.z,t.x,ty,t.z)){seen=true;break;}}
   if(!seen)for(let h of helis){if(!h.on)continue;let d=Math.hypot(h.x-t.x,h.z-t.z);if(d<150&&Combat.los(h.x,h.y,h.z,t.x,ty,t.z)){seen=true;break;}}
   let veh=t.onFoot?null:t;
   if(!p.lkp)p.lkp={x:t.x,z:t.z,r:52};
   if(seen){
    p.lkp={x:t.x,z:t.z,r:52};p.unseen=0;
    if(p.searching&&notify)notify('SUSPECT SPOTTED · PURSUIT RESUMED','bad');
    p.searching=false;
    if(p.plateClean&&veh&&near<38){p.plateClean=false;if(notify)notify('PLATE RECOGNISED · HEAT RESTORED','bad');}
    if(veh)p.knownVeh=veh;
   }else{
    p.unseen+=.25;
    if(p.unseen>=3&&!p.searching&&p.lkp){p.searching=true;if(notify)notify('SUSPECT LOST · UNITS SWEEPING LAST KNOWN POSITION','info');}
    if(veh&&p.knownVeh&&veh!==p.knownVeh&&p.unseen>1.2&&!p.plateClean){p.plateClean=true;p.heat=Math.max(0,p.heat-60);p.searching=true;if(notify)notify('PLATE CLEAN · UNSEEN VEHICLE · LAY LOW','good');}
   }
   return seen;
  }
  function searchPoint(p,u,dt){
   u.spT=(u.spT||0)-dt;
   if(!u.sp||u.spT<=0||Math.hypot(u.x-u.sp.x,u.z-u.sp.z)<14){
    let l=p.lkp||{x:u.x,z:u.z,r:40},x=l.x+(Math.random()-.5)*2*l.r,z=l.z+(Math.random()-.5)*2*l.r,q=Navigation.nearest({x,z});
    u.sp=q?{x:q.x,z:q.z}:{x,z};u.spT=4;
   }
   return u.sp;
  }
  function lkp(){return (police&&police.stars>0&&police.searching&&police.lkp)?police.lkp:null;}
  // ---- helicopters
  function spawnHeli(kind){
   let h=helis.find(q=>!q.on);if(!h)return false;let me=Combat.who(),a=Math.random()*6.283;
   Object.assign(h,{on:true,kind,x:me.x+Math.cos(a)*260,z:me.z+Math.sin(a)*260,y:(me.y||0)+70,yaw:0,hp:kind==='attack'?450:260,max:kind==='attack'?450:260,cd:2.5,burst:0,bt:0,ang:Math.random()*6.283,tele:null,spin:0});
   Fever.callout(kind==='attack'?'ATTACK HELICOPTER':'POLICE HELICOPTER','hot',kind==='attack'?'MILITARY AIR SUPPORT':'SEARCHLIGHT ON YOU');EngineAudio.cue('failed',settings.effectsVolume);return true;
  }
  function hit(x,y,z){for(let h of helis){if(!h.on)continue;if(Math.abs(h.x-x)<5&&Math.abs(h.z-z)<5&&Math.abs(h.y+1.5-y)<3.2)return h;}return null;}
  function damage(h,dm){h.hp-=dm;if(h.hp<=0)downHeli(h);}
  function downHeli(h){
   h.on=false;h.respawn=h.kind==='attack'?70:50;
   for(let q=0;q<30&&particles.length<85;q++)pfx(h.x,h.y,h.z,(Math.random()-.5)*16,(Math.random()-.5)*10,(Math.random()-.5)*16,1.1,q%2===0,false);
   EngineAudio.cue('impact',settings.effectsVolume);let pay=h.kind==='attack'?900:500;wallet.state.coins+=pay;wallet.save();if(wallet.recordChopper)wallet.recordChopper();
   Combat.feedAdd((h.kind==='attack'?'ATTACK HELI':'POLICE HELI')+' DOWN  +$'+pay);Fever.hit('HELI DOWN',120,'hot');Police.addHeat(police,30,t=>Missions.notify(mission,t,'bad'));
  }
  function updateHeli(h,dt,me,stars){
   h.ang+=dt*(h.kind==='attack'?.35:.5);h.spin+=dt*40;
   let r=h.kind==='attack'?42:26,ty=(me.y||0)+(h.kind==='attack'?48:52),tx=me.x+Math.cos(h.ang)*r,tz=me.z+Math.sin(h.ang)*r;
   let dx=tx-h.x,dz=tz-h.z,dy=ty-h.y,d=Math.hypot(dx,dz,dy)||1,sp=Math.min(d,(h.kind==='attack'?44:38)*dt);
   h.x+=dx/d*sp;h.y+=dy/d*sp;h.z+=dz/d*sp;h.yaw=Math.atan2(-(me.x-h.x),-(me.z-h.z));
   let dist=Math.hypot(me.x-h.x,me.z-h.z);
   let ty2=(walker?(walker.groundY||0)+1.1:(s.y||0)+1.0);
   h.cd-=dt;
   if(h.tele){h.tele.t-=dt;if(h.tele.t<=0){let q=h.tele;h.tele=null;for(let k2=0;k2<14&&particles.length<85;k2++)pfx(q.x,.5,q.z,(Math.random()-.5)*12,2+Math.random()*6,(Math.random()-.5)*12,.7,k2%2===0,false);EngineAudio.cue('impact',settings.effectsVolume);if(!Controls.reduced){shakeTime=.3;shakePower=.8;}let dd=Math.hypot(me.x-q.x,me.z-q.z);if(dd<6)Combat.hurt(32*(1-dd/6)+6,h.x,h.z);Phys.blast(q.x,q.z,10,8);}}
   if(h.cd<=0&&dist<110&&Combat.los(h.x,h.y,h.z,me.x,ty2,me.z)&&!Combat.down&&!Combat.dead){
    if(h.kind==='attack'&&Math.random()<.5){h.tele={x:me.x-(walker?0:Math.sin(me.yaw)*(s.actual||0)*.8),z:me.z-(walker?0:Math.cos(me.yaw)*(s.actual||0)*.8),t:1.6};h.cd=3.2;Fever.callout('ROCKET INCOMING','hot','MOVE!');}
    else{h.burst=6;h.bt=0;h.cd=h.kind==='attack'?2.2:3.0;}
   }
   if(h.burst>0){h.bt-=dt;if(h.bt<=0){h.bt=.11;h.burst--;EngineAudio.cue('gun',settings.effectsVolume*.25);if(particles.length<85)pfx(h.x,h.y-1,h.z,0,0,0,.06,true,false);if(Math.random()<.28)Combat.hurt(h.kind==='attack'?6:5,h.x,h.z);}}
  }
  // ---- spike strips
  function placeStrip(me){
   let st=strips.find(q=>!q.on);if(!st)return false;
   let d=95+Math.random()*35,px=me.x-Math.sin(me.yaw)*d,pz=me.z-Math.cos(me.yaw)*d,near=(arr,v)=>arr.reduce((b,a)=>Math.abs(a-v)<Math.abs(b-v)?a:b);
   let ax=near(City.axes,px),az=near(City.axes,pz),zRoad=Math.abs(px-ax)<Math.abs(pz-az);
   if(Math.min(Math.abs(px-ax),Math.abs(pz-az))>16)return false;
   let x=zRoad?ax+Math.max(-9,Math.min(9,me.x-ax)):px,z=zRoad?pz:az+Math.max(-9,Math.min(9,me.z-az));
   if(Math.abs(x)>3500||Math.abs(z)>3500)return false;
   Object.assign(st,{on:true,x,z,yaw:zRoad?0:Math.PI/2,t:45});Fever.callout('SPIKE STRIP AHEAD','hot');return true;
  }
  function stripTick(dt,me){
   for(let st of strips){
    if(!st.on)continue;st.t-=dt;
    if(st.t<=0||Math.hypot(st.x-me.x,st.z-me.z)>330){st.on=false;continue;}
    if(!walker&&spinCd<=0){
     let dx=s.x-st.x,dz=s.z-st.z,c=Math.cos(st.yaw),sn=Math.sin(st.yaw),lx=dx*c-dz*sn,lz=dx*sn+dz*c;
     if(Math.abs(lx)<8&&Math.abs(lz)<2.4&&(Math.abs(s.v)>3)){spin=4;spinCd=6;st.on=false;Fever.callout('SPIKE STRIP!','hot','TIRES SHREDDED');EngineAudio.cue('failed',settings.effectsVolume);if(!Controls.reduced){shakeTime=.35;shakePower=.8;}}
    }
   }
  }
  // ---- roadblock of static police cars (pooled by police.units 'block' flag)
  function placeRoadblock(me){
   if(police.units.filter(u=>u.block).length>=14)return false;
   let d=150+Math.random()*60,px=me.x-Math.sin(me.yaw)*d,pz=me.z-Math.cos(me.yaw)*d,near=(arr,v)=>arr.reduce((b,a)=>Math.abs(a-v)<Math.abs(b-v)?a:b);
   let ax=near(City.axes,px),az=near(City.axes,pz),zRoad=Math.abs(px-ax)<Math.abs(pz-az);
   if(Math.min(Math.abs(px-ax),Math.abs(pz-az))>16)return false;
   let n=0,shape={h:1.4,r:1.1};
   for(let i=-3;i<=3;i++){
    let x=zRoad?ax+i*4.1:px,z=zRoad?pz:az+i*4.1,yaw=zRoad?Math.PI/2:0,y=Terrain.surface(x,z,0);
    if(Physics.collides(x,z,yaw,world.boxes,shape,y))continue;
    police.units.push({id:'blk-'+Math.floor(Math.random()*1e6),classId:i%2?22:21,x,z,y,yaw,v:0,vx:0,vz:0,omega:0,recover:0,mass:2350,hp:240,maxV:0,stunned:0,wheelAngle:0,route:null,routeT:9,stuck:0,total:0,rev:0,dead:false,deadT:0,hitCd:0,shape,block:true});n++;
   }
   if(n){Fever.callout('ROADBLOCK AHEAD','hot','HEAVY BARRIER · FIND A GAP OR RAM');return true;}return false;
  }
  // ---- rooftop snipers
  function placeSniper(me){
   let py=(walker?(walker.groundY||0):(s.y||0))+1.1,best=null,fb=null;
   for(let i=0;i<70;i++){
    let ang=Math.random()*6.283,d=48+Math.random()*64,x=me.x+Math.cos(ang)*d,z=me.z+Math.sin(ang)*d;
    let h=Math.max(Terrain.flyoverSurface(x,z,60)||0,Terrain.deckSurface(x,z,60)||0);
    if(h>=4&&Combat.los(x,h+1.4,z,me.x,py,me.z)){best={x,z,h};break;}
    if(!fb&&h<4&&d>60&&Combat.validSpot(x,z)&&Combat.los(x,Terrain.surface(x,z,0)+1.4,z,me.x,py,me.z))fb={x,z,h:Terrain.surface(x,z,0)};
   }
   let c=best||fb;if(!c)return false;
   let e=Combat.makeEnemy('sniper',c.x,c.z,null);if(!e)return false;
   Object.assign(e,{x:c.x,z:c.z,groundY:c.h,home:{x:c.x,z:c.z},wx:c.x,wz:c.z,contract:true,wanted:true,state:'combat',alert:true,T:{...Combat.TYPES.sniper,sp:0,cd:3.0,reward:150}});
   snipers.push(e);Fever.callout(best?'OVERPASS SNIPER':'SNIPER','hot','WATCH THE RED LASER');return true;
  }
  function cleanup(){
   for(let h of helis){h.on=false;h.tele=null;h.respawn=0;}
   HUD.hide('chopperBar',true);
   for(let st of strips)st.on=false;
   for(let i=Combat.enemies.length-1;i>=0;i--)if(Combat.enemies[i].wanted)Combat.enemies.splice(i,1);
   snipers.length=0;
   for(let i=Gangs.list.length-1;i>=0;i--)if(Gangs.list[i].kind==='swat'||Gangs.list[i].kind==='tank')Gangs.list.splice(i,1);
   spin=0;stripCd=6;swatCd=25;sniperCd=15;roadCd=20;tankCd=25;heliCd=4;atkCd=20;
  }
  function update(dt){
   let stars=police?police.stars:0;
   spinCd=Math.max(0,spinCd-dt);
   if(stars<=0){if(lastStars>0)cleanup();lastStars=0;return;}
   lastStars=stars;
   let me=Combat.who(),inCar=!walker;
   // tire spin effect
   if(spin>0){spin-=dt;if(!walker){s.v*=Math.exp(-dt*1.5);s.yaw+=Math.sin(worldTime*28)*dt*1.4;}}
   for(let i=snipers.length-1;i>=0;i--)if(snipers[i].state==='dead'||Math.hypot(snipers[i].x-me.x,snipers[i].z-me.z)>280)snipers.splice(i,1);
   let baseD=Math.hypot(me.x+1840,me.z+1840);
   // helicopters
   for(let h of helis){if(h.on)updateHeli(h,dt,me,stars);else if(h.respawn>0)h.respawn-=dt;}
   {let ah=helis.find(h=>h.on&&h.kind==='attack')||helis.find(h=>h.on);HUD.hide('chopperBar',!ah);if(ah){HUD.w('chopperFill',Math.max(0,ah.hp/ah.max*100));let b=$('chopperBar')?.firstElementChild;if(b)b.textContent=ah.kind==='attack'?'🚁 MILITARY ATTACK GUNSHIP':'🚁 HARBOUR POLICE CHOPPER';}}
   if(stars>=3){heliCd-=dt;if(heliCd<=0&&!helis.some(h=>h.on&&h.kind==='police')&&!helis.some(h=>!h.on&&h.respawn>0&&h.kind==='police')){spawnHeli('police');heliCd=10;}}
   if(stars>=5||(stars>=4&&baseD<600)){atkCd-=dt;if(atkCd<=0&&!helis.some(h=>h.on&&h.kind==='attack')&&!helis.some(h=>!h.on&&h.respawn>0&&h.kind==='attack')){if(spawnHeli('attack'))atkCd=25;else atkCd=5;}}
   // strips
   if(stars>=3&&inCar&&Math.abs(s.v)>9){stripCd-=dt;if(stripCd<=0){placeStrip(me);stripCd=11+Math.random()*5;}}
   stripTick(dt,me);
   // 4 star: SWAT + snipers + tanks near base
   if(stars>=4){
    swatCd-=dt;if(swatCd<=0){if(!Gangs.list.some(g=>g.kind==='swat')&&Gangs.spawn('swat')){Fever.callout('SWAT VAN INBOUND','hot','ARMORED UNITS');EngineAudio.cue('failed',settings.effectsVolume);}swatCd=38;}
    sniperCd-=dt;if(sniperCd<=0){if(snipers.length<2)placeSniper(me);sniperCd=18;}
    tankCd-=dt;if(tankCd<=0){if(baseD<620&&!Gangs.list.some(g=>g.kind==='tank')&&Gangs.spawn('tank'))Fever.callout('ARMY TANK DEPLOYED','hot','TAKE COVER');tankCd=40;}
   }
   if(stars>=5){roadCd-=dt;if(roadCd<=0){placeRoadblock(me);roadCd=30;}}
  }
  function build(){
   if(meshes)return;let C=G.C,g=new G.Mesh();
   g.box(0,.05,0,14,.1,1.6,C('1d2127'),.3);for(let i=0;i<28;i++){g.box(-6.75+i*.5,.22,0,.12,.28,.3,C('c8d0d6'),.9);}g.box(0,.04,.9,14,.08,.3,C('ffd23f'),.6);
   let sl=new G.Mesh();for(let i=0;i<20;i++){let a=i*Math.PI/10,b=(i+1)*Math.PI/10,p=(rr,t)=>[Math.cos(t)*rr,.06,Math.sin(t)*rr];sl.quad(p(0,a),p(7,a),p(7,b),p(0,b),C('fff6c8'),1.7);}
   let bm=new G.Mesh();bm.tube([0,0,0],[0,-9,0],.25,1.6,C('fff6c8'),10,1.6);
   meshes={strip:r.upload(g),light:r.upload(sl),beam:r.upload(bm)};
  }
  function draw(cam,q){
   build();
   for(let st of strips)if(st.on&&Math.hypot(st.x-cam.eye[0],st.z-cam.eye[2])<Math.min(q.far,600))r.draw(meshes.strip,G.model(st.x,Terrain.surface(st.x,st.z,0),st.z,st.yaw));
   let hc=HELI_CLASS();
   for(let h of helis){
    if(!h.on)continue;
    let mat=G.model(h.x,h.y,h.z,h.yaw);r.draw(getAirBody(hc),mat);
    let rs=getRotor(hc);if(rs){let rm=G.mul(mat,G.model(rs.x,rs.y,rs.z,0));rm=G.mul(rm,rs.axis==='y'?G.model(0,0,0,h.spin):G.rz(h.spin));r.draw(rs.gm,rm);}
    if(h.kind==='police'&&police&&police.stars>0){let me=Combat.who(),gy=Terrain.surface(me.x,me.z,0);r.draw(meshes.light,G.model(me.x,gy+.12,me.z,0));r.draw(meshes.beam,G.model(h.x,h.y-1.4,h.z,0));}
    if(h.tele){let lm=Combat.getLanding();if(lm){let sc=4.5+Math.sin(worldTime*16)*.4;r.draw(lm,G.mul(G.model(h.tele.x,Terrain.surface(h.tele.x,h.tele.z,0)+.1,h.tele.z,0),new Float32Array([sc,0,0,0,0,1,0,0,0,0,sc,0,0,0,0,1])));}}
   }
  }
  window.__wantedExport=true;
  return {PRECINCTS,precinctAngle,precinctName,sense,searchPoint,lkp,hit,damage,update,draw,cleanup,spawnHeli,placeStrip,placeRoadblock,placeSniper,helis,strips,get spin(){return spin;},set spin(v){spin=v;},get snipers(){return snipers;}};
 })();
 window.Wanted=Wanted;



 const HealHub=(()=>{
  const gid=id=>document.getElementById(id);
  const sites=()=>[...City.foodStands.map(fs=>({...fs,kind:'food'})),{...City.hospitalPad,kind:'hospital'}];
  const MENU={
   food:[
    {id:'snack', name:'STREET SNACK',       desc:'+35 Health (quick coastal bite)',       cost:40,  hp:35,  armor:0,  med:0, nitro:false},
    {id:'meal',  name:'COASTAL COMBO MEAL', desc:'+100 Health (up to max HP)',            cost:100, hp:100, armor:0,  med:0, nitro:false},
    {id:'energy',name:'NITRO ESPRESSO',     desc:'+25 Health + Full Stamina & Nitro',     cost:60,  hp:25,  armor:0,  med:0, nitro:true}
   ],
   hospital:[
    {id:'patch', name:'EMERGENCY PATCH-UP', desc:'Full Health + 1 Field Medkit',          cost:100, hp:999, armor:0,  med:1, nitro:false},
    {id:'trauma',name:'FULL TRAUMA CARE',   desc:'Full Health + 50 Armor + 2 Medkits',    cost:220, hp:999, armor:50, med:2, nitro:false}
   ]
  };
  let isOpen=false,activeSite=null,meshes=null;
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  function nearSite(me=Combat.who(),rad=null){
   if(!me)return null;
   for(let st of sites()){
    let r0=rad||(st.kind==='hospital'?13:10.5);
    if(dist(st,me)<r0&&Math.abs((me.groundY||me.y||0)-Terrain.height(st.x,st.z))<4)return st;
   }
   return null;
  }
  function open(site){
   if(!site||Combat.down||Combat.dead)return false;
   isOpen=true;activeSite=site;Combat.setFire(false);Combat.setDriveBy(false);
   let p=gid('healPanel');if(p)p.hidden=false;
   render();return true;
  }
  function close(){isOpen=false;activeSite=null;let p=gid('healPanel');if(p)p.hidden=true;}
  function buy(itemId,siteOverride){
   let st=siteOverride||activeSite;if(!st)return {ok:false,reason:'NO SITE'};
   let item=(MENU[st.kind]||[]).find(x=>x.id===itemId);if(!item)return {ok:false,reason:'UNKNOWN ITEM'};
   let P=Combat.P;
   if(wallet.state.coins<item.cost)return {ok:false,reason:'NEED $'+item.cost};
   let needHp=item.hp>0&&P.hp<P.max;
   let needAr=item.armor>0&&P.armor<100;
   let needMed=item.med>0&&P.med<9;
   let needNitro=item.nitro&&((walker&&walker.stamina<99)||(!walker&&arcade&&arcade.nitro<arcade.capacity-1));
   if(!needHp&&!needAr&&!needMed&&!needNitro)return {ok:false,reason:'ALREADY FULL'};
   wallet.state.coins-=item.cost;wallet.save();
   if(item.hp>0)P.hp=Math.min(P.max,P.hp+item.hp);
   if(item.armor>0)P.armor=Math.min(100,P.armor+item.armor);
   if(item.med>0)P.med=Math.min(9,P.med+item.med);
   if(item.nitro){
    if(walker){walker.stamina=100;walker.exhausted=false;}
    if(arcade){arcade.nitro=arcade.capacity;arcade.exhausted=false;}
   }
   Combat.mark();EngineAudio.cue('completed',settings.effectsVolume*.85);
   Fever.callout(item.name,'good','-$'+item.cost);
   if(isOpen)render('PURCHASED: '+item.name);
   return {ok:true,cost:item.cost};
  }
  function render(msg=''){
   if(!activeSite)return;
   let box=gid('healBox'),body=gid('healBody'),P=Combat.P;
   if(box)box.classList.toggle('hospital',activeSite.kind==='hospital');
   gid('healTitle').textContent=(activeSite.kind==='hospital'?'🏥 ':'🍔 ')+activeSite.name.toUpperCase();
   gid('healCash').textContent='$'+wallet.state.coins.toLocaleString('en-US');
   gid('healVitals').textContent=`HP ${Math.ceil(P.hp)} / ${P.max}  ·  ARMOR ${Math.ceil(P.armor)}  ·  MEDKITS ${P.med}`;
   gid('healMsg').textContent=msg;
   body.innerHTML='';
   for(let it of MENU[activeSite.kind]){
    let b=document.createElement('button');b.className='opsRow';
    b.innerHTML=`<b>${it.name}</b><small>${it.desc}</small><span>$${it.cost}</span>`;
    b.onclick=()=>{let res=buy(it.id);if(!res.ok)gid('healMsg').textContent=res.reason;};
    body.appendChild(b);
   }
  }
  function interact(){
   let st=nearSite(walker);
   if(st){open(st);return true;}
   return false;
  }
  function driveThru(){
   if(walker||Math.abs(s.v)>3.5)return false;
   let st=nearSite(s,14);
   if(st){open(st);return true;}
   return false;
  }
  function markers(){
   return [
    ...City.foodStands.map(fs=>({x:fs.x,z:fs.z,col:'#ff8a00',letter:'F',pulse:false})),
    {x:City.hospitalPad.x,z:City.hospitalPad.z,col:'#39ff65',letter:'+',pulse:true}
   ];
  }
  function initMeshes(){
   if(meshes)return;const Cc=G.C;
   let mkRing=(rad,col)=>{let g=new G.Mesh();for(let i=0;i<36;i++){let a=i*Math.PI/18,b=(i+1)*Math.PI/18,p=(rr,t)=>[Math.cos(t)*rr,.09,Math.sin(t)*rr];g.quad(p(rad-.45,a),p(rad-.45,b),p(rad,b),p(rad,a),Cc(col),1.45);}return r.upload(g);};
   let beam=(col)=>{let g=new G.Mesh();g.tube([0,0,0],[0,28,0],.14,.07,Cc(col),8,1.5);return r.upload(g);};
   meshes={foodRing:mkRing(4.8,'ff8a00'),hospRing:mkRing(6.8,'39ff65'),hospBeam:beam('39ff65')};
  }
  function draw(cam,q){
   initMeshes();
   for(let st of sites()){
    if(Math.hypot(st.x-cam.eye[0],st.z-cam.eye[2])>q.far)continue;
    let gy=Terrain.height(st.x,st.z);
    if(st.kind==='hospital'){
     r.draw(meshes.hospRing,G.model(st.x,gy,st.z,0));
     r.draw(meshes.hospBeam,G.model(st.x,gy,st.z,0));
    }else{
     r.draw(meshes.foodRing,G.model(st.x,gy,st.z,0));
    }
   }
  }
  function update(){
   if(isOpen&&(!activeSite||Combat.down||Combat.dead||dist(activeSite,Combat.who())>15))close();
  }
  return {sites,MENU,nearSite,open,close,buy,interact,driveThru,markers,draw,update,get isOpen(){return isOpen;}};
 })();


 const WEATHER_ORDER=['day'];
 const SkyClock=(()=>{
  const hour=12.0;
  function step(){}
  function setHour(){}
  function clockStr(){return '12:00';}
  function current(){
   let e=G.ENVIRONMENTS.day;
   return {...e,envKey:'day',label:'SUNNY DAY'};
  }
  function cycle(){settings.weather='day';return 'day';}
  return {step,setHour,clockStr,current,cycle,get hour(){return hour;}};
 })();

 const VehicleCare=(()=>{
  const SPRAY_COST=120;
  let smokeClock=0,meshes=null;
  function damage(car){
   if(car)car.hp=car.maxHp||100;
  }
  function ratio(){return 1;}
  function nearBay(car=s,rad=11.5){
   if(!car)return null;
   for(let sb of City.sprayBays)if(Math.hypot(car.x-sb.x,car.z-sb.z)<rad&&Math.abs((car.y||0)-Terrain.height(sb.x,sb.z))<4)return sb;
   return null;
  }
  function payAndSpray(car=s,forceBay=null){
   if(!car||walker)return {ok:false,reason:'MUST BE IN A VEHICLE'};
   let bay=forceBay||nearBay(car,14);
   if(!bay)return {ok:false,reason:'DRIVE INTO A PAY & SPRAY BAY'};
   if(Math.abs(car.v||0)>5)return {ok:false,reason:'SLOW DOWN TO RESPRAY'};
   if(wallet.state.coins<SPRAY_COST)return {ok:false,reason:'NEED $'+SPRAY_COST};
   wallet.state.coins-=SPRAY_COST;wallet.save();
   car.hp=car.maxHp||100;
   let v=Vehicles.classes[car.classId]||Vehicles.classes[0];
   let curP=wallet.state.paints[v.id]||'default';
   let pIdx=(Vehicles.PAINTS.findIndex(p=>p.id===curP)+1)%Vehicles.PAINTS.length;
   wallet.setPaint(v.id,Vehicles.PAINTS[pIdx].id);
   let dropped=0;
   if(police&&police.stars>0){
    dropped=Math.min(2,police.stars);
    police.stars=Math.max(0,police.stars-dropped);
    police.heat=police.stars<=0?0:police.stars*70;
    if(police.stars<=0)Police.clear(police);
   }
   for(let q=0;q<10;q++)spawnSmoke(car.x+(Math.random()-.5)*3,(car.y||0)+1.1,car.z+(Math.random()-.5)*3,(Math.random()-.5)*2,1.2+Math.random(),(Math.random()-.5)*2,.85,.85,[.20,.92,1.0,.55],true);
   EngineAudio.cue('completed',settings.effectsVolume);
   Fever.callout('PAY & SPRAY · FRESH COAT!','cyan',(dropped?'WANTED -'+dropped+' ★ · ':'')+Vehicles.PAINTS[pIdx].name.toUpperCase()+' · -$'+SPRAY_COST);
   return {ok:true,dropped,paint:Vehicles.PAINTS[pIdx].id};
  }
  function step(car){if(car)car.hp=car.maxHp||100;}
  function markers(){return City.sprayBays.map(sb=>({x:sb.x,z:sb.z,col:'#00e5ff',letter:'R',pulse:false}));}
  function draw(cam,q){
   if(!meshes){
    const Cc=G.C;let g=new G.Mesh();
    for(let i=0;i<36;i++){let a=i*Math.PI/18,b=(i+1)*Math.PI/18,p=(rr,t)=>[Math.cos(t)*rr,.09,Math.sin(t)*rr];g.quad(p(5.2,a),p(5.2,b),p(5.7,b),p(5.7,a),Cc('00e5ff'),1.55);}
    meshes={ring:r.upload(g)};
   }
   for(let sb of City.sprayBays){
    if(Math.hypot(sb.x-cam.eye[0],sb.z-cam.eye[2])>q.far)continue;
    r.draw(meshes.ring,G.model(sb.x,Terrain.height(sb.x,sb.z),sb.z,0));
   }
  }
  return {SPRAY_COST,damage,ratio,nearBay,payAndSpray,step,markers,draw};
 })();

 const SpeedTraps=(()=>{
  let cd=new Map(),meshes=null,flashT=0;
  function bestOf(id){return (wallet.state.modeBests&&wallet.state.modeBests['trap:'+id])||0;}
  function step(car,dt){
   if(flashT>0){flashT=Math.max(0,flashT-dt);let fx=$('flashFx');if(fx&&Combat.P.flash<=0)fx.style.opacity=String(Math.min(.55,flashT*1.6));}
   if(!car||walker||mode!=='PLAYING')return null;
   let kmh=Math.round(Math.abs(car.actual||car.v||0)*3.6);
   for(let tr of City.speedTraps){
    let t0=cd.get(tr.id)||0;
    if(t0>0){cd.set(tr.id,t0-dt);continue;}
    let dx=car.x-tr.x,dz=car.z-tr.z;
    if(Math.hypot(dx,dz)<15){
     let ty=Terrain.surface(tr.x,tr.z,car.y||0);
     if(Math.abs((car.y||0)-ty)>5)continue;
     cd.set(tr.id,10);
     if(kmh>=tr.target){
      let prev=bestOf(tr.id),isPb=kmh>prev;
      let bonus=tr.reward+(isPb?50:0)+Math.min(120,Math.round((kmh-tr.target)*1.2));
      wallet.awardMode(bonus,isPb?1:0,isPb?70:35,'trap:'+tr.id,kmh);
      if(!isAnyRaceActive())flashT=.32;
      EngineAudio.whoosh(settings.effectsVolume);
      Fever.hit('⚡ SPEED TRAP · '+kmh+' KM/H!',bonus,'cyan');
      if(isPb)Missions.notify(mission,'NEW RECORD AT '+tr.name.toUpperCase()+': '+kmh+' KM/H!','good');
      return {id:tr.id,kmh,bonus,isPb};
     }else if(kmh>65&&!isAnyRaceActive()){
      Missions.notify(mission,'SPEED TRAP: '+kmh+' / '+tr.target+' KM/H NEEDED','info');
     }
    }
   }
   return null;
  }
  function markers(){return City.speedTraps.map(tr=>({x:tr.x,z:tr.z,col:'#ffdc38',letter:'S',pulse:false}));}
  function draw(cam,q){
   if(!meshes){
    const Cc=G.C;let g=new G.Mesh();
    for(let sx of [-13.5,13.5]){
     g.box(sx,3.5,0,.65,7,.65,Cc('3a4956'),.4);
     g.box(sx,7.1,0,1.2,.6,1.2,Cc('ffc107'),1.55);
    }
    g.box(0,6.8,0,27.6,.65,.55,Cc('263440'),.45);
    g.box(0,6.8,.32,12,.36,.12,Cc('00e5ff'),1.65);
    g.box(-4.2,6.4,.36,.55,.55,.32,Cc('ff4055'),1.75);
    g.box(4.2,6.4,.36,.55,.55,.32,Cc('ff4055'),1.75);
    meshes={gantry:r.upload(g)};
   }
   for(let tr of City.speedTraps){
    if(Math.hypot(tr.x-cam.eye[0],tr.z-cam.eye[2])>q.far)continue;
    let ty=Terrain.surface(tr.x,tr.z,10);
    r.draw(meshes.gantry,G.model(tr.x,ty,tr.z,tr.axis==='x'?Math.PI/2:0));
   }
  }
  function reset(){cd.clear();flashT=0;}
  return {step,bestOf,markers,draw,reset};
 })();

 const PhotoMode=(()=>{
  let active=false,yaw=0.6,pitch=0.22,dist=7.5,fovDeg=54,rollDeg=0,pan=[0,1.0,0],envOverride=null;
  let dragging=false,lx=0,ly=0,heldP=new Set();
  function open(){
   if(Ops.isOpen||HealHub.isOpen||Phone.isOpen)return false;if(mode!=='PLAYING'&&mode!=='PAUSED')return false;
   active=true;
   let p=player();
   yaw=(p.yaw||0)+0.65;pitch=0.22;dist=walker?4.2:7.8;fovDeg=54;rollDeg=0;pan=[0,walker?1.15:1.05,0];
   envOverride='day';
   $('photoFov').value=String(fovDeg);$('photoFovVal').textContent=fovDeg+'°';
   $('photoRoll').value='0';$('photoRollVal').textContent='0°';
   modeTo('PHOTO');
   return true;
  }
  function close(){active=false;heldP.clear();modeTo('PLAYING');}
  function step(dt){
   if(!active)return;
   let spd=10*dt,sY=Math.sin(yaw),cY=Math.cos(yaw);
   if(heldP.has('KeyW')||heldP.has('ArrowUp')){pan[0]-=sY*spd;pan[2]-=cY*spd;}
   if(heldP.has('KeyS')||heldP.has('ArrowDown')){pan[0]+=sY*spd;pan[2]+=cY*spd;}
   if(heldP.has('KeyA')||heldP.has('ArrowLeft')){pan[0]-=cY*spd;pan[2]+=sY*spd;}
   if(heldP.has('KeyD')||heldP.has('ArrowRight')){pan[0]+=cY*spd;pan[2]-=sY*spd;}
   if(heldP.has('KeyE')||heldP.has('Space'))pan[1]+=spd*.7;
   if(heldP.has('KeyQ')||heldP.has('ShiftLeft'))pan[1]-=spd*.7;
   pan[0]=Physics.clamp(pan[0],-35,35);pan[1]=Physics.clamp(pan[1],-2,28);pan[2]=Physics.clamp(pan[2],-35,35);
  }
  function getCamera(){
   let p=player(),py=p.onFoot?((p.groundY||0)+(p.y||0)):(p.y||0);
   let at=[p.x+pan[0],py+pan[1],p.z+pan[2]];
   let cp=Math.cos(pitch),eye=[at[0]+Math.sin(yaw)*cp*dist,at[1]+Math.sin(pitch)*dist,at[2]+Math.cos(yaw)*cp*dist];
   let th=Terrain.height(eye[0],eye[2])+0.4;if(eye[1]<th)eye[1]=th;
   return {eye,at,fov:fovDeg*Math.PI/180,roll:rollDeg*Math.PI/180,env:envOverride};
  }
  function snap(){
   paint(0);
   try{
    let url=canvas.toDataURL('image/png');
    let a=document.createElement('a');a.href=url;a.download='URBAN_HAVOC_PHOTO.png';a.click();
    EngineAudio.cue('completed',settings.effectsVolume*.8);
   }catch(e){console.warn('UH Photo:',e&&e.message);}
  }
  function initUI(){
   $('photoExit').onclick=close;
   $('photoSnap').onclick=snap;
   $('photoReset').onclick=()=>{let p=player();yaw=(p.yaw||0)+0.65;pitch=0.22;dist=walker?4.2:7.8;fovDeg=54;rollDeg=0;pan=[0,1.05,0];$('photoFov').value='54';$('photoFovVal').textContent='54°';$('photoRoll').value='0';$('photoRollVal').textContent='0°';};
   $('photoFov').oninput=e=>{fovDeg=+e.target.value;$('photoFovVal').textContent=fovDeg+'°';};
   $('photoRoll').oninput=e=>{rollDeg=+e.target.value;$('photoRollVal').textContent=rollDeg+'°';};
   canvas.addEventListener('pointerdown',e=>{if(mode==='PHOTO'){dragging=true;lx=e.clientX;ly=e.clientY;}});
   window.addEventListener('pointermove',e=>{if(dragging&&mode==='PHOTO'){yaw-=(e.clientX-lx)*.007;pitch=Physics.clamp(pitch+(e.clientY-ly)*.006,-.35,1.25);lx=e.clientX;ly=e.clientY;}});
   window.addEventListener('pointerup',()=>{dragging=false;});
   canvas.addEventListener('wheel',e=>{if(mode==='PHOTO'){e.preventDefault();dist=Physics.clamp(dist*(e.deltaY>0?1.12:0.89),2.2,42);}},{passive:false});
   window.addEventListener('keydown',e=>{if(mode==='PHOTO'){if(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','Space','ShiftLeft','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();heldP.add(e.code);}if(!e.repeat&&(e.code==='KeyP'||e.code==='Escape'))close();}});
   window.addEventListener('keyup',e=>{heldP.delete(e.code);});
  }
  return {open,close,step,getCamera,snap,initUI,get active(){return active;}};
 })();


 const Underglow=(()=>{
  const cache=new Map();
  function meshFor(classId,neonId){
   if(!neonId||neonId==='off')return null;
   let st=Vehicles.NEON_STYLES.find(n=>n.id===neonId);if(!st||!st.hex)return null;
   let v=Vehicles.classes[classId]||Vehicles.classes[0];
   if(v.air||v.tank)return null;
   let key=classId+':'+neonId;
   if(cache.has(key))return cache.get(key);
   let m=new G.Mesh(),col=G.C(st.hex);
   let hw=v.isMoto?0.32:(v.width*0.48),hl=v.isMoto?0.92:(v.length*0.44),y=0.14;
   for(let sgn of [-1,1])m.box(sgn*hw,y,0,0.08,0.06,hl*1.85,col,1.95);
   for(let sgn of [-1,1])m.box(0,y,sgn*hl,hw*1.85,0.06,0.08,col,1.95);
   m.flat(0,0.042,0,hw*2.55,hl*2.32,col,1.35);
   let gpu=r.upload(m);cache.set(key,gpu);return gpu;
  }
  function draw(c,mat,isOwnedPreview=false){
   let v=Vehicles.classes[c.classId]||Vehicles.classes[0];
   let nid=c.neonId||(isOwnedPreview?(wallet.state.underglows&&wallet.state.underglows[v.id]):null);
   let gm=meshFor(c.classId,nid);
   if(gm)r.draw(gm,mat);
  }
  return {meshFor,draw};
 })();

 const FocusFX=(()=>{
  let meter=100,heldZ=false,active=false,scale=1;
  function setHeld(v){heldZ=!!v;}
  function add(n){meter=Physics.clamp(meter+n,0,100);}
  function step(realDt){
   let canUse=mode==='PLAYING'&&!Ops.isOpen&&!HealHub.isOpen&&!Phone.isOpen&&!Combat.dead;
   if(heldZ&&canUse&&meter>4){
    active=true;meter=Math.max(0,meter-25*realDt);
    if(meter<=0.5){active=false;heldZ=false;}
   }else{
    active=false;meter=Math.min(100,meter+9*realDt);
   }
   let target=active?0.42:1.0;
   scale+=(target-scale)*(1-Math.exp(-realDt*14));
   let fx=$('focusFx');if(fx)fx.classList.toggle('on',active&&!Controls.reduced);
   return scale;
  }
  function reset(){meter=100;heldZ=false;active=false;scale=1;let fx=$('focusFx');if(fx)fx.classList.remove('on');}
  return {setHeld,add,step,reset,get meter(){return meter;},get active(){return active;},get scale(){return scale;}};
 })();

 // ==========================================================================
 // v8.2 UNIFIED STRAIGHT-SPRINT RACE ENGINE: RaceProps + StreetRace + RaceBrief
 // ==========================================================================
 const RaceProps=(()=>{
  let cur=null,meshes=null,stashedParked=[],dotNodes=[];
  const clamp=Physics.clamp;

  function safeNudge(car,dx,dz){
   if(!car||(Math.abs(dx)<1e-4&&Math.abs(dz)<1e-4))return false;
   let y0=car.y||0;
   if(!Physics.collides(car.x+dx,car.z+dz,car.yaw,world.boxes,car.shape,y0)){car.x+=dx;car.z+=dz;return true;}
   if(Math.abs(dx)>1e-4&&!Physics.collides(car.x+dx,car.z,car.yaw,world.boxes,car.shape,y0)){car.x+=dx;return true;}
   if(Math.abs(dz)>1e-4&&!Physics.collides(car.x,car.z+dz,car.yaw,world.boxes,car.shape,y0)){car.z+=dz;return true;}
   return false;
  }

  function centerOf(x,z,axis,axisVal){
   return axis==='x'?{cx:axisVal,cz:z}:axis==='z'?{cx:x,cz:axisVal}:{cx:x,cz:z};
  }

  function buildSpec(id,name,pts,meta={}){
   const segs=[],cumLen=[0];
   const axis=meta.axis||null,axisVal=meta.axisVal??0;
   let totalLen=0,maxTurn=0;
   for(let i=0;i<pts.length-1;i++){
    let a=pts[i],b=pts[i+1],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1;
    let fx=dx/len,fz=dz/len,rx=-fz,rz=fx,yaw=Math.atan2(-fx,-fz);
    segs.push({a,b,len,fx,fz,rx,rz,yaw,startD:totalLen});
    totalLen+=len;cumLen.push(totalLen);
   }
   for(let i=1;i<segs.length;i++){
    let dot=clamp(segs[i-1].fx*segs[i].fx+segs[i-1].fz*segs[i].fz,-1,1);
    maxTurn=Math.max(maxTurn,Math.acos(dot)*180/Math.PI);
   }
   const barricades=[],boostPads=[],stuntRamps=[],dodgeCars=[],pylons=[];
   // Side boundary pylons anchored strictly on the 28m road curbs (axisVal ± 13.0m)
   for(let d=35;d<totalLen-25;d+=85){
    let p=sampleAt(segs,totalLen,d,axis,axisVal);
    for(let side of [-1,1])pylons.push({x:p.cx+p.crx*side*13.0,z:p.cz+p.crz*side*13.0,yaw:p.cyaw});
   }
   let seed=0;for(let ch of String(id))seed=(seed*31+ch.charCodeAt(0))>>>0;
   const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
   const laneOpts=[-6.8,0,6.8];
   for(let i=0;i<segs.length;i++){
    let sg=segs[i];
    if(sg.len<120)continue;
    let bLane=laneOpts[(i+Math.floor(rnd()*3))%3];
    let bd1=sg.startD+sg.len*(i===0?0.48:0.30);
    let bp1=sampleAt(segs,totalLen,bd1,axis,axisVal);
    barricades.push({x:bp1.cx+bp1.crx*bLane,z:bp1.cz+bp1.crz*bLane,yaw:bp1.cyaw,w:5.6,d:bd1,lane:bLane,hit:false,dodged:false});

    let pLane=bLane>=0?-6.8:6.8;
    let pd1=sg.startD+sg.len*(i===0?0.68:0.50);
    let pp1=sampleAt(segs,totalLen,pd1,axis,axisVal);
    boostPads.push({x:pp1.cx+pp1.crx*pLane,z:pp1.cz+pp1.crz*pLane,yaw:pp1.cyaw,d:pd1,lane:pLane,cool:0});

    // Stunt ramp + jumpable barricade (skip inside Mountain Tunnel z∈[-1620,-1510] & under North Flyover z∈[-1040,-800])
    let rd=sg.startD+sg.len*0.70;
    let rp=sampleAt(segs,totalLen,rd,axis,axisVal);
    let nearOverhead=Math.abs(rp.cx)<35&&((rp.cz>-1635&&rp.cz<-1495)||(rp.cz>-1040&&rp.cz<-800));
    if(i%2===1&&!nearOverhead&&sg.len>=220){
     let rLane=(i%4===1?0:(rnd()<0.5?-3.8:3.8));
     let rx0=rp.cx+rp.crx*rLane,rz0=rp.cz+rp.crz*rLane;
     stuntRamps.push({id:'race-ramp-'+id+'-'+i,x:rx0,z:rz0,y:Terrain.surface(rx0,rz0,0),yaw:rp.cyaw,d:rd,lane:rLane,hw:2.75,raceRamp:true});
     let bp2=sampleAt(segs,totalLen,rd+15,axis,axisVal);
     barricades.push({x:bp2.cx+bp2.crx*rLane,z:bp2.cz+bp2.crz*rLane,yaw:bp2.cyaw,w:5.8,d:rd+15,lane:rLane,hit:false,dodged:false,jumpable:true});
    }else if(sg.len>=260){
     let bLane2=laneOpts[(i+2)%3];
     let bd2=sg.startD+sg.len*0.76;
     let bp2=sampleAt(segs,totalLen,bd2,axis,axisVal);
     barricades.push({x:bp2.cx+bp2.crx*bLane2,z:bp2.cz+bp2.crz*bLane2,yaw:bp2.cyaw,w:5.6,d:bd2,lane:bLane2,hit:false,dodged:false});
    }

    let tLane=bLane===0?(i%2?6.4:-6.4):(bLane>0?-5.6:5.6);
    let oncoming=(i%3===2);
    let td=sg.startD+sg.len*(oncoming?0.84:0.42);
    let tp=sampleAt(segs,totalLen,td,axis,axisVal);
    dodgeCars.push({
     d:td,lane:tLane,curLane:tLane,spd:oncoming?-(13+Math.floor(rnd()*6)):(12+Math.floor(rnd()*7)),
     oncoming,type:Math.floor(rnd()*7),color:Math.floor(rnd()*6),
     x:tp.cx+tp.crx*tLane,z:tp.cz+tp.crz*tLane,y:Terrain.surface(tp.cx+tp.crx*tLane,tp.cz+tp.crz*tLane,0),
     yaw:oncoming?(tp.cyaw+Math.PI):tp.cyaw,wheelAngle:0,hitCool:0,nearAwarded:false
    });
   }
   return {id,name,pts,segs,cumLen,totalLen,maxTurn,axis,axisVal,barricades,boostPads,stuntRamps,dodgeCars,pylons,...meta};
  }

  function sampleAt(segs,totalLen,d,axis=null,axisVal=0){
   d=clamp(d,0,totalLen);
   let sg=segs[segs.length-1],t=1;
   for(let i=0;i<segs.length;i++){
    if(d<=segs[i].startD+segs[i].len||i===segs.length-1){
     sg=segs[i];t=clamp((d-sg.startD)/Math.max(1,sg.len),0,1);break;
    }
   }
   let x=sg.a.x+sg.fx*sg.len*t,z=sg.a.z+sg.fz*sg.len*t;
   let c=centerOf(x,z,axis,axisVal);
   let cfx=axis==='x'?0:Math.sign(sg.fx||1),cfz=axis==='z'?0:Math.sign(sg.fz||-1);
   if(!axis){cfx=sg.fx;cfz=sg.fz;}
   let crx=-cfz,crz=cfx,cyaw=Math.atan2(-cfx,-cfz);
   return {x,z,cx:c.cx,cz:c.cz,fx:sg.fx,fz:sg.fz,rx:sg.rx,rz:sg.rz,crx,crz,yaw:sg.yaw,cyaw};
  }

  function along(spec,x,z,hintSeg=0){
   if(!spec||!spec.segs.length)return 0;
   let bestD=0,bestDist2=1e18;
   let lo=Math.max(0,hintSeg-1),hi=Math.min(spec.segs.length-1,hintSeg+2);
   for(let i=lo;i<=hi;i++){
    let sg=spec.segs[i],t=clamp(((x-sg.a.x)*sg.fx+(z-sg.a.z)*sg.fz)/Math.max(1,sg.len),0,1);
    let px=sg.a.x+sg.fx*sg.len*t,pz=sg.a.z+sg.fz*sg.len*t,dd=(x-px)*(x-px)+(z-pz)*(z-pz);
    if(dd<bestDist2){bestDist2=dd;bestD=sg.startD+sg.len*t;}
   }
   return bestD;
  }

  function lateralDist(spec,x,z){
   if(!spec)return 999;
   if(spec.axis==='x')return Math.abs(x-spec.axisVal);
   if(spec.axis==='z')return Math.abs(z-spec.axisVal);
   let best=1e9;
   for(let sg of spec.segs){
    let t=clamp(((x-sg.a.x)*sg.fx+(z-sg.a.z)*sg.fz)/Math.max(1,sg.len),0,1);
    let d=Math.hypot(x-(sg.a.x+sg.fx*sg.len*t),z-(sg.a.z+sg.fz*sg.len*t));
    if(d<best)best=d;
   }
   return best;
  }

  function inCorridor(x,z,pad=20){
   if(!cur||!cur.spec)return false;
   let sp=cur.spec,p0=sp.pts[0],pL=sp.pts[sp.pts.length-1];
   if(sp.axis==='x'){
    let lo=Math.min(p0.z,pL.z)-40,hi=Math.max(p0.z,pL.z)+40;
    return Math.abs(x-sp.axisVal)<=pad&&z>=lo&&z<=hi;
   }
   if(sp.axis==='z'){
    let lo=Math.min(p0.x,pL.x)-40,hi=Math.max(p0.x,pL.x)+40;
    return Math.abs(z-sp.axisVal)<=pad&&x>=lo&&x<=hi;
   }
   return lateralDist(sp,x,z)<=pad;
  }

  function passedGate(spec,x,z,gateIdx,progDist){
   if(!spec||gateIdx<=0||gateIdx>=spec.cumLen.length)return false;
   let seg=spec.segs[gateIdx-1],dx=x-seg.b.x,dz=z-seg.b.z;
   let along=dx*seg.fx+dz*seg.fz,side=dx*seg.rx+dz*seg.rz;
   let last=spec.lastGate;
   spec.lastGate={idx:gateIdx,along,side};
   if(!last||last.idx!==gateIdx||last.along>=0||along<0||along-last.along>24)return false;
   let t=-last.along/(along-last.along);
   return Math.abs(last.side+(side-last.side)*t)<=15;
  }

  function activate(spec){
   clear();
   if(!spec)return;
   spec.lastGate=null;
   if(s){s.fly=false;s.vs=s.pitchA=s.rollA=s.thr=s.sp=s.impactSpin=s.sIn=s.brakeHold=0;}
   if(arcade){arcade.capacity=Vehicles.effectiveStats(s.classId,wallet.state.upgrades).capacity;arcade.nitro=arcade.capacity;arcade.exhausted=false;}
   wrongWayT=0;SmoothSim.clear();
   cur={
    spec,
    barricades:spec.barricades.map(b=>({...b,hit:false,dodged:false})),
    boostPads:spec.boostPads.map(p=>({...p,cool:0})),
    stuntRamps:spec.stuntRamps.map(rm=>({...rm,y:Terrain.surface(rm.x,rm.z,0)})),
    dodgeCars:spec.dodgeCars.map(dc=>({...dc,hitCool:0,nearAwarded:false})),
    pylons:spec.pylons
   };
   if(arcade&&arcade.ramps){
    for(let rm of cur.stuntRamps)arcade.ramps.push(rm);
   }
   // Respawn ambient traffic outside the active race corridor so only clean RaceProps traffic occupies lanes
   if(traffic&&traffic.cars){
    for(let c of traffic.cars){
     if(inCorridor(c.x,c.z,28))Traffic.spawn(traffic,c,s,false);
    }
   }
   // Temporarily stash any parked showcase vehicles sitting inside the race corridor & restore on finish
   stashedParked=[];
   if(vehicles&&vehicles.length){
    for(let v of vehicles){
     if(v===s)continue;
     if(inCorridor(v.x,v.z,18)){
      stashedParked.push({v,x:v.x,z:v.z,y:v.y||0,yaw:v.yaw});
      v.x=2960;v.z=2960;v.y=-30;
     }
    }
   }
  }

  function clear(){
   if(arcade&&arcade.ramps){
    for(let i=arcade.ramps.length-1;i>=0;i--)if(arcade.ramps[i].raceRamp)arcade.ramps.splice(i,1);
   }
   if(stashedParked.length){
    for(let it of stashedParked){it.v.x=it.x;it.v.z=it.z;it.v.y=it.y;it.v.yaw=it.yaw;}
    stashedParked=[];
   }
   if(typeof s!=='undefined'&&s)s.raceBoostT=0;
   cur=null;
   let dots=$('raceProgDots');if(dots)dots.innerHTML='';
   dotNodes=[];
   HUD.txt('raceBonusTag','');
  }

  function avoidLane(x,z,baseLane,yaw){
   if(!cur)return baseLane;
   let fx=-Math.sin(yaw),fz=-Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw);
   for(let b of cur.barricades){
    if(b.hit)continue;
    let dx=b.x-x,dz=b.z-z,ahead=dx*fx+dz*fz;
    if(ahead>2&&ahead<62){
     let side=dx*rx+dz*rz;
     if(Math.abs(side)<4.6)return b.lane>=0?-7.0:7.0;
    }
   }
   for(let dc of cur.dodgeCars){
    let dx=dc.x-x,dz=dc.z-z,ahead=dx*fx+dz*fz;
    if(ahead>2&&ahead<52){
     let side=dx*rx+dz*rz;
     if(Math.abs(side)<3.4)return dc.lane>=0?-7.0:7.0;
    }
   }
   return baseLane;
  }

  function step(dt,car,inCar){
   if(!cur)return;
   const spec=cur.spec;
   const airborne=!!(arcade&&arcade.flight&&(arcade.y-(car.groundY||0))>0.85);
   // 1. Barricades (dodge for nitro, collide for slow+sparks, vault cleanly over with ramps!)
   for(let b of cur.barricades){
    if(b.hit||!inCar)continue;
    let dx=car.x-b.x,dz=car.z-b.z,d2=dx*dx+dz*dz;
    if(d2>144)continue;
    let fx=-Math.sin(b.yaw),fz=-Math.cos(b.yaw),rx=Math.cos(b.yaw),rz=-Math.sin(b.yaw);
    let alongL=dx*fx+dz*fz,lat=Math.abs(dx*rx+dz*rz);
    if(Math.abs(alongL)<2.2&&lat<(b.w*0.5+0.90)&&!airborne){
     b.hit=true;car.v*=0.56;car.hit=0.30;
     EngineAudio.cue('impact',settings.effectsVolume*.85);
     if(!Controls.reduced){shakeTime=.26;shakePower=.65;}
     for(let q=0;q<14&&particles.length<80;q++)particles.push({x:b.x+(Math.random()-.5)*4,y:(car.y||0)+.9,z:b.z+(Math.random()-.5)*2,vx:(Math.random()-.5)*10,vy:2.5+Math.random()*5,vz:(Math.random()-.5)*10,life:.55,spark:true});
     Fever.callout('BARRICADE HIT!','hot','DODGE ORANGE ROADBLOCKS');
    }else if(!b.dodged&&alongL>2.2&&alongL<10&&lat<(b.w*0.5+4.8)&&car.v>20){
     b.dodged=true;
     if(arcade)arcade.nitro=Math.min(arcade.capacity,arcade.nitro+14);
     EngineAudio.cue('coin',settings.effectsVolume*.45);
     Fever.hit(airborne?'VAULTED BARRICADE!':'BARRICADE DODGE +NITRO',airborne?50:25,'cyan');
    }
   }
   // 2. Boost Pads (instant speed burst + nitro refill)
   for(let p of cur.boostPads){
    if(p.cool>0){p.cool=Math.max(0,p.cool-dt);continue;}
    if(!inCar||airborne)continue;
    let dx=car.x-p.x,dz=car.z-p.z;
    if(dx*dx+dz*dz<36){
     p.cool=3.0;
     let baseTop=(Physics.MAX||44.44)*(car.speedFactor||1);
     car.raceBoostT=Math.max(car.raceBoostT||0,1.65);
     car.v=Math.max(car.v+11,baseTop*1.32);
     if(arcade)arcade.nitro=Math.min(arcade.capacity,arcade.nitro+26);
     EngineAudio.cue('boost',settings.effectsVolume*.9);
     Fever.callout('⚡ BOOST PAD!','cyan','+26 NITRO · TURBO SURGE');
     for(let q=0;q<12&&particles.length<80;q++)particles.push({x:car.x+(Math.random()-.5)*2,y:(car.y||0)+.4,z:car.z+(Math.random()-.5)*2,vx:(Math.random()-.5)*6,vy:1.5+Math.random()*3,vz:(Math.random()-.5)*6,life:.45,nitro:true});
    }
   }
   // 3. Corridor Dodge Traffic (with safe wall-checked shove)
   for(let dc of cur.dodgeCars){
    if(dc.hitCool>0)dc.hitCool=Math.max(0,dc.hitCool-dt);
    dc.d+=dc.spd*dt;
    if(dc.d>spec.totalLen-45){dc.d=55;dc.nearAwarded=false;}
    if(dc.d<45){dc.d=spec.totalLen-55;dc.nearAwarded=false;}
    let sp=sampleAt(spec.segs,spec.totalLen,dc.d,spec.axis,spec.axisVal);
    let dir=dc.spd>=0?1:-1,wantLane=dc.lane;
    for(let b of cur.barricades){
     if(b.hit)continue;
     let ahead=(b.d-dc.d)*dir;
     if(ahead>-7&&ahead<56&&Math.abs(wantLane-b.lane)<(b.w*0.5+1.45)){wantLane=b.lane>=0?-7.4:7.4;break;}
    }
    for(let rm of cur.stuntRamps){
     let ahead=(rm.d-dc.d)*dir;
     if(ahead>-7&&ahead<56&&Math.abs(wantLane-rm.lane)<((rm.hw||2.75)+1.45)){wantLane=rm.lane>=0?-7.8:7.8;break;}
    }
    let prevL=dc.curLane??dc.lane;
    dc.curLane=clamp(prevL+(wantLane-prevL)*(1-Math.exp(-dt*5.5)),-8.6,8.6);
    dc.x=sp.cx+sp.crx*dc.curLane;dc.z=sp.cz+sp.crz*dc.curLane;dc.y=Terrain.surface(dc.x,dc.z,dc.y||0);
    dc.yaw=dc.oncoming?(sp.cyaw+Math.PI):sp.cyaw;
    dc.wheelAngle=((dc.wheelAngle||0)+Math.abs(dc.spd)*dt/.38)%(Math.PI*2);
    if(!inCar||airborne)continue;
    let dx=car.x-dc.x,dz=car.z-dc.z,dd=Math.hypot(dx,dz);
    if(dd<3.5&&dc.hitCool<=0){
     dc.hitCool=1.2;car.v*=0.66;car.hit=0.26;
     let nx=dx/(dd||1),nz=dz/(dd||1);
     safeNudge(car,nx*(3.6-dd),nz*(3.6-dd));
     EngineAudio.cue('impact',settings.effectsVolume*.75);
     if(!Controls.reduced){shakeTime=.22;shakePower=.55;}
     Fever.callout('TRAFFIC CLIP!','hot');
    }else if(!dc.nearAwarded&&dd>=3.5&&dd<5.8&&car.v>22&&dc.hitCool<=0){
     dc.nearAwarded=true;
     if(arcade)arcade.nitro=Math.min(arcade.capacity,arcade.nitro+16);
     car.raceBoostT=Math.max(car.raceBoostT||0,0.95);
     EngineAudio.cue('coin',settings.effectsVolume*.55);
     Fever.hit('NEAR-MISS TURBO +NITRO',40,'cyan');
    }
   }
  }

  function onRampLand(distMeters){
   if(!cur||walker)return;
   let baseTop=(Physics.MAX||44.44)*(s.speedFactor||1);
   s.raceBoostT=Math.max(s.raceBoostT||0,2.2);
   s.v=Math.max(s.v+12,baseTop*1.38);
   if(arcade)arcade.nitro=Math.min(arcade.capacity,arcade.nitro+40);
   EngineAudio.cue('boost',settings.effectsVolume);
   Fever.callout('🔥 STUNT BOOST! ('+Math.round(distMeters)+'M)','good','+40 NITRO · MAX OVERDRIVE');
  }

  function initMeshes(){
   if(meshes)return;
   const Cc=G.C;
   let bar=new G.Mesh();
   bar.box(0,0.55,0,5.6,1.1,1.15,Cc('e85a1c'),.45);
   for(let x of [-1.8,0,1.8])bar.box(x,0.62,0,0.90,0.85,1.22,Cc('f5f7fa'),.55);
   for(let x of [-2.4,2.4])bar.box(x,1.28,0,0.34,0.36,0.34,Cc('ffaa00'),1.9);
   let pad=new G.Mesh();
   pad.flat(0,0.06,0,4.8,9.2,Cc('0a2638'),.8);
   for(let s2 of [-2.3,2.3])pad.box(s2,0.09,0,0.22,0.08,9.2,Cc('00e5ff'),1.85);
   for(let z0 of [2.6,0,-2.6]){
    pad.quad([-1.8,0.11,z0+1.1],[0,0.11,z0-1.0],[0,0.11,z0-0.1],[-1.8,0.11,z0+2.0],Cc('00f0ff'),1.95);
    pad.quad([0,0.11,z0-1.0],[1.8,0.11,z0+1.1],[1.8,0.11,z0+2.0],[0,0.11,z0-0.1],Cc('ffd54a'),1.95);
   }
   let pyl=new G.Mesh();
   pyl.tube([0,0,0],[0,2.6,0],.16,.12,Cc('1c2938'),6,.35);
   pyl.tube([0,1.6,0],[0,2.5,0],.19,.18,Cc('ff4df0'),6,1.8);
   const mkArch=(colP,colBar,checkered)=>{
    let g=new G.Mesh(),hw=13.0;
    for(let sd of [-1,1]){
     g.box(sd*hw,4.6,0,1.0,9.2,1.0,Cc('1b2636'),.4);
     g.box(sd*(hw-.55),4.6,0,.22,8.6,.6,Cc(colP),1.85);
     g.tube([sd*hw,9.2,0],[sd*hw,26,0],.18,.08,Cc(colBar),6,1.6);
    }
    g.box(0,9.0,0,hw*2+1.0,1.35,1.2,Cc('141e2c'),.45);
    if(checkered){
     for(let i=-6;i<=6;i++)g.box(i*2.0,9.0,0,1.95,1.22,1.32,Cc((i&1)?'11161f':'ffffff'),1.55);
     g.box(0,9.85,0,hw*2,0.34,1.35,Cc('ffc107'),1.9);
    }else{
     g.box(0,9.0,0,hw*2-1,0.55,1.32,Cc(colBar),1.85);
    }
    return r.upload(g);
   };
   meshes={
    bar:r.upload(bar),pad:r.upload(pad),pyl:r.upload(pyl),
    archStart:mkArch('39ff65','39ff65',false),
    archCp:mkArch('ff4df0','00e5ff',false),
    archFin:mkArch('ffc107','ffc107',true)
   };
  }

  function draw(cam,q,nextIdx){
   if(!cur)return;
   initMeshes();
   const spec=cur.spec,pts=spec.pts,n=pts.length;
   let p0=sampleAt(spec.segs,spec.totalLen,0,spec.axis,spec.axisVal);
   let pL=sampleAt(spec.segs,spec.totalLen,spec.totalLen,spec.axis,spec.axisVal);
   if(Math.hypot(p0.cx-cam.eye[0],p0.cz-cam.eye[2])<q.far)r.draw(meshes.archStart,G.model(p0.cx,Terrain.surface(p0.cx,p0.cz,0),p0.cz,p0.cyaw));
   if(Math.hypot(pL.cx-cam.eye[0],pL.cz-cam.eye[2])<q.far)r.draw(meshes.archFin,G.model(pL.cx,Terrain.surface(pL.cx,pL.cz,0),pL.cz,pL.cyaw));
   for(let k2=0;k2<2;k2++){
    let idx=nextIdx+k2;
    if(idx>0&&idx<n-1){
     let pc=sampleAt(spec.segs,spec.totalLen,spec.cumLen[idx],spec.axis,spec.axisVal);
     if(Math.hypot(pc.cx-cam.eye[0],pc.cz-cam.eye[2])<q.far)r.draw(meshes.archCp,G.model(pc.cx,Terrain.surface(pc.cx,pc.cz,0),pc.cz,pc.cyaw));
    }
   }
   for(let py of cur.pylons){
    if(Math.hypot(py.x-cam.eye[0],py.z-cam.eye[2])<Math.min(q.far,420))r.draw(meshes.pyl,G.model(py.x,Terrain.surface(py.x,py.z,0),py.z,py.yaw));
   }
   for(let b of cur.barricades){
    if(b.hit||Math.hypot(b.x-cam.eye[0],b.z-cam.eye[2])>Math.min(q.far,480))continue;
    r.draw(meshes.bar,G.model(b.x,Terrain.surface(b.x,b.z,0),b.z,b.yaw));
   }
   for(let p of cur.boostPads){
    if(Math.hypot(p.x-cam.eye[0],p.z-cam.eye[2])>Math.min(q.far,480))continue;
    r.draw(meshes.pad,G.model(p.x,Terrain.surface(p.x,p.z,0),p.z,p.yaw));
   }
   if(trafficMeshes){
    for(let dc of cur.dodgeCars){
     let d=Math.hypot(dc.x-cam.eye[0],dc.z-cam.eye[2]);
     if(d>Math.min(q.far,360))continue;
     let ti=dc.type%trafficMeshes.length,ci=dc.color%6,lod=d>80?1:0;
     let slot=trafficMeshes[ti][ci];
     slot[lod]??=r.upload(TrafficVisual.vehicle(ti,ci,!!lod));
     let tm=G.model(dc.x,dc.y||0,dc.z,dc.yaw);
     if(d<55){r.gl.enable(r.gl.BLEND);r.gl.depthMask(false);r.draw(trafficShadow,G.mul(tm,G.model(0,.13,0)));r.gl.depthMask(true);r.gl.disable(r.gl.BLEND);}
     r.draw(slot[lod],tm);
     if(d<36){let dv=TrafficVisual.dimensions(ti);for(let side of [-1,1])for(let wz of [-dv.length/2+.67,dv.length/2-.68]){let hm=G.mul(tm,G.model(side*(dv.width*.5+.115),dv.radius,wz));r.draw(hubMesh,G.mul(hm,G.rx(dc.wheelAngle||0)));}}
    }
   }
  }

  // Zero-allocation DOM progress bar dot updater
  function updateProgressBar(pDist,totLen,rivalDists){
   let pct=clamp(pDist/Math.max(1,totLen)*100,0,100);
   HUD.w('raceProgFill',pct);
   let dots=$('raceProgDots');
   if(!dots)return;
   let need=(rivalDists?rivalDists.length:0)+1;
   if(dotNodes.length!==need){
    dots.innerHTML='';dotNodes=[];
    for(let i=0;i<need;i++){
     let el=document.createElement('i');
     el.className=i===need-1?'raceDot me':'raceDot';
     dots.appendChild(el);dotNodes.push(el);
    }
   }
   for(let i=0;i<need-1;i++){
    let rp=clamp((rivalDists[i]||0)/Math.max(1,totLen)*100,0,100);
    dotNodes[i].style.left=rp.toFixed(1)+'%';
   }
   dotNodes[need-1].style.left=pct.toFixed(1)+'%';
  }

  function overlayInfo(nextIdx,racers){
   if(!cur)return null;
   let pts=cur.spec.pts;
   return {
    pts,barricades:cur.barricades,boostPads:cur.boostPads,stuntRamps:cur.stuntRamps,
    next:pts[Math.min(pts.length-1,Math.max(1,nextIdx))],
    isLast:nextIdx>=pts.length-1,
    finish:pts[pts.length-1],
    racers:racers||[]
   };
  }

  function clampToCorridor(spec,car,maxLat=11.2){
   if(!spec||!car)return;
   if(spec.axis==='x')car.x=clamp(car.x,spec.axisVal-maxLat,spec.axisVal+maxLat);
   else if(spec.axis==='z')car.z=clamp(car.z,spec.axisVal-maxLat,spec.axisVal+maxLat);
  }
  function checkRivalBoost(rv){
   if(!cur||!rv)return;
   for(let p of cur.boostPads){
    let dx=rv.x-p.x,dz=rv.z-p.z;
    if(dx*dx+dz*dz<30){rv.boostT=Math.max(rv.boostT||0,1.4);break;}
   }
  }
  function drawStartArch(cam,q,spec){
   if(!spec||!spec.segs||!spec.segs.length)return;
   initMeshes();
   let p0=sampleAt(spec.segs,spec.totalLen,0,spec.axis,spec.axisVal);
   if(Math.hypot(p0.cx-cam.eye[0],p0.cz-cam.eye[2])<q.far)r.draw(meshes.archStart,G.model(p0.cx,Terrain.surface(p0.cx,p0.cz,0),p0.cz,p0.cyaw));
  }
  function headingDot(spec,x,z,yaw){
   if(!spec||!spec.segs||!spec.segs.length)return null;
   let best=null,bd=1e18;
   for(const sg of spec.segs){
    const t=clamp(((x-sg.a.x)*sg.fx+(z-sg.a.z)*sg.fz)/Math.max(1,sg.len),0,1);
    const px=sg.a.x+sg.fx*sg.len*t,pz=sg.a.z+sg.fz*sg.len*t,d2=(x-px)*(x-px)+(z-pz)*(z-pz);
    if(d2<bd){bd=d2;best=sg;}
   }
   if(!best||bd>70*70)return null;
   return -Math.sin(yaw)*best.fx-Math.cos(yaw)*best.fz;
  }
  return {buildSpec,headingDot,sampleAt,along,lateralDist,inCorridor,passedGate,safeNudge,clampToCorridor,checkRivalBoost,drawStartArch,activate,clear,avoidLane,step,draw,onRampLand,updateProgressBar,overlayInfo,get active(){return cur;}};
 })();
 window.__uhOnRaceRampLand=d=>RaceProps.onRampLand(d);
 window.__uhInRaceCorridor=(x,z,pad)=>RaceProps.inCorridor(x,z,pad);
 window.__uhCheckTTCrossing=(car,cpIdx)=>{
  if(!RaceProps.active||RaceProps.active.spec.id!=='time_trial')return false;
  let sp=RaceProps.active.spec,pDist=RaceProps.along(sp,car.x,car.z,cpIdx);
  return RaceProps.passedGate(sp,car.x,car.z,cpIdx+1,pDist);
 };

 const StreetRace=(()=>{
  const CIRCUITS=[
   {id:'downtown_loop',name:'Downtown Grand Straight',laps:1,reward:1400,gems:4,axis:'x',axisVal:0,
    desc:'1.83 km flat urban super-straight north through Downtown & under the North Flyover. Dodge barriers & hit gold ramps for turbo air!',
    start:{x:0,z:650,yaw:0},
    pts:[{x:3.2,z:380},{x:-3.2,z:120},{x:3.0,z:-150},{x:-3.2,z:-420},{x:3.0,z:-690},{x:0,z:-920},{x:0,z:-1180}]},
   {id:'neon_sprint',name:'Starlight Neon Dragway',laps:1,reward:1800,gems:5,axis:'z',axisVal:920,
    desc:'2.76 km wide 8-lane Neon Strip dragway past Cinema Plaza & Harbour Stadium with gentle sweeping curves, boost strips, and rolling traffic.',
    start:{x:-920,z:920,yaw:-Math.PI/2},
    pts:[{x:-520,z:923.2},{x:-120,z:916.8},{x:280,z:923.2},{x:680,z:916.8},{x:1080,z:923.2},{x:1480,z:917},{x:1840,z:920}]},
   {id:'alpine_touge',name:'Alpine Tunnel Climb',laps:1,reward:2200,gems:6,axis:'x',axisVal:0,
    desc:'1.79 km uphill highway blast straight through the 32 m-wide Mountain Tunnel up to Eagle Peak Summit — zero sharp turns, pure boost timing.',
    start:{x:0,z:-690,yaw:0},
    pts:[{x:3.0,z:-960},{x:-3.0,z:-1230},{x:0,z:-1500},{x:0,z:-1660},{x:3.2,z:-1920},{x:-3.2,z:-2200},{x:0,z:-2480}]}
  ];
  const RIVALS=[
   {name:'APEX',classId:17,neonId:'magenta',mult:1.01},
   {name:'VEX', classId:16,neonId:'cyan',   mult:0.95},
   {name:'KAI', classId:15,neonId:'gold',   mult:0.89}
  ];
  let active=null,meshes=null;
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  function ord(n){return n===1?'1ST':n===2?'2ND':n===3?'3RD':n+'TH';}
  function specFor(circ){
   return RaceProps.buildSpec(circ.id,circ.name,[circ.start,...circ.pts],{reward:circ.reward||1400,gems:circ.gems||4,rivals:3,kind:'street',id:circ.id,desc:circ.desc,axis:circ.axis,axisVal:circ.axisVal});
  }
  function nearStart(me=player(),rad=18){
   if(!me||active)return null;
   for(let c of CIRCUITS)if(dist(me,c.start)<rad)return c;
   return null;
  }
  function start(circuitId='downtown_loop'){
   if(active)cancel();
   if(typeof Ops!=='undefined'&&Ops.active&&Ops.active.type==='race')Ops.reset();
   if(typeof cancelTimeTrial==='function')cancelTimeTrial();
   let circ=CIRCUITS.find(c=>c.id===circuitId)||CIRCUITS[0];
   lastRaceLaunch={kind:'street',key:circ.id};
   Phone.close();HealHub.close();Ops.close();
   if(walker){walker=null;root.dataset.activity='drive';}
   let cl0=Vehicles.classes[s.classId];
   if(cl0&&(cl0.air||cl0.tank)){let eq=Vehicles.byId(wallet.state.equippedVehicle);Vehicles.configure(s,(eq.air||eq.tank)?0:eq.index,wallet.state.upgrades);}
   let sy=Terrain.surface(circ.start.x,circ.start.z,0);
   let stYaw=Math.atan2(-(circ.pts[0].x-circ.start.x),-(circ.pts[0].z-circ.start.z));
   Object.assign(s,{x:circ.start.x,z:circ.start.z,y:sy,groundY:sy,yaw:stYaw,v:0,actual:0,slip:0,slideX:0,slideZ:0,steer:0,hp:s.maxHp||100,raceBoostT:0});
   if(arcade){arcade.y=sy;arcade.vy=arcade.pitch=0;arcade.flight=arcade.drift=null;arcade.nitro=arcade.capacity;}
   camera=null;camYaw=stYaw;Police.clear(police);
   let fx=-Math.sin(stYaw),fz=-Math.cos(stYaw),rx=Math.cos(stYaw),rz=-Math.sin(stYaw);
   let pTop=(Physics.MAX||44.44)*(s.speedFactor||1);
   let racers=RIVALS.map((rv,idx)=>{
    let row=idx===0?0:1,col=idx===0?1:(idx===1?-1:1);
    let gx=circ.start.x-fx*(row*8+3)+rx*(col*4.0),gz=circ.start.z-fz*(row*8+3)+rz*(col*4.0);
    let gy=Terrain.surface(gx,gz,0);
    return {...rv,baseSpd:Math.max(32,pTop*rv.mult),x:gx,z:gz,y:gy,yaw:stYaw,v:0,wheelAngle:0,cp:0,lap:1,finished:false,finishT:0,laneOff:col*3.8,curLane:col*3.8,boostT:0,bumpCool:0};
   });
   let spec=specFor(circ);
   RaceProps.activate(spec);
   let priorMis=mission?{suspended:mission.suspended,customWaypoint:mission.customWaypoint}:null;
   active={circ,spec,racers,cp:0,lap:1,countdown:3.0,lastCount:4,elapsed:0,pos:1,finished:false,bumpT:0,priorMis};
   if(mission){mission.suspended=true;mission.customWaypoint=null;}
   Fever.callout('🏁 '+circ.name.toUpperCase(),'cyan','STRAIGHT SPRINT · GET READY!');
   return true;
  }
  function cancel(){
   let prev=active;
   active=null;
   if(prev&&prev.priorMis&&mission){
    mission.suspended=prev.priorMis.suspended;mission.customWaypoint=prev.priorMis.customWaypoint;
   }
   if(!(typeof Ops!=='undefined'&&Ops.active&&Ops.active.type==='race'))RaceProps.clear();
   HUD.hide('raceHud',true);HUD.hide('raceCount',true);
  }
  function progressScore(a,x,z,cp){
   return RaceProps.along(a.spec,x,z,Math.max(0,cp));
  }
  function step(dt){
   if(!active||mode!=='PLAYING')return null;
   let a=active,circ=a.circ;
   if(a.countdown>0){
    a.countdown=Math.max(0,a.countdown-dt);
    let num=Math.ceil(a.countdown);
    HUD.hide('raceCount',false);
    HUD.txt('raceCount',num>0?String(num):'GO!');
    if(num<a.lastCount){a.lastCount=num;EngineAudio.cue(num>0?'coin':'boost',settings.effectsVolume);}
    s.v=0;s.actual=0;
    if(a.countdown<=0){
     setTimeout(()=>{if(!isRaceCountdown())HUD.hide('raceCount',true);},700);
     if(typeof window!=='undefined'&&window.__uhRawGas){
      s.raceBoostT=1.25;s.v=Math.max(s.v,22);
      Fever.callout('🚀 PERFECT LAUNCH!','cyan',circ.name);
      EngineAudio.cue('boost',settings.effectsVolume);
     }else Fever.callout('GO! GO! GO!','good',circ.name);
    }
    updateHud(0);return null;
   }
   a.elapsed+=dt;
   if(a.elapsed>420){abortAllRaces();Fever.callout('SPRINT TIMED OUT','hot');return null;}
   let pProg=progressScore(a,s.x,s.z,a.cp);
   let tgt=circ.pts[a.cp];
   let crossed=RaceProps.passedGate(a.spec,s.x,s.z,a.cp+1,pProg);
   if(!walker&&crossed){
    a.cp++;EngineAudio.chime(Math.min(7,a.cp),settings.effectsVolume);
    if(a.cp>=circ.pts.length){
     a.finished=true;
     let place=1+a.racers.filter(r=>r.finished).length;
     let basePay=circ.reward||1400;
     let pay=[basePay,Math.round(basePay*.62),Math.round(basePay*.35),Math.round(basePay*.15)][Math.min(3,place-1)];
     let tBonus=place===1?300:0,totPay=pay+tBonus;
     let gems=[circ.gems||4,2,1,0][Math.min(3,place-1)];
     let xp=Math.round(220+pay*.35);
     wallet.awardMode(totPay,gems,xp,'race:'+circ.id,Math.max(1,Math.round(5000-a.elapsed*10)));
     let btR=BestTimes.record('street:'+circ.id,a.elapsed);
      let rew={title:'SPRINT RACE · '+ord(place)+' PLACE',destination:circ.name+' ('+a.elapsed.toFixed(1)+'s)',pb:BestTimes.info(btR,a.elapsed),fare:pay,nearMiss:arcade?.sessionNearMiss||0,timeBonus:tBonus,driftBonus:arcade?.sessionDrift||0,stuntBonus:arcade?.sessionStunt||0,total:totPay,diamonds:gems,xp,achievements:[]};
     cancel();
     showRewardModal(rew);
     return {place,pay};
    }
   }
   let slipstream=false;
   for(let ri=0;ri<a.racers.length;ri++){
    let rv=a.racers[ri];
    if(rv.finished){rv.v*=Math.exp(-dt*2.5);continue;}
    for(let rj=ri+1;rj<a.racers.length;rj++){
     let o=a.racers[rj];if(o.finished)continue;
     let ddx=o.x-rv.x,ddz=o.z-rv.z,dd=Math.hypot(ddx,ddz);
     if(dd<3.5&&dd>0.01){let p=(3.5-dd)*0.35;rv.x-=ddx/dd*p;rv.z-=ddz/dd*p;o.x+=ddx/dd*p;o.z+=ddz/dd*p;}
    }
    if(!walker){
     let dxp=rv.x-s.x,dzp=rv.z-s.z,bd=Math.hypot(dxp,dzp);
     let fwd=-Math.sin(s.yaw)*dxp-Math.cos(s.yaw)*dzp,lat=Math.abs(Math.cos(s.yaw)*dxp-Math.sin(s.yaw)*dzp);
     if(fwd>4&&fwd<24&&lat<2.7&&s.v>25&&rv.v>18)slipstream=true;
     if(bd<3.8&&bd>0.01){
      let push=(3.8-bd)*0.52,nx=dxp/bd,nz=dzp/bd;
      RaceProps.safeNudge(rv,nx*push,nz*push);
      RaceProps.safeNudge(s,-nx*push*0.45,-nz*push*0.45);
      rv.v*=0.95;s.v*=0.96;
      if(a.elapsed-a.bumpT>0.75){a.bumpT=a.elapsed;EngineAudio.cue('impact',settings.effectsVolume*.35);if(!Controls.reduced){shakeTime=.1;shakePower=.3;}}
     }
    }
    if(rv.boostT>0)rv.boostT=Math.max(0,rv.boostT-dt);
    RaceProps.checkRivalBoost(rv);
    let rProg=progressScore(a,rv.x,rv.z,rv.cp);
    let la=RaceProps.sampleAt(a.spec.segs,a.spec.totalLen,Math.min(a.spec.totalLen,rProg+55),a.spec.axis,a.spec.axisVal);
    let tgtLane=RaceProps.avoidLane(rv.x,rv.z,rv.laneOff||0,la.cyaw);
    rv.curLane=(rv.curLane??rv.laneOff??0)+(tgtLane-(rv.curLane??rv.laneOff??0))*(1-Math.exp(-dt*5.5));
    let tx=la.cx+la.crx*rv.curLane,tz=la.cz+la.crz*rv.curLane;
    let dx=tx-rv.x,dz=tz-rv.z;
    let desired=Math.atan2(-dx,-dz),err=Math.atan2(Math.sin(desired-rv.yaw),Math.cos(desired-rv.yaw));
    rv.yaw+=Physics.clamp(err,-3.4*dt,3.4*dt);
    let rubber=Physics.clamp((pProg-rProg)/320,-0.14,0.16);
    let cornerSlow=1-Math.min(.32,Math.abs(err)*.42);
    let tv=rv.baseSpd*(1+rubber)*(rv.boostT>0?1.18:1)*cornerSlow;
    rv.v+=(tv-rv.v)*(1-Math.exp(-dt*2.8));
    rv.x+=-Math.sin(rv.yaw)*rv.v*dt;rv.z+=-Math.cos(rv.yaw)*rv.v*dt;
    RaceProps.clampToCorridor(a.spec,rv,11.2);
    rv.y=Terrain.surface(rv.x,rv.z,rv.y||0);
    rv.wheelAngle=(rv.wheelAngle+rv.v*dt/.36)%(Math.PI*2);
    let rt=circ.pts[rv.cp],rCross=rProg>=a.spec.cumLen[Math.min(a.spec.cumLen.length-1,rv.cp+1)]-8;
    if(Math.hypot(rt.x-rv.x,rt.z-rv.z)<22||rCross){
     rv.cp++;
     if(rv.cp>=circ.pts.length){rv.finished=true;rv.finishT=a.elapsed;}
    }
   }
   if(slipstream&&!walker&&arcade){
    arcade.nitro=Math.min(arcade.capacity,arcade.nitro+14*dt);
    s.raceBoostT=Math.max(s.raceBoostT||0,0.22);
   }
   HUD.txt('raceBonusTag',(s.raceBoostT||0)>0.35?'⚡ TURBO':slipstream?'💨 SLIPSTREAM':'');
   let ahead=a.racers.filter(rv=>rv.finished||progressScore(a,rv.x,rv.z,rv.cp)>pProg).length;
   a.pos=1+ahead;
   updateHud(pProg);
   return null;
  }
  function updateHud(pProg=0){
   HUD.hide('raceHud',!active);
   if(!active)return;
   let a=active,mm=Math.floor(a.elapsed/60),ss=(a.elapsed%60).toFixed(1).padStart(4,'0');
   let tot=Math.max(1,a.spec.totalLen);
   HUD.txt('racePos',ord(a.pos));
   HUD.txt('raceName',a.circ.name.toUpperCase());
   HUD.txt('raceLap',`SPRINT · CP ${a.cp}/${a.circ.pts.length} · ${Math.round(Math.min(100,pProg/tot*100))}%`);
   HUD.txt('raceClock',`${String(mm).padStart(2,'0')}:${ss}`);
   RaceProps.updateProgressBar(pProg,tot,a.racers.map(rv=>progressScore(a,rv.x,rv.z,rv.cp)));
  }
  function initMeshes(){
   if(meshes)return;const Cc=G.C;
   let gate=new G.Mesh();
   for(let i=0;i<36;i++){let a=i*Math.PI/18,b=(i+1)*Math.PI/18,p=(rr,t)=>[Math.cos(t)*rr,.1,Math.sin(t)*rr];gate.quad(p(6.8,a),p(6.8,b),p(7.5,b),p(7.5,a),Cc('d94dff'),1.65);}
   gate.tube([0,.1,0],[0,32,0],.20,.10,Cc('e07aff'),8,1.6);
   let beacon=new G.Mesh();beacon.box(0,2.2,0,.38,.38,.38,Cc('ff3df0'),1.85);
   meshes={gate:r.upload(gate),beacon:r.upload(beacon)};
  }
  function draw(cam,q){
   initMeshes();
   if(!active){
    for(let c of CIRCUITS){
     if(Math.hypot(c.start.x-cam.eye[0],c.start.z-cam.eye[2])>q.far)continue;
     r.draw(meshes.gate,G.model(c.start.x,Terrain.surface(c.start.x,c.start.z,0),c.start.z,0));
    }
    if(Ops.active&&Ops.active.type==='race')RaceProps.draw(cam,q,Ops.active.pi);
    else if(mission&&mission.gameMode==='time_trial'&&!mission.finished&&RaceProps.active)RaceProps.draw(cam,q,(mission.cpIndex||0)+1);
    return;
   }
   RaceProps.draw(cam,q,active.cp+1);
   for(let rv of active.racers){
    if(Math.hypot(rv.x-cam.eye[0],rv.z-cam.eye[2])>q.far)continue;
    drawVehicle(rv,settings.quality,rv.wheelAngle,false);
    r.draw(meshes.beacon,G.model(rv.x,(rv.y||0)+Math.sin(worldTime*4)*.12,rv.z,worldTime*2));
   }
  }
  function markers(){return CIRCUITS.map(c=>({x:c.start.x,z:c.start.z,col:'#d94dff',letter:'R',pulse:true}));}
  return {CIRCUITS,specFor,start,cancel,step,nearStart,draw,markers,get active(){return active;}};
 })();
 window.__uhRaces=()=>StreetRace.CIRCUITS;

 const RaceBrief=(()=>{
  let curItem=null,backMode='PLAYING',raf=0,lastDraw=0;
  function catalog(){
   const list=[];
   for(let c of StreetRace.CIRCUITS){
    list.push({kind:'street',key:c.id,label:c.name,sub:'4-Car Sprint',spec:StreetRace.specFor(c)});
   }
   for(let i=0;i<Ops.COURSES.length;i++){
    let oc=Ops.COURSES[i];
    let sp=RaceProps.buildSpec('ops-'+i,oc.n,oc.pts.map(p=>({x:p[0],z:p[1]})),{reward:oc.reward,gems:2+i*2,rivals:4,kind:'ops',idx:i,desc:oc.desc,axis:oc.axis,axisVal:oc.axisVal});
    list.push({kind:'ops',key:i,label:oc.n.split(' · ')[1]||oc.n,sub:'5-Car Pro Sprint',spec:sp});
   }
   let ttPts=[{x:0,z:50},...(Missions.TIME_TRIAL_CP||[]).map(p=>({x:p.x,z:p.z}))];
   let ttSpec=RaceProps.buildSpec('time_trial','Alpine Highway Time Trial',ttPts,{reward:1200,gems:5,rivals:0,kind:'timetrial',axis:'x',axisVal:0,desc:'2.35 km straight solo blitz from Downtown through the Mountain Tunnel to Eagle Peak Summit. Dodge barricades & hit ramps to crush the clock!'});
   list.push({kind:'timetrial',key:'time_trial',label:'Alpine Time Trial',sub:'Solo Clock Sprint',spec:ttSpec});
   return list;
  }
  function render(){
   if(!curItem)return;
   const sp=curItem.spec;
   $('rbEyebrow').textContent=curItem.kind==='timetrial'?'TIME TRIAL ROUTE BRIEFING · STRAIGHT CORRIDOR':curItem.kind==='ops'?'PRO 5-CAR SPRINT BRIEFING · ZERO 90° TURNS':'UNDERGROUND SPRINT BRIEFING · ZERO 90° TURNS';
   $('rbTitle').textContent=sp.name.toUpperCase();
   $('rbBadge').textContent=(sp.totalLen/1000).toFixed(2)+' KM · MAX CURVE '+sp.maxTurn.toFixed(1)+'°';
   $('rbDesc').textContent=sp.desc||'Full-throttle straight highway corridor with dodgeable barricades, corridor traffic, boost pads, and stunt ramps.';
   $('rbDist').textContent=(sp.totalLen/1000).toFixed(2)+' km ('+(sp.pts.length-1)+' Gates)';
   $('rbCurve').textContent=sp.maxTurn.toFixed(1)+'° (ZERO 90° TURNS)';
   $('rbHazards').textContent=sp.barricades.length+' Barricades · '+sp.dodgeCars.length+' Traffic';
   $('rbBoosts').textContent=sp.boostPads.length+' Boost Pads · '+sp.stuntRamps.length+' Stunt Ramps';
   $('rbRivals').textContent=sp.rivals?sp.rivals+' Class-Matched Rivals':'Solo Against Clock';
   $('rbPrize').textContent='$'+sp.reward.toLocaleString('en-US')+' · ◆ '+sp.gems;{let b=BestTimes.get((curItem.kind==='street'?'street:':'ops:')+curItem.key),e=$('rbBest');if(e){e.textContent=b?b.toFixed(1)+' s':'NO TIME SET YET';$('rbBestTile').classList.toggle('has',!!b);}}
   const tabs=$('rbTabs'),compact=$('rbCompact'),items=catalog();tabs.innerHTML='';compact.replaceChildren();
   for(let [index,it] of items.entries()){
    const o=document.createElement('option');o.value=String(index);o.textContent=it.label+' · '+(it.spec.totalLen/1000).toFixed(1)+' km';o.selected=it.kind===curItem.kind&&it.key===curItem.key;compact.appendChild(o);
    let b=document.createElement('button');
    b.className='rbTab'+(it.kind===curItem.kind&&it.key===curItem.key?' active':'');
    b.innerHTML=`${it.label}<small>${it.sub} · ${(it.spec.totalLen/1000).toFixed(1)} km</small>`;
    b.onclick=()=>{curItem=it;render();};
    tabs.appendChild(b);
   }
   compact.onchange=()=>{let item=items[Number(compact.value)];if(item){curItem=item;render();compact.focus();}};
   MissionUI.drawRacePreview($('rbMapCanvas'),sp);
   MissionUI.drawRaceLaneStrip($('rbLaneCanvas'),sp);
  }
  function tick(now=0){
   if(mode!=='RACE_BRIEF'||!curItem){raf=0;return;}
   if(!lastDraw||now-lastDraw>=55){lastDraw=now;MissionUI.drawRacePreview($('rbMapCanvas'),curItem.spec);}
   raf=requestAnimationFrame(tick);
  }
  function open(kind='street',key='downtown_loop',retMode=null){
   if(mode!=='REWARD'&&mission?.phase==="dropoff"||police.stars>0||Courier.active||isAnyRaceActive()||Ops.active||['crazy_rush','stunt_challenge','drift_challenge','survival'].includes(mission?.gameMode)){Fever.callout('FINISH CURRENT EVENT FIRST','hot');return false;}
   const list=catalog();
   curItem=list.find(x=>x.kind===kind&&x.key===key)||list[0];
   backMode=retMode||mode||'PLAYING';
   modeTo('RACE_BRIEF');
   render();lastDraw=performance.now();
   if(raf)cancelAnimationFrame(raf);
   raf=requestAnimationFrame(tick);
  }
  function close(){
   if(raf){cancelAnimationFrame(raf);raf=0;}
   if(backMode==='MODES'&&mission&&(mission.gameMode==='street_race'||mission.gameMode==='time_trial')){
    mission.gameMode='free';mission.suspended=true;
   }
   modeTo(backMode||'PLAYING');
  }
  function launch(){
   if(mode!=='RACE_BRIEF')return;
   if(!curItem)return;
   if(raf){cancelAnimationFrame(raf);raf=0;}
   let it=curItem;
   if(mission?.gameMode==='time_trial'&&it.kind!=='timetrial')mission=Missions.create(Math.random,'free');
   modeTo('PLAYING');
   if(mission&&mission.notices)mission.notices.length=0;
   if(it.kind==='street')StreetRace.start(it.key);
   else if(it.kind==='ops')Ops.startRace(it.key,true);
   else if(it.kind==='timetrial'){
    if(StreetRace.active)StreetRace.cancel();
    if(Ops.active&&Ops.active.type==='race')Ops.reset();
    lastRaceLaunch={kind:'timetrial',key:'time_trial'};
    Phone.close();HealHub.close();Ops.close();
    if(!mission||mission.gameMode!=='time_trial'){mission=Missions.create(Math.random,'time_trial');}
    mission.cpIndex=0;mission.modeTimer=420;mission.modeScore=0;mission.finished=false;mission.suspended=false;
    mission.ttCountdown=3.0;mission.ttLastCd=4;mission.ttElapsed=0;
    let a=it.spec.pts[0],b=it.spec.pts[1],sy=Terrain.surface(a.x,a.z,0),stYaw=Math.atan2(-(b.x-a.x),-(b.z-a.z));
    if(walker){walker=null;root.dataset.activity='drive';}
    let cl0=Vehicles.classes[s.classId];
    if(cl0&&(cl0.air||cl0.tank)){let eq=Vehicles.byId(wallet.state.equippedVehicle);Vehicles.configure(s,(eq.air||eq.tank)?0:eq.index,wallet.state.upgrades);}
    Object.assign(s,{x:a.x,z:a.z,y:sy,groundY:sy,yaw:stYaw,v:0,actual:0,slip:0,slideX:0,slideZ:0,steer:0,raceBoostT:0});
    if(arcade){arcade.y=sy;arcade.vy=arcade.pitch=0;arcade.flight=arcade.drift=null;arcade.nitro=arcade.capacity;}
    camera=null;camYaw=stYaw;Police.clear(police);
    RaceProps.activate(it.spec);
    Missions.offer(mission,s);
    Fever.callout('⏱ ALPINE TIME TRIAL','cyan','2.35 KM STRAIGHT · GET READY!');
   }
  }
  function stepTimeTrial(dt){
   if(!mission||mission.gameMode!=='time_trial'||mission.finished||!RaceProps.active||isAnyRaceActive(true))return;
   let sp=RaceProps.active.spec;
   if((mission.ttCountdown||0)>0){
    mission.ttCountdown=Math.max(0,mission.ttCountdown-dt);
    let num=Math.ceil(mission.ttCountdown);
    HUD.hide('raceCount',false);HUD.txt('raceCount',num>0?String(num):'GO!');
    if(num<(mission.ttLastCd||4)){mission.ttLastCd=num;EngineAudio.cue(num>0?'coin':'boost',settings.effectsVolume);}
    s.v=0;s.actual=0;
    if(mission.ttCountdown<=0){
     setTimeout(()=>{if(!isRaceCountdown())HUD.hide('raceCount',true);},700);
     if(typeof window!=='undefined'&&window.__uhRawGas&&!walker){
      s.raceBoostT=1.25;s.v=Math.max(s.v,22);
      Fever.callout('🚀 PERFECT LAUNCH!','cyan','EAGLE PEAK SUMMIT');
      EngineAudio.cue('boost',settings.effectsVolume);
     }else Fever.callout('GO! GO! GO!','good','ALPINE TIME TRIAL');
    }
   }else{
    mission.ttElapsed=(mission.ttElapsed||0)+dt;
   }
   let pDist=RaceProps.along(sp,s.x,s.z,mission.cpIndex||0);
   let rem=Math.max(0,mission.modeTimer||0),mm=Math.floor(rem/60),ss=(rem%60).toFixed(1).padStart(4,'0');
   HUD.hide('raceHud',false);
   HUD.txt('racePos','⏱');
   HUD.txt('raceName','ALPINE TIME TRIAL');
   HUD.txt('raceLap',`SPRINT · CP ${mission.cpIndex||0}/${Missions.TIME_TRIAL_CP.length} · ${Math.round(Math.min(100,pDist/Math.max(1,sp.totalLen)*100))}%`);
   HUD.txt('raceClock',`${String(mm).padStart(2,'0')}:${ss}`);
   HUD.txt('raceBonusTag',(s.raceBoostT||0)>0.35?'⚡ TURBO':'');
   RaceProps.updateProgressBar(pDist,sp.totalLen,[]);
  }
  return {open,close,launch,catalog,stepTimeTrial};
 })();

 const Phone=(()=>{
  const gid=id=>document.getElementById(id);
  const DELIVERY_FEE=150,BRIBE_FEE=350,PARAMEDIC_FEE=150;
  let isOpen=false,tab='mech',deliveryCd=0;
  const DAILY=[
   {id:'d_nm',   name:'Close Shave',      desc:'Score 3 high-speed near misses',       goal:3,   val:0, claimed:false, coins:250, gems:3},
   {id:'d_spd',  name:'Velocity Demon',   desc:'Hit 180 km/h on any road',             goal:180, val:0, claimed:false, coins:250, gems:3},
   {id:'d_drift',name:'Sideways Style',   desc:'Score 400 total drift points',         goal:400, val:0, claimed:false, coins:300, gems:3}
  ];
  const utcDay=()=>Math.floor(Date.now()/86400000);
  function persistJobs(){
   wallet.state.daily={day:utcDay(),jobs:DAILY.map(d=>({val:d.val,claimed:d.claimed}))};wallet.markDirty();
  }
  function syncDaily(){
   let old=wallet.state.daily;
   DAILY.forEach((d,i)=>{let v=old?.day===utcDay()?old.jobs[i]:null;
    d.val=Number.isFinite(v?.val)?Math.min(d.goal,Math.max(0,v.val)):0;d.claimed=v?.claimed===true;});
   persistJobs();
  }
  syncDaily();
  function rollover(){if(wallet.state.daily?.day!==utcDay()){syncDaily();if(isOpen)render();}}
  function track(id,delta,isMax=false){
   rollover();
   let d=DAILY.find(x=>x.id===id);if(!d||d.claimed)return;
   let wasDone=d.val>=d.goal;
   let next=Math.min(d.goal,isMax?Math.max(d.val,delta):d.val+delta);
   if(!Number.isFinite(next)||next<=d.val)return;
   d.val=next;persistJobs();
   if(!wasDone&&d.val>=d.goal){Fever.callout('DAILY COMPLETE!','good',d.name.toUpperCase()+' · OPEN PHONE (TAB)');EngineAudio.cue('level',settings.effectsVolume*.8);}
  }
  function claim(id){
   rollover();
   let d=DAILY.find(x=>x.id===id);
   if(!d||d.claimed||d.val<d.goal)return false;
   d.claimed=true;persistJobs();wallet.awardMode(d.coins,d.gems,120,'daily:'+d.id,1);
   EngineAudio.cue('completed',settings.effectsVolume);
   Fever.callout('CLAIMED +$'+d.coins,'good','+'+d.gems+' DIAMONDS');
   render('REWARD CLAIMED!');return true;
  }
  function deliverVehicle(vid){
   if(isAnyRaceActive()||mission?.gameMode==='survival'||Courier.active)return {ok:false,reason:'LOCKED DURING RACE'};
   if(!wallet.state.ownedVehicles.includes(vid))return {ok:false,reason:'NOT OWNED'};
   if(deliveryCd>0)return {ok:false,reason:'COOLDOWN '+Math.ceil(deliveryCd)+'s'};
   if(wallet.state.coins<DELIVERY_FEE)return {ok:false,reason:'NEED $'+DELIVERY_FEE};
   let v=Vehicles.byId(vid);
   let me=player(),near=Navigation.nearest(me)||{x:me.x+6,z:me.z+6};
   let dx=near.x-me.x,dz=near.z-me.z,dl=Math.hypot(dx,dz);
   let sx=dl<4?me.x+6:near.x,sz=dl<4?me.z+6:near.z;
   let sy=Terrain.surface(sx,sz,0);
   wallet.state.coins-=DELIVERY_FEE;wallet.equipVehicle(vid);wallet.save();
   if(walker){
    let p=Vehicles.configure({...Physics.spawn(),x:sx,z:sz,y:sy,groundY:sy,yaw:me.yaw||0,id:'mech-'+Date.now()},v.index,wallet.state.upgrades);
    vehicles.push(p);if(traffic)traffic.parked=vehicles.slice();
   }else{
    Vehicles.configure(s,v.index,wallet.state.upgrades);
    if(arcade){arcade.capacity=s.nitro;arcade.nitro=arcade.capacity;}
    if(v.air)Air.init(s);else{s.fly=false;s.sp=0;s.thr=0;s.pitchA=0;s.rollA=0;s.vs=0;}
   }
   deliveryCd=15;
   EngineAudio.cue('completed',settings.effectsVolume);
   Fever.callout('MECHANIC DELIVERED','cyan',v.name+' · -$'+DELIVERY_FEE);
   if(isOpen)render('DELIVERED: '+v.name);
   return {ok:true,vehicle:v.name};
  }
  function bribePolice(){
   if(mission?.gameMode==="survival")return {ok:false,reason:"LOCKED IN SURVIVAL"};if(police.stars<=0)return {ok:false,reason:'NO WANTED LEVEL'};
   if(wallet.state.coins<BRIBE_FEE)return {ok:false,reason:'NEED $'+BRIBE_FEE};
   wallet.state.coins-=BRIBE_FEE;wallet.save();Police.clear(police);police.grace=6;
   EngineAudio.cue('completed',settings.effectsVolume);
   Fever.callout('DISPATCH BRIBED','cyan','WANTED LEVEL CLEARED · -$'+BRIBE_FEE);
   if(isOpen)render('ALL STARS CLEARED!');return {ok:true};
  }
  function paramedicDrop(){
   if(Combat.P.hp>=Combat.P.max&&Combat.P.med>=9)return {ok:false,reason:'ALREADY FULL'};
   if(wallet.state.coins<PARAMEDIC_FEE)return {ok:false,reason:'NEED $'+PARAMEDIC_FEE};
   wallet.state.coins-=PARAMEDIC_FEE;wallet.save();
   Combat.P.hp=Combat.P.max;Combat.P.med=Math.min(9,Combat.P.med+1);Combat.mark();
   EngineAudio.cue('completed',settings.effectsVolume);
   Fever.callout('PARAMEDIC DROP','good','FULL HP + 1 MEDKIT · -$'+PARAMEDIC_FEE);
   if(isOpen)render('HEALTH RESTORED + 1 MEDKIT!');return {ok:true};
  }
  function open(){
   if(mode!=='PLAYING'||Ops.isOpen||HealHub.isOpen)return;
   isOpen=true;Combat.setFire(false);Combat.setDriveBy(false);
   focusKey=false;held.clear();k={};jumpQueued=false;FocusFX.setHeld(false);hornHeld=false;EngineAudio.horn(false);
   let p=gid('phonePanel');if(p)p.hidden=false;render();
  }
  function close(){isOpen=false;let p=gid('phonePanel');if(p)p.hidden=true;}
  function toggle(){if(isOpen)close();else open();}
  function setTab(t){tab=t;render();}
  function render(msg=''){
   if(!isOpen)return;
   gid('phoneCash').textContent='$'+wallet.state.coins.toLocaleString('en-US');
   gid('phoneMsg').textContent=msg;
   for(let t of ['mech','daily','emp','ops']){let b=gid('phTab_'+t);if(b)b.classList.toggle('on',tab===t);}
   let body=gid('phoneBody');body.innerHTML='';
   if(tab==='mech'){
    for(let vid of wallet.state.ownedVehicles){
     let v=Vehicles.byId(vid),b=document.createElement('button');b.className='phRow';
     b.innerHTML=`<div><strong>${v.name}</strong><small>CLASS ${v.vClass} · ${v.cat.toUpperCase()}</small></div><b>${deliveryCd>0?(Math.ceil(deliveryCd)+'s'):('$'+DELIVERY_FEE)}</b>`;
     b.onclick=()=>{let r0=deliverVehicle(vid);if(!r0.ok)gid('phoneMsg').textContent=r0.reason;};
     body.appendChild(b);
    }
   }else if(tab==='daily'){
    for(let d of DAILY){
     let pct=Math.min(100,d.val/d.goal*100),done=d.val>=d.goal;
     let b=document.createElement('button');b.className='phRow';b.disabled=d.claimed||!done;
     b.innerHTML=`<div style="flex:1"><strong>${d.name}</strong><small>${d.desc} (${Math.min(d.goal,Math.round(d.val))}/${d.goal})</small><div class="phProg"><i style="width:${pct.toFixed(0)}%"></i></div></div><b>${d.claimed?'DONE ✓':done?('CLAIM $'+d.coins):('$'+d.coins+' +'+d.gems+'◆')}</b>`;
     b.onclick=()=>claim(d.id);
     body.appendChild(b);
    }
   }else if(tab==='emp'){
    let vBox=document.createElement('div');vBox.className='empVault';
    let vAmt=Math.floor(wallet.state.vault||0),rate=Empire.incomePerMin();
    vBox.innerHTML=`<div><strong>VAULT: $${vAmt.toLocaleString('en-US')}</strong><small>INCOME: $${rate.toLocaleString('en-US')}/MIN (${Empire.ownedList().length}/${City.properties.length} OWNED)</small></div>`;
    let cBtn=document.createElement('button');cBtn.className='primary smallBtn';cBtn.textContent='COLLECT';cBtn.disabled=vAmt<=0;
    cBtn.onclick=()=>{let r0=Empire.collect();render(r0.ok?'COLLECTED $'+r0.amt.toLocaleString('en-US'):r0.reason);};
    vBox.appendChild(cBtn);body.appendChild(vBox);
    for(let pr of City.properties){
     let owned=Empire.isOwned(pr.id),b=document.createElement('button');b.className='phRow';b.disabled=owned;
     b.innerHTML=`<div><strong>🏢 ${pr.name}</strong><small>+$${pr.rate}/MIN · ${City.district(pr.x,pr.z).toUpperCase()}</small></div><b>${owned?'OWNED ✓':'$'+pr.price.toLocaleString('en-US')}</b>`;
     b.onclick=()=>{let r0=Empire.buy(pr.id);render(r0.ok?'PURCHASED '+pr.name.toUpperCase():r0.reason);};
     body.appendChild(b);
    }
   }else{
    let b1=document.createElement('button');b1.className='phRow';
    b1.innerHTML=`<div><strong>🚓 BRIBE DISPATCH</strong><small>Instantly clear all Wanted Stars</small></div><b>$${BRIBE_FEE}</b>`;
    b1.onclick=()=>{let r0=bribePolice();if(!r0.ok)gid('phoneMsg').textContent=r0.reason;};
    body.appendChild(b1);
    let b2=document.createElement('button');b2.className='phRow';
    b2.innerHTML=`<div><strong>🚑 PARAMEDIC DROP</strong><small>Restore full Health + 1 Medkit</small></div><b>$${PARAMEDIC_FEE}</b>`;
    b2.onclick=()=>{let r0=paramedicDrop();if(!r0.ok)gid('phoneMsg').textContent=r0.reason;};
    body.appendChild(b2);
    for(let c of StreetRace.CIRCUITS){
     let br=document.createElement('button');br.className='phRow';
     br.innerHTML=`<div><strong>🏁 ${c.name.toUpperCase()}</strong><small>Straight Sprint · 4 Cars · $${(c.reward||1400).toLocaleString('en-US')}</small></div><b>MAP ▸</b>`;
     br.onclick=()=>{close();RaceBrief.open('street',c.id);};
     body.appendChild(br);
    }
    for(let ci=0;ci<Ops.COURSES.length;ci++){
     let c=Ops.COURSES[ci],br=document.createElement('button');br.className='phRow';
     br.innerHTML=`<div><strong>🏆 ${c.n}</strong><small>Pro Straight Sprint · 5 Cars · $${c.reward.toLocaleString('en-US')}</small></div><b>MAP ▸</b>`;
     br.onclick=()=>{close();RaceBrief.open('ops',ci);};
     body.appendChild(br);
    }
    {let btt=document.createElement('button');btt.className='phRow';
     btt.innerHTML='<div><strong>⏱ ALPINE HIGHWAY TIME TRIAL</strong><small>Solo Sprint · 2.35 km · $1,200</small></div><b>MAP ▸</b>';
     btt.onclick=()=>{close();RaceBrief.open('timetrial','time_trial');};
     body.appendChild(btt);}
    let eqV=Vehicles.classes[s.classId]||Vehicles.classes[0];
    let curN=(wallet.state.underglows&&wallet.state.underglows[eqV.id])||'off';
    let lbl=document.createElement('div');lbl.className='opsNote';lbl.textContent='NEON UNDERGLOW ('+eqV.name+'):';
    body.appendChild(lbl);
    let swRow=document.createElement('div');swRow.className='phSwatches';
    for(let ns of Vehicles.NEON_STYLES){
     let sw=document.createElement('button');sw.className='phSwatch'+(curN===ns.id?' active':'');
     sw.style.background=ns.hex?('#'+ns.hex):'#1a2634';sw.title=ns.name;
     sw.onclick=()=>{wallet.setUnderglow(eqV.id,ns.id);EngineAudio.cue('coin',settings.effectsVolume*.5);render('NEON: '+ns.name.toUpperCase());};
     swRow.appendChild(sw);
    }
    body.appendChild(swRow);
   }
  }
  function step(dt){rollover();deliveryCd=Math.max(0,deliveryCd-dt);}
  function initUI(){
   ['mech','daily','emp','ops'].forEach(t=>{let b=gid('phTab_'+t);if(b)b.onclick=()=>setTab(t);});
   let cl=gid('phoneClose');if(cl)cl.onclick=close;
  }
  return {syncDaily,DAILY,track,claim,deliverVehicle,bribePolice,paramedicDrop,open,close,toggle,setTab,render,step,initUI,get isOpen(){return isOpen;}};
 })();


 const Parachute=(()=>{
  let canopyMesh=null;
  function initMesh(){
   if(canopyMesh)return;
   let m=new G.Mesh(),Cc=G.C;
   let cols=[Cc('ffc107'),Cc('00d9ff'),Cc('ff4055'),Cc('ffc107'),Cc('00d9ff'),Cc('ff4055')];
   let segs=6,w=4.4,d=2.2,baseY=3.55;
   for(let i=0;i<segs;i++){
    let t0=(i/segs-.5)*2,t1=((i+1)/segs-.5)*2;
    let x0=t0*(w/2),x1=t1*(w/2),y0=baseY+Math.cos(t0*1.15)*.78,y1=baseY+Math.cos(t1*1.15)*.78;
    m.quad([x0,y0,-d/2],[x1,y1,-d/2],[x1,y1,d/2],[x0,y0,d/2],cols[i],.45);
    m.quad([x1,y1,-d/2],[x0,y0,-d/2],[x0,y0,d/2],[x1,y1,d/2],cols[i],.25);
   }
   let cord=Cc('dce6ee');
   for(let sx of [-1,1])for(let sz of [-1,1]){
    m.tube([sx*.22,1.35,sz*.10],[sx*(w*.42),baseY+.28,sz*(d*.38)],.016,.016,cord,4,.4);
   }
   canopyMesh=r.upload(m);
  }
  function bailOut(){
   if(walker||!s||!Vehicles.classes[s.classId]?.air)return false;
   let alt=(s.y||0)-(s.groundY||0);
   if(!s.fly&&alt<6)return false;
   let gx=s.x,gz=s.z,gy=Terrain.surface(gx,gz,0),curY=Math.max(gy+6.5,s.y||0);
   let airYaw=s.yaw||0,airSpd=Math.min(18,Math.abs(s.sp||12));
   Air.restore(s);
   let p=Pedestrian.spawn(gx,gz,airYaw);
   p.groundY=gy;p.y=Math.max(6.5,curY-gy);p.vy=-2;p.ground=false;p.fallPeak=p.y;
   p.vx=-Math.sin(airYaw)*airSpd*.65;p.vz=-Math.cos(airYaw)*airSpd*.65;
   walker=Object.assign(p,footState);walker.groundY=gy;walker.y=p.y;walker.ground=false;walker.chute=false;walker.fallPeak=p.y;
   root.dataset.activity='walk';if(traffic)traffic.parked=vehicles.slice();
   EngineAudio.whoosh(settings.effectsVolume);
   Fever.callout('BAIL OUT!','cyan','PRESS SPACE TO DEPLOY PARACHUTE');
   return true;
  }
  function deploy(){
   if(!walker||walker.ground||walker.chute||Combat.dead)return false;
   if((walker.y||0)<3.2)return false;
   walker.chute=true;walker.vy=Math.max(walker.vy,-4.2);
   EngineAudio.whoosh(settings.effectsVolume*.9);
   Fever.callout('PARACHUTE DEPLOYED!','good','WASD GLIDE · LAND SAFELY');
   return true;
  }
  function draw(){
   if(!walker||!walker.chute||walker.ground)return;
   initMesh();
   let mat=G.mul(G.model(walker.x,(walker.groundY||0)+(walker.y||0),walker.z,walker.yaw),G.rz(walker.chuteRoll||0));
   r.draw(canopyMesh,mat);
  }
  function updateHud(){
   let show=!!(walker&&!walker.ground&&((walker.y||0)>3.5||walker.chute));
   HUD.hide('chuteHud',!show);
   if(!show)return;
   let alt=Math.max(0,Math.round(walker.y||0));
   HUD.cls('chuteHud','deployed',!!walker.chute);
   HUD.txt('chuteHud',walker.chute?`🪂 GLIDING · ALT ${alt}m · WASD STEER`:`🪂 FREEFALL · ALT ${alt}m · SPACE DEPLOY PARACHUTE`);
  }
  return {bailOut,deploy,draw,updateHud};
 })();

 const AirOps=(()=>{
  const rockets=[],ringCd=new Map();
  let rocketCool=0,meshes=null;
  function canFire(){
   if(walker||mode!=='PLAYING')return false;
   let cl=Vehicles.classes[s.classId];
   return !!(cl&&(cl.cat==='jet'||cl.cat==='heli'));
  }
  function fireRocket(){
   if(!canFire()||rocketCool>0)return false;
   rocketCool=0.55;
   let cl=Vehicles.classes[s.classId],isJet=cl.cat==='jet';
   let pitch=s.pitchA||0,cp=Math.cos(pitch),sp=Math.sin(pitch);
   let fx=-Math.sin(s.yaw)*cp,fz=-Math.cos(s.yaw)*cp,fy=isJet?sp:-0.26;
   let rx=Math.cos(s.yaw),rz=-Math.sin(s.yaw),spd=isJet?145:110;
   let sides=isJet?[-2.2,2.2]:[-1.35,1.35];
   for(let sd of sides){
    rockets.push({x:s.x+rx*sd+fx*3.5,y:(s.y||0)+1.6,z:s.z+rz*sd+fz*3.5,vx:fx*spd,vy:fy*spd,vz:fz*spd,life:3.2,smokeT:0});
   }
   EngineAudio.cue('gun',settings.effectsVolume*.85);EngineAudio.whoosh(settings.effectsVolume*.5);
   if(!Controls.reduced){shakeTime=.14;shakePower=.35;}
   return true;
  }
  function explodeRocket(rk){
   explodeShell({x:rk.x,y:rk.y,z:rk.z});
   for(let e of Combat.enemies)if(e.state!=='dead'&&Math.hypot(e.x-rk.x,e.z-rk.z)<11)Combat.damageEnemy(e,180,false,rk.x,rk.z);
   if(typeof PoliceChopper!=='undefined')PoliceChopper.damageAt(rk.x,rk.y,rk.z,14,120);
   if(typeof Wanted!=='undefined')for(let wh of Wanted.helis)if(wh.on&&Math.hypot(wh.x-rk.x,wh.z-rk.z)<14&&Math.abs(wh.y-rk.y)<10)Wanted.damage(wh,140);
  }
  function step(dt){
   rocketCool=Math.max(0,rocketCool-dt);
   for(let [id,t] of ringCd){if(t<=dt)ringCd.delete(id);else ringCd.set(id,t-dt);}
   for(let i=rockets.length-1;i>=0;i--){
    let rk=rockets[i],hit=false;rk.life-=dt;rk.smokeT+=dt;
    if(rk.smokeT>.045){rk.smokeT=0;spawnSmoke(rk.x,rk.y,rk.z,0,.4,0,.45,.45,[1,.78,.35,.65],true);}
    for(let sub=0;sub<2&&!hit;sub++){
     rk.x+=rk.vx*dt/2;rk.y+=rk.vy*dt/2;rk.z+=rk.vz*dt/2;rk.vy-=3.5*dt;
     if(Terrain.surface(rk.x,rk.z,rk.y)>=rk.y){hit=true;break;}
     for(let b of Physics.nearby(world.boxes,rk.x,rk.z,3)){
      if(rk.x>b[0]&&rk.x<b[2]&&rk.z>b[1]&&rk.z<b[3]&&(b.length<6||(rk.y<b[5]&&rk.y>b[4]-1))){hit=true;break;}
     }
     if(!hit&&Gangs.hit(rk.x,rk.y,rk.z))hit=true;
     if(!hit&&typeof PoliceChopper!=='undefined'&&PoliceChopper.hitTest(rk.x,rk.y,rk.z,5.5))hit=true;
    }
    if(hit||rk.life<=0){explodeRocket(rk);rockets.splice(i,1);}
   }
   let me=player(),my=me.onFoot?((me.groundY||0)+(me.y||0)):(me.y||0);
   if(mode==='PLAYING'&&my>20){
    for(let sr of City.skyRings){
     if(ringCd.has(sr.id))continue;
     let dh=Math.hypot(me.x-sr.x,me.z-sr.z),dv=Math.abs(my-sr.y);
     if(dh<13.5&&dv<12){
      ringCd.set(sr.id,18);
      let first=wallet.clearRing(sr.id);
      EngineAudio.cue('level',settings.effectsVolume);EngineAudio.whoosh(settings.effectsVolume);
      Fever.hit('🟡 SKY RING CLEARED!',150,'cyan');
      Missions.notify(mission,(first?'FIRST CLEAR! ':'')+sr.name.toUpperCase()+' · +$150'+(first?' +1 ◆':''),'good');
     }
    }
   }
  }
  function initMeshes(){
   if(meshes)return;const Cc=G.C;
   let ring=new G.Mesh(),ringDone=new G.Mesh(),rkt=new G.Mesh();
   let R=10.5,t=0.85,segs=24;
   for(let i=0;i<segs;i++){
    let a=i*Math.PI*2/segs,b=(i+1)*Math.PI*2/segs;
    let p1=[Math.cos(a)*R,Math.sin(a)*R,0],p2=[Math.cos(b)*R,Math.sin(b)*R,0];
    ring.tube(p1,p2,t,t,i%2?Cc('ffd23f'):Cc('ff9a1c'),6,1.65);
    ringDone.tube(p1,p2,t*.85,t*.85,Cc('39ff65'),6,1.45);
   }
   rkt.tube([0,0,-.75],[0,0,.75],.14,.16,Cc('eef4f8'),6,.6);
   rkt.tube([0,0,.75],[0,0,1.45],.18,.04,Cc('ff9922'),6,1.95);
   meshes={ring:r.upload(ring),ringDone:r.upload(ringDone),rkt:r.upload(rkt)};
  }
  function draw(cam,q){
   initMeshes();
   let cleared=wallet.state.ringsCleared||[];
   for(let sr of City.skyRings){
    if(Math.hypot(sr.x-cam.eye[0],sr.z-cam.eye[2])>q.far*1.2)continue;
    let done=cleared.includes(sr.id);
    r.draw(done?meshes.ringDone:meshes.ring,G.model(sr.x,sr.y+Math.sin(worldTime*1.8+sr.x)*.7,sr.z,sr.yaw+worldTime*.35));
   }
   for(let rk of rockets){
    let yaw=Math.atan2(-rk.vx,-rk.vz);
    r.draw(meshes.rkt,G.model(rk.x,rk.y,rk.z,yaw));
   }
  }
  function markers(){return City.skyRings.map(sr=>({x:sr.x,z:sr.z,col:(wallet.state.ringsCleared||[]).includes(sr.id)?'#39ff65':'#ffd23f',letter:'O',pulse:false}));}
  function reset(){rockets.length=0;ringCd.clear();rocketCool=0;}
  return {canFire,fireRocket,step,draw,markers,reset,rockets};
 })();

 const Empire=(()=>{
  let incomeAcc=0,meshes=null;
  const ownedList=()=>wallet.state.properties||[];
  const isOwned=id=>ownedList().includes(id);
  function incomePerMin(){return City.properties.filter(p=>isOwned(p.id)).reduce((s,p)=>s+p.rate,0);}
  function nearProp(me=player(),rad=12){
   if(!me)return null;
   for(let pr of City.properties)if(Math.hypot(me.x-pr.x,me.z-pr.z)<rad&&Math.abs((me.groundY||me.y||0)-Terrain.height(pr.x,pr.z))<4)return pr;
   return null;
  }
  function buy(id){
   let pr=City.properties.find(p=>p.id===id);
   if(!pr)return {ok:false,reason:'UNKNOWN PROPERTY'};
   if(isOwned(pr.id))return {ok:false,reason:'ALREADY OWNED'};
   if(wallet.state.coins<pr.price)return {ok:false,reason:'NEED $'+pr.price.toLocaleString('en-US')};
   if(!wallet.buyProperty(pr))return {ok:false,reason:'PURCHASE FAILED'};
   EngineAudio.cue('level',settings.effectsVolume);
   Fever.callout('🏢 PROPERTY ACQUIRED!','good',pr.name.toUpperCase()+' · +$'+pr.rate+'/MIN');
   return {ok:true,prop:pr};
  }
  function collect(){
   let amt=wallet.collectVault();
   if(amt<=0)return {ok:false,reason:'VAULT EMPTY'};
   EngineAudio.cue('completed',settings.effectsVolume);
   Fever.callout('EMPIRE VAULT +$'+amt.toLocaleString('en-US'),'good','PASSIVE INCOME COLLECTED');
   return {ok:true,amt};
  }
  function step(dt){
   let rate=incomePerMin();if(rate<=0)return;
   incomeAcc+=(rate/60)*dt;
   if(incomeAcc>=10){
    let whole=Math.floor(incomeAcc);incomeAcc-=whole;
    wallet.addVault(whole);
   }
  }
  function draw(cam,q){
   if(!meshes){
    const Cc=G.C;
    let mk=(col)=>{let g=new G.Mesh();for(let i=0;i<36;i++){let a=i*Math.PI/18,b=(i+1)*Math.PI/18,p=(rr,t)=>[Math.cos(t)*rr,.09,Math.sin(t)*rr];g.quad(p(4.4,a),p(4.4,b),p(5.0,b),p(5.0,a),Cc(col),1.55);}g.tube([0,.1,0],[0,18,0],.12,.06,Cc(col),6,1.45);return r.upload(g);};
    meshes={avail:mk('2ee868'),owned:mk('ffc107')};
   }
   for(let pr of City.properties){
    if(Math.hypot(pr.x-cam.eye[0],pr.z-cam.eye[2])>q.far)continue;
    let gy=Terrain.height(pr.x,pr.z);
    r.draw(isOwned(pr.id)?meshes.owned:meshes.avail,G.model(pr.x,gy,pr.z,0));
   }
  }
  function markers(){return City.properties.map(pr=>({x:pr.x,z:pr.z,col:isOwned(pr.id)?'#ffc107':'#2ee868',letter:'$',pulse:!isOwned(pr.id)}));}
  return {ownedList,isOwned,incomePerMin,nearProp,buy,collect,step,draw,markers};
 })();

 const PoliceChopper=(()=>{
  let unit=null,respawnCd=0,beamMesh=null,bodyMesh=null,rotorMesh=null;
  function initMeshes(){
   if(bodyMesh)return;const Cc=G.C;
   let m=new G.Mesh(),navy=Cc('132234'),white=Cc('eef4f8'),glass=Cc('2b5670'),dark=Cc('1c232b');
   m.box(0,0,0,2.2,1.65,4.8,navy,.55);
   m.box(0,.05,0,2.24,.45,2.2,white,.65);
   m.box(0,.15,-2.7,1.9,1.25,1.4,glass,.92);
   m.tube([0,.4,2.2],[0,.7,7.6],.45,.18,navy,8,.45);
   m.box(0,1.5,7.7,.15,1.5,.8,white,.5);
   for(let sx of [-1,1])m.tube([sx*1.1,-1.1,-2.2],[sx*1.1,-1.1,2.2],.09,.09,dark,6,.3);
   m.box(-.55,.95,-1.2,.4,.22,.22,Cc('ff2035'),1.95);
   m.box(.55,.95,-1.2,.4,.22,.22,Cc('1685ff'),1.95);
   bodyMesh=r.upload(m);
   let rm=new G.Mesh();rm.box(0,0,0,11.6,.07,.35,dark,.35);rm.box(0,0,0,.35,.07,11.6,dark,.35);rotorMesh=r.upload(rm);
   let bm=new G.Mesh();bm.tube([0,-1.0,-1.8],[0,-28,-4.5],.45,5.8,Cc('e6f6ff'),12,5.0);beamMesh=r.upload(bm);
  }
  function spawn(me){
   let ang=Math.random()*6.283,x=me.x+Math.cos(ang)*95,z=me.z+Math.sin(ang)*95;
   unit={x,y:(me.y||0)+34,z,yaw:0,hp:180,maxHp:180,orbit:ang,spin:0};
   Fever.callout('🚁 POLICE CHOPPER INBOUND!','hot','4★+ AERIAL PURSUIT');
  }
  function hitTest(x,y,z,rad=4.2){return !!(unit&&Math.hypot(x-unit.x,z-unit.z)<rad&&Math.abs(y-unit.y)<3.8);}
  function damageAt(x,y,z,rad,dmg){
   if(!unit)return false;
   if(Math.hypot(x-unit.x,z-unit.z)<rad&&Math.abs(y-unit.y)<rad*.7)return damage(dmg);
   return false;
  }
  function damage(dmg){
   if(!unit)return false;
   unit.hp-=dmg;
   if(unit.hp<=0){
    let ux=unit.x,uy=unit.y,uz=unit.z;
    for(let q=0;q<28&&particles.length<85;q++)particles.push({x:ux,y:uy,z:uz,vx:(Math.random()-.5)*18,vy:(Math.random()-.3)*12,vz:(Math.random()-.5)*18,life:1.1,spark:q%2===0});
    for(let q=0;q<8;q++)spawnSmoke(ux+(Math.random()-.5)*4,uy,uz+(Math.random()-.5)*4,(Math.random()-.5)*4,1.5,(Math.random()-.5)*4,1.8,1.2,[1,.48,.12,.85],true);
    EngineAudio.cue('impact',settings.effectsVolume);EngineAudio.whoosh(settings.effectsVolume);
    wallet.recordChopper();
    Fever.hit('🚁 CHOPPER DOWN! +$400',400,'hot');
    unit=null;respawnCd=35;
    HUD.hide('chopperBar',true);
    return true;
   }
   return true;
  }
  function step(dt){
   respawnCd=Math.max(0,respawnCd-dt);
   if(typeof Wanted!=='undefined'){if(unit){unit=null;}return;}
   if(police.stars<4){if(unit){unit=null;HUD.hide('chopperBar',true);}return;}
   let me=player(),my=me.onFoot?((me.groundY||0)+(me.y||0)):(me.y||0);
   if(!unit&&respawnCd<=0)spawn(me);
   if(!unit)return;
   unit.orbit+=dt*0.58;unit.spin=(unit.spin+dt*28)%(Math.PI*200);
   let tx=me.x+Math.cos(unit.orbit)*24,tz=me.z+Math.sin(unit.orbit)*24,ty=Math.max(Terrain.height(tx,tz)+26,my+27);
   unit.x+=(tx-unit.x)*(1-Math.exp(-dt*2.4));
   unit.z+=(tz-unit.z)*(1-Math.exp(-dt*2.4));
   unit.y+=(ty-unit.y)*(1-Math.exp(-dt*2.6));
   unit.yaw=Math.atan2(-(me.x-unit.x),-(me.z-unit.z));
   HUD.hide('chopperBar',false);
   HUD.w('chopperFill',Math.max(0,unit.hp/unit.maxHp*100));
  }
  function draw(cam,q){
   if(!unit||Math.hypot(unit.x-cam.eye[0],unit.z-cam.eye[2])>q.far)return;
   initMeshes();
   let mat=G.model(unit.x,unit.y,unit.z,unit.yaw);
   r.draw(bodyMesh,mat);
   r.draw(rotorMesh,G.mul(mat,G.model(0,1.25,0,unit.spin)));
   r.gl.enable(r.gl.BLEND);r.gl.depthMask(false);r.draw(beamMesh,mat);r.gl.depthMask(true);r.gl.disable(r.gl.BLEND);
  }
  function reset(){unit=null;respawnCd=0;HUD.hide('chopperBar',true);}
  return {spawn,hitTest,damageAt,damage,step,draw,reset,get unit(){return unit;}};
 })();


 const SmoothSim=(()=>{
  let prevCar=null,prevWalk=null,viewW=window.innerWidth||1280,viewH=window.innerHeight||720;
  function syncViewport(){viewW=Math.max(1,canvas.clientWidth||window.innerWidth||1280);viewH=Math.max(1,canvas.clientHeight||window.innerHeight||720);}
  window.addEventListener('resize',syncViewport,{passive:true});
  const lerpA=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
  function capture(){
   if(walker)prevWalk={x:walker.x,y:walker.y||0,groundY:walker.groundY||0,z:walker.z,yaw:walker.yaw};
   else prevWalk=null;
   if(s)prevCar={x:s.x,y:s.y||0,groundY:s.groundY||0,z:s.z,yaw:s.yaw,roll:s.roll||0,squat:s.squat||0,pitchA:s.pitchA||0,rollA:s.rollA||0};
  }
  function clear(){prevCar=null;prevWalk=null;}
  function applyAlpha(alpha){
   let a=Physics.clamp(alpha,0,1),saved={car:null,walk:null};
   if(walker&&prevWalk&&Math.hypot(walker.x-prevWalk.x,walker.z-prevWalk.z)<12){
    saved.walk={x:walker.x,y:walker.y,groundY:walker.groundY,z:walker.z,yaw:walker.yaw};
    walker.x=prevWalk.x+(walker.x-prevWalk.x)*a;
    walker.z=prevWalk.z+(walker.z-prevWalk.z)*a;
    walker.y=prevWalk.y+(walker.y-prevWalk.y)*a;
    walker.groundY=prevWalk.groundY+(walker.groundY-prevWalk.groundY)*a;
    walker.yaw=lerpA(prevWalk.yaw,walker.yaw,a);
   }
   if(!walker&&s&&prevCar&&Math.hypot(s.x-prevCar.x,s.z-prevCar.z)<18){
    saved.car={x:s.x,y:s.y,groundY:s.groundY,z:s.z,yaw:s.yaw,roll:s.roll,squat:s.squat,pitchA:s.pitchA,rollA:s.rollA};
    s.x=prevCar.x+(s.x-prevCar.x)*a;
    s.z=prevCar.z+(s.z-prevCar.z)*a;
    s.y=prevCar.y+((s.y||0)-prevCar.y)*a;
    s.groundY=prevCar.groundY+((s.groundY||0)-prevCar.groundY)*a;
    s.yaw=lerpA(prevCar.yaw,s.yaw,a);
    s.roll=prevCar.roll+((s.roll||0)-prevCar.roll)*a;
    s.squat=prevCar.squat+((s.squat||0)-prevCar.squat)*a;
    if(s.pitchA!==undefined)s.pitchA=prevCar.pitchA+(s.pitchA-prevCar.pitchA)*a;
    if(s.rollA!==undefined)s.rollA=prevCar.rollA+(s.rollA-prevCar.rollA)*a;
   }
   return saved;
  }
  function restore(saved){
   if(!saved)return;
   if(saved.walk&&walker)Object.assign(walker,saved.walk);
   if(saved.car&&s)Object.assign(s,saved.car);
  }
  return {syncViewport,capture,clear,applyAlpha,restore,lerpA,get vw(){return viewW;},get vh(){return viewH;}};
 })();

 let focusKey=false;
 const GamepadInput=(()=>{
  let prevBtns=[],connected=false,touchHeld={},touchAxis=0;
  function dz(v,d=0.16){if(Math.abs(v)<d)return 0;return Math.sign(v)*(Math.abs(v)-d)/(1-d);}
  function poll(){
   let out={forward:!!touchHeld.forward,back:!!touchHeld.back,left:!!touchHeld.left,right:!!touchHeld.right,nitro:!!touchHeld.nitro,handbrake:!!touchHeld.handbrake,steerAxis:-touchAxis};
   if(mode==='PLAYING'&&(Phone.isOpen||Ops.isOpen||HealHub.isOpen))return {};let pads=navigator.getGamepads?navigator.getGamepads():null;
   let gp=pads&&Array.from(pads).find(p=>p&&p.connected);
   if(!gp){connected=false;return out;}
   if(!connected){connected=true;Fever.callout('🎮 CONTROLLER CONNECTED','cyan','RT GAS · LT BRAKE · A DRIFT · X NITRO · Y EXIT');}
   let ax=dz(gp.axes[0]||0),ay=dz(gp.axes[1]||0);
   let rt=gp.buttons[7]?.value||0,lt=gp.buttons[6]?.value||0;
   if(ax!==0)out.steerAxis=-ax;
   if(ax<-0.15)out.left=true;if(ax>0.15)out.right=true;
   if(walker){if(ay<-0.2)out.forward=true;if(ay>0.2)out.back=true;}
   else{if(rt>0.12||ay<-0.25)out.forward=true;if(lt>0.12||ay>0.25)out.back=true;}
   if(gp.buttons[0]?.pressed)out.handbrake=true;
   if(gp.buttons[2]?.pressed)out.nitro=true;
   FocusFX.setHeld(!!(gp.buttons[1]?.pressed||focusKey));
   const edge=idx=>gp.buttons[idx]?.pressed&&!prevBtns[idx];
   if(mode==='PLAYING'){
    if(edge(3))interact();
    if(edge(4))cycleCamera();
    if(edge(5)){EngineAudio.start();let st=EngineAudio.cycleRadio(1);$('rtName').textContent='♪ '+st.name;HUD.hide('radioToast',false);radioToastUntil=worldTime+2.8;}
    if(edge(0)&&walker&&!walker.ground&&!walker.chute)Parachute.deploy();
    if(edge(0)&&walker&&walker.ground)jumpQueued=true;
    if(edge(9))pause();
   }else if(mode==='PAUSED'&&edge(9)){modeTo('PLAYING');}
   else if(mode==='RACE_BRIEF'){if(edge(0)||edge(9))RaceBrief.launch();else if(edge(1))RaceBrief.close();}
   prevBtns=gp.buttons.map(b=>!!b.pressed);
   return out;
  }
  function setTouch(act,down){touchHeld[act]=!!down;}
  function clearTouch(){touchHeld={};touchAxis=0;}
  function setTouchAxis(v){touchAxis=Math.max(-1,Math.min(1,v||0));touchHeld.left=touchAxis<-.25;touchHeld.right=touchAxis>.25;}
  return {poll,dz,setTouch,setTouchAxis,clearTouch,get connected(){return connected;}};
 })();


 const SplashIntro=(()=>{
  const TIPS=[
   'Swap cars out of police sight to trigger PLATE CLEAN and shrink their search radius from 98 m to 42 m.',
   'Recruit an AI Partner at the Safehouse (PARTNER tab) — they ride shotgun in your taxi and revive you when downed.',
   'Press TAB anywhere to open the Havoc Phone: call Mechanic deliveries, collect Property Vault cash, or launch 6 Street Races.',
   'Press E at altitude in any aircraft to bail out, then press SPACE to deploy your 3D Parachute.',
   'Complete all 5 Flight School lessons at the Airport to earn a Pilot License and clear airside restrictions.',
   'Hold Z to engage Tactical Focus slow-motion during tight drifts, pursuits, or heavy firefights.',
   'Press N to tune between 4 offline procedural FM Radio stations — Synth, Lo-Fi, Overdrive, and Night Phonk.',
   'Visit any Pay & Spray bay and press U ($120) for a fresh coat of paint and to drop 2 Wanted Stars instantly.',
   'Hold RMB while driving to lean out and aim 360° Drive-By shots; press O to cycle your AI Partner stance.',
   'Choose your custom ride start point on the World Map — Military Base & Airport Airside are restricted until you break in.'
  ];
  const DURATION=8500,INTRO_MS=1800,SKIP_LOCK_MS=0,TIP_MS=3200,READY_HOLD_MS=900; // snappier 8.5 s intro; skip available immediately
  let active=false,done=false,t0=0,lastNow=0,raf=0,fadeTimer=0,bootPct=12,bootLabel='INITIALISING WEBGL2 ENGINE…',tipIdx=0,tipSlot=-1,skipUnlocked=false,embers=[];
  const el=id=>document.getElementById(id);

  function setStage(pct,label){
   bootPct=Math.max(bootPct,Math.min(100,pct));
   if(label)bootLabel=label;
   let st=el('splashStatus'),fl=el('splashFill'),pc=el('splashPct');
   if(st)st.textContent=bootLabel;
   if(fl)fl.style.width=bootPct.toFixed(0)+'%';
   if(pc)pc.textContent=Math.round(bootPct)+'%';
  }

  function pickTip(){
   tipIdx=(tipIdx+1+Math.floor(Math.random()*(TIPS.length-1)))%TIPS.length;
   let t=el('splashTip');
   if(t)t.innerHTML='<b>PRO TIP:</b> '+TIPS[tipIdx];
  }

  function initEmbers(cv){
   let w=cv.width=window.innerWidth||1280,h=cv.height=window.innerHeight||720;
   embers=Array.from({length:28},()=>({
    x:Math.random()*w,y:h*(.35+Math.random()*.75),
    vx:(Math.random()-.5)*22,vy:-(18+Math.random()*38),
    r:1.1+Math.random()*2.3,a:.25+Math.random()*.65,
    ph:Math.random()*6.28,gold:Math.random()<.76
   }));
  }

  function finish(){
   if(done)return;
   done=true;active=false;
   if(raf){cancelAnimationFrame(raf);raf=0;}
   if(fadeTimer){clearTimeout(fadeTimer);fadeTimer=0;}
   window.removeEventListener('keydown',onSkipKey,true);
   let sc=el('splashScreen');
   if(!sc)return;
   sc.classList.add('leaving');
   fadeTimer=setTimeout(()=>{fadeTimer=0;sc.hidden=true;sc.classList.remove('leaving');},540);
  }

  function skip(){
   done=true;active=false;
   if(raf){cancelAnimationFrame(raf);raf=0;}
   if(fadeTimer){clearTimeout(fadeTimer);fadeTimer=0;}
   window.removeEventListener('keydown',onSkipKey,true);
   let sc=el('splashScreen');
   if(sc){sc.hidden=true;sc.classList.remove('leaving','reveal');}
  }

  function onSkipKey(e){
   if(!active)return;
   if(e.ctrlKey||e.altKey||e.metaKey||/^F\d+$/.test(e.code)||['ShiftLeft','ShiftRight','ControlLeft','ControlRight','AltLeft','AltRight','MetaLeft','MetaRight'].includes(e.code))return;
   e.preventDefault();e.stopImmediatePropagation();
   // Stray key presses don't cut the intro short: Enter / Space / Esc (or the SKIP button) skip it at any time
   if(skipUnlocked&&(e.code==='Enter'||e.code==='NumpadEnter'||e.code==='Space'||e.code==='Escape'))finish();
  }

  function tick(now){
   if(!active)return;
   if(!t0){t0=now;lastNow=now;}
   let dt=Math.min(.05,Math.max(.004,(now-lastNow)/1000));lastNow=now;
   let sc=el('splashScreen'),cv=el('splashEmbers');
   let elapsed=now-t0;
   let reduced=document.body.classList.contains('reduced')||(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
   let totalMs=DURATION,introMs=reduced?1800:INTRO_MS;   // same 15 s for everyone; reduced-motion only removes the animations

   if(elapsed>=introMs&&sc&&!sc.classList.contains('reveal'))sc.classList.add('reveal');

   // Progress bar fills across the visible cover phase and holds at 100% for the last ~0.9 s
   let timePct=Math.max(0,Math.min(100,((elapsed-introMs)/Math.max(1,totalMs-introMs-READY_HOLD_MS))*100));

   // Rotate the pro-tips so every viewer has time to read one fully
   let slot=Math.floor(Math.max(0,elapsed-introMs)/TIP_MS);
   if(elapsed>=introMs&&slot!==tipSlot){tipSlot=slot;pickTip();}

   // Skip button: locked for the first 3 s with a visible countdown
   let sb2=el('splashSkip');
   if(sb2){
    let left=Math.ceil((SKIP_LOCK_MS-elapsed)/1000);
    if(SKIP_LOCK_MS>0&&elapsed<SKIP_LOCK_MS){let lbl='SKIP IN '+left+'s';if(sb2.textContent!==lbl)sb2.textContent=lbl;}
    else if(!skipUnlocked){skipUnlocked=true;sb2.classList.remove('locked');}
   }
   let shownPct=Math.min(bootPct,timePct);
   let fl=el('splashFill'),pc=el('splashPct'),st=el('splashStatus');
   if(fl)fl.style.width=shownPct.toFixed(1)+'%';
   if(pc)pc.textContent=Math.round(shownPct)+'%';
   if(st){
    if(shownPct>=96)st.textContent='HARBOUR METROPOLIS READY';
    else if(shownPct>=70)st.textContent='DEPLOYING 31 VEHICLES & 5 PRECINCTS…';
    else if(shownPct>=40)st.textContent='STREAMING 7.2×7.2 KM HARBOUR METROPOLIS…';
    else st.textContent='COMPILING WEBGL2 PBR SHADERS…';
   }

   if(cv&&!reduced&&elapsed>=introMs){
    let ctx2=cv.getContext('2d');
    if(ctx2){
     if(cv.width!==window.innerWidth||cv.height!==window.innerHeight)initEmbers(cv);
     let w=cv.width,h=cv.height;
     ctx2.clearRect(0,0,w,h);
     for(let p of embers){
      p.x+=(p.vx+Math.sin(now*.002+p.ph)*14)*dt;
      p.y+=p.vy*dt;
      if(p.y<-12){p.y=h+10;p.x=Math.random()*w;}
      if(p.x<-12)p.x=w+10;else if(p.x>w+12)p.x=-10;
      let flicker=.55+.45*Math.sin(now*.006+p.ph);
      ctx2.fillStyle=p.gold?`rgba(255,208,68,${(p.a*flicker).toFixed(2)})`:`rgba(0,224,255,${(p.a*flicker).toFixed(2)})`;
      ctx2.beginPath();ctx2.arc(p.x,p.y,p.r,0,Math.PI*2);ctx2.fill();
     }
    }
   }

   if(elapsed>=totalMs){finish();return;}
   raf=requestAnimationFrame(tick);
  }

  function start(isReplay=false){
   let sc=el('splashScreen');
   if(!sc)return;
   if(!isReplay&&/[?&]test(=|&|$)/.test(location.search)){skip();return;}
   if(fadeTimer){clearTimeout(fadeTimer);fadeTimer=0;}
   active=true;done=false;t0=0;lastNow=0;tipSlot=-1;skipUnlocked=false;
   skipUnlocked=true;{let sb0=el('splashSkip');if(sb0){sb0.classList.remove('locked');}}
   if(isReplay){bootPct=100;bootLabel='COMPILING WEBGL2 PBR SHADERS…';}
   sc.hidden=false;sc.classList.remove('leaving','reveal');
   {let bg=el('splashBg'),art=el('splashArt');if(bg&&art&&!bg.getAttribute('src'))bg.src=art.src;}
   pickTip();
   let cv=el('splashEmbers');if(cv)initEmbers(cv);
   sc.onclick=null;   // clicking the artwork doesn't skip; use the SKIP button or Enter / Space / Esc
   let sb=el('splashSkip');if(sb)sb.onclick=e=>{e.stopPropagation();if(skipUnlocked)finish();};
   window.addEventListener('keydown',onSkipKey,true);
   if(raf)cancelAnimationFrame(raf);
   raf=requestAnimationFrame(tick);
  }

  return {TIPS,start,replay:()=>start(true),setStage,finish,skip,get active(){return active;},get done(){return done;},get pct(){return bootPct;}};
 })();

 const QuickUX=(()=>{
  let helpFrom='PLAYING',curAction=null,smoothNeedle=-130,smoothPct=0;
  function openHelp(srcMode=mode){helpFrom=srcMode==='HELP'?helpFrom:srcMode;modeTo('HELP');}
  function closeHelp(){modeTo(helpFrom||'PLAYING');}
  function resolveContext(){
   if(mode!=='PLAYING'||Ops.isOpen||HealHub.isOpen||Phone.isOpen||Combat.dead)return null;
   if(walker){
    if(Courier.hint())return {key:'E',label:Courier.hint(),fn:()=>interact()};
    if(Combat.down)return {key:'E',label:Combat.P.para>=1?'PARAMEDIC REVIVE ($150)':'CRAWL & SHOOT FOR SECOND WIND',fn:()=>Combat.payRevive()};
    if(!walker.ground&&!walker.chute&&(walker.y||0)>3.5)return {key:'SPACE',label:'DEPLOY PARACHUTE',fn:()=>Parachute.deploy()};
    if(Ops.nearKiosk())return {key:'E',label:'OPEN ARMS DEALER, CONTRACTS & PARTNER',fn:()=>interact()};
    {let hh=Ops.hubHint();if(hh)return {key:'E',label:hh.replace(/^E\s*·\s*/,''),fn:()=>interact()};}
    let pr=Empire.nearProp(walker,11);if(pr&&!Empire.isOwned(pr.id))return {key:'E',label:'BUY '+pr.name.toUpperCase()+' ($'+pr.price.toLocaleString('en-US')+')',fn:()=>interact()};
    let hs=HealHub.nearSite(walker);if(hs)return {key:'E',label:hs.name.toUpperCase()+' · HEAL',fn:()=>interact()};
    let cl=Vehicles.nearest(walker,vehicles,world.boxes);if(cl)return {key:'E',label:'ENTER '+Vehicles.classes[cl.classId].name,fn:()=>interact()};
    return null;
   }
   let clV=Vehicles.classes[s.classId];
   if(clV&&clV.air&&s.fly&&((s.y||0)-(s.groundY||0))>8)return {key:'E',label:'BAIL OUT & SKYDIVE',fn:()=>Parachute.bailOut()};
   let rc=StreetRace.nearStart(s,18);if(rc&&!Courier.active&&!isAnyRaceActive())return {key:'U',label:'PREVIEW RACE MAP: '+rc.name.toUpperCase(),fn:()=>RaceBrief.open('street',rc.id)};
   let pr=Empire.nearProp(s,15);if(pr&&!Empire.isOwned(pr.id))return {key:'U',label:'BUY '+pr.name.toUpperCase()+' ($'+pr.price.toLocaleString('en-US')+')',fn:()=>{let r0=Empire.buy(pr.id);if(!r0.ok)Fever.callout(r0.reason,'hot');}};
   let sb=VehicleCare.nearBay(s,14);if(sb)return {key:'U',label:'PAY & SPRAY · RESPRAY & CLEAR HEAT ($120)',fn:()=>{let r0=VehicleCare.payAndSpray(s);if(!r0.ok)Fever.callout(r0.reason,'hot');}};
   let hs=HealHub.nearSite(s,14);if(hs)return {key:'F',label:'DRIVE-THRU '+hs.name.toUpperCase(),fn:()=>HealHub.driveThru()};
   return null;
  }
  function updatePill(){
   curAction=resolveContext();
   HUD.hide('actionPill',!curAction);
   if(curAction){HUD.txt('apKey',curAction.key);HUD.txt('apText',curAction.label);}
  }
  function updateNeedle(speed,dt){
   let frac=Math.min(1,speed/320),tgtDeg=-130+frac*260,tgtPct=frac*100;
   let k0=1-Math.exp(-Math.min(dt,.1)*14);
   smoothNeedle+=(tgtDeg-smoothNeedle)*k0;
   smoothPct+=(tgtPct-smoothPct)*k0;
   let nEl=$('needle'),gEl=$('gauge');
   if(nEl)nEl.style.transform=`rotate(${smoothNeedle.toFixed(1)}deg)`;
   if(gEl)gEl.style.setProperty('--progress',`${smoothPct.toFixed(1)}%`);
  }
  function syncTouchUI(){
   let tp=$('touchPad');if(tp)tp.hidden=!settings.touchPad;
  }

  function initMobile(){
   // ---- analog steering rail: drag the knob left/right, release to centre
   const rail=$('tpSteer'),knob=$('tpKnob');
   if(rail&&knob){
    let pid=null;
    const half=()=>Math.max(10,rail.clientWidth/2-knob.offsetWidth/2-6);
    const setAxis=v=>{GamepadInput.setTouchAxis(v);knob.style.transform='translateX('+(v*half()).toFixed(1)+'px)';};
    const upd=e=>{const r=rail.getBoundingClientRect();let v=(e.clientX-(r.left+r.width/2))/half();v=Math.max(-1,Math.min(1,v));setAxis(Math.abs(v)<.05?0:v);};
    rail.addEventListener('pointerdown',e=>{if(pid!==null)return;pid=e.pointerId;try{rail.setPointerCapture(e.pointerId);}catch(err){console.warn('UH: pointer capture:',err&&err.message);}EngineAudio.start();upd(e);e.preventDefault();});
    rail.addEventListener('pointermove',e=>{if(e.pointerId===pid)upd(e);});
    const end=e=>{if(e.pointerId!==pid)return;pid=null;setAxis(0);};
    rail.addEventListener('pointerup',end);rail.addEventListener('pointercancel',end);rail.addEventListener('lostpointercapture',end);
    rail.addEventListener('contextmenu',e=>e.preventDefault());
   }
   // ---- utility buttons
   const fire=$('tpFire');
   if(fire){
    fire.addEventListener('pointerdown',e=>{e.preventDefault();EngineAudio.start();try{fire.setPointerCapture(e.pointerId);}catch(err){console.warn('UH: pointer capture:',err&&err.message);}fire.classList.add('down');if(AirOps.canFire())AirOps.fireRocket();else if(!walker&&Vehicles.classes[s.classId]?.tank)fireShell();else Combat.setFire(true);});
    const stop=e=>{e.preventDefault();fire.classList.remove('down');Combat.setFire(false);};
    fire.addEventListener('pointerup',stop);fire.addEventListener('pointercancel',stop);fire.addEventListener('lostpointercapture',stop);
   }
   if($('tpExit'))$('tpExit').onclick=()=>{EngineAudio.start();interact();};
   if($('tpCam'))$('tpCam').onclick=()=>cycleCamera();
   const dock=$('quickDock');
   if($('tpMenu')&&dock){
    $('tpMenu').onclick=()=>dock.classList.toggle('open');
    dock.addEventListener('click',e=>{if(e.target.closest('button'))dock.classList.remove('open');});
    new MutationObserver(()=>{if(mode!=='PLAYING')dock.classList.remove('open');}).observe(root,{attributes:true,attributeFilter:['data-mode']});
   }
   if($('qdZen'))$('qdZen').onclick=()=>Fever.zen();
   const goFull=async()=>{
    try{
     if(document.fullscreenElement){await document.exitFullscreen();return;}
     const el=document.documentElement;
     if(el.requestFullscreen)await el.requestFullscreen({navigationUI:'hide'});
     else if(el.webkitRequestFullscreen)el.webkitRequestFullscreen();
     else{Fever.callout('FULLSCREEN UNAVAILABLE','cyan','ADD TO HOME SCREEN FOR A FULL VIEW');return;}
     if(screen.orientation&&screen.orientation.lock)await screen.orientation.lock('landscape').catch(err=>console.warn('UH: orientation lock:',err&&err.message));
    }catch(err){console.warn('UH: fullscreen:',err&&err.message);}
   };
   if($('qdFull'))$('qdFull').onclick=goFull;
   // ---- one-finger look: drag on the 3D view to turn the on-foot camera / drive-by aim
   canvas.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});   // also stops synthetic mouse clicks firing the weapon
   let dragId=null,dragX=0;
   canvas.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'||mode!=='PLAYING'||dragId!==null)return;dragId=e.pointerId;dragX=e.clientX;try{canvas.setPointerCapture(e.pointerId);}catch(err){console.warn('UH: pointer capture:',err&&err.message);}});
   canvas.addEventListener('pointermove',e=>{if(e.pointerId!==dragId)return;const dx=e.clientX-dragX;dragX=e.clientX;if(!walker&&Combat.dbAim)Combat.panDriveBy(dx);else if(walker)walker.camYaw-=dx*0.0055;});
   const endDrag=e=>{if(e.pointerId===dragId)dragId=null;};
   canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
   // ---- phone-only conveniences
   if(IS_MOB){
    window.addEventListener('pointerdown',()=>EngineAudio.start(),{once:true,passive:true});
    let wl=null;
    const keepAwake=async()=>{
     if(!('wakeLock' in navigator)||(wl&&!wl.released))return;
     try{wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>{wl=null;});}
     catch(err){console.warn('UH: wake lock unavailable:',err&&err.message);}
    };
    window.addEventListener('pointerdown',keepAwake,{passive:true});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&mode==='PLAYING')keepAwake();});
    const pq=window.matchMedia('(orientation:portrait)'),ro=$('rotateOverlay');
    const onRot=()=>{if(!pq.matches){if(ro)ro.classList.remove('dismissed');}else if(mode==='PLAYING')pause();};
    if(pq.addEventListener)pq.addEventListener('change',onRot);
    if($('rotateContinue'))$('rotateContinue').onclick=()=>ro.classList.add('dismissed');
   }
  }
  function initUI(){
   $('qdPhone').onclick=()=>Phone.toggle();
   $('qdMap').onclick=()=>{mapFrom='PLAYING';modeTo('MAP');};
   $('qdCam').onclick=()=>cycleCamera();
   $('qdRadio').onclick=()=>{EngineAudio.start();let st=EngineAudio.cycleRadio(1);$('rtName').textContent='♪ '+st.name;HUD.hide('radioToast',false);radioToastUntil=worldTime+2.8;EngineAudio.cue('coin',settings.effectsVolume*.4);};
   $('qdPhoto').onclick=()=>PhotoMode.open();
   $('qdPartner').onclick=()=>{if(Combat.P.comp&&Combat.P.comp.on)Companion.cycle();else Fever.callout('RECRUIT PARTNER AT SAFEHOUSE','cyan','ARMS DEALER → PARTNER TAB');};
   let chEl=$('compHud');if(chEl)chEl.onclick=()=>Companion.cycle();
   $('qdReset').onclick=()=>reset();
   $('qdHelp').onclick=()=>openHelp('PLAYING');
   $('pauseHelp').onclick=()=>openHelp('PAUSED');
   $('helpBack').onclick=()=>closeHelp();
   $('actionPill').onclick=()=>{if(curAction&&curAction.fn)curAction.fn();};
   let mm=$('minimap');if(mm)mm.onclick=()=>{if(mode==='PLAYING'){mapFrom='PLAYING';modeTo('MAP');}};
   let rp=$('radioPill');if(rp)rp.onclick=()=>{if(mode==='PLAYING')$('qdRadio').click();};
   // Touch / click steering pad bindings
   document.querySelectorAll('#touchPad .tpBtn').forEach(btn=>{
    let act=btn.dataset.hold;
    const on=e=>{e.preventDefault();EngineAudio.start();try{btn.setPointerCapture(e.pointerId);}catch(err){console.warn('UH: pointer capture:',err&&err.message);}
     GamepadInput.setTouch(act,true);btn.classList.add('down');
     if(act==='handbrake'&&walker){if(!walker.ground&&!walker.chute)Parachute.deploy();else if(walker.ground)jumpQueued=true;}};
    const off=e=>{e.preventDefault();GamepadInput.setTouch(act,false);btn.classList.remove('down');};
    btn.addEventListener('pointerdown',on);btn.addEventListener('pointerup',off);
    btn.addEventListener('pointercancel',off);btn.addEventListener('contextmenu',e=>e.preventDefault());
   });
   if(IS_MOB&&!storage?.getItem('uh.settings.v9')){settings.touchPad=true;}
   syncTouchUI();initMobile();
  }
  return {openHelp,closeHelp,resolveContext,updatePill,updateNeedle,syncTouchUI,initUI};
 })();

 const RESTRICTED=[
  {n:'MILITARY BASE',x1:-2040,z1:-2010,x2:-1640,z2:-1670},
  {n:'AIRPORT AIRSIDE',x1:-240,z1:1930,x2:240,z2:2120}
 ];
 let startSel=null,pickStart=false,airAlarm=false;
 const START_KEY='uh.start.v1';
 function zoneAt(x,z,pad=0){return RESTRICTED.find(q=>x>q.x1-pad&&x<q.x2+pad&&z>q.z1-pad&&z<q.z2+pad)||null;}
 function validateStart(wx,wz,preferredYaw){
  if(Math.abs(wx)>3450||Math.abs(wz)>3450)return {ok:false,reason:'OUT OF BOUNDS'};
  let zn=zoneAt(wx,wz,30);if(zn)return {ok:false,reason:'RESTRICTED AREA · '+zn.n};
  if(Terrain.height(wx,wz)<-.05)return {ok:false,reason:'THAT IS WATER'};
  const near=(arr,v)=>arr.reduce((b,a)=>Math.abs(a-v)<Math.abs(b-v)?a:b);
  let ax=near(City.axes,wx),az=near(City.axes,wz),dx=Math.abs(wx-ax),dz=Math.abs(wz-az),zRoad=preferredYaw===0?true:preferredYaw===-Math.PI/2?false:dx<=dz;
  if(Math.min(dx,dz)>160)return {ok:false,reason:'TOO FAR FROM ANY ROAD'};
  let yaw=zRoad?0:-Math.PI/2,cl=Vehicles.byId(wallet.state.equippedVehicle),shape={h:Math.max(.5,cl.length/2-cl.width/2),r:cl.width/2+.08};
  for(let i=0;i<10;i++){
   let off=(i%2?1:-1)*Math.ceil(i/2)*9;
   let x=zRoad?ax+5.25:wx+off,z=zRoad?wz+off:az+5.25;
   if(zoneAt(x,z,10))continue;
   if(Math.abs(x)>3500||Math.abs(z)>3500||Terrain.height(x,z)<-.05)continue;
   let y=Terrain.surface(x,z,0);
   if(!Physics.collides(x,z,yaw,world.boxes,shape,y))return {ok:true,x,z,yaw,name:City.district(x,z)+' · '+Math.round(x)+', '+Math.round(z)};
  }
  return {ok:false,reason:'NO ROOM TO START HERE'};
 }
 function updateStartLabel(){let el=document.getElementById('menuStartLabel');if(el)el.textContent=startSel?startSel.name.toUpperCase()+' · CHANGE':'DOWNTOWN (DEFAULT) · CHOOSE ON MAP';}
 function saveStart(){wallet.setStart(startSel);try{if(startSel)localStorage.setItem(START_KEY,JSON.stringify(startSel));else localStorage.removeItem(START_KEY);}catch(e){console.warn('UH:',e&&e.message);}}
 function loadStart(){
  startSel=null;
  try{
   let a=wallet.state.startPoint;
   if(a&&Number.isFinite(a.x)&&Number.isFinite(a.z)){let v=validateStart(a.x,a.z,a.yaw);if(v.ok)startSel={x:v.x,z:v.z,yaw:v.yaw,name:v.name};}
  }catch(e){console.warn('UH:',e&&e.message);}
  updateStartLabel();
 }
 {const st2=t=>{const e=$('saveMessage');if(e)e.textContent=t;};
  const backupLine=()=>{let t=0;try{t=Number(localStorage.getItem('uh.lastExport')||0);}catch(e){console.warn('UH:',e&&e.message);}st2(t?'Last backup: '+new Date(t).toLocaleDateString()+'. Export again after big progress.':'No backup yet. Progress lives in this browser — export a backup to keep it safe.');};
  backupLine();
  $('diagCopy').onclick=()=>{copyText(diagnostics()).then(ok=>st2(ok?'DIAGNOSTICS COPIED':'COPY FAILED — see console'));};
  $('errDiag').onclick=()=>{copyText(diagnostics());};
  $('errExport').onclick=()=>{$('exportSave').click();};
  let cb=$('callouts');if(cb)cb.setAttribute('aria-live','polite');
  // Do not request persistent storage automatically; JSON export provides portable backups.
  let deferred=null;
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;$('installBtn').hidden=false;});
  $('installBtn').onclick=()=>{if(!deferred)return;deferred.prompt();deferred.userChoice.finally(()=>{deferred=null;$('installBtn').hidden=true;});};
  window.addEventListener('appinstalled',()=>{$('installBtn').hidden=true;});
  // Standalone offline HTML; the hosted page requires network access on a fresh load.
 }
 {const DLG={pause:'Paused',settings:'Settings',garageScreen:'Garage',mapScreen:'City map',helpScreen:'Help',profileScreen:'Achievements and profile',modesScreen:'Game modes',rewardScreen:'Mission complete',raceBrief:'Race briefing',error:'Problem'};
  for(const id in DLG){const e=$(id);if(e){e.setAttribute('role','dialog');e.setAttribute('aria-modal','true');e.setAttribute('aria-label',DLG[id]);}}
  const ORDERD=['error','rewardScreen','raceBrief','pause','settings','garageScreen','mapScreen','helpScreen','profileScreen','modesScreen'];
  document.addEventListener('keydown',ev=>{
   if(ev.code!=='Tab'||mode==='PLAYING')return;
   const id=ORDERD.find(i=>{const e=$(i);return e&&!e.hidden&&e.offsetParent!==null;});if(!id)return;
   const d=$(id),f=Array.from(d.querySelectorAll('button,select,input,[tabindex]')).filter(e=>!e.disabled&&e.type!=='hidden'&&e.getAttribute('tabindex')!=='-1'&&e.offsetParent!==null);
   if(!f.length)return;const a=document.activeElement,i=f.indexOf(a);
   if(ev.shiftKey&&(i<=0)){ev.preventDefault();f[f.length-1].focus();}
   else if(!ev.shiftKey&&(i===-1||i===f.length-1)){ev.preventDefault();f[0].focus();}
  },true);
  ['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>{if(mode==='PLAYING')e.preventDefault();},{passive:false}));
  if($('saveNoticeBtn'))$('saveNoticeBtn').onclick=()=>{$('menuSettings').click();};
  if($('saveNoticeX'))$('saveNoticeX').onclick=()=>{$('saveNotice').hidden=true;};
  syncSaveNotice();}
 wallet.setOnSync(()=>{wallet.state.records??={};BestTimes.sync();Phone.syncDaily();Combat.syncFromWallet();loadStart();if(mode==='SETTINGS'&&from==='PAUSED'){abortAllRaces();if(Courier.active)Courier.end();Ops.reset();from='MENU';mission=Missions.create(Math.random,'free');}
  updateMenuStats();});
 function applyStartPick(wp){
  let hint=document.querySelector('.mapHint'),v=validateStart(wp.x,wp.z);
  if(!v.ok){if(hint){hint.textContent='✖ '+v.reason+' — CHOOSE ANOTHER SPOT';hint.classList.add('bad');}EngineAudio.cue('failed',settings.effectsVolume*.6);return false;}
  startSel={x:v.x,z:v.z,yaw:v.yaw,name:v.name};saveStart();updateStartLabel();
  if(hint){hint.textContent='✔ START SET: '+v.name.toUpperCase()+' — PRESS BACK, THEN PLAY';hint.classList.remove('bad');}
  EngineAudio.cue('completed',settings.effectsVolume*.5);return true;
 }
 window.__uhZones=()=>RESTRICTED;
 ['arms','skills','contracts','comp'].forEach(t=>{let b=document.getElementById('tab_'+t);if(b)b.onclick=()=>Ops.setTab(t);});
 window.__uhLkp=()=>Wanted.lkp();
 window.__uhHubs=()=>Ops.hubs;
 // Courier jobs live in the current session. Records and rewards use the portable wallet.
 const Courier=(()=>{
  let job=null;
  const near=()=>walker&&walker.ground&&!walker.chute&&!Combat.down&&City.depots.find(d=>Math.hypot(walker.x-d.x,walker.z-d.z)<5&&walker.groundY<2);
  function hint(){
   let d=near();if(!d)return '';
   if(job)return job.to===d?'HAND OVER PARCEL':'';
   return 'START EXPRESS DELIVERY';
  }
  function end(){job=null;if(mission){mission.delivery=null;Missions.setWaypoint(mission,player(),null);}}
  function interactDepot(){
   let d=near();if(!d)return false;
   if(job){
    if(d===job.to){
     let t=job.elapsed,key='relay:'+job.id,amount=650+Math.floor(job.left*2),record=BestTimes.record(key,Math.max(.1,t));
     end();wallet.awardMode(amount,3,240,key,amount);EngineAudio.cue('completed',settings.effectsVolume);
     Fever.callout('DELIVERED +$'+amount+' · ◆3','good',t.toFixed(1)+' s · BEST '+record.best.toFixed(1)+' s');
    }else{return false;}
    return true;
   }
   if(!mission.suspended||Ops.active||isAnyRaceActive()||mission.gameMode!=='free'){
    Fever.callout('USE FREE ROAM','hot','END OTHER JOBS FIRST');return true;
   }
   let i=City.depots.indexOf(d),j=(i+1+Math.floor(Math.random()*3))%4,to=City.depots[j];
   Missions.setWaypoint(mission,walker,to);if(!Number.isFinite(mission.route?.remaining)){end();return true;}
   job=mission.delivery={id:i+'-'+j,to,left:Math.ceil(mission.route.remaining/23)+70,elapsed:0};
   Fever.callout('EXPRESS · '+to.name,'cyan','W TO VEHICLE · E TO BOARD · DELIVER ON FOOT');return true;
  }
  function tick(dt){
   if(!job)return;
   if(Combat.dead||Ops.active||isAnyRaceActive()||mission.gameMode!=='free'||job.left<=dt){let why=job.left<=dt?'EXPRESS · TIME UP':'EXPRESS JOB ENDED';end();Fever.callout(why,'hot');return;}
   job.elapsed+=dt;job.left-=dt;
   if(walker){mission.navTick-=dt;if(mission.navTick<=0){mission.navTick=.4;
    if(Navigation.deviated(mission.route,walker))mission.route=Navigation.route(walker,job.to);
    else Navigation.progress(mission.route,walker);
   }}
  }
  return {tick,end,hint,interactDepot,get active(){return job;}};
 })();
 let lastRaceLaunch=null;
 function cancelTimeTrial(){if(mission&&mission.gameMode==='time_trial'){mission.gameMode='free';mission.suspended=true;mission.finished=false;mission.target=null;mission.phase='pickup';mission.route=null;mission.ttCountdown=0;}}
 function abortAllRaces(){
  if(StreetRace.active)StreetRace.cancel();
  if(Ops.active&&(Ops.active.type==='race'||Ops.active.type==='rush'))Ops.reset();
  if(Courier.active)Courier.end();
  cancelTimeTrial();lastRaceLaunch=null;syncRushHud();root.dataset.racing='off';
  RaceProps.clear();HUD.hide('raceHud',true);HUD.hide('raceCount',true);
 }
 function isTimeTrialRacing(){return !!(mission&&mission.gameMode==='time_trial'&&!mission.finished&&RaceProps.active&&RaceProps.active.spec.id==='time_trial');}
 function syncRushHud(){
  const rs=(typeof Ops!=='undefined'&&Ops.rushState)?Ops.rushState():null,on=!!(rs&&rs.started);
  if(root.dataset.rush!==(on?'on':'off'))root.dataset.rush=on?'on':'off';
  HUD.hide('rushHud',!on);if(!on)return;
  HUD.txt('rhScore',rs.score.toLocaleString('en-US'));HUD.txt('rhMultV','×'+rs.mult);
  HUD.w('rhMultFill',rs.mult>1?Math.min(100,rs.mT/8*100):0);
  HUD.cls('rhMult','hot',rs.mult>=3);HUD.cls('rhMult','max',rs.mult>=5);
  let sec=Math.max(0,Math.ceil(rs.t));HUD.txt('rhTimeV',Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'));
  HUD.cls('rhTime','low',sec<=10);
  HUD.w('rhBarFill',Math.min(100,rs.score/3000*100));
  HUD.txt('rhTier',rs.score>=3000?'GOLD SECURED':rs.score>=1800?'NEXT · GOLD 3000':rs.score>=900?'NEXT · SILVER 1800':'NEXT · BRONZE 900');
 }
 function isAnyRaceActive(excludeTT=false){return !!(StreetRace.active||(Ops.active&&Ops.active.type==='race')||(!excludeTT&&isTimeTrialRacing()));}
 function isRaceCountdown(){return !!((StreetRace.active&&StreetRace.active.countdown>0)||(Ops.active&&Ops.active.type==='race'&&Ops.active.stage==='count')||(isTimeTrialRacing()&&(mission.ttCountdown||0)>0));}
 window.__uhRaceGreen=()=>isAnyRaceActive();
 window.__uhRaceOverlay=()=>{
  if(StreetRace.active)return RaceProps.overlayInfo(StreetRace.active.cp+1,StreetRace.active.racers);
  if(Ops.active&&Ops.active.type==='race'&&Ops.active.stage!=='grid')return RaceProps.overlayInfo(Ops.active.pi,Ops.active.racers);
  if(isTimeTrialRacing())return RaceProps.overlayInfo((mission.cpIndex||0)+1,[]);
  return null;
 };
 window.__uhRaceTarget=()=>{
  if(StreetRace.active)return StreetRace.active.circ.pts[StreetRace.active.cp]||null;
  if(Ops.active&&Ops.active.type==='race'&&Ops.active.stage==='race'){let p=Ops.COURSES[Ops.active.ci].pts[Math.min(Ops.COURSES[Ops.active.ci].pts.length-1,Ops.active.pi)];return p?{x:p[0],z:p[1]}:null;}
  if(isTimeTrialRacing()&&mission.target)return mission.target;
  return null;
 };
 window.__uhMarkers=()=>{let m=[...Ops.markers(),...HealHub.markers(),...VehicleCare.markers(),...SpeedTraps.markers(),...StreetRace.markers(),...Empire.markers(),...AirOps.markers()];if(Companion.active&&Companion.ally&&!Companion.riding)m.push({x:Companion.ally.x,z:Companion.ally.z,col:'#39ff65',letter:'C',pulse:false});if(police&&police.stars>0)for(let pc of Wanted.PRECINCTS)m.push({x:pc.x,z:pc.z,col:'#1a8cff',letter:'P',pulse:false});if(startSel&&(pickStart||mode==='MENU'||(mode==='MAP'&&mapFrom==='MENU')))m.push({x:startSel.x,z:startSel.z,col:'#39ff65',letter:'A',pulse:true});return m;};
 window.__uhRadar=()=>{let me=Combat.who();return Combat.enemies.filter(e=>e.state!=='dead'&&Math.hypot(e.x-me.x,e.z-me.z)<(mode==='MAP'?600:170)).map(e=>({x:e.x,z:e.z,alert:e.state==='combat'}));};
 const CAMS=[
  ['ELEVATED',8.9,5.65,.60],['FAR',11.2,4.9,.70],['HOOD']
 ];
 const CAM_HOOD=2;
 let camMode=0,camYaw=null,camLead=0;
 function cycleCamera(){
  if(walker){walker.wide=!walker.wide;if(mission)Missions.notify(mission,'CAMERA: '+(walker.wide?'CHARACTER FAR':'CHARACTER NEAR'),'good');return;}
  camMode=(camMode+1)%CAMS.length;camera=null;
  if(mission)Missions.notify(mission,'CAMERA: '+CAMS[camMode][0],'good');
 }
 const wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a));

 function desiredCamera(dt=1/60){
  if(walker)return Pedestrian.camera(walker,Combat.down);
  const m=CAMS[camMode].map((v,i)=>(i===1||i===2)?v*(settings.camDist||1):v),y0=s.y||arcade?.y||0,spd=Math.abs(s.actual||0),cl=Vehicles.classes[s.classId],am=cl&&cl.air?(cl.id==='airliner'?3.4:cl.cat==='jet'?2.7:cl.cat==='heli'?2.0:2.3):cl&&cl.tank?1.35:1;
  if(camYaw===null||!camera)camYaw=s.yaw;
  let slipAng=Math.atan2(s.slip||0,Math.max(2,Math.abs(s.v)));
  let tgt=s.yaw-slipAng*.55+(s.yawRate||0)*.10,rate=(camMode===CAM_HOOD)?18:(spd>3?5.2:3.2);
  camYaw+=wrapA(tgt-camYaw)*(1-Math.exp(-Math.min(dt,.1)*rate));
  let sin=Math.sin(camYaw),cos=Math.cos(camYaw);
  let baseCam;
  if(camMode===CAM_HOOD)baseCam={target:[s.x-sin*46,1.10+y0,s.z-cos*46],anchor:[s.x,1.35+y0,s.z],desired:[s.x-sin*(cl&&cl.air?-cl.length*.12:1.32),(cl&&cl.air?cl.height*.78:1.26)+y0,s.z-cos*(cl&&cl.air?-cl.length*.12:1.32)],free:true};
  else{
   camLead+=(Math.min(1,spd/30)-camLead)*(1-Math.exp(-dt*2.5));
   let dist=m[1]*am+Math.min(1.9,spd/22)*m[3]*1.6,h=m[2]*(am>1?1+am*.3:1)+Math.min(.85,spd/45),look=3.3+spd*.095*camLead+m[3]*2;
   baseCam={target:[s.x-sin*look,1.18+y0,s.z-cos*look],anchor:[s.x,1.45+y0,s.z],desired:[s.x+sin*dist,h+y0,s.z+cos*dist]};
  }
  let dbB=Combat.dbBlend;
  if(dbB>0.01){
   let aimYaw=s.yaw+Combat.dbYawOff,as=Math.sin(aimYaw),ac=Math.cos(aimYaw),sgn=Combat.dbSide||-1;
   let dbDist=5.8*(settings.camDist||1),dbH=2.35+y0;
   let sideX=Math.cos(s.yaw)*sgn*1.55,sideZ=-Math.sin(s.yaw)*sgn*1.55;
   let dbEye=[s.x+sideX+as*dbDist,dbH,s.z+sideZ+ac*dbDist];
   let dbAt=[s.x+sideX-as*34,1.38+y0,s.z+sideZ-ac*34];
   return {
    target:baseCam.target.map((v,i)=>v+(dbAt[i]-v)*dbB),
    anchor:baseCam.anchor,
    desired:baseCam.desired.map((v,i)=>v+(dbEye[i]-v)*dbB),
    free:false
   };
  }
  return baseCam;
 }

 let camPull=1;
 function cameraProbe(a,b){
  let best=1;
  for(let i=1;i<=12;i++){
   let t=i/12,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+(b[2]-a[2])*t;
   if(Physics.nearby(world.boxes,x,z,1).some(q=>!(q.length>=6&&(y>=q[5]||y<=q[4]))&&x>q[0]-.28&&x<q[2]+.28&&z>q[1]-.28&&z<q[3]+.28)){best=Math.max(.18,(i-1.5)/12);break;}
  }
  return best;
 }
 function applyProbe(a,b,best){
  let res=[a[0]+(b[0]-a[0])*best,a[1]+(b[1]-a[1])*best,a[2]+(b[2]-a[2])*best];
  let th=Terrain.height(res[0],res[2])+0.85;if(res[1]<th)res[1]=th;
  return res;
 }

 function gameplayCamera(dt){
  let {target,anchor,desired,free}=desiredCamera(dt);
  if(!free){
   let hitT=cameraProbe(anchor,desired);
   camPull+=(hitT-camPull)*(1-Math.exp(-Math.min(dt,.1)*(hitT<camPull?22:4.8)));
   desired=applyProbe(anchor,desired,camPull);
  }else camPull=1;
  if(!camera)camera={eye:desired,at:target};
  let d=Math.min(dt,.1),a=1-Math.exp(-d*(free?34:11)),b=1-Math.exp(-d*(free?34:15));
  camera.eye=free?desired:[camera.eye[0]+(desired[0]-camera.eye[0])*a,camera.eye[1]+(desired[1]-camera.eye[1])*a,camera.eye[2]+(desired[2]-camera.eye[2])*a];
  camera.at=[camera.at[0]+(target[0]-camera.at[0])*b,camera.at[1]+(target[1]-camera.at[1])*b,camera.at[2]+(target[2]-camera.at[2])*b];
  return camera;
 }

 function showFareToast(rew){
  if(!rew)return;
  let tipTxt=rew.tipPct?` · SPEED TIP +${rew.tipPct}%`:'';
  $('ftHeader').textContent='🏁 '+(rew.destination||'DELIVERY COMPLETE').toUpperCase();
  $('ftTotal').textContent='+$'+(rew.total||0).toLocaleString('en-US');
  $('ftSub').textContent=`BASE $${rew.fare||0}${tipTxt} · +${rew.xp||0} XP`;
  HUD.hide('fareToast',false);fareToastUntil=worldTime+2.6;
 }
 function checkAffordableRide(){
  let a=wallet.state;
  let next=Vehicles.classes.filter(v=>v.price>0&&!a.ownedVehicles.includes(v.id)).sort((x,y)=>x.price-y.price)[0];
  if(next&&a.coins>=next.price&&lastNotifiedRideId!==next.id){
   lastNotifiedRideId=next.id;
   $('unlockToast').textContent=`★ NEW RIDE AFFORDABLE IN GARAGE: ${next.name} ($${next.price.toLocaleString('en-US')})`;
   HUD.hide('unlockToast',false);unlockToastUntil=worldTime+4.5;
   EngineAudio.cue('level',settings.effectsVolume);
  }
 }
 function updateMenuStats(){
  let a=wallet.state,lv=Missions.level(a.xp),lo=Missions.threshold(lv),hi=Missions.threshold(lv+1);
  $('menuLevel').textContent='LV. '+lv;
  $('menuXpText').textContent=(a.xp-lo)+' / '+(hi-lo)+' XP';
  $('menuXpFill').style.width=((a.xp-lo)/(hi-lo)*100)+'%';
  $('menuCoins').textContent=a.coins.toLocaleString('en-US');
  $('menuDiamonds').textContent=a.diamonds.toLocaleString('en-US');
  let totalAch=Missions.ACH_DEFS.length+Combat.ACH.length;
  let doneAch=a.achievements.length+Combat.P.ach.length;
  let mb=$('menuAchBadge');if(mb)mb.textContent=doneAch+' / '+totalAch;
  let eq=Vehicles.byId(a.equippedVehicle);
  $('menuVehicleName').textContent=eq.name;
  $('menuEnvLabel').textContent=(settings.perf?'ULTRA·PERF':'ULTRA')+(settings.pbr?' PBR':'')+' • HARBOUR METROPOLIS';
 }

 function modeTo(next){
  if(arcade&&mode==='PLAYING'&&next!=='PLAYING'){Arcade.flush(arcade,wallet);wallet.flush();arcade.boost=false;Combat.setDriveBy(false);Combat.setFire(false);HealHub.close();Phone.close();FocusFX.setHeld(false);GamepadInput.clearTouch();let kn=$('tpKnob');if(kn)kn.style.transform='translateX(0px)';}
  focusKey=false;rmbDown=false;Combat.P.charge=0;mode=next;root.dataset.mode=next;k={};held.clear();Combat.setFire(false);if(next!=='MAP'){pickStart=false;root.classList.remove('pickStart');let h=document.querySelector('.mapHint');if(h&&h.textContent.indexOf('Hover')<0)h.textContent='Hover to preview a pin and see distance · Click to set a cyan GPS waypoint · Drag to pan · Scroll to zoom';}jumpQueued=false;hornHeld=false;EngineAudio.horn(false);acc=0;last=0;
  $('menu').hidden=next!=='MENU';$('hud').hidden=next!=='PLAYING';$('pause').hidden=next!=='PAUSED';
  $('settings').hidden=next!=='SETTINGS';$('error').hidden=next!=='ERROR';$('mapScreen').hidden=next!=='MAP';
  $('profileScreen').hidden=next!=='PROFILE';$('garageScreen').hidden=next!=='GARAGE';
  $('modesScreen').hidden=next!=='MODES';$('rewardScreen').hidden=next!=='REWARD';$('photoUi').hidden=next!=='PHOTO';$('helpScreen').hidden=next!=='HELP';
  if($('raceBrief'))$('raceBrief').hidden=next!=='RACE_BRIEF';
  if(next==='MENU')updateMenuStats();
  if(next==='GARAGE')renderGarageUI();
  if(next==='MODES')renderModesUI();
  if(next==='MAP')MissionUI.full(player(),mission||Missions.create(),traffic,police);
  if(next==='PLAYING')canvas.focus({preventScroll:true});
  EngineAudio.update(0,0,next==='PLAYING',settings.volume,settings.muted,settings.engineVolume);
 }

 function renderGarageUI(){
  let a=wallet.state;
  $('garageCoins').textContent=a.coins.toLocaleString('en-US');
  $('garageDiamonds').textContent=a.diamonds.toLocaleString('en-US');
  let list=$('garageList');list.innerHTML='';
  let matchCat=v=>{
   if(garageFilter==='owned')return a.ownedVehicles.includes(v.id);
   if(garageFilter==='cars')return ['taxi','hatch','sedan','suv','pickup','van','buggy','muscle','sport'].includes(v.cat);
   if(garageFilter==='super')return v.cat==='super'||v.vClass==='S';
   if(garageFilter==='bikes')return v.isMoto;
   if(garageFilter==='air')return v.air;
   if(garageFilter==='special')return v.isPolice||v.isMilitary||v.tank||v.id==='ambulance';
   return true;
  };
  let q0=garageQuery.trim().toLowerCase();
  Vehicles.classes.forEach((v,idx)=>{
   if(!matchCat(v))return;
   if(q0&&!v.name.toLowerCase().includes(q0)&&!v.cat.toLowerCase().includes(q0))return;
   let owned=a.ownedVehicles.includes(v.id),equipped=a.equippedVehicle===v.id;
   let btn=document.createElement('button');btn.className='gItem'+(idx===garageIdx?' selected':'');
   let priceStr=v.gemPrice?('◆ '+v.gemPrice):('$ '+v.price.toLocaleString('en-US'));
   let tag=equipped?'<span class="tag equipped">EQUIPPED</span>':owned?'<span class="tag owned">OWNED</span>':`<span class="tag">${priceStr}</span>`;
   btn.innerHTML=`<div><strong>${v.name}</strong><small>CLASS ${v.vClass} · ${v.cat.toUpperCase()}</small></div>${tag}`;
   btn.onclick=()=>{garageIdx=idx;renderGarageUI();};
   list.appendChild(btn);
  });

  let v=Vehicles.classes[garageIdx]||Vehicles.classes[0];
  let owned=a.ownedVehicles.includes(v.id),equipped=a.equippedVehicle===v.id;
  let ef=Vehicles.effectiveStats(garageIdx,a.upgrades);
  $('gVehName').textContent=v.name;$('gVehClass').textContent='CLASS '+v.vClass;
  $('gVehCat').textContent=v.cat==='plane'?'FLYABLE AIRCRAFT (OR STEAL AT AIRPORT)':v.cat==='jet'?'STEALTH FIGHTER JET (OR RAID MILITARY BASE)':v.cat==='heli'?'ATTACK HELICOPTER (OR RAID MILITARY BASE)':v.tank?'MAIN BATTLE TANK (F: 120MM CANNON)':v.isMoto?'MOTORCYCLE (LEAN PHYSICS)':v.isPolice?'HARBOUR POLICE UNIT':v.isMilitary?'MILITARY ARMOUR':v.cat.toUpperCase()+' CLASS';

  $('barSpeed').style.width=(ef.bars.topSpeed/340*100)+'%';$('valSpeed').textContent=ef.bars.topSpeed;
  $('barAccel').style.width=ef.bars.accel+'%';$('valAccel').textContent=ef.bars.accel;
  $('barBrake').style.width=ef.bars.brakes+'%';$('valBrake').textContent=ef.bars.brakes;
  $('barHandle').style.width=ef.bars.handling+'%';$('valHandle').textContent=ef.bars.handling;
  
  $('barNitro').style.width=ef.bars.nitro+'%';$('valNitro').textContent=ef.bars.nitro;

  let actBtn=$('gActionBtn');
  if(equipped){$('gPriceLine').textContent='CURRENTLY EQUIPPED';actBtn.textContent='EQUIPPED ✓';actBtn.disabled=true;}
  else if(owned){
   $('gPriceLine').textContent='IN YOUR GARAGE';actBtn.textContent='EQUIP VEHICLE';actBtn.disabled=false;
   actBtn.onclick=()=>{wallet.equipVehicle(v.id);applyEquippedToLive();renderGarageUI();};
  }else{
   let costText=v.gemPrice?('◆ '+v.gemPrice+' DIAMONDS'):('$ '+v.price.toLocaleString('en-US')+' COINS');
   $('gPriceLine').textContent='PRICE: '+costText;actBtn.textContent='BUY '+costText;actBtn.disabled=false;
   actBtn.onclick=()=>{
    if(wallet.buyVehicle(v)){EngineAudio.cue('completed',settings.effectsVolume);applyEquippedToLive();renderGarageUI();}
    else{$('gPriceLine').textContent='INSUFFICIENT FUNDS!';EngineAudio.cue('failed',settings.effectsVolume);}
   };
  }
  $('gDriveBtn').onclick=()=>{
   if(owned)wallet.equipVehicle(v.id);
   if(garageFrom==='PAUSED'){applyEquippedToLive();modeTo('PLAYING');}
   else begin(mission&&!['street_race','time_trial'].includes(mission.gameMode)?mission.gameMode:'career');
  };

  $('tabUpgrades').classList.toggle('active',garageTab==='upgrades');
  $('tabPaint').classList.toggle('active',garageTab==='paint');
  $('tabWheels').classList.toggle('active',garageTab==='wheels');
  $('tabNeon').classList.toggle('active',garageTab==='neon');
  $('gPanelUpgrades').hidden=garageTab!=='upgrades';
  $('gPanelPaint').hidden=garageTab!=='paint';
  $('gPanelWheels').hidden=garageTab!=='wheels';
  $('gPanelNeon').hidden=garageTab!=='neon';

  let uWrap=$('gPanelUpgrades');uWrap.innerHTML='';
  const statDefs=[['engine','ENGINE'],['accel','ACCEL'],['brakes','BRAKES'],['handling','HANDLING'],['nitro','NITRO']];
  let u=a.upgrades[v.id]||{};
  for(let [key,lbl] of statDefs){
   let lv=u[key]||0,cost=wallet.upgradeCost(v.id,key);
   let card=document.createElement('button');card.className='upCard';
   card.innerHTML=`<strong>${lbl}</strong><small>LV. ${lv}/5</small><b>${lv>=5?'MAXED':owned?('$ '+cost):'OWN FIRST'}</b>`;
   card.disabled=!owned||lv>=5;
   card.onclick=()=>{
    if(wallet.upgradeStat(v.id,key)){EngineAudio.cue('completed',settings.effectsVolume);applyEquippedToLive();renderGarageUI();}
    else EngineAudio.cue('failed',settings.effectsVolume);
   };
   uWrap.appendChild(card);
  }
  let pWrap=$('gPanelPaint');pWrap.innerHTML='';
  let curPaint=a.paints[v.id]||'default';
  for(let p of Vehicles.PAINTS){
   let sw=document.createElement('button');sw.className='paintSwatch'+(curPaint===p.id?' active':'');
   sw.style.background='#'+(p.hex||v.color);sw.title=owned?p.name:(p.name+' (Own vehicle first)');
   sw.disabled=!owned;sw.style.opacity=owned?'1':'.45';
   sw.onclick=()=>{if(!owned)return;wallet.setPaint(v.id,p.id);renderGarageUI();};
   pWrap.appendChild(sw);
  }
  let wWrap=$('gPanelWheels');wWrap.innerHTML='';
  let curWh=a.wheels[v.id]||0;
  Taxi.WHEEL_STYLES.forEach((ws,idx)=>{
   let b=document.createElement('button');b.className='upCard';b.style.borderColor=curWh===idx?'var(--gold)':'';
   b.innerHTML=`<strong>${ws.name}</strong><small>${!owned?'OWN FIRST':curWh===idx?'EQUIPPED':'SELECT'}</small>`;
   b.disabled=!owned;
   b.onclick=()=>{if(!owned)return;wallet.setWheels(v.id,idx);renderGarageUI();};
   wWrap.appendChild(b);
  });
  let nWrap=$('gPanelNeon');nWrap.innerHTML='';
  let curNeon=(a.underglows&&a.underglows[v.id])||'off';
  for(let ns of Vehicles.NEON_STYLES){
   let sw=document.createElement('button');sw.className='paintSwatch'+(curNeon===ns.id?' active':'');
   sw.style.background=ns.hex?('#'+ns.hex):'#182330';sw.title=owned?ns.name:(ns.name+' (Own vehicle first)');
   sw.disabled=!owned;sw.style.opacity=owned?'1':'.45';
   sw.onclick=()=>{if(!owned)return;wallet.setUnderglow(v.id,ns.id);EngineAudio.cue('coin',settings.effectsVolume*.5);renderGarageUI();};
   nWrap.appendChild(sw);
  }
 }

 function applyEquippedToLive(){
  if(!s)return;
  let eq=Vehicles.byId(wallet.state.equippedVehicle);
  if(s.id==='player-primary'){
   Vehicles.configure(s,eq.index,wallet.state.upgrades);
   if(eq.air)Air.init(s);else{s.fly=false;s.sp=0;s.thr=0;s.pitchA=0;s.rollA=0;s.vs=0;}
   if(arcade){arcade.capacity=s.nitro;arcade.nitro=Math.min(arcade.capacity,arcade.nitro);}
  }
 }

 function renderModesUI(){
  let grid=$('modesGrid');grid.innerHTML='';
  for(let md of Missions.MODES){
   let best=wallet.state.modeBests[md.id];
   let card=document.createElement('button');card.className='modeCard';
   card.innerHTML=`<div class="modeCardTop"><strong>${md.name}</strong><span>${md.badge}</span></div><p>${md.desc}</p><small>${best?('BEST SCORE: '+best):'READY TO PLAY'}</small>`;
   card.onclick=()=>begin(md.id);grid.appendChild(card);
  
  }
  let express=document.createElement('button');express.className='modeCard';express.id='expressPlay';
  express.innerHTML='<div class="modeCardTop"><strong>EXPRESS COURIER</strong><span>12 ROUTES</span></div><p>Pick up a parcel inside a depot. Drive to the next hall and hand it over on foot with E.</p><small>START IN A RANDOM DEPOT</small>';
  express.onclick=()=>begin('free',City.depots[Math.floor(Math.random()*4)]);grid.prepend(express);
 }

 function showRewardModal(rew){
  if(!rew)return;
  document.querySelector('.rewardLaurel').textContent=/TIME UP|BUSTED/.test(rew.title)?'SESSION ENDED':'★ EVENT COMPLETE ★';
  $('rewTitle').textContent=rew.title||'TAXI DELIVERY';
  $('rewDest').textContent=rew.destination||'Harbour Metropolis';
  {let pe=$('rewBest');if(pe){let pb=rew.pb;if(pb&&pb.best>0){pe.hidden=false;pe.classList.toggle('isNew',!!pb.isNew);
    pe.children[0].textContent=pb.isNew?(pb.prev?'★ NEW PERSONAL BEST':'★ PERSONAL BEST SET'):'PERSONAL BEST';
    pe.children[1].textContent=pb.best.toFixed(1)+' s';
    pe.children[2].textContent=pb.isNew?(pb.prev?'was '+pb.prev.toFixed(1)+' s · '+(pb.prev-pb.best).toFixed(1)+' s faster':'first time on the board'):'this run '+pb.time.toFixed(1)+' s · +'+(pb.time-pb.best).toFixed(1)+' s off your best';
   }else pe.hidden=true;}}
  $('rewBase').textContent='$ '+(rew.fare||0);
  $('rewNear').textContent='$ '+(rew.nearMiss||0);
  $('rewTime').textContent='$ '+(rew.timeBonus||0);
  $('rewSkill').textContent='$ '+((rew.driftBonus||0)+(rew.stuntBonus||0));
  $('rewTotal').textContent='$ '+(rew.total||0);
  $('rewDiamonds').textContent='◆ '+(rew.diamonds||0);
  $('rewXp').textContent='+'+(rew.xp||0)+' XP';
  let lv=Missions.level(wallet.state.xp),lo=Missions.threshold(lv),hi=Missions.threshold(lv+1);
  $('rewXpBar').style.width=((wallet.state.xp-lo)/(hi-lo)*100)+'%';
  if(rew.achievements&&rew.achievements.length){
   $('rewAch').hidden=false;$('rewAch').textContent='🏆 ACHIEVEMENT UNLOCKED: '+rew.achievements.map(x=>x.replaceAll('_',' ').toUpperCase()).join(', ');
  }else $('rewAch').hidden=true;
  modeTo('REWARD');
 }

 let crowdIndex=0,crowdDebt=0;
 function placeCitizen(i,me,initial){
  for(let a=0;a<8;a++){
   let axis=(i+a)%2,along=(Math.random()-.5)*192,side=Math.random()<.5?1:-1;
   let road=City.axes.reduce((u,v)=>Math.abs(v-(axis?me.z:me.x))<Math.abs(u-(axis?me.z:me.x))?v:u);
   let x=axis?me.x+along:road+side*16.1,z=axis?road+side*16.1:me.z+along;
   if(City.axes.some(v=>Math.abs(v-(axis?x:z))<16)||Math.hypot(x-me.x,z-me.z)<(initial?9:45))continue;
   let p=Pedestrian.spawn(x,z,0);
   if(p.groundY<0||Pedestrian.blocked(x,z,world.boxes,vehicles,null,p.groundY))continue;
   return Object.assign(p,{axis,dir:side,pace:.85+Math.random()*.85,wait:0});
  }
  return null;
 }
 function spawnCitizens(){return Array.from({length:26},(_,i)=>placeCitizen(i,s,true)).filter(Boolean);}
 function updateCitizens(dt){
  crowdDebt+=dt;if(crowdDebt<.032)return;dt=crowdDebt;crowdDebt=0;const me=player(),cars=[...vehicles,...traffic.cars,me];
  if(citizens.length<26){let p=placeCitizen(crowdIndex++,me,false);if(p)citizens.push(p);}
  for(let i=0;i<citizens.length;i++){
   let p=citizens[i],dist=Math.hypot(me.x-p.x,me.z-p.z);
   if(dist>115){if(i===crowdIndex%citizens.length)citizens[i]=placeCitizen(i,me,false)||p;continue;}
   if(p.wait>0){p.wait-=dt;continue;}
   let panic=dist<11&&Math.abs(me.actual)>6;
   if(panic)p.dir=(p.axis?p.x-me.x:p.z-me.z)>0?1:-1;
   let speed=panic?3.8:p.pace,inc=p.dir*speed*dt,x=p.x+(p.axis?inc:0),z=p.z+(p.axis?0:inc);
   if(City.axes.some(v=>Math.abs(v-(p.axis?x:z))<14.9)||Pedestrian.blocked(x,z,world.boxes,cars,null,p.groundY)){
    p.dir*=-1;p.actual=0;p.wait=.4+Math.random()*1.5;
   }else{p.x=x;p.z=z;p.groundY=Terrain.surface(x,z,p.groundY)+.18;p.actual=speed;p.phase+=dt*speed*4;}
   p.yaw=p.axis?-p.dir*Math.PI/2:p.dir>0?Math.PI:0;p.animSpeed=p.actual;p.state=p.actual?'walk':'idle';
  }
  crowdIndex++;
 }















 function begin(gameMode='career',depot=null){
  let pinned=mode==='MENU'&&gameMode==='free'&&!mission?.delivery?mission?.customWaypoint:null;
  if(Courier.active)Courier.end();
  abortAllRaces();
  if(gameMode===true)gameMode='free';if(gameMode===false)gameMode='career';
  walker=null;footState={stamina:100,exhausted:false,distance:0,hp:100};interactionCooldown=0;survivalPayClock=0;
  root.dataset.activity='drive';
  if(arcade)Arcade.flush(arcade,wallet);
  arcade=Arcade.init(world.boxes);
  particles.length=0;_sCount=0;adaptiveScale=1;effectCooldown=shakeTime=0;Fever.reset();shells.length=0;baseAlarm=false;airAlarm=false;Combat.resetRun();Gangs.reset();Companion.reset();Phys.reset();Wanted.cleanup();Ops.reset();HealHub.close();SpeedTraps.reset();StreetRace.cancel();Phone.close();FocusFX.reset();AirOps.reset();PoliceChopper.reset();SmoothSim.clear();camPull=1;
  s=Physics.spawn();
  if(startSel){let v=validateStart(startSel.x,startSel.z,startSel.yaw);if(v.ok){s.x=v.x;s.z=v.z;s.yaw=v.yaw;s.y=s.groundY=Terrain.surface(v.x,v.z,0);}}
  let eq=Vehicles.byId(wallet.state.equippedVehicle);
  if(gameMode==='survival'&&eq.air)eq=Vehicles.classes[0];
  if(depot){s.x=depot.x;s.z=depot.z-18;s.y=s.groundY=Terrain.surface(s.x,s.z,0);s.yaw=0;if(eq.air||eq.tank)eq=Vehicles.classes[0];}
  vehicles=Vehicles.create(world.boxes,s,eq.index,wallet.state.upgrades);
  arcade.capacity=s.nitro;arcade.nitro=s.nitro;
  citizens=spawnCitizens();wallet.useVehicle(eq.id);
  camera=null;camYaw=s.yaw;wheelAngle=0;
  police=Police.create();if(gameMode==='survival')Police.addHeat(police,180,null);
  traffic=Traffic.create((Math.random()*4294967295)>>>0,s,world.boxes,settings.density,vehicles.filter(c=>c!==s));
  traffic.parked=vehicles.filter(c=>c!==s);
  mission=Missions.create(Math.random,gameMode);
  if(pinned)Missions.setWaypoint(mission,s,pinned);
  if(!['free','survival','drift_challenge','stunt_challenge','street_race'].includes(gameMode))Missions.offer(mission,s);
  for(let c of world.chunks)if(Math.hypot(c.x-s.x,c.z-s.z)<190)chunkUpload(c,true);
  lastRaceLaunch=null;RaceProps.clear();
  SmoothSim.capture();MissionUI.reset();EngineAudio.start();modeTo('PLAYING');
  if(gameMode==='street_race')RaceBrief.open('street','downtown_loop','MODES');
  else if(gameMode==='time_trial')RaceBrief.open('timetrial','time_trial','MODES');
  Missions.notify(mission,'MODE: '+Missions.MODES.find(x=>x.id===gameMode).name+'','good');
  if(depot){
   walker=Pedestrian.spawn(depot.x,depot.z,0);root.dataset.activity='walk';traffic.parked=vehicles.slice();
   camera=null;SmoothSim.clear();Courier.interactDepot();
  }
 }

 function feedback(t,kind){if(mission)Missions.notify(mission,t,kind==='failed'?'bad':'good');EngineAudio.cue(kind,settings.effectsVolume);}

 function reset(){
  if(!walker&&isAnyRaceActive()){
   let sp=StreetRace.active?StreetRace.active.spec:(Ops.active&&Ops.active.type==='race'?Ops.active.spec:(RaceProps.active?RaceProps.active.spec:null));
   if(isRaceCountdown())return;
   let cpIdx=StreetRace.active?StreetRace.active.cp:(Ops.active&&Ops.active.type==='race'?Math.max(0,(Ops.active.pi||1)-1):(mission?.cpIndex||0));
   if(sp&&sp.pts&&sp.pts.length>=2){
    let a=sp.pts[Math.min(sp.pts.length-2,Math.max(0,cpIdx))],b=sp.pts[Math.min(sp.pts.length-1,Math.max(1,cpIdx+1))];
    let ny=Terrain.surface(a.x,a.z,0),yaw=Math.atan2(-(b.x-a.x),-(b.z-a.z));
    if(arcade){arcade.y=ny;arcade.vy=arcade.pitch=0;arcade.flight=arcade.drift=arcade.approach=null;}
    Object.assign(s,{x:a.x,z:a.z,y:ny,groundY:ny,yaw,v:0,actual:0,steer:0,slip:0,sIn:0,slideX:0,slideZ:0,impactSpin:0,hit:0,raceBoostT:0});
    camera=null;camYaw=yaw;wheelAngle=0;Fever.callout('RESET TO CHECKPOINT','cyan');return;
   }
  }
  if(Vehicles.classes[s.classId]?.air&&!walker){Air.restore(s);return;}
  if(walker){let q=Navigation.nearest(walker);if(q){let ny=Terrain.surface(q.x,q.z,0);Object.assign(walker,{x:q.x,z:q.z,groundY:ny,y:0,vx:0,vz:0,actual:0,v:0});camera=null;}return;}
  let q=Navigation.nearest(s);if(!q)return;
  let ny=Terrain.surface(q.x,q.z,0);
  if(arcade){arcade.y=ny;arcade.vy=arcade.pitch=0;arcade.flight=arcade.drift=arcade.approach=null;arcade.combo=arcade.comboTime=0;}
  Object.assign(s,{x:q.x,z:q.z,y:ny,groundY:ny,v:0,actual:0,steer:0,slip:0,sIn:0,slideX:0,slideZ:0,impactSpin:0,hit:0});
  if(s.hp<=0)s.hp=Math.round(s.maxHp*.5);
  camera=null;wheelAngle=0;Missions.notify(mission,'VEHICLE RECOVERED TO NEAREST ROAD','info');
 }

 function interact(){
  if(interactionCooldown>0)return;
  if(Combat.down){Combat.payRevive();interactionCooldown=.3;return;}
  if(Combat.dead)return;
  if(walker&&Courier.interactDepot()){interactionCooldown=.4;return;}
  if(walker&&(Ops.interact()||HealHub.interact())){interactionCooldown=.3;return;}
  if(walker){let pr=Empire.nearProp(walker,11);if(pr&&!Empire.isOwned(pr.id)){let r0=Empire.buy(pr.id);if(!r0.ok)Fever.callout(r0.reason,'hot');interactionCooldown=.35;return;}}
  if(walker){
   if(!walker.ground)return;
   let c=Vehicles.nearest(walker,vehicles,world.boxes);
   if(!c){feedback('MOVE CLOSER TO A VEHICLE','failed');return;}
   footState={stamina:walker.stamina,exhausted:walker.exhausted,distance:walker.distance,hp:walker.hp};
   s=c;walker=null;Combat.setFire(false);root.dataset.activity='drive';traffic.parked=vehicles.filter(p=>p!==s);
   arcade.capacity=Vehicles.effectiveStats(s.classId,wallet.state.upgrades).capacity;
   arcade.nitro=Math.min(arcade.capacity,s.nitro??arcade.capacity);
   arcade.boost=false;arcade.exhausted=false;arcade.y=s.y||Terrain.surface(s.x,s.z,0);arcade.vy=arcade.pitch=0;
   arcade.flight=arcade.drift=null;arcade.combo=arcade.comboTime=0;
   s.v=s.actual=s.slideX=s.slideZ=s.steer=s.slip=s.sIn=0;
   if(!Vehicles.classes[s.classId].hidden)wallet.useVehicle(Vehicles.classes[s.classId].id);
   if(Vehicles.classes[s.classId].air){if(s.sp===undefined)Air.init(s);if(!s.fly){s.sp=0;s.thr=0;}}
   feedback('BOARDED · '+Vehicles.classes[s.classId].name,'pickup');interactionCooldown=.38;
  }else{
   if(isRaceCountdown())return;
   if(mission?.gameMode==='survival'){Fever.callout('SURVIVAL · STAY IN VEHICLE','hot');return;}
   if(isAnyRaceActive()){Fever.callout('STAY IN VEHICLE','hot','ABANDON RACE IN PAUSE MENU TO EXIT');interactionCooldown=.35;return;}
   if(s.fly&&Vehicles.classes[s.classId]?.air&&((s.y||0)-(s.groundY||0))>6){if(Parachute.bailOut()){interactionCooldown=.4;return;}}
   if(arcade.flight||Math.abs(s.v)>2.2||s.fly){feedback(s.fly?'CLIMB HIGHER TO BAIL OUT OR LAND TO EXIT':'SLOW DOWN TO EXIT','failed');return;}
   if(Vehicles.classes[s.classId].air){s.thr=0;s.sp=0;}
   let p=Pedestrian.safeExit(s,world.boxes,[...vehicles,...traffic.cars]);
   if(!p){feedback('NO CLEAR SPACE TO EXIT','failed');return;}
   arcade.boost=false;arcade.drift=null;arcade.combo=arcade.comboTime=0;
   s.nitro=arcade.nitro;s.v=s.actual=s.steer=s.slideX=s.slideZ=0;
   walker=Object.assign(p,footState);walker.groundY=Terrain.surface(walker.x,walker.z,s.y||0);
   root.dataset.activity='walk';traffic.parked=vehicles.slice();
   interactionCooldown=.38;feedback('ON FOOT · Q CYCLE EQUIP · F USE','pickup');
  }
  held.clear();k={};jumpQueued=false;
 }

 function pause(){
  if(mode==='PLAYING'){
   let a=wallet.state;
   $('profileSummary').textContent=`Level ${Missions.level(a.xp)} · ${a.xp} XP · ${a.fares} fares · ${a.nearMisses} near misses · ${a.drifts} drifts · ${a.stunts} stunts · ${a.pursuitsEscaped||0} escapes · ${(a.travelled/1000).toFixed(2)} km · ${a.districts.length}/16 districts`;
   $('achievementsList').textContent=a.achievements.length?a.achievements.map(v=>v.replaceAll('_',' ')).join(' · '):'No achievements unlocked yet.';
   let rAct=isAnyRaceActive();
   $('restart').hidden=rAct||mission?.gameMode==="survival";$('cancelFare').hidden=rAct||mission?.gameMode==="survival"||mission?.gameMode!=='career'||mission.suspended;
   if($('pauseGarage'))$('pauseGarage').hidden=rAct||mission?.gameMode==="survival";
   if($('pauseRestartRace'))$('pauseRestartRace').hidden=!rAct;
   if($('pauseAbandonRace'))$('pauseAbandonRace').hidden=!rAct;
   $('enableFares').hidden=Courier.active||!mission?.suspended||rAct;modeTo('PAUSED');
  }
 }
 function openSettings(){from=mode;modeTo('SETTINGS');}
 function runSelfTest(){
  if(!mission)mission=Missions.create(Math.random,'free');
  const out=[];const T=(name,ok,info='')=>out.push([name,!!ok,info]);
  try{
   const hw=ROAD_W/2,axes=City.axes;let bad=0;
   const gates=new Set(City.barricades.map(b=>b.box));
   for(let b of world.boxes){if(gates.has(b))continue;if(b.length>=6&&b[5]>5e5)continue;for(let a of axes){if(Math.min(b[2],a+hw)-Math.max(b[0],a-hw)>.05)bad++;if(Math.min(b[3],a+hw)-Math.max(b[1],a-hw)>.05)bad++;}}
   T('Road corridors clear of collision boxes',bad===0,bad+' overlaps');
   T('Four military gate barricades present',City.barricades.length===4&&City.barricades.every(b=>b.box.length===6&&b.len>0));
   const cls=Vehicles.classes;
   T('All 31 vehicles (incl. 4 aircraft & tank) visible in garage',cls.length===31&&cls.filter(v=>v.hidden).length===0&&cls.filter(v=>v.air).length===4&&cls.filter(v=>v.tank).length===1,'31 rides');
   const sky=Vehicles.classes.findIndex(v=>v.id==='skyhawk');
   let p=Vehicles.configure({...Physics.spawn(),x:-185,z:2058,y:0,groundY:0,yaw:-Math.PI/2},sky);
   const kf={forward:true};let t=0;
   for(;t<12&&p.sp!==undefined||t<.1;t+=1/60){Air.step(p,kf,1/60,world.boxes,[]);if(p.sp>34)break;}
   const slow=p.fly;
   for(let i=0;i<120;i++)Air.step(p,{forward:true,handbrake:true},1/60,world.boxes,[]);
   T('Plane rotates only after takeoff speed, then climbs',!slow&&p.fly&&p.y>3,'alt '+p.y.toFixed(1)+' m, speed '+p.sp.toFixed(0));
   let q=Vehicles.configure({...Physics.spawn(),x:-100,z:2070,y:14,groundY:0,yaw:-Math.PI/2},sky);Air.init(q);q.fly=true;q.sp=42;q.thr=.2;
   let res=null;for(let i=0;i<60*8&&res!=='landed';i++)res=Air.step(q,{back:true},1/60,world.boxes,[]);
   T('Plane glides down and lands softly',res==='landed'&&!q.fly);
   let h=Vehicles.configure({...Physics.spawn(),x:-1775,z:-1795,y:0,groundY:0,yaw:0},Vehicles.classes.findIndex(v=>v.id==='heli_mil'));Air.init(h);
   for(let i=0;i<180;i++)Air.step(h,{handbrake:true},1/60,world.boxes,[]);
   T('Helicopter lifts off vertically',h.fly&&h.y>8,'alt '+h.y.toFixed(1));
   const bar=City.barricades[0],before=bar.broken;
   T('Barricades are breakable objects',typeof bar.box[4]==='number');
   T('Mission and wallet systems alive',!!Missions&&!!wallet&&wallet.state.coins>=0);
   T('Nine skills and weapon upgrade tiers defined',Combat.SKILLS.length===9&&Combat.magOf('pistol')>=12);
   T('Low cover props placed around camps and the safehouse',City.coverProps.length>=20,City.coverProps.length+' props');
   {let sm={x:0,z:0,y:0,r:7,t:5,age:2};Combat.smokes.push(sm);let blocked=!Combat.los(-12,1.3,0,12,1.3,0);Combat.smokes.length=0;let clear=Combat.los(-12,1.3,0,12,1.3,0);T('Smoke grenades block line of sight',blocked&&clear);}
   T('Frag, smoke and flash grenades defined',Combat.GORDER.length===3);
   T('Seven enemy types and three bosses defined',['thug','guard','sniper','shield','runner','heavy','boss'].every(t=>Combat.TYPES[t])&&Object.keys(Combat.BOSSES).length===3);
   T('Gang vehicle system ready',Array.isArray(Gangs.list)&&Vehicles.classes.some(v=>v.id==='muscle')&&Vehicles.classes.some(v=>v.id==='moto_sport'));
   T('Start picker rejects restricted zones and accepts open roads',!validateStart(-1840,-1840).ok&&!validateStart(0,2070).ok&&validateStart(500,-420).ok);
   T('Four weapons defined (pistol, SMG, shotgun, rifle)',Combat.ORDER.length===4&&Combat.ORDER.every(k=>Combat.W[k].dmg>0));
   T('Arms dealer and vault sit on walkable ground',Combat.validSpot(Ops.dealer.x,Ops.dealer.z)&&Combat.validSpot(Ops.vault.x,Ops.vault.z));
   {let pk=Combat.P.kills,sv=JSON.stringify(Combat.P.skills);Combat.P.kills=40;let ok=Combat.buySkill('end');Combat.P.kills=pk;Object.assign(Combat.P.skills,JSON.parse(sv));T('Skill tree spends points on ranks',ok);}
   {let e=Combat.makeEnemy('thug',35,0);T('Enemy spawns on valid ground',!!e);if(e){let i=Combat.enemies.indexOf(e);if(i>=0)Combat.enemies.splice(i,1);}}
   T('CITY TAXI GT driver, passenger & bird meshes uploaded',!!driverSeatMesh&&!!fareSeatMesh&&!!birdMesh);
   T('Fixed-capacity particle, smoke & damage pools ready',particles.cap===96&&_sSlots.length===96&&Combat.dmgPoolCap===10);
   T('Dirty-checked HUD cache active',typeof HUD.txt==='function'&&typeof HUD.w==='function');
   T('36 unified achievements (17 career + 19 combat & hubs)',Missions.ACH_DEFS.length===17&&Combat.ACH.length===19);
   {let raw=wallet.export(),dec=Missions.decode(raw);T('Unified Save Schema v7 round-trip with combat payload',!!dec&&JSON.parse(raw).schema===7&&!!dec.combat);}
   {let savedS=s,savedW=walker,svMode=mode;walker=null;mode='PLAYING';s=Vehicles.configure({...Physics.spawn(),x:0,z:0,yaw:0},0);Combat.P.down=false;Combat.P.dead=0;Combat.setDriveBy(true);let on=Combat.dbAim;Combat.panDriveBy(-120);let panned=Combat.dbYawOff>0.2;Combat.setDriveBy(false);let off=!Combat.dbAim;s=savedS;walker=savedW;mode=svMode;T('Drive-by leaning mode toggles, pans aim, and releases cleanly',on&&panned&&off);}
   {let bF=Combat.damageBearing([0,2,10],[0,2,0],{x:0,z:0},0,-20),bR=Combat.damageBearing([0,2,10],[0,2,0],{x:0,z:0},20,0),bB=Combat.damageBearing([0,2,10],[0,2,0],{x:0,z:0},0,20),bL=Combat.damageBearing([0,2,10],[0,2,0],{x:0,z:0},-20,0);T('Directional damage arc bearing math (F/R/B/L)',Math.abs(bF)<1&&Math.abs(bR-90)<1&&Math.abs(Math.abs(bB)-180)<1&&Math.abs(bL+90)<1);}
   {let wp=Pedestrian.spawn(0,0,0);for(let i=0;i<20;i++)Pedestrian.step(wp,{forward:true},world.boxes,[],1/60,true);let crawlOk=wp.actual>0.8&&wp.actual<=1.22&&wp.state==='crawl';T('Downed 2.0 crawl movement capped near 1.15 m/s',crawlOk);}
   {let savedW=walker,svHp=Combat.P.hp,svDown=Combat.P.down,svK=Combat.P.kills,svSW=Combat.P.secondWinds;walker=Pedestrian.spawn(35,0,0);Combat.P.hp=0;Combat.P.down=true;let e=Combat.makeEnemy('thug',35,6);Combat.damageEnemy(e,999,true,35,0);let swOk=!Combat.P.down&&Combat.P.hp===50&&Combat.P.secondWinds>svSW;if(e){let idx=Combat.enemies.indexOf(e);if(idx>=0)Combat.enemies.splice(idx,1);}walker=savedW;Combat.P.hp=svHp;Combat.P.down=svDown;Combat.P.kills=svK;Combat.P.secondWinds=svSW;Combat.P.grace=0;T('Fight-For-Your-Life SECOND WIND revives on downed kill',swOk);}
   {let fsOk=City.foodStands.length===6&&City.foodStands.every(fs=>Combat.validSpot(fs.x,fs.z))&&Combat.validSpot(City.hospitalPad.x,City.hospitalPad.z);let svC=wallet.state.coins,svH=Combat.P.hp;wallet.state.coins=500;Combat.P.hp=Combat.P.max-10;let r1=HealHub.buy('meal',HealHub.sites()[0]);let capOk=r1.ok&&Combat.P.hp===Combat.P.max&&wallet.state.coins===400;wallet.state.coins=svC;Combat.P.hp=svH;T('6 Food Stands + City Hospital Heal Pad valid & cap HP at P.max',fsOk&&capOk);}
   {let e1=SkyClock.current();SkyClock.step(20);let cyc=SkyClock.cycle();let e2=SkyClock.current();T('v7.4 No changing weather: SkyClock permanently locked to Sunny Day',e1.envKey==='day'&&e2.envKey==='day'&&cyc==='day'&&!$('weatherSel')&&!$('qdSky')&&!$('photoWeather'));}
   {let st0=EngineAudio.setRadio(0),st1=EngineAudio.cycleRadio(1),st4=EngineAudio.setRadio(4);EngineAudio.setRadio(0);T('Offline 4-station FM Radio sequencer cycles all 5 modes',EngineAudio.STATIONS.length===5&&st0.id==='off'&&st1.id==='synth'&&st4.id==='phonk');}
   {let svC=wallet.state.coins,svH=s.hp,svSt=police.stars,svW=walker;walker=null;wallet.state.coins=500;s.hp=s.maxHp;VehicleCare.damage(s,999);let indest=s.hp===s.maxHp&&VehicleCare.ratio(s)===1&&!$('hpPanel');police.stars=3;let res=VehicleCare.payAndSpray(s,City.sprayBays[0]);let spOk=res.ok&&police.stars===1&&wallet.state.coins===380;wallet.state.coins=svC;s.hp=svH;police.stars=svSt;walker=svW;T('v7.4 Indestructible vehicles: no HP/damage, Pay & Spray clears heat (-2★)',indest&&spOk);}
   {let trOk=City.speedTraps.length===6&&City.sprayBays.length===3;let svS=s,svW=walker,svM=mode,svC=wallet.state.coins;walker=null;mode='PLAYING';SpeedTraps.reset();let tr0=City.speedTraps[0];s={...Physics.spawn(),x:tr0.x,z:tr0.z,y:Terrain.surface(tr0.x,tr0.z,0),actual:42,v:42};let hitTr=SpeedTraps.step(s,0.016);s=svS;walker=svW;mode=svM;wallet.state.coins=svC;SpeedTraps.reset();T('6 Speed Traps & 3 Pay & Spray bays active; trap clocks 151 km/h PB',trOk&&!!hitTr&&hitTr.kmh>=150);}
   {let svM=mode;mode='PLAYING';let opened=PhotoMode.open();let pc=PhotoMode.getCamera();PhotoMode.close();mode=svM;T('Photo Mode freezes simulation & returns valid 360° orbit camera',opened&&pc.eye.length===3&&pc.fov>0&&!PhotoMode.active);}
   {let svM=mode,svS=s,svW=walker;mode='PLAYING';walker=null;let started=StreetRace.start('downtown_loop');let act=StreetRace.active;let ok=started&&!!act&&act.racers.length===3&&StreetRace.CIRCUITS.length===3;StreetRace.cancel();s=svS;walker=svW;mode=svM;T('StreetRace launches 3 circuits with 3 AI rivals & HUD',ok);}
   {let svC=wallet.state.coins,svW=walker;walker=null;wallet.state.coins=500;let r0=Phone.deliverVehicle('taxi');let ok=r0.ok&&wallet.state.coins===350;wallet.state.coins=svC;walker=svW;T('Quick-Phone Mechanic delivers owned vehicle for $150',ok);}
   {let svC=wallet.state.coins,svD=wallet.state.diamonds;let d0=Phone.DAILY[0],svVal=d0.val,svCl=d0.claimed;d0.val=0;d0.claimed=false;Phone.track(d0.id,d0.goal);let claimed=Phone.claim(d0.id);let ok=claimed&&wallet.state.coins>=svC+d0.coins&&wallet.state.diamonds>=svD+d0.gems;d0.val=svVal;d0.claimed=svCl;wallet.state.coins=svC;wallet.state.diamonds=svD;T('Quick-Phone Daily Challenges track progress & award cash+gems',ok);}
   {wallet.setUnderglow('taxi','cyan');let raw=wallet.export(),dec=Missions.decode(raw),gm=Underglow.meshFor(0,'cyan');wallet.setUnderglow('taxi','off');T('Neon Underglow saves in Schema v6 & builds emissive GPU mesh',!!dec&&dec.underglows?.taxi==='cyan'&&!!gm);}
   {let svM=mode;mode='PLAYING';FocusFX.reset();FocusFX.setHeld(true);for(let i=0;i<15;i++)FocusFX.step(0.05);let slow=FocusFX.active&&FocusFX.scale<0.6&&FocusFX.meter<95;FocusFX.setHeld(false);FocusFX.reset();mode=svM;T('Tactical Focus (Z) dilates time & drains meter cleanly',slow);}
   {let svW=walker,svS=s,svM=mode;mode='PLAYING';s=Vehicles.configure({...Physics.spawn(),x:0,z:0,y:45,groundY:0,yaw:0,fly:true,sp:25},27);s.home={x:-185,z:2058,yaw:0};walker=null;let bailed=Parachute.bailOut();let dep=Parachute.deploy();for(let i=0;i<15;i++)Pedestrian.step(walker,{forward:true},world.boxes,[],1/60);let glideOk=bailed&&dep&&walker.chute&&walker.vy>=-4.2&&walker.actual>4;walker=svW;s=svS;mode=svM;T('Mid-air Bail-Out & Parachute Glide physics (SPACE deploy)',glideOk);}
   {let svW=walker,svS=s,svM=mode;mode='PLAYING';walker=null;s=Vehicles.configure({...Physics.spawn(),x:0,z:0,y:40,groundY:0,yaw:0,fly:true,sp:60},29);AirOps.reset();let fired=AirOps.fireRocket();let rOk=fired&&AirOps.rockets.length===2&&City.skyRings.length===8;AirOps.reset();s=svS;walker=svW;mode=svM;T('AirOps Jet/Heli rockets fire twin warheads & 8 Sky Rings active',rOk);}
   {let svC=wallet.state.coins,svV=wallet.state.vault,svP=(wallet.state.properties||[]).slice();wallet.state.coins=5000;wallet.state.properties=[];wallet.state.vault=0;let bought=Empire.buy('prop-taxi');Empire.step(40);let vaultBefore=wallet.state.vault;let col=Empire.collect();let empOk=bought.ok&&Empire.isOwned('prop-taxi')&&vaultBefore>=100&&col.ok&&wallet.state.coins===2500+col.amt;wallet.state.coins=svC;wallet.state.vault=svV;wallet.state.properties=svP;T('Property Empire buy, passive vault accrual & collection',empOk);}
   {let svSt=police.stars,svC=wallet.state.coins,svCh=wallet.state.choppersDown;police.stars=4;PoliceChopper.reset();PoliceChopper.spawn(player());let spawned=!!PoliceChopper.unit;let down=PoliceChopper.damage(999);let chOk=spawned&&down&&!PoliceChopper.unit&&wallet.state.choppersDown>svCh;police.stars=svSt;wallet.state.coins=svC;wallet.state.choppersDown=svCh;PoliceChopper.reset();T('4★+ Harbour Police Chopper spawns, orbits & shoots down cleanly',chOk);}
   {let svP=(wallet.state.properties||[]).slice(),svR=(wallet.state.ringsCleared||[]).slice();wallet.state.properties=['prop-taxi'];wallet.state.ringsCleared=['ring-dt'];let raw=wallet.export(),dec=Missions.decode(raw);wallet.state.properties=svP;wallet.state.ringsCleared=svR;T('Unified Save Schema v6 round-trips v6.5 properties & sky rings',!!dec&&dec.properties?.includes('prop-taxi')&&dec.ringsCleared?.includes('ring-dt'));}
   {let ok1=Math.abs(SmoothSim.lerpA(Math.PI-0.1,-Math.PI+0.1,0.5))>3.0;let svS=s,svW=walker;walker=null;s={...Physics.spawn(),x:0,z:0,yaw:0};SmoothSim.capture();s.x=10;let sv=SmoothSim.applyAlpha(0.5);let midOk=Math.abs(s.x-5)<0.01;SmoothSim.restore(sv);let restOk=Math.abs(s.x-10)<0.01;SmoothSim.clear();s=svS;walker=svW;T('SmoothSim sub-frame pose interpolation wraps angle & restores exact state',ok1&&midOk&&restOk);}
   {let d0=GamepadInput.dz(0.05),d1=GamepadInput.dz(0.6);GamepadInput.setTouch('forward',true);let p1=GamepadInput.poll();GamepadInput.clearTouch();T('GamepadInput deadzone filter & on-screen touch steering hooks active',d0===0&&d1>0.4&&p1.forward);}
   {let svS=s,svW=walker,svM=mode;mode='PLAYING';walker=null;s={...Physics.spawn(),x:City.sprayBays[0].x,z:City.sprayBays[0].z,y:Terrain.height(City.sprayBays[0].x,City.sprayBays[0].z)};let ctx=QuickUX.resolveContext();s=svS;walker=svW;mode=svM;T('QuickUX smart context action pill resolves nearby Pay & Spray',!!ctx&&ctx.key==='U'&&ctx.label.includes('PAY & SPRAY'));}
   {let svF=garageFilter;garageFilter='air';renderGarageUI();let airCount=$('garageList').children.length;garageFilter='bikes';renderGarageUI();let bikeCount=$('garageList').children.length;garageFilter=svF;renderGarageUI();T('Luxury Garage category filters isolate Air (4) & Bikes (3)',airCount===4&&bikeCount===3);}
   {let p=Physics.spawn();p.v=25;p.slip=6;Physics.step(p,{forward:true,assist:true},world.boxes,1/60);let stable=Math.abs(p.yawRate)<1.0;T('Comfort Driving Assist dampens high-speed spinout safely',stable&&settings.driveAssist!==undefined);}
   T('v7.0 Wanted 5-precinct stealth, LKP, spike strips & dual choppers ready',Wanted.PRECINCTS.length===5&&Wanted.helis.length===2&&Wanted.strips.length===4&&!!Combat.TYPES.swat&&typeof Police.create().queue==='object');
   T('v7.0 AI Partner Companion stances, shotgun mesh & save state ready',typeof Companion.cycle==='function'&&Companion.STANCES.length===3&&!!Taxi.shotgun().a.length&&Combat.P.comp&&typeof Combat.P.comp.stance==='number');
   T('v7.0 Flight School (5 lessons), Quarry Stunt League, Armory & Convoy hubs placed',Ops.hubs.length===7&&Ops.hubs.every(h=>Combat.validSpot(h.x,h.z))&&Ops.LESSONS.length===5&&Ops.GATES.length===6&&Ops.COURSES.length===3&&Ops.RING.length===40);
   T('v7.0 Stunt Rush & 5-star heist hooks active',typeof Ops.startRush==='function'&&Combat.ACH.some(a=>a[0]==='rush'));
   T('v7.0 Vehicle physics: suspension squat spring & wall-rub yaw alignment',(()=>{let q=Physics.spawn();q.shape={h:1.2,r:1};for(let i=0;i<20;i++)Physics.step(q,{forward:true},[]);let sq=q.squat>.01;let w=Physics.spawn();w.shape={h:1.2,r:1};w.v=25;w.yaw=.26;w.x=0;w.z=0;let wall=[[-34,-900,-30,900,0,5]];for(let i=0;i<300;i++)Physics.step(w,{forward:true},wall);return sq&&Math.abs(w.yaw)<.05&&w.v>15&&!Number.isNaN(w.x+w.z);})());
   T('v7.0 Blast physics: 3D debris chunks, knockback & collision slide',(()=>{Phys.reset();let e=Combat.makeEnemy('thug',300,300);if(!e)return false;let x0=e.x;Phys.blast(e.x-3,e.z,12,11,{skipPlayer:true});let ok=Math.abs(e.kx)>1&&Phys.chunks.some(c=>c.on);Phys.update(.1);let moved=Math.abs(e.x-x0)>.05;let i=Combat.enemies.indexOf(e);if(i>=0)Combat.enemies.splice(i,1);Phys.reset();return ok&&moved;})());
   {let svL=Combat.P.lessons,svC=Combat.P.comp.on;Combat.P.lessons=5;Combat.P.comp.on=true;Combat.save();let raw=wallet.export(),dec=Missions.decode(raw);Combat.P.lessons=svL;Combat.P.comp.on=svC;Combat.save();T('v7.0 Unified Save Schema v6 persists Partner & Flight License',!!dec&&dec.combat?.lessons===5&&dec.combat?.comp?.on===true);}
   T('v10.0 BestTimes keeps the fastest run and tags new bests',(()=>{let a=BestTimes.record('test:probe',50),b=BestTimes.record('test:probe',60),c=BestTimes.record('test:probe',45.5);return a.isNew&&!b.isNew&&b.best===50&&c.isNew&&c.prev===50&&BestTimes.get('test:probe')===45.5&&BestTimes.tag(c).includes('NEW BEST')&&!BestTimes.record('test:probe',-3).isNew;})());
 T('v10.0 racing HUD flag is off outside races and race HUD hide-list is wired',root.dataset.racing!=='on'&&/data-racing=on\] #cashCorner/.test(Array.from(document.querySelectorAll('style')).map(x=>x.textContent).join('')));

 T('v14.1 head metadata appears exactly once (no duplicated tags, icons or noscript)',(()=>{const h=document.head.outerHTML;const c=(re)=>(h.match(re)||[]).length;return c(/<meta name="description"/g)===1&&c(/property="og:title"/g)===1&&c(/name="twitter:card"/g)===1&&c(/rel="icon"/g)===1&&c(/rel="apple-touch-icon"/g)===1&&c(/name="apple-mobile-web-app-title"/g)===1&&document.querySelectorAll('noscript').length===1;})());
 T('v14.1 version single source: every branded surface, title, og/twitter title and diagnostics match UH.version',(()=>{let nodes=[...document.querySelectorAll('[data-uh]')];let og=document.querySelector('meta[property="og:title"]').content+' '+document.querySelector('meta[name="twitter:title"]').content;let txt=nodes.map(n=>n.textContent).join(' ')+' '+document.title+' '+og+' '+diagnostics();let vs=(txt.match(/v\d+\.\d+(?:\.\d+)?/g)||[]);return UH.version==='14.2.2'&&nodes.length>=4&&nodes.every(n=>n.textContent.includes(UH.version))&&vs.length>=8&&vs.every(v=>v==='v'+UH.version);})());
 T('v14.2.2 creator branding restored',document.querySelector('.splashCrest').textContent==='HS'&&document.querySelector('.splashPresents').textContent==='HEMANG SINGHAL PRESENTS');
 T('v14.2.2 release cover asset integrity (length + FNV-1a fingerprint)',(()=>{let a=$('splashArt').src,h=0x811c9dc5;for(let i=0;i<a.length;i++)h=Math.imul(h^a.charCodeAt(i),16777619);return a.length===245355&&(h>>>0)===3723307214;})());
 T('v14.2 hostile nested save key rejected',Missions.decode('{"schema":1,"coins":500,"diamonds":10,"fares":0,"nearMisses":0,"nested":{"__proto__":{"polluted":true}}}')===null);
 T('v14.2 oversize save rejected',Missions.decode(' '.repeat(1048577))===null);
 T('v14.2 deep save rejected',Missions.decode('['.repeat(30)+'0'+']'.repeat(30))===null);
 T('v14.2 error overlay moves keyboard focus to a recovery button',/\.focus\(\)/.test(String(error))&&!!$('retry'));
 const layoutIssues=sel=>{
  const vw=innerWidth,vh=innerHeight,out={clip:[],overlap:[]};
  const roots=[...document.querySelectorAll(sel)].filter(e=>!e.hidden&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().width>0);
  const vis=e=>{const cs=getComputedStyle(e);return cs.visibility!=='hidden'&&cs.display!=='none'&&parseFloat(cs.opacity)>.05&&!e.hidden;};
  const nm=e=>(e.id?'#'+e.id:e.tagName.toLowerCase())+'['+(e.textContent||'').trim().slice(0,14)+']';
  const vrect=e=>{let r=e.getBoundingClientRect(),L=r.left,T=r.top,R=r.right,B=r.bottom,p=e.parentElement;while(p&&p!==document.documentElement){const cs=getComputedStyle(p);if(p!==document.body&&/(auto|scroll|hidden|clip)/.test(cs.overflowX+cs.overflowY)){const q=p.getBoundingClientRect();L=Math.max(L,q.left);T=Math.max(T,q.top);R=Math.min(R,q.right);B=Math.min(B,q.bottom);}p=p.parentElement;}return(R-L>1&&B-T>1)?{left:L,top:T,right:R,bottom:B,width:R-L,height:B-T}:null;};
  const scrollAnc=e=>{let p=e.parentElement;while(p&&p!==document.body){const cs=getComputedStyle(p);if(/(auto|scroll)/.test(cs.overflowY+cs.overflowX)&&(p.scrollHeight>p.clientHeight+1||p.scrollWidth>p.clientWidth+1))return p;p=p.parentElement;}return null;};
  const leaves=[];
  for(const R of roots)for(const e of R.querySelectorAll('button,input,select,label,h1,h2,h3,p,small,strong,canvas')){
   if(!vis(e)||(e.closest('details:not([open])')&&e.tagName!=='SUMMARY'))continue;
   const r=e.getBoundingClientRect();if(r.width<4||r.height<4)continue;
   if(e.children.length&&!/^(BUTTON|INPUT|SELECT|CANVAS|LABEL)$/.test(e.tagName)&&!e.matches('h1,h2,h3,p,small,strong'))continue;
   leaves.push(e);
   if((r.right>vw+2||r.bottom>vh+2||r.left<-2||r.top<-2)&&!scrollAnc(e))out.clip.push(nm(e));
  }
  for(let i=0;i<leaves.length;i++)for(let j=i+1;j<leaves.length;j++){
   const a=leaves[i],b=leaves[j];if(a.contains(b)||b.contains(a))continue;
   const A=vrect(a),B=vrect(b);if(!A||!B)continue;
   const w=Math.min(A.right,B.right)-Math.max(A.left,B.left),h=Math.min(A.bottom,B.bottom)-Math.max(A.top,B.top);
   if(w>3&&h>3&&w*h>.12*Math.min(A.width*A.height,B.width*B.height))out.overlap.push(nm(a)+' x '+nm(b));
  }
  return out;};
 const layoutTest=(label,go,sel)=>{let issues;try{go();issues=layoutIssues(sel);}catch(e){issues={clip:['EXC '+(e&&e.message)],overlap:[]};}
  T('v14.1 layout '+innerWidth+'x'+innerHeight+': '+label+' has no overlap or clipping',issues.clip.length===0&&issues.overlap.length===0,issues.clip.concat(issues.overlap).slice(0,3).join(' | '));};

 {
  layoutTest('main menu / splash',()=>modeTo('MENU'),'#menu');
  layoutTest('modes screen',()=>modeTo('MODES'),'#modesScreen');
  layoutTest('garage',()=>modeTo('GARAGE'),'#garageScreen');
  layoutTest('profile',()=>modeTo('PROFILE'),'#profileScreen');
  layoutTest('help',()=>modeTo('HELP'),'#helpScreen');
  layoutTest('settings',()=>modeTo('SETTINGS'),'#settings');
  layoutTest('pause',()=>modeTo('PAUSED'),'#pause');
  layoutTest('race briefing',()=>{try{modeTo('MENU');RaceBrief.open('street','downtown_loop','MENU');}catch(e){}if(mode!=='RACE_BRIEF')modeTo('RACE_BRIEF');},'#raceBrief');
  T('v14.2 race chooser reachable and switches courses',(()=>{let x=$('rbCompact'),t=$('rbTabs'),n=x.options.length;let visible=innerHeight<=380?getComputedStyle(x).display!=='none':getComputedStyle(t).display!=='none';let old=$('rbTitle').textContent;x.value='1';x.onchange();return visible&&n===RaceBrief.catalog().length&&$('rbTitle').textContent!==old;})());
  layoutTest('reward screen',()=>{modeTo('MENU');showRewardModal({title:'STREET RACE \u00b7 1ST PLACE',destination:'Downtown Grand Straight (41.2s)',fare:1400,nearMiss:120,timeBonus:300,driftBonus:50,stuntBonus:200,total:2070,diamonds:4,xp:710,achievements:[]});},'#rewardScreen');
  try{modeTo('MENU');}catch(e){}
 }
 
 T('v14.0 no duplicate element IDs and exactly one save panel',(()=>{let ids=Array.from(document.querySelectorAll('[id]')).map(e=>e.id),d=ids.filter((x,i)=>ids.indexOf(x)!==i);return d.length===0&&document.querySelectorAll('#exportSave,#importSave,#saveFile,#restoreSave,#resetSave').length===5;})());
 T('v14.0 Restore Defaults resets settings only and never touches progress',(()=>{let c=wallet.state.coins,d=wallet.state.diamonds,x=wallet.state.xp;$('defaults').onclick();return wallet.state.coins===c&&wallet.state.diamonds===d&&wallet.state.xp===x;})());
 T('v14.0 real wallet export/import round-trips and rejects garbage or tampered files',(()=>{let raw=wallet.export(),c=wallet.state.coins;let ok=!!wallet.import(raw)&&wallet.state.coins===c;let bad1=!wallet.import('not json');let t=JSON.parse(raw);t.coins=(t.coins||0)+999;let bad2=!wallet.import(JSON.stringify(t));return ok&&bad1&&bad2&&wallet.state.coins===c;})());
 T('v14.0 save problems produce a visible notice (invalid save, blocked storage), none when healthy',saveNoticeFor('SAVE INVALID · IMPORT OR RESET').length>20&&saveNoticeFor('STORAGE UNAVAILABLE').length>20&&saveNoticeFor('SAVED')===''&&!!$('saveNotice'));
 T('v14.0 governor also steps down when adaptive resolution is off; modal dialogs expose roles',(()=>{TierSys.resetGov();let sv=[settings.tier,settings.autoTier,settings.adaptive];settings.tier='auto';settings.autoTier='high';settings.adaptive=false;let n=0;for(let i=0;i<60;i++)if(TierSys.observe(60,1,true))n++;settings.tier=sv[0];settings.autoTier=sv[1];settings.adaptive=sv[2];TierSys.resetGov();TierSys.apply(TierSys.resolved(),false);return n>=1&&$('pause').getAttribute('role')==='dialog'&&$('settings').getAttribute('aria-modal')==='true';})());
 T('v14.0 Courier is idle at rest and ends cleanly via abortAllRaces',Courier.active===null&&(()=>{abortAllRaces();return Courier.active===null;})());
 T('v10.0 BestTimes info/forget and test run never touch the real save',(()=>{let r=BestTimes.record('test:probe2',33.3);let i=BestTimes.info(r,33.3);BestTimes.forget('test:probe2');BestTimes.forget('test:probe');return i.isNew&&i.best===33.3&&BestTimes.get('test:probe2')===0&&window.__UH_TEST_SANDBOX===true;})());
 T('v10.0 Restore Defaults resyncs Performance Mode, status line and badge',(()=>{$('optPerf').checked=true;$('optPerf').onchange({target:$('optPerf')});let on=settings.perf===true&&$('perfStatus').dataset.on==='1'&&$('qualityBadge').textContent===tierBadge()&&/·PERF$/.test($('qualityBadge').textContent)&&/PERFORMANCE MODE/.test($('qualityInfo').textContent);$('defaults').onclick();let off=settings.perf===false&&$('optPerf').checked===false&&$('perfStatus').dataset.on==='0'&&$('qualityBadge').textContent===tierBadge()&&!/PERF/.test($('qualityBadge').textContent);return on&&off;})());
 T('v10.0 racing flag is single-sourced and non-race popups still show outside races',(()=>{let b=document.getElementById('callouts');Fever.callout('SAFEHOUSE','cyan','probe');let shown=!!b&&Array.from(b.children).some(x=>x.textContent.startsWith('SAFEHOUSE'));Array.from(b.children).forEach(x=>{if(x.textContent.startsWith('SAFEHOUSE'))x.remove();});return typeof racingNow==='function'&&racingNow()===false&&root.dataset.racing!=='on'&&shown;})());
 T('v10.0 wrong-way check follows the nearest segment of multi-segment tracks',(()=>{let spec={segs:[{a:{x:0,z:0},fx:0,fz:1,len:100},{a:{x:0,z:100},fx:1,fz:0,len:100}]};let d2=RaceProps.headingDot(spec,150,100,-Math.PI/2),dBack=RaceProps.headingDot(spec,150,100,Math.PI/2),d1=RaceProps.headingDot(spec,0,50,Math.PI);return d2>.9&&dBack<-.9&&d1>.9&&RaceProps.headingDot(spec,900,900,0)===null;})());
 T('v10.0 Stunt Rush HUD hidden outside a live rush and rush state API exists',typeof Ops.rushState==='function'&&Ops.rushState()===null&&$('rushHud').hidden===true&&root.dataset.rush!=='on');
 T('v10.0 briefing and reward screens carry personal-best surfaces',!!$('rbBest')&&!!$('rbBestTile')&&!!$('rewBest'));
 T('v14.2 embedded release cover matches approved build fingerprint',(()=>{let a=$('splashArt').src,h=0x811c9dc5;for(let i=0;i<a.length;i++){h^=a.charCodeAt(i)&255;h=Math.imul(h,0x01000193)>>>0;}return a.length===245355&&h===3723307214;})());
 T('v14.0 starting screen fits non-fullscreen viewports with full artwork (object-fit:contain)',(()=>{let css=Array.from(document.querySelectorAll('style')).map(x=>x.textContent).join('');return !!$('splashBg')&&/#splashArt\{[^}]*object-fit:contain/.test(css)&&/#splashStage\{[^}]*flex:1 1 auto/.test(css);})());
 T('v10.0 performance mode toggle exists and is a saved setting',!!$('optPerf')&&typeof settings.perf==='boolean');
 T('v10.0 briefing has a short-screen layout (stat strip + sticky START)',(()=>{let css=Array.from(document.querySelectorAll('style')).map(x=>x.textContent).join('');return css.includes('max-height:520px')&&css.includes('.rbActions{position:sticky');})());
 T('v14.0 graphics presets: auto/low/balanced/high/ultra, monotonic and wired to MSAA',(()=>{let o=['low','balanced','high','ultra'],ok=$('tier')&&$('tier').options.length===5&&settings.tier==='auto'&&TierSys.names().join()===o.join();for(let i=1;i<4;i++){let a=TierSys.T[o[i-1]],b=TierSys.T[o[i]];ok=ok&&b.pixels>=a.pixels&&b.far>=a.far&&b.lod>=a.lod&&b.shadow>=a.shadow&&b.msaa>=a.msaa&&b.dpr>=a.dpr;}let keep=settings.autoTier;TierSys.apply('low',false);let lowOk=qualities.Ultra.shadow===0&&window.__UH_MSAA===0;TierSys.apply('ultra',false);let upOk=qualities.Ultra.pixels>=1250000&&window.__UH_MSAA===4;settings.autoTier=keep;TierSys.apply(TierSys.resolved(),false);return !!ok&&lowOk&&upOk;})());
 T('v14.0 auto-tier governor steps down at most twice and never below Low',(()=>{TierSys.resetGov();let sv=[settings.tier,settings.autoTier];settings.tier='auto';settings.autoTier='ultra';let n=0;for(let i=0;i<400;i++){if(TierSys.observe(60,.7,true))n++;}let ok=n===2&&settings.autoTier==='high'||n===2&&settings.autoTier==='balanced';settings.autoTier='low';let floor=TierSys.stepDown()===false;settings.tier='ultra';let fixed=TierSys.observe(60,.7,true)===false;settings.tier=sv[0];settings.autoTier=sv[1];TierSys.apply(TierSys.resolved(),false);return ok&&floor&&fixed;})());
 T('v14.0 error recovery: diagnostics report, error log and recovery controls exist',typeof diagnostics()==='string'&&diagnostics().includes('URBAN HAVOC v'+UH.version)&&Array.isArray(ErrLog)&&!!$('errExport')&&!!$('errDiag')&&!!$('diagCopy')&&!!$('errorTitle'));
 T('v14.0 high-contrast HUD toggles and persists',(()=>{$('contrast').checked=true;$('contrast').onchange({target:$('contrast')});let on=root.classList.contains('hc')&&settings.contrast===true;$('defaults').onclick();return on&&!root.classList.contains('hc')&&settings.contrast===false;})());
   T('v7.1 Unified 6-circuit Street Racing shares #raceHud & #raceCount cleanly',(()=>{let total=StreetRace.CIRCUITS.length+Ops.COURSES.length;let svS={...s},svW=walker,svM=mode;walker=null;mode='PLAYING';Ops.startRace(0,true);Ops.update(0.05);let hudVisible=!$('raceHud').hidden&&!$('raceCount').hidden&&$('raceName').textContent.includes('DOWNTOWN SPRINT');Ops.reset();let cleaned=$('raceHud').hidden&&$('raceCount').hidden;Object.assign(s,svS);walker=svW;mode=svM;return total===6&&hudVisible&&cleaned;})());
   T('v7.2 Animated splash screen DOM, inline WebP cover art & SplashIntro API ready',!!$('splashScreen')&&!!$('splashArt')&&$('splashArt').src.startsWith('data:image/webp;base64,')&&$('splashArt').src.length>50000&&SplashIntro.TIPS.length>=8&&typeof SplashIntro.replay==='function');
   T('v7.2 SplashIntro progress staging, reveal & instant skip cleanup work cleanly',(()=>{SplashIntro.replay();SplashIntro.setStage(85,'TEST STAGE');let wasActive=SplashIntro.active&&!$('splashScreen').hidden&&$('splashStatus').textContent==='TEST STAGE';SplashIntro.skip();let cleaned=!SplashIntro.active&&$('splashScreen').hidden;return wasActive&&cleaned;})());
   T('v7.3 Clean HUD hides instructions by default & toggles cleanly from Pause/Settings',root.dataset.hints==='off'&&!settings.showHints&&!!$('showHints')&&!!$('pauseHintsToggle')&&!!document.querySelector('.pauseControlsCard'));
   T('v7.4 Exactly three camera modes: Elevated, Far and Hood',CAMS.length===3&&CAMS[0][0]==='ELEVATED'&&CAMS[1][0]==='FAR'&&CAMS[2][0]==='HOOD'&&CAM_HOOD===2);
   T('v7.4 Map ride start rejects Military Base & Airport Airside, accepts valid roads',(()=>{let bRej=!validateStart(-1840,-1840).ok,aRej=!validateStart(0,2025).ok,okRoad=validateStart(3.7,54).ok;return bRej&&aRej&&okRoad;})());
   T('v7.4 Illegal entry into Military Base & Airport Airside triggers alarm & wanted heat',(()=>{let svS={...s},svW=walker,svM=mode,svB=baseAlarm,svA=airAlarm,svH=police.heat,svSt=police.stars,svL=Combat.P.lessons;mode='PLAYING';walker=null;Combat.P.lessons=0;baseAlarm=false;airAlarm=false;police.heat=0;police.stars=0;s.x=-1840;s.z=-1840;s.y=s.groundY=0;Fever.update(0.05);let baseHit=baseAlarm&&police.heat>=140;police.heat=0;police.stars=0;s.x=0;s.z=2025;s.y=s.groundY=0;Fever.update(0.05);let airHit=airAlarm&&police.heat>=90;Object.assign(s,svS);walker=svW;mode=svM;baseAlarm=svB;airAlarm=svA;police.heat=svH;police.stars=svSt;Combat.P.lessons=svL;return baseHit&&airHit;})());
   T('v7.5 SmoothSim interpolates suspension squat & Map toolbar start buttons ready',(()=>{let svS={...s},svW=walker;walker=null;s={...Physics.spawn(),squat:0};SmoothSim.capture();s.squat=0.08;let sv=SmoothSim.applyAlpha(0.5);let sqOk=Math.abs(s.squat-0.04)<0.005;SmoothSim.restore(sv);SmoothSim.clear();Object.assign(s,svS);walker=svW;return sqOk&&!!$('mapPickStart')&&!!$('mapResetStart');})());
   T('v7.5 Illegal on-foot entry into Military Base also triggers alarm & wanted heat',(()=>{let svW=walker,svM=mode,svB=baseAlarm,svH=police.heat,svSt=police.stars;mode='PLAYING';walker=Pedestrian.spawn(-1840,-1840,0);baseAlarm=false;police.heat=0;police.stars=0;Fever.update(0.05);let ok=baseAlarm&&police.heat>=140;walker=svW;mode=svM;baseAlarm=svB;police.heat=svH;police.stars=svSt;return ok;})());
   T('v8.5 All 7 sprint races pass export, curb, avoidance, race-lock, timeout & lane-strip checks',(()=>{let cat=RaceBrief.catalog();let okPts=Array.isArray(Missions.TIME_TRIAL_CP)&&Missions.TIME_TRIAL_CP.length===6;let okApi=typeof Traffic.spawn==='function'&&typeof RaceProps.clampToCorridor==='function'&&typeof RaceProps.checkRivalBoost==='function'&&typeof RaceProps.drawStartArch==='function'&&typeof abortAllRaces==='function'&&typeof MissionUI.drawRaceLaneStrip==='function';let okSpecs=cat.length===7&&cat.every(it=>{let sp=it.spec;let inCurb=sp.barricades.every(b=>Math.abs((sp.axis==='x'?b.x:b.z)-sp.axisVal)+b.w/2<=13.5);return sp.maxTurn<=3.5&&sp.barricades.length>0&&sp.boostPads.length>0&&sp.stuntRamps.length>0&&inCurb;});let svM=mode,svS=s,svW=walker;mode='PLAYING';walker=null;StreetRace.start('downtown_loop');let mechLocked=!Phone.deliverVehicle('taxi').ok;abortAllRaces();let cleanAbort=!StreetRace.active&&!RaceProps.active;let tm=Missions.create(Math.random,'time_trial');tm.modeTimer=0.01;tm.ttCountdown=0;let tr=Missions.step(tm,s,0.02,wallet,0.05,0,arcade);let ttTimeoutOk=tr==='mode_complete'&&tm.lastReward&&tm.lastReward.total===0&&tm.lastReward.title.includes('TIME UP');s=svS;walker=svW;mode=svM;return okPts&&okApi&&okSpecs&&mechLocked&&cleanAbort&&ttTimeoutOk&&!!$('raceBrief')&&!!$('rbMapCanvas')&&!!$('rbLaneCanvas');})());
  }catch(e){T('Self-test crashed',false,String(e&&e.message));}
  const pre=document.createElement('pre');pre.id='selftest';
  pre.style.cssText='position:fixed;inset:20px;z-index:99;background:#071018ee;color:#d8ecf8;font:13px/1.5 monospace;padding:16px;overflow:auto;white-space:pre-wrap';
  pre.textContent=UH.name+' v'+UH.version+' SELF-TEST\n\n'+out.map(r=>(r[1]?'PASS  ':'FAIL  ')+r[0]+(r[2]?'  ('+r[2]+')':'')).join('\n')+'\n\n'+(out.every(r=>r[1])?'ALL TESTS PASSED':'SOME TESTS FAILED')+'\n(close: reload without ?test)';
  document.body.appendChild(pre);window.__selfTestResult=out;
 }
 const ErrLog=[];
 function diagnostics(){
  let g='';try{g=(typeof TierSys!=='undefined'&&TierSys.gpu())||window.__UH_GPU||'';}catch(e){console.warn('UH:',e&&e.message);}
  return [UH.name+' v'+UH.version,'UA: '+navigator.userAgent,'Screen: '+innerWidth+'x'+innerHeight+' @'+(window.devicePixelRatio||1)+'x','GPU: '+(g||'n/a'),'Tier: '+(typeof settings!=='undefined'?settings.tier+'/'+settings.autoTier:'n/a')+' perf='+(typeof settings!=='undefined'&&settings.perf),'Mode: '+(typeof mode!=='undefined'?mode:'?'),'Frame avg ms: '+(typeof frameAvg!=='undefined'?frameAvg.toFixed(1):'?'),'Recent errors:'].concat(ErrLog.length?ErrLog:['(none)']).join('\n');
 }
 function copyText(t){
  try{if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(t).then(()=>true,()=>false);}catch(e){console.warn('UH:',e&&e.message);}
  try{const ta=document.createElement('textarea');ta.value=t;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();const ok=document.execCommand('copy');ta.remove();return Promise.resolve(!!ok);}catch(e){return Promise.resolve(false);}
 }
 function error(msg){
  if(typeof SplashIntro!=='undefined')SplashIntro.skip();
  const gfx=/WebGL 2 is not available/.test(String(msg));
  $('errorText').textContent=msg;
  $('errorEyebrow').textContent=gfx?'GRAPHICS INITIALISATION':'RECOVERY';$('errorTitle').textContent=gfx?'UNAVAILABLE':'SOMETHING WENT WRONG';
  $('errorHint').textContent=gfx?'Use a current version of Chrome, Edge, Firefox or Safari with hardware acceleration enabled, and update your graphics drivers if the problem continues. No installation is required.':'Your progress is saved. If the game does not recover on its own, reload the page. You can also export a backup or copy diagnostics for a bug report.';
  modeTo('ERROR');
  setTimeout(function(){var b=$('retry');if(b&&typeof b.focus==='function')b.focus();},50);
 }
 let faultBurst=[];
 function onFault(m){
  ErrLog.push(new Date().toISOString().slice(11,19)+' '+String(m).slice(0,180));if(ErrLog.length>12)ErrLog.shift();
  const t=performance.now();faultBurst=faultBurst.filter(x=>t-x<10000);faultBurst.push(t);
  if(faultBurst.length>=3&&typeof mode!=='undefined'&&mode!=='ERROR'){try{wallet.flush();}catch(e){console.warn('UH:',e&&e.message);}error('The game hit repeated errors.');}
 }
 window.addEventListener('error',e=>onFault(e.message||'script error'));
 window.addEventListener('unhandledrejection',e=>onFault((e.reason&&e.reason.message)||e.reason||'promise rejection'));

 const keymap={KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',ShiftLeft:'nitro',ShiftRight:'nitro',Space:'handbrake'};
 function syncKeys(){for(let a of Object.values(keymap))k[a]=false;for(let key of held)if(keymap[key])k[keymap[key]]=true;}

 window.addEventListener('keydown',e=>{
  if(mode==='PLAYING'){if(e.ctrlKey||e.altKey||e.metaKey)return;
   if((Phone.isOpen||Ops.isOpen||HealHub.isOpen)&&!['Tab','Escape'].includes(e.code))return;
   if(e.repeat&&e.code==='KeyF'&&(Vehicles.classes[s.classId]?.tank||AirOps.canFire()))return;
   if(keymap[e.code]||['Escape','Tab','KeyZ','KeyR','KeyM','Space','KeyE','KeyC','KeyF','KeyQ','KeyH','KeyJ','KeyK','KeyL','KeyV','KeyG','KeyB','KeyX','KeyN','KeyU','KeyO','KeyP'].includes(e.code))e.preventDefault();
   
   if(keymap[e.code]){held.add(e.code);syncKeys();if(keymap[e.code]==='handbrake'&&!e.repeat&&walker){if(!walker.ground&&!walker.chute)Parachute.deploy();else jumpQueued=true;}}
   if(!e.repeat&&e.code==='Escape'){if(Phone.isOpen)Phone.close();else if(HealHub.isOpen)HealHub.close();else if(Ops.isOpen)Ops.close();else pause();}
   if(!e.repeat&&e.code==='Tab')Phone.toggle();
   if(!e.repeat&&e.code==='F1'){e.preventDefault();QuickUX.openHelp('PLAYING');}
   if(e.code==='KeyZ'){focusKey=true;FocusFX.setHeld(true);};
   if(!e.repeat&&e.code==='KeyR')reset();
    if(!e.repeat&&e.code==='KeyH')Fever.zen();
    if(!e.repeat&&e.code==='KeyF'){if(AirOps.canFire()){AirOps.fireRocket();return;}if(!walker&&Vehicles.classes[s.classId]?.tank){fireShell();return;}}
    if(e.code==='KeyJ'&&!Ops.isOpen&&!HealHub.isOpen)Combat.setFire(true);
    if(!e.repeat&&e.code==='KeyV')Combat.toggleCover();
    if(!e.repeat&&walker){if(e.code==='KeyG')Combat.aimStart();if(e.code==='KeyB')Combat.cycleNade();if(e.code==='KeyX')Combat.melee();}
    if(walker){
     if(!e.repeat){if(e.code==='KeyK')Combat.startReload();if(e.code==='KeyL')Combat.useMedkit();if(/^Digit[1-4]$/.test(e.code))Combat.selectWeapon(Number(e.code.slice(5))-1);}
    }
   if(!e.repeat&&e.code==='KeyM'){mapFrom='PLAYING';modeTo('MAP');}
   if(!e.repeat&&e.code==='KeyE')interact();
   if(!e.repeat&&e.code==='KeyC')cycleCamera();
   if(!e.repeat&&e.code==='KeyP'){e.stopImmediatePropagation();PhotoMode.open();}
   if(!e.repeat&&e.code==='KeyN'){EngineAudio.start();let st=EngineAudio.cycleRadio(1);$('rtName').textContent='♪ '+st.name;HUD.hide('radioToast',false);radioToastUntil=worldTime+2.8;EngineAudio.cue('coin',settings.effectsVolume*.4);}
   if(!e.repeat&&e.code==='KeyO'){Companion.cycle();}
   if(!e.repeat&&e.code==='KeyU'){if(walker){Companion.cycle();return;}let rc=StreetRace.nearStart(s,18);if(rc){RaceBrief.open('street',rc.id);return;}let pr=Empire.nearProp(s,15);if(pr&&!Empire.isOwned(pr.id)){let r0=Empire.buy(pr.id);if(!r0.ok)Fever.callout(r0.reason,'hot');return;}let sb=VehicleCare.nearBay(s,14);if(sb){let res=VehicleCare.payAndSpray(s);if(!res.ok)Fever.callout(res.reason,'hot');return;}if(Combat.P.comp&&Combat.P.comp.on){Companion.cycle();return;}let res=VehicleCare.payAndSpray(s);if(!res.ok)Fever.callout(res.reason,'hot');}
      if(!e.repeat&&e.code==='KeyQ'&&walker){police.equipIdx=(police.equipIdx+1)%Police.EQUIP.length;feedback('EQUIPPED: '+Police.EQUIP[police.equipIdx],'pickup');}
   if(e.code==='KeyF'){
    if(walker&&!e.repeat)Police.useEquipment(police,walker,s,wallet,t=>Missions.notify(mission,t,'good'));
    else if(!walker){if(!e.repeat&&HealHub.driveThru())return;hornHeld=true;EngineAudio.horn(true,settings.effectsVolume);}
   }
  }else if(!e.repeat&&mode==='RACE_BRIEF'&&(e.code==='Enter'||e.code==='NumpadEnter'||e.code==='Space')){
   e.preventDefault();RaceBrief.launch();
  }else if(!e.repeat&&mode==='MAP'&&e.code==='KeyM'&&document.activeElement?.tagName!=='INPUT'){
   e.preventDefault();modeTo(mapFrom);
  }else if(!e.repeat&&e.code==='Escape'){
   if(mode==='RACE_BRIEF')RaceBrief.close();
   else if(mode==='PAUSED')modeTo('PLAYING');else if(mode==='MAP')modeTo(mapFrom);
   else if(mode==='GARAGE')modeTo(garageFrom);else if(mode==='MODES'||mode==='PROFILE')modeTo('MENU');
   else if(mode==='SETTINGS')modeTo(from);else if(mode==='REWARD')$('rewContinue').click();else if(mode==='HELP')QuickUX.closeHelp();
  }
 });
 window.addEventListener('keyup',e=>{if(e.code==='KeyJ')Combat.setFire(false);if(e.code==='KeyZ'){focusKey=false;FocusFX.setHeld(false);}if(mode==='PLAYING'&&e.code==='KeyG')Combat.aimRelease();held.delete(e.code);syncKeys();if(e.code==='KeyF'&&hornHeld){hornHeld=false;EngineAudio.horn(false);}});
 function lost(){Combat.P.charge=0;jumpQueued=false;held.clear();k={};GamepadInput.clearTouch();let kn=$('tpKnob');if(kn)kn.style.transform='translateX(0px)';hornHeld=false;EngineAudio.horn(false);Combat.setDriveBy(false);Combat.setFire(false);FocusFX.setHeld(false);focusKey=false;rmbDown=false;pause();}
 window.addEventListener('blur',lost);
 window.addEventListener('pagehide',()=>{if(arcade)Arcade.flush(arcade,wallet);wallet.flush();Combat.save();});
 let rmbDown=false,rmbLastX=0;
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 window.addEventListener('mousedown',e=>{
  if(mode!=='PLAYING'||Ops.isOpen||Phone.isOpen||HealHub.isOpen||!e.target||e.target.tagName!=='CANVAS')return;
  if(e.button===0){if(AirOps.canFire())AirOps.fireRocket();else Combat.setFire(true);}
  if(e.button===2){rmbDown=true;rmbLastX=e.clientX;if(!walker)Combat.setDriveBy(true);}
 });
 window.addEventListener('mousemove',e=>{
  if(!rmbDown||mode!=='PLAYING')return;
  let dx=Number.isFinite(e.movementX)&&e.movementX!==0?e.movementX:(e.clientX-rmbLastX);
  rmbLastX=e.clientX;
  if(!walker&&Combat.dbAim)Combat.panDriveBy(dx);
  else if(walker)walker.camYaw-=dx*0.0055;
 });
 window.addEventListener('mouseup',e=>{
  if(e.button===0)Combat.setFire(false);
  if(e.button===2){rmbDown=false;Combat.setDriveBy(false);}
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)lost();});

 $('play').onclick=()=>begin('career');$('btnCareer').onclick=()=>begin('career');
 $('freePlay').onclick=()=>begin('free');$('btnCrazyRush').onclick=()=>begin('crazy_rush');
 $('menuModes').onclick=()=>modeTo('MODES');$('modesBack').onclick=()=>modeTo('MENU');
 $('menuGarage').onclick=()=>{garageFrom='MENU';garageIdx=Vehicles.byId(wallet.state.equippedVehicle).index;modeTo('GARAGE');};
 $('pauseGarage').onclick=()=>{garageFrom='PAUSED';garageIdx=Vehicles.byId(wallet.state.equippedVehicle).index;modeTo('GARAGE');};
 $('pausePhoto').onclick=()=>PhotoMode.open();
 $('garageBack').onclick=()=>modeTo(garageFrom);
 $('tabUpgrades').onclick=()=>{garageTab='upgrades';renderGarageUI();};
 $('tabPaint').onclick=()=>{garageTab='paint';renderGarageUI();};
 $('tabWheels').onclick=()=>{garageTab='wheels';renderGarageUI();};
 $('tabNeon').onclick=()=>{garageTab='neon';renderGarageUI();};
 $('garageSearch').oninput=e=>{garageQuery=e.target.value;renderGarageUI();};
 document.querySelectorAll('#garageFilters .gFilt').forEach(b=>{b.onclick=()=>{garageFilter=b.dataset.cat;document.querySelectorAll('#garageFilters .gFilt').forEach(x=>x.classList.toggle('active',x===b));renderGarageUI();};});
 $('garageViewport').addEventListener('pointerdown',e=>{garageDragging=true;garageLastX=e.clientX;});
 window.addEventListener('pointermove',e=>{if(garageDragging&&mode==='GARAGE'){garageOrbit-=(e.clientX-garageLastX)*.008;garageLastX=e.clientX;}});
 window.addEventListener('pointerup',()=>{garageDragging=false;});

 $('menuMap').onclick=()=>{mapFrom='MENU';pickStart=false;if(!mission)mission=Missions.create(Math.random,'free');modeTo('MAP');};
  $('menuStart').onclick=()=>{mapFrom='MENU';if(!mission)mission=Missions.create(Math.random,'free');modeTo('MAP');pickStart=true;let h=document.querySelector('.mapHint');if(h){h.textContent='CLICK THE MAP TO CHOOSE WHERE YOUR RIDE BEGINS · RED ZONES ARE RESTRICTED (YOU CAN BREAK IN LATER)';h.classList.remove('bad');}root.classList.add('pickStart');};
 $('mapOpen').title='Map, routes and delivery cancellation';
 $('mapOpen').onclick=()=>{mapFrom='PAUSED';modeTo('MAP');};
 $('mapBack').onclick=()=>modeTo(mapFrom);
 $('mapCenterMe').onclick=()=>MissionUI.centerOn(player());
 $('mapZoomIn').onclick=()=>{MissionUI.setZoom(1.3);MissionUI.full(player(),mission,traffic,police);};
 $('mapZoomOut').onclick=()=>{MissionUI.setZoom(0.76);MissionUI.full(player(),mission,traffic,police);};
 $('mapReset').onclick=()=>{MissionUI.resetView();MissionUI.full(player(),mission,traffic,police);};
 $('mapPickStart').onclick=()=>{pickStart=!pickStart;root.classList.toggle('pickStart',pickStart);let h=document.querySelector('.mapHint');if(h){h.classList.remove('bad');h.textContent=pickStart?'CLICK THE MAP TO CHOOSE WHERE YOUR RIDE BEGINS · RED ZONES ARE RESTRICTED (YOU CAN BREAK IN LATER)':'Hover to preview a pin and see distance · Click to set a cyan GPS waypoint · Drag to pan · Scroll to zoom · ⚡ Fast Travel';}MissionUI.full(player(),mission,traffic,police);};
 $('mapResetStart').onclick=()=>{startSel=null;saveStart();updateStartLabel();let h=document.querySelector('.mapHint');if(h){h.classList.remove('bad');h.textContent='✔ START RESET TO DOWNTOWN (DEFAULT)';}EngineAudio.cue('coin',settings.effectsVolume*.45);MissionUI.full(player(),mission,traffic,police);};
 $('mapClearWp').onclick=()=>{if(Courier.active){Courier.end();Fever.callout('DELIVERY CANCELLED','hot');}else if(mission)Missions.setWaypoint(mission,player(),null);MissionUI.full(player(),mission,traffic,police);};

 $('menuProfile').onclick=()=>{
  let a=wallet.state,cp=Combat.P;
  let totalAch=Missions.ACH_DEFS.length+Combat.ACH.length;
  let doneAch=a.achievements.length+cp.ach.length;
  $('profileLevel').textContent=Missions.level(a.xp);
  $('profileCoins').textContent=a.coins.toLocaleString('en-US');
  $('profileDiamonds').textContent=a.diamonds.toLocaleString('en-US');
  $('profileStats').textContent=`${a.xp} XP · ${a.fares} fares · ${a.nearMisses} near misses · ${a.drifts} drifts · ${a.stunts} stunts · ${a.pursuitsEscaped||0} escapes · ${cp.kills} kills · ${cp.contracts} contracts · ${cp.bosses.length}/3 bosses · ${a.ownedVehicles.length}/31 rides · ${(a.properties||[]).length}/6 properties · ${(a.ringsCleared||[]).length}/8 sky rings · ${(a.travelled/1000).toFixed(2)} km · ${a.districts.length}/16 districts`;
  $('profileAchHead').textContent=`ACHIEVEMENTS (${doneAch} / ${totalAch}) · SAVE v7`;
  const cards=[
   ...Missions.ACH_DEFS.map(([id,title,desc,gems])=>({title,desc,gems,done:a.achievements.includes(id)})),
   ...Combat.ACH.map(([id,title,gems])=>({title,desc:'Combat & Operations milestone',gems,done:cp.ach.includes(id)}))
  ];
  $('profileBadges').replaceChildren(...cards.map(c=>{
   let el=document.createElement('div');el.className='achCard'+(c.done?' done':'');
   el.innerHTML=`<div><strong>${c.done?'✓ ':''}${c.title}</strong><small>${c.desc}</small></div><b>${c.done?'UNLOCKED':'◆ '+c.gems}</b>`;
   return el;
  }));
  modeTo('PROFILE');
 };
 $('profileBack').onclick=()=>modeTo('MENU');

 $('rewReplay').onclick=()=>{
  if(lastRaceLaunch){
   let lr=lastRaceLaunch;
   if(lr.kind==='street'){modeTo('PLAYING');StreetRace.start(lr.key);}
   else if(lr.kind==='ops'){modeTo('PLAYING');Ops.startRace(lr.key,true);}
   else{abortAllRaces();RaceBrief.open('timetrial','time_trial','PLAYING');RaceBrief.launch();}
  }else begin(mission?.gameMode||'career');
 };
 $('rewContinue').onclick=()=>{
  lastRaceLaunch=null;
  if(mission){if(mission.gameMode!=='career')mission.gameMode='free';mission.suspended=true;mission.finished=false;mission.phase='pickup';mission.ttCountdown=0;mission.target=null;if(!mission.customWaypoint)mission.route=null;}
  modeTo('PLAYING');
 };
 $('rewNext').onclick=()=>{
  if(lastRaceLaunch){let lr=lastRaceLaunch;lastRaceLaunch=null;RaceBrief.open(lr.kind,lr.key,'PLAYING');}
  else if(mission?.gameMode==='career'){mission.suspended=false;Missions.offer(mission,s);modeTo('PLAYING');}
  else begin(mission?.gameMode||'career');
 };

 $('enableFares').onclick=()=>{if(!Courier.active&&!isAnyRaceActive()&&mission){mission.suspended=false;mission.gameMode='career';Missions.offer(mission,s);modeTo('PLAYING');}};
 $('menuSettings').onclick=openSettings;$('pauseSettings').onclick=openSettings;$('settingsBack').onclick=()=>modeTo(from);
 $('pauseButton').onclick=pause;$('resume').onclick=()=>{EngineAudio.start();modeTo('PLAYING');};
 $('restart').onclick=()=>isAnyRaceActive()?$('pauseRestartRace').click():begin(mission?.gameMode||'career');$('exit').onclick=()=>{abortAllRaces();if(Courier.active)Courier.end();Ops.reset();mission=Missions.create(Math.random,'free');modeTo('MENU');};$('retry').onclick=()=>location.reload();
 $('cancelFare').onclick=()=>{if(!isAnyRaceActive()&&mission?.gameMode==='career'&&mission&&!mission.suspended){Missions.cancel(mission,s);modeTo('PLAYING');}};
 if($('rbStart'))$('rbStart').onclick=()=>RaceBrief.launch();
 if($('rbCancel'))$('rbCancel').onclick=()=>RaceBrief.close();
 if($('pauseRestartRace'))$('pauseRestartRace').onclick=()=>{
  if(StreetRace.active){let id=StreetRace.active.circ.id;modeTo('PLAYING');StreetRace.start(id);}
  else if(Ops.active&&Ops.active.type==='race'){let ci=Ops.active.ci;modeTo('PLAYING');Ops.startRace(ci,true);}
  else if(isTimeTrialRacing()){abortAllRaces();RaceBrief.open('timetrial','time_trial','PLAYING');RaceBrief.launch();}
 };
 if($('pauseAbandonRace'))$('pauseAbandonRace').onclick=()=>{
  abortAllRaces();modeTo('PLAYING');Fever.callout('RACE ABANDONED','hot');
 };
 $('volume').value=Math.round(settings.volume*100);$('volumeLabel').textContent=$('volume').value+'%';$('mute').checked=settings.muted;
 
  $('volume').oninput=e=>{settings.volume=Number(e.target.value)/100;$('volumeLabel').textContent=e.target.value+'%';persist();};
 $('mute').onchange=e=>{settings.muted=e.target.checked;persist();};
 const TierSys=(()=>{
  const ORDER=['low','balanced','high','ultra'],BASE={...qualities.Ultra};
  const T={
   low:{dpr:.85,pixels:900000,far:520,lod:180,wheel:12,shadow:0,msaa:0,tg:{shadows:false,bloom:false,pbr:false,density:16}},
   balanced:{dpr:1,pixels:1600000,far:700,lod:240,wheel:20,shadow:1024,msaa:2,tg:{shadows:true,bloom:false,pbr:true,density:16}},
   high:{dpr:1.25,pixels:2600000,far:900,lod:300,wheel:28,shadow:2048,msaa:4,tg:{shadows:true,bloom:!IS_MOB,pbr:true,density:IS_MOB?16:22}},
   ultra:{dpr:1.5,pixels:3800000,far:1060,lod:340,wheel:36,shadow:3072,msaa:4,tg:{shadows:true,bloom:!IS_MOB,pbr:true,density:IS_MOB?16:22}}
  };
  let downgrades=0,bad=0,gpu='';
  function detect(){
   try{
    let c=document.createElement('canvas'),g=c.getContext('webgl2'),temp=true;
    if(g){let e=g.getExtension('WEBGL_debug_renderer_info');gpu=e?String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)):String(g.getParameter(g.RENDERER));if(temp){let l=g.getExtension('WEBGL_lose_context');if(l)l.loseContext();}}
   }catch(e){console.warn('UH:',e&&e.message);}
   window.__UH_GPU=gpu;
   const gl2=gpu.toLowerCase(),mem=navigator.deviceMemory||4,cores=navigator.hardwareConcurrency||4;
   if(/swiftshader|llvmpipe|software|basic render|softpipe/.test(gl2))return 'low';
   if(IS_MOB)return (mem<=3||cores<=4)?'low':'balanced';
   if(/apple m\d|apple gpu/.test(gl2))return 'ultra';
   if(/intel/.test(gl2))return /arc|iris xe/.test(gl2)?'high':'balanced';
   if(/rtx|rx [5-9]\d{3}|radeon pro|geforce gtx 1[06]\d0|gtx 16|arc a/.test(gl2))return 'ultra';
   if(/nvidia|geforce|radeon|amd/.test(gl2))return 'high';
   return mem<=2||cores<=2?'balanced':'high';
  }
  const resolved=()=>settings.tier==='auto'?(ORDER.includes(settings.autoTier)?settings.autoTier:'high'):settings.tier;
  function apply(name,toggles){
   const t=T[name]||T.ultra,cap=(k)=>Math.min(BASE[k],t[k]);
   Object.assign(qualities.Ultra,BASE,{dpr:cap('dpr'),pixels:cap('pixels'),far:cap('far'),lod:cap('lod'),wheel:cap('wheel'),shadow:name==='ultra'?BASE.shadow:Math.min(BASE.shadow,t.shadow)});
   window.__UH_MSAA=t.msaa;
   if(toggles)Object.assign(settings,t.tg);
   if(typeof clearWheelMeshes==='function')clearWheelMeshes();
  }
  function init(){const first=settings.tier==='auto'&&!ORDER.includes(settings.autoTier);if(first)settings.autoTier=detect();else detect();const weak=['low','balanced'].includes(resolved());apply(resolved(),first&&(!!window.__UH_FIRST_RUN||weak));if(first)persist();}
  function choose(v){settings.tier=v;if(v==='auto')settings.autoTier=detect();apply(resolved(),true);adaptiveScale=1;persist();}
  function reset(){settings.autoTier=detect();apply(resolved(),true);}
  function resetGov(){downgrades=0;bad=0;}
  function stepDown(){if(settings.tier!=='auto')return false;const i=ORDER.indexOf(resolved());if(i<=0)return false;settings.autoTier=ORDER[i-1];apply(ORDER[i-1],true);persist();return true;}
  function observe(avg,scale,inPlay){
   if(!inPlay||settings.tier!=='auto'){bad=0;return false;}
   if(avg>30&&(scale<=.8||!settings.adaptive))bad+=.8;else bad=Math.max(0,bad-.8);
   if(bad>=6&&downgrades<2&&stepDown()){bad=0;downgrades++;adaptiveScale=1;return true;}
   return false;
  }
  return {resetGov,ORDER,T,detect,resolved,apply,init,choose,reset,stepDown,observe,names:()=>ORDER.slice(),gpu:()=>gpu,name:()=>(settings.tier==='auto'?'AUTO · ':'')+resolved().toUpperCase()};
 })();
 function basePreset(){const u=qualities.Ultra;return settings.perf?{...u,dpr:Math.min(u.dpr,1),pixels:Math.min(u.pixels,1500000),far:Math.min(u.far,700),lod:Math.min(u.lod,230)}:u;}
 function tierBadge(){return TierSys.resolved().toUpperCase()+(settings.perf?'·PERF':'');}
 function qualityInfo(){
  let p=basePreset(),ms=window.__UH_MSAA===undefined?4:window.__UH_MSAA;
  $('qualityInfo').textContent=`${TierSys.name()}${settings.perf?' + PERFORMANCE MODE':''} · ${p.dpr}× DPR · View ${Math.round(p.far*(settings.viewDist||1))}m · PBR ${settings.pbr?'ON':'OFF'} · Shadows ${settings.shadows&&p.shadow?p.shadow+'px':'OFF'} · Bloom ${settings.bloom?'HDR'+(ms>1?' + '+ms+'×MSAA':''):'OFF'}`;
  let qn=$('qualityName');if(qn)qn.textContent=TierSys.name();
  let ps=$('perfStatus');if(ps){ps.textContent=settings.perf?'PERFORMANCE MODE: ON — render capped at 1.0× DPR / 1.5 MP, view distance max '+Math.round(p.far)+' m, closer LOD.':'PERFORMANCE MODE: OFF — full '+TierSys.resolved().toUpperCase()+' resolution and view distance.';ps.dataset.on=settings.perf?'1':'0';}
  let qb=$('qualityBadge');if(qb)qb.textContent=tierBadge();
 }
 function syncGfxUI(){
  settings.quality='Ultra';$('optPBR').checked=settings.pbr;$('optShadows').checked=settings.shadows;$('optBloom').checked=settings.bloom;if($('optPerf'))$('optPerf').checked=!!settings.perf;
  if($('tier'))$('tier').value=settings.tier;if($('contrast'))$('contrast').checked=!!settings.contrast;root.classList.toggle('hc',!!settings.contrast);qualityInfo();
 }
 TierSys.init();
 syncGfxUI();
 if($('tier'))$('tier').onchange=e=>{TierSys.choose(e.target.value);syncGfxUI();};
 if($('contrast'))$('contrast').onchange=e=>{settings.contrast=e.target.checked;syncGfxUI();persist();};
 $('optPBR').onchange=e=>{settings.pbr=e.target.checked;qualityInfo();persist();};
 $('optShadows').onchange=e=>{settings.shadows=e.target.checked;qualityInfo();persist();};
 $('optBloom').onchange=e=>{settings.bloom=e.target.checked;qualityInfo();persist();};
  if($('optPerf')){$('optPerf').checked=!!settings.perf;$('optPerf').onchange=e=>{settings.perf=e.target.checked;qualityInfo();persist();};}
 for(let key of ['diagnostics','chevrons','adaptive','driveAssist']){$(key).checked=settings[key];$(key).onchange=e=>{settings[key]=e.target.checked;persist();};}
 function syncHintsUI(){root.dataset.hints=settings.showHints?'on':'off';if($('showHints'))$('showHints').checked=!!settings.showHints;if($('pauseHintsToggle'))$('pauseHintsToggle').checked=!!settings.showHints;}
 syncHintsUI();
 if($('showHints'))$('showHints').onchange=e=>{settings.showHints=e.target.checked;syncHintsUI();persist();};
 if($('pauseHintsToggle'))$('pauseHintsToggle').onchange=e=>{settings.showHints=e.target.checked;syncHintsUI();persist();};
 $('touchToggle').checked=!!settings.touchPad;$('touchToggle').onchange=e=>{settings.touchPad=e.target.checked;QuickUX.syncTouchUI();persist();};
 for(let key of ['shake','engineVolume','effectsVolume','musicVolume']){$(key).value=Math.round(settings[key]*100);$(key+'Label').textContent=$(key).value+'%';$(key).oninput=e=>{settings[key]=Number(e.target.value)/100;$(key+'Label').textContent=e.target.value+'%';persist();};}
 $('density').value=String(settings.density);$('density').onchange=e=>{settings.density=Number(e.target.value);persist();};
 if($('replaySplashBtn'))$('replaySplashBtn').onclick=()=>{modeTo('MENU');SplashIntro.replay();};
 $('defaults').onclick=()=>{
  settings=makeDefaultSettings();TierSys.reset();
  $('volume').value=Math.round(settings.volume*100);$('volumeLabel').textContent=$('volume').value+'%';$('mute').checked=!!settings.muted;
  clearWheelMeshes();syncGfxUI();
  for(let key of ['diagnostics','chevrons','adaptive','driveAssist'])$(key).checked=settings[key];
  $('touchToggle').checked=IS_MOB;QuickUX.syncTouchUI();syncHintsUI();
  for(let key of ['shake','engineVolume','effectsVolume','musicVolume']){$(key).value=Math.round(settings[key]*100);$(key+'Label').textContent=$(key).value+'%';}
  $('density').value=String(settings.density);Extras.reset();adaptiveScale=1;persist();
 };

 function saveNoticeFor(st){st=String(st||'');if(/^SAVE INVALID/.test(st))return 'Your saved progress could not be read, so a fresh profile is running and the old data is NOT overwritten. Open Settings and use Restore Backup or Import JSON to recover it.';if(/STORAGE UNAVAILABLE/.test(st))return 'This browser is blocking storage, so progress cannot be saved. You can still play and use Settings > Export JSON to keep a backup.';return '';}
 function syncSaveNotice(){const t=saveNoticeFor(wallet.status),e=$('saveNotice');if(!e)return;e.hidden=!t;const x=$('saveNoticeText');if(x)x.textContent=t;}
 function saveMessage(t){$('saveMessage').textContent=t;syncSaveNotice();}
 $('exportSave').onclick=()=>{try{Combat.save();const day=new Date().toISOString().slice(0,10);const blob=new Blob([wallet.export()],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='URBAN_HAVOC_v'+UH.version.replace(/\./g,'_')+'_SAVE_'+day+'.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},800);try{localStorage.setItem('uh.lastExport',String(Date.now()));}catch(e){console.warn('UH:',e&&e.message);}saveMessage('Save exported · '+day+'. Keep the file somewhere safe.');}catch(e){console.warn('UH:',e&&e.message);saveMessage('Export failed.');}};
 $('importSave').onclick=()=>$('saveFile').click();
 $('saveFile').onchange=async e=>{let f=e.target.files[0];if(f&&f.size<=1048576){const controls=['importSave','restoreSave','resetSave'].map($);controls.forEach(b=>b.disabled=true);try{let raw=await f.text();if(confirm('Replace progress and end any paused session?'))saveMessage(wallet.import(raw)?('Imported · '+wallet.status):'Invalid save file; existing progress kept.');}catch(err){console.warn('UH:',err&&err.message);saveMessage('Could not read file.');}finally{controls.forEach(b=>b.disabled=false);}}else if(f)saveMessage('File too large. Maximum 1 MB.');e.target.value='';};
 $('restoreSave').onclick=()=>{if(confirm('Restore the last backup and end any paused session?'))saveMessage(wallet.restore()?('Backup restored · '+wallet.status):'No valid backup available.');};
 $('resetSave').onclick=()=>{if(confirm('Reset progress and end any paused session?')){wallet.reset();saveMessage('Reset · '+wallet.status);}};

 const modeObserver=new MutationObserver(()=>{held.clear();k={};hornHeld=false;EngineAudio.horn(false);});modeObserver.observe(root,{attributes:true,attributeFilter:['data-mode']});
 // RMB camera turning unified in window mousemove handler (v6.3)

 function impactFX(c){
  if(effectCooldown>0)return;effectCooldown=.22;
  let power=Math.max(1,Math.min(35,c?.lastImpact||Math.abs(s.actual)));
  EngineAudio.cue('impact',settings.effectsVolume);shakeTime=.26;shakePower=power/35;
  let dx=c?c.x-s.x:-Math.sin(s.yaw),dz=c?c.z-s.z:-Math.cos(s.yaw),n=Math.hypot(dx,dz)||1;
  let x=s.x+dx/n*1.7,z=s.z+dz/n*1.7,y=(s.y||0)+.65;
  for(let i=0;i<Math.min(16,4+power*.4);i++){
   if(particles.length>=48)particles.shift();
   let a=i*2.399963;particles.push({x,y,z,vx:Math.cos(a)*(2+power*.12),vy:1.2+power*.09,vz:Math.sin(a)*(2+power*.12),life:.28+i*.014,spark:true});
  }
 }
 function updateFX(dt){
  effectCooldown=Math.max(0,effectCooldown-dt);shakeTime=Math.max(0,shakeTime-dt);
  for(let i=_pCount-1;i>=0;i--){
   let p=_pSlots[i];p.life-=dt;
   if(p.life<=0){_pCount--;let tmp=_pSlots[i];_pSlots[i]=_pSlots[_pCount];_pSlots[_pCount]=tmp;continue;}
   p.x+=p.vx*dt;p.z+=p.vz*dt;p.y=Math.max(.06,p.y+p.vy*dt);p.vy-=p.spark?9*dt:.08*dt;
  }
  for(let i=_sCount-1;i>=0;i--){
   let b=_sSlots[i];b.life-=dt;
   if(b.life<=0){_sCount--;let tmp=_sSlots[i];_sSlots[i]=_sSlots[_sCount];_sSlots[_sCount]=tmp;continue;}
   b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;
   let damp=Math.exp(-dt*2.4);b.vx*=damp;b.vz*=damp;
   b.size+=b.grow*dt;b.rot+=b.spin*dt;
  }
 }

 function chunkUpload(c,near){
  if(!c.gpu)c.gpu={};
  if(near&&!c.gpu.main){let m=c.build();Object.assign(c.gpu,{main:r.upload(m.mesh),detail:r.upload(m.detail),shade:r.upload(m.shade)});}
  if(!near&&!c.gpu.far)c.gpu.far=r.upload(c.buildFar());
  c.used=renderFrame;return c.gpu;
 }
 function prune(){
  if(renderFrame%90!==0)return;
  for(let c of world.chunks)if(c.gpu&&renderFrame-c.used>120){for(let m of Object.values(c.gpu)){r.gl.deleteBuffer(m.buf);r.gl.deleteVertexArray(m.vao);}c.gpu=null;}
 }
 function inView(c,cam,q,pad=6){
  let dx=c.x-cam.eye[0],dz=c.z-cam.eye[2],d=Math.hypot(dx,dz),fx=cam.at[0]-cam.eye[0],fz=cam.at[2]-cam.eye[2];
  return d<=q.far+pad&&(d<16||(dx*fx+dz*fz)/(d*Math.hypot(fx,fz)||1)>.30-pad/Math.max(1,d));
 }
 const airBodies={},rotors={};
 function getAirBody(id){return airBodies[id]||(airBodies[id]=r.upload(Vehicles.body(id)));}
 function getRotor(id){if(id in rotors)return rotors[id];let rs=Vehicles.rotorSpec(id);return rotors[id]=rs?{...rs,gm:r.upload(rs.mesh)}:null;}
 function drawVehicle(c,qualityName,angle=0,active=false,forcedMat=null){
  let v=Vehicles.classes[c.classId]||Vehicles.classes[0];
  let mat=forcedMat||G.model(c.x,c.y||0,c.z,c.yaw);
  if(v.air&&!forcedMat){mat=G.mul(mat,G.rx(c.pitchA||0));mat=G.mul(mat,G.rz(c.rollA||0));}
  if(!forcedMat&&active&&!v.air){let pit=(arcade?.pitch||0)+(c.squat||0);if(pit)mat=G.mul(mat,G.rx(pit));}
  if(!forcedMat&&active&&c.roll)mat=G.mul(mat,G.rz(c.roll));
  r.draw(active&&v.air?getAirBody(c.classId):getBodyMesh(c.classId),mat);
  if(v.air&&(active||mode==='GARAGE')){let rs=getRotor(c.classId);if(rs){let rm=G.mul(mat,G.model(rs.x,rs.y,rs.z,0));rm=G.mul(rm,rs.axis==='y'?G.model(0,0,0,c.spin||0):G.rz(c.spin||0));r.draw(rs.gm,rm);}}
  if(v.isMoto&&active)r.draw(motoRiderMesh,mat);
  if(c.classId===0&&(active||mode==='MENU')){
   let leanRoll=active?((c.steer||0)*-0.14+(Combat.dbSide||-1)*Combat.dbBlend*-0.24):0;
   let dMat=active?G.mul(mat,G.rz(leanRoll)):mat;
   r.draw(driverSeatMesh,dMat);
   if(active&&mission&&!mission.suspended&&mission.phase==='dropoff')r.draw(fareSeatMesh,mat);
   if(active&&Companion.riding){if(!taxiShotgunMesh)taxiShotgunMesh=r.upload(Taxi.shotgun());r.draw(taxiShotgunMesh,mat);}
  }
  if(active&&!walker)Combat.drawDriveBy(mat,c);
  if(active||mode==='GARAGE'||mode==='MENU'||c.neonId)Underglow.draw(c,mat,active||mode==='GARAGE'||mode==='MENU');
  let wm=getWheelMesh(c.classId,qualityName);
  for(let w of Vehicles.wheelPositions(c.classId)){
   let m=G.mul(mat,G.model(w.x,w.r,w.z,w.steer&&active?(c.steer||0):0));m=G.mul(m,G.rx(angle));
   let sc=w.r/.386,sx=v.isMoto?sc*.55:sc;
   m[0]*=sx;m[1]*=sx;m[2]*=sx;m[4]*=sc;m[5]*=sc;m[6]*=sc;m[8]*=sc;m[9]*=sc;m[10]*=sc;
   r.draw(wm,m);
  }
  if(active&&(arcade?.boost||(c.raceBoostT||0)>0)&&!v.isMoto)r.draw(arcadeMeshes.flame,mat);
  if(active&&k.back&&c.v>0&&vehicleBrakes[c.classId])r.draw(vehicleBrakes[c.classId],mat);
 }
 function drawVehicleShadow(c,angle=0,active=false,forcedMat=null){
  let v=Vehicles.classes[c.classId]||Vehicles.classes[0];
  let mat=forcedMat||G.model(c.x,c.y||0,c.z,c.yaw);
  if(v.air&&!forcedMat){mat=G.mul(mat,G.rx(c.pitchA||0));mat=G.mul(mat,G.rz(c.rollA||0));}
  if(!forcedMat&&active&&!v.air){let pit=(arcade?.pitch||0)+(c.squat||0);if(pit)mat=G.mul(mat,G.rx(pit));}
  if(!forcedMat&&active&&c.roll)mat=G.mul(mat,G.rz(c.roll));
  r.drawShadow(active&&v.air?getAirBody(c.classId):getBodyMesh(c.classId),mat);
  if(v.isMoto&&active)r.drawShadow(motoRiderMesh,mat);
  if(c.classId===0&&(active||mode==='MENU')){
   r.drawShadow(driverSeatMesh,mat);
   if(active&&mission&&!mission.suspended&&mission.phase==='dropoff')r.drawShadow(fareSeatMesh,mat);
  }
 }
 function buildHeadlightCones(){
  let m=new G.Mesh(),C=G.C,col=C('fff4d8');
  for(let sx of [-.62,.62]){
   m.tube([sx,.64,-2.25],[sx*1.45,.15,-14.5],.14,1.35,col,10,5.0);
  }
  return m;
 }
 function buildSignalMeshes(){
  let C=G.C,base=new G.Mesh(),red=new G.Mesh(),green=new G.Mesh();
  base.tube([0,0,0],[0,4.7,0],.10,.08,C('53636a'),7);
  base.box(0,4.3,0,.36,.9,.34,C('20262d'),.24);
  base.box(0,4.86,0,.44,.12,.42,C('26323a'),.25);
  for(let side of [-1,1]){
   for(let y of [4.05,4.30,4.55])base.box(0,y,side*.185,.19,.17,.028,C('383e3f'),.1);
   red.box(0,4.55,side*.21,.19,.17,.04,C('ff253b'),1.88);
   green.box(0,4.05,side*.21,.19,.17,.04,C('29ef80'),1.88);
  }
  return [r.upload(base),r.upload(red),r.upload(green)];
 }
 function buildGarageShowroom(){
  let m=new G.Mesh(),C=G.C;
  // Mirror-gloss dark terrazzo showroom floor
  m.flat(0,0,0,34,34,C('131b24'),.62);
  // Multi-tier glowing holographic turntable plinth
  m.tube([0,0,0],[0,.18,0],3.85,3.55,C('192534'),40,.78);
  m.tube([0,.01,0],[0,.07,0],4.4,4.25,C('121c28'),40,.85);
  for(let i=0;i<48;i++){
   let a=i*Math.PI/24,b=(i+1)*Math.PI/24;
   m.quad([Math.cos(a)*3.56,.19,Math.sin(a)*3.56],[Math.cos(b)*3.56,.19,Math.sin(b)*3.56],[Math.cos(b)*3.78,.19,Math.sin(b)*3.78],[Math.cos(a)*3.78,.19,Math.sin(a)*3.78],C('00e5ff'),1.85);
   m.quad([Math.cos(a)*4.35,.08,Math.sin(a)*4.35],[Math.cos(b)*4.35,.08,Math.sin(b)*4.35],[Math.cos(b)*4.48,.08,Math.sin(b)*4.48],[Math.cos(a)*4.48,.08,Math.sin(a)*4.48],C('ffc107'),1.55);
  }
  // Architectural rear studio wall with horizontal illuminated accent strips
  m.box(0,4.8,-11.5,30,9.6,.7,C('131e2c'),.42);
  for(let y of [1.4,4.8,8.0])m.box(0,y,-11.08,24,.12,.08,y===4.8?C('ffc107'):C('00d9ff'),1.75);
  // 4 architectural columns with vertical LED strips
  for(let cx of [-10.5,10.5])for(let cz of [-8.5,6.5]){
   m.box(cx,4.8,cz,1.1,9.6,1.1,C('1b2a3c'),.45);
   m.box(cx>0?cx-.58:cx+.58,4.8,cz,.09,8.4,.12,C('00d9ff'),1.65);
  }
  // Overhead studio softbox ceiling light banks
  for(let x=-8;x<=8;x+=4)m.box(x,7.4,0,.45,.14,15,C('fff2d2'),1.92);
  return m;
 }

 function paint(dt){
  renderFrame++;worldTime+=dt;
  const preset0=basePreset(),preset={...preset0,far:preset0.far*(settings.viewDist||1),scale:preset0.scale*(settings.resScale||1)},q=settings.adaptive?{...preset,scale:preset.scale*adaptiveScale}:preset;
  const useShadows=settings.shadows&&q.shadow>0;
  const useBloom=settings.bloom;

  if(mode==='GARAGE'){
   if(!garageDragging)garageOrbit+=dt*.36;
   let gV=Vehicles.classes[garageIdx]||Vehicles.classes[0];
   let gSc=gV.id==='airliner'?2.9:gV.cat==='jet'?1.9:gV.cat==='plane'?1.75:gV.cat==='heli'?1.75:gV.tank?1.4:1.0;
   let cam={eye:[Math.sin(garageOrbit)*6.6*gSc,2.15*Math.sqrt(gSc),Math.cos(garageOrbit)*6.6*gSc],at:[0,gV.id==='airliner'?2.4:.85,0]};
   root.classList.remove('sunset');root.classList.add('night');
   let preview={classId:garageIdx,x:0,y:.19,z:0,yaw:0,steer:.22,roll:0,v:0,spin:worldTime*4};
   let pMat=G.model(0,.19,0,0);
   if(useShadows&&r.beginShadow([0,.5,0],[.45,.88,.55],12,Math.min(q.shadow,1024))){
    drawVehicleShadow(preview,0,false,pMat);
    r.endShadow();
   }
   r.begin(cam.eye,cam.at,Math.PI*.28,q,'night',{garage:true,bloom:useBloom,enhance:true,pbr:false,time:worldTime});
   r.draw(garageFloorMesh);
   r.gl.enable(r.gl.BLEND);r.gl.depthMask(false);r.draw(shadow,pMat);r.gl.depthMask(true);r.gl.disable(r.gl.BLEND);
   drawVehicle(preview,settings.quality,0,false,pMat);
   r.endPost(cam.eye,{speedFX:0});
   return;
  }

  let menu=(mode==='MENU'||mode==='PROFILE'||mode==='MODES'||(mode==='MAP'&&mapFrom==='MENU')||(mode==='SETTINGS'&&from==='MENU'));
  let isPhoto=(mode==='PHOTO');
  let pCam=isPhoto?PhotoMode.getCamera():null;
  let envObj=menu?{...G.ENVIRONMENTS.sunset,envKey:'sunset',label:'GOLDEN SUNSET'}:SkyClock.current(isPhoto?pCam.env:null);
  let activeEnv=envObj.envKey||'day';
  liveEnv=activeEnv;
  root.classList.toggle('sunset',activeEnv==='sunset');
  root.classList.toggle('night',activeEnv==='night'||activeEnv==='rain');

  let cam,pose=menu?Physics.spawn():s;
  if(isPhoto){cam={eye:pCam.eye,at:pCam.at};}
  else if(menu){menuTime+=dt;let a=.32*Math.sin(menuTime*.24);cam={eye:[pose.x+5.4+a,2.15,pose.z-5.6],at:[pose.x+0.9,.95,pose.z+.4]};}
  else{
   cam=gameplayCamera(dt);
   if(settings.shake>0&&!Controls.reduced&&shakeTime>0&&mode==='PLAYING'){
    let j=shakeTime/.26*shakePower*settings.shake*.14;
    cam={eye:[cam.eye[0]+Math.sin(renderFrame*2.8)*j,cam.eye[1]+Math.cos(renderFrame*2.2)*j*.7,cam.eye[2]],at:cam.at};
   }
  }

  boostView+=((!menu&&!isPhoto&&arcade?.boost?1:0)-boostView)*(1-Math.exp(-dt*5));
  const fov=isPhoto?pCam.fov:menu?Math.PI*.31:(Math.PI*(60+(walker?Math.min(5,Math.abs(s.v)/9):Math.min(10,Math.abs(s.actual||0)/5.2)+(camMode===CAM_HOOD?10:0))+boostView*8+Fever.kick*5*(Controls.reduced?0:1))/180);

  let aspect=SmoothSim.vw/Math.max(1,SmoothSim.vh);
  let visible=world.chunks.filter(c=>City.visible(c,cam.eye,cam.at,q,aspect,fov))
   .map(c=>({c,d:Math.hypot(c.x-cam.eye[0],c.z-cam.eye[2])})).sort((a,b)=>a.d-b.d);
  let promotions=0,farBuilds=0,streamT0=performance.now();
  let drawChunks=[];
  for(const {c,d} of visible){
   const desired=d<q.lod+c.radius*.65;
   let overBudget=(performance.now()-streamT0)>3.2;
   let hasNear=!!c.gpu?.main,hasFar=!!c.gpu?.far;
   let near=desired&&(hasNear||(!overBudget&&promotions<1));
   if(near&&!hasNear)promotions++;
   if(!near&&!hasFar){
    if(overBudget||farBuilds>=2){if(hasNear){drawChunks.push({c,d,near:true,g:c.gpu});}continue;}
    farBuilds++;
   }
   let g=chunkUpload(c,near);
   drawChunks.push({c,d,near,g});
  }

  // PASS 1: Real-Time PCF Directional Shadow Map
  let shCenter=menu?[pose.x,0,pose.z]:[player().x,player().y||0,player().z];
  let didShadow=false;
  if(useShadows&&r.beginShadow(shCenter,envObj.sun,menu?48:92,q.shadow)){
   didShadow=true;
   for(const {c,d,near,g} of drawChunks){
    if(d<105+c.radius)r.drawShadow(near?g.main:g.far);
   }
   if(menu){
    let eqIdx=Vehicles.byId(wallet.state.equippedVehicle).index;
    drawVehicleShadow({classId:eqIdx,x:pose.x,y:0,z:pose.z,yaw:pose.yaw},0,false);
    for(let [cid,dx,dz,dyaw] of [[15,-3.2,2.4,.28],[6,3.4,2.8,-.22],[16,-6.0,5.2,.35],[18,5.6,1.2,-.35]]){
     r.drawShadow(getParkedMesh(cid,true),G.model(pose.x+dx,0,pose.z+dz,pose.yaw+dyaw));
    }
   }else{
    if(!walker)drawVehicleShadow(s,wheelAngle,true);
    else for(let [name,m] of Pedestrian.parts(walker))r.drawShadow(personMeshes[name],m);
    for(let p of citizens)if(Math.hypot(p.x-shCenter[0],p.z-shCenter[2])<25)for(let [name,m] of Pedestrian.parts(p))r.drawShadow(personMeshes[name],m);
    if(traffic){
     for(let c of traffic.cars){
      if(Math.hypot(c.x-shCenter[0],c.z-shCenter[2])>95)continue;
      let slot=trafficMeshes[c.type][c.color];
      let tm=slot[1]||slot[0];
      if(tm)r.drawShadow(tm,G.model(c.x,c.y||0,c.z,c.yaw));
     }
    }
    for(let u of police.units)if(Math.hypot(u.x-shCenter[0],u.z-shCenter[2])<95)r.drawShadow(getParkedMesh(u.classId,true),G.model(u.x,u.y||0,u.z,u.yaw));
    for(let c of vehicles){if(!walker&&c===s)continue;if(Math.hypot(c.x-shCenter[0],c.z-shCenter[2])<90)r.drawShadow(getParkedMesh(c.classId,true),G.model(c.x,c.y||0,c.z,c.yaw));}
    if(arcade)for(let a of arcade.ramps)if(Math.hypot(a.x-shCenter[0],a.z-shCenter[2])<95)r.drawShadow(a.raceRamp?arcadeMeshes.raceRamp:arcadeMeshes.ramp,G.model(a.x,a.y||0,a.z,a.yaw));
   }
   r.endShadow();
  }

  // Compute twin headlight positions, brake/nitro tail ground light & closest active police strobe
  let pSin=Math.sin(pose.yaw),pCos=Math.cos(pose.yaw),py0=(pose.y||0);
  let headPosL=[pose.x-pSin*2.25-pCos*.66,py0+.72,pose.z-pCos*2.25+pSin*.66];
  let headPosR=[pose.x-pSin*2.25+pCos*.66,py0+.72,pose.z-pCos*2.25-pSin*.66];
  let headDir=[-pSin,-.13,-pCos];
  let brakingNow=(!menu&&!walker&&k.back&&s.v>0.2);
  let boostingNow=(!menu&&!walker&&!!arcade?.boost);
  let tailPos=[pose.x+pSin*2.55,py0+.62,pose.z+pCos*2.55];
  let tailCol=boostingNow?[0.15,1.85,2.65]:brakingNow?[2.25,0.12,0.18]:((!menu&&!walker&&envObj.night>0.18)?[0.75,0.05,0.08]:[0,0,0]);
  let closestCop=(police&&police.closestCop&&!police.closestCop.dead)?police.closestCop:(police?.units.find(u=>!u.dead)||null);

  // PASS 2: Main Linear HDR Scene Render
  r.begin(cam.eye,cam.at,fov,q,envObj,{vw:SmoothSim.vw,vh:SmoothSim.vh,roll:isPhoto?pCam.roll:0,
   time:worldTime,bloom:useBloom,enhance:true,pbr:settings.pbr,
   headPosL:walker?[0,-999,0]:headPosL,headPosR:walker?[0,-999,0]:headPosR,headDir,
   tailPos,tailCol,
   policePos:closestCop?[closestCop.x,(closestCop.y||0)+1.5,closestCop.z]:[0,-999,0],
   policeFlash:(!menu&&police.stars>0&&closestCop)?1:0
  });

  r.draw(world.main);
  for(let sig of City.signals){if(!inView(sig,cam,{...q,far:160},14))continue;let phase=City.signalPhase(sig.x,sig.z,traffic?.time||worldTime);
   for(let axis of [0,1]){let x=sig.x+(axis===0?(ROAD_W/2+.7):-(ROAD_W/2+.7)),z=sig.z+(axis===0?-(ROAD_W/2+.7):(ROAD_W/2+.7)),mat=G.model(x,Terrain.height(x,z),z,axis*Math.PI/2);r.draw(signalMeshes[0],mat);r.draw(signalMeshes[phase===axis?2:1],mat);}
  }
  for(const {c,d,near,g} of drawChunks){
   r.draw(near?g.main:g.far,undefined,c.core&&near&&d<q.lod?0:1);
   if(near){
    if(d<q.lod)r.draw(g.detail);
    {r.gl.enable(r.gl.BLEND);r.gl.depthMask(false);r.draw(g.shade,G.model(0,.16,0));r.gl.depthMask(true);r.gl.disable(r.gl.BLEND);}
   }
  }
  {r.gl.enable(r.gl.BLEND);r.gl.depthMask(false);r.draw(world.shade,G.model(0,.16,0));r.gl.depthMask(true);r.gl.disable(r.gl.BLEND);}

  if(menu){
   let eqIdx=Vehicles.byId(wallet.state.equippedVehicle).index;
   r.gl.enable(r.gl.BLEND);r.gl.depthMask(false);r.draw(shadow,G.model(pose.x,.13,pose.z,pose.yaw));r.gl.depthMask(true);r.gl.disable(r.gl.BLEND);
   drawVehicle({classId:eqIdx,x:pose.x,y:0,z:pose.z,yaw:pose.yaw,steer:.15},settings.quality,0,false);
   for(let [cid,dx,dz,dyaw] of [[15,-3.2,2.4,.28],[6,3.4,2.8,-.22],[16,-6.0,5.2,.35],[18,5.6,1.2,-.35]]){
    r.draw(getParkedMesh(cid,false),G.model(pose.x+dx,0,pose.z+dz,pose.yaw+dyaw));
   }
  }else{
   if(traffic){
    for(let c of traffic.cars){
     let d=Math.hypot(c.x-cam.eye[0],c.z-cam.eye[2]);
     if(d>Math.min(q.far,240)||!inView(c,cam,q,5))continue;
     let tm=G.model(c.x,c.y||0,c.z,c.yaw);
     if(d<55){r.gl.enable(r.gl.BLEND);r.gl.depthMask(false);r.draw(trafficShadow,G.mul(tm,G.model(0,.13,0)));r.gl.depthMask(true);r.gl.disable(r.gl.BLEND);}
     let lod=d>q.lod*.65?1:0,slot=trafficMeshes[c.type][c.color];
     slot[lod]??=r.upload(TrafficVisual.vehicle(c.type,c.color,!!lod));
     r.draw(slot[lod],tm);
     if(d<45&&c.braking)r.draw(brakeMeshes[c.type],tm);
     if(d<36){let dv=TrafficVisual.dimensions(c.type);for(let side of [-1,1])for(let wz of [-dv.length/2+.67,dv.length/2-.68]){let hm=G.mul(tm,G.model(side*(dv.width*.5+.115),dv.radius,wz));r.draw(hubMesh,G.mul(hm,G.rx(c.wheelAngle||0)));}}
    }
   }
   for(let u of police.units){if(!inView(u,cam,q,6))continue;let um=G.model(u.x,u.y||0,u.z,u.yaw);if(Math.hypot(u.x-cam.eye[0],u.z-cam.eye[2])<60){r.gl.enable(r.gl.BLEND);r.gl.depthMask(false);r.draw(trafficShadow,G.mul(um,G.model(0,.13,0)));r.gl.depthMask(true);r.gl.disable(r.gl.BLEND);}r.draw(getParkedMesh(u.classId,false),um);}

   let activeTgt=!isAnyRaceActive()&&mission&&(!mission.suspended&&mission.target?mission.target:mission.customWaypoint);
   if(activeTgt){
    let ty=Terrain.surface(activeTgt.x,activeTgt.z,0);
    r.draw(markerMesh[mission.phase==='pickup'?0:1],G.model(activeTgt.x,ty,activeTgt.z));
    if(!mission.suspended&&mission.phase==='pickup'&&Navigation.dist(s,activeTgt)<q.far){
     let near=Navigation.nearest(activeTgt),dx=activeTgt.x-near.x,dz=activeTgt.z-near.z,len=Math.hypot(dx,dz)||1;
     r.draw(passengerMesh[(activeTgt.id||0)%passengerMesh.length],G.model(activeTgt.x+dx/len*3.2,ty+.18+Math.sin(renderFrame*.065)*.03,activeTgt.z+dz/len*3.2,(activeTgt.yaw||0)+Math.sin(renderFrame*.14)*.5));
    }
    if(settings.chevrons&&mission.route&&!mission.route.blocked){
     let pts=[s,...mission.route.points],remaining=18,drawn=0;
     for(let i=1;i<pts.length&&drawn<5;i++){
      let a=pts[i-1],b=pts[i],len=Navigation.dist(a,b);if(len<.1)continue;
      while(remaining<len&&drawn<5){
       let x=a.x+(b.x-a.x)*remaining/len,z=a.z+(b.z-a.z)*remaining/len,ang=Math.atan2(-(b.x-a.x),-(b.z-a.z));
       r.draw(chevronMesh,G.model(x,Terrain.surface(x,z,s.y||0)+.08,z,ang));drawn++;remaining+=16;
      }
      remaining-=len;
     }
    }
   }

   if(arcade){
    for(let a of arcade.ramps)if(inView(a,cam,q,6))r.draw(a.raceRamp?arcadeMeshes.raceRamp:arcadeMeshes.ramp,G.model(a.x,a.y||0,a.z,a.yaw));
    for(let item of arcade.items)if(!wallet.state.collected.includes(item.id)&&Math.hypot(item.x-cam.eye[0],item.z-cam.eye[2])<90&&inView(item,cam,q,3)){
     r.draw(item.gem?arcadeMeshes.gem:arcadeMeshes.coin,G.model(item.x,(item.y||0)+.82+.14*Math.sin(arcade.time*2.2+item.x),item.z,arcade.time*2.2));
    }
    for(let mk of arcade.marks)if(arcade.time-mk.t<12&&inView(mk,cam,q,3))r.draw(arcadeMeshes.mark,G.model(mk.x,mk.y||0,mk.z,mk.yaw));
   }
   for(let b of City.barricades)if(!b.broken&&Math.hypot(b.x-cam.eye[0],b.z-cam.eye[2])<q.far)r.draw(getBarricade(b.len),G.model(b.x,Terrain.height(b.x,b.z),b.z,b.yaw));
   for(let sh of shells)r.draw(sparkMesh,G.model(sh.x,sh.y,sh.z));
   for(let i=0;i<_pCount;i++){let p=_pSlots[i];r.draw(p.nitro?nitroSparkMesh:p.spark?sparkMesh:dustMesh,G.model(p.x,p.y,p.z));}

   if(!walker){
    r.gl.enable(r.gl.BLEND);r.gl.depthMask(false);r.draw(shadow,G.model(s.x,(s.groundY||0)+.13,s.z,s.yaw));r.gl.depthMask(true);r.gl.disable(r.gl.BLEND);
    drawVehicle(s,settings.quality,wheelAngle,true);
    // Volumetric additive headlight cones in Night, Rain, Fog, or Sunset
    if((envObj.night>0.12||envObj.rain||envObj.fogMult>1.8)&&!Vehicles.classes[s.classId]?.isMoto){
     let cMat=G.model(s.x,s.y||0,s.z,s.yaw);
     if(arcade?.pitch)cMat=G.mul(cMat,G.rx(arcade.pitch));
     r.gl.enable(r.gl.BLEND);r.gl.blendFunc(r.gl.SRC_ALPHA,r.gl.ONE);r.gl.depthMask(false);
     r.draw(headlightConeMesh,cMat);
     r.gl.depthMask(true);r.gl.blendFunc(r.gl.SRC_ALPHA,r.gl.ONE_MINUS_SRC_ALPHA);r.gl.disable(r.gl.BLEND);
    }
   }
   for(let c of vehicles){
    if(!walker&&c===s)continue;
    let d=Math.hypot(c.x-cam.eye[0],c.z-cam.eye[2]);
    if(d>Math.min(130,q.far)||!inView(c,cam,q,5))continue;
    r.draw(getParkedMesh(c.classId,d>48),G.model(c.x,c.y||0,c.z,c.yaw));
   }
   for(let p of citizens){
    if(Math.hypot(p.x-cam.eye[0],p.z-cam.eye[2])<72&&inView(p,cam,q,2)){
     for(let [name,m] of Pedestrian.parts(p))r.draw(personMeshes[name],m);
    }
   }
   if(walker){
    r.gl.enable(r.gl.BLEND);r.gl.depthMask(false);r.draw(personMeshes.shadow,G.model(walker.x,walker.groundY||0,walker.z));r.gl.depthMask(true);r.gl.disable(r.gl.BLEND);
    {let lm=Combat.dead?Combat.layMat(walker):Combat.down?Combat.crouchMat(walker,0.48):(Combat.crouched?Combat.crouchMat(walker):null);for(let [name,m] of Pedestrian.parts(walker))r.draw(personMeshes[name],lm?G.mul(lm,m):m);}
   }
    Parachute.draw();Combat.draw(cam);Gangs.draw(cam,q);Wanted.draw(cam,q);Companion.draw(cam,q);Phys.draw(cam,q);Ops.draw(cam,q);HealHub.draw(cam,q);VehicleCare.draw(cam,q);SpeedTraps.draw(cam,q);StreetRace.draw(cam,q);AirOps.draw(cam,q);Empire.draw(cam,q);PoliceChopper.draw(cam,q);Combat.updateArcs(cam,dt);
   if(envObj.rain&&q.rainN>0){
    for(let i=0;i<q.rainN;i++){
     let d=rainDrops[i];d.oy-=d.spd*dt;if(d.oy<0)d.oy=22;
     r.draw(arcadeMeshes.rain,G.model(cam.eye[0]+d.ox,cam.eye[1]-6+d.oy,cam.eye[2]+d.oz));
    }
   }
  }

  if(birdMesh&&!menu){
   for(let bd of birds){
    let a=worldTime*bd.spd+bd.ph,bx=bd.cx+Math.cos(a)*bd.rad,bz=bd.cz+Math.sin(a)*bd.rad;
    if(Math.hypot(bx-cam.eye[0],bz-cam.eye[2])<q.far*.7)r.draw(birdMesh,G.model(bx,bd.y+Math.sin(worldTime*3+bd.ph)*0.45,bz,-a));
   }
  }
  r.gl.depthMask(false);r.draw(sky,G.skyMatrix(cam.eye,q.far));r.gl.depthMask(true);
  if(_sCount>0)r.drawBillboards(_sSlots,_sCount);

  // PASS 3: HDR Bloom + 4x MSAA Resolve + ACES Filmic + Speed Radial Motion Blur + Sun Glare
  let speedKmh=walker?0:Math.abs(s.actual||0)*3.6;
  let speedFX=menu?0:Physics.clamp((speedKmh-115)/175,0,0.65)+Math.max(boostView,(s.raceBoostT||0)>0?0.65:0)*0.75;
  r.endPost(cam.eye,{speedFX});

  // PASS 4: Crisp 3D GPS Overlay directly on screen
  if(mode==='PLAYING'&&((window.__uhRaceTarget&&window.__uhRaceTarget())||(mission&&(!mission.suspended||mission.customWaypoint)))){
   let a=MissionUI.arrow(player(),mission,dt);
   if(a!==null){let hs=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hs'))||1;r.overlay(arrowMesh,a,Math.max(84,Math.min(128,canvas.clientWidth*.10))*hs,16*hs);}
  }
  prune();
 }

 function hud(){
  HUD.hide('fareToast',worldTime>=fareToastUntil);
  HUD.hide('unlockToast',worldTime>=unlockToastUntil);
  HUD.hide('radioToast',worldTime>=radioToastUntil);
  Parachute.updateHud();
  let speed=Math.round(Math.abs(s.actual)*3.6);
  let sc_=Vehicles.classes[s.classId];
  let showFlight=!!(sc_&&sc_.air&&!walker);
  HUD.hide('flightHud',!showFlight);
  if(showFlight){
   let heli=sc_.cat==='heli';
   $('horizonLine').style.transform=`translateY(${Math.max(-32,Math.min(32,-(s.pitchA||0)*70))}px) rotate(${-(s.rollA||0)}rad)`;
   let tp=heli?Math.round(Math.min(1,Math.max(0,(s.vs||0)/14+.5))*100):Math.round((s.thr||0)*100);
   $('thrFill').style.height=tp+'%';HUD.txt('thrText',(heli?'LIFT ':'THR ')+tp+'%');
   let sp_=Air.spec(s);HUD.hide('stallWarn',!(sp_&&!heli&&s.fly&&s.sp<sp_.stall));
  }
  HUD.txt('speed',speed);HUD.txt('gear',sc_&&sc_.air?'ALT '+Math.max(0,Math.round((s.y||0)-(s.groundY||0)))+'m':Physics.gear(s.actual));
  QuickUX.updatePill();
  HUD.txt('distance',(player().distance/1000).toFixed(2)+' km');
  HUD.txt('fps',fps?Math.round(fps)+' FPS':'— FPS');
  HUD.cls('impact','show',s.hit>0);
  HUD.txt('qualityBadge',settings.perf?'ULTRA·PERF':'ULTRA');
  HUD.txt('hudEnv',SkyClock.current().label);

  if(mission&&mode==='PLAYING'){
   MissionUI.draw(player(),mission,wallet,traffic,police);
   let lv=Missions.level(wallet.state.xp),lo=Missions.threshold(lv),hi=Missions.threshold(lv+1);
   HUD.txt('level','LEVEL '+lv);HUD.txt('xpText',(wallet.state.xp-lo)+' / '+(hi-lo)+' XP');
   HUD.w('xpFill',(wallet.state.xp-lo)/(hi-lo)*100);
   let nPct=arcade.nitro/arcade.capacity*100;
   HUD.txt('nitroValue',Math.round(nPct)+'%');HUD.w('nitroFill',nPct);
   HUD.cls('nitroPanel','boosting',arcade.boost);
   HUD.txt('focusValue',Math.round(FocusFX.meter)+'%');HUD.w('focusFill',FocusFX.meter);HUD.cls('focusPanel','active',FocusFX.active);
   HUD.hide('focusPanel',!settings.showHints&&!FocusFX.active&&FocusFX.meter>=99);
   let rSt=EngineAudio.getRadio();let rp=$('radioPill');if(rp){let sp=rp.firstElementChild;if(sp)sp.textContent='♪ '+rSt.name;}
   HUD.hide('radioPill',!settings.showHints&&rSt.id==='off');
   root.dataset.racing=racingNow()?'on':'off';syncRushHud();
   HUD.txt('mapClearWp',Courier.active?'✕ CANCEL DELIVERY':'✕ CLEAR PIN');
   root.dataset.mission=(!mission.suspended||mission.customWaypoint||isAnyRaceActive())?'on':'off';
   HUD.txt('gaugeName',Vehicles.classes[s.classId].name);
   HUD.w('staminaFill',walker?.stamina||0);HUD.txt('staminaValue',Math.round(walker?.stamina||0)+'%');
   for(let i=0;i<2;i++)HUD.cls('equip'+i,'active',police.equipIdx===i);

   let close=walker?Vehicles.nearest(walker,vehicles,world.boxes):null;
   let hs=HealHub.nearSite(walker||s,walker?null:14);
   let sb=!walker?VehicleCare.nearBay(s,14):null;
   let rcNear=!walker?StreetRace.nearStart(s,18):null;
   let prNear=Empire.nearProp(walker||s,walker?11:15);if(prNear&&Empire.isOwned(prNear.id))prNear=null;
   HUD.txt('interactHint',walker
    ?(Combat.down?'FIGHT FOR YOUR LIFE · WASD CRAWL · RMB TURN · LMB/J FIRE PISTOL · L MEDKIT · E PARAMEDIC':Ops.nearKiosk()?'E · ARMS DEALER / SAFEHOUSE / PARTNER':Ops.hubHint()?Ops.hubHint():prNear?('E · BUY '+prNear.name.toUpperCase()+' ($'+prNear.price.toLocaleString('en-US')+')'):hs?('E · '+hs.name.toUpperCase()+' (HEAL)'):close?'E · ENTER '+Vehicles.classes[close.classId].name:(Combat.tdReady?'X · TAKEDOWN / COUNTER':Combat.cover?'IN COVER · A/D SLIDE · J PEEK · SHIFT+J BLIND FIRE · SPACE VAULT · S EXIT':'WASD MOVE · LMB/J FIRE · V COVER · G GRENADE · X TAKEDOWN · K RELOAD · 1-4 WEAPON · L MEDKIT'))
    :(Vehicles.classes[s.classId]?.tank?'F · FIRE CANNON  |  E · EXIT  |  C · CAMERA':Vehicles.classes[s.classId]?.air?(Vehicles.classes[s.classId].cat==='heli'?'F / LMB ROCKETS · SPACE UP · SHIFT DOWN · W/S MOVE · E BAIL OUT / EXIT':Vehicles.classes[s.classId].cat==='jet'?'F / LMB ROCKETS · W/S THRUST · A/D BANK · SPACE/SHIFT PITCH · E BAIL OUT':'W/S THROTTLE · A/D BANK · SPACE/SHIFT PITCH · E BAIL OUT / EXIT'):Combat.dbAim?'DRIVE-BY AIMING · LMB/J FIRE · MOVE MOUSE AIM · WASD STEER · K RELOAD':rcNear?('U · PREVIEW RACE MAP: '+rcNear.name.toUpperCase()):prNear?('U · BUY '+prNear.name.toUpperCase()+' ($'+prNear.price.toLocaleString('en-US')+')'):sb?('U · '+sb.name.toUpperCase()+' ($120 RESPRAY & CLEAR HEAT)  |  E · EXIT'):hs?('F · DRIVE-THRU '+hs.name.toUpperCase()+'  |  E · EXIT VEHICLE'):Math.abs(s.v)<2.2?'TAB PHONE · Z FOCUS · RMB DRIVE-BY · N RADIO · E EXIT':'TAB PHONE · Z FOCUS · RMB DRIVE-BY · N RADIO · C CAM ('+CAMS[camMode][0]+')'));
   HUD.txt('skillState',walker?'':arcade.flight?'AIRBORNE · '+arcade.flight.dist.toFixed(1)+' m':arcade.drift?'DRIFT · '+Math.floor(arcade.drift.score)+' PTS':arcade.combo>1?'COMBO ×'+arcade.combo:'');
  }
  HUD.hide('diagnosticInfo',!settings.diagnostics);
  HUD.txt('districtName',City.district(player().x,player().z).toUpperCase());
  HUD.cls('controlPanel','fade',s.distance>110);
  HUD.hide('cancelFare',!!mission?.suspended||isAnyRaceActive()||mission?.gameMode!=='career');
  if(settings.diagnostics){
   const rs=r.stats(),cap=r.caps();
   HUD.txt('renderStats',`${settings.quality.toUpperCase()} · ${frameAvg.toFixed(1)} ms · worst ${worstMs.toFixed(0)} · long ${longFrames} · ${rs.draws} draws · ${Math.round(rs.triangles/1000)}k tris · ${cap.pbr?'PBR+256Cube':'Procedural'} · ${cap.post?(cap.hdr?'HDR':'LDR')+'Bloom'+(cap.msaa?'+4xMSAA':''):'Native MSAA'}${cap.shadow?' + PCF'+cap.shadowSize:''}`);
  }
 }

 function frame(now){
  if(mode==='ERROR')return;
  try{
   let realDt=last?Math.max(0,(now-last)/1000):0,dt=Math.min(.1,realDt);last=now;
   if(mode==='PLAYING'&&realDt>0){if(realDt>.05)longFrames++;worstMs=Math.max(realDt*1000,worstMs*.992);}
   let gpIn=GamepadInput.poll();
   if(mode==='PLAYING'){
    let fScale=isAnyRaceActive()?1:FocusFX.step(dt),simDt=dt*fScale;
    window.__uhRawGas=!!(k.forward||gpIn.forward);
    Courier.tick(dt);
    wallet.tick(dt);Fever.update(simDt);SkyClock.step(simDt);VehicleCare.step(s,simDt);SpeedTraps.step(s,simDt);Phone.step(dt);StreetRace.step(simDt);{const rOn=racingNow()?'on':'off';if(root.dataset.racing!==rOn)root.dataset.racing=rOn;}
    if(mode!=='PLAYING'){requestAnimationFrame(frame);return;}
    if(isTimeTrialRacing())RaceBrief.stepTimeTrial(simDt);
    AirOps.step(simDt);Empire.step(dt);PoliceChopper.step(simDt);
    if(!walker)Phone.track('d_spd',Math.abs(s.actual||0)*3.6,true);
    acc+=Math.min(.25,simDt);let clockDue=simDt,n=0;
    let cdLock=isRaceCountdown();
    let stepK=cdLock?{forward:false,back:false,left:false,right:false,nitro:false,handbrake:true,steerAxis:0,assist:settings.driveAssist}:{forward:k.forward||gpIn.forward,back:k.back||gpIn.back,left:k.left||gpIn.left,right:k.right||gpIn.right,nitro:k.nitro||gpIn.nitro,handbrake:k.handbrake||gpIn.handbrake,steerAxis:gpIn.steerAxis,assist:settings.driveAssist};
    while(acc+1e-10>=Physics.DT&&n<10){
     SmoothSim.capture();
     interactionCooldown=Math.max(0,interactionCooldown-Physics.DT);
     updateCitizens(Physics.DT);
     if((walker||Vehicles.classes[s.classId]?.air)&&!isAnyRaceActive()){
      let m=mission;
      if(['crazy_rush','drift_challenge','stunt_challenge'].includes(m.gameMode)&&!m.finished){
       m.modeTimer=Math.max(0,m.modeTimer-Physics.DT);
       if(m.modeTimer<=0){Missions.step(m,player(),0,wallet,0,0,arcade);showRewardModal(m.lastReward);acc=0;break;}
      }
      if(!m.suspended&&m.phase==='dropoff'&&(m.remaining-=Physics.DT)<=0)Missions.cancel(m,player(),'FARE EXPIRED');
     }
     if(walker){
      let before=walker.distance;
      walker.surfaceY=Arcade.surface(arcade,walker);
      let crawlMode=Combat.down&&!Combat.dead&&!Ops.isOpen&&!HealHub.isOpen;
      let moveKeys=Combat.dead||Ops.isOpen||HealHub.isOpen||Combat.cover?{}:crawlMode?{forward:stepK.forward,back:stepK.back,left:stepK.left,right:stepK.right}:{...stepK,jumpPressed:jumpQueued};
      Pedestrian.step(walker,moveKeys,world.boxes,[...vehicles,...traffic.cars],Physics.DT,crawlMode);
      jumpQueued=false;
      Traffic.step(traffic,walker,Physics.DT);
      let wpRes=Police.step(police,walker,world.boxes,Physics.DT,wallet,t=>Missions.notify(mission,t,'bad'),mission.gameMode==='survival',traffic,particles);if(wpRes?.busted)EngineAudio.cue('failed',settings.effectsVolume);
      Arcade.tick(arcade,Physics.DT);updateFX(Physics.DT);
      Arcade.explore(arcade,walker,wallet,walker.distance-before,feedback);
      Missions.age(mission,Physics.DT);
      footSound+=walker.actual*Physics.DT;
      if(footSound>.9){footSound=0;EngineAudio.cue('foot',settings.effectsVolume*.28);}
      if(walker.landed){walker.landed=false;EngineAudio.cue('land',settings.effectsVolume*.45);if(walker.landedChute&&(walker.landedPeak||0)>=25){wallet.recordSkydive();Fever.hit('🪂 SAFE SKYDIVE! +$75',75,'good');}walker.landedChute=false;walker.landedPeak=0;}
      while(wallet.events.length)feedback(wallet.events.shift(),'level');
      acc-=Physics.DT;n++;continue;
     }

     if(Vehicles.classes[s.classId]?.air){
      let ares=Air.step(s,stepK,Physics.DT,world.boxes,[...vehicles,...traffic.cars]);
      arcade.y=s.y;arcade.vy=0;arcade.pitch=0;arcade.flight=null;arcade.drift=null;
      Traffic.step(traffic,s,Physics.DT);
      Missions.age(mission,Physics.DT);updateFX(Physics.DT);
      if(ares==='landed'){EngineAudio.cue('land',settings.effectsVolume);Fever.callout('SMOOTH LANDING','good');Ops.onLanded();}
      else if(ares){
       let why=ares;
       for(let q=0;q<26&&particles.length<70;q++)particles.push({x:s.x+(Math.random()-.5)*5,y:(s.y||0)+1+Math.random()*2,z:s.z+(Math.random()-.5)*5,vx:(Math.random()-.5)*14,vy:3+Math.random()*9,vz:(Math.random()-.5)*14,life:.9,spark:q%2===0});
       EngineAudio.cue('impact',settings.effectsVolume);if(!Controls.reduced){shakeTime=.6;shakePower=1.2;}
       Fever.callout(why,'hot','AIRCRAFT RESTORED AT ITS PARKING SPOT');
       Air.restore(s);camYaw=s.yaw;Ops.onCrash();
      }
      acc-=Physics.DT;n++;continue;
     }

     let ox=s.x,oz=s.z,od=s.distance,wasBoost=arcade.boost;
     Arcade.pre(arcade,s,stepK,Physics.DT);
     if(arcade.boost&&!wasBoost)EngineAudio.cue('boost',settings.effectsVolume);
     s.y=arcade.y;
     let vBefore=s.v;barCool=Math.max(0,barCool-Physics.DT);
     let hit=Traffic.playerStep(s,stepK,world.boxes,traffic,Physics.DT);
     checkBarricades(vBefore);
     if(!cdLock&&RaceProps.active){let cl0=Vehicles.classes[s.classId];RaceProps.step(Physics.DT,s,!walker&&cl0&&!cl0.air&&!cl0.tank);}
      if(RaceProps.active&&!cdLock&&!walker&&RaceProps.active.spec.segs&&RaceProps.active.spec.segs[0]){let dirDot=RaceProps.headingDot(RaceProps.active.spec,s.x,s.z,s.yaw);wrongWayT=(dirDot!==null&&dirDot<-.55&&s.v>6)?wrongWayT+Physics.DT:0;if(wrongWayT>1.4&&performance.now()-wrongWayLast>3500){wrongWayLast=performance.now();wrongWayT=0;Fever.callout('⛔ WRONG WAY','hot','TURN AROUND · FOLLOW THE ARCHES');}}else wrongWayT=0;
     Traffic.step(traffic,s,Physics.DT);
     let moved=Math.hypot(s.x-ox,s.z-oz);
     s.distance=od+moved;s.actual=moved/Physics.DT*(s.v<0?-1:1);

     if(hit&&Math.abs(s.actual)>12&&!isAnyRaceActive()&&mission?.gameMode!=='time_trial')Police.addHeat(police,38,t=>Missions.notify(mission,t,'bad'));
     let pRes=Police.step(police,s,world.boxes,Physics.DT,wallet,t=>Missions.notify(mission,t,'good'),mission.gameMode==='survival',traffic,particles);lastBusted=!!pRes?.busted;if(pRes?.busted)EngineAudio.cue('failed',settings.effectsVolume);
     if(mission.gameMode==='survival'){
      survivalPayClock+=Physics.DT;
      if(survivalPayClock>=15){
       survivalPayClock=0;wallet.awardMode(150,1,80,'survival',police.pursuitTime);
       Missions.notify(mission,'SURVIVED '+Math.round(police.pursuitTime)+'s · +150 COINS','good');
      }
     }
     if(lastBusted&&mission.gameMode==='survival'){
      let survSec=Math.round(police.pursuitTime||0),survCoins=Math.max(100,survSec*8),survGems=survSec>=90?4:survSec>=45?2:1,survXp=Math.round(120+survSec*4);
      wallet.awardMode(survCoins,survGems,survXp,'survival',survSec);
      Police.clear(police);reset();
      showRewardModal({title:'SURVIVAL ENDED · BUSTED',destination:'Survived '+survSec+'s in '+City.district(s.x,s.z),fare:survCoins,nearMiss:arcade.sessionNearMiss||0,timeBonus:0,driftBonus:arcade.sessionDrift||0,stuntBonus:arcade.sessionStunt||0,total:survCoins,diamonds:survGems,xp:survXp,achievements:[]});
      acc=0;break;
     }

     Traffic.nearMiss(traffic,s,hit,()=>{
      arcade.combo=arcade.comboTime?Math.min(20,arcade.combo+1):1;arcade.comboTime=10;
      arcade.sessionNearMiss+=15;
      if(mission.gameMode==='drift_challenge'||mission.gameMode==='stunt_challenge')mission.modeScore+=15;
      wallet.award(15,'nearMisses',arcade.combo);Missions.notify(mission,'NEAR MISS +15 COINS','good');Fever.hit('NEAR MISS!',15);FocusFX.add(18);Phone.track('d_nm',1);
     });

     let prevDrift=arcade.sessionDrift,prevStunt=arcade.sessionStunt;
     Arcade.post(arcade,s,stepK,Physics.DT,moved,hit,wallet,feedback);let dDelta=arcade.sessionDrift-prevDrift,sDelta=arcade.sessionStunt-prevStunt;Fever.skill(dDelta,sDelta);
     if(dDelta>0){FocusFX.add(Math.min(25,dDelta*.4));Phone.track('d_drift',dDelta*8);}
     if(sDelta>0)FocusFX.add(Math.min(30,sDelta*.35));
     if(mission.gameMode==='drift_challenge'&&arcade.sessionDrift>prevDrift)mission.modeScore+=(arcade.sessionDrift-prevDrift)*6;
     if(mission.gameMode==='stunt_challenge'&&arcade.sessionStunt>prevStunt)mission.modeScore+=(arcade.sessionStunt-prevStunt)*6;
     if((arcade.drift||(k.back&&Math.abs(s.actual)>12))&&renderFrame%2===0){let cs=Math.cos(s.yaw),sn=Math.sin(s.yaw),ty=(s.y||0)+.22;for(let side of [-.86,.86]){let wx=s.x+sn*1.42+cs*side,wz=s.z+cs*1.42-sn*side;spawnSmoke(wx,ty,wz,sn*2.0+(Math.random()-.5)*1.4,.8+Math.random()*.5,cs*2.0+(Math.random()-.5)*1.4,.48,.82,[.94,.95,.97,.42],false);if(arcade.drift&&Math.random()<.4)spawnSmoke(wx,ty+.05,wz,sn*4.2+(Math.random()-.5)*2.4,.85+Math.random()*1.0,cs*4.2+(Math.random()-.5)*2.4,.26,.32,[1.0,.86,.22,.70],true);}}
     if(arcade.boost&&renderFrame%2===0){let cs=Math.cos(s.yaw),sn=Math.sin(s.yaw),ty=(s.y||0)+.32;for(let side of [-.64,.64]){let wx=s.x+sn*2.44+cs*side,wz=s.z+cs*2.44-sn*side;spawnSmoke(wx,ty,wz,sn*5.2+(Math.random()-.5)*1.2,.25+Math.random()*.4,cs*5.2+(Math.random()-.5)*1.2,.32,.28,[.18,.88,1.0,.72],true);}}
     while(wallet.events.length)feedback(wallet.events.shift(),'level');

     let result=(StreetRace.active||Ops.active?.type==="race")?null:Missions.step(mission,s,Physics.DT,wallet,Physics.DT,arcade.comboTime?Math.min(20,arcade.combo+1):1,arcade);
     clockDue=0;
     if(result){
      EngineAudio.cue(result==='mode_complete'?'completed':result,settings.effectsVolume);
      if(result==='completed'&&mission.gameMode==='career'){Fever.fare(mission.lastReward);showFareToast(mission.lastReward);checkAffordableRide();}else if(result==='mode_complete'){if(mission.gameMode==='time_trial'){RaceProps.clear();HUD.hide('raceHud',true);HUD.hide('raceCount',true);{let lr=mission.lastReward;if(lr&&lr.elapsed>0&&!lr.pb){let r=BestTimes.record('ops:time_trial',lr.elapsed);lr.pb=BestTimes.info(r,lr.elapsed);}}}showRewardModal(mission.lastReward);acc=0;break;}
     }
     if((hit||s.hit>.21)&&s.hit>.20)impactFX(hit);
     updateFX(Physics.DT);
     wheelAngle+=s.actual*Physics.DT/((Vehicles.wheelPositions(s.classId)[0]||{r:.5}).r);
     acc-=Physics.DT;n++;
    }
    if(n===10&&acc>=Physics.DT)acc%=Physics.DT;
   }

   if(mode==='PHOTO'){PhotoMode.step(dt);paint(dt);lastPaint=now;lastPaintMode=mode;}
   else if(mode==='PLAYING'){
    let interpSaved=SmoothSim.applyAlpha(acc/Physics.DT);
    paint(dt);
    SmoothSim.restore(interpSaved);
    QuickUX.updateNeedle(Math.abs(s.actual||0)*3.6,dt);
    lastPaint=now;lastPaintMode=mode;
   }
   else if(mode==='MENU'&&SplashIntro.active&&lastPaint>0){/* Skip redundant 3D draws while opaque cover splash is active */}
   else if(mode==='MENU'||mode==='GARAGE'||mode!==lastPaintMode){paint(dt);lastPaint=now;lastPaintMode=mode;}
   let rainLvl=G.ENVIRONMENTS[liveEnv]?.rain?1:0,sirenLvl=(mode==='PLAYING'&&police.stars>0&&police.closestDist<190)?Math.max(.18,1-police.closestDist/190):0;
   EngineAudio.radioTick(dt,mode==='PLAYING'&&!walker&&!settings.muted,settings.musicVolume);
   EngineAudio.ambience(mode==='PLAYING'?({Coast:'surf',Mountains:'wind',Forest:'wind',Countryside:'wind',Military:'wind',Airport:'wind'}[Terrain.district((walker||s).x,(walker||s).z)]||'city'):null,1,settings.effectsVolume);EngineAudio.update(walker?0:(Vehicles.classes[s.classId]?.air?Math.min(70,10+(Vehicles.classes[s.classId].cat!=='heli'?(s.thr||0)*55:(s.fly?32:18))):s.actual),walker?0:(Vehicles.classes[s.classId]?.air?(s.thr??.6):s.load),mode==='PLAYING',settings.volume,settings.muted,walker?0:settings.engineVolume,walker?0:Math.hypot(s.slideX||0,s.slideZ||0)+Math.abs(s.slip||0)*1.4+Math.abs(s.steer*s.actual)*.18,!!arcade?.boost,Vehicles.classes[s.classId||0].sound,settings.effectsVolume,sirenLvl,rainLvl);

   if(realDt>0){frames++;frameTime+=Math.min(realDt,.25);frameSamples.push(Math.min(realDt*1000,250));if(frameSamples.length>90)frameSamples.shift();}
   hudTime+=dt;
   if(frameTime>=.8){
    fps=frames/frameTime;frameAvg=frameSamples.reduce((a,b)=>a+b,0)/Math.max(1,frameSamples.length);
    if(settings.adaptive&&mode==='PLAYING'){if(frameAvg>22)adaptiveScale=Math.max(IS_MOB?.55:.68,adaptiveScale-.035);else if(frameAvg<15.0)adaptiveScale=Math.min(1,adaptiveScale+.018);}else adaptiveScale=1;
     if(TierSys.observe(frameAvg,adaptiveScale,mode==='PLAYING')&&!racingNow()){syncGfxUI();Fever.callout('GRAPHICS · '+TierSys.resolved().toUpperCase(),'cyan','AUTO-ADJUSTED FOR SMOOTHER PLAY · CHANGE IN SETTINGS');}
    frames=0;frameTime=0;
   }
   if(hudTime>.055){hud();hudTime=0;}
   requestAnimationFrame(frame);
  }catch(e){error('Rendering stopped: '+e.message);}
 }

 function boot(){try{
  SplashIntro.start(false);
  SplashIntro.setStage(18,'COMPILING WEBGL2 PBR SHADERS…');
  r=G.renderer(canvas);
  SplashIntro.setStage(44,'BUILDING 7.2×7.2 KM HARBOUR METROPOLIS…');
  let w=City.create();
  world={main:r.upload(w.mesh),shade:r.upload(w.shade),chunks:w.chunks,boxes:w.boxes};
  SplashIntro.setStage(72,'MAPPING 16 DISTRICTS & 5 PRECINCTS…');
  Navigation.configure(world.boxes);if(/[?&]test(=|&|$)/.test(location.search))setTimeout(()=>runSelfTest(),1200);
  sky=r.upload(G.sky());shadow=r.upload(Taxi.shadow());signalMeshes=buildSignalMeshes();
  garageFloorMesh=r.upload(buildGarageShowroom());motoRiderMesh=r.upload(Vehicles.motoRider());
  driverSeatMesh=r.upload(Taxi.driverMesh());fareSeatMesh=r.upload(Taxi.farePassengerMesh());
  let bmBird=new G.Mesh();bmBird.tri([0,0,-.32],[-.62,.10,.12],[0,.03,.24],G.C('eef2f5'),.15);bmBird.tri([0,0,-.32],[0,.03,.24],[.62,.10,.12],G.C('eef2f5'),.15);birdMesh=r.upload(bmBird);
  personMeshes=Object.fromEntries(Object.entries(Pedestrian.meshes()).map(([n,m])=>[n,r.upload(m)]));
  arcadeMeshes=Object.fromEntries(Object.entries(Arcade.meshes()).map(([k2,v])=>[k2,r.upload(v)]));
  let bt=new G.Mesh();for(let sx of [-1,1])for(let ox of [.44,.66,.86])bt.box(sx*ox,.62,2.502,.13,.13,.025,G.C('ff2035'),2.15);
  brakeTaxi=r.upload(bt);
  vehicleBrakes=Vehicles.classes.map((v,i)=>{if(i===0)return brakeTaxi;let bm=new G.Mesh();if(v.isMoto){bm.box(0,.84,.98,.20,.08,.04,G.C('ff2035'),1.75);}else{for(let side of [-1,1])bm.box(side*v.width*.30,v.height*.48,v.length/2+.045,v.width*.24,.08,.04,G.C('ff2035'),1.65);}return r.upload(bm);});
  trafficMeshes=Array.from({length:7},()=>Array.from({length:6},()=>[null,null]));
  markerMesh=[r.upload(TrafficVisual.marker(true)),r.upload(TrafficVisual.marker(false))];
  passengerMesh=Array.from({length:4},(_,i)=>r.upload(TrafficVisual.passenger(i)));
  trafficShadow=r.upload(TrafficVisual.shadow());arrowMesh=r.upload(TrafficVisual.arrow());
  let ch=new G.Mesh();ch.quad([-1.05,0,.85],[0,0,-1.25],[0,0,-.55],[-1.05,0,1.45],G.C('39ff65'),1.35);ch.quad([0,0,-1.25],[1.05,0,.85],[1.05,0,1.45],[0,0,-.55],G.C('39ff65'),1.35);
  chevronMesh=r.upload(ch);
  let sp=new G.Mesh();sp.tube([0,-.08,0],[0,.16,0],.042,.014,G.C('ffba38'),4,1.85);sparkMesh=r.upload(sp);
  let nsp=new G.Mesh();nsp.tube([0,-.05,0],[0,.12,0],.045,.012,G.C('38eeff'),4,1.95);nitroSparkMesh=r.upload(nsp);
  headlightConeMesh=r.upload(buildHeadlightCones());
  let dust=new G.Mesh();dust.tube([0,0,0],[0,.18,0],.18,.11,G.C('a0a8ab'),5,.0);dustMesh=r.upload(dust);
  hubMesh=r.upload(TrafficVisual.hub());
  brakeMeshes=Array.from({length:7},(_,i)=>r.upload(TrafficVisual.brakes(i)));

  MissionUI.init(wp=>{
   if(pickStart){applyStartPick(wp);MissionUI.full(player(),mission||Missions.create(Math.random,'free'),traffic,police);return;}
   if(Courier.active||isAnyRaceActive()||mission&&!mission.suspended&&mapFrom!=='MENU'&&!(mission.gameMode==='career'&&mission.phase==='pickup')){document.querySelector('.mapHint').textContent='Finish or cancel the current route before setting a pin.';return;}
   if(!mission)mission=Missions.create(Math.random,'free');
   if(mission.gameMode==='career'&&mission.phase==='pickup')mission.suspended=true;
   Missions.setWaypoint(mission,player(),wp);
   if(mission.route?.blocked)document.querySelector('.mapHint').textContent='Destination blocked. Choose a nearby road.';else Missions.notify(mission,'📍 GPS PIN SET: '+wp.name.toUpperCase(),'good');
   MissionUI.full(player(),mission,traffic,police);
  },dest=>{
   if(pickStart){applyStartPick(dest);MissionUI.full(player(),mission||Missions.create(Math.random,'free'),traffic,police);return;}
   if(Courier.active||isAnyRaceActive()||Ops.active||police?.stars>0||mission?.phase==='dropoff'||['crazy_rush','survival','drift_challenge','stunt_challenge'].includes(mission?.gameMode)){document.querySelector('.mapHint').textContent='Fast travel locked during jobs, pursuits and races.';Fever.callout('FAST TRAVEL LOCKED','hot','FINISH CURRENT ACTIVITY FIRST');EngineAudio.cue('failed',settings.effectsVolume*.7);return;}
   if(mode==='MAP'&&mapFrom==='MENU')begin('free');
   let tx=dest.x,tz=dest.z,tyaw=0;
   if(dest.name.includes('Airport Runway')){tx=-215;tz=2058;tyaw=-Math.PI/2;}
   else if(dest.name.includes('Military Base Gate')){tx=-1840;tz=-1652;tyaw=0;}
   else if(dest.name.includes('Arms Dealer')){tx=16.8;tz=38;tyaw=0;}
   else if(dest.name.startsWith('◆ Courier')){tx=dest.x;tz=dest.z-38;tyaw=Math.PI;}
   else{let nr=Navigation.nearest(dest);if(nr){tx=nr.x;tz=nr.z;}}
   let ty=Terrain.surface(tx,tz,0);
   if(walker){Object.assign(walker,{x:tx,z:tz,groundY:ty,y:0,vx:0,vz:0});}
   else{
    if(arcade){arcade.y=ty;arcade.vy=arcade.pitch=0;arcade.flight=arcade.drift=null;}
    Object.assign(s,{x:tx,z:tz,y:ty,groundY:ty,yaw:tyaw,v:0,actual:0,pitchA:0,rollA:0,fly:false,slideX:0,slideZ:0});
   }
   camera=null;camYaw=tyaw;
   Fever.callout('⚡ FAST TRAVEL','cyan',dest.name.toUpperCase());
   modeTo('PLAYING');
  });

  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();try{wallet.flush();}catch(err){console.warn('UH: save before context recovery failed:',err&&err.message);}error('Graphics context lost — recovering automatically…');});
  canvas.addEventListener('webglcontextrestored',()=>{console.warn('UH: WebGL context restored, reloading to rebuild GPU resources');location.reload();});
  SmoothSim.syncViewport();Controls.init();Extras.init();PhotoMode.initUI();Phone.initUI();QuickUX.initUI();loadStart();
  SplashIntro.setStage(100,'DEPLOYING 31 VEHICLES & READY');
  modeTo('MENU');
  requestAnimationFrame(frame);
 }catch(e){error(e.message);}}
 requestAnimationFrame(()=>setTimeout(boot,60));   // lets the browser paint the cover art first
})();


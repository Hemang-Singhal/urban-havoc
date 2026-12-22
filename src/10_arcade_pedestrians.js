// URBAN HAVOC v0.06 — Elevation-Aware Stunts, Rooftop Parking Jumps, Collectible Trails & Nitro
const Arcade=(()=>{
 const clamp=Physics.clamp;
 function init(boxes){
  let items=[],ramps=[],zones=Navigation.zones;
  for(let i=0;i<6;i++)items.push({x:3.7,z:32-i*11,y:Terrain.surface(3.7,32-i*11,0),id:'coin-intro-'+i,gem:false});
  for(let g of Terrain.decks){
   let topY=g.floors*g.fh;
   items.push({x:g.x,z:g.z-g.d/2+20,y:topY,id:'gem-roof-'+g.id,gem:true});
   items.push({x:g.x-8,z:g.z,y:topY,id:'coin-roof-'+g.id,gem:false});
  }
  items.push({x:0,z:-2300,y:Terrain.height(0,-2300),id:'gem-summit',gem:true});
  items.push({x:1150,z:1150,y:0.2,id:'gem-stadium',gem:true});
  items.push({x:2440,z:-1050,y:Terrain.height(2440,-1050),id:'gem-lighthouse',gem:true});
  items.push({x:-1840,z:-1840,y:0.2,id:'gem-military',gem:true});
  items.push({x:0,z:2070,y:0.2,id:'gem-airport',gem:true});

  const legacy=[{"x":3.7,"z":32,"y":0,"id":"coin-intro-0","gem":false},{"x":3.7,"z":21,"y":0,"id":"coin-intro-1","gem":false},{"x":3.7,"z":10,"y":0,"id":"coin-intro-2","gem":false},{"x":3.7,"z":-1,"y":0,"id":"coin-intro-3","gem":false},{"x":3.7,"z":-12,"y":0,"id":"coin-intro-4","gem":false},{"x":3.7,"z":-23,"y":0,"id":"coin-intro-5","gem":false},{"x":-210,"z":17,"y":13.200000000000001,"id":"gem-roof-park-downtown","gem":true},{"x":-218,"z":35,"y":13.200000000000001,"id":"coin-roof-park-downtown","gem":false},{"x":210,"z":922,"y":13.200000000000001,"id":"gem-roof-park-neon","gem":true},{"x":202,"z":940,"y":13.200000000000001,"id":"coin-roof-park-neon","gem":false},{"x":1720,"z":-198,"y":13.200000000000001,"id":"gem-roof-park-marina","gem":true},{"x":1712,"z":-180,"y":13.200000000000001,"id":"coin-roof-park-marina","gem":false},{"x":0,"z":-2300,"y":58.3465374971066,"id":"gem-summit","gem":true},{"x":1150,"z":1150,"y":0.2,"id":"gem-stadium","gem":true},{"x":2440,"z":-1050,"y":-0.09406778844764646,"id":"gem-lighthouse","gem":true},{"x":-1840,"z":-1840,"y":0.2,"id":"gem-military","gem":true},{"x":0,"z":2070,"y":0.2,"id":"gem-airport","gem":true},{"x":-2645,"z":-2751.3,"y":0,"id":"coin-1","gem":false},{"x":-2308.7,"z":-2645,"y":0,"id":"coin-10","gem":false},{"x":-1265,"z":-2751.3039159414766,"y":6.8066805223223605,"id":"coin-19","gem":false},{"x":-928.692835011946,"z":-2645,"y":22.284544251200636,"id":"coin-28","gem":false},{"x":-110.6,"z":-2751.312499295635,"y":46.053375889485636,"id":"coin-37","gem":false},{"x":-8.699125088471057,"z":-2645,"y":55.485486063162284,"id":"coin-46","gem":false},{"x":380,"z":-2751.300687638317,"y":37.1354283065563,"id":"coin-55","gem":false},{"x":451.3145891277352,"z":-2415,"y":59.931162541237136,"id":"coin-64","gem":false},{"x":1725,"z":-2751.303490817275,"y":8.755435341790584,"id":"coin-73","gem":false},{"x":1831.3000095488967,"z":-2415,"y":6.110497465793941,"id":"coin-82","gem":false},{"x":2751.3,"z":-2415,"y":-0.35,"id":"coin-91","gem":false},{"x":-1955,"z":-2291.3,"y":0,"id":"coin-100","gem":false},{"x":-1848.7,"z":-1955,"y":0,"id":"coin-109","gem":false},{"x":-575,"z":-2291.301523929636,"y":53.9237136851621,"id":"coin-118","gem":false},{"x":-468.69981993781283,"z":-1955,"y":53.29090592544272,"id":"coin-127","gem":false},{"x":29.4,"z":-2291.322114947463,"y":60.643297105503954,"id":"coin-136","gem":false},{"x":300,"z":-2291.300559629717,"y":42.77688403771514,"id":"coin-145","gem":false},{"x":451.3128587072031,"z":-2070,"y":60.5220891418189,"id":"coin-154","gem":false},{"x":1610,"z":-2291.300175905891,"y":10.122018512785665,"id":"coin-163","gem":false},{"x":1831.3015735006763,"z":-2070,"y":11.08389044818362,"id":"coin-172","gem":false},{"x":2751.3,"z":-2070,"y":-0.35,"id":"coin-181","gem":false},{"x":-2070,"z":-1831.3,"y":0,"id":"coin-190","gem":false},{"x":-1848.7,"z":-1610,"y":0,"id":"coin-199","gem":false},{"x":-690,"z":-1831.3000210274995,"y":42.00352363982515,"id":"coin-208","gem":false},{"x":-468.6871153996732,"z":-1610,"y":30.317639319194186,"id":"coin-217","gem":false},{"x":-78.68655688619307,"z":-1495,"y":27.391447157146676,"id":"coin-226","gem":false},{"x":220,"z":-1831.3003032770969,"y":35.92123384359259,"id":"coin-235","gem":false},{"x":451.3180316879069,"z":-1725,"y":21.40480579811026,"id":"coin-244","gem":false},{"x":1495,"z":-1831.3034881634442,"y":0,"id":"coin-253","gem":false},{"x":1831.3013862265966,"z":-1725,"y":13.488651788159698,"id":"coin-262","gem":false},{"x":2751.3,"z":-1725,"y":-0.35,"id":"coin-271","gem":false},{"x":-2185,"z":-1371.3,"y":0,"id":"coin-280","gem":false},{"x":-1848.7,"z":-1265,"y":0,"id":"coin-289","gem":false},{"x":-805,"z":-1371.300253098798,"y":20.974619687657487,"id":"coin-298","gem":false},{"x":-468.69620225031235,"z":-1265,"y":9.180008073237351,"id":"coin-307","gem":false},{"x":-78.69663352535126,"z":-1150,"y":1.0502111501731064,"id":"coin-316","gem":false},{"x":61.302813575211644,"z":-1035,"y":0,"id":"coin-325","gem":false},{"x":805,"z":-1371.3019255335082,"y":5.477931547404956,"id":"coin-334","gem":false},{"x":911.3012967550395,"z":-1035,"y":3.346493894335373,"id":"coin-343","gem":false},{"x":2185,"z":-1371.3004392793084,"y":4.276426662453168,"id":"coin-352","gem":false},{"x":2291.3000066798327,"z":-1035,"y":-0.000597218918829858,"id":"coin-361","gem":false},{"x":-2768.7,"z":-575,"y":0,"id":"coin-370","gem":false},{"x":-1495,"z":-911.3,"y":0,"id":"coin-379","gem":false},{"x":-1388.7,"z":-575,"y":0,"id":"coin-388","gem":false},{"x":-220,"z":-911.3,"y":0,"id":"coin-397","gem":false},{"x":-78.7,"z":-805,"y":0,"id":"coin-406","gem":false},{"x":61.3,"z":-690,"y":0,"id":"coin-415","gem":false},{"x":690,"z":-911.3000795098362,"y":0,"id":"coin-424","gem":false},{"x":911.3000795098362,"z":-690,"y":0,"id":"coin-433","gem":false},{"x":2070,"z":-911.3000454425807,"y":0,"id":"coin-442","gem":false},{"x":2291.3,"z":-690,"y":-0.0005972182185065157,"id":"coin-451","gem":false},{"x":-2768.7,"z":-300,"y":0,"id":"coin-460","gem":false},{"x":-1610,"z":-451.3,"y":0,"id":"coin-469","gem":false},{"x":-1388.7,"z":-300,"y":0,"id":"coin-478","gem":false},{"x":-300,"z":-451.3,"y":0,"id":"coin-487","gem":false},{"x":-40.6,"z":-451.3,"y":0,"id":"coin-496","gem":false},{"x":61.3,"z":-380,"y":0,"id":"coin-505","gem":false},{"x":575,"z":-451.3,"y":0,"id":"coin-514","gem":false},{"x":911.3,"z":-380,"y":0,"id":"coin-523","gem":false},{"x":1955,"z":-451.30000000005,"y":0,"id":"coin-532","gem":false},{"x":2291.3,"z":-380,"y":-0.0005972182185065157,"id":"coin-541","gem":false},{"x":-2768.7,"z":-110.6,"y":0,"id":"coin-550","gem":false},{"x":-1265,"z":-131.3,"y":0,"id":"coin-559","gem":false},{"x":-300,"z":-131.3,"y":0,"id":"coin-568","gem":false},{"x":99.4,"z":-131.3,"y":0,"id":"coin-577","gem":false},{"x":451.3,"z":-110.6,"y":0,"id":"coin-586","gem":false},{"x":1955,"z":-131.30000000005,"y":0,"id":"coin-595","gem":false},{"x":-2645,"z":-61.3,"y":0,"id":"coin-604","gem":false},{"x":-1610,"z":-61.3,"y":0,"id":"coin-613","gem":false},{"x":-575,"z":-61.3,"y":0,"id":"coin-622","gem":false},{"x":-78.7,"z":-40.6,"y":0,"id":"coin-631","gem":false},{"x":575,"z":-61.3,"y":0,"id":"coin-640","gem":false},{"x":1610,"z":-61.3,"y":0,"id":"coin-649","gem":false},{"x":2645,"z":-61.300001775763775,"y":-0.3054000558643075,"id":"coin-658","gem":false},{"x":-1955,"z":8.7,"y":0,"id":"coin-667","gem":false},{"x":-1388.7,"z":29.4,"y":0,"id":"coin-676","gem":false},{"x":-110.6,"z":8.7,"y":0,"id":"coin-685","gem":false},{"x":300,"z":8.7,"y":0,"id":"coin-694","gem":false},{"x":1265,"z":8.7,"y":0,"id":"coin-703","gem":false},{"x":1831.3,"z":29.4,"y":0,"id":"coin-712","gem":false},{"x":-2768.7,"z":99.4,"y":0,"id":"coin-721","gem":false},{"x":-1265,"z":78.7,"y":0,"id":"coin-730","gem":false},{"x":-300,"z":78.7,"y":0,"id":"coin-739","gem":false},{"x":99.4,"z":78.7,"y":0,"id":"coin-748","gem":false},{"x":451.3,"z":99.4,"y":0,"id":"coin-757","gem":false},{"x":1955,"z":78.69999999995,"y":0,"id":"coin-766","gem":false},{"x":-2645,"z":148.7,"y":0,"id":"coin-775","gem":false},{"x":-2308.7,"z":220,"y":0,"id":"coin-784","gem":false},{"x":-1265,"z":148.7,"y":0,"id":"coin-793","gem":false},{"x":-928.7,"z":220,"y":0,"id":"coin-802","gem":false},{"x":-110.6,"z":148.7,"y":0,"id":"coin-811","gem":false},{"x":-8.7,"z":220,"y":0,"id":"coin-820","gem":false},{"x":380,"z":148.7,"y":0,"id":"coin-829","gem":false},{"x":451.3,"z":380,"y":0,"id":"coin-838","gem":false},{"x":1725,"z":148.7,"y":0,"id":"coin-847","gem":false},{"x":1831.3,"z":380,"y":0,"id":"coin-856","gem":false},{"x":2751.3,"z":380,"y":-0.35,"id":"coin-865","gem":false},{"x":-1955,"z":468.7,"y":0,"id":"coin-874","gem":false},{"x":-1848.6999731595265,"z":805,"y":1.2336109536737077,"id":"coin-883","gem":false},{"x":-575,"z":468.7,"y":0,"id":"coin-892","gem":false},{"x":-468.7,"z":805,"y":0,"id":"coin-901","gem":false},{"x":29.4,"z":468.7,"y":0,"id":"coin-910","gem":false},{"x":300,"z":468.7,"y":0,"id":"coin-919","gem":false},{"x":451.3,"z":690,"y":0,"id":"coin-928","gem":false},{"x":1610,"z":468.7,"y":0,"id":"coin-937","gem":false},{"x":1831.3,"z":690,"y":0,"id":"coin-946","gem":false},{"x":2751.3,"z":690,"y":-0.35,"id":"coin-955","gem":false},{"x":-2070,"z":928.6999731595266,"y":0,"id":"coin-964","gem":false},{"x":-1848.6999731595265,"z":1150,"y":0,"id":"coin-973","gem":false},{"x":-690,"z":928.7,"y":0,"id":"coin-982","gem":false},{"x":-468.7,"z":1150,"y":0,"id":"coin-991","gem":false},{"x":-78.7,"z":1265,"y":0,"id":"coin-1000","gem":false},{"x":451.3,"z":1035,"y":0,"id":"coin-1018","gem":false},{"x":1495,"z":928.7,"y":0,"id":"coin-1027","gem":false},{"x":1831.3,"z":1035,"y":0,"id":"coin-1036","gem":false},{"x":2751.3,"z":1035,"y":-0.35,"id":"coin-1045","gem":false},{"x":-2185,"z":1388.6998903513825,"y":0,"id":"coin-1054","gem":false},{"x":-1848.6987345339758,"z":1495,"y":0,"id":"coin-1063","gem":false},{"x":-805,"z":1388.7,"y":0,"id":"coin-1072","gem":false},{"x":-468.7,"z":1495,"y":0,"id":"coin-1081","gem":false},{"x":-78.7,"z":1610,"y":0,"id":"coin-1090","gem":false},{"x":61.3,"z":1725,"y":0,"id":"coin-1099","gem":false},{"x":805,"z":1388.7,"y":0,"id":"coin-1108","gem":false},{"x":911.3,"z":1725,"y":0,"id":"coin-1117","gem":false},{"x":2185,"z":1388.69999999995,"y":0,"id":"coin-1126","gem":false},{"x":2291.3,"z":1725,"y":-0.0005972182185065157,"id":"coin-1135","gem":false},{"x":-2768.699578401598,"z":2185,"y":2.108055539943309,"id":"coin-1144","gem":false},{"x":-1495,"z":1848.6996778784446,"y":4.890786047931332,"id":"coin-1153","gem":false},{"x":-1388.6999807070683,"z":2185,"y":2.873334368939207,"id":"coin-1162","gem":false},{"x":-220,"z":1848.7,"y":0,"id":"coin-1171","gem":false},{"x":-78.7,"z":1955,"y":0,"id":"coin-1180","gem":false},{"x":61.3,"z":2070,"y":0,"id":"coin-1189","gem":false},{"x":690,"z":1848.7,"y":0,"id":"coin-1198","gem":false},{"x":911.3,"z":2070,"y":0,"id":"coin-1207","gem":false},{"x":2070,"z":1848.69999999995,"y":0,"id":"coin-1216","gem":false},{"x":2291.3,"z":2070,"y":-0.0005972182185065157,"id":"coin-1225","gem":false},{"x":-2768.699857072848,"z":2530,"y":0,"id":"coin-1234","gem":false},{"x":-1610,"z":2308.6980741264974,"y":12.39289741481848,"id":"coin-1243","gem":false},{"x":-1388.6999318370338,"z":2530,"y":5.905611505307873,"id":"coin-1252","gem":false},{"x":-300,"z":2308.7,"y":0,"id":"coin-1261","gem":false},{"x":-40.6,"z":2308.7,"y":0,"id":"coin-1270","gem":false},{"x":61.3,"z":2415,"y":0,"id":"coin-1279","gem":false},{"x":575,"z":2308.7,"y":0,"id":"coin-1288","gem":false},{"x":911.3,"z":2415,"y":0,"id":"coin-1297","gem":false},{"x":1955,"z":2308.69999999995,"y":0,"id":"coin-1306","gem":false},{"x":2291.3,"z":2415,"y":-0.0005972182185065157,"id":"coin-1315","gem":false},{"x":-2185,"z":2768.699995423705,"y":11.262690568337515,"id":"coin-1324","gem":false},{"x":-805,"z":2768.7,"y":0,"id":"coin-1333","gem":false},{"x":99.4,"z":2768.7,"y":0,"id":"coin-1342","gem":false},{"x":1265,"z":2768.7,"y":0,"id":"coin-1351","gem":false},{"x":2645,"z":2768.6999982242364,"y":-0.3054000558643075,"id":"coin-1360","gem":false}];
  for(const o of legacy){if(items.some(p=>p.id===o.id))continue;if(!Physics.collides(o.x,o.z,0,boxes,null,o.y||0))items.push(o);}
  for(let i=1;i<zones.length;i+=5){
   let q=zones[i],near=Navigation.nearest(q),dx=q.x-near.x,dz=q.z-near.z,n=Math.hypot(dx,dz)||1;
   let pos={x:q.x+dx/n*2.5,z:q.z+dz/n*2.5};
   pos.y=Terrain.surface(pos.x,pos.z,0);
   if(!Physics.collides(pos.x,pos.z,q.yaw,boxes)&&!items.some(o=>Navigation.dist(o,pos)<18)){
    let gem=i%45===0;
    items.push({...pos,id:'hybrid2-'+(gem?'gem-':'coin-')+q.id,gem});
   }
  }
  if(!Physics.collides(3.7,-35,0,boxes))ramps.push({x:3.7,z:-35,y:Terrain.height(3.7,-35),yaw:0,district:'Downtown',id:'ramp-start'});
  ramps.push({x:0,z:2045,y:0,yaw:0,district:'Airport',id:'ramp-airport'});
  ramps.push({x:1150,z:1100,y:0,yaw:0,district:'Cricket Stadium',id:'ramp-stadium'});
  ramps.push({x:-2260,z:-460,y:0,yaw:0,district:'Industrial',id:'ramp-quarry'});
  ramps.push({x:1840,z:120,y:Terrain.height(1840,120),yaw:0,district:'Coast',id:'ramp-marina'});
  ramps.push({x:0,z:-2275,y:Terrain.height(0,-2275),yaw:0,district:'Mountains',id:'ramp-summit'});
  for(let name of Terrain.DISTRICTS){
   let candidates=zones.filter(z=>z.district===name);
   for(let q of candidates.filter((_,i)=>i%9===0)){
    if(ramps.filter(r=>r.district===name).length>=5)break;
    let rx=q.x-Math.sin(q.yaw)*12,rz=q.z-Math.cos(q.yaw)*12;
    let r={x:rx,z:rz,y:Terrain.height(rx,rz),yaw:q.yaw,district:name,id:'ramp-'+q.id};
    if(!ramps.some(o=>Navigation.dist(o,r)<60)&&!Physics.collides(rx,rz,r.yaw,boxes))ramps.push(r);
   }
  }
  return {
   nitro:100,capacity:100,boost:false,exhausted:false,
   y:0,vy:0,pitch:0,flight:null,drift:null,combo:0,comboTime:0,
   lastRamp:null,rampCooldown:0,distPending:0,items,ramps,notice:'',
   time:0,marks:[],markClock:0,approach:null,cooldowns:new Map(),
   sessionDrift:0,sessionStunt:0,sessionNearMiss:0
  };
 }

 function tick(a,dt){
  a.time+=dt;a.comboTime=Math.max(0,a.comboTime-dt);if(!a.comboTime)a.combo=0;
  a.rampCooldown=Math.max(0,a.rampCooldown-dt);
  for(let [id,t] of a.cooldowns)if(t<=a.time)a.cooldowns.delete(id);
  a.marks=a.marks.filter(m=>a.time-m.t<12);
 }

 function pre(a,s,k,dt){
  tick(a,dt);
  if(!k.nitro)a.exhausted=false;
  let want=k.nitro&&k.forward&&!k.back&&s.v>=0&&!a.exhausted&&!a.flight;
  a.boost=!!want&&a.nitro>0;
  if(a.boost){a.nitro=Math.max(0,a.nitro-20*dt);if(a.nitro===0)a.exhausted=true;}
  else if(!k.nitro)a.nitro=Math.min(a.capacity,a.nitro+5.5*dt);
  k.boost=a.boost;k.drift=!!k.handbrake&&Math.abs(s.v)>5&&!a.flight;
 }

 function reward(a,w,kind,amount,score,notify){
  a.combo=a.comboTime?Math.min(20,a.combo+1):1;a.comboTime=10;
  if(kind==='drift')a.sessionDrift+=amount;
  if(kind==='stunt')a.sessionStunt+=amount;
  w.skill(kind,amount,score,a.combo);
  notify((kind==='drift'?'DRIFT':'STUNT')+' +'+amount+' COINS · '+score+' PTS',kind);
  if(a.combo>1)notify('COMBO ×'+a.combo,'combo');
 }

 function explore(a,s,w,travel,notify){
  a.distPending+=Math.max(0,travel);
  if(a.distPending>=25){let n=Math.floor(a.distPending);w.travel(n);a.distPending-=n;}
  let name=City.district(s.x,s.z);
  if(w.discover(name))notify(name.toUpperCase()+' DISCOVERED · +60 XP','discover');
  let py=s.onFoot?(s.y||0)+(s.groundY||0):(a.y||0);
  for(let item of a.items){
   if(Navigation.dist(s,item)<2.7&&Math.abs(py-(item.y||0))<2.8&&w.collect(item)){
    notify(item.gem?'DIAMOND FOUND · +2':'COIN FOUND · +25',item.gem?'gem':'coin');
   }
  }
 }

 function rampHeight(a,s){
  let h=Terrain.surface(s.x,s.z,a.y||s.y||0);
  for(let r of a.ramps){
   let hw=r.hw||1.75,dx=s.x-r.x,dz=s.z-r.z,l=-Math.sin(r.yaw)*dx-Math.cos(r.yaw)*dz,side=Math.cos(r.yaw)*dx-Math.sin(r.yaw)*dz;
   if(l>=-3.2&&l<=2.6&&Math.abs(side)<hw)h=Math.max(h,(r.y||0)+.04+(l+3.2)/5.8*(r.raceRamp?1.15:.85));
  }
  return h;
 }

 function post(a,s,k,dt,travel,hit,w,notify){
  let crash=!!hit||s.hit>.01;
  let side=(s.slideX||0)*Math.cos(s.yaw)-(s.slideZ||0)*Math.sin(s.yaw);
  let angle=Math.max(Math.atan2(Math.abs(side),Math.max(.1,Math.abs(s.v))),s.driftAngle||0);
  let speed=Math.abs(s.actual);
  let valid=k.drift&&speed>7&&angle>.12&&!crash&&!a.flight;

  if(valid){
   a.drift??={time:0,dist:0,score:0};
   a.drift.time+=dt;a.drift.dist+=travel;a.drift.score+=travel*angle*speed*4.2;
   a.markClock+=dt;
   if(a.markClock>.08){a.markClock=0;a.marks.push({x:s.x,y:a.y,z:s.z,yaw:s.yaw,t:a.time});if(a.marks.length>80)a.marks.shift();}
  }else if(a.drift){
   let d=a.drift;
   if(crash)a.drift=null;
   else if(!k.drift&&angle<.12||speed<4){
    if(d.time>=.6&&d.dist>=6&&d.score>=15&&speed>=3)reward(a,w,'drift',clamp(Math.round(d.score/8),20,180),Math.round(d.score),notify);
    a.drift=null;
   }
  }

  let ground=rampHeight(a,s);
  if(!a.flight){
   let previous=a.approach,oldY=a.y,launched=false;
   a.approach=null;
   for(let r of a.ramps){
    let hw=r.hw||1.75,dx=s.x-r.x,dz=s.z-r.z,l=-Math.sin(r.yaw)*dx-Math.cos(r.yaw)*dz,side=Math.cos(r.yaw)*dx-Math.sin(r.yaw)*dz;
    let aligned=Math.cos(s.yaw-r.yaw)>(r.raceRamp?.72:.82),okHit=r.raceRamp?!hit:!crash;
    if(l>=-3.4&&l<=2.6&&Math.abs(side)<hw&&aligned&&okHit)a.approach={id:r.id,l};
    if(previous?.id===r.id&&previous.l<2.6&&l>=2.2&&l<6.0&&l>previous.l&&s.v>12&&okHit&&aligned&&Math.abs(side)<(hw+0.15)&&!a.cooldowns.has(r.id)){
     a.flight={time:0,dist:0,invalid:false,id:r.id,peakY:Math.max(oldY,ground)};
     a.vy=r.raceRamp?Math.min(11.8,5.4+s.v*.13):Math.min(10.5,4.2+s.v*.12);
     a.y=Math.max(oldY,ground)+.25;a.pitch=.20;
     a.lastRamp=r.id;a.cooldowns.set(r.id,a.time+5);a.rampCooldown=5;
     launched=true;notify(r.raceRamp?'STUNT LAUNCH!':'AIRBORNE!','air');break;
    }
   }
   if(!launched){
    let drop=oldY-ground;
    if(drop>0.55&&speed>5){
     a.flight={time:0,dist:0,invalid:false,id:'drop',peakY:oldY};
     a.vy=Math.min(7.5,Math.max(1.2,s.v*0.18));a.y=oldY;
     notify(oldY>8?'ROOFTOP MEGA JUMP!':'AIRBORNE!','air');
    }else{
     a.y=ground;
     let fY=Terrain.surface(s.x-Math.sin(s.yaw)*2,s.z-Math.cos(s.yaw)*2,a.y);
     a.pitch=clamp(Math.atan2(fY-ground,2.0),-0.28,0.28);
    }
   }
  }
  if(a.flight){
   let f=a.flight;f.time+=dt;f.dist+=travel;f.invalid||=crash;
   a.vy-=11.2*dt;a.y+=a.vy*dt;f.peakY=Math.max(f.peakY||0,a.y);
   a.pitch=clamp(a.vy*.028,-.26,.26);
   let landG=rampHeight(a,s);
   if(a.vy<=0&&a.y<=landG){
    let impactV=-a.vy;s.suspV=(s.suspV||0)-clamp(impactV*.45,0,3.6);s.v*=1-clamp(impactV*.008,0,.1);s.landImpact=impactV;
    a.y=landG;a.vy=0;a.pitch=0;a.flight=null;
    if(!f.invalid&&f.time>.42&&f.dist>8){
     let mult=f.id==='drop'?1.4:(String(f.id||'').startsWith('race-ramp-')?1.35:1.0);
     reward(a,w,'stunt',clamp(Math.round(f.dist*3.6*mult),50,250),Math.round((f.dist*14+f.time*110)*mult),notify);
     if(String(f.id||'').startsWith('race-ramp-')&&typeof window!=='undefined'&&window.__uhOnRaceRampLand)window.__uhOnRaceRampLand(f.dist);
    }else notify('LANDED','land');
   }
  }
  s.y=a.y;s.groundY=ground;
  if(crash){a.combo=0;a.comboTime=0;}
  explore(a,s,w,travel,notify);
 }

 function flush(a,w){if(a.distPending>=1){let n=Math.floor(a.distPending);w.travel(n);a.distPending-=n;}}

 function meshes(){
  let coin=new G.Mesh(),gem=new G.Mesh(),ramp=new G.Mesh(),raceRamp=new G.Mesh(),flame=new G.Mesh(),mark=new G.Mesh(),rain=new G.Mesh(),C=G.C;
  coin.tube([0,0,-.055],[0,0,.055],.38,.38,C('d6a018'),24,.88);
  coin.tube([0,0,-.062],[0,0,.062],.30,.30,C('ffdc54'),24,1.25);
  let corners=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4)*.38,.08,Math.sin(i*Math.PI/4)*.38]);
  for(let i=0;i<8;i++){
   gem.tri([0,.38,0],corners[i],corners[(i+1)%8],C(i%2?'9efaff':'21b9e8'),1.35);
   gem.tri([0,-.46,0],corners[(i+1)%8],corners[i],C(i%2?'2195c9':'55eaff'),1.18);
  }
  ramp.quad([-1.75,.035,3.2],[1.75,.035,3.2],[1.75,.88,-2.6],[-1.75,.88,-2.6],C('3c4f5e'),.35);
  for(let side of [-1,1])ramp.tri([side*1.75,0,3.2],[side*1.75,0,-2.6],[side*1.75,.88,-2.6],C('2d404c'),.25);
  ramp.box(0,.44,-2.6,3.5,.88,.14,C('344450'));
  for(let i=0;i<5;i++){
   let z=2.5-i*1.02,y=.035+(3.2-z)/5.8*.845+.015;
   ramp.quad([-1.15,y,z],[1.15,y,z],[1.15,y+.065,z-.46],[-1.15,y+.065,z-.46],C('ffc107'),1.25);
  }
  raceRamp.quad([-2.75,.04,3.2],[2.75,.04,3.2],[2.75,1.18,-2.6],[-2.75,1.18,-2.6],C('2a3c4e'),.45);
  for(let sd of [-1,1]){
   raceRamp.tri([sd*2.75,0,3.2],[sd*2.75,0,-2.6],[sd*2.75,1.18,-2.6],C('1e2d3b'),.3);
   raceRamp.quad([sd*2.62,.08,3.2],[sd*2.78,.08,3.2],[sd*2.78,1.24,-2.6],[sd*2.62,1.24,-2.6],C('00e5ff'),1.85);
  }
  raceRamp.box(0,.59,-2.6,5.5,1.18,.18,C('253442'));
  for(let i=0;i<5;i++){
   let z=2.5-i*1.02,y=.04+(3.2-z)/5.8*1.14+.02;
   raceRamp.quad([-2.0,y,z],[2.0,y,z],[2.0,y+.085,z-.46],[-2.0,y+.085,z-.46],C('ffd538'),1.75);
  }
  for(let x of [-.66,.66]){
   flame.tube([x,.35,2.38],[x,.35,3.12],.105,.014,C('167bd2'),12,1.5);
   flame.tube([x,.35,2.42],[x,.35,2.95],.072,.012,C('27dfff'),10,1.7);
   flame.tube([x,.35,2.45],[x,.35,2.78],.046,.008,C('e6ffff'),8,1.9);
  }
  for(let x of [-.8,.8])mark.flat(x,.045,0,.22,.82,C('1d2227'));
  rain.box(0,0,0,.025,1.15,.025,C('a6d4f2'),1.35);
  return {coin,gem,ramp,raceRamp,flame,mark,rain};
 }
 return {init,tick,pre,post,surface:rampHeight,explore,flush,meshes};
})();
if(typeof module!=='undefined')module.exports=Arcade;


// Foot controller with circle-vs-AABB and oriented vehicle footprints.
const Pedestrian=(()=>{
 const R=.34,clamp=Physics.clamp;
 function groundHeight(x,z,cy=0){let base=typeof Terrain!=='undefined'?Terrain.surface(x,z,cy):0;let ax=Math.min(...City.axes.map(a=>Math.abs(a-x))),az=Math.min(...City.axes.map(a=>Math.abs(a-z)));return base+(base<0.1&&ax>9.5&&az>9.5?.19:0);}function spawn(x,z,yaw){return {x,z,yaw,camYaw:yaw,groundY:groundHeight(x,z),y:0,vy:0,vx:0,vz:0,actual:0,v:0,hp:100,maxHp:100,stamina:100,exhausted:false,ground:true,jumpHeld:false,phase:0,animSpeed:0,animAir:0,state:'idle',onFoot:true,wide:false,distance:0,chute:false,fallPeak:0,chuteRoll:0};}
 function blocked(x,z,boxes,cars,skip,curY=0){if(Math.abs(x)>Physics.BOUND-R||Math.abs(z)>Physics.BOUND-R)return true;for(let b of Physics.nearby(boxes,x,z,R)){if(b.length>=6&&(curY>=b[5]-0.2||curY+1.7<=b[4]))continue;let dx=x-clamp(x,b[0],b[2]),dz=z-clamp(z,b[1],b[3]);if(dx*dx+dz*dz<R*R)return true;}for(let c of cars){if(c===skip||Math.hypot(x-c.x,z-c.z)>4||Math.abs(curY-(c.y||0))>2.0)continue;let q=Traffic.shape(c),dx=x-c.x,dz=z-c.z,side=dx*Math.cos(c.yaw)-dz*Math.sin(c.yaw),long=dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw);let d=Math.max(0,Math.abs(long)-q.h);if(side*side+d*d<(q.r+R)**2)return true;}return false;}
 function safeExit(car,boxes,cars){if(Math.abs(car.actual||car.v||0)>1.15||Math.abs(car.v)>1.15)return null;let r=Traffic.shape(car).r+R+.45;for(let side of [-1,1])for(let z of [-.4,.5,1.2]){let x=car.x+side*Math.cos(car.yaw)*r-Math.sin(car.yaw)*z,zz=car.z-side*Math.sin(car.yaw)*r-Math.cos(car.yaw)*z;let y=car.y||0,ground=groundHeight(x,zz,y);if(Math.abs(ground-y)<1.2&&!blocked(x,zz,boxes,cars,car,ground)&&Navigation.clear({x:car.x,z:car.z,y},{x,z:zz,y:ground},R)){let p=spawn(x,zz,car.yaw);p.groundY=ground;return p;}}return null;}
 function step(p,k,boxes,cars,dt,crawl=false){let dx=Number(!!k.right)-Number(!!k.left),dz=Number(!!k.back)-Number(!!k.forward),len=Math.hypot(dx,dz);if(len){dx/=len;dz/=len;}if(!k.nitro)p.exhausted=false;let sprint=!crawl&&!!k.nitro&&!p.exhausted&&p.stamina>0&&len>0&&p.ground;if(sprint){p.stamina=Math.max(0,p.stamina-17*dt);if(!p.stamina)p.exhausted=true;}else if(!k.nitro||!len||crawl)p.stamina=Math.min(100,p.stamina+12*dt);let glide=!!(p.chute&&!p.ground);let target=crawl?(len?1.15:0):glide?(len?9.8:5.2):(sprint?7:len?3.25:0),c=Math.cos(p.camYaw),s=Math.sin(p.camYaw),gx=glide&&!len?0:dx,gz=glide&&!len?-1:dz,tx=(c*gx+s*gz)*target,tz=(-s*gx+c*gz)*target,blend=1-Math.exp(-dt*(glide?4.5:13));
 p.chuteRoll=(p.chuteRoll||0)+((glide?-dx*0.32:0)-(p.chuteRoll||0))*(1-Math.exp(-dt*7));p.vx+=(tx-p.vx)*blend;p.vz+=(tz-p.vz)*blend;let ox=p.x,oz=p.z,nx=p.x+p.vx*dt,nz=p.z+p.vz*dt;let py=(p.groundY||0)+(p.y||0);if(!blocked(nx,nz,boxes,cars,null,py)){p.x=nx;p.z=nz;}else{if(!blocked(nx,p.z,boxes,cars,null,py))p.x=nx;else p.vx=0;if(!blocked(p.x,nz,boxes,cars,null,py))p.z=nz;else p.vz=0;}
 p.groundY+=(Math.max(groundHeight(p.x,p.z,(p.groundY||0)+(p.y||0)),p.surfaceY||0)-p.groundY)*(1-Math.exp(-dt*15));p.actual=Math.hypot(p.x-ox,p.z-oz)/dt;p.v=p.actual;p.distance+=p.actual*dt;if(crawl){let delta=Math.atan2(Math.sin(p.camYaw-p.yaw),Math.cos(p.camYaw-p.yaw));p.yaw+=delta*(1-Math.exp(-dt*12));}else if(len){let desired=Math.atan2(-tx,-tz),delta=Math.atan2(Math.sin(desired-p.yaw),Math.cos(desired-p.yaw));p.yaw+=delta*(1-Math.exp(-dt*14));}
 if(!crawl&&(k.jumpPressed||k.handbrake&&!p.jumpHeld)&&p.ground){p.vy=5.5;p.ground=false;p.fallPeak=0;}
 p.jumpHeld=!!k.handbrake;
 if(!p.ground){
  p.fallPeak=Math.max(p.fallPeak||0,p.y||0);
  if(p.chute){p.vy=Math.max(-3.8,p.vy-5.2*dt);if(p.vy<-3.8)p.vy+=(-3.8-p.vy)*(1-Math.exp(-dt*8));}
  else{p.vy=Math.max(-32,p.vy-15*dt);}
  p.y+=p.vy*dt;
  if(p.y<=0){p.y=0;p.vy=0;p.ground=true;p.landed=true;p.landedChute=!!p.chute;p.landedPeak=p.fallPeak||0;p.chute=false;p.fallPeak=0;}
 }
 p.animSpeed+=(p.actual-p.animSpeed)*(1-Math.exp(-dt*9));p.animAir+=(Number(!p.ground)-p.animAir)*(1-Math.exp(-dt*13));p.phase+=p.actual*dt*(crawl?2.8:4.3);p.state=crawl?(len?'crawl':'down'):p.chute?'glide':!p.ground?(p.vy>0?'jump':'fall'):p.actual<.12?'idle':sprint?'sprint':'walk';return p;}
 function camera(p,downed=false){let d=downed?3.4:(p.wide?6.5:4.6),s=Math.sin(p.camYaw),c=Math.cos(p.camYaw);if(downed)return {target:[p.x-s*6.5,0.62+p.y+p.groundY,p.z-c*6.5],anchor:[p.x,0.95+p.y+p.groundY,p.z],desired:[p.x+s*d,1.42+p.y+p.groundY,p.z+c*d]};return {target:[p.x-s*.85,1.30+p.y+p.groundY,p.z-c*.85],anchor:[p.x,1.45+p.y+p.groundY,p.z],desired:[p.x+s*d,2.75+p.y+p.groundY,p.z+c*d]};}
 // Tailored meshes: smoothly shaded elliptical sections and separated limb parts.
 function ell(m,x,y,z,rx,ry,rz,color,segments=12){let pos=(a,b)=>[x+rx*Math.cos(a)*Math.cos(b),y+ry*Math.sin(b),z+rz*Math.sin(a)*Math.cos(b)],n=(a,b)=>{let v=[Math.cos(a)*Math.cos(b)/rx,Math.sin(b)/ry,Math.sin(a)*Math.cos(b)/rz],l=Math.hypot(...v);return v.map(q=>q/l);};for(let i=0;i<segments;i++)for(let j=0;j<8;j++){let a=i*2*Math.PI/segments,b=(i+1)*2*Math.PI/segments,t=-Math.PI/2+j*Math.PI/8,u=t+Math.PI/8;m.smooth(pos(a,t),pos(b,t),pos(b,u),n(a,t),n(b,t),n(b,u),color,.15);m.smooth(pos(a,t),pos(b,u),pos(a,u),n(a,t),n(b,u),n(a,u),color,.15);}}
 function garment(m,rings,color){let pt=(r,i)=>[r[2]*Math.cos(i*Math.PI/8),r[0],r[1]+r[3]*Math.sin(i*Math.PI/8)];for(let i=1;i<rings.length;i++)for(let j=0;j<16;j++)m.quad(pt(rings[i-1],j),pt(rings[i-1],j+1),pt(rings[i],j+1),pt(rings[i],j),color,.1);}
 function meshes(){let C=G.C,torso=new G.Mesh(),head=new G.Mesh(),arm=new G.Mesh(),forearm=new G.Mesh(),thigh=new G.Mesh(),shin=new G.Mesh(),shoe=new G.Mesh(),shadow=new G.Mesh(),skin=C('bd8d6d'),jacket=C('263b46'),pants=C('2b3037');garment(torso,[[.76,.015,.16,.105],[.91,.02,.19,.13],[1.08,0,.175,.125],[1.32,-.01,.235,.14],[1.42,-.005,.19,.115],[1.46,0,.085,.07]],jacket);torso.box(0,1.20,-.13,.14,.40,.018,C('929a99'));torso.box(0,1.12,-.145,.015,.50,.015,C('c0b9a5'));torso.box(0,.91,0,.35,.058,.24,C('13232d'));for(let side of [-1,1]){torso.tube([side*.14,1.35,.09],[side*.13,.98,.11],.008,.008,C('647681'),4);torso.box(side*.15,1.29,.115,.10,.035,.018,C('c1a15b'));}for(let side of [-1,1]){torso.box(side*.12,1.06,-.126,.09,.055,.012,C('141d26'));torso.tube([side*.065,1.45,-.055],[side*.13,1.27,-.14],.024,.014,jacket,6);}torso.tube([0,1.43,0],[0,1.56,0],.067,.063,skin,12);ell(head,0,.095,0,.112,.15,.106,skin,16);ell(head,0,.165,.013,.115,.09,.108,C('252124'),16);ell(head,0,.085,-.102,.028,.038,.035,skin);for(let side of [-1,1]){ell(head,side*.107,.075,0,.022,.04,.026,skin);ell(head,side*.042,.125,-.094,.021,.009,.006,C('e2ddd1'));ell(head,side*.042,.125,-.099,.009,.009,.006,C('302b24'));head.box(side*.042,.146,-.093,.044,.010,.015,C('342827'));}head.box(0,.037,-.1,.048,.008,.008,C('785345'));
 garment(arm,[[0,0,.077,.076],[-.12,0,.073,.068],[-.27,0,.054,.052]],jacket);garment(forearm,[[0,0,.055,.055],[-.16,0,.05,.046],[-.23,0,.043,.041]],jacket);ell(forearm,0,-.27,0,.046,.081,.035,skin);garment(thigh,[[0,0,.089,.091],[-.13,0,.09,.085],[-.38,0,.062,.068]],pants);garment(shin,[[0,0,.064,.065],[-.16,0,.065,.061],[-.37,0,.047,.049]],pants);ell(shoe,0,-.019,-.055,.070,.056,.143,C('1c242b'));shoe.box(0,-.055,-.055,.128,.025,.25,C('768085'));shoe.box(0,.006,-.08,.065,.012,.085,C('444e56'));for(let i=0;i<24;i++){let a=i*Math.PI/12,b=(i+1)*Math.PI/12;shadow.tri([0,.035,0],[Math.cos(a)*.37,.035,Math.sin(a)*.26],[Math.cos(b)*.37,.035,Math.sin(b)*.26],C('17232c'),-.27);}return {torso,head,arm,forearm,thigh,shin,shoe,shadow};}
 function parts(p){let a=Math.sin(p.phase)*Math.min(.8,(p.animSpeed??p.actual)*.14),air=!p.ground,bob=air?0:.008*Math.sin(p.phase*.5)+Math.abs(Math.sin(p.phase))*.035*Math.min(1,p.actual),base=G.model(p.x,p.y+bob+(p.groundY||0),p.z,p.yaw),out=[['torso',base],['head',G.mul(base,G.model(0,1.55,0))]];for(let side of [-1,1]){let swing=air?-.48:side*a,hip=G.mul(G.mul(base,G.model(side*.10,.81,0)),Taxi.rx(swing));let knee=G.mul(G.mul(hip,G.model(0,-.38,0)),Taxi.rx(air?.7:Math.max(0,-swing)*.6));out.push(['thigh',hip],['shin',knee],['shoe',G.mul(knee,G.model(0,-.37,0))]);let sh=G.mul(G.mul(base,G.model(side*.245,1.37,0)),Taxi.rx(air?.5:-swing*.8));let elbow=G.mul(G.mul(sh,G.model(0,-.27,0)),Taxi.rx(air?-.6:-.15-Math.abs(swing)*.5));out.push(['arm',sh],['forearm',elbow]);}return out;}
 return {spawn,step,blocked,safeExit,camera,meshes,parts};
})();



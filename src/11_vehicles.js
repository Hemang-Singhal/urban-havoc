// URBAN HAVOC v0.06 — 26 Distinct Vehicles (Taxis, Hatchbacks, Sedans, Sports, Supercars,
// Hypercars, Muscle, Rally, SUVs, Pickups, Trucks, 3 Motorcycles, Police & Military Armour)
const Vehicles=(()=>{
 const RAW=[
  ['taxi',       'CITY TAXI GT',       'B','taxi',    0,     0,   4.78,2.02,1.52,1500,1.05,1.06,1.04,1.04,1.10,100,1.00,'f8ad08'],
  ['compact',    'METRO S',            'D','hatch',   1500,  0,   3.72,1.68,1.49,1050,0.86,1.14,1.15,1.16,0.85,80, 1.24,'9ec2db'],
  ['hot_hatch',  'SPARK GT',          'C','hatch',   3200,  0,   3.94,1.78,1.46,1140,1.04,1.18,1.16,1.22,0.92,95, 1.20,'ffd400'],
  ['sedan',      'AURORA LX',          'C','sedan',   2600,  0,   4.52,1.84,1.49,1430,0.98,0.98,1.03,1.00,1.00,95, 0.94,'c4cbd1'],
  ['luxury',     'REGENT V8',          'B','sedan',   6500,  0,   5.06,1.99,1.52,1900,1.16,1.10,0.96,0.90,1.22,115,0.76,'263d53'],
  ['limo',       'SOVEREIGN LIMO',     'C','sedan',   9500,  0,   6.20,2.02,1.52,2550,0.92,0.80,0.84,0.74,1.45,105,0.68,'171d26'],
  ['suv',        'RIDGEWAY X',        'C','suv',     4800,  0,   4.89,2.02,1.93,2150,0.94,0.90,0.90,0.86,1.38,110,0.72,'385f63'],
  ['pickup',     'TERRAIN UT',         'C','pickup',  4200,  0,   5.15,2.03,1.82,2190,0.95,0.92,0.90,0.85,1.40,105,0.69,'8a6842'],
  ['van',        'CARGO ONE',        'D','van',     2200,  0,   5.00,1.95,2.19,2320,0.78,0.76,0.82,0.80,1.35,85, 0.82,'d5d9d6'],
  ['offroad_bug','DUNE VIPER',         'B','buggy',   7800,  0,   3.68,2.04,1.50,980, 1.08,1.30,1.16,1.30,1.12,105,1.26,'e89d24'],
  ['muscle',     'VOLT GT',            'A','muscle',  11500, 0,   4.89,1.98,1.33,1750,1.24,1.34,0.96,0.94,1.20,125,0.66,'b82830'],
  ['muscle_ss',  'THUNDER GT',       'A','muscle',  14800, 0,   4.94,2.02,1.32,1810,1.28,1.40,0.98,0.92,1.25,130,0.60,'e03c1f'],
  ['classic_gt', 'HERITAGE 69',          'B','sport',   9200,  0,   4.68,1.88,1.30,1460,1.16,1.20,0.96,1.02,1.05,105,0.78,'2b7a6c'],
  ['drift_coupe','RONIN DRIFT',          'A','sport',   13500, 0,   4.48,1.88,1.28,1270,1.22,1.30,1.14,1.28,1.00,115,1.16,'8e44ad'],
  ['rally_4',    'CRESTLINE RALLY',    'A','sport',   12800, 0,   4.30,1.88,1.44,1280,1.18,1.36,1.22,1.26,1.25,110,1.18,'2060d6'],
  ['sport',      'VECTOR RS',          'S','sport',   22000, 0,   4.35,1.92,1.19,1260,1.32,1.44,1.25,1.16,1.05,115,1.12,'eb6a24'],
  ['super',      'NOVA R',             'S','super',   38000, 0,   4.42,2.04,1.10,1320,1.44,1.60,1.32,1.22,1.10,125,1.38,'1cb8cc'],
  ['hyper_x',    'AEROLITH HYPER',      'S','super',   56000, 0,   4.54,2.08,1.08,1290,1.54,1.72,1.36,1.26,1.15,140,1.50,'00d9ff'],
  ['moto_sport', 'APEX XR BIKE',       'S','moto',    16000, 0,   2.18,0.78,1.16,215, 1.40,1.68,1.34,1.44,0.70,100,1.68,'ff4a1c'],
  ['moto_dirt',  'TRAILRUNNER X',    'B','moto',    5400,  0,   2.20,0.82,1.24,140, 1.05,1.38,1.22,1.48,0.82,90, 1.44,'38a852'],
  ['moto_cruise','CRUISER V2',         'C','moto',    4400,  0,   2.32,0.84,1.18,260, 1.00,1.20,1.12,1.28,0.90,90, 0.92,'2e3b4e'],
  ['police_int', 'HARBOUR INTERCEPTOR','A','police',  0,     35,  4.84,1.98,1.46,1780,1.28,1.34,1.20,1.12,1.45,125,1.05,'1b2838'],
  ['police_suv', 'ENFORCER K9',        'B','police',  0,     28,  5.05,2.08,1.96,2450,1.04,1.02,0.98,0.92,1.65,120,0.74,'16202e'],
  ['ambulance',  'MEDIC RESCUE',       'C','van',     8500,  0,   5.35,2.14,2.42,2950,0.88,0.84,0.86,0.78,1.60,105,0.72,'eef3f7'],
  ['mil_truck',  'IRONCLAD 6X6',       'SP','military',0,    60,  6.10,2.36,2.60,5600,0.78,0.74,0.78,0.72,2.40,130,0.52,'4d5b44'],
  ['mil_apc',    'VANGUARD APC',       'SP','military',0,    90,  5.85,2.44,2.32,6800,0.74,0.70,0.76,0.70,3.00,145,0.48,'3c4836'],
  ['tank',       'IRON BRUTE TANK',      'SP','tank',    0,   120,  7.90,3.60,2.45,58000,0.68,0.66,0.85,0.75,6.00,140,0.40,'4e5b42'],
  ['skyhawk',    'CLOUDWING T',        'B','plane',    0,    85,  8.20,11.0,2.90,1100,1.18,1.10,1.05,1.08,1.20,120,1.10,'f2f4f0'],
  ['airliner',   'SKYLINER 200',       'A','plane',    0,   200,  24.0,26.0,7.60,38000,1.42,1.15,1.05,0.92,2.40,200,0.70,'e8edf0'],
  ['falcon_jet', 'SKYRAZOR FIGHTER', 'SP','jet',     0,   180,  15.5,10.5,4.20,12000,1.65,1.85,1.40,1.35,1.80,200,1.60,'6c7480'],
  ['heli_mil',   'CLOUDGUARD HELICOPTER',  'SP','heli',    0,   140,  12.5,3.40,3.80,5200,1.28,1.35,1.20,1.25,2.00,160,0.95,'4e5b42']
 ];

 const NEON_STYLES=[
  {id:'off',     name:'Underglow Off',  hex:null},
  {id:'cyan',    name:'Electric Cyan',  hex:'00e5ff'},
  {id:'gold',    name:'Solar Gold',     hex:'ffc107'},
  {id:'magenta', name:'Hot Magenta',    hex:'ff2ea6'},
  {id:'green',   name:'Acid Green',     hex:'39ff65'},
  {id:'red',     name:'Crimson Red',    hex:'ff2842'},
  {id:'violet',  name:'Ultraviolet',    hex:'a84dff'}
 ];
 const PAINTS=[
  {id:'default',name:'Factory Finish', hex:null},
  {id:'gold',   name:'Metallic Gold',  hex:'f8ad08'},
  {id:'crimson',name:'Crimson Red',    hex:'d92232'},
  {id:'cyan',   name:'Electric Cyan',  hex:'00c8f0'},
  {id:'cobalt', name:'Cobalt Blue',    hex:'1f5cd6'},
  {id:'emerald',name:'Emerald Green',  hex:'1f9e5a'},
  {id:'obsidian',name:'Obsidian Black',hex:'19212b'},
  {id:'pearl',  name:'Pearl White',    hex:'eceff2'},
  {id:'violet', name:'Neon Violet',    hex:'8c32d8'},
  {id:'sunset', name:'Sunset Orange',  hex:'f26419'}
 ];

 const classes=RAW.map(([id,name,vClass,cat,price,gemPrice,length,width,height,mass,speedFactor,accelFactor,brakeFactor,steerFactor,durability,capacity,sound,color],i)=>({
  id,name,vClass,cat,price,gemPrice,length,width,height,mass,
  speedFactor,accelFactor,brakeFactor,steerFactor,durability,capacity,sound,color,
  index:i,isMoto:cat==='moto',isPolice:cat==='police',isMilitary:cat==='military'||cat==='tank',air:cat==='plane'||cat==='jet'||cat==='heli',tank:cat==='tank',hidden:false,
  driftFactor:cat==='moto'?0.65:cat==='muscle'?1.28:cat==='sport'||cat==='super'?1.15:0.95
 }));

 function byId(id){return classes.find(v=>v.id===id)||classes[0];}

 function effectiveStats(i,upgrades={}){
  const v=classes[i]||classes[0];
  const u=upgrades[v.id]||{engine:0,accel:0,brakes:0,handling:0,durability:0,nitro:0};
  return {
   speedFactor:v.speedFactor*(1+(u.engine||0)*0.055),
   accelFactor:v.accelFactor*(1+(u.accel||0)*0.065),
   brakeFactor:v.brakeFactor*(1+(u.brakes||0)*0.06),
   steerFactor:v.steerFactor*(1+(u.handling||0)*0.045),
   gripFactor:1+(u.handling||0)*0.05,
   durability:v.durability*(1+(u.durability||0)*0.14),
   maxHp:Math.round(100*v.durability*(1+(u.durability||0)*0.14)),
   capacity:Math.round(v.capacity*(1+(u.nitro||0)*0.12)),
   bars:{
    topSpeed:Math.min(340,Math.round(160*v.speedFactor*(1+(u.engine||0)*0.055))),
    accel:Math.min(100,Math.round(v.accelFactor*(1+(u.accel||0)*0.065)*52)),
    brakes:Math.min(100,Math.round(v.brakeFactor*(1+(u.brakes||0)*0.06)*62)),
    handling:Math.min(100,Math.round(v.steerFactor*(1+(u.handling||0)*0.045)*62)),
    durability:Math.min(100,Math.round(v.durability*(1+(u.durability||0)*0.14)*34)),
    nitro:Math.min(100,Math.round(v.capacity*(1+(u.nitro||0)*0.12)/1.8))
   }
  };
 }

 function configure(p,i,upgrades={}){
  let v=classes[i]||classes[0];
  let ef=effectiveStats(i,upgrades);
  Object.assign(p,{
   classId:i,height:v.height,mass:v.mass,isMoto:v.isMoto,
   speedFactor:ef.speedFactor,accelFactor:ef.accelFactor,brakeFactor:ef.brakeFactor,
   steerFactor:ef.steerFactor,gripFactor:ef.gripFactor,durability:ef.durability,
   driftFactor:v.driftFactor,maxHp:ef.maxHp,hp:ef.maxHp,
   shape:v.air?{h:1.6,r:1.5}:v.tank?{h:2.4,r:1.9}:v.isMoto?{h:0.62,r:0.46}:i===0?{h:1.34,r:1.06}:{h:Math.max(.5,v.length/2-v.width/2),r:v.width/2+.08},
   nitro:ef.capacity
  });
  return p;
 }

 function create(boxes,active,activeIdx=0,upgrades={}){
  let all=[];
  configure(active,activeIdx,upgrades);
  active.id='player-primary';
  all.push(active);
  function add(x,z,yaw,i){
   let y=Terrain.surface(x,z,0);
   let p=configure({...Physics.spawn(),x,z,y,groundY:y,yaw,id:'park-'+all.length},i);
   if(Physics.collides(x,z,yaw,boxes,p.shape,y)||all.some(c=>Traffic.gap(p,c)<2.2))return false;
   all.push(p);return true;
  }
  add(8.6, 44, 0, 18);        // APEX XR Superbike
  add(-8.5, 38, Math.PI, 15); // VECTOR RS Sports Car
  add(8.8, 22, 0, 6);         // RIDGEWAY X SUV
  add(-8.5, 16, Math.PI, 19); // TRAILRUNNER X Dirt Bike
  add(8.8, -14, 0, 10);       // VOLT GT Muscle Car
  if(activeIdx!==0)add(-8.4, 52, 0, 0);
  const EAST=-Math.PI/2;
  add(-1812,-1790,0,24);      // IRONCLAD 6X6 (Military Base)
  add(-1868,-1790,0,25);      // VANGUARD APC (Military Base)
  add(-1790,-1835,Math.PI/2,9); // DUNE VIPER
  add(-1885,-1805,EAST,29);   // SKYRAZOR
  add(-1850,-1805,EAST,29);   // SKYRAZOR
  add(-1775,-1795,0,30);      // CLOUDGUARD
  add(-1745,-1795,0,30);      // CLOUDGUARD
  add(-1820,-1862,EAST,26);   // IRON BRUTE
  add(-2288,-444,0,9)||add(-2275,-452,0,9)||add(-2262,-440,0,9)||add(-2300,-430,0,9); // Quarry League Buggy
  add(272,2020,0,30)||add(282,2034,0,30)||add(264,2044,0,30); // Flight School Helicopter
  add(-1852,-1862,EAST,26);   // IRON BRUTE
  all.push(configure({...Physics.spawn(),x:-185,z:2058,y:Terrain.surface(-185,2058,0),groundY:Terrain.surface(-185,2058,0),yaw:EAST,id:'air-sky'},27));
  all.push(configure({...Physics.spawn(),x:-185,z:2084,y:Terrain.surface(-185,2084,0),groundY:Terrain.surface(-185,2084,0),yaw:EAST,id:'air-liner'},28));
  add(1010,1150,0,17);        // AEROLITH HYPER (Cricket Stadium)
  add(1830,12,0,16);          // NOVA R (Marina Bay)
  add(12,1825,0,5);           // SOVEREIGN LIMO (Airport)
  add(14,-2285,0,14);         // CRESTLINE RALLY (Eagle Peak Summit)
  add(-202,52,0,13);          // RONIN DRIFT (Central Parking Tower)

  for(let c of all)if(c.id&&String(c.id).startsWith('air-')||(classes[c.classId]&&(classes[c.classId].air||classes[c.classId].tank)))c.home={x:c.x,z:c.z,yaw:c.yaw};
  let zones=Navigation.zones,ids=new Set();
  for(let j=0;j<zones.length&&all.length<58;j++){
   let q=zones[(j*97+29)%zones.length];
   if(ids.has(q.id))continue;ids.add(q.id);
   let near=Navigation.nearest(q),dx=q.x-near.x,dz=q.z-near.z,d=Math.hypot(dx,dz)||1;
   let x=q.x+dx/d*2.1+Math.sin(q.yaw)*10,z=q.z+dz/d*2.1+Math.cos(q.yaw)*10;
   if(Navigation.dist(q,{x,z})<8)continue;
   add(x,z,q.yaw,(all.length*3+1)%26);
  }
  return all;
 }

 function nearest(p,all,boxes){
  let best=null,dist=7.5;
  for(let c of all){
   let d=Navigation.dist(p,c),cl_=classes[c.classId]||classes[0],lim=(cl_.air?7.5:cl_.tank?5.5:3.4);
   if(d>lim||d>dist||Math.abs((c.y||0)-(p.groundY||0)-(p.y||0))>2.4||Math.abs(c.v||0)>1.2||c.recover>0)continue;
   best=c;dist=d;
  }
  return best;
 }

 function motoBody(v,paintHex){
  let m=new G.Mesh(),C=G.C,col=C(paintHex||v.color),dark=C('1b222a'),metal=C('a9b7c2'),seat=C('171a1f');
  m.box(0,.52,0,.32,.36,.78,dark,.45);
  m.box(0,.46,.05,.38,.26,.44,metal,.7);
  m.box(0,.82,-.24,.40,.30,.64,col,.92);
  m.quad([-.20,.96,-.55],[.20,.96,-.55],[.14,.70,-.96],[-.14,.70,-.96],col,.92);
  m.quad([-.16,.96,-.54],[.16,.96,-.54],[.12,1.16,-.32],[-.12,1.16,-.32],C('264054'),.95);
  m.box(0,.80,-.92,.24,.13,.08,C('e5f9ff'),1.65);
  m.box(0,.78,.32,.28,.11,.56,seat,.25);
  m.box(0,.86,.74,.24,.14,.42,col,.88);
  m.box(0,.84,.96,.18,.07,.05,C('ff2538'),1.65);
  for(let s of [-1,1]){
   m.tube([s*.11,.36,-.76],[s*.11,1.02,-.42],.032,.028,metal,6,.8);
   m.tube([0,1.00,-.43],[s*.36,.99,-.34],.022,.020,dark,5,.5);
   m.tube([s*.17,.40,.12],[s*.19,.52,.82],.036,.042,metal,6,.75);
  }
  return m;
 }

 function motoRider(){
  let m=new G.Mesh(),C=G.C,jacket=C('213342'),pants=C('272d34'),helmet=C('e8edf2'),visor=C('152532');
  m.box(0,1.15,.22,.38,.48,.26,jacket,.2);
  m.tube([0,1.44,.12],[0,1.66,.08],.14,.13,helmet,10,.88);
  m.box(0,1.56,-.04,.22,.10,.10,visor,.95);
  for(let s of [-1,1]){
   m.tube([s*.20,1.32,.16],[s*.34,1.01,-.32],.065,.055,jacket,6);
   m.tube([s*.16,.84,.28],[s*.20,.50,.04],.085,.07,pants,6);
  }
  return m;
 }

 function body(i,low=false,paintHex=null){
  let v=classes[i]||classes[0];
  if(i===0)return Taxi.body(paintHex||v.color);
  if(v.cat==='plane')return planeBody(v,paintHex);
  if(v.cat==='jet')return jetBody(v);
  if(v.cat==='heli')return heliBody(v);
  if(v.cat==='tank')return tankBody(v,paintHex);
  if(v.isMoto)return motoBody(v,paintHex);
  let m=new G.Mesh(),C=G.C,color=C(paintHex||v.color),black=C('1b222b'),glass=C('253e54'),metal=C('b4c1c8');
  let w=v.width*.5,z=v.length*.5,h=v.height,rad=v.cat==='suv'||v.cat==='pickup'||v.cat==='military'?.44:v.cat==='van'?.38:.34;
  let bottom=.26,deck=v.cat==='suv'||v.cat==='pickup'||v.cat==='military'?1.05:v.cat==='van'?1.06:v.cat==='super'?.62:v.cat==='sport'?.70:.82;
  let sections=[[-z,.74,deck*.64],[-z+.16,.94,deck*.91],[-z+.48,1,deck],[0,.97,deck],[z-.45,1,deck],[z-.15,.92,deck*.88],[z,.75,deck*.68]];
  let n=low?8:14;
  const at=(zz,a)=>{
   let k=0;while(k<sections.length-2&&zz>sections[k+1][0])k++;
   let A=sections[k],B=sections[k+1],t=(zz-A[0])/(B[0]-A[0]);
   let ww=w*(A[1]+(B[1]-A[1])*t),top=A[2]+(B[2]-A[2])*t,arch=bottom;
   for(let q of [-z+.72,z-.72])if(Math.abs(zz-q)<rad+.10)arch=Math.max(arch,rad+Math.sqrt((rad+.10)**2-(zz-q)**2));
   return [ww*Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.7,arch+(top-arch)*Math.sin(a)**.65,zz];
  };
  let zs=Array.from({length:low?15:33},(_,j)=>-z+2*z*j/(low?14:32));
  for(let j=1;j<zs.length;j++){
   for(let a=0;a<n;a++){
    let t=a*Math.PI/n,u=(a+1)*Math.PI/n;
    let norm=(zz,a)=>{
     let A=at(zz,Math.max(0,a-.01)),B=at(zz,Math.min(Math.PI,a+.01)),C0=at(Math.max(-z,zz-.008),a),D0=at(Math.min(z,zz+.008),a);
     let q=B.map((vv,idx)=>vv-A[idx]),r=D0.map((vv,idx)=>vv-C0[idx]);
     let nn=[q[1]*r[2]-q[2]*r[1],q[2]*r[0]-q[0]*r[2],q[0]*r[1]-q[1]*r[0]],l=Math.hypot(...nn)||1;
     return nn.map(vv=>vv/l);
    };
    let a0=at(zs[j-1],t),b0=at(zs[j],t),c0=at(zs[j],u),d0=at(zs[j-1],u);
    let na=norm(zs[j-1],t),nb=norm(zs[j],t),nc=norm(zs[j],u),nd=norm(zs[j-1],u);
    m.smooth(a0,b0,c0,na,nb,nc,color,v.isMilitary?.25:.88);
    m.smooth(a0,c0,d0,na,nc,nd,color,v.isMilitary?.25:.88);
   }
  }
  for(let zz of [-z,z])for(let a=0;a<n;a++)m.tri([0,bottom,zz],at(zz,a*Math.PI/n),at(zz,(a+1)*Math.PI/n),color,.8);
  let front=v.cat==='van'?-z+.24:v.cat==='suv'||v.cat==='pickup'||v.cat==='military'?-z+.76:v.cat==='super'?-z+1.28:v.cat==='sport'?-z+1.06:-z+.92;
  let back=v.cat==='pickup'?.52:v.cat==='van'||v.cat==='military'?z-.14:v.cat==='suv'||v.cat==='hatch'?z-.24:v.cat==='super'?z-.92:z-.72;
  let roofF=front+(v.cat==='van'||v.cat==='military'?.22:.64),roofB=back-(v.cat==='van'||v.cat==='suv'||v.cat==='hatch'||v.cat==='military'?.18:.46);
  let rows=[[front,w*.82,deck],[roofF,w*.71,h],[roofB,w*.72,h*.995],[back,w*.84,deck]];
  for(let k=1;k<rows.length;k++){
   let a=rows[k-1],b=rows[k];
   for(let j=0;j<10;j++){
    let p=(q,t)=>[q[1]*Math.cos(t),deck+(q[2]-deck)*Math.sin(t)**.48,q[0]],t=j*Math.PI/10,u=(j+1)*Math.PI/10;
    let roof=k===2&&j>=3&&j<=6;
    m.quad(p(a,t),p(b,t),p(b,u),p(a,u),roof?color:glass,v.isMilitary?.4:.94);
   }
  }
  for(let side of [-1,1]){
   m.box(side*w*.97,deck-.10,-z+.78,.18,.09,.15,color,.72);
   m.box(side*w*.60,deck*.76,-z-.015,w*.56,.11,.06,C('e6f7ff'),1.55);
   m.box(side*w*.60,deck*.78,z+.02,w*.52,.10,.05,C('ff2538'),1.50);
   m.box(side*w*.58,.32,z+.015,.12,.07,.07,metal,.75);
  }
  m.box(0,.42,-z-.02,w*1.08,.24,.045,black,.4);
  m.box(0,.42,z+.02,.36,.14,.03,C('d0d5d2'),.4);
  if(v.cat==='pickup'){
   m.box(0,deck+.015,z-.66,w*1.48,.05,1.14,black);
   for(let s of [-1,1])m.box(s*w*.90,deck+.13,z-.62,.12,.28,1.30,color,.75);
   m.box(0,deck+.12,z-.04,w*1.7,.26,.08,color,.75);
  }
  if(v.cat==='sport'||v.cat==='super'||v.cat==='muscle'){
   for(let s of [-1,1])m.box(s*w*.56,deck+.15,z-.30,.07,.30,.14,black,.6);
   m.box(0,deck+.30,z-.30,w*1.78,.06,.26,black,.82);
  }
  if(v.isPolice){
   m.box(0,deck*.72,0,w*2.02,.52,1.65,C('eef3f7'),.75);
   m.box(0,h+.08,-.06,1.18,.11,.24,black,.4);
   m.box(-.34,h+.14,-.06,.48,.12,.22,C('ff2035'),1.85);
   m.box(.34,h+.14,-.06,.48,.12,.22,C('1685ff'),1.85);
  }
  if(v.id==='ambulance'){
   m.box(0,h+.10,-z+1.1,1.3,.14,.28,C('ff2535'),1.75);
   for(let s of [-1,1])m.box(s*(w+.02),1.45,.4,.04,.22,1.8,C('e62835'),.6);
  }
  if(v.id==='mil_apc'){
   m.box(0,h+.28,-.2,1.35,.55,1.6,color,.3);
   m.tube([0,h+.32,-.9],[0,h+.35,-3.1],.09,.07,black,6,.5);
  }
  if(v.id==='mil_truck'){
   m.box(0,1.72,1.15,v.width*.94,1.38,3.2,C('5a684d'),.2);
  }
  if(!low){
   for(let side of [-1,1]){
    m.box(side*w*.98,.28,0,.075,.11,z*.98,black,.7);
    m.box(side*w*.98,deck+.04,.27,.042,.032,.24,metal,.9);
    m.box(side*w*.57,.265,-z,.76,.065,.18,black,.8);
    m.tube([side*w*.61,.30,z],[side*w*.61,.30,z+.14],.081,.078,metal,10,.97);
    m.tube([side*w*.61,.30,z+.14],[side*w*.61,.30,z+.15],.065,.065,black,10);
    for(let k=0;k<4;k++)m.box(side*(.22+k*.11),.42,-z-.05,.028,.22,.042,metal,.84);
    if(v.cat==='suv'||v.cat==='van'){
     m.box(side*w*.67,h+.065,0,.072,.073,z*.98,metal,.78);
     for(let f of [-1,1])m.box(side*w*.67,h,f*z*.42,.08,.14,.12,black);
    }
   }
   for(let j=-3;j<=3;j++)m.box(j*.127,.24,z-.09,.037,.17,.35,black,.52);
  }
  return m;
 }

  function planeBody(v,paintHex){
  let m=new G.Mesh(),C=G.C,white=C(paintHex||v.color),red=C('d9323c'),glass=C('253e54'),dark=C('2a3038'),metal=C('b4c1c8');
  let big=v.id==='airliner',s=v.length/8.2*(big?.9:1),L=v.length/2,W=v.width;
  m.tube([0,1.5*s,L*.78],[0,1.55*s,-L*.62],.62*s,.66*s,white,12,.8);
  m.tube([0,1.55*s,-L*.62],[0,1.45*s,-L],.66*s,.16*s,white,12,.8);
  m.tube([0,1.5*s,L*.78],[0,1.75*s,L],.62*s,.18*s,white,10,.8);
  m.box(0,2.12*s,-L*.28,.95*s,.5*s,1.9*s,glass,.95);
  m.box(0,(big?1.2:2.0)*s,-L*.12,W,.14*s,2.0*s,white,.7);
  m.box(0,(big?1.2:2.0)*s,-L*.12,W*.98,.15*s,.3*s,red,.7);
  m.box(0,1.85*s,L*.9,W*.34,.1*s,1.1*s,white,.7);
  m.box(0,2.6*s,L*.92,.14*s,1.7*s,1.2*s,red,.7);
  if(big){for(let sx of [-1,1])m.tube([sx*W*.22,.9*s,-L*.1-1.2],[sx*W*.22,.9*s,-L*.1+2.0],.7*s,.6*s,metal,10,.8);}
  let gearZ=[-L*.55,L*.12];
  for(let gz of gearZ)for(let sx of (gz<0?[0]:[-1,1])){let gx=sx*.95*s*(big?1.8:1);m.tube([gx,.9*s,gz],[gx,.38*s,gz],.07*s,.07*s,metal,5,.6);m.tube([gx-.1*s,.38*s,gz],[gx+.1*s,.38*s,gz],.38*s,.38*s,dark,10,.2);}
  return m;
 }
 function jetBody(v){
  let m=new G.Mesh(),C=G.C,hull=C(v.color),dark=C('2a3038'),glass=C('3982a8'),acc=C('aeb6bd');
  m.tube([0,1.25,6.4],[0,1.25,-5.6],.95,.9,hull,12,.5);
  m.tube([0,1.25,-5.6],[0,1.15,-8.8],.9,.12,hull,12,.5);
  m.box(0,2.0,-3.4,.95,.5,2.8,glass,.95);
  for(let sx of [-1,1]){
   m.quad([sx*.8,1.1,-2.4],[sx*5.3,1.05,3.6],[sx*5.3,1.05,4.9],[sx*.8,1.1,4.8],hull,.5);
   m.quad([sx*.8,1.15,-2.4],[sx*.8,1.15,4.8],[sx*5.3,1.1,4.9],[sx*5.3,1.1,3.6],acc,.5);
   m.box(sx*1.5,2.4,5.5,.14,1.7,1.7,hull,.5);
   m.box(sx*2.1,1.3,6.0,2.2,.1,1.3,hull,.5);
   m.tube([sx*1.1,1.3,.3],[sx*1.1,.42,.3],.06,.06,acc,5,.5);m.tube([sx*1.1-.08,.42,.3],[sx*1.1+.08,.42,.3],.4,.4,dark,8,.2);
  }
  m.tube([0,1.2,6.4],[0,1.2,7.5],.7,.55,dark,10,.9);
  m.tube([0,1.25,-5],[0,.42,-5],.06,.06,acc,5,.5);m.tube([-.08,.42,-5],[.08,.42,-5],.36,.36,dark,8,.2);
  return m;
 }
 function heliBody(v){
  let m=new G.Mesh(),C=G.C,hull=C(v.color),dark=C('2a3038'),glass=C('264454');
  m.box(0,2.1,0,2.4,1.9,5.6,hull,.4);
  m.box(0,2.2,-3.2,2.1,1.5,1.5,glass,.9);
  m.tube([0,2.6,2.6],[0,2.9,8.8],.5,.2,hull,8,.4);
  m.box(0,3.9,8.9,.16,1.7,.9,hull,.4);m.box(0,3.0,8.7,2.0,.12,.7,hull,.4);
  for(let sx of [-1,1]){m.tube([sx*1.15,.38,-2.6],[sx*1.15,.38,2.8],.1,.1,dark,6,.3);for(let z of [-1.4,1.6])m.tube([sx*.95,1.2,z],[sx*1.15,.4,z],.07,.07,dark,5,.3);}
  m.tube([0,3.0,0],[0,3.75,0],.16,.16,dark,6,.3);
  return m;
 }
 function tankBody(v,paintHex){
  let m=new G.Mesh(),C=G.C,hull=C(paintHex||v.color),dark=C('2a3038'),metal=C('3a4136'),L=v.length,W=v.width;
  m.box(0,1.35,0,W*.7,1.0,L*.8,hull,.3);
  m.quad([-W*.35,1.85,-L*.4],[W*.35,1.85,-L*.4],[W*.3,1.4,-L*.5],[-W*.3,1.4,-L*.5],hull,.3);
  for(let sx of [-1,1]){m.box(sx*W*.42,.8,0,.95,1.3,L*.96,dark,.2);for(let k=0;k<6;k++)m.tube([sx*W*.42-.5,.62,-L*.4+k*L*.16],[sx*W*.42+.5,.62,-L*.4+k*L*.16],.42,.42,metal,8,.2);m.box(sx*W*.42,1.55,0,1.05,.12,L*.98,metal,.3);}
  m.box(0,2.2,.25,W*.55,.85,3.3,hull,.35);
  m.box(0,2.72,.7,1.2,.32,1.2,metal,.3);
  m.tube([0,2.3,-1.4],[0,2.35,-L*.62-2.2],.2,.17,dark,8,.5);
  m.tube([0,2.3,-L*.62-2.2],[0,2.35,-L*.62-2.6],.26,.26,dark,8,.5);
  return m;
 }
 function rotorSpec(i){
  let v=classes[i]||classes[0];
  if(v.cat==='heli'){let m=new G.Mesh(),d=G.C('1b222b');m.box(0,0,0,12.8,.07,.4,d,.3);m.box(0,0,0,.4,.07,12.8,d,.3);return {mesh:m,x:0,y:3.8,z:0,axis:'y',rate:30};}
  if(v.cat==='plane'){let m=new G.Mesh(),d=G.C('1b222b'),s=v.length/8.2*(v.id==='airliner'?.9:1);m.box(0,0,0,.16*s,2.4*s,.05*s,d,.3);m.box(0,0,0,2.4*s,.16*s,.05*s,d,.3);m.tube([0,0,.0],[0,0,-.35*s],.18*s,.1*s,G.C('c44'),8,.5);return v.id==='airliner'?null:{mesh:m,x:0,y:1.5*s,z:-v.length/2-.05,axis:'z',rate:55};}
  return null;
 }

 function wheelPositions(i){
  let v=classes[i]||classes[0];
  if(v.air||v.tank)return [];
  if(v.isMoto)return [{x:0,z:-.78,r:.33,steer:true},{x:0,z:.74,r:.33,steer:false}];
  let r=v.cat==='suv'||v.cat==='pickup'||v.cat==='military'?.44:v.cat==='van'?.38:i===0?.386:.34;
  let zs=v.isMilitary?[-v.length/2+.85,0,v.length/2-.85]:(i===0?[-1.35,1.39]:[-v.length/2+.72,v.length/2-.72]);
  return [-1,1].flatMap(x=>zs.map(z=>({x:x*(i===0?.94:v.width*.5-.065),z,r,steer:z<0})));
 }

 function combined(i,low=false,paintHex=null,wheelStyle=0){
  let m=body(i,low,paintHex),wheel=Taxi.wheel(low?10:20,wheelStyle);
  let v=classes[i]||classes[0];
  for(let w of wheelPositions(i)){
   let a=wheel.a,sc=w.r/.386,sx=v.isMoto?sc*.55:sc;
   for(let j=0;j<a.length;j+=10)m.a.push(a[j]*sx+w.x,a[j+1]*sc+w.r,a[j+2]*sc+w.z,...a.slice(j+3,j+10));
  }
  let rs=rotorSpec(i);
  if(rs){let a=rs.mesh.a;for(let j=0;j<a.length;j+=10)m.a.push(a[j]+rs.x,a[j+1]+rs.y,a[j+2]+rs.z,...a.slice(j+3,j+10));}
  return m;
 }

 return {classes,PAINTS,NEON_STYLES,byId,effectiveStats,configure,create,nearest,body,motoRider,wheelPositions,combined,rotorSpec};
})();
if(typeof module!=='undefined')module.exports=Vehicles;



// URBAN HAVOC v0.06 — Massive Seamless 6x6 km Multi-Biome World (16 Districts, 43 Landmarks)
const City=(()=>{
 const axes=[-3450,-3220,-2990,-2760,-2530,-2300,-2070,-1840,-1610,-1380,-920,-690,-460,-300,-140,-70,0,70,140,300,460,690,920,1380,1840,2300,2530,2760,2990,3220,3450];
 const BOUND=3600;
 const barricades=[],coverProps=[];
 const COVER_ANCHORS=[[-250,-60],[420,-420],[-1840,40],[-1860,-900],[-2300,-440],[1830,-60],[60,1780],[140,-140],[16.8,30],[-1840,-1962],[-1840,-1718],[-1992,-1840],[-1688,-1840],[-1900,-1760],[-1780,-1920],[-1840,-1800]];
 const BASE_WALLS=[[-2011,-1981,-1856,-1979],[-1824,-1981,-1669,-1979],[-2011,-1701,-1856,-1699],[-1824,-1701,-1669,-1699],[-2011,-1981,-2009,-1856],[-2011,-1824,-2009,-1699],[-1671,-1981,-1669,-1856],[-1671,-1824,-1669,-1699]];
 const BASE_GATES=[[-1856,-1981.2,-1824,-1978.8,0],[-1856,-1701.2,-1824,-1698.8,0],[-2011.2,-1856,-2008.8,-1824,Math.PI/2],[-1671.2,-1856,-1668.8,-1824,Math.PI/2]];
 const names=Terrain.DISTRICTS;
 const district=(x,z)=>Terrain.district(x,z);
 const signalAxes=[-460,-140,-70,0,70,140,460];
 const signals=signalAxes.flatMap(x=>signalAxes.map(z=>({x,z})));
 function signalPhase(x,z,time){let phase=((time+(x+z)*.018)%14+14)%14;return phase<6?0:phase<7?2:phase<13?1:2;}
 function signalGreen(x,z,axis,time){if(typeof window!=='undefined'&&window.__uhRaceGreen&&window.__uhRaceGreen())return true;return signalPhase(x,z,time)===axis;}
 function approachingSignal(c,time){
  if(Math.abs(c.x)>500||Math.abs(c.z)>500)return null;
  let fx=-Math.sin(c.yaw),fz=-Math.cos(c.yaw),axis=Math.abs(fx)>Math.abs(fz)?1:0;
  let best=null;
  for(let q of signals){let dx=q.x-c.x,dz=q.z-c.z,along=dx*fx+dz*fz,side=Math.abs(dx*fz-dz*fx);if(along>ROAD_W/2+2.6&&along<ROAD_W/2+20&&side<ROAD_W/2&&(!best||along<best.along))best={...q,along,axis,green:signalGreen(q.x,q.z,axis,time)};}
  return best;
 }

 const depots=[
  {name:'Windward • Turbine Hall',x:-3105,z:183,color:'57edbd'},
  {name:'Meridian • Sky Lab',x:-1495,z:-3177,color:'b698ff'},
  {name:'Breakwater • Yacht Club',x:3105,z:183,color:'38dbff'},
  {name:'Solar Park • Exchange',x:220,z:3033,color:'ffac45'}
 ];
 const landmarks=[
  ['Central Station',0,-70],['Grand Plaza',0,70],['Downtown Mall',140,-140],
  ['Central Parking Tower',-210,35],['City Hospital',-460,140],['Skyline Plaza',-140,-140],
  ['Neon Cinema Plaza',0,920],['Apex Luxury Showroom',-460,920],['Neon Plaza Deck',210,990],
  ['Starlight Boulevard',460,920],['Harbour Cricket Stadium',1150,1150],['Stadium North Gate',920,920],
  ['Marina Bay',1840,0],['Grand Ferris Wheel',2300,140],['Harbour Lighthouse',2480,-920],
  ['Sunset Pier',2300,-460],['Oceanview Hotel',1840,460],['Marina Vista Garage',1720,-230],
  ['Coastal Highway South',2300,920],['Palm Beach Promenade',2300,1840],
  ['International Airport',0,1840],['Airport South Runway',0,2300],['Cargo Hangar Bay',-460,2300],
  ['Airport Control Tower',460,1840],['Eagle Peak Summit',0,-2300],['Alpine Overlook',-460,-1840],
  ['Mountain Tunnel South',0,-1380],['Mountain Switchback Pass',-920,-1840],['Highland Bridge',460,-1840],
  ['Whispering Pines Lake',1380,-1620],['Forest Timber Lodge',1380,-1150],['Emerald Dirt Trail',1840,-1380],
  ['Military Command HQ',-1840,-1840],['Stealth Fighter Airstrip',-2300,-1840],['Armour Depot North',-1840,-2300],
  ['Industrial Container Docks',-1840,0],['Mega Stunt Quarry',-2300,-460],['Steelworks Factory',-1840,-920],
  ['Green Valley Farm',-1840,1380],['Old Mill Village',-1840,1840],['Golden Wheat Fields',-2300,1380],
  ['North Ring Flyover',0,-920],['East Ring Flyover',1140,0]
 ];

 const foodStands=[
  {id:'food-dt',  name:'Downtown Taco Stand',     x:-48,   z:162},
  {id:'food-ent', name:'Neon Noodle Bar',         x:482,   z:942},
  {id:'food-cst', name:'Marina Grill & Juice',    x:1862,  z:92},
  {id:'food-ind', name:'Docks Burger Shack',      x:-1358, z:22},
  {id:'food-air', name:'Airport Espresso & Sub',  x:-438,  z:1862},
  {id:'food-mtn', name:'Alpine Lodge Diner',      x:22,    z:-1358}
 ];
 const hospitalPad={id:'hosp-pad', name:'City Hospital Heal Pad', x:-438, z:162, isHospital:true};
 const sprayBays=[
  {id:'spray-dt',    name:'Downtown Pay & Spray',   x:-172, z:35},
  {id:'spray-neon',  name:'Neon Plaza Pay & Spray', x:252,  z:990},
  {id:'spray-marina',name:'Marina Bay Pay & Spray', x:1776, z:-230}
 ];
 const speedTraps=[
  {id:'trap-dt',    name:'Grand Plaza Straight',   x:0,    z:-35,  axis:'z', target:120, reward:90},
  {id:'trap-neon',  name:'Starlight Neon Strip',   x:0,    z:1150, axis:'z', target:145, reward:120},
  {id:'trap-north', name:'North Ring Flyover Trap',x:0,    z:-920, axis:'x', target:160, reward:150},
  {id:'trap-east',  name:'East Ring Flyover Trap', x:1140, z:0,    axis:'z', target:160, reward:150},
  {id:'trap-coast', name:'Marina Coastal Highway', x:2300, z:300,  axis:'z', target:180, reward:180},
  {id:'trap-air',   name:'Airport Runway Blitz',   x:0,    z:2070, axis:'x', target:210, reward:240}
 ];
 const properties=[
  {id:'prop-taxi',    name:'Downtown Taxi Depot',    x:28,    z:53,   price:2500,  rate:180},
  {id:'prop-arcade',  name:'Neon Strip Arcade',      x:-24,   z:944,  price:4500,  rate:340},
  {id:'prop-marina',  name:'Marina Yacht Club',      x:1818,  z:-48,  price:7500,  rate:580},
  {id:'prop-cargo',   name:'Industrial Cargo Yard',  x:-1404, z:48,   price:11000, rate:860},
  {id:'prop-hangar',  name:'Airport Private Hangar', x:-484,  z:1818, price:16000, rate:1300},
  {id:'prop-stadium', name:'Harbour Cricket Suite',  x:944,   z:944,  price:24000, rate:2000}
 ];
 const skyRings=[
  {id:'ring-dt',     name:'Downtown Skyline Ring',   x:0,     z:0,     y:78,  yaw:0},
  {id:'ring-stad',   name:'Cricket Stadium Ring',    x:1150,  z:1150,  y:62,  yaw:.7},
  {id:'ring-ferris', name:'Marina Ferris Ring',      x:2220,  z:105,   y:74,  yaw:0},
  {id:'ring-light',  name:'Lighthouse Beacon Ring',  x:2460,  z:-1050, y:68,  yaw:.4},
  {id:'ring-peak',   name:'Eagle Peak Summit Ring',  x:0,     z:-2300, y:108, yaw:0},
  {id:'ring-air',    name:'Airport Runway Ring',     x:0,     z:2070,  y:48,  yaw:Math.PI/2},
  {id:'ring-fly',    name:'North Flyover Ring',      x:0,     z:-920,  y:56,  yaw:Math.PI/2},
  {id:'ring-mil',    name:'Military HQ Ring',        x:-1840, z:-1840, y:64,  yaw:.5}
 ];
 const repairStations=foodStands;

 const diagonalCells=new Set(['2,3','5,6','7,3','8,4','3,19','4,20','20,4','21,6','3,15','5,9','19,7','21,19'].map(s=>s.split(',').map(Number).map(v=>v+3).join(',')));
 const id=(i,j)=>j*axes.length+i;
 const nodes=axes.flatMap((z,j)=>axes.map((x,i)=>({x,z,y:Terrain.height(x,z),id:id(i,j),i,j})));
 const edges=[];
 function add(a,b,diagonal=false){
  const A=nodes[a],B=nodes[b];
  edges.push({a,b,len:Math.hypot(A.x-B.x,A.z-B.z,(A.y||0)-(B.y||0)),diagonal});
 }
 for(let j=0;j<axes.length;j++){
  for(let i=0;i<axes.length;i++){
   if(i+1<axes.length)add(id(i,j),id(i+1,j));
   if(j+1<axes.length)add(id(i,j),id(i,j+1));
   if(diagonalCells.has(i+','+j)){
    let A=nodes[id(i,j)],B=nodes[id(i+1,j+1)],prev=A.id;
    for(let t of [.25,.5,.75]){
     let bend=Math.sin(t*Math.PI)*34;
     let nx=A.x+(B.x-A.x)*t+bend,nz=A.z+(B.z-A.z)*t-bend;
     let n={x:nx,z:nz,y:Terrain.height(nx,nz),id:nodes.length,i,j};
     nodes.push(n);add(prev,n.id,true);prev=n.id;
    }
    add(prev,B.id,true);
   }
  }
 }
 const baseNode=nodes.find(q=>q.x===-1840&&q.z===-1840);
 const gates=edges.filter(e=>e.a===baseNode.id||e.b===baseNode.id);
 for(let [k,e] of gates.entries()){
  let outside=nodes[e.a===baseNode.id?e.b:e.a],dx=Math.sign(outside.x+1840),dz=Math.sign(outside.z+1840);
  let id0=k===0?baseNode.id:nodes.length;
  nodes[id0]={...baseNode,id:id0,x:-1840+dx*182,z:-1840+dz*152};
  if(e.a===baseNode.id)e.a=id0;else e.b=id0;
  e.len=Math.hypot(outside.x-nodes[id0].x,outside.z-nodes[id0].z);
  e.entry=id0;
 }
 function unlockRoad(b){
  let e=gates.find(e=>Math.hypot(nodes[e.entry].x-b.x,nodes[e.entry].z-b.z)<15);
  if(!e||e.open)return;
  e.open=true;let center=nodes.find(n=>n.x===-1840&&n.z===-1840);
  if(!center){center={...baseNode,id:nodes.length};nodes.push(center);}
  add(e.entry,center.id);
 }

 function create(){
  const old=World.create();
  const boxes=old.boxes.filter(b=>Math.max(...b.map(Math.abs))<139);
  const chunks=[],C=G.C;
  for(let sig of signals)for(let axis of [0,1]){let x=sig.x+(axis===0?(ROAD_W/2+.7):-(ROAD_W/2+.7)),z=sig.z+(axis===0?-(ROAD_W/2+.7):(ROAD_W/2+.7));boxes.push([x-.14,z-.14,x+.14,z+.14,0,4.9]);}

  let base=new G.Mesh();
  base.quad([3470,-.22,-3600],[3470,-.22,3600],[4200,-.22,3600],[4200,-.22,-3600],C('1f7ea6'),2.35);
  base.quad([1220,-.10,-1860],[1220,-.10,-1380],[1700,-.10,-1380],[1700,-.10,-1860],C('268aa8'),2.35);
  for(let side of [-1,1]){base.flat(side*3525,-.07,0,150,7200,C(side>0?'d8c59b':'72866a'));base.flat(0,-.07,side*3525,6900,150,C('72866a'));}
  for(let s of [-1,1]){
   base.box(s*BOUND,.65,0,.8,1.3,BOUND*2,C('b8bec2'));
   base.box(0,.65,s*BOUND,BOUND*2,1.3,.8,C('b8bec2'));
  }

  for(let g of Terrain.decks){
   for(let sx of [-1,1])for(let sz of [-1,1]){
    let px=g.x+sx*(g.w/2-1.1),pz=g.z+sz*(g.d/2-1.1);
    boxes.push([px-1.1,pz-1.1,px+1.1,pz+1.1,0,g.floors*g.fh+1]);
   }
  }
  // v0.10 Master: 3D height-bounded collision parity for all major landmarks & setpieces
  // Harbour Cricket Stadium outer stands (open gates at i=0 and i=12) + 4 floodlight towers
  for(let si=0;si<24;si++){
   if(si===0||si===12)continue;
   let a=(si+0.5)*Math.PI/12,wx=1150+Math.cos(a)*114,wz=1150+Math.sin(a)*100;
   boxes.push([wx-14,wz-14,wx+14,wz+14,0,26]);
  }
  for(let ang of [Math.PI*.25,Math.PI*.75,Math.PI*1.25,Math.PI*1.75]){
   let px=1150+Math.cos(ang)*132,pz=1150+Math.sin(ang)*118;
   boxes.push([px-2.5,pz-2.5,px+2.5,pz+2.5,0,58]);
  }
  // International Airport: control tower, cargo hangar, two parked airliners
  boxes.push([164,1954,176,1966,0,44],[-124,1934,-86,1970,0,18]);
  // Low cover props (jersey barriers) around enemy camps, the vault, the safehouse and the base
  coverProps.length=0;
  {let sd=777;const cr=()=>((sd=(Math.imul(sd,1664525)+1013904223)>>>0)/4294967296);
   for(let [ax,az] of COVER_ANCHORS){let placed=0;
    for(let tries=0;tries<40&&placed<4;tries++){
     let ang=cr()*6.283,rad=5+cr()*5,px=ax+Math.cos(ang)*rad,pz=az+Math.sin(ang)*rad,yaw=cr()<.5?0:Math.PI/2;
     let hw=yaw===0?1.3:.55,hd=yaw===0?.55:1.3;
     let ok=Math.abs(px)<2900&&Math.abs(pz)<2900&&Terrain.height(px,pz)>-.05&&axes.every(a=>Math.abs(px-a)>ROAD_W/2+2.4&&Math.abs(pz-a)>ROAD_W/2+2.4);
     if(ok)for(let b of boxes){if(px+hw+.8>b[0]&&px-hw-.8<b[2]&&pz+hd+.8>b[1]&&pz-hd-.8<b[3]){ok=false;break;}}
     if(ok)for(let q of coverProps)if(Math.hypot(q.x-px,q.z-pz)<3.4){ok=false;break;}
     if(ok){let bx=[px-hw,pz-hd,px+hw,pz+hd,0,1.1];boxes.push(bx);coverProps.push({x:px,z:pz,yaw,box:bx});placed++;}
    }}}
  {let sd2=4242;const cr2=()=>((sd2=(Math.imul(sd2,1664525)+1013904223)>>>0)/4294967296);
   for(let [ax,az] of [[-1840,40],[-1860,-900],[-1840,-1840]]){
    for(let i=0;i<12;i++){
     let a=i*Math.PI/6+cr2()*.3,rad=17+cr2()*5,px=ax+Math.cos(a)*rad,pz=az+Math.sin(a)*rad,yaw=Math.abs(Math.sin(a))>Math.abs(Math.cos(a))?0:Math.PI/2;
     let hw=yaw===0?1.3:.55,hd=yaw===0?.55:1.3;
     let ok=Math.abs(px)<2900&&Math.abs(pz)<2900&&Terrain.height(px,pz)>-.05&&axes.every(q=>Math.abs(px-q)>ROAD_W/2+2.4&&Math.abs(pz-q)>ROAD_W/2+2.4);
     if(ok)for(let b of boxes){if(px+hw+.8>b[0]&&px-hw-.8<b[2]&&pz+hd+.8>b[1]&&pz-hd-.8<b[3]){ok=false;break;}}
     if(ok)for(let q of coverProps)if(Math.hypot(q.x-px,q.z-pz)<3.4){ok=false;break;}
     if(ok){let bx=[px-hw,pz-hd,px+hw,pz+hd,0,1.1];boxes.push(bx);coverProps.push({x:px,z:pz,yaw,box:bx});}
    }}}
  // Military Base: perimeter wall + four breakable road-gate barricades
  for(let wl of BASE_WALLS)boxes.push([wl[0],wl[1],wl[2],wl[3],0,4]);
  barricades.length=0;
  for(let gt of BASE_GATES){let bx=[gt[0],gt[1],gt[2],gt[3],0,2.6];boxes.push(bx);barricades.push({id:barricades.length,x:(gt[0]+gt[2])/2,z:(gt[1]+gt[3])/2,yaw:gt[4],len:Math.max(gt[2]-gt[0],gt[3]-gt[1]),box:bx,broken:false});}
  // Military Base: Radar HQ, hangar, 4 watchtowers, jets, helis, tanks
  boxes.push([-1929,-1919,-1911,-1901,0,22],[-1808,-1942,-1752,-1908,0,15]);
  for(let sx of [-145,145])for(let sz of [-115,115])boxes.push([-1840+sx-2.5,-1840+sz-2.5,-1840+sx+2.5,-1840+sz+2.5,0,18]);
  // Coastal Lighthouse, Grand Ferris Wheel support legs, Mountain Tunnel side walls (road clear)
  boxes.push([2456,-1054,2464,-1046,0,42]);
  for(let ox of [-10,10])boxes.push([2220+ox-2,100,2220+ox+2,110,0,34]);
  let tunY=Terrain.height(0,-1566);
  for(let sw of [-16,16])boxes.push([sw-1.8,-1594,sw+1.8,-1538,tunY,tunY+14]);

  function road(m,a,b,width=ROAD_W,isDirt=false,rich=true){
   let dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(len<1)return;
   let ux=dx/len,uz=dz/len,px=-uz,pz=ux,hw=width/2;
   const pt=(t,s,off=0)=>{let X=a.x+ux*t+px*s,Z=a.z+uz*t+pz*s;return [X,Terrain.height(X,Z)+(Terrain.height(X,Z)>.2?.095:.025)+off,Z];};
   const strip=(lo,hi,left,right,col,g=.12,off=0)=>{if(hi<=lo)return;m.quad(pt(lo,left,off),pt(lo,right,off),pt(hi,right,off),pt(hi,left,off),col,g);};
   let asphalt=C(isDirt?'78694f':'343a42'),white=C('e5e5d9'),yellow=C('e4bb49'),shoulder=C('5d6262');
   let seg=Math.max(1,Math.ceil(len/12));
   for(let i=0;i<seg;i++){let t0=len*i/seg,t1=len*(i+1)/seg;strip(t0,t1,-hw,hw,asphalt);
    if(!isDirt){for(let side of [-1,1]){
     let e=side*(hw-.60);strip(t0,t1,e-.085,e+.085,white,.14,.035);
     let q=side*.22;strip(Math.max(9,t0),Math.min(len-9,t1),q-.065,q+.065,yellow,.14,.038);
    }}
   }
   if(isDirt||!rich)return;
   {let LNW=width/8,nl=Math.max(1,Math.round(width/8)-1>>1);for(let t=hw+3;t<len-hw-2;t+=10)for(let side of [-1,1])for(let q=1;q<=nl;q++)strip(t,Math.min(t+4.8,len-hw-1),side*q*LNW-.075,side*q*LNW+.075,white,.15,.045);}
   if(len>38){
    for(let end of [0,len]){let t=end===0?hw+1.5:len-hw-1.5;
     for(let k=-(hw-2);k<=hw-2;k+=1.55)strip(t-1.0,t+1.0,k-.38,k+.38,white,.15,.05);
    }
   }
  }

  function pine(m,x,z,scale=1){
   let y=Terrain.height(x,z);if(y<-0.1)return;
   m.tube([x,y,z],[x,y+2.6*scale,z],.22*scale,.12*scale,C('5c432e'),5);
   let greens=[C('255331'),C('2d6538'),C('35743f')];
   for(let k=0;k<3;k++){
    let b=y+(1.8+k*1.6)*scale,top=b+(3.0-k*.4)*scale,r=(2.1-k*.45)*scale;
    for(let i=0;i<5;i++){
     let a=i*Math.PI*2/5,bn=(i+1)*Math.PI*2/5;
     m.tri([x+Math.cos(a)*r,b,z+Math.sin(a)*r],[x+Math.cos(bn)*r,b,z+Math.sin(bn)*r],[x,top,z],greens[k],.08);
    }
   }
  }

  function oak(m,x,z,scale=1){
   let y=Terrain.height(x,z);if(y<-0.1)return;
   m.tube([x,y,z],[x,y+3.0*scale,z],.24*scale,.16*scale,C('694e35'),5);
   m.box(x,y+4.2*scale,z,3.0*scale,2.4*scale,3.0*scale,C('3f7b3b'),.08);
   m.box(x+.7*scale,y+5.1*scale,z-.4*scale,2.2*scale,1.7*scale,2.1*scale,C('528e42'),.08);
  }

  function palm(m,x,z,h=6.2){
   let y=Terrain.height(x,z);if(y<-0.1)return;
   m.tube([x,y,z],[x+.45,y+h,z+.2],.20,.09,C('887151'),5);
   for(let k=0;k<6;k++){
    let a=k*Math.PI/3,dx=Math.cos(a),dz=Math.sin(a);
    m.tri([x+.45-dz*.34,y+h,z+.2+dx*.34],[x+.45+dx*3.1,y+h-1.15,z+.2+dz*3.1],[x+.45+dz*.34,y+h,z+.2-dx*.34],C(k%2?'377e3b':'589842'),.10);
   }
  }

  function buildParkingDeck(m,g){
   let slab=C('6e7880'),pillar=C('4d565e'),stripe=C('ffc107'),cyan=C('00d9ff'),dark=C('2a333b');
   m.flat(g.x,0.03,g.z,g.w,g.d,dark,.15);
   let topH=g.floors*g.fh;
   for(let sx of [-1,1])for(let sz of [-1,0,1])m.box(g.x+sx*(g.w/2-1.1),topH/2,g.z+sz*(g.d/2-1.1),1.4,topH+0.6,1.4,pillar,.25);
   for(let f=1;f<=g.floors;f++){
    let y=f*g.fh,prevY=(f-1)*g.fh,leftW=g.w-g.rampW;
    m.box(g.x-g.rampW/2,y-0.25,g.z,leftW,0.5,g.d,slab,.22);
    for(let end of [-1,1])m.box(g.x+g.w/2-g.rampW/2,y-0.25,g.z+end*(g.d/2-5),g.rampW,0.5,10,slab,.22);
    let dir=(f%2===1)?-1:1;
    let zA=g.z+(dir<0?g.d/2-10:-g.d/2+10),zB=g.z+(dir<0?-g.d/2+10:g.d/2-10);
    let rxL=g.x+g.w/2-g.rampW,rxR=g.x+g.w/2;
    m.quad([rxL,prevY,zA],[rxR,prevY,zA],[rxR,y,zB],[rxL,y,zB],C('58646e'),.20);
    m.box(g.x,y+0.55,g.z+g.d/2+.12,g.w,0.18,0.12,cyan,1.35);
    m.box(g.x-g.w/2-.12,y+0.55,g.z,0.12,0.18,g.d,stripe,1.25);
    m.box(g.x-g.w/2+.25,y+0.5,g.z,.45,0.9,g.d,pillar,.22);
    m.box(g.x+g.w/2-.25,y+0.5,g.z,.45,0.9,g.d,pillar,.22);
   }
   let ry=topH;
   m.quad([g.x-6,ry,g.z-g.d/2+14],[g.x+6,ry,g.z-g.d/2+14],[g.x+6,ry+2.6,g.z-g.d/2-0.5],[g.x-6,ry+2.6,g.z-g.d/2-0.5],stripe,1.15);
   for(let s of [-6,6])m.tri([g.x+s,ry,g.z-g.d/2+14],[g.x+s,ry,g.z-g.d/2-0.5],[g.x+s,ry+2.6,g.z-g.d/2-0.5],dark,.2);
  }

  function buildFlyover(m,fl){
   let deck=C('58626b'),rail=C('b8c2c8'),pier=C('737c84'),segs=14;
   for(let i=0;i<segs;i++){
    let a0=-fl.len/2+i*fl.len/segs,a1=-fl.len/2+(i+1)*fl.len/segs;
    let p0=fl.axis==='x'?[fl.x+a0,fl.z]:[fl.x,fl.z+a0];
    let p1=fl.axis==='x'?[fl.x+a1,fl.z]:[fl.x,fl.z+a1];
    let y0=Math.max(0,Terrain.flyoverSurface(p0[0],p0[1],10)),y1=Math.max(0,Terrain.flyoverSurface(p1[0],p1[1],10)),hw=fl.w/2;
    if(fl.axis==='x'){
     m.quad([p0[0],y0,fl.z-hw],[p0[0],y0,fl.z+hw],[p1[0],y1,fl.z+hw],[p1[0],y1,fl.z-hw],deck,.2);
     for(let s of [-hw,hw])m.quad([p0[0],y0,fl.z+s],[p1[0],y1,fl.z+s],[p1[0],y1+.9,fl.z+s],[p0[0],y0+.9,fl.z+s],rail,.3);
     if(y0>2.5&&i%3===0)for(let s of [-hw+2,hw-2])m.box(p0[0],y0/2,fl.z+s,1.5,y0,1.5,pier,.2);
    }else{
     m.quad([fl.x-hw,y0,p0[1]],[fl.x+hw,y0,p0[1]],[fl.x+hw,y1,p1[1]],[fl.x-hw,y1,p1[1]],deck,.2);
     for(let s of [-hw,hw])m.quad([fl.x+s,y0,p0[1]],[fl.x+s,y1,p1[1]],[fl.x+s,y1+.9,p1[1]],[fl.x+s,y0+.9,p0[1]],rail,.3);
     if(y0>2.5&&i%3===0)for(let s of [-hw+2,hw-2])m.box(fl.x+s,y0/2,p0[1],1.5,y0,1.5,pier,.2);
    }
   }
  }

  function buildFoodStand(m,fs){
   let y=Terrain.height(fs.x,fs.z),coral=C('ff7a2a'),gold=C('ffc107'),cream=C('f2eadc'),wood=C('6e472b'),dark=C('1f2c38');
   m.flat(fs.x,y+.05,fs.z,10.5,10.5,C('39444e'),.25);
   m.box(fs.x,y+1.45,fs.z-1.6,5.8,2.8,3.0,cream,.25);
   m.box(fs.x,y+1.05,fs.z+.15,6.2,.25,1.0,wood,.35);
   m.box(fs.x,y+2.15,fs.z-.08,4.6,1.1,.12,dark,.55);
   m.box(fs.x,y+2.65,fs.z+.02,4.2,.22,.08,gold,1.55);
   for(let sx of [-3.3,3.3])m.box(fs.x+sx,y+1.7,fs.z+1.8,.28,3.4,.28,wood,.3);
   m.box(fs.x,y+3.35,fs.z-.2,7.2,.42,5.6,coral,.45);
   m.box(fs.x,y+3.62,fs.z+2.6,7.3,.20,.26,gold,1.55);
   m.box(fs.x,y+3.62,fs.z-3.0,7.3,.20,.26,coral,1.45);
  }
  function buildSprayBay(m,sb){
   let y=Terrain.height(sb.x,sb.z),cyan=C('00e5ff'),gold=C('ffc107'),dark=C('16222e'),steel=C('6e8292');
   m.flat(sb.x,y+.06,sb.z,11,13,dark,.45);
   for(let sx of [-4.8,4.8])for(let sz of [-5.2,5.2])m.box(sb.x+sx,y+2.3,sb.z+sz,.42,4.6,.42,steel,.5);
   m.box(sb.x,y+4.75,sb.z,10.8,.55,11.6,dark,.48);
   m.box(sb.x,y+5.12,sb.z,11.0,.20,11.8,cyan,1.65);
   m.box(sb.x,y+4.38,sb.z,9.8,.16,10.6,gold,1.45);
  }
  function buildHospitalPad(m,hp){
   let y=Terrain.height(hp.x,hp.z),white=C('eef4f8'),green=C('2ee868'),dark=C('182834');
   m.flat(hp.x,y+.06,hp.z,13,13,dark,.32);
   m.flat(hp.x,y+.09,hp.z,9.6,9.6,white,.45);
   m.flat(hp.x,y+.12,hp.z,2.4,7.4,green,1.45);
   m.flat(hp.x,y+.12,hp.z,7.4,2.4,green,1.45);
   for(let sx of [-5.8,5.8])for(let sz of [-5.8,5.8]){
    m.box(hp.x+sx,y+2.2,hp.z+sz,.42,4.4,.42,white,.4);
    m.box(hp.x+sx,y+4.5,hp.z+sz,.55,.35,.55,green,1.65);
   }
   m.box(hp.x,y+4.4,hp.z-5.8,12.0,.45,.45,white,.45);
   m.box(hp.x,y+4.4,hp.z-5.5,6.4,.26,.16,green,1.65);
  }

  function buildCricketStadium(m,cx,cz){
   let turf=C('3a8c44'),pitch=C('c7b085'),stand=C('c8cfd6'),roof=C('1f3447'),seat=C('2c659c'),glow=C('f2fbff');
   for(let i=0;i<24;i++){
    let a=i*Math.PI/12,b=(i+1)*Math.PI/12,rx=92,rz=78;
    m.tri([cx,.08,cz],[cx+Math.cos(a)*rx,.08,cz+Math.sin(a)*rz],[cx+Math.cos(b)*rx,.08,cz+Math.sin(b)*rz],turf,.08);
    m.quad([cx+Math.cos(a)*84,.12,cz+Math.sin(a)*70],[cx+Math.cos(b)*84,.12,cz+Math.sin(b)*70],[cx+Math.cos(b)*85.5,.12,cz+Math.sin(b)*71.5],[cx+Math.cos(a)*85.5,.12,cz+Math.sin(a)*71.5],C('ffffff'),.5);
    if(i===0||i===12)continue;
    for(let tier=0;tier<3;tier++){
     let r1x=95+tier*11,r1z=81+tier*11,r2x=106+tier*11,r2z=92+tier*11,y1=tier*7.5+1,y2=(tier+1)*7.5+1;
     m.quad([cx+Math.cos(a)*r1x,y1,cz+Math.sin(a)*r1z],[cx+Math.cos(b)*r1x,y1,cz+Math.sin(b)*r1z],[cx+Math.cos(b)*r2x,y2,cz+Math.sin(b)*r2z],[cx+Math.cos(a)*r2x,y2,cz+Math.sin(a)*r2z],tier===1?seat:stand,.2);
    }
    let ox=130,oz=116;
    m.quad([cx+Math.cos(a)*ox,0,cz+Math.sin(a)*oz],[cx+Math.cos(b)*ox,0,cz+Math.sin(b)*oz],[cx+Math.cos(b)*ox,25,cz+Math.sin(b)*oz],[cx+Math.cos(a)*ox,25,cz+Math.sin(a)*oz],stand,.25);
    m.quad([cx+Math.cos(a)*100,26,cz+Math.sin(a)*86],[cx+Math.cos(b)*100,26,cz+Math.sin(b)*86],[cx+Math.cos(b)*134,24.5,cz+Math.sin(b)*120],[cx+Math.cos(a)*134,24.5,cz+Math.sin(a)*120],roof,.4);
   }
   m.flat(cx,.12,cz,4.5,24,pitch,.12);
   for(let ang of [Math.PI*.25,Math.PI*.75,Math.PI*1.25,Math.PI*1.75]){
    let px=cx+Math.cos(ang)*132,pz=cz+Math.sin(ang)*118;
    m.tube([px,0,pz],[px-Math.cos(ang)*8,56,pz-Math.sin(ang)*8],1.6,.85,C('99a7b0'),6,.35);
    m.box(px-Math.cos(ang)*11,57,pz-Math.sin(ang)*11,14,7.5,2.5,C('253440'),.4);
    m.box(px-Math.cos(ang)*12.2,57,pz-Math.sin(ang)*12.2,12.8,6.2,1.2,glow,1.95);
   }
  }

  function buildAirport(m,cx,cz){
   let tarmac=C('3a4046'),white=C('f2f4f0'),blue=C('2c6687'),silver=C('dce4e8'),amber=C('ffb72b');
   m.flat(cx,.04,cz,420,44,tarmac,.18);
   for(let x=-180;x<=180;x+=28)m.flat(cx+x,.07,cz,16,1.1,white,.2);
   for(let side of [-195,195])for(let k=-14;k<=14;k+=4)m.flat(cx+side,.07,cz+k,14,1.6,white,.2);
   for(let x=-190;x<=190;x+=38)for(let s of [-21,21])m.box(cx+x,.35,cz+s,.5,.5,.5,amber,1.75);
   function airliner(ax,az){
    m.tube([ax-26,3.6,az],[ax+26,3.6,az],2.4,2.4,silver,10,.78);
    m.tube([ax+26,3.6,az],[ax+33,3.2,az],2.4,.3,silver,10,.78);
    m.box(ax+2,3.1,az,10,0.8,44,silver,.72);
    m.box(ax-24,7.8,az,7.5,8.5,0.8,blue,.65);
    m.box(ax-24,3.8,az,5.5,0.6,15,silver,.7);
    for(let s of [-10,10])m.tube([ax+5,2.1,az+s],[ax+1,2.1,az+s],1.2,1.1,C('35414b'),8,.6);
   }
   m.tube([cx+170,0,cz-110],[cx+170,34,cz-110],3.8,2.8,silver,8,.3);
   m.tube([cx+170,34,cz-110],[cx+170,40,cz-110],6.8,5.4,blue,10,.88);
   m.box(cx+170,41,cz-110,12,1.2,12,silver,.4);
   m.box(cx+170,42.5,cz-110,1.2,2.2,1.2,C('ff3344'),1.8);
   m.box(cx-105,7.5,cz-118,38,15,36,C('7d8a93'),.25);
   m.box(cx-105,15.5,cz-118,40,2.2,38,C('2a485e'),.35);
  }

  function buildMilitaryBase(m,cx,cz){
   let olive=C('4e5b42'),sand=C('8c8672'),dark=C('2c332b'),radar=C('e4e8ec');
   m.flat(cx,.04,cz,340,280,C('525650'),.14);
   for(let wl of BASE_WALLS){let wx=(wl[0]+wl[2])/2,wz=(wl[1]+wl[3])/2,ww=wl[2]-wl[0],wd=wl[3]-wl[1],wy=Terrain.height(wx,wz);m.box(wx,wy+2,wz,ww,4,wd,sand,.2);m.box(wx,wy+4.15,wz,ww+.3,.3,wd+.3,olive,.25);}
   m.box(cx-80,6,cz-70,18,12,18,sand,.2);
   m.tube([cx-80,12,cz-70],[cx-80,21,cz-70],7.2,3.5,radar,12,.55);
   m.box(cx+60,6.5,cz-85,54,13,32,sand,.22);
   m.box(cx+60,13.5,cz-85,56,1.2,34,olive,.25);
   function jet(jx,jz){
    m.tube([jx-8,1.5,jz],[jx+9,1.4,jz],.95,.2,dark,6,.55);
    m.quad([jx-5,1.4,jz-5.5],[jx+4,1.4,jz],[jx-5,1.4,jz+5.5],[jx-7,1.4,jz],dark,.5);
    m.box(jx+1.5,2.2,jz,3.8,.7,1.1,C('3982a8'),.9);
    for(let s of [-1.2,1.2])m.box(jx-6.5,2.7,jz+s,2.5,2.1,.2,dark,.5);
   }
   function heli(hx,hz){
    m.box(hx,2.1,hz,8.5,2.2,2.4,olive,.35);
    m.box(hx+2.4,2.4,hz,2.8,1.5,2.1,C('264454'),.85);
    m.box(hx-6.8,2.4,hz,6.5,.7,.6,olive,.3);
    m.box(hx-9.8,3.2,hz,1.2,2.2,.4,olive,.3);
    m.box(hx,3.8,hz,13.5,.15,.45,dark,.4);
    m.box(hx,3.8,hz,.45,.15,13.5,dark,.4);
   }
   function tank(tx,tz){
    m.box(tx,1.0,tz,6.6,1.3,3.6,olive,.28);
    for(let s of [-1.85,1.85])m.box(tx,.65,tz+s,6.8,1.1,.7,dark,.2);
    m.box(tx-.2,2.05,tz,3.4,1.0,2.5,olive,.32);
    m.tube([tx+1.2,2.1,tz],[tx+6.2,2.2,tz],.18,.15,dark,6,.45);
   }
   for(let sx of [-145,145])for(let sz of [-115,115]){
    m.box(cx+sx,7,cz+sz,3.5,14,3.5,sand,.2);
    m.box(cx+sx,15,cz+sz,5.4,2.8,5.4,olive,.25);
    m.box(cx+sx,16.8,cz+sz,1.5,.6,1.5,C('ffae22'),1.5);
   }
  }

  function buildLighthouse(m,x,z){
   let y=Terrain.height(x,z);
   for(let k=0;k<6;k++){
    let c=k%2===0?C('f2f4f0'):C('d9323c');
    m.tube([x,y+k*5.5,z],[x,y+(k+1)*5.5,z],3.4-k*.25,3.15-k*.25,c,12,.32);
   }
   m.tube([x,y+33,z],[x,y+37.5,z],2.4,2.4,C('fff5b8'),12,1.95);
   m.tube([x,y+37.5,z],[x,y+40.5,z],2.6,.2,C('202d38'),12,.45);
  }

  function buildFerrisWheel(m,x,z){
   let y=Terrain.height(x,z),R=26,cy=y+31;
   for(let s of [-1,1]){
    m.tube([x-10,y,z+s*4],[x,cy,z+s*2],.7,.5,C('cfd8dc'),6,.4);
    m.tube([x+10,y,z+s*4],[x,cy,z+s*2],.7,.5,C('cfd8dc'),6,.4);
   }
   for(let i=0;i<16;i++){
    let a=i*Math.PI/8,b=(i+1)*Math.PI/8;
    let p1=[x+Math.cos(a)*R,cy+Math.sin(a)*R,z],p2=[x+Math.cos(b)*R,cy+Math.sin(b)*R,z];
    m.tube(p1,p2,.42,.42,i%2?C('00d9ff'):C('ffc107'),5,1.45);
    m.tube([x,cy,z],p1,.16,.16,C('d0dde4'),4,.4);
    m.box(p1[0],p1[1]-1.4,p1[2],2.2,2.4,2.6,C(i%3===0?'ff4055':i%3===1?'ffc107':'00d9ff'),.75);
   }
  }

  function buildFarm(m,x,z){
   let y=Terrain.height(x,z);
   m.box(x,y+4.5,z,18,9,24,C('a6362d'),.18);
   m.quad([x-9.6,y+9,z-12.5],[x-9.6,y+9,z+12.5],[x,y+14,z+12.5],[x,y+14,z-12.5],C('d8d6cf'),.22);
   m.quad([x,y+14,z-12.5],[x,y+14,z+12.5],[x+9.6,y+9,z+12.5],[x+9.6,y+9,z-12.5],C('c9c7c0'),.22);
   m.tube([x+14,y,z-6],[x+14,y+15,z-6],3.2,3.2,C('b8c2c8'),10,.55);
   m.tube([x+14,y+15,z-6],[x+14,y+17.5,z-6],3.2,.4,C('88949c'),10,.55);
  }

  function buildCrane(m,x,z){
   let y=Terrain.height(x,z),yel=C('f2b718'),dark=C('2c353d');
   m.box(x,y+21,z,2.4,42,2.4,yel,.35);
   m.box(x+14,y+41,z,42,2.2,2.2,yel,.35);
   m.box(x-12,y+41,z,7,3.5,3.2,dark,.25);
   m.tube([x+26,y+40,z],[x+26,y+18,z],.12,.12,dark,4);
  }

  function buildMountainTunnel(m,x,z){
   let y=Terrain.height(x,z),conc=C('6e747a'),light=C('ffdd88');
   for(let s of [-16,16])m.box(x+s,y+5,z,3.2,10,56,conc,.2);
   m.box(x,y+10.5,z,35.2,2.6,56,conc,.22);
   for(let dz=-20;dz<=20;dz+=10)m.box(x,y+9.1,z+dz,5,.25,1.2,light,1.7);
   m.box(x,y+12.5,z,37,3.5,48,C('525852'),3.4);
  }

  const palettes={
   Downtown:['4a738c','9eb0b7','c7b79b'],
   Entertainment:['23334c','30254a','1c3c4f'],
   Residential:['d6bea2','b7c7aa','cca69c'],
   Coast:['efe2cb','a7cdd4','c7d7d0'],
   Industrial:['7f8c93','a4a298','85897d'],
   Highway:['b0b1a4','728d87','98a9a1'],
   Airport:['9daab5','c6d1d4','e2ded4'],
   Mountains:['6b7365','7c8276','5b6355'],
   Forest:['4f6944','6a5640','586f4c'],
   Countryside:['c89a6e','b8ae94','9c5244'],
   Military:['5a644e','737665','4c5342'],
   'Cricket Stadium':['c2ccd4','3a6f9c','dfe4e8']
  };

  for(let j=0;j<axes.length-1;j++){
   for(let i=0;i<axes.length-1;i++){
    let l=axes[i],r=axes[i+1],t=axes[j],b=axes[j+1],x=(l+r)/2,z=(t+b)/2,w=r-l,d=b-t;
    let kind=district(x,z);
    let core=l>=-140&&r<=140&&t>=-140&&b<=140;
    let diag=diagonalCells.has(i+','+j);
    let seed=(i-2)*1337+(j-2)*4729;
    const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const oldChunk=core?old.chunks.find(c=>c.x===x&&c.z===z):null;

    let owns=(px,pz)=>px>=l&&px<r&&pz>=t&&pz<b;
    let overlaps=(px,pz,rx,rz)=>l<px+rx&&r>px-rx&&t<pz+rz&&b>pz-rz;
    let hasStadium=owns(1150,1150),hasAirport=owns(0,2070),hasMilitary=owns(-1840,-1840);
    let reserved=overlaps(1150,1150,160,150)||overlaps(0,2070,220,240)||overlaps(-1840,-1840,180,160)||overlaps(1460,-1620,230,230)||overlaps(2460,-1050,30,30)||overlaps(2220,105,48,48)||overlaps(0,-1580,25,48)||Terrain.decks.some(g=>overlaps(g.x,g.z,g.w/2+9,g.d/2+9));
    let hasParking=Terrain.decks.find(g=>g.x>=l&&g.x<r&&g.z>=t&&g.z<b);
    let hasFlyover=Terrain.flyovers.find(fl=>fl.x>=l&&fl.x<r&&fl.z>=t&&fl.z<b);
    let hasRepair=foodStands.filter(rs=>rs.x>=l&&rs.x<r&&rs.z>=t&&rs.z<b);
    let hasHospital=owns(hospitalPad.x,hospitalPad.z);
    let hasSpray=sprayBays.filter(sb=>owns(sb.x,sb.z));
    let hasProps=properties.filter(pr=>owns(pr.x,pr.z));
    let hasLighthouse=owns(2460,-1050),hasFerris=owns(2220,105),hasTunnel=owns(0,-1580);
    let natural=(kind==='Mountains'||kind==='Forest'||kind==='Countryside');

    if(kind==='Countryside'&&!diag&&!reserved){let fy=Terrain.height(x,z);boxes.push([x-9.5,z-12.5,x+9.5,z+12.5,fy,fy+15],[x+10.5,z-9.5,x+17.5,z-2.5,fy,fy+18]);}
    const outer=Math.max(Math.abs(x),Math.abs(z))>2760;
    const hall=depots.find(p=>owns(p.x,p.z));
    if(outer){
     if(hall){
      let X=hall.x,Z=hall.z;
      for(let side of [-1,1])boxes.push([X+side*16-.35,Z-13,X+side*16+.35,Z+13,0,8]);
      boxes.push([X-16,Z+12.6,X+16,Z+13.3,0,8],[X-16,Z-13,X+16,Z+13,8,8.65]);
      for(let side of [-1,1])boxes.push([X+side*11-4,Z-13,X+side*11+4,Z-12.4,0,8],[X+side*11-3,Z-3,X+side*11+3,Z+3,0,2.3]);
     }else if(w<=110||d<=110)boxes.push([x-8.5,z-8.5,x+8.5,z+8.5,Terrain.height(x,z),Terrain.height(x,z)+6+Math.abs((i*3+j*5)%8)]);else boxes.push([x-12,z-12,x+12,z+12,Terrain.height(x,z),Terrain.height(x,z)+22]);
    }
    if(kind==='Industrial'&&!diag&&!hasParking&&!reserved){let crx=x+w*.22,crz=z-d*.22,cry=Terrain.height(crx,crz);boxes.push([crx-1.6,crz-1.6,crx+1.6,crz+1.6,cry,cry+42]);for(let ck=0;ck<4;ck++){let cx2=l+40+ck*14,cz2=b-38;boxes.push([cx2-5.2,cz2-1.9,cx2+5.2,cz2+1.9,0,6.5]);}}
    let props=[];
    if(!outer&&!core&&!diag&&!reserved&&!natural&&x<2460){
     let urban=['Downtown','Entertainment','Residential','Coast'].includes(kind);
     let cols=Math.max(1,Math.min(urban?5:3,Math.floor((w-(ROAD_W+12))/(urban?38:70))));
     let rows=Math.max(1,Math.min(urban?5:3,Math.floor((d-(ROAD_W+12))/(urban?38:70))));
     let count=cols*rows;
     for(let k=0;k<count;k++){
      let cellW=(w-(ROAD_W+12))/cols,cellD=(d-(ROAD_W+12))/rows;
      let bw=Math.min(urban?35:54,cellW*(.58+rnd()*.24)),bd=Math.min(urban?38:54,cellD*(.58+rnd()*.22));
      let cx=l+ROAD_W/2+6+(k%cols+.5)*cellW,cz=t+ROAD_W/2+6+(Math.floor(k/cols)+.5)*cellD;
      if(hasRepair.some(rs=>Math.hypot(rs.x-cx,rs.z-cz)<36)||hasProps.some(pr=>Math.hypot(pr.x-cx,pr.z-cz)<34)||(hasHospital&&Math.hypot(hospitalPad.x-cx,hospitalPad.z-cz)<38))continue;
      let h=kind==='Downtown'?26+rnd()*62:kind==='Entertainment'?18+rnd()*36:kind==='Residential'?7+rnd()*13:kind==='Coast'?10+rnd()*32:kind==='Industrial'?9+rnd()*10:10+rnd()*20;
      props.push({x:cx,z:cz,w:bw,d:bd,h,style:k%5,color:(palettes[kind]||palettes.Downtown)[k%3]});
      boxes.push([cx-bw/2-.28,cz-bd/2-.28,cx+bw/2+.28,cz+bd/2+.28]);
     }
    }

    function addTerrainMesh(mesh,sub=8){
     let groundCol=kind==='Mountains'?C('5a734a'):kind==='Forest'?C('3f6b3a'):kind==='Countryside'?C('87a356'):kind==='Coast'?C('d7c49a'):C('6e8a6b');
     let gCode=natural?3.42:0.06;
     for(let sy=0;sy<sub;sy++){
      for(let sx=0;sx<sub;sx++){
       let x0=l+w*sx/sub,x1=l+w*(sx+1)/sub,z0=t+d*sy/sub,z1=t+d*(sy+1)/sub;
       let y00=Terrain.height(x0,z0),y10=Terrain.height(x1,z0),y11=Terrain.height(x1,z1),y01=Terrain.height(x0,z1);
       let col=groundCol;
       if(kind==='Countryside')col=((sx+sy+i+j)%3===0)?C('c5a852'):((sx+sy)%2===0)?C('6e9647'):C('8ba855');
       if(kind==='Coast'&&x0>2360)col=C('dfc898');
       mesh.quad([x0,y00,z0],[x0,y01,z1],[x1,y11,z1],[x1,y10,z0],col,gCode);
      }
     }
    }

    function perimeter(m,near){
     let y0=Terrain.height(x,z),steel=C('384e5a'),white=C('e4eee9'),glass=C('236384');
     let box=(u,y,v,a,h,b,c,g=.3)=>m.box(x+u,y0+y,z+v,a,h,b,c,g);
     if(hall){
      let X=hall.x,Z=hall.z,neon=C(hall.color);
      let B=(u,y,v,a,h,b,c,g=.3)=>m.box(X+u,y,Z+v,a,h,b,c,g);
      B(0,8.3,0,34,.6,28,steel);B(0,4,13,32,8,.6,glass,.84);B(0,.20,0,32,.04,26,steel);
      m.flat(X,.21,Z-21,14,17,steel);B(0,7.7,-14,34,.35,.3,neon,1.65);
      for(let s of [-1,1]){
       B(s*16,4,0,.7,8,26,white);B(s*11.5,4,-12.7,9,8,.6,glass,.88);
       B(s*7,3.9,-13,.32,7.8,.4,neon,1.55);B(s*11,1,-.1,6,2,6,steel);
       B(s*11,2,0,6.3,.2,6.3,white);B(s*11,1,-3.2,6,.18,.1,neon,1.5);
       for(let j=-2;j<=2;j++){B(s*15.5,4,j*5,.4,8,.3,steel);B(s*5,.23,j*4,.16,.03,2.7,neon,1.18);}
       for(let j=0;j<4;j++)B(s*8,7.9,j*6-9,13,.1,.24,white,1.6);
       if(near){
        let id=depots.indexOf(hall);
        for(let j=0;j<4;j++){
         B(s*15.46,4.9,j*5-7.5,.18,2.7,4.4,steel);
         B(s*15.33,5.8,j*5-7.5,.12,.15,3.8,neon,1.45);
         for(let k=0;k<4;k++)B(s*15.31,4.1,j*5-8.9+k*.85,.1,.28+((k*7+j+id)%5)*.27,.3,k===id?neon:white,.88);
        }
        B(s*5,7.1,-12.75,3.9,.14,.12,neon,1.4);
        B(s*11,3.05,-2.75,2.65,1.32,.12,steel);
        B(s*11,3.05,-2.84,2.34,1.07,.09,glass,.94);
        for(let k=0;k<=id;k++)B(s*11,3.42-k*.23,-2.91,1.68-k*.25,.105,.055,neon,1.45);
        for(let j=-2;j<=2;j++)B(j*4,5,12.55,.23,6,.18,white);
       }
       if(near)for(let j=0;j<3;j++){B(s*11,2.5,j*1.6-2,1.1,.9,1.1,C('c78a51'));B(s*11,2.96,j*1.6-2,.2,.04,1.1,white);}
      }
      for(let j=0;j<24;j++){let a=j*Math.PI/12,b=a+Math.PI/12;m.tube([X+4*Math.cos(a),.28,Z+4*Math.sin(a)],[X+4*Math.cos(b),.28,Z+4*Math.sin(b)],.09,.09,neon,4,1.6);}
      for(let i=0;i<=depots.indexOf(hall);i++)B(i*1.7-1.5,10,-11,1,2.8,1,neon,1.6);
      return;
     }
     if(w<=110||d<=110){
      if(w>=70&&d>=70){
       let h=6+Math.abs((i*3+j*5)%8);
       box(0,h/2,0,17,h,17,glass,.82);
       for(let k=0;k<3;k++)box(0,h*(k+1)/3,0,18,.35,18,white);
      }
      return;
     }
     box(0,1,0,24,2,24,steel);
     if(kind==='Windward'){
      m.tube([x,y0+2,z],[x,y0+45,z],2,.8,white,10);
      box(0,45,0,3,3,6,steel);
      for(let i=0;i<3;i++){let a=i*2.094+x*.01;
       m.tube([x,y0+45,z-3],[x+Math.sin(a)*24,y0+45+Math.cos(a)*24,z-3],1.34,.25,white,5);}
     }else if(kind==='Meridian'){
      m.tube([x,y0+2,z],[x,y0+15,z],11,11,white,16);
      for(let j=0;j<6;j++)m.tube([x,y0+15+j*1.8,z],[x,y0+16.8+j*1.8,z],11*Math.cos(j*.26),11*Math.cos((j+1)*.26),j%2?glass:steel,16,.78);
      m.tube([x,y0+19,z],[x+12,y0+30,z],2,1.6,white,10);
     }else if(kind==='Solar Park'){
      for(let j=-1;j<=1;j++){
       box(0,4,j*7,1,4,1,white);
       m.quad([x-12,y0+5,z+j*7-3],[x+12,y0+5,z+j*7-3],[x+12,y0+8,z+j*7+3],[x-12,y0+8,z+j*7+3],glass,.96);
       if(near)for(let k=-12;k<=12;k+=3)m.tube([x+k,y0+5,z+j*7-3],[x+k,y0+8,z+j*7+3],.07,.07,white,4);
      }
     }else{
      for(let j=0;j<5;j++){
       box(0,4+j*4,0,20-j*1.6,4,20-j*1.6,glass,.92);
       box(0,6+j*4,0,23-j*1.6,.45,23-j*1.6,white);
      }
      box(0,28,0,.4,12,.4,steel);
      m.tri([x,y0+22,z],[x,y0+34,z],[x+9,y0+23,z],white);
     }
    }
    const build=()=>{
     let mesh=new G.Mesh(),detail=new G.Mesh(),shade=new G.Mesh();
     let isDirt=(kind==='Forest'||kind==='Countryside');
     road(mesh,{x:l,z:t},{x:r,z:t},ROAD_W,isDirt);
     road(mesh,{x:l,z:t},{x:l,z:b},ROAD_W,isDirt);
     if(i===axes.length-2)road(mesh,{x:r,z:t},{x:r,z:b},ROAD_W,false);
     if(j===axes.length-2)road(mesh,{x:l,z:b},{x:r,z:b},ROAD_W,false);
     if(diag){
      let a={x:l,z:t};
      for(let f of [.25,.5,.75,1]){
       let bend=Math.sin(f*Math.PI)*34;
       let p={x:l+(r-l)*f+bend,z:t+(b-t)*f-bend};
       road(mesh,a,p,ROAD_W-2,isDirt);a=p;
      }
     }

     if(oldChunk){
      mesh.a=mesh.a.concat(oldChunk.mesh.a);
      detail.a=detail.a.concat(oldChunk.detail.a);
      for(let rs of hasRepair)buildFoodStand(mesh,rs);if(hasHospital)buildHospitalPad(mesh,hospitalPad);
      return {mesh,detail,shade};
     }

     if(natural||kind==='Coast'){
      addTerrainMesh(mesh,Math.max(8,Math.ceil(Math.max(w,d)/23)));
     }else{
      mesh.box(x,.04,z,w-(ROAD_W+1),.24,d-(ROAD_W+1),C('bdb5a4'));
      mesh.flat(x,.18,z,w-(ROAD_W+7),d-(ROAD_W+7),C(props.length?'9aa092':'6d9655'));
     }

     if(hasStadium)buildCricketStadium(mesh,1150,1150);
     if(outer)perimeter(mesh,true);
     if(hasAirport)buildAirport(mesh,0,2070);
     if(hasMilitary)buildMilitaryBase(mesh,-1840,-1840);
     if(hasParking)buildParkingDeck(mesh,hasParking);
     if(hasFlyover)buildFlyover(mesh,hasFlyover);
     if(hasLighthouse)buildLighthouse(mesh,2460,-1050);
     if(hasFerris)buildFerrisWheel(mesh,2220,105);
     if(hasTunnel)buildMountainTunnel(mesh,0,-1566);
     for(let rs of hasRepair)buildFoodStand(mesh,rs);
     if(hasHospital)buildHospitalPad(mesh,hospitalPad);
     for(let sb of hasSpray)buildSprayBay(mesh,sb);

     if(kind==='Forest'){
      for(let k=0;k<Math.max(9,Math.round(w*d/2500));k++){
       let tx=l+26+rnd()*(w-52),tz=t+26+rnd()*(d-52);
       if(Math.hypot(tx-1460,tz+1620)<215||diag&&Math.abs((tx-l)/w-(tz-t)/d)<.18)continue;
       if(k%3===0)oak(mesh,tx,tz,1.0+rnd()*.7);
       else pine(mesh,tx,tz,1.1+rnd()*.8);
      }
     }else if(kind==='Mountains'){
      for(let k=0;k<14;k++){
       let tx=l+30+rnd()*(w-60),tz=t+30+rnd()*(d-60);
       if(Terrain.height(tx,tz)<44)pine(mesh,tx,tz,.95+rnd()*.65);
      }
      if(l<=0&&r>=0&&t<=-2300&&b>=-2760){
       let sy=Terrain.height(0,-2300);
       mesh.box(0,sy+.4,-2300,26,.8,26,C('7a6855'),.2);
       mesh.box(0,sy+1.4,-2312,26,1.2,.4,C('ffc107'),1.2);
      }
     }else if(kind==='Countryside'){
      if(!diag&&!reserved)buildFarm(mesh,x,z);
      for(let k=0;k<10;k++)oak(mesh,l+30+rnd()*(w-60),t+30+rnd()*(d-60),1.0+rnd()*.5);
     }else if(kind==='Industrial'&&!diag&&!reserved){
      buildCrane(mesh,x+w*.22,z-d*.22);
      for(let k=0;k<4;k++){
       let cx2=l+40+k*14,cz2=b-38;
       mesh.box(cx2,1.5,cz2,10,3.0,3.4,C(['b84434','2d6c88','d49428','3c7a52'][k]),.25);
       if(k%2===0)mesh.box(cx2,4.5,cz2,10,3.0,3.4,C(['2d6c88','b84434'][k/2]),.25);
      }
     }

     for(let p of props){
      let by=Terrain.height(p.x,p.z);
      mesh.box(p.x,by+p.h/2,p.z,p.w,p.h,p.d,C(p.color),3.0);
      mesh.box(p.x,by+1.8,p.z,p.w+.25,3.6,p.d+.25,C('223240'),.62);
      if(p.h>21&&p.style%2===0){
       for(let side of [-1,1]){
        for(let j=-1;j<=1;j++)detail.box(p.x+j*p.w*.42,by+p.h*.52,p.z+side*(p.d*.5+.39),.42,p.h*.95,.83,C('c4d0d6'),.53);
        detail.box(p.x,by+3.7,p.z+side*(p.d*.5+1.25),p.w*.8,.17,2.7,C('2f5365'),.84);
       }
      }else if(p.style===1){
       for(let j=-2;j<=2;j++)detail.box(p.x+j*p.w*.16,by+3.24,p.z+p.d*.5+.9,p.w*.16,.29,1.9,C(j%2?'e78c38':'fff0cc'),.2);
      }
      mesh.box(p.x,by+p.h,p.z,p.w+.5,.4,p.d+.5,C('dce0d9'),.35);
      mesh.box(p.x,by+p.h+1.2,p.z,p.w*.55,2.2,p.d*.55,C('6c7c85'),.4);
      if(kind==='Entertainment'){
       let nCol=C(p.x>0?'00d9ff':p.z>1050?'ff2ea6':'ffc107');
       mesh.box(p.x,by+4.0,p.z,p.w+.4,.38,p.d+.4,nCol,1.65);
       mesh.box(p.x,by+p.h-.6,p.z,p.w+.4,.42,p.d+.4,C('00d9ff'),1.65);
       detail.box(p.x,by+p.h*.5,p.z+p.d/2+.22,1.2,p.h*.75,.28,nCol,1.72);
      }else if(kind==='Downtown'&&p.h>42){
       mesh.box(p.x,by+p.h+3.2,p.z,p.w*.62,5.5,p.d*.62,C(p.color),3.0);
       mesh.tube([p.x,by+p.h+5.5,p.z],[p.x,by+p.h+14,p.z],.18,.04,C('ced6dc'),5);
       mesh.box(p.x,by+p.h+14.2,p.z,.55,.55,.55,C('ff3344'),1.85);
      }else if(kind==='Residential'){
       let a=[p.x-p.w/2-.5,by+p.h,p.z-p.d/2-.5],b2=[p.x+p.w/2+.5,by+p.h,p.z-p.d/2-.5];
       let c2=[p.x+p.w/2+.5,by+p.h,p.z+p.d/2+.5],e=[p.x-p.w/2-.5,by+p.h,p.z+p.d/2+.5];
       let f=[p.x,by+p.h+2.8,p.z-p.d/2-.5],g=[p.x,by+p.h+2.8,p.z+p.d/2+.5];
       mesh.quad(a,e,g,f,C('8c5e4b'));mesh.quad(f,g,c2,b2,C('a57254'));
      }
      // Four facade families, inexpensive planar panels and trim. Near LOD only.
      const accent=C(['cdd9dc','d9c6a2','b59a82','839dae','a3b8aa'][p.style]);
      const glazing=C(['23495f','35566a','295565','456575','334c5b'][p.style]);
      for(let axis=0;axis<2;axis++)for(let side of [-1,1]){
       let span=axis===0?p.w:p.d,face=(u,Y,off)=>axis===0?[p.x+u,Y,p.z+side*(p.d/2+off)]:[p.x+side*(p.w/2+off),Y,p.z+u];
       let panel=(u,Y,ww,hh,off,col,g=.25)=>{let a=face(u-ww/2,Y-hh/2,off),b=face(u+ww/2,Y-hh/2,off),c=face(u+ww/2,Y+hh/2,off),d=face(u-ww/2,Y+hh/2,off);detail.quad(a,b,c,d,col,g);};
       let bays=Math.max(2,Math.round(span/4.2)),bay=span/bays,nf=Math.max(1,Math.floor((p.h-4)/3.6)),fh=(p.h-4)/nf;
       for(let f=0;f<nf;f++)for(let k=0;k<bays;k++){
        let u=-span/2+(k+.5)*bay,Y=by+4+(f+.5)*fh;
        panel(u,Y,bay*(p.style===0?.91:.72),fh*.70,.028,glazing,.82);
        if(p.style!==0)panel(u,Y-fh*.37,bay*.83,.14,.044,accent,.30);
       }
       for(let k=0;k<bays;k++){let u=-span/2+(k+.5)*bay;panel(u,by+1.85,bay*.87,2.9,.16,glazing,.82);panel(u,by+3.42,bay*.94,.36,.18,accent,.3);}
       if(p.style===0||p.style===3)for(let k=0;k<=bays;k++)panel(-span/2+k*bay,by+p.h*.51,.13,p.h-4,.07,accent,.3);
      }
      if(p.style===1||p.style===4)mesh.box(p.x,by+p.h+.6,p.z,p.w*.68,1.2,p.d*.65,accent,.25);
      let sx=Math.min(22,p.h*.42),sz=-Math.min(16,p.h*.28);
      shade.quad([p.x-p.w/2,by+.05,p.z-p.d/2],[p.x+p.w/2,by+.05,p.z-p.d/2],[p.x+p.w/2+sx,by+.05,p.z-p.d/2+sz],[p.x-p.w/2+sx,by+.05,p.z-p.d/2+sz],C('18232d'),-.14);
     }

     if(!natural){
      for(let s of [-1,1]){
       let sx=s<0?l+ROAD_W/2+2:r-ROAD_W/2-2,sy=Terrain.height(sx,z);
       detail.box(sx,sy+.28,z,1.45,.18,3.6,C('8b9695'));
       detail.box(sx,sy+.82,z,1.38,.11,.46,C('98714e'));
       detail.box(sx,sy+.98,z+.20,1.38,.28,.08,C('98714e'));
       let binZ=t+23,binY=Terrain.height(sx,binZ);
       detail.box(sx,binY+.60,binZ,.42,.88,.43,C('44616b'),.28);
       detail.box(sx,binY+1.08,binZ,.48,.09,.48,C('263a41'));
       if(kind==='Downtown'||kind==='Coast'||kind==='Entertainment'){
        let pz2=z+10,py2=Terrain.height(sx,pz2);
        detail.box(sx,py2+.32,pz2,.95,.30,1.65,C('aba79a'));
        for(let q=-1;q<=1;q++)detail.tube([sx,py2+.44,pz2+q*.42],[sx,py2+.82,pz2+q*.42],.28,.19,C(q%2?'477d4a':'67924d'),6);
       }
       if(kind==='Highway'){
        for(let gj=t+20;gj<b-16;gj+=16){
         let gy=Terrain.height(sx,gj);
         mesh.box(sx,gy+.51,gj,.10,.66,.12,C('8a999d'));
         mesh.box(sx,gy+.80,gj,.14,.14,15.4,C('a8b8bc'),.5);
        }
       }
       for(let n=0;n<3;n++){
        let px=x+s*(w/2-ROAD_W/2-4),pz=t+24+n*(d-48)/2;
        if(kind==='Coast'||kind==='Downtown'||kind==='Entertainment')palm(mesh,px,pz,6.5);
        else oak(mesh,px,pz,.9);
        let ly=Terrain.height(px,pz);
        detail.tube([px+s*1.2,ly,pz+9],[px+s*1.2,ly+6.2,pz+9],.09,.06,C('4f5e68'),5);
        detail.box(px+s*1.2,ly+6.2,pz+9,.85,.18,.42,C('ffebc2'),1.55);
       }
      }
     }
     return {mesh,detail,shade};
    };

    const buildFar=()=>{
     let m=new G.Mesh();
     let isDirt=(kind==='Forest'||kind==='Countryside');
     road(m,{x:l,z:t},{x:r,z:t},ROAD_W,isDirt,false);
     road(m,{x:l,z:t},{x:l,z:b},ROAD_W,isDirt,false);
     if(i===axes.length-2)road(m,{x:r,z:t},{x:r,z:b},ROAD_W,false,false);
     if(j===axes.length-2)road(m,{x:l,z:b},{x:r,z:b},ROAD_W,false,false);
     if(diag){let a={x:l,z:t};for(let f of [.25,.5,.75,1]){let bend=Math.sin(f*Math.PI)*34,p={x:l+(r-l)*f+bend,z:t+(b-t)*f-bend};road(m,a,p,ROAD_W-2,isDirt,false);a=p;}}
     if(natural||kind==='Coast'){
      addTerrainMesh(m,4);
     }else if(oldChunk){
      m.a=m.a.concat(oldChunk.mesh.a);
     }else{
      m.box(x,.04,z,w-(ROAD_W+1),.24,d-(ROAD_W+1),C('bdb5a4'));
      for(let p of props){
       let by=Terrain.height(p.x,p.z);
       m.box(p.x,by+p.h/2,p.z,p.w,p.h,p.d,C(p.color),3.0);
      }
     }
     if(outer)perimeter(m,false);
     if(hasStadium)buildCricketStadium(m,1150,1150);
     if(hasLighthouse)buildLighthouse(m,2460,-1050);
     if(hasFerris)buildFerrisWheel(m,2220,105);
     if(hasParking)buildParkingDeck(m,hasParking);
     if(hasAirport)buildAirport(m,0,2070);if(hasMilitary)buildMilitaryBase(m,-1840,-1840);if(hasFlyover)buildFlyover(m,hasFlyover);if(hasTunnel)buildMountainTunnel(m,0,-1580);
     return m;
    };

    chunks.push({x,z,radius:Math.hypot(w,d)/2+16,kind,core,build,buildFar});
   }
  }
  return {mesh:base,shade:old.shade,boxes,chunks,repairStations,foodStands,hospitalPad,sprayBays,speedTraps,properties,skyRings};
 }

 function visible(c,eye,at,q,aspect,fov){
  let dx=c.x-eye[0],dz=c.z-eye[2],d=Math.hypot(dx,dz),r=c.radius;
  if(d>q.far+r)return false;
  if(d<=r)return true;
  let fx=at[0]-eye[0],fz=at[2]-eye[2];
  return (dx*fx+dz*fz)/(d*Math.hypot(fx,fz)||1)>=Math.cos(Math.min(Math.PI,Math.atan(Math.tan(fov/2)*aspect)+.16+Math.asin(Math.min(1,r/d))));
 }

 return {unlockRoad,depots,axes,BOUND,nodes,edges,district,landmarks,repairStations,foodStands,hospitalPad,sprayBays,speedTraps,properties,skyRings,names,create,visible,signals,signalPhase,signalGreen,approachingSignal,barricades,BASE_WALLS,coverProps};
})();
if(typeof module!=='undefined')module.exports=City;



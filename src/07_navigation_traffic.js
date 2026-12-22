// URBAN HAVOC v0.06 — Elevation-aware 6x6 km Road Graph Navigation & Custom Waypoints
const Navigation=(()=>{
 const {axes,nodes,edges}=City,adj=nodes.map(()=>[]);
 for(let e of edges){adj[e.a].push([e.b,e.len]);adj[e.b].push([e.a,e.len]);}
 let boxes=[],safeEdges=edges;
 function configure(b){boxes=b;while(adj.length<nodes.length)adj.push([]);safeEdges=edges.filter(e=>swept(nodes[e.a],nodes[e.b]));for(let a of adj)a.length=0;for(let e of safeEdges){adj[e.a].push([e.b,e.len]);adj[e.b].push([e.a,e.len]);}}
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function project(p,a,b){
  let dx=b.x-a.x,dz=b.z-a.z,t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
  return {x:a.x+dx*t,z:a.z+dz*t,t};
 }
 function clear(a,b,margin=2.2){
  let len=dist(a,b),steps=Math.max(1,Math.ceil(len/22)),candidates=new Set();
  for(let i=0;i<=steps;i++){
   let t=i/steps;
   for(let q of Physics.nearby(boxes,a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,10+margin))candidates.add(q);
  }
  for(let q of candidates){
   
   let lo=0,hi=1;
   for(let [p,v,mn,mx] of [[a.x,b.x-a.x,q[0]-margin,q[2]+margin],[a.z,b.z-a.z,q[1]-margin,q[3]+margin]]){
    if(Math.abs(v)<1e-8){if(p<mn||p>mx){lo=2;break;}}
    else{let t=(mn-p)/v,u=(mx-p)/v;lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));}
   }
   if(lo<=hi){
    if(q.length>=6){let hit=false;for(let t of [Math.max(0,lo),(Math.max(0,lo)+Math.min(1,hi))/2,Math.min(1,hi)]){let x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;let gy=Terrain.height(x,z);let ay=(a.y??Terrain.height(a.x,a.z))-Terrain.height(a.x,a.z),by=(b.y??Terrain.height(b.x,b.z))-Terrain.height(b.x,b.z);let y=gy+ay+(by-ay)*t;if(y<q[5]-.2&&y+1.7>q[4])hit=true;}if(!hit)continue;}
    return false;
   }
  }
  return true;
 }
 function swept(a,b){
  let l=dist(a,b);
  if(l<.001)return !Physics.collides(a.x,a.z,a.yaw||0,boxes);
  let dx=(b.x-a.x)/l,dz=(b.z-a.z)/l;
  let start={x:a.x-dx*1.2,z:a.z-dz*1.2,y:a.y},end={x:b.x+dx*1.2,z:b.z+dz*1.2,y:b.y};
  return Math.max(Math.abs(start.x),Math.abs(start.z),Math.abs(end.x),Math.abs(end.z))<=City.BOUND-2&&clear(start,end,1.04);
 }
 function candidates(p){
  let best=[];
  for(let e of safeEdges){
   let a=nodes[e.a],b=nodes[e.b],limit=best[23]?.d??Infinity;
   if(p.x<Math.min(a.x,b.x)-limit||p.x>Math.max(a.x,b.x)+limit||p.z<Math.min(a.z,b.z)-limit||p.z>Math.max(a.z,b.z)+limit)continue;
   let q=project(p,a,b);q.d=dist(p,q);q.e=e;if(q.d>=limit)continue;
   let i=best.length;while(i&&best[i-1].d>q.d)i--;
   best.splice(i,0,q);if(best.length>24)best.pop();
  }
  return best;
 }
 function nearest(p){let best=null;for(let e of safeEdges){let q=project(p,nodes[e.a],nodes[e.b]),d=dist(p,q);if(!best||d<best.d)best={...q,e,d};}return best;}
 function connect(p){
  let cs=candidates(p);
  for(let c of cs.slice(0,24))if(swept(p,c))return {q:c,via:[]};
  // v0.10 Master: local free-space visibility graph fallback around obstacle corners (from Branch A)
  let obs=Physics.nearby(boxes,p.x,p.z,130),vs=[p],cy=p.y||0;
  for(let b of new Set(obs)){
   if(b.length>=6&&(cy>=b[5]-0.25||cy+1.4<=b[4]))continue;
   for(let x of [b[0]-3.2,b[2]+3.2])for(let z of [b[1]-3.2,b[3]+3.2]){
    if(Math.abs(x)<City.BOUND-4&&Math.abs(z)<City.BOUND-4&&dist(p,{x,z})<130&&!Physics.collides(x,z,0,boxes,null,cy))vs.push({x,z});
   }
  }
  vs=vs.slice(0,72);let n=vs.length,cost=Array(n).fill(Infinity),prev=Array(n).fill(-1),done=new Set();cost[0]=0;
  for(let k=0;k<n;k++){
   let u=-1;for(let i=0;i<n;i++)if(!done.has(i)&&(u<0||cost[i]<cost[u]))u=i;
   if(u<0||!Number.isFinite(cost[u]))break;done.add(u);
   for(let c of cs.slice(0,18))if(dist(vs[u],c)<110&&swept(vs[u],c)){let via=[];for(let v=u;v>0;v=prev[v])via.unshift(vs[v]);return {q:c,via};}
   for(let v=1;v<n;v++)if(!done.has(v)){let d=dist(vs[u],vs[v]);if(cost[u]+d<cost[v]&&swept(vs[u],vs[v])){cost[v]=cost[u]+d;prev[v]=u;}}
  }
  return null;
 }
 function nodePath(starts,goal,ends){
  let cost=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),open=new Set();
  for(let [i,d] of starts){cost[i]=d;open.add(i);}
  let best=-1,total=Infinity;
  while(open.size){
   let u=-1,score=Infinity;
   for(let i of open){let f=cost[i]+dist(nodes[i],goal);if(f<score){score=f;u=i;}}
   if(score>=total)break;
   open.delete(u);
   if(ends.has(u)&&cost[u]+ends.get(u)<total){best=u;total=cost[u]+ends.get(u);}
   for(let [v,d] of adj[u])if(cost[u]+d<cost[v]){cost[v]=cost[u]+d;prev[v]=u;open.add(v);}
  }
  let path=[];for(let u=best;u>=0;u=prev[u])path.unshift(nodes[u]);
  return {path,total};
 }
 function route(start,goal,connector){
  let a=connector||connect(start),b=connect(goal);
  if(!a||!b)return {points:[],remaining:Infinity,next:null,blocked:true};
  let A=a.q,B=b.q;
  let direct=A.e===B.e&&dist(start,goal)<480&&swept(start,goal);
  let mid=nodePath([A.e.a,A.e.b].map(i=>[i,dist(A,nodes[i])]),B,new Map([B.e.a,B.e.b].map(i=>[i,dist(B,nodes[i])])));
  if(!direct&&!Number.isFinite(mid.total))return {points:[],remaining:Infinity,next:null,blocked:true};
  let pts=direct?[goal]:[...a.via,A,...(A.e===B.e&&dist(A,B)<=mid.total?[]:mid.path),B,...b.via.slice().reverse(),goal];
  pts=pts.map(p=>({x:p.x,z:p.z})).filter((p,i,arr)=>i===0||dist(p,arr[i-1])>.2);
  let prev=start;for(let p of pts){if(!swept(prev,p))return {points:[],remaining:Infinity,next:null,blocked:true};prev=p;}
  let out={points:pts,remaining:0,next:goal,blocked:false,anchor:{x:start.x,z:start.z}};
  return progress(out,start);
 }
 function progress(r,s){
  if(!r||r.blocked)return r;
  while(r.points.length>1){
   let a=r.anchor||s,b=r.points[0],c=r.points[1],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
   let t=((s.x-a.x)*dx+(s.z-a.z)*dz)/(len*len||1),past=t>=1&&dist(s,project(s,b,c))<12;
   if((dist(s,b)<10||past)&&swept(s,c)){r.anchor=r.points.shift();}else break;
  }
  let rem=0,from=s;for(let p of r.points){rem+=dist(from,p);from=p;}
  let b=r.points[0]||s,next=b,look=18+Math.min(34,Math.abs(s.actual||0)*.7);
  if(r.points.length>1&&dist(s,b)<look){
   let c=r.points[1],d=dist(b,c),f=Math.min(1,(look-dist(s,b))/(d||1));
   let q={x:b.x+(c.x-b.x)*f,z:b.z+(c.z-b.z)*f};if(swept(s,q))next=q;
  }
  r.remaining=rem;r.next=next;return r;
 }
 function deviated(r,s){
  if(!r||r.blocked||!r.points.length)return true;
  progress(r,s);
  let a=r.anchor||s,b=r.points[0];
  return dist(s,project(s,a,b))>24||!swept(s,b);
 }
 function onRoad(p){
  if(Math.abs(p.x)>City.BOUND||Math.abs(p.z)>City.BOUND)return false;
  if(axes.some(a=>Math.abs(a-p.x)<ROAD_W/2-.5||Math.abs(a-p.z)<ROAD_W/2-.5))return true;
  return edges.some(e=>e.diagonal&&dist(p,project(p,nodes[e.a],nodes[e.b]))<7.5);
 }

 const zones=[{id:0,x:5.6,z:-12,yaw:0,district:'Downtown',name:'Grand Plaza Arcade'}];
 for(let e of edges){
  if(e.entry!==undefined||e.diagonal||e.len<60)continue;
  let a=nodes[e.a],b=nodes[e.b],dx=(b.x-a.x)/e.len,dz=(b.z-a.z)/e.len;
  let ts=e.len>260?[.25,.5,.75]:[.42];
  for(let t of ts){
   let x=a.x+(b.x-a.x)*t-dz*6.2,z=a.z+(b.z-a.z)*t+dx*6.2,kind=City.district(x,z);
   let lm=City.landmarks.slice().sort((u,v)=>Math.hypot(x-u[1],z-u[2])-Math.hypot(x-v[1],z-v[2]))[0];
   zones.push({id:zones.length,x,z,yaw:Math.atan2(-dx,-dz),district:kind,name:Math.hypot(x-lm[1],z-lm[2])<380?lm[0]:kind+' Avenue'});
  }
 }
 function guidance(r,s){
  if(!r||r.blocked||!r.next)return null;
  let a=Math.atan2(r.next.x-s.x,-(r.next.z-s.z))+s.yaw,angle=Math.atan2(Math.sin(a),Math.cos(a)),from=s,distance=0,turn=null;
  for(let i=0;i<(r.points||[]).length-1;i++){
   let b=r.points[i],c=r.points[i+1],l=dist(from,b);distance+=l;
   if(l>.5&&dist(b,c)>.5){
    let h1=Math.atan2(b.x-from.x,-(b.z-from.z)),h2=Math.atan2(c.x-b.x,-(c.z-b.z)),d=Math.atan2(Math.sin(h2-h1),Math.cos(h2-h1));
    if(Math.abs(d)>.58){turn={direction:d>0?'RIGHT':'LEFT',distance};break;}
   }
   from=b;
  }
  return {angle,turn};
 }
 return {axes,nodes,edges,zones,adj,dist,nearest,route,progress,deviated,configure,clear,swept,connect,nodePath,project,onRoad,guidance};
})();
if(typeof module!=='undefined')module.exports=Navigation;


// Bounded pool of lane-following cars; routes reuse the existing road grid.
const Traffic=(()=>{
 const COUNT=30, LANE=5.25, TURN=11, GAP=2.18, H=1.34;
 const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z), lerp=(a,b,t)=>a+(b-a)*t;
 function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
 // Lane-offset polyline with bounded quadratic turn transitions.
 function pathFor(corners){let pts=[],len=0;function add(x,z){let p={x,z,l:len};if(pts.length){let delta=d(p,pts.at(-1));if(delta<.001)return;len+=delta;p.l=len;}pts.push(p);}
 for(let i=0;i<corners.length;i++){let a=corners[(i+corners.length-1)%corners.length],b=corners[i],c=corners[(i+1)%corners.length],il=d(a,b),ol=d(b,c),ix=(b.x-a.x)/il,iz=(b.z-a.z)/il,ox=(c.x-b.x)/ol,oz=(c.z-b.z)/ol,dot=ix*ox+iz*oz,take=Math.min(TURN,il*.22,ol*.22),p={x:b.x-ix*take-iz*LANE,z:b.z-iz*take+ix*LANE},q={x:b.x+ox*take-oz*LANE,z:b.z+oz*take+ox*LANE};let bis=LANE/Math.max(.2,1+dot),control={x:b.x-(iz+oz)*bis,z:b.z+(ix+ox)*bis};for(let j=0;j<=8;j++){let t=j/8,u=1-t;add(u*u*p.x+2*u*t*control.x+t*t*q.x,u*u*p.z+2*u*t*control.z+t*t*q.z);}}
 add(pts[0].x,pts[0].z);return {pts,len};}
 function sample(path,t){t=((t%path.len)+path.len)%path.len;let lo=0,hi=path.pts.length-1;while(hi-lo>1){let m=(lo+hi)>>1;if(path.pts[m].l<=t)lo=m;else hi=m;}let a=path.pts[lo],b=path.pts[hi],f=(t-a.l)/(b.l-a.l||1);return {x:lerp(a.x,b.x,f),z:lerp(a.z,b.z,f),yaw:Math.atan2(-(b.x-a.x),-(b.z-a.z))};}
 // Model-specific capsule footprint, slightly conservative relative to visuals.
 const lengths=[4.55,4.05,4.65,4.4,4.7,4.8,4.55], widths=[1.78,1.74,1.86,1.84,1.90,1.94,1.78];
 const shapes=lengths.map((l,i)=>{let r=widths[i]/2+.10;return {h:l/2-r+.09,r};}),playerShape={h:H,r:GAP/2};function shape(c){return c.shape||(c.onFoot?{h:0,r:.34}:shapes[c.type]||playerShape);}
 function height(c){return c.onFoot?1.78:c.height||[1.48,1.46,1.55,1.39,1.9,2.35,1.47][c.type]||1.52;}
 function bottom(c){return (c.y||0)+(c.onFoot?c.groundY||0:0);}
 function separatedY(a,b){return Math.max(bottom(a)-bottom(b)-height(b),bottom(b)-bottom(a)-height(a));}
 function gap(a,b){let vertical=separatedY(a,b);if(vertical>0)return vertical;let A=shape(a),B=shape(b);if(d(a,b)>8)return d(a,b)-A.h-A.r-B.h-B.r;let best=Infinity,ax=Math.sin(a.yaw)*A.h,az=Math.cos(a.yaw)*A.h,bx=Math.sin(b.yaw)*B.h,bz=Math.cos(b.yaw)*B.h,dx=a.x-b.x,dz=a.z-b.z;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){let x=dx-ax*i+bx*j,z=dz-az*i+bz*j;best=Math.min(best,x*x+z*z);}return Math.sqrt(best)-A.r-B.r;}
 const axes=City.axes;
 const masses=[1450,1120,1950,1280,2350,4200,1550];
 function rectangularPath(random,player={x:0,z:0}){let close=Navigation.nearest(player),n=City.nodes[close.e.a],ix=Math.max(0,Math.min(axes.length-3,n.i-1+Math.floor(random()*2))),iz=Math.max(0,Math.min(axes.length-3,n.j-1+Math.floor(random()*2))),X=Math.min(axes.length-1,ix+1+Math.floor(random()*2)),Z=Math.min(axes.length-1,iz+1+Math.floor(random()*2));let corners=[{x:axes[ix],z:axes[iz]},{x:axes[X],z:axes[iz]},{x:axes[X],z:axes[Z]},{x:axes[ix],z:axes[Z]}];if(X-ix>1&&Z-iz>1&&random()<.65)corners.splice(2,1,{x:axes[X],z:axes[Z-1]},{x:axes[X-1],z:axes[Z-1]},{x:axes[X-1],z:axes[Z]});if(random()<.5)corners.reverse();return pathFor(corners);}
 // Pick a local road cycle by finding an alternate graph route back to the start.
 function randomPath(random,player){let close=Navigation.nearest(player),start=close.e.a,origin=City.nodes[start],used=new Set([start]),ids=[start];for(let j=0;j<3+Math.floor(random()*5);j++){let u=ids.at(-1),choices=Navigation.adj[u].filter(([v])=>!used.has(v)&&d(City.nodes[v],origin)<1000);if(!choices.length)break;let [v]=choices[Math.floor(random()*choices.length)];ids.push(v);used.add(v);}if(ids.length<3)return rectangularPath(random,player);let end=ids.at(-1),prev=new Map([[end,-1]]),queue=[end];for(let k=0;k<queue.length&&!prev.has(start);k++)for(let [v] of Navigation.adj[queue[k]])if(!prev.has(v)&&(v===start||!used.has(v))&&d(City.nodes[v],origin)<1300){prev.set(v,queue[k]);queue.push(v);}if(!prev.has(start))return rectangularPath(random,player);let back=[];for(let u=prev.get(start);u!==end&&u!==-1;u=prev.get(u))back.unshift(u);let corners=[...ids,...back].map(i=>City.nodes[i]);if(corners.length<4)return rectangularPath(random,player);let path=pathFor(corners);return path.len>60?path:rectangularPath(random,player);}
 function spawn(net,c,player,initial=false){let path;for(let j=0;j<120;j++){if(j%10===0){path=randomPath(net.random,player);path.safe=path.pts.every((q,i)=>i===0||Navigation.swept(path.pts[i-1],q));}if(!path.safe)continue;let t=net.random()*path.len,p=sample(path,t),di=d(p,player);let forward=(-(p.x-player.x)*Math.sin(player.yaw)-(p.z-player.z)*Math.cos(player.yaw))/Math.max(di,1);if(di<(initial?48:100)||di>420||!initial&&di<230&&forward>.35||(initial&&Math.abs(p.x-player.x)<7&&Math.abs(p.z-player.z)<75)||(typeof window!=='undefined'&&window.__uhInRaceCorridor&&window.__uhInRaceCorridor(p.x,p.z,20))||[...net.cars,...(net.parked||[])].some(o=>o!==c&&d(o,p)<13)||staticHit(c,p.x,p.z,p.yaw,net.boxes))continue;Object.assign(c,p,{y:typeof Terrain!=='undefined'?Terrain.surface(p.x,p.z,0):0,path,t,v:8+net.random()*3,cruise:(c.type===5?9:11)+net.random()*5,blocked:0,enc:null,vx:0,vz:0,omega:0,recover:0,lane:0,laneTarget:0,recoveryClock:0,recoveryGoal:null,recoveryAttempted:false,escapeStall:false,lastEscape:null});return true;}return false;}
 function create(seed=48231,player={x:3.7,z:54,yaw:0},boxes=[],count=22,parked=[]){let net={cars:[],parked,random:rng(seed),locks:new Map(),time:0,boxes,nextId:0,spawnTick:0,cooldown:0,impacts:0};for(let i=0;i<count;i++){let c={id:net.nextId++,type:i%7,color:i%6,mass:masses[i%7],lastReward:-100};if(spawn(net,c,player,true))net.cars.push(c);}return net;}
 function nearestAxis(x){let lo=0,hi=axes.length-1;while(hi-lo>1){let m=(lo+hi)>>1;if(axes[m]<x)lo=m;else hi=m;}return Math.abs(axes[lo]-x)<Math.abs(axes[hi]-x)?axes[lo]:axes[hi];}function intersection(p){let x=nearestAxis(p.x),z=nearestAxis(p.z);return Math.abs(p.x-x)<10&&Math.abs(p.z-z)<10?x+','+z:null;}
 function colliding(player,cars){return cars.find(c=>d(c,player)<5.5&&gap(player,c)<0);}
 function vel(c){return c.recover>0?[c.vx,c.vz]:[-Math.sin(c.yaw)*(c.v||0)+(c.slideX||0),-Math.cos(c.yaw)*(c.v||0)+(c.slideZ||0)];}
 function staticHit(c,x,z,yaw,boxes){const cy=c.y||0;if(Physics.collides(x,z,yaw,boxes,c.shape,cy))return true;let q=shape(c);if(q.h+q.r<=2.40&&q.r<=1.06)return false;let candidates=Physics.nearby(boxes,x,z,q.h+q.r),sin=Math.sin(yaw),cos=Math.cos(yaw);for(let i of [-q.h,0,q.h]){let a=x-sin*i,b=z-cos*i;if(Math.abs(a)>Physics.BOUND-q.r||Math.abs(b)>Physics.BOUND-q.r)return true;for(let box of candidates){if(box.length>=6&&(cy>=box[5]-0.25||cy+1.4<=box[4]))continue;let dx=a-Physics.clamp(a,box[0],box[2]),dz=b-Physics.clamp(b,box[1],box[3]);if(dx*dx+dz*dz<q.r*q.r)return true;}}return false;}
 function safeMove(c,x,z,yaw,boxes,actors=[]){let p={...c,x,z,yaw};if(!staticHit(c,x,z,yaw,boxes)&&!actors.some(o=>o!==c&&d(p,o)<8&&gap(p,o)<Math.min(-.000001,gap(c,o)+.000001))){c.x=x;c.z=z;c.yaw=yaw;return true;}return false;}
 function normal(a,b){let A=shape(a),B=shape(b),best=Infinity,dx=0,dz=0,ia=0,ib=0;for(let i of [-A.h,0,A.h])for(let j of [-B.h,0,B.h]){let x=b.x-Math.sin(b.yaw)*j-a.x+Math.sin(a.yaw)*i,z=b.z-Math.cos(b.yaw)*j-a.z+Math.cos(a.yaw)*i,l=Math.hypot(x,z);if(l<best){best=l;dx=x;dz=z;ia=i;ib=j;}}let distance=best;if(best<.0001){dx=b.x-a.x;dz=b.z-a.z;best=Math.hypot(dx,dz);if(best<.0001){dx=Math.cos(a.yaw);dz=-Math.sin(a.yaw);best=1;}}return {x:dx/best,z:dz/best,over:Math.max(0,A.r+B.r-distance),ia,ib};}
 function impulse(a,b,boxes,player=null,actors=[]){if(separatedY(a,b)>0)return 0;let n=normal(a,b),av=vel(a),bv=vel(b),closing=(av[0]-bv[0])*n.x+(av[1]-bv[1])*n.z,ma=a.mass||1500,mb=b.mass||1500;if(n.over<=0)return 0;let force=Math.max(0,closing)*1.18/(1/ma+1/mb);let push=Math.min(3,n.over+.025),others=actors.filter(o=>o!==a&&o!==b);safeMove(a,a.x-n.x*push*mb/(ma+mb),a.z-n.z*push*mb/(ma+mb),a.yaw,boxes,others);safeMove(b,b.x+n.x*push*ma/(ma+mb),b.z+n.z*push*ma/(ma+mb),b.yaw,boxes,others);if(gap(a,b)<0){safeMove(b,b.x+n.x*push,b.z+n.z*push,b.yaw,boxes,others);if(gap(a,b)<0)safeMove(a,a.x-n.x*push,a.z-n.z*push,a.yaw,boxes,others);}
 if(closing<.4)return 0;for(let [c,v,sign,mass] of [[a,av,-1,ma],[b,bv,1,mb]]){let vx=v[0]+sign*force*n.x/mass,vz=v[1]+sign*force*n.z/mass;if(c===player){let f=-Math.sin(c.yaw)*vx-Math.cos(c.yaw)*vz;c.v=Physics.clamp(f,-Physics.REV,Physics.MAX*(c.speedFactor||1)*1.32);c.slideX=vx+Math.sin(c.yaw)*f;c.slideZ=vz+Math.cos(c.yaw)*f;let lever=c===a?n.ia:n.ib,torque=Math.sin(c.yaw)*n.z-Math.cos(c.yaw)*n.x;c.impactSpin=Physics.clamp((c.impactSpin||0)+sign*lever*torque*closing*.035,-.72,.72);c.hit=.24;}else{c.vx=vx;c.vz=vz;c.v=Math.hypot(vx,vz);let arm=c===a?n.ia:n.ib,torque=Math.sin(c.yaw)*n.z-Math.cos(c.yaw)*n.x;c.omega=Physics.clamp((c.omega||0)+sign*torque*closing*(.065+.065*Math.abs(arm)),-3.8,3.8);c.recoveryClock=0;c.recoveryGoal=null;c.recoveryAttempted=false;c.recover=1.1+Math.min(4,closing*.12);c.blocked=0;}c.lastImpact=closing;if(c.enc)c.enc.invalid=true;}return closing;}
 function closest(path,p){let best=Infinity,t=0;for(let i=1;i<path.pts.length;i++){let a=path.pts[i-1],b=path.pts[i],q=Navigation.project(p,a,b),dd=d(p,q);if(dd<best){best=dd;t=a.l+(b.l-a.l)*q.t;}}return {t,d:best};}
 function broad(actors){const grid=new Map(),size=24;for(let a of actors){let key=Math.floor(a.x/size)+','+Math.floor(a.z/size);if(!grid.has(key))grid.set(key,[]);grid.get(key).push(a);}return (p,r)=>{let out=[];for(let i=Math.floor((p.x-r)/size);i<=Math.floor((p.x+r)/size);i++)for(let j=Math.floor((p.z-r)/size);j<=Math.floor((p.z+r)/size);j++){let a=grid.get(i+','+j);if(a)out.push(...a);}return out;};}
 // Recovery probes the entire local manoeuvre against nearby moving bodies,
 // not merely its endpoint. No visible teleport is used.
 function recoveryFree(c,q,around,boxes){let len=d(c,q);if(len>28||!Navigation.swept(c,q))return false;let nearby=around(c,len+8).filter(o=>o!==c),err=Math.atan2(Math.sin(q.yaw-c.yaw),Math.cos(q.yaw-c.yaw)),n=Math.max(2,Math.ceil(len/1.5));for(let j=1;j<=n;j++){let t=j/n,p={...c,x:c.x+(q.x-c.x)*t,z:c.z+(q.z-c.z)*t,yaw:c.yaw+err*t};if(staticHit(c,p.x,p.z,p.yaw,boxes)||nearby.some(o=>gap(p,o)<Math.min(.18,gap(c,o)+.015)))return false;}return true;}
 function recoveryGoal(c,net,around,boxes){let near=closest(c.path,c),offsets=c.escapeStall?[5,10,-5,17,-10,24,-17]:[0,5,-5,10,-10,17,-17,24,-24],goals=offsets.map(o=>{let t=(near.t+o+c.path.len)%c.path.len;return {...sample(c.path,t),t};});let q=goals.find(p=>recoveryFree(c,p,around,boxes));if(q)return q;
 // A safe local manoeuvre backwards or sideways can release a junction jam.
 // Only attempt free road-space points; never move through another car or building.
 let blockers=around(c,12).filter(o=>o!==c);let opts=[];for(let r of [4.5,7.0])for(let i=0;i<8;i++){let a=c.yaw+i*Math.PI/4,p={x:c.x+Math.cos(a)*r,z:c.z+Math.sin(a)*r,yaw:c.yaw,escape:true};if(!Navigation.onRoad(p)||c.lastEscape&&d(p,c.lastEscape)<3)continue;if(recoveryFree(c,p,around,boxes)){let score=blockers.length?Math.min(...blockers.map(o=>gap(p,o))):10;opts.push({p,score:score-r*.10});}}opts.sort((a,b)=>b.score-a.score);if(opts.length)return opts[0].p;
 if(c.blocked>4&&net.random)for(let i=0;i<2;i++){let path=randomPath(net.random,c),p=closest(path,c),q={...sample(path,p.t),t:p.t,path};if(p.d<18&&d(c,q)>2&&recoveryFree(c,q,around,boxes))return q;}return null;}
 function step(net,player,dt){net.time+=dt;let cars=net.cars,boxes=net.boxes||[],actors=[...cars,...(net.parked||[]),player],around=broad(actors);net.locks.clear();for(let c of cars){let k=intersection(c);if(k!==null&&!net.locks.has(k))net.locks.set(k,c.id);}
 let order=[...cars].sort((a,b)=>Number(intersection(b)!==null)-Number(intersection(a)!==null)||((a.id+Math.floor(net.time))%COUNT)-((b.id+Math.floor(net.time))%COUNT));
 // Parked bodies retain their identity after impacts; damp motion and constrain against all actors.
 for(let c of net.parked||[])if(c.recover>0){let dx=(c.vx||0)*dt,dz=(c.vz||0)*dt,ny=c.yaw+(c.omega||0)*dt;if(!safeMove(c,c.x+dx,c.z+dz,ny,boxes,actors)){let q={...c,x:c.x+dx,z:c.z+dz,yaw:ny},other=actors.find(o=>o!==c&&d(q,o)<8&&gap(q,o)<0);if(other&&!other.onFoot){let old={x:c.x,z:c.z,yaw:c.yaw};Object.assign(c,{x:q.x,z:q.z,yaw:ny});impulse(c,other,boxes,player,actors);if(gap(c,other)<-.001)Object.assign(c,old);}c.vx*=.3;c.vz*=.3;c.omega*=.3;}let drag=Math.exp(-dt*2.6);c.vx*=drag;c.vz*=drag;c.omega*=drag;c.v=Math.hypot(c.vx,c.vz);c.recover=Math.max(0,c.recover-dt);if(c.v<.12||!c.recover){c.recover=0;c.v=c.vx=c.vz=c.omega=0;}}
 for(let c of order){if(c.recover>0){let dx=c.vx*dt,dz=c.vz*dt,ny=c.yaw+c.omega*dt;if(!safeMove(c,c.x+dx,c.z+dz,ny,boxes,actors)){let predicted={...c,x:c.x+dx,z:c.z+dz,yaw:ny},other=actors.find(o=>o!==c&&!o.onFoot&&d(predicted,o)<8&&gap(predicted,o)<0);if(other&&!staticHit(c,predicted.x,predicted.z,ny,boxes)){let prev={x:c.x,z:c.z,yaw:c.yaw};Object.assign(c,{x:predicted.x,z:predicted.z,yaw:ny});impulse(c,other,boxes,player,actors);if(gap(c,other)<-.001)Object.assign(c,prev);}if(!safeMove(c,c.x+dx,c.z,c.yaw,boxes,actors))c.vx*=-.2;if(!safeMove(c,c.x,c.z+dz,c.yaw,boxes,actors))c.vz*=-.2;c.omega*=.4;}let drag=Math.exp(-dt*1.35);c.vx*=drag;c.vz*=drag;c.omega*=Math.exp(-dt*1.8);c.v=Math.hypot(c.vx,c.vz);c.recover=Math.max(.001,c.recover-dt);if(c.recover<.01&&c.v<1.8){c.recoveryClock=(c.recoveryClock||0)+dt;let goal=c.recoveryGoal;if(c.recoveryClock>1.15&&(!goal||!recoveryFree(c,goal,around,boxes))||c.recoveryClock<=dt&&c.recoveryGoal===null&&!c.recoveryAttempted){goal=recoveryGoal(c,net,around,boxes);c.recoveryGoal=goal;c.recoveryClock=0;c.recoveryAttempted=true;}else if(c.recoveryClock>1.15)c.recoveryClock=0;if(goal){let dx=goal.x-c.x,dz=goal.z-c.z,dist=Math.hypot(dx,dz),err=Math.atan2(Math.sin(goal.yaw-c.yaw),Math.cos(goal.yaw-c.yaw)),ny=c.yaw+Physics.clamp(err,-dt*2.1,dt*2.1),step=Math.min(dist,4.2*dt),nx=c.x+dx/(dist||1)*step,nz=c.z+dz/(dist||1)*step;let probe={...c,x:nx,z:nz,yaw:ny};if(around(probe,8).every(o=>o===c||gap(probe,o)>Math.min(.10,gap(c,o)+.0001))){if(!safeMove(c,nx,nz,ny,boxes,actors))safeMove(c,nx,nz,c.yaw,boxes,actors);}if(dist<.30&&Math.abs(err)<.20&&safeMove(c,goal.x,goal.z,goal.yaw,boxes,actors)){if(goal.escape){c.lastEscape={x:c.x,z:c.z};c.recoveryGoal=null;c.recoveryClock=1.16;c.escapeStall=false;}else{if(goal.path)c.path=goal.path;c.t=goal.t;c.recover=0;c.v=2;c.lane=c.laneTarget=0;c.blocked=0;c.recoveryGoal=null;c.escapeStall=false;c.lastEscape=null;}}else c.blocked+=dt;}else c.blocked+=dt;}continue;}
 let beforeV=c.v,kind=City.district(c.x,c.z),target=c.cruise*(kind==='Highway'?1.25:kind==='Residential'?.80:kind==='Airport'?.90:1),soon=sample(c.path,c.t+Math.max(3,c.v*1.15)),key=intersection(soon),here=intersection(c);let bend=Math.abs(Math.atan2(Math.sin(soon.yaw-c.yaw),Math.cos(soon.yaw-c.yaw)));if(bend>.35)target=Math.min(target,9);let sig=City.approachingSignal(c,net.time);c.signalWait=!!sig&&!sig.green;if(c.signalWait)target=Math.min(target,Math.sqrt(Math.max(0,sig.along-13.0)*7));if(key!==null&&net.locks.has(key)&&net.locks.get(key)!==c.id&&here!==key)target=0;
 let look=sample(c.path,c.t+Math.max(3,c.v*.85));look.x+=Math.cos(look.yaw)*(c.lane||0);look.z-=Math.sin(look.yaw)*(c.lane||0);for(let other of around(c,25)){if(other===c||d(c,other)>24)continue;let dx=other.x-c.x,dz=other.z-c.z,ahead=-Math.sin(c.yaw)*dx-Math.cos(c.yaw)*dz,lateral=Math.abs(Math.cos(c.yaw)*dx-Math.sin(c.yaw)*dz);if(ahead>0&&lateral<2.5&&ahead<6+c.v*1.1)target=Math.min(target,Math.max(0,(ahead-5)*.95));if(gap(look,other)<.55)target=Math.min(target,Math.max(0,(d(c,other)-5)*.8));}
 for(let o of around(c,32)){
  if(o===c||Math.abs((o.y||0)-(c.y||0))>2.2)continue;
  let x=o.x-c.x,z=o.z-c.z,fx=-Math.sin(c.yaw),fz=-Math.cos(c.yaw),ahead=x*fx+z*fz;
  if(ahead<=1||ahead>32)continue;
  let vx=-Math.sin(o.yaw||0)*(o.v||0)-c.v*fx,vz=-Math.cos(o.yaw||0)*(o.v||0)-c.v*fz;
  let t=-(x*vx+z*vz)/(vx*vx+vz*vz+.001);
  if(t>0&&t<1.75&&Math.hypot(x+t*vx,z+t*vz)<3.9)target=Math.min(target,Math.max(0,(ahead-5)*.48));
 }
 c.v+=Math.max(-8*dt,Math.min(2.5*dt,target-c.v));let nextT=c.t+c.v*dt,p=sample(c.path,nextT),nk=intersection(p);let straight=Math.abs(Math.atan2(Math.sin(soon.yaw-c.yaw),Math.cos(soon.yaw-c.yaw)))<.10&&key===null&&here===null;let shift=c.lane||0;let want=straight?(c.laneTarget||0):0;if(straight&&target<c.cruise*.55&&c.blocked>1.5){let test={...p,x:p.x+Math.cos(p.yaw)*3.4,z:p.z-Math.sin(p.yaw)*3.4};if(!Physics.collides(test.x,test.z,test.yaw,boxes)&&around(test,12).every(o=>o===c||gap(test,o)>2.5))want=3.4;}else if(straight&&target>c.cruise*.9&&c.blocked===0){let test={...p},ahead=sample(c.path,c.t+16);if(around(test,20).every(o=>o===c||gap(test,o)>2&&gap(ahead,o)>2))want=0;}c.laneTarget=want;let shiftNext=shift+Physics.clamp(want-shift,-dt*1.5,dt*1.5);p.x+=Math.cos(p.yaw)*shiftNext;p.z-=Math.sin(p.yaw)*shiftNext;if((nk!==null&&nk!==here&&net.locks.has(nk)&&net.locks.get(nk)!==c.id)||around(p,9).some(o=>o!==c&&d(p,o)<6&&gap(p,o)<.12)||staticHit(c,p.x,p.z,p.yaw,boxes)){c.v=0;c.blocked+=dt;}else{c.t=nextT%c.path.len;Object.assign(c,p);c.lane=shiftNext;if(nk!==null)net.locks.set(nk,c.id);c.blocked=c.v<.2?c.blocked+dt:0;}c.braking=c.v<beforeV-.025||target<c.v-.3;
 }
 // Once a car has genuinely stopped for several seconds, use the same safe
 // recovery manoeuvre planner rather than blindly sliding into an occupied lane.
 for(let c of cars)if(!c.recover&&!c.signalWait&&c.blocked>5&&d(c,player)<145){c.vx=c.vz=c.omega=0;c.recover=.001;c.recoveryClock=1.16;c.recoveryGoal=null;c.recoveryAttempted=false;c.escapeStall=true;}
 // Two bounded contact passes handle chain reactions and separate displaced vehicles.
 for(let pass=0;pass<3;pass++){let near=broad(actors);for(let i=0;i<actors.length;i++){let a=actors[i];if(a.onFoot)continue;for(let b of near(a,8)){if(b.onFoot||actors.indexOf(b)<=i||d(a,b)>8||gap(a,b)>=-.00001)continue;impulse(a,b,boxes,player.onFoot?null:player,actors);}}}
 for(let c of cars){c.y=typeof Terrain!=='undefined'?Terrain.surface(c.x,c.z,c.y||0):0;c.wheelAngle=((c.wheelAngle||0)+c.v*dt/.38)%(Math.PI*2);}net.spawnTick=(net.spawnTick||0)+dt;if(net.spawnTick>.8){net.spawnTick=0;for(let c of cars){let inRace=typeof window!=='undefined'&&window.__uhInRaceCorridor&&window.__uhInRaceCorridor(c.x,c.z,20);if(inRace||d(c,player)>460||c.blocked>10&&d(c,player)>150)spawn(net,c,player);}}
 }
 function playerStep(s,k,boxes,net,dt){let ox=s.x,oz=s.z,oldYaw=s.yaw,od=s.distance,oldHit=s.hit;Physics.step(s,k,boxes,dt);if(s.impactSpin){let angle=s.yaw+s.impactSpin*dt;if(!Physics.collides(s.x,s.z,angle,boxes,s.shape))s.yaw=angle;s.impactSpin*=Math.exp(-dt*5);}if(s.slideX||s.slideZ){safeMove(s,s.x+(s.slideX||0)*dt,s.z+(s.slideZ||0)*dt,s.yaw,boxes);let damp=Math.exp(-dt*(k.drift?1.5:4));s.slideX*=damp;s.slideZ*=damp;}
 let parked=colliding(s,net.parked||[]),c=parked||colliding(s,net.cars||[]),actors=[s,...(net.cars||[]),...(net.parked||[])];
 if(c){let impact=impulse(s,c,boxes,s,actors);if(impact>0){net.impacts=(net.impacts||0)+1;if(oldHit<=0)s.contacts++;}if(parked||gap(s,c)<-.001){s.x=ox;s.z=oz;s.yaw=oldYaw;}if(parked){s.v*=.35;s.slideX=s.slideZ=0;s.hit=.24;if(oldHit<=0&&!impact)s.contacts++;}if(c.enc)c.enc.invalid=true;}
 let travelled=Math.hypot(s.x-ox,s.z-oz);s.distance=od+travelled;s.actual=travelled/dt*(s.v<0?-1:1);return c;}
 function nearMiss(net,s,hit,reward){let now=net.time||0;for(let c of net.cars){let distance=d(c,s),g=distance<10?gap(c,s):99,dx=c.x-s.x,dz=c.z-s.z,long=-Math.sin(s.yaw)*dx-Math.cos(s.yaw)*dz,heading=Math.cos(s.yaw-c.yaw);let e=c.enc;if(separatedY(s,c)>0||(s.y-(s.groundY||0))>.25){c.enc=null;continue;}if(!e&&distance<11&&long>1&&heading>.65&&s.actual>8&&s.actual-c.v>3&&c.v>2&&now-(c.lastReward??-100)>18){e=c.enc={min:99,passed:false,invalid:false,start:now};}if(!e)continue;if(hit===c||g<=0||s.hit>0||c.recover>0)e.invalid=true;if(distance<9&&heading>.65&&s.actual>8&&s.actual-c.v>3&&c.v>2){e.min=Math.min(e.min,g);if(long<-.5)e.passed=true;}if(distance>14){if(!e.invalid&&e.passed&&e.min>.05&&e.min<1.65&&now-e.start<8&&now-(net.lastReward??-100)>1.5){reward(c);c.lastReward=net.lastReward=now;}c.enc=null;}}}
 return {COUNT,pathFor,sample,gap,shape,height,separatedY,create,spawn,step,playerStep,nearMiss,colliding,impulse};
})();



// URBAN HAVOC v0.06 — Circular Minimap & Interactive 6x6 km Full Map (Zoom, Pan & Custom Waypoints)
const MissionUI=(()=>{
 const $=id=>document.getElementById(id);
 let ctx,angle=0,zoom=0.45,mapTick=0,lastNotices='',lastArrowSerial=-1,hover=null;
 let fullZoom=1,fullPanX=0,fullPanZ=0,dragging=false,dragMoved=false,dragX=0,dragY=0;

 let lastArgs=null,onWpCb=null,onWarpCb=null;
 function redrawFull(){if(lastArgs)map($('fullMap').getContext('2d'),...lastArgs,true);}
 function buildQuickPins(filter=''){
  const list=$('pinList');if(!list)return;
  const q=filter.trim().toLowerCase();
  const activeWp=lastArgs&&lastArgs[1]?.customWaypoint;
  const p=lastArgs?lastArgs[0]:{x:0,z:0};
  const special=[
   ...City.depots.map(d=>['◆ Courier '+d.name,d.x,d.z,City.district(d.x,d.z)]),
   ['✈ Airport Runway (Fly Planes)',-185,2058,'Airport'],
   ['☢ Military Base Gate (Break Barricade)',-1840,-1678,'Military'],
   ['🔫 Arms Dealer & Safehouse',16.8,30,'Downtown'],
   ...(typeof window!=='undefined'&&window.__uhHubs?window.__uhHubs():[]).map(h=>['🎯 '+h.n,h.x,h.z,City.district(h.x,h.z)]),
   ['🏥 City Hospital Heal Pad',City.hospitalPad.x,City.hospitalPad.z,'Downtown'],
   ...City.sprayBays.map(sb=>['🔧 '+sb.name,sb.x,sb.z,City.district(sb.x,sb.z)]),
   ...(typeof window!=='undefined'&&window.__uhRaces?window.__uhRaces():[]).map(rc=>['🏁 RACE: '+rc.name,rc.start.x,rc.start.z,City.district(rc.start.x,rc.start.z)]),
   ...City.speedTraps.map(tr=>['⚡ '+tr.name+' ('+tr.target+' km/h)',tr.x,tr.z,City.district(tr.x,tr.z)]),
   ...City.properties.map(pr=>['🏢 '+pr.name+' ($'+pr.price.toLocaleString('en-US')+')',pr.x,pr.z,City.district(pr.x,pr.z)]),
   ...City.skyRings.map(sr=>['🟡 SKY RING: '+sr.name,sr.x,sr.z,City.district(sr.x,sr.z)]),
   ...City.foodStands.map(fs=>['🍔 '+fs.name,fs.x,fs.z,City.district(fs.x,fs.z)])
  ];
  const raw=[...special,...City.landmarks.map(([n,lx,lz])=>[n,lx,lz,City.district(lx,lz)])];
  const items=raw.map(([name,lx,lz,district])=>({name,x:lx,z:lz,dist:Math.hypot(lx-p.x,lz-p.z),district}))
   .filter(it=>!q||it.name.toLowerCase().includes(q)||it.district.toLowerCase().includes(q))
   .sort((a,b)=>a.dist-b.dist);
  if(!q){
   const prio=it=>it.name.startsWith('◆')?-1:it.name.startsWith('✈')?0:it.name.startsWith('☢')?1:it.name.startsWith('🔫')?2:it.name.startsWith('🏁')?3:it.name.startsWith('🏢')?4:it.name.startsWith('🟡')?5:it.name.startsWith('🏥')?6:it.name.startsWith('🔧')?7:it.name.startsWith('⚡')?8:it.name.startsWith('🍔')?9:10;
   items.sort((a,b)=>prio(a)-prio(b)||a.dist-b.dist);
  }
  list.innerHTML='';
  for(let it of items){
   let row=document.createElement('div');row.className='pinRow';
   let btn=document.createElement('button');
   let isActive=activeWp&&Math.hypot(activeWp.x-it.x,activeWp.z-it.z)<20;
   btn.className='pinBtn'+(isActive?' activePin':'');
   let dStr=it.dist>=1000?(it.dist/1000).toFixed(1)+' km':Math.round(it.dist)+' m';
   let icon=(it.name.startsWith('✈')||it.name.startsWith('☢')||it.name.startsWith('🔫')||it.name.startsWith('🎯')||it.name.startsWith('🏁')||it.name.startsWith('🏢')||it.name.startsWith('🟡')||it.name.startsWith('🏥')||it.name.startsWith('🔧')||it.name.startsWith('⚡')||it.name.startsWith('🍔'))?'':'📍 ';
   btn.innerHTML=`<strong>${icon}${it.name}</strong><small>${it.district.toUpperCase()} · ${dStr}</small>`;
   btn.onclick=()=>{
    fullPanX=Physics.clamp(it.x,-3450,3450);fullPanZ=Physics.clamp(it.z,-3450,3450);
    fullZoom=Math.max(fullZoom,2.2);
    if(onWpCb)onWpCb({x:it.x,z:it.z,name:it.name});
    buildQuickPins($('pinSearch')?.value||'');redrawFull();
   };
   let wBtn=document.createElement('button');
   wBtn.className='warpBtn';wBtn.title='Fast Travel Here';wBtn.textContent='⚡';
   wBtn.onclick=()=>{if(onWarpCb)onWarpCb(it);};
   row.appendChild(btn);row.appendChild(wBtn);list.appendChild(row);
  }
 }
 function centerOn(p){fullPanX=Physics.clamp(p.x,-3450,3450);fullPanZ=Physics.clamp(p.z,-3450,3450);fullZoom=Math.max(fullZoom,2.2);redrawFull();}
 function init(onWaypoint,onWarp){
  onWpCb=onWaypoint;onWarpCb=onWarp;
  ctx=$('minimap').getContext('2d');
  const fm=$('fullMap');
  if(!fm)return;
  const search=$('pinSearch');if(search)search.oninput=e=>buildQuickPins(e.target.value);
  fm.addEventListener('wheel',e=>{
   e.preventDefault();
   fullZoom=Physics.clamp(fullZoom*(e.deltaY<0?1.18:0.85),0.85,5.5);
   redrawFull();
  },{passive:false});
  fm.addEventListener('pointerleave',()=>{if(hover){hover=null;redrawFull();}});
   fm.addEventListener('pointerdown',e=>{dragging=true;dragMoved=false;dragX=e.clientX;dragY=e.clientY;});
  window.addEventListener('pointermove',e=>{
   if(!dragging){
    if(e.target===fm){let rc=fm.getBoundingClientRect();hover={px:(e.clientX-rc.left)*(fm.width/rc.width),py:(e.clientY-rc.top)*(fm.height/rc.height)};redrawFull();}
    else if(hover){hover=null;redrawFull();}
    return;
   }
   let dx=e.clientX-dragX,dy=e.clientY-dragY;
   if(Math.hypot(dx,dy)>4)dragMoved=true;
   dragX=e.clientX;dragY=e.clientY;
   let scale=(Math.min(fm.width,fm.height)/7400)*fullZoom;
   let rect=fm.getBoundingClientRect();fullPanX=Physics.clamp(fullPanX-dx*fm.width/(Math.max(1,rect.width)*scale),-3450,3450);
   fullPanZ=Physics.clamp(fullPanZ-dy*fm.height/(Math.max(1,rect.height)*scale),-3450,3450);
   redrawFull();
  });
  window.addEventListener('pointerup',e=>{
   if(!dragging)return;dragging=false;
   if(!dragMoved&&e.target===fm&&onWaypoint){
    let rect=fm.getBoundingClientRect();
    let px=(e.clientX-rect.left)*(fm.width/rect.width),py=(e.clientY-rect.top)*(fm.height/rect.height);
    let scale=(Math.min(fm.width,fm.height)/7400)*fullZoom;
    let wx=fullPanX+(px-fm.width/2)/scale,wz=fullPanZ+(py-fm.height/2)/scale;
    if(Math.abs(wx)<=2950&&Math.abs(wz)<=2950)onWaypoint({x:wx,z:wz,name:City.district(wx,wz)+' Waypoint'});
   }
  });
 }

 function setZoom(delta){fullZoom=Physics.clamp(fullZoom*delta,0.85,5.5);redrawFull();}
 function resetView(){fullZoom=1;fullPanX=0;fullPanZ=0;redrawFull();}

 function drawBiomes(c,W,H,cx,cz,scale,full,k){
   const xy=(x,z)=>[W/2+(x-cx)*scale,H/2+(z-cz)*scale];
   const rect=(x1,z1,x2,z2,col)=>{let [ax,ay]=xy(x1,z1),[bx,by]=xy(x2,z2);c.fillStyle=col;c.fillRect(ax,ay,bx-ax,by-ay);};
   const soft=(x1,z1,x2,z2,col,edge)=>{rect(x1,z1,x2,z2,col);let [ax,ay]=xy(x1,z1),[bx,by]=xy(x2,z2);c.strokeStyle=edge;c.lineWidth=Math.max(1,1.2*k);c.strokeRect(ax,ay,bx-ax,by-ay);};
   rect(-3200,-3200,3200,3200,'#12283a');
   soft(-3600,-3600,2800,3600,'#1d3a2e','#27503f');
   soft(-1450,-3600,1150,-1150,'#2f4638','#3f5c4b');
   soft(780,-3600,2350,-820,'#1b4a30','#2a6a45');
   soft(-3600,-3600,-1320,-1180,'#3a4630','#4d5c3d');
   soft(-3600,-1180,-1180,680,'#323b46','#445261');
   soft(-3600,680,-1180,3600,'#355026','#4b6c36');
   soft(-1050,1560,1050,3600,'#2a4256','#3a5a74');
   soft(-720,650,720,1420,'#33265a','#4a3a80');
   soft(1580,-3600,2480,3600,'#434536','#5a5c49');
   rect(-3600,-3600,-2760,3600,'#334539');rect(2760,-3600,3470,3600,'#28495a');
   rect(-2760,-3600,2760,-2760,'#42485e');rect(-2760,2760,2760,3600,'#533e37');
   rect(3470,-3600,3600,3600,'#0f5d8a');
   let [sx,sy]=xy(1150,1150);c.fillStyle='#2c7340';c.beginPath();c.arc(sx,sy,Math.max(4*k,125*scale),0,Math.PI*2);c.fill();c.strokeStyle='#3f9657';c.lineWidth=Math.max(1,k);c.stroke();
   let [lx,ly]=xy(1460,-1620);c.fillStyle='#1f81ad';c.beginPath();c.arc(lx,ly,Math.max(4*k,195*scale),0,Math.PI*2);c.fill();c.strokeStyle='#49b2dc';c.lineWidth=Math.max(1,k);c.stroke();
  }

  function pin(c,x,y,color,letter,k,pulse){
   let r=7.5*k;
   if(pulse){let t=(performance.now()%1400)/1400;c.strokeStyle=color;c.globalAlpha=.55*(1-t);c.lineWidth=2*k;c.beginPath();c.arc(x,y,r*(0.7+2.4*t),0,Math.PI*2);c.stroke();c.globalAlpha=1;}
   c.save();c.translate(x,y);
   c.fillStyle='rgba(0,0,0,.38)';c.beginPath();c.ellipse(0,0,r*.85,r*.32,0,0,Math.PI*2);c.fill();
   c.beginPath();c.arc(0,-2.15*r,r,Math.PI*.80,Math.PI*.20,false);c.lineTo(0,0);c.closePath();
   c.fillStyle=color;c.fill();c.lineWidth=1.8*k;c.strokeStyle='#ffffff';c.stroke();
   c.fillStyle='#ffffff';c.beginPath();c.arc(0,-2.15*r,r*.52,0,Math.PI*2);c.fill();
   c.fillStyle='#10151f';c.font='900 '+Math.round(r*.9)+'px Segoe UI,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(letter,0,-2.12*r);
   c.restore();
  }

  function pill(c,x,y,text,sub,k,color){
   c.font='800 '+Math.round(10.5*k)+'px Segoe UI,Arial';let w1=c.measureText(text).width;
   c.font='700 '+Math.round(9*k)+'px Segoe UI,Arial';let w2=sub?c.measureText(sub).width:0;
   let w=Math.max(w1,w2)+12*k,h=(sub?29:19)*k;
   c.fillStyle='rgba(12,18,27,.88)';c.strokeStyle=color||'#8ea6ba';c.lineWidth=Math.max(1,1.2*k);
   c.beginPath();c.roundRect?c.roundRect(x,y,w,h,5*k):c.rect(x,y,w,h);c.fill();c.stroke();
   c.fillStyle='#ffffff';c.textAlign='left';c.textBaseline='top';c.font='800 '+Math.round(10.5*k)+'px Segoe UI,Arial';c.fillText(text,x+6*k,y+3.5*k);
   if(sub){c.fillStyle='#9fe4ff';c.font='700 '+Math.round(9*k)+'px Segoe UI,Arial';c.fillText(sub,x+6*k,y+16*k);}
   return w;
  }

  function fmtDist(d){return d>=1000?(d/1000).toFixed(1)+' km':Math.round(d/10)*10+' m';}
  function fmtEta(d){let sec=d/17;return sec<50?'<1 min':Math.round(sec/60)+' min';}

  function landmarkColor(n){n=n.toLowerCase();
   if(/airport|runway|terminal|hangar/.test(n))return '#4da3ff';
   if(/stadium|arena|cricket/.test(n))return '#ff9a3c';
   if(/light|beacon/.test(n))return '#ffe066';
   if(/harbo|port|dock|pier|marina|beach/.test(n))return '#35d6e8';
   if(/mount|peak|tunnel|pass/.test(n))return '#b9c4cf';
   if(/military|base|fort/.test(n))return '#8aa07a';
   return '#f0f4f8';}

  function map(c,s,m,traffic,police,full=false){
   let W=c.canvas.width,H=c.canvas.height,k=full?Math.max(1,W/660):W/240;
   let scale=full?(Math.min(W,H)/7400)*fullZoom:zoom*(W/240);
   let cx=full?fullPanX:s.x,cz=full?fullPanZ:s.z,xy=p=>[W/2+(p.x-cx)*scale,H/2+(p.z-cz)*scale];
   let now=performance.now();
   c.clearRect(0,0,W,H);c.textBaseline='alphabetic';c.textAlign='left';
   drawBiomes(c,W,H,cx,cz,scale,full,k);
   {let zs=(typeof window!=='undefined'&&window.__uhZones)?window.__uhZones():[];for(let zn of zs){let [ax,ay]=xy({x:zn.x1,z:zn.z1}),[bx,by]=xy({x:zn.x2,z:zn.z2});c.fillStyle='rgba(255,40,60,.22)';c.fillRect(ax,ay,bx-ax,by-ay);c.strokeStyle='#ff3d4a';c.lineWidth=Math.max(1,1.6*k);c.setLineDash([6*k,4*k]);c.strokeRect(ax,ay,bx-ax,by-ay);c.setLineDash([]);if(full){c.fillStyle='#ffb3bb';c.font='800 '+Math.round(10*k)+'px Segoe UI,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(zn.n,(ax+bx)/2,(ay+by)/2);c.textAlign='left';c.textBaseline='alphabetic';}}}

   if(full){
    let step=fullZoom>2.6?250:500;c.strokeStyle='rgba(200,220,235,.10)';c.lineWidth=Math.max(1,k*.8);c.beginPath();
    for(let g=-3600;g<=3600;g+=step){let [gx]=xy({x:g,z:0}),[,gy]=xy({x:0,z:g});c.moveTo(gx,0);c.lineTo(gx,H);c.moveTo(0,gy);c.lineTo(W,gy);}
    c.stroke();
    let seen=new Set();c.textAlign='center';c.textBaseline='middle';
    c.font='900 '+Math.round(Math.min(26,13+fullZoom*3.5)*k)+'px Segoe UI,Arial';
    for(let [x1,z1,x2,z2] of [[-3600,-680,-2760,680],[2760,-680,3470,680],[-2000,-3450,1000,-2760],[-1200,2760,1200,3450],[-1450,-3600,1150,-1150],[780,-3600,2350,-820],[-3600,-1180,-1180,680],[-3600,680,-1180,3600],[-1050,1560,1050,3600],[-720,650,720,1420],[1580,-3600,2480,3600],[-500,-500,500,500]]){
     let nm=City.district((x1+x2)/2,(z1+z2)/2);if(!nm||seen.has(nm))continue;seen.add(nm);
     let [lx,ly]=xy({x:(x1+x2)/2,z:(z1+z2)/2});if(lx<0||ly<0||lx>W||ly>H)continue;
     c.fillStyle='rgba(235,245,255,.26)';c.fillText(nm.toUpperCase(),lx,ly);
    }
    c.textAlign='left';c.textBaseline='alphabetic';
   }

   // Roads: dark casing + light fill, so junctions and direction read clearly
   let roadW=Math.max((full?1.5:2.2)*k,scale*17);
   let vis=[];
   for(let e of Navigation.edges){
    let a=Navigation.nodes[e.a],b=Navigation.nodes[e.b];
    if(!full&&(Math.min(a.x,b.x)>cx+W/(2*scale)+20||Math.max(a.x,b.x)<cx-W/(2*scale)-20||Math.min(a.z,b.z)>cz+H/(2*scale)+20||Math.max(a.z,b.z)<cz-H/(2*scale)-20))continue;
    vis.push(a,b);
   }
   c.lineCap='round';c.lineJoin='round';
   c.strokeStyle='#0d1822';c.lineWidth=roadW+2.6*k;c.beginPath();for(let i=0;i<vis.length;i+=2){c.moveTo(...xy(vis[i]));c.lineTo(...xy(vis[i+1]));}c.stroke();
   c.strokeStyle='#8fa6b8';c.lineWidth=roadW;c.beginPath();for(let i=0;i<vis.length;i+=2){c.moveTo(...xy(vis[i]));c.lineTo(...xy(vis[i+1]));}c.stroke();
   if(roadW>5*k){c.strokeStyle='rgba(255,255,255,.35)';c.lineWidth=Math.max(1,.8*k);c.setLineDash([5*k,6*k]);c.beginPath();for(let i=0;i<vis.length;i+=2){c.moveTo(...xy(vis[i]));c.lineTo(...xy(vis[i+1]));}c.stroke();c.setLineDash([]);}

   // Route with moving direction chevrons (suppressed while live Race Corridor overlay is active)
   let raceOvNow=(typeof window!=='undefined'&&window.__uhRaceOverlay)?window.__uhRaceOverlay():null;
   let showRoute=!raceOvNow&&m&&m.route&&!m.route.blocked&&(!m.suspended||m.customWaypoint);
   let routeCol=(m&&m.customWaypoint&&m.suspended)?'#00d9ff':'#39ff65';
   if(showRoute){
    let pts=[{x:s.x,z:s.z},...m.route.points].map(p=>xy(p));
    c.strokeStyle='#0a1f12';c.lineWidth=roadW*.9+4*k;c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke();
    c.strokeStyle=routeCol;c.lineWidth=roadW*.9+1.2*k;c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke();
    let spacing=(full?34:30)*k,off=((now/36)%spacing),carry=-off;
    c.fillStyle='#0b2414';
    for(let i=1;i<pts.length;i++){
     let ax=pts[i-1][0],ay=pts[i-1][1],bx=pts[i][0],by=pts[i][1],len=Math.hypot(bx-ax,by-ay);if(len<1)continue;
     let ang=Math.atan2(by-ay,bx-ax),pos=carry<0?-carry:spacing-carry;
     while(pos<len){
      let px=ax+(bx-ax)*pos/len,py=ay+(by-ay)*pos/len;
      if(px>-20&&py>-20&&px<W+20&&py<H+20){c.save();c.translate(px,py);c.rotate(ang);c.beginPath();c.moveTo(4.2*k,0);c.lineTo(-3.2*k,-3.6*k);c.lineTo(-1.2*k,0);c.lineTo(-3.2*k,3.6*k);c.closePath();c.fill();c.restore();}
      pos+=spacing;
     }
     carry=(carry<0?0:carry)+len;carry=carry%spacing;
    }
   }

   // v8.1 Live Race Corridor Overlay (full remaining sprint path + barricades + boost pads + ramps + rivals)
   {let ro=(typeof window!=='undefined'&&window.__uhRaceOverlay)?window.__uhRaceOverlay():null;
    if(ro&&ro.pts&&ro.pts.length>=2){
     let rPts=ro.pts.map(p=>xy(p));
     c.lineCap='round';c.lineJoin='round';
     c.strokeStyle='#19072e';c.lineWidth=roadW*1.15+5*k;c.beginPath();rPts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke();
     c.strokeStyle='#ff4df0';c.lineWidth=roadW*.85+1.8*k;c.beginPath();rPts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke();
     let spc=(full?30:26)*k,off=((now/32)%spc),carry=-off;
     c.fillStyle='#ffffff';
     for(let i=1;i<rPts.length;i++){
      let ax=rPts[i-1][0],ay=rPts[i-1][1],bx=rPts[i][0],by=rPts[i][1],len=Math.hypot(bx-ax,by-ay);if(len<1)continue;
      let ang=Math.atan2(by-ay,bx-ax),pos=carry<0?-carry:spc-carry;
      while(pos<len){let px=ax+(bx-ax)*pos/len,py=ay+(by-ay)*pos/len;if(px>-16&&py>-16&&px<W+16&&py<H+16){c.save();c.translate(px,py);c.rotate(ang);c.beginPath();c.moveTo(4*k,0);c.lineTo(-3*k,-3.2*k);c.lineTo(-1*k,0);c.lineTo(-3*k,3.2*k);c.closePath();c.fill();c.restore();}pos+=spc;}
      carry=(carry<0?0:carry)+len;carry=carry%spc;
     }
     for(let b of ro.barricades||[]){if(b.hit)continue;let [bx,by]=xy(b);if(!full&&(bx<-8||by<-8||bx>W+8||by>H+8))continue;c.fillStyle='#ff7b24';c.strokeStyle='#10151f';c.lineWidth=1.2*k;c.beginPath();c.moveTo(bx,by-4*k);c.lineTo(bx+4*k,by+3.5*k);c.lineTo(bx-4*k,by+3.5*k);c.closePath();c.fill();c.stroke();}
     for(let p of ro.boostPads||[]){let [bx,by]=xy(p);if(!full&&(bx<-8||by<-8||bx>W+8||by>H+8))continue;c.fillStyle='#00e5ff';c.strokeStyle='#07131e';c.lineWidth=1.1*k;c.beginPath();c.arc(bx,by,3.2*k,0,Math.PI*2);c.fill();c.stroke();}
     for(let rm of ro.stuntRamps||[]){let [bx,by]=xy(rm);if(!full&&(bx<-8||by<-8||bx>W+8||by>H+8))continue;c.fillStyle='#ffe044';c.strokeStyle='#10151f';c.lineWidth=1.2*k;c.fillRect(bx-3.2*k,by-3.2*k,6.4*k,6.4*k);c.strokeRect(bx-3.2*k,by-3.2*k,6.4*k,6.4*k);}
     for(let rv of ro.racers||[]){let [rx,ry]=xy(rv);if(!full&&(rx<-10||ry<-10||rx>W+10||ry>H+10))continue;c.fillStyle='#ff4df0';c.strokeStyle='#fff';c.lineWidth=1.4*k;c.beginPath();c.arc(rx,ry,(full?4.8:4.4)*k,0,Math.PI*2);c.fill();c.stroke();}
     if(ro.next){let [nx,ny]=xy(ro.next);if(!full&&(nx>=0&&ny>=0&&nx<=W&&ny<=H))pin(c,nx,ny,'#ffc107',ro.isLast?'F':'▸',k*.9,true);}
     if(ro.finish){let [fx,fy]=xy(ro.finish);if(full||(fx>=0&&fy>=0&&fx<=W&&fy<=H))pin(c,fx,fy,'#ffc107','F',k*(full?1.1:.95),true);}
    }
   }

   // Landmarks (full map) and parking decks
   if(full){
    c.textBaseline='alphabetic';
    for(let i=0;i<City.landmarks.length;i++){
     let lm=City.landmarks[i],[x,y]=xy({x:lm[1],z:lm[2]});
     if(x<10||y<12||x>W-30||y>H-10)continue;
     let col=landmarkColor(String(lm[0]));
     c.save();c.translate(x,y);c.rotate(Math.PI/4);c.fillStyle=col;c.strokeStyle='#10151f';c.lineWidth=1.4*k;c.fillRect(-3.4*k,-3.4*k,6.8*k,6.8*k);c.strokeRect(-3.4*k,-3.4*k,6.8*k,6.8*k);c.restore();
     if(fullZoom>=1.25||i%3===0){c.font='700 '+Math.round(9.5*k)+'px Segoe UI,Arial';c.lineWidth=3*k;c.strokeStyle='rgba(8,14,22,.9)';c.strokeText(lm[0],x+7*k,y+3*k);c.fillStyle='#e8f1f8';c.fillText(lm[0],x+7*k,y+3*k);}
    }
   }
   for(let g of Terrain.decks){let [gx,gy]=xy(g);if(gx<0||gy<0||gx>W||gy>H)continue;
    c.fillStyle='#ffc107';c.strokeStyle='#10151f';c.lineWidth=1.2*k;let sz=(full?4.2:3.6)*k;c.fillRect(gx-sz,gy-sz,sz*2,sz*2);c.strokeRect(gx-sz,gy-sz,sz*2,sz*2);
    if(full&&fullZoom>1.1){c.fillStyle='#10151f';c.font='900 '+Math.round(7*k)+'px Segoe UI,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('P',gx,gy+.5*k);c.textAlign='left';c.textBaseline='alphabetic';}}
   {let mk=(typeof window!=='undefined'&&window.__uhMarkers)?window.__uhMarkers():[];for(let q of mk){let [mx,my]=xy(q);if(!full&&(mx<-8||my<-8||mx>W+8||my>H+8))continue;pin(c,mx,my,q.col,q.letter,k*(full?1:.8),q.pulse);}}
   {let rd=(typeof window!=='undefined'&&window.__uhRadar)?window.__uhRadar():[];for(let q of rd){let [mx,my]=xy(q);if(!full&&(mx<-4||my<-4||mx>W+4||my>H+4))continue;c.fillStyle=q.alert?'#ff3d4a':'rgba(255,170,60,.9)';c.strokeStyle='#10151f';c.lineWidth=1.2*k;c.beginPath();c.arc(mx,my,(full?3.4:3)*k,0,Math.PI*2);c.fill();c.stroke();}}
   if(traffic&&!full){c.fillStyle='rgba(170,190,205,.8)';for(let t of traffic.cars){let [x,y]=xy(t);c.fillRect(x-1.6*k,y-1.6*k,3.2*k,3.2*k);}}

   // Police, with pulsing halo
   if(police&&police.units.length){
    let flash=(Math.floor(now/140)%2)===0;
    for(let u of police.units){
     let [ux,uy]=xy(u);
     if(!u.dead){c.fillStyle=flash?'rgba(255,40,66,.28)':'rgba(26,140,255,.28)';c.beginPath();c.arc(ux,uy,(full?9:8)*k,0,Math.PI*2);c.fill();}
     c.fillStyle=u.dead?'#6b7480':flash?'#ff2842':'#1a8cff';c.strokeStyle='#fff';c.lineWidth=1.2*k;
     c.beginPath();c.arc(ux,uy,(full?4.6:4.2)*k,0,Math.PI*2);c.fill();c.stroke();
    }
   }

   {let lk=typeof window!=='undefined'&&window.__uhLkp?window.__uhLkp():null;if(lk){let [lx,ly]=xy(lk),rr=Math.max(9*k,lk.r*scale*(1+.07*Math.sin(now/180)));c.save();c.setLineDash([7*k,5*k]);c.strokeStyle='rgba(255,214,64,.95)';c.lineWidth=2.2*k;c.beginPath();c.arc(lx,ly,rr,0,Math.PI*2);c.stroke();c.fillStyle='rgba(255,214,64,.13)';c.fill();c.restore();c.fillStyle='#ffd640';c.font='800 '+Math.round(9*k)+'px Segoe UI,Arial';c.textAlign='center';if(full)c.fillText('LAST KNOWN POSITION',lx,ly-rr-4*k);c.textAlign='left';}}
   // Target pin / pointer (suppressed when Race Corridor overlay renders gate/finish pins)
   let tgt=!raceOvNow&&m&&(!m.suspended&&m.target?m.target:m.customWaypoint);
   if(tgt){
    let isCustom=m.suspended&&m.customWaypoint,col=isCustom?'#00d9ff':m.phase==='pickup'?'#ffc107':'#39ff65',letter=isCustom?'★':m.phase==='pickup'?'P':'D';
    let [tx,ty]=xy(tgt),dd=Math.hypot(tgt.x-s.x,tgt.z-s.z),rem=Number.isFinite(m.route?.remaining)?m.route.remaining:dd;
    if(!full){
     let dx=tx-W/2,dy=ty-H/2,d=Math.hypot(dx,dy),r=W/2-16*k;
     if(d>r){
      let ex=W/2+dx*r/d,ey=H/2+dy*r/d,ang=Math.atan2(dy,dx);
      c.save();c.translate(ex,ey);c.rotate(ang);c.fillStyle=col;c.strokeStyle='#10151f';c.lineWidth=1.8*k;
      c.beginPath();c.moveTo(9*k,0);c.lineTo(-6*k,-8*k);c.lineTo(-2*k,0);c.lineTo(-6*k,8*k);c.closePath();c.fill();c.stroke();c.restore();
      c.font='900 '+Math.round(9*k)+'px Segoe UI,Arial';c.textAlign='center';c.lineWidth=3*k;c.strokeStyle='rgba(8,14,22,.92)';
      let lx=W/2+dx*(r-20*k)/d,ly=H/2+dy*(r-20*k)/d;c.strokeText(fmtDist(rem),lx,ly);c.fillStyle='#fff';c.fillText(fmtDist(rem),lx,ly);c.textAlign='left';
     }else pin(c,tx,ty,col,letter,k*.95,true);
    }else{
     pin(c,tx,ty,col,letter,k*1.1,true);
     pill(c,tx+11*k,ty-30*k,tgt.name||'DESTINATION',fmtDist(rem)+'  ·  ~'+fmtEta(rem),k,col);
    }
   }
   // Hover preview for waypoint placement (full map)
   if(full&&hover){
    let wx=cx+(hover.px-W/2)/scale,wz=cz+(hover.py-H/2)/scale;
    if(Math.abs(wx)<=2950&&Math.abs(wz)<=2950){
     c.globalAlpha=.75;pin(c,hover.px,hover.py,'#ffffff','+',k*1.0,false);c.globalAlpha=1;
     let d=Math.hypot(wx-s.x,wz-s.z);pill(c,hover.px+11*k,hover.py-30*k,City.district(wx,wz).toUpperCase(),'CLICK TO PIN · '+fmtDist(d)+' · ~'+fmtEta(d),k,'#ffffff');
    }
   }

   // Player: view cone + arrow
   let [px,py]=xy(s);
   c.save();c.translate(px,py);c.rotate(-s.yaw);
   let g=c.createRadialGradient(0,0,0,0,0,(full?34:42)*k);g.addColorStop(0,'rgba(255,255,255,.34)');g.addColorStop(1,'rgba(255,255,255,0)');
   c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.arc(0,0,(full?34:42)*k,-Math.PI/2-.52,-Math.PI/2+.52);c.closePath();c.fill();
   c.fillStyle='#ffffff';c.strokeStyle='#10151f';c.lineWidth=1.8*k;
   c.beginPath();c.moveTo(0,-11*k);c.lineTo(7.5*k,8*k);c.lineTo(0,4*k);c.lineTo(-7.5*k,8*k);c.closePath();c.fill();c.stroke();c.restore();

   if(full){
    // Compass rose
    let cr=22*k,cxr=W-cr-14*k,cyr=cr+14*k;
    c.fillStyle='rgba(12,18,27,.82)';c.strokeStyle='#8ea6ba';c.lineWidth=1.4*k;c.beginPath();c.arc(cxr,cyr,cr,0,Math.PI*2);c.fill();c.stroke();
    c.fillStyle='#ff4d5e';c.beginPath();c.moveTo(cxr,cyr-cr+4*k);c.lineTo(cxr+5*k,cyr);c.lineTo(cxr-5*k,cyr);c.closePath();c.fill();
    c.fillStyle='#dfe9f1';c.beginPath();c.moveTo(cxr,cyr+cr-4*k);c.lineTo(cxr+5*k,cyr);c.lineTo(cxr-5*k,cyr);c.closePath();c.fill();
    c.fillStyle='#fff';c.font='900 '+Math.round(9*k)+'px Segoe UI,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('N',cxr,cyr-cr-0*k+(-1));c.textAlign='left';c.textBaseline='alphabetic';
    // Scale bar
    let target=110*k/scale,opts=[100,200,500,1000,2000,5000],len=opts.find(v=>v>=target*.6)||5000,px2=len*scale;
    let bx=16*k,by=H-18*k;c.strokeStyle='#10151f';c.lineWidth=5*k;c.beginPath();c.moveTo(bx,by);c.lineTo(bx+px2,by);c.stroke();
    c.strokeStyle='#fff';c.lineWidth=2.4*k;c.beginPath();c.moveTo(bx,by-4*k);c.lineTo(bx,by);c.lineTo(bx+px2,by);c.lineTo(bx+px2,by-4*k);c.stroke();
    c.fillStyle='#fff';c.font='800 '+Math.round(10*k)+'px Segoe UI,Arial';c.lineWidth=3*k;c.strokeStyle='rgba(8,14,22,.9)';let lab=len>=1000?(len/1000)+' km':len+' m';c.strokeText(lab,bx,by-8*k);c.fillText(lab,bx,by-8*k);
   }else{
    // Minimap: north marker that always points to true north (map is north-up)
    c.fillStyle='rgba(12,18,27,.75)';c.beginPath();c.arc(W/2,13*k,8*k,0,Math.PI*2);c.fill();
    c.fillStyle='#fff';c.font='900 '+Math.round(10*k)+'px Segoe UI,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('N',W/2,13.5*k);c.textAlign='left';c.textBaseline='alphabetic';
   }
  }

  function fmtTime(sec){let t=Math.max(0,Math.ceil(sec));return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');}

 function draw(s,m,w,traffic,police){
  $('coins').textContent=w.state.coins.toLocaleString('en-US');$('cashVal').textContent=w.state.coins.toLocaleString('en-US');
  $('diamonds').textContent=w.state.diamonds.toLocaleString('en-US');
  $('saveStatus').textContent=w.status;
  let stars=police?police.stars:0,starEl=$('wantedStars'),wState=$('wantedState');
  if(starEl){starEl.parentElement.style.display=stars>0?'flex':'none';starEl.dataset.stars=String(stars);starEl.classList.toggle('flash',stars>0&&(police.escapeTime||0)<1);for(let i=0;i<5;i++)starEl.children[i].className=i<stars?'star active':'star';}
  if(wState){wState.hidden=!stars;if(stars)wState.textContent=police.plateClean&&(police.escapeTime||0)<1?'PLATE CLEAN · LAY LOW':police.searching&&(police.escapeTime||0)<1?'UNITS SEARCHING · STAY HIDDEN':(police.escapeTime||0)>=1?'ESCAPING '+Math.max(0,Math.ceil(10-police.escapeTime))+'s':(police.bust||0)>.4?'BUSTING…':'EVADE POLICE';}

  let activeTarget=(!m.suspended&&m.target)?m.target:m.customWaypoint;
  if(['crazy_rush','time_trial','drift_challenge','stunt_challenge'].includes(m.gameMode)){
   let modeObj=Missions.MODES.find(x=>x.id===m.gameMode);
   $('phase').textContent=modeObj.name;
   $('targetName').textContent=activeTarget?activeTarget.name:(m.gameMode==='drift_challenge'?'SCORE DRIFTS':'SCORE STUNTS');
   $('timer').textContent=fmtTime(m.modeTimer);
   $('timer').classList.toggle('urgent',m.modeTimer<=15);
   $('routeDistance').textContent=activeTarget&&Number.isFinite(m.route?.remaining)?(m.route.remaining>=1000?(m.route.remaining/1000).toFixed(2)+' km':Math.round(m.route.remaining)+' m'):'SCORE '+Math.round(m.modeScore);
   $('fareValue').textContent=m.gameMode==='crazy_rush'?'FARES: '+m.modeFares:m.gameMode==='time_trial'?'CP '+m.cpIndex+'/6':'PTS: '+Math.round(m.modeScore);
   $('fareHint').textContent=activeTarget?'FOLLOW GREEN GPS':'CHAIN COMBOS FOR BONUS';
  }else if(m.gameMode==='survival'){
   $('phase').textContent='POLICE PURSUIT';$('targetName').textContent='EVADE HARBOUR POLICE!';
   $('timer').textContent=fmtTime(police?police.pursuitTime:0);$('timer').classList.toggle('urgent',true);
   $('routeDistance').textContent=(police?.units.length||0)+' UNITS CHASING';
   $('fareValue').textContent='SURVIVE TO EARN';$('fareHint').textContent='USE NITRO & EVADE';
  }else if(m.suspended){
   $('phase').textContent=m.customWaypoint?'CUSTOM WAYPOINT':'FREE ROAM';
   $('targetName').textContent=m.customWaypoint?m.customWaypoint.name:City.district(s.x,s.z)+' Explorer';
   $('timer').textContent='—:—';$('timer').classList.remove('urgent');
   $('routeDistance').textContent=m.customWaypoint&&Number.isFinite(m.route?.remaining)?(m.route.remaining>=1000?(m.route.remaining/1000).toFixed(2)+' km':Math.round(m.route.remaining)+' m'):Math.round(s.y||0)+' m ALT';
   $('fareValue').textContent='M · SET WAYPOINT';$('fareHint').textContent=m.customWaypoint?'FOLLOW CYAN ROUTE':'DRIVE ANYWHERE · 16 DISTRICTS';
   if(m.delivery){$('phase').textContent=Navigation.dist(s,m.delivery.to)<45?'E ON FOOT IN RING':'EXPRESS COURIER';$('timer').textContent=fmtTime(m.delivery.left);
    $('timer').classList.toggle('urgent',m.delivery.left<30);$('fareHint').textContent='E ON FOOT INSIDE RING';$('fareValue').textContent='$650 + TIME BONUS';}
  }else if(m.target){
   $('phase').textContent=m.phase==='pickup'?'FIND PASSENGER':'DELIVER PASSENGER';
   $('targetName').textContent=m.target.name;
   $('routeDistance').textContent=!Number.isFinite(m.route.remaining)?'REJOIN ROAD':m.route.remaining>=1000?(m.route.remaining/1000).toFixed(2)+' km':Math.round(m.route.remaining)+' m';
   $('timer').textContent=m.phase==='pickup'?'—:—':fmtTime(m.remaining);
   $('timer').classList.toggle('urgent',m.phase==='dropoff'&&m.remaining<=12);
   let arrival=Navigation.dist(s,m.target)<=6;
   $('fareHint').textContent=arrival?(Math.abs(s.actual)>1.1?'BRAKE TO STOP':'BOARDING...'):'FOLLOW GREEN GPS';
   $('fareValue').textContent=m.phase==='dropoff'?m.baseFare+' + TIME BONUS':'FARE ON PICKUP';
  }

  let notices=m.notices.slice(-3),signature=notices.map(n=>n.kind+':'+n.text).join('|');
  if(signature!==lastNotices){
   lastNotices=signature;
   $('notice').replaceChildren(...notices.map(n=>{let e=document.createElement('div');e.textContent=n.text;e.className=n.kind;return e;}));
  }
  let rTgt=(typeof window!=='undefined'&&window.__uhRaceTarget)?window.__uhRaceTarget():null;
  let g=(!rTgt&&activeTarget&&m.route)?Navigation.guidance(m.route,s):null;
  let arrival=!rTgt&&activeTarget&&Navigation.dist(s,activeTarget)<=6;
  if(rTgt){
   let dGate=Math.round(Math.hypot(rTgt.x-s.x,rTgt.z-s.z));
   $('turnLabel').textContent='NEXT GATE · '+(dGate>=1000?(dGate/1000).toFixed(2)+' KM':dGate+' M');
  }else if(g&&!arrival){
   let a=g.angle,turn=g.turn;
   $('turnLabel').textContent=Math.abs(a)>2.35?'U-TURN':turn&&turn.distance<115&&Math.abs(a)<1.25?turn.direction+' IN '+Math.max(5,Math.round(turn.distance/5)*5)+' M':a>.48?'TURN RIGHT':a<-.48?'TURN LEFT':'STRAIGHT';
  }else $('turnLabel').textContent=arrival?'ARRIVED':'FREE DRIVE';
  zoom+=(0.48-Math.min(.24,Math.abs(s.actual)*.006)-zoom)*.12;
  mapTick++;if(ctx&&mapTick%2===0)map(ctx,s,m,traffic,police,false);
 }

 function drawRacePreview(cv,spec){
  if(!cv||!spec||!spec.pts||spec.pts.length<2)return;
  const c=cv.getContext('2d'),W=cv.width,H=cv.height,k=Math.max(1,W/640),now=performance.now();
  let minX=1e9,maxX=-1e9,minZ=1e9,maxZ=-1e9;
  for(let p of spec.pts){if(p.x<minX)minX=p.x;if(p.x>maxX)maxX=p.x;if(p.z<minZ)minZ=p.z;if(p.z>maxZ)maxZ=p.z;}
  let spanX=Math.max(520,maxX-minX+420),spanZ=Math.max(360,maxZ-minZ+360);
  let scale=Math.min((W-90)/spanX,(H-76)/spanZ);
  let cx=(minX+maxX)/2,cz=(minZ+maxZ)/2,xy=p=>[W/2+(p.x-cx)*scale,H/2+(p.z-cz)*scale];
  c.clearRect(0,0,W,H);c.textBaseline='alphabetic';c.textAlign='left';
  drawBiomes(c,W,H,cx,cz,scale,true,k);
  let roadW=Math.max(2.6*k,scale*22);
  let vis=[];
  for(let e of Navigation.edges){
   let a=Navigation.nodes[e.a],b=Navigation.nodes[e.b];
   if(Math.min(a.x,b.x)>cx+W/(2*scale)+40||Math.max(a.x,b.x)<cx-W/(2*scale)-40||Math.min(a.z,b.z)>cz+H/(2*scale)+40||Math.max(a.z,b.z)<cz-H/(2*scale)-40)continue;
   vis.push(a,b);
  }
  c.lineCap='round';c.lineJoin='round';
  c.strokeStyle='#0d1822';c.lineWidth=roadW+2.8*k;c.beginPath();for(let i=0;i<vis.length;i+=2){c.moveTo(...xy(vis[i]));c.lineTo(...xy(vis[i+1]));}c.stroke();
  c.strokeStyle='#6f889c';c.lineWidth=roadW;c.beginPath();for(let i=0;i<vis.length;i+=2){c.moveTo(...xy(vis[i]));c.lineTo(...xy(vis[i+1]));}c.stroke();
  for(let lm of City.landmarks){
   let [lx,ly]=xy({x:lm[1],z:lm[2]});
   if(lx<24||ly<20||lx>W-80||ly>H-18)continue;
   c.fillStyle='#c8dceb';c.font='700 '+Math.round(9*k)+'px Segoe UI,Arial';c.lineWidth=2.6*k;c.strokeStyle='rgba(8,14,22,.9)';
   c.strokeText(lm[0],lx+6*k,ly+3*k);c.fillText(lm[0],lx+6*k,ly+3*k);
  }
  let pts=spec.pts.map(p=>xy(p));
  c.strokeStyle='#1d0736';c.lineWidth=roadW*1.35+7*k;c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke();
  let grad=c.createLinearGradient(pts[0][0],pts[0][1],pts[pts.length-1][0],pts[pts.length-1][1]);
  grad.addColorStop(0,'#39ff65');grad.addColorStop(0.5,'#ff4df0');grad.addColorStop(1,'#ffc107');
  c.strokeStyle=grad;c.lineWidth=roadW*1.05+2.5*k;c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke();
  let spc=34*k,off=((now/28)%spc),carry=-off;
  c.fillStyle='#ffffff';
  for(let i=1;i<pts.length;i++){
   let ax=pts[i-1][0],ay=pts[i-1][1],bx=pts[i][0],by=pts[i][1],len=Math.hypot(bx-ax,by-ay);if(len<1)continue;
   let ang=Math.atan2(by-ay,bx-ax),pos=carry<0?-carry:spc-carry;
   while(pos<len){let px=ax+(bx-ax)*pos/len,py=ay+(by-ay)*pos/len;c.save();c.translate(px,py);c.rotate(ang);c.beginPath();c.moveTo(5*k,0);c.lineTo(-3.6*k,-4*k);c.lineTo(-1.2*k,0);c.lineTo(-3.6*k,4*k);c.closePath();c.fill();c.restore();pos+=spc;}
   carry=(carry<0?0:carry)+len;carry=carry%spc;
  }
  for(let i=1;i<pts.length-1;i++){
   let [cx2,cy2]=pts[i];
   c.fillStyle='#0d1724';c.strokeStyle='#ffe066';c.lineWidth=1.8*k;c.beginPath();c.arc(cx2,cy2,5.5*k,0,Math.PI*2);c.fill();c.stroke();
   c.fillStyle='#ffe066';c.font='900 '+Math.round(7.5*k)+'px Segoe UI,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(String(i),cx2,cy2+.5*k);
  }
  c.textAlign='left';c.textBaseline='alphabetic';
  for(let b of spec.barricades||[]){let [bx,by]=xy(b);c.fillStyle='#ff7b24';c.strokeStyle='#10151f';c.lineWidth=1.3*k;c.beginPath();c.moveTo(bx,by-5.2*k);c.lineTo(bx+5*k,by+4.2*k);c.lineTo(bx-5*k,by+4.2*k);c.closePath();c.fill();c.stroke();}
  for(let dc of spec.dodgeCars||[]){let [bx,by]=xy(dc);c.fillStyle='#4da3ff';c.strokeStyle='#0d1724';c.lineWidth=1.2*k;c.fillRect(bx-3.6*k,by-3.6*k,7.2*k,7.2*k);c.strokeRect(bx-3.6*k,by-3.6*k,7.2*k,7.2*k);}
  for(let bp of spec.boostPads||[]){let [bx,by]=xy(bp);c.fillStyle='#00e5ff';c.strokeStyle='#07131e';c.lineWidth=1.3*k;c.beginPath();c.arc(bx,by,4.5*k,0,Math.PI*2);c.fill();c.stroke();}
  for(let rm of spec.stuntRamps||[]){let [bx,by]=xy(rm);c.fillStyle='#ffe044';c.strokeStyle='#10151f';c.lineWidth=1.4*k;c.save();c.translate(bx,by);c.rotate(Math.PI/4);c.fillRect(-4.2*k,-4.2*k,8.4*k,8.4*k);c.strokeRect(-4.2*k,-4.2*k,8.4*k,8.4*k);c.restore();}
  let sPt=pts[0],fPt=pts[pts.length-1];
  pin(c,sPt[0],sPt[1],'#39ff65','S',k*1.18,true);
  pill(c,Math.min(W-135*k,Math.max(10*k,sPt[0]+12*k)),Math.max(10*k,sPt[1]-28*k),'START LINE',City.district(spec.pts[0].x,spec.pts[0].z).toUpperCase(),k,'#39ff65');
  pin(c,fPt[0],fPt[1],'#ffc107','F',k*1.22,true);
  let lastP=spec.pts[spec.pts.length-1];
  pill(c,Math.min(W-145*k,Math.max(10*k,fPt[0]+12*k)),Math.max(10*k,fPt[1]-28*k),'FINISH ARCH',City.district(lastP.x,lastP.z).toUpperCase(),k,'#ffc107');
  c.fillStyle='rgba(10,16,26,.86)';c.strokeStyle='#7ea2bd88';c.lineWidth=1.2*k;c.beginPath();c.arc(W-24*k,24*k,14*k,0,Math.PI*2);c.fill();c.stroke();
  c.fillStyle='#ff4d5e';c.font='900 '+Math.round(10*k)+'px Segoe UI,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('N',W-24*k,24.5*k);c.textAlign='left';c.textBaseline='alphabetic';
 }


 function drawRaceLaneStrip(cv,spec){
  if(!cv||!spec)return;
  let c=cv.getContext('2d'),W=cv.width,H=cv.height;
  let padL=44,padR=42,padT=18,padB=18,rw=Math.max(10,W-padL-padR),rh=Math.max(20,H-padT-padB);
  let tot=Math.max(1,spec.totalLen||1000);
  const xOf=d=>padL+(Math.max(0,Math.min(tot,d))/tot)*rw;
  const yOf=lane=>padT+rh*(0.5+Math.max(-1,Math.min(1,(lane||0)/10.5))*0.42);
  c.clearRect(0,0,W,H);
  // Asphalt corridor bed
  c.fillStyle='#101c2b';c.fillRect(0,0,W,H);
  c.fillStyle='#1b2735';c.fillRect(padL,padT,rw,rh);
  // Curbs top & bottom
  c.strokeStyle='#637d96';c.lineWidth=2.4;
  c.beginPath();c.moveTo(padL,padT);c.lineTo(padL+rw,padT);c.moveTo(padL,padT+rh);c.lineTo(padL+rw,padT+rh);c.stroke();
  // 3-lane dashed dividers
  c.save();c.setLineDash([10,10]);c.strokeStyle='rgba(255,255,255,.26)';c.lineWidth=1.4;
  for(let f of [1/3,2/3]){let ly=padT+rh*f;c.beginPath();c.moveTo(padL,ly);c.lineTo(padL+rw,ly);c.stroke();}
  c.restore();
  // Lane labels on left gutter
  c.fillStyle='#86a8c2';c.font='800 10px Segoe UI,Arial';c.textAlign='right';c.textBaseline='middle';
  c.fillText('L',padL-10,padT+rh*(1/6));c.fillText('C',padL-10,padT+rh*(3/6));c.fillText('R',padL-10,padT+rh*(5/6));
  // Start & Finish lines
  c.strokeStyle='#39ff65';c.lineWidth=3.5;c.beginPath();c.moveTo(padL,padT-3);c.lineTo(padL,padT+rh+3);c.stroke();
  c.strokeStyle='#ffc107';c.lineWidth=3.5;c.beginPath();c.moveTo(padL+rw,padT-3);c.lineTo(padL+rw,padT+rh+3);c.stroke();
  c.fillStyle='#39ff65';c.font='900 10px Segoe UI,Arial';c.textAlign='center';c.textBaseline='bottom';c.fillText('S',padL,padT-4);
  c.fillStyle='#ffc107';c.fillText('F',padL+rw,padT-4);
  // Checkpoint gate vertical ticks
  if(spec.cumLen&&spec.cumLen.length>2){
   c.font='800 9.5px Segoe UI,Arial';c.textAlign='center';c.textBaseline='top';
   for(let i=1;i<spec.cumLen.length-1;i++){
    let gx=xOf(spec.cumLen[i]);
    c.strokeStyle='rgba(255,224,102,.32)';c.lineWidth=1.2;c.beginPath();c.moveTo(gx,padT);c.lineTo(gx,padT+rh);c.stroke();
    c.fillStyle='#ffe066';c.fillText('G'+i,gx,padT+rh+4);
   }
  }
  // Boost pads (cyan chevrons)
  for(let bp of spec.boostPads||[]){
   let bx=xOf(bp.d),by=yOf(bp.lane);
   c.fillStyle='#00e5ff';c.strokeStyle='#07131e';c.lineWidth=1.4;
   c.beginPath();c.moveTo(bx+8,by);c.lineTo(bx-5,by-6.5);c.lineTo(bx-2,by);c.lineTo(bx-5,by+6.5);c.closePath();c.fill();c.stroke();
  }
  // Stunt ramps (gold wedges)
  for(let rm of spec.stuntRamps||[]){
   let rx=xOf(rm.d),ry=yOf(rm.lane);
   c.fillStyle='#ffe044';c.strokeStyle='#10151f';c.lineWidth=1.5;
   c.beginPath();c.moveTo(rx-9,ry+6);c.lineTo(rx+9,ry+6);c.lineTo(rx+9,ry-6);c.closePath();c.fill();c.stroke();
  }
  // Dodge traffic (blue cars with direction notch)
  for(let dc of spec.dodgeCars||[]){
   let cx=xOf(dc.d),cy=yOf(dc.lane),dir=dc.oncoming?-1:1;
   c.fillStyle='#4da3ff';c.strokeStyle='#0a1320';c.lineWidth=1.4;
   c.fillRect(cx-6.5,cy-4.5,13,9);c.strokeRect(cx-6.5,cy-4.5,13,9);
   c.fillStyle=dc.oncoming?'#ff5a6e':'#c8f4ff';
   c.fillRect(cx+dir*4-1.5,cy-3,3,6);
  }
  // Barricades (orange roadblocks; jumpable ones outlined in gold)
  for(let b of spec.barricades||[]){
   let bx=xOf(b.d),by=yOf(b.lane);
   c.fillStyle='#ff7b24';c.strokeStyle=b.jumpable?'#ffe044':'#10151f';c.lineWidth=b.jumpable?2:1.4;
   c.fillRect(bx-3.2,by-10,6.4,20);c.strokeRect(bx-3.2,by-10,6.4,20);
  }
  // Distance ticks (0%, 50%, 100%)
  c.fillStyle='#86a8c2';c.font='700 9.5px Segoe UI,Arial';c.textBaseline='bottom';
  c.textAlign='left';c.fillText('0 m',padL+10,padT-4);
  c.textAlign='center';c.fillText((tot/2000).toFixed(2)+' km',padL+rw/2,padT-4);
  c.textAlign='right';c.fillText((tot/1000).toFixed(2)+' km',padL+rw-10,padT-4);
  c.textAlign='left';c.textBaseline='alphabetic';
 }

 return {
  init,draw,drawRacePreview,drawRaceLaneStrip,setZoom,resetView,centerOn,buildQuickPins,
  reset(){angle=0;lastNotices='';lastArrowSerial=-1;},
  arrow(s,m,dt){
   let rTgt=(typeof window!=='undefined'&&window.__uhRaceTarget)?window.__uhRaceTarget():null;
   if(rTgt){
    let dx=rTgt.x-s.x,dz=rTgt.z-s.z;if(Math.hypot(dx,dz)<4)return null;
    let a=Math.atan2(dx,-dz)+s.yaw,desired=Math.atan2(Math.sin(a),Math.cos(a));
    angle+=Math.atan2(Math.sin(desired-angle),Math.cos(desired-angle))*(1-Math.exp(-Math.max(0,dt)*11));
    return angle;
   }
   let tgt=(!m.suspended&&m.target)?m.target:m.customWaypoint;
   if(!m||!tgt||!m.route?.next||Navigation.dist(s,tgt)<=6)return null;
   let g=Navigation.guidance(m.route,s);if(!g)return null;
   let desired=g.angle;
   if(m.serial!==undefined&&m.serial!==lastArrowSerial){lastArrowSerial=m.serial;angle=desired;}
   angle+=Math.atan2(Math.sin(desired-angle),Math.cos(desired-angle))*(1-Math.exp(-Math.max(0,dt)*9));
   return angle;
  },
  full(s,m,t,p){lastArgs=[s,m,t,p];buildQuickPins($('pinSearch')?.value||'');map($('fullMap').getContext('2d'),s,m,t,p,true);}
 };
})();



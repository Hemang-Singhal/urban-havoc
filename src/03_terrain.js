// URBAN HAVOC v0.06 — Continuous 6x6 km Multi-Biome Terrain, Elevation & Multistorey Decks
const Terrain=(()=>{
 const BOUND=3600;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const smoothstep=(e0,e1,x)=>{let t=clamp((x-e0)/(e1-e0),0,1);return t*t*(3-2*t);};

 const DISTRICTS=[
  'Downtown','Entertainment','Residential','Coast','Mountains','Forest',
  'Countryside','Industrial','Airport','Military','Cricket Stadium','Highway'
  ,'Windward','Meridian','Solar Park','Breakwater'
 ];

 function district(x,z){
  if(x<-2760)return 'Windward';if(x>2760)return 'Breakwater';if(z<-2760)return 'Meridian';if(z>2760)return 'Solar Park';
  if(Math.hypot(x-1140,z-1140)<430)return 'Cricket Stadium';
  if(x>1580)return 'Coast';
  if(x<-1320&&z<-1180)return 'Military';
  if(z<-1150&&x<1150)return 'Mountains';
  if(x>=780&&z<-820)return 'Forest';
  if(z>1560&&Math.abs(x)<1050)return 'Airport';
  if(x<-1180&&z>680)return 'Countryside';
  if(x<-1180&&z>=-1180&&z<=680)return 'Industrial';
  if(Math.abs(x)<720&&z>=650&&z<=1420)return 'Entertainment';
  if(Math.abs(x)<720&&Math.abs(z)<650)return 'Downtown';
  if(Math.abs(x)>2350||Math.abs(z)>2350)return 'Highway';
  return 'Residential';
 }

 const decks=[
  {id:'park-downtown', name:'Central Parking Tower', x:-210, z:35,   w:46, d:42, floors:3, fh:4.4, rampW:10.5},
  {id:'park-neon',     name:'Neon Plaza Deck',       x:210,  z:990,  w:46, d:76, floors:3, fh:4.4, rampW:10.5},
  {id:'park-marina',   name:'Marina Vista Garage',   x:1720, z:-230, w:46, d:76, floors:3, fh:4.4, rampW:10.5}
 ];

 const flyovers=[
  {id:'fly-north', x:0, z:-920,  len:260, w:30, h:6.5, axis:'x'},
  {id:'fly-east',  x:1140, z:0,  len:260, w:30, h:6.5, axis:'z'}
 ];

 function height(x,z){
  let h=0;
  if(z<-1020&&x>-1450&&x<1450){
   let mz=smoothstep(-1050,-1680,z);
   let mx=smoothstep(-1420,-1050,x)*(1-smoothstep(950,1420,x));
   let mask=mz*mx;
   if(mask>0.0001){
    let ridge=Math.sin(x*0.0028+0.4)*Math.cos(z*0.0024)*0.55
             +Math.sin(x*0.0065-z*0.0052)*0.28
             +Math.cos((x+z)*0.0041)*0.17;
    let peak=Math.exp(-((x-120)**2+(z+2250)**2)/(520*520))*42;
    let peak2=Math.exp(-((x+740)**2+(z+2100)**2)/(460*460))*34;
    let raw=(ridge+0.82)*26+peak+peak2;
    let passDist=Math.abs(x-Math.sin((z+1200)*0.0038)*340);
    let roadFlatten=1-0.42*(1-smoothstep(18,75,passDist));
    h=Math.max(h,raw*mask*roadFlatten);
   }
  }
  if(x>680&&z<-720){
   let fm=smoothstep(700,1150,x)*smoothstep(-740,-1180,z)*(1-smoothstep(1950,2380,x));
   if(fm>0.0001){
    let hills=(Math.sin(x*0.0036)*Math.cos(z*0.0034)+0.65)*13+Math.sin(x*0.009+z*0.008)*3.2;
    let lakeD=Math.hypot(x-1460,z+1620);
    let lakeDip=lakeD<210?(1-smoothstep(120,210,lakeD)):0;
    let fh=Math.max(0,hills*fm);
    fh=fh*(1-lakeDip)+(-0.8)*lakeDip;
    h=Math.max(h,fh);
    if(lakeDip>0.5)h=Math.min(h,-0.4);
   }
  }
  if(x<-1020&&z>580){
   let cm=smoothstep(-1050,-1480,x)*smoothstep(600,1020,z);
   if(cm>0.0001){
    let roll=(Math.sin(x*0.0029+1.1)*Math.cos(z*0.0027)+0.68)*9.5+Math.cos(x*0.007-z*0.006)*2.0;
    h=Math.max(h,roll*cm);
   }
  }
  if(x>2280){
   let bm=smoothstep(2280,2750,x);
   h=h*(1-bm)+0.025*bm;
  }
  h*=1-smoothstep(2770,2980,Math.max(Math.abs(x),Math.abs(z)));
  return h;
 }

 function deckSurface(x,z,curY){
  let best=-999;
  for(let g of decks){
   let lx=x-g.x,lz=z-g.z;
   if(Math.abs(lx)>g.w/2+1.2||Math.abs(lz)>g.d/2+1.2)continue;
   let onRamp=lx>=g.w/2-g.rampW-0.5&&lx<=g.w/2+0.5;
   for(let f=1;f<=g.floors;f++){
    let topY=f*g.fh,botY=(f-1)*g.fh;
    let dir=(f%2===1)?-1:1;
    let rStart=dir<0?g.d/2-10:-g.d/2+10;
    let rEnd=dir<0?-g.d/2+10:g.d/2-10;
    let t=clamp((lz-rStart)/(rEnd-rStart),0,1);
    if(onRamp&&Math.abs(lz)<=g.d/2-9){
     let ry=botY+t*g.fh;
     if(curY>=ry-2.4&&curY<=ry+3.0)best=Math.max(best,ry);
    }
    let onSlab=!onRamp||Math.abs(lz)>g.d/2-10;
    if(onSlab&&curY>=topY-1.6&&curY<=topY+3.8)best=Math.max(best,topY);
    if(f===g.floors&&Math.abs(lx)<6.5&&lz<-g.d/2+14&&lz>-g.d/2-1){
     let rt=clamp(((-g.d/2+14)-lz)/14,0,1);
     let rTop=topY+rt*2.6;
     if(curY>=topY-1.5)best=Math.max(best,rTop);
    }
   }
  }
  return best;
 }

 function flyoverSurface(x,z,curY){
  let best=-999;
  for(let fl of flyovers){
   let along=fl.axis==='x'?(x-fl.x):(z-fl.z);
   let across=fl.axis==='x'?(z-fl.z):(x-fl.x);
   if(Math.abs(across)>fl.w/2+0.8||Math.abs(along)>fl.len/2)continue;
   let rampL=65,halfFlat=fl.len/2-rampL,fy=fl.h;
   if(Math.abs(along)>halfFlat){
    let t=1-clamp((Math.abs(along)-halfFlat)/rampL,0,1);
    fy=fl.h*t*t*(3-2*t);
   }
   if(curY>=fy-2.2||fy<1.8)best=Math.max(best,fy);
  }
  return best;
 }

 function surface(x,z,curY=0){
  let h=height(x,z);
  let ds=deckSurface(x,z,curY);
  if(ds>-100)h=Math.max(h,ds);
  let fs=flyoverSurface(x,z,curY);
  if(fs>-100)h=Math.max(h,fs);
  return h;
 }

 function normal(x,z,curY=0){
  let e=1.4,hx=surface(x+e,z,curY)-surface(x-e,z,curY),hz=surface(x,z+e,curY)-surface(x,z-e,curY);
  let nx=-hx,ny=2*e,nz=-hz,l=Math.hypot(nx,ny,nz)||1;
  return [nx/l,ny/l,nz/l];
 }

 return {BOUND,DISTRICTS,decks,flyovers,district,height,deckSurface,flyoverSurface,surface,normal};
})();
if(typeof module!=='undefined')module.exports=Terrain;


// Seeded original Harbour District kit. All collision boxes match solid building plinths.
const World=(()=>{
 const {C,Mesh}=G;const col=C;
 function create(){let m=new Mesh(),detail=new Mesh(),boxes=[],chunks=[],shade=new Mesh(),seed=93811;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),road=col('42464c'),walk=col('c0b8a8'),white=col('e2e6e1'),yellow=col('e0b34f');
 const coords=[-140,-70,0,70,140];
 m.flat(0,-.05,0,400,400,col('769184'));m.flat(300,-.13,0,220,530,col('378eb1'));
 // Wide 8-lane roads: ROAD_W surface, 3 dashed lane dividers per side, double-yellow centre.
 const HW=ROAD_W/2,LN=ROAD_W/8;
 for(let x of coords){m.flat(x,.015,0,ROAD_W,360,road);for(let z=-175;z<176;z+=5.6){if(coords.some(a=>Math.abs(z-a)<HW+2))continue;for(let l of [-3,-2,-1,1,2,3])m.flat(x+l*LN,.032,z,.11,2.4,white);m.flat(x-.17,.033,z,.08,4.8,yellow);m.flat(x+.17,.033,z,.08,4.8,yellow);}}
 for(let z of coords){m.flat(0,.016,z,360,ROAD_W,road);for(let x=-175;x<176;x+=5.6){if(coords.some(a=>Math.abs(x-a)<HW+2))continue;for(let l of [-3,-2,-1,1,2,3])m.flat(x,.034,z+l*LN,2.4,.11,white);m.flat(x,.035,z-.17,4.8,.08,yellow);m.flat(x,.035,z+.17,4.8,.08,yellow);}}
 for(let x of coords)for(let z of coords){for(let side of [-1,1])for(let i=-(HW-2);i<=HW-2;i+=1.5){m.flat(x+i,.039,z+side*(HW+1.3),.72,1.7,white);m.flat(x+side*(HW+1.3),.039,z+i,1.7,.72,white);}}
 for(let x of coords)for(let z=-175;z<175;z+=5){if(coords.some(a=>Math.abs(z-a)<HW+3))continue;for(let a of [-(HW-.6),HW-.6])m.flat(x+a,.037,z,.10,4.9,white);}for(let z of coords)for(let x=-175;x<175;x+=5){if(coords.some(a=>Math.abs(x-a)<HW+3))continue;for(let a of [-(HW-.6),HW-.6])m.flat(x,.038,z+a,4.9,.10,white);}
 // Surrounding loop and visible collision boundary.
 m.flat(0,.018,-169,360,18,road);m.flat(0,.018,169,360,18,road);m.flat(-169,.019,0,18,360,road);m.flat(169,.019,0,18,360,road);
 for(let s of [-1,1]){m.box(s*180,.52,0,.55,1.04,360,col('d4d1c5'));m.box(0,.52,s*180,360,1.04,.55,col('d4d1c5'));}
 const walls=['d7d1bf','e0c7a5','4c748d','bfc9cc','e2e3db','c6a48f','3f5c76'];const glass=['17364c','2c607a','6398ac','38586f','7ca4b6'];
 const letters={A:['01110','10001','11111','10001','10001'],B:['11110','10001','11110','10001','11110'],C:['01111','10000','10000','10000','01111'],E:['11111','10000','11110','10000','11111'],F:['11111','10000','11110','10000','10000'],H:['10001','10001','11111','10001','10001'],I:['111','010','010','010','111'],L:['10000','10000','10000','10000','11111'],M:['10001','11011','10101','10001','10001'],N:['10001','11001','10101','10011','10001'],O:['01110','10001','10001','10001','01110'],R:['11110','10001','11110','10100','10010'],S:['01111','10000','01110','00001','11110'],T:['11111','00100','00100','00100','00100'],U:['10001','10001','10001','10001','01110']};
 function sign(text,x,y,z,side){let scale=.057,w=[...text].reduce((n,t)=>n+(letters[t]?.[0].length||2)+1,0),cursor=-w*scale/2;for(let t of text){let rows=letters[t];if(!rows){cursor+=3*scale;continue;}rows.forEach((r,j)=>[...r].forEach((v,i)=>{if(v!=='1')return;let a=x+side*(cursor+i*scale),b=y+(2-j)*scale;detail.quad([a-scale*.43,b-scale*.43,z],[a+scale*.43,b-scale*.43,z],[a+scale*.43,b+scale*.43,z],[a-scale*.43,b+scale*.43,z],col('fff2d2'),1.14);}));cursor+=(rows[0].length+1)*scale;}}
 function building(x,z,w,d,h){
  // Authored facade families: curtain wall, carved sandstone, terracotta and ribbed modern tower.
  let style=Math.abs(Math.round(x/11+z/17))%4,seedColor=col(['32637e','c6af89','a36a4f','72818a'][style]),trim=col(['8caebc','e4d1ad','d6b790','b7c1bb'][style]),dark=col('202c36'),glass=col(['25536b','2b4a59','2d4a56','295a74'][style]);
  boxes.push([x-w/2,z-d/2,x+w/2,z+d/2]);
  let sx=Math.min(h*.7,32),sz=-Math.min(h*.54,27),a=[x-w/2,.042,z-d/2],b=[x+w/2,.042,z-d/2],c=[x+w/2,.042,z+d/2],sh=p=>[p[0]+sx,p[1],p[2]+sz];shade.quad(a,b,sh(b),sh(a),dark,-.22);shade.quad(b,c,sh(c),sh(b),dark,-.22);
  let baseH=4.25,top=h-1.1;
  m.box(x,baseH/2,z,w,baseH,d,dark,.3);
  m.box(x,(top+baseH)/2,z,w-.35,top-baseH,d-.35,seedColor,3);
  m.box(x,baseH,z,w+.45,.30,d+.45,trim,.32);
  // Multiple roof silhouettes, parapets, mechanical penthouses and glass crown.
  for(let side of [-1,1]){m.box(x+side*(w/2-.18),top+.43,z,.24,.86,d,trim,.3);m.box(x,top+.43,z+side*(d/2-.18),w,.86,.24,trim,.3);}
  let crown=style===0?3.1:style===3?2.0:1.2;
  m.box(x,top+crown/2,z,w*(style===0?.75:.55),crown,d*.60,style===0?glass:trim,.65);
  if(style===0||style===3){m.box(x,top+crown+.25,z,w*.78,.25,d*.64,trim,.55);if(h>35)m.tube([x,top+crown,z],[x,top+crown+6,z],.12,.035,trim,8);}
  if(style===1||style===2){for(let u of [-.25,.25])m.box(x+u*w,top+.62,z,.8,1.24,1.0,col('72828a'),.2);}
  let floors=Math.max(1,Math.floor((top-baseH)/3.35)),fh=(top-baseH)/floors;
  // One planar geometry builder for all four faces; depth is outward from original footprint.
  function face(side,axis,u,y,depth){return axis===0?[x+u,y,z+side*(d/2-.175+depth)]:[x+side*(w/2-.175+depth),y,z+u];}
  function panel(mesh,side,axis,u,y,ww,hh,depth,c,g=0){let a=face(side,axis,u-ww/2,y-hh/2,depth),b=face(side,axis,u+ww/2,y-hh/2,depth),d=face(side,axis,u+ww/2,y+hh/2,depth),e=face(side,axis,u-ww/2,y+hh/2,depth);if(side*(axis===0?1:-1)>0)mesh.quad(a,b,d,e,c,g);else mesh.quad(b,a,e,d,c,g);}
  function bar(mesh,side,axis,u,y,ww,hh,depth,thick,c,g=0){if(thick<=.30&&depth<=.40){panel(mesh,side,axis,u,y,ww,hh,depth+thick*.5,c,g);return;}let q=face(side,axis,u,y,depth);mesh.box(...q,axis===0?ww:thick,hh,axis===0?thick:ww,c,g);}
  for(let axis=0;axis<2;axis++)for(let side of [-1,1]){
   let span=axis===0?w:d,bays=Math.max(3,Math.round(span/(style===0?2.25:3.0))),bay=span/bays;
   for(let f=0;f<floors;f++){
    let y=baseH+fh*(f+.5);
    if(style===0||style===3){
     for(let i=0;i<bays;i++){let u=-span/2+(i+.5)*bay,t=(i*19+f*13+Math.round(x))%9,cc=col(t===0?'92aeb7':t===1?'34506b':t===2?'537d97':'27506a');
      panel(detail,side,axis,u,y+.16,bay-.15,fh-.53,.03,cc,.89);
      panel(detail,side,axis,u,y-fh*.36,bay-.12,.37,.04,col('253948'),.44);
     }
     bar(m,side,axis,0,y-fh/2,span-.3,.13,.13,.15,trim,.5);
    }else{
     for(let i=0;i<bays;i++){let u=-span/2+(i+.5)*bay,ww=bay*.69,hh=fh*.69;
      panel(detail,side,axis,u,y,ww+.17,hh+.18,.02,trim,.35);panel(detail,side,axis,u,y,ww,hh,.045,glass,.86);
      panel(detail,side,axis,u-.04,y,.07,hh,.055,trim,.5);panel(detail,side,axis,u,y+.08,ww,.07,.055,trim,.4);
      bar(detail,side,axis,u,y-hh*.5-.13,ww+.22,.12,.22,.38,trim,.2);
      if(style===2&&f%2===1){bar(detail,side,axis,u,y-hh*.5-.22,ww+.55,.16,.5,.97,trim,.27);bar(detail,side,axis,u,y-hh*.5+.16,ww+.55,.50,.94,.065,col('385b62'),.75);}
     }
     if(f%3===0)bar(m,side,axis,0,y-fh/2,span+.10,.20,.16,.36,trim,.25);
    }
   }
   if(style===0||style===3)for(let j=0;j<=bays;j++){let u=-span/2+j*bay;bar(m,side,axis,u,(baseH+top)/2,.10,top-baseH,.14,.23,trim,.55);}
   // Street-level glass portals, illuminated signs, generous shade canopies and mullions.
   let shopN=Math.max(2,Math.floor(span/4.7)),ss=span/shopN;
   for(let i=0;i<shopN;i++){
    let u=-span/2+(i+.5)*ss,accent=col(['1c4b51','874032','a38b54','243958'][(i+style)%4]);
    panel(detail,side,axis,u,1.72,ss-.35,2.92,.20,col('182a36'),.6);
    for(let q of [-.26,0,.26]){panel(detail,side,axis,u+ss*q,1.75,ss*.23,2.60,.22,col(q===0?'789a9b':'426679'),.83);bar(detail,side,axis,u+ss*(q+.125),1.75,.055,2.72,.26,.08,trim,.4);}
    panel(detail,side,axis,u,3.50,ss-.18,.70,.24,accent,.33);
    bar(detail,side,axis,u,2.85,ss-.16,.15,.67,.95,accent,.3);
    bar(detail,side,axis,u,2.77,ss-.20,.035,1.14,.025,col('fff0c4'),1.18);
    let name=['CAFE','HOTEL','BISTRO','METRO','ATELIER'][((i+style)%5)];
    if(axis===0){let q=face(side,axis,u,3.5,.26);sign(name,q[0],q[1],q[2],side);}
    else {let prev=detail.a.length;sign(name,0,3.5,0.0,side);for(let j=prev;j<detail.a.length;j+=10){let px=detail.a[j],pz=detail.a[j+2],q=face(side,axis,u+px,detail.a[j+1],.27);detail.a[j]=q[0];detail.a[j+2]=q[2];let nx=detail.a[j+3],nz=detail.a[j+5];detail.a[j+3]=nz;detail.a[j+5]=-nx;}}
   }
  }
 }
 function palm(x,z,h){if(Math.abs(x)<175&&Math.abs(z)<175)boxes.push([x-.25,z-.25,x+.25,z+.25]);let bark=col('8c7354');for(let i=0;i<7;i++){let t=i/7,u=(i+1)/7;m.tube([x+.42*t*t,.15+(h-.15)*t,z+.2*t],[x+.42*u*u,.15+(h-.15)*u,z+.2*u],.21-.10*t,.21-.10*u,bark,6);}
 for(let i=0;i<9;i++){let t=i*Math.PI*2/9+rnd()*.22,dx=Math.cos(t),dz=Math.sin(t),len=2.9+rnd()*.9;let prev=[x+.42,h,z+.2];let pa=prev,pb=prev;for(let j=1;j<=7;j++){let u=j/7,pt=[x+.42+dx*len*u,h+Math.sin(u*Math.PI)*.75-u*u*1.5,z+.2+dz*len*u],w=.44*Math.sin(Math.PI*u)+.025,leaf=col(i%2?'397e38':'6b9d40');let a=[pt[0]-dz*w,pt[1]-.13,pt[2]+dx*w],b=[pt[0]+dz*w,pt[1]-.13,pt[2]-dx*w];m.quad(pa,a,pt,prev,leaf);m.quad(prev,pt,b,pb,col('2c6a39'));for(let side of [-1,1]){let reach=.55*Math.sin(Math.PI*u)+.13,end=[pt[0]-dx*.27-dz*side*reach,pt[1]-.27,pt[2]-dz*.27+dx*side*reach],root=[pt[0]+dx*.13,pt[1],pt[2]+dz*.13];detail.tri(root,end,[pt[0]-dx*.19,pt[1]-.08,pt[2]-dz*.19],col(side>0?'42833b':'2c663b'));}prev=pt;pa=a;pb=b;}}
 }
 function shrub(x,z){let a=col('4d7738'),b=col('769342');for(let k=0;k<3;k++){let t=k*Math.PI*2/3;m.tube([x+.55*Math.cos(t),.25,z+.55*Math.sin(t)],[x+.55*Math.cos(t),.83,z+.55*Math.sin(t)],.50,.32,k%2?a:b,5);}}
 function lamp(x,z){boxes.push([x-.12,z-.12,x+.12,z+.12]);m.tube([x,.18,z],[x,6.2,z],.078,.078,col('566570'),6);m.tube([x,6.2,z],[x+.85,6.35,z],.055,.055,col('566570'),6);m.box(x+.85,6.32,z,.65,.16,.31,col('e1e4c7'));}
 const base=m,baseDetail=detail;for(let i=0;i<4;i++)for(let j=0;j<4;j++){m=new Mesh();detail=new Mesh();let x=coords[i]+35,z=coords[j]+35;m.box(x,.05,z,70-ROAD_W-.2,.27,70-ROAD_W-.2,walk);for(let t=-18;t<=18;t+=3){detail.flat(x+t,.19,z-19.2,.035,3.7,col('968e80'));detail.flat(x+t,.19,z+19.2,.035,3.7,col('968e80'));detail.flat(x-19.2,.19,z+t,3.7,.035,col('968e80'));detail.flat(x+19.2,.19,z+t,3.7,.035,col('968e80'));}m.box(x,.19,z,33.5,.12,33.5,col('8a9387'));let park=(i===2&&j===2)||(i===3&&j===0);if(park){boxes.push([x-4.7,z-4.7,x+4.7,z+4.7]);m.flat(x,.265,z,30,30,col('6d9b58'));m.flat(x,.28,z,5,30,walk);m.flat(x,.281,z,30,5,walk);m.tube([x,.25,z],[x,.7,z],4.7,4.7,col('c6ccc9'),24);m.tube([x,.71,z],[x,.75,z],4.15,4.15,col('4e9eb6'),24);m.tube([x,.75,z],[x,3.7,z],.25,.13,col('b0c6cc'),10);m.tube([x,1.8,z],[x,1.95,z],1.75,1.75,col('b9c1b9'),24);m.tube([x,1.96,z],[x,2,z],1.60,1.60,col('56a9bd'),24,.75);for(let k=0;k<12;k++){let a=k*Math.PI/6;m.tube([x+1.6*Math.cos(a),2,z+1.6*Math.sin(a)],[x+3.1*Math.cos(a),.78,z+3.1*Math.sin(a)],.025,.032,col('b8e9ef'),4,1.04);}for(let a of [-12,12])for(let b of [-12,12])palm(x+a,z+b,6.2);}else{let h=16+rnd()*28+(i===1&&j===1?30:0);building(x-9.6,z,14.6,32,h);building(x+9.6,z-8.6,14.6,15,12+rnd()*29);building(x+9.6,z+8.6,14.6,15,11+rnd()*22);}
 for(let s of [-1,1]){palm(x+s*19.2,z-18,5.8+rnd()*1.9);palm(x+s*19.2,z+18,5.8+rnd()*1.9);lamp(x+s*19.2,z);for(let a of [-10,10]){m.box(x+s*19,.34,z+a,1.5,.36,2.6,col('b6b3a4'));shrub(x+s*19,z+a);if(a<0){m.box(x+s*19,.66,z+a+3,1.5,.10,.45,col('946947'));for(let q of [-.58,.58])m.box(x+s*19+q,.43,z+a+3,.08,.45,.35,col('45535b'));}}}chunks.push({x,z,mesh:m,detail});}m=base;detail=baseDetail;
 // Waterfront beyond the visible barrier; promenade and marina silhouettes.
 m.box(188,.06,0,14,.4,360,col('c9bba0'));for(let z=-160;z<=160;z+=20){palm(187,z,7);m.box(200,.12,z,12,.3,2.5,col('c0a389'));}
 for(let z=-145;z<150;z+=38){m.box(213,.16,z,22,.35,2.2,col('9e8d78'));m.box(216,.45,z+3,10,.65,2.8,col('e0e4e2'));m.box(216,1.1,z+3,4,.65,2.3,col('526f80'),.4);}
 for(let i=0;i<19;i++){let x=-240+i*24,z=-223-rnd()*35,h=22+rnd()*75;m.box(x,h/2,z,17,h,16,col('809da9'));m.box(x,h,z,11,3,10,col('728b9b'));}
 return {mesh:m,detail,boxes,chunks,shade};
 }
 function visible(chunk,eye,at,quality,aspect=16/9,fov=Math.PI/3){let dx=chunk.x-eye[0],dz=chunk.z-eye[2],d=Math.hypot(dx,dz),fx=at[0]-eye[0],fz=at[2]-eye[2],n=Math.hypot(fx,fz)||1,radius=42;if(d>quality.far+radius)return false;if(d<=radius)return true;let half=Math.atan(Math.tan(fov/2)*aspect)+.12;let angular=Math.asin(Math.min(1,radius/d));return (dx*fx+dz*fz)/(n*d)>=Math.cos(Math.min(Math.PI,half+angular));}
 return {create,visible};
})();



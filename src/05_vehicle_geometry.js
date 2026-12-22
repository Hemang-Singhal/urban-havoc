// URBAN HAVOC v0.06 — Sculpted Hero CITY TAXI GT with Hermite curved panels,
// illuminated TAXI sign, angular LED headlights, red tailbar, custom paint & wheel styles.
const Taxi=(()=>{
 const {C,Mesh}=G;
 const black=C('11161c'),glass=C('234056'),chrome=C('dce6ee'),red=C('ff2238'),white=C('eafaff'),leather=C('8c1b22'),leatherHi=C('b3262e');
 const glyph={
  T:['11111','00100','00100','00100','00100','00100','00100'],
  A:['01110','10001','10001','11111','10001','10001','10001'],
  X:['10001','10001','01010','00100','01010','10001','10001'],
  I:['111','010','010','010','010','010','111'],
  U:['10001','10001','10001','10001','10001','10001','01110'],
  H:['10001','10001','10001','11111','10001','10001','10001'],
  '2':['11110','00001','00001','01110','10000','10000','11111'],
  '0':['01110','10001','10001','10001','10001','10001','01110'],
  '6':['01110','10000','10000','11110','10001','10001','01110']
 };
 function text(m,str,y,z,scale,c,front=false,gloss=1.2){
  let w=0;for(let a of str)w+=(glyph[a]?.[0].length||3)+1;
  let x=-(w-1)*scale/2;
  for(let a of str){
   let rows=glyph[a];if(!rows){x+=3*scale;continue;}
   rows.forEach((r,i)=>[...r].forEach((v,j)=>{
    if(v==='1')m.box((front?-1:1)*(x+j*scale),y+(3-i)*scale,z,scale*.92,scale*.92,.010,c,gloss);
   }));
   x+=(rows[0].length+1)*scale;
  }
 }
 const stations=[
  [-2.42,.88,.66,.27],[-2.32,.97,.78,.24],[-2.02,1.01,.88,.24],[-1.58,1.02,.94,.24],
  [-1.18,1.01,.93,.24],[-.80,.99,.94,.24],[0,.97,.93,.24],[.82,1.00,.95,.24],
  [1.38,1.03,.96,.24],[1.88,1.02,.96,.25],[2.22,.99,.92,.27],[2.38,.94,.86,.30],[2.44,.88,.76,.33]
 ];
 function profile(rows,z){
  let i=0;while(i<rows.length-2&&z>rows[i+1][0])i++;
  let a=rows[i],b=rows[i+1],span=b[0]-a[0],t=Math.max(0,Math.min(1,(z-a[0])/span));
  return a.slice(1).map((x,j)=>{
   let y=b[j+1],d=(y-x)/span,prev=rows[Math.max(0,i-1)],next=rows[Math.min(rows.length-1,i+2)];
   let d0=i?(x-prev[j+1])/(a[0]-prev[0]):d,d1=i<rows.length-2?(next[j+1]-y)/(next[0]-b[0]):d;
   let m0=d*d0>0?2*d*d0/(d+d0):0,m1=d*d1>0?2*d*d1/(d+d1):0,t2=t*t,t3=t2*t;
   return (2*t3-3*t2+1)*x+(t3-2*t2+t)*span*m0+(-2*t3+3*t2)*y+(t3-t2)*span*m1;
  });
 }
 function interp(z){return profile(stations,z);}
 const norm=(x,y,z)=>{let l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l];};

 function body(paintHex='f7b60a'){
  const gold=C(paintHex||'f7b60a');
  let m=new Mesh();
  let zs=[...new Set([...stations.map(a=>a[0]),...Array.from({length:55},(_,i)=>-2.42+4.86*i/54),...[-1.35,1.39].flatMap(a=>Array.from({length:17},(_,i)=>a+.48*Math.cos(i*Math.PI/16)))])].sort((a,b)=>a-b);
  function shellPoint(z,a){
   z=Math.max(-2.42,Math.min(2.44,z));
   let [w,t,b]=interp(z),arch=b;
   for(let c of [-1.35,1.39]){let d=Math.abs(z-c);if(d<.48)arch=Math.max(arch,.386+Math.sqrt(.48*.48-d*d));}
   let side=Math.cos(a),up=Math.max(0,Math.sin(a));
   // Open convertible cabin recess between z=-0.88 and z=0.86
   let topY=t;
   if(z>-0.92&&z<0.88&&Math.abs(side)<0.78){
    let openF=Math.min(1,Math.min((z+0.92)/0.14,(0.88-z)/0.14))*Math.min(1,(0.78-Math.abs(side))/0.14);
    topY=t-openF*0.34;
   }
   // Signature flared California tailfins on rear quarter panels (z > 0.75)
   let fin=0;
   if(z>0.75&&Math.abs(side)>0.68&&up>0.35){
    let fz=Math.min(1,(z-0.75)/1.45),fs=Math.max(0,1-Math.abs(Math.abs(side)-0.88)/0.18);
    fin=fz*fs*0.21;
   }
   return [w*Math.sign(side)*Math.pow(Math.abs(side),.74),arch+(topY+fin-arch)*Math.pow(up,.56),z];
  }
  function ring(z){
   let pts=[],ns=[];
   for(let j=0;j<=18;j++){
    let a=Math.PI*j/18,P=shellPoint(z,a),L=shellPoint(z,Math.max(0,a-.012)),R=shellPoint(z,Math.min(Math.PI,a+.012));
    let F=shellPoint(z-.012,a),B=shellPoint(z+.012,a),u=R.map((v,k)=>v-L[k]),v=B.map((v,k)=>v-F[k]);
    pts.push(P);ns.push(norm(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]));
   }
   return {pts,ns};
  }
  let rings=zs.map(ring);
  for(let i=0;i<zs.length-1;i++){
   let a=rings[i],b=rings[i+1];
   for(let j=0;j<18;j++){
    let isCabin=zs[i]>-0.86&&zs[i+1]<0.84&&j>=3&&j<=14;
    let col=isCabin?leather:gold,gls=isCabin?0.24:0.91;
    m.smooth(a.pts[j],b.pts[j],b.pts[j+1],a.ns[j],b.ns[j],b.ns[j+1],col,gls);
    m.smooth(a.pts[j],b.pts[j+1],a.pts[j+1],a.ns[j],b.ns[j+1],a.ns[j+1],col,gls);
   }
  }
  // Closed nose & rear tail deck
  for(let z of [-2.42,2.44]){
   let a=ring(z);
   for(let j=0;j<18;j++){let n=[0,0,Math.sign(z)];m.smooth([0,.46,z],a.pts[j],a.pts[j+1],n,n,n,z>0?black:gold,z>0?.32:.88);}
  }
  // Sculpted Hood Power Bulge & Chrome Hood Trim
  m.box(0,.96,-1.60,.52,.07,1.22,gold,.91);
  m.tube([0,1.00,-2.22],[0,1.00,-1.04],.014,.014,chrome,6,.98);

  // Plush Crimson Leather Convertible Interior: Front Split Seats, Rear Bench, Console & Folded Soft-Top Boot
  m.box(0,.56,0.02,1.52,.10,1.62,black,.18);
  // Front seats (driver & passenger)
  for(let sx of [-.38,.38]){
   m.box(sx,.68,-.18,.62,.16,.52,leatherHi,.26);
   m.box(sx,.95,.05,.62,.46,.14,leather,.24);
   m.box(sx,1.16,.06,.58,.10,.12,leatherHi,.28);
  }
  // Rear bench seat
  m.box(0,.70,.50,1.46,.16,.46,leatherHi,.26);
  m.box(0,.96,.72,1.46,.42,.15,leather,.24);
  // Black folded convertible soft-top vinyl boot behind rear seats
  m.box(0,1.04,.94,1.62,.18,.34,C('161a20'),.32);
  for(let s of [-1,1])m.tube([s*.78,1.02,.76],[s*.78,1.02,1.08],.09,.09,C('161a20'),8,.32);
  // Dashboard, instrument hood, chrome-ringed steering wheel & shifter
  m.box(0,.96,-.84,1.64,.24,.34,C('1b2027'),.38);
  m.box(-.38,1.04,-.82,.48,.11,.22,leather,.28);
  m.tube([-.38,.94,-.76],[-.38,1.07,-.50],.028,.024,chrome,6,.98);
  for(let i=0;i<14;i++){
   let a=i*Math.PI/7,b=(i+1)*Math.PI/7;
   m.tube([-.38+Math.cos(a)*.17,1.09+Math.sin(a)*.16,-.49],[-.38+Math.cos(b)*.17,1.09+Math.sin(b)*.16,-.49],.017,.017,black,5,.45);
  }
  m.tube([-.38,1.09,-.49],[-.52,1.09,-.49],.012,.012,chrome,5,.98);
  m.tube([-.38,1.09,-.49],[-.24,1.09,-.49],.012,.012,chrome,5,.98);

  // Raked Chrome-Framed Convertible Windshield + Rearview Mirror + Glowing TAXI Sign
  const wL=[-.82,1.00,-.94],wR=[.82,1.00,-.94],wTL=[-.74,1.42,-.54],wTR=[.74,1.42,-.54];
  m.quad(wL,wR,wTR,wTL,glass,.96);
  m.quad(wR,wL,wTL,wTR,glass,.96);
  m.tube(wL,wTL,.034,.030,chrome,8,.98);m.tube(wR,wTR,.034,.030,chrome,8,.98);
  m.tube(wTL,wTR,.030,.030,chrome,8,.98);m.tube(wL,wR,.028,.028,chrome,8,.98);
  m.box(0,1.33,-.61,.20,.06,.04,black,.4);






  // Side Checkered Taxi Stripe, Chrome Beltline Molding, Handles & Wing Mirrors
  for(let s of [-1,1]){
   m.box(s*.91,.28,0,.14,.10,1.88,chrome,.98);
   // Chrome side trim molding running from nose to tailfin
   m.tube([s*.98,.84,-2.15],[s*1.01,.88,2.22],.020,.020,chrome,6,.98);
   // Sharp Black & White Checkered Taxi Band along the doors
   for(let i=0;i<18;i++)for(let j=0;j<2;j++){
    let z=-1.12+i*.132,y=.67+j*.078,w=interp(z)[0];
    let chkCol=((i+j)%2===0)?black:C('f4f6f8');
    m.box(s*(w*.97+.012),y,z,.026,.076,.130,chkCol,.25);
   }
   for(let z of [-.42,.48]){let w=interp(z)[0];m.box(s*(w*.95+.018),.88,z,.032,.032,.17,chrome,.98);}
   // Chrome vintage wing mirrors
   m.tube([s*.84,.98,-.84],[s*1.06,1.04,-.82],.024,.024,chrome,6,.98);
   m.box(s*1.07,1.05,-.82,.19,.10,.12,chrome,.98);
  }

  // Mirror-Chrome Wrap-Around Front Bumper + Classic Chrome Grille + Quad Headlights
  m.box(0,.34,-2.48,2.04,.16,.20,chrome,.98);
  for(let s of [-1,1]){
   m.box(s*1.01,.34,-2.32,.14,.15,.36,chrome,.98);
   m.box(s*.56,.37,-2.57,.11,.22,.08,chrome,.98); // bumper over-riders
  }
  m.box(0,.56,-2.44,1.62,.24,.06,black,.30);
  for(let i=0;i<4;i++)m.box(0,.47+i*.056,-2.46,1.56,.016,.03,chrome,.98);
  for(let s of [-1,1])for(let ox of [.54,.78]){
   m.tube([s*ox,.60,-2.42],[s*ox,.60,-2.48],.105,.105,chrome,12,.98);
   m.tube([s*ox,.60,-2.46],[s*ox,.60,-2.49],.085,.085,white,12,1.65);
  }

  // ICONIC REAR END (Matching Reference Images):
  // Mirror-Chrome Sculpted Wrap-Around Rear Bumper + 6 Recessed Ruby-Red Taillights + UH 2026 Plate!
  m.box(0,.35,2.50,2.06,.17,.22,chrome,.98);
  for(let s of [-1,1]){
   m.box(s*1.02,.35,2.34,.14,.16,.38,chrome,.98);
   m.box(s*.52,.39,2.59,.10,.22,.08,chrome,.98); // chrome bumperettes
   // Twin chrome dual exhaust tips
   m.tube([s*.62,.23,2.35],[s*.62,.23,2.56],.048,.048,chrome,10,.98);
   m.tube([s*.75,.23,2.35],[s*.75,.23,2.56],.048,.048,chrome,10,.98);
  }
  // Black ribbed rear tail fascia panel spanning full width
  m.box(0,.62,2.44,1.88,.28,.06,black,.38);
  m.box(0,.76,2.46,1.92,.032,.07,chrome,.98);
  m.box(0,.48,2.46,1.92,.032,.07,chrome,.98);
  for(let k=-6;k<=6;k++)m.box(k*.04,.62,2.465,.012,.22,.02,chrome,.96);
  // 6 Recessed Ruby-Red Taillight Pods (3 Left, 3 Right) with Bright Chrome Bezels
  for(let s of [-1,1])for(let ox of [.44,.66,.86]){
   m.box(s*ox,.62,2.46,.18,.18,.05,chrome,.98);
   m.box(s*ox,.62,2.475,.14,.14,.04,black,.35);
   m.box(s*ox,.62,2.488,.11,.11,.025,red,1.72);
  }
  // Readable Crisp License Plate "UH 2026"
  m.box(0,.34,2.615,.44,.19,.022,C('eff4f8'),.55);
  m.box(0,.415,2.625,.42,.032,.010,C('1b4c88'),.45);
  text(m,'UH2026',.32,2.630,.014,C('16263d'),false,0.2);
  const roof=[[-.55,.75,1.43],[-.25,.76,1.52],[.48,.75,1.51],[.76,.74,1.44],[1.32,.85,1.02]];
  for(let j=1;j<roof.length;j++){
   let [z0,w0,h0]=roof[j-1],[z1,w1,h1]=roof[j];
   m.quad([-w0,h0,z0],[w0,h0,z0],[w1,h1,z1],[-w1,h1,z1],j===4?glass:black,.96);
   for(let side of [-1,1])m.tube([side*w0,h0,z0],[side*w1,h1,z1],.045,.045,gold,7,.94);
  }
  for(let side of [-1,1]){
   m.tube([side*.75,1.5,.28],[side*.9,.94,.36],.04,.06,black,6,.9);
   m.tube([side*.74,1.43,.76],[side*.94,.89,1.09],.08,.14,gold,8,.9);
   m.box(side*.62,1.04,2.11,.07,.21,.13,black,.76);
   m.tube([side*.87,.27,2.51],[side*.87,.27,2.65],.084,.08,chrome,12,.98);
   m.tube([side*.87,.27,2.65],[side*.87,.27,2.66],.065,.065,black,12,.21);
   m.box(side*.64,.77,2.48,.65,.036,.029,red,1.8);
  }
  m.box(0,1.15,2.11,1.87,.047,.21,black,.89);
  m.box(0,1.14,2.224,.76,.032,.022,red,1.7);
  m.box(0,1.55,0,.94,.07,.32,black,.45);m.box(0,1.70,0,.83,.24,.26,C('ffce26'),1.32);
  text(m,'TAXI',1.70,.137,.032,black,false,.1);text(m,'TAXI',1.70,-.137,.032,black,true,.1);
  return m;
 }

 // Sculpted Animated Driver (Hawaiian Coastal Red/White Shirt) & Fare Passenger for Convertible Cabin
 function driverMesh(){
  let m=new Mesh(),skin=C('cc956e'),shirt=C('cc2936'),shirtHi=C('f2e8e4'),hair=C('231c18'),shades=C('10151c');
  // Torso seated in left driver bucket (-0.38, 0.78, -0.10)
  m.box(-.38,1.02,-.06,.40,.46,.22,shirt,.18);
  // Patterned Hawaiian floral patches on back/shoulders
  m.box(-.46,1.08,.055,.14,.14,.02,shirtHi,.16);m.box(-.30,.96,.055,.16,.12,.02,shirtHi,.16);
  m.box(-.36,1.16,.055,.12,.09,.02,C('f5c242'),.16);
  // Neck, head, hair & sunglasses
  m.tube([-.38,1.24,-.06],[-.38,1.34,-.07],.065,.060,skin,10,.18);
  m.tube([-.38,1.33,-.07],[-.38,1.53,-.07],.115,.105,skin,12,.18);
  m.box(-.38,1.51,-.04,.22,.13,.22,hair,.20);
  m.box(-.38,1.43,-.17,.19,.055,.04,shades,.92);
  // Left arm reaching out toward door/wheel + Right arm gripping steering wheel
  m.tube([-.58,1.18,-.06],[-.68,1.06,-.30],.07,.06,shirt,7,.18);
  m.tube([-.68,1.06,-.30],[-.52,1.09,-.48],.055,.048,skin,7,.18);
  m.tube([-.18,1.18,-.06],[-.16,1.08,-.30],.07,.06,shirt,7,.18);
  m.tube([-.16,1.08,-.30],[-.24,1.09,-.48],.055,.048,skin,7,.18);
  return m;
 }

 function farePassengerMesh(){
  let m=new Mesh(),skin=C('b87d56'),shirt=C('1c6ca8'),hair=C('1c1918');
  m.box(.26,1.04,.54,.38,.44,.22,shirt,.18);
  m.tube([.26,1.26,.54],[.26,1.52,.52],.11,.10,skin,10,.18);
  m.box(.26,1.50,.55,.21,.12,.21,hair,.20);
  m.tube([.44,1.18,.54],[.54,1.04,.30],.065,.055,shirt,6,.18);
  m.tube([.08,1.18,.54],[.02,1.04,.30],.065,.055,shirt,6,.18);
  return m;
 }

 const WHEEL_STYLES=[
  {id:'chrome',  name:'Chrome Classic',  spoke:'dce6ee', rim:'eef4f8', lip:'ffffff'},
  {id:'stealth', name:'Stealth Black',   spoke:'252c35', rim:'8899a5', lip:'b1c1cb'},
  {id:'gold',    name:'Gold Motorsport', spoke:'d49a1a', rim:'ffc838', lip:'ffe580'},
  {id:'cyan',    name:'Cyber Cyan Rim',  spoke:'1c2834', rim:'00d9ff', lip:'66f0ff'}
 ];

 function wheel(n=30,styleIdx=0){
  let st=WHEEL_STYLES[styleIdx]||WHEEL_STYLES[0];
  let m=new Mesh(),spCol=C(st.spoke),rimCol=C(st.rim),lipCol=C(st.lip),rimGloss=styleIdx===3?1.45:0.98;
  let profile=[[-.155,.29],[-.164,.345],[-.133,.382],[-.096,.39],[.096,.39],[.133,.382],[.164,.345],[.155,.29]];
  for(let i=0;i<profile.length-1;i++){
   let [x,r]=profile[i],[y,s]=profile[i+1];
   for(let j=0;j<n;j++){
    let a=j*2*Math.PI/n,b=(j+1)*2*Math.PI/n,p=(x,r,t)=>[x,r*Math.cos(t),r*Math.sin(t)];
    let na=norm((r-s)*3,Math.cos(a),Math.sin(a)),nb=norm((r-s)*3,Math.cos(b),Math.sin(b));
    m.smooth(p(x,r,a),p(y,s,a),p(y,s,b),na,na,nb,C('17191d'),.10);
    m.smooth(p(x,r,a),p(y,s,b),p(x,r,b),na,nb,nb,C('17191d'),.10);
   }
  }
  for(let s of [-1,1]){
   if(n>=20)for(let j=0;j<18;j++){
    let a=j*Math.PI/9;
    m.tube([s*.156,.21*Math.cos(a),.21*Math.sin(a)],[s*.158,.21*Math.cos(a),.21*Math.sin(a)],.012,.012,C('3b4248'),4,.45);
   }
   m.tube([s*.12,0,0],[s*.13,0,0],.25,.25,C('73787a'),n,.65);
   m.box(s*.14,.14,-.14,.04,.11,.08,C('e62835'),.65);
   m.tube([s*.15,0,0],[s*.155,0,0],.28,.28,black,n,.42);
   for(let i=0;i<10;i++){
    let a=i*Math.PI/5;
    let p=[s*.17,.07*Math.cos(a),.07*Math.sin(a)],q=[s*.17,.265*Math.cos(a+.16),.265*Math.sin(a+.16)];
    m.tube(p,q,.022,.037,spCol,6,rimGloss);
    m.tube([s*.177,p[1],p[2]],[s*.177,q[1],q[2]],.008,.012,lipCol,5,rimGloss);
   }
   for(let j=0;j<n;j++){
    let a=j*2*Math.PI/n,b=(j+1)*2*Math.PI/n;
    const p=(r,t)=>[s*.169,r*Math.cos(t),r*Math.sin(t)];
    m.quad(p(.272,a),p(.288,a),p(.288,b),p(.272,b),rimCol,rimGloss);
   }
   m.tube([s*.16,0,0],[s*.19,0,0],.079,.079,black,14,.6);
   m.tube([s*.192,0,0],[s*.195,0,0],.036,.036,chrome,10,.98);
  }
  return m;
 }

 function shadow(){
  let m=new Mesh();
  for(let j=0;j<4;j++){
   let a=1.04+j*.14,b=2.24+j*.15;
   for(let i=0;i<36;i++){
    let t=i*Math.PI/18,u=(i+1)*Math.PI/18;
    m.tri([0,.049+j*.0002,0],[Math.cos(u)*a,.049+j*.0002,Math.sin(u)*b],[Math.cos(t)*a,.049+j*.0002,Math.sin(t)*b],black,-.11);
   }
  }
  return m;
 }
 function rx(a){let c=Math.cos(a),s=Math.sin(a);return new Float32Array([1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1]);}
 function shotgun(){
  let m=new Mesh(),skin=C('d9a47f'),jacket=C('2e8b57'),hair=C('1b1b1f');
  m.box(.38,1.02,-.06,.38,.46,.22,jacket,.2);m.tube([.38,1.25,-.06],[.38,1.51,-.07],.11,.10,skin,10,.2);
  m.box(.38,1.49,-.04,.21,.12,.21,hair,.15);
  m.tube([.20,1.16,-.06],[.26,1.02,-.42],.05,.045,jacket,7,.1);m.tube([.56,1.16,-.06],[.50,1.02,-.42],.05,.045,jacket,7,.1);
  return m;
 }
 return {body,driverMesh,farePassengerMesh,shotgun,wheel,shadow,rx,WHEEL_STYLES};
})();
if(typeof module!=='undefined')module.exports=Taxi;



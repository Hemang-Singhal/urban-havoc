// URBAN HAVOC v1.2 — Crisp Native-MSAA Semi-Realistic WebGL2 Renderer
// Preserves the razor-sharp hardware MSAA, rich metallic gold paint, deep asphalt contrast,
// and 60 FPS efficiency of v0.20/v0.15, upgraded with twin Xenon headlights, brake/nitro
// tail glow, night streetlamp pools, police strobes, subtle clearcoat, studio garage
// reflections, and optional zero-washout PCF dynamic shadows.
const G=(()=>{
 const C=h=>[parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255];
 const sub=(a,b)=>a.map((x,i)=>x-b[i]);
 const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const norm=a=>{let n=Math.hypot(...a)||1;return a.map(x=>x/n);};

 class Mesh{
  constructor(){this.a=[];}
  tri(a,b,c,col,gloss=0){const n=norm(cross(sub(b,a),sub(c,a)));for(const p of [a,b,c])this.a.push(...p,...n,...col,gloss);}
  smooth(a,b,c,na,nb,nc,col,g=0){for(const [p,n] of [[a,na],[b,nb],[c,nc]])this.a.push(...p,...n,...col,g);}
  plane(a,b,c,d,col,g=0){this.quad(a,b,c,d,col,g);}
  quad(a,b,c,d,col,g=0){this.tri(a,b,c,col,g);this.tri(a,c,d,col,g);}
  box(x,y,z,w,h,d,col,g=0){
   let X=x-w/2,U=x+w/2,Y=y-h/2,V=y+h/2,Z=z-d/2,W=z+d/2;
   let a=[X,Y,Z],b=[U,Y,Z],c=[U,V,Z],e=[X,V,Z],f=[X,Y,W],i=[U,Y,W],j=[U,V,W],k=[X,V,W];
   this.quad(b,a,e,c,col,g);this.quad(f,i,j,k,col,g);
   this.quad(a,f,k,e,col,g);this.quad(i,b,c,j,col,g);
   this.quad(e,k,j,c,col,g);this.quad(a,b,i,f,col,g);
  }
  flat(x,y,z,w,d,col,g=0){this.quad([x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],col,g);}
  tube(a,b,r1,r2,col,n=12,g=0){
   let v=norm(sub(b,a)),u=norm(cross(v,Math.abs(v[1])>.9?[1,0,0]:[0,1,0])),w=cross(v,u);
   const p=(o,r,t)=>o.map((x,i)=>x+r*(u[i]*Math.cos(t)+w[i]*Math.sin(t)));
   for(let i=0;i<n;i++){
    let t=i*2*Math.PI/n,s=(i+1)*2*Math.PI/n,A=p(a,r1,t),B=p(a,r1,s),C=p(b,r2,s),D=p(b,r2,t);
    this.quad(A,B,C,D,col,g);this.tri(a,B,A,col,g);this.tri(b,D,C,col,g);
   }
  }
  upload(gl){
   let vao=gl.createVertexArray(),buf=gl.createBuffer();
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.a),gl.STATIC_DRAW);
   for(let [i,size,off] of [[0,3,0],[1,3,12],[2,3,24],[3,1,36]]){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,40,off);
   }
   gl.bindVertexArray(null);
   return {vao,buf,count:this.a.length/10};
  }
 }

 const model=(x=0,y=0,z=0,a=0)=>{let c=Math.cos(a),s=Math.sin(a);return new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,x,y,z,1]);};
 const rx=a=>{let c=Math.cos(a),s=Math.sin(a);return new Float32Array([1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1]);};
 const rz=a=>{let c=Math.cos(a),s=Math.sin(a);return new Float32Array([c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1]);};
 function look(eye,at,roll=0){
  let z=norm(sub(eye,at)),up=Math.abs(z[1])>.98?[0,0,1]:[0,1,0],x=norm(cross(up,z)),y=cross(z,x);
  if(roll){let c=Math.cos(roll),s=Math.sin(roll),rx=x.map((v,i)=>v*c+y[i]*s),ry=y.map((v,i)=>v*c-x[i]*s);x=rx;y=ry;}
  return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);
 }
 function perspective(f,aspect,n,far){
  let t=1/Math.tan(f/2);
  return new Float32Array([t/aspect,0,0,0,0,t,0,0,0,0,(far+n)/(n-far),-1,0,0,2*far*n/(n-far),0]);
 }
 function ortho(l,r,b,t,n,f){
  return new Float32Array([2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1]);
 }
 const mul=(a,b)=>{
  let m=new Float32Array(16);
  for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)m[c*4+r]+=a[k*4+r]*b[c*4+k];
  return m;
 };

 const shadowVS=`#version 300 es
 layout(location=0)in vec3 p;
 layout(location=3)in float g;
 uniform mat4 vp,m;
 void main(){
  if(g<0.0||g>3.5){gl_Position=vec4(2.0,2.0,2.0,1.0);return;}
  gl_Position=vp*m*vec4(p,1.0);
 }`;
 const shadowFS=`#version 300 es
 precision mediump float;
 void main(){}`;

 const billboardVS=`#version 300 es
 layout(location=0)in vec2 corner;
 uniform mat4 vp;
 uniform vec3 uCenter,uRight,uUp;
 uniform float uSize,uRot;
 out vec2 vUV;
 void main(){
  float cs=cos(uRot),sn=sin(uRot);
  vec2 rc=vec2(corner.x*cs-corner.y*sn,corner.x*sn+corner.y*cs);
  vec3 pos=uCenter+(uRight*rc.x+uUp*rc.y)*uSize;
  vUV=corner*0.5+0.5;
  gl_Position=vp*vec4(pos,1.0);
 }`;
 const billboardFS=`#version 300 es
 precision highp float;
 in vec2 vUV;
 uniform sampler2D uSmokeTex;
 uniform vec4 uColor;
 uniform float uLinearOut,uHdrScale;
 out vec4 outColor;
 void main(){
  vec4 t=texture(uSmokeTex,vUV);
  float a=t.a*uColor.a;
  if(a<0.01)discard;
  vec3 rgb=t.rgb*uColor.rgb;
  if(uLinearOut>0.5)rgb=pow(max(rgb,vec3(0.0)),vec3(2.2))*uHdrScale;
  outColor=vec4(rgb,a);
 }`;

 const vs=`#version 300 es
 layout(location=0)in vec3 p;
 layout(location=1)in vec3 n;
 layout(location=2)in vec3 c;
 layout(location=3)in float g;
 uniform mat4 vp,m;
 out vec3 P,N,C;
 out float G;
 void main(){
  vec4 q=m*vec4(p,1.0);
  P=q.xyz;
  N=mat3(m)*n;
  C=c;
  G=g;
  gl_Position=vp*q;
  if(g>3.5&&g<4.5)gl_Position.z=gl_Position.w*0.99999;
 }`;

 const fs=`#version 300 es
 precision highp float;
 precision highp sampler2D;
 precision highp sampler2DArray;
 precision highp samplerCube;
 in vec3 P,N,C;
 in float G;
 uniform mat4 lightVP;
 uniform sampler2D uShadowMap;
 uniform sampler2DArray uTexAlbedo;
 uniform sampler2DArray uTexNormal;
 uniform samplerCube uEnvMap;
 uniform float uPBR;
 uniform vec3 eye,sun,haze,headPosL,headPosR,headDir,tailPos,tailCol,policePos;
 uniform float fog,warm,night,wetness,cloudiness,uTime,lod,detailQuality,policeFlash;
 uniform float uShadowOn,uShadowTexel,uGarage,uEnhance,uRain,uLinearOut,uHdrScale;
 out vec4 outColor;
 vec4 encodeScene(vec3 rgb,float a){return vec4(uLinearOut>0.5?pow(max(rgb,vec3(0.0)),vec3(2.2))*uHdrScale:rgb,a);}

 float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise2(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.0-2.0*f);
  return mix(mix(hash2(i),hash2(i+vec2(1.0,0.0)),f.x),mix(hash2(i+vec2(0.0,1.0)),hash2(i+vec2(1.0,1.0)),f.x),f.y);
 }

 const vec2 POISSON[8]=vec2[8](
  vec2(-0.613, 0.617),vec2( 0.170,-0.040),vec2(-0.299,-0.791),vec2( 0.645,-0.503),
  vec2(-0.840,-0.073),vec2(-0.076, 0.892),vec2( 0.785, 0.342),vec2( 0.120,-0.880)
 );

 float calcShadow(vec3 worldPos,vec3 n,vec3 l){
  if(uShadowOn<0.5)return 1.0;
  float ndl=dot(n,l);
  if(ndl<=0.015)return 0.30;
  vec4 lp=lightVP*vec4(worldPos+n*(0.06+0.12*(1.0-ndl)),1.0);
  vec3 sc=lp.xyz/lp.w*0.5+0.5;
  if(sc.x<0.01||sc.x>0.99||sc.y<0.01||sc.y>0.99||sc.z<0.0||sc.z>1.0)return 1.0;
  float bias=max(0.0014*(1.0-ndl),0.0004);
  float ang=hash2(floor(gl_FragCoord.xy))*6.28318;
  float cs=cos(ang),sn=sin(ang);
  mat2 rot=mat2(cs,-sn,sn,cs);
  float spread=uShadowTexel*1.95;
  float lit=0.0;
  for(int i=0;i<8;i++){
   vec2 off=(rot*POISSON[i])*spread;
   lit+=(sc.z-bias<=texture(uShadowMap,sc.xy+off).r)?1.0:0.0;
  }
  lit*=0.125;
  float edge=max(abs(sc.x-0.5),abs(sc.y-0.5))*2.0;
  float fade=smoothstep(0.78,0.98,edge);
  return mix(mix(0.30,1.0,lit),1.0,fade);
 }

 void main(){
  vec3 n=normalize(N),v=normalize(eye-P),l=normalize(sun);

  // Translucent headlight beam cones at night/rain/fog (G > 4.5)
  if(G>4.5){
   float edgeFade=pow(max(abs(dot(n,v)),0.0),1.55);
   float alpha=clamp(edgeFade*0.14*(0.45+night*0.65+uRain*0.30),0.0,0.22);
   outColor=encodeScene(vec3(0.98,0.94,0.82),alpha);
   return;
  }

  // Crisp Sky Dome with Layered Clouds & Stars (3.5 < G <= 4.5)
  if(G>3.5){
   vec3 ray=-v;
   float y=max(ray.y,0.0);
   vec3 dayH=vec3(0.72,0.86,0.95), dayZ=vec3(0.08,0.34,0.68);
   vec3 sunH=vec3(1.0,0.60,0.32),  sunZ=vec3(0.20,0.23,0.48);
   vec3 niteH=vec3(0.07,0.11,0.23),niteZ=vec3(0.015,0.025,0.07);
   vec3 horizon=mix(mix(dayH,sunH,warm),niteH,night);
   vec3 zenith=mix(mix(dayZ,sunZ,warm),niteZ,night);
   horizon=mix(horizon,vec3(0.44,0.49,0.55)*(1.0-night*0.72),cloudiness*0.62);
   zenith=mix(zenith,vec3(0.25,0.29,0.36)*(1.0-night*0.75),cloudiness*0.62);
   vec3 sky=mix(horizon,zenith,pow(y,0.52));
   float sd=max(dot(ray,l),0.0);
   vec3 orbGlow=mix(vec3(1.0,0.72,0.34),vec3(0.55,0.72,1.0),night);
   sky+=orbGlow*pow(sd,mix(18.0,42.0,night))*(0.12+warm*0.38)*(1.0-cloudiness*0.65);
   sky+=mix(vec3(1.0,0.94,0.72),vec3(0.88,0.94,1.0),night)*smoothstep(0.9988,0.9997,sd)*(1.0-cloudiness*0.8);
   if(night>0.25&&y>0.06){
    vec2 suv=floor(ray.xz/(y+0.15)*98.0);
    float st=hash2(suv);
    float twinkle=0.65+0.35*sin(uTime*3.0+st*40.0);
    if(st>0.992)sky+=vec3(0.85,0.93,1.0)*night*(1.0-cloudiness*0.85)*twinkle*smoothstep(0.06,0.28,y);
   }
   vec2 uv=ray.xz/max(0.14,ray.y+0.11)*1.55+vec2(uTime*0.005,uTime*0.002);
   float cloud=noise2(uv)*0.60+noise2(uv*2.15)*0.27+noise2(uv*4.4)*0.13;
   float cThr=mix(0.53,0.33,cloudiness);
   float mask=smoothstep(cThr,cThr+0.22,cloud)*smoothstep(0.01,0.14,y);
   vec3 cloudCol=mix(mix(vec3(0.98,0.99,1.0),vec3(1.0,0.72,0.48),warm),vec3(0.12,0.16,0.28),night);
   cloudCol=mix(cloudCol,vec3(0.47,0.51,0.57)*(1.0-night*0.65),cloudiness*0.52);
   sky=mix(sky,cloudCol,mask*(0.80+cloudiness*0.15));
   if(night>0.2)sky+=vec3(0.06,0.16,0.26)*night*exp(-y*9.0);
   outColor=encodeScene(sky,1.0);
   return;
  }

  // Crisp Grounded Shadows (G < 0.0)
  if(G<0.0){
   float alpha=(-G)*(1.0-night*0.42)*(1.0-cloudiness*0.30);
   outColor=encodeScene(vec3(0.04,0.06,0.09),clamp(alpha,0.0,0.85));
   return;
  }

  float nd=max(dot(n,l),0.0);
  float sh=calcShadow(P,n,l);
  vec3 r=reflect(-v,n);
  float fres=pow(1.0-max(abs(dot(n,v)),0.0),4.0);
  // World-Space Tangent Frame & Automatic PBR Material Layer Selection
  vec3 T,B;vec2 wUV;
  if(abs(n.y)>0.70){
   wUV=P.xz;T=vec3(1.0,0.0,0.0);B=vec3(0.0,0.0,1.0);
  }else if(abs(n.x)>0.70){
   wUV=vec2(P.z,-P.y);T=vec3(0.0,0.0,sign(n.x));B=vec3(0.0,-1.0,0.0);
  }else{
   wUV=vec2(P.x,-P.y);T=vec3(sign(n.z),0.0,0.0);B=vec3(0.0,-1.0,0.0);
  }

  float gls=clamp(G,0.0,1.0);
  vec3 material=C;
  vec3 emissive=vec3(0.0);
  float roughOverride=-1.0;
  float bumpStr=0.0;
  int matLayer=-1;
  float uvScale=0.12;
  bool pRoad=(abs(n.y)>0.86&&max(max(C.r,C.g),C.b)<0.36&&G>=0.0&&G<0.25&&uGarage<0.5);
  bool pMark=(abs(n.y)>0.86&&P.y<0.065&&max(max(C.r,C.g),C.b)>0.55&&G>=0.0&&G<0.25&&uGarage<0.5);
  bool pWalk=(abs(n.y)>0.85&&!pRoad&&!pMark&&P.y>=0.065&&P.y<0.36&&G>=0.0&&G<0.45&&uGarage<0.5);
  bool pFoliage=(G>=0.0&&G<0.30&&C.g>C.r*1.08&&C.g>C.b*1.12&&uGarage<0.5);
  bool pBark=(G>=0.0&&G<0.30&&abs(n.y)<0.55&&C.r>C.b*1.25&&C.r<0.68&&P.y<12.0&&!pFoliage&&uGarage<0.5);

  if(uPBR>0.5&&uGarage<0.5){
   if(pRoad){matLayer=0;uvScale=0.14;bumpStr=0.52;}
   else if(pMark){matLayer=10;uvScale=0.18;bumpStr=0.28;}
   else if(pWalk){matLayer=1;uvScale=0.18;bumpStr=0.62;}
   else if(G>2.5&&G<3.35){
    // Building facade: Glass curtain wall vs Brick/Terracotta vs Classic Commercial Stucco
    if(C.b>=C.r*0.95){matLayer=3;uvScale=0.088;bumpStr=0.55;}
    else if(C.r>C.b*1.45&&C.g<C.r*0.76){matLayer=2;uvScale=0.16;bumpStr=0.72;}
    else{matLayer=4;uvScale=0.085;bumpStr=0.65;}
   }else if(G>=3.35&&G<=3.5){
    float slope=1.0-clamp(n.y,0.0,1.0);
    matLayer=(slope>0.26||P.y>34.0)?7:6;
    uvScale=0.075;bumpStr=0.75;
   }else if(pBark){matLayer=8;uvScale=0.32;bumpStr=0.75;}
   else if(pFoliage){matLayer=9;uvScale=0.22;bumpStr=0.58;}
   else if(G>0.105&&G<0.118){matLayer=2;uvScale=0.20;bumpStr=0.75;} // Brick walls & arches
   else if(abs(n.y)<0.35&&G>=0.0&&G<0.45&&P.y>0.25&&P.y<4.2&&C.r>0.48&&C.g>0.34&&C.b<0.38){matLayer=2;uvScale=0.22;bumpStr=0.70;}
   else if(abs(n.y)>0.85&&C.r>C.b*1.18&&P.y>0.06&&P.y<0.5&&G<0.4){matLayer=11;uvScale=0.22;bumpStr=0.50;}
  }

  vec3 texAlb=vec3(1.0);
  if(matLayer>=0){
   vec3 tUV=vec3(wUV*uvScale,float(matLayer));
   vec4 aSamp=texture(uTexAlbedo,tUV);
   vec4 nSamp=texture(uTexNormal,tUV);
   texAlb=aSamp.rgb;
   vec3 nMap=nSamp.xyz*2.0-1.0;
   n=normalize(n+(T*nMap.x+B*nMap.y)*bumpStr);
   roughOverride=nSamp.a;

   if(matLayer==0){
    material=mix(C,texAlb,0.88);
    gls=0.06;
   }else if(matLayer==1){
    material=mix(C,texAlb,0.78);
    gls=0.08;
   }else if(matLayer==2){
    material=mix(texAlb,texAlb*C*1.85,0.45);
    gls=0.10;
   }else if(matLayer==3||matLayer==4){
    if(abs(n.y)<0.22&&P.y>3.8){
     material=(matLayer==3)?mix(texAlb,texAlb*C*1.65,0.38):mix(texAlb,texAlb*C*1.35,0.42);
     gls=clamp(1.0-roughOverride,0.08,0.88);
     // Night window glow on recessed dark panes
     if(night>0.12&&roughOverride<0.36){
      vec2 winCell=floor(wUV*uvScale*4.0);
      float rnd=hash2(winCell+floor(P.xz*0.025));
      bool ent=(abs(P.x)<720.0&&P.z>640.0&&P.z<1380.0);
      float lit=step(ent?0.30:0.46,rnd);
      vec3 warmWin=mix(vec3(1.0,0.80,0.44),vec3(0.74,0.92,1.0),step(0.78,rnd));
      vec3 neonWin=rnd>0.72?vec3(0.0,0.88,1.0):rnd>0.52?vec3(1.0,0.22,0.78):vec3(1.0,0.76,0.12);
      emissive+=mix(warmWin,neonWin,ent?0.68:0.12)*lit*night*0.95;
     }
    }else{
     material=C*(0.85+0.25*texAlb.r);
     gls=0.12;
    }
   }else if(matLayer==6||matLayer==7){
    float slope=1.0-clamp(n.y,0.0,1.0);
    material=mix(C,texAlb,0.68);
    if(P.y>54.0)material=mix(material,vec3(0.92,0.95,0.99),smoothstep(54.0,68.0,P.y)*(1.0-slope*0.65));
    gls=0.05;
   }else if(matLayer==8||matLayer==9||matLayer==11){
    material=mix(C,texAlb,0.72);
    gls=(matLayer==9)?0.14:0.08;
   }else if(matLayer==10){
    material=C*(0.86+0.22*texAlb.r);
    gls=0.08;
   }  }
  nd=max(dot(n,l),0.0);
  r=reflect(-v,n);

  // Crisp Architectural Windows & Night Emissive (procedural fallback when PBR facade is off)
  if(matLayer<0&&G>2.5&&G<3.35){
   gls=0.14;
   if(lod>0.5&&abs(n.y)<0.22&&P.y>3.8){
    float u=abs(n.x)>0.5?P.z:P.x;
    vec2 cellIdx=floor(vec2(u/3.1,P.y/3.35));
    vec2 cell=fract(vec2(u/3.1,P.y/3.35));
    float frame=step(0.16,cell.x)*step(cell.x,0.84)*step(0.20,cell.y)*step(cell.y,0.82);
    float rnd=hash2(cellIdx+floor(P.xz*0.03));
    vec3 winDay=mix(vec3(0.10,0.23,0.33),vec3(0.27,0.45,0.57),rnd);
    material=mix(C,winDay,frame);
    gls=mix(0.14,0.68,frame);
    if(night>0.12&&frame>0.5){
     bool ent=(abs(P.x)<720.0&&P.z>640.0&&P.z<1380.0);
     float lit=step(ent?0.32:0.46,rnd);
     vec3 warmWin=mix(vec3(1.0,0.82,0.48),vec3(0.75,0.92,1.0),step(0.78,rnd));
     vec3 neonWin=rnd>0.72?vec3(0.0,0.88,1.0):rnd>0.52?vec3(1.0,0.22,0.78):vec3(1.0,0.76,0.12);
     emissive+=mix(warmWin,neonWin,ent?0.68:0.12)*lit*night*0.95;
    }
   }
  }

  // Multi-Biome Natural Terrain Shading (Mountains, Rock Strata, Snow Peaks, Grass)
  if(matLayer<0&&G>=3.35&&G<=3.5){
   gls=0.06;
   float slope=1.0-clamp(n.y,0.0,1.0);
   float nTex=noise2(P.xz*0.09)*0.55+noise2(P.xz*0.35)*0.30+noise2(P.xz*1.2)*0.15;
   vec3 rock=vec3(0.36,0.35,0.34)*(0.78+0.35*nTex);
   vec3 snow=vec3(0.88,0.92,0.96);
   material=C*(0.84+0.30*nTex);
   material=mix(material,rock,smoothstep(0.20,0.48,slope));
   if(P.y>34.0)material=mix(material,rock*0.95,smoothstep(34.0,48.0,P.y)*0.75);
   if(P.y>54.0)material=mix(material,snow,smoothstep(54.0,68.0,P.y)*(1.0-slope*0.7));
  }

  // Rich Dark Asphalt with Restrained Wet Sheen (never turns icy pale-blue!)
  bool isRoad=(abs(n.y)>0.86&&max(max(C.r,C.g),C.b)<0.38&&G>=0.0&&G<0.45&&uGarage<0.5);
  float effWet=wetness*(uEnhance>0.5?1.0:0.45);
  if(isRoad&&effWet>0.02){
   float patchW=0.55+0.45*smoothstep(0.38,0.72,noise2(P.xz*0.09));
   material*=mix(1.0,0.58,effWet*patchW);
   gls=mix(gls,0.74,effWet*patchW);
  }

  // Balanced v0.20 Daylight / Sunset / Night Lighting (Zero Overexposure!)
  vec3 ambDay=vec3(0.47,0.55,0.62);
  vec3 ambSun=vec3(0.70,0.46,0.34);
  vec3 ambNit=vec3(0.11,0.16,0.29);
  vec3 ambient=mix(mix(ambDay,ambSun,warm),ambNit,night);
  ambient=mix(ambient,vec3(0.38,0.42,0.47)*(1.0-night*0.65),cloudiness*0.45);
  // Hemispherical pavement bounce and cool occluded sky
  ambient+=vec3(.125,.088,.048)*(1.0-max(n.y,0.0))*(1.0-night);
  ambient*=mix(vec3(.78,.86,.97),vec3(1.),sh);
  if(pRoad&&lod>.5){
   float grit=noise2(P.xz*.52)*.075+noise2(P.xz*.073)*.12;
   material*=.89+grit;
   gls=max(gls,.145+.10*grit);
  }

  vec3 keyDay=vec3(1.0,0.97,0.88);
  vec3 keySun=vec3(1.0,0.70,0.40);
  vec3 keyNit=vec3(0.32,0.45,0.78);
  vec3 key=mix(mix(keyDay,keySun,warm),keyNit,night)*(1.0-cloudiness*0.42);

  vec3 albedo=pow(max(material,vec3(0.001)),vec3(2.2));
  float ao=mix(0.74,1.0,smoothstep(0.0,3.2,max(0.0,P.y)));
  float hemi=clamp(n.y*0.5+0.5,0.0,1.0);
  vec3 irradiance=mix(ambient*0.58,ambient,hemi);
  float NoV=max(0.02,abs(dot(n,v)));
  vec3 base=albedo*(irradiance+key*nd*sh*1.52)*ao;
  vec3 col=base;

  // Crisp GGX Specular & Subtle Clearcoat Reflections
  float az=atan(r.z,r.x);
  if(gls>0.15){
   float tcell=fract(az*5.9+0.13);
   float tower=smoothstep(0.18,0.32,tcell)*(1.0-smoothstep(0.87,0.99,tcell))*(1.0-smoothstep(0.08,0.35,r.y))*smoothstep(-0.19,-0.08,r.y);
   float strip=smoothstep(0.55,0.85,fract(az*24.0))*tower;
   vec3 envDay=mix(vec3(0.24,0.37,0.52),vec3(0.64,0.85,1.0),smoothstep(-0.07,0.37,r.y));
   envDay=mix(envDay,vec3(0.16,0.24,0.33),tower*0.55)+strip*vec3(0.10,0.15,0.18);
   envDay=mix(envDay,vec3(0.88,0.48,0.22),warm*0.52*max(0.0,r.y+0.35));
   vec3 envNit=mix(vec3(0.03,0.06,0.14),vec3(0.09,0.15,0.30),smoothstep(-0.05,0.4,r.y));
   envNit+=strip*mix(vec3(0.0,0.75,1.0),vec3(0.95,0.22,0.75),step(0.5,fract(az*3.1)))*0.55;
   vec3 env=pow(mix(envDay,envNit,night),vec3(2.2));
   float roughEnv=(roughOverride>0.0)?roughOverride:mix(0.62,0.15,gls);
   if(uPBR>0.5&&uGarage<0.5)env=pow(max(textureLod(uEnvMap,r,roughEnv*5.5).rgb,vec3(0.001)),vec3(2.2));
   if(uGarage>0.5){
    float softbox=smoothstep(0.35,0.62,r.y)*smoothstep(0.45,0.85,abs(sin(az*4.0+0.6)));
    env=vec3(0.03,0.06,0.10)+vec3(0.85,0.80,0.72)*softbox+vec3(0.0,0.45,0.65)*smoothstep(0.10,0.0,abs(r.y+0.08));
   }
   vec3 h=normalize(v+l);
   float NoH=max(dot(n,h),0.0),VoH=max(dot(v,h),0.0),rough=(roughOverride>0.0)?roughOverride:mix(0.62,0.15,gls);
   bool glasslike=C.b>C.r*1.25&&C.r<0.50&&gls>0.58;
   bool metalPaint=gls>0.72&&!glasslike&&!isRoad&&G<2.5;
   vec3 F0=glasslike?vec3(0.18,0.22,0.26):metalPaint?mix(vec3(0.065),albedo,0.44):mix(vec3(0.045),albedo,gls*0.20);
   vec3 F=F0+(1.0-F0)*pow(1.0-VoH,5.0);
   vec3 Fenv=F0+(1.0-F0)*pow(1.0-NoV,5.0);
   if(glasslike||metalPaint){
    // Parallax facade bands, roughness-filtered against the environment probe.
    vec2 sweep=P.xz+r.xz*33.;
    float face=abs(r.x)>abs(r.z)?sweep.y:sweep.x;
    float towerH=hash2(vec2(floor(face/14.),2.))*.46+.13;
    float cover=(1.-smoothstep(towerH-.04,towerH+.04,r.y))*smoothstep(-.12,.02,r.y);
    float blinds=.5+.5*cos(face*1.9);
    env=mix(env,vec3(.07,.125,.18)+blinds*vec3(.12,.15,.17),cover*.49);
    env+=vec3(1.,.91,.72)*pow(max(dot(r,l),0.),80.)*sh*.85;
   }
   vec3 spec;
   if(detailQuality>=1.5){
    float a2=rough*rough*rough*rough,den=NoH*NoH*(a2-1.0)+1.0;
    float D=a2/(3.14159*den*den+0.00001),k=(rough+1.0)*(rough+1.0)*0.125;
    float vis=NoV/(NoV*(1.0-k)+k)*nd/(nd*(1.0-k)+k);
    spec=min(vec3(1.8),key*D*vis*F/(4.0*NoV*max(nd,0.02)))*nd*sh;
   }else{
    spec=key*F*pow(NoH,mix(10.0,76.0,gls))*nd*sh*0.85;
   }
   col=base*(1.0-Fenv*0.62)+env*Fenv*(0.76+gls*0.82)+spec;
   if(glasslike)col=mix(col,env*(0.65+0.25*strip),0.52+0.28*fres);
   if(metalPaint){
    col+=env*0.17*(0.42+0.58*fres);
    col+=key*pow(NoH,145.0)*0.34*sh;
    float rim=pow(1.0-NoV,3.2)*max(0.15,nd*0.75+0.25);
    col+=mix(key,env,0.45)*rim*0.24;
    if(uEnhance>0.5)col+=key*pow(NoH,280.0)*0.22*sh;
   }
   // Night wet road neon streaks
   if(isRoad&&effWet>0.05&&night>0.15){
    float streak=pow(0.5+0.5*sin(P.x*0.42+sin(P.z*0.11)*2.0),4.0);
    float streak2=pow(0.5+0.5*cos(P.z*0.38+sin(P.x*0.09)*2.0),4.0);
    vec3 neonRef=mix(vec3(0.0,0.68,1.0),vec3(1.0,0.18,0.65),streak2)*streak*effWet*night*0.36;
    vec3 warmRef=vec3(1.0,0.68,0.22)*pow(0.5+0.5*sin(P.x*0.18)*cos(P.z*0.18),6.0)*effWet*night*0.28;
    col+=(neonRef+warmRef)*(0.45+0.55*fres);
   }
  }

  // Twin Left & Right Xenon Headlights at Night/Rain/Fog
  if((night>0.12||effWet>0.30||fog>0.004)&&uGarage<0.5){
   for(int hi=0;hi<2;hi++){
    vec3 hp=(hi==0)?headPosL:headPosR;
    vec3 toP=P-hp;
    float distH=length(toP);
    if(distH>0.5&&distH<56.0){
     vec3 dirP=toP/distH;
     float cone=dot(dirP,headDir);
     float beam=smoothstep(0.76,0.96,cone)*exp(-distH*0.052);
     col+=albedo*vec3(1.0,0.96,0.85)*beam*(0.65+night*1.15)*max(0.25,dot(n,-dirP));
    }
   }
  }

  // Dynamic Brake Red / Nitro Cyan Ground Glow Behind Vehicle
  if(dot(tailCol,tailCol)>0.01&&uGarage<0.5){
   vec3 toT=P-tailPos;
   float distT=length(toT);
   if(distT<14.0){
    float attT=exp(-distT*0.28);
    col+=albedo*tailCol*attT*(0.55+effWet*0.45);
   }
  }

  // Warm Streetlamp Pools at Night
  if(night>0.25&&isRoad){
   vec2 gridCell=fract(P.xz/36.0)-0.5;
   float lampD=length(gridCell*36.0);
   col+=albedo*vec3(1.0,0.66,0.28)*exp(-lampD*lampD*0.015)*night*0.34;
  }

  // Alternating Red/Blue Police Strobe Illumination
  if(policeFlash>0.01){
   float distP=length(P-policePos);
   if(distP<38.0){
    float atten=exp(-distP*0.085)*policeFlash;
    float phase=step(0.0,sin(uTime*16.0));
    vec3 pCol=mix(vec3(1.0,0.08,0.18),vec3(0.05,0.45,1.0),phase);
    col+=albedo*pCol*atten*1.55;
   }
  }

  col+=emissive;
  // Clean Reinhard-style shoulder + gamma (identical crisp tone curve to v0.20!)
  col=pow(max(vec3(0.0),col/(1.0+col*0.18)),vec3(0.454545));

  // Crisp Emissive Lights & Neon Signage (1.0 < G < 2.3)
  if(G>1.0&&G<2.3){
   float boost=1.0+(G-1.0)*(0.85+night*0.95);
   col=clamp(C*boost,0.0,1.4);
  }

  // Animated Ocean & Lake Water (2.3 < G < 2.5)
  if(G>2.3&&G<2.5){
   float wave=sin(P.x*0.52+uTime*1.8+P.z*0.30)*sin(P.z*0.72-uTime*1.4-P.x*0.21);
   float rip=sin(P.x*2.4+uTime*2.6+P.z*1.3)*0.5+0.5;
   vec3 wn=normalize(vec3(wave*0.14,1.0,rip*0.08));
   float shine=pow(max(dot(wn,normalize(v+l)),0.0),42.0);
   float reflectSky=pow(1.0-max(dot(n,v),0.0),3.0);
   vec3 waterBase=mix(C*vec3(0.58,0.83,0.98),C*vec3(0.14,0.28,0.48),night);
   vec3 skyTint=mix(mix(vec3(0.56,0.78,0.92),vec3(0.95,0.62,0.42),warm),vec3(0.08,0.15,0.28),night);
   col=mix(waterBase+wave*0.025,skyTint,reflectSky*0.72)+mix(vec3(1.0,0.95,0.82),vec3(0.62,0.82,1.0),night)*shine*(0.55+warm*0.35);
  }

  // Iconic Rich Warm Metallic Gold Paint & Micro-Flake Finish (v0.20 signature look!)
  if(C.r>C.g*1.12&&C.g>C.b*1.9&&G>0.55&&G<1.0){
   col=mix(col,col*vec3(1.02,0.87,0.58),0.28);
   float flake=noise2(P.xz*44.0+P.y*60.0)-0.5;
   col+=flake*0.020;
  }
  // Crisp Asphalt Aggregate Grain & Surface Variation
  if(isRoad){
   vec2 grainCell=floor(P.xz*24.0);
   vec3 h3=fract(vec3(grainCell.xyx)*0.1031);
   h3+=dot(h3,h3.yzx+33.33);
   float grain=(fract((h3.x+h3.y)*h3.z)-0.5)*max(0.0,1.0-length(eye-P)/90.0);
   col+=grain*(0.062-effWet*0.026);
   float patches=sin(P.x*0.41)*sin(P.z*0.19)+sin(P.z*1.12+P.x*0.14)*0.34;
   col+=patches*0.024;
  }
  // Sidewalk Tile Seams & Concrete Cladding Joints
  if(G>=0.0&&G<0.5&&!isRoad&&P.y<0.31&&P.y>0.075&&abs(n.y)>0.85&&uGarage<0.5){
   vec2 tile=fract(P.xz/0.68);
   float seam=1.0-smoothstep(0.012,0.035,min(min(tile.x,1.0-tile.x),min(tile.y,1.0-tile.y)));
   col*=1.0-seam*0.18;
   col+=noise2(P.xz*7.0)*0.018;
  }
  if(G>=0.0&&G<0.48&&P.y>3.8&&abs(n.y)<0.25){
   float u=abs(n.x)>0.5?P.z:P.x;
   vec2 cell=fract(vec2(u/1.46,P.y/0.68));
   float joint=1.0-smoothstep(0.006,0.035,min(min(cell.x,1.0-cell.x),min(cell.y,1.0-cell.y)));
   col*=1.0-joint*0.12;
  }

  float dist=length(eye-P);
  float hAtten=exp(-max(0.0,P.y)*0.0045);
  float f=1.0-exp(-dist*dist*fog*fog*hAtten);
  float sunAmt=pow(max(dot(-v,l),0.0),6.0)*(1.0-cloudiness*0.65);
  vec3 sunScatter=mix(vec3(1.0,0.88,0.68),vec3(1.0,0.56,0.28),warm)*(1.0-night*0.82);
  vec3 finalHaze=mix(haze,sunScatter,clamp(sunAmt*(0.28+warm*0.42),0.0,0.65));
  outColor=encodeScene(mix(col,finalHaze,clamp(f,0.0,0.96)),1.0);
 }`;

 // Fullscreen Post-Processing Shaders (Bloom Extract, Dual-Pass Gaussian Blur, ACES Filmic Composite)
 const quadVS=`#version 300 es
 out vec2 uv;
 void main(){
  vec2 pos=vec2((gl_VertexID==1)?3.0:-1.0,(gl_VertexID==2)?3.0:-1.0);
  uv=pos*0.5+0.5;
  gl_Position=vec4(pos,0.0,1.0);
 }`;

 const extractFS=`#version 300 es
 precision highp float;
 in vec2 uv;
 uniform sampler2D uTex;
 uniform vec2 uTexel;
 uniform float uInvHdrScale,uThresh;
 out vec4 outColor;
 void main(){
  vec3 c=(
   texture(uTex,uv+vec2(-uTexel.x,-uTexel.y)).rgb+
   texture(uTex,uv+vec2( uTexel.x,-uTexel.y)).rgb+
   texture(uTex,uv+vec2(-uTexel.x, uTexel.y)).rgb+
   texture(uTex,uv+vec2( uTexel.x, uTexel.y)).rgb
  )*0.25*uInvHdrScale;
  float br=max(max(c.r,c.g),c.b);
  float knee=0.45;
  float soft=clamp(br-uThresh+knee,0.0,2.0*knee);
  soft=(soft*soft)/(4.0*knee+0.0001);
  float contrib=max(soft,br-uThresh)/max(br,0.0001);
  outColor=vec4(min(c*contrib,vec3(6.0)),1.0);
 }`;

 const blurFS=`#version 300 es
 precision highp float;
 in vec2 uv;
 uniform sampler2D uTex;
 uniform vec2 uDir;
 out vec4 outColor;
 void main(){
  vec3 s=texture(uTex,uv).rgb*0.227027;
  s+=(texture(uTex,uv+uDir*1.384615).rgb+texture(uTex,uv-uDir*1.384615).rgb)*0.316216;
  s+=(texture(uTex,uv+uDir*3.230769).rgb+texture(uTex,uv-uDir*3.230769).rgb)*0.070270;
  outColor=vec4(s,1.0);
 }`;

 const postFS=`#version 300 es
 precision highp float;
 in vec2 uv;
 uniform sampler2D uScene,uBloom;
 uniform vec3 uSunScreen;
 uniform float uInvHdrScale,uBloomAmt,uSpeedFX,uWarm,uNight,uRainFX,uTime,uAspect;
 out vec4 outColor;

 float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);}

 void main(){
  vec2 suv=uv;
  // Subtle animated camera lens raindrops during Rainy Night
  if(uRainFX>0.01){
   vec2 grid=vec2(14.0*uAspect,10.0);
   vec2 cell=floor(suv*grid);
   vec2 f=fract(suv*grid)-0.5;
   float rnd=hash2(cell);
   float dropY=fract(uTime*(0.22+rnd*0.28)+rnd*9.0)-0.5;
   float dropX=sin(uTime*1.4+rnd*12.0)*0.12;
   vec2 d=f-vec2(dropX,-dropY);
   d.y*=0.65;
   float r=length(d);
   float mask=smoothstep(0.11,0.03,r)*step(0.62,rnd)*uRainFX;
   suv-=d*mask*0.22;
  }

  // High-Speed / Nitro Radial Motion Blur & Motorsport Edge Chromatic Aberration
  vec2 dir=suv-vec2(0.5);
  float distC=length(dir);
  vec3 col;
  if(uSpeedFX>0.02){
   float ca=uSpeedFX*distC*distC*0.012;
   vec3 accum=vec3(0.0);
   for(int i=0;i<5;i++){
    float fi=float(i)*0.25*uSpeedFX*0.022*distC;
    vec2 p=suv-dir*fi;
    accum.r+=texture(uScene,p+dir*ca).r;
    accum.g+=texture(uScene,p).g;
    accum.b+=texture(uScene,p-dir*ca).b;
   }
   col=(accum*0.2)*uInvHdrScale;
  }else{
   vec2 tx=1.0/vec2(textureSize(uScene,0));
   vec3 c0=texture(uScene,suv).rgb;
   vec3 nb=(texture(uScene,suv+vec2(tx.x,0.0)).rgb+texture(uScene,suv-vec2(tx.x,0.0)).rgb+texture(uScene,suv+vec2(0.0,tx.y)).rgb+texture(uScene,suv-vec2(0.0,tx.y)).rgb)*0.25;
   col=max(c0*uInvHdrScale+clamp((c0-nb)*uInvHdrScale,vec3(-0.22),vec3(0.22))*0.18,vec3(0.0));
  }

  // Add silky HDR Bloom
  vec3 bloom=texture(uBloom,suv).rgb;
  col+=bloom*uBloomAmt;

  // Screen-Space Golden Sun Glare & Subtle Anamorphic Lens Flare
  if(uSunScreen.z>0.01){
   vec2 sd=(uv-uSunScreen.xy)*vec2(uAspect,1.0);
   float sl=length(sd);
   float halo=exp(-sl*4.2)*0.32+exp(-sl*16.0)*0.45;
   float streak=exp(-abs(sd.y)*42.0)*exp(-abs(sd.x)*2.8)*0.24;
   vec3 flareCol=mix(vec3(1.15,0.88,0.52),vec3(1.45,0.62,0.22),uWarm);
   col+=flareCol*(halo+streak)*uSunScreen.z*(1.0-uNight*0.75);
  }

  // Hue-preserving highlight shoulder + balanced ACES Filmic composite (v7.1)
  {float mMax=max(col.r,max(col.g,col.b));if(mMax>0.72){float mm=0.72+0.44*(1.0-exp(-(mMax-0.72)/0.44));col*=mm/mMax;}}
  vec3 softCol=col/(1.0+col*0.080);
  col=mix(softCol,aces(col*1.04),0.45);

  // Subtle Per-Weather Filmic Color Grading & Vibrance
  float luma=dot(col,vec3(0.2126,0.7152,0.0722));
  col=mix(vec3(luma),col,1.11+uNight*0.05);
  vec3 gradeCool=mix(vec3(0.97,0.99,1.03),vec3(0.91,0.97,1.08),uNight);
  vec3 gradeWarm=mix(vec3(1.02,1.00,0.97),vec3(1.08,0.97,0.89),uWarm);
  col*=mix(gradeCool,gradeWarm,smoothstep(0.18,0.82,luma));

  // Smooth Cinematic Vignette (intensifies slightly under Nitro)
  float vig=1.0-smoothstep(0.46,1.08,distC*(1.05+uSpeedFX*0.22));
  col*=mix(0.80,1.0,vig);

  // Gamma + anti-banding dither
  col=pow(max(vec3(0.0),col),vec3(0.454545));
  col+=(hash2(gl_FragCoord.xy+fract(uTime))-0.5)/255.0;
  outColor=vec4(clamp(col,0.0,1.0),1.0);
 }`;

 function sky(){
  let m=new Mesh();
  const p=(a,b)=>[Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b)];
  for(let i=0;i<32;i++)for(let j=0;j<16;j++){
   let a=i*Math.PI/16,b=(i+1)*Math.PI/16,t=-Math.PI/2+j*Math.PI/16,u=t+Math.PI/16;
   m.quad(p(a,t),p(b,t),p(b,u),p(a,u),[1,1,1],4);
  }
  return m;
 }
 function skyMatrix(eye,far){let m=model(...eye);m[0]=m[5]=m[10]=far*.88;return m;}

 const ENVIRONMENTS={
  day:     {name:'Sunny Day',    sun:[-.55,.85,.38],  haze:[.70,.84,.91], warm:.05, night:.0,  wet:.0,  cloud:.18, fogMult:1.0,  rain:false},
  sunset:  {name:'Golden Sunset',sun:[-.75,.34,-.42], haze:[.89,.62,.44], warm:.82, night:.12, wet:.18, cloud:.32, fogMult:1.08, rain:false},
  night:   {name:'Neon Night',   sun:[.42,.55,-.65],  haze:[.06,.10,.20], warm:.0,  night:.95, wet:.82, cloud:.26, fogMult:1.15, rain:false},
  overcast:{name:'Overcast',     sun:[-.40,.78,.35],  haze:[.56,.61,.67], warm:.0,  night:.08, wet:.25, cloud:.82, fogMult:1.30, rain:false},
  rain:    {name:'Rainy Night',  sun:[.35,.48,-.55],  haze:[.07,.11,.19], warm:.0,  night:.88, wet:.98, cloud:.92, fogMult:1.65, rain:true},
  fog:     {name:'Foggy Dawn',   sun:[-.65,.38,.25],  haze:[.66,.68,.72], warm:.38, night:.18, wet:.45, cloud:.70, fogMult:2.35, rain:false}
 };


 // ==========================================================================
 // PROCEDURAL 512x512 x 12-LAYER PBR TEXTURE SUITE (Albedo + Normal + Rough)
 // ==========================================================================
 function* buildPBRTexturesGen(gl){
  const S=512,LAYERS=12;
  const albData=new Uint8Array(S*S*4*LAYERS);
  const nrmData=new Uint8Array(S*S*4*LAYERS);
  const cv=document.createElement('canvas');cv.width=S;cv.height=S;
  const ctx=cv.getContext('2d',{willReadFrequently:true});
  const hCv=document.createElement('canvas');hCv.width=S;hCv.height=S;
  const hCtx=hCv.getContext('2d',{willReadFrequently:true});

  function mkRng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
  function tileRect(c,x,y,w,h,style){
   c.fillStyle=style;
   for(let ox of [-S,0,S])for(let oy of [-S,0,S]){
    if(x+ox+w<0||x+ox>S||y+oy+h<0||y+oy>S)continue;
    c.fillRect(x+ox,y+oy,w,h);
   }
  }
  function commit(layer,bumpScale,baseRough,roughFromHeight=0){
   const aImg=ctx.getImageData(0,0,S,S).data;
   const hImg=hCtx.getImageData(0,0,S,S).data;
   const off=layer*S*S*4;
   albData.set(aImg,off);
   for(let y=0;y<S;y++){
    const ym=((y-1+S)%S)*S,yp=((y+1)%S)*S,y0=y*S;
    for(let x=0;x<S;x++){
     const xm=(x-1+S)%S,xp=(x+1)%S;
     const hL=hImg[(y0+xm)*4]/255,hR=hImg[(y0+xp)*4]/255;
     const hU=hImg[(ym+x)*4]/255,hD=hImg[(yp+x)*4]/255;
     const hC=hImg[(y0+x)*4]/255;
     let dx=(hL-hR)*bumpScale,dy=(hU-hD)*bumpScale,dz=1.0;
     const inv=1/Math.hypot(dx,dy,dz);
     const idx=off+(y0+x)*4;
     nrmData[idx]=Math.max(0,Math.min(255,Math.round((dx*inv*0.5+0.5)*255)));
     nrmData[idx+1]=Math.max(0,Math.min(255,Math.round((dy*inv*0.5+0.5)*255)));
     nrmData[idx+2]=Math.max(0,Math.min(255,Math.round((dz*inv*0.5+0.5)*255)));
     const rVal=Math.max(0.05,Math.min(0.98,baseRough+roughFromHeight*(0.5-hC)));
     nrmData[idx+3]=Math.round(rVal*255);
    }
   }
  }

  // Layer 0: Weathered California Urban Asphalt (crisp gravel aggregate, tar seams, wear tracks)
  {
   const rnd=mkRng(101);
   ctx.fillStyle='#34383f';ctx.fillRect(0,0,S,S);
   hCtx.fillStyle='#808080';hCtx.fillRect(0,0,S,S);
   // Broad asphalt tonal patches
   for(let i=0;i<90;i++){
    let x=rnd()*S,y=rnd()*S,r=22+rnd()*64,v=rnd()>.5?'rgba(20,23,28,0.12)':'rgba(90,96,105,0.10)';
    let g=ctx.createRadialGradient(x,y,2,x,y,r);g.addColorStop(0,v);g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
   }
   // Subtle tire-rubber dark longitudinal tracks
   ctx.fillStyle='rgba(16,18,22,0.16)';ctx.fillRect(72,0,96,S);ctx.fillRect(340,0,96,S);
   // 28,000 crisp mineral aggregate pebbles
   for(let i=0;i<28000;i++){
    let x=(rnd()*S)|0,y=(rnd()*S)|0,sz=rnd()>.86?2:1;
    let tone=34+((rnd()*68)|0),warm=(rnd()*8)|0;
    ctx.fillStyle=`rgb(${tone+warm},${tone+Math.floor(warm*0.6)},${tone})`;
    ctx.fillRect(x,y,sz,sz);
    let ht=90+((rnd()*110)|0);
    hCtx.fillStyle=`rgb(${ht},${ht},${ht})`;hCtx.fillRect(x,y,sz,sz);
   }
   // Fine tar-sealed hairline road cracks
   ctx.strokeStyle='rgba(14,15,18,0.52)';ctx.lineWidth=1.4;
   hCtx.strokeStyle='#222222';hCtx.lineWidth=2.0;
   for(let c=0;c<5;c++){
    let cx=rnd()*S,cy=rnd()*S;
    ctx.beginPath();hCtx.beginPath();ctx.moveTo(cx,cy);hCtx.moveTo(cx,cy);
    for(let k=0;k<10;k++){cx+=(rnd()-.5)*46;cy+=(rnd()-.5)*46;ctx.lineTo(cx,cy);hCtx.lineTo(cx,cy);}
    ctx.stroke();hCtx.stroke();
   }
   commit(0,2.8,0.86,0.14); yield;
  }

  // Layer 1: Concrete Sidewalk Flagstones (crisp 4x4 slabs with beveled joints & concrete patina)
  {
   const rnd=mkRng(202);
   ctx.fillStyle='#c4bfb4';ctx.fillRect(0,0,S,S);
   hCtx.fillStyle='#c8c8c8';hCtx.fillRect(0,0,S,S);
   const step=S/4;
   for(let gy=0;gy<4;gy++)for(let gx=0;gx<4;gx++){
    let v=182+((rnd()*24)|0);
    ctx.fillStyle=`rgb(${v+4},${v+1},${v-6})`;
    ctx.fillRect(gx*step+2,gy*step+2,step-4,step-4);
    // Subtle weathering near edges
    let grd=ctx.createLinearGradient(gx*step,gy*step,gx*step+step,gy*step+step);
    grd.addColorStop(0,'rgba(255,252,244,0.08)');grd.addColorStop(1,'rgba(70,66,58,0.10)');
    ctx.fillStyle=grd;ctx.fillRect(gx*step+2,gy*step+2,step-4,step-4);
   }
   // Fine sandblasted concrete grain
   for(let i=0;i<18000;i++){
    let x=(rnd()*S)|0,y=(rnd()*S)|0,a=rnd()>.5?'rgba(255,255,250,0.14)':'rgba(65,62,56,0.15)';
    ctx.fillStyle=a;ctx.fillRect(x,y,1,1);
    let ht=175+((rnd()*45)|0);hCtx.fillStyle=`rgb(${ht},${ht},${ht})`;hCtx.fillRect(x,y,1,1);
   }
   // Deep expansion joint grooves
   for(let g=0;g<4;g++){
    let p=g*step;
    ctx.fillStyle='#68645d';ctx.fillRect(p,0,3,S);ctx.fillRect(0,p,S,3);
    ctx.fillStyle='rgba(255,252,246,0.28)';ctx.fillRect(p+3,0,2,S);ctx.fillRect(0,p+3,S,2);
    hCtx.fillStyle='#242424';hCtx.fillRect(p,0,4,S);hCtx.fillRect(0,p,S,4);
   }
   commit(1,3.2,0.82,0.18); yield;
  }

  // Layer 2: Warm Red-Brown Architectural Brick & Masonry Wall
  {
   const rnd=mkRng(303);
   ctx.fillStyle='#998c7c';ctx.fillRect(0,0,S,S);
   hCtx.fillStyle='#363636';hCtx.fillRect(0,0,S,S);
   const rows=16,cols=8,bh=S/rows,bw=S/cols;
   for(let r=0;r<rows;r++){
    let shift=(r%2)*(bw*0.5);
    for(let c=-1;c<=cols;c++){
     let x=c*bw+shift,y=r*bh;
     let rr=138+((rnd()*42)|0),gg=70+((rnd()*28)|0),bb=48+((rnd()*20)|0);
     tileRect(ctx,x+2,y+2,bw-4,bh-4,`rgb(${rr},${gg},${bb})`);
     let ht=185+((rnd()*52)|0);
     tileRect(hCtx,x+2,y+2,bw-4,bh-4,`rgb(${ht},${ht},${ht})`);
    }
   }
   for(let i=0;i<14000;i++){
    let x=(rnd()*S)|0,y=(rnd()*S)|0;
    ctx.fillStyle=rnd()>.5?'rgba(255,235,210,0.10)':'rgba(35,18,12,0.14)';ctx.fillRect(x,y,2,1);
   }
   commit(2,4.2,0.88,0.15); yield;
  }

  // Layer 3: Modern Skyscraper Curtain-Wall Glass & Aluminum Mullions
  {
   const rnd=mkRng(404);
   ctx.fillStyle='#5c6c78';ctx.fillRect(0,0,S,S);
   hCtx.fillStyle='#d8d8d8';hCtx.fillRect(0,0,S,S);
   const cols=4,rows=4,cw=S/cols,rh=S/rows;
   for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    let x=c*cw,y=r*rh,lit=rnd();
    // Recessed office glass pane with subtle interior blinds/ceiling
    let grd=ctx.createLinearGradient(x,y,x,y+rh);
    let b1=lit>0.7?'#3b6c88':lit>0.35?'#244960':'#1a364a';
    let b2=lit>0.7?'#23465c':lit>0.35?'#173245':'#112433';
    grd.addColorStop(0,b1);grd.addColorStop(0.55,b2);grd.addColorStop(1,'#183242');
    ctx.fillStyle=grd;ctx.fillRect(x+7,y+8,cw-14,rh-22);
    // Horizontal interior venetian blind hint in upper glass
    if(rnd()>0.45){
     let bh2=(12+rnd()*36)|0;
     ctx.fillStyle='rgba(190,210,224,0.22)';ctx.fillRect(x+9,y+10,cw-18,bh2);
     for(let by=y+12;by<y+10+bh2;by+=4){ctx.fillStyle='rgba(20,35,48,0.18)';ctx.fillRect(x+9,by,cw-18,1);}
    }
    // Warm ceiling strip reflection inside office
    if(lit>0.58){ctx.fillStyle='rgba(255,236,195,0.18)';ctx.fillRect(x+16,y+14,cw-32,7);}
    // Dark spandrel floor panel at bottom
    ctx.fillStyle='#243340';ctx.fillRect(x+5,y+rh-13,cw-10,11);
    // Glass is deeply recessed & ultra smooth; mullions raised & rougher
    hCtx.fillStyle='#454545';hCtx.fillRect(x+7,y+8,cw-14,rh-22);
    hCtx.fillStyle='#b0b0b0';hCtx.fillRect(x+5,y+rh-13,cw-10,11);
   }
   commit(3,2.6,0.42,-0.68); yield;
  }

  // Layer 4: Classic Mediterranean / Sandstone Commercial Facade with Recessed Windows
  {
   const rnd=mkRng(505);
   ctx.fillStyle='#d4c6ae';ctx.fillRect(0,0,S,S);
   hCtx.fillStyle='#c4c4c4';hCtx.fillRect(0,0,S,S);
   // Stucco plaster micro-grain
   for(let i=0;i<16000;i++){
    let x=(rnd()*S)|0,y=(rnd()*S)|0;
    ctx.fillStyle=rnd()>.5?'rgba(255,248,236,0.13)':'rgba(110,95,78,0.12)';ctx.fillRect(x,y,2,2);
    let ht=180+((rnd()*35)|0);hCtx.fillStyle=`rgb(${ht},${ht},${ht})`;hCtx.fillRect(x,y,2,2);
   }
   // Floor cornice molding bands
   for(let r=0;r<4;r++){
    let y=r*(S/4);
    ctx.fillStyle='#e4dac8';ctx.fillRect(0,y,S,9);
    ctx.fillStyle='rgba(60,50,40,0.28)';ctx.fillRect(0,y+9,S,4);
    hCtx.fillStyle='#f0f0f0';hCtx.fillRect(0,y,S,9);
   }
   const cols=4,rows=4,cw=S/cols,rh=S/rows;
   for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    let x=c*cw+18,y=r*rh+22,ww=cw-36,wh=rh-38;
    // Stone trim frame + sill
    ctx.fillStyle='#e5dccb';ctx.fillRect(x-5,y-5,ww+10,wh+12);
    ctx.fillStyle='#b8aa94';ctx.fillRect(x-7,y+wh+4,ww+14,6);
    // Recessed window glass
    ctx.fillStyle=rnd()>.5?'#1f3e52':'#284b5e';ctx.fillRect(x,y,ww,wh);
    // Window cross mullions
    ctx.fillStyle='#ded5c4';ctx.fillRect(x+ww/2-2,y,4,wh);ctx.fillRect(x,y+wh*0.42,ww,4);
    hCtx.fillStyle='#303030';hCtx.fillRect(x,y,ww,wh);
    hCtx.fillStyle='#ececec';hCtx.fillRect(x-7,y+wh+4,ww+14,6);
   }
   commit(4,3.4,0.72,-0.52); yield;
  }

  // Layer 5: Street-Level Storefront Glass & Pilasters
  {
   const rnd=mkRng(606);
   ctx.fillStyle='#cfc7b8';ctx.fillRect(0,0,S,S);
   hCtx.fillStyle='#d0d0d0';hCtx.fillRect(0,0,S,S);
   for(let c=0;c<2;c++){
    let x=c*256;
    ctx.fillStyle='#2a3742';ctx.fillRect(x+18,46,220,388);
    let grd=ctx.createLinearGradient(x+26,56,x+26,424);
    grd.addColorStop(0,'#27495e');grd.addColorStop(0.55,'#3c565c');grd.addColorStop(1,'#5c4a38');
    ctx.fillStyle=grd;ctx.fillRect(x+26,56,204,368);
    // Warm interior display shelf glow
    ctx.fillStyle='rgba(255,220,155,0.28)';ctx.fillRect(x+44,240,168,140);
    ctx.fillStyle='#2a3742';ctx.fillRect(x+124,56,8,368);ctx.fillRect(x+26,120,204,7);
    ctx.fillStyle='#8c8578';ctx.fillRect(x+18,434,220,78);
    hCtx.fillStyle='#3c3c3c';hCtx.fillRect(x+26,56,204,368);
   }
   commit(5,3.0,0.52,-0.48); yield;
  }

  // Layer 6: Lush Coastal Grass & Meadow Turf
  {
   const rnd=mkRng(707);
   ctx.fillStyle='#467838';ctx.fillRect(0,0,S,S);
   hCtx.fillStyle='#787878';hCtx.fillRect(0,0,S,S);
   for(let i=0;i<120;i++){
    let x=rnd()*S,y=rnd()*S,r=18+rnd()*44;
    let g=ctx.createRadialGradient(x,y,2,x,y,r);
    g.addColorStop(0,rnd()>.5?'rgba(95,148,58,0.22)':'rgba(34,68,28,0.24)');g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
   }
   for(let i=0;i<22000;i++){
    let x=(rnd()*S)|0,y=(rnd()*S)|0,len=3+((rnd()*7)|0);
    let gVal=95+((rnd()*72)|0),rVal=45+((rnd()*45)|0);
    ctx.fillStyle=`rgb(${rVal},${gVal},${28+((rnd()*22)|0)})`;
    ctx.fillRect(x,y,1,len);
    let ht=100+((rnd()*130)|0);hCtx.fillStyle=`rgb(${ht},${ht},${ht})`;hCtx.fillRect(x,y,1,len);
   }
   commit(6,3.4,0.92,0.06); yield;
  }

  // Layer 7: Stratified Mountain & Coastal Cliff Rock
  {
   const rnd=mkRng(808);
   ctx.fillStyle='#5c5a55';ctx.fillRect(0,0,S,S);
   hCtx.fillStyle='#808080';hCtx.fillRect(0,0,S,S);
   for(let y=0;y<S;y+=4){
    let v=78+Math.round(Math.sin(y*0.09)*18+Math.sin(y*0.23)*10);
    ctx.fillStyle=`rgb(${v+4},${v+1},${v-4})`;ctx.fillRect(0,y,S,4);
    let hv=120+Math.round(Math.sin(y*0.09)*48);hCtx.fillStyle=`rgb(${hv},${hv},${hv})`;hCtx.fillRect(0,y,S,4);
   }
   for(let i=0;i<16000;i++){
    let x=(rnd()*S)|0,y=(rnd()*S)|0,sz=2+((rnd()*4)|0);
    let t=55+((rnd()*85)|0);ctx.fillStyle=`rgba(${t+5},${t+2},${t},0.35)`;ctx.fillRect(x,y,sz,sz);
    let ht=60+((rnd()*155)|0);hCtx.fillStyle=`rgba(${ht},${ht},${ht},0.4)`;hCtx.fillRect(x,y,sz,sz);
   }
   commit(7,4.8,0.92,0.08); yield;
  }

  // Layer 8: Ringed California Palm Trunk Bark
  {
   const rnd=mkRng(909);
   ctx.fillStyle='#786550';ctx.fillRect(0,0,S,S);
   hCtx.fillStyle='#909090';hCtx.fillRect(0,0,S,S);
   const rings=24,rh=S/rings;
   for(let r=0;r<rings;r++){
    let y=r*rh,v=98+((rnd()*32)|0);
    ctx.fillStyle=`rgb(${v+18},${v+4},${v-12})`;ctx.fillRect(0,y+2,S,rh-4);
    ctx.fillStyle='#45382b';ctx.fillRect(0,y,S,3);
    hCtx.fillStyle='#353535';hCtx.fillRect(0,y,S,3);
    hCtx.fillStyle='#d8d8d8';hCtx.fillRect(0,y+3,S,rh-5);
   }
   for(let i=0;i<9000;i++){
    let x=(rnd()*S)|0,y=(rnd()*S)|0;
    ctx.fillStyle=rnd()>.5?'rgba(215,195,168,0.16)':'rgba(40,30,20,0.22)';ctx.fillRect(x,y,4,1);
   }
   commit(8,4.6,0.90,0.08); yield;
  }

  // Layer 9: Lush Tropical Palm Fronds & Leafy Tree Canopy
  {
   const rnd=mkRng(1010);
   ctx.fillStyle='#2a5e2c';ctx.fillRect(0,0,S,S);
   hCtx.fillStyle='#505050';hCtx.fillRect(0,0,S,S);
   for(let i=0;i<2600;i++){
    let x=rnd()*S,y=rnd()*S,ang=rnd()*Math.PI*2,len=14+rnd()*24,w=3+rnd()*5;
    let sunTip=rnd();
    let r=Math.round(35+sunTip*55),g=Math.round(86+sunTip*78),b=Math.round(28+sunTip*26);
    ctx.save();ctx.translate(x,y);ctx.rotate(ang);
    ctx.fillStyle=`rgb(${r},${g},${b})`;
    ctx.beginPath();ctx.ellipse(0,0,len*0.5,w*0.5,0,0,Math.PI*2);ctx.fill();
    ctx.restore();
    hCtx.save();hCtx.translate(x,y);hCtx.rotate(ang);
    let ht=Math.round(115+sunTip*125);
    hCtx.fillStyle=`rgb(${ht},${ht},${ht})`;
    hCtx.beginPath();hCtx.ellipse(0,0,len*0.5,w*0.5,0,0,Math.PI*2);hCtx.fill();
    hCtx.restore();
   }
   commit(9,3.8,0.72,0.14); yield;
  }

  // Layer 10: Thermoplastic Painted Road Markings (scuffed paint over asphalt grain)
  {
   const rnd=mkRng(1111);
   ctx.fillStyle='#ecebe4';ctx.fillRect(0,0,S,S);
   hCtx.fillStyle='#969696';hCtx.fillRect(0,0,S,S);
   for(let i=0;i<16000;i++){
    let x=(rnd()*S)|0,y=(rnd()*S)|0;
    ctx.fillStyle=rnd()>.75?'rgba(52,56,64,0.28)':'rgba(255,255,252,0.16)';ctx.fillRect(x,y,2,2);
    let ht=110+((rnd()*90)|0);hCtx.fillStyle=`rgb(${ht},${ht},${ht})`;hCtx.fillRect(x,y,1,1);
   }
   commit(10,2.2,0.78,0.12); yield;
  }

  // Layer 11: Weathered Pier Wood Planks & Brushed Industrial Decking
  {
   const rnd=mkRng(1212);
   ctx.fillStyle='#8c7458';ctx.fillRect(0,0,S,S);
   hCtx.fillStyle='#c4c4c4';hCtx.fillRect(0,0,S,S);
   const planks=12,pw=S/planks;
   for(let p=0;p<planks;p++){
    let x=p*pw,v=112+((rnd()*36)|0);
    ctx.fillStyle=`rgb(${v+22},${v+4},${v-18})`;ctx.fillRect(x+2,0,pw-3,S);
    ctx.fillStyle='#3c3024';ctx.fillRect(x,0,2,S);
    hCtx.fillStyle='#242424';hCtx.fillRect(x,0,3,S);
   }
   for(let i=0;i<10000;i++){
    let x=(rnd()*S)|0,y=(rnd()*S)|0;
    ctx.fillStyle=rnd()>.5?'rgba(255,240,215,0.10)':'rgba(40,28,18,0.14)';ctx.fillRect(x,y,1,12);
   }
   commit(11,3.2,0.82,0.12); yield;
  }

  function uploadArray(data,srgb=false){
   const tex=gl.createTexture();
   gl.bindTexture(gl.TEXTURE_2D_ARRAY,tex);
   gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,S,S,LAYERS,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
   gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
   gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
   gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT);
   gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);
   const aniso=gl.getExtension('EXT_texture_filter_anisotropic')||gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
   if(aniso){
    const maxA=gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)||4;
    gl.texParameterf(gl.TEXTURE_2D_ARRAY,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(16,maxA));
   }
   gl.bindTexture(gl.TEXTURE_2D_ARRAY,null);
   return tex;
  }

  // Soft Volumetric Cumulus Smoke Sprite Texture (128x128)
  const sc=document.createElement('canvas');sc.width=128;sc.height=128;
  const sctx=sc.getContext('2d');
  sctx.clearRect(0,0,128,128);
  const lobes=[[64,64,54,0.52],[46,56,36,0.34],[82,58,34,0.34],[58,44,32,0.32],[68,78,34,0.30],[44,74,28,0.24],[84,74,26,0.24]];
  for(let [lx,ly,lr,la] of lobes){
   let grd=sctx.createRadialGradient(lx,ly,lr*0.08,lx,ly,lr);
   grd.addColorStop(0,`rgba(255,255,255,${la})`);
   grd.addColorStop(0.55,`rgba(242,244,248,${la*0.58})`);
   grd.addColorStop(1,'rgba(220,226,234,0)');
   sctx.fillStyle=grd;sctx.beginPath();sctx.arc(lx,ly,lr,0,Math.PI*2);sctx.fill();
  }
  const smokeTex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,smokeTex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sc);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindTexture(gl.TEXTURE_2D,null);

  return {albedo:uploadArray(albData),normal:uploadArray(nrmData),smoke:smokeTex};
 }

 // ==========================================================================
 // DYNAMIC 6-FACE 128x128 ENVIRONMENT REFLECTION CUBEMAP (samplerCube)
 // ==========================================================================
 function buildEnvCubemap(gl,tex,env,isGarage){
  const SZ=256;
  if(!tex)tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_CUBE_MAP,tex);
  const faces=[
   [gl.TEXTURE_CUBE_MAP_POSITIVE_X,(u,v)=>[ 1,-v,-u]],
   [gl.TEXTURE_CUBE_MAP_NEGATIVE_X,(u,v)=>[-1,-v, u]],
   [gl.TEXTURE_CUBE_MAP_POSITIVE_Y,(u,v)=>[ u, 1, v]],
   [gl.TEXTURE_CUBE_MAP_NEGATIVE_Y,(u,v)=>[ u,-1,-v]],
   [gl.TEXTURE_CUBE_MAP_POSITIVE_Z,(u,v)=>[ u,-v, 1]],
   [gl.TEXTURE_CUBE_MAP_NEGATIVE_Z,(u,v)=>[-u,-v,-1]]
  ];
  const sun=norm(env.sun),warm=env.warm||0,night=env.night||0,cl=env.cloud||0;
  const buf=new Uint8Array(SZ*SZ*4);
  const mix=(a,b,t)=>a+(b-a)*t;
  const clamp01=x=>x<0?0:x>1?1:x;
  const ss=(e0,e1,x)=>{let t=clamp01((x-e0)/(e1-e0));return t*t*(3-2*t);};

  for(const [target,dirFn] of faces){
   let p=0;
   for(let j=0;j<SZ;j++){
    const v=(j+0.5)/SZ*2-1;
    for(let i=0;i<SZ;i++){
     const u=(i+0.5)/SZ*2-1;
     let d=dirFn(u,v),inv=1/Math.hypot(d[0],d[1],d[2]);
     let rx=d[0]*inv,ry=d[1]*inv,rz=d[2]*inv;
     let r,g,b;
     if(isGarage){
      const az=Math.atan2(rz,rx);
      const sb=ss(0.28,0.56,ry)*ss(0.35,0.82,Math.abs(Math.sin(az*4.0+0.6)));
      const rim=ss(0.11,0.0,Math.abs(ry+0.04));
      r=0.05+sb*0.95+rim*0.05;g=0.08+sb*0.92+rim*0.72;b=0.13+sb*0.86+rim*0.95;
     }else if(ry>=0){
      const yP=Math.pow(ry,0.48);
      let hR=mix(mix(0.72,1.0,warm),0.06,night),hG=mix(mix(0.87,0.58,warm),0.10,night),hB=mix(mix(0.98,0.30,warm),0.22,night);
      let zR=mix(mix(0.05,0.16,warm),0.015,night),zG=mix(mix(0.29,0.22,warm),0.025,night),zB=mix(mix(0.68,0.48,warm),0.07,night);
      r=mix(hR,zR,yP);g=mix(hG,zG,yP);b=mix(hB,zB,yP);
      // Soft cumulus clouds in cubemap reflection
      const cx=rx/(ry+0.18)*2.0,cz=rz/(ry+0.18)*2.0;
      const cn=0.5+0.28*Math.sin(cx*1.7+Math.cos(cz*1.3))+0.22*Math.cos(cz*2.3-Math.sin(cx*1.9));
      const cm=ss(0.56-cl*0.24,0.82-cl*0.20,cn)*ss(0.02,0.16,ry);
      const cR=mix(mix(0.98,1.0,warm),0.14,night),cG=mix(mix(0.99,0.78,warm),0.18,night),cB=mix(mix(1.0,0.55,warm),0.30,night);
      r=mix(r,cR,cm*0.78);g=mix(g,cG,cm*0.78);b=mix(b,cB,cm*0.78);
      // Distant sunlit city silhouette near horizon
      const az=Math.atan2(rz,rx);
      const bldH=0.08+0.10*Math.abs(Math.sin(Math.floor(az*9.0)*12.7+1.1));
      if(ry<bldH){
       const bT=1-ss(bldH-0.02,bldH,ry);
       const wR=mix(0.24,0.06,night),wG=mix(0.32,0.10,night),wB=mix(0.40,0.20,night);
       r=mix(r,wR,bT*0.72);g=mix(g,wG,bT*0.72);b=mix(b,wB,bT*0.72);
       if(night>0.25&&((Math.floor(az*48)+Math.floor(ry*80))%3===0)){r+=0.55*night;g+=0.42*night;b+=0.15*night;}
      }
      // Blazing sun specular disc
      const sd=Math.max(0,rx*sun[0]+ry*sun[1]+rz*sun[2]);
      const glow=Math.pow(sd,16)*(0.30+warm*0.45)+Math.pow(sd,180)*1.35;
      r+=glow*(1.0-cl*0.6);g+=glow*(0.92-warm*0.22)*(1.0-cl*0.6);b+=glow*(0.72-warm*0.35)*(1.0-cl*0.6);
     }else{
      // Warm asphalt & concrete ground bounce
      const gF=ss(0.0,-0.45,ry);
      r=mix(mix(0.42,0.50,warm),0.06,night)*(1-gF*0.45);
      g=mix(mix(0.44,0.40,warm),0.08,night)*(1-gF*0.45);
      b=mix(mix(0.48,0.34,warm),0.14,night)*(1-gF*0.45);
     }
     buf[p++]=Math.max(0,Math.min(255,Math.round(clamp01(r)*255)));
     buf[p++]=Math.max(0,Math.min(255,Math.round(clamp01(g)*255)));
     buf[p++]=Math.max(0,Math.min(255,Math.round(clamp01(b)*255)));
     buf[p++]=255;
    }
   }
   gl.texImage2D(target,0,gl.RGBA,SZ,SZ,0,gl.RGBA,gl.UNSIGNED_BYTE,buf);
  }
  gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindTexture(gl.TEXTURE_CUBE_MAP,null);
  return tex;
 }

 function renderer(canvas){
  let gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
  if(!gl)throw Error('WebGL 2 is not available. Use Chrome or Edge with graphics acceleration enabled.');
  const hasFloat=!!gl.getExtension('EXT_color_buffer_float');

  function compile(vsrc,fsrc){
   function sh(type,src){
    let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
   }
   let p=gl.createProgram();
   gl.attachShader(p,sh(gl.VERTEX_SHADER,vsrc));
   gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fsrc));
   gl.linkProgram(p);
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
   return p;
  }

  let prog=compile(vs,fs);
  let shadowProg=compile(shadowVS,shadowFS);
  let bbProg=compile(billboardVS,billboardFS);
  let extractProg=compile(quadVS,extractFS);
  let blurProg=compile(quadVS,blurFS);
  let postProg=compile(quadVS,postFS);
  let quadVAO=gl.createVertexArray();

  let u={},us={},ubb={},ue={},ub={},up={};
  for(let k of ['vp','m','lightVP','uShadowMap','eye','sun','haze','headPosL','headPosR','headDir','tailPos','tailCol','policePos','fog','warm','night','wetness','cloudiness','uTime','lod','detailQuality','policeFlash','uShadowOn','uShadowTexel','uLinearOut','uHdrScale','uGarage','uRain','uEnhance','uTexAlbedo','uTexNormal','uEnvMap','uPBR'])u[k]=gl.getUniformLocation(prog,k);
  for(let k of ['vp','m'])us[k]=gl.getUniformLocation(shadowProg,k);
  for(let k of ['vp','uCenter','uRight','uUp','uSize','uRot','uSmokeTex','uColor','uLinearOut','uHdrScale'])ubb[k]=gl.getUniformLocation(bbProg,k);
  for(let k of ['uTex','uTexel','uInvHdrScale','uThresh'])ue[k]=gl.getUniformLocation(extractProg,k);
  for(let k of ['uTex','uDir'])ub[k]=gl.getUniformLocation(blurProg,k);
  for(let k of ['uScene','uBloom','uSunScreen','uInvHdrScale','uBloomAmt','uSpeedFX','uWarm','uNight','uRainFX','uTime','uAspect'])up[k]=gl.getUniformLocation(postProg,k);

  let bbVao=gl.createVertexArray(),bbBuf=gl.createBuffer();
  gl.bindVertexArray(bbVao);gl.bindBuffer(gl.ARRAY_BUFFER,bbBuf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.bindVertexArray(null);
  const smokeTex=(()=>{
   const sc=document.createElement('canvas');sc.width=128;sc.height=128;
   const sctx=sc.getContext('2d');sctx.clearRect(0,0,128,128);
   for(let [lx,ly,lr,la] of [[64,64,54,0.52],[46,56,36,0.34],[82,58,34,0.34],[58,44,32,0.32],[68,78,34,0.30],[44,74,28,0.24],[84,74,26,0.24]]){
    let grd=sctx.createRadialGradient(lx,ly,lr*0.08,lx,ly,lr);
    grd.addColorStop(0,`rgba(255,255,255,${la})`);grd.addColorStop(0.55,`rgba(242,244,248,${la*0.58})`);grd.addColorStop(1,'rgba(220,226,234,0)');
    sctx.fillStyle=grd;sctx.beginPath();sctx.arc(lx,ly,lr,0,Math.PI*2);sctx.fill();
   }
   const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sc);gl.generateMipmap(gl.TEXTURE_2D);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.bindTexture(gl.TEXTURE_2D,null);return t;
  })();

  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);

  // PBR texture arrays + environment cubemap (built lazily the first time PBR is enabled)
  let pbrTex=null,pbrGen=null,envCube=null,lastEnvKey='',pbrFailed=false;
  const dummyArr=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,dummyArr);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,1,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,255]));
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  const dummyCube=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_CUBE_MAP,dummyCube);
  for(let f=0;f<6;f++)gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([140,170,210,255]));
  gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,null);gl.bindTexture(gl.TEXTURE_CUBE_MAP,null);
  const dummyShadow=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,dummyShadow);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.bindTexture(gl.TEXTURE_2D,null);
  function ensurePBR(envName,env,isGarage){
   if(pbrFailed)return false;
   try{
    if(!pbrTex){
     if(!pbrGen)pbrGen=buildPBRTexturesGen(gl);
     let st=pbrGen.next();
     if(!st.done)return false;
     pbrTex=st.value;pbrGen=null;
    }
    let key=envName+':'+(isGarage?1:0);
    if(!envCube||key!==lastEnvKey){envCube=buildEnvCubemap(gl,envCube,env,isGarage);lastEnvKey=key;}
    return true;
   }catch(err){console.warn('UH: PBR textures unavailable, using procedural materials.',err&&err.message);pbrFailed=true;return false;}
  }

  // Shadow map state
  let shadowFBO=null,shadowTex=null,shadowSize=0,shadowReady=false,shadowActive=false;
  let curLightVP=new Float32Array(16);
  function ensureShadow(size){
   if(size<=0)return false;
   size=Math.min(size,gl.getParameter(gl.MAX_TEXTURE_SIZE)|0||2048);
   if(shadowReady&&shadowSize===size)return true;
   if(shadowFBO)gl.deleteFramebuffer(shadowFBO);
   if(shadowTex)gl.deleteTexture(shadowTex);
   shadowTex=gl.createTexture();
   gl.bindTexture(gl.TEXTURE_2D,shadowTex);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   shadowFBO=gl.createFramebuffer();
   gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFBO);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadowTex,0);
   gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
   shadowReady=(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE);
   shadowSize=size;
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   gl.bindTexture(gl.TEXTURE_2D,null);
   return shadowReady;
  }

  // HDR Scene (with 4x MSAA multisampled buffer) + Quarter-Res Bloom FBOs
  let sceneFBO=null,sceneTex=null,sceneDepth=null,msFBO=null,msColor=null,msDepth=null,bloomFBO=[null,null],bloomTex=[null,null];
  let fbMS=-1,fbW=0,fbH=0,bW=0,bH=0,postReady=false,postActive=false,isHDR=false,hadShadow=false,usedPBR=false;
  function makeColorTex(w,h,hdr){
   let t=gl.createTexture();
   gl.bindTexture(gl.TEXTURE_2D,t);
   gl.texImage2D(gl.TEXTURE_2D,0,hdr?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,hdr?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   return t;
  }
  function ensurePost(w,h){
   const wantMS=window.__UH_MSAA===undefined?4:window.__UH_MSAA;
    if(postReady&&fbW===w&&fbH===h&&fbMS===wantMS)return true;
   if(sceneFBO)gl.deleteFramebuffer(sceneFBO);
   if(sceneTex)gl.deleteTexture(sceneTex);
   if(sceneDepth)gl.deleteRenderbuffer(sceneDepth);
   if(msFBO)gl.deleteFramebuffer(msFBO);if(msColor)gl.deleteRenderbuffer(msColor);if(msDepth)gl.deleteRenderbuffer(msDepth);
   msFBO=msColor=msDepth=null;
   for(let i=0;i<2;i++){if(bloomFBO[i])gl.deleteFramebuffer(bloomFBO[i]);if(bloomTex[i])gl.deleteTexture(bloomTex[i]);}
   let tryModes=hasFloat?[true,false]:[false];
   postReady=false;
   for(let hdr of tryModes){
    sceneTex=makeColorTex(w,h,hdr);
    sceneDepth=gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER,sceneDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
    sceneFBO=gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,sceneFBO);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sceneTex,0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,sceneDepth);
    let ok=(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE);
    bW=Math.max(2,w>>2);bH=Math.max(2,h>>2);
    for(let i=0;i<2&&ok;i++){
     bloomTex[i]=makeColorTex(bW,bH,hdr);
     bloomFBO[i]=gl.createFramebuffer();
     gl.bindFramebuffer(gl.FRAMEBUFFER,bloomFBO[i]);
     gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,bloomTex[i],0);
     ok=(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.bindTexture(gl.TEXTURE_2D,null);
    if(ok){
     postReady=true;isHDR=hdr;fbW=w;fbH=h;fbMS=wantMS;
     try{
      const samples=Math.min(wantMS,gl.getParameter(gl.MAX_SAMPLES)|0);
      if(samples>1){
       msColor=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,msColor);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,hdr?gl.RGBA16F:gl.RGBA8,w,h);
       msDepth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,msDepth);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,gl.DEPTH_COMPONENT24,w,h);
       msFBO=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,msFBO);
       gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,msColor);
       gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,msDepth);
       if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
        gl.deleteFramebuffer(msFBO);gl.deleteRenderbuffer(msColor);gl.deleteRenderbuffer(msDepth);msFBO=msColor=msDepth=null;
       }
      }
     }catch(e){console.warn('UH MSAA FBO:',e&&e.message);msFBO=msColor=msDepth=null;}
     gl.bindRenderbuffer(gl.RENDERBUFFER,null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
     break;
    }
   }
   return postReady;
  }

  let draws=0,triangles=0,curW=1,curH=1,curVP=new Float32Array(16),curRight=[1,0,0],curUp=[0,1,0],curEnv=ENVIRONMENTS.day,curGarage=false,curTime=0;
  const identity=model();

  return {
   gl,
   upload:m=>m.upload(gl),
   beginShadow(center,sunDir,radius,size){
    shadowActive=false;
    if(!ensureShadow(size))return false;
    let sDir=norm(sunDir);
    if(sDir[1]<0.16)sDir=norm([sDir[0],0.22,sDir[2]]);
    let baseEye=[sDir[0]*155,sDir[1]*155,sDir[2]*155];
    let V0=look(baseEye,[0,0,0]);
    let cx=V0[0]*center[0]+V0[4]*center[1]+V0[8]*center[2]+V0[12];
    let cy=V0[1]*center[0]+V0[5]*center[1]+V0[9]*center[2]+V0[13];
    let cz=V0[2]*center[0]+V0[6]*center[1]+V0[10]*center[2]+V0[14];
    let texel=(radius*2)/size;
    cx=Math.floor(cx/texel)*texel;cy=Math.floor(cy/texel)*texel;
    let P0=ortho(cx-radius,cx+radius,cy-radius,cy+radius,-cz-170,-cz+170);
    curLightVP=mul(P0,V0);
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFBO);
    gl.viewport(0,0,size,size);
    gl.colorMask(false,false,false,false);
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
    gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(2.4,4.5);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(shadowProg);
    gl.uniformMatrix4fv(us.vp,false,curLightVP);
    shadowActive=true;
    return true;
   },
   drawShadow(mesh,m=identity){
    if(!shadowActive||!mesh||!mesh.count)return;
    gl.uniformMatrix4fv(us.m,false,m);
    gl.bindVertexArray(mesh.vao);
    gl.drawArrays(gl.TRIANGLES,0,mesh.count);
    draws++;triangles+=mesh.count/3;
   },
   endShadow(){
    if(!shadowActive)return;
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.colorMask(true,true,true,true);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   },
   begin(eye,at,fov,quality,envOrMenu,opts={}){
    let cw=opts.vw||canvas.clientWidth||1,ch=opts.vh||canvas.clientHeight||1;
    let ratio=Math.min(devicePixelRatio||1,quality.dpr,Math.sqrt(quality.pixels/Math.max(1,cw*ch)))*quality.scale;
    let w=Math.max(1,Math.round(cw*ratio)),h=Math.max(1,Math.round(ch*ratio));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    curW=w;curH=h;
    let isObjEnv=envOrMenu&&typeof envOrMenu==='object';
    let envName0=isObjEnv?(envOrMenu.envKey||'day'):typeof envOrMenu==='string'?envOrMenu:(envOrMenu===true?'sunset':'day');
    let usePBR=!!opts.pbr&&ensurePBR(envName0,ENVIRONMENTS[envName0]||ENVIRONMENTS.day,!!opts.garage);
    usedPBR=usePBR;hadShadow=shadowActive;
    postActive=!!opts.bloom&&ensurePost(w,h);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,postActive?(msFBO||sceneFBO):null);
    gl.viewport(0,0,w,h);
    gl.clearColor(0,0,0,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog);
    let V=look(eye,at,opts.roll||0);
    curRight=[V[0],V[4],V[8]];curUp=[V[1],V[5],V[9]];
    curVP=mul(perspective(fov,w/h,.12,quality.far),V);
    gl.uniformMatrix4fv(u.vp,false,curVP);
    gl.uniformMatrix4fv(u.lightVP,false,curLightVP);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,usePBR?pbrTex.albedo:dummyArr);gl.uniform1i(u.uTexAlbedo,0);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D_ARRAY,usePBR?pbrTex.normal:dummyArr);gl.uniform1i(u.uTexNormal,1);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_CUBE_MAP,usePBR?envCube:dummyCube);gl.uniform1i(u.uEnvMap,2);
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,shadowActive?shadowTex:dummyShadow);gl.uniform1i(u.uShadowMap,3);
    gl.uniform1f(u.uPBR,usePBR?1:0);
    gl.uniform1f(u.uShadowOn,shadowActive?1:0);
    gl.uniform1f(u.uShadowTexel,shadowActive?1/shadowSize:0);
    gl.uniform1f(u.uLinearOut,postActive?1:0);
    gl.uniform1f(u.uHdrScale,postActive?(isHDR?1.0:0.5):1.0);
    gl.uniform3fv(u.eye,eye);
    let env=isObjEnv?envOrMenu:typeof envOrMenu==='string'?(ENVIRONMENTS[envOrMenu]||ENVIRONMENTS.day):(envOrMenu===true?ENVIRONMENTS.sunset:ENVIRONMENTS.day);
    curEnv=env;curGarage=!!opts.garage;curTime=opts.time||0;
    gl.uniform1f(u.uGarage,curGarage?1:0);
    gl.uniform1f(u.uEnhance,opts.enhance!==false?1:0);
    gl.uniform1f(u.uRain,(!curGarage&&env.rain)?1:0);
    if(curGarage){
     gl.uniform3fv(u.sun,[.45,.88,.55]);
     gl.uniform3fv(u.haze,[.03,.05,.09]);
     gl.uniform1f(u.fog,.0055);
     gl.uniform1f(u.warm,.18);
     gl.uniform1f(u.night,.42);
     gl.uniform1f(u.wetness,.45);
     gl.uniform1f(u.cloudiness,0);
    }else{
     gl.uniform3fv(u.sun,env.sun);
     gl.uniform3fv(u.haze,env.haze);
     gl.uniform1f(u.fog,quality.fog*(env.fogMult||1));
     gl.uniform1f(u.warm,env.warm);
     gl.uniform1f(u.night,env.night);
     gl.uniform1f(u.wetness,env.wet);
     gl.uniform1f(u.cloudiness,env.cloud);
    }
    gl.uniform1f(u.uTime,curTime);
    gl.uniform1f(u.detailQuality,quality.lod>=200?2:quality.lod>=130?1:0);
    gl.uniform3fv(u.headPosL,opts.headPosL||[0,-999,0]);
    gl.uniform3fv(u.headPosR,opts.headPosR||[0,-999,0]);
    gl.uniform3fv(u.headDir,opts.headDir||[0,0,-1]);
    gl.uniform3fv(u.tailPos,opts.tailPos||[0,-999,0]);
    gl.uniform3fv(u.tailCol,opts.tailCol||[0,0,0]);
    gl.uniform3fv(u.policePos,opts.policePos||[0,-999,0]);
    gl.uniform1f(u.policeFlash,opts.policeFlash||0);
    draws=0;triangles=0;
    shadowActive=false;
   },
   draw(mesh,m=identity,lod=0){
    if(!mesh||!mesh.count)return;
    gl.uniform1f(u.lod,lod);
    gl.uniformMatrix4fv(u.m,false,m);
    gl.bindVertexArray(mesh.vao);
    gl.drawArrays(gl.TRIANGLES,0,mesh.count);
    draws++;triangles+=mesh.count/3;
   },
   drawBillboards(list,count){
    let n=count!==undefined?count:(list?list.length:0);
    if(!list||n<=0)return;
    gl.useProgram(bbProg);
    gl.enable(gl.BLEND);gl.depthMask(false);
    gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,smokeTex);
    gl.uniform1i(ubb.uSmokeTex,4);
    gl.uniformMatrix4fv(ubb.vp,false,curVP);
    gl.uniform3fv(ubb.uRight,curRight);
    gl.uniform3fv(ubb.uUp,curUp);
    gl.uniform1f(ubb.uLinearOut,postActive?1:0);
    gl.uniform1f(ubb.uHdrScale,postActive?(isHDR?1.0:0.5):1.0);
    gl.bindVertexArray(bbVao);
    for(let i=0;i<n;i++){
     let b=list[i];
     let alpha=b.a0*(b.life/b.maxLife);
     if(alpha<0.01)continue;
     gl.blendFunc(gl.SRC_ALPHA,b.add?gl.ONE:gl.ONE_MINUS_SRC_ALPHA);
     gl.uniform3f(ubb.uCenter,b.x,b.y,b.z);
     gl.uniform1f(ubb.uSize,b.size);
     gl.uniform1f(ubb.uRot,b.rot||0);
     gl.uniform4f(ubb.uColor,b.r,b.g,b.b,alpha);
     gl.drawArrays(gl.TRIANGLES,0,6);
     draws++;triangles+=2;
    }
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(true);gl.disable(gl.BLEND);
    gl.useProgram(prog);
   },
   endPost(eye,opts={}){
    if(!postActive)return;
    if(msFBO){
     gl.bindFramebuffer(gl.READ_FRAMEBUFFER,msFBO);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,sceneFBO);
     gl.blitFramebuffer(0,0,fbW,fbH,0,0,fbW,fbH,gl.COLOR_BUFFER_BIT,gl.NEAREST);
     gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
    }
    let invScale=isHDR?1.0:2.0;
    gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.disable(gl.BLEND);
    gl.bindVertexArray(quadVAO);

    // 1. Extract bright emissive & specular highlights to quarter-res Bloom FBO 0
    gl.bindFramebuffer(gl.FRAMEBUFFER,bloomFBO[0]);
    gl.viewport(0,0,bW,bH);
    gl.useProgram(extractProg);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,sceneTex);
    gl.uniform1i(ue.uTex,0);
    gl.uniform2f(ue.uTexel,1/curW,1/curH);
    gl.uniform1f(ue.uInvHdrScale,invScale);
    gl.uniform1f(ue.uThresh,isHDR?1.12:0.88);
    gl.drawArrays(gl.TRIANGLES,0,3);

    // 2. Two-iteration separable Gaussian blur (wide lush cinema glow)
    gl.useProgram(blurProg);
    gl.uniform1i(ub.uTex,0);
    for(let pass=0;pass<2;pass++){
     let sp=pass===0?1.0:1.95;
     gl.bindFramebuffer(gl.FRAMEBUFFER,bloomFBO[1]);
     gl.bindTexture(gl.TEXTURE_2D,bloomTex[0]);
     gl.uniform2f(ub.uDir,sp/bW,0);
     gl.drawArrays(gl.TRIANGLES,0,3);
     gl.bindFramebuffer(gl.FRAMEBUFFER,bloomFBO[0]);
     gl.bindTexture(gl.TEXTURE_2D,bloomTex[1]);
     gl.uniform2f(ub.uDir,0,sp/bH);
     gl.drawArrays(gl.TRIANGLES,0,3);
    }

    // Project sun direction to screen space for volumetric glare / anamorphic flare
    let sunScreen=[0.5,0.5,0.0];
    if(!curGarage&&curEnv.cloud<0.75){
     let sd=norm(curEnv.sun);
     let sx=eye[0]+sd[0]*400,sy=eye[1]+sd[1]*400,sz=eye[2]+sd[2]*400;
     let cx=curVP[0]*sx+curVP[4]*sy+curVP[8]*sz+curVP[12];
     let cy=curVP[1]*sx+curVP[5]*sy+curVP[9]*sz+curVP[13];
     let cw=curVP[3]*sx+curVP[7]*sy+curVP[11]*sz+curVP[15];
     if(cw>0.1){
      let nx=cx/cw*0.5+0.5,ny=cy/cw*0.5+0.5;
      let vis=Math.max(0,1-Math.hypot((nx-0.5)*1.4,(ny-0.5)*1.4))*Math.max(0,1-curEnv.cloud*1.1);
      sunScreen=[nx,ny,vis*(0.16+curEnv.warm*0.14)];
     }
    }

    // 3. Final ACES Filmic Composite to default framebuffer
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,curW,curH);
    gl.useProgram(postProg);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,sceneTex);gl.uniform1i(up.uScene,0);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,bloomTex[0]);gl.uniform1i(up.uBloom,1);
    gl.uniform3fv(up.uSunScreen,sunScreen);
    gl.uniform1f(up.uInvHdrScale,invScale);
    let bloomAmt=curGarage?0.20:(0.145+curEnv.warm*0.09+curEnv.night*0.17);
    gl.uniform1f(up.uBloomAmt,bloomAmt);
    gl.uniform1f(up.uSpeedFX,Math.min(.28,opts.speedFX||0));
    gl.uniform1f(up.uWarm,curGarage?0.18:curEnv.warm);
    gl.uniform1f(up.uNight,curGarage?0.35:curEnv.night);
    gl.uniform1f(up.uRainFX,(!curGarage&&curEnv.rain)?1.0:0.0);
    gl.uniform1f(up.uTime,curTime);
    gl.uniform1f(up.uAspect,curW/Math.max(1,curH));
    gl.drawArrays(gl.TRIANGLES,0,3);

    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
    gl.useProgram(prog);
   },
   overlay(mesh,angle,size,y){
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,dummyArr);gl.uniform1i(u.uTexAlbedo,0);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D_ARRAY,dummyArr);gl.uniform1i(u.uTexNormal,1);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_CUBE_MAP,dummyCube);gl.uniform1i(u.uEnvMap,2);
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,dummyShadow);gl.uniform1i(u.uShadowMap,3);
    gl.uniform1f(u.uPBR,0);
    let sx=canvas.width/Math.max(1,canvas.clientWidth),sy=canvas.height/Math.max(1,canvas.clientHeight);
    let w=Math.round(size*sx),h=Math.round(size*sy),x=Math.round((canvas.width-w)/2),z=Math.round(canvas.height-(y+size)*sy);
    gl.enable(gl.SCISSOR_TEST);gl.scissor(x,z,w,h);gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.SCISSOR_TEST);
    gl.viewport(x,z,w,h);
    gl.uniformMatrix4fv(u.vp,false,mul(perspective(.46,w/h,.1,30),look([0,6.3,3.7],[0,0,0])));
    gl.uniform3fv(u.eye,[0,6.3,3.7]);gl.uniform3fv(u.sun,[-.3,.95,.2]);
    gl.uniform1f(u.fog,0);gl.uniform1f(u.warm,0);gl.uniform1f(u.night,0);gl.uniform1f(u.wetness,0);gl.uniform1f(u.policeFlash,0);
    gl.uniform1f(u.uShadowOn,0);gl.uniform1f(u.uLinearOut,0);gl.uniform1f(u.uHdrScale,1);gl.uniform1f(u.uGarage,0);gl.uniform1f(u.uRain,0);
    gl.uniform3fv(u.tailCol,[0,0,0]);
    gl.uniform1f(u.detailQuality,2);gl.uniform1f(u.lod,0);
    gl.uniformMatrix4fv(u.m,false,model(0,0,0,-angle));
    gl.bindVertexArray(mesh.vao);gl.drawArrays(gl.TRIANGLES,0,mesh.count);
    draws++;triangles+=mesh.count/3;
    gl.viewport(0,0,canvas.width,canvas.height);
   },
   caps:()=>({hdr:postActive&&isHDR,shadow:hadShadow,post:postActive,pbr:usedPBR,msaa:postActive?!!msFBO:true,shadowSize}),
   stats:()=>({draws,triangles})
  };
 }
 return {C,Mesh,model,rx,rz,mul,look,perspective,ortho,renderer,vs,fs,sky,skyMatrix,ENVIRONMENTS};
})();
if(typeof module!=='undefined')module.exports=G;



// URBAN HAVOC v0.06 — Offline Synthesised Web Audio Engine
const EngineAudio=(()=>{
 let ctx,voices=[],filter,mix,master,noiseGain,tyreGain,rainGain,sirenOsc,sirenGain,noiseBuffer;
 let failed=false,lastImpact=-1,lastGear=1,shiftAt=-1,hornActive=false,hornOscs=[];
 function start(){
  if(failed)return;
  try{
   if(!ctx){
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
    let comp=ctx.createDynamicsCompressor();comp.connect(master);
    filter=ctx.createBiquadFilter();filter.type='lowpass';filter.Q.value=.9;filter.connect(comp);
    mix=ctx.createGain();mix.gain.value=.12;mix.connect(filter);
    for(let [type,level] of [['triangle',.65],['sawtooth',.24],['sine',.35]]){
     let o=ctx.createOscillator(),g=ctx.createGain();
     o.type=type;g.gain.value=level;o.connect(g);g.connect(mix);o.start();voices.push(o);
    }
    let buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),d=buf.getChannelData(0),p=0;
    for(let i=0;i<d.length;i++){p=.85*p+.15*(Math.random()*2-1);d[i]=p;}
    noiseBuffer=buf;
    let n=ctx.createBufferSource();n.buffer=buf;n.loop=true;
    noiseGain=ctx.createGain();noiseGain.gain.value=0;n.connect(noiseGain);noiseGain.connect(comp);
    let tyres=ctx.createBiquadFilter();tyres.type='bandpass';tyres.frequency.value=1080;tyres.Q.value=1.4;
    tyreGain=ctx.createGain();tyreGain.gain.value=0;n.connect(tyres);tyres.connect(tyreGain);tyreGain.connect(comp);
    let rainFilter=ctx.createBiquadFilter();rainFilter.type='highpass';rainFilter.frequency.value=1400;
    rainGain=ctx.createGain();rainGain.gain.value=0;n.connect(rainFilter);rainFilter.connect(rainGain);rainGain.connect(comp);
    n.start();
    sirenOsc=ctx.createOscillator();sirenOsc.type='triangle';sirenOsc.frequency.value=680;
    sirenGain=ctx.createGain();sirenGain.gain.value=0;
    sirenOsc.connect(sirenGain);sirenGain.connect(comp);sirenOsc.start();
   }
   ctx.resume().catch(()=>{});
  }catch(e){failed=true;}
 }
 function horn(on,fx=1){
  if(!ctx||!master)return;
  if(on&&!hornActive&&fx>0){
   hornActive=true;let t=ctx.currentTime;
   hornOscs=[392,493.88].map(freq=>{
    let o=ctx.createOscillator(),g=ctx.createGain();o.type='sawtooth';o.frequency.value=freq;
    let f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=1400;
    g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.085*fx,t+.03);
    o.connect(f);f.connect(g);g.connect(master);o.start(t);return {o,g};
   });
  }else if(!on&&hornActive){
   hornActive=false;let t=ctx.currentTime;
   for(let {o,g} of hornOscs){try{g.gain.setTargetAtTime(.0001,t,.02);o.stop(t+.12);}catch(e){console.warn('UH:',e&&e.message);}}
   hornOscs=[];
  }
 }
 function update(v,throttle,playing,volume,muted,engineVolume=1,slip=0,boost=false,profile=1,effectsVolume=1,sirenLevel=0,rainLevel=0){
  if(!ctx||!master||!noiseGain)return;
  let t=ctx.currentTime,s=Math.abs(v),load=Number(throttle)||0;
  let gear=Math.min(6,1+Math.floor(s/8.5)),rpmBase=850+Math.min(5600,s*[0,510,317,224,173,140,113][gear])+load*380;
  if(gear!==lastGear){lastGear=gear;shiftAt=t;}
  let shift=Math.max(0,1-(t-shiftAt)*4.2);
  let f=rpmBase/60*2*profile*(boost?1.14:1)*(1-shift*.14);
  [f,f*2.008,f*.499].forEach((x,i)=>voices[i].frequency.setTargetAtTime(Math.max(20,x),t,.08));
  filter.frequency.setTargetAtTime(140+s*12+load*280+(boost?820:0),t,.11);
  mix.gain.setTargetAtTime((.065+load*.12+(boost?.06:0))*engineVolume*(1-shift*.36),t,.09);
  noiseGain.gain.setTargetAtTime(Math.min(.16,.009+s*s*.000057+(boost?.05:0))*effectsVolume,t,.14);
  if(tyreGain)tyreGain.gain.setTargetAtTime(playing?Math.min(.13,Math.max(0,slip-.7)*.020)*effectsVolume:0,t,.08);
  if(rainGain)rainGain.gain.setTargetAtTime(playing&&rainLevel>0?.065*rainLevel*effectsVolume:0,t,.25);
  if(sirenGain&&sirenOsc){
   if(playing&&sirenLevel>0){
    sirenOsc.frequency.setTargetAtTime(660+Math.sin(t*5.4)*260,t,.04);
    sirenGain.gain.setTargetAtTime(.055*Math.min(1,sirenLevel)*effectsVolume,t,.08);
   }else sirenGain.gain.setTargetAtTime(0,t,.12);
  }
  master.gain.setTargetAtTime(playing&&!muted?volume*.75:0,t,.055);
 }
 function chime(tier,fx=1){
  if(!ctx||!master||fx<=0)return;
  let t=ctx.currentTime,base=[523.25,587.33,659.25,783.99,880,1046.5,1174.66,1318.5][Math.min(7,Math.max(0,tier|0))];
  for(let i=0;i<2;i++){
   let o=ctx.createOscillator(),g=ctx.createGain(),at=t+i*.07;
   o.type='triangle';o.frequency.setValueAtTime(base*(i?1.5:1),at);
   g.gain.setValueAtTime(.001,at);g.gain.exponentialRampToValueAtTime(Math.max(.001,.11*fx),at+.015);g.gain.exponentialRampToValueAtTime(.001,at+.26);
   o.connect(g);g.connect(master);o.start(at);o.stop(at+.28);
  }
 }
 function whoosh(fx=1){
  if(!ctx||!master||!noiseBuffer||fx<=0)return;
  let t=ctx.currentTime,src=ctx.createBufferSource(),bp=ctx.createBiquadFilter(),g=ctx.createGain();
  src.buffer=noiseBuffer;bp.type='bandpass';bp.Q.value=1.2;bp.frequency.setValueAtTime(500,t);bp.frequency.exponentialRampToValueAtTime(3200,t+.38);
  g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(Math.max(.001,.2*fx),t+.08);g.gain.exponentialRampToValueAtTime(.001,t+.45);
  src.connect(bp);bp.connect(g);g.connect(master);src.start(t);src.stop(t+.46);
 }
 function cue(kind,fx=1){
  if(!ctx||!master||fx<=0)return;
  let t=ctx.currentTime;
  if(kind==='impact'&&t-lastImpact<.22)return;if(kind==='impact')lastImpact=t;
  let comp=ctx.createGain(),o=ctx.createOscillator();
  o.type=(kind==='impact'||kind==='foot'||kind==='land'||kind==='boost')?'triangle':'sine';
  let f=kind==='gun'?190:kind==='impact'?95:kind==='failed'?280:kind==='completed'||kind==='level'?660:kind==='gem'?990:kind==='coin'?880:kind==='land'?105:kind==='foot'?82:kind==='boost'?185:kind==='drift'?430:kind==='stunt'?590:440;
  o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(kind==='gun'?55:kind==='impact'?40:kind==='failed'?150:f*1.5,t+.20);
  comp.gain.setValueAtTime(.001,t);comp.gain.exponentialRampToValueAtTime(Math.max(.001,(kind==='impact'?.24:.15)*fx),t+.02);
  comp.gain.exponentialRampToValueAtTime(.001,t+.27);
  o.connect(comp);comp.connect(master);o.start(t);o.stop(t+.28);
  if((kind==='impact'||kind==='gun')&&noiseBuffer){
   let src=ctx.createBufferSource(),hp=ctx.createBiquadFilter(),gain=ctx.createGain();
   src.buffer=noiseBuffer;hp.type='lowpass';hp.frequency.setValueAtTime(1600,t);hp.frequency.exponentialRampToValueAtTime(220,t+.18);
   gain.gain.setValueAtTime(.14*fx,t);gain.gain.exponentialRampToValueAtTime(.001,t+.22);
   src.connect(hp);hp.connect(gain);gain.connect(master);src.start(t);src.stop(t+.23);
  }
  if(kind==='completed'||kind==='level'){
   for(let i=0;i<3;i++){
    let note=ctx.createOscillator(),gain=ctx.createGain(),at=t+.12+i*.075;
    note.type='sine';note.frequency.value=[660,825,990][i];
    gain.gain.setValueAtTime(.001,at);gain.gain.exponentialRampToValueAtTime(Math.max(.001,.07*fx),at+.018);
    gain.gain.exponentialRampToValueAtTime(.001,at+.18);
    note.connect(gain);gain.connect(master);note.start(at);note.stop(at+.19);
   }
  }
 }
 let amb=null;
 function ambience(kind,level,fx){
  if(!ctx||!master||!noiseBuffer)return;
  if(!amb){amb={};for(let [n,type,f,q,lfo] of [['city','lowpass',380,.7,0],['wind','bandpass',700,.6,.18],['surf','lowpass',1100,.5,.11]]){let src=ctx.createBufferSource();src.buffer=noiseBuffer;src.loop=true;let flt=ctx.createBiquadFilter();flt.type=type;flt.frequency.value=f;flt.Q.value=q;let g=ctx.createGain();g.gain.value=0;src.connect(flt);flt.connect(g);g.connect(master);src.start();amb[n]={g,lfo,phase:Math.random()*6};}}
  let t=ctx.currentTime;for(let n in amb){let a=amb[n],want=(kind===n?level:0)*fx;if(a.lfo)want*=.65+.35*Math.sin(t*a.lfo*6.283+a.phase);a.g.gain.setTargetAtTime(Math.max(0,want)*({city:.08,wind:.07,surf:.10}[n]),t,.8);}
 }

 // v6.3 Offline Synthesised 4-Station FM Radio (100% Web Audio, zero external assets)
 const STATIONS=[
  {id:'off',      name:'RADIO OFF',          bpm:0,   notes:[],                               bass:[],              wave:'triangle', style:'off'},
  {id:'synth',    name:'88.5 COASTAL SYNTH', bpm:114, notes:[220,261.63,329.63,392,440,392,329.63,293.66,261.63,329.63,392,440,523.25,440,392,329.63], bass:[110,110,87.31,87.31,98,98,82.41,98], wave:'sawtooth', style:'synth'},
  {id:'lofi',     name:'94.1 HARBOUR LO-FI', bpm:84,  notes:[261.63,329.63,392,493.88,0,440,392,329.63,293.66,349.23,440,523.25,0,392,349.23,329.63], bass:[130.81,0,110,0,116.54,0,98,0], wave:'triangle', style:'lofi'},
  {id:'overdrive',name:'101.7 OVERDRIVE FM', bpm:136, notes:[329.63,392,493.88,659.25,587.33,493.88,440,392,329.63,440,523.25,659.25,587.33,523.25,493.88,392], bass:[82.41,82.41,98,98,110,110,98,123.47], wave:'square', style:'overdrive'},
  {id:'phonk',    name:'107.9 NIGHT PHONK',  bpm:124, notes:[587.33,0,587.33,698.46,587.33,0,523.25,440,587.33,0,659.25,587.33,523.25,440,0,523.25], bass:[73.42,73.42,0,73.42,65.41,0,58.27,65.41], wave:'triangle', style:'phonk'}
 ];
 let radioBus=null,radioIdx=0,radioAcc=0,radioStep=0,radioVol=.45;
 function ensureRadio(){
  if(!ctx||!master)return null;
  if(!radioBus){
   radioBus=ctx.createGain();radioBus.gain.value=0;
   let lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2600;
   radioBus.connect(lp);lp.connect(master);
  }
  return radioBus;
 }
 function radioTrigger(st,step){
  let bus=ensureRadio();if(!bus)return;
  let t=ctx.currentTime,dur=60/st.bpm/2;
  // Kick on 0, 4, 8, 12 (or syncopated for lofi/phonk)
  let kickHit=(step%4===0)||(st.style==='phonk'&&step===10)||(st.style==='lofi'&&step===10);
  if(kickHit){
   let o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';
   o.frequency.setValueAtTime(st.style==='phonk'?145:125,t);o.frequency.exponentialRampToValueAtTime(38,t+.11);
   g.gain.setValueAtTime(.24,t);g.gain.exponentialRampToValueAtTime(.001,t+.14);
   o.connect(g);g.connect(bus);o.start(t);o.stop(t+.15);
  }
  // Snare / Hi-hat from shared noiseBuffer
  if(noiseBuffer&&(step%4===2||step%2===1)){
   let src=ctx.createBufferSource();src.buffer=noiseBuffer;
   let flt=ctx.createBiquadFilter(),g=ctx.createGain();
   if(step%4===2){
    flt.type='bandpass';flt.frequency.value=1650;flt.Q.value=.9;
    g.gain.setValueAtTime(st.style==='lofi'?.06:.11,t);g.gain.exponentialRampToValueAtTime(.001,t+.11);
    src.connect(flt);flt.connect(g);g.connect(bus);src.start(t);src.stop(t+.12);
   }else{
    flt.type='highpass';flt.frequency.value=4800;
    g.gain.setValueAtTime(.035,t);g.gain.exponentialRampToValueAtTime(.001,t+.045);
    src.connect(flt);flt.connect(g);g.connect(bus);src.start(t);src.stop(t+.05);
   }
  }
  // Bassline
  let bf=st.bass[Math.floor(step/2)%st.bass.length];
  if(bf>0&&(step%2===0)){
   let o=ctx.createOscillator(),g=ctx.createGain(),f=ctx.createBiquadFilter();
   o.type=st.style==='lofi'?'sine':'sawtooth';o.frequency.setValueAtTime(bf,t);
   f.type='lowpass';f.frequency.value=st.style==='phonk'?320:520;
   g.gain.setValueAtTime(.14,t);g.gain.exponentialRampToValueAtTime(.001,t+dur*1.75);
   o.connect(f);f.connect(g);g.connect(bus);o.start(t);o.stop(t+dur*1.8);
  }
  // Lead / Arp / Phonk Cowbell
  let nf=st.notes[step%st.notes.length];
  if(nf>0){
   let o=ctx.createOscillator(),g=ctx.createGain();
   o.type=st.wave;o.frequency.setValueAtTime(nf,t);
   let amp=st.style==='lofi'?.07:st.style==='phonk'?.085:.065;
   g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(amp,t+.012);g.gain.exponentialRampToValueAtTime(.001,t+dur*.88);
   o.connect(g);g.connect(bus);o.start(t);o.stop(t+dur*.92);
   if(st.style==='phonk'){
    let o2=ctx.createOscillator(),g2=ctx.createGain();o2.type='square';o2.frequency.setValueAtTime(nf*1.498,t);
    g2.gain.setValueAtTime(.035,t);g2.gain.exponentialRampToValueAtTime(.001,t+.09);
    o2.connect(g2);g2.connect(bus);o2.start(t);o2.stop(t+.1);
   }
  }
 }
 function radioTick(dt,active,vol){
  radioVol=vol;
  if(!ctx||!master)return;
  let bus=ensureRadio();if(!bus)return;
  let st=STATIONS[radioIdx];
  let on=active&&radioIdx>0&&vol>0.005;
  bus.gain.setTargetAtTime(on?vol*.52:0,ctx.currentTime,.12);
  if(!on)return;
  let stepLen=60/st.bpm/2;
  radioAcc+=dt;
  if(radioAcc>=stepLen){
   radioAcc=Math.min(radioAcc-stepLen,stepLen);
   radioTrigger(st,radioStep);
   radioStep=(radioStep+1)%16;
  }
 }
 function cycleRadio(dir=1){radioIdx=(radioIdx+dir+STATIONS.length)%STATIONS.length;radioAcc=0;radioStep=0;return STATIONS[radioIdx];}
 function setRadio(idx){radioIdx=Math.max(0,Math.min(STATIONS.length-1,idx|0));radioAcc=0;radioStep=0;return STATIONS[radioIdx];}
 function getRadio(){return STATIONS[radioIdx];}

 return {start,horn,update,cue,chime,whoosh,ambience,radioTick,cycleRadio,setRadio,getRadio,STATIONS,ambState:()=>amb&&Object.fromEntries(Object.entries(amb).map(([k,v])=>[k,+v.g.gain.value.toFixed(3)]))};
})();



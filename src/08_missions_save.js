// URBAN HAVOC v0.06 — Missions, 7 Game Modes, Garage Economy & Safe Schema v5 Save Migration
const Missions=(()=>{
 const KEY='uh.progress.v1',PRIMARY='uh.progress.v7',BACKUP='uh.progress.backup.v7',HISTORY='uh.progress.history.v7',MAX=1e9;
 const fields=['coins','diamonds','fares','nearMisses'];
 const extras=['xp','drifts','stunts','driftScore','stuntScore','bestCombo','travelled','pursuitsEscaped'];
 const lists=['collected','districts','achievements','ownedVehicles'];

 const ACH_DEFS=[
  ['first_fare','FIRST FARE','Complete your first taxi delivery',5],
  ['ten_fares','TEN FARES','Complete 10 taxi deliveries',10],
  ['first_drift','FIRST DRIFT','Score your first clean handbrake drift',5],
  ['drift_master','DRIFT MASTER','Reach 1,500 total drift score',10],
  ['first_jump','FIRST STUNT','Land a clean ramp or rooftop jump',5],
  ['near_miss','CLOSE CALL','Pull off 5 high-speed near misses',5],
  ['combo','COMBO MASTER','Reach a ×5 or higher combo streak',10],
  ['explorer6','CITY EXPLORER','Discover 6 of 16 districts',15],
  ['explorer','WORLD EXPLORER','Discover 10 of 16 districts',20],
  ['diamond','HIDDEN GEM','Collect a hidden diamond in the city',5],
  ['distance','10 KM CLUB','Drive 10 km across Harbour Metropolis',10],
  ['collector','GARAGE COLLECTOR','Own 5 or more vehicles in your garage',15],
  ['outlaw','PURSUIT ESCAPE ARTIST','Evade a Harbour Police pursuit',10],
  ['skydive','SKY DIVER','Bail out of an aircraft and land safely by parachute',10],
  ['ace_pilot','ACE PILOT','Fly or glide through 4 Golden Sky Rings',15],
  ['tycoon','PROPERTY TYCOON','Own 3 or more Harbour Metropolis properties',20],
  ['chopper_down','CHOPPER BUSTER','Shoot down a 4★+ Harbour Police Chopper',20]
 ];

 const fresh=()=>({
  coins:500,diamonds:10,fares:0,nearMisses:0,
  xp:0,drifts:0,stunts:0,driftScore:0,stuntScore:0,bestCombo:0,travelled:0,pursuitsEscaped:0,
  collected:[],districts:[],achievements:[],ownedVehicles:['taxi'],
  equippedVehicle:'taxi',upgrades:{},paints:{},wheels:{},underglows:{},vehicleUses:{},modeBests:{},
  properties:[],vault:0,ringsCleared:[],skydives:0,choppersDown:0,
  records:null,daily:null,combat:null,startPoint:null
 });

 const level=xp=>Math.max(1,Math.floor((Math.sqrt(425*425+300*xp)-425)/150)+1);
 const threshold=l=>500*(l-1)+75*(l-1)*(l-2);

 function checksum(a){
  let str=[a.schema,a.revision,...fields.map(k=>a[k])].join(':');
  if(a.schema===4){
   let ex4=['xp','drifts','stunts','driftScore','stuntScore','bestCombo','travelled'];
   let li4=['collected','districts','achievements'];
   str+=':'+JSON.stringify([...ex4.map(k=>a[k]),...li4.map(k=>a[k]),Object.entries(a.vehicleUses||{}).sort()]);
  }else if(a.schema===5){
   str+=':'+JSON.stringify([
    ...extras.map(k=>a[k]),...lists.map(k=>a[k]),a.equippedVehicle,
    Object.entries(a.upgrades||{}).sort(),Object.entries(a.paints||{}).sort(),
    Object.entries(a.wheels||{}).sort(),Object.entries(a.vehicleUses||{}).sort(),
    Object.entries(a.modeBests||{}).sort()
   ]);
  }else if(a.schema>=6){
   str+=':'+JSON.stringify([
    ...extras.map(k=>a[k]),...lists.map(k=>a[k]),a.equippedVehicle,
    Object.entries(a.upgrades||{}).sort(),Object.entries(a.paints||{}).sort(),
    Object.entries(a.wheels||{}).sort(),Object.entries(a.vehicleUses||{}).sort(),
    Object.entries(a.modeBests||{}).sort(),a.combat||null,a.startPoint||null
   ]);
   if(a.underglows&&Object.keys(a.underglows).length)str+=':ug:'+JSON.stringify(Object.entries(a.underglows).sort());
   if((a.properties&&a.properties.length)||(a.ringsCleared&&a.ringsCleared.length)||(a.vault|0)||(a.skydives|0)||(a.choppersDown|0))str+=':v65:'+JSON.stringify([a.properties||[],a.vault|0,a.ringsCleared||[],a.skydives|0,a.choppersDown|0]);
  }
   if(a.schema===7)str+=':v7:'+JSON.stringify([a.records,a.daily]);
  let h=2166136261;
  for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),16777619);
  return (h>>>0).toString(16).padStart(8,'0');
 }

 const number=v=>Number.isSafeInteger(v)&&v>=0&&v<=MAX;

 function safeSaveShape(a){
  const todo=[[a,0]];let nodes=0;
  while(todo.length){let [v,depth]=todo.pop();if(++nodes>50000||depth>24)return false;
   if(typeof v==='string'&&v.length>16384)return false;
   if(typeof v==='number'&&!Number.isFinite(v))return false;
   if(v&&typeof v==='object'){let ks=Object.keys(v);if(ks.length>5000)return false;
    for(let k of ks){if(k.length>128||['__proto__','prototype','constructor'].includes(k))return false;todo.push([v[k],depth+1]);}
   }
  }return true;
 }
 function decode(s){
  try{
   if(typeof s!=='string'||s.length>1048576)return null;
   let a=JSON.parse(s);if(!safeSaveShape(a))return null;
   if(!a||![1,2,3,4,5,6,7].includes(a.schema)||!fields.every(k=>number(a[k])))return null;
   if(a.schema>=3&&(!Number.isSafeInteger(a.revision)||a.revision<0||a.revision>Number.MAX_SAFE_INTEGER-10000000))return null;
   if(a.schema>=3&&a.checksum!==checksum(a))return null;
   let q=fresh();
   for(let k of fields)q[k]=a[k];
   if(a.schema>=4){
    for(let k of extras)if(number(a[k]))q[k]=a[k];
    for(let k of lists)if(Array.isArray(a[k]))q[k]=a[k].filter(v=>typeof v==='string').slice(0,5000);
    if(!q.ownedVehicles.includes('taxi'))q.ownedVehicles.unshift('taxi');
    if(typeof a.equippedVehicle==='string'&&q.ownedVehicles.includes(a.equippedVehicle))q.equippedVehicle=a.equippedVehicle;
    if(a.upgrades&&typeof a.upgrades==='object'&&!Array.isArray(a.upgrades))q.upgrades=a.upgrades;
    if(a.paints&&typeof a.paints==='object'&&!Array.isArray(a.paints))q.paints=a.paints;
    if(a.wheels&&typeof a.wheels==='object'&&!Array.isArray(a.wheels))q.wheels=a.wheels;
    if(a.vehicleUses&&typeof a.vehicleUses==='object'&&!Array.isArray(a.vehicleUses))q.vehicleUses=a.vehicleUses;
    if(a.modeBests&&typeof a.modeBests==='object'&&!Array.isArray(a.modeBests))q.modeBests=a.modeBests;
   }
   if(a.schema>=6){
    if(a.combat&&typeof a.combat==='object'&&!Array.isArray(a.combat))q.combat=a.combat;
    if(a.startPoint&&typeof a.startPoint==='object'&&Number.isFinite(a.startPoint.x)&&Number.isFinite(a.startPoint.z))q.startPoint=a.startPoint;
    if(a.underglows&&typeof a.underglows==='object'&&!Array.isArray(a.underglows))q.underglows=a.underglows;
    if(Array.isArray(a.properties))q.properties=a.properties.filter(v=>typeof v==='string').slice(0,50);
    if(number(a.vault))q.vault=a.vault;
    if(Array.isArray(a.ringsCleared))q.ringsCleared=a.ringsCleared.filter(v=>typeof v==='string').slice(0,50);
    if(number(a.skydives))q.skydives=a.skydives;
    if(number(a.choppersDown))q.choppersDown=a.choppersDown;
   }
   if([...Object.values(q.modeBests),...Object.values(q.vehicleUses)].some(v=>!number(v)))return null;
   if(q.ownedVehicles.some(id=>!/^[a-z0-9_-]{1,48}$/i.test(id)||Object.hasOwn(Object.prototype,id)))return null;
   if(a.schema===7){
    if(a.records&&typeof a.records==='object'&&!Array.isArray(a.records))q.records=Object.fromEntries(Object.entries(a.records).filter(([id,n])=>/^(ops|street|test|relay):[a-z0-9_-]+$/i.test(id)&&Number.isFinite(n)&&n>0));
    if(a.daily&&Number.isInteger(a.daily.day)&&Array.isArray(a.daily.jobs))q.daily={day:a.daily.day,jobs:a.daily.jobs.slice(0,32).map(j=>({val:Number.isFinite(j?.val)?Math.max(0,Math.min(MAX,j.val)):0,claimed:j?.claimed===true}))};
   }
   for(let [id,u] of Object.entries(q.upgrades))if(!u||typeof u!=='object'||Array.isArray(u)||Object.entries(u).some(([k,v])=>!['engine','accel','brakes','handling','durability','nitro'].includes(k)||!number(v)||v>5))return null;
   for(let obj of [q.paints,q.wheels,q.vehicleUses,q.modeBests,q.underglows,q.upgrades])if(Object.keys(obj).some(k=>Object.hasOwn(Object.prototype,k)||k==='prototype'))return null;
   if(Object.values(q.wheels).some(v=>!number(v)||v>30)||[...Object.values(q.paints),...Object.values(q.underglows)].some(v=>typeof v!=='string'||!/^[a-z0-9_-]{1,48}$/i.test(v)))return null;
   for(let k of lists)q[k]=[...new Set(q[k])];
   return {...q,revision:a.schema>=3?a.revision:0};
  }catch(err){console.warn('UH:',err&&err.message);return null;}
 }

 function wallet(storage){
  let state=fresh(),revision=0,saved=false,status='SESSION ONLY',locked=false,events=[],dirty=false,age=0,historyAge=60,onSync=null;
  let read=k=>storage?.getItem(k)||null;
  let encode=()=>{let a={schema:7,revision,...state};return JSON.stringify({...a,checksum:checksum(a)});};
  function apply(a){for(let k of Object.keys(fresh()))state[k]=a[k];revision=Math.max(revision,a.revision||0);}

  try{
   let raw=read(PRIMARY),bak=read(BACKUP),h=read(HISTORY);
   let oldKeys=['uh.progress.v6','uh.progress.backup.v6','uh.progress.history.v6','uh.progress.v5','uh.progress.backup.v5','uh.progress.history.v5','uh.progress.v4','uh.progress.backup.v4','uh.progress.v3','uh.progress.v2',KEY];
   let old=oldKeys.map(read);
   let a=decode(raw),b=decode(bak),hb=decode(h);
   let best=[a,b,hb].filter(Boolean).sort((l,r)=>r.revision-l.revision)[0];
   if(best){apply(best);status=best!==a?'BACKUP RECOVERED':'PROGRESS SAVED (v7)';}
   else if(!raw&&!bak&&old.some(Boolean)){
    let legacy=old.map(decode).filter(Boolean).sort((l,r)=>r.revision-l.revision)[0];
    if(legacy){
     apply(legacy);
     try{let lc=JSON.parse(read('uh.combat.v1')||'null');if(lc&&!state.combat)state.combat=lc;}catch(e){console.warn('UH:',e&&e.message);}
     try{let ls=JSON.parse(read('uh.start.v1')||'null');if(ls&&!state.startPoint)state.startPoint=ls;}catch(e){console.warn('UH:',e&&e.message);}
     status='SAVE MIGRATED TO v7';
    }else{locked=true;status='SAVE INVALID · IMPORT OR RESET';}
   }else if(raw||bak){locked=true;status='SAVE INVALID · IMPORT OR RESET';}
   else{
    try{let lc=JSON.parse(read('uh.combat.v1')||'null');if(lc)state.combat=lc;}catch(e){console.warn('UH:',e&&e.message);}
    try{let ls=JSON.parse(read('uh.start.v1')||'null');if(ls)state.startPoint=ls;}catch(e){console.warn('UH:',e&&e.message);}
   }
  }catch(err){console.warn('UH:',err&&err.message);status='STORAGE UNAVAILABLE';}

  function save(){
   if(locked){saved=false;return false;}
   if(historyAge>=30){try{let old=read(PRIMARY);if(decode(old)){storage.setItem(HISTORY,old);historyAge=0;}}catch(e){console.warn('UH:',e&&e.message);}}
   revision++;let raw=encode(),written=0;
   for(let key of [BACKUP,PRIMARY]){
    try{if(!storage)throw Error();storage.setItem(key,raw);if(read(key)===raw)written++;}catch(e){console.warn('UH:',e&&e.message);}
   }
   saved=written>0;if(saved){dirty=false;age=0;}
   status=written===2?'PROGRESS SAVED':written===1?'SAVED · ONE COPY ONLY':'SESSION ONLY · STORAGE UNAVAILABLE';
   return saved;
  }

  function add(k,n){if(!Number.isFinite(n))return;state[k]=Math.min(MAX,(state[k]||0)+Math.max(0,Math.floor(n)));}
  function spend(coins,diamonds=0){
   if(state.coins<coins||state.diamonds<diamonds)return false;
   state.coins-=coins;state.diamonds-=diamonds;save();return true;
  }
  function xp(n){
   let before=level(state.xp);add('xp',n);let after=level(state.xp);
   if(after>before){add('diamonds',5*(after-before));events.push('LEVEL '+after+' · +'+5*(after-before)+' DIAMONDS');}
  }
  function achieve(id,label,reward,ok){
   if(ok&&!state.achievements.includes(id)){
    state.achievements.push(id);add('diamonds',reward);xp(55);
    events.push(label+' · +'+reward+' DIAMONDS');
   }
  }
  function achievements(){
   achieve('first_fare','FIRST FARE',5,state.fares>=1);
   achieve('ten_fares','TEN FARES',10,state.fares>=10);
   achieve('first_drift','FIRST DRIFT',5,state.drifts>=1);
   achieve('drift_master','DRIFT MASTER',10,state.driftScore>=1500);
   achieve('first_jump','FIRST STUNT',5,state.stunts>=1);
   achieve('near_miss','CLOSE CALL',5,state.nearMisses>=5);
   achieve('combo','COMBO MASTER',10,state.bestCombo>=5);
   achieve('explorer6','CITY EXPLORER',15,state.districts.length>=6);
   achieve('explorer','WORLD EXPLORER',20,state.districts.length>=10);
   achieve('diamond','HIDDEN GEM',5,state.collected.some(x=>x.startsWith('gem-')));
   achieve('distance','10 KM CLUB',10,state.travelled>=10000);
   achieve('collector','GARAGE COLLECTOR',15,state.ownedVehicles.length>=5);
   achieve('outlaw','PURSUIT ESCAPE ARTIST',10,state.pursuitsEscaped>=1);
   achieve('skydive','SKY DIVER',10,(state.skydives||0)>=1);
   achieve('ace_pilot','ACE PILOT',15,(state.ringsCleared||[]).length>=4);
   achieve('tycoon','PROPERTY TYCOON',20,(state.properties||[]).length>=3);
   achieve('chopper_down','CHOPPER BUSTER',20,(state.choppersDown||0)>=1);
  }
  if(!locked){let prior=status;save();if(saved&&(prior.includes('RECOVERED')||prior.includes('MIGRATED')))status=prior;}

  return {
   markDirty(){dirty=true;},state,save,events,spend,
   flush(){if(dirty)save();},
   tick(dt){age+=dt;historyAge+=dt;if(dirty&&age>=5)save();},
   combo(n){state.bestCombo=Math.max(state.bestCombo,n);achievements();save();},
   get saved(){return saved;},get status(){return status;},get locked(){return locked;},
   export:encode,
   setOnSync(fn){onSync=fn;},
   setCombat(c){state.combat=c;dirty=true;},
   setStart(sp){state.startPoint=sp||null;save();},
   import(raw){let a=decode(raw);if(!a)return false;try{if(!locked)storage?.setItem(HISTORY,encode());historyAge=0;}catch{}apply(a);events.length=0;locked=false;save();if(onSync)onSync();return true;},
   restore(){try{let a=decode(read(HISTORY))||decode(read(BACKUP));if(!a)return false;apply(a);events.length=0;locked=false;save();if(saved)status='BACKUP RESTORED';if(onSync)onSync();return true;}catch(err){console.warn('UH:',err&&err.message);return false;}},
   reset(){Object.assign(state,fresh(),{records:{}});events.length=0;locked=false;save();if(onSync)onSync();return true;},
   award(n,kind,combo=0){
    if(!number(n)||!['fares','nearMisses'].includes(kind))return;
    add('coins',n);add(kind,1);state.bestCombo=Math.max(state.bestCombo,combo);
    xp(kind==='fares'?120+Math.floor(n/4):20);achievements();save();
   },
   awardPursuit(coins,stars){
    add('coins',coins);add('pursuitsEscaped',1);xp(stars*60);achievements();save();
   },
   awardMode(coins,diamonds,xpAmt,modeId,score){
    add('coins',coins);add('diamonds',diamonds);xp(xpAmt);
    state.modeBests[modeId]=Math.max(state.modeBests[modeId]||0,Math.round(score));
    achievements();save();
   },
   skill(kind,coins,score,combo){
    if(!['drift','stunt'].includes(kind)||!number(coins)||!number(score))return;
    add('coins',coins);add(kind==='drift'?'drifts':'stunts',1);add(kind+'Score',score);
    state.bestCombo=Math.max(state.bestCombo,combo);xp(Math.max(12,Math.round(coins*.7)));achievements();save();
   },
   collect(item){
    if(state.collected.includes(item.id))return false;
    state.collected.push(item.id);add(item.gem?'diamonds':'coins',item.gem?2:25);
    xp(item.gem?55:14);achievements();save();return true;
   },
   discover(name){
    if(state.districts.includes(name))return false;
    state.districts.push(name);xp(60);achievements();save();return true;
   },
   travel(n){
    add('travelled',n);let before=state.achievements.length;achievements();dirty=true;
    status='SAVING STATS';if(state.achievements.length!==before)save();
   },
   useVehicle(id){state.vehicleUses[id]=Math.min(MAX,(state.vehicleUses[id]||0)+1);save();},
   buyVehicle(v){
    if(state.ownedVehicles.includes(v.id))return false;
    if(!spend(v.price||0,v.gemPrice||0))return false;
    state.ownedVehicles.push(v.id);state.equippedVehicle=v.id;achievements();save();return true;
   },
   equipVehicle(id){
    if(!state.ownedVehicles.includes(id))return false;
    state.equippedVehicle=id;save();return true;
   },
   upgradeStat(vid,stat){
    let u=state.upgrades[vid]||(state.upgrades[vid]={engine:0,accel:0,brakes:0,handling:0,durability:0,nitro:0});
    let lv=u[stat]||0;if(lv>=5)return false;
    let cost=lv<2?250*(lv+1):lv<4?900*(lv-1):2200;
    if(!spend(cost,0))return false;
    u[stat]=lv+1;xp(30);save();return true;
   },
   upgradeCost(vid,stat){
    let lv=(state.upgrades[vid]&&state.upgrades[vid][stat])||0;
    return lv>=5?0:(lv<2?250*(lv+1):lv<4?900*(lv-1):2200);
   },
   setPaint(vid,paintId){state.paints[vid]=paintId;save();},
   setWheels(vid,styleIdx){state.wheels[vid]=styleIdx;save();},
   setUnderglow(vid,neonId){if(!state.underglows)state.underglows={};if(!neonId||neonId==='off')delete state.underglows[vid];else state.underglows[vid]=neonId;save();},
   buyProperty(pr){if(!pr)return false;if(!Array.isArray(state.properties))state.properties=[];if(state.properties.includes(pr.id))return false;if(!spend(pr.price,0))return false;state.properties.push(pr.id);xp(120);achievements();save();return true;},
   addVault(n){if(n>0)state.vault=Math.min(15000,(state.vault||0)+Math.floor(n));},
   collectVault(){let amt=Math.floor(state.vault||0);if(amt<=0)return 0;state.vault=0;add('coins',amt);xp(Math.round(amt*.08));save();return amt;},
   clearRing(id){if(!Array.isArray(state.ringsCleared))state.ringsCleared=[];let first=!state.ringsCleared.includes(id);if(first)state.ringsCleared.push(id);add('coins',150);if(first)add('diamonds',1);xp(first?90:40);achievements();save();return first;},
   recordSkydive(){state.skydives=(state.skydives||0)+1;add('coins',75);xp(65);achievements();save();},
   recordChopper(){state.choppersDown=(state.choppersDown||0)+1;add('coins',400);add('diamonds',2);xp(220);achievements();save();}
  };
 }

 const MODES=[
  {id:'career',          name:'CAREER',          badge:'TAXI',   desc:'Complete timed taxi fares across 16 districts with full reward breakdowns and upgrades.'},
  {id:'free',            name:'FREE ROAM',       badge:'OPEN',   desc:'Explore the entire 7.2×7.2 km multi-biome world freely with optional fares and custom GPS waypoints.'},
  {id:'crazy_rush',      name:'CRAZY RUSH',      badge:'3:00',   desc:'180-second high-speed taxi delivery blitz! Chain fast deliveries for bonus seconds and huge scores.'},
  {id:'survival',        name:'SURVIVAL',        badge:'5-STAR', desc:'Instant escalating fictional police pursuit! Avoid being pinned down for 3.2 seconds to rack up survival pay.'},
  {id:'time_trial',      name:'TIME TRIAL',      badge:'SPRINT', desc:'2.35 km straight Alpine Tunnel sprint with pre-race map, barricades, boost pads & stunt ramps.'},
  {id:'drift_challenge', name:'DRIFT CHALLENGE', badge:'90 SEC', desc:'Score maximum drift combo points in 90 seconds using Spacebar handbrake slides.'},
  {id:'stunt_challenge', name:'STUNT CHALLENGE', badge:'90 SEC', desc:'Launch off ramps, cliffs & multistorey parking rooftops for maximum airborne stunt score.'},
  {id:'street_race',     name:'STREET RACING',   badge:'6 SPRINTS', desc:'6 straight & gentle-curve highway sprints with pre-race track map, barricades, dodge traffic, boost pads & stunt ramps.'}
 ];

 const TIME_TRIAL_CP=[
  {name:'CP 1 · Downtown Boulevard', x:3.0,  z:-300},
  {name:'CP 2 · North Flyover Pass', x:-3.0, z:-690},
  {name:'CP 3 · Alpine Foothills',   x:2.8,  z:-1150},
  {name:'CP 4 · Mountain Tunnel',    x:0,    z:-1560},
  {name:'CP 5 · Ridge Straightaway', x:-3.0, z:-1950},
  {name:'FINISH · Eagle Peak Summit',x:0,    z:-2300}
 ];

 function create(random=Math.random,gameMode='career'){
  return {
   random,gameMode,phase:'pickup',target:null,remaining:0,budget:0,fare:0,hold:0,
   route:null,navTick:0,notices:[],serial:0,lastZone:-1,replans:0,kind:'',baseFare:0,
   suspended:gameMode==='free',customWaypoint:null,
   modeTimer:gameMode==='crazy_rush'?180:gameMode==='time_trial'?420:(gameMode==='drift_challenge'||gameMode==='stunt_challenge')?90:0,
   modeScore:0,modeFares:0,cpIndex:0,finished:false,lastReward:null
  };
 }

 function notify(m,text,kind='info'){
  m.notices.push({text,kind,time:3.2});
  if(m.notices.length>32)m.notices.splice(0,m.notices.length-32);
 }

 function choose(m,s,min,max,preferForward=false){
  let fx=-Math.sin(s.yaw||0),fz=-Math.cos(s.yaw||0);
  let zs=Navigation.zones.filter(z=>z.id!==m.lastZone&&Navigation.dist(z,s)>=min&&Navigation.dist(z,s)<=max);
  if(preferForward){
   let ahead=zs.filter(z=>{let dx=z.x-s.x,dz=z.z-s.z,l=Math.hypot(dx,dz)||1;return (dx*fx+dz*fz)/l>0.18;});
   if(ahead.length)zs=ahead;
  }
  if(!zs.length)zs=Navigation.zones.filter(z=>z.id!==m.lastZone).sort((a,b)=>Navigation.dist(a,s)-Navigation.dist(b,s)).slice(0,24);
  let start=Math.min(zs.length-1,Math.floor(m.random()*zs.length)),fallback=null;
  for(let j=0;j<Math.min(20,zs.length);j++){let z=zs[(start+j)%zs.length],r=Navigation.route(s,z);if(!fallback)fallback={z,r};if(!r.blocked)return {z,r};}
  for(let z of Navigation.zones.slice().sort((a,b)=>Navigation.dist(a,s)-Navigation.dist(b,s)).slice(0,24)){if(z.id===m.lastZone||Navigation.dist(s,z)<25)continue;let r=Navigation.route(s,z);if(!r.blocked)return {z,r};}
  return fallback||{z:Navigation.zones[0],r:Navigation.route(s,Navigation.zones[0])};
 }

 function offer(m,s){
  if(m.gameMode==='time_trial'){
   m.phase='checkpoint';m.target=TIME_TRIAL_CP[m.cpIndex]||TIME_TRIAL_CP[0];
   m.route=Navigation.route(s,m.target);m.serial++;m.replans++;m.navTick=.35;return;
  }
  m.phase='pickup';
  let choice=(m.serial===0&&Navigation.dist(s,Navigation.zones[0])<120)
   ?{z:Navigation.zones[0],r:Navigation.route(s,Navigation.zones[0])}
   :choose(m,s,65,240,true);
  m.target=choice.z;m.remaining=0;m.hold=0;m.serial++;
  m.route=choice.r;m.replans++;m.navTick=.35;m.planOrigin={x:s.x,z:s.z};
 }

 function setWaypoint(m,s,wp){
  m.customWaypoint=wp;
  if(wp){m.route=Navigation.route(s,wp);m.serial++;m.replans++;if(m.route.blocked){m.customWaypoint=null;notify(m,'WAYPOINT UNREACHABLE · CHOOSE A ROAD','bad');}}
  else m.route=!m.suspended&&m.target?Navigation.route(s,m.target):null;
 }

 function pickup(m,s){
  m.phase='dropoff';m.lastZone=m.target.id;
  let kinds=[['Downtown Dash',220,580],['Inter-District',600,1350],['Cross-World Express',1350,2800]];
  let k=kinds[Math.floor(m.random()*kinds.length)];m.kind=k[0];
  let choice=choose(m,s,k[1],k[2],false);
  m.target=choice.z;m.route=choice.r;m.replans++;
  let d=Number.isFinite(m.route.remaining)?m.route.remaining:Navigation.dist(s,m.target)*1.3;
  m.budget=Math.max(55,Math.ceil(36+d/10.5+m.route.points.length*1.6));
  m.remaining=m.budget;
  m.baseFare=Math.max(150,Math.min(500,Math.round((150+d*.18)/5)*5));
  m.fare=m.baseFare;m.hold=0;m.navTick=.35;m.planOrigin={x:s.x,z:s.z};
  notify(m,'PASSENGER ON BOARD · '+m.target.name.toUpperCase(),'good');
 }

 function cancel(m,s,reason='FARE CANCELLED'){
  if(m.target&&m.target.id!==undefined)m.lastZone=m.target.id;
  notify(m,reason,'bad');offer(m,s);
 }

 function age(m,dt){
  for(let n of m.notices.slice(0,3))n.time-=dt;
  m.notices=m.notices.filter(n=>n.time>0);
 }

 function step(m,s,dt,w,clockDt=dt,combo=0,arcadeRef=null){
  age(m,dt);
  if(m.finished||m.racePaused)return null;
  if(m.customWaypoint&&m.suspended){
   m.navTick-=dt;
   if(m.navTick<=0){
    if(Navigation.deviated(m.route,s))m.route=Navigation.route(s,m.customWaypoint);
    else Navigation.progress(m.route,s);
    m.navTick=.35;
   }
   if(!m.delivery&&!(typeof window!=='undefined'&&window.__uhRaceOverlay&&window.__uhRaceOverlay())&&Navigation.dist(s,m.customWaypoint)<14){notify(m,'ARRIVED AT CUSTOM WAYPOINT','good');m.customWaypoint=null;m.route=null;}
   return null;
  }

  if(['crazy_rush','time_trial','drift_challenge','stunt_challenge'].includes(m.gameMode)&&!m.finished){
   let ttHold=m.gameMode==='time_trial'&&(m.ttCountdown||0)>0;
   if(!ttHold)m.modeTimer=Math.max(0,m.modeTimer-clockDt);
   if(m.modeTimer<=0){
    m.finished=true;
    if(m.gameMode==='time_trial'){
     let xpGain=80;
     w.awardMode(0,0,xpGain,m.gameMode,0);
     m.lastReward={
      title:'TIME TRIAL · TIME UP',destination:'Did Not Reach Eagle Peak Summit',
      fare:0,nearMiss:arcadeRef?.sessionNearMiss||0,timeBonus:0,
      driftBonus:arcadeRef?.sessionDrift||0,stuntBonus:arcadeRef?.sessionStunt||0,
      total:0,diamonds:0,xp:xpGain,achievements:[]
     };
     return 'mode_complete';
    }
    let totalCoins=Math.max(150,Math.min(1200,Math.round(m.modeScore*.5+m.modeFares*200)));
    let gems=totalCoins>=600?5:totalCoins>=350?3:1,xpGain=Math.round(180+totalCoins*.6);
    w.awardMode(totalCoins,gems,xpGain,m.gameMode,m.modeScore||m.modeFares);
    m.lastReward={
     title:MODES.find(x=>x.id===m.gameMode).name+' COMPLETE',destination:City.district(s.x,s.z),
     fare:totalCoins,nearMiss:arcadeRef?.sessionNearMiss||0,timeBonus:0,
     driftBonus:arcadeRef?.sessionDrift||0,stuntBonus:arcadeRef?.sessionStunt||0,
     total:totalCoins,diamonds:gems,xp:xpGain,achievements:[]
    };
    return 'mode_complete';
   }
  }

  if(m.gameMode==='time_trial'){
   if(!m.target)offer(m,s);
   m.navTick-=dt;
   if(m.navTick<=0){
    if(Navigation.deviated(m.route,s))m.route=Navigation.route(s,m.target);
    else Navigation.progress(m.route,s);
    m.navTick=.35;
   }
   let ttCross=typeof window!=='undefined'&&window.__uhCheckTTCrossing&&window.__uhCheckTTCrossing(s,m.cpIndex);
   if(!(m.ttCountdown>0)&&(typeof window==="undefined"?Navigation.dist(s,m.target)<10:ttCross)){
    m.cpIndex++;m.modeScore+=250;
    if(m.cpIndex>=TIME_TRIAL_CP.length){
     m.finished=true;let timeBonus=Math.round(m.modeTimer*5),total=500+timeBonus;
     w.awardMode(total,5,450,'time_trial',total);
     m.lastReward={elapsed:Math.round((420-m.modeTimer)*10)/10,title:'TIME TRIAL COMPLETE',destination:'Eagle Peak Summit Finish',fare:500,nearMiss:arcadeRef?.sessionNearMiss||0,timeBonus,driftBonus:arcadeRef?.sessionDrift||0,stuntBonus:arcadeRef?.sessionStunt||0,total,diamonds:5,xp:450,achievements:[]};
     return 'mode_complete';
    }
    notify(m,'CHECKPOINT '+m.cpIndex+'/'+TIME_TRIAL_CP.length+' · +250 PTS','good');
    offer(m,s);return 'pickup';
   }
   return null;
  }

  if(m.suspended||m.gameMode==='survival'||m.gameMode==='drift_challenge'||m.gameMode==='stunt_challenge')return null;
  if(!m.target)offer(m,s);
  m.navTick-=dt;
  if(m.navTick<=0){
   if(Navigation.deviated(m.route,s)){m.route=Navigation.route(s,m.target);m.planOrigin={x:s.x,z:s.z};m.replans++;}
   else Navigation.progress(m.route,s);
   m.navTick=.35;
  }
  if(m.phase==='dropoff'){
   m.remaining=Math.max(0,m.remaining-clockDt);
   if(m.remaining<=0){cancel(m,s,'TIME UP · NEW FARE AVAILABLE');return 'failed';}
  }
  let inZone=Navigation.dist(s,m.target)<=9.5&&Math.abs(s.actual)<3.4&&Math.abs(s.v)<3.4;
  if(inZone)m.hold+=dt;else m.hold=0;
  if(m.hold>=.30){
   if(m.phase==='pickup'){pickup(m,s);return 'pickup';}
   let leftFrac=m.remaining/Math.max(1,m.budget),tipPct=leftFrac>.5?50:leftFrac>.25?25:0;
   let timeBonus=Math.min(250,Math.floor(140*leftFrac*(1+tipPct/100)));
   let nmBonus=Math.min(200,arcadeRef?.sessionNearMiss||0);
   let drBonus=Math.min(200,arcadeRef?.sessionDrift||0);
   let stBonus=Math.min(200,arcadeRef?.sessionStunt||0);
   let payout=m.baseFare+timeBonus;
   let before={xp:w.state.xp,diamonds:w.state.diamonds,achievements:w.state.achievements.length};
   w.award(payout,'fares',combo);
   m.modeFares++;m.modeScore+=payout;
   if(m.gameMode==='crazy_rush')m.modeTimer=Math.min(240,m.modeTimer+18);
   let destName=m.target.name;
   m.lastReward={
    title:'TAXI DELIVERY',destination:destName,
    fare:m.baseFare,nearMiss:nmBonus,timeBonus,driftBonus:drBonus,stuntBonus:stBonus,
    total:payout,tipPct,
    diamonds:Math.max(0,w.state.diamonds-before.diamonds),
    xp:w.state.xp-before.xp,
    achievements:w.state.achievements.slice(before.achievements)
   };
   if(arcadeRef){arcadeRef.sessionNearMiss=0;arcadeRef.sessionDrift=0;arcadeRef.sessionStunt=0;}
   notify(m,'FARE COMPLETE +'+payout+' COINS','good');
   m.lastZone=m.target.id;offer(m,s);
   return 'completed';
  }
  return null;
 }
 return {wallet,create,offer,setWaypoint,step,notify,age,cancel,level,threshold,MODES,TIME_TRIAL_CP,ACH_DEFS,decode,KEY,PRIMARY,BACKUP,HISTORY};
})();
if(typeof module!=='undefined')module.exports=Missions;


// Original lightweight traffic silhouettes: sedan, hatchback and SUV. One mesh per draw.
const TrafficVisual=(()=>{
 const colors=['b8c1ca','b53240','315c97','29343e','e6e4d8','37867d'];
 function vehicle(type,color,low){let m=new G.Mesh(),C=G.C,col=C(type===6?['ffc107','e6e4d8','eebc56','f2d759','f6a62b','ecd982'][color]:colors[color]),glass=C('213e50'),black=C('20242c'),metal=C('9aa9b3'),white=C('e6f8ff'),red=C('ed334b');let h=[1.35,1.55,1.78,1.15,1.95,2.15,1.45][type],length=[4.55,4.05,4.65,4.4,4.7,4.8,4.55][type],w=[1.78,1.74,1.86,1.84,1.9,1.94,1.78][type],z=length/2;
 function shell(sections,c,g){let rings=sections.map(([zz,yy,ww,top])=>[[-ww*.5,yy,zz],[ww*.5,yy,zz],[ww*.45,top,zz],[-ww*.45,top,zz]]);for(let i=1;i<rings.length;i++)for(let j=0;j<4;j++)m.quad(rings[i-1][(j+1)%4],rings[i][(j+1)%4],rings[i][j],rings[i-1][j],c,g);m.quad(...rings[0].slice().reverse(),c,g);m.quad(...rings.at(-1),c,g);}
 shell([[-z,.40,w*.86,.68],[-z+.35,.32,w,.83],[z-.35,.32,w,.85],[z,.40,w*.90,.68]],col,.72);
 let front=type>=4&&type<=5?-1.45:type===2?-1.20:-.80,back=type===0||type===3||type===6?.83:1.55,roofFront=type===2?-.72:-.36,roofBack=type===0?.42:1.16;let a=[-w*.43,.80,front],b=[w*.43,.80,front],c=[w*.35,h,roofFront],d=[-w*.35,h,roofFront],e=[-w*.35,h,roofBack],f=[w*.35,h,roofBack],g=[w*.43,.82,back],j=[-w*.43,.82,back];m.quad(d,c,b,a,glass,.78);m.quad(c,f,g,b,glass,.78);m.quad(f,e,j,g,glass,.78);m.quad(e,d,a,j,glass,.78);m.quad(e,f,c,d,col,.75);for(let side of [-1,1]){m.box(side*w*.40,(h+.8)/2,(roofFront+roofBack)/2,.045,h-.82,.065,col,.6);m.box(side*w*.49,.57,-z+.09,.32,.16,.11,white,1.6);m.box(side*w*.39,.65,z-.035,.35,.14,.10,red,1.55);if(!low)m.box(side*w*.47,.95,front+.15,.19,.12,.26,col,.7);for(let zz of [-z+.67,z-.68]){let r=type===2?.42:.36;m.tube([side*(w*.5-.12),r,zz],[side*(w*.5+.085),r,zz],r,r,black,low?7:12);if(!low)m.tube([side*(w*.5+.09),r,zz],[side*(w*.5+.10),r,zz],r*.56,r*.56,metal,10,.65);}}m.box(0,.43,-z-.015,w*.48,.21,.07,black);m.box(0,.46,z+.015,.32,.12,.035,C('d4d8d7'));if(type===6)m.box(0,h+.12,.05,.65,.24,.32,C('ffe2a0'),1.1);if(type===5)m.box(0,1.4,.75,w*.94,1.5,2.5,col,.2);return m;}
 function marker(pickup=false){let m=new G.Mesh(),green=G.C(pickup?'ffc107':'39ff65');for(let i=0;i<48;i++){let a=i*Math.PI/24,b=(i+1)*Math.PI/24,p=(r,t)=>[Math.cos(t)*r,.055,Math.sin(t)*r];m.quad(p(3.35,a),p(3.35,b),p(3.7,b),p(3.7,a),green,1.3);}if(pickup){m.tube([0,3.4,0],[0,4.05,0],.12,.12,green,8,1.15);m.tube([0,4.12,0],[0,4.47,0],.23,.18,green,10,1.2);m.tube([0,.1,0],[0,34,0],.2,.1,G.C('ffe27a'),8,1.45);}else{let gold=G.C('ffcf3d');for(let sx of [-2.4,2.4])m.tube([sx,.05,0],[sx,5.6,0],.3,.26,gold,8,1.4);m.tube([-2.7,5.6,0],[2.7,5.6,0],.34,.34,gold,8,1.4);m.tube([-2.7,5.1,0],[2.7,5.1,0],.14,.14,G.C('39ff65'),6,1.5);}let p=[0,pickup?5.15:4.9,0],q=[0,3.4,0],corners=[[.6,4.15,0],[0,4.15,.6],[-.6,4.15,0],[0,4.15,-.6]];for(let i=0;i<4;i++){m.tri(p,corners[i],corners[(i+1)%4],green,1.2);m.tri(q,corners[(i+1)%4],corners[i],green,1.2);}return m;}
 function arrow(){let m=new G.Mesh(),C=G.C;const outline=[[-.40,1.10],[.40,1.10],[.46,1.03],[.46,-.12],[.94,-.12],[1.00,-.23],[.10,-1.22],[0,-1.28],[-.10,-1.22],[-1,-.23],[-.94,-.12],[-.46,-.12],[-.46,1.03]];let bottom=outline.map(([x,z])=>[x*.98,-.20,z*.98]),edge=outline.map(([x,z])=>[x,.10,z]),top=outline.map(([x,z])=>[x*.87,.27,z*.89]);for(let i=0;i<outline.length;i++){let j=(i+1)%outline.length;m.quad(bottom[i],bottom[j],edge[j],edge[i],C('087b39'),.7);m.quad(edge[i],edge[j],top[j],top[i],C('98ff88'),.75);}let t=(x,z)=>[x,.27,z];m.quad(t(-.40,.97),t(.40,.97),t(.40,-.12),t(-.40,-.12),C('30ef45'),.75);m.tri(t(-.87,-.12),t(.87,-.12),t(0,-1.14),C('39ff65'),.75);return m;}
 function passenger(variant=0){let m=new G.Mesh(),C=G.C,shirt=C(['25465e','7b5148','465c45','596b89'][variant%4]),skin=C(['d7a27c','8d5c43','bc8d64','e4b898'][variant%4]);m.box(0,1.08,0,.47,.64,.25,shirt);m.tube([0,1.49,0],[0,1.77,0],.145,.12,skin,10);for(let side of [-1,1]){m.box(side*.12,.38,0,.16,.7,.18,C('28313e'));m.box(side*.12,.08,-.07,.19,.15,.29,C('20252b'));m.tube([side*.25,1.34,0],[side*.33,.88,.06],.075,.06,shirt,7);m.tube([side*.33,.88,.06],[side*.33,.79,.06],.055,.05,skin,7);}return m;}
 function shadow(){let m=new G.Mesh(),C=G.C;for(let ring=0;ring<2;ring++)for(let i=0;i<16;i++){let a=i*Math.PI/8,b=(i+1)*Math.PI/8,r=1+ring*.20,l=2.24+ring*.22;m.tri([0,.047+ring*.0002,0],[Math.cos(b)*r,.047+ring*.0002,Math.sin(b)*l],[Math.cos(a)*r,.047+ring*.0002,Math.sin(a)*l],C('18232d'),ring?-.08:-.17);}return m;}
 function hub(){let m=new G.Mesh(),C=G.C;for(let i=0;i<6;i++){let a=i*Math.PI/3,b=a+.22,r=.18,t=.04;for(let side of [-1,1]){let x=side*.006;m.quad([x,t*Math.cos(a),t*Math.sin(a)],[x,r*Math.cos(a),r*Math.sin(a)],[x,r*Math.cos(b),r*Math.sin(b)],[x,t*Math.cos(b),t*Math.sin(b)],C('c2c9ce'),.7);}}return m;}
 function brakes(type){let m=new G.Mesh(),z=[4.55,4.05,4.65,4.4,4.7,4.8,4.55][type]/2,w=[1.78,1.74,1.86,1.84,1.9,1.94,1.78][type];for(let side of [-1,1])m.box(side*w*.39,.65,z+.025,.32,.13,.03,G.C('ff203a'),1.45);return m;}
 function dimensions(type){return {length:[4.55,4.05,4.65,4.4,4.7,4.8,4.55][type],width:[1.78,1.74,1.86,1.84,1.9,1.94,1.78][type],radius:type===2?.42:.36};}
 return {vehicle,marker,arrow,passenger,shadow,hub,brakes,dimensions};
})();



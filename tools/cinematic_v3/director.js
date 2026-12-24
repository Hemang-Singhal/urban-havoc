// URBAN HAVOC — Cinematic Trailer Factory V3 Director (Isolated Copy Only)
// Strictly guarded: requires ?test&reel=1, __UH_TEST_SANDBOX===true, and loopback host.
let uhCinemaActive = false;
let uhCinemaState = {
  envKey: null,
  timeScale: 1.0,
  camera: null,
  fovDeg: null,
  rollRad: 0,
  extraShake: 0,
  skipPaint: false,
  audioLog: [],
  shotClock: 0,
};

function __UH_V3_ENV(defaultEnv) {
  if (!uhCinemaActive || !uhCinemaState.envKey) return defaultEnv;
  const e = G.ENVIRONMENTS[uhCinemaState.envKey];
  if (!e) return defaultEnv;
  return { ...e, envKey: uhCinemaState.envKey, label: (e.name || uhCinemaState.envKey).toUpperCase() };
}

function __UH_V3_CAMERA(defaultCam, dt) {
  if (!uhCinemaActive || !uhCinemaState.camera || mode !== 'PLAYING') return defaultCam;
  const d = uhCinemaState.camera;
  const t = Number(d.t || 0);
  const dur = Math.max(0.05, Number(d.dur || 3.0));
  const u = Math.max(0, Math.min(1, t / dur));
  const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  const lerp = (a, b, p) => a + (b - a) * p;

  // Frame the hero vehicle even while the walker is boarding so the vehicle stays centered!
  const targetObj = (d.mode === 'orbit_vehicle' && d.targetVeh) ? d.targetVeh : (walker || s);
  if (!targetObj) return defaultCam;

  const px = targetObj.x;
  const pz = targetObj.z;
  const py = (targetObj === walker) ? ((targetObj.groundY || 0) + (targetObj.y || 0)) : (targetObj.y || 0);
  const yaw = targetObj.yaw || 0;

  const ang = yaw + lerp(d.angle_start ?? 0.25, d.angle_end ?? 0.1, ease);
  const dist = lerp(d.distance_start ?? 16, d.distance_end ?? 16, ease);
  const h = lerp(d.height_start ?? 4.0, d.height_end ?? 4.5, ease);
  const lookAhead = Number(d.look_ahead ?? 2.0);
  const lookY = Number(d.look_y ?? 1.6);

  const anchor = [px, py + (targetObj === walker ? 1.4 : 2.3), pz];
  const wanted = [
    px + Math.sin(ang) * dist,
    py + h,
    pz + Math.cos(ang) * dist,
  ];

  // Prevent camera clipping through buildings/walls using native cameraProbe
  let eye = applyProbe(anchor, wanted, cameraProbe(anchor, wanted));

  // Keep eye safely above terrain surface
  const groundEye = Terrain.surface(eye[0], eye[2], 0);
  if (eye[1] < groundEye + 1.0) eye[1] = groundEye + 1.0;

  // Restrained impact vibration
  if (uhCinemaState.extraShake > 0.005) {
    const sh = uhCinemaState.extraShake;
    eye = [
      eye[0] + Math.sin(t * 51.0) * sh * 0.18,
      eye[1] + Math.cos(t * 59.0) * sh * 0.13,
      eye[2] + Math.sin(t * 43.0) * sh * 0.18,
    ];
    uhCinemaState.extraShake = Math.max(0, uhCinemaState.extraShake - Math.max(0.01, dt) * 2.8);
  }

  const at = [
    px - Math.sin(yaw) * lookAhead,
    py + lookY,
    pz - Math.cos(yaw) * lookAhead,
  ];

  uhCinemaState.fovDeg = lerp(d.fov_start ?? 64, d.fov_end ?? 68, ease);
  uhCinemaState.rollRad = ((d.roll_deg ?? 0) * Math.PI) / 180;
  return { eye, at };
}

if (
  new URLSearchParams(location.search).get('reel') === '1' &&
  new URLSearchParams(location.search).has('test') &&
  window.__UH_TEST_SANDBOX === true &&
  ['127.0.0.1', 'localhost'].includes(location.hostname)
) {
  uhCinemaActive = true;

  let stagedEnemies = [];
  let currentShot = null;
  let firedEvents = new Set();

  const activeEnt = () => walker || s;

  function logAudio(fn, args) {
    if (!uhCinemaState.audioLog) return;
    uhCinemaState.audioLog.push({
      t: Number(uhCinemaState.shotClock.toFixed(4)),
      fn,
      args: Array.from(args).map(v => (typeof v === 'number' ? Number(v.toFixed(4)) : v)),
    });
  }

  // Wrap EngineAudio methods to capture exact virtual-time audio commands for offline WAV render
  if (typeof EngineAudio === 'object' && EngineAudio) {
    const _upd = EngineAudio.update;
    const _cue = EngineAudio.cue;
    const _who = EngineAudio.whoosh;
    const _hrn = EngineAudio.horn;
    let lastUpdT = -1;
    EngineAudio.update = function (...args) {
      if (uhCinemaState.shotClock - lastUpdT >= 0.03) {
        lastUpdT = uhCinemaState.shotClock;
        logAudio('update', args);
      }
      return _upd.apply(this, args);
    };
    EngineAudio.cue = function (...args) {
      logAudio('cue', args);
      return _cue.apply(this, args);
    };
    EngineAudio.whoosh = function (...args) {
      logAudio('whoosh', args);
      return _who.apply(this, args);
    };
    EngineAudio.horn = function (...args) {
      logAudio('horn', args);
      return _hrn.apply(this, args);
    };
  }

  function preloadAround(x, z, radius = 360) {
    if (!world || !world.chunks) return;
    for (const c of world.chunks) {
      if (Math.hypot(c.x - x, c.z - z) < radius) chunkUpload(c, true);
    }
  }

  function resetPose(p, x, z, yaw, alt = 0) {
    const g = Terrain.surface(x, z, 0);
    Object.assign(p, {
      x, z, y: g + alt, groundY: g, yaw,
      v: 0, actual: 0, steer: 0, slideX: 0, slideZ: 0, slip: 0, hit: 0, roll: 0, squat: 0,
    });
    if (arcade) {
      Object.assign(arcade, { y: g + alt, vy: 0, pitch: 0, flight: null, drift: null, boost: false });
    }
    camera = null;
    camYaw = yaw;
    SmoothSim.clear();
  }

  function findMilitaryVehicle(id) {
    const cand = vehicles.filter(
      v => Vehicles.classes[v.classId].id === id && Math.hypot(v.x + 1840, v.z + 1840) < 340
    );
    if (!cand.length) throw new Error('Missing military vehicle: ' + id);
    return cand[0];
  }

  function clearStaged() {
    for (const e of stagedEnemies) {
      const idx = Combat.enemies.indexOf(e);
      if (idx >= 0) Combat.enemies.splice(idx, 1);
    }
    stagedEnemies = [];
    if (police) Police.clear(police);
    if (shells) shells.length = 0;
    if (AirOps && AirOps.reset) AirOps.reset();
    baseAlarm = false;
    airAlarm = false;
  }

  function restoreBarricades() {
    if (!City || !City.barricades) return;
    for (const b of City.barricades) {
      if (b.broken) {
        b.broken = false;
        b.box[4] = 0;
        b.box[5] = 2.6;
      }
    }
  }

  function stageBoardVehicle(id) {
    const c = findMilitaryVehicle(id);
    if (Vehicles.classes[c.classId].air) Air.restore(c);
    c.v = 0;
    c.actual = 0;
    const offsets = [[3.6, 1.4], [-3.6, 1.4], [0, 4.2], [0, -4.2], [5.0, 0], [-5.0, 0]];
    for (const [dx, dz] of offsets) {
      const wyaw = Math.atan2(dx, dz);
      const w = Pedestrian.spawn(c.x + dx, c.z + dz, wyaw);
      if (!Pedestrian.blocked(w.x, w.z, world.boxes, [], null, w.groundY) && Vehicles.nearest(w, vehicles, world.boxes) === c) {
        walker = w;
        root.dataset.activity = 'walk';
        traffic.parked = vehicles.slice();
        camera = null;
        SmoothSim.clear();
        preloadAround(c.x, c.z, 360);
        return c;
      }
    }
    throw new Error('No safe boarding position for ' + id);
  }

  function executeBoard(id) {
    interactionCooldown = 0;
    interact();
    if (walker || Vehicles.classes[s.classId].id !== id) {
      throw new Error('Genuine vehicle boarding failed for ' + id);
    }
    SmoothSim.clear();
  }

  function setup(shot) {
    if (mode !== 'PLAYING') throw new Error('Expected PLAYING mode, got ' + mode);
    currentShot = shot;
    firedEvents = new Set();
    k = {};
    held.clear();
    Combat.P.hp = 100;
    Combat.P.armor = 100;
    Combat.P.down = false;
    Combat.P.dead = 0;
    uhCinemaState.envKey = shot.env || 'sunset';
    uhCinemaState.timeScale = 1.0;
    uhCinemaState.extraShake = 0;
    uhCinemaState.shotClock = 0;
    uhCinemaState.audioLog = [];

    clearStaged();
    let targetVeh = null;

    if (shot.kind === 'arrival') {
      restoreBarricades();
      walker = null;
      root.dataset.activity = 'drive';
      s = vehicles[0];
      Vehicles.configure(s, Vehicles.byId('mil_apc').index);
      resetPose(s, -1840, -1654, 0);
      s.v = s.actual = 8.0;
      traffic.parked = vehicles.filter(v => v !== s);
      arcade.capacity = s.nitro;
      arcade.nitro = s.nitro;
      preloadAround(-1840, -1700, 380);
    } else if (shot.kind === 'breach') {
      restoreBarricades();
      walker = null;
      root.dataset.activity = 'drive';
      s = vehicles[0];
      Vehicles.configure(s, Vehicles.byId('mil_apc').index);
      // Positioned so full acceleration hits South Barricade (-1840, -1700) right near t=1.9-2.0s!
      resetPose(s, -1840, -1664, 0);
      s.v = s.actual = 12.5;
      traffic.parked = vehicles.filter(v => v !== s);
      arcade.capacity = s.nitro;
      arcade.nitro = s.nitro;
      preloadAround(-1840, -1720, 380);
    } else if (shot.kind === 'board_heli') {
      targetVeh = stageBoardVehicle('heli_mil');
    } else if (shot.kind === 'heli_flight') {
      if (walker || Vehicles.classes[s.classId].id !== 'heli_mil') {
        stageBoardVehicle('heli_mil');
        executeBoard('heli_mil');
      }
      Air.init(s);
      // Start right on apron facing South-East toward the city skyline, clear of hangar/towers
      resetPose(s, -1775, -1795, Math.PI * 0.85, 0.8);
      s.fly = true;
      s.vs = 8.0;
      s.sp = 4.0;
      preloadAround(-1775, -1795, 420);
    } else if (shot.kind === 'jet_intro') {
      targetVeh = stageBoardVehicle('falcon_jet');
    } else if (shot.kind === 'jet_flight') {
      if (walker || Vehicles.classes[s.classId].id !== 'falcon_jet') {
        stageBoardVehicle('falcon_jet');
        executeBoard('falcon_jet');
      }
      Air.init(s);
      // Launch ahead of parked CLOUDWING T (-185, 2058) and SKYLINER (-185, 2084) -> clean runway!
      resetPose(s, -110, 2058, -Math.PI / 2, 0);
      s.sp = 64;
      s.thr = 1.0;
      s.v = s.actual = 64;
      preloadAround(0, 2058, 450);
    } else if (shot.kind === 'board_tank') {
      targetVeh = stageBoardVehicle('tank');
    } else if (shot.kind === 'tank_action') {
      if (walker || Vehicles.classes[s.classId].id !== 'tank') {
        stageBoardVehicle('tank');
        executeBoard('tank');
      }
      resetPose(s, -1840, -1662, Math.PI);
      s.v = s.actual = 12.0;
      traffic.parked = vehicles.filter(v => v !== s);
      // Genuine hostile game NPCs on the road ahead of the tank
      for (const z of [-1636, -1616, -1596, -1576]) {
        const e = Combat.makeEnemy('sniper', -1840 + (z === -1616 ? 1.2 : 0), z, null);
        if (e) {
          e.state = 'combat';
          e.contract = true;
          e.alert = true;
          e.T = { ...Combat.TYPES.sniper, sp: 0 };
          stagedEnemies.push(e);
        }
      }
      // Moderate police pursuit for authentic night red/blue flashes WITHOUT searchlight disc
      Police.addHeat(police, 210, () => {});
      preloadAround(-1840, -1600, 380);
    } else if (shot.kind === 'skyline') {
      const jet = vehicles.find(v => Vehicles.classes[v.classId].id === 'falcon_jet');
      if (!jet) throw new Error('Missing falcon_jet for skyline shot');
      s = jet;
      walker = null;
      root.dataset.activity = 'drive';
      traffic.parked = vehicles.filter(v => v !== s);
      Air.init(s);
      // Fly right above Downtown skyscrapers (heights 26..88m) at y=98m looking down across the city!
      resetPose(s, -260, 140, -Math.PI * 0.42, 98);
      s.fly = true;
      s.sp = 108;
      s.thr = 0.72;
      s.v = s.actual = 108;
      preloadAround(0, 0, 560);
    } else {
      throw new Error('Unknown shot kind: ' + shot.kind);
    }

    uhCinemaState.camera = {
      ...shot.camera,
      dur: shot.capture_seconds,
      t: 0,
      targetVeh: targetVeh || s,
    };
    camera = null;
    SmoothSim.clear();
    return getState();
  }

  function drive(t) {
    const q = currentShot;
    uhCinemaState.shotClock = t;
    uhCinemaState.camera.t = t;
    k = {};
    held.clear();
    Combat.P.hp = 100;
    Combat.P.armor = 100;

    // Apply scripted speed-ramp / time-scale cues if specified
    if (Array.isArray(q.time_scale)) {
      let sc = 1.0;
      for (const item of q.time_scale) {
        if (t >= Number(item.at || 0)) sc = Number(item.scale || 1.0);
      }
      uhCinemaState.timeScale = sc;
    }

    if (q.kind === 'arrival') {
      k.forward = t < 1.9;
    } else if (q.kind === 'breach') {
      k.forward = true;
      k.nitro = true;
      if (City.barricades[1] && City.barricades[1].broken && !firedEvents.has('breach_shake')) {
        firedEvents.add('breach_shake');
        uhCinemaState.extraShake = 1.1;
      }
    } else if (q.kind === 'board_heli') {
      if (t >= (q.board_at ?? 1.35) && walker) {
        executeBoard('heli_mil');
        uhCinemaState.camera.targetVeh = s;
      }
      if (!walker) {
        // Spool rotor visibly without lifting high yet (save big climb for 00:08.000 drop!)
        s.spin = (s.spin || 0) + 0.45;
        if (t > (q.board_at ?? 1.35) + 0.65) {
          k.handbrake = true;
        }
      }
    } else if (q.kind === 'heli_flight') {
      k.handbrake = true;
      k.forward = t > 0.85;
      if (t > 1.8 && t < 3.1) k.right = true;
      if (t >= 2.2 && !firedEvents.has('heli_rocket_1')) {
        firedEvents.add('heli_rocket_1');
        AirOps.fireRocket();
        uhCinemaState.extraShake = 0.55;
      }
    } else if (q.kind === 'jet_intro') {
      if (t >= (q.board_at ?? 1.15) && walker) {
        executeBoard('falcon_jet');
        uhCinemaState.camera.targetVeh = s;
        // Cut smoothly onto clean runway roll for authentic ground acceleration buildup
        Air.init(s);
        resetPose(s, -135, 2058, -Math.PI / 2, 0);
        s.sp = 24;
        s.thr = 0.85;
        s.v = s.actual = 24;
        preloadAround(0, 2058, 420);
      }
      if (!walker) {
        k.forward = true;
      }
    } else if (q.kind === 'jet_flight') {
      k.forward = true;
      k.handbrake = t < 2.2;
      if (t > 2.3 && t < 3.6) k.left = true;
      if (t >= 2.0 && !firedEvents.has('jet_rocket_1')) {
        firedEvents.add('jet_rocket_1');
        AirOps.fireRocket();
        uhCinemaState.extraShake = 0.5;
      }
      if (t >= 2.9 && !firedEvents.has('jet_rocket_2')) {
        firedEvents.add('jet_rocket_2');
        AirOps.fireRocket();
      }
    } else if (q.kind === 'board_tank') {
      if (t >= (q.board_at ?? 0.95) && walker) {
        executeBoard('tank');
        uhCinemaState.camera.targetVeh = s;
      }
      if (!walker && t > (q.board_at ?? 0.95) + 0.3) {
        k.forward = true;
      }
    } else if (q.kind === 'tank_action') {
      k.forward = true;
      if (t >= 0.45 && !firedEvents.has('tank_shell_1')) {
        firedEvents.add('tank_shell_1');
        shellCool = 0;
        fireShell();
        uhCinemaState.extraShake = 0.95;
      }
      if (t >= 2.05 && !firedEvents.has('tank_shell_2')) {
        firedEvents.add('tank_shell_2');
        shellCool = 0;
        fireShell();
        uhCinemaState.extraShake = 1.0;
      }
    } else if (q.kind === 'skyline') {
      k.forward = true;
      if (t > 0.7 && t < 2.4) k.left = true;
    }
  }

  function getState() {
    const ent = activeEnt();
    const cl = Vehicles.classes[s.classId] || Vehicles.classes[0];
    return {
      mode,
      sandbox: window.__UH_TEST_SANDBOX === true,
      vehicle: walker ? 'foot' : cl.id,
      vehicleName: walker ? 'ON FOOT' : cl.name,
      env: uhCinemaState.envKey || liveEnv || 'day',
      x: Number((ent.x || 0).toFixed(2)),
      z: Number((ent.z || 0).toFixed(2)),
      y: Number((ent.y || 0).toFixed(2)),
      alt: Number((walker ? 0 : (s.y || 0) - (s.groundY || 0)).toFixed(2)),
      speed: Number(Math.abs(ent.actual || ent.v || 0).toFixed(2)),
      fly: !!s.fly,
      gate: !!(City.barricades[1] && City.barricades[1].broken),
      targets: stagedEnemies.length,
      hits: stagedEnemies.filter(e => e.state === 'dead').length,
      damaged: stagedEnemies.filter(e => e.hp < e.max).length,
      shellsFired: firedEvents.has('tank_shell_1') || firedEvents.has('tank_shell_2'),
      rocketsFired: firedEvents.has('heli_rocket_1') || firedEvents.has('jet_rocket_1'),
      quality: TierSys.resolved(),
    };
  }

  // Offline Web Audio renderer: replays exact recorded EngineAudio events into a 48kHz stereo WAV!
  async function renderRecordedAudioWav(durationSec) {
    const sr = 48000;
    const totalSamples = Math.max(sr, Math.ceil(durationSec * sr));
    const oac = new OfflineAudioContext(2, totalSamples, sr);

    const master = oac.createGain();
    master.gain.setValueAtTime(0.75, 0);
    master.connect(oac.destination);
    const comp = oac.createDynamicsCompressor();
    comp.connect(master);

    const filter = oac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(220, 0);
    filter.connect(comp);

    const mix = oac.createGain();
    mix.gain.setValueAtTime(0.10, 0);
    mix.connect(filter);

    const voices = [];
    for (const [type, level] of [['triangle', 0.65], ['sawtooth', 0.24], ['sine', 0.35]]) {
      const o = oac.createOscillator();
      const g = oac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(55, 0);
      g.gain.setValueAtTime(level, 0);
      o.connect(g);
      g.connect(mix);
      o.start(0);
      voices.push(o);
    }

    // Deterministic pink-ish noise buffer matching src/06_audio.js
    const nbuf = oac.createBuffer(1, sr * 2, sr);
    const nd = nbuf.getChannelData(0);
    let lp = 0;
    let seed = 1422;
    for (let i = 0; i < nd.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const rnd = (seed / 4294967296) * 2 - 1;
      lp = 0.85 * lp + 0.15 * rnd;
      nd[i] = lp;
    }

    const nsrc = oac.createBufferSource();
    nsrc.buffer = nbuf;
    nsrc.loop = true;
    const noiseGain = oac.createGain();
    noiseGain.gain.setValueAtTime(0.01, 0);
    nsrc.connect(noiseGain);
    noiseGain.connect(comp);
    nsrc.start(0);

    let lastGear = 1;
    let shiftAt = -1;
    let lastImpact = -1;

    for (const ev of uhCinemaState.audioLog) {
      const t = Math.max(0, Math.min(durationSec - 0.02, Number(ev.t || 0)));
      if (ev.fn === 'update') {
        const [v, throttle, playing, volume, muted, engineVol = 1, slip = 0, boost = false, profile = 1, fxVol = 1] = ev.args;
        const spd = Math.abs(v || 0);
        const load = Number(throttle) || 0;
        const gear = Math.min(6, 1 + Math.floor(spd / 8.5));
        const rpmBase = 850 + Math.min(5600, spd * [0, 510, 317, 224, 173, 140, 113][gear]) + load * 380;
        if (gear !== lastGear) { lastGear = gear; shiftAt = t; }
        const shift = Math.max(0, 1 - (t - shiftAt) * 4.2);
        const f = (rpmBase / 60) * 2 * (profile || 1) * (boost ? 1.14 : 1) * (1 - shift * 0.14);
        const freqs = [f, f * 2.008, f * 0.499];
        freqs.forEach((x, idx) => voices[idx].frequency.setTargetAtTime(Math.max(20, x), t, 0.08));
        filter.frequency.setTargetAtTime(140 + spd * 12 + load * 280 + (boost ? 820 : 0), t, 0.11);
        mix.gain.setTargetAtTime((0.065 + load * 0.12 + (boost ? 0.06 : 0)) * (engineVol || 1) * (1 - shift * 0.36), t, 0.09);
        noiseGain.gain.setTargetAtTime(Math.min(0.16, 0.009 + spd * spd * 0.000057 + (boost ? 0.05 : 0)) * (fxVol || 1), t, 0.14);
        master.gain.setTargetAtTime(playing && !muted ? (volume || 0.8) * 0.75 : 0, t, 0.055);
      } else if (ev.fn === 'cue') {
        const [kind, fx = 1] = ev.args;
        if (fx <= 0) continue;
        if (kind === 'impact' && t - lastImpact < 0.22) continue;
        if (kind === 'impact') lastImpact = t;
        const g = oac.createGain();
        const o = oac.createOscillator();
        o.type = (kind === 'impact' || kind === 'foot' || kind === 'land' || kind === 'boost') ? 'triangle' : 'sine';
        const f = kind === 'gun' ? 190 : kind === 'impact' ? 95 : kind === 'boost' ? 185 : kind === 'land' ? 105 : 240;
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(kind === 'gun' ? 55 : kind === 'impact' ? 40 : f * 1.3, t + 0.20);
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.001, (kind === 'impact' ? 0.30 : 0.18) * fx), t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.27);
        o.connect(g);
        g.connect(master);
        o.start(t);
        o.stop(Math.min(durationSec, t + 0.28));
        if (kind === 'impact' || kind === 'gun') {
          const ns = oac.createBufferSource();
          ns.buffer = nbuf;
          const lp2 = oac.createBiquadFilter();
          lp2.type = 'lowpass';
          lp2.frequency.setValueAtTime(1600, t);
          lp2.frequency.exponentialRampToValueAtTime(220, t + 0.18);
          const ng = oac.createGain();
          ng.gain.setValueAtTime(0.18 * fx, t);
          ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
          ns.connect(lp2);
          lp2.connect(ng);
          ng.connect(master);
          ns.start(t);
          ns.stop(Math.min(durationSec, t + 0.23));
        }
      } else if (ev.fn === 'whoosh') {
        const [fx = 1] = ev.args;
        if (fx <= 0) continue;
        const ns = oac.createBufferSource();
        ns.buffer = nbuf;
        const bp = oac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.2;
        bp.frequency.setValueAtTime(500, t);
        bp.frequency.exponentialRampToValueAtTime(3200, t + 0.38);
        const ng = oac.createGain();
        ng.gain.setValueAtTime(0.001, t);
        ng.gain.exponentialRampToValueAtTime(Math.max(0.001, 0.22 * fx), t + 0.08);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        ns.connect(bp);
        bp.connect(ng);
        ng.connect(master);
        ns.start(t);
        ns.stop(Math.min(durationSec, t + 0.46));
      }
    }

    const rendered = await oac.startRendering();
    const ch0 = rendered.getChannelData(0);
    const ch1 = rendered.getChannelData(1);
    const numFrames = rendered.length;
    const wavBuf = new ArrayBuffer(44 + numFrames * 4);
    const view = new DataView(wavBuf);
    const wStr = (off, str) => { for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i)); };
    wStr(0, 'RIFF');
    view.setUint32(4, 36 + numFrames * 4, true);
    wStr(8, 'WAVE');
    wStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 2, true);
    view.setUint32(24, sr, true);
    view.setUint32(28, sr * 4, true);
    view.setUint16(32, 4, true);
    view.setUint16(34, 16, true);
    wStr(36, 'data');
    view.setUint32(40, numFrames * 4, true);
    let off = 44;
    for (let i = 0; i < numFrames; i++) {
      const s0 = Math.max(-1, Math.min(1, ch0[i]));
      const s1 = Math.max(-1, Math.min(1, ch1[i]));
      view.setInt16(off, s0 < 0 ? s0 * 32768 : s0 * 32767, true);
      view.setInt16(off + 2, s1 < 0 ? s1 * 32768 : s1 * 32767, true);
      off += 4;
    }
    const bytes = new Uint8Array(wavBuf);
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return { base64Wav: btoa(bin), events: uhCinemaState.audioLog.length, samples: numFrames };
  }

  window.__UH_CINEMA_V3 = {
    version: '3.0',
    ready: () => !!world && !!r && mode === 'MENU',
    start(preset) {
      if (mode !== 'MENU') throw new Error('Expected MENU before start(), got ' + mode);
      TierSys.choose(preset);
      settings.adaptive = false;
      settings.perf = false;
      settings.musicVolume = 0;
      settings.engineVolume = 0.9;
      settings.effectsVolume = 1.0;
      settings.muted = false;
      begin('free');
      root.classList.add('zen');
      return getState();
    },
    setSkipPaint(v) { uhCinemaState.skipPaint = !!v; },
    setup,
    drive,
    state: getState,
    renderRecordedAudioWav,
  };
}

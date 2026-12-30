// One shared Web Audio graph. Voices remain on their own unducked bus.
const bank = {
  birds: ['newaudio/freesound_community-030943_woodland-birdieswav-67774.mp3'],
  traffic: ['newaudio/freesound_community-city-traffic-outdoor-6414.mp3'],
  action: ['newaudio/nastelbom-action-440170.mp3'],
  lofi: ['newaudio/sub_clair-lofi-beats-instrumental-648333.mp3'],
  dragon: [
    'newaudio/dragon-studio-dragon-roar-364478.mp3',
    'newaudio/dragon-studio-epic-dragon-roar-364481.mp3',
  ],
  jump: ['assets/story/jump.mp3'],
  panic: [0, 1, 2, 3].map((i) => 'assets/story/panic' + i + '.mp3'),
  launch: ['49053354-rocket-launch-306441.mp3'],
  wood: ['alexzavesa-boards-fall-1-468371.mp3'],
  bite: [
    'daviddumaisaudio-large-monster-attack-195713.mp3',
    'freesound_community-monster-attack-100270.mp3',
  ],
  deep: ['daviddumaisaudio-large-underwater-explosion-190270.mp3'],
  growl: [
    'daviddumaisaudio-small-monster-attack-195712.mp3',
    'yodguard-small-insect-monster-6-580961.mp3',
  ],
  laser: ['derrickmckinnon-firing-lazer-gun-241650.mp3'],
  // Strictly reserved ONLY for The Hour Eater Worm Monster!
  worm: ['dffdv-monster-warrior-roar-195877 strictly for worm monster.mp3'],
  metal: [
    'dragon-studio-armor-impact-from-sword-393843.mp3',
    'dragon-studio-sword-clashhit-393837.mp3',
  ],
  air: [
    'dragon-studio-cemetery-wind-467488.mp3',
    'dragon-studio-winter-wind-402331.mp3',
  ],
  roar: [
    'newaudio/audiopapkin-monster-roar-ps-o10-308753.mp3',
    'newaudio/audiopapkin-monster-roar-ps-o12-311138.mp3',
    'dragon-studio-deep-sea-monster-roar-329857.mp3',
    'freesound_community-low-monster-roar-97413.mp3',
  ],
  storm: ['dragon-studio-harsh-wind-515272.mp3'],
  slash: [
    'dragon-studio-sword-slash-effect-636727.mp3',
    'dragon-studio-sword-slice-2-393845.mp3',
    'dragon-studio-sword-slice-393847.mp3',
    'dragon-studio-violent-sword-slice-393848.mp3',
    'freesound_community-sword-schwing-40520.mp3',
    'freesound_gamestudio-rpg-sword-attack-combo-22-388940.mp3',
  ],
  boost: ['freesound_community-065110_seamless-rocket-booster-roar-amp-crackle-42487.mp3'],
  clang: [
    'freesound_community-ani-big-pipe-hit-6814.mp3',
    'freesound_community-fast-collision-reverb-14611.mp3',
  ],
  kick: [
    'freesound_community-awesome-house-kick-98685.mp3',
    'khoamthanh-kick-bright-medium-504170.mp3',
    'u_id15birb4y-deep-kick-397047.mp3',
    'van_wiese-kick-hardstyle-149795.mp3',
  ],
  emp: ['freesound_community-emp-blast-107780.mp3'],
  collapse: ['freesound_community-heavy-explosion-in-forest-debris-tree-falling-96193.mp3'],
  punch: [
    'freesound_community-punch-boxing-02wav-14897.mp3',
    'soraatwod-punch-416719.mp3',
    'universfield-punch-03-352040.mp3',
    'universfield-punch-06-635893.mp3',
    'universfield-punch-140236.mp3',
    'universfield-punch-impact-hit-567196.mp3',
  ],
  scatter: ['freesound_community-shotgun-firing-3-14483.mp3'],
  takeoff: ['jci21-rocket-launch-sfx-253937.mp3'],
  debris: ['lordsonny_two-debris-break-2-457507.mp3'],
  gun: ['microsammy-ak-47-firing-8760.mp3'],
  blast: ['soundreality-explosion-fx-343683.mp3'],
  rumble: ['u_phmtspdc8p-blast-vibration-141530.mp3'],
  breath: ['yodguard-creature-beam-attack-with-roar-4-482510.mp3'],
  beam: ['yodguard-energy-beam-blast-4-482514.mp3'],
  heavy: [
    'yodguard-heavy-greatsword-slash-in-the-air-1-450242.mp3',
    'yodguard-heavy-greatsword-slash-in-the-air-2-450243.mp3',
    'yodguard-heavy-greatsword-slash-in-the-air-3-450245.mp3',
    'yodguard-heavy-greatsword-slash-in-the-air-4-450244.mp3',
  ],
  claw: [
    'yodguard-scorpion-claw-attack-3-482508.mp3',
    'yodguard-scorpion-claw-attack-4-482507.mp3',
    'yodguard-scorpion-claw-attack-7-482512.mp3',
    'yodguard-spider-attack-1-482542.mp3',
    'yodguard-spider-attack-8-482541.mp3',
  ],
};

const cache = new Map();
const recent = new Map();
const bags = new Map();
const lastPicked = new Map();
const beds = new Map();
const active = new Set();

let ctx;
let bus;
let listener;
let rightX = 1;
let rightZ = 0;
let muted = false;
let flight = false;
let duckUntil = 0;
let nextThunderAt = 0;
let nextRoarAt = 0;

// Fisher-Yates shuffle bag so EVERY clip in a category plays before repeating,
// and the same clip never plays twice in a row across refills!
function pick(key) {
  const list = bank[key];
  if (!list || !list.length) return null;
  if (list.length === 1) return list[0];
  let bag = bags.get(key);
  if (!bag || !bag.length) {
    bag = list.slice();
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = bag[i];
      bag[i] = bag[j];
      bag[j] = tmp;
    }
    if (bag[bag.length - 1] === lastPicked.get(key)) {
      const tmp = bag[0];
      bag[0] = bag[bag.length - 1];
      bag[bag.length - 1] = tmp;
    }
    bags.set(key, bag);
  }
  const chosen = bag.pop();
  lastPicked.set(key, chosen);
  return chosen;
}

const music = new Set([...bank.action, ...bank.lofi]);
let decoder;
let roaring;
let roarId = 0;

export function stopRoar() {
  roarId++;
  if (roaring) {
    try {
      roaring.stop();
    } catch {
      // Ignore already-stopped source
    }
    roaring = null;
  }
}

function load(file) {
  const url = file.includes('/') ? './' + file : './Audio/' + encodeURIComponent(file);
  if (!cache.has(file)) {
    cache.set(
      file,
      fetch(url)
        .then((r) => {
          if (!r.ok) throw Error(file);
          return r.arrayBuffer();
        })
        .then((b) => {
          // Decode long tracks off the playback graph with a smaller PCM footprint.
          if (music.has(file)) decoder ??= new OfflineAudioContext(2, 1, 32000);
          return (music.has(file) ? decoder : ctx).decodeAudioData(b);
        })
        .then((buffer) => {
          // The recorded push-off and swish are separated by 1.1 seconds.
          // Place the swish on the ascent while preserving the original MP3.
          if (file === bank.jump[0]) {
            const frame = (s) => Math.round(s * buffer.sampleRate);
            for (let i = 0; i < buffer.numberOfChannels; i++) {
              const a = buffer.getChannelData(i);
              a.copyWithin(frame(0.105), frame(1.225));
              a.fill(0, frame(0.85));
            }
          }
          const samples = buffer.getChannelData(0);
          let peak = 0;
          let sum = 0;
          for (let i = 0; i < samples.length; i += 8) {
            peak = Math.max(peak, Math.abs(samples[i]));
            sum += samples[i] ** 2;
          }
          return {
            buffer,
            level: Math.min(2.0, 0.94 / (peak + 0.01), 0.19 / Math.sqrt((sum * 8) / samples.length + 0.00001)),
          };
        })
        .catch((e) => {
          cache.delete(file);
          console.warn('Audio unavailable', file, e);
        })
    );
  }
  return cache.get(file);
}

export function unlock(context) {
  if (!context || ctx) return;
  ctx = context;
  bus = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.ratio.value = 6;
  limiter.attack.value = 0.004;
  limiter.release.value = 0.2;
  bus.connect(limiter).connect(ctx.destination);
  const priority = [
    ...bank.worm,
    ...bank.roar,
    ...bank.growl,
    ...bank.bite,
    ...bank.claw,
    ...bank.air,
    ...bank.storm,
    ...bank.boost,
    ...bank.takeoff,
    ...bank.collapse,
    ...bank.debris,
    ...bank.blast,
    ...bank.rumble,
    ...bank.slash,
    ...bank.heavy,
    ...bank.metal,
    ...bank.punch,
    ...bank.kick,
    ...bank.gun,
    ...bank.jump,
    ...bank.birds,
    ...bank.traffic,
  ];
  const rest = Object.values(bank)
    .flat()
    .filter((f) => !music.has(f));
  const files = [...new Set([...priority, ...rest])];
  async function pump() {
    while (files.length) await load(files.shift());
  }
  pump();
  pump();
}

export function duck(seconds) {
  if (ctx) duckUntil = ctx.currentTime + seconds;
}

export function sound(key, gain = 0.5, at = null, gap = 0.095, limit = 0) {
  const isWormRoar = key === 'worm';
  // Leave room for spatial creature calls during debris and weapon bursts.
  const creature = at && (key==='roar'||key==='growl'||key==='bite'||key==='dragon');
  const voiceLimit = creature ? 26 : 22;
  const ticket = roarId;
  if (!ctx || muted || ctx.state !== 'running' || (!isWormRoar && active.size >= voiceLimit)) return;
  const now = ctx.currentTime;
  if (now - (recent.get(key) ?? -10) < gap) return;
  const dx = at && listener ? at.x - listener.x : 0;
  const dz = at && listener ? at.z - listener.z : 0;
  const dist = Math.hypot(dx, dz, at && listener ? at.y - listener.y : 0);
  if (dist > 260) return;
  const file = pick(key);
  if (!file) return;
  recent.set(key, now);

  load(file).then((sample) => {
    if (!sample || muted || (isWormRoar && ticket !== roarId) || (!isWormRoar && (ctx.currentTime - now > 0.42 || active.size >= voiceLimit))) return;
    const source = ctx.createBufferSource();
    const vol = ctx.createGain();
    const pan = ctx.createStereoPanner();
    source.buffer = sample.buffer;
    if (isWormRoar) {
      stopRoar();
      roaring = source;
    }
    // Slight organic pitch variation per sound family (keep worm roar deep & unmistakable!)
    const rate = isWormRoar
      ? 0.94 + Math.random() * 0.08
      : key === 'roar' || key === 'dragon'
        ? 0.86 + Math.random() * 0.22
        : key === 'growl' || key === 'bite' || key === 'claw'
          ? 0.88 + Math.random() * 0.24
          : key === 'panic'
            ? 0.88 + Math.random() * 0.14
            : key === 'collapse' || key === 'debris'
              ? 0.86 + Math.random() * 0.22
              : 0.92 + Math.random() * 0.16;
    source.playbackRate.value = rate;
    pan.pan.value = Math.max(-0.85, Math.min(0.85, (0.8 * (dx * rightX + dz * rightZ)) / Math.max(6, dist)));
    const start = ctx.currentTime;
    const atten = isWormRoar ? 1 / (1 + (dist / 120) ** 1.2) : 1 / (1 + (dist / 48) ** 1.45);
    const level = gain * sample.level * (0.9 + Math.random() * 0.16) * atten;
    vol.gain.setValueAtTime(level, start);
    source.connect(vol).connect(pan).connect(bus);

    if (key === 'panic' || isWormRoar || key === 'roar') {
      const reflection = ctx.createDelay(0.6);
      const echo = ctx.createGain();
      reflection.delayTime.value = isWormRoar ? 0.24 : 0.12 + Math.random() * 0.08;
      echo.gain.value = isWormRoar ? 0.28 : key === 'roar' ? 0.18 : 0.22;
      pan.connect(reflection).connect(echo).connect(bus);
      if (key === 'panic') {
        const duration = sample.buffer.duration / rate;
        vol.gain.setTargetAtTime(0, start + duration * 0.79, 0.06);
      }
    }

    active.add(source);
    source.onended = () => {
      if (roaring === source) roaring = null;
      active.delete(source);
      source.disconnect();
      vol.disconnect();
      pan.disconnect();
    };
    source.start();
    if (limit) {
      vol.gain.setTargetAtTime(0, start + limit, 0.032);
      source.stop(start + limit + 0.16);
    }
  });
}

// Bake a smooth equal-power crossfade overlap into the loop boundary so ambient
// wind, storm, booster, and music loops run seamlessly without clicks or gaps.
function loopRegion(sample, key) {
  if (sample.region) return sample.region;
  const b = sample.buffer;
  const n = b.length;
  const rate = b.sampleRate;
  const track = key === 'lofi' || key === 'action';
  const data = b.getChannelData(0);
  let end = n;
  let first = 0;
  while (first < n / 3 && Math.abs(data[first]) < 0.001) first++;
  while (end > n * 0.67 && Math.abs(data[end - 1]) < 0.001) end--;
  first = Math.max(0, first - Math.round(0.012 * rate));
  const span = Math.min(Math.floor((end - first) * 0.18), Math.round(rate * (track ? 0.035 : key === 'boost' ? 0.1 : 0.75)));
  for (let c = 0; c < b.numberOfChannels; c++) {
    const a = b.getChannelData(c);
    for (let i = 0; i < span; i++) {
      const u = i / span;
      a[end - span + i] = a[end - span + i] * Math.cos(u * Math.PI * 0.5) + a[first + i] * Math.sin(u * Math.PI * 0.5);
    }
  }
  return (sample.region = { start: (first + span) / rate, end: end / rate, first: first / rate });
}

function bed(key, level, rate = 1, fade = 0.45) {
  let b = beds.get(key);
  if (!b) {
    if (!level) return;
    b = { gain: ctx.createGain(), offset: 0, file: pick(key), startedAt: 0, rotateAfter: 26 + Math.random() * 18 };
    b.gain.gain.value = 0;
    b.gain.connect(bus);
    beds.set(key, b);
  }
  const now = ctx.currentTime;
  if (!b.sample) {
    if (b.pending || !level) return;
    b.pending = true;
    load(b.file).then((sample) => {
      b.pending = false;
      b.sample = sample;
    });
    return;
  }
  // Rotate multi-file ambient beds (like wind) naturally when silenced and re-entered
  if (!b.source && level && !b.offset && bank[key].length > 1 && now - (b.lastEndedAt ?? 0) > 6) {
    const nextFile = pick(key);
    if (nextFile && nextFile !== b.file) {
      b.file = nextFile;
      b.sample = null;
      return;
    }
  }
  if (!b.source && level) {
    const s = ctx.createBufferSource();
    const region = loopRegion(b.sample, key);
    s.buffer = b.sample.buffer;
    s.loop = true;
    s.loopStart = region.start;
    s.loopEnd = region.end;
    s.playbackRate.value = rate;
    s.connect(b.gain);
    b.source = s;
    b.rate = rate;
    b.since = now;
    b.startedAt = now;
    b.target = null;
    s.start(now, b.offset || region.first);
    s.onended = () => s.disconnect();
  }
  if (!b.source) return;
  if (b.rate !== rate) {
    b.source.playbackRate.setTargetAtTime(rate, now, 0.17);
    b.rate = rate;
  }
  if (b.target !== level) {
    b.gain.gain.setTargetAtTime(level * b.sample.level, now, fade);
    b.target = level;
    b.stopAt = now + fade * 6;
  }
  if (!level && now > b.stopAt) {
    stopBed(b);
    b.lastEndedAt = now;
  }
}

function stopBed(b) {
  if (!b.source) return;
  if (music.has(b.file)) {
    const { start, end, first } = b.sample.region;
    const pos = (b.offset || first) + ctx.currentTime - b.since;
    b.offset = pos < end ? pos : start + ((pos - end) % (end - start));
  }
  try {
    b.source.stop();
  } catch {
    // Ignore stopped node
  }
  b.source = null;
  b.gain.gain.cancelScheduledValues(ctx.currentTime);
  b.gain.gain.setValueAtTime(0, ctx.currentTime);
}

export function resetSounds() {
  if (!ctx) return;
  quiet(true);
  recent.clear();
  flight = false;
  duckUntil = 0;
  nextThunderAt = 0;
  nextRoarAt = 0;
  for (const b of beds.values()) b.offset = 0;
}

export function quiet(on) {
  if (!ctx || muted === on) return;
  muted = on;
  bus.target = null;
  bus.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, 0.045);
  if (on) {
    stopRoar();
    for (const s of active) {
      try {
        s.stop();
      } catch {
        // Ignore stopped node
      }
    }
    for (const b of beds.values()) stopBed(b);
  }
}

export function mixAudio(camera, rocket, storm, paused, fast, sceneTime, battle, cut, charge, glide) {
  if (!ctx) return;
  quiet(paused || document.hidden);
  if (muted) return;
  listener = camera.position;
  rightX = camera.matrixWorld.elements[0];
  rightZ = camera.matrixWorld.elements[2];
  const now = ctx.currentTime;
  const ducked = now < duckUntil;
  const volume = ducked ? 0.34 : 0.88;
  if (bus.target !== volume) {
    bus.target = volume;
    bus.gain.setTargetAtTime(volume, now, ducked ? 0.04 : 0.3);
  }
  if (rocket && !flight) sound('takeoff', 0.44, null, 1.4, 1.15);
  flight = rocket;
  const frozen = sceneTime >= 10.5 && sceneTime < 31.79;
  const fighting = !cut && !frozen && (battle || storm);
  const peaceful = !frozen && !storm && !battle && !cut;
  const altitude = Math.max(0, listener.y - 5);
  const street = 1 / (1 + altitude / 22);
  const garden = listener.x > 252 || listener.z < 0 || Math.abs(listener.x) > 165;

  bed('lofi', peaceful ? (sceneTime >= 0 ? 0.14 : 0.28) : 0, 1, frozen ? 0.18 : 0.64);
  bed('action', fighting ? (battle ? 0.38 : 0.22) : 0, 1, 0.48);
  bed('birds', peaceful ? street * (garden ? 0.30 : 0.18) : 0, 0.99, frozen ? 0.08 : 0.42);
  bed('traffic', peaceful ? street * (garden ? 0.045 : 0.21) : 0, 1, frozen ? 0.09 : 0.48);
  bed('air', frozen ? 0.015 : storm ? 0.10 : rocket ? (fast ? 0.28 : 0.18) : glide ? 0.25 : 0.10, rocket && fast ? 1.24 : 0.92);
  bed('storm', frozen ? 0 : storm ? 0.26 : 0, 0.86, frozen ? 0.08 : 0.45);
  bed('boost', rocket ? (fast ? 0.40 : 0.24) : charge ? 0.12 : 0, rocket ? (fast ? 1.28 : 0.98) : 0.64, 0.08);

  // Randomized distant thunder rumbles during the black temporal storm!
  if (storm && !frozen && !cut) {
    if (nextThunderAt === 0) nextThunderAt = now + 2.5 + Math.random() * 4;
    if (now >= nextThunderAt) {
      sound(Math.random() < 0.55 ? 'rumble' : 'deep', 0.22 + Math.random() * 0.16, null, 4.0, 2.8);
      nextThunderAt = now + 7 + Math.random() * 11;
    }
  } else {
    nextThunderAt = 0;
  }

  // Subtle randomized distant non-worm monster roar ambience during storm crisis (never uses worm roar!)
  if (storm && !frozen && !cut && battle) {
    if (nextRoarAt === 0) nextRoarAt = now + 6 + Math.random() * 8;
    if (now >= nextRoarAt) {
      sound('roar', 0.18 + Math.random() * 0.10, null, 6.0);
      nextRoarAt = now + 13 + Math.random() * 14;
    }
  } else {
    nextRoarAt = 0;
  }
}

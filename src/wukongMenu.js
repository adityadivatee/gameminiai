/**
 * Black Myth: Wukong–inspired handcrafted Backpack, Skill Tree & Arsenal Menu
 * Self-contained module for Kailasa Nagari.
 *
 * Exports:
 *   createWukongMenu({ onToggle = null, onEquipWeapon = null } = {})
 *     -> { open(), close(), toggle(), isOpen(), getStats() }
 */

const STYLE_ID = 'wukong-menu-styles';

/* ------------------------------------------------------------------ */
/*  Data: Skill Tree (3 interconnected branches × 4 tiers = 12 nodes) */
/* ------------------------------------------------------------------ */

const BRANCHES = [
  {
    id: 'bionic',
    title: 'BIONIC FIST',
    sanskrit: 'वज्र मुष्टि · Vajra Muṣṭi',
    x: 165,
    color: '#ff9d3b',
  },
  {
    id: 'blade',
    title: 'BLADE ARTS',
    sanskrit: 'खड्ग कला · Khaḍga Kalā',
    x: 410,
    color: '#e8c468',
  },
  {
    id: 'flight',
    title: 'FLIGHT & GUNS',
    sanskrit: 'गरुड़ अस्त्र · Garuḍa Astra',
    x: 655,
    color: '#d98a4a',
  },
];

const SKILLS = [
  // Branch 1: BIONIC FIST
  {
    id: 'stone-guard',
    branch: 'bionic',
    tier: 0,
    x: 165,
    y: 112,
    name: 'Stone Guard',
    sanskrit: 'शिला कवच · Śilā Kavaca',
    cost: 1,
    requires: [],
    icon: 'shield',
    desc: 'Hardens the prosthetic forearm with layered temple-basalt weave, bracing impact frames and turning heavy blows into stored kinetic heat.',
    stats: [
      { label: 'Guard Mitigation', value: '+18%' },
      { label: 'Posture Stability', value: '+25%' },
    ],
    bonuses: { defense: 18, bionicPower: 6 },
  },
  {
    id: 'piston-combo',
    branch: 'bionic',
    tier: 1,
    x: 165,
    y: 238,
    name: 'Piston Combo',
    sanskrit: 'यन्त्र प्रहार · Yantra Prahāra',
    cost: 1,
    requires: ['stone-guard'],
    icon: 'fist',
    desc: 'Chains pressurized pneumatic strikes with reduced recovery. Every third strike discharges a focused amber shockwave through armored foes.',
    stats: [
      { label: 'Bionic Strike DMG', value: '+16%' },
      { label: 'Chain Tempo', value: '+14%' },
    ],
    bonuses: { bionicPower: 16 },
  },
  {
    id: 'hydraulic-uppercut',
    branch: 'bionic',
    tier: 2,
    x: 165,
    y: 364,
    name: 'Hydraulic Uppercut',
    sanskrit: 'उत्क्षेपण · Utkṣepaṇa',
    cost: 2,
    requires: ['piston-combo'],
    icon: 'uppercut',
    desc: 'Releases full reservoir pressure in a soaring rising blow that shatters stances and launches targets high enough for aerial blade follow-ups.',
    stats: [
      { label: 'Launch Force', value: '+35%' },
      { label: 'Posture Break', value: '+24%' },
    ],
    bonuses: { bionicPower: 22, defense: 8 },
  },
  {
    id: 'titan-breaker',
    branch: 'bionic',
    tier: 3,
    x: 165,
    y: 490,
    name: 'Titan Breaker',
    sanskrit: 'महासंहार · Mahāsaṁhāra',
    cost: 2,
    requires: ['hydraulic-uppercut'],
    icon: 'titan',
    desc: 'Channels sacred Kailasa resonance into a cataclysmic knuckle drive. Fractures stone shields and unleashes a gilded ember ring on impact.',
    stats: [
      { label: 'Finisher DMG', value: '+42%' },
      { label: 'Shockwave Radius', value: '+3.5m' },
    ],
    bonuses: { bionicPower: 34, focusMax: 15 },
  },

  // Branch 2: BLADE ARTS
  {
    id: 'iai-draw',
    branch: 'blade',
    tier: 0,
    x: 410,
    y: 112,
    name: 'Iai Draw',
    sanskrit: 'तुरन्त कर्तन · Turanta Kartana',
    cost: 1,
    requires: [],
    icon: 'katana',
    desc: 'Unsheathes both plasma edges in a single breathless arc. First contact after folding deals amplified critical force with clean ember trails.',
    stats: [
      { label: 'Draw Crit Chance', value: '+15%' },
      { label: 'Draw Speed', value: '+28%' },
    ],
    bonuses: { bladeCrit: 15 },
  },
  {
    id: 'kesagiri-cleave',
    branch: 'blade',
    tier: 1,
    x: 410,
    y: 238,
    name: 'Kesagiri Cleave',
    sanskrit: 'त्र्यंग छेदन · Tryaṅga Chedana',
    cost: 1,
    requires: ['iai-draw'],
    icon: 'slash',
    desc: 'A steep diagonal monk’s cut perfected against iron constructs. Widens arc reach and slices cleanly through overlapping enemy guards.',
    stats: [
      { label: 'Slash Arc', value: '+22%' },
      { label: 'Armor Pierce', value: '+18%' },
    ],
    bonuses: { bladeCrit: 12, focusMax: 10 },
  },
  {
    id: 'demon-crescent',
    branch: 'blade',
    tier: 2,
    x: 410,
    y: 364,
    name: 'Demon Crescent',
    sanskrit: 'असुर चन्द्र · Asura Candra',
    cost: 2,
    requires: ['kesagiri-cleave'],
    icon: 'crescent',
    desc: 'Whips twin energy blades into a sweeping molten crescent wave that tears across mid-range formations and ignites residual spirit embers.',
    stats: [
      { label: 'Wave Reach', value: '12m' },
      { label: 'Crit Damage', value: '+30%' },
    ],
    bonuses: { bladeCrit: 24, firepower: 10 },
  },
  {
    id: 'zanshin-mastery',
    branch: 'blade',
    tier: 3,
    x: 410,
    y: 490,
    name: 'Zanshin Mastery',
    sanskrit: 'स्थिर प्रज्ञा · Sthira Prajñā',
    cost: 2,
    requires: ['demon-crescent'],
    icon: 'lotus',
    desc: 'Unbroken stillness between strokes. Perfect deflects and timed finishers instantly restore Focus and extend the golden window of lethal precision.',
    stats: [
      { label: 'Focus on Deflect', value: '+18' },
      { label: 'Mastery Crit DMG', value: '+40%' },
    ],
    bonuses: { bladeCrit: 32, focusMax: 25 },
  },

  // Branch 3: FLIGHT & GUNS
  {
    id: 'winged-deploy',
    branch: 'flight',
    tier: 0,
    x: 655,
    y: 112,
    name: 'Winged Deploy',
    sanskrit: 'पक्षि प्रसार · Pakṣi Prasāra',
    cost: 1,
    requires: [],
    icon: 'wings',
    desc: 'Streamlines thruster vanes for effortless aerial transition from vault kicks and backflips, lengthening glide distance across temple spires.',
    stats: [
      { label: 'Glide Velocity', value: '+20%' },
      { label: 'Boost Fuel', value: '+18%' },
    ],
    bonuses: { flightSpeed: 20 },
  },
  {
    id: 'gatling-overclock',
    branch: 'flight',
    tier: 1,
    x: 655,
    y: 238,
    name: 'Gatling Overclock',
    sanskrit: 'अग्नि वर्षा · Agni Varṣā',
    cost: 1,
    requires: ['winged-deploy'],
    icon: 'gatling',
    desc: 'Spools the rotary core past temple-foundry limits. Sustained fire gains tighter gyroscopic convergence and searing brass-jacketed velocity.',
    stats: [
      { label: 'Fire Rate', value: '+24%' },
      { label: 'Recoil Damp', value: '+30%' },
    ],
    bonuses: { firepower: 20 },
  },
  {
    id: 'grenade-arc',
    branch: 'flight',
    tier: 2,
    x: 655,
    y: 364,
    name: 'Grenade Arc',
    sanskrit: 'स्फोट चाप · Sphoṭa Cāpa',
    cost: 2,
    requires: ['gatling-overclock'],
    icon: 'grenade',
    desc: 'Calibrates ballistic mortar elevation with golden reticle tracers. Airburst shells fragment downward to clear clustered sentinels below.',
    stats: [
      { label: 'Blast Radius', value: '+28%' },
      { label: 'Reload Speed', value: '+20%' },
    ],
    bonuses: { firepower: 24, flightSpeed: 8 },
  },
  {
    id: 'cyclone-thrusters',
    branch: 'flight',
    tier: 3,
    x: 655,
    y: 490,
    name: 'Cyclone Thrusters',
    sanskrit: 'वायु चक्र · Vāyu Cakra',
    cost: 2,
    requires: ['grenade-arc'],
    icon: 'cyclone',
    desc: 'Twin vector nozzles whip into a vortex dive and aerial barrel roll, deflecting stray projectiles while recharging thruster reserves mid-air.',
    stats: [
      { label: 'Aerial Speed', value: '+35%' },
      { label: 'Cyclone DMG', value: '+38%' },
    ],
    bonuses: { flightSpeed: 35, defense: 10 },
  },
];

// Cross-branch resonance conduits (subtle golden meridian threads linking branches)
const CROSS_LINKS = [
  ['piston-combo', 'kesagiri-cleave'],
  ['kesagiri-cleave', 'gatling-overclock'],
  ['hydraulic-uppercut', 'demon-crescent'],
  ['demon-crescent', 'grenade-arc'],
];

/* ------------------------------------------------------------------ */
/*  Data: Backpack Gear & Relics (4×3 grid, 10 handcrafted + 2 empty) */
/* ------------------------------------------------------------------ */

const RARITY_META = {
  common: { label: 'COMMON', color: '#cfc4ae', border: 'rgba(207, 196, 174, 0.32)', glow: 'rgba(207, 196, 174, 0.14)' },
  rare: { label: 'RARE', color: '#8abfb4', border: 'rgba(138, 191, 180, 0.42)', glow: 'rgba(138, 191, 180, 0.18)' },
  mythic: { label: 'MYTHIC', color: '#ff9d3b', border: 'rgba(255, 157, 59, 0.48)', glow: 'rgba(255, 157, 59, 0.22)' },
  celestial: { label: 'CELESTIAL', color: '#f0cf78', border: 'rgba(240, 207, 120, 0.56)', glow: 'rgba(240, 207, 120, 0.26)' },
};

const BACKPACK_ITEMS = [
  {
    id: 'kedarnath-rudraksha',
    name: 'Kedarnath Rudraksha',
    category: 'Sacred Relic',
    rarity: 'mythic',
    kind: 'equip',
    defaultEquipped: true,
    icon: 'rudraksha',
    stats: [
      { label: 'Focus Gain', value: '+20%' },
      { label: 'Max Focus', value: '+15' },
    ],
    bonuses: { focusMax: 15 },
    lore: 'Five-faced sacred bead bound in hammered antique brass, warm from centuries of alpine vigil. Quiets mechanical hum so the warrior hears each strike before it lands.',
  },
  {
    id: 'titanium-gauntlet-core',
    name: 'Titanium Gauntlet Core',
    category: 'Bionic Core',
    rarity: 'celestial',
    kind: 'equip',
    defaultEquipped: false,
    icon: 'core',
    stats: [
      { label: 'Bionic Power', value: '+24%' },
      { label: 'Impact Stagger', value: '+18%' },
    ],
    bonuses: { bionicPower: 24 },
    lore: 'A dense turbine heart milled from meteoric alloy inside the Kailasa foundry. When pushed to redline, its etched mandalas burn like molten saffron.',
  },
  {
    id: 'zari-silk-cloak',
    name: 'Zari Silk Cloak',
    category: 'Garment',
    rarity: 'rare',
    kind: 'equip',
    defaultEquipped: true,
    icon: 'cloak',
    stats: [
      { label: 'Defense', value: '+14' },
      { label: 'Glide Drag', value: '-10%' },
    ],
    bonuses: { defense: 14, flightSpeed: 8 },
    lore: 'Indigo temple silk interlaced with fine gold-copper filament to scatter stray sparks. Flows like evening incense across Rajpath Boulevard.',
  },
  {
    id: 'lotus-focus-charm',
    name: 'Lotus Focus Charm',
    category: 'Talisman',
    rarity: 'mythic',
    kind: 'equip',
    defaultEquipped: false,
    icon: 'lotus',
    stats: [
      { label: 'Blade Crit', value: '+14%' },
      { label: 'Deflect Window', value: '+60ms' },
    ],
    bonuses: { bladeCrit: 14, focusMax: 10 },
    lore: 'Eight hinged brass petals that bloom outward only during calm breathing. Keeps the twin blade edge aligned even in frantic mid-air reversals.',
  },
  {
    id: 'cyber-glider-pinion',
    name: 'Cyber Glider Pinion',
    category: 'Flight Rig',
    rarity: 'rare',
    kind: 'equip',
    defaultEquipped: false,
    icon: 'wings',
    stats: [
      { label: 'Flight Speed', value: '+18%' },
      { label: 'Turn Control', value: '+22%' },
    ],
    bonuses: { flightSpeed: 18 },
    lore: 'Articulated carbon-gold feather vane salvaged from a sentinel scout above Ellora. Hums with a soft monsoon whistle when banking hard.',
  },
  {
    id: 'saffron-healing-elixir',
    name: 'Saffron Healing Elixir',
    category: 'Consumable',
    rarity: 'common',
    kind: 'use',
    qty: 3,
    icon: 'elixir',
    stats: [
      { label: 'Restore HP', value: '+45' },
      { label: 'Cleanse Burn', value: 'Yes' },
    ],
    bonuses: {},
    lore: 'Warm golden infusion of Kashmiri saffron, ashwagandha, and silver-distilled dew. Restores vigor and steadies a trembling pulse in the heat of battle.',
  },
  {
    id: 'brass-trishul-relic',
    name: 'Brass Trishul Relic',
    category: 'Sacred Relic',
    rarity: 'celestial',
    kind: 'equip',
    defaultEquipped: false,
    icon: 'trishul',
    stats: [
      { label: 'All Attack', value: '+12%' },
      { label: 'Crit Damage', value: '+20%' },
    ],
    bonuses: { bionicPower: 10, bladeCrit: 12, firepower: 10 },
    lore: 'A palm-sized trident cast from melted sanctum bells during the third eclipse. Bears three prongs symbolizing past poise, present fury, and unbroken will.',
  },
  {
    id: 'vajra-capacitor',
    name: 'Vajra Capacitor',
    category: 'Bionic Core',
    rarity: 'mythic',
    kind: 'equip',
    defaultEquipped: false,
    icon: 'vajra',
    stats: [
      { label: 'Firepower', value: '+22%' },
      { label: 'Focus Regen', value: '+12%' },
    ],
    bonuses: { firepower: 22 },
    lore: 'Twin-crowned thunder coil that harvests kinetic arc discharge from rapid fire. Its glass core crackles with warm amber lightning rather than harsh blue.',
  },
  {
    id: 'agni-spice-bomb',
    name: 'Agni Spice Bomb',
    category: 'Consumable',
    rarity: 'rare',
    kind: 'use',
    qty: 2,
    icon: 'bomb',
    stats: [
      { label: 'Blast DMG', value: '120' },
      { label: 'Stagger', value: 'High' },
    ],
    bonuses: {},
    lore: 'Clay censer packed with blazing resin, black pepper, and magnesium dust. Shatters into a blinding lotus of ember smoke that breaks enemy guard.',
  },
  {
    id: 'indigo-scholar-scroll',
    name: 'Indigo Scholar Scroll',
    category: 'Inscription',
    rarity: 'common',
    kind: 'equip',
    defaultEquipped: false,
    icon: 'scroll',
    stats: [
      { label: 'Spark Gain', value: '+10%' },
      { label: 'Max Focus', value: '+10' },
    ],
    bonuses: { focusMax: 10 },
    lore: 'Brittle palm-leaf treatise edged in fading indigo ink from the upper monastery archive. Records forgotten breathing cadences for synchronized bionic combat.',
  },
];

/* ------------------------------------------------------------------ */
/*  Data: Arsenal Loadout Cards (maps directly to weapon indices 0,1,2) */
/* ------------------------------------------------------------------ */

const ARSENAL_WEAPONS = [
  {
    index: 0,
    numeral: 'I',
    name: 'Bionic Hand',
    sanskrit: 'वज्र हस्त · Vajra Hasta',
    role: 'CLOSE QUARTERS · STAGGER',
    branchId: 'bionic',
    icon: 'arsenal-hand',
    desc: 'Heavy articulated temple-alloy gauntlet engineered for stone-breaking punches, synchronized finishers, rocket strikes, and magnetic pulls.',
    bars: [
      { label: 'Impact', value: 92 },
      { label: 'Speed', value: 74 },
      { label: 'Range', value: 34 },
      { label: 'Control', value: 84 },
    ],
  },
  {
    index: 1,
    numeral: 'II',
    name: 'Energy Blades',
    sanskrit: 'सूर्य खड्ग · Sūrya Khaḍga',
    role: 'PRECISION · DEFLECT',
    branchId: 'blade',
    icon: 'arsenal-blade',
    desc: 'Twin deployable plasma edges folded cleanly along the forearms. Excels at rapid Iai draws, diagonal cleaves, and crescent waves.',
    bars: [
      { label: 'Impact', value: 78 },
      { label: 'Speed', value: 96 },
      { label: 'Range', value: 62 },
      { label: 'Control', value: 90 },
    ],
  },
  {
    index: 2,
    numeral: 'III',
    name: 'Dual Gun Suite',
    sanskrit: 'अग्नि युगल · Agni Yugala',
    role: 'GATLING · GRENADE ARC',
    branchId: 'flight',
    icon: 'arsenal-gun',
    desc: 'Overclocked rotary gatling paired with a parabolic airburst grenade launcher. Dominates aerial skirmishes and clears fortified lanes.',
    bars: [
      { label: 'Impact', value: 84 },
      { label: 'Speed', value: 86 },
      { label: 'Range', value: 95 },
      { label: 'Control', value: 72 },
    ],
  },
];

/* ------------------------------------------------------------------ */
/*  Handcrafted Inline SVG Icon Library                               */
/* ------------------------------------------------------------------ */

function getIconSvg(name, size = 28) {
  const s = `width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"`;
  switch (name) {
    case 'shield':
      return `<svg ${s}><path d="M16 4l9 4v7c0 6.2-3.9 10.6-9 13-5.1-2.4-9-6.8-9-13V8l9-4z"/><path d="M16 9v13M11.5 14h9"/></svg>`;
    case 'fist':
      return `<svg ${s}><path d="M9 17v-5a2 2 0 014 0v2M13 13v-3a2 2 0 014 0v4M17 13v-2a2 2 0 014 0v5M21 15v-1a2 2 0 013 1.7V19a7 7 0 01-7 7h-3a6 6 0 01-6-6v-2.5a1.5 1.5 0 013 0V19"/></svg>`;
    case 'uppercut':
      return `<svg ${s}><path d="M16 26V8M10 14l6-6 6 6"/><path d="M8 23c2.5-1.5 5.5-2 8-2s5.5.5 8 2"/><circle cx="16" cy="5.5" r="1.4" fill="currentColor" stroke="none"/></svg>`;
    case 'titan':
      return `<svg ${s}><circle cx="16" cy="16" r="10"/><path d="M16 6v5M16 21v5M6 16h5M21 16h5"/><path d="M16 11l4 5-4 5-4-5 4-5z" fill="currentColor" fill-opacity="0.22"/></svg>`;
    case 'katana':
      return `<svg ${s}><path d="M6 25L24 7"/><path d="M24 7l2.5-1.5L25 8z" fill="currentColor"/><path d="M9 19l4 4"/><path d="M7.5 22.5l2 2"/></svg>`;
    case 'slash':
      return `<svg ${s}><path d="M6 24C12 20 18 14 26 7"/><path d="M10 26c5-4 11-10 17-15" stroke-opacity="0.45"/><path d="M5 17c4-2 8-6 12-11" stroke-opacity="0.45"/></svg>`;
    case 'crescent':
      return `<svg ${s}><path d="M21.5 6.5a10 10 0 100 19 8.2 8.2 0 010-19z" fill="currentColor" fill-opacity="0.16"/><path d="M9 10l4 3"/></svg>`;
    case 'lotus':
      return `<svg ${s}><path d="M16 7c2.4 3.5 3.6 7 3.6 10.5 0 2.5-1.5 4.8-3.6 6-2.1-1.2-3.6-3.5-3.6-6C12.4 14 13.6 10.5 16 7z"/><path d="M16 23.5c-4.5-.8-7.8-3.8-8.8-8.4 3.3.3 6.2 1.8 8.8 4.4 2.6-2.6 5.5-4.1 8.8-4.4-1 4.6-4.3 7.6-8.8 8.4z"/><path d="M10 25.5h12"/></svg>`;
    case 'wings':
      return `<svg ${s}><path d="M4 13c5-1 9.5 1.2 12 6 2.5-4.8 7-7 12-6-2 6-5.6 9.8-12 12-6.4-2.2-10-6-12-12z"/><path d="M16 19v6M11 16.5l5 2.5 5-2.5"/></svg>`;
    case 'gatling':
      return `<svg ${s}><rect x="5" y="12" width="13" height="8" rx="1.5"/><path d="M18 13.5h9M18 16h10M18 18.5h9M10 20v4h4"/><circle cx="11.5" cy="16" r="1.5"/></svg>`;
    case 'grenade':
      return `<svg ${s}><path d="M6 24c3-11 10-16 18-13" stroke-dasharray="2.5 3"/><circle cx="24" cy="12" r="2.2" fill="currentColor" fill-opacity="0.3"/><path d="M24 7v2M24 15v2M29 12h-2M19 12h2"/></svg>`;
    case 'cyclone':
      return `<svg ${s}><ellipse cx="16" cy="10" rx="9" ry="3"/><path d="M9 14c1.8 1.5 4.3 2.2 7 2.2s5.2-.7 7-2.2"/><path d="M11 18.5c1.4 1.1 3.1 1.6 5 1.6s3.6-.5 5-1.6"/><path d="M13.5 23c.8.6 1.6.9 2.5.9s1.7-.3 2.5-.9"/><path d="M16 24v2.5"/></svg>`;
    case 'rudraksha':
      return `<svg ${s}><circle cx="16" cy="16" r="9.5"/><path d="M16 6.5c2 3 2 16 0 19M16 6.5c-2 3-2 16 0 19M7.2 13c3.5 2 14.1 2 17.6 0M7.2 19c3.5-2 14.1-2 17.6 0"/></svg>`;
    case 'core':
      return `<svg ${s}><polygon points="16,4 26,10 26,22 16,28 6,22 6,10"/><circle cx="16" cy="16" r="4.5" fill="currentColor" fill-opacity="0.22"/><path d="M16 4v7.5M16 20.5V28M6 10l6.2 3.6M19.8 18.4L26 22M26 10l-6.2 3.6M12.2 18.4L6 22"/></svg>`;
    case 'cloak':
      return `<svg ${s}><path d="M12 6a4 4 0 008 0l5 4-3 16c-3-1.2-9-1.2-12 0L7 10l5-4z"/><path d="M16 10v14.8"/></svg>`;
    case 'elixir':
      return `<svg ${s}><path d="M13 5h6M14 5v4.5l-5.2 8.2A6 6 0 0014 27h4a6 6 0 005.2-9.3L18 9.5V5"/><path d="M10.5 19.5c2 1 3.8 1 5.5 0s3.5-1 5.5 0" fill="currentColor" fill-opacity="0.2"/></svg>`;
    case 'trishul':
      return `<svg ${s}><path d="M16 4v24"/><path d="M10 9v5a6 6 0 0012 0V9"/><path d="M10 9l-1.5 2M10 9l1.5 2M22 9l-1.5 2M22 9l1.5 2M16 4l-2 3M16 4l2 3"/><path d="M12.5 22h7"/></svg>`;
    case 'vajra':
      return `<svg ${s}><path d="M16 4v24"/><path d="M11 8l5-4 5 4-2 5h-6l-2-5z"/><path d="M11 24l5 4 5-4-2-5h-6l-2 5z"/><circle cx="16" cy="16" r="2.2" fill="currentColor" fill-opacity="0.35"/></svg>`;
    case 'bomb':
      return `<svg ${s}><circle cx="15" cy="18" r="8"/><path d="M18 11l2.5-3.5M21 6.5l3-1M22 9l3.5.5"/><path d="M11.5 18a3.5 3.5 0 013.5-3.5"/></svg>`;
    case 'scroll':
      return `<svg ${s}><path d="M8 7a2 2 0 012-2h14a2 2 0 010 4H10a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9"/><path d="M12 13h8M12 17h8M12 21h5"/></svg>`;
    case 'arsenal-hand':
      return `<svg width="96" height="96" viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="48" cy="48" r="38" stroke-opacity="0.2" stroke-dasharray="3 5"/>
        <circle cx="48" cy="48" r="29" stroke-opacity="0.14"/>
        <path d="M31 53V34a4.5 4.5 0 019 0v10M40 36v-9a4.5 4.5 0 019 0v17M49 36v-7a4.5 4.5 0 019 0v17M58 41v-4a4.5 4.5 0 019 2v13c0 12-8.5 21-20 21h-4c-10 0-17-7-17-16v-8a4 4 0 018 0v4"/>
        <path d="M35 55h22M40 62h12" stroke-opacity="0.55"/>
        <path d="M48 16l4 5-4 5-4-5 4-5z" fill="currentColor" fill-opacity="0.35"/>
      </svg>`;
    case 'arsenal-blade':
      return `<svg width="96" height="96" viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="48" cy="48" r="38" stroke-opacity="0.2" stroke-dasharray="3 5"/>
        <circle cx="48" cy="48" r="29" stroke-opacity="0.14"/>
        <path d="M22 72L72 22"/><path d="M72 22l5-3-3 5z" fill="currentColor"/>
        <path d="M74 72L24 22"/><path d="M24 22l-5-3 3 5z" fill="currentColor"/>
        <path d="M30 58l8 8M66 58l-8 8"/>
        <path d="M48 34c4 5 6 10 6 14s-2.5 8-6 10c-3.5-2-6-6-6-10s2-9 6-14z" fill="currentColor" fill-opacity="0.18"/>
      </svg>`;
    case 'arsenal-gun':
      return `<svg width="96" height="96" viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="48" cy="48" r="38" stroke-opacity="0.2" stroke-dasharray="3 5"/>
        <circle cx="48" cy="48" r="29" stroke-opacity="0.14"/>
        <rect x="20" y="34" width="28" height="16" rx="3" fill="currentColor" fill-opacity="0.1"/>
        <path d="M48 37h28M48 42h30M48 47h28"/>
        <path d="M30 50l-4 14h10l3-14"/>
        <circle cx="34" cy="42" r="3.5"/>
        <path d="M52 57c6-4 13-4 20 0" stroke-dasharray="2.5 3.5" stroke-opacity="0.65"/>
        <circle cx="72" cy="57" r="4" fill="currentColor" fill-opacity="0.28"/>
      </svg>`;
    default:
      return `<svg ${s}><circle cx="16" cy="16" r="6"/></svg>`;
  }
}

/* ------------------------------------------------------------------ */
/*  Scoped CSS Injection (Obsidian Ink Wash + Antique Brass + Ember)  */
/* ------------------------------------------------------------------ */

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .wk-overlay {
      position: fixed;
      inset: 0;
      z-index: 1200;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: clamp(14px, 2.5vw, 32px);
      background:
        radial-gradient(ellipse 75% 65% at 50% 42%, rgba(42, 31, 18, 0.78) 0%, rgba(11, 10, 9, 0.92) 62%, rgba(5, 4, 4, 0.97) 100%);
      backdrop-filter: blur(10px) saturate(0.88);
      -webkit-backdrop-filter: blur(10px) saturate(0.88);
      color: #f1e9d6;
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
      transition: opacity 0.28s cubic-bezier(0.22, 1, 0.36, 1), visibility 0.28s ease;
      user-select: none;
      overflow: hidden;
    }

    .wk-overlay::before {
      content: '';
      position: absolute;
      inset: 0;
      background-image:
        radial-gradient(circle at 18% 82%, rgba(255, 140, 42, 0.08), transparent 42%),
        radial-gradient(circle at 84% 18%, rgba(217, 182, 100, 0.07), transparent 38%);
      pointer-events: none;
    }

    .wk-overlay.wk-open {
      opacity: 1;
      visibility: visible;
      pointer-events: auto;
    }

    .wk-shell {
      position: relative;
      width: min(1240px, 100%);
      height: min(780px, 92vh);
      display: flex;
      flex-direction: column;
      background:
        linear-gradient(168deg, rgba(22, 19, 16, 0.94) 0%, rgba(12, 11, 10, 0.96) 55%, rgba(17, 14, 11, 0.95) 100%);
      border: 1px solid rgba(217, 182, 100, 0.28);
      box-shadow:
        0 32px 90px rgba(0, 0, 0, 0.85),
        inset 0 1px 0 rgba(241, 233, 214, 0.08),
        inset 0 0 64px rgba(0, 0, 0, 0.52);
      transform: translateY(14px) scale(0.985);
      transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
      overflow: hidden;
    }

    .wk-overlay.wk-open .wk-shell {
      transform: translateY(0) scale(1);
    }

    /* Antique Brass Corner Hairline Brackets */
    .wk-corner {
      position: absolute;
      width: 22px;
      height: 22px;
      pointer-events: none;
      z-index: 4;
      opacity: 0.72;
    }
    .wk-corner::before,
    .wk-corner::after {
      content: '';
      position: absolute;
      background: #d9b664;
    }
    .wk-corner.tl { top: 8px; left: 8px; }
    .wk-corner.tl::before { top: 0; left: 0; width: 16px; height: 1px; }
    .wk-corner.tl::after  { top: 0; left: 0; width: 1px; height: 16px; }
    .wk-corner.tr { top: 8px; right: 8px; }
    .wk-corner.tr::before { top: 0; right: 0; width: 16px; height: 1px; }
    .wk-corner.tr::after  { top: 0; right: 0; width: 1px; height: 16px; }
    .wk-corner.bl { bottom: 8px; left: 8px; }
    .wk-corner.bl::before { bottom: 0; left: 0; width: 16px; height: 1px; }
    .wk-corner.bl::after  { bottom: 0; left: 0; width: 1px; height: 16px; }
    .wk-corner.br { bottom: 8px; right: 8px; }
    .wk-corner.br::before { bottom: 0; right: 0; width: 16px; height: 1px; }
    .wk-corner.br::after  { bottom: 0; right: 0; width: 1px; height: 16px; }

    /* Top Header / Tab Navigation */
    .wk-header {
      position: relative;
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      padding: 18px 30px 0;
      border-bottom: 1px solid rgba(217, 182, 100, 0.2);
      background: linear-gradient(180deg, rgba(217, 182, 100, 0.05) 0%, transparent 100%);
      flex-shrink: 0;
    }

    .wk-brand {
      display: flex;
      align-items: center;
      gap: 14px;
      padding-bottom: 14px;
    }

    .wk-brand-mark {
      width: 28px;
      height: 28px;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 1px solid rgba(217, 182, 100, 0.48);
      transform: rotate(45deg);
      flex-shrink: 0;
      background: radial-gradient(circle, rgba(255, 157, 59, 0.2), transparent 72%);
    }
    .wk-brand-mark span {
      transform: rotate(-45deg);
      width: 7px;
      height: 7px;
      background: #ff9d3b;
      box-shadow: 0 0 10px rgba(255, 157, 59, 0.85);
      border-radius: 50%;
    }

    .wk-brand-text {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .wk-brand-title {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 20px;
      font-weight: 600;
      letter-spacing: 0.16em;
      color: #f1e9d6;
      line-height: 1;
    }
    .wk-brand-sub {
      font-size: 9.5px;
      letter-spacing: 0.22em;
      color: rgba(217, 182, 100, 0.72);
      text-transform: uppercase;
    }

    .wk-tabs {
      display: flex;
      align-items: stretch;
      gap: 34px;
      height: 100%;
    }

    .wk-tab {
      position: relative;
      background: none;
      border: none;
      padding: 4px 4px 18px;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 16px;
      font-weight: 600;
      letter-spacing: 0.22em;
      color: rgba(241, 233, 214, 0.48);
      cursor: pointer;
      transition: color 0.22s ease;
    }
    .wk-tab:hover {
      color: rgba(241, 233, 214, 0.86);
    }
    .wk-tab.active {
      color: #f1e9d6;
    }
    .wk-tab::after {
      content: '';
      position: absolute;
      left: 0;
      right: 0;
      bottom: -1px;
      height: 2px;
      background: linear-gradient(90deg, transparent, #d9b664 20%, #ff9d3b 50%, #d9b664 80%, transparent);
      transform: scaleX(0);
      opacity: 0;
      transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease;
    }
    .wk-tab.active::after {
      transform: scaleX(1);
      opacity: 1;
    }

    .wk-header-right {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 16px;
      padding-bottom: 14px;
    }

    .wk-spark-pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 5px 12px;
      border: 1px solid rgba(255, 157, 59, 0.38);
      background: rgba(255, 157, 59, 0.08);
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.14em;
      color: #f6d796;
    }
    .wk-spark-dot {
      width: 7px;
      height: 7px;
      transform: rotate(45deg);
      background: #ff9d3b;
      box-shadow: 0 0 8px rgba(255, 157, 59, 0.9);
    }

    .wk-close-hint {
      font-size: 10px;
      letter-spacing: 0.18em;
      color: rgba(241, 233, 214, 0.42);
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .wk-close-hint kbd {
      font-family: 'Inter', sans-serif;
      font-size: 9px;
      padding: 2px 5px;
      border: 1px solid rgba(217, 182, 100, 0.28);
      color: rgba(241, 233, 214, 0.65);
      background: rgba(0, 0, 0, 0.25);
    }

    .wk-close-btn {
      width: 28px;
      height: 28px;
      background: transparent;
      border: 1px solid rgba(217, 182, 100, 0.28);
      color: rgba(241, 233, 214, 0.7);
      font-size: 16px;
      line-height: 1;
      cursor: pointer;
      transition: all 0.2s ease;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .wk-close-btn:hover {
      border-color: #d9b664;
      color: #f1e9d6;
      background: rgba(217, 182, 100, 0.12);
    }

    /* Main Content Body */
    .wk-body {
      flex: 1;
      min-height: 0;
      position: relative;
      display: flex;
    }

    .wk-pane {
      display: none;
      width: 100%;
      height: 100%;
      min-height: 0;
    }
    .wk-pane.active {
      display: flex;
    }

    /* Split Layout for SKILLS & BACKPACK */
    .wk-split {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 340px;
      width: 100%;
      height: 100%;
      min-height: 0;
    }

    /* Left Main Canvas */
    .wk-stage {
      position: relative;
      display: flex;
      flex-direction: column;
      min-width: 0;
      min-height: 0;
      padding: 20px 26px 18px;
      border-right: 1px solid rgba(217, 182, 100, 0.16);
      overflow: hidden;
    }

    /* Right-hand Inspection Panel */
    .wk-inspector {
      display: flex;
      flex-direction: column;
      padding: 26px 26px 22px;
      background:
        radial-gradient(ellipse 90% 45% at 50% 0%, rgba(217, 182, 100, 0.08), transparent 68%),
        linear-gradient(180deg, rgba(16, 13, 10, 0.72) 0%, rgba(10, 9, 8, 0.88) 100%);
      overflow-y: auto;
    }

    .wk-inspect-crest {
      width: 82px;
      height: 82px;
      margin: 4px auto 16px;
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #d9b664;
      border: 1px solid rgba(217, 182, 100, 0.42);
      background: radial-gradient(circle, rgba(255, 157, 59, 0.14), rgba(0, 0, 0, 0.35) 72%);
      transform: rotate(45deg);
      box-shadow: 0 0 28px rgba(217, 182, 100, 0.08);
    }
    .wk-inspect-crest > svg {
      transform: rotate(-45deg);
    }
    .wk-inspect-crest.unlocked {
      border-color: rgba(255, 157, 59, 0.82);
      color: #ffd18a;
      box-shadow: 0 0 32px rgba(255, 157, 59, 0.25), inset 0 0 18px rgba(255, 157, 59, 0.18);
    }

    .wk-inspect-kicker {
      text-align: center;
      font-size: 10px;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: rgba(217, 182, 100, 0.75);
      margin-bottom: 6px;
    }

    .wk-inspect-title {
      text-align: center;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 29px;
      font-weight: 600;
      letter-spacing: 0.04em;
      color: #f1e9d6;
      margin: 0;
      line-height: 1.08;
    }

    .wk-inspect-sanskrit {
      text-align: center;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-style: italic;
      font-size: 14.5px;
      color: rgba(217, 182, 100, 0.8);
      margin: 5px 0 14px;
      letter-spacing: 0.05em;
    }

    .wk-divider {
      height: 1px;
      background: linear-gradient(90deg, transparent, rgba(217, 182, 100, 0.36), transparent);
      margin: 12px 0 16px;
    }

    .wk-inspect-desc {
      font-size: 12.5px;
      line-height: 1.65;
      color: rgba(241, 233, 214, 0.74);
      margin: 0 0 16px;
      text-align: center;
    }
    .wk-inspect-lore {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-style: italic;
      font-size: 15.5px;
      line-height: 1.5;
      color: rgba(241, 233, 214, 0.78);
      margin: 0 0 18px;
      text-align: center;
    }

    .wk-stat-pills {
      display: flex;
      flex-direction: column;
      gap: 7px;
      margin-bottom: 18px;
    }
    .wk-stat-pill {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 7px 11px;
      background: rgba(241, 233, 214, 0.03);
      border: 1px solid rgba(217, 182, 100, 0.18);
      font-size: 11.5px;
    }
    .wk-stat-pill span:first-child {
      color: rgba(241, 233, 214, 0.65);
      letter-spacing: 0.06em;
    }
    .wk-stat-pill span:last-child {
      color: #f0cf78;
      font-weight: 600;
      letter-spacing: 0.05em;
    }

    .wk-cost-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 0;
      margin-top: auto;
      border-top: 1px solid rgba(217, 182, 100, 0.14);
      font-size: 11px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: rgba(241, 233, 214, 0.62);
    }
    .wk-cost-val {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: #ffbd69;
      font-weight: 600;
    }

    .wk-action-btn {
      width: 100%;
      margin-top: 10px;
      padding: 11px 16px;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 15px;
      font-weight: 600;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      cursor: pointer;
      border: 1px solid rgba(217, 182, 100, 0.58);
      background: linear-gradient(180deg, rgba(255, 157, 59, 0.22) 0%, rgba(168, 92, 24, 0.22) 100%);
      color: #f7ead0;
      transition: all 0.2s ease;
    }
    .wk-action-btn:hover:not(:disabled) {
      border-color: #ff9d3b;
      background: linear-gradient(180deg, rgba(255, 157, 59, 0.36) 0%, rgba(188, 102, 26, 0.34) 100%);
      box-shadow: 0 0 22px rgba(255, 157, 59, 0.28);
      color: #fff6e5;
    }
    .wk-action-btn:disabled {
      cursor: default;
      opacity: 0.52;
      border-color: rgba(217, 182, 100, 0.22);
      background: rgba(255, 255, 255, 0.03);
      color: rgba(241, 233, 214, 0.55);
    }
    .wk-action-btn.wk-btn-equipped {
      border-color: rgba(217, 182, 100, 0.55);
      background: rgba(217, 182, 100, 0.12);
      color: #e8c468;
    }
    .wk-action-btn.wk-btn-unlocked {
      border-color: rgba(255, 157, 59, 0.45);
      background: rgba(255, 157, 59, 0.1);
      color: #ffbe70;
      cursor: default;
    }

    .wk-rarity-badge {
      align-self: center;
      display: inline-block;
      padding: 3px 10px;
      font-size: 9.5px;
      font-weight: 600;
      letter-spacing: 0.2em;
      border: 1px solid currentColor;
      margin-bottom: 10px;
    }

    .wk-feedback {
      text-align: center;
      font-size: 11px;
      letter-spacing: 0.12em;
      color: #ffbe70;
      min-height: 16px;
      margin-top: 8px;
      opacity: 0;
      transition: opacity 0.25s ease;
    }
    .wk-feedback.show {
      opacity: 1;
    }

    /* ==================== SKILLS TREE SVG ==================== */
    .wk-tree-wrap {
      position: relative;
      flex: 1;
      min-height: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .wk-tree-svg {
      width: 100%;
      height: 100%;
      max-height: 580px;
      overflow: visible;
    }

    .wk-branch-title {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 15px;
      font-weight: 700;
      letter-spacing: 0.2em;
      fill: #f1e9d6;
    }
    .wk-branch-sub {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-style: italic;
      font-size: 11.5px;
      fill: rgba(217, 182, 100, 0.72);
    }

    .wk-edge-base {
      fill: none;
      stroke: rgba(217, 182, 100, 0.18);
      stroke-width: 1.5;
    }
    .wk-edge-cross {
      fill: none;
      stroke: rgba(217, 182, 100, 0.12);
      stroke-width: 1;
      stroke-dasharray: 4 6;
    }
    .wk-edge-cross.active {
      stroke: rgba(255, 157, 59, 0.42);
      stroke-dasharray: none;
      filter: drop-shadow(0 0 4px rgba(255, 157, 59, 0.55));
    }
    .wk-edge-glow {
      fill: none;
      stroke: url(#wkLineGlow);
      stroke-width: 2.6;
      stroke-linecap: round;
      stroke-dasharray: 200;
      stroke-dashoffset: 200;
      transition: stroke-dashoffset 0.65s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.4s ease;
      opacity: 0;
    }
    .wk-edge-glow.lit {
      stroke-dashoffset: 0;
      opacity: 1;
      filter: drop-shadow(0 0 6px rgba(255, 157, 59, 0.78));
    }
    .wk-edge-glow.ready {
      stroke-dashoffset: 0;
      opacity: 0.35;
      stroke-width: 1.6;
    }

    .wk-node {
      cursor: pointer;
    }
    .wk-node-label {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 13.5px;
      font-weight: 600;
      letter-spacing: 0.04em;
      fill: rgba(241, 233, 214, 0.58);
      transition: fill 0.2s ease;
    }
    .wk-node-cost {
      font-family: 'Inter', sans-serif;
      font-size: 9.5px;
      letter-spacing: 0.14em;
      fill: rgba(217, 182, 100, 0.6);
    }

    .wk-node-outer {
      fill: rgba(12, 11, 10, 0.94);
      stroke: rgba(217, 182, 100, 0.26);
      stroke-width: 1.4;
      transition: stroke 0.22s ease, fill 0.22s ease, filter 0.22s ease;
    }
    .wk-node-inner {
      fill: none;
      stroke: rgba(217, 182, 100, 0.12);
      stroke-width: 1;
    }
    .wk-node-icon {
      color: rgba(241, 233, 214, 0.42);
      transition: color 0.22s ease;
    }

    .wk-node.available .wk-node-outer {
      stroke: rgba(217, 182, 100, 0.72);
      fill: rgba(34, 25, 14, 0.95);
    }
    .wk-node.available .wk-node-icon {
      color: #e8c468;
    }
    .wk-node.available .wk-node-label {
      fill: #f1e9d6;
    }
    .wk-node.available:hover .wk-node-outer {
      stroke: #ff9d3b;
      filter: drop-shadow(0 0 12px rgba(255, 157, 59, 0.45));
    }

    .wk-node.unlocked .wk-node-outer {
      stroke: #ff9d3b;
      stroke-width: 2;
      fill: rgba(58, 33, 12, 0.96);
      filter: drop-shadow(0 0 14px rgba(255, 157, 59, 0.42));
    }
    .wk-node.unlocked .wk-node-inner {
      stroke: rgba(255, 206, 120, 0.48);
    }
    .wk-node.unlocked .wk-node-icon {
      color: #ffe2a8;
    }
    .wk-node.unlocked .wk-node-label {
      fill: #fff2d6;
    }
    .wk-node.unlocked .wk-node-cost {
      fill: #ffbe70;
    }

    .wk-node-select-ring {
      fill: none;
      stroke: #f0cf78;
      stroke-width: 1.2;
      opacity: 0;
      transition: opacity 0.2s ease;
    }
    .wk-node.selected .wk-node-select-ring {
      opacity: 0.92;
    }

    .wk-node-pulse {
      fill: none;
      stroke: #ff9d3b;
      stroke-width: 2;
      opacity: 0;
      pointer-events: none;
      transform-origin: 0 0;
    }
    .wk-node.just-unlocked .wk-node-pulse {
      animation: wkEmberPulse 0.85s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes wkEmberPulse {
      0% {
        r: 26;
        opacity: 0.95;
        stroke-width: 3.2;
      }
      100% {
        r: 62;
        opacity: 0;
        stroke-width: 0.5;
      }
    }

    .wk-tree-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-top: 10px;
      border-top: 1px solid rgba(217, 182, 100, 0.14);
      font-size: 11px;
      color: rgba(241, 233, 214, 0.58);
      gap: 12px;
      flex-wrap: wrap;
    }
    .wk-attr-strip {
      display: flex;
      gap: 18px;
      flex-wrap: wrap;
    }
    .wk-attr-item strong {
      color: #f0cf78;
      font-weight: 600;
      margin-left: 5px;
    }
    .wk-reset-btn {
      background: none;
      border: none;
      padding: 2px 4px;
      font-size: 10px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: rgba(217, 182, 100, 0.62);
      cursor: pointer;
      border-bottom: 1px solid transparent;
      transition: all 0.2s ease;
    }
    .wk-reset-btn:hover {
      color: #ffbd69;
      border-bottom-color: rgba(255, 157, 59, 0.55);
    }

    /* ==================== BACKPACK 4×3 GRID ==================== */
    .wk-pack-header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      margin-bottom: 16px;
    }
    .wk-pack-title {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 22px;
      font-weight: 600;
      letter-spacing: 0.14em;
      color: #f1e9d6;
      margin: 0;
    }
    .wk-pack-sub {
      font-size: 11px;
      letter-spacing: 0.14em;
      color: rgba(217, 182, 100, 0.68);
      text-transform: uppercase;
    }

    .wk-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      grid-template-rows: repeat(3, minmax(0, 1fr));
      gap: 14px;
      flex: 1;
      min-height: 0;
      padding: 4px 2px;
    }

    .wk-slot {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 12px 10px;
      background:
        radial-gradient(circle at 50% 40%, rgba(217, 182, 100, 0.05), rgba(10, 9, 8, 0.84) 76%);
      border: 1px solid rgba(217, 182, 100, 0.22);
      cursor: pointer;
      transition: border-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
      text-align: center;
      color: #f1e9d6;
    }
    .wk-slot:hover:not(.empty) {
      border-color: rgba(217, 182, 100, 0.56);
      transform: translateY(-2px);
      background:
        radial-gradient(circle at 50% 40%, rgba(255, 157, 59, 0.09), rgba(16, 13, 10, 0.9) 78%);
    }
    .wk-slot.selected {
      border-color: #d9b664;
      box-shadow: 0 0 0 1px rgba(217, 182, 100, 0.35), inset 0 0 24px rgba(255, 157, 59, 0.14);
    }
    .wk-slot.empty {
      cursor: default;
      opacity: 0.42;
      border-style: dashed;
      border-color: rgba(217, 182, 100, 0.18);
    }
    .wk-slot-icon {
      margin-bottom: 10px;
      transition: transform 0.2s ease;
    }
    .wk-slot:hover:not(.empty) .wk-slot-icon {
      transform: scale(1.06);
    }
    .wk-slot-name {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 14px;
      font-weight: 600;
      letter-spacing: 0.03em;
      color: #f1e9d6;
      line-height: 1.15;
    }
    .wk-slot-cat {
      font-size: 9px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: rgba(241, 233, 214, 0.46);
      margin-top: 3px;
    }
    .wk-slot-rarity-line {
      position: absolute;
      left: 16%;
      right: 16%;
      bottom: 0;
      height: 2px;
      opacity: 0.72;
    }
    .wk-slot-equipped {
      position: absolute;
      top: 8px;
      right: 8px;
      width: 9px;
      height: 9px;
      transform: rotate(45deg);
      background: #ff9d3b;
      box-shadow: 0 0 8px rgba(255, 157, 59, 0.85);
    }
    .wk-slot-qty {
      position: absolute;
      top: 7px;
      left: 9px;
      font-size: 10px;
      font-weight: 600;
      letter-spacing: 0.06em;
      color: rgba(241, 233, 214, 0.78);
    }

    /* ==================== ARSENAL CARDS ==================== */
    .wk-arsenal-wrap {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      padding: 24px 30px 22px;
      min-height: 0;
    }
    .wk-arsenal-top {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      margin-bottom: 18px;
    }
    .wk-arsenal-title {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 24px;
      font-weight: 600;
      letter-spacing: 0.16em;
      margin: 0;
    }
    .wk-arsenal-sub {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-style: italic;
      font-size: 14px;
      color: rgba(217, 182, 100, 0.75);
    }

    .wk-arsenal-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 20px;
      flex: 1;
      min-height: 0;
    }

    .wk-weapon-card {
      position: relative;
      display: flex;
      flex-direction: column;
      padding: 24px 22px 20px;
      background:
        radial-gradient(ellipse 80% 45% at 50% 16%, rgba(217, 182, 100, 0.08), transparent 70%),
        linear-gradient(180deg, rgba(20, 17, 14, 0.88) 0%, rgba(11, 10, 9, 0.94) 100%);
      border: 1px solid rgba(217, 182, 100, 0.24);
      transition: all 0.24s ease;
    }
    .wk-weapon-card:hover {
      border-color: rgba(217, 182, 100, 0.56);
      transform: translateY(-2px);
    }
    .wk-weapon-card.equipped {
      border-color: #d9b664;
      background:
        radial-gradient(ellipse 85% 48% at 50% 14%, rgba(255, 157, 59, 0.16), transparent 72%),
        linear-gradient(180deg, rgba(28, 21, 14, 0.92) 0%, rgba(12, 10, 8, 0.96) 100%);
      box-shadow: 0 0 36px rgba(255, 157, 59, 0.12), inset 0 0 32px rgba(255, 157, 59, 0.07);
    }
    .wk-weapon-num {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 13px;
      letter-spacing: 0.2em;
      color: rgba(217, 182, 100, 0.72);
    }
    .wk-weapon-active-tag {
      font-family: 'Inter', sans-serif;
      font-size: 9px;
      letter-spacing: 0.2em;
      padding: 2px 7px;
      border: 1px solid rgba(255, 157, 59, 0.65);
      color: #ffbe70;
      background: rgba(255, 157, 59, 0.12);
    }

    .wk-weapon-art {
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 14px 0 10px;
      color: #d9b664;
      transition: color 0.24s ease, filter 0.24s ease;
    }
    .wk-weapon-card.equipped .wk-weapon-art {
      color: #ffd38c;
      filter: drop-shadow(0 0 14px rgba(255, 157, 59, 0.32));
    }

    .wk-weapon-name {
      text-align: center;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 27px;
      font-weight: 600;
      letter-spacing: 0.06em;
      margin: 0;
      color: #f1e9d6;
    }
    .wk-weapon-sanskrit {
      text-align: center;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-style: italic;
      font-size: 14px;
      color: rgba(217, 182, 100, 0.78);
      margin: 2px 0 6px;
    }
    .wk-weapon-role {
      text-align: center;
      font-size: 9.5px;
      letter-spacing: 0.2em;
      color: rgba(241, 233, 214, 0.5);
      margin-bottom: 12px;
    }
    .wk-weapon-desc {
      text-align: center;
      font-size: 12px;
      line-height: 1.58;
      color: rgba(241, 233, 214, 0.7);
      margin: 0 0 16px;
    }

    .wk-bars {
      display: flex;
      flex-direction: column;
      gap: 7px;
      margin-bottom: 16px;
    }
    .wk-bar-row {
      display: grid;
      grid-template-columns: 58px 1fr;
      align-items: center;
      gap: 10px;
      font-size: 10px;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: rgba(241, 233, 214, 0.6);
    }
    .wk-bar-track {
      height: 3px;
      background: rgba(241, 233, 214, 0.1);
      position: relative;
      overflow: hidden;
    }
    .wk-bar-fill {
      position: absolute;
      inset: 0 auto 0 0;
      background: linear-gradient(90deg, #b88b3a, #ff9d3b);
    }
    .wk-weapon-card .wk-action-btn {
      margin-top: auto;
    }

    .wk-weapon-synergy {
      text-align: center;
      font-size: 10px;
      letter-spacing: 0.12em;
      color: rgba(217, 182, 100, 0.68);
      margin-top: 9px;
    }

    @media (max-width: 960px) {
      .wk-split {
        grid-template-columns: 1fr;
        grid-template-rows: minmax(0, 1fr) auto;
      }
      .wk-stage {
        border-right: none;
        border-bottom: 1px solid rgba(217, 182, 100, 0.16);
      }
      .wk-arsenal-grid {
        grid-template-columns: 1fr;
        overflow-y: auto;
      }
    }
  `;
  document.head.appendChild(style);
}

/* ------------------------------------------------------------------ */
/*  Factory                                                           */
/* ------------------------------------------------------------------ */

export function createWukongMenu({ onToggle = null, onEquipWeapon = null } = {}) {
  injectStyles();

  // State
  const initialSparks = 6;
  let openState = false;
  let activeTab = 'skills'; // 'skills' | 'backpack' | 'arsenal'
  let sparks = initialSparks;
  const unlockedSkills = new Set();
  let selectedSkillId = SKILLS[0].id;
  let justUnlockedId = null;
  let equippedWeapon = 0;

  const equippedItems = new Set(
    BACKPACK_ITEMS.filter((it) => it.defaultEquipped).map((it) => it.id)
  );
  const itemQuantities = {};
  for (const it of BACKPACK_ITEMS) {
    if (it.kind === 'use') itemQuantities[it.id] = it.qty ?? 1;
  }
  let selectedItemId = BACKPACK_ITEMS[0].id;
  let feedbackMsg = '';
  let feedbackTimer = null;

  // Root DOM
  const overlay = document.createElement('div');
  overlay.className = 'wk-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Kailasa Chronicle Menu');

  overlay.innerHTML = `
    <div class="wk-shell">
      <div class="wk-corner tl"></div>
      <div class="wk-corner tr"></div>
      <div class="wk-corner bl"></div>
      <div class="wk-corner br"></div>

      <header class="wk-header">
        <div class="wk-brand">
          <div class="wk-brand-mark"><span></span></div>
          <div class="wk-brand-text">
            <div class="wk-brand-title">KAILASA</div>
            <div class="wk-brand-sub">Chronicle · कैलास</div>
          </div>
        </div>

        <nav class="wk-tabs" aria-label="Menu sections">
          <button type="button" class="wk-tab active" data-tab="skills">SKILLS</button>
          <button type="button" class="wk-tab" data-tab="backpack">BACKPACK</button>
          <button type="button" class="wk-tab" data-tab="arsenal">ARSENAL</button>
        </nav>

        <div class="wk-header-right">
          <div class="wk-spark-pill" title="Available Skill Sparks">
            <span class="wk-spark-dot"></span>
            <span data-el="spark-count">${sparks} SPARKS</span>
          </div>
          <span class="wk-close-hint"><kbd>ESC</kbd> / <kbd>V</kbd></span>
          <button type="button" class="wk-close-btn" data-el="close" aria-label="Close menu">&times;</button>
        </div>
      </header>

      <div class="wk-body">
        <!-- SKILLS TAB -->
        <section class="wk-pane active" data-pane="skills">
          <div class="wk-split">
            <div class="wk-stage">
              <div class="wk-tree-wrap" data-el="tree-wrap"></div>
              <div class="wk-tree-footer">
                <div class="wk-attr-strip" data-el="attr-strip"></div>
                <button type="button" class="wk-reset-btn" data-el="reset-sparks">Reset Sparks</button>
              </div>
            </div>
            <aside class="wk-inspector" data-el="skill-inspector"></aside>
          </div>
        </section>

        <!-- BACKPACK TAB -->
        <section class="wk-pane" data-pane="backpack">
          <div class="wk-split">
            <div class="wk-stage">
              <div class="wk-pack-header">
                <h2 class="wk-pack-title">SATCHEL &amp; RELICS</h2>
                <div class="wk-pack-sub" data-el="pack-count">10 / 12 VESSELS</div>
              </div>
              <div class="wk-grid" data-el="pack-grid"></div>
            </div>
            <aside class="wk-inspector" data-el="item-inspector"></aside>
          </div>
        </section>

        <!-- ARSENAL TAB -->
        <section class="wk-pane" data-pane="arsenal">
          <div class="wk-arsenal-wrap">
            <div class="wk-arsenal-top">
              <h2 class="wk-arsenal-title">ARSENAL LOADOUT</h2>
              <span class="wk-arsenal-sub">Select a weapon to switch her live combat stance</span>
            </div>
            <div class="wk-arsenal-grid" data-el="arsenal-grid"></div>
          </div>
        </section>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const elSparkCount = overlay.querySelector('[data-el="spark-count"]');
  const elTreeWrap = overlay.querySelector('[data-el="tree-wrap"]');
  const elAttrStrip = overlay.querySelector('[data-el="attr-strip"]');
  const elSkillInspector = overlay.querySelector('[data-el="skill-inspector"]');
  const elPackGrid = overlay.querySelector('[data-el="pack-grid"]');
  const elPackCount = overlay.querySelector('[data-el="pack-count"]');
  const elItemInspector = overlay.querySelector('[data-el="item-inspector"]');
  const elArsenalGrid = overlay.querySelector('[data-el="arsenal-grid"]');
  const tabBtns = Array.from(overlay.querySelectorAll('.wk-tab'));
  const panes = Array.from(overlay.querySelectorAll('.wk-pane'));

  /* Helpers */
  const skillById = (id) => SKILLS.find((s) => s.id === id);
  const itemById = (id) => BACKPACK_ITEMS.find((i) => i.id === id);

  function isSkillAvailable(skill) {
    if (unlockedSkills.has(skill.id)) return false;
    return skill.requires.every((reqId) => unlockedSkills.has(reqId));
  }

  function computeStats() {
    const totals = {
      bionicPower: 0,
      bladeCrit: 0,
      flightSpeed: 0,
      focusMax: 0,
      defense: 0,
      firepower: 0,
    };
    for (const id of unlockedSkills) {
      const sk = skillById(id);
      if (sk?.bonuses) {
        for (const [k, v] of Object.entries(sk.bonuses)) totals[k] = (totals[k] || 0) + v;
      }
    }
    for (const id of equippedItems) {
      const it = itemById(id);
      if (it?.bonuses) {
        for (const [k, v] of Object.entries(it.bonuses)) totals[k] = (totals[k] || 0) + v;
      }
    }
    return totals;
  }

  function showFeedback(msg) {
    feedbackMsg = msg;
    const fb = overlay.querySelector('.wk-feedback');
    if (fb) {
      fb.textContent = msg;
      fb.classList.add('show');
    }
    if (feedbackTimer) clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => {
      feedbackMsg = '';
      const currentFb = overlay.querySelector('.wk-feedback');
      if (currentFb) currentFb.classList.remove('show');
    }, 1800);
  }

  function unlockSkill(id) {
    const sk = skillById(id);
    if (!sk) return false;
    selectedSkillId = id;
    if (unlockedSkills.has(id)) {
      renderSkills();
      return false;
    }
    if (!isSkillAvailable(sk)) {
      renderSkills();
      return false;
    }
    if (sparks < sk.cost) {
      renderSkills();
      showFeedback('Not enough Skill Sparks');
      return false;
    }
    sparks -= sk.cost;
    unlockedSkills.add(id);
    justUnlockedId = id;
    renderHeader();
    renderSkills();
    renderArsenal();
    setTimeout(() => {
      if (justUnlockedId === id) justUnlockedId = null;
    }, 900);
    return true;
  }

  /* Rendering */
  function renderHeader() {
    elSparkCount.textContent = `${sparks} ${sparks === 1 ? 'SPARK' : 'SPARKS'}`;
    for (const btn of tabBtns) {
      btn.classList.toggle('active', btn.dataset.tab === activeTab);
    }
    for (const pane of panes) {
      pane.classList.toggle('active', pane.dataset.pane === activeTab);
    }
  }

  function renderSkills() {
    // Build SVG Skill Tree
    const crossPaths = CROSS_LINKS.map(([aId, bId]) => {
      const a = skillById(aId);
      const b = skillById(bId);
      const bothLit = unlockedSkills.has(aId) && unlockedSkills.has(bId);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 - 14;
      return `<path class="wk-edge-cross ${bothLit ? 'active' : ''}" d="M${a.x} ${a.y} Q${mx} ${my} ${b.x} ${b.y}"/>`;
    }).join('');

    const branchPaths = SKILLS.flatMap((sk) =>
      sk.requires.map((reqId) => {
        const from = skillById(reqId);
        const lit = unlockedSkills.has(reqId) && unlockedSkills.has(sk.id);
        const ready = unlockedSkills.has(reqId) && !unlockedSkills.has(sk.id);
        const d = `M${from.x} ${from.y + 26} L${sk.x} ${sk.y - 26}`;
        return `
          <path class="wk-edge-base" d="${d}"/>
          <path class="wk-edge-glow ${lit ? 'lit' : ready ? 'ready' : ''}" d="${d}"/>
        `;
      })
    ).join('');

    const branchHeaders = BRANCHES.map(
      (b) => `
      <g transform="translate(${b.x}, 28)">
        <text class="wk-branch-title" text-anchor="middle">${b.title}</text>
        <text class="wk-branch-sub" y="17" text-anchor="middle">${b.sanskrit}</text>
        <line x1="-68" y1="28" x2="68" y2="28" stroke="rgba(217,182,100,0.28)" stroke-width="1"/>
        <polygon points="0,24 4,28 0,32 -4,28" fill="#d9b664" opacity="0.75"/>
      </g>
    `
    ).join('');

    const nodesMarkup = SKILLS.map((sk) => {
      const unlocked = unlockedSkills.has(sk.id);
      const available = isSkillAvailable(sk);
      const selected = sk.id === selectedSkillId;
      const just = sk.id === justUnlockedId;
      const cls = [
        'wk-node',
        unlocked ? 'unlocked' : available ? 'available' : 'locked',
        selected ? 'selected' : '',
        just ? 'just-unlocked' : '',
      ]
        .filter(Boolean)
        .join(' ');

      const costText = unlocked ? 'MASTERED' : `${sk.cost} SPARK${sk.cost > 1 ? 'S' : ''}`;
      return `
        <g class="${cls}" data-skill="${sk.id}" transform="translate(${sk.x}, ${sk.y})">
          <circle class="wk-node-pulse" r="26"/>
          <polygon class="wk-node-select-ring" points="0,-36 36,0 0,36 -36,0"/>
          <circle class="wk-node-outer" r="26"/>
          <circle class="wk-node-inner" r="21"/>
          <g class="wk-node-icon" transform="translate(-14, -14)">
            ${getIconSvg(sk.icon, 28)}
          </g>
          <text class="wk-node-label" x="38" y="-3">${sk.name}</text>
          <text class="wk-node-cost" x="38" y="13">${costText}</text>
        </g>
      `;
    }).join('');

    elTreeWrap.innerHTML = `
      <svg class="wk-tree-svg" viewBox="0 0 840 555" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="wkLineGlow" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#f0cf78"/>
            <stop offset="50%" stop-color="#ff9d3b"/>
            <stop offset="100%" stop-color="#ffd280"/>
          </linearGradient>
        </defs>
        ${branchHeaders}
        <g>${crossPaths}</g>
        <g>${branchPaths}</g>
        <g>${nodesMarkup}</g>
      </svg>
    `;

    elTreeWrap.querySelectorAll('[data-skill]').forEach((nodeEl) => {
      nodeEl.addEventListener('click', () => {
        const id = nodeEl.getAttribute('data-skill');
        const sk = skillById(id);
        if (!sk) return;
        if (isSkillAvailable(sk) && sparks >= sk.cost) {
          unlockSkill(id);
        } else {
          selectedSkillId = id;
          renderSkills();
        }
      });
    });

    // Bottom attribute totals strip
    const totals = computeStats();
    elAttrStrip.innerHTML = `
      <span class="wk-attr-item">UNLOCKED <strong>${unlockedSkills.size} / ${SKILLS.length}</strong></span>
      <span class="wk-attr-item">BIONIC <strong>+${totals.bionicPower}%</strong></span>
      <span class="wk-attr-item">CRIT <strong>+${totals.bladeCrit}%</strong></span>
      <span class="wk-attr-item">FLIGHT <strong>+${totals.flightSpeed}%</strong></span>
      <span class="wk-attr-item">FOCUS <strong>+${totals.focusMax}</strong></span>
    `;

    // Right-hand Skill Inspection Panel
    const sel = skillById(selectedSkillId) || SKILLS[0];
    const unlocked = unlockedSkills.has(sel.id);
    const available = isSkillAvailable(sel);
    const branchObj = BRANCHES.find((b) => b.id === sel.branch);
    const canAfford = sparks >= sel.cost;

    let btnHtml = '';
    if (unlocked) {
      btnHtml = `<button type="button" class="wk-action-btn wk-btn-unlocked" disabled>UNLOCKED · MASTERED</button>`;
    } else if (!available) {
      btnHtml = `<button type="button" class="wk-action-btn" disabled>REQUIRES PRIOR NODE</button>`;
    } else if (!canAfford) {
      btnHtml = `<button type="button" class="wk-action-btn" disabled>INSUFFICIENT SPARKS</button>`;
    } else {
      btnHtml = `<button type="button" class="wk-action-btn" data-el="unlock-btn">UNLOCK · ${sel.cost} ${sel.cost === 1 ? 'SPARK' : 'SPARKS'}</button>`;
    }

    elSkillInspector.innerHTML = `
      <div class="wk-inspect-crest ${unlocked ? 'unlocked' : ''}">
        ${getIconSvg(sel.icon, 36)}
      </div>
      <div class="wk-inspect-kicker">${branchObj ? branchObj.title : ''} · TIER ${sel.tier + 1}</div>
      <h3 class="wk-inspect-title">${sel.name}</h3>
      <div class="wk-inspect-sanskrit">${sel.sanskrit}</div>
      <div class="wk-divider"></div>
      <p class="wk-inspect-desc">${sel.desc}</p>
      <div class="wk-stat-pills">
        ${sel.stats
          .map(
            (st) => `
          <div class="wk-stat-pill">
            <span>${st.label}</span>
            <span>${st.value}</span>
          </div>`
          )
          .join('')}
      </div>
      <div class="wk-cost-row">
        <span>Spark Cost</span>
        <span class="wk-cost-val">
          <span class="wk-spark-dot"></span>
          ${unlocked ? 'SPENT' : `${sel.cost} SPARK${sel.cost > 1 ? 'S' : ''}`}
        </span>
      </div>
      ${btnHtml}
      <div class="wk-feedback ${feedbackMsg ? 'show' : ''}">${feedbackMsg}</div>
    `;

    const unlockBtn = elSkillInspector.querySelector('[data-el="unlock-btn"]');
    if (unlockBtn) {
      unlockBtn.addEventListener('click', () => unlockSkill(sel.id));
    }
  }

  function renderBackpack() {
    const slots = [];
    for (let i = 0; i < 12; i++) {
      const it = BACKPACK_ITEMS[i];
      if (!it) {
        slots.push(`
          <div class="wk-slot empty">
            <div class="wk-slot-icon" style="color:rgba(217,182,100,0.32)">${getIconSvg('lotus', 24)}</div>
            <div class="wk-slot-name" style="color:rgba(241,233,214,0.35)">Empty Slot</div>
          </div>
        `);
        continue;
      }
      const rMeta = RARITY_META[it.rarity] || RARITY_META.common;
      const isSelected = it.id === selectedItemId;
      const isEquipped = equippedItems.has(it.id);
      const qty = it.kind === 'use' ? itemQuantities[it.id] : null;
      slots.push(`
        <button type="button" class="wk-slot ${isSelected ? 'selected' : ''}" data-item="${it.id}">
          ${isEquipped ? `<span class="wk-slot-equipped" title="Equipped"></span>` : ''}
          ${qty !== null ? `<span class="wk-slot-qty">&times;${qty}</span>` : ''}
          <div class="wk-slot-icon" style="color:${rMeta.color}">${getIconSvg(it.icon, 32)}</div>
          <div class="wk-slot-name">${it.name}</div>
          <div class="wk-slot-cat">${it.category}</div>
          <span class="wk-slot-rarity-line" style="background:${rMeta.color}"></span>
        </button>
      `);
    }
    elPackGrid.innerHTML = slots.join('');
    elPackCount.textContent = `${BACKPACK_ITEMS.length} / 12 VESSELS · ${equippedItems.size} EQUIPPED`;

    elPackGrid.querySelectorAll('[data-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedItemId = btn.getAttribute('data-item');
        renderBackpack();
      });
    });

    // Item Inspection Panel
    const sel = itemById(selectedItemId) || BACKPACK_ITEMS[0];
    const rMeta = RARITY_META[sel.rarity] || RARITY_META.common;
    const isEquipped = equippedItems.has(sel.id);
    const qty = sel.kind === 'use' ? itemQuantities[sel.id] : null;

    let actionBtn = '';
    if (sel.kind === 'equip') {
      actionBtn = `
        <button type="button" class="wk-action-btn ${isEquipped ? 'wk-btn-equipped' : ''}" data-el="item-action">
          ${isEquipped ? 'EQUIPPED · REMOVE' : 'EQUIP'}
        </button>
      `;
    } else {
      actionBtn = `
        <button type="button" class="wk-action-btn" data-el="item-action" ${qty <= 0 ? 'disabled' : ''}>
          ${qty > 0 ? `USE (${qty} LEFT)` : 'DEPLETED'}
        </button>
      `;
    }

    elItemInspector.innerHTML = `
      <div class="wk-inspect-crest ${isEquipped ? 'unlocked' : ''}" style="border-color:${rMeta.border}; color:${rMeta.color}; box-shadow: 0 0 28px ${rMeta.glow}">
        ${getIconSvg(sel.icon, 36)}
      </div>
      <div class="wk-rarity-badge" style="color:${rMeta.color}; border-color:${rMeta.border}">${rMeta.label}</div>
      <h3 class="wk-inspect-title">${sel.name}</h3>
      <div class="wk-inspect-kicker" style="margin-top:6px">${sel.category}${isEquipped ? ' · ACTIVE' : ''}</div>
      <div class="wk-divider"></div>
      <div class="wk-stat-pills">
        ${sel.stats
          .map(
            (st) => `
          <div class="wk-stat-pill">
            <span>${st.label}</span>
            <span>${st.value}</span>
          </div>`
          )
          .join('')}
      </div>
      <p class="wk-inspect-lore">“${sel.lore}”</p>
      <div style="margin-top:auto">
        ${actionBtn}
        <div class="wk-feedback ${feedbackMsg ? 'show' : ''}">${feedbackMsg}</div>
      </div>
    `;

    const actionEl = elItemInspector.querySelector('[data-el="item-action"]');
    if (actionEl) {
      actionEl.addEventListener('click', () => {
        if (sel.kind === 'equip') {
          if (equippedItems.has(sel.id)) {
            equippedItems.delete(sel.id);
            renderBackpack();
            renderSkills();
            showFeedback(`${sel.name} unequipped`);
          } else {
            equippedItems.add(sel.id);
            renderBackpack();
            renderSkills();
            showFeedback(`${sel.name} equipped`);
          }
        } else if (itemQuantities[sel.id] > 0) {
          itemQuantities[sel.id] -= 1;
          renderBackpack();
          showFeedback(`Used ${sel.name}`);
        }
      });
    }
  }

  function renderArsenal() {
    elArsenalGrid.innerHTML = ARSENAL_WEAPONS.map((w) => {
      const isEq = equippedWeapon === w.index;
      const branchUnlockedCount = SKILLS.filter(
        (sk) => sk.branch === w.branchId && unlockedSkills.has(sk.id)
      ).length;
      return `
        <article class="wk-weapon-card ${isEq ? 'equipped' : ''}">
          <div class="wk-weapon-num">
            <span>STANCE ${w.numeral}</span>
            ${isEq ? '<span class="wk-weapon-active-tag">ACTIVE</span>' : ''}
          </div>
          <div class="wk-weapon-art">${getIconSvg(w.icon, 96)}</div>
          <h3 class="wk-weapon-name">${w.name}</h3>
          <div class="wk-weapon-sanskrit">${w.sanskrit}</div>
          <div class="wk-weapon-role">${w.role}</div>
          <p class="wk-weapon-desc">${w.desc}</p>
          <div class="wk-bars">
            ${w.bars
              .map(
                (b) => `
              <div class="wk-bar-row">
                <span>${b.label}</span>
                <div class="wk-bar-track"><div class="wk-bar-fill" style="width:${b.value}%"></div></div>
              </div>`
              )
              .join('')}
          </div>
          <button type="button" class="wk-action-btn ${isEq ? 'wk-btn-equipped' : ''}" data-weapon="${w.index}">
            ${isEq ? 'EQUIPPED' : 'EQUIP'}
          </button>
          <div class="wk-weapon-synergy">${branchUnlockedCount} / 4 Branch Skills Mastered</div>
        </article>
      `;
    }).join('');

    elArsenalGrid.querySelectorAll('[data-weapon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-weapon'));
        equippedWeapon = idx;
        renderArsenal();
        if (typeof onEquipWeapon === 'function') {
          onEquipWeapon(idx);
        }
      });
    });
  }

  function renderAll() {
    renderHeader();
    renderSkills();
    renderBackpack();
    renderArsenal();
  }

  /* Events */
  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      renderHeader();
    });
  });

  overlay.querySelector('[data-el="close"]').addEventListener('click', () => close());

  overlay.querySelector('[data-el="reset-sparks"]').addEventListener('click', () => {
    unlockedSkills.clear();
    sparks = initialSparks;
    justUnlockedId = null;
    renderHeader();
    renderSkills();
    renderArsenal();
    showFeedback('Sparks restored');
  });

  // Clicking outside the shell closes cleanly
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  // Escape closes cleanly without leaking to game pause menu
  const handleKeyDown = (e) => {
    if (!openState) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  window.addEventListener('keydown', handleKeyDown, true);

  /* Public API */
  function open() {
    if (openState) return;
    openState = true;
    renderAll();
    overlay.classList.add('wk-open');
    if (typeof onToggle === 'function') onToggle(true);
  }

  function close() {
    if (!openState) return;
    openState = false;
    overlay.classList.remove('wk-open');
    if (typeof onToggle === 'function') onToggle(false);
  }

  function toggle() {
    if (openState) close();
    else open();
  }

  function isOpen() {
    return openState;
  }

  function getStats() {
    const w = ARSENAL_WEAPONS.find((item) => item.index === equippedWeapon);
    return {
      sparks,
      spentSparks: initialSparks - sparks,
      unlockedSkills: Array.from(unlockedSkills),
      totalSkills: SKILLS.length,
      equippedWeapon,
      equippedWeaponName: w ? w.name : 'Bionic Hand',
      equippedItems: Array.from(equippedItems),
      stats: computeStats(),
      activeTab,
    };
  }

  // Initial render so DOM is hydrated even before first open
  renderAll();

  return { open, close, toggle, isOpen, getStats };
}

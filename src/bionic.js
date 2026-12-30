// Six beats per direction. A change of direction keeps the current beat.
// The wrist chambers outside the torso, strikes through the guard and exits
// on a different path. Sweep and lift are signed offsets in character space.
function strike(name,cut,side,contact,recovery,sweep,lift,shape={}) {
  return {name,cut,side,contact,recovery,sweep,lift,...shape};
}
export const armRoutes={
  neutral:[
    strike('Piston jab','Iai draw cut',1,.17,.24,.96,.08,{push:.26}),
    strike('Anvil hook','Stone reverse',-1,.21,.27,-1.12,-.24,{twist:1.03}),
    strike('Vice crush','Twin cross cleave',1,.29,.34,1.05,.34,{lean:.32}),
    strike('Gyro backfist','Backhand flash',-1,.20,.26,-1.04,.26,{spin:1,twist:.92}),
    strike('Hydraulic upper','Rising swallow',1,.26,.30,.56,1.08,{hop:.28,lean:-.24,boost:true}),
    strike('Titan breaker','Heavenly strike',1,.38,.38,.48,-1.12,{hop:.52,lean:.42,slam:true,boost:true})
  ],
  forward:[
    strike('Booster straight','Water thrust',-1,.19,.25,.34,.06,{boost:true,push:.39}),
    strike('Jet uppercut','Tide riser',1,.25,.29,.64,1.04,{lean:-.23,hop:.22,boost:true}),
    strike('Meteor press','Waterfall cleave',-1,.40,.37,.32,-1.16,{hop:.62,lean:.42,slam:true,boost:true}),
    strike('Lance drill','Flowing spiral',1,.22,.27,-.78,.18,{spin:-1,boost:true,push:.48}),
    strike('Vault cross','Riptide arc',-1,.27,.31,1.12,.48,{roll:1,hop:.34}),
    strike('Comet smash','Tsunami divide',1,.40,.39,.62,-1.18,{hop:.68,lean:.46,slam:true,boost:true})
  ],
  left:[
    strike('Orbit hook','Gale sweep',1,.24,.28,1.24,.10,{orbit:.72,twist:1.11}),
    strike('Banking cross','Falling breeze',-1,.25,.29,.88,-.86,{bank:.51,hop:.19}),
    strike('Rotor crush','Cyclone twin',1,.38,.34,1.18,.12,{spin:-1,hop:.36,bank:.4}),
    strike('Pendulum sweep','Low scythe',-1,.23,.28,-1.16,-.62,{orbit:.62,lean:.28}),
    strike('Sidewinder upper','Tempest rise',1,.26,.30,.98,1.02,{hop:.32,bank:.45,boost:true}),
    strike('Vortex twin','Typhoon rend',-1,.39,.38,1.22,.28,{spin:-1,hop:.54,slam:true})
  ],
  right:[
    strike('Rising shovel','Sunlit diagonal',-1,.22,.28,.92,.78,{orbit:.57,lean:-.07}),
    strike('Whip backfist','Crescent return',1,.28,.27,-.94,.44,{spin:1,hop:.17}),
    strike('Vault hammer','Splitting moon',-1,.40,.37,.68,-1.06,{roll:-1,hop:.56,slam:true}),
    strike('Iron clothesline','Horizon sever',1,.24,.28,1.22,.14,{orbit:.65,twist:1.08}),
    strike('Flare elbow','Dawn fang',-1,.21,.27,-.82,.72,{hop:.24,boost:true}),
    strike('Nova crash','Blood moon drop',1,.40,.38,.74,-1.14,{spin:1,hop:.58,slam:true,boost:true})
  ],
  back:[
    strike('Slip counter','Draw counter',1,.26,.26,.94,-.22,{retreat:.42,hop:.09}),
    strike('Overhead smash','Crane descent',-1,.29,.31,.26,-1.18,{lean:.39,slam:true}),
    strike('Rebound upper','Soaring crane',1,.34,.35,.54,1.12,{retreat:.51,hop:.38,lean:-.29,boost:true,launch:true}),
    strike('Fadeaway hook','Ghost arc',-1,.23,.27,-1.14,.26,{retreat:.46,spin:-1}),
    strike('Anchor kick','Autumn step',1,.26,.29,.86,.74,{retreat:.52,hop:.44,roll:-1}),
    strike('Backstep nova','Eclipse iai',-1,.39,.38,.84,-1.10,{retreat:.38,hop:.56,slam:true,boost:true})
  ]
};

// Share the same takeoff, rotating pelvis and landing solver as the unarmed
// moves. Ground strikes keep a planted stance and pivot about the rear toe.
export function armFlight(arm) {
  if(!arm.hop)return null;
  return {...arm,limb:'robot',at:arm.contact/(arm.contact+arm.recovery)};
}

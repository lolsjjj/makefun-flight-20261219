// ASHLINE hangar book: 24 refits that change real flight-model numbers
// (thrust, drag, stall speed, fuel, hull, gust resistance, turn authority,
// water handling, ash tolerance) and 24 feats earned by flying, not clicking.
// Every refit is bought once with credits earned on sorties and stays fitted.

export const REFIT_CATEGORIES = ['Engine', 'Wing', 'Floats', 'Fuel', 'Instruments', 'Airframe'];

// refit(id, category, name, cost, blurb, mods) — mods multiply the base aeroplane.
function refit(id, category, name, cost, blurb, mods) {
  return { id, category, name, cost, blurb, mods };
}

export const REFITS = [
  refit('eng-1', 'Engine', 'Rebuilt radial, honed cylinders', 500, '+8% thrust, crisper throttle', { thrust: 1.08 }),
  refit('eng-2', 'Engine', 'Ash-screen intake filters', 700, 'Ash chokes the engine half as fast', { ashResist: 0.5 }),
  refit('eng-3', 'Engine', 'Three-blade constant-speed prop', 1100, '+10% thrust, -6% drag', { thrust: 1.10, drag: 0.94 }),
  refit('eng-4', 'Engine', 'Turbo-normaliser kit', 1800, '+16% thrust at altitude', { thrust: 1.16, climb: 1.12 }),
  refit('wing-1', 'Wing', 'Vortex generators', 450, 'Stall speed -6%', { stall: 0.94 }),
  refit('wing-2', 'Wing', 'Long-span wingtips', 900, 'Stall -5%, turn authority +10%', { stall: 0.95, turn: 1.10 }),
  refit('wing-3', 'Wing', 'Double-slotted flaps', 1300, 'Flaps bite harder: stall -12% flapped', { flapStall: 0.88 }),
  refit('wing-4', 'Wing', 'De-ice boots and heated pitot', 1000, 'Gust buffet halved in cloud', { gustResist: 0.5 }),
  refit('flt-1', 'Floats', 'Step-polished float bottoms', 400, 'Water drag -25%, quicker lift-off', { waterDrag: 0.75 }),
  refit('flt-2', 'Floats', 'Reinforced float struts', 650, 'Hard splashdowns hurt half as much', { hull: 1.25 }),
  refit('flt-3', 'Floats', 'Water rudders, big paddles', 550, 'Steer on the water, brake +40%', { brake: 1.4, waterTurn: 1.6 }),
  refit('flt-4', 'Floats', 'Amphibious gear conversion', 1600, 'Runway landings roll shorter, hull +20%', { brake: 1.3, hull: 1.2 }),
  refit('fuel-1', 'Fuel', 'Wing-tip ferry tanks', 800, 'Fuel capacity +35%', { fuelCap: 1.35 }),
  refit('fuel-2', 'Fuel', 'Lean-of-peak mixture rig', 750, 'Fuel burn -18%', { burn: 0.82 }),
  refit('fuel-3', 'Fuel', 'Belly cargo-pod tank', 1200, 'Fuel capacity +30%, drag +2%', { fuelCap: 1.30, drag: 1.02 }),
  refit('fuel-4', 'Fuel', 'Fuel totaliser and flow gauge', 600, 'Burn -8%, low-fuel warning earlier', { burn: 0.92 }),
  refit('ins-1', 'Instruments', 'Lit six-pack, amber backlight', 500, 'Instruments readable at night', { nightKit: 1 }),
  refit('ins-2', 'Instruments', 'Radio compass and ADF needle', 850, 'Lane bearing needle on the HUD', { adf: 1 }),
  refit('ins-3', 'Instruments', 'Radar altimeter', 1150, 'True height over waves on final', { radAlt: 1 }),
  refit('ins-4', 'Instruments', 'Stormscope lightning mapper', 1400, 'Gust cells marked on the chart', { stormscope: 1 }),
  refit('air-1', 'Airframe', 'Cargo nets and cabin rails', 450, 'Rough air shakes cargo less: score +5%', { score: 1.05 }),
  refit('air-2', 'Airframe', 'Spar reinforcement straps', 950, 'Hull +30%', { hull: 1.3 }),
  refit('air-3', 'Airframe', 'Streamlined cowl and fairings', 1250, 'Drag -8%', { drag: 0.92 }),
  refit('air-4', 'Airframe', 'Rescue hoist and dinghy pack', 1500, 'Crash landings still rescue: half credit', { rescue: 1 }),
];

export const BASE_MODS = {
  thrust: 1, drag: 1, stall: 1, flapStall: 1, turn: 1, climb: 1,
  fuelCap: 1, burn: 1, hull: 1, brake: 1, waterDrag: 1, waterTurn: 1,
  gustResist: 1, ashResist: 1, score: 1, nightKit: 0, adf: 0,
  radAlt: 0, stormscope: 0, rescue: 0,
};

export function aggregateMods(ownedIds) {
  const mods = { ...BASE_MODS };
  for (const id of ownedIds || []) {
    const item = REFITS.find((r) => r.id === id);
    if (!item) continue;
    for (const [key, value] of Object.entries(item.mods)) {
      if (key === 'nightKit' || key === 'adf' || key === 'radAlt' || key === 'stormscope' || key === 'rescue') {
        mods[key] = Math.max(mods[key], value);
      } else {
        mods[key] *= value;
      }
    }
  }
  return mods;
}

// Feats: check(stats, event) is evaluated by the mission logic on landing,
// ring passes and sortie completion. Names are written for the debrief board.
function feat(id, name, desc) {
  return { id, name, desc };
}

export const FEATS = [
  feat('first-flight', 'First Light', 'Complete your first leg'),
  feat('greased', 'Greased It', 'Land with an S grade'),
  feat('three-s', 'Hat-Trick of Silk', 'Three S-grade landings'),
  feat('ring-runner', 'Ring Runner', 'Thread 25 guide rings'),
  feat('ring-master', 'Ring Master', 'Thread 100 guide rings'),
  feat('clean-sheet', 'Clean Sheet', 'Finish a sortie with no hull damage'),
  feat('night-owl', 'Night Owl', 'Land after dark (dusk 90%+)'),
  feat('ash-dodger', 'Ash Dodger', 'Beat an ash storm front to the lane'),
  feat('fumes', 'On Fumes', 'Land with under 10% fuel'),
  feat('tailwind', 'Tailwind Trader', 'Finish a leg 60 s ahead of the clock'),
  feat('crosswind', 'Crab Artist', 'Land in a 20 kt+ crosswind'),
  feat('heavy', 'Heavy Hauler', 'Complete the Veniaminof Mail sortie'),
  feat('caldera', 'Caldera Skirt', 'Complete the Aniakchak Caldera sortie'),
  feat('lifeline', 'Lifeline', 'Complete the Atka Lifeline sortie'),
  feat('evac', 'Village Bell', 'Complete the Adak Evacuation sortie'),
  feat('last-out', 'Last Plane Out', 'Complete the final sortie'),
  feat('all-chain', 'Whole Chain', 'Complete all 12 sorties'),
  feat('star-collector', 'Star Collector', 'Earn 24 leg stars'),
  feat('full-hangar', 'Full Hangar', 'Own 12 refits'),
  feat('master-rigger', 'Master Rigger', 'Own all 24 refits'),
  feat('butter', 'Butter Churn', 'Touch down under 0.5 m/s sink'),
  feat('centreline', 'On the Buoys', 'Touch down within 3 m of centreline'),
  feat('no-flap', 'Clean Wing', 'Land an A grade or better without flaps'),
  feat('phoenix', 'Phoenix', 'Finish a leg with hull under 25%'),
];

export function getRefit(id) {
  return REFITS.find((r) => r.id === id) || null;
}

export function getFeat(id) {
  return FEATS.find((f) => f.id === id) || null;
}

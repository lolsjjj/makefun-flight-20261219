// ASHLINE sortie book: 12 rescue sorties down the Aleutian chain, each flown as
// two legs (24 stages in all), under 5 named weather fronts. Mount Cleveland
// is erupting and the ash deck is sliding west along the chain; every village
// below has people, medicine or mail that has to move before the sky closes.
// Leg fields drive the course builder and the flight model directly: ring
// count and spacing, cruise altitude band, course curvature, wind, gusts,
// ash density, lane type, light and the clock the ash gives you.

export const WEATHER_FRONTS = [
  { name: 'Clear northerly', sky: 'clear', gust: 0.10, rain: 0, ash: 0.00, visibility: 1.00 },
  { name: 'Sea-fog bank', sky: 'fog', gust: 0.22, rain: 0, ash: 0.05, visibility: 0.55 },
  { name: 'Squall line', sky: 'squall', gust: 0.55, rain: 0.7, ash: 0.10, visibility: 0.75 },
  { name: 'Ash drift', sky: 'ash', gust: 0.40, rain: 0, ash: 0.55, visibility: 0.62 },
  { name: 'Ash storm front', sky: 'storm', gust: 0.85, rain: 0.35, ash: 1.00, visibility: 0.42 },
];

// leg(name, rings, distance, baseAlt, altSwing, curve, windFrom, windKt, front, lane, minutes, dusk)
function leg(name, rings, distance, baseAlt, altSwing, curve, windFrom, windKt, front, lane, minutes, dusk) {
  return { name, rings, distance, baseAlt, altSwing, curve, windFrom, windKt, front, lane, minutes, dusk };
}

export const SORTIES = [
  {
    id: 1, name: 'First Light Ferry', from: 'Dutch Harbor', to: 'Akutan', pay: 420,
    cargo: 'Mail sacks and one very calm nurse',
    brief: 'Dawn over Unalaska. Cleveland is only smoking, so learn the aeroplane: throttle up, lift off the harbour, thread the guide rings and put her back on the buoy lane at Akutan.',
    legs: [
      leg('Harbour departure', 5, 5200, 150, 45, 0.35, 350, 8, 0, 'water', 6, 0.15),
      leg('Akutan roadstead', 6, 5800, 170, 55, 0.45, 20, 10, 0, 'water', 6, 0.05),
    ],
  },
  {
    id: 2, name: 'Insulin Run', from: 'Akutan', to: 'Nikolski', pay: 560,
    cargo: 'Insulin cooler, clinic generator parts',
    brief: 'The Nikolski clinic generator died in the night. Fog is pooling in the passes, so stay on the rings and mind your speed tape on the way down.',
    legs: [
      leg('Fog pass', 6, 6400, 190, 70, 0.55, 300, 12, 1, 'water', 6, 0.10),
      leg('Nikolski lagoon', 7, 6800, 160, 60, 0.60, 330, 14, 1, 'water', 6, 0.20),
    ],
  },
  {
    id: 3, name: 'Shishaldin Shadow', from: 'Nikolski', to: 'False Pass', pay: 640,
    cargo: 'Four schoolchildren and their teacher',
    brief: 'Shishaldin is venting steam over the strait. Crosswind off the cone will push you sideways on final — crab into it and straighten late.',
    legs: [
      leg('Strait crossing', 7, 7200, 220, 80, 0.50, 270, 18, 0, 'runway', 7, 0.00),
      leg('False Pass strip', 7, 7000, 200, 75, 0.65, 250, 20, 2, 'runway', 7, 0.25),
    ],
  },
  {
    id: 4, name: 'Squall Post', from: 'False Pass', to: 'King Cove', pay: 720,
    cargo: 'Weather-station crew, barograph charts',
    brief: 'A squall line is marching down the peninsula. Gusts will try to roll you on approach; keep a margin of speed and use the flaps late.',
    legs: [
      leg('Squall edge', 8, 7600, 210, 85, 0.70, 240, 22, 2, 'water', 7, 0.35),
      leg('King Cove harbour', 8, 7400, 180, 70, 0.75, 220, 24, 2, 'water', 7, 0.45),
    ],
  },
  {
    id: 5, name: 'Pavlof Ashfall', from: 'King Cove', to: 'Sand Point', pay: 840,
    cargo: 'Dialysis patient, oxygen bottles',
    brief: 'Pavlof is dusting the coast grey. Ash eats engines and lift alike — stay out of the darkest drift and watch the hull and fuel gauges.',
    legs: [
      leg('Ash drift coast', 8, 8000, 240, 90, 0.65, 200, 16, 3, 'runway', 8, 0.30),
      leg('Sand Point strip', 9, 8200, 220, 85, 0.80, 190, 18, 3, 'runway', 8, 0.50),
    ],
  },
  {
    id: 6, name: 'Night Nurse', from: 'Sand Point', to: 'Chignik', pay: 920,
    cargo: 'Night nurse, blood plasma, lanterns',
    brief: 'Dusk departure, full dark by the second leg. The lane lights and your lit instruments are all you get — fly the tapes, not the horizon.',
    legs: [
      leg('Dusk departure', 8, 7800, 230, 80, 0.70, 180, 14, 1, 'water', 8, 0.75),
      leg('Lantern lane', 9, 8400, 200, 75, 0.85, 170, 15, 0, 'water', 8, 1.00),
    ],
  },
  {
    id: 7, name: 'Cleveland Erupts', from: 'Chignik', to: 'Perryville', pay: 1080,
    cargo: 'Volcano observers, seismograph drums',
    brief: 'Cleveland has gone properly. The ash front is a wall now and it is moving; beat it to Perryville or land in the murk with the engine coughing.',
    legs: [
      leg('Front race', 9, 8800, 260, 100, 0.75, 160, 20, 4, 'runway', 8, 0.55),
      leg('Perryville strip', 9, 8600, 230, 90, 0.90, 150, 22, 3, 'runway', 8, 0.65),
    ],
  },
  {
    id: 8, name: 'Veniaminof Mail', from: 'Perryville', to: 'Port Moller', pay: 980,
    cargo: 'Christmas mail, 300 kg of it, in June',
    brief: 'Heavy with mail the aeroplane climbs like a tired gull. Trade altitude for speed before the rings, never the other way round near the stall.',
    legs: [
      leg('Heavy climb', 9, 9000, 280, 110, 0.70, 140, 16, 3, 'water', 9, 0.20),
      leg('Port Moller flats', 10, 9200, 240, 95, 0.95, 130, 18, 2, 'water', 9, 0.35),
    ],
  },
  {
    id: 9, name: 'Aniakchak Caldera', from: 'Port Moller', to: 'Chignik Lake', pay: 1150,
    cargo: 'Survey team, theodolite, dried salmon',
    brief: 'The route skirts Aniakchak caldera where the wind falls off the rim in rotors. Expect shear on the lee side and keep the wings level.',
    legs: [
      leg('Caldera rim', 10, 9400, 320, 130, 0.85, 120, 24, 2, 'runway', 9, 0.10),
      leg('Lake approach', 10, 9000, 260, 100, 1.00, 110, 22, 3, 'water', 9, 0.40),
    ],
  },
  {
    id: 10, name: 'Atka Lifeline', from: 'Chignik Lake', to: 'Atka', pay: 1280,
    cargo: 'Midwife, incubator, two fishermen',
    brief: 'The long hop west. Fuel is the mission: lean the throttle in cruise, ride the tailwind band high, and arrive with something in the tanks.',
    legs: [
      leg('Long water', 10, 10800, 340, 120, 0.80, 90, 20, 1, 'water', 10, 0.25),
      leg('Atka roadstead', 11, 10400, 280, 105, 1.05, 80, 21, 3, 'water', 10, 0.55),
    ],
  },
  {
    id: 11, name: 'Adak Evacuation', from: 'Atka', to: 'Adak', pay: 1450,
    cargo: 'Six evacuees, one dog, the village bell',
    brief: 'Adak is emptying ahead of the ash. Full cabin, gusting crosswind, a runway between hills. This is the landing the whole chain will talk about.',
    legs: [
      leg('Evacuation climb', 11, 10200, 300, 115, 0.95, 60, 26, 4, 'runway', 10, 0.60),
      leg('Adak between hills', 11, 9800, 250, 95, 1.10, 50, 28, 4, 'runway', 10, 0.75),
    ],
  },
  {
    id: 12, name: 'Last Plane Out', from: 'Adak', to: 'Kiska Harbour', pay: 1800,
    cargo: 'Everyone left. Everyone.',
    brief: 'The ash deck seals the chain tonight. One aeroplane, one lane of buoys in the dark, and every soul still west of the front. Bring them home.',
    legs: [
      leg('Into the ash', 12, 11200, 330, 140, 1.00, 40, 30, 4, 'water', 11, 0.85),
      leg('Kiska lanterns', 12, 10800, 270, 110, 1.15, 30, 32, 4, 'water', 11, 1.00),
    ],
  },
];

export const TOTAL_SORTIES = SORTIES.length;
export const TOTAL_LEGS = SORTIES.reduce((sum, s) => sum + s.legs.length, 0);

export function getSortie(id) {
  return SORTIES.find((s) => s.id === id) || SORTIES[0];
}

export function getLeg(sortieId, legIndex) {
  const sortie = getSortie(sortieId);
  return sortie.legs[Math.min(legIndex, sortie.legs.length - 1)];
}

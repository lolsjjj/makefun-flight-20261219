// ASHLINE world builder: each leg is a course threaded between Aleutian
// islands — guide rings along a winding line, a volcano smoking off one
// shoulder, villages with lit windows, and a buoy lane or hill strip at the
// far end. Everything is seeded, so a leg is the same course every time you
// fly it and the screenshot scenes are honest frames of real courses.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildCourse(sortie, legIndex) {
  const leg = sortie.legs[legIndex];
  const rand = mulberry32(sortie.id * 7919 + legIndex * 104729 + 17);
  const distance = leg.distance;

  // The ring line: a lazy S-curve north, altitude breathing up and down.
  const rings = [];
  const phase = rand() * Math.PI * 2;
  for (let i = 0; i < leg.rings; i++) {
    const f = (i + 1) / (leg.rings + 0.6);
    const z = 900 + f * (distance - 1500);
    const x = Math.sin(phase + f * Math.PI * (1.1 + leg.curve)) * 620 * leg.curve
      + Math.sin(phase * 2 + f * 9) * 90;
    const alt = leg.baseAlt + Math.sin(phase + f * Math.PI * 2.2) * leg.altSwing;
    rings.push({ x, z, alt: Math.max(70, alt), r: 42, passed: false, index: i });
  }

  // Destination lane, roughly continuing the curve, heading mostly north.
  const last = rings[rings.length - 1];
  const laneHeading = Math.sin(phase + 2.4) * 0.22 * leg.curve;
  const lane = {
    x: last.x * 0.55, z: distance + 500, heading: laneHeading,
    length: leg.lane === 'runway' ? 950 : 1250, width: leg.lane === 'runway' ? 46 : 64,
    type: leg.lane,
  };

  // Islands: a broken chain either side of the course, never on the ring line.
  const islands = [];
  const islandCount = 46;
  for (let i = 0; i < islandCount; i++) {
    const z = -600 + (i / islandCount) * (distance + 2600) + (rand() - 0.5) * 700;
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (1400 + rand() * 3000) + Math.sin(z * 0.0004 + phase) * 500;
    const r = 540 + rand() * 1180;
    const h = 80 + rand() * rand() * 540;
    islands.push({
      x, z, r, h, seed: rand() * 1000,
      snow: h > 330, village: rand() < 0.30, trees: rand(),
      hue: rand(),
    });
  }
  // Destination island under a runway; a sheltering point beside a water lane.
  islands.push({
    x: lane.x + (leg.lane === 'runway' ? 0 : 780), z: lane.z + 260,
    r: leg.lane === 'runway' ? 920 : 900, h: leg.lane === 'runway' ? 78 : 300,
    seed: rand() * 1000, snow: false, village: true, trees: 0.7, hue: rand(),
    destination: true,
  });
  // Departure shore behind the start.
  islands.push({
    x: -720, z: -520, r: 980, h: 260, seed: rand() * 1000,
    snow: true, village: true, trees: 0.6, hue: rand(), departure: true,
  });

  // The volcano: one big smoking cone off the shoulder of the course,
  // angrier on the later sorties.
  const volcano = {
    x: (sortie.id % 2 === 0 ? -1 : 1) * (2300 + rand() * 700),
    z: distance * (0.45 + rand() * 0.25),
    r: 1500, h: 980 + sortie.id * 26,
    erupting: sortie.id >= 5, seed: rand() * 1000,
  };

  // Cloud deck pieces and a few bird flocks for life.
  const clouds = [];
  for (let i = 0; i < 60; i++) {
    clouds.push({
      x: (rand() - 0.5) * 9000, z: rand() * (distance + 3000) - 800,
      alt: 420 + rand() * 520, r: 260 + rand() * 620, seed: rand() * 1000,
    });
  }
  const birds = [];
  for (let i = 0; i < 7; i++) {
    birds.push({
      x: (rand() - 0.5) * 2400, z: 1200 + rand() * distance * 0.8,
      alt: 90 + rand() * 160, phase: rand() * Math.PI * 2, count: 5 + Math.floor(rand() * 6),
    });
  }

  return {
    sortie, leg, legIndex, rings, islands, volcano, lane, clouds, birds,
    start: { x: 0, z: -350, heading: 0 },
    distance,
  };
}

// Height of the highest island cone at a point (0 over open water).
export function terrainHeightAt(course, x, z) {
  let best = 0;
  for (const island of course.islands) {
    const dx = x - island.x, dz = z - island.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < island.r) {
      const h = island.h * Math.pow(1 - d / island.r, 1.35);
      if (h > best) best = h;
    }
  }
  const v = course.volcano;
  const vdx = x - v.x, vdz = z - v.z;
  const vd = Math.sqrt(vdx * vdx + vdz * vdz);
  if (vd < v.r) best = Math.max(best, v.h * Math.pow(1 - vd / v.r, 1.2));
  return best;
}

// Where the aeroplane sits relative to the landing lane, in lane coordinates:
// along = metres past the threshold, across = metres right of centreline.
export function laneRelative(lane, x, z) {
  const dx = x - lane.x, dz = z - lane.z;
  const sin = Math.sin(lane.heading), cos = Math.cos(lane.heading);
  return {
    along: dx * sin + dz * cos + lane.length / 2,
    across: dx * cos - dz * sin,
  };
}

export function nextRing(course) {
  return course.rings.find((ring) => !ring.passed) || null;
}

export function ringsPassed(course) {
  return course.rings.reduce((sum, ring) => sum + (ring.passed ? 1 : 0), 0);
}

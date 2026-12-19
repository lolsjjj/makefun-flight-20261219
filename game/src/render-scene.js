// ASHLINE scene renderer, second pass: a chase camera over a recognisable
// Aleutian seascape — broad-shouldered island cones with foam-ringed shores,
// snow caps and village lights, the smoking volcano, glowing guide rings,
// the buoy lane or hill strip ahead, cloud deck, rain and the ash front
// eating the sky behind you. Everything is projected from world metres with
// one honest pinhole camera, so the screenshots are frames of the real game.

import { mulberry32, terrainHeightAt } from './terrain-world.js';
import { clamp } from './flight-physics.js';

export function makeCamera(plane, width, height, mode) {
  const chase = mode !== 'cockpit';
  const dist = chase ? 36 : 0;
  const lift = chase ? 10.5 : 2.2;
  return {
    x: plane.x - Math.sin(plane.heading) * dist,
    z: plane.z - Math.cos(plane.heading) * dist,
    alt: plane.alt + lift,
    heading: plane.heading,
    pitch: plane.pitch * 0.55 + (chase ? -0.05 : 0.01),
    roll: plane.roll * 0.55,
    focal: height * 1.02,
    cx: width / 2,
    cy: height * (chase ? 0.44 : 0.44),
    width, height,
  };
}

export function project(cam, x, z, alt) {
  const dx = x - cam.x, dz = z - cam.z;
  const sin = Math.sin(cam.heading), cos = Math.cos(cam.heading);
  const right = dx * cos - dz * sin;
  const fwd = dx * sin + dz * cos;
  if (fwd < 4) return null;
  const up = alt - cam.alt;
  let sx = cam.cx + (right / fwd) * cam.focal;
  let sy = cam.cy - ((up / fwd) - Math.tan(cam.pitch)) * cam.focal;
  if (cam.roll !== 0) {
    const rx = sx - cam.cx, ry = sy - cam.cy;
    const cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
    sx = cam.cx + rx * cr - ry * sr;
    sy = cam.cy + rx * sr + ry * cr;
  }
  return { x: sx, y: sy, depth: fwd, scale: cam.focal / fwd };
}

function lerp(a, b, t) { return a + (b - a) * t; }
function mixColor(c1, c2, t) {
  return [Math.round(lerp(c1[0], c2[0], t)), Math.round(lerp(c1[1], c2[1], t)), Math.round(lerp(c1[2], c2[2], t))];
}
function css(c, alpha) {
  return alpha === undefined ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}

// Sky/sea/light palette for a dusk factor (0 noon .. 1 full dark) and ash.
export function paletteFor(dusk, ash) {
  const day = { skyTop: [62, 118, 178], skyMid: [138, 188, 224], horizon: [206, 228, 238], sea: [38, 96, 128], seaFar: [110, 164, 190], land: [78, 108, 80], landDark: [48, 74, 60], sun: [255, 244, 200] };
  const duskP = { skyTop: [46, 54, 106], skyMid: [174, 106, 98], horizon: [248, 168, 98], sea: [32, 64, 94], seaFar: [152, 112, 98], land: [56, 70, 64], landDark: [34, 46, 46], sun: [255, 170, 92] };
  const night = { skyTop: [8, 14, 34], skyMid: [20, 32, 58], horizon: [44, 58, 84], sea: [10, 26, 44], seaFar: [30, 48, 70], land: [26, 38, 42], landDark: [15, 25, 29], sun: [220, 228, 240] };
  const base = dusk < 0.6
    ? Object.fromEntries(Object.keys(day).map((k) => [k, mixColor(day[k], duskP[k], dusk / 0.6)]))
    : Object.fromEntries(Object.keys(day).map((k) => [k, mixColor(duskP[k], night[k], (dusk - 0.6) / 0.4)]));
  if (ash > 0) {
    const grey = [98, 94, 92];
    for (const key of ['skyTop', 'skyMid', 'horizon', 'seaFar']) {
      base[key] = mixColor(base[key], grey, ash * 0.42);
    }
  }
  return base;
}

export function drawScene(ctx, width, height, state) {
  const { plane, front, dusk, time } = state;
  const cam = makeCamera(plane, width, height, state.cameraMode);
  state.cam = cam;
  const pal = paletteFor(dusk, front.ash);
  const horizonY = cam.cy + Math.tan(cam.pitch) * cam.focal;

  drawSky(ctx, width, height, pal, dusk, plane);
  drawFarChain(ctx, width, height, pal, plane, horizonY);
  drawSea(ctx, width, height, pal, cam, plane, horizonY);
  drawAshFront(ctx, state, cam);
  drawIslandsAndVolcano(ctx, state, cam, pal);
  drawLane(ctx, state, cam);
  drawRings(ctx, state, cam, time);
  drawClouds(ctx, state, cam);
  drawBirds(ctx, state, cam, time);
  if (front.rain > 0) drawRain(ctx, width, height, front.rain, time, plane.speed);
  if (front.ash > 0.1) drawFallingAsh(ctx, width, height, front.ash, time);
  return cam;
}

function drawSky(ctx, width, height, pal, dusk, plane) {
  const grad = ctx.createLinearGradient(0, 0, 0, height * 0.72);
  grad.addColorStop(0, css(pal.skyTop));
  grad.addColorStop(0.55, css(pal.skyMid));
  grad.addColorStop(1, css(pal.horizon));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const sunAngle = -0.9 - plane.heading * 0.35;
  const sunX = width * 0.5 + Math.sin(sunAngle) * width * 0.62;
  const sunY = height * (0.16 + dusk * 0.34);
  if (dusk < 0.92) {
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, height * 0.42);
    glow.addColorStop(0, css(pal.sun, 0.85));
    glow.addColorStop(0.12, css(pal.sun, 0.32));
    glow.addColorStop(1, css(pal.sun, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height * 0.8);
    ctx.fillStyle = css(pal.sun);
    ctx.beginPath(); ctx.arc(sunX, sunY, height * 0.032, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(232,238,248,0.95)';
    ctx.beginPath(); ctx.arc(width * 0.78, height * 0.16, height * 0.028, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = css(pal.skyTop, 0.85);
    ctx.beginPath(); ctx.arc(width * 0.78 + height * 0.016, height * 0.15, height * 0.024, 0, Math.PI * 2); ctx.fill();
  }
  if (dusk > 0.45) {
    const rand = mulberry32(4242);
    ctx.fillStyle = `rgba(255,255,255,${(dusk - 0.45) * 1.3})`;
    for (let i = 0; i < 130; i++) {
      const x = rand() * width, y = rand() * height * 0.5;
      ctx.fillRect(x, y, rand() < 0.12 ? 2 : 1, 1);
    }
  }
}

// Two smooth silhouette ridges of the far chain, parallaxing with heading.
function drawFarChain(ctx, width, height, pal, plane, horizonY) {
  const layers = [
    { parallax: 46, lift: 0.085, alpha: 0.38, seed: 1.7 },
    { parallax: 96, lift: 0.14, alpha: 0.62, seed: 4.2 },
  ];
  for (const layer of layers) {
    ctx.fillStyle = css(pal.landDark, layer.alpha);
    ctx.beginPath();
    ctx.moveTo(-40, horizonY + 8);
    for (let x = -40; x <= width + 40; x += 26) {
      const u = (x + plane.heading * layer.parallax) * 0.0016 + layer.seed;
      const ridge = Math.pow(Math.abs(Math.sin(u * 2.1) * 0.62 + Math.sin(u * 5.3 + 1.3) * 0.38), 1.35);
      ctx.lineTo(x, horizonY - ridge * height * layer.lift - height * 0.012);
    }
    ctx.lineTo(width + 40, horizonY + 8);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSea(ctx, width, height, pal, cam, plane, horizonY) {
  const grad = ctx.createLinearGradient(0, horizonY, 0, height);
  grad.addColorStop(0, css(pal.seaFar));
  grad.addColorStop(0.22, css(pal.sea));
  grad.addColorStop(1, css(mixColor(pal.sea, [6, 18, 30], 0.55)));
  ctx.fillStyle = grad;
  ctx.fillRect(0, Math.max(0, horizonY), width, height - Math.max(0, horizonY));

  // Sun glitter path.
  ctx.save();
  ctx.globalAlpha = 0.15;
  ctx.fillStyle = css(pal.sun);
  ctx.beginPath();
  ctx.moveTo(width * 0.44, horizonY);
  ctx.lineTo(width * 0.56, horizonY);
  ctx.lineTo(width * 0.72, height);
  ctx.lineTo(width * 0.28, height);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Faint projected swell grid: just enough to read height and speed.
  ctx.strokeStyle = 'rgba(255,255,255,0.055)';
  ctx.lineWidth = 1;
  const step = 340;
  const z0 = Math.floor((plane.z - 400) / step) * step;
  for (let i = 0; i < 28; i++) {
    const z = z0 + i * step;
    ctx.beginPath();
    let started = false;
    for (let x = plane.x - 5600; x <= plane.x + 5600; x += 700) {
      const p = project(cam, x, z, 0);
      if (!p || p.y > height + 40) { started = false; continue; }
      if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  const x0 = Math.floor((plane.x - 4200) / step) * step;
  for (let i = 0; i < 26; i++) {
    const x = x0 + i * step;
    ctx.beginPath();
    let started = false;
    for (let z = plane.z - 300; z <= plane.z + 9000; z += 750) {
      const p = project(cam, x, z, 0);
      if (!p || p.y > height + 40) { started = false; continue; }
      if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  // Whitecaps and foam flecks drifting past.
  const rand = mulberry32(Math.floor(plane.z / 300));
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  for (let i = 0; i < 110; i++) {
    const wx = plane.x + (rand() - 0.5) * 3800;
    const wz = plane.z - 200 + rand() * 4600;
    const p = project(cam, wx, wz, 0.4);
    if (!p || p.y > height) continue;
    const w = clamp(p.scale * 7, 1, 26);
    ctx.fillRect(p.x, p.y, w, Math.max(1, w * 0.14));
  }
}

// One island: foam shore, broad cone with two shaded faces, an inner ridge
// line, tree speckle on the low slopes, snow cap, village windows.
function islandPolygon(ctx, cam, island, pal, dusk) {
  const base = project(cam, island.x, island.z, 0);
  if (!base || base.depth > 15000) return;
  const rand = mulberry32(Math.floor(island.seed * 100));
  const segments = 15;
  const ridge = [];
  for (let i = 0; i <= segments; i++) {
    const f = i / segments;
    const across = (f - 0.5) * 2 * island.r;
    const profile = Math.pow(Math.max(0, 1 - Math.abs(f - 0.5) * 2), 0.72);
    const shoulder = 0.9 + rand() * 0.18;
    const h = island.h * profile * shoulder;
    const p = project(cam, island.x + across, island.z, h);
    if (p) ridge.push({ ...p, h, f });
  }
  if (ridge.length < 3) return;
  const footL = project(cam, island.x - island.r, island.z, -6);
  const footR = project(cam, island.x + island.r, island.z, -6);
  if (!footL || !footR) return;

  // Shore: dark wet rock ellipse with a foam edge, drawn under the cone.
  const shoreRx = Math.abs(footR.x - footL.x) / 2;
  const shoreRy = Math.max(2, shoreRx * 0.10 * clamp(900 / base.depth, 0.25, 1));
  ctx.fillStyle = 'rgba(240,248,250,0.35)';
  ctx.beginPath(); ctx.ellipse(base.x, base.y, shoreRx * 1.04, shoreRy * 1.25, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = css(mixColor(pal.landDark, [30, 34, 32], 0.45));
  ctx.beginPath(); ctx.ellipse(base.x, base.y, shoreRx, shoreRy, 0, 0, Math.PI * 2); ctx.fill();

  const light = mixColor(pal.land, [158, 174, 124], island.hue * 0.38);
  const dark = mixColor(pal.landDark, [20, 34, 30], 0.3);
  const mid = Math.floor(ridge.length / 2);
  const face = (from, to, color) => {
    ctx.fillStyle = css(color);
    ctx.beginPath();
    ctx.moveTo(from === 0 ? footL.x : ridge[from].x, from === 0 ? footL.y : ridge[from].y);
    for (let i = from; i <= to; i++) ctx.lineTo(ridge[i].x, ridge[i].y);
    ctx.lineTo(to === ridge.length - 1 ? footR.x : ridge[to].x,
      to === ridge.length - 1 ? footR.y : ridge[to].y);
    ctx.closePath();
    ctx.fill();
  };
  face(0, mid, dark);
  face(mid, ridge.length - 1, light);

  // Inner ridge contour for form.
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ridge.forEach((p, i) => {
    const y = p.y + (base.y - p.y) * 0.42;
    if (i === 0) ctx.moveTo(p.x, y); else ctx.lineTo(p.x, y);
  });
  ctx.stroke();

  // Tree speckle on the lower slopes.
  if (base.depth < 6500 && island.trees > 0.25) {
    const tr = mulberry32(Math.floor(island.seed * 13) + 5);
    ctx.fillStyle = 'rgba(24,52,36,0.55)';
    for (let i = 0; i < 60; i++) {
      const f = tr();
      const across = (f - 0.5) * 2 * island.r * 0.92;
      const profile = Math.pow(Math.max(0, 1 - Math.abs(f - 0.5) * 2), 0.72);
      const h = island.h * profile * (0.12 + tr() * 0.4);
      const p = project(cam, island.x + across, island.z + (tr() - 0.5) * island.r * 0.3, h);
      if (!p) continue;
      const s = clamp(p.scale * 5, 1, 5);
      ctx.fillRect(p.x, p.y, s, s * 1.5);
    }
  }

  if (island.snow) {
    ctx.fillStyle = dusk > 0.6 ? 'rgba(202,214,234,0.92)' : 'rgba(247,250,255,0.95)';
    ctx.beginPath();
    let started = false;
    for (const p of ridge) {
      if (p.h > island.h * 0.66) {
        if (!started) {
          ctx.moveTo(p.x, p.y + (p.h - island.h * 0.66) * p.scale * 0.35);
          started = true;
        }
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.closePath();
    ctx.fill();
  }

  if (island.village && base.depth < 7000) {
    const lit = 0.3 + dusk * 0.7;
    const vr = mulberry32(Math.floor(island.seed * 7) + 3);
    for (let i = 0; i < 26; i++) {
      const vx = island.x + (vr() - 0.5) * island.r * 0.9;
      const vz = island.z + (vr() - 0.5) * island.r * 0.35;
      const vh = Math.max(4, terrainHeightAt(
        { islands: [island], volcano: { x: 1e9, z: 1e9, r: 1, h: 0 } }, vx, vz));
      const p = project(cam, vx, vz, vh + 3);
      if (!p) continue;
      ctx.fillStyle = `rgba(255,196,96,${lit})`;
      const s = clamp(p.scale * 2.4, 1, 4);
      ctx.fillRect(p.x, p.y, s, s);
    }
  }
}

function drawIslandsAndVolcano(ctx, state, cam, pal) {
  const { course, plane, dusk } = state;
  const drawables = course.islands.map((island) => ({
    kind: 'island', island,
    depth: Math.hypot(island.x - plane.x, island.z - plane.z),
  }));
  drawables.push({
    kind: 'volcano', island: course.volcano,
    depth: Math.hypot(course.volcano.x - plane.x, course.volcano.z - plane.z),
  });
  drawables.sort((a, b) => b.depth - a.depth);
  for (const item of drawables) {
    if (item.kind === 'volcano') drawVolcano(ctx, state, cam, pal, item.island);
    else islandPolygon(ctx, cam, item.island, pal, dusk);
  }
}

function drawVolcano(ctx, state, cam, pal, volcano) {
  const { dusk, time } = state;
  islandPolygon(ctx, cam, { ...volcano, snow: true, village: false, hue: 0.15, trees: 0 }, pal, dusk);
  const crater = project(cam, volcano.x, volcano.z, volcano.h);
  if (!crater || crater.depth > 16000) return;
  if (volcano.erupting) {
    const glow = ctx.createRadialGradient(crater.x, crater.y, 2, crater.x, crater.y, crater.scale * 200);
    glow.addColorStop(0, 'rgba(255,122,40,0.8)');
    glow.addColorStop(1, 'rgba(255,122,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(crater.x, crater.y, crater.scale * 200, 0, Math.PI * 2); ctx.fill();
    // Lava streaks down the cone.
    ctx.strokeStyle = 'rgba(255,110,36,0.75)';
    ctx.lineWidth = Math.max(1, crater.scale * 5);
    for (const offset of [-0.16, 0.02, 0.2]) {
      const foot = project(cam, volcano.x + offset * volcano.r, volcano.z, volcano.h * 0.3);
      if (!foot) continue;
      ctx.beginPath();
      ctx.moveTo(crater.x, crater.y);
      ctx.quadraticCurveTo(
        (crater.x + foot.x) / 2 + offset * 30, (crater.y + foot.y) / 2,
        foot.x, foot.y);
      ctx.stroke();
    }
  }
  // Ash plume: billows rising then shearing away downwind.
  const rand = mulberry32(991);
  for (let i = 0; i < 26; i++) {
    const f = i / 26;
    const wobble = Math.sin(time * 0.35 + i * 1.7) * 42 * f;
    const px = volcano.x + f * f * 2700 + wobble;
    const pz = volcano.z - f * 520;
    const palt = volcano.h + 70 + f * 800 - f * f * 250;
    const p = project(cam, px, pz, palt);
    if (!p) continue;
    const r = (74 + f * 540) * p.scale;
    const shade = 60 + rand() * 30 + f * 42;
    ctx.fillStyle = `rgba(${shade},${shade - 4},${shade - 8},${0.48 - f * 0.27})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The ash front itself: a dark wall of billows sliding along the chain.
function drawAshFront(ctx, state, cam) {
  const { front, ashFrontZ, plane, time } = state;
  if (front.ash < 0.15 || ashFrontZ === undefined) return;
  const rand = mulberry32(31337);
  for (let i = 0; i < 30; i++) {
    const x = plane.x + (i / 29 - 0.5) * 9200;
    const alt = 120 + rand() * 720;
    const p = project(cam, x, ashFrontZ + Math.sin(time * 0.2 + i) * 160, alt);
    if (!p || p.depth > 12000) continue;
    const r = (330 + rand() * 430) * p.scale;
    ctx.fillStyle = `rgba(52,48,48,${0.32 * front.ash})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLane(ctx, state, cam) {
  const { course, dusk, time } = state;
  const lane = course.lane;
  const sin = Math.sin(lane.heading), cos = Math.cos(lane.heading);
  const corner = (along, across, alt) => project(
    cam,
    lane.x + sin * (along - lane.length / 2) + cos * across,
    lane.z + cos * (along - lane.length / 2) - sin * across,
    alt,
  );
  const c1 = corner(0, -lane.width / 2, 0), c2 = corner(0, lane.width / 2, 0);
  const c3 = corner(lane.length, lane.width / 2, 0), c4 = corner(lane.length, -lane.width / 2, 0);
  if (!c1 || !c2 || !c3 || !c4) return;

  ctx.beginPath();
  ctx.moveTo(c1.x, c1.y); ctx.lineTo(c2.x, c2.y); ctx.lineTo(c3.x, c3.y); ctx.lineTo(c4.x, c4.y);
  ctx.closePath();
  ctx.fillStyle = lane.type === 'runway' ? 'rgba(40,42,48,0.97)' : 'rgba(126,196,210,0.55)';
  ctx.fill();
  ctx.strokeStyle = lane.type === 'runway' ? 'rgba(242,242,236,0.85)' : 'rgba(255,212,92,0.92)';
  ctx.lineWidth = Math.max(1, c1.scale * 1.7);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.93)';
  const quad = (along, across, len, wid) => {
    const a = corner(along, across - wid, 0.4), b = corner(along, across + wid, 0.4);
    const c = corner(along + len, across + wid, 0.4), d = corner(along + len, across - wid, 0.4);
    if (!a || !b || !c || !d) return;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath(); ctx.fill();
  };
  for (let along = 60; along < lane.length - 40; along += 110) quad(along, 0, 46, 2.2);
  for (let i = -3; i <= 3; i++) quad(14, i * lane.width * 0.11, 60, 2.4);

  for (let along = 0; along <= lane.length; along += 95) {
    for (const side of [-1, 1]) {
      const p = corner(along, side * (lane.width / 2 + 7), 2.5);
      if (!p) continue;
      const blink = 0.55 + 0.45 * Math.sin(time * 4 - along * 0.02);
      ctx.fillStyle = lane.type === 'runway'
        ? `rgba(255,228,152,${0.5 + dusk * 0.5})`
        : `rgba(255,142,52,${blink})`;
      const r = clamp(p.scale * 3.4, 1.2, 9);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      if (dusk > 0.4) {
        ctx.fillStyle = `rgba(255,202,112,${0.18 * dusk})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  for (let i = 1; i <= 7; i++) {
    const p = corner(-i * 130, 0, 1.5);
    if (!p) continue;
    const blink = Math.sin(time * 5 - i * 0.9) > 0.2 ? 1 : 0.25;
    ctx.fillStyle = `rgba(142,255,192,${blink * (0.4 + dusk * 0.6)})`;
    const r = clamp(p.scale * 3, 1.2, 8);
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawRings(ctx, state, cam, time) {
  const { course, plane } = state;
  const next = course.rings.find((ring) => !ring.passed);
  const sorted = [...course.rings].sort((a, b) =>
    Math.hypot(b.x - plane.x, b.z - plane.z) - Math.hypot(a.x - plane.x, a.z - plane.z));
  for (const ring of sorted) {
    const p = project(cam, ring.x, ring.z, ring.alt);
    if (!p || p.depth > 11000) continue;
    const r = ring.r * p.scale;
    if (r < 2) continue;
    const isNext = ring === next;
    if (isNext) {
      const foot = project(cam, ring.x, ring.z, 0);
      if (foot) {
        const grad = ctx.createLinearGradient(0, p.y, 0, foot.y);
        grad.addColorStop(0, 'rgba(255,206,82,0.32)');
        grad.addColorStop(1, 'rgba(255,206,82,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(p.x - Math.max(2, r * 0.06), p.y, Math.max(4, r * 0.12), foot.y - p.y);
      }
      const halo = ctx.createRadialGradient(p.x, p.y, r * 0.7, p.x, p.y, r * 1.45);
      halo.addColorStop(0, 'rgba(255,206,82,0)');
      halo.addColorStop(0.75, 'rgba(255,206,82,0.28)');
      halo.addColorStop(1, 'rgba(255,206,82,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.45, 0, Math.PI * 2); ctx.fill();
    }
    const pulse = isNext ? 0.88 + 0.12 * Math.sin(time * 5) : 1;
    ctx.lineWidth = Math.max(2.4, r * 0.11);
    ctx.strokeStyle = ring.passed
      ? 'rgba(112,232,152,0.38)'
      : isNext ? `rgba(255,206,82,${pulse})` : 'rgba(92,222,222,0.55)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = Math.max(1, r * 0.038);
    ctx.strokeStyle = ring.passed ? 'rgba(112,232,152,0.28)' : 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.89, 0, Math.PI * 2); ctx.stroke();
    if (isNext && r > 14) {
      ctx.fillStyle = 'rgba(255,228,144,0.97)';
      for (let i = 0; i < 4; i++) {
        const a = time * 1.6 + (i * Math.PI) / 2;
        const cxp = p.x + Math.cos(a) * r, cyp = p.y + Math.sin(a) * r;
        const s = r * 0.14;
        ctx.beginPath();
        ctx.moveTo(cxp + Math.cos(a) * s, cyp + Math.sin(a) * s);
        ctx.lineTo(cxp + Math.cos(a + 2.5) * s, cyp + Math.sin(a + 2.5) * s);
        ctx.lineTo(cxp + Math.cos(a - 2.5) * s, cyp + Math.sin(a - 2.5) * s);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

function drawClouds(ctx, state, cam) {
  const { course, plane, front, dusk } = state;
  const sorted = [...course.clouds].sort((a, b) =>
    Math.hypot(b.x - plane.x, b.z - plane.z) - Math.hypot(a.x - plane.x, a.z - plane.z));
  const shade = mixColor([250, 251, 252], [72, 76, 90], clamp(dusk * 0.8 + front.ash * 0.5, 0, 1));
  for (const cloud of sorted) {
    const p = project(cam, cloud.x, cloud.z, cloud.alt);
    if (!p || p.depth > 12000) continue;
    const r = cloud.r * p.scale;
    if (r < 6) continue;
    const rand = mulberry32(Math.floor(cloud.seed * 10));
    ctx.fillStyle = css(shade, 0.4);
    for (let i = 0; i < 5; i++) {
      const ox = (rand() - 0.5) * r * 1.6;
      const oy = (rand() - 0.5) * r * 0.34;
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, r * (0.44 + rand() * 0.3), r * 0.19, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBirds(ctx, state, cam, time) {
  ctx.strokeStyle = 'rgba(20,26,34,0.8)';
  ctx.lineWidth = 1.6;
  for (const flock of state.course.birds) {
    for (let i = 0; i < flock.count; i++) {
      const bx = flock.x + Math.sin(time * 0.24 + flock.phase) * 260 + (i % 4) * 22 - 33;
      const bz = flock.z + Math.cos(time * 0.19 + flock.phase) * 260 + Math.floor(i / 4) * 26;
      const p = project(cam, bx, bz, flock.alt + Math.sin(time * 2 + i) * 3);
      if (!p || p.depth > 2600) continue;
      const s = clamp(p.scale * 4.5, 2, 15);
      const flap = Math.sin(time * 9 + i * 1.3) * s * 0.55;
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y - flap);
      ctx.quadraticCurveTo(p.x - s * 0.3, p.y + s * 0.25, p.x, p.y);
      ctx.quadraticCurveTo(p.x + s * 0.3, p.y + s * 0.25, p.x + s, p.y - flap);
      ctx.stroke();
    }
  }
}

function drawRain(ctx, width, height, amount, time, speed) {
  const rand = mulberry32(Math.floor(time * 24));
  ctx.strokeStyle = `rgba(202,222,242,${0.3 * amount})`;
  ctx.lineWidth = 1;
  const slant = clamp(speed * 0.14, 2, 13);
  ctx.beginPath();
  const count = Math.floor(230 * amount);
  for (let i = 0; i < count; i++) {
    const x = rand() * width, y = rand() * height;
    const len = 12 + rand() * 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - slant, y + len);
  }
  ctx.stroke();
}

function drawFallingAsh(ctx, width, height, amount, time) {
  const rand = mulberry32(Math.floor(time * 8));
  ctx.fillStyle = `rgba(212,207,200,${0.5 * amount})`;
  const count = Math.floor(180 * amount);
  for (let i = 0; i < count; i++) {
    const x = rand() * width;
    const y = (rand() * height + time * 26 * (0.4 + rand())) % height;
    ctx.fillRect(x, y, 2, 2);
  }
}

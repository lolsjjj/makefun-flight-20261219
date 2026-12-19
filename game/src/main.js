// ASHLINE main loop and mission logic: screens, the sortie flight itself
// (rings, ash clock, touchdown grading, credits, stars and feats), the
// living backdrop behind the menus, and the deterministic screenshot scenes.

import { SORTIES, WEATHER_FRONTS, getSortie } from './data-sorties.js';
import { REFITS, FEATS, aggregateMods, getFeat } from './data-refits.js';
import {
  createPlane, stepFlight, gradeLanding, clamp, wrapAngle, KT,
} from './flight-physics.js';
import { buildCourse, terrainHeightAt, laneRelative, nextRing, ringsPassed } from './terrain-world.js';
import { drawScene } from './render-scene.js';
import { drawFloatplane, drawInstrumentPanel } from './render-aircraft.js';
import { drawHud } from './render-hud.js';
import {
  screenRegions, drawTitleScreen, drawSortieSelect, drawRefitHangar,
  drawBriefing, drawDebrief, drawFeatWall, drawHelpCard, drawPauseCard,
} from './render-screens.js';
import { createInput } from './input-controls.js';
import { createAudio } from './audio-engine.js';
import { loadSave, storeSave, totalStars } from './save-progress.js';
import { SHOT_PRESETS } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

const app = {
  screen: 'title',
  paused: false,
  save: loadSave(),
  mods: null,
  sortie: getSortie(7),
  legIndex: 0,
  course: null,
  plane: null,
  front: WEATHER_FRONTS[4],
  dusk: 0.55,
  time: 0,
  timeLeft: 480,
  ashFrontZ: -2600,
  ashFrontSpeed: 0,
  cameraMode: 'chase',
  popups: [],
  result: null,
  hangarReturn: 'title',
  landedTimer: -1,
  hullAtStart: 100,
  usedFlaps: false,
  stallHornAt: 0,
  shotMode: Boolean(shotName),
};
app.mods = aggregateMods(app.save.owned);

const audio = createAudio();
let input = null;

function stageBackdrop(sortieId, legIndex) {
  app.sortie = getSortie(sortieId);
  app.legIndex = legIndex;
  app.course = buildCourse(app.sortie, legIndex);
  const leg = app.sortie.legs[legIndex];
  app.front = WEATHER_FRONTS[leg.front];
  app.dusk = leg.dusk;
  app.plane = createPlane(app.mods, app.course.start);
  const ring = app.course.rings[2] || app.course.rings[0];
  app.plane.x = ring.x - 420;
  app.plane.z = ring.z - 620;
  app.plane.alt = ring.alt + 26;
  app.plane.heading = Math.atan2(ring.x - app.plane.x, ring.z - app.plane.z);
  app.plane.speed = 57;
  app.plane.throttle = 0.78;
  app.plane.roll = -0.16;
  app.plane.pitch = 0.03;
  app.plane.onSurface = false;
  app.plane.airborneTime = 60;
  app.timeLeft = leg.minutes * 60 * 0.62;
  app.ashFrontZ = app.plane.z - 2400;
  app.popups = [];
}

function startLeg(sortieId, legIndex) {
  app.sortie = getSortie(sortieId);
  app.legIndex = legIndex;
  app.course = buildCourse(app.sortie, legIndex);
  const leg = app.sortie.legs[legIndex];
  app.front = WEATHER_FRONTS[leg.front];
  app.dusk = leg.dusk;
  app.mods = aggregateMods(app.save.owned);
  app.plane = createPlane(app.mods, app.course.start);
  app.plane.surface = 'water';
  app.timeLeft = leg.minutes * 60;
  app.ashFrontZ = -2600;
  app.ashFrontSpeed = (app.course.distance + 3200) / (leg.minutes * 60);
  app.popups = [];
  app.result = null;
  app.landedTimer = -1;
  app.usedFlaps = false;
  app.hullAtStart = app.plane.hull;
  app.screen = 'flight';
  app.paused = false;
  statusEl.textContent = `Sortie ${app.sortie.id} leg ${legIndex + 1}: ${leg.name}. Throttle up with R.`;
}

function popup(text) {
  app.popups.push({ text, born: app.time });
  if (app.popups.length > 4) app.popups.shift();
}

function ashDensityHere() {
  const base = app.front.ash * 0.38;
  const frontProximity = clamp(1 - (app.plane.z - app.ashFrontZ) / 2600, 0, 1);
  return clamp(base + app.front.ash * frontProximity * 0.85, 0, 1);
}

function updateFlight(dt) {
  const plane = app.plane;
  const leg = app.sortie.legs[app.legIndex];
  const axes = input.readAxes();
  if (plane.flaps) app.usedFlaps = true;

  const env = {
    windFromRad: (leg.windFrom * Math.PI) / 180,
    windSpeed: leg.windKt * 0.514,
    gust: app.front.gust,
    ash: ashDensityHere(),
    time: app.time,
  };
  const events = stepFlight(plane, axes, dt, env, app.mods);
  if (events.includes('liftoff')) {
    popup('AIRBORNE');
    audio.splash();
  }
  if (events.includes('stall') && app.time - app.stallHornAt > 0.9) {
    app.stallHornAt = app.time;
    audio.stallHorn();
  }

  app.timeLeft -= dt;
  app.ashFrontZ += app.ashFrontSpeed * dt * (app.front.ash > 0.1 ? 1 : 0.35);
  app.dusk = clamp(leg.dusk + (1 - Math.max(0, app.timeLeft) / (leg.minutes * 60)) * 0.14, 0, 1);

  // Guide rings: thread the gold one.
  const ring = nextRing(app.course);
  if (ring && !plane.onSurface) {
    const dx = plane.x - ring.x, dz = plane.z - ring.z, dy = plane.alt - ring.alt;
    if (Math.sqrt(dx * dx + dz * dz) < ring.r * 1.02 && Math.abs(dy) < ring.r * 0.92) {
      ring.passed = true;
      popup(`RING ${ringsPassed(app.course)}/${app.course.rings.length}  +150`);
      audio.ringChime();
      app.save.stats.ringsTotal += 1;
    }
  }

  // Terrain strike.
  if (!plane.onSurface && plane.airborneTime > 2) {
    const rel = laneRelative(app.course.lane, plane.x, plane.z);
    const overLane = Math.abs(rel.across) < app.course.lane.width && rel.along > -200
      && rel.along < app.course.lane.length + 200;
    const ground = overLane ? 0 : terrainHeightAt(app.course, plane.x, plane.z);
    if (ground > 4 && plane.alt < ground + 2) {
      plane.hull -= 46;
      plane.alt = ground + 6;
      plane.vs = Math.abs(plane.vs) * 0.4 + 2;
      plane.pitch = Math.max(plane.pitch, 0.08);
      popup('TERRAIN STRIKE');
      audio.touchdownThud(true);
      if (plane.hull <= 0) finishLeg(true, 'terrain');
    }
  }

  // Touchdown.
  if (!plane.onSurface && plane.alt <= 0 && plane.airborneTime > 3) {
    handleTouchdown();
  }

  if (plane.hull <= 0 && app.screen === 'flight' && app.landedTimer < 0) {
    finishLeg(true, 'hull');
  }
  if (app.landedTimer >= 0) {
    app.landedTimer -= dt;
    if (app.landedTimer < 0 && app.result) {
      app.screen = 'debrief';
      audio.silence();
      if (app.result.newFeats.length > 0) audio.featFanfare();
    }
  }

  audio.setFlight(plane.throttle, plane.speed, plane.spray, plane.buffet);
}

function handleTouchdown() {
  const plane = app.plane;
  const lane = app.course.lane;
  const rel = laneRelative(lane, plane.x, plane.z);
  const inLane = rel.along >= -30 && rel.along <= lane.length && Math.abs(rel.across) <= lane.width / 2;
  const sink = plane.vs;

  // A gentle arrival at flying speed bounces back into the air.
  if (sink > -2.4 && plane.speed > 34 && plane.pitch > 0.04 && plane.bounces < 3 && !plane.landed) {
    plane.bounces += 1;
    plane.alt = 2.5;
    plane.vs = 1.9;
    plane.hull -= 2;
    popup('BOUNCE');
    audio.touchdownThud(false);
    return;
  }

  plane.alt = 0;
  plane.onSurface = true;
  plane.surface = inLane && lane.type === 'runway' ? 'runway' : 'water';
  plane.landed = true;
  const headingError = Math.abs(wrapAngle(plane.heading - lane.heading)) * 180 / Math.PI;
  const touch = {
    sinkRate: sink,
    speedKt: plane.speed * KT,
    centreOffset: Math.abs(rel.across),
    headingError: Math.min(headingError, 360 - headingError),
    bounces: plane.bounces,
    rollDeg: plane.roll * 180 / Math.PI,
    inLane,
  };
  plane.touchdown = touch;
  const grade = gradeLanding(touch);
  const damage = Math.max(0, (Math.abs(sink) - 1.4) * 7) + (inLane ? 0 : 9);
  plane.hull -= damage;
  audio.touchdownThud(Math.abs(sink) > 3);
  finishLeg(grade.crashed || plane.hull <= 0, 'landing', grade, touch);
}

function finishLeg(crashed, cause, grade, touch) {
  if (app.result) return;
  const plane = app.plane;
  const leg = app.sortie.legs[app.legIndex];
  const rings = ringsPassed(app.course);
  const ringPoints = rings * 150;
  const landingPoints = grade ? grade.score : 0;
  const timeBonus = crashed ? 0 : Math.round(clamp(app.timeLeft, 0, 150) * 4);
  const fuelBonus = crashed ? 0 : Math.round((plane.fuel / plane.fuelCap) * 300);
  const hullLost = Math.max(0, app.hullAtStart - Math.max(0, plane.hull));
  const damagePenalty = Math.round(hullLost * 3);
  const total = Math.max(0, ringPoints + landingPoints + timeBonus + fuelBonus - damagePenalty);
  const maxTotal = app.course.rings.length * 150 + 1000 + 600 + 300;
  const frac = total / maxTotal;
  const stars = crashed ? 0 : frac >= 0.80 ? 3 : frac >= 0.62 ? 2 : frac >= 0.42 ? 1 : 0;
  let credits = Math.round((app.sortie.pay / 2) * (0.35 + 0.65 * frac) * app.mods.score);
  if (crashed) credits = app.mods.rescue ? Math.round(app.sortie.pay * 0.22) : 0;

  const lines = [];
  lines.push({ label: `Guide rings ${rings}/${app.course.rings.length}`, value: '150 each', points: ringPoints });
  if (grade) {
    for (const part of grade.parts) lines.push(part);
    lines.push({ label: 'Landing grade ' + grade.grade, value: 'of 1000', points: landingPoints });
  } else {
    lines.push({ label: cause === 'terrain' ? 'Lost to the terrain' : 'Airframe gave up', value: 'no landing', points: 0 });
  }
  lines.push({ label: 'Beat the ash clock', value: Math.max(0, Math.round(app.timeLeft)) + ' s spare', points: timeBonus });
  lines.push({ label: 'Fuel remaining', value: Math.round((plane.fuel / plane.fuelCap) * 100) + '%', points: fuelBonus });
  if (damagePenalty > 0) lines.push({ label: 'Hull damage', value: Math.round(hullLost) + ' pts', points: -damagePenalty });

  // Persist progress.
  const save = app.save;
  const legKey = app.sortie.id + '-' + app.legIndex;
  save.credits += credits;
  save.stats.legsFlown += 1;
  if (!crashed) {
    if (!save.legsDone.includes(legKey)) save.legsDone.push(legKey);
    save.stars[legKey] = Math.max(save.stars[legKey] || 0, stars);
    const bothDone = save.legsDone.includes(app.sortie.id + '-0')
      && save.legsDone.includes(app.sortie.id + '-1');
    if (bothDone && !save.completed.includes(app.sortie.id)) save.completed.push(app.sortie.id);
  }
  updateStatsForFeats(crashed, grade, touch, leg);
  const newFeats = evaluateFeats();
  storeSave(save);

  app.result = {
    grade: crashed ? 'CRASH' : grade.grade,
    verdict: crashed && !grade
      ? 'The chain keeps this one. The dinghy pack earns its keep.'
      : grade.verdict,
    stars, totalScore: total, credits, lines, newFeats,
    hasNextLeg: app.legIndex === 0,
  };
  app.landedTimer = crashed ? 1.4 : 1.8;
  popup(crashed ? 'DOWN' : 'TOUCHDOWN — ' + grade.grade);
  statusEl.textContent = `Landed, grade ${app.result.grade}, ${total} points.`;
}

function updateStatsForFeats(crashed, grade, touch, leg) {
  const stats = app.save.stats;
  const plane = app.plane;
  if (crashed || !grade) return;
  if (grade.grade === 'S') stats.sLandings += 1;
  if (app.dusk >= 0.9) stats.nightLandings += 1;
  if (app.front.ash > 0.5 && app.timeLeft > 0) stats.ashEscapes += 1;
  if (plane.fuel / plane.fuelCap < 0.10) stats.fumesLandings += 1;
  if (app.timeLeft >= 60) stats.earlyFinishes += 1;
  const crosswind = Math.abs(Math.sin((leg.windFrom * Math.PI) / 180 - app.course.lane.heading)) * leg.windKt;
  if (crosswind >= 20) stats.crosswindLandings += 1;
  if (touch && Math.abs(touch.sinkRate) < 0.5) stats.butterLandings += 1;
  if (touch && touch.centreOffset <= 3 && touch.inLane) stats.centrelineLandings += 1;
  if (!app.usedFlaps && (grade.grade === 'S' || grade.grade === 'A')) stats.cleanWingLandings += 1;
  if (plane.hull / plane.hullMax < 0.25) stats.phoenixLegs += 1;
}

function evaluateFeats() {
  const save = app.save;
  const stats = save.stats;
  const checks = {
    'first-flight': stats.legsFlown >= 1,
    'greased': stats.sLandings >= 1,
    'three-s': stats.sLandings >= 3,
    'ring-runner': stats.ringsTotal >= 25,
    'ring-master': stats.ringsTotal >= 100,
    'clean-sheet': save.completed.length >= 1 && app.plane.hull >= app.hullAtStart - 0.5,
    'night-owl': stats.nightLandings >= 1,
    'ash-dodger': stats.ashEscapes >= 1,
    'fumes': stats.fumesLandings >= 1,
    'tailwind': stats.earlyFinishes >= 1,
    'crosswind': stats.crosswindLandings >= 1,
    'heavy': save.completed.includes(8),
    'caldera': save.completed.includes(9),
    'lifeline': save.completed.includes(10),
    'evac': save.completed.includes(11),
    'last-out': save.completed.includes(12),
    'all-chain': save.completed.length >= 12,
    'star-collector': totalStars(save) >= 24,
    'full-hangar': save.owned.length >= 12,
    'master-rigger': save.owned.length >= 24,
    'butter': stats.butterLandings >= 1,
    'centreline': stats.centrelineLandings >= 1,
    'no-flap': stats.cleanWingLandings >= 1,
    'phoenix': stats.phoenixLegs >= 1,
  };
  const earned = [];
  for (const feat of FEATS) {
    if (checks[feat.id] && !save.feats.includes(feat.id)) {
      save.feats.push(feat.id);
      earned.push(getFeat(feat.id));
    }
  }
  return earned;
}

function handleAction(action, data) {
  audio.ensureStarted();
  audio.click();
  switch (action) {
    case 'title':
      app.screen = 'title';
      stageBackdrop(7, 0);
      break;
    case 'sorties':
      app.screen = 'sorties';
      app.paused = false;
      audio.silence();
      break;
    case 'hangar':
      app.hangarReturn = app.screen === 'debrief' ? 'sorties' : app.screen;
      app.screen = 'hangar';
      break;
    case 'feats': app.screen = 'feats'; break;
    case 'help': app.screen = 'help'; break;
    case 'briefing':
      app.sortie = getSortie(data.sortieId);
      app.legIndex = data.legIndex;
      stageBackdrop(data.sortieId, data.legIndex);
      app.screen = 'briefing';
      break;
    case 'fly': startLeg(app.sortie.id, app.legIndex); break;
    case 'next-leg':
      app.legIndex = 1;
      stageBackdrop(app.sortie.id, 1);
      app.screen = 'briefing';
      break;
    case 'restart-leg': startLeg(app.sortie.id, app.legIndex); break;
    case 'resume': app.paused = false; break;
    case 'buy': {
      const item = REFITS.find((r) => r.id === data.refitId);
      if (item && !app.save.owned.includes(item.id) && app.save.credits >= item.cost) {
        app.save.credits -= item.cost;
        app.save.owned.push(item.id);
        app.mods = aggregateMods(app.save.owned);
        evaluateFeats();
        storeSave(app.save);
        audio.ringChime();
      }
      break;
    }
    default: break;
  }
}

function onClick(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left, y = clientY - rect.top;
  for (let i = screenRegions.length - 1; i >= 0; i--) {
    const r = screenRegions[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      handleAction(r.action, r.data);
      return;
    }
  }
  audio.ensureStarted();
}

input = createInput(canvas, {
  onClick,
  onFlaps() {
    if (app.screen === 'flight' && app.plane) {
      app.plane.flaps = !app.plane.flaps;
      popup(app.plane.flaps ? 'FLAPS DOWN' : 'FLAPS UP');
    }
  },
  onCamera() {
    app.cameraMode = app.cameraMode === 'chase' ? 'cockpit' : 'chase';
  },
  onPause() {
    if (app.screen === 'flight') app.paused = !app.paused;
    else if (app.screen !== 'title') handleAction('title');
  },
  onMute() { audio.toggleMute(); },
  onConfirm() {
    if (app.screen === 'title') handleAction('sorties');
    else if (app.screen === 'briefing') handleAction('fly');
    else if (app.screen === 'debrief') handleAction(app.result && app.result.hasNextLeg ? 'next-leg' : 'sorties');
  },
  onThrottleWheel(delta) {
    if (app.screen === 'flight' && app.plane) {
      app.plane.throttle = clamp(app.plane.throttle + delta, 0, 1);
    }
  },
});

function resize() {
  const dpr = app.shotMode ? 1 : Math.min(window.devicePixelRatio || 1, 1.6);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  canvas.dataset.dpr = String(dpr);
}
window.addEventListener('resize', resize);
resize();

function draw() {
  const dpr = Number(canvas.dataset.dpr || 1);
  const width = canvas.width / dpr;
  const height = canvas.height / dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const inFlight = app.screen === 'flight';
  const showScene = inFlight || app.screen === 'title' || app.screen === 'briefing' || app.screen === 'debrief';
  if (showScene && app.course && app.plane) {
    drawScene(ctx, width, height, app);
    drawFloatplane(ctx, width, height, app);
    if (inFlight) {
      drawInstrumentPanel(ctx, width, height, app);
      drawHud(ctx, width, height, app);
    }
  } else {
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, width, height);
    if (app.course && app.plane) {
      drawScene(ctx, width, height, app);
      ctx.fillStyle = 'rgba(8,13,22,0.35)';
      ctx.fillRect(0, 0, width, height);
    }
  }

  switch (app.screen) {
    case 'title': drawTitleScreen(ctx, width, height, app); break;
    case 'sorties': drawSortieSelect(ctx, width, height, app); break;
    case 'hangar': drawRefitHangar(ctx, width, height, app); break;
    case 'feats': drawFeatWall(ctx, width, height, app); break;
    case 'help': drawHelpCard(ctx, width, height); break;
    case 'briefing': drawBriefing(ctx, width, height, app); break;
    case 'debrief': drawDebrief(ctx, width, height, app); break;
    case 'flight':
      screenRegions.length = 0;
      if (app.paused) drawPauseCard(ctx, width, height);
      break;
    default: break;
  }
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = clamp((now - lastTimestamp) / 1000, 0, 0.05);
  lastTimestamp = now;
  if (!app.shotMode) {
    app.time += dt;
    if (app.screen === 'flight' && !app.paused) {
      updateFlight(dt);
    } else if (app.screen !== 'flight' && app.plane && app.course) {
      // Living backdrop: drift forward, wings gently rocking.
      const plane = app.plane;
      plane.z += plane.speed * dt * 0.55;
      plane.x += Math.sin(plane.heading) * plane.speed * dt * 0.55;
      plane.roll = -0.16 + Math.sin(app.time * 0.5) * 0.07;
      plane.alt += Math.sin(app.time * 0.7) * dt * 1.4;
      if (plane.z > app.course.distance * 0.8) stageBackdrop(app.sortie.id, app.legIndex);
    }
  }
  draw();
  requestAnimationFrame(frame);
}

// Screenshot scenes: stage a real course, pose the aeroplane, freeze time.
if (shotName && SHOT_PRESETS[shotName]) {
  const preset = SHOT_PRESETS[shotName];
  preset.apply(app, { stageBackdrop, startLeg, getSortie, buildCourse, createPlane, aggregateMods });
  app.time = preset.time;
} else {
  stageBackdrop(7, 0);
}
requestAnimationFrame(frame);

// Small handle for automated play-testing in a headless browser.
window.__ashline = { app, startLeg, handleAction, SORTIES };

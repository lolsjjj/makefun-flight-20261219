// ASHLINE HUD: the tapes and ribbons a pilot actually flies by — heading
// ribbon, airspeed and altitude tapes with bugs, the ash clock, fuel and
// hull bars, a chart of the course, and warnings that shout before the
// aeroplane has to. Big, high-contrast, readable at a glance.

import { clamp, headingDegrees, stallSpeed, KT, FT } from './flight-physics.js';
import { nextRing, ringsPassed } from './terrain-world.js';

const INK = 'rgba(240,248,255,0.96)';
const AMBER = '#ffd98a';
const PANEL = 'rgba(10,16,26,0.58)';

export function drawHud(ctx, width, height, state) {
  drawCompassRibbon(ctx, width, state);
  drawSpeedTape(ctx, width, height, state);
  drawAltitudeTape(ctx, width, height, state);
  drawObjectiveBanner(ctx, width, state);
  drawAshClock(ctx, width, state);
  drawFuelHullBars(ctx, width, height, state);
  drawCourseChart(ctx, width, height, state);
  drawGuidanceArrow(ctx, width, height, state);
  drawWarnings(ctx, width, height, state);
  drawPopups(ctx, width, height, state);
}

function panel(ctx, x, y, w, h, radius) {
  ctx.fillStyle = PANEL;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius || 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawCompassRibbon(ctx, width, state) {
  const heading = headingDegrees(state.plane);
  const w = Math.min(520, width * 0.44), h = 40;
  const x = width / 2 - w / 2, y = 12;
  panel(ctx, x, y, w, h);
  const pxPerDeg = w / 90;
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 4, y + 2, w - 8, h - 4); ctx.clip();
  ctx.textAlign = 'center';
  for (let deg = -60; deg <= 60; deg += 5) {
    const value = ((Math.round((heading + deg) / 5) * 5) % 360 + 360) % 360;
    const offset = ((value - heading + 540) % 360) - 180;
    const tx = width / 2 + offset * pxPerDeg;
    if (tx < x + 6 || tx > x + w - 6) continue;
    const cardinal = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[value];
    ctx.strokeStyle = 'rgba(240,248,255,0.8)';
    ctx.lineWidth = value % 30 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(tx, y + h - 8);
    ctx.lineTo(tx, y + h - (value % 30 === 0 ? 20 : 14));
    ctx.stroke();
    if (value % 30 === 0) {
      ctx.fillStyle = cardinal ? AMBER : INK;
      ctx.font = `700 ${cardinal ? 17 : 13}px system-ui, sans-serif`;
      ctx.fillText(cardinal || String(value / 10).padStart(2, '0'), tx, y + 19);
    }
  }
  ctx.restore();
  // Heading bug and readout.
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(width / 2 - 8, y + h + 1);
  ctx.lineTo(width / 2 + 8, y + h + 1);
  ctx.lineTo(width / 2, y + h + 11);
  ctx.closePath(); ctx.fill();
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.fillText('HDG ' + String(Math.round(heading)).padStart(3, '0') + '°', width / 2, y + h + 32);
}

function drawTape(ctx, x, y, w, h, value, step, format, label, bugValue, dangerBelow) {
  panel(ctx, x, y, w, h);
  const pxPerUnit = h / (step * 6);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 2, y + 2, w - 4, h - 4); ctx.clip();
  ctx.textAlign = 'center';
  const base = Math.round(value / step) * step;
  for (let i = -5; i <= 5; i++) {
    const tickValue = base + i * step;
    const ty = y + h / 2 - (tickValue - value) * pxPerUnit;
    if (ty < y + 8 || ty > y + h - 8) continue;
    ctx.strokeStyle = dangerBelow !== undefined && tickValue < dangerBelow
      ? 'rgba(255,90,70,0.9)' : 'rgba(240,248,255,0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + w - 14, ty); ctx.lineTo(x + w - 4, ty);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(format(tickValue), x + w / 2 - 6, ty + 4.5);
  }
  if (bugValue !== undefined) {
    const by = y + h / 2 - (bugValue - value) * pxPerUnit;
    if (by > y + 6 && by < y + h - 6) {
      ctx.fillStyle = '#7ce8a8';
      ctx.beginPath();
      ctx.moveTo(x + 3, by - 7); ctx.lineTo(x + 15, by); ctx.lineTo(x + 3, by + 7);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
  // Current value box.
  ctx.fillStyle = 'rgba(8,12,20,0.92)';
  ctx.beginPath(); ctx.roundRect(x - 4, y + h / 2 - 17, w + 8, 34, 6); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(format(value), x + w / 2, y + h / 2 + 7.5);
  ctx.fillStyle = AMBER;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(label, x + w / 2, y - 7);
}

function drawSpeedTape(ctx, width, height, state) {
  const speedKt = state.plane.speed * KT;
  const stallKt = stallSpeed(state.mods, state.plane.flaps) * KT;
  drawTape(ctx, 18, height * 0.24, 76, height * 0.42, speedKt, 10,
    (v) => String(Math.max(0, Math.round(v))), 'SPD kt', 95, stallKt);
  // Stall margin readout under the tape.
  const margin = speedKt - stallKt;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = margin < 8 ? '#ff6a55' : 'rgba(240,248,255,0.85)';
  ctx.fillText('STALL ' + Math.round(stallKt), 56, height * 0.24 + height * 0.42 + 22);
}

function drawAltitudeTape(ctx, width, height, state) {
  const altFt = state.plane.alt * FT;
  const ring = nextRing(state.course);
  const bugFt = ring ? ring.alt * FT : undefined;
  drawTape(ctx, width - 94, height * 0.24, 76, height * 0.42, altFt, 100,
    (v) => String(Math.max(0, Math.round(v))), 'ALT ft', bugFt, undefined);
  const vsFpm = state.plane.vs * FT * 60;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = vsFpm < -700 && state.plane.alt < 90 ? '#ff6a55' : 'rgba(240,248,255,0.85)';
  ctx.fillText('VS ' + (vsFpm >= 0 ? '+' : '') + Math.round(vsFpm / 10) * 10, width - 56,
    height * 0.24 + height * 0.42 + 22);
}

function drawObjectiveBanner(ctx, width, state) {
  const { course, sortie } = state;
  const ring = nextRing(course);
  const passed = ringsPassed(course);
  let text;
  if (state.plane.onSurface && state.plane.airborneTime === 0) {
    text = 'Throttle up (R) — lift off and thread the gold rings';
  } else if (ring) {
    const dist = Math.hypot(ring.x - state.plane.x, ring.z - state.plane.z);
    text = `Ring ${passed + 1} of ${course.rings.length} · ${(dist / 1000).toFixed(1)} km · ${sortie.to} bound`;
  } else {
    const lane = course.lane;
    const dist = Math.hypot(lane.x - state.plane.x, lane.z - state.plane.z);
    text = `Land on the ${lane.type === 'runway' ? 'strip' : 'buoy lane'} at ${sortie.to} · ${(dist / 1000).toFixed(1)} km`;
  }
  ctx.font = '700 17px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 36;
  panel(ctx, width / 2 - w / 2, 92, w, 34, 17);
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(text, width / 2, 115);
}

function drawAshClock(ctx, width, state) {
  const remain = state.timeLeft;
  const urgent = remain < 60;
  const w = 196, h = 52, x = width - w - 16, y = 12;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = urgent ? '#ff6a55' : AMBER;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(state.front.ash > 0.3 ? 'ASH FRONT CLOSES IN' : 'DAYLIGHT LEFT', x + w / 2, y + 17);
  const mins = Math.max(0, Math.floor(remain / 60));
  const secs = Math.max(0, Math.floor(remain % 60));
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillStyle = urgent && Math.floor(state.time * 2) % 2 === 0 ? '#ff6a55' : '#ffffff';
  ctx.fillText(`${mins}:${String(secs).padStart(2, '0')}`, x + w / 2, y + 44);
}

function drawFuelHullBars(ctx, width, height, state) {
  const { plane } = state;
  const x = 16, y = 12, w = 196;
  panel(ctx, x, y, w, 52);
  const bar = (label, frac, yy, color) => {
    ctx.fillStyle = 'rgba(240,248,255,0.85)';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 12, yy + 4);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(x + 58, yy - 6, w - 72, 11, 5); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x + 58, yy - 6, Math.max(0, (w - 72) * clamp(frac, 0, 1)), 11, 5); ctx.fill();
  };
  const fuelFrac = plane.fuel / plane.fuelCap;
  const hullFrac = plane.hull / plane.hullMax;
  bar('FUEL', fuelFrac, y + 18, fuelFrac < 0.15 ? '#ff5544' : '#ffd23e');
  bar('HULL', hullFrac, y + 40, hullFrac < 0.3 ? '#ff5544' : '#7ce8a8');
  void width; void height;
}

// North-up chart: islands, ring line, lane, ash front and the aeroplane.
function drawCourseChart(ctx, width, height, state) {
  const { course, plane } = state;
  if (state.cameraMode === 'cockpit') return;
  const size = Math.min(152, width * 0.135);
  const x = width - size - 128;
  const y = height - size - 168;
  if (y < height * 0.42) return;
  panel(ctx, x, y, size, size);
  const scaleX = size / 5200;
  const scaleZ = size / (course.distance + 2200);
  const px = (wx) => x + size / 2 + wx * scaleX;
  const pz = (wz) => y + size - 12 - (wz + 700) * scaleZ;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, size, size, 8); ctx.clip();
  ctx.fillStyle = 'rgba(24,54,80,0.85)';
  ctx.fillRect(x, y, size, size);
  // Ash front band.
  if (state.front.ash > 0.15 && state.ashFrontZ !== undefined) {
    ctx.fillStyle = 'rgba(70,64,62,0.75)';
    ctx.fillRect(x, pz(state.ashFrontZ), size, size);
  }
  ctx.fillStyle = 'rgba(110,150,105,0.9)';
  for (const island of course.islands) {
    ctx.beginPath();
    ctx.ellipse(px(island.x), pz(island.z), Math.max(2, island.r * scaleX * 0.62),
      Math.max(2, island.r * scaleZ * 0.62), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(150,90,70,0.95)';
  ctx.beginPath();
  ctx.ellipse(px(course.volcano.x), pz(course.volcano.z),
    course.volcano.r * scaleX, course.volcano.r * scaleZ, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ring line.
  ctx.strokeStyle = 'rgba(255,217,138,0.65)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(px(course.start.x), pz(course.start.z));
  for (const ring of course.rings) ctx.lineTo(px(ring.x), pz(ring.z));
  ctx.lineTo(px(course.lane.x), pz(course.lane.z));
  ctx.stroke();
  for (const ring of course.rings) {
    ctx.fillStyle = ring.passed ? '#7ce8a8' : '#ffd23e';
    ctx.beginPath(); ctx.arc(px(ring.x), pz(ring.z), 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px(course.lane.x) - 2, pz(course.lane.z) - 7, 4, 14);
  // Aeroplane arrow.
  ctx.save();
  ctx.translate(px(plane.x), pz(plane.z));
  ctx.rotate(plane.heading);
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(0, -8); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CHART · N ↑', x + 8, y + 14);
}

// Bearing caret at screen centre pointing toward the next objective.
function drawGuidanceArrow(ctx, width, height, state) {
  const { course, plane } = state;
  const target = nextRing(course) || course.lane;
  const bearing = Math.atan2(target.x - plane.x, target.z - plane.z);
  let rel = bearing - plane.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const cx = width / 2, cy = height * 0.40;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rel);
  ctx.fillStyle = Math.abs(rel) < 0.12 ? 'rgba(124,232,168,0.95)' : 'rgba(255,210,62,0.9)';
  ctx.beginPath();
  ctx.moveTo(0, -46); ctx.lineTo(10, -28); ctx.lineTo(0, -34); ctx.lineTo(-10, -28);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // Flight-path marker.
  ctx.strokeStyle = 'rgba(124,232,168,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy); ctx.lineTo(cx - 13, cy);
  ctx.moveTo(cx + 13, cy); ctx.lineTo(cx + 26, cy);
  ctx.moveTo(cx, cy - 24); ctx.lineTo(cx, cy - 13);
  ctx.stroke();
}

function drawWarnings(ctx, width, height, state) {
  const { plane } = state;
  const warnings = [];
  const stallKt = stallSpeed(state.mods, plane.flaps) * KT;
  if (!plane.onSurface && plane.speed * KT < stallKt + 6) warnings.push(['STALL', '#ff5544']);
  if (plane.ashLoad > 0.55) warnings.push(['ASH IN ENGINE', '#ffb27a']);
  if (plane.fuel / plane.fuelCap < 0.12 && !plane.onSurface) warnings.push(['LOW FUEL', '#ffb27a']);
  if (!plane.onSurface && plane.alt < 70 && plane.vs < -4.5) warnings.push(['SINK RATE', '#ff5544']);
  if (state.timeLeft < 45 && state.front.ash > 0.3) warnings.push(['ASH FRONT HERE', '#ff5544']);
  if (plane.hull / plane.hullMax < 0.3) warnings.push(['HULL CRITICAL', '#ff5544']);
  ctx.textAlign = 'center';
  warnings.slice(0, 2).forEach(([text, color], i) => {
    const blink = Math.floor(state.time * 2.4) % 2 === 0;
    ctx.font = '900 30px system-ui, sans-serif';
    const w = ctx.measureText(text).width + 44;
    const y = height * 0.185 + i * 46;
    ctx.fillStyle = 'rgba(30,8,6,0.72)';
    ctx.beginPath(); ctx.roundRect(width / 2 - w / 2, y - 32, w, 42, 8); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = blink ? color : '#ffffff';
    ctx.fillText(text, width / 2, y);
  });
}

function drawPopups(ctx, width, height, state) {
  ctx.textAlign = 'center';
  for (const popup of state.popups || []) {
    const age = state.time - popup.born;
    if (age > 1.8) continue;
    const alpha = age < 1.3 ? 1 : 1 - (age - 1.3) / 0.5;
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillStyle = `rgba(255,220,110,${alpha})`;
    ctx.strokeStyle = `rgba(20,16,8,${alpha * 0.8})`;
    ctx.lineWidth = 4;
    const y = height * 0.30 - age * 42;
    ctx.strokeText(popup.text, width / 2, y);
    ctx.fillText(popup.text, width / 2, y);
  }
}

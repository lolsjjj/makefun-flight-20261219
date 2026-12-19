// ASHLINE aeroplane renderer: the rescue floatplane herself — high wing,
// twin floats on struts, spinning prop, lit cabin windows, spray off the
// step — and the cockpit panel of amber-lit instruments she is flown by.
// Chase view keeps a lit instrument strip; cockpit view gives the full panel.

import { clamp, headingDegrees, KT, FT } from './flight-physics.js';

const PAINT = {
  hull: '#e8e2d4', hullShade: '#b9b09a', stripe: '#c8432b', stripeDark: '#93301f',
  wing: '#efe8d8', wingShade: '#c9bfa6', glass: '#9fd4e8', glassLit: '#ffd98a',
  float: '#d8d0bc', floatShade: '#a89d82', metal: '#5a6068', dark: '#2c3138',
};

export function drawFloatplane(ctx, width, height, state) {
  const { plane, time, dusk } = state;
  if (state.cameraMode === 'cockpit') {
    drawCockpitNose(ctx, width, height, state);
    return;
  }
  const unit = Math.min(width, height);
  const cx = width / 2 + Math.sin(time * 1.3) * 2;
  const cy = height * 0.615 - plane.pitch * unit * 0.10;
  const span = unit * 0.60;               // wingtip to wingtip on screen
  const bank = plane.roll * 0.82;
  const buffetShake = plane.buffet > 0.25 ? Math.sin(time * 47) * plane.buffet * 2.4 : 0;

  ctx.save();
  ctx.translate(cx, cy + buffetShake);
  ctx.rotate(bank);

  // Spray roostertails off the floats when she is on the step or low.
  if (plane.spray > 0.08) drawSpray(ctx, span, plane.spray, time);

  // Twin floats, below and outboard, with struts up to the fuselage.
  for (const side of [-1, 1]) {
    const fx = side * span * 0.185;
    const fy = span * 0.205;
    ctx.strokeStyle = PAINT.metal;
    ctx.lineWidth = span * 0.012;
    ctx.beginPath();
    ctx.moveTo(side * span * 0.045, span * 0.045); ctx.lineTo(fx, fy - span * 0.02);
    ctx.moveTo(side * span * 0.045, span * 0.115); ctx.lineTo(fx, fy - span * 0.005);
    ctx.moveTo(0, span * 0.09); ctx.lineTo(fx, fy - span * 0.01);
    ctx.stroke();
    // Float body: a long torpedo seen from behind-above.
    const grad = ctx.createLinearGradient(fx - span * 0.035, 0, fx + span * 0.035, 0);
    grad.addColorStop(0, PAINT.floatShade);
    grad.addColorStop(0.45, PAINT.float);
    grad.addColorStop(1, PAINT.floatShade);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(fx, fy, span * 0.037, span * 0.105, side * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PAINT.stripe;
    ctx.beginPath();
    ctx.ellipse(fx, fy - span * 0.055, span * 0.034, span * 0.028, side * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fuselage: tapered body from tail (near, low) to nose (far, high).
  const bodyGrad = ctx.createLinearGradient(-span * 0.085, 0, span * 0.085, 0);
  bodyGrad.addColorStop(0, PAINT.hullShade);
  bodyGrad.addColorStop(0.42, PAINT.hull);
  bodyGrad.addColorStop(0.58, '#f6f0e0');
  bodyGrad.addColorStop(1, PAINT.hullShade);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -span * 0.235);                                  // nose top
  ctx.bezierCurveTo(span * 0.075, -span * 0.21, span * 0.088, -span * 0.10, span * 0.082, span * 0.02);
  ctx.bezierCurveTo(span * 0.075, span * 0.13, span * 0.045, span * 0.20, span * 0.020, span * 0.245);
  ctx.lineTo(-span * 0.020, span * 0.245);
  ctx.bezierCurveTo(-span * 0.045, span * 0.20, -span * 0.075, span * 0.13, -span * 0.082, span * 0.02);
  ctx.bezierCurveTo(-span * 0.088, -span * 0.10, -span * 0.075, -span * 0.21, 0, -span * 0.235);
  ctx.closePath();
  ctx.fill();

  // Rescue stripe down the spine.
  ctx.fillStyle = PAINT.stripe;
  ctx.beginPath();
  ctx.moveTo(-span * 0.020, -span * 0.225);
  ctx.lineTo(span * 0.020, -span * 0.225);
  ctx.lineTo(span * 0.013, span * 0.24);
  ctx.lineTo(-span * 0.013, span * 0.24);
  ctx.closePath();
  ctx.fill();

  // Cabin glazing, lit warm as the light fails.
  const glassColor = dusk > 0.45 ? PAINT.glassLit : PAINT.glass;
  ctx.fillStyle = glassColor;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * span * 0.052, -span * 0.115, span * 0.026, span * 0.052, side * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(side * span * 0.058, -span * 0.028, span * 0.023, span * 0.040, side * 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(30,40,52,0.55)';
  ctx.beginPath();
  ctx.ellipse(0, -span * 0.155, span * 0.045, span * 0.030, 0, 0, Math.PI * 2);
  ctx.fill();

  // High wing across the cabin, slight dihedral, red tips.
  const wingY = -span * 0.085;
  for (const side of [-1, 1]) {
    const tipX = side * span * 0.5;
    const tipY = wingY - span * 0.045;
    const grad = ctx.createLinearGradient(0, wingY - span * 0.05, 0, wingY + span * 0.06);
    grad.addColorStop(0, PAINT.wing);
    grad.addColorStop(1, PAINT.wingShade);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * span * 0.03, wingY - span * 0.052);
    ctx.lineTo(tipX, tipY - span * 0.020);
    ctx.quadraticCurveTo(tipX + side * span * 0.012, tipY + span * 0.012, tipX - side * span * 0.01, tipY + span * 0.030);
    ctx.lineTo(side * span * 0.03, wingY + span * 0.055);
    ctx.closePath();
    ctx.fill();
    // Red tip band and aileron line.
    ctx.fillStyle = PAINT.stripe;
    ctx.beginPath();
    ctx.moveTo(side * span * 0.435, wingY - span * 0.062);
    ctx.lineTo(tipX, tipY - span * 0.020);
    ctx.quadraticCurveTo(tipX + side * span * 0.012, tipY + span * 0.012, tipX - side * span * 0.01, tipY + span * 0.030);
    ctx.lineTo(side * span * 0.435, wingY + span * 0.012);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,80,60,0.45)';
    ctx.lineWidth = Math.max(1, span * 0.003);
    ctx.beginPath();
    ctx.moveTo(side * span * 0.16, wingY + span * 0.028);
    ctx.lineTo(side * span * 0.46, wingY - span * 0.018);
    ctx.stroke();
    // Wing strut down to the float.
    ctx.strokeStyle = PAINT.metal;
    ctx.lineWidth = span * 0.009;
    ctx.beginPath();
    ctx.moveTo(side * span * 0.30, wingY + span * 0.01);
    ctx.lineTo(side * span * 0.10, span * 0.14);
    ctx.stroke();
    // Navigation light: red left, green right, strobing.
    const strobe = (time * 1.4 + (side < 0 ? 0 : 0.5)) % 1 < 0.09;
    ctx.fillStyle = side < 0 ? '#ff4444' : '#33dd77';
    ctx.beginPath(); ctx.arc(tipX, tipY + span * 0.006, span * (strobe ? 0.013 : 0.008), 0, Math.PI * 2); ctx.fill();
    if (strobe || dusk > 0.4) {
      ctx.fillStyle = side < 0 ? 'rgba(255,68,68,0.25)' : 'rgba(51,221,119,0.25)';
      ctx.beginPath(); ctx.arc(tipX, tipY + span * 0.006, span * 0.032, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Tail feathers nearest the camera: fin with rescue cross, stabiliser.
  const tailY = span * 0.225;
  ctx.fillStyle = PAINT.wingShade;
  ctx.beginPath();
  ctx.moveTo(-span * 0.19, tailY + span * 0.035);
  ctx.lineTo(-span * 0.02, tailY - span * 0.01);
  ctx.lineTo(span * 0.02, tailY - span * 0.01);
  ctx.lineTo(span * 0.19, tailY + span * 0.035);
  ctx.lineTo(span * 0.175, tailY + span * 0.075);
  ctx.lineTo(-span * 0.175, tailY + span * 0.075);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PAINT.stripe;
  ctx.beginPath();
  ctx.moveTo(-span * 0.016, tailY + span * 0.06);
  ctx.lineTo(-span * 0.016, span * 0.085);
  ctx.quadraticCurveTo(0, span * 0.062, span * 0.016, span * 0.085);
  ctx.lineTo(span * 0.016, tailY + span * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  const crossS = span * 0.020, crossY = span * 0.125;
  ctx.fillRect(-crossS * 0.32, crossY - crossS, crossS * 0.64, crossS * 2);
  ctx.fillRect(-crossS, crossY - crossS * 0.32, crossS * 2, crossS * 0.64);
  // Tail beacon.
  if ((time * 1.1) % 1 < 0.12) {
    ctx.fillStyle = 'rgba(255,60,60,0.9)';
    ctx.beginPath(); ctx.arc(0, tailY + span * 0.055, span * 0.010, 0, Math.PI * 2); ctx.fill();
  }

  // Propeller blur at the nose, ahead of the wing.
  drawPropBlur(ctx, 0, -span * 0.245, span * 0.165, plane.throttle, time);
  ctx.fillStyle = PAINT.dark;
  ctx.beginPath(); ctx.ellipse(0, -span * 0.235, span * 0.030, span * 0.022, 0, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

function drawSpray(ctx, span, amount, time) {
  ctx.fillStyle = `rgba(240,248,252,${0.55 * amount})`;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 26; i++) {
      const f = i / 26;
      const x = side * span * (0.185 + f * 0.10) + Math.sin(time * 31 + i * 2.4) * span * 0.012;
      const y = span * (0.24 + f * 0.17) - Math.sin(f * Math.PI) * span * 0.05;
      const r = span * (0.008 + f * 0.030) * amount;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawPropBlur(ctx, x, y, radius, throttle, time) {
  const alpha = 0.07 + throttle * 0.15;
  const grad = ctx.createRadialGradient(x, y, radius * 0.08, x, y, radius);
  grad.addColorStop(0, `rgba(40,44,52,${alpha * 0.4})`);
  grad.addColorStop(0.82, `rgba(40,44,52,${alpha})`);
  grad.addColorStop(0.97, `rgba(230,225,205,${alpha * 1.5})`);
  grad.addColorStop(1, 'rgba(230,225,205,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(x, y, radius, radius * 0.96, 0, 0, Math.PI * 2); ctx.fill();
  // Two ghost blades sweeping.
  ctx.strokeStyle = `rgba(30,34,40,${0.16 + throttle * 0.2})`;
  ctx.lineWidth = radius * 0.09;
  for (let i = 0; i < 2; i++) {
    const a = time * (14 + throttle * 46) + i * Math.PI;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * radius * 0.92, y - Math.sin(a) * radius * 0.88);
    ctx.lineTo(x + Math.cos(a) * radius * 0.92, y + Math.sin(a) * radius * 0.88);
    ctx.stroke();
  }
}

function drawCockpitNose(ctx, width, height, state) {
  const { plane, time } = state;
  const unit = Math.min(width, height);
  const cx = width / 2;
  const noseY = height * 0.66 - plane.pitch * unit * 0.12;
  ctx.save();
  ctx.translate(cx, noseY);
  ctx.rotate(plane.roll * 0.25);
  // Cowling top stretching away.
  const grad = ctx.createLinearGradient(-unit * 0.16, 0, unit * 0.16, 0);
  grad.addColorStop(0, PAINT.hullShade);
  grad.addColorStop(0.5, PAINT.hull);
  grad.addColorStop(1, PAINT.hullShade);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-unit * 0.035, -unit * 0.20);
  ctx.lineTo(unit * 0.035, -unit * 0.20);
  ctx.lineTo(unit * 0.17, unit * 0.16);
  ctx.lineTo(-unit * 0.17, unit * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PAINT.stripe;
  ctx.fillRect(-unit * 0.012, -unit * 0.20, unit * 0.024, unit * 0.36);
  drawPropBlur(ctx, 0, -unit * 0.215, unit * 0.30, plane.throttle, time);
  ctx.restore();
  // Window pillars.
  ctx.fillStyle = 'rgba(24,28,34,0.92)';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(width * 0.055, 0); ctx.lineTo(width * 0.16, height * 0.72); ctx.lineTo(0, height * 0.72);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(width, 0); ctx.lineTo(width * 0.945, 0); ctx.lineTo(width * 0.84, height * 0.72); ctx.lineTo(width, height * 0.72);
  ctx.closePath(); ctx.fill();
}

// The lit instrument panel. In chase view it is a strip along the bottom;
// in cockpit view it fills the lower third like the real thing.
export function drawInstrumentPanel(ctx, width, height, state) {
  const { plane, mods } = state;
  const cockpit = state.cameraMode === 'cockpit';
  const panelH = cockpit ? height * 0.30 : height * 0.155;
  const top = height - panelH;
  const grad = ctx.createLinearGradient(0, top, 0, height);
  grad.addColorStop(0, 'rgba(34,38,46,0.97)');
  grad.addColorStop(0.12, 'rgba(24,27,34,0.97)');
  grad.addColorStop(1, 'rgba(14,16,22,0.98)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, top + panelH * 0.22);
  ctx.quadraticCurveTo(width / 2, top - panelH * 0.10, width, top + panelH * 0.22);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,96,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, top + panelH * 0.22);
  ctx.quadraticCurveTo(width / 2, top - panelH * 0.10, width, top + panelH * 0.22);
  ctx.stroke();

  const r = panelH * 0.36;
  const cy = top + panelH * 0.56;
  const spread = Math.min(width * 0.115, r * 2.5);
  const cx = width / 2;
  const speedKt = plane.speed * KT;
  const altFt = plane.alt * FT;

  drawAttitudeIndicator(ctx, cx, cy, r * 1.12, plane);
  drawDialGauge(ctx, cx - spread, cy, r, 'AIRSPEED', 'kt', speedKt, 0, 180, speedKt < 62 ? '#ff5544' : '#ffd98a');
  drawDialGauge(ctx, cx + spread, cy, r, 'ALTIMETER', 'ft', altFt % 1000, 0, 1000, '#ffd98a',
    Math.round(altFt));
  drawDialGauge(ctx, cx - spread * 2, cy, r * 0.92, 'HEADING', '°', headingDegrees(plane), 0, 360, '#9fe8c8');
  drawDialGauge(ctx, cx + spread * 2, cy, r * 0.92, 'VERT SPEED', 'fpm', clamp(plane.vs * FT * 60, -2000, 2000), -2000, 2000, '#9fd4e8');
  if (width > 900) {
    drawDialGauge(ctx, cx - spread * 3, cy, r * 0.85, 'FUEL', 'L', plane.fuel, 0, plane.fuelCap,
      plane.fuel / plane.fuelCap < 0.15 ? '#ff5544' : '#ffd98a');
    drawDialGauge(ctx, cx + spread * 3, cy, r * 0.85, mods.radAlt ? 'RADAR ALT' : 'HULL', mods.radAlt ? 'ft' : '%',
      mods.radAlt ? altFt : (plane.hull / plane.hullMax) * 100, 0, mods.radAlt ? 2000 : 100, '#ffb27a');
  }

  // Throttle quadrant on the right of the panel.
  const qx = width - Math.max(54, width * 0.055);
  const qTop = top + panelH * 0.18, qBot = height - panelH * 0.14;
  ctx.strokeStyle = 'rgba(255,217,138,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(qx, qTop); ctx.lineTo(qx, qBot); ctx.stroke();
  const leverY = qBot - plane.throttle * (qBot - qTop);
  ctx.fillStyle = '#c8432b';
  ctx.beginPath(); ctx.arc(qx, leverY, panelH * 0.085, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,230,190,0.9)';
  ctx.font = `600 ${Math.max(9, panelH * 0.11)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('THR', qx, qTop - 4);
  ctx.fillText(Math.round(plane.throttle * 100) + '%', qx, qBot + panelH * 0.13);

  // Flap lever state, left side.
  const fx = Math.max(54, width * 0.055);
  ctx.fillStyle = plane.flaps ? '#9fe8c8' : 'rgba(255,230,190,0.55)';
  ctx.font = `700 ${Math.max(10, panelH * 0.13)}px system-ui, sans-serif`;
  ctx.fillText(plane.flaps ? 'FLAPS ▼' : 'FLAPS —', fx, cy);
  ctx.fillStyle = 'rgba(255,230,190,0.75)';
  ctx.font = `600 ${Math.max(9, panelH * 0.11)}px system-ui, sans-serif`;
  ctx.fillText(plane.onSurface ? (plane.surface === 'water' ? 'ON WATER' : 'ON STRIP') : 'AIRBORNE', fx, cy + panelH * 0.22);
}

function drawAttitudeIndicator(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * r * 1.5;
  ctx.fillStyle = '#3d7ab8';
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-r * 1.6, pitchPx - 1, r * 3.2, 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.4;
  for (const deg of [-20, -10, 10, 20]) {
    const yy = pitchPx - deg * r * 0.026;
    const w = deg % 20 === 0 ? r * 0.42 : r * 0.26;
    ctx.beginPath(); ctx.moveTo(-w, yy); ctx.lineTo(w, yy); ctx.stroke();
  }
  ctx.restore();
  // Fixed aeroplane symbol.
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = Math.max(2, r * 0.07);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.18, y); ctx.lineTo(x - r * 0.18, y + r * 0.14);
  ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.18, y); ctx.lineTo(x + r * 0.18, y + r * 0.14);
  ctx.stroke();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.arc(x, y, r * 0.06, 0, Math.PI * 2); ctx.fill();
  drawBezel(ctx, x, y, r, 'ATTITUDE');
}

function drawDialGauge(ctx, x, y, r, label, unit, value, min, max, needleColor, digital) {
  ctx.fillStyle = '#10131a';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  const frac = clamp((value - min) / (max - min), 0, 1);
  const startA = Math.PI * 0.75, sweep = Math.PI * 1.5;
  ctx.strokeStyle = 'rgba(255,230,190,0.85)';
  for (let i = 0; i <= 10; i++) {
    const a = startA + (i / 10) * sweep;
    const inner = i % 5 === 0 ? r * 0.72 : r * 0.80;
    ctx.lineWidth = i % 5 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
    ctx.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9);
    ctx.stroke();
  }
  const na = startA + frac * sweep;
  ctx.strokeStyle = needleColor;
  ctx.lineWidth = Math.max(2, r * 0.07);
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(na) * r * 0.16, y - Math.sin(na) * r * 0.16);
  ctx.lineTo(x + Math.cos(na) * r * 0.82, y + Math.sin(na) * r * 0.82);
  ctx.stroke();
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath(); ctx.arc(x, y, r * 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,230,190,0.95)';
  ctx.font = `700 ${Math.max(10, r * 0.34)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const shown = digital !== undefined ? String(digital) : String(Math.round(value));
  ctx.fillText(shown, x, y + r * 0.52);
  ctx.font = `600 ${Math.max(7, r * 0.20)}px system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(255,230,190,0.6)';
  ctx.fillText(unit, x, y + r * 0.72);
  drawBezel(ctx, x, y, r, label);
}

function drawBezel(ctx, x, y, r, label) {
  ctx.strokeStyle = 'rgba(255,196,96,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,217,138,0.9)';
  ctx.font = `700 ${Math.max(7, r * 0.19)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y - r - Math.max(3, r * 0.1));
}

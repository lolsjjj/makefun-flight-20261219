// ASHLINE screens: title, the 12-sortie board, the 24-refit hangar, leg
// briefings, the landing debrief with its graded breakdown, the feat wall
// and the how-to-fly card. Each draw fills screenRegions with clickable
// rectangles; the main loop turns clicks and keys into actions.

import { SORTIES, WEATHER_FRONTS } from './data-sorties.js';
import { REFITS, FEATS } from './data-refits.js';

export const screenRegions = [];

const INK = '#f2f6fb';
const AMBER = '#ffd98a';
const GOLD = '#ffd23e';
const PANEL = 'rgba(10,17,28,0.92)';
const CARD = 'rgba(22,34,50,0.88)';
const CARD_EDGE = 'rgba(255,217,138,0.30)';

function region(x, y, w, h, action, data) {
  screenRegions.push({ x, y, w, h, action, data });
}

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || PANEL;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = CARD_EDGE; ctx.lineWidth = 1.2; ctx.stroke();
}

function button(ctx, x, y, w, h, label, action, data, primary) {
  ctx.fillStyle = primary ? '#c8432b' : 'rgba(34,52,74,0.95)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = primary ? '#ffb27a' : CARD_EDGE;
  ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.min(20, h * 0.42)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + Math.min(7, h * 0.15));
  region(x, y, w, h, action, data);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word; yy += lineHeight;
    } else line = trial;
  }
  if (line) { ctx.fillText(line, x, yy); yy += lineHeight; }
  return yy;
}

function starsText(count, max) {
  return '★'.repeat(count) + '☆'.repeat(Math.max(0, max - count));
}

export function drawTitleScreen(ctx, width, height, app) {
  screenRegions.length = 0;
  const panelW = Math.min(560, width * 0.46);
  const x = width * 0.045, y = height * 0.07, h = height * 0.86;
  panel(ctx, x, y, panelW, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = `900 ${Math.min(84, panelW * 0.17)}px system-ui, sans-serif`;
  ctx.fillText('ASHLINE', x + 34, y + 92);
  ctx.fillStyle = AMBER;
  ctx.font = '700 19px system-ui, sans-serif';
  wrapText(ctx, 'Fly the last rescue floatplane down Alaska’s Aleutian chain before volcanic ash closes the sky.',
    x + 36, y + 128, panelW - 70, 26);
  ctx.fillStyle = INK;
  ctx.font = '600 16.5px system-ui, sans-serif';
  const density = '12 sorties · 24 legs · 24 refits · 24 feats · 5 weather fronts · graded landings';
  wrapText(ctx, density, x + 36, y + 196, panelW - 70, 24);

  const save = app.save;
  const totalStars = Object.values(save.stars).reduce((a, b) => a + b, 0);
  ctx.fillStyle = 'rgba(240,248,255,0.85)';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText(`Credits ${save.credits} · Stars ${totalStars}/72 · Feats ${save.feats.length}/24 · Refits ${save.owned.length}/24`,
    x + 36, y + 248);

  const bw = panelW - 72, bh = 54;
  let by = y + 278;
  button(ctx, x + 36, by, bw, bh, '✈  FLY THE SORTIES', 'sorties', null, true); by += bh + 14;
  button(ctx, x + 36, by, bw, bh, '🔧  HANGAR — 24 REFITS', 'hangar'); by += bh + 14;
  button(ctx, x + 36, by, bw, bh, '🏅  FEAT WALL — 24 FEATS', 'feats'); by += bh + 14;
  button(ctx, x + 36, by, bw, bh, '？  HOW TO FLY', 'help'); by += bh + 22;
  ctx.fillStyle = 'rgba(240,248,255,0.72)';
  ctx.font = '500 13.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  wrapText(ctx, 'Keys: ↑↓ pitch · ←→ bank · R/F throttle · Space brake · G flaps · C cockpit · P pause. Mouse and touch steer too.',
    x + 36, by + 8, panelW - 70, 20);
}

export function drawSortieSelect(ctx, width, height, app) {
  screenRegions.length = 0;
  ctx.fillStyle = 'rgba(8,13,22,0.72)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText('SORTIE BOARD', 36, 58);
  ctx.fillStyle = AMBER;
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('12 sorties west along the chain — two legs each. The ash is coming; pick who flies first.', 38, 86);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(`Credits ${app.save.credits}`, width - 36, 58);
  button(ctx, width - 196, 70, 160, 40, '← TITLE', 'title');

  const cols = 4, rows = 3;
  const margin = 30, gap = 14, top = 126;
  const cardW = (width - margin * 2 - gap * (cols - 1)) / cols;
  const cardH = (height - top - 26 - gap * (rows - 1)) / rows;
  SORTIES.forEach((sortie, i) => {
    const cx = margin + (i % cols) * (cardW + gap);
    const cy = top + Math.floor(i / cols) * (cardH + gap);
    const unlocked = isSortieUnlocked(app.save, sortie.id);
    const done = app.save.completed.includes(sortie.id);
    panel(ctx, cx, cy, cardW, cardH, done ? 'rgba(26,52,44,0.92)' : CARD);
    ctx.textAlign = 'left';
    ctx.fillStyle = unlocked ? GOLD : 'rgba(200,208,220,0.5)';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText(String(sortie.id).padStart(2, '0'), cx + 14, cy + 26);
    ctx.fillStyle = unlocked ? '#ffffff' : 'rgba(200,208,220,0.55)';
    ctx.font = `800 ${Math.min(20, cardW * 0.075)}px system-ui, sans-serif`;
    ctx.fillText(sortie.name, cx + 48, cy + 27);
    ctx.font = '600 13.5px system-ui, sans-serif';
    ctx.fillStyle = AMBER;
    ctx.fillText(`${sortie.from} → ${sortie.to}`, cx + 14, cy + 50);
    ctx.fillStyle = 'rgba(240,248,255,0.82)';
    ctx.font = '500 12.5px system-ui, sans-serif';
    wrapText(ctx, sortie.cargo, cx + 14, cy + 70, cardW - 28, 16);
    const front = WEATHER_FRONTS[Math.max(sortie.legs[0].front, sortie.legs[1].front)];
    const stars = (app.save.stars[sortie.id + '-0'] || 0) + (app.save.stars[sortie.id + '-1'] || 0);
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillStyle = front.ash > 0.4 ? '#ffb27a' : 'rgba(159,212,232,0.95)';
    ctx.fillText(`${front.name} · ${sortie.pay} cr`, cx + 14, cy + cardH - 34);
    ctx.fillStyle = GOLD;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(unlocked ? starsText(stars, 6) : '🔒 fly the sortie before', cx + 14, cy + cardH - 12);
    if (unlocked) region(cx, cy, cardW, cardH, 'briefing', { sortieId: sortie.id, legIndex: 0 });
  });
}

export function isSortieUnlocked(save, sortieId) {
  return sortieId <= 3 || save.completed.includes(sortieId - 1) || save.completed.includes(sortieId);
}

export function drawRefitHangar(ctx, width, height, app) {
  screenRegions.length = 0;
  ctx.fillStyle = 'rgba(8,13,22,0.78)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText('HANGAR', 36, 58);
  ctx.fillStyle = AMBER;
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('24 refits, every one a real change to how she flies. Bought once, fitted for good.', 38, 86);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText(`Credits ${app.save.credits} · Fitted ${app.save.owned.length}/24`, width - 36, 58);
  button(ctx, width - 196, 70, 160, 40, '← BACK', app.hangarReturn || 'title');

  const cols = 4, rows = 6;
  const margin = 30, gap = 10, top = 124;
  const cardW = (width - margin * 2 - gap * (cols - 1)) / cols;
  const cardH = (height - top - 20 - gap * (rows - 1)) / rows;
  REFITS.forEach((item, i) => {
    const cx = margin + (i % cols) * (cardW + gap);
    const cy = top + Math.floor(i / cols) * (cardH + gap);
    const owned = app.save.owned.includes(item.id);
    const afford = app.save.credits >= item.cost;
    panel(ctx, cx, cy, cardW, cardH, owned ? 'rgba(26,52,44,0.92)' : CARD);
    ctx.textAlign = 'left';
    ctx.fillStyle = AMBER;
    ctx.font = '800 10.5px system-ui, sans-serif';
    ctx.fillText(item.category.toUpperCase(), cx + 12, cy + 18);
    ctx.textAlign = 'right';
    ctx.fillStyle = owned ? '#7ce8a8' : afford ? GOLD : 'rgba(200,208,220,0.55)';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(owned ? '✓ FITTED' : item.cost + ' cr', cx + cardW - 12, cy + 18);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.min(15.5, cardW * 0.058)}px system-ui, sans-serif`;
    ctx.fillText(item.name, cx + 12, cy + 39);
    ctx.fillStyle = 'rgba(240,248,255,0.78)';
    ctx.font = '500 12px system-ui, sans-serif';
    wrapText(ctx, item.blurb, cx + 12, cy + 57, cardW - 24, 15);
    if (!owned && afford) region(cx, cy, cardW, cardH, 'buy', { refitId: item.id });
  });
}

export function drawBriefing(ctx, width, height, app) {
  screenRegions.length = 0;
  const sortie = app.sortie;
  const leg = sortie.legs[app.legIndex];
  const front = WEATHER_FRONTS[leg.front];
  const w = Math.min(720, width * 0.62), h = Math.min(560, height * 0.82);
  const x = width / 2 - w / 2, y = height / 2 - h / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = AMBER;
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText(`SORTIE ${sortie.id} · LEG ${app.legIndex + 1} OF 2 · ${leg.name.toUpperCase()}`, x + 34, y + 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText(sortie.name, x + 34, y + 88);
  ctx.fillStyle = GOLD;
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(`${sortie.from} → ${sortie.to} · ${sortie.cargo}`, x + 34, y + 120);
  ctx.fillStyle = 'rgba(240,248,255,0.9)';
  ctx.font = '500 16.5px system-ui, sans-serif';
  let yy = wrapText(ctx, sortie.brief, x + 34, y + 156, w - 68, 24);

  yy += 12;
  const facts = [
    ['Guide rings', String(leg.rings)],
    ['Course', (leg.distance / 1000).toFixed(1) + ' km'],
    ['Weather', front.name],
    ['Wind', `${leg.windKt} kt from ${String(leg.windFrom).padStart(3, '0')}°`],
    ['Landing', leg.lane === 'runway' ? 'Hill strip' : 'Buoy lane'],
    ['Ash clock', leg.minutes + ':00'],
    ['Pay', sortie.pay + ' cr'],
    ['Best', starsText(app.save.stars[sortie.id + '-' + app.legIndex] || 0, 3)],
  ];
  const colW = (w - 68) / 4;
  facts.forEach(([label, value], i) => {
    const fx = x + 34 + (i % 4) * colW;
    const fy = yy + Math.floor(i / 4) * 58;
    ctx.fillStyle = 'rgba(255,217,138,0.75)';
    ctx.font = '700 11.5px system-ui, sans-serif';
    ctx.fillText(label.toUpperCase(), fx, fy);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(value, fx, fy + 24);
  });
  yy += 128;
  ctx.fillStyle = 'rgba(240,248,255,0.78)';
  ctx.font = '500 14.5px system-ui, sans-serif';
  yy = wrapText(ctx, 'Fly: ↑↓ pitch · ←→ bank to turn · R/F throttle · G flaps · Space brake. Thread every gold ring, then land slow, level and on the centreline.',
    x + 34, yy, w - 68, 21);
  button(ctx, x + 34, y + h - 78, w - 220, 54, '✈  TAKE OFF', 'fly', null, true);
  button(ctx, x + w - 170, y + h - 78, 136, 54, '← BOARD', 'sorties');
}

export function drawDebrief(ctx, width, height, app) {
  screenRegions.length = 0;
  const result = app.result;
  const w = Math.min(760, width * 0.66), h = Math.min(620, height * 0.88);
  const x = width / 2 - w / 2, y = height / 2 - h / 2;
  panel(ctx, x, y, w, h);
  const gradeColor = { S: GOLD, A: '#7ce8a8', B: '#9fd4e8', C: '#ffb27a', D: '#ff9a7a', CRASH: '#ff5544' }[result.grade];
  ctx.textAlign = 'left';
  ctx.fillStyle = AMBER;
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText(`DEBRIEF · ${app.sortie.name.toUpperCase()} · LEG ${app.legIndex + 1} · ${app.sortie.to.toUpperCase()}`,
    x + 34, y + 42);
  ctx.fillStyle = gradeColor;
  ctx.font = '900 104px system-ui, sans-serif';
  ctx.fillText(result.grade, x + 30, y + 148);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px system-ui, sans-serif';
  wrapText(ctx, result.verdict, x + 210, y + 84, w - 250, 27);
  ctx.fillStyle = GOLD;
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(starsText(result.stars, 3) + `   ${result.totalScore} pts   +${result.credits} cr`, x + 210, y + 150);

  let yy = y + 196;
  ctx.font = '600 15.5px system-ui, sans-serif';
  for (const line of result.lines) {
    ctx.fillStyle = 'rgba(240,248,255,0.88)';
    ctx.textAlign = 'left';
    ctx.fillText(line.label, x + 34, yy);
    ctx.fillStyle = 'rgba(240,248,255,0.65)';
    ctx.fillText(line.value, x + w * 0.52, yy);
    ctx.textAlign = 'right';
    ctx.fillStyle = line.points >= 0 ? '#7ce8a8' : '#ff9a7a';
    ctx.fillText((line.points >= 0 ? '+' : '') + line.points, x + w - 34, yy);
    yy += 25;
  }
  if (result.newFeats.length > 0) {
    yy += 8;
    ctx.textAlign = 'left';
    ctx.fillStyle = GOLD;
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText('🏅 Feat' + (result.newFeats.length > 1 ? 's' : '') + ' earned: '
      + result.newFeats.map((f) => f.name).join(' · '), x + 34, yy);
    yy += 28;
  }
  const bw = (w - 68 - 24) / 3;
  const by = y + h - 76;
  if (result.hasNextLeg) {
    button(ctx, x + 34, by, bw, 52, 'NEXT LEG →', 'next-leg', null, true);
  } else {
    button(ctx, x + 34, by, bw, 52, 'SORTIE BOARD', 'sorties', null, true);
  }
  button(ctx, x + 34 + bw + 12, by, bw, 52, 'REFIT HANGAR', 'hangar');
  button(ctx, x + 34 + (bw + 12) * 2, by, bw, 52, 'FLY IT AGAIN', 'briefing',
    { sortieId: app.sortie.id, legIndex: app.legIndex });
}

export function drawFeatWall(ctx, width, height, app) {
  screenRegions.length = 0;
  ctx.fillStyle = 'rgba(8,13,22,0.8)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText('FEAT WALL', 36, 58);
  ctx.fillStyle = AMBER;
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText(`24 feats, earned by flying. You hold ${app.save.feats.length}.`, 38, 86);
  button(ctx, width - 196, 36, 160, 44, '← TITLE', 'title');
  const cols = 4, rows = 6;
  const margin = 30, gap = 10, top = 112;
  const cardW = (width - margin * 2 - gap * (cols - 1)) / cols;
  const cardH = (height - top - 20 - gap * (rows - 1)) / rows;
  FEATS.forEach((feat, i) => {
    const cx = margin + (i % cols) * (cardW + gap);
    const cy = top + Math.floor(i / cols) * (cardH + gap);
    const earned = app.save.feats.includes(feat.id);
    panel(ctx, cx, cy, cardW, cardH, earned ? 'rgba(64,52,20,0.92)' : CARD);
    ctx.textAlign = 'left';
    ctx.fillStyle = earned ? GOLD : 'rgba(200,208,220,0.6)';
    ctx.font = '800 15.5px system-ui, sans-serif';
    ctx.fillText((earned ? '🏅 ' : '○ ') + feat.name, cx + 12, cy + 27);
    ctx.fillStyle = 'rgba(240,248,255,0.78)';
    ctx.font = '500 12.5px system-ui, sans-serif';
    wrapText(ctx, feat.desc, cx + 12, cy + 48, cardW - 24, 16);
  });
}

export function drawHelpCard(ctx, width, height) {
  screenRegions.length = 0;
  const w = Math.min(680, width * 0.6), h = Math.min(580, height * 0.86);
  const x = width / 2 - w / 2, y = height / 2 - h / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('HOW TO FLY HER', x + 34, y + 54);
  const rows = [
    ['↑ / W · ↓ / S', 'Pitch — climb bleeds speed, dive buys it back'],
    ['← → / A D', 'Bank — the bank is what turns the aeroplane'],
    ['R / F (or Shift/Ctrl)', 'Throttle up / down'],
    ['G', 'Flaps — slower stall, more drag, for landing'],
    ['Space', 'Brake on the water, slip in the air'],
    ['C', 'Chase view ⇄ cockpit view'],
    ['P / Esc', 'Pause'],
    ['Mouse / touch drag', 'Steer pitch and bank; wheel works throttle'],
  ];
  let yy = y + 96;
  ctx.font = '600 15.5px system-ui, sans-serif';
  for (const [key, what] of rows) {
    ctx.fillStyle = AMBER;
    ctx.fillText(key, x + 34, yy);
    ctx.fillStyle = 'rgba(240,248,255,0.9)';
    ctx.fillText(what, x + 238, yy);
    yy += 30;
  }
  yy += 10;
  ctx.fillStyle = 'rgba(240,248,255,0.88)';
  ctx.font = '500 15px system-ui, sans-serif';
  yy = wrapText(ctx, 'Take off: full throttle, let her get on the step, ease back at 65 kt. Thread the gold rings for score, mind the ash clock and the fuel, then land slow, wings level, on the centreline. Sink rate, speed, centreline and heading all grade the touchdown S to D.',
    x + 34, yy, w - 68, 22);
  button(ctx, x + 34, y + h - 74, w - 68, 52, '← BACK', 'title', null, true);
}

export function drawPauseCard(ctx, width, height) {
  screenRegions.length = 0;
  ctx.fillStyle = 'rgba(6,10,18,0.55)';
  ctx.fillRect(0, 0, width, height);
  const w = 380, h = 320;
  const x = width / 2 - w / 2, y = height / 2 - h / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = '900 36px system-ui, sans-serif';
  ctx.fillText('PAUSED', width / 2, y + 64);
  button(ctx, x + 40, y + 96, w - 80, 52, '▶ RESUME', 'resume', null, true);
  button(ctx, x + 40, y + 162, w - 80, 52, '↺ RESTART LEG', 'restart-leg');
  button(ctx, x + 40, y + 228, w - 80, 52, 'ABANDON TO BOARD', 'sorties');
}

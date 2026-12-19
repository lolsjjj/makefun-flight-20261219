// ASHLINE flight model: a floatplane you fly by throttle and turn discipline.
// Speed is energy: climb bleeds it, dive buys it back, the stall drops the
// nose and shakes the airframe, gusts roll you, ash chokes the engine and
// the water itself is a runway with drag, spray and a step to get on.
// Units are metres, seconds and radians; the HUD converts for the pilot.

export const GRAVITY = 9.81;
export const BASE_STALL_SPEED = 27;      // m/s, clean wing, sea level
export const MAX_SPEED = 92;             // m/s, never-exceed in a dive
export const FUEL_BASE_LITRES = 320;

export function stallSpeed(mods, flapsDown) {
  let stall = BASE_STALL_SPEED * mods.stall;
  if (flapsDown) stall *= 0.86 * mods.flapStall;
  return stall;
}

export function createPlane(mods, start) {
  return {
    x: start.x, z: start.z, alt: 0,
    heading: start.heading, pitch: 0, roll: 0,
    speed: 0, throttle: 0, vs: 0,
    fuel: FUEL_BASE_LITRES * mods.fuelCap,
    fuelCap: FUEL_BASE_LITRES * mods.fuelCap,
    hull: 100 * mods.hull, hullMax: 100 * mods.hull,
    flaps: false, onSurface: true, surface: 'water',
    buffet: 0, ashLoad: 0, engineHealth: 1,
    airborneTime: 0, distanceFlown: 0, maxAlt: 0, maxSpeed: 0,
    bounces: 0, dead: false, landed: false, crashed: false,
    touchdown: null, spray: 0,
  };
}

// env: { windFromRad, windSpeed (m/s), gust (0..1), ash (0..1), time }
export function stepFlight(plane, input, dt, env, mods) {
  const events = [];
  if (plane.dead) return events;
  const stall = stallSpeed(mods, plane.flaps);
  const airborne = !plane.onSurface;

  // --- controls -----------------------------------------------------------
  plane.throttle = clamp(plane.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (plane.fuel <= 0) plane.throttle = 0;

  const authority = clamp(plane.speed / 45, 0.25, 1.15);
  if (airborne || plane.speed > stall * 0.8) {
    plane.pitch = clamp(plane.pitch + input.pitch * dt * 0.55 * authority, -0.52, 0.46);
    plane.roll = clamp(plane.roll + input.roll * dt * 1.7 * authority, -1.05, 1.05);
  } else {
    // On the step: keep her straight, pitch only to rotate.
    plane.pitch = clamp(plane.pitch + input.pitch * dt * 0.3, -0.05, 0.30);
    plane.roll *= Math.max(0, 1 - dt * 3);
    plane.heading += input.roll * dt * 0.35 * mods.waterTurn * clamp(plane.speed / 20, 0, 1);
  }
  if (Math.abs(input.roll) < 0.05 && airborne) {
    plane.roll *= Math.max(0, 1 - dt * 0.55); // dihedral wants wings level
  }

  // --- gusts and shear ------------------------------------------------------
  const t = env.time;
  const gustRoll = Math.sin(t * 1.7 + plane.x * 0.002) * Math.sin(t * 0.63 + 2.1);
  const gustPitch = Math.sin(t * 2.3 + plane.z * 0.0016) * Math.cos(t * 0.81);
  if (airborne) {
    plane.roll = clamp(plane.roll + gustRoll * env.gust * mods.gustResist * dt * 0.85, -1.2, 1.2);
    plane.pitch = clamp(plane.pitch + gustPitch * env.gust * mods.gustResist * dt * 0.16, -0.58, 0.52);
  }

  // --- energy: thrust, drag, gravity along the flight path -----------------
  const ashChoke = 1 - plane.ashLoad * 0.45;
  const thrustAccel = plane.throttle * 13.5 * mods.thrust * ashChoke * plane.engineHealth;
  const flapDrag = plane.flaps ? 1.35 : 1;
  const dragAccel = 0.0021 * mods.drag * flapDrag * plane.speed * plane.speed;
  const gravityAccel = -GRAVITY * Math.sin(plane.pitch) * (airborne ? 0.92 : 0);
  let accel = thrustAccel - dragAccel + gravityAccel;

  if (plane.onSurface) {
    // Hull drag peaks at the hump, then she gets on the step and frees up.
    const hump = Math.exp(-Math.pow((plane.speed - 14) / 7, 2));
    accel -= (2.6 * hump + 0.55) * mods.waterDrag * (plane.surface === 'water' ? 1 : 0.35);
    if (input.brake) accel -= 4.5 * mods.brake;
  } else if (input.brake) {
    accel -= 1.6; // speed brake / slip
  }
  plane.speed = clamp(plane.speed + accel * dt, 0, MAX_SPEED);
  plane.maxSpeed = Math.max(plane.maxSpeed, plane.speed);

  // --- turn: bank is what turns her -----------------------------------------
  if (airborne) {
    const turnRate = (GRAVITY * Math.tan(clamp(plane.roll, -1, 1)) / Math.max(plane.speed, 24)) * mods.turn;
    plane.heading = wrapAngle(plane.heading + turnRate * dt);
  }

  // --- lift, stall, vertical speed ------------------------------------------
  const liftRatio = plane.speed / stall;
  plane.buffet = airborne ? clamp(1.25 - liftRatio, 0, 1) : 0;
  if (airborne && liftRatio < 1) {
    plane.pitch = clamp(plane.pitch - dt * 0.5 * (1 - liftRatio + 0.3), -0.58, 0.52);
    events.push('stall');
  }
  const climbFactor = mods.climb;
  let vs = plane.speed * Math.sin(plane.pitch) * climbFactor;
  if (airborne && liftRatio < 1.12) vs -= (1.12 - liftRatio) * 15; // mushing sink
  if (airborne) vs += Math.sin(t * 0.9 + plane.x * 0.001) * env.gust * 1.6; // thermal / rotor
  // Ground effect: the wing cushions on its own air in the last metres,
  // which is what makes a floatplane flare feel like settling onto glass.
  if (airborne && plane.alt < 10 && vs < 0) {
    vs *= 0.45 + (plane.alt / 10) * 0.55;
  }
  plane.vs = plane.onSurface ? 0 : vs;

  // --- integrate position with wind drift ------------------------------------
  const groundSpeed = plane.speed * Math.cos(plane.pitch);
  const windX = -Math.sin(env.windFromRad) * env.windSpeed;
  const windZ = -Math.cos(env.windFromRad) * env.windSpeed;
  const drift = plane.onSurface ? 0.25 : 1;
  plane.x += (Math.sin(plane.heading) * groundSpeed + windX * drift) * dt;
  plane.z += (Math.cos(plane.heading) * groundSpeed + windZ * drift) * dt;
  plane.distanceFlown += groundSpeed * dt;
  if (!plane.onSurface) {
    plane.alt += plane.vs * dt;
    plane.airborneTime += dt;
    plane.maxAlt = Math.max(plane.maxAlt, plane.alt);
  }
  plane.spray = plane.onSurface && plane.surface === 'water'
    ? clamp(plane.speed / 30, 0, 1) : clamp(1 - plane.alt / 6, 0, 1) * clamp(plane.speed / 40, 0, 1);

  // --- lift-off ---------------------------------------------------------------
  if (plane.onSurface && plane.speed > stall * 1.04 && plane.pitch > 0.055) {
    plane.onSurface = false;
    plane.alt = Math.max(plane.alt, 0.4);
    plane.vs = Math.max(plane.vs, 1.2);
    events.push('liftoff');
  }

  // --- fuel and ash -------------------------------------------------------------
  const burn = (0.16 + plane.throttle * plane.throttle * 1.15) * mods.burn;
  plane.fuel = Math.max(0, plane.fuel - burn * dt);
  if (airborne && env.ash > 0.05) {
    plane.ashLoad = clamp(plane.ashLoad + env.ash * mods.ashResist * dt * 0.012, 0, 1);
    if (plane.ashLoad > 0.65) {
      plane.engineHealth = clamp(plane.engineHealth - dt * 0.01, 0.35, 1);
      events.push('ash-choke');
    }
  } else {
    plane.ashLoad = clamp(plane.ashLoad - dt * 0.01, 0, 1);
  }

  return events;
}

// Called by the mission when the floats meet water or runway. Returns a
// grade object; a crash is a grade too, just the one nobody frames.
export function gradeLanding(touch) {
  const sink = Math.abs(touch.sinkRate);
  const parts = [];
  let score = 1000;

  const sinkPenalty = sink <= 0.5 ? 0 : sink <= 1.2 ? 60 : sink <= 2.2 ? 160 : sink <= 3.5 ? 320 : 560;
  score -= sinkPenalty;
  parts.push({ label: 'Touchdown sink', value: sink.toFixed(1) + ' m/s', points: -sinkPenalty });

  const speedPenalty = touch.speedKt <= 58 ? 0 : touch.speedKt <= 68 ? 70 : touch.speedKt <= 80 ? 170 : 300;
  score -= speedPenalty;
  parts.push({ label: 'Touchdown speed', value: Math.round(touch.speedKt) + ' kt', points: -speedPenalty });

  const centrePenalty = touch.centreOffset <= 3 ? 0 : touch.centreOffset <= 8 ? 60 : touch.centreOffset <= 16 ? 150 : 280;
  score -= centrePenalty;
  parts.push({ label: 'Centreline', value: touch.centreOffset.toFixed(0) + ' m off', points: -centrePenalty });

  const headingPenalty = touch.headingError <= 4 ? 0 : touch.headingError <= 9 ? 60 : touch.headingError <= 16 ? 150 : 280;
  score -= headingPenalty;
  parts.push({ label: 'Heading alignment', value: touch.headingError.toFixed(0) + '° off lane', points: -headingPenalty });

  const bouncePenalty = touch.bounces * 90;
  score -= bouncePenalty;
  if (touch.bounces > 0) parts.push({ label: 'Bounces', value: String(touch.bounces), points: -bouncePenalty });

  const bankPenalty = Math.abs(touch.rollDeg) <= 5 ? 0 : Math.abs(touch.rollDeg) <= 12 ? 80 : 220;
  score -= bankPenalty;
  parts.push({ label: 'Wings level', value: Math.abs(touch.rollDeg).toFixed(0) + '° bank', points: -bankPenalty });

  if (!touch.inLane) {
    score -= 350;
    parts.push({ label: 'Outside the lane', value: 'rough water / rough ground', points: -350 });
  }

  score = Math.max(0, Math.round(score));
  const crashed = sink > 5.2 || Math.abs(touch.rollDeg) > 34 || touch.speedKt > 105;
  const grade = crashed ? 'CRASH' : score >= 920 ? 'S' : score >= 780 ? 'A' : score >= 600 ? 'B' : score >= 420 ? 'C' : 'D';
  const verdict = {
    S: 'Silk. The passengers applaud before the spray settles.',
    A: 'A landing the chain will talk about, kindly.',
    B: 'Firm, honest, everyone walks away smiling.',
    C: 'Arrived. The floats will need a word with the rigger.',
    D: 'Down, somehow. Cargo shifted, pride dented.',
    CRASH: 'The ash gets this one. The dinghy pack earns its keep.',
  }[grade];
  return { grade, score: crashed ? Math.min(score, 120) : score, parts, verdict, crashed };
}

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export function headingDegrees(plane) {
  const deg = (plane.heading * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

export const KT = 1.94384;   // m/s -> knots
export const FT = 3.28084;   // m -> feet

// ASHLINE controls: keyboard first (arrows/WASD pitch and bank, R/F
// throttle, G flaps, Space brake, C camera, P pause), mouse or touch drag
// to steer, wheel for throttle, and clicks for the screens. The flight
// model only ever sees smooth axes, whoever is holding them.

export function createInput(canvas, hooks) {
  const keys = new Set();
  const state = {
    pitch: 0, roll: 0, throttleDelta: 0, brake: false,
    pointerActive: false, pointerPitch: 0, pointerRoll: 0,
  };
  let dragStart = null;

  const down = (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === 'g') hooks.onFlaps();
    if (key === 'c') hooks.onCamera();
    if (key === 'p' || key === 'escape') hooks.onPause();
    if (key === 'm') hooks.onMute();
    if (key === 'enter') hooks.onConfirm();
  };
  const up = (event) => keys.delete(event.key.toLowerCase());

  const pointerDown = (event) => {
    dragStart = { x: event.clientX, y: event.clientY, moved: false };
    state.pointerActive = true;
  };
  const pointerMove = (event) => {
    if (!dragStart) return;
    const dx = event.clientX - dragStart.x;
    const dy = event.clientY - dragStart.y;
    if (Math.abs(dx) + Math.abs(dy) > 7) dragStart.moved = true;
    if (dragStart.moved) {
      state.pointerRoll = clampAxis(dx / 190);
      state.pointerPitch = clampAxis(-dy / 170);
    }
  };
  const pointerUp = (event) => {
    if (dragStart && !dragStart.moved) hooks.onClick(event.clientX, event.clientY);
    dragStart = null;
    state.pointerActive = false;
    state.pointerPitch = 0;
    state.pointerRoll = 0;
  };
  const wheel = (event) => {
    event.preventDefault();
    hooks.onThrottleWheel(event.deltaY < 0 ? 0.08 : -0.08);
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointerdown', pointerDown);
  window.addEventListener('pointermove', pointerMove);
  window.addEventListener('pointerup', pointerUp);
  canvas.addEventListener('wheel', wheel, { passive: false });

  // Smooth axes for the flight model, blended from keys and pointer.
  state.readAxes = () => {
    let pitch = 0, roll = 0, throttle = 0;
    if (keys.has('arrowup') || keys.has('w')) pitch += 1;
    if (keys.has('arrowdown') || keys.has('s')) pitch -= 1;
    if (keys.has('arrowright') || keys.has('d')) roll += 1;
    if (keys.has('arrowleft') || keys.has('a')) roll -= 1;
    if (keys.has('r') || keys.has('shift')) throttle += 1;
    if (keys.has('f') || keys.has('control')) throttle -= 1;
    if (state.pointerActive) {
      pitch = state.pointerPitch;
      roll = state.pointerRoll;
    }
    state.pitch += (pitch - state.pitch) * 0.35;
    state.roll += (roll - state.roll) * 0.35;
    state.throttleDelta = throttle;
    state.brake = keys.has(' ') || keys.has('b');
    return state;
  };
  return state;
}

function clampAxis(value) {
  return value < -1 ? -1 : value > 1 ? 1 : value;
}

// RING OF FIRE GP — keyboard and mouse input.
// One job: turn raw key/mouse events into one plain input state the race
// reads each step ({up, down, left, right, drift, pause, restart, start,
// clicked}). No game logic lives here.

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift',
  KeyP: 'pause',
  KeyR: 'restart',
  Enter: 'start',
};

/** Fresh input state: all buttons released, no edge queued. */
export function createInput() {
  return {
    up: false, down: false, left: false, right: false,
    drift: false, pause: false, restart: false, start: false,
    clicked: false, clickX: 0, clickY: 0,
    // Edge-triggered presses, consumed by the game once each step.
    pressedPause: false, pressedRestart: false, pressedStart: false, pressedClick: false,
  };
}

/** Attach listeners to `canvas`; returns the shared input state. */
export function attachInput(canvas) {
  const input = createInput();
  window.addEventListener('keydown', (event) => {
    const name = KEYMAP[event.code];
    if (name === undefined) return;
    event.preventDefault();
    if (event.repeat) return;
    input[name] = true;
    if (name === 'pause') input.pressedPause = true;
    if (name === 'restart') input.pressedRestart = true;
    if (name === 'start') input.pressedStart = true;
  });
  window.addEventListener('keyup', (event) => {
    const name = KEYMAP[event.code];
    if (name === undefined) return;
    input[name] = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clicked = true;
    input.pressedClick = true;
    input.clickX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.clickY = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.drift = false;
  });
  return input;
}

/** Clear the edge-triggered presses after the game has read them. */
export function clearPressed(input) {
  input.pressedPause = false;
  input.pressedRestart = false;
  input.pressedStart = false;
  input.pressedClick = false;
}

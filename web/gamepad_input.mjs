// Standard Gamepad API mapping used by Xbox controllers in Chromium-based browsers.
// Kept independent of Three.js so the input mapping can be tested without rendering the game.

const DEADZONE = 0.18;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function buttonValue(buttons, index) {
  const button = buttons?.[index];
  if (typeof button === 'number') return clamp(button, 0, 1);
  if (!button) return 0;
  const value = Number.isFinite(button.value) ? button.value : (button.pressed ? 1 : 0);
  return clamp(value, 0, 1);
}

function pressed(buttons, index) {
  return buttonValue(buttons, index) > 0.5;
}

function applyDeadzone(value) {
  const magnitude = Math.abs(value);
  if (magnitude <= DEADZONE) return 0;
  return Math.sign(value) * ((magnitude - DEADZONE) / (1 - DEADZONE));
}

function emptyState() {
  return {
    connected: false,
    gas: false,
    brake: false,
    steer: 0,
    lookX: 0,
    lookY: 0,
    comparePressed: false,
    previousVehiclePressed: false,
    nextVehiclePressed: false,
  };
}

/**
 * Read one standard-mapped controller.
 * Xbox layout: left stick steer, RT accelerate, LT brake, right stick camera,
 * LB/RB cycle skateboard/bike/car, and Y enters Street View compare mode.
 * previousButtons is intentionally caller-owned to make button edges deterministic.
 */
export function readGamepadInput(gamepads, previousButtons = {}) {
  const pads = Array.from(gamepads || []);
  const pad = pads.find(candidate =>
    candidate && candidate.connected !== false &&
    (!candidate.mapping || candidate.mapping === 'standard')
  );

  if (!pad) {
    previousButtons.compare = false;
    previousButtons.previousVehicle = false;
    previousButtons.nextVehicle = false;
    return emptyState();
  }

  const buttons = pad.buttons || [];
  const axes = pad.axes || [];
  const compare = pressed(buttons, 3); // Y
  const previousVehicle = pressed(buttons, 4); // LB
  const nextVehicle = pressed(buttons, 5); // RB
  const dpadLeft = pressed(buttons, 14);
  const dpadRight = pressed(buttons, 15);
  const stickSteer = applyDeadzone(Number.isFinite(axes[0]) ? axes[0] : 0);
  const steer = dpadLeft === dpadRight ? stickSteer : (dpadLeft ? -1 : 1);

  const state = {
    connected: true,
    gas: buttonValue(buttons, 7) > 0.2, // RT
    brake: buttonValue(buttons, 6) > 0.2, // LT
    steer,
    lookX: applyDeadzone(Number.isFinite(axes[2]) ? axes[2] : 0),
    lookY: applyDeadzone(Number.isFinite(axes[3]) ? axes[3] : 0),
    comparePressed: compare && !previousButtons.compare,
    previousVehiclePressed: previousVehicle && !previousButtons.previousVehicle,
    nextVehiclePressed: nextVehicle && !previousButtons.nextVehicle,
  };

  previousButtons.compare = compare;
  previousButtons.previousVehicle = previousVehicle;
  previousButtons.nextVehicle = nextVehicle;
  return state;
}

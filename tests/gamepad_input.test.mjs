import test from 'node:test';
import assert from 'node:assert/strict';
import { readGamepadInput } from '../web/gamepad_input.mjs';

function makePad({ axes = [0, 0, 0, 0], buttons = {}, mapping = 'standard' } = {}) {
  const values = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  for (const [index, value] of Object.entries(buttons)) {
    values[Number(index)] = typeof value === 'number'
      ? { pressed: value > 0.5, value }
      : value;
  }
  return { connected: true, mapping, axes, buttons: values };
}

test('left stick has a deadzone and maps to steering', () => {
  const memory = {};
  const quiet = readGamepadInput([makePad({ axes: [0.12, 0, 0, 0] })], memory);
  assert.equal(quiet.steer, 0);

  const left = readGamepadInput([makePad({ axes: [-1, 0, 0, 0] })], memory);
  assert.equal(left.steer, -1);
});

test('triggers map to acceleration and braking', () => {
  const state = readGamepadInput([
    makePad({ buttons: { 6: 0.8, 7: 0.7 } }),
  ]);
  assert.equal(state.gas, true);
  assert.equal(state.brake, true);
});

test('right stick maps to camera look', () => {
  const state = readGamepadInput([
    makePad({ axes: [0, 0, 1, -1] }),
  ]);
  assert.equal(state.lookX, 1);
  assert.equal(state.lookY, -1);
});

test('Y and bumpers produce one action per press, not every frame', () => {
  const memory = {};
  const padDown = makePad({ buttons: { 3: 1, 4: 1, 5: 1 } });
  const first = readGamepadInput([padDown], memory);
  assert.equal(first.comparePressed, true);
  assert.equal(first.previousVehiclePressed, true);
  assert.equal(first.nextVehiclePressed, true);

  const held = readGamepadInput([padDown], memory);
  assert.equal(held.comparePressed, false);
  assert.equal(held.previousVehiclePressed, false);
  assert.equal(held.nextVehiclePressed, false);

  const released = readGamepadInput([makePad()], memory);
  assert.equal(released.comparePressed, false);
  const pressedAgain = readGamepadInput([padDown], memory);
  assert.equal(pressedAgain.comparePressed, true);
});

test('D-pad steering overrides the left stick', () => {
  const state = readGamepadInput([
    makePad({ axes: [0.7, 0, 0, 0], buttons: { 14: 1 } }),
  ]);
  assert.equal(state.steer, -1);
});

test('disconnect returns neutral input and clears button-edge memory', () => {
  const memory = { compare: true, previousVehicle: true, nextVehicle: true };
  const state = readGamepadInput([], memory);
  assert.equal(state.connected, false);
  assert.equal(state.gas, false);
  assert.equal(state.steer, 0);
  assert.equal(memory.compare, false);
  assert.equal(memory.previousVehicle, false);
  assert.equal(memory.nextVehicle, false);
});

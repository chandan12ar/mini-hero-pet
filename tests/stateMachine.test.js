const test = require('node:test');
const assert = require('node:assert/strict');
const { pickNextAmbientState, stateDuration, pickWalkTarget } = require('../src/renderer/stateMachine');

test('pickNextAmbientState picks walk for low random values', () => {
  assert.equal(pickNextAmbientState(() => 0), 'walk');
  assert.equal(pickNextAmbientState(() => 0.49), 'walk');
});

test('pickNextAmbientState picks sit for mid-low random values', () => {
  assert.equal(pickNextAmbientState(() => 0.5), 'sit');
  assert.equal(pickNextAmbientState(() => 0.69), 'sit');
});

test('pickNextAmbientState picks idle for mid-high random values', () => {
  assert.equal(pickNextAmbientState(() => 0.7), 'idle');
  assert.equal(pickNextAmbientState(() => 0.84), 'idle');
});

test('pickNextAmbientState picks lookAround for high random values', () => {
  assert.equal(pickNextAmbientState(() => 0.85), 'lookAround');
  assert.equal(pickNextAmbientState(() => 0.99), 'lookAround');
});

test('stateDuration scales with mood', () => {
  assert.equal(stateDuration('walk', 'neutral', () => 0), 1500);
  assert.equal(stateDuration('walk', 'energetic', () => 0), 1050);
  assert.equal(stateDuration('walk', 'calm', () => 0), 1950);
});

test('stateDuration returns Infinity for held state', () => {
  assert.equal(stateDuration('held', 'neutral', () => 0), Infinity);
});

test('pickWalkTarget stays within screen width', () => {
  assert.equal(pickWalkTarget(1000, () => 0), 0);
  assert.equal(pickWalkTarget(1000, () => 0.5), 500);
  assert.equal(pickWalkTarget(1000, () => 0.999), 999);
});

test('pickWalkTarget handles zero/invalid width', () => {
  assert.equal(pickWalkTarget(0, () => 0.5), 0);
  assert.equal(pickWalkTarget(null, () => 0.5), 0);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { pickNextAmbientState, stateDuration, pickWalkTarget } = require('../src/renderer/stateMachine');

test('pickNextAmbientState picks walk for low random values', () => {
  assert.equal(pickNextAmbientState(() => 0), 'walk');
  assert.equal(pickNextAmbientState(() => 0.29), 'walk');
});

test('pickNextAmbientState picks sit for mid-low random values', () => {
  assert.equal(pickNextAmbientState(() => 0.3), 'sit');
  assert.equal(pickNextAmbientState(() => 0.54), 'sit');
});

test('pickNextAmbientState picks idle for mid random values', () => {
  assert.equal(pickNextAmbientState(() => 0.55), 'idle');
  assert.equal(pickNextAmbientState(() => 0.79), 'idle');
});

test('pickNextAmbientState picks lookAround for mid-high random values', () => {
  assert.equal(pickNextAmbientState(() => 0.8), 'lookAround');
  assert.equal(pickNextAmbientState(() => 0.91), 'lookAround');
});

test('pickNextAmbientState picks fly rarely, for high random values', () => {
  assert.equal(pickNextAmbientState(() => 0.92), 'fly');
  assert.equal(pickNextAmbientState(() => 0.99), 'fly');
});

test('stateDuration scales with mood', () => {
  assert.equal(stateDuration('walk', 'neutral', () => 0), 3000);
  assert.equal(stateDuration('walk', 'energetic', () => 0), 2100);
  assert.equal(stateDuration('walk', 'calm', () => 0), 3900);
});

test('stateDuration covers the fly state', () => {
  assert.equal(stateDuration('fly', 'neutral', () => 0), 3000);
  assert.equal(stateDuration('fly', 'neutral', () => 1), 5000);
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

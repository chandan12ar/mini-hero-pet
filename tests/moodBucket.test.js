const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyApp, moodForBucket } = require('../src/shared/moodBucket');

test('classifyApp buckets known coding apps as coding', () => {
  assert.equal(classifyApp('Code.exe'), 'coding');
  assert.equal(classifyApp('WindowsTerminal.exe'), 'coding');
});

test('classifyApp buckets known browsers as browser', () => {
  assert.equal(classifyApp('chrome.exe'), 'browser');
  assert.equal(classifyApp('msedge.exe'), 'browser');
});

test('classifyApp buckets unknown apps as other', () => {
  assert.equal(classifyApp('notepad.exe'), 'other');
});

test('classifyApp handles missing/invalid input as other', () => {
  assert.equal(classifyApp(''), 'other');
  assert.equal(classifyApp(null), 'other');
  assert.equal(classifyApp(undefined), 'other');
});

test('classifyApp is case-insensitive', () => {
  assert.equal(classifyApp('CODE.EXE'), 'coding');
});

test('moodForBucket maps buckets to moods', () => {
  assert.equal(moodForBucket('coding'), 'energetic');
  assert.equal(moodForBucket('browser'), 'neutral');
  assert.equal(moodForBucket('other'), 'calm');
});

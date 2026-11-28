import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialState,
  applyProbeMetadata,
  updateCutRange,
  updateBoomerangRange,
  stepBoundedFrame,
  computeBoomerangExcludeEnd,
  canProcessState,
  applyTabSwitch,
  promoteOutputToVideo1,
  appendLogLine,
} from '../src/state.js';

test('createInitialState preserves original defaults including 1 stabilize worker', () => {
  const s = createInitialState();
  assert.equal(s.stabilizeWorkers, 1);
  assert.equal(s.stabilizeThreshold, 0.3);
  assert.equal(s.activeTab, 'boomerang');
});

test('applyProbeMetadata initializes cut and boomerang bounds for video1 outside compare', () => {
  const s = createInitialState();
  s.activeTab = 'boomerang';
  applyProbeMetadata(s, 'video1', { frames: 150, fps: 30, duration: 5 });

  assert.equal(s.video1Meta.frames, 150);
  assert.equal(s.cutStartFrame, 0);
  assert.equal(s.cutEndFrame, 150);
  assert.equal(s.excludeStart, 0);
  assert.equal(s.excludeFrames, 150);
});

test('applyProbeMetadata updates compareMedia slot metadata without resetting video1 bounds', () => {
  const s = createInitialState();
  s.cutStartFrame = 10;
  s.cutEndFrame = 90;
  s.activeTab = 'compare';
  applyProbeMetadata(s, 'compareMedia[2]', { frames: 60, fps: 24, duration: 2.5 });

  assert.deepEqual(s.compareMedia[2].meta, { frames: 60, fps: 24, duration: 2.5 });
  assert.equal(s.cutStartFrame, 10);
  assert.equal(s.cutEndFrame, 90);
});

test('updateCutRange and updateBoomerangRange enforce start <= end within clip frames', () => {
  const s = createInitialState();
  s.video1Meta = { frames: 100, fps: 30, duration: 3.33 };
  s.cutStartFrame = 20;
  s.cutEndFrame = 80;
  updateCutRange(s, 'start', 95);
  assert.equal(s.cutStartFrame, 80);
  updateCutRange(s, 'end', 10);
  assert.equal(s.cutEndFrame, 80);

  s.excludeStart = 15;
  s.excludeFrames = 70;
  updateBoomerangRange(s, 'start', 90);
  assert.equal(s.excludeStart, 70);
  updateBoomerangRange(s, 'end', 20);
  assert.equal(s.excludeFrames, 70);
  assert.equal(computeBoomerangExcludeEnd(s), 30);
});

test('stepBoundedFrame steps by 1 without inverting start/end', () => {
  const s = createInitialState();
  s.video1Meta = { frames: 100, fps: 30, duration: 3.33 };
  s.cutStartFrame = 50;
  s.cutEndFrame = 51;

  stepBoundedFrame(s, 'cutStartFrame', 1, 'cutEndFrame', 'max');
  assert.equal(s.cutStartFrame, 51);
  stepBoundedFrame(s, 'cutStartFrame', 1, 'cutEndFrame', 'max');
  assert.equal(s.cutStartFrame, 51);

  stepBoundedFrame(s, 'cutEndFrame', -1, 'cutStartFrame', 'min');
  assert.equal(s.cutEndFrame, 51);
});

test('canProcessState checks required inputs and processing lock per tab', () => {
  const s = createInitialState();
  assert.equal(canProcessState(s), false);

  s.video1 = { path: 'C:\\a.mp4', name: 'a.mp4' };
  assert.equal(canProcessState(s), true);

  s.activeTab = 'join';
  assert.equal(canProcessState(s), false);
  s.video2 = { path: 'C:\\b.mp4', name: 'b.mp4' };
  assert.equal(canProcessState(s), true);

  s.isProcessing = true;
  assert.equal(canProcessState(s), false);

  s.isProcessing = false;
  s.activeTab = 'compare';
  assert.equal(canProcessState(s), false);
});

test('applyTabSwitch clears output and videoStates while preserving user flags', () => {
  const s = createInitialState();
  s.boomerangAudio = true;
  s.boomerangLoopable = true;
  s.boomerangReverseOnly = true;
  s.pace = 2.0;
  s.paceAudio = 'repeat';
  s.stabilizeThreshold = 0.45;
  s.output = 'C:\\out.mp4';
  s.videoStates = { 'v-video1': { currentTime: 1.5, isPlaying: true } };

  applyTabSwitch(s, 'cut');
  assert.equal(s.activeTab, 'cut');
  assert.equal(s.output, null);
  assert.deepEqual(s.videoStates, {});
  assert.equal(s.boomerangAudio, true);
  assert.equal(s.boomerangLoopable, true);
  assert.equal(s.boomerangReverseOnly, true);
  assert.equal(s.pace, 2.0);
  assert.equal(s.paceAudio, 'repeat');
  assert.equal(s.stabilizeThreshold, 0.45);
});

test('promoteOutputToVideo1 moves output to video1 and clears output', () => {
  const s = createInitialState();
  s.output = 'D:\\dev\\golang\\fastboom\\output\\boomerang_1.mp4';
  const promoted = promoteOutputToVideo1(s);
  assert.equal(promoted, true);
  assert.equal(s.video1.path, 'D:\\dev\\golang\\fastboom\\output\\boomerang_1.mp4');
  assert.equal(s.video1.name, 'boomerang_1.mp4');
  assert.equal(s.output, null);
});

test('appendLogLine caps logs at 200 entries', () => {
  const s = createInitialState();
  for (let i = 0; i < 210; i++) {
    appendLogLine(s, `line ${i}`);
  }
  assert.equal(s.logs.length, 200);
  assert.equal(s.logs[0], 'line 10');
  assert.equal(s.logs[199], 'line 209');
});

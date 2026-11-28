import test from 'node:test';
import assert from 'node:assert/strict';
import { framesToTime, shortTC, rulerTC, getBasename, isImagePath, escapeHtml } from '../src/utils/timecode.js';

test('framesToTime formats hh:mm:ss.mmm and handles 0/missing fps', () => {
  assert.equal(framesToTime(0, 30), '00:00:00.000');
  assert.equal(framesToTime(45, 30), '00:00:01.500');
  assert.equal(framesToTime(3661 * 30, 30), '01:01:01.000');
  assert.equal(framesToTime(100, 0), '00:00:00.000');
  assert.equal(framesToTime(-10, 30), '00:00:00.000');
});

test('shortTC and rulerTC format compact mm:ss timecodes', () => {
  assert.equal(shortTC(75, 30), '00:02.500');
  assert.equal(rulerTC(75, 30), '00:02.50');
  assert.equal(shortTC(10, 0), '00:00.000');
});

test('getBasename handles Windows and POSIX paths', () => {
  assert.equal(getBasename('C:\\Users\\demo\\clip.mp4'), 'clip.mp4');
  assert.equal(getBasename('/tmp/easyboom_clip.mp4'), 'easyboom_clip.mp4');
  assert.equal(getBasename(''), '');
});

test('isImagePath detects supported image formats case-insensitively', () => {
  assert.equal(isImagePath('frame_01.PNG'), true);
  assert.equal(isImagePath('shot.webp'), true);
  assert.equal(isImagePath('clip.mp4'), false);
  assert.equal(isImagePath(''), false);
});

test('escapeHtml escapes HTML meta characters for safe log rendering', () => {
  assert.equal(escapeHtml('<script>"test"&</script>'), '&lt;script&gt;&quot;test&quot;&amp;&lt;/script&gt;');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createInitialState } from '../src/state.js';
import { renderTopBar } from '../src/components/topBar.js';
import { renderStageToolbar, renderMediaWellContent, computeStageKey } from '../src/components/stage.js';
import { renderTransportDock, computeTransportKey } from '../src/components/transport.js';
import { renderInspector } from '../src/components/inspector.js';
import { renderConsoleShell } from '../src/components/consoleDrawer.js';

test('all 7 mode views render without throwing and preserve required IDs/callbacks', () => {
  const tabs = ['boomerang', 'cut', 'join', 'pace', 'stabilize', 'extract', 'compare'];

  for (const tab of tabs) {
    const s = createInitialState();
    s.activeTab = tab;
    s.video1 = { path: 'C:\\clips\\test.mp4', name: 'test.mp4' };
    s.video1Meta = { frames: 120, fps: 30, duration: 4.0 };
    s.cutEndFrame = 120;
    s.excludeFrames = 120;
    if (tab === 'join') {
      s.video2 = { path: 'C:\\clips\\test2.mp4', name: 'test2.mp4' };
    }

    const top = renderTopBar(s);
    const tb = renderStageToolbar(s);
    const well = renderMediaWellContent(s);
    const transport = renderTransportDock(s);
    const inspector = renderInspector(s);
    const consoleShell = renderConsoleShell();

    assert.ok(top.includes(`switchTab('${tab}')`));
    assert.ok(tb.length > 0);
    assert.ok(well.html.length > 0);
    assert.ok(inspector.length > 0);
    assert.ok(consoleShell.includes('id="terminal"'));
    assert.ok(computeStageKey(s).length > 0);
    assert.ok(computeTransportKey(s).length > 0);

    if (tab !== 'compare' && tab !== 'join') {
      assert.ok(well.html.includes('id="v-video1"'));
      assert.ok(!well.html.includes('<video id="v-video1"[^>]*controls'));
      assert.ok(transport.includes('id="timeline-wrap"'));
      assert.ok(inspector.includes('window.startProcessing()'));
    }
  }
});

test('dropzone and output hooks preserve drag/drop and HTML escaping', () => {
  const s = createInitialState();
  const emptyWell = renderMediaWellContent(s);
  assert.ok(emptyWell.html.includes('window.handleDragOver(event, \'video1\')'));
  assert.ok(emptyWell.html.includes('window.handleDrop(event, \'video1\')'));
  assert.ok(emptyWell.html.includes('window.pickFile(\'video1\')'));

  s.video1 = { path: 'C:\\clips\\<evil>.mp4', name: '<evil>.mp4' };
  s.output = 'C:\\out\\result.mp4';
  const loadedWell = renderMediaWellContent(s);
  assert.ok(!loadedWell.html.includes('<evil>'));
  assert.ok(loadedWell.html.includes('&lt;evil&gt;.mp4'));
  assert.ok(loadedWell.html.includes('id="v-result"'));

  const ins = renderInspector(s);
  assert.ok(ins.includes('window.useAsInput()'));
  assert.ok(ins.includes('window.saveResult()'));
  assert.ok(ins.includes('window.discardResult()'));
  assert.ok(ins.includes('class="output-status-label"'));
  assert.ok(ins.includes('class="mono output-filename"'));
});

test('grid and inspector flex containers enforce min-width: 0 to prevent split-view overflow', () => {
  const baseCss = fs.readFileSync(new URL('../src/styles/base.css', import.meta.url), 'utf8');
  const compCss = fs.readFileSync(new URL('../src/styles/components.css', import.meta.url), 'utf8');
  assert.ok(baseCss.includes('minmax(0, 1fr) 324px'));
  assert.ok(compCss.includes('.inspector-slot'));
  assert.ok(compCss.includes('.output-filename'));
  assert.ok(compCss.includes('.mini-scrub'));
});

test('topBar places EasyBoom version label on the right without logo image', () => {
  const s = createInitialState();
  const top = renderTopBar(s);
  assert.ok(!top.includes('logo-universal.png'));
  assert.ok(!top.includes('<img'));
  assert.ok(top.indexOf('<nav class="mode-rail"') < top.indexOf('<div class="brand">'));
  assert.ok(top.includes('EasyBoom'));
});

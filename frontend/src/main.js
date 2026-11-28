import '../node_modules/@fontsource/ibm-plex-sans/latin-400.css';
import '../node_modules/@fontsource/ibm-plex-sans/latin-500.css';
import '../node_modules/@fontsource/ibm-plex-sans/latin-600.css';
import '../node_modules/@fontsource/ibm-plex-sans/latin-700.css';
import '../node_modules/@fontsource/ibm-plex-mono/latin-400.css';
import '../node_modules/@fontsource/ibm-plex-mono/latin-500.css';
import '../node_modules/@fontsource/ibm-plex-mono/latin-600.css';

import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';

import {
  ProcessJoin,
  ProcessCut,
  ProcessBoomerang,
  ProcessPace,
  ProbeVideo,
  SelectFile,
  DeleteFile,
  SaveFileAs,
  ExtractFrame,
  CopyToTemp,
  ProcessStabilize,
} from '../wailsjs/go/main/App';
import * as runtime from '../wailsjs/runtime';

import {
  createInitialState,
  setMediaTarget,
  applyProbeMetadata,
  updateCutRange,
  updateBoomerangRange,
  stepBoundedFrame,
  computeBoomerangExcludeEnd,
  canProcessState,
  applyTabSwitch,
  promoteOutputToVideo1,
  appendLogLine,
} from './state.js';
import { ICONS } from './icons.js';
import { getBasename, isImagePath } from './utils/timecode.js';
import { renderTopBar } from './components/topBar.js';
import {
  renderStageToolbar,
  computeStageKey,
  renderMediaWellContent,
  bindMiniTransports,
} from './components/stage.js';
import {
  computeTransportKey,
  renderTransportDock,
  syncPrimaryTransportUI,
  syncTrimVisuals,
  attachPrimaryVideoAndTimeline,
} from './components/transport.js';
import { renderInspector } from './components/inspector.js';
import { renderConsoleShell, updateConsoleDOM } from './components/consoleDrawer.js';

// THE IMMOVABLE SHIELD: Block all browser-level navigation globally
window.addEventListener('dragover', (e) => e.preventDefault(), false);
window.addEventListener('drop', (e) => e.preventDefault(), false);

const state = createInitialState();

// ---------- Video State Persistence Across Stage Rebuilds ----------
function captureVideoStates() {
  document.querySelectorAll('video').forEach(v => {
    if (v.id) {
      state.videoStates[v.id] = {
        currentTime: v.currentTime,
        isPlaying: !v.paused,
        muted: v.muted,
      };
    }
  });
}

function restoreVideoStates() {
  Object.keys(state.videoStates).forEach(id => {
    const v = document.getElementById(id);
    if (!v) return;
    const saved = state.videoStates[id];
    if (typeof saved.muted === 'boolean') v.muted = saved.muted;
    const applyTime = () => {
      try {
        v.currentTime = saved.currentTime || 0;
      } catch (e) { /* ignore seek before metadata */ }
      if (saved.isPlaying) {
        v.play().catch(err => console.warn('Playback restore interrupted:', err));
      }
    };
    if (v.readyState >= 1) {
      applyTime();
    } else {
      v.addEventListener('loadedmetadata', applyTime, { once: true });
    }
  });
}

// ---------- Keyed Render Pipeline (Never tears down <video> during scrubs/toggles) ----------
function render() {
  const app = document.querySelector('#app');

  if (!app.querySelector('#main-workspace')) {
    app.innerHTML = `
      <div id="top-bar-slot"></div>
      <main class="workspace" id="main-workspace">
        <section class="stage-col">
          <div id="stage-toolbar-slot"></div>
          <div class="media-well" id="media-well"></div>
          <div id="transport-slot"></div>
        </section>
        <div id="inspector-slot" class="inspector-slot"></div>
      </main>
      <div id="console-slot">${renderConsoleShell()}</div>
    `;
  }

  document.getElementById('top-bar-slot').innerHTML = renderTopBar(state);
  document.getElementById('stage-toolbar-slot').innerHTML = renderStageToolbar(state);

  const mediaWell = document.getElementById('media-well');
  const nextStageKey = computeStageKey(state);
  if (mediaWell.dataset.stageKey !== nextStageKey) {
    captureVideoStates();
    const content = renderMediaWellContent(state);
    mediaWell.className = content.scrollable ? 'media-well scrollable' : 'media-well';
    mediaWell.innerHTML = content.html;
    mediaWell.dataset.stageKey = nextStageKey;
    bindMiniTransports(mediaWell);
    attachPrimaryVideoAndTimeline(state);
    restoreVideoStates();
  }

  const transportSlot = document.getElementById('transport-slot');
  const nextTransportKey = computeTransportKey(state);
  if (transportSlot.dataset.transportKey !== nextTransportKey) {
    transportSlot.innerHTML = renderTransportDock(state);
    transportSlot.dataset.transportKey = nextTransportKey;
    attachPrimaryVideoAndTimeline(state);
  } else {
    syncPrimaryTransportUI(state);
    syncTrimVisuals(state);
  }

  document.getElementById('inspector-slot').innerHTML = renderInspector(state);
  updateConsoleDOM(state);
}

// ---------- Smooth 60fps Primary Playhead Sync & Pointer Drag ----------
let activeTimelineDrag = null; // 'playhead' | 'in' | 'out'

function frameFromTimelineEvent(e) {
  const track = document.getElementById('timeline-track');
  if (!track) return { frame: 0, ratio: 0 };
  const rect = track.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
  const totalFrames = state.video1Meta?.frames || 0;
  return { frame: Math.round(ratio * totalFrames), ratio };
}

function seekPrimaryByRatio(ratio) {
  if (state.activeTab === 'compare' && state.compareSync) {
    document.querySelectorAll('#media-well video').forEach(v => {
      if (v.duration > 0) v.currentTime = ratio * v.duration;
    });
    return;
  }
  const videoEl = document.getElementById('v-video1');
  if (!videoEl) return;
  const dur = videoEl.duration || state.video1Meta?.duration || 0;
  if (dur > 0) {
    videoEl.currentTime = Math.max(0, Math.min(dur, ratio * dur));
    state.videoStates['v-video1'] = { currentTime: videoEl.currentTime, isPlaying: !videoEl.paused, muted: videoEl.muted };
    syncPrimaryTransportUI(state);
  }
}

document.addEventListener('pointerdown', (e) => {
  const hIn = e.target.closest('#handle-in');
  const hOut = e.target.closest('#handle-out');
  const wrap = e.target.closest('#timeline-wrap');

  if (hIn) {
    e.preventDefault();
    e.stopPropagation();
    activeTimelineDrag = 'in';
    return;
  }
  if (hOut) {
    e.preventDefault();
    e.stopPropagation();
    activeTimelineDrag = 'out';
    return;
  }
  if (wrap) {
    e.preventDefault();
    activeTimelineDrag = 'playhead';
    const { ratio } = frameFromTimelineEvent(e);
    seekPrimaryByRatio(ratio);
  }
});

window.addEventListener('pointermove', (e) => {
  if (!activeTimelineDrag) return;
  const { frame, ratio } = frameFromTimelineEvent(e);
  if (activeTimelineDrag === 'playhead') {
    seekPrimaryByRatio(ratio);
  } else if (activeTimelineDrag === 'in') {
    if (state.activeTab === 'boomerang') updateBoomerangRange(state, 'start', frame);
    else if (state.activeTab === 'cut') updateCutRange(state, 'start', frame);
    syncTrimVisuals(state);
  } else if (activeTimelineDrag === 'out') {
    if (state.activeTab === 'boomerang') updateBoomerangRange(state, 'end', frame);
    else if (state.activeTab === 'cut') updateCutRange(state, 'end', frame);
    syncTrimVisuals(state);
  }
});

window.addEventListener('pointerup', () => {
  activeTimelineDrag = null;
});

function tickPlayhead() {
  const v = document.getElementById('v-video1');
  if (v && !v.paused && !activeTimelineDrag) {
    syncPrimaryTransportUI(state);
  }
  requestAnimationFrame(tickPlayhead);
}
requestAnimationFrame(tickPlayhead);

// ---------- Global Keyboard Shortcuts ----------
window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

  if (e.code === 'Space') {
    if (document.activeElement?.getAttribute('role') === 'checkbox') {
      e.preventDefault();
      document.activeElement.click();
      return;
    }
    e.preventDefault();
    window.togglePrimaryPlay();
  } else if (e.code === 'ArrowLeft') {
    e.preventDefault();
    window.stepVideo(-1);
  } else if (e.code === 'ArrowRight') {
    e.preventDefault();
    window.stepVideo(1);
  } else if (e.key === 'i' || e.key === 'I') {
    if (state.activeTab === 'boomerang') window.fetchFromSource('boomerang-start');
    if (state.activeTab === 'cut') window.fetchFromSource('start');
  } else if (e.key === 'o' || e.key === 'O') {
    if (state.activeTab === 'boomerang') window.fetchFromSource('boomerang-end');
    if (state.activeTab === 'cut') window.fetchFromSource('end');
  }
});

// ---------- Window-Exposed Handlers (Preserving 100% Compatibility) ----------
window.toggleConsole = () => {
  state.consoleCollapsed = !state.consoleCollapsed;
  updateConsoleDOM(state);
};

window.clearLogs = (e) => {
  if (e) e.stopPropagation();
  state.logs = ['> Ready.'];
  updateConsoleDOM(state);
};

window.updateExcludeFrames = (val) => {
  updateBoomerangRange(state, 'end', val);
  syncTrimVisuals(state);
};

window.updateExcludeStart = (val) => {
  updateBoomerangRange(state, 'start', val);
  syncTrimVisuals(state);
};

window.updateBoomerangAudio = (val) => {
  state.boomerangAudio = !!val;
  render();
};

window.updateBoomerangReverseOnly = (val) => {
  state.boomerangReverseOnly = !!val;
  render();
};

window.updateBoomerangLoopable = (val) => {
  state.boomerangLoopable = !!val;
  render();
};

window.stepFrame = (key, delta, boundKey) => {
  let resolvedBound = boundKey;
  let boundRole;
  if (key === 'cutStartFrame') {
    resolvedBound = 'cutEndFrame';
    boundRole = 'max';
  } else if (key === 'cutEndFrame') {
    resolvedBound = 'cutStartFrame';
    boundRole = 'min';
  } else if (key === 'excludeStart') {
    resolvedBound = 'excludeFrames';
    boundRole = 'max';
  } else if (key === 'excludeFrames') {
    resolvedBound = 'excludeStart';
    boundRole = 'min';
  }

  stepBoundedFrame(state, key, delta, resolvedBound, boundRole);
  const videoEl = document.getElementById('v-video1');
  if (videoEl && state.video1Meta.fps) {
    const time = state[key] / state.video1Meta.fps;
    videoEl.currentTime = time;
    state.videoStates['v-video1'] = { currentTime: time, isPlaying: !videoEl.paused, muted: videoEl.muted };
  }
  syncTrimVisuals(state);
  syncPrimaryTransportUI(state);
};

window.stepVideo = (delta) => {
  if (state.activeTab === 'compare' && state.compareSync) {
    document.querySelectorAll('#media-well video').forEach(v => {
      v.pause();
      const match = v.id && v.id.match(/compareMedia\[(\d+)\]/);
      const slotFps = match ? (state.compareMedia[parseInt(match[1], 10)]?.meta?.fps || 30) : 30;
      const dur = v.duration || 0;
      v.currentTime = Math.max(0, Math.min(dur, v.currentTime + delta * (1 / slotFps)));
    });
    return;
  }

  const videoEl = document.getElementById('v-video1');
  if (!videoEl || !state.video1Meta.fps) return;
  const step = 1 / state.video1Meta.fps;
  const duration = videoEl.duration || 0;
  videoEl.currentTime = Math.max(0, Math.min(duration, videoEl.currentTime + delta * step));
  state.videoStates['v-video1'] = { currentTime: videoEl.currentTime, isPlaying: !videoEl.paused, muted: videoEl.muted };
  syncPrimaryTransportUI(state);
};

window.togglePrimaryPlay = () => {
  if (state.activeTab === 'compare' && state.compareSync) {
    const videos = Array.from(document.querySelectorAll('#media-well video'));
    if (videos.length === 0) return;
    const anyPaused = videos.some(v => v.paused);
    videos.forEach(v => {
      if (anyPaused) v.play().catch(() => {});
      else v.pause();
    });
    const btn = document.getElementById('btn-play-toggle');
    if (btn) btn.innerHTML = anyPaused ? ICONS.pause : ICONS.play;
    return;
  }

  const videoEl = document.getElementById('v-video1');
  if (!videoEl) return;
  if (videoEl.paused) {
    videoEl.play().catch(err => console.warn('Playback interrupted:', err));
  } else {
    videoEl.pause();
  }
  syncPrimaryTransportUI(state);
};

window.togglePrimaryLoop = () => {
  state.loopPreview = !state.loopPreview;
  const videoEl = document.getElementById('v-video1');
  if (videoEl) videoEl.loop = state.loopPreview;
  render();
};

window.togglePrimaryMute = () => {
  const videoEl = document.getElementById('v-video1');
  if (!videoEl) return;
  videoEl.muted = !videoEl.muted;
  syncPrimaryTransportUI(state);
};

window.handleMonitorVideoClick = (e, videoId) => {
  e.stopPropagation();
  const v = document.getElementById(videoId);
  if (!v) return;
  if (v.paused) v.play().catch(() => {});
  else v.pause();
};

window.updateCutFrames = (type, val) => {
  updateCutRange(state, type, val);
  syncTrimVisuals(state);
};

window.fetchFromSource = (type) => {
  const videoEl = document.getElementById('v-video1');
  if (!videoEl || !state.video1Meta.fps) return;
  const frame = Math.floor(videoEl.currentTime * state.video1Meta.fps);
  if (type === 'start' || type === 'end') {
    updateCutRange(state, type, frame);
  } else if (type === 'boomerang-start') {
    updateBoomerangRange(state, 'start', frame);
  } else if (type === 'boomerang-end') {
    updateBoomerangRange(state, 'end', frame);
  }
  syncTrimVisuals(state);
};

window.probeVideo = async (target) => {
  let path = '';
  if (target.includes('compareMedia')) {
    const match = target.match(/\[(\d+)\]/);
    const index = match ? parseInt(match[1], 10) : -1;
    path = index >= 0 ? state.compareMedia[index].path : '';
  } else {
    path = state[target]?.path || '';
  }

  if (!path || isImagePath(path)) return;

  try {
    const meta = await ProbeVideo(path);
    applyProbeMetadata(state, target, meta);
    appendLogLine(state, `> Probed: ${meta.frames} frames @ ${meta.fps.toFixed(1)} fps`);
    render();
  } catch (err) {
    appendLogLine(state, `! Probe failed: ${err}`);
    updateConsoleDOM(state);
  }
};

// Drag & Drop Coordination
let _pendingDropTarget = '';

function clearDragHighlights() {
  document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
}

window.handleDragOver = (e, target) => {
  e.preventDefault();
  _pendingDropTarget = target;
  if (e.currentTarget && !e.currentTarget.classList.contains('drag-over')) {
    clearDragHighlights();
    e.currentTarget.classList.add('drag-over');
  }
};

window.handleDragLeave = (e) => {
  if (e.currentTarget && !e.currentTarget.contains(e.relatedTarget)) {
    e.currentTarget.classList.remove('drag-over');
  }
};

window.handleDrop = (e) => {
  e.preventDefault();
  clearDragHighlights();
};

// Navigation & View Controls
window.switchTab = (tab) => {
  applyTabSwitch(state, tab);
  render();
};

window.setViewMode = (mode) => {
  state.viewMode = mode;
  render();
};

window.addCompareSlot = () => {
  if (state.compareVisibleCount < 10) {
    state.compareVisibleCount++;
    render();
  }
};

window.removeCompareSlot = (idx) => {
  if (idx >= 0 && idx < state.compareMedia.length && !state.compareMedia[idx].path && state.compareVisibleCount > 2) {
    state.compareMedia.splice(idx, 1);
    state.compareMedia.push({ path: '', name: '' });
    state.compareVisibleCount--;
    render();
  }
};

window.setCompareGrid = (mode) => {
  state.compareGridMode = mode;
  render();
};

window.toggleCompareSync = () => {
  state.compareSync = !state.compareSync;
  render();
};

// File Management
window.pickFile = async (target) => {
  const path = await SelectFile();
  if (path) {
    const name = getBasename(path);
    setMediaTarget(state, target, path, name);
    appendLogLine(state, `> Selected: ${name}`);
    render();
    await window.probeVideo(target);
  }
};

window.clearVideo = (e, target) => {
  if (e) e.stopPropagation();
  delete state.videoStates[`v-${target}`];
  setMediaTarget(state, target, '', '');
  if (target === 'video1') {
    state.video1Meta = { frames: 0, fps: 0, duration: 0 };
    state.cutStartFrame = 0;
    state.cutEndFrame = 0;
    state.excludeStart = 0;
    state.excludeFrames = 0;
  } else if (target === 'video2') {
    state.video2Meta = { frames: 0, fps: 0, duration: 0 };
  }
  render();
};

window.clearAllCompare = () => {
  state.compareMedia = Array(10).fill(null).map(() => ({ path: '', name: '' }));
  state.compareVisibleCount = 2;
  render();
};

window.saveResult = async () => {
  if (!state.output) return;
  try {
    const newPath = await SaveFileAs(state.output);
    if (newPath) {
      appendLogLine(state, `> Result saved successfully: ${newPath}`);
      state.output = null;
      state.viewMode = 'split';
      render();
    }
  } catch (err) {
    appendLogLine(state, `! Save failed: ${err}`);
    updateConsoleDOM(state);
  }
};

window.discardResult = async () => {
  if (!state.output) return;
  try {
    await DeleteFile(state.output);
    appendLogLine(state, `> Discarded.`);
    state.output = null;
    state.viewMode = 'split';
    render();
  } catch (err) {
    appendLogLine(state, `! Delete failed: ${err}`);
    updateConsoleDOM(state);
  }
};

window.startProcessing = async () => {
  if (!canProcessState(state)) return;
  state.isProcessing = true;
  state.logs = ['> Starting FFmpeg...'];
  render();

  try {
    let result = '';
    if (state.activeTab === 'join') {
      result = await ProcessJoin(state.video1.path, state.video2.path);
    } else if (state.activeTab === 'cut') {
      result = await ProcessCut(state.video1.path, state.cutStartFrame, state.cutEndFrame);
    } else if (state.activeTab === 'boomerang') {
      result = await ProcessBoomerang(
        state.video1.path,
        state.excludeStart,
        computeBoomerangExcludeEnd(state),
        state.boomerangAudio,
        state.boomerangReverseOnly,
        state.boomerangLoopable
      );
    } else if (state.activeTab === 'pace') {
      result = await ProcessPace(state.video1.path, state.pace, state.paceAudio);
    } else if (state.activeTab === 'extract') {
      const videoEl = document.getElementById('v-video1');
      const fps = state.video1Meta?.fps || 0;
      const frameIndex = videoEl && fps > 0 ? Math.floor(videoEl.currentTime * fps) : 0;
      result = await ExtractFrame(state.video1.path, frameIndex);
    } else if (state.activeTab === 'stabilize') {
      result = await ProcessStabilize(state.video1.path, state.stabilizeWorkers, state.stabilizeThreshold);
    }

    state.output = result;
    state.viewMode = state.activeTab === 'join' ? 'output' : 'split';
    appendLogLine(state, `> Final result at ${result}`);
  } catch (err) {
    appendLogLine(state, `! FFmpeg error: ${err}`);
  } finally {
    state.isProcessing = false;
    render();
  }
};

window.updatePace = (val) => {
  state.pace = parseFloat(val);
  const badge = document.getElementById('pace-badge');
  if (badge) badge.textContent = `${state.pace.toFixed(1)}×`;
  const slider = document.getElementById('slider-pace');
  if (slider && document.activeElement !== slider) slider.value = String(state.pace);
  document.querySelectorAll('.pace-chip').forEach(btn => {
    btn.classList.toggle('active', Math.abs(parseFloat(btn.dataset.val) - state.pace) < 0.01);
  });
};

window.updatePaceAudio = (val) => {
  state.paceAudio = val;
  render();
};

window.updateStabilizeWorkers = (val) => {
  state.stabilizeWorkers = parseInt(val, 10) || 1;
  render();
};

window.updateStabilizeThreshold = (val) => {
  state.stabilizeThreshold = parseFloat(val) || 0;
  const badge = document.getElementById('threshold-badge');
  if (badge) badge.textContent = state.stabilizeThreshold.toFixed(3);
};

window.useAsInput = async () => {
  if (!promoteOutputToVideo1(state)) return;
  render();
  await window.probeVideo('video1');
};

// INITIALIZATION
render();

// FFmpeg Real-time Logs
runtime.EventsOn('ffmpeg-log', (line) => {
  appendLogLine(state, line);
  updateConsoleDOM(state);
});

// Register file drop handler via Wails runtime (gives native file paths on WebView2)
runtime.OnFileDrop(async (x, y, paths) => {
  clearDragHighlights();
  if (!paths || paths.length === 0 || !_pendingDropTarget) return;

  const sourcePath = paths[0];
  const name = getBasename(sourcePath);
  const target = _pendingDropTarget;
  _pendingDropTarget = '';

  appendLogLine(state, `> File dropped: ${name}`);
  updateConsoleDOM(state);

  try {
    const tempPath = await CopyToTemp(sourcePath, name);
    setMediaTarget(state, target, tempPath, name);
    appendLogLine(state, `> Loaded: ${name} via native copy`);
    render();
    await window.probeVideo(target);
  } catch (err) {
    appendLogLine(state, `! Error loading file: ${err}`);
    updateConsoleDOM(state);
  }
}, false); // useDropTarget=false — we track target via _pendingDropTarget

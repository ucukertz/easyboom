import { getBasename } from './utils/timecode.js';

export const MODES = [
  { id: 'boomerang', label: 'Boomerang', desc: 'Forward-backward loop generator with boundary trim' },
  { id: 'cut',       label: 'Cut',       desc: 'Frame-accurate subclip extraction' },
  { id: 'join',      label: 'Join',      desc: 'Concatenate two clips sequentially' },
  { id: 'pace',      label: 'Pace',      desc: 'Time-scale video tempo & audio sync' },
  { id: 'stabilize', label: 'Stabilize', desc: 'Reinhard CIELAB color transfer from Frame 0' },
  { id: 'extract',   label: 'Extract',   desc: 'Capture lossless still frame as PNG' },
  { id: 'compare',   label: 'Compare',   desc: 'Side-by-side multi-slot inspection (up to 10)' },
];

/**
 * Create a fresh application state object preserving all legacy keys.
 */
export function createInitialState() {
  return {
    activeTab: 'boomerang',
    video1: { path: '', name: '' },
    video2: { path: '', name: '' },
    video1Meta: { frames: 0, fps: 0, duration: 0 },
    video2Meta: { frames: 0, fps: 0, duration: 0 },
    cutStartFrame: 0,
    cutEndFrame: 0,
    isProcessing: false,
    logs: [],
    output: null,
    isDragging: false,
    excludeFrames: 0, // End frame index (Go expects excludeEnd = frames - excludeFrames)
    excludeStart: 0,
    compareMedia: Array(10).fill(null).map(() => ({ path: '', name: '' })),
    compareVisibleCount: 2,
    compareGridMode: 'auto', // 'auto' | '2' | '3'
    compareSync: false,
    videoStates: {}, // Keyed by target id, stores { currentTime, isPlaying }
    pace: 1.0,
    paceAudio: 'scale', // 'scale' or 'repeat'
    boomerangAudio: false,
    boomerangReverseOnly: false,
    boomerangLoopable: false,
    consoleCollapsed: true,
    stabilizeWorkers: 1,
    stabilizeThreshold: 0.3,
    viewMode: 'split', // 'split' | 'output' | 'input'
    loopPreview: true,
  };
}

/**
 * Parse compareMedia index if target references compareMedia[N].
 * @param {string} target
 * @returns {number|null}
 */
export function parseCompareIndex(target) {
  if (!target || !target.includes('compareMedia')) return null;
  const match = target.match(/\[(\d+)\]/);
  return match ? parseInt(match[1], 10) : null;
}

/**
 * Assign or clear a media slot cleanly across video1, video2, and compareMedia[N].
 */
export function setMediaTarget(state, target, path, name) {
  const idx = parseCompareIndex(target);
  if (idx !== null && idx >= 0 && idx < state.compareMedia.length) {
    state.compareMedia[idx] = { path, name };
    if (path && idx + 1 > state.compareVisibleCount) {
      state.compareVisibleCount = Math.min(10, idx + 1);
    }
    return;
  }
  state[target] = { path, name };
}

/**
 * Apply ProbeVideo metadata and initialize trim ranges for video1 outside compare mode.
 */
export function applyProbeMetadata(state, target, meta) {
  const idx = parseCompareIndex(target);
  if (idx !== null && idx >= 0 && idx < state.compareMedia.length) {
    state.compareMedia[idx].meta = meta;
    return;
  }

  state[target + 'Meta'] = meta;
  if (target === 'video1' && state.activeTab !== 'compare') {
    const frames = meta?.frames || 0;
    state.cutEndFrame = frames;
    state.cutStartFrame = 0;
    state.excludeStart = 0;
    state.excludeFrames = frames;
  }
}

/**
 * Clamp and assign Cut start/end frame while enforcing start <= end.
 */
export function updateCutRange(state, type, val) {
  const maxFrames = state.video1Meta?.frames || 0;
  let v = parseInt(val, 10);
  if (Number.isNaN(v)) v = 0;
  v = Math.max(0, maxFrames > 0 ? Math.min(maxFrames, v) : v);

  if (type === 'start') {
    state.cutStartFrame = Math.min(v, state.cutEndFrame);
  } else {
    state.cutEndFrame = Math.max(v, state.cutStartFrame);
  }
}

/**
 * Clamp and assign Boomerang start/end frame while enforcing excludeStart <= excludeFrames.
 */
export function updateBoomerangRange(state, type, val) {
  const maxFrames = state.video1Meta?.frames || 0;
  let v = parseInt(val, 10);
  if (Number.isNaN(v)) v = 0;
  v = Math.max(0, maxFrames > 0 ? Math.min(maxFrames, v) : v);

  if (type === 'start') {
    state.excludeStart = maxFrames > 0 ? Math.min(v, state.excludeFrames) : v;
  } else {
    state.excludeFrames = maxFrames > 0 ? Math.max(v, state.excludeStart) : v;
  }
}

/**
 * Step a bounded frame counter by delta (+1 or -1) without inverting start/end.
 * boundRole: 'max' means key must remain <= boundKey; 'min' means key must remain >= boundKey.
 */
export function stepBoundedFrame(state, key, delta, boundKey, boundRole) {
  const maxFrames = state.video1Meta?.frames || 0;
  let val = (state[key] || 0) + delta;
  if (boundKey !== undefined) {
    const bound = state[boundKey] || 0;
    if (boundRole === 'max') val = Math.min(val, bound);
    else if (boundRole === 'min') val = Math.max(val, bound);
  }
  state[key] = Math.max(0, Math.min(maxFrames, val));
  return state[key];
}

/**
 * Compute excludeEnd argument expected by Go ProcessBoomerang.
 */
export function computeBoomerangExcludeEnd(state) {
  return (state.video1Meta?.frames || 0) - state.excludeFrames;
}

/**
 * Determine whether the active mode has required inputs and isn't busy.
 */
export function canProcessState(state) {
  if (state.isProcessing) return false;
  if (state.activeTab === 'compare') return false;
  if (state.activeTab === 'join') return !!state.video1.path && !!state.video2.path;
  return !!state.video1.path;
}

/**
 * Non-destructive tab switch preserving user flags and loaded inputs.
 */
export function applyTabSwitch(state, tab) {
  state.activeTab = tab;
  state.output = null;
  state.viewMode = 'split';
  state.logs = ['> Switched to ' + tab.toUpperCase()];
  state.videoStates = {};
}

/**
 * Promote output path back to Input 1 and clear output.
 */
export function promoteOutputToVideo1(state) {
  if (!state.output) return false;
  const path = state.output;
  const name = getBasename(path);
  state.video1 = { path, name };
  state.output = null;
  state.viewMode = 'split';
  state.logs.push(`> Result promoted to Input 1`);
  return true;
}

/**
 * Append a log line while capping history at 200 entries.
 */
export function appendLogLine(state, line) {
  state.logs.push(line);
  if (state.logs.length > 200) state.logs.shift();
}

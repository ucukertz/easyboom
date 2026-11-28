import { ICONS } from '../icons.js';
import { canProcessState, MODES } from '../state.js';
import { escapeHtml, framesToTime, getBasename, shortTC } from '../utils/timecode.js';

export function renderInspector(state) {
  const tab = state.activeTab;
  const mode = MODES.find(m => m.id === tab) || MODES[0];
  const loaded = !!state.video1.path;
  const meta = state.video1Meta || {};
  const totalFrames = meta.frames || 0;
  const fps = meta.fps || 0;

  let paramsHTML = '';

  if (tab === 'boomerang') {
    const kept = Math.max(0, state.excludeFrames - state.excludeStart);
    const durStr = fps > 0 ? `${(kept / fps).toFixed(2)}s` : '0.00s';
    paramsHTML = `
      <div class="ins-section">
        <div class="ins-section-label">
          <span>Trim Window</span>
          <span id="trim-duration-summary" class="mono" style="color: var(--text-secondary); text-transform:none; letter-spacing:0;">${kept} frames · ${durStr} selection</span>
        </div>

        <div class="param-block">
          <div class="param-head">
            <span class="param-name">Start In</span>
            <span id="in-badge" class="param-badge">F ${state.excludeStart} · ${shortTC(state.excludeStart, fps)}</span>
          </div>
          <input id="slider-in" type="range" class="nle-range" min="0" max="${totalFrames || 60}" value="${state.excludeStart}" ${!loaded ? 'disabled' : ''} oninput="window.updateExcludeStart(this.value)" />
          <div class="stepper-row">
            <button class="mini-btn" onclick="window.stepFrame('excludeStart', -1)" ${!loaded ? 'disabled' : ''}>-1f</button>
            <button class="mini-btn" onclick="window.fetchFromSource('boomerang-start')" ${!loaded ? 'disabled' : ''}>Set from Playhead (I)</button>
            <button class="mini-btn" onclick="window.stepFrame('excludeStart', 1)" ${!loaded ? 'disabled' : ''}>+1f</button>
          </div>
        </div>

        <div class="param-block">
          <div class="param-head">
            <span class="param-name">End Out</span>
            <span id="out-badge" class="param-badge">F ${state.excludeFrames} · ${shortTC(state.excludeFrames, fps)}</span>
          </div>
          <input id="slider-out" type="range" class="nle-range" min="0" max="${totalFrames || 60}" value="${state.excludeFrames}" ${!loaded ? 'disabled' : ''} oninput="window.updateExcludeFrames(this.value)" />
          <div class="stepper-row">
            <button class="mini-btn" onclick="window.stepFrame('excludeFrames', -1)" ${!loaded ? 'disabled' : ''}>-1f</button>
            <button class="mini-btn" onclick="window.fetchFromSource('boomerang-end')" ${!loaded ? 'disabled' : ''}>Set from Playhead (O)</button>
            <button class="mini-btn" onclick="window.stepFrame('excludeFrames', 1)" ${!loaded ? 'disabled' : ''}>+1f</button>
          </div>
        </div>
      </div>

      <div class="ins-section">
        <div class="ins-section-label"><span>Playback Options</span></div>
        <div class="toggle-row ${state.boomerangLoopable ? 'is-on' : ''}" role="checkbox" aria-checked="${state.boomerangLoopable}" tabindex="0" onclick="window.updateBoomerangLoopable(${!state.boomerangLoopable})">
          <div class="toggle-copy">
            <span class="toggle-title">Loopable Cycle</span>
            <span class="toggle-sub">Drop duplicate boundary frame</span>
          </div>
          <div class="switch-track"><div class="switch-thumb"></div></div>
        </div>
        <div class="toggle-row ${state.boomerangAudio ? 'is-on' : ''}" role="checkbox" aria-checked="${state.boomerangAudio}" tabindex="0" onclick="window.updateBoomerangAudio(${!state.boomerangAudio})">
          <div class="toggle-copy">
            <span class="toggle-title">Flip Audio</span>
            <span class="toggle-sub">Mirror audio track in reverse pass</span>
          </div>
          <div class="switch-track"><div class="switch-thumb"></div></div>
        </div>
        <div class="toggle-row ${state.boomerangReverseOnly ? 'is-on' : ''}" role="checkbox" aria-checked="${state.boomerangReverseOnly}" tabindex="0" onclick="window.updateBoomerangReverseOnly(${!state.boomerangReverseOnly})">
          <div class="toggle-copy">
            <span class="toggle-title">Only Reverse</span>
            <span class="toggle-sub">Export reversed segment only</span>
          </div>
          <div class="switch-track"><div class="switch-thumb"></div></div>
        </div>
      </div>
    `;
  } else if (tab === 'cut') {
    const kept = Math.max(0, state.cutEndFrame - state.cutStartFrame);
    const durStr = fps > 0 ? `${(kept / fps).toFixed(2)}s` : '0.00s';
    paramsHTML = `
      <div class="ins-section">
        <div class="ins-section-label">
          <span>Cut Boundaries</span>
          <span id="trim-duration-summary" class="mono" style="color: var(--text-secondary); text-transform:none; letter-spacing:0;">${kept} frames · ${durStr} selection</span>
        </div>

        <div class="param-block">
          <div class="param-head">
            <span class="param-name">Start Frame</span>
            <span id="in-badge" class="param-badge">F ${state.cutStartFrame} · ${shortTC(state.cutStartFrame, fps)}</span>
          </div>
          <input id="slider-in" type="range" class="nle-range" min="0" max="${totalFrames}" value="${state.cutStartFrame}" ${!loaded ? 'disabled' : ''} oninput="window.updateCutFrames('start', this.value)" />
          <div class="stepper-row">
            <button class="mini-btn" onclick="window.stepFrame('cutStartFrame', -1, 'cutEndFrame')" ${!loaded ? 'disabled' : ''}>-1f</button>
            <button class="mini-btn" onclick="window.fetchFromSource('start')" ${!loaded ? 'disabled' : ''}>Set from Playhead (I)</button>
            <button class="mini-btn" onclick="window.stepFrame('cutStartFrame', 1, 'cutEndFrame')" ${!loaded ? 'disabled' : ''}>+1f</button>
          </div>
        </div>

        <div class="param-block">
          <div class="param-head">
            <span class="param-name">End Frame</span>
            <span id="out-badge" class="param-badge">F ${state.cutEndFrame} · ${shortTC(state.cutEndFrame, fps)}</span>
          </div>
          <input id="slider-out" type="range" class="nle-range" min="0" max="${totalFrames}" value="${state.cutEndFrame}" ${!loaded ? 'disabled' : ''} oninput="window.updateCutFrames('end', this.value)" />
          <div class="stepper-row">
            <button class="mini-btn" onclick="window.stepFrame('cutEndFrame', -1, 'cutStartFrame')" ${!loaded ? 'disabled' : ''}>-1f</button>
            <button class="mini-btn" onclick="window.fetchFromSource('end')" ${!loaded ? 'disabled' : ''}>Set from Playhead (O)</button>
            <button class="mini-btn" onclick="window.stepFrame('cutEndFrame', 1, 'cutStartFrame')" ${!loaded ? 'disabled' : ''}>+1f</button>
          </div>
        </div>
      </div>
      <div class="advisory-box">
        <strong>Container re-encode:</strong> Trims cleanly using <span class="mono">libx264 / aac</span> without keyframe drift.
      </div>
    `;
  } else if (tab === 'join') {
    const clip1Name = state.video1.path ? escapeHtml(state.video1.name || getBasename(state.video1.path)) : 'Empty slot';
    const clip2Name = state.video2.path ? escapeHtml(state.video2.name || getBasename(state.video2.path)) : 'Empty slot';
    paramsHTML = `
      <div class="ins-section">
        <div class="ins-section-label"><span>Concatenation Order</span></div>
        <div class="advisory-box">
          <div style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;"><strong>01</strong> · ${clip1Name}</div>
          <div style="margin-top:4px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;"><strong>02</strong> · ${clip2Name}</div>
        </div>
        <div class="advisory-box">
          Requires matching resolution & audio streams for <span class="mono">concat=n=2:v=1:a=1</span> stitching.
        </div>
      </div>
    `;
  } else if (tab === 'pace') {
    const presets = [0.25, 0.5, 1.0, 1.5, 2.0, 4.0];
    paramsHTML = `
      <div class="ins-section">
        <div class="ins-section-label"><span>Playback Velocity</span></div>
        <div class="param-block">
          <div class="param-head">
            <span class="param-name">Multiplier</span>
            <span id="pace-badge" class="param-badge">${state.pace.toFixed(1)}×</span>
          </div>
          <input id="slider-pace" type="range" class="nle-range" min="0.1" max="5.0" step="0.1" value="${state.pace}" ${!loaded ? 'disabled' : ''} oninput="window.updatePace(this.value)" />
          <div class="chip-row">
            ${presets.map(p => `<button class="chip-btn pace-chip ${Math.abs(state.pace - p) < 0.01 ? 'active' : ''}" data-val="${p}" ${!loaded ? 'disabled' : ''} onclick="window.updatePace(${p})">${p}×</button>`).join('')}
          </div>
        </div>
      </div>

      <div class="ins-section">
        <div class="ins-section-label"><span>Audio Handling</span></div>
        <div class="segmented" style="width:100%; display:grid; grid-template-columns:1fr 1fr;">
          <button class="seg-btn ${state.paceAudio === 'scale' ? 'active' : ''}" onclick="window.updatePaceAudio('scale')">Scale Speed</button>
          <button class="seg-btn ${state.paceAudio === 'repeat' ? 'active' : ''}" onclick="window.updatePaceAudio('repeat')">Loop Original</button>
        </div>
        <div class="advisory-box">
          ${state.paceAudio === 'scale'
            ? 'Chains <span class="mono">atempo</span> filters to match video duration smoothly.'
            : 'Keeps original audio speed and loops/trims to match target duration.'}
        </div>
      </div>
    `;
  } else if (tab === 'stabilize') {
    const maxWorkers = navigator.hardwareConcurrency || 4;
    const workerOpts = Array.from({ length: maxWorkers }, (_, i) =>
      `<option value="${i + 1}" ${state.stabilizeWorkers === i + 1 ? 'selected' : ''}>${i + 1} worker${i > 0 ? 's' : ''}</option>`
    ).join('');
    paramsHTML = `
      <div class="ins-section">
        <div class="ins-section-label"><span>Transfer Parameters</span></div>
        <div class="param-block">
          <div class="param-head">
            <span class="param-name">Dark Protect (L* threshold)</span>
            <span id="threshold-badge" class="param-badge">${state.stabilizeThreshold.toFixed(3)}</span>
          </div>
          <input id="slider-threshold" type="range" class="nle-range" min="0" max="1" step="0.005" value="${state.stabilizeThreshold}" ${!loaded ? 'disabled' : ''} oninput="window.updateStabilizeThreshold(this.value)" />
        </div>

        <div class="param-block">
          <div class="param-head">
            <span class="param-name">Parallel Workers</span>
          </div>
          <select class="nle-select" ${!loaded ? 'disabled' : ''} onchange="window.updateStabilizeWorkers(this.value)">${workerOpts}</select>
        </div>
      </div>
      <div class="advisory-box">
        <strong>Memory note:</strong> Decodes all frames into RAM before Reinhard CIELAB mapping against Frame 0. Increase Dark Protect near <span class="mono">0.500</span> if dark pixels show chroma flashes.
      </div>
    `;
  } else if (tab === 'extract') {
    const videoEl = typeof document !== 'undefined' ? document.getElementById('v-video1') : null;
    const curFrame = videoEl && fps > 0 ? Math.floor((videoEl.currentTime || 0) * fps) : 0;
    paramsHTML = `
      <div class="ins-section">
        <div class="ins-section-label"><span>Target Frame</span></div>
        <div class="param-block">
          <div class="param-head">
            <span class="param-name">Playhead Position</span>
          </div>
          <div id="extract-frame-badge" class="param-badge" style="padding: 6px 8px; text-align: center;">Frame ${curFrame} · ${framesToTime(curFrame, fps)}</div>
          <div class="stepper-row" style="grid-template-columns: 1fr 1fr; margin-top: 2px;">
            <button class="mini-btn" onclick="window.stepVideo(-1)" ${!loaded ? 'disabled' : ''}>Step -1f (←)</button>
            <button class="mini-btn" onclick="window.stepVideo(1)" ${!loaded ? 'disabled' : ''}>Step +1f (→)</button>
          </div>
        </div>
        <div class="advisory-box">
          Captures lossless <span class="mono">.png</span> at the exact selected frame timestamp.
        </div>
      </div>
    `;
  } else if (tab === 'compare') {
    paramsHTML = `
      <div class="ins-section">
        <div class="ins-section-label"><span>Comparison Workspace</span></div>
        <div class="toggle-row ${state.compareSync ? 'is-on' : ''}" role="checkbox" aria-checked="${state.compareSync}" tabindex="0" onclick="window.toggleCompareSync()">
          <div class="toggle-copy">
            <span class="toggle-title">Synchronized Transport</span>
            <span class="toggle-sub">Play, step & scrub loaded slots together</span>
          </div>
          <div class="switch-track"><div class="switch-thumb"></div></div>
        </div>
        <div class="advisory-box">
          Supports up to 10 concurrent video or image slots without leaving the workspace.
        </div>
      </div>
    `;
  }

  const hasOut = !!state.output;
  const outputName = hasOut ? escapeHtml(getBasename(state.output)) : '';
  const canRun = canProcessState(state);
  const ctaLabel = state.isProcessing
    ? (tab === 'extract' ? 'Capturing...' : 'Processing...')
    : (tab === 'extract' ? 'Extract Current Frame' : `Run ${mode.label}`);

  const durDisplay = loaded && meta.duration > 0
    ? `${meta.duration.toFixed(2)}s`
    : (loaded && totalFrames > 0 && fps > 0 ? `${(totalFrames / fps).toFixed(2)}s` : '—');

  return `
    <aside class="inspector">
      <div class="inspector-header">
        <div class="inspector-title">${mode.label}</div>
        <div class="inspector-desc">${mode.desc}</div>
      </div>

      ${tab !== 'compare' ? `
        <div class="specs-strip">
          <div class="spec-cell">
            <div class="spec-label">Frames</div>
            <div class="spec-val">${loaded && totalFrames > 0 ? totalFrames : '—'}</div>
          </div>
          <div class="spec-cell">
            <div class="spec-label">FPS</div>
            <div class="spec-val">${loaded && fps > 0 ? fps.toFixed(1) : '—'}</div>
          </div>
          <div class="spec-cell">
            <div class="spec-label">Duration</div>
            <div class="spec-val">${durDisplay}</div>
          </div>
        </div>
      ` : ''}

      <div class="inspector-body">
        ${paramsHTML}
      </div>

      ${tab !== 'compare' ? `
        <div class="inspector-footer">
          ${hasOut ? `
            <div class="output-banner">
              <div class="output-banner-head">
                <span class="output-status-label">Output Ready</span>
                <span class="mono output-filename">${outputName}</span>
              </div>
              <div class="output-actions">
                <button class="btn-secondary-accent" onclick="window.useAsInput()">${ICONS.promote} Use as Input</button>
                <button class="btn-save-solid" onclick="window.saveResult()">${ICONS.save} Save As...</button>
                <button class="btn-discard-full" onclick="window.discardResult()">Discard Output</button>
              </div>
            </div>
          ` : ''}
          <button class="run-cta" onclick="window.startProcessing()" ${canRun ? '' : 'disabled'}>
            ${ctaLabel}
          </button>
        </div>
      ` : ''}
    </aside>
  `;
}

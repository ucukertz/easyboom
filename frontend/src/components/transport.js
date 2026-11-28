import { ICONS } from '../icons.js';
import { framesToTime, rulerTC, shortTC } from '../utils/timecode.js';

export function computeTransportKey(state) {
  const tab = state.activeTab;
  if (tab === 'compare') {
    return `compare::${state.compareSync}`;
  }
  if (tab === 'join' || !state.video1.path) {
    return `hidden::${tab}::${!!state.video1.path}`;
  }
  const meta = state.video1Meta || {};
  return `${tab}::${state.video1.path}::${meta.frames || 0}::${meta.fps || 0}::${state.loopPreview}`;
}

export function renderTransportDock(state) {
  const tab = state.activeTab;

  if (tab === 'compare') {
    if (!state.compareSync) return '';
    return `
      <div class="transport-dock">
        <div class="transport-row">
          <div class="transport-controls">
            <button id="btn-play-toggle" class="t-btn play-primary" onclick="window.togglePrimaryPlay()" title="Play/Pause All (Space)">${ICONS.play}</button>
            <button class="t-btn" onclick="window.stepVideo(-1)" title="Step -1 frame (←)">${ICONS.stepBack}</button>
            <button class="t-btn" onclick="window.stepVideo(1)" title="Step +1 frame (→)">${ICONS.stepFwd}</button>
          </div>
          <div class="tc-readout">
            <span id="tc-main" class="tc-main">Synced Transport</span>
            <span id="tc-frame" class="tc-sub">All loaded slots</span>
          </div>
          <span class="kbd-hint">Space · ← →</span>
        </div>
      </div>
    `;
  }

  if (tab === 'join' || !state.video1.path) return '';

  const meta = state.video1Meta || {};
  const totalFrames = meta.frames || 0;
  const fps = meta.fps || 0;
  const hasTrim = tab === 'boomerang' || tab === 'cut';

  const inFrame = tab === 'boomerang' ? state.excludeStart : state.cutStartFrame;
  const outFrame = tab === 'boomerang' ? state.excludeFrames : state.cutEndFrame;
  const leftPct = totalFrames > 0 ? (inFrame / totalFrames) * 100 : 0;
  const rightPct = totalFrames > 0 ? (outFrame / totalFrames) * 100 : 100;

  const videoEl = typeof document !== 'undefined' ? document.getElementById('v-video1') : null;
  const curTime = videoEl ? (videoEl.currentTime || 0) : 0;
  const curFrame = fps > 0 ? Math.floor(curTime * fps) : 0;
  const playPct = totalFrames > 0 && fps > 0
    ? Math.min(100, Math.max(0, (curFrame / totalFrames) * 100))
    : (videoEl && videoEl.duration > 0 ? (curTime / videoEl.duration) * 100 : 0);

  const rulerTicks = [0, 0.25, 0.5, 0.75, 1].map(p => {
    const tickFrame = Math.round(totalFrames * p);
    return `<span>${rulerTC(tickFrame, fps)}</span>`;
  }).join('');

  const markButtons = tab === 'boomerang' ? `
    <div class="mark-group">
      <button class="t-btn" onclick="window.fetchFromSource('boomerang-start')" title="Set Start In from playhead (I)">In [I]</button>
      <button class="t-btn" onclick="window.fetchFromSource('boomerang-end')" title="Set End Out from playhead (O)">Out [O]</button>
    </div>
  ` : tab === 'cut' ? `
    <div class="mark-group">
      <button class="t-btn" onclick="window.fetchFromSource('start')" title="Set Cut Start from playhead (I)">In [I]</button>
      <button class="t-btn" onclick="window.fetchFromSource('end')" title="Set Cut End from playhead (O)">Out [O]</button>
    </div>
  ` : `<span class="kbd-hint">Space · ← →</span>`;

  const isPlaying = videoEl ? !videoEl.paused : false;
  const isMuted = videoEl ? videoEl.muted : false;

  return `
    <div class="transport-dock">
      <div class="transport-row">
        <div class="transport-controls">
          <button id="btn-play-toggle" class="t-btn play-primary" onclick="window.togglePrimaryPlay()" title="Play/Pause (Space)">${isPlaying ? ICONS.pause : ICONS.play}</button>
          <button class="t-btn" onclick="window.stepVideo(-1)" title="Previous Frame (←)">${ICONS.stepBack}</button>
          <button class="t-btn" onclick="window.stepVideo(1)" title="Next Frame (→)">${ICONS.stepFwd}</button>
          <span class="t-divider"></span>
          <button id="btn-loop-toggle" class="t-btn ${state.loopPreview ? 'active' : ''}" onclick="window.togglePrimaryLoop()" title="Loop Preview">${ICONS.loop}</button>
          <button id="btn-mute-toggle" class="t-btn ${!isMuted ? 'active' : ''}" onclick="window.togglePrimaryMute()" title="Toggle Audio">${isMuted ? ICONS.muted : ICONS.volume}</button>
        </div>

        <div class="tc-readout">
          <span id="tc-main" class="tc-main">${framesToTime(curFrame, fps)} / ${framesToTime(totalFrames, fps)}</span>
          <span id="tc-frame" class="tc-sub">F ${String(curFrame).padStart(3, '0')} / ${totalFrames}</span>
        </div>

        ${markButtons}
      </div>

      <div class="timeline-wrap" id="timeline-wrap">
        <div class="timeline-ruler">${rulerTicks}</div>
        <div class="timeline-track" id="timeline-track">
          ${hasTrim ? `
            <div id="tl-excl-left" class="timeline-excluded-left" style="width:${leftPct}%"></div>
            <div id="tl-excl-right" class="timeline-excluded-right" style="width:${100 - rightPct}%"></div>
            <div id="tl-active-range" class="timeline-active-range" style="left:${leftPct}%; width:${Math.max(0, rightPct - leftPct)}%"></div>
            <div id="handle-in" class="trim-handle" style="left:${leftPct}%" title="Drag Start Frame"></div>
            <div id="handle-out" class="trim-handle" style="left:${rightPct}%" title="Drag End Frame"></div>
          ` : `
            <div id="timeline-fill" class="timeline-progress-fill" style="width:${playPct}%"></div>
          `}
          <div id="timeline-playhead" class="playhead" style="left:${playPct}%"></div>
        </div>
      </div>
    </div>
  `;
}

export function syncPrimaryTransportUI(state) {
  const videoEl = document.getElementById('v-video1');
  if (!videoEl) return;

  const meta = state.video1Meta || {};
  const totalFrames = meta.frames || 0;
  const fps = meta.fps || 0;
  const curTime = videoEl.currentTime || 0;
  const dur = videoEl.duration || 0;
  const curFrame = fps > 0 ? Math.min(totalFrames || Infinity, Math.floor(curTime * fps)) : 0;

  let playPct = 0;
  if (dur > 0) {
    playPct = Math.min(100, Math.max(0, (curTime / dur) * 100));
  } else if (totalFrames > 0 && fps > 0) {
    playPct = Math.min(100, Math.max(0, (curFrame / totalFrames) * 100));
  }

  const tcMain = document.getElementById('tc-main');
  const tcFrame = document.getElementById('tc-frame');
  const playhead = document.getElementById('timeline-playhead');
  const fill = document.getElementById('timeline-fill');
  const extractBadge = document.getElementById('extract-frame-badge');
  const playBtn = document.getElementById('btn-play-toggle');
  const muteBtn = document.getElementById('btn-mute-toggle');

  if (tcMain) tcMain.textContent = `${framesToTime(curFrame, fps)} / ${framesToTime(totalFrames, fps)}`;
  if (tcFrame) tcFrame.textContent = `F ${String(curFrame).padStart(3, '0')} / ${totalFrames}`;
  if (playhead) playhead.style.left = `${playPct}%`;
  if (fill) fill.style.width = `${playPct}%`;
  if (extractBadge) extractBadge.textContent = `Frame ${curFrame} · ${framesToTime(curFrame, fps)}`;
  if (playBtn) playBtn.innerHTML = videoEl.paused ? ICONS.play : ICONS.pause;
  if (muteBtn) {
    muteBtn.innerHTML = videoEl.muted ? ICONS.muted : ICONS.volume;
    muteBtn.classList.toggle('active', !videoEl.muted);
  }
}

export function syncTrimVisuals(state) {
  const tab = state.activeTab;
  if (tab !== 'boomerang' && tab !== 'cut') return;

  const meta = state.video1Meta || {};
  const totalFrames = meta.frames || 0;
  const fps = meta.fps || 0;
  const start = tab === 'boomerang' ? state.excludeStart : state.cutStartFrame;
  const end = tab === 'boomerang' ? state.excludeFrames : state.cutEndFrame;

  const leftPct = totalFrames > 0 ? (start / totalFrames) * 100 : 0;
  const rightPct = totalFrames > 0 ? (end / totalFrames) * 100 : 100;

  const exL = document.getElementById('tl-excl-left');
  const exR = document.getElementById('tl-excl-right');
  const rangeBar = document.getElementById('tl-active-range');
  const hIn = document.getElementById('handle-in');
  const hOut = document.getElementById('handle-out');

  if (exL) exL.style.width = `${leftPct}%`;
  if (exR) exR.style.width = `${100 - rightPct}%`;
  if (rangeBar) {
    rangeBar.style.left = `${leftPct}%`;
    rangeBar.style.width = `${Math.max(0, rightPct - leftPct)}%`;
  }
  if (hIn) hIn.style.left = `${leftPct}%`;
  if (hOut) hOut.style.left = `${rightPct}%`;

  const inBadge = document.getElementById('in-badge');
  const outBadge = document.getElementById('out-badge');
  const inSlider = document.getElementById('slider-in');
  const outSlider = document.getElementById('slider-out');
  const durSummary = document.getElementById('trim-duration-summary');

  if (inBadge) inBadge.textContent = `F ${start} · ${shortTC(start, fps)}`;
  if (outBadge) outBadge.textContent = `F ${end} · ${shortTC(end, fps)}`;
  if (inSlider && document.activeElement !== inSlider) inSlider.value = String(start);
  if (outSlider && document.activeElement !== outSlider) outSlider.value = String(end);
  if (durSummary) {
    const kept = Math.max(0, end - start);
    const durStr = fps > 0 ? `${(kept / fps).toFixed(2)}s` : '0.00s';
    durSummary.textContent = `${kept} frames · ${durStr} selection`;
  }
}

export function attachPrimaryVideoAndTimeline(state) {
  const videoEl = document.getElementById('v-video1');
  if (videoEl) {
    videoEl.loop = state.loopPreview;
    if (!videoEl.dataset.boundTransport) {
      videoEl.dataset.boundTransport = '1';
      const onUpdate = () => syncPrimaryTransportUI(state);
      videoEl.addEventListener('play', onUpdate);
      videoEl.addEventListener('pause', onUpdate);
      videoEl.addEventListener('timeupdate', onUpdate);
      videoEl.addEventListener('seeked', onUpdate);
      videoEl.addEventListener('loadedmetadata', onUpdate);
      videoEl.addEventListener('volumechange', onUpdate);
    }
    syncPrimaryTransportUI(state);
  }
}

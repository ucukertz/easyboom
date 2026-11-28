import { ICONS } from '../icons.js';
import { escapeHtml, getBasename, isImagePath, shortTC } from '../utils/timecode.js';

export function renderStageToolbar(state) {
  const tab = state.activeTab;

  if (tab === 'compare') {
    const visibleSlots = state.compareMedia.slice(0, state.compareVisibleCount);
    const loadedCount = visibleSlots.filter(s => !!s.path).length;
    return `
      <div class="stage-toolbar">
        <div class="stage-file-group">
          <span class="stage-role-tag">Compare</span>
          <span class="stage-filename">${loadedCount} loaded · ${state.compareVisibleCount} / 10 slots</span>
        </div>
        <div class="stage-actions">
          <div class="segmented">
            <button class="seg-btn ${state.compareGridMode === 'auto' ? 'active' : ''}" onclick="window.setCompareGrid('auto')">Auto</button>
            <button class="seg-btn ${state.compareGridMode === '2' ? 'active' : ''}" onclick="window.setCompareGrid('2')">2-Col</button>
            <button class="seg-btn ${state.compareGridMode === '3' ? 'active' : ''}" onclick="window.setCompareGrid('3')">3-Col</button>
          </div>
          <button class="ghost-btn" onclick="window.addCompareSlot()" ${state.compareVisibleCount >= 10 ? 'disabled' : ''}>${ICONS.plus} Add Slot</button>
          <button class="ghost-btn danger" onclick="window.clearAllCompare()">Clear All</button>
        </div>
      </div>
    `;
  }

  if (tab === 'join') {
    const both = !!state.video1.path && !!state.video2.path;
    const hasOut = !!state.output;
    const label = both
      ? `${escapeHtml(state.video1.name || getBasename(state.video1.path))} + ${escapeHtml(state.video2.name || getBasename(state.video2.path))}`
      : 'Load 2 clips to concatenate';
    return `
      <div class="stage-toolbar">
        <div class="stage-file-group">
          <span class="stage-role-tag">Sequence</span>
          <span class="stage-filename">${label}</span>
        </div>
        <div class="stage-actions">
          ${hasOut ? `
            <div class="segmented">
              <button class="seg-btn ${state.viewMode === 'split' ? 'active' : ''}" onclick="window.setViewMode('split')">Inputs</button>
              <button class="seg-btn ${state.viewMode === 'output' ? 'active' : ''}" onclick="window.setViewMode('output')">Joined Output</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  const loaded = !!state.video1.path;
  const hasOut = !!state.output;
  const fileName = state.video1.name || getBasename(state.video1.path);
  const meta = state.video1Meta;
  const metaStr = loaded && meta?.frames > 0
    ? `${meta.frames}f · ${(meta.fps || 0).toFixed(1)} fps`
    : '';

  return `
    <div class="stage-toolbar">
      <div class="stage-file-group">
        <span class="stage-role-tag">Source</span>
        <span class="stage-filename">${loaded ? escapeHtml(fileName) : 'No media loaded'}</span>
        ${metaStr ? `<span class="stage-meta-inline">${metaStr}</span>` : ''}
      </div>
      <div class="stage-actions">
        ${hasOut ? `
          <div class="segmented">
            <button class="seg-btn ${state.viewMode === 'split' ? 'active' : ''}" onclick="window.setViewMode('split')">Split</button>
            <button class="seg-btn ${state.viewMode === 'output' ? 'active' : ''}" onclick="window.setViewMode('output')">Output</button>
            <button class="seg-btn ${state.viewMode === 'input' ? 'active' : ''}" onclick="window.setViewMode('input')">Source</button>
          </div>
        ` : ''}
        ${loaded ? `<button class="ghost-btn danger" onclick="window.clearVideo(event, 'video1')">Clear</button>` : ''}
      </div>
    </div>
  `;
}

function renderDropEmpty(target, title) {
  return `
    <div class="drop-empty"
         data-drop-target="${target}"
         ondrop="window.handleDrop(event, '${target}')"
         ondragover="window.handleDragOver(event, '${target}')"
         ondragleave="window.handleDragLeave(event)"
         onclick="window.pickFile('${target}')">
      <div class="drop-empty-icon">${ICONS.upload}</div>
      <div class="drop-title">${escapeHtml(title)}</div>
      <div class="drop-sub">Drag & drop or click to select · MP4 · MOV · AVI · MKV</div>
    </div>
  `;
}

function renderMiniTransport(videoId) {
  return `
    <div class="mini-transport" data-mini-for="${videoId}">
      <button class="t-btn" data-mini-play="${videoId}" title="Play/Pause" style="height:20px; min-width:22px; padding:0 4px;">${ICONS.play}</button>
      <input type="range" class="mini-scrub" data-mini-scrub="${videoId}" min="0" max="1000" value="0" />
      <span class="mini-tc" data-mini-tc="${videoId}">00:00.000</span>
      <button class="t-btn" data-mini-mute="${videoId}" title="Mute/Unmute" style="height:20px; min-width:22px; padding:0 4px;">${ICONS.volume}</button>
    </div>
  `;
}

function renderMonitorFrame(path, name, type, target, opts = {}) {
  const isResult = type === 'result';
  const fileName = escapeHtml(name || getBasename(path));
  const isImage = isImagePath(path);
  const videoId = isResult ? 'v-result' : `v-${target}`;
  const showMiniTransport = !isImage && (opts.forceMiniTransport || isResult);

  const badgeText = isResult
    ? `OUT · ${fileName}`
    : `${opts.badgePrefix || 'SRC'} · ${fileName}`;

  const safeSrcPath = escapeHtml(path);
  const mediaTag = isImage
    ? `<img src="/preview/${safeSrcPath}" class="monitor-media" alt="${fileName}" />`
    : `<video id="${videoId}" src="/preview/${safeSrcPath}" class="monitor-media" loop preload="auto" onclick="window.handleMonitorVideoClick(event, '${videoId}')"></video>`;

  return `
    <div class="monitor-frame ${isResult ? 'is-output' : ''}"
         ${!isResult ? `data-drop-target="${target}" ondrop="window.handleDrop(event, '${target}')" ondragover="window.handleDragOver(event, '${target}')" ondragleave="window.handleDragLeave(event)"` : ''}>
      <div class="monitor-badge-bar">
        <span class="monitor-pill ${isResult ? 'out' : ''}">${badgeText}</span>
        ${!isResult && opts.showInlineClear ? `<button class="ghost-btn danger" style="pointer-events:auto;" onclick="window.clearVideo(event, '${target}')">Clear</button>` : ''}
      </div>
      <div class="monitor-media-wrap">
        ${mediaTag}
      </div>
      ${showMiniTransport ? renderMiniTransport(videoId) : ''}
    </div>
  `;
}

export function computeStageKey(state) {
  const tab = state.activeTab;
  if (tab === 'compare') {
    const paths = state.compareMedia.slice(0, state.compareVisibleCount).map(m => m.path).join('|');
    return `compare::${state.compareVisibleCount}::${state.compareGridMode}::${paths}`;
  }
  if (tab === 'join') {
    return `join::${state.viewMode}::${state.video1.path}::${state.video2.path}::${state.output || ''}`;
  }
  return `${tab}::${state.viewMode}::${state.video1.path}::${state.output || ''}`;
}

export function renderMediaWellContent(state) {
  const tab = state.activeTab;

  if (tab === 'compare') {
    const visible = state.compareMedia.slice(0, state.compareVisibleCount);
    const cols = state.compareGridMode === 'auto'
      ? (visible.length <= 2 ? 'repeat(2, minmax(0, 1fr))' : 'repeat(auto-fit, minmax(300px, 1fr))')
      : `repeat(${state.compareGridMode}, minmax(0, 1fr))`;

    const cards = visible.map((media, index) => {
      const target = `compareMedia[${index}]`;
      const isImg = isImagePath(media.path);
      const vidId = `v-${target}`;
      const fileLabel = media.path ? escapeHtml(media.name || getBasename(media.path)) : 'Empty Slot';
      const canRemoveEmpty = !media.path && state.compareVisibleCount > 2;

      return `
        <div class="compare-slot"
             data-drop-target="${target}"
             ondrop="window.handleDrop(event, '${target}')"
             ondragover="window.handleDragOver(event, '${target}')"
             ondragleave="window.handleDragLeave(event)">
          <div class="compare-slot-head">
            <span class="mono" style="font-size: 11px; color: var(--text-secondary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
              S${index + 1} · ${fileLabel}
            </span>
            <div style="display:flex; gap:4px; flex-shrink:0;">
              ${media.path
                ? `<button class="mini-btn" style="height:20px; padding:0 6px; font-size:10px;" onclick="window.clearVideo(event, '${target}')">Clear</button>`
                : (canRemoveEmpty ? `<button class="mini-btn" style="height:20px; padding:0 6px; font-size:10px;" onclick="window.removeCompareSlot(${index})">Remove</button>` : '')
              }
            </div>
          </div>
          <div class="compare-slot-body">
            ${media.path ? `
              <div class="monitor-media-wrap">
                ${isImg
                  ? `<img src="/preview/${escapeHtml(media.path)}" class="monitor-media" alt="${fileLabel}" />`
                  : `<video id="${vidId}" src="/preview/${escapeHtml(media.path)}" class="monitor-media" loop preload="auto" onclick="window.handleMonitorVideoClick(event, '${vidId}')"></video>`
                }
              </div>
              ${!isImg ? renderMiniTransport(vidId) : ''}
            ` : `
              <div class="compare-slot-empty" onclick="window.pickFile('${target}')">
                ${ICONS.plus}
                <span style="font-size:11.5px;">Drop media or click to browse</span>
              </div>
            `}
          </div>
        </div>
      `;
    }).join('');

    const addTile = state.compareVisibleCount < 10 ? `
      <div class="compare-add-tile" onclick="window.addCompareSlot()">
        ${ICONS.plus}
        <span style="font-size: 12px; font-weight: 500;">Add Comparison Slot</span>
        <span class="mono" style="font-size: 10.5px; color: var(--text-muted);">${state.compareVisibleCount} / 10 active</span>
      </div>
    ` : '';

    return {
      scrollable: true,
      html: `<div class="compare-grid" style="grid-template-columns: ${cols};">${cards}${addTile}</div>`,
    };
  }

  if (tab === 'join') {
    const hasOut = !!state.output;
    if (hasOut && state.viewMode === 'output') {
      return {
        scrollable: false,
        html: renderMonitorFrame(state.output, getBasename(state.output), 'result', 'result', { forceMiniTransport: true }),
      };
    }

    const leftSlot = state.video1.path
      ? renderMonitorFrame(state.video1.path, state.video1.name, 'input', 'video1', {
          badgePrefix: 'CLIP 01',
          showInlineClear: true,
          forceMiniTransport: true,
        })
      : renderDropEmpty('video1', 'Clip 01 — Drop first video or click to browse');

    const rightSlot = state.video2.path
      ? renderMonitorFrame(state.video2.path, state.video2.name, 'input', 'video2', {
          badgePrefix: 'CLIP 02',
          showInlineClear: true,
          forceMiniTransport: true,
        })
      : renderDropEmpty('video2', 'Clip 02 — Drop second video or click to browse');

    return {
      scrollable: false,
      html: leftSlot + rightSlot,
    };
  }

  // Single-input tools (Boomerang, Cut, Pace, Stabilize, Extract)
  const hasOut = !!state.output;
  if (!state.video1.path && !hasOut) {
    return {
      scrollable: false,
      html: renderDropEmpty('video1', 'Drop video file or click to browse'),
    };
  }

  const showSrc = !hasOut || state.viewMode === 'split' || state.viewMode === 'input';
  const showOut = hasOut && (state.viewMode === 'split' || state.viewMode === 'output');

  const srcHtml = showSrc
    ? (state.video1.path
        ? renderMonitorFrame(state.video1.path, state.video1.name, 'input', 'video1', { badgePrefix: 'SRC' })
        : renderDropEmpty('video1', 'Drop video file or click to browse'))
    : '';

  const outHtml = showOut
    ? renderMonitorFrame(state.output, getBasename(state.output), 'result', 'result', { forceMiniTransport: true })
    : '';

  return {
    scrollable: false,
    html: srcHtml + outHtml,
  };
}

/**
 * Bind secondary/mini transport bars to their corresponding <video> elements.
 */
export function bindMiniTransports(container) {
  if (!container) return;
  container.querySelectorAll('.mini-transport').forEach(bar => {
    const vidId = bar.getAttribute('data-mini-for');
    const videoEl = document.getElementById(vidId);
    if (!videoEl) return;

    const playBtn = bar.querySelector(`[data-mini-play="${vidId}"]`);
    const scrub = bar.querySelector(`[data-mini-scrub="${vidId}"]`);
    const tc = bar.querySelector(`[data-mini-tc="${vidId}"]`);
    const muteBtn = bar.querySelector(`[data-mini-mute="${vidId}"]`);

    const syncBar = () => {
      if (playBtn) playBtn.innerHTML = videoEl.paused ? ICONS.play : ICONS.pause;
      if (muteBtn) muteBtn.innerHTML = videoEl.muted ? ICONS.muted : ICONS.volume;
      const dur = videoEl.duration || 0;
      const cur = videoEl.currentTime || 0;
      if (scrub && dur > 0 && document.activeElement !== scrub) {
        scrub.value = String(Math.round((cur / dur) * 1000));
      }
      if (tc) {
        tc.textContent = `${shortTC(Math.round(cur * 30), 30)} / ${shortTC(Math.round(dur * 30), 30)}`;
      }
    };

    if (playBtn) {
      playBtn.onclick = (e) => {
        e.stopPropagation();
        if (videoEl.paused) videoEl.play().catch(() => {});
        else videoEl.pause();
      };
    }

    if (muteBtn) {
      muteBtn.onclick = (e) => {
        e.stopPropagation();
        videoEl.muted = !videoEl.muted;
        syncBar();
      };
    }

    if (scrub) {
      scrub.oninput = (e) => {
        e.stopPropagation();
        const dur = videoEl.duration || 0;
        if (dur > 0) {
          videoEl.currentTime = (parseFloat(scrub.value) / 1000) * dur;
        }
      };
    }

    videoEl.addEventListener('play', syncBar);
    videoEl.addEventListener('pause', syncBar);
    videoEl.addEventListener('timeupdate', syncBar);
    videoEl.addEventListener('loadedmetadata', syncBar);
    videoEl.addEventListener('seeked', syncBar);
    videoEl.addEventListener('volumechange', syncBar);
    syncBar();
  });
}

const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp']);

/**
 * Format a frame index into HH:MM:SS.mmm timecode.
 * @param {number} frames
 * @param {number} fps
 * @returns {string}
 */
export function framesToTime(frames, fps) {
  if (!fps || fps <= 0) return '00:00:00.000';
  const totalSeconds = Math.max(0, frames) / fps;
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.floor(totalSeconds % 60);
  const ms = Math.floor((totalSeconds % 1) * 1000);
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(ms, 3)}`;
}

/**
 * Format a frame index into compact MM:SS.mmm timecode.
 * @param {number} frames
 * @param {number} fps
 * @returns {string}
 */
export function shortTC(frames, fps) {
  if (!fps || fps <= 0) return '00:00.000';
  const totalSeconds = Math.max(0, frames) / fps;
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  const ms = Math.floor((totalSeconds % 1) * 1000);
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  return `${pad(m)}:${pad(s)}.${pad(ms, 3)}`;
}

/**
 * Format a frame index into MM:SS.cc ruler tick label.
 * @param {number} frames
 * @param {number} fps
 * @returns {string}
 */
export function rulerTC(frames, fps) {
  if (!fps || fps <= 0) return '00:00.00';
  const totalSeconds = Math.max(0, frames) / fps;
  const m = Math.floor(totalSeconds / 60);
  const s = (totalSeconds % 60).toFixed(2).padStart(5, '0');
  return `${String(m).padStart(2, '0')}:${s}`;
}

/**
 * Extract basename from Windows or POSIX file paths.
 * @param {string} filePath
 * @returns {string}
 */
export function getBasename(filePath) {
  if (!filePath) return '';
  return String(filePath).split(/[\\/]/).pop() || '';
}

/**
 * Check whether a file path points to a supported still image format.
 * @param {string} filePath
 * @returns {boolean}
 */
export function isImagePath(filePath) {
  if (!filePath) return false;
  const ext = String(filePath).split('.').pop().toLowerCase();
  return IMAGE_EXTENSIONS.has(ext);
}

/**
 * Escape HTML special characters before injecting text into templates.
 * @param {string} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

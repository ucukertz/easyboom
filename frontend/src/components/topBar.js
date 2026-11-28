import { MODES } from '../state.js';
import { ICONS } from '../icons.js';

export function renderTopBar(state) {
  const modeButtons = MODES.map(m => `
    <button class="mode-btn ${state.activeTab === m.id ? 'active' : ''}"
            data-tab="${m.id}"
            onclick="window.switchTab('${m.id}')">
      ${ICONS[m.id]}
      <span>${m.label}</span>
    </button>
  `).join('');

  return `
    <header class="studio-bar">
      <div class="brand">
        <img src="/logo-universal.png" class="brand-icon" alt="EasyBoom Logo" />
        <span class="brand-name">EasyBoom</span>
        <span class="brand-ver">v1.1.0</span>
      </div>
      <nav class="mode-rail" aria-label="Tools">
        ${modeButtons}
      </nav>
      <div class="bar-right"></div>
    </header>
  `;
}

import { ICONS } from '../icons.js';
import { escapeHtml } from '../utils/timecode.js';

export function renderConsoleShell() {
  return `
    <footer class="console-drawer" id="console-drawer">
      <div class="console-bar" onclick="window.toggleConsole()">
        <div class="status-left">
          <span class="status-dot" id="status-indicator"></span>
          <span class="status-line" id="status-line">&gt; Ready.</span>
        </div>
        <div class="console-right">
          <button class="mini-btn" style="height:20px; font-size:10px; padding:0 6px;" onclick="window.clearLogs(event)">Clear</button>
          <span id="console-count">Logs (0)</span>
          <span class="chevron-icon">${ICONS.chevron}</span>
        </div>
      </div>
      <div class="console-body" id="terminal"></div>
    </footer>
  `;
}

export function updateConsoleDOM(state) {
  const drawer = document.getElementById('console-drawer');
  if (drawer) {
    drawer.classList.toggle('expanded', !state.consoleCollapsed);
  }

  const indicator = document.getElementById('status-indicator');
  if (indicator) {
    indicator.className = 'status-dot';
    if (state.isProcessing) {
      indicator.classList.add('processing');
    } else if (state.output) {
      indicator.classList.add('ready');
    } else if (state.logs.some(l => l.includes('error') || l.includes('failed') || l.startsWith('!'))) {
      indicator.classList.add('error');
    }
  }

  const statusLine = document.getElementById('status-line');
  if (statusLine) {
    const last = state.logs[state.logs.length - 1] || '> Ready.';
    statusLine.textContent = last;
  }

  const countEl = document.getElementById('console-count');
  if (countEl) {
    countEl.textContent = `Logs (${state.logs.length})`;
  }

  const terminal = document.getElementById('terminal');
  if (terminal) {
    const logHTML = state.logs.length === 0
      ? '<div class="log-cmd">&gt; Ready.</div>'
      : state.logs.map(line => {
          const cls = line.startsWith('!') ? 'log-err' : line.startsWith('>') ? 'log-cmd' : '';
          return `<div class="${cls}">${escapeHtml(line)}</div>`;
        }).join('');
    if (terminal.innerHTML !== logHTML) {
      terminal.innerHTML = logHTML;
      terminal.scrollTop = terminal.scrollHeight;
    }
  }
}

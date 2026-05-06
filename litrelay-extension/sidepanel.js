/**
 * LitRelay side-panel controller.
 */

// ─── DOM refs ─────────────────────────────────────────────────────────────────

const resultsSection   = document.getElementById('results-section');
const resultsBar       = document.getElementById('results-bar');
const resultsBarInfo   = document.getElementById('results-bar-info');
const resultsExpanded  = document.getElementById('results-expanded');
const resultsList      = document.getElementById('results-list');
const resultsHint      = document.getElementById('results-hint');
const statusBar      = document.getElementById('status-bar');
const statusText     = document.getElementById('status-text');
const paperCard      = document.getElementById('paper-card');
const paperTitleEl   = document.getElementById('paper-title');
const paperMetaEl    = document.getElementById('paper-meta');
const siteBadge      = document.getElementById('site-badge');
const methodPill     = document.getElementById('method-pill');
const btnSave        = document.getElementById('btn-save');
const saveIcon       = document.getElementById('save-icon');
const saveLabel      = document.getElementById('save-label');
const taskBar        = document.getElementById('task-bar');
const noKeysNotice   = document.getElementById('no-keys-notice');
const errorNotice    = document.getElementById('error-notice');
const responseArea   = document.getElementById('response-area');
const responseLabel  = document.getElementById('response-label');
const responseSource = document.getElementById('response-source');
const responseBody   = document.getElementById('response-body');
const citationBlock  = document.getElementById('citation-block');
const citationText   = document.getElementById('citation-text');
const btnCopy        = document.getElementById('btn-copy');
const chatWrapper    = document.getElementById('chat-wrapper');
const chatInput      = document.getElementById('chat-input');
const btnSend        = document.getElementById('btn-send');
const taskBtns       = document.querySelectorAll('.task-btn');

// ─── State ────────────────────────────────────────────────────────────────────

let paper          = null;
let history        = [];
let isSaved        = false;
let currentResults = [];
let selectedIdx    = -1;
let currentTabUrl  = null;
let reinitTimer    = null;

// ─── Header nav ───────────────────────────────────────────────────────────────

document.getElementById('btn-settings').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

document.getElementById('btn-refresh').addEventListener('click', () => {
  reinit();
});

document.getElementById('btn-dashboard').addEventListener('click', () => {
  openDashboard('library');
});

document.getElementById('btn-open-settings').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

// ─── Core init / reinit ───────────────────────────────────────────────────────

async function reinit() {
  // Reset state
  paper          = null;
  history        = [];
  isSaved        = false;
  currentResults = [];
  selectedIdx    = -1;

  // Reset UI
  paperCard.style.display      = 'none';
  taskBar.style.display        = 'none';
  chatWrapper.style.display    = 'none';
  responseArea.style.display   = 'none';
  citationBlock.style.display  = 'none';
  resultsSection.style.display = 'none';
  resultsBar.style.display     = 'none';
  resultsExpanded.style.display = 'block';
  hideError();
  noKeysNotice.style.display = 'none';

  setStatus('Detecting paper…', true);

  try {
    const data = await chrome.runtime.sendMessage({ action: 'extractFromTab' });

    if (!data || data.error) {
      setStatus(data?.message || 'Navigate to a paper page to begin.', false);
      return;
    }

    if (data.isSearchPage) {
      renderSearchResults(data.searchResults || []);
      setStatus('', false);
      return;
    }

    paper = data;

    const savedResp = await chrome.runtime.sendMessage({
      action: 'isPaperSaved', sourceUrl: paper.sourceUrl
    });
    isSaved = savedResp?.saved || false;

    renderPaperCard();
    taskBar.style.display     = 'flex';
    chatWrapper.style.display = 'block';
    setStatus('', false);
  } catch {
    setStatus('Navigate to a supported paper page to begin.', false);
  }
}

// Startup: record current tab URL then run first extraction
(async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) currentTabUrl = tab.url;
  } catch {}
  await reinit();
})();

// Auto-reinit when the active tab navigates to a new URL
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status !== 'complete') return;
  chrome.tabs.query({ active: true, currentWindow: true }, ([activeTab]) => {
    if (!activeTab || activeTab.id !== tabId) return;
    if (activeTab.url === currentTabUrl) return;
    currentTabUrl = activeTab.url;
    clearTimeout(reinitTimer);
    reinitTimer = setTimeout(reinit, 600);
  });
});

// Auto-reinit when the user switches to a different tab
chrome.tabs.onActivated.addListener(({ tabId }) => {
  chrome.tabs.get(tabId, tab => {
    if (chrome.runtime.lastError) return;
    if (tab.url === currentTabUrl) return;
    currentTabUrl = tab.url;
    clearTimeout(reinitTimer);
    reinitTimer = setTimeout(reinit, 300);
  });
});

// ─── Save / unsave ────────────────────────────────────────────────────────────

btnSave.addEventListener('click', async () => {
  if (!paper) return;
  btnSave.disabled = true;

  if (isSaved) {
    await chrome.runtime.sendMessage({ action: 'removeSavedPaper', sourceUrl: paper.sourceUrl });
    isSaved = false;
    saveIcon.textContent  = '＋';
    saveLabel.textContent = 'Save to Library';
    btnSave.classList.remove('saved');
  } else {
    await chrome.runtime.sendMessage({ action: 'savePaper', paper });
    isSaved = true;
    saveIcon.textContent  = '✓';
    saveLabel.textContent = 'Saved to Library';
    btnSave.classList.add('saved');
  }

  btnSave.disabled = false;
});

// ─── Task buttons ─────────────────────────────────────────────────────────────

taskBtns.forEach(btn => btn.addEventListener('click', () => runTask(btn.dataset.task)));

async function runTask(task) {
  if (!paper) return;
  setWorking(true, task);
  hideError();
  noKeysNotice.style.display = 'none';

  try {
    const resp = await chrome.runtime.sendMessage({ action: 'runAITask', task, paper, history });

    if (!resp || resp.error) {
      if (resp?.code === 'NO_KEYS') { noKeysNotice.style.display = 'block'; return; }
      showError(resp?.message || 'AI request failed. Try again.');
      return;
    }

    showResponse(task, resp);
  } catch (err) {
    showError(err.message);
  } finally {
    setWorking(false, null);
  }
}

// ─── Chat ─────────────────────────────────────────────────────────────────────

btnSend.addEventListener('click', sendChat);
chatInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); }
});
chatInput.addEventListener('input', () => {
  chatInput.style.height = 'auto';
  chatInput.style.height = Math.min(chatInput.scrollHeight, 90) + 'px';
});

async function sendChat() {
  const msg = chatInput.value.trim();
  if (!msg || !paper) return;
  chatInput.value = '';
  chatInput.style.height = 'auto';
  setWorking(true, 'chat');
  hideError();
  noKeysNotice.style.display = 'none';

  try {
    const resp = await chrome.runtime.sendMessage({
      action: 'runAITask', task: 'chat', paper, userMessage: msg, history
    });

    if (!resp || resp.error) {
      if (resp?.code === 'NO_KEYS') { noKeysNotice.style.display = 'block'; return; }
      showError(resp?.message || 'AI request failed.');
      return;
    }

    showResponse('chat', resp);
  } catch (err) {
    showError(err.message);
  } finally {
    setWorking(false, null);
  }
}

// ─── Copy citation → save + open dashboard ────────────────────────────────────

btnCopy.addEventListener('click', async () => {
  const text = citationText.textContent;
  if (!text || !paper) return;

  try {
    await navigator.clipboard.writeText(text);

    // Save paper to citations list
    await chrome.runtime.sendMessage({ action: 'saveCitation', paper });

    btnCopy.textContent = '✓ Copied!';
    setTimeout(() => { btnCopy.textContent = 'Copy & Save'; }, 1800);

    // Open / focus the dashboard on the Citations tab
    await openDashboard('citations');
  } catch {
    btnCopy.textContent = 'Failed';
    setTimeout(() => { btnCopy.textContent = 'Copy & Save'; }, 1500);
  }
});

// ─── Drop zone + URL input ────────────────────────────────────────────────────

const dropZone   = document.getElementById('drop-zone');
const dropLabel  = document.getElementById('drop-label');
const urlInput   = document.getElementById('url-input');
const btnAddUrl  = document.getElementById('btn-add-url');
const urlStatus  = document.getElementById('url-status');

// Drag events
dropZone.addEventListener('dragenter', e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
dropZone.addEventListener('dragover',  e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
dropZone.addEventListener('dragleave', e => { if (!dropZone.contains(e.relatedTarget)) dropZone.classList.remove('drag-over'); });

dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('drag-over');
  const url = (e.dataTransfer.getData('text/uri-list') ||
               e.dataTransfer.getData('URL') ||
               e.dataTransfer.getData('text/plain') || '').trim();
  if (url) addByUrl(url);
});

// Button / Enter key
btnAddUrl.addEventListener('click', () => {
  const url = urlInput.value.trim();
  if (url) addByUrl(url);
});
urlInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') { const url = urlInput.value.trim(); if (url) addByUrl(url); }
});

async function addByUrl(url) {
  // Basic URL validation
  try { new URL(url); } catch {
    setUrlStatus('error', 'Invalid URL — paste a full URL starting with https://');
    return;
  }

  setUrlStatus('loading', 'Fetching paper…');
  btnAddUrl.disabled = true;
  urlInput.disabled  = true;

  try {
    const resp = await chrome.runtime.sendMessage({ action: 'extractFromUrl', url });

    if (!resp || resp.error) {
      setUrlStatus('error', resp?.message || 'Could not extract paper from this URL.');
      return;
    }

    // Auto-save to library
    await chrome.runtime.sendMessage({ action: 'savePaper', paper: resp });

    const title = resp.title ? `"${resp.title.slice(0, 60)}${resp.title.length > 60 ? '…' : ''}"` : 'Paper';
    setUrlStatus('success', `✓ ${title} added to your library!`);
    urlInput.value = '';

    // Clear status after 3 s
    setTimeout(() => { urlStatus.style.display = 'none'; urlStatus.className = ''; }, 3000);
  } catch (err) {
    setUrlStatus('error', err.message || 'Something went wrong.');
  } finally {
    btnAddUrl.disabled = false;
    urlInput.disabled  = false;
  }
}

function setUrlStatus(type, msg) {
  urlStatus.className = type;
  if (type === 'loading') {
    urlStatus.innerHTML = `<span class="spinner"></span><span>${msg}</span>`;
  } else {
    urlStatus.textContent = msg;
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function openDashboard(tab = 'library') {
  const url = chrome.runtime.getURL(`dashboard.html#${tab}`);
  const allTabs = await chrome.tabs.query({});
  const existing = allTabs.find(t => t.url?.startsWith(chrome.runtime.getURL('dashboard.html')));
  if (existing) {
    await chrome.tabs.update(existing.id, { active: true, url });
    await chrome.windows.update(existing.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url });
  }
}

// ─── Scholar results list ─────────────────────────────────────────────────────

document.getElementById('btn-change-paper').addEventListener('click', () => {
  resultsBar.style.display      = 'none';
  resultsExpanded.style.display = 'block';
});

document.getElementById('btn-prev-result').addEventListener('click', () => navigateResult(-1));
document.getElementById('btn-next-result').addEventListener('click', () => navigateResult(+1));
document.getElementById('btn-export-csv').addEventListener('click', exportResultsCSV);
document.getElementById('btn-score-all').addEventListener('click', batchScore);

// Keyboard: n / ArrowRight = next result, p / ArrowLeft = prev (when no text input is focused)
document.addEventListener('keydown', e => {
  if (!currentResults.length) return;
  if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
  if (e.key === 'n' || e.key === 'ArrowRight') { e.preventDefault(); navigateResult(+1); }
  if (e.key === 'p' || e.key === 'ArrowLeft')  { e.preventDefault(); navigateResult(-1); }
});

function renderSearchResults(results) {
  if (!results.length) {
    setStatus('No results found on this page.', false);
    return;
  }

  currentResults = results;
  resultsHint.textContent = `${results.length} result${results.length !== 1 ? 's' : ''} — click to select`;
  resultsSection.style.display = 'block';

  resultsList.innerHTML = results.map((p, i) => {
    const meta = [
      p.authors?.slice(0, 2).join(', ') + (p.authors?.length > 2 ? ' et al.' : ''),
      p.year
    ].filter(Boolean).join(' · ');

    return `
      <div class="result-item" data-idx="${i}">
        <div class="result-info">
          <div class="result-title">${esc(p.title || 'Untitled')}</div>
          ${meta ? `<div class="result-meta">${esc(meta)}</div>` : ''}
        </div>
        <button class="result-select-btn" data-idx="${i}">Select</button>
      </div>`;
  }).join('');

  // Click on row or button selects the paper
  resultsList.querySelectorAll('.result-item, .result-select-btn').forEach(el => {
    el.addEventListener('click', e => {
      const idx = parseInt(e.currentTarget.dataset.idx, 10);
      selectSearchResult(results[idx], idx);
    });
  });
}

function selectSearchResult(selected, idx) {
  selectedIdx = idx;

  // Highlight selected row
  resultsList.querySelectorAll('.result-item').forEach((el, i) => {
    el.classList.toggle('selected', i === idx);
  });
  resultsList.querySelectorAll('.result-select-btn').forEach((el, i) => {
    el.textContent = i === idx ? '✓ Selected' : 'Select';
    el.classList.toggle('active', i === idx);
  });

  // Scroll selected row into view inside the list
  const selectedRow = resultsList.querySelector(`.result-item[data-idx="${idx}"]`);
  if (selectedRow) selectedRow.scrollIntoView({ block: 'nearest' });

  activatePaper(selected);
}

// ─── Storage listener — picks up Scholar "Analyze" button clicks ───────────────

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes.litrelay_pending?.newValue) return;
  const incoming = changes.litrelay_pending.newValue;
  chrome.storage.local.remove('litrelay_pending');

  // Mark corresponding row if results list is visible
  if (resultsSection.style.display !== 'none') {
    const matchIdx = currentResults.findIndex(r => r.title === incoming.title);
    if (matchIdx >= 0) selectedIdx = matchIdx;

    resultsList.querySelectorAll('.result-item').forEach((el, i) => {
      const match = i === matchIdx;
      el.classList.toggle('selected', match);
      const btn = el.querySelector('.result-select-btn');
      if (btn) { btn.textContent = match ? '✓ Selected' : 'Select'; btn.classList.toggle('active', match); }
    });
  }

  activatePaper(incoming);
});

async function activatePaper(selected) {
  paper   = selected;
  history = [];

  const savedResp = await chrome.runtime.sendMessage({
    action: 'isPaperSaved', sourceUrl: paper.sourceUrl
  });
  isSaved = savedResp?.saved || false;

  // Collapse results section to a compact bar
  if (resultsSection.style.display !== 'none') {
    updateNavBar();
    resultsExpanded.style.display = 'none';
    resultsBar.style.display      = 'flex';
  }

  renderPaperCard();
  taskBar.style.display     = 'flex';
  chatWrapper.style.display = 'block';
  responseArea.style.display  = 'none';
  citationBlock.style.display = 'none';
  hideError();

  paperCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function updateNavBar() {
  const n   = currentResults.length;
  const pos = selectedIdx >= 0 ? selectedIdx + 1 : '–';
  resultsBarInfo.textContent = `${pos} of ${n} · ${currentResults[0]?.sourceSite || 'Scholar'}`;
  const prevBtn = document.getElementById('btn-prev-result');
  const nextBtn = document.getElementById('btn-next-result');
  if (prevBtn) prevBtn.disabled = selectedIdx <= 0;
  if (nextBtn) nextBtn.disabled = selectedIdx >= n - 1;
}

function navigateResult(delta) {
  if (!currentResults.length) return;
  const next = Math.max(0, Math.min(currentResults.length - 1, selectedIdx + delta));
  if (next === selectedIdx && selectedIdx >= 0) return;
  // If results list is collapsed, expand it briefly for visual feedback then re-collapse
  selectSearchResult(currentResults[next], next);
}

function exportResultsCSV() {
  if (!currentResults.length) return;
  const header = ['Title', 'Authors', 'Year', 'URL', 'Site'];
  const rows = currentResults.map(p => [
    p.title    || '',
    (p.authors || []).join('; '),
    p.year     || '',
    p.sourceUrl || '',
    p.sourceSite || ''
  ]);
  const csv = [header, ...rows]
    .map(row => row.map(c => `"${String(c).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a    = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(blob),
    download: `litrelay-${Date.now()}.csv`
  });
  a.click();
  URL.revokeObjectURL(a.href);
}

async function batchScore() {
  if (!currentResults.length) return;
  const btn = document.getElementById('btn-score-all');
  btn.disabled = true;
  btn.textContent = '⏳ Scoring…';

  const items = Array.from(resultsList.querySelectorAll('.result-item'));

  // Insert loading badges
  items.forEach(item => {
    const meta = item.querySelector('.result-meta') || item.querySelector('.result-info');
    if (meta && !item.querySelector('.rsb')) {
      const badge = document.createElement('span');
      badge.className = 'rsb rsb-loading';
      badge.textContent = '…';
      meta.appendChild(badge);
    }
  });

  // Score in batches of 3 to respect rate limits
  for (let i = 0; i < currentResults.length; i += 3) {
    await Promise.all(
      currentResults.slice(i, i + 3).map(async (paper, j) => {
        const idx  = i + j;
        const item = items[idx];
        if (!item) return;
        try {
          const resp = await chrome.runtime.sendMessage({ action: 'runAITask', task: 'score', paper });
          const text = (resp && !resp.error) ? resp.result || '' : '';
          let level = 'moderate', label = 'Moderate', color = '#92400e', bg = '#fef3c7';
          if (/\bstrong\b/i.test(text))  { level = 'strong';   label = 'Strong';   color = '#065f46'; bg = '#d1fae5'; }
          else if (/\bweak\b/i.test(text)) { level = 'weak'; label = 'Weak';   color = '#991b1b'; bg = '#fee2e2'; }
          item.dataset.score = level;
          const badge = item.querySelector('.rsb');
          if (badge) {
            badge.textContent = label;
            badge.className   = 'rsb';
            badge.style.cssText = `background:${bg};color:${color};padding:1px 7px;border-radius:10px;font-size:10px;font-weight:700;margin-left:6px;display:inline-block;`;
          }
        } catch {
          item.querySelector('.rsb')?.remove();
        }
      })
    );
  }

  // Re-sort rows: Strong → Moderate → Weak → unscored
  const order = { strong: 0, moderate: 1, weak: 2 };
  Array.from(resultsList.querySelectorAll('.result-item'))
    .sort((a, b) => (order[a.dataset.score] ?? 3) - (order[b.dataset.score] ?? 3))
    .forEach(el => resultsList.appendChild(el));

  btn.textContent = '✓ Scored';
  setTimeout(() => { btn.textContent = '⚡ Score All'; btn.disabled = false; }, 2500);
}

function renderPaperCard() {
  paperTitleEl.textContent = paper.title || '(Untitled paper)';
  const parts = [];
  if (paper.authors?.length)
    parts.push(paper.authors.slice(0, 3).join(', ') + (paper.authors.length > 3 ? ' et al.' : ''));
  if (paper.year) parts.push(paper.year);
  paperMetaEl.textContent = parts.join(' · ');
  siteBadge.textContent   = paper.sourceSite || '';
  methodPill.textContent  = paper.extractionMethod || '';
  saveIcon.textContent    = isSaved ? '✓' : '＋';
  saveLabel.textContent   = isSaved ? 'Saved to Library' : 'Save to Library';
  if (isSaved) btnSave.classList.add('saved');
  paperCard.style.display = 'block';
}

function setStatus(msg, spinning) {
  if (!msg) { statusBar.classList.add('hidden'); return; }
  statusBar.classList.remove('hidden');
  statusText.textContent = msg;
  const sp = statusBar.querySelector('.spinner');
  if (sp) sp.style.display = spinning ? 'block' : 'none';
}

function setWorking(on, task) {
  taskBtns.forEach(b => {
    b.disabled = on;
    b.classList.toggle('active', on && b.dataset.task === task);
  });
  btnSend.disabled  = on;
  chatInput.disabled = on;

  if (on) {
    const labels = { summarize: 'Summarizing', score: 'Scoring', cite: 'Analyzing', chat: 'Thinking' };
    setStatus((labels[task] || 'Working') + '…', true);
  } else {
    setStatus('', false);
    taskBtns.forEach(b => b.classList.remove('active'));
  }
}

function showResponse(task, resp) {
  const labels = { summarize: 'Summary', score: 'Score & Methodology', cite: 'Citation Guidance', chat: 'Answer', verdict: 'Verdict' };
  responseLabel.textContent  = labels[task] || 'Response';
  responseSource.textContent = resp.fromCache ? `cached · ${resp.source}` : resp.source;
  const md          = renderMarkdown(resp.result || '');
  const highlighted = task !== 'cite' ? highlightKeywords(md) : md;
  const bar         = task === 'score' ? buildCredBar(highlighted) : '';
  responseBody.innerHTML     = bar + highlighted;
  responseArea.style.display = 'block';

  if (task === 'cite' && resp.citation) {
    citationText.textContent    = resp.citation;
    citationBlock.style.display = 'block';
  } else {
    citationBlock.style.display = 'none';
  }

  responseArea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function showError(msg) {
  errorNotice.textContent   = msg;
  errorNotice.style.display = 'block';
}

function hideError() {
  errorNotice.style.display = 'none';
  errorNotice.textContent   = '';
}

// ─── Credibility score bar ────────────────────────────────────────────────────

function buildCredBar(highlightedHtml) {
  const green = (highlightedHtml.match(/class="kw-green"/g) || []).length;
  const amber = (highlightedHtml.match(/class="kw-amber"/g) || []).length;
  const red   = (highlightedHtml.match(/class="kw-red"/g)   || []).length;
  const total = green + amber + red;
  if (total === 0) return '';

  // Score: green = +2, amber = -1, red = -2 → map to 0–100
  const raw = (green * 2 - red * 2 - amber);
  const max = total * 2;
  const pct = Math.round(Math.max(0, Math.min(100, ((raw + max) / (max * 2)) * 100)));

  let verdict, cls, fill;
  if      (pct >= 72) { verdict = 'Strong';   cls = 'strong';   fill = '#10b981'; }
  else if (pct >= 56) { verdict = 'Good';     cls = 'good';     fill = '#34d399'; }
  else if (pct >= 42) { verdict = 'Moderate'; cls = 'moderate'; fill = '#f59e0b'; }
  else if (pct >= 28) { verdict = 'Limited';  cls = 'limited';  fill = '#f97316'; }
  else                { verdict = 'Weak';     cls = 'weak';     fill = '#ef4444'; }

  const signals = [
    green > 0 ? `<span class="cred-sig-green">▲ ${green} strong</span>` : '',
    amber > 0 ? `<span class="cred-sig-amber">◆ ${amber} mixed</span>`  : '',
    red   > 0 ? `<span class="cred-sig-red">▼ ${red} weak</span>`       : ''
  ].filter(Boolean).join('');

  return `
    <div class="cred-bar-wrap">
      <div class="cred-row">
        <span class="cred-title">Overall Credibility</span>
        <span class="cred-verdict ${cls}">${verdict}</span>
      </div>
      <div class="cred-track">
        <div class="cred-fill" style="width:${pct}%;background:${fill}"></div>
      </div>
      <div class="cred-signals">${signals}</div>
    </div>`;
}

// ─── Keyword highlighting ─────────────────────────────────────────────────────

const KW = {
  green: [
    'Strong', 'High', 'Robust', 'Excellent', 'Rigorous', 'Randomized',
    'Controlled', 'Validated', 'Significant', 'Reliable', 'Consistent',
    'Well-designed', 'Large', 'Reproducible', 'Peer-reviewed'
  ],
  amber: [
    'Unknown', 'Moderate', 'Limited', 'Unclear', 'Indirect', 'Partial',
    'Uncertain', 'Preliminary', 'Mixed', 'Possible', 'Potential', 'Marginal',
    'Not reported', 'Insufficient data'
  ],
  red: [
    'Weak', 'Low', 'Poor', 'Flawed', 'Biased', 'Insufficient', 'Inadequate',
    'Unreliable', 'Confounded', 'Underpowered', 'Unvalidated', 'No evidence',
    'Absent', 'Negligible'
  ]
};

// Build a reverse map: lowercase word → class
const _kwClass = {};
for (const [cls, words] of Object.entries(KW)) {
  words.forEach(w => { _kwClass[w.toLowerCase()] = cls; });
}

// Sort longest first so multi-word phrases match before single words
const _kwAll = Object.values(KW).flat().sort((a, b) => b.length - a.length);
// Regex: skip HTML tags; otherwise try to match a keyword at word boundaries
const _kwPattern = new RegExp(
  `(<[^>]*>)|(\\b(?:${_kwAll.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b)`,
  'gi'
);

function highlightKeywords(html) {
  return html.replace(_kwPattern, (m, tag, word) => {
    if (tag) return tag; // pass HTML tags through untouched
    const cls = _kwClass[word.toLowerCase()];
    return cls ? `<mark class="kw-${cls}">${word}</mark>` : word;
  });
}

// ─── Markdown renderer ────────────────────────────────────────────────────────

function renderMarkdown(text) {
  if (!text) return '';

  const lines = text.split('\n').map(l =>
    l.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  );

  const out = [];
  let olOpen = false, ulOpen = false;

  const closeList = () => {
    if (olOpen) { out.push('</ol>'); olOpen = false; }
    if (ulOpen) { out.push('</ul>'); ulOpen = false; }
  };

  for (const raw of lines) {
    if (/^###\s/.test(raw)) { closeList(); out.push(`<h4>${inl(raw.slice(4))}</h4>`); continue; }
    if (/^##\s/.test(raw))  { closeList(); out.push(`<h3>${inl(raw.slice(3))}</h3>`); continue; }
    if (/^#\s/.test(raw))   { closeList(); out.push(`<h2>${inl(raw.slice(2))}</h2>`); continue; }

    const ol = raw.match(/^(\d+)\.\s+(.*)/);
    if (ol) {
      if (ulOpen) { out.push('</ul>'); ulOpen = false; }
      if (!olOpen) { out.push('<ol>'); olOpen = true; }
      out.push(`<li>${inl(ol[2])}</li>`);
      continue;
    }

    const ul = raw.match(/^[-*]\s+(.*)/);
    if (ul) {
      if (olOpen) { out.push('</ol>'); olOpen = false; }
      if (!ulOpen) { out.push('<ul>'); ulOpen = true; }
      out.push(`<li>${inl(ul[1])}</li>`);
      continue;
    }

    closeList();
    if (!raw.trim()) { out.push('<br>'); continue; }
    out.push(`<p>${inl(raw)}</p>`);
  }

  closeList();
  return out.join('');
}

function esc(s) {
  return String(s || '').replace(/[<>&"]/g, c =>
    ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c])
  );
}

function inl(t) {
  return t
    .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>');
}

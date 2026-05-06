/**
 * LitRelay dashboard — Library · Citations · Insights
 */

// ─── State ────────────────────────────────────────────────────────────────────

let allPapers    = [];
let allCitations = [];
let allNotes     = {};
let citStyle     = 'apa';
let customTpl    = '{authors} ({year}). {title}. {url}';
let pinnedUrls   = [];          // up to 2 URLs for comparison
let insightsMsgs = [];          // { role: 'user'|'ai', text }

// ─── Tab routing ──────────────────────────────────────────────────────────────

function getHashTab() {
  if (location.hash === '#citations') return 'citations';
  if (location.hash === '#insights')  return 'insights';
  return 'library';
}

function switchTab(name) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `panel-${name}`));
  history.replaceState(null, '', '#' + name);
}

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});
window.addEventListener('hashchange', () => switchTab(getHashTab()));

// ─── Header ───────────────────────────────────────────────────────────────────

document.getElementById('btn-settings').addEventListener('click', () => chrome.runtime.openOptionsPage());
document.getElementById('search').addEventListener('input', renderAll);

// ─── Citation style picker ────────────────────────────────────────────────────

const stylePills  = document.querySelectorAll('.style-pill');
const customWrap  = document.getElementById('custom-tpl-wrap');
const customInput = document.getElementById('custom-tpl-input');

stylePills.forEach(pill => {
  pill.addEventListener('click', () => {
    stylePills.forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    citStyle = pill.dataset.style;
    customWrap.classList.toggle('visible', citStyle === 'custom');
    renderCitations();
  });
});

customInput.addEventListener('input', () => {
  customTpl = customInput.value || '{authors} ({year}). {title}. {url}';
  renderCitations();
});

// ─── Sort ─────────────────────────────────────────────────────────────────────

document.getElementById('sort-select').addEventListener('change', renderLibrary);

// ─── Gap finder ───────────────────────────────────────────────────────────────

document.getElementById('btn-find-gaps').addEventListener('click', async () => {
  if (allPapers.length < 2) { alert('Save at least 2 papers to find research gaps.'); return; }
  const btn     = document.getElementById('btn-find-gaps');
  const panel   = document.getElementById('gap-panel');
  const body    = document.getElementById('gap-body');

  btn.disabled  = true;
  btn.textContent = '⏳ Analyzing…';
  panel.classList.add('visible');
  body.className  = 'fp-body loading';
  body.innerHTML  = '<div class="fp-spinner"></div><span>Reading your library…</span>';

  try {
    const resp = await chrome.runtime.sendMessage({
      action: 'runAITask', task: 'gapfinder', papers: allPapers
    });
    if (!resp || resp.error) throw new Error(resp?.message || 'AI request failed.');
    body.className = 'fp-body';
    body.innerHTML = renderMd(resp.result || '');
  } catch (err) {
    body.className = 'fp-body';
    body.innerHTML = `<p style="color:var(--red)">${esc(err.message)}</p>`;
  } finally {
    btn.disabled    = false;
    btn.textContent = '🔬 Find Research Gaps';
  }
});

document.getElementById('btn-close-gap').addEventListener('click', () => {
  document.getElementById('gap-panel').classList.remove('visible');
});

// ─── Comparison ───────────────────────────────────────────────────────────────

document.getElementById('btn-clear-pins').addEventListener('click', clearPins);
document.getElementById('btn-run-compare').addEventListener('click', runCompare);
document.getElementById('btn-close-compare').addEventListener('click', () => {
  document.getElementById('compare-panel').classList.remove('visible');
});

function clearPins() {
  pinnedUrls = [];
  document.querySelectorAll('.paper-card.pinned').forEach(c => c.classList.remove('pinned'));
  document.querySelectorAll('.btn-pin').forEach(b => { b.textContent = '⊕ Pin'; b.classList.remove('active'); });
  updateCompareBanner();
}

function updateCompareBanner() {
  const banner  = document.getElementById('compare-banner');
  const textEl  = document.getElementById('compare-banner-text');
  const runBtn  = document.getElementById('btn-run-compare');

  if (pinnedUrls.length === 0) {
    banner.classList.remove('visible');
  } else if (pinnedUrls.length === 1) {
    banner.classList.add('visible');
    textEl.textContent = '1 paper pinned — pin one more to compare';
    runBtn.style.display = 'none';
  } else {
    banner.classList.add('visible');
    textEl.textContent = '2 papers selected for comparison';
    runBtn.style.display = '';
  }
}

async function runCompare() {
  if (pinnedUrls.length < 2) return;
  const paperA  = allPapers.find(p => p.sourceUrl === pinnedUrls[0]);
  const paperB  = allPapers.find(p => p.sourceUrl === pinnedUrls[1]);
  if (!paperA || !paperB) return;

  const panel  = document.getElementById('compare-panel');
  const body   = document.getElementById('compare-body');
  const runBtn = document.getElementById('btn-run-compare');

  runBtn.disabled  = true;
  panel.classList.add('visible');
  body.className   = 'fp-body loading';
  body.innerHTML   = '<div class="fp-spinner"></div><span>Comparing papers…</span>';

  panel.scrollIntoView({ behavior: 'smooth', block: 'start' });

  try {
    const resp = await chrome.runtime.sendMessage({
      action: 'runAITask', task: 'compare', papers: [paperA, paperB]
    });
    if (!resp || resp.error) throw new Error(resp?.message || 'AI request failed.');
    body.className = 'fp-body';
    body.innerHTML = `
      <div class="compare-cols" style="margin-bottom:14px">
        <div><div class="compare-col-head">Paper A</div><strong>${esc(paperA.title || 'Untitled')}</strong></div>
        <div><div class="compare-col-head">Paper B</div><strong>${esc(paperB.title || 'Untitled')}</strong></div>
      </div>
      ${renderMd(resp.result || '')}`;
  } catch (err) {
    body.className = 'fp-body';
    body.innerHTML = `<p style="color:var(--red)">${esc(err.message)}</p>`;
  } finally {
    runBtn.disabled = false;
  }
}

// ─── BibTeX export ────────────────────────────────────────────────────────────

document.getElementById('btn-export-bibtex').addEventListener('click', exportBibTeX);
document.getElementById('btn-export-csv-cite').addEventListener('click', exportCitationCSV);

function exportBibTeX() {
  if (!allCitations.length) { alert('No citations to export.'); return; }

  const entries = allCitations.map((p, i) => {
    const key     = `${(p.authors?.[0]?.split(' ').pop() || 'Author')}${p.year || 'nd'}`.replace(/\W/g, '');
    const authors = (p.authors || []).join(' and ') || 'Unknown Author';
    const doi     = p.doi ? `\n  doi       = {${stripDOI(p.doi)}},` : '';
    const url     = p.sourceUrl ? `\n  url       = {${p.sourceUrl}},` : '';
    return `@article{${key}_${i + 1},\n  author    = {${authors}},\n  title     = {${(p.title || 'Untitled').replace(/[{}]/g, '')}},\n  year      = {${p.year || 'n.d.'}},${doi}${url}\n  note      = {${esc(p.sourceSite || '')}}\n}`;
  }).join('\n\n');

  downloadFile(entries, `litrelay-citations-${Date.now()}.bib`, 'text/plain');
}

function exportCitationCSV() {
  if (!allCitations.length) { alert('No citations to export.'); return; }
  const header = ['Title', 'Authors', 'Year', 'DOI', 'URL', 'Citation'];
  const rows   = allCitations.map(p => [
    p.title || '', (p.authors || []).join('; '), p.year || '',
    p.doi || '', p.sourceUrl || '', formatCitation(p, citStyle, customTpl)
  ]);
  const csv = [header, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  downloadFile(csv, `litrelay-citations-${Date.now()}.csv`, 'text/csv');
}

function downloadFile(content, filename, type) {
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(new Blob([content], { type })),
    download: filename
  });
  a.click();
  URL.revokeObjectURL(a.href);
}

// ─── Load data ────────────────────────────────────────────────────────────────

async function load() {
  const [papers, citations, notes, stats, storedStyle, storedTpl] = await Promise.all([
    chrome.runtime.sendMessage({ action: 'getSavedPapers' }),
    chrome.runtime.sendMessage({ action: 'getCitedPapers' }),
    chrome.runtime.sendMessage({ action: 'getAllNotes' }),
    chrome.runtime.sendMessage({ action: 'getStats' }),
    chrome.storage.local.get('litrelay_citationStyle'),
    chrome.storage.local.get('litrelay_customCitationTpl')
  ]);

  allPapers    = Array.isArray(papers)    ? papers    : [];
  allCitations = Array.isArray(citations) ? citations : [];
  allNotes     = (notes && !notes.error)  ? notes     : {};

  citStyle  = storedStyle?.litrelay_citationStyle   || 'apa';
  customTpl = storedTpl?.litrelay_customCitationTpl || '{authors} ({year}). {title}. {url}';
  customInput.value = customTpl;

  stylePills.forEach(p => p.classList.toggle('active', p.dataset.style === citStyle));
  customWrap.classList.toggle('visible', citStyle === 'custom');

  updateCounts();
  renderStats(stats || {});
  switchTab(getHashTab());
  renderAll();
  updateInsightsHint();
}

function updateCounts() {
  document.getElementById('lib-count').textContent  = allPapers.length;
  document.getElementById('cite-count').textContent = allCitations.length;
}

function renderStats(stats) {
  document.getElementById('stat-library').textContent = allPapers.length;
  document.getElementById('stat-today').textContent   = stats.todayCount   || 0;
  document.getElementById('stat-streak').textContent  = stats.streak       || 0;
  document.getElementById('stat-total').textContent   = stats.totalAnalyzed || 0;
}

function renderAll() { renderLibrary(); renderCitations(); }

// ─── Library tab ──────────────────────────────────────────────────────────────

function renderLibrary() {
  const query  = document.getElementById('search').value.trim().toLowerCase();
  const sort   = document.getElementById('sort-select').value;
  const grid   = document.getElementById('lib-grid');
  const empty  = document.getElementById('lib-empty');
  const noRes  = document.getElementById('no-results-lib');
  const ctrl   = document.getElementById('lib-controls');

  if (allPapers.length === 0) {
    empty.style.display = 'block'; ctrl.style.display = 'none';
    grid.innerHTML = ''; noRes.style.display = 'none'; return;
  }
  empty.style.display = 'none'; ctrl.style.display = 'flex';

  let list = query
    ? allPapers.filter(p =>
        (p.title || '').toLowerCase().includes(query) ||
        (p.authors || []).some(a => a.toLowerCase().includes(query)) ||
        (p.sourceSite || '').toLowerCase().includes(query))
    : [...allPapers];

  list.sort((a, b) => {
    if (sort === 'newest') return (b.savedAt || 0) - (a.savedAt || 0);
    if (sort === 'oldest') return (a.savedAt || 0) - (b.savedAt || 0);
    if (sort === 'title')  return (a.title || '').localeCompare(b.title || '');
    if (sort === 'year')   return (b.year || '0').localeCompare(a.year || '0');
    return 0;
  });

  if (!list.length) { grid.innerHTML = ''; noRes.style.display = 'block'; return; }
  noRes.style.display = 'none';

  grid.innerHTML = list.map(p => {
    const note    = allNotes[p.sourceUrl]?.text || '';
    const pinned  = pinnedUrls.includes(p.sourceUrl);
    return `
    <div class="paper-card${pinned ? ' pinned' : ''}" data-url="${esc(p.sourceUrl)}">
      <div class="card-top">
        <div class="card-title">${esc(p.title || 'Untitled')}</div>
        <span class="card-badge">${esc(p.sourceSite || '')}</span>
      </div>
      ${metaLine(p)}
      ${p.abstract ? `<div class="card-abstract">${esc(p.abstract)}</div>` : ''}
      <div class="card-footer">
        <span class="card-date">${fmtDate(p.savedAt)}</span>
        <a class="btn-open" href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">Open →</a>
        <button class="btn-pin${pinned ? ' active' : ''}" data-url="${esc(p.sourceUrl)}" title="Pin for comparison">⊕ Pin</button>
        <button class="btn-remove" data-url="${esc(p.sourceUrl)}">Remove</button>
      </div>
      <button class="notes-toggle${note ? ' has-note' : ''}" data-url="${esc(p.sourceUrl)}">
        ✏️ ${note ? 'Notes (saved)' : 'Add notes'}
      </button>
      <div class="notes-area" id="notes-${btoa(p.sourceUrl).replace(/=/g, '')}">
        <textarea class="notes-textarea" data-url="${esc(p.sourceUrl)}" placeholder="Your notes on this paper…">${esc(note)}</textarea>
        <div class="notes-saved">Saved ✓</div>
      </div>
    </div>`;
  }).join('');

  // Notes toggle
  grid.querySelectorAll('.notes-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const key  = btoa(btn.dataset.url).replace(/=/g, '');
      const area = document.getElementById(`notes-${key}`);
      area.classList.toggle('open');
      if (area.classList.contains('open')) area.querySelector('textarea')?.focus();
    });
  });

  // Notes auto-save on blur
  grid.querySelectorAll('.notes-textarea').forEach(ta => {
    ta.addEventListener('blur', async () => {
      await chrome.runtime.sendMessage({ action: 'setPaperNote', sourceUrl: ta.dataset.url, text: ta.value });
      allNotes[ta.dataset.url] = { text: ta.value };
      const savedEl = ta.nextElementSibling;
      if (savedEl) { savedEl.style.display = 'block'; setTimeout(() => { savedEl.style.display = 'none'; }, 1800); }
      const toggle = grid.querySelector(`.notes-toggle[data-url="${ta.dataset.url}"]`);
      if (toggle) { toggle.textContent = ta.value.trim() ? '✏️ Notes (saved)' : '✏️ Add notes'; toggle.classList.toggle('has-note', !!ta.value.trim()); }
    });
  });

  // Pin buttons
  grid.querySelectorAll('.btn-pin').forEach(btn => {
    btn.addEventListener('click', () => {
      const url  = btn.dataset.url;
      const card = grid.querySelector(`.paper-card[data-url="${url}"]`);
      if (pinnedUrls.includes(url)) {
        pinnedUrls = pinnedUrls.filter(u => u !== url);
        card?.classList.remove('pinned');
        btn.textContent = '⊕ Pin'; btn.classList.remove('active');
      } else {
        if (pinnedUrls.length >= 2) {
          // Unpin the first one
          const old = pinnedUrls.shift();
          grid.querySelector(`.paper-card[data-url="${old}"]`)?.classList.remove('pinned');
          grid.querySelector(`.btn-pin[data-url="${old}"]`)?.classList.remove('active');
          const oldBtn = grid.querySelector(`.btn-pin[data-url="${old}"]`);
          if (oldBtn) oldBtn.textContent = '⊕ Pin';
        }
        pinnedUrls.push(url);
        card?.classList.add('pinned');
        btn.textContent = '✓ Pinned'; btn.classList.add('active');
      }
      updateCompareBanner();
    });
  });

  // Remove buttons
  grid.querySelectorAll('.btn-remove').forEach(btn => {
    btn.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ action: 'removeSavedPaper', sourceUrl: btn.dataset.url });
      allPapers = allPapers.filter(p => p.sourceUrl !== btn.dataset.url);
      pinnedUrls = pinnedUrls.filter(u => u !== btn.dataset.url);
      updateCounts(); renderLibrary(); updateCompareBanner();
    });
  });
}

// ─── Citations tab ────────────────────────────────────────────────────────────

function renderCitations() {
  const query  = document.getElementById('search').value.trim().toLowerCase();
  const list   = document.getElementById('cite-list');
  const empty  = document.getElementById('cite-empty');
  const noRes  = document.getElementById('no-results-cite');

  if (allCitations.length === 0) {
    empty.style.display = 'block'; list.innerHTML = ''; noRes.style.display = 'none'; return;
  }
  empty.style.display = 'none';

  let filtered = query
    ? allCitations.filter(p =>
        (p.title || '').toLowerCase().includes(query) ||
        (p.authors || []).some(a => a.toLowerCase().includes(query)))
    : [...allCitations];

  if (!filtered.length) { list.innerHTML = ''; noRes.style.display = 'block'; return; }
  noRes.style.display = 'none';

  list.innerHTML = filtered.map(p => {
    const formatted = formatCitation(p, citStyle, customTpl);
    return `
      <div class="citation-card">
        <div class="citation-card-header">
          <span class="citation-paper-title">${esc(p.title || 'Untitled')}</span>
          <span class="card-badge">${esc(p.sourceSite || '')}</span>
        </div>
        <div class="citation-card-body">
          <div class="citation-formatted" data-url="${esc(p.sourceUrl)}">${esc(formatted)}</div>
        </div>
        <div class="citation-card-footer">
          <span class="citation-date">${fmtDate(p.citedAt)}</span>
          <button class="btn-copy-cite" data-url="${esc(p.sourceUrl)}">Copy</button>
          <button class="btn-remove" data-url="${esc(p.sourceUrl)}">Remove</button>
        </div>
      </div>`;
  }).join('');

  list.querySelectorAll('.btn-copy-cite').forEach(btn => {
    btn.addEventListener('click', async () => {
      const text = btn.closest('.citation-card').querySelector('.citation-formatted').textContent;
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = '✓ Copied!';
        setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
      } catch { btn.textContent = 'Failed'; setTimeout(() => { btn.textContent = 'Copy'; }, 1500); }
    });
  });

  list.querySelectorAll('.btn-remove').forEach(btn => {
    btn.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ action: 'removeCitation', sourceUrl: btn.dataset.url });
      allCitations = allCitations.filter(p => p.sourceUrl !== btn.dataset.url);
      updateCounts(); renderCitations();
    });
  });
}

// ─── Insights (Library Chat) ──────────────────────────────────────────────────

function updateInsightsHint() {
  document.getElementById('insights-hint').textContent =
    `${allPapers.length} paper${allPapers.length !== 1 ? 's' : ''} in library`;
}

document.querySelectorAll('.eq-pill').forEach(pill => {
  pill.addEventListener('click', () => {
    document.getElementById('insights-input').value = pill.textContent;
    sendInsightsMessage();
  });
});

const insightsInput = document.getElementById('insights-input');
const btnInsightsSend = document.getElementById('btn-insights-send');

btnInsightsSend.addEventListener('click', sendInsightsMessage);
insightsInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendInsightsMessage(); }
});
insightsInput.addEventListener('input', () => {
  insightsInput.style.height = 'auto';
  insightsInput.style.height = Math.min(insightsInput.scrollHeight, 120) + 'px';
});

async function sendInsightsMessage() {
  const msg = insightsInput.value.trim();
  if (!msg) return;
  if (allPapers.length === 0) { alert('Save some papers to your library first.'); return; }

  insightsInput.value = '';
  insightsInput.style.height = 'auto';
  btnInsightsSend.disabled = true;

  // Hide intro on first message
  document.getElementById('insights-intro')?.remove();

  appendInsightsMsg('user', msg);

  // Loading bubble
  const loadingId = 'insights-loading';
  const messagesEl = document.getElementById('insights-messages');
  const loadingRow = document.createElement('div');
  loadingRow.className = 'msg-row ai';
  loadingRow.id = loadingId;
  loadingRow.innerHTML = `
    <div class="msg-avatar">🤖</div>
    <div class="msg-bubble" style="color:var(--slate-400);font-style:italic">Thinking…</div>`;
  messagesEl.appendChild(loadingRow);
  messagesEl.scrollTop = messagesEl.scrollHeight;

  try {
    const resp = await chrome.runtime.sendMessage({
      action: 'runAITask', task: 'librarychat',
      userMessage: msg, papers: allPapers
    });
    document.getElementById(loadingId)?.remove();
    if (!resp || resp.error) throw new Error(resp?.message || 'AI request failed.');
    appendInsightsMsg('ai', resp.result || '');
  } catch (err) {
    document.getElementById(loadingId)?.remove();
    appendInsightsMsg('ai', `Error: ${err.message}`);
  } finally {
    btnInsightsSend.disabled = false;
  }
}

function appendInsightsMsg(role, text) {
  const messagesEl = document.getElementById('insights-messages');
  const row = document.createElement('div');
  row.className = `msg-row ${role}`;
  const avatar = role === 'user' ? 'U' : '🤖';
  const bubble = role === 'ai' ? renderMd(text) : `<p>${esc(text)}</p>`;
  row.innerHTML = `<div class="msg-avatar">${avatar}</div><div class="msg-bubble">${bubble}</div>`;
  messagesEl.appendChild(row);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

// ─── Citation formatters (inlined) ────────────────────────────────────────────

function formatCitation(paper, style, tpl) {
  switch (style) {
    case 'ieee':    return fmtIEEE(paper);
    case 'harvard': return fmtHarvard(paper);
    case 'custom':  return fmtCustom(paper, tpl);
    default:        return fmtAPA(paper);
  }
}

function fmtAPA(p) {
  return `${authorsAPA(p.authors)} (${p.year || 'n.d.'}). ${p.title || 'Untitled'}. ${normDOI(p.doi, p.sourceUrl)}`;
}
function fmtIEEE(p) {
  return `${authorsIEEE(p.authors)} "${p.title || 'Untitled'}," ${p.year || 'n.d.'}. [Online]. Available: ${normDOI(p.doi, p.sourceUrl)}`;
}
function fmtHarvard(p) {
  return `${authorsHarvard(p.authors)} (${p.year || 'no date'}) '${p.title || 'Untitled'}'. ${p.doi ? 'doi:' + stripDOI(p.doi) : 'Available at: ' + p.sourceUrl}.`;
}
function fmtCustom(p, tpl) {
  if (!tpl) return fmtAPA(p);
  return tpl
    .replace(/\{authors\}/gi, p.authors?.join(', ') || 'Unknown Author')
    .replace(/\{year\}/gi,    p.year || 'n.d.')
    .replace(/\{title\}/gi,   p.title || 'Untitled')
    .replace(/\{doi\}/gi,     p.doi ? stripDOI(p.doi) : '')
    .replace(/\{url\}/gi,     p.sourceUrl || '')
    .replace(/\{site\}/gi,    p.sourceSite || '');
}

function stripDOI(doi) { return doi.replace(/^(https?:\/\/(dx\.)?doi\.org\/)/i, ''); }
function normDOI(doi, url) { return doi ? `https://doi.org/${stripDOI(doi)}` : (url || ''); }

function authorsAPA(authors) {
  if (!authors?.length) return 'Unknown Author';
  const fmt = authors.map(a => { const p = a.trim().split(/\s+/); return p.length < 2 ? a : `${p[p.length-1]}, ${p.slice(0,-1).map(x => x[0]?.toUpperCase()+'.').join(' ')}`; });
  if (fmt.length === 1) return fmt[0];
  if (fmt.length <= 7)  return fmt.slice(0,-1).join(', ') + ', & ' + fmt[fmt.length-1];
  return fmt.slice(0,6).join(', ') + ', ..., & ' + fmt[fmt.length-1];
}
function authorsIEEE(authors) {
  if (!authors?.length) return 'Unknown Author';
  const fmt = authors.map(a => { const p = a.trim().split(/\s+/); return p.length < 2 ? a : `${p.slice(0,-1).map(x => x[0]?.toUpperCase()+'.').join(' ')} ${p[p.length-1]}`; });
  return fmt.length <= 3 ? fmt.join(', ') : fmt[0] + ' et al.';
}
function authorsHarvard(authors) {
  if (!authors?.length) return 'Unknown Author';
  const fmt = authors.map(a => { const p = a.trim().split(/\s+/); return p.length < 2 ? a : `${p[p.length-1]}, ${p.slice(0,-1).map(x => x[0]?.toUpperCase()+'.').join(' ')}`; });
  if (fmt.length === 1) return fmt[0];
  if (fmt.length <= 3)  return fmt.slice(0,-1).join(', ') + ' and ' + fmt[fmt.length-1];
  return fmt[0] + ' et al.';
}

// ─── Markdown renderer (for AI responses in dashboard) ───────────────────────

function renderMd(text) {
  if (!text) return '';
  const lines = text.split('\n').map(l =>
    l.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
  );
  const out = []; let olOpen = false, ulOpen = false;
  const closeList = () => { if (olOpen){out.push('</ol>');olOpen=false;} if (ulOpen){out.push('</ul>');ulOpen=false;} };
  for (const raw of lines) {
    if (/^###\s/.test(raw)) { closeList(); out.push(`<h4>${inl(raw.slice(4))}</h4>`); continue; }
    if (/^##\s/.test(raw))  { closeList(); out.push(`<h3>${inl(raw.slice(3))}</h3>`); continue; }
    if (/^#\s/.test(raw))   { closeList(); out.push(`<h2>${inl(raw.slice(2))}</h2>`); continue; }
    const ol = raw.match(/^(\d+)\.\s+(.*)/);
    if (ol) { if (ulOpen){out.push('</ul>');ulOpen=false;} if (!olOpen){out.push('<ol>');olOpen=true;} out.push(`<li>${inl(ol[2])}</li>`); continue; }
    const ul = raw.match(/^[-*]\s+(.*)/);
    if (ul) { if (olOpen){out.push('</ol>');olOpen=false;} if (!ulOpen){out.push('<ul>');ulOpen=true;} out.push(`<li>${inl(ul[1])}</li>`); continue; }
    closeList();
    if (!raw.trim()) { out.push('<br>'); continue; }
    out.push(`<p>${inl(raw)}</p>`);
  }
  closeList();
  return out.join('');
}

function inl(t) {
  return t
    .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g,     '<em>$1</em>')
    .replace(/`(.+?)`/g,       '<code>$1</code>');
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function metaLine(p) {
  const parts = [
    p.authors?.slice(0,3).join(', ') + (p.authors?.length > 3 ? ' et al.' : ''),
    p.year
  ].filter(Boolean);
  return parts.length ? `<div class="card-meta">${esc(parts.join(' · '))}</div>` : '';
}

function fmtDate(ts) {
  if (!ts) return '';
  return 'Saved ' + new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function esc(s) {
  return String(s || '').replace(/[<>&"]/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
}

// ─── Init ─────────────────────────────────────────────────────────────────────

load();

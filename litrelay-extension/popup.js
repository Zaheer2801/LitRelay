/**
 * LitRelay popup controller.
 * States: idle → extracting → ready → working → done
 */

// ─── DOM refs ─────────────────────────────────────────────────────────────────

const statusBar     = document.getElementById('status-bar');
const paperCard     = document.getElementById('paper-card');
const paperTitle    = document.getElementById('paper-title');
const paperMeta     = document.getElementById('paper-meta');
const taskBar       = document.getElementById('task-bar');
const noKeysNotice  = document.getElementById('no-keys-notice');
const errorNotice   = document.getElementById('error-notice');
const responseArea  = document.getElementById('response-area');
const responseLabelText = document.getElementById('response-label-text');
const responseSource = document.getElementById('response-source');
const responseText  = document.getElementById('response-text');
const citationBlock = document.getElementById('citation-block');
const citationText  = document.getElementById('citation-text');
const btnCopy       = document.getElementById('btn-copy');
const chatArea      = document.getElementById('chat-area');
const chatInput     = document.getElementById('chat-input');
const btnSend       = document.getElementById('btn-send');
const taskBtns      = document.querySelectorAll('.task-btn');

// ─── State ───────────────────────────────────────────────────────────────────

let paper    = null;   // extracted metadata
let history  = [];     // conversation history for this paper
let lastTask = null;   // last task run

// ─── Settings link ───────────────────────────────────────────────────────────

document.getElementById('btn-settings').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});
document.getElementById('link-settings').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

// ─── Auto-extract on open ────────────────────────────────────────────────────

(async function init() {
  setStatus('Detecting paper…');

  try {
    const data = await chrome.runtime.sendMessage({ action: 'extractFromTab' });

    if (!data || data.error) {
      setStatus(data?.message || 'Navigate to a paper page to begin.');
      return;
    }

    paper = data;
    showPaperCard(data);
    setStatus('');
    showTaskBar();
    chatArea.style.display = 'flex';
  } catch (err) {
    setStatus('Navigate to a supported paper page to begin.');
  }
})();

// ─── Task buttons ────────────────────────────────────────────────────────────

taskBtns.forEach(btn => {
  btn.addEventListener('click', () => runTask(btn.dataset.task));
});

async function runTask(task) {
  if (!paper) return;
  lastTask = task;

  setWorking(true, task);
  hideError();
  noKeysNotice.style.display = 'none';

  try {
    const resp = await chrome.runtime.sendMessage({
      action: 'runAITask',
      task,
      paper,
      history
    });

    if (!resp || resp.error) {
      if (resp?.code === 'NO_KEYS') {
        noKeysNotice.style.display = 'block';
        hideResponseArea();
      } else {
        showError(resp?.message || 'AI request failed. Try again.');
      }
      return;
    }

    history = resp.updatedHistory || history;
    showResponse(task, resp);
  } catch (err) {
    showError(err.message);
  } finally {
    setWorking(false, null);
  }
}

// ─── Follow-up chat ───────────────────────────────────────────────────────────

btnSend.addEventListener('click', sendChat);
chatInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendChat();
  }
});

async function sendChat() {
  const msg = chatInput.value.trim();
  if (!msg || !paper) return;

  chatInput.value = '';
  setWorking(true, 'chat');
  hideError();
  noKeysNotice.style.display = 'none';

  try {
    const resp = await chrome.runtime.sendMessage({
      action: 'runAITask',
      task: 'chat',
      paper,
      userMessage: msg,
      history
    });

    if (!resp || resp.error) {
      if (resp?.code === 'NO_KEYS') {
        noKeysNotice.style.display = 'block';
      } else {
        showError(resp?.message || 'AI request failed.');
      }
      return;
    }

    history = resp.updatedHistory || history;
    showResponse('chat', resp);
  } catch (err) {
    showError(err.message);
  } finally {
    setWorking(false, null);
  }
}

// ─── Copy citation ────────────────────────────────────────────────────────────

btnCopy.addEventListener('click', async () => {
  const text = citationText.textContent;
  try {
    await navigator.clipboard.writeText(text);
    btnCopy.textContent = 'Copied!';
    setTimeout(() => { btnCopy.textContent = 'Copy'; }, 1500);
  } catch {
    btnCopy.textContent = 'Failed';
    setTimeout(() => { btnCopy.textContent = 'Copy'; }, 1500);
  }
});

// ─── Rendering helpers ────────────────────────────────────────────────────────

function showPaperCard(data) {
  paperTitle.textContent = data.title || '(Untitled paper)';
  const parts = [];
  if (data.authors?.length) parts.push(data.authors.slice(0, 3).join(', ') + (data.authors.length > 3 ? ' et al.' : ''));
  if (data.year) parts.push(data.year);
  if (data.sourceSite) parts.push(data.sourceSite);
  paperMeta.textContent = parts.join(' · ');
  paperCard.style.display = 'block';
}

function showTaskBar() {
  taskBar.style.display = 'flex';
}

function setStatus(msg) {
  if (!msg) {
    statusBar.style.display = 'none';
    return;
  }
  statusBar.style.display = 'flex';
  statusBar.innerHTML = esc(msg);
}

function setWorking(on, task) {
  taskBtns.forEach(b => {
    b.disabled = on;
    b.classList.toggle('active', on && b.dataset.task === task);
  });
  btnSend.disabled = on;
  chatInput.disabled = on;

  if (on) {
    statusBar.style.display = 'flex';
    statusBar.innerHTML = `<span class="spinner"></span>${esc(taskLabel(task))}…`;
  } else {
    statusBar.style.display = 'none';
    taskBtns.forEach(b => b.classList.remove('active'));
  }
}

function showResponse(task, resp) {
  const labels = { summarize: 'Summary', score: 'Score', cite: 'Citation Guidance', chat: 'Answer' };
  responseLabelText.textContent = labels[task] || 'Response';
  responseSource.textContent = resp.fromCache ? `cached · ${esc(resp.source)}` : esc(resp.source);
  responseText.textContent = resp.result || '';
  responseArea.style.display = 'block';

  if (task === 'cite' && resp.citation) {
    citationText.textContent = resp.citation;
    citationBlock.style.display = 'block';
  } else {
    citationBlock.style.display = 'none';
  }
}

function hideResponseArea() {
  responseArea.style.display = 'none';
  citationBlock.style.display = 'none';
}

function showError(msg) {
  errorNotice.textContent = msg;
  errorNotice.style.display = 'block';
}

function hideError() {
  errorNotice.style.display = 'none';
  errorNotice.textContent = '';
}

// ─── Utility ──────────────────────────────────────────────────────────────────

function taskLabel(task) {
  return { summarize: 'Summarizing', score: 'Scoring', cite: 'Analyzing', chat: 'Thinking' }[task] || 'Working';
}

function esc(s) {
  return String(s || '').replace(/[<>&"]/g, c =>
    ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c])
  );
}

import {
  getKeys, saveKeys, getUserScope, setUserScope,
  getCitationStyle, setCitationStyle,
  getCustomCitationTemplate, setCustomCitationTemplate,
  getDailyUsage, clearAll
} from './config/storage.js';

const PROVIDERS = ['gemini', 'groq', 'cerebras', 'openrouter', 'github', 'huggingface'];

// ─── Toggle visibility buttons ───────────────────────────────────────

document.querySelectorAll('.toggle-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.for);
    const isHidden = input.type === 'password';
    input.type = isHidden ? 'text' : 'password';
    btn.textContent = isHidden ? 'Hide' : 'Show';
  });
});

// ─── Load saved values ───────────────────────────────────────────────

const styleSelect   = document.getElementById('citation-style');
const customTplField = document.getElementById('custom-tpl-field');
const customTplInput = document.getElementById('custom-tpl');

styleSelect.addEventListener('change', () => {
  customTplField.style.display = styleSelect.value === 'custom' ? 'block' : 'none';
});

async function loadSettings() {
  const [keys, scope, style, customTpl] = await Promise.all([
    getKeys(), getUserScope(), getCitationStyle(), getCustomCitationTemplate()
  ]);

  for (const p of PROVIDERS) {
    const el = document.getElementById(`key-${p}`);
    if (el && keys[p]) el.value = keys[p];
  }

  document.getElementById('scope').value = scope;
  styleSelect.value = style;
  customTplInput.value = customTpl;
  customTplField.style.display = style === 'custom' ? 'block' : 'none';

  await loadUsage();
}

async function loadUsage() {
  const usage = await getDailyUsage();
  const dateEl = document.getElementById('usage-date');
  const gridEl = document.getElementById('usage-grid');

  dateEl.textContent = `Date: ${usage.date}`;

  const entries = Object.entries(usage.counts);
  if (entries.length === 0) {
    gridEl.innerHTML = '<p style="font-size:12px;color:#888;">No calls yet today.</p>';
    return;
  }

  gridEl.innerHTML = entries
    .sort((a, b) => b[1] - a[1])
    .map(([provider, count]) => `
      <div class="usage-card">
        <div class="provider-name">${esc(provider)}</div>
        <div class="call-count">${count}</div>
        <div class="label">calls today</div>
      </div>
    `).join('');
}

// ─── Save ────────────────────────────────────────────────────────────

document.getElementById('btn-save').addEventListener('click', async () => {
  const btn = document.getElementById('btn-save');
  const statusEl = document.getElementById('save-status');

  btn.disabled = true;

  const keys = {};
  for (const p of PROVIDERS) {
    const val = document.getElementById(`key-${p}`)?.value.trim() || '';
    keys[p] = val || null;
  }

  await Promise.all([
    saveKeys(keys),
    setUserScope(document.getElementById('scope').value.trim()),
    setCitationStyle(styleSelect.value),
    setCustomCitationTemplate(customTplInput.value.trim())
  ]);

  btn.disabled = false;
  statusEl.classList.add('visible');
  setTimeout(() => statusEl.classList.remove('visible'), 2000);
});

// ─── Clear all data ──────────────────────────────────────────────────

document.getElementById('btn-clear').addEventListener('click', async () => {
  if (!confirm('Clear all LitRelay data? This cannot be undone.')) return;
  await clearAll();
  for (const p of PROVIDERS) {
    const el = document.getElementById(`key-${p}`);
    if (el) el.value = '';
  }
  document.getElementById('scope').value = '';
  document.getElementById('citation-style').value = 'apa';
  await loadUsage();
});

// ─── Utility ─────────────────────────────────────────────────────────

function esc(s) {
  return String(s || '').replace(/[<>&"]/g, c =>
    ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c])
  );
}

// ─── Init ─────────────────────────────────────────────────────────────

loadSettings();

const PREFIX = 'litrelay_';

const K = {
  keys:          `${PREFIX}keys`,
  scope:         `${PREFIX}scope`,
  history:       `${PREFIX}history`,
  citationStyle: `${PREFIX}citationStyle`,
  cache:         `${PREFIX}cache`,
  dailyUsage:    `${PREFIX}dailyUsage`,
  savedPapers:   `${PREFIX}savedPapers`,
  citations:     `${PREFIX}citations`,
  notes:         `${PREFIX}notes`,
  stats:         `${PREFIX}stats`
};

/**
 * Returns stored API keys for all providers.
 * Missing keys are returned as null.
 * @returns {Promise<{gemini:string|null,groq:string|null,cerebras:string|null,openrouter:string|null,github:string|null,huggingface:string|null}>}
 */
export async function getKeys() {
  const result = await chrome.storage.local.get(K.keys);
  return result[K.keys] || {
    gemini: null,
    groq: null,
    cerebras: null,
    openrouter: null,
    github: null,
    huggingface: null
  };
}

/**
 * Persists API keys for all providers.
 * @param {{gemini?:string,groq?:string,cerebras?:string,openrouter?:string,github?:string,huggingface?:string}} keysObj
 * @returns {Promise<void>}
 */
export async function saveKeys(keysObj) {
  await chrome.storage.local.set({ [K.keys]: keysObj });
}

/**
 * Returns the user's current research scope string.
 * @returns {Promise<string>}
 */
export async function getUserScope() {
  const result = await chrome.storage.local.get(K.scope);
  return result[K.scope] || '';
}

/**
 * Persists the user's research scope.
 * @param {string} scope
 * @returns {Promise<void>}
 */
export async function setUserScope(scope) {
  await chrome.storage.local.set({ [K.scope]: scope });
}

/**
 * Returns the saved conversation history array.
 * @returns {Promise<Array<{role:string,content:string}>>}
 */
export async function getHistory() {
  const result = await chrome.storage.local.get(K.history);
  return result[K.history] || [];
}

/**
 * Persists the conversation history array.
 * @param {Array<{role:string,content:string}>} history
 * @returns {Promise<void>}
 */
export async function saveHistory(history) {
  await chrome.storage.local.set({ [K.history]: history });
}

/**
 * Returns the user's preferred citation style.
 * @returns {Promise<'apa'|'ieee'|'harvard'|'custom'>}
 */
export async function getCitationStyle() {
  const result = await chrome.storage.local.get(K.citationStyle);
  return result[K.citationStyle] || 'apa';
}

/**
 * Persists the citation style preference.
 * @param {'apa'|'ieee'|'harvard'|'custom'} style
 * @returns {Promise<void>}
 */
export async function setCitationStyle(style) {
  await chrome.storage.local.set({ [K.citationStyle]: style });
}

/**
 * Returns the user's custom citation template string.
 * Placeholders: {authors} {year} {title} {doi} {url} {site}
 * @returns {Promise<string>}
 */
export async function getCustomCitationTemplate() {
  const result = await chrome.storage.local.get('litrelay_customCitationTpl');
  return result['litrelay_customCitationTpl'] || '{authors} ({year}). {title}. {url}';
}

/**
 * Persists the custom citation template.
 * @param {string} template
 * @returns {Promise<void>}
 */
export async function setCustomCitationTemplate(template) {
  await chrome.storage.local.set({ litrelay_customCitationTpl: template });
}

/**
 * Returns all saved research papers, newest first.
 * @returns {Promise<Array>}
 */
export async function getSavedPapers() {
  const result = await chrome.storage.local.get(K.savedPapers);
  return result[K.savedPapers] || [];
}

/**
 * Saves or updates a paper in the research library (keyed by sourceUrl).
 * @param {Object} paper
 * @returns {Promise<void>}
 */
export async function savePaper(paper) {
  const papers = await getSavedPapers();
  const idx = papers.findIndex(p => p.sourceUrl === paper.sourceUrl);
  const entry = { ...paper, savedAt: Date.now() };
  if (idx >= 0) papers[idx] = entry;
  else papers.unshift(entry);
  await chrome.storage.local.set({ [K.savedPapers]: papers });
}

/**
 * Removes a paper from the research library by its source URL.
 * @param {string} sourceUrl
 * @returns {Promise<void>}
 */
export async function removeSavedPaper(sourceUrl) {
  const papers = await getSavedPapers();
  await chrome.storage.local.set({
    [K.savedPapers]: papers.filter(p => p.sourceUrl !== sourceUrl)
  });
}

/**
 * Returns true if the paper URL is already in the research library.
 * @param {string} sourceUrl
 * @returns {Promise<boolean>}
 */
export async function isPaperSaved(sourceUrl) {
  const papers = await getSavedPapers();
  return papers.some(p => p.sourceUrl === sourceUrl);
}

/**
 * Returns all papers the user has copied a citation for.
 * @returns {Promise<Array>}
 */
export async function getCitedPapers() {
  const result = await chrome.storage.local.get(K.citations);
  return result[K.citations] || [];
}

/**
 * Adds a paper to the citations list (deduped by sourceUrl).
 * @param {Object} paper
 * @returns {Promise<void>}
 */
export async function saveCitation(paper) {
  const list = await getCitedPapers();
  const idx  = list.findIndex(p => p.sourceUrl === paper.sourceUrl);
  const entry = { ...paper, citedAt: Date.now() };
  if (idx >= 0) list[idx] = entry;
  else list.unshift(entry);
  await chrome.storage.local.set({ [K.citations]: list });
}

/**
 * Removes a paper from the citations list.
 * @param {string} sourceUrl
 * @returns {Promise<void>}
 */
export async function removeCitation(sourceUrl) {
  const list = await getCitedPapers();
  await chrome.storage.local.set({ [K.citations]: list.filter(p => p.sourceUrl !== sourceUrl) });
}

/**
 * Returns daily usage counts keyed by provider name.
 * Resets automatically when the stored date differs from today.
 * @returns {Promise<{date:string, counts:{[provider:string]:number}}>}
 */
export async function getDailyUsage() {
  const result = await chrome.storage.local.get(K.dailyUsage);
  const stored = result[K.dailyUsage];
  const today  = new Date().toISOString().slice(0, 10);
  if (stored?.date === today) return stored;
  return { date: today, counts: {} };
}

/**
 * Increments the call count for a provider for today.
 * @param {string} providerName
 * @returns {Promise<void>}
 */
export async function incrementDailyUsage(providerName) {
  const usage = await getDailyUsage();
  usage.counts[providerName] = (usage.counts[providerName] || 0) + 1;
  await chrome.storage.local.set({ [K.dailyUsage]: usage });
}

// ─── Paper notes ──────────────────────────────────────────────────────────────

export async function getPaperNote(sourceUrl) {
  const result = await chrome.storage.local.get(K.notes);
  return (result[K.notes] || {})[sourceUrl]?.text || '';
}

export async function setPaperNote(sourceUrl, text) {
  const result = await chrome.storage.local.get(K.notes);
  const notes  = result[K.notes] || {};
  if (text.trim()) notes[sourceUrl] = { text: text.trim(), updatedAt: Date.now() };
  else             delete notes[sourceUrl];
  await chrome.storage.local.set({ [K.notes]: notes });
}

export async function getAllNotes() {
  const result = await chrome.storage.local.get(K.notes);
  return result[K.notes] || {};
}

// ─── Usage stats ───────────────────────────────────────────────────────────────

export async function getStats() {
  const result = await chrome.storage.local.get(K.stats);
  return result[K.stats] || { totalAnalyzed: 0, streak: 0, lastActiveDate: null, todayCount: 0 };
}

export async function incrementStats() {
  const today     = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const stats     = await getStats();

  stats.totalAnalyzed = (stats.totalAnalyzed || 0) + 1;

  if (stats.lastActiveDate === today) {
    stats.todayCount = (stats.todayCount || 0) + 1;
  } else {
    stats.streak      = stats.lastActiveDate === yesterday ? (stats.streak || 0) + 1 : 1;
    stats.todayCount  = 1;
    stats.lastActiveDate = today;
  }

  await chrome.storage.local.set({ [K.stats]: stats });
}

/**
 * Removes all LitRelay data from chrome.storage.local.
 * @returns {Promise<void>}
 */
export async function clearAll() {
  const all = await chrome.storage.local.get(null);
  const litrelayKeys = Object.keys(all).filter(k => k.startsWith(PREFIX));
  if (litrelayKeys.length > 0) {
    await chrome.storage.local.remove(litrelayKeys);
  }
}

/**
 * LitRelay service worker (MV3). Handles extraction relay, AI tasks, and paper library.
 */
import { smartCall } from './api/failover.js';
import { createMemory } from './api/memory.js';
import {
  getKeys, getUserScope, getCitationStyle, getCustomCitationTemplate,
  getHistory, saveHistory, incrementDailyUsage,
  savePaper, getSavedPapers, removeSavedPaper, isPaperSaved,
  saveCitation, getCitedPapers, removeCitation,
  getPaperNote, setPaperNote, getAllNotes, getStats, incrementStats
} from './config/storage.js';
import {
  buildSummarizePrompt, buildScorePrompt, buildCitePrompt, buildChatPrompt,
  buildVerdictPrompt, buildGapFinderPrompt, buildLibraryChatPrompt, buildComparePrompt
} from './api/tasks.js';
import { formatCitation } from './utils/citations.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Resolves when the given tab finishes loading, or rejects after 30 s. */
function waitForTabLoad(tabId) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error('Tab load timeout'));
    }, 30000);
    function listener(id, info) {
      if (id === tabId && info.status === 'complete') {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    }
    chrome.tabs.onUpdated.addListener(listener);
  });
}

/**
 * Opens a URL in a hidden background tab, injects the content script,
 * extracts paper metadata, closes the tab, and returns the result.
 * Falls back to inline generic extraction if injection is blocked.
 * @param {string} url
 * @returns {Promise<Object>}
 */
async function extractFromUrl(url) {
  new URL(url); // throws on invalid URL

  let tab;
  try {
    tab = await chrome.tabs.create({ url, active: false });
    await waitForTabLoad(tab.id);
    await sleep(700); // allow JS-rendered content to settle

    let result = null;

    // Attempt 1: inject full content.js and use its extractor
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
      await sleep(100);
      result = await Promise.race([
        chrome.tabs.sendMessage(tab.id, { action: 'extractPaper' }),
        sleep(10000).then(() => { throw new Error('Message timeout'); })
      ]);
    } catch {
      // Attempt 2: inline generic extraction (works even without host_permissions match)
      const [{ result: generic }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const long = Array.from(document.querySelectorAll('p'))
            .filter(p => (p.textContent || '').trim().length > 200);
          const abstract = long.length
            ? long.reduce((a, b) => a.textContent.length >= b.textContent.length ? a : b)
                  .textContent.trim()
            : null;
          return {
            title:    document.title?.trim() || null,
            abstract,
            authors:  null, year: null, doi: null, pmid: null, arxivId: null, fullText: null,
            sourceUrl: location.href,
            sourceSite: location.hostname,
            extractionMethod: 'generic'
          };
        }
      });
      result = generic;
    }

    await chrome.tabs.remove(tab.id);
    return result || { error: true, message: 'No content extracted from URL' };
  } catch (err) {
    if (tab?.id) chrome.tabs.remove(tab.id).catch(() => {});
    throw err;
  }
}

// Open the side panel when the extension icon is clicked.
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
});
// Also set on startup in case the service worker was killed and restarted.
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});

/**
 * Sends an extractPaper message to the content script on the active tab.
 * @returns {Promise<Object>}
 */
async function extractFromActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error('No active tab found');
  const response = await chrome.tabs.sendMessage(tab.id, { action: 'extractPaper' });
  if (!response) throw new Error('Content script returned no data — navigate to a supported paper page.');
  return response;
}

/**
 * Runs an AI analysis task for the given paper.
 */
async function handleAITask(message) {
  const { task, paper, userMessage, history: passedHistory } = message;

  const [keys, scope, citationStyle, customTpl] = await Promise.all([
    getKeys(), getUserScope(), getCitationStyle(), getCustomCitationTemplate()
  ]);

  const hasAnyKey = Object.values(keys).some(v => v && v.trim().length > 0);
  if (!hasAnyKey) {
    throw Object.assign(
      new Error('No API keys configured. Open Settings to add a key.'),
      { code: 'NO_KEYS' }
    );
  }

  const { papers } = message;
  const contextPaper = paper || { title: 'Library', abstract: '' };
  const existingHistory = passedHistory ?? await getHistory();
  const memory = createMemory(contextPaper, scope, existingHistory);

  let prompt;
  if      (task === 'summarize')   prompt = buildSummarizePrompt(paper, scope);
  else if (task === 'score')       prompt = buildScorePrompt(paper, scope);
  else if (task === 'cite')        prompt = buildCitePrompt(paper, scope);
  else if (task === 'chat')        prompt = buildChatPrompt(userMessage, paper);
  else if (task === 'verdict')     prompt = buildVerdictPrompt(paper, scope);
  else if (task === 'gapfinder')   prompt = buildGapFinderPrompt(papers || []);
  else if (task === 'librarychat') prompt = buildLibraryChatPrompt(userMessage, papers || []);
  else if (task === 'compare')     prompt = buildComparePrompt(papers[0], papers[1], scope);
  else throw new Error(`Unknown task: ${task}`);

  const { result, source, fromCache } = await smartCall(prompt, memory, keys);

  if (!fromCache) {
    await incrementDailyUsage(source);
    await incrementStats();
  }
  await saveHistory(memory.conversationHistory);

  const response = { result, source, fromCache };
  if (task === 'cite') response.citation = formatCitation(paper, citationStyle, customTpl);
  return response;
}

// ─── Message router ────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const handle = async () => {
    switch (message.action) {
      case 'extractFromTab':
        return await extractFromActiveTab();

      case 'runAITask':
        return await handleAITask(message);

      case 'savePaper':
        await savePaper(message.paper);
        return { ok: true };

      case 'removeSavedPaper':
        await removeSavedPaper(message.sourceUrl);
        return { ok: true };

      case 'getSavedPapers':
        return await getSavedPapers();

      case 'isPaperSaved':
        return { saved: await isPaperSaved(message.sourceUrl) };

      case 'extractFromUrl':
        return await extractFromUrl(message.url);

      case 'saveCitation':
        await saveCitation(message.paper);
        return { ok: true };

      case 'getCitedPapers':
        return await getCitedPapers();

      case 'removeCitation':
        await removeCitation(message.sourceUrl);
        return { ok: true };

      case 'setPaperNote':
        await setPaperNote(message.sourceUrl, message.text);
        return { ok: true };

      case 'getPaperNote':
        return { text: await getPaperNote(message.sourceUrl) };

      case 'getAllNotes':
        return await getAllNotes();

      case 'getStats':
        return await getStats();

      default:
        throw new Error(`Unknown action: ${message.action}`);
    }
  };

  handle()
    .then(sendResponse)
    .catch(err => sendResponse({ error: true, code: err.code || 'UNKNOWN', message: err.message }));
  return true;
});

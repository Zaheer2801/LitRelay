/**
 * LitRelay content script — self-contained, no ES module imports.
 * All dependencies are inlined so Chrome loads this as a classic script.
 */

// ─── sanitize ──────────────────────────────────────────────────────────────

function sanitize(html) {
  if (!html || typeof html !== 'string') return '';
  try {
    let text = html;
    text = text.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script\s*>/gi, '');
    text = text.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style\s*>/gi, '');
    text = text.replace(/<\/(?:p|div|li|tr|td|th|h[1-6]|blockquote|pre|section|article)[^>]*>/gi, ' ');
    text = text.replace(/<br\s*\/?>/gi, ' ');
    text = text.replace(/<[^>]+>/g, '');
    text = text
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'")
      .replace(/&nbsp;/g, ' ').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–')
      .replace(/&hellip;/g, '…').replace(/&ldquo;/g, '"').replace(/&rdquo;/g, '"')
      .replace(/&lsquo;/g, '‘').replace(/&rsquo;/g, '’');
    text = text
      .replace(/&#(\d+);/g, (_, c) => String.fromCharCode(Number(c)))
      .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
    text = text.replace(/[\s ]+/g, ' ').trim();
    return text;
  } catch (err) {
    console.error('[LitRelay] sanitize error:', err);
    return '';
  }
}

// ─── selectors ─────────────────────────────────────────────────────────────

const SELECTORS = {
  'arxiv.org': {
    title:    'h1.title.mathjax',
    abstract: 'blockquote.abstract.mathjax',
    authors:  '.authors a',
    year:     '.dateline',
    arxivId:  '.arxivid'
  },
  'pubmed.ncbi.nlm.nih.gov': {
    title:    '.heading-title',
    abstract: '#abstract .abstract-content p',
    authors:  '.authors-list .full-name',
    year:     'time.citation-year',
    doi:      '.id-link[href*="doi"]',
    pmid:     '.current-id'
  },
  'semanticscholar.org': {
    title:    'h1[data-test-id="paper-detail-title"]',
    abstract: '.tldr-abstract-replacement',
    authors:  '[data-test-id="author-list"] a',
    year:     '.paper-year'
  },
  'ieee.org': {
    title:    'h1.document-title',
    abstract: '.abstract-text p',
    authors:  '.authors-info a',
    year:     '.doc-abstract-pubdate',
    doi:      '.stats-document-abstract-doi a'
  },
  'researchgate.net': {
    title:    '.research-detail-header-section__title',
    abstract: '.research-detail-middle-section__abstract',
    authors:  '.research-detail-author-list__author-name',
    year:     '.publication-meta-secondary span',
    doi:      '.research-detail-header-section__info a[href*="doi"]'
  },
  'scholar.google.com': {
    title:    '#gs_res_ccl_mid .gs_rt',
    abstract: '#gs_res_ccl_mid .gs_rs',
    authors:  null,
    year:     '#gs_res_ccl_mid .gs_a'
  },
  'biorxiv.org': {
    title:    'h1#page-title',
    abstract: '.abstract-content p, #p-2',
    authors:  '.highwire-citation-author .nlm-surname',
    year:     '.highwire-cite-metadata-date',
    doi:      '.pub_doi a'
  },
  'medrxiv.org': {
    title:    'h1#page-title',
    abstract: '.abstract-content p',
    authors:  '.highwire-citation-author .nlm-surname',
    year:     '.highwire-cite-metadata-date',
    doi:      '.pub_doi a'
  },
  'nature.com': {
    title:    'h1.c-article-title',
    abstract: '.c-article-section__content p',
    authors:  '.c-article-author-list a',
    year:     'time[itemprop="datePublished"]',
    doi:      'a[data-track-action="view doi"]'
  },
  'link.springer.com': {
    title:    'h1.ArticleTitle, h1.ChapterTitle',
    abstract: '#Abs1-content p',
    authors:  '.c-article-author-list a',
    year:     'time[itemprop="datePublished"]',
    doi:      'a[data-track-action="doi"]'
  },
  'dl.acm.org': {
    title:    'h1.citation__title',
    abstract: '.abstractSection p',
    authors:  '.loa a',
    year:     '.CitationCoverDate',
    doi:      '.doi a'
  }
};

function getSelectors(hostname) {
  for (const key of Object.keys(SELECTORS)) {
    if (hostname.includes(key)) return SELECTORS[key];
  }
  return null;
}

function genericExtract() {
  try {
    const paragraphs = Array.from(document.querySelectorAll('p'));
    const long = paragraphs.filter(p => (p.textContent || '').trim().length > 200);
    let abstract = null;
    if (long.length > 0) {
      const longest = long.reduce((a, b) =>
        (a.textContent || '').length >= (b.textContent || '').length ? a : b
      );
      abstract = longest.textContent.trim() || null;
    }
    return { title: document.title?.trim() || null, abstract };
  } catch {
    return { title: null, abstract: null };
  }
}

// ─── PDF extraction (stub — requires PDF.js bundled at lib/pdf.mjs) ────────

async function extractFromPDF() {
  try {
    const pdfjsUrl = chrome.runtime.getURL('lib/pdf.mjs');
    const pdfjsLib = await import(pdfjsUrl);
    pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('lib/pdf.worker.mjs');
    const response = await fetch(window.location.href);
    if (!response.ok) throw new Error(`Fetch failed ${response.status}`);
    const arrayBuffer = await response.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const tc = await page.getTextContent();
      fullText += tc.items.map(x => x.str).join(' ') + '\n';
    }
    fullText = fullText.replace(/\s+/g, ' ').trim();
    return { abstract: fullText.slice(0, 3000) || null, fullText: fullText.slice(0, 10000) || null };
  } catch (err) {
    console.error('[LitRelay] PDF extraction failed:', err);
    return { abstract: null, fullText: null };
  }
}

// ─── Field extractors ──────────────────────────────────────────────────────

function extractField(selector) {
  if (!selector) return null;
  try {
    const el = document.querySelector(selector);
    if (!el) return null;
    return sanitize(el.textContent) || null;
  } catch { return null; }
}

function extractMultiField(selector) {
  if (!selector) return null;
  try {
    const els = document.querySelectorAll(selector);
    if (!els.length) return null;
    const texts = Array.from(els).map(el => sanitize(el.textContent)).filter(t => t.length > 0);
    return texts.length > 0 ? texts : null;
  } catch { return null; }
}

function extractYearField(selector) {
  const raw = extractField(selector);
  if (!raw) return null;
  const match = raw.match(/\b(19|20)\d{2}\b/);
  return match ? match[0] : raw;
}

// ─── Google Scholar multi-result extraction ────────────────────────────────

/**
 * Parses one `.gs_r.gs_or` element into a paper object.
 */
function extractScholarItem(item) {
  const titleEl   = item.querySelector('.gs_rt a');
  const metaEl    = item.querySelector('.gs_a');
  const abstractEl = item.querySelector('.gs_rs');

  const title    = titleEl  ? sanitize(titleEl.textContent)    : null;
  const url      = titleEl  ? titleEl.href                     : window.location.href;
  const metaRaw  = metaEl   ? sanitize(metaEl.textContent)     : '';
  const abstract = abstractEl ? sanitize(abstractEl.textContent) : null;

  const yearMatch = metaRaw.match(/\b(19|20)\d{2}\b/);
  const year      = yearMatch ? yearMatch[0] : null;

  const dashIdx   = metaRaw.indexOf(' - ');
  const authorStr = dashIdx > -1 ? metaRaw.slice(0, dashIdx) : '';
  const authors   = authorStr
    ? authorStr.split(',').map(a => a.trim()).filter(Boolean)
    : null;

  return {
    title, abstract, authors, year,
    doi: null, pmid: null, arxivId: null, fullText: null,
    sourceUrl: url,
    sourceSite: 'scholar.google.com',
    extractionMethod: 'selector'
  };
}

/**
 * Returns all visible Scholar search results as an array of paper objects.
 */
function extractScholarResults() {
  const items = Array.from(document.querySelectorAll('.gs_r.gs_or'));
  return items
    .map(extractScholarItem)
    .filter(p => p.title);
}

/**
 * Injects a small "Analyze" button next to each Scholar result title.
 * Clicking it stores the paper in chrome.storage.local so the side
 * panel picks it up instantly via storage.onChanged.
 */
function injectScholarButtons() {
  if (window.__litrelayButtonsInjected) return;
  window.__litrelayButtonsInjected = true;

  document.querySelectorAll('.gs_r.gs_or').forEach(item => {
    const titleEl = item.querySelector('.gs_rt');
    if (!titleEl || titleEl.querySelector('.lr-analyze-btn')) return;

    const paper = extractScholarItem(item);
    if (!paper.title) return;

    const btn = document.createElement('button');
    btn.className = 'lr-analyze-btn';
    btn.title     = 'Analyze in LitRelay';
    btn.textContent = '📄 Analyze';
    btn.style.cssText = [
      'margin-left:8px', 'background:#2563eb', 'color:#fff',
      'border:none', 'border-radius:5px', 'padding:2px 9px',
      'font-size:11px', 'font-weight:600', 'cursor:pointer',
      'vertical-align:middle', 'font-family:system-ui,sans-serif',
      'transition:background 0.15s'
    ].join(';');

    btn.addEventListener('mouseenter', () => { btn.style.background = '#1d4ed8'; });
    btn.addEventListener('mouseleave', () => { btn.style.background = btn._active ? '#10b981' : '#2563eb'; });

    btn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      // Reset all buttons
      document.querySelectorAll('.lr-analyze-btn').forEach(b => {
        b.textContent = '📄 Analyze'; b.style.background = '#2563eb'; b._active = false;
      });
      // Mark this one active
      btn.textContent = '✓ Selected'; btn.style.background = '#10b981'; btn._active = true;
      // Push to side panel via storage
      chrome.storage.local.set({ litrelay_pending: paper });
    });

    titleEl.appendChild(btn);
  });
}

// ─── Main extraction ───────────────────────────────────────────────────────

async function extractPaper() {
  try {
    const hostname = window.location.hostname;

    if (document.contentType === 'application/pdf') {
      const { abstract, fullText } = await extractFromPDF();
      return {
        title: null, abstract, authors: null, year: null,
        doi: null, pmid: null, arxivId: null, fullText,
        sourceUrl: window.location.href, sourceSite: hostname,
        extractionMethod: 'pdf'
      };
    }

    // Google Scholar search results page → return all results as a list
    if (hostname.includes('scholar.google.com') &&
        document.querySelectorAll('.gs_r.gs_or').length > 0) {
      injectScholarButtons();
      return {
        isSearchPage:  true,
        searchResults: extractScholarResults(),
        sourceUrl:     window.location.href,
        sourceSite:    hostname,
        extractionMethod: 'search_results'
      };
    }

    const selectors = getSelectors(hostname);

    if (!selectors) {
      const generic = genericExtract();
      return {
        title:    generic.title ? sanitize(generic.title) : null,
        abstract: generic.abstract ? sanitize(generic.abstract) : null,
        authors: null, year: null, doi: null, pmid: null, arxivId: null, fullText: null,
        sourceUrl: window.location.href, sourceSite: hostname,
        extractionMethod: 'generic'
      };
    }

    return {
      title:    extractField(selectors.title),
      abstract: extractField(selectors.abstract),
      authors:  extractMultiField(selectors.authors),
      year:     extractYearField(selectors.year),
      doi:      extractField(selectors.doi),
      pmid:     extractField(selectors.pmid),
      arxivId:  extractField(selectors.arxivId),
      fullText: null,
      sourceUrl: window.location.href,
      sourceSite: hostname,
      extractionMethod: 'selector'
    };
  } catch (err) {
    console.error('[LitRelay] extractPaper error:', err);
    return { error: true, message: err.message };
  }
}

// ─── Message listener (guard prevents double-registration on re-injection) ──

if (!window.__litrelayListenerAdded) {
  window.__litrelayListenerAdded = true;
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.action === 'extractPaper') {
      extractPaper()
        .then(sendResponse)
        .catch(err => sendResponse({ error: true, message: err.message }));
      return true;
    }
  });
}

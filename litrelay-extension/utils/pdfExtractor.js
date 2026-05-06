/**
 * Attempts to extract text content from a PDF displayed in the current tab.
 * Requires PDF.js bundled at lib/pdf.mjs and lib/pdf.worker.mjs inside the extension.
 * Returns null fields gracefully when PDF.js is not yet bundled or extraction fails.
 * @returns {Promise<{ abstract: string|null, fullText: string|null }>}
 */
export async function extractFromPDF() {
  try {
    const pdfjsUrl = chrome.runtime.getURL('lib/pdf.mjs');
    const pdfjsLib = await import(pdfjsUrl);

    pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL(
      'lib/pdf.worker.mjs'
    );

    const response = await fetch(window.location.href);
    if (!response.ok) {
      throw new Error(`Fetch failed with status ${response.status}`);
    }
    const arrayBuffer = await response.arrayBuffer();

    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

    let fullText = '';
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map(item => item.str).join(' ');
      fullText += pageText + '\n';
    }

    fullText = fullText.replace(/\s+/g, ' ').trim();

    return {
      abstract: fullText.slice(0, 3000) || null,
      fullText: fullText.slice(0, 10000) || null
    };
  } catch (err) {
    console.error('[LitRelay] PDF extraction failed:', err);
    return { abstract: null, fullText: null };
  }
}

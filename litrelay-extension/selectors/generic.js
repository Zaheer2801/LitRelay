/**
 * Extracts paper metadata from any webpage using generic heuristics.
 * Finds the longest paragraph (>200 chars) as the abstract and uses document.title.
 * @returns {{ title: string|null, abstract: string|null, authors: null, year: null, doi: null, pmid: null, arxivId: null }}
 */
export function genericExtract() {
  try {
    const paragraphs = Array.from(document.querySelectorAll('p'));
    const longParagraphs = paragraphs.filter(
      p => (p.textContent || '').trim().length > 200
    );

    let abstract = null;
    if (longParagraphs.length > 0) {
      const longest = longParagraphs.reduce((a, b) =>
        (a.textContent || '').length >= (b.textContent || '').length ? a : b
      );
      abstract = longest.textContent.trim() || null;
    }

    const title = document.title ? document.title.trim() : null;

    return {
      title,
      abstract,
      authors: null,
      year: null,
      doi: null,
      pmid: null,
      arxivId: null
    };
  } catch (err) {
    console.error('[LitRelay] genericExtract error:', err);
    return {
      title: null,
      abstract: null,
      authors: null,
      year: null,
      doi: null,
      pmid: null,
      arxivId: null
    };
  }
}

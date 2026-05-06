/**
 * CSS selectors for ResearchGate paper pages (www.researchgate.net).
 * @type {{ title: string, abstract: string, authors: string, year: string, doi: string }}
 */
const researchgateSelectors = {
  title:    '.research-detail-header-section__title',
  abstract: '.research-detail-middle-section__abstract',
  authors:  '.research-detail-author-list__author-name',
  year:     '.publication-meta-secondary span',
  doi:      '.research-detail-header-section__info a[href*="doi"]'
};

export default researchgateSelectors;

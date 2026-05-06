/**
 * CSS selectors for Semantic Scholar paper pages (semanticscholar.org).
 * @type {{ title: string, abstract: string, authors: string, year: string }}
 */
const semanticScholarSelectors = {
  title: 'h1[data-test-id="paper-detail-title"]',
  abstract: '.tldr-abstract-replacement',
  authors: '[data-test-id="author-list"] a',
  year: '.paper-year'
};

export default semanticScholarSelectors;

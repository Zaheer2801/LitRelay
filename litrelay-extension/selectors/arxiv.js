/**
 * CSS selectors for arXiv paper pages (arxiv.org).
 * @type {{ title: string, abstract: string, authors: string, year: string, arxivId: string }}
 */
const arxivSelectors = {
  title: 'h1.title.mathjax',
  abstract: 'blockquote.abstract.mathjax',
  authors: '.authors a',
  year: '.dateline',
  arxivId: '.arxivid'
};

export default arxivSelectors;

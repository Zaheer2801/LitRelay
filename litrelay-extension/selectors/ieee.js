/**
 * CSS selectors for IEEE Xplore paper pages (ieeexplore.ieee.org).
 * @type {{ title: string, abstract: string, authors: string, year: string, doi: string }}
 */
const ieeeSelectors = {
  title: 'h1.document-title',
  abstract: '.abstract-text p',
  authors: '.authors-info a',
  year: '.doc-abstract-pubdate',
  doi: '.stats-document-abstract-doi a'
};

export default ieeeSelectors;

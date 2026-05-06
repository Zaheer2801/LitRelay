/**
 * CSS selectors for PubMed paper pages (pubmed.ncbi.nlm.nih.gov).
 * @type {{ title: string, abstract: string, authors: string, year: string, doi: string, pmid: string }}
 */
const pubmedSelectors = {
  title: '.heading-title',
  abstract: '#abstract .abstract-content p',
  authors: '.authors-list .full-name',
  year: 'time.citation-year',
  doi: '.id-link[href*="doi"]',
  pmid: '.current-id'
};

export default pubmedSelectors;

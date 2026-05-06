import arxivSelectors from './arxiv.js';
import pubmedSelectors from './pubmed.js';
import semanticScholarSelectors from './semanticscholar.js';
import ieeeSelectors from './ieee.js';
import researchgateSelectors from './researchgate.js';
export { genericExtract } from './generic.js';

/**
 * Returns the appropriate CSS selector set for the given hostname.
 * Returns null when no site-specific selectors exist — caller should use genericExtract().
 * @param {string} hostname - window.location.hostname of the current page.
 * @returns {Object|null} Selector object or null for unknown sites.
 */
export function getSelectors(hostname) {
  if (hostname.includes('arxiv.org'))               return arxivSelectors;
  if (hostname.includes('pubmed.ncbi.nlm.nih.gov')) return pubmedSelectors;
  if (hostname.includes('semanticscholar.org'))     return semanticScholarSelectors;
  if (hostname.includes('ieee.org'))                return ieeeSelectors;
  if (hostname.includes('researchgate.net'))        return researchgateSelectors;
  return null;
}

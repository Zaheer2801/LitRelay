/**
 * Local citation formatters — APA 7th, IEEE, Harvard. No external dependencies.
 */

/**
 * Returns a formatted citation string for the given style.
 * @param {Object} paper
 * @param {'apa'|'ieee'|'harvard'|'custom'} style
 * @param {string} [customTemplate] - Required when style is 'custom'.
 * @returns {string}
 */
export function formatCitation(paper, style, customTemplate = '') {
  switch (style) {
    case 'ieee':    return formatIEEE(paper);
    case 'harvard': return formatHarvard(paper);
    case 'custom':  return formatCustom(paper, customTemplate);
    default:        return formatAPA(paper);
  }
}

/**
 * Formats a citation using a user-defined template string.
 * Supported placeholders: {authors} {year} {title} {doi} {url} {site}
 * @param {Object} paper
 * @param {string} template
 * @returns {string}
 */
export function formatCustom(paper, template) {
  if (!template) return formatAPA(paper);
  const authorsRaw = paper.authors?.join(', ') || 'Unknown Author';
  return template
    .replace(/\{authors\}/gi, authorsRaw)
    .replace(/\{year\}/gi,    paper.year || 'n.d.')
    .replace(/\{title\}/gi,   paper.title || 'Untitled')
    .replace(/\{doi\}/gi,     paper.doi ? stripDOIPrefix(paper.doi) : '')
    .replace(/\{url\}/gi,     paper.sourceUrl || '')
    .replace(/\{site\}/gi,    paper.sourceSite || '');
}

/**
 * APA 7th edition.
 * @param {Object} paper
 * @returns {string}
 */
export function formatAPA(paper) {
  const authors = formatAuthorsAPA(paper.authors);
  const year    = paper.year ? `(${paper.year})` : '(n.d.)';
  const title   = paper.title || 'Untitled';
  const doi     = normaliseDOI(paper.doi, paper.sourceUrl);
  return `${authors} ${year}. ${title}. ${doi}`;
}

/**
 * IEEE style.
 * @param {Object} paper
 * @returns {string}
 */
export function formatIEEE(paper) {
  const authors = formatAuthorsIEEE(paper.authors);
  const title   = paper.title ? `"${paper.title},"` : '"Untitled,"';
  const year    = paper.year || 'n.d.';
  const doi     = normaliseDOI(paper.doi, paper.sourceUrl);
  return `${authors} ${title} ${year}. [Online]. Available: ${doi}`;
}

/**
 * Harvard style.
 * @param {Object} paper
 * @returns {string}
 */
export function formatHarvard(paper) {
  const authors = formatAuthorsHarvard(paper.authors);
  const year    = paper.year ? `(${paper.year})` : '(no date)';
  const title   = paper.title ? `'${paper.title}'` : "'Untitled'";
  const doi     = paper.doi
    ? `doi:${stripDOIPrefix(paper.doi)}`
    : `Available at: ${paper.sourceUrl}`;
  return `${authors} ${year} ${title}. ${doi}.`;
}

// ─── Internal helpers ──────────────────────────────────────────────────────────

function stripDOIPrefix(doi) {
  return doi.replace(/^(https?:\/\/(dx\.)?doi\.org\/)/i, '');
}

function normaliseDOI(doi, fallbackUrl) {
  if (doi) return `https://doi.org/${stripDOIPrefix(doi)}`;
  return fallbackUrl || '';
}

function formatAuthorsAPA(authors) {
  if (!authors?.length) return 'Unknown Author';
  const fmt = authors.map(nameToLastInitials);
  if (fmt.length === 1) return fmt[0];
  if (fmt.length <= 7) return fmt.slice(0, -1).join(', ') + ', & ' + fmt[fmt.length - 1];
  return fmt.slice(0, 6).join(', ') + ', ..., & ' + fmt[fmt.length - 1];
}

function formatAuthorsIEEE(authors) {
  if (!authors?.length) return 'Unknown Author';
  const fmt = authors.map(nameToInitialsLast);
  if (fmt.length <= 3) return fmt.join(', ');
  return fmt[0] + ' et al.';
}

function formatAuthorsHarvard(authors) {
  if (!authors?.length) return 'Unknown Author';
  const fmt = authors.map(nameToLastInitials);
  if (fmt.length === 1) return fmt[0];
  if (fmt.length <= 3) return fmt.slice(0, -1).join(', ') + ' and ' + fmt[fmt.length - 1];
  return fmt[0] + ' et al.';
}

/** "Jane A. Smith" → "Smith, J. A." */
function nameToLastInitials(name) {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  const last     = parts[parts.length - 1];
  const initials = parts.slice(0, -1).map(p => p[0].toUpperCase() + '.').join(' ');
  return `${last}, ${initials}`;
}

/** "Jane A. Smith" → "J. A. Smith" */
function nameToInitialsLast(name) {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  const last     = parts[parts.length - 1];
  const initials = parts.slice(0, -1).map(p => p[0].toUpperCase() + '.').join(' ');
  return `${initials} ${last}`;
}

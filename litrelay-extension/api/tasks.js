/**
 * Prompt builders for AI paper-analysis tasks.
 */

/**
 * Builds a plain-English summarization prompt.
 * @param {Object} paper - Extracted paper metadata.
 * @param {string} [scope] - User's research interest/context.
 * @returns {string}
 */
export function buildSummarizePrompt(paper, scope = '') {
  const parts = ['Summarize the following academic paper in plain English.'];
  if (scope) parts.push(`The reader is interested in: ${scope}.`);
  parts.push(
    'Cover: (1) core problem addressed, (2) key method or approach, ' +
    '(3) main findings, (4) practical significance. ' +
    'Use 3–5 sentences total. Avoid jargon where possible.'
  );
  parts.push('');
  parts.push(formatPaperContext(paper));
  return parts.join('\n');
}

/**
 * Builds a methodology/credibility scoring prompt.
 * @param {Object} paper - Extracted paper metadata.
 * @param {string} [scope] - User's research interest/context.
 * @returns {string}
 */
export function buildScorePrompt(paper, scope = '') {
  const parts = ['Critically evaluate the methodology and credibility of this academic paper.'];
  if (scope) parts.push(`The reader is interested in: ${scope}.`);
  parts.push(
    'Assess: (1) study design quality, (2) sample size or data scope, ' +
    '(3) potential confounds or limitations, (4) relevance of conclusions. ' +
    'End with an overall credibility rating: Strong / Moderate / Weak — and one sentence of justification.'
  );
  parts.push('');
  parts.push(formatPaperContext(paper));
  return parts.join('\n');
}

/**
 * Builds a citation-context prompt (explains how and when to cite this paper).
 * @param {Object} paper - Extracted paper metadata.
 * @param {string} [scope] - User's research interest/context.
 * @returns {string}
 */
export function buildCitePrompt(paper, scope = '') {
  const parts = ['Explain how and when to cite this paper in academic writing.'];
  if (scope) parts.push(`The reader is interested in: ${scope}.`);
  parts.push(
    'Cover: (1) what claim or argument this paper best supports, ' +
    '(2) which section it typically belongs in (intro, methods, discussion, etc.), ' +
    '(3) any important caveats when citing it. Keep the response under 150 words.'
  );
  parts.push('');
  parts.push(formatPaperContext(paper));
  return parts.join('\n');
}

/**
 * Builds a follow-up chat prompt within an ongoing paper discussion.
 */
export function buildChatPrompt(userMessage, paper) {
  return (
    `Regarding the paper "${paper.title || 'the paper being discussed'}", the user asks:\n\n` +
    `${userMessage}\n\n` +
    `Answer concisely and accurately based on what is known about this paper.`
  );
}

/**
 * Builds a single-sentence "should I read this?" verdict prompt.
 */
export function buildVerdictPrompt(paper, scope = '') {
  const parts = ['Give a single-sentence verdict on whether this paper is worth reading.'];
  if (scope) parts.push(`The reader is interested in: ${scope}.`);
  parts.push(
    'Start with exactly one of: "Read —", "Skim —", or "Skip —". ' +
    'Follow with one decisive sentence (max 25 words) explaining why. ' +
    'Consider methodology strength, relevance, and recency. Be blunt.'
  );
  parts.push('');
  parts.push(formatPaperContext(paper));
  return parts.join('\n');
}

/**
 * Builds a research-gap-finder prompt across multiple saved papers.
 * @param {Object[]} papers
 */
export function buildGapFinderPrompt(papers) {
  const ctx = papers.slice(0, 15).map((p, i) =>
    `[${i + 1}] ${p.title || 'Untitled'} (${p.year || 'n.d.'}): ${(p.abstract || 'No abstract.').slice(0, 500)}`
  ).join('\n\n');
  return (
    `You are a senior research advisor. A researcher's library contains ${papers.length} paper(s). ` +
    `Identify 4–6 specific research gaps or unanswered questions this body of work leaves open. ` +
    `Be concrete — cite paper numbers where relevant. Format as a numbered list. ` +
    `End with one sentence on the most promising gap to pursue.\n\n` +
    `--- LIBRARY ---\n${ctx}\n---`
  );
}

/**
 * Builds a chat prompt with context from the user's full library.
 * @param {string} userMessage
 * @param {Object[]} papers
 */
export function buildLibraryChatPrompt(userMessage, papers) {
  const ctx = papers.slice(0, 20).map((p, i) =>
    `[${i + 1}] "${p.title || 'Untitled'}" (${p.year || 'n.d.'}) — ${(p.abstract || '').slice(0, 400)}`
  ).join('\n\n');
  return (
    `You are a research assistant. The user has ${papers.length} paper(s) in their library (excerpts below). ` +
    `Answer their question drawing on this library. Cite paper numbers [1], [2], etc. when relevant.\n\n` +
    `--- LIBRARY ---\n${ctx}\n---\n\n` +
    `Question: ${userMessage}`
  );
}

/**
 * Builds a side-by-side comparison prompt for two papers.
 * @param {Object} paperA
 * @param {Object} paperB
 * @param {string} [scope]
 */
export function buildComparePrompt(paperA, paperB, scope = '') {
  const parts = ['Compare these two academic papers side by side.'];
  if (scope) parts.push(`The reader is interested in: ${scope}.`);
  parts.push(
    'Cover: (1) Core question / hypothesis, (2) Methodology, (3) Sample size / data, ' +
    '(4) Key findings, (5) Limitations, (6) Which is stronger and why. ' +
    'Use a clear structured format with bold labels for each dimension.'
  );
  parts.push('\n--- PAPER A ---');
  parts.push(formatPaperContext(paperA));
  parts.push('\n--- PAPER B ---');
  parts.push(formatPaperContext(paperB));
  return parts.join('\n');
}

/**
 * Formats paper metadata into a structured context block for AI prompts.
 * @param {Object} paper
 * @returns {string}
 */
function formatPaperContext(paper) {
  const lines = ['--- PAPER DETAILS ---'];
  if (paper.title) lines.push(`Title: ${paper.title}`);
  if (paper.authors?.length) lines.push(`Authors: ${paper.authors.join(', ')}`);
  if (paper.year) lines.push(`Year: ${paper.year}`);
  if (paper.doi) lines.push(`DOI: ${paper.doi}`);
  if (paper.abstract) lines.push(`\nAbstract:\n${paper.abstract}`);
  lines.push('---');
  return lines.join('\n');
}

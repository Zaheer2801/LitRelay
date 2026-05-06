/**
 * Sanitizes an HTML string to clean plain text.
 * Removes script/style blocks, strips all tags, decodes entities, and collapses whitespace.
 * @param {string} html - Raw HTML or plain text to sanitize.
 * @returns {string} Sanitized plain text string.
 */
export function sanitize(html) {
  if (!html || typeof html !== 'string') return '';

  try {
    let text = html;

    // Remove script blocks entirely (tags + content)
    text = text.replace(
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script\s*>/gi,
      ''
    );

    // Remove style blocks entirely (tags + content)
    text = text.replace(
      /<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style\s*>/gi,
      ''
    );

    // Replace block-level closing tags with a space to preserve word boundaries
    text = text.replace(
      /<\/(?:p|div|li|tr|td|th|h[1-6]|blockquote|pre|section|article)[^>]*>/gi,
      ' '
    );

    // Replace line-break tags with a space
    text = text.replace(/<br\s*\/?>/gi, ' ');

    // Strip all remaining HTML tags
    text = text.replace(/<[^>]+>/g, '');

    // Decode named HTML entities
    text = text
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/&mdash;/g, '—')
      .replace(/&ndash;/g, '–')
      .replace(/&hellip;/g, '…')
      .replace(/&ldquo;/g, '“')
      .replace(/&rdquo;/g, '”')
      .replace(/&lsquo;/g, '‘')
      .replace(/&rsquo;/g, '’');

    // Decode numeric character references (decimal and hex)
    text = text
      .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
        String.fromCharCode(parseInt(hex, 16))
      );

    // Collapse all whitespace sequences (including non-breaking spaces) to a single space
    text = text.replace(/[\s ]+/g, ' ').trim();

    return text;
  } catch (err) {
    console.error('[LitRelay] sanitize error:', err);
    return '';
  }
}

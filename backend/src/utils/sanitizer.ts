import DOMPurify from 'isomorphic-dompurify';

/**
 * sanitizeHtml
 * 
 * Strips dangerous tags and attributes from a string intended for HTML display.
 * Uses a strict whitelist to allow only basic formatting and safe links.
 */
export function sanitizeHtml(input: string): string {
  if (!input) return '';
  return DOMPurify.sanitize(input, {
    ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'a'],
    ALLOWED_ATTR: ['href', 'target', 'rel'],
    KEEP_CONTENT: true
  }).trim();
}

/**
 * sanitizeText
 * 
 * Strips all HTML tags from a string. Use this for fields that should be
 * plain text only (e.g., item names, subject lines).
 */
export function sanitizeText(input: string): string {
  if (!input) return '';
  // Remove all HTML tags and trim
  return input.replace(/<[^>]*>?/gm, '').trim();
}

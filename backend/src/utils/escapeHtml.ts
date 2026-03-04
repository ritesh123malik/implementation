/**
 * escapeHtml.ts
 *
 * HTML escaping utilities for safe template interpolation.
 * Fix NOTIF-013: email templates were interpolating user-provided strings
 * (itemName, claimMessage, etc.) directly into HTML without escaping, allowing
 * characters like < > " ' & to break layout or inject HTML in email clients.
 *
 * Usage:
 *   import { escapeHtml, escapeSafeUrl } from '../utils/escapeHtml';
 *   `<h2>${escapeHtml(itemTitle)}</h2>`
 */

/**
 * Escapes user-provided strings for safe inclusion in HTML text content.
 * Must be applied to ALL user data before interpolating into HTML templates.
 *
 * Converts:  &  <  >  "  '  /
 * To:       &amp; &lt; &gt; &quot; &#x27; &#x2F;
 */
export function escapeHtml(unsafe: unknown): string {
    if (unsafe === null || unsafe === undefined) return '';
    const str = String(unsafe);
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .replace(/\//g, '&#x2F;');
}

/**
 * Escapes a string for use in an HTML attribute value.
 * Alias of escapeHtml — use for href, src, alt, title attributes.
 */
export function escapeAttr(unsafe: unknown): string {
    return escapeHtml(unsafe);
}

/**
 * Validates and escapes a URL for safe use in href attributes.
 * Only allows http:, https:, and mailto: protocols.
 * Anything else (javascript:, data:, vbscript:, etc.) is replaced with '#'.
 *
 * Usage: <a href="${escapeSafeUrl(portalUrl)}">View</a>
 */
export function escapeSafeUrl(url: unknown): string {
    const str = String(url ?? '');
    // Only permit http, https, mailto — block javascript:, data:, etc.
    if (/^(https?:|mailto:)/i.test(str.trim())) {
        return escapeAttr(str);
    }
    return '#';
}

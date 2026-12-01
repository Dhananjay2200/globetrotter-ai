/**
 * World Tourist - Editorial Formatting & Fallback Utilities.
 * Maps strictly to real backend fields and computes safe fallbacks when optional data is missing.
 */

/**
 * Formats ISO date string into an editorial magazine date (e.g., "Nov 24, 2026").
 * Returns null if no valid date exists so components can gracefully hide it.
 */
export function formatPublishedDate(isoString) {
  if (!isoString) return null;
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Computes estimated read time from word_count (or body_markdown length).
 * Returns null if neither field has content.
 */
export function computeReadTime(post) {
  if (!post) return null;
  let words = Number(post.word_count) || 0;
  if (!words && post.body_markdown) {
    words = post.body_markdown.trim().split(/\s+/).filter(Boolean).length;
  }
  if (words <= 0) return null;
  const mins = Math.max(1, Math.ceil(words / 200));
  return `${mins} min read`;
}

/**
 * Extracts a clean plain-text excerpt from summary, seo.description, or body_markdown.
 */
export function getExcerpt(post, maxLength = 165) {
  if (!post) return '';
  const raw =
    post.summary ||
    post.seo?.description ||
    post.unique_angle ||
    (post.body_markdown
      ? post.body_markdown
          .replace(/^#+\s+.*$/gm, '')
          .replace(/[*_`>#[\]()!-]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      : '');

  if (!raw) return '';
  if (raw.length <= maxLength) return raw;
  return `${raw.slice(0, maxLength).trimEnd()}…`;
}

/**
 * Builds a compact location string ("Destination, Country") from real fields.
 */
export function formatLocation(post) {
  if (!post) return null;
  const parts = [post.destination, post.country].filter(
    (v) => typeof v === 'string' && v.trim().length > 0
  );
  if (parts.length === 0) return null;
  // Avoid repeating if destination === country
  if (parts.length === 2 && parts[0].toLowerCase() === parts[1].toLowerCase()) {
    return parts[0];
  }
  return parts.join(', ');
}

/**
 * Generates a crisp warm-alabaster & ocean-teal inline SVG fallback backdrop
 * (without overlaid text, preventing typography collisions on hero & cards).
 */
export function getFallbackImageUrl() {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0F766E" />
          <stop offset="55%" stop-color="#115E59" />
          <stop offset="100%" stop-color="#1C1917" />
        </linearGradient>
        <radialGradient id="glow" cx="78%" cy="24%" r="42%">
          <stop offset="0%" stop-color="#5EEAD4" stop-opacity="0.22" />
          <stop offset="100%" stop-color="#0F766E" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="800" fill="url(#bg)" />
      <rect width="1200" height="800" fill="url(#glow)" />
      <circle cx="940" cy="190" r="190" fill="none" stroke="#5EEAD4" stroke-opacity="0.16" stroke-width="1.5" />
      <circle cx="940" cy="190" r="120" fill="none" stroke="#CCFBF1" stroke-opacity="0.12" stroke-width="1" stroke-dasharray="6 8" />
      <path d="M0 590 Q 260 470 540 560 T 1040 500 L 1200 530 L 1200 800 L 0 800 Z" fill="#134E4A" fill-opacity="0.55" />
      <path d="M0 660 Q 340 550 660 630 T 1200 590 L 1200 800 L 0 800 Z" fill="#1C1917" fill-opacity="0.52" />
    </svg>
  `.trim();

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

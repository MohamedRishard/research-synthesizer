/**
 * Phase 2 — n8n Code Node: Data Cleaning, URL Canonicalization & Deduplication
 *
 * Mode in n8n Code Node: "Run Once for All Items"
 *
 * Expected upstream nodes (connected via a Merge node in "Append" mode):
 *   1. "Get Processed URLs" (Google Sheets -> Get row(s), Always Output Data = true)
 *   2. "Fetch RSS Feeds"    (RSS Feed Read node)
 *
 * Output:
 *   Single bundle item:
 *   {
 *     hasNewArticles: boolean,
 *     count: number,
 *     stats: { fetched: number, skippedDuplicate: number, skippedOld: number, capped: number },
 *     generatedAt: string (ISO),
 *     articles: Array<{
 *       canonical_url: string,
 *       original_url: string,
 *       title: string,
 *       source: string,
 *       published_at: string,
 *       summary: string
 *     }>
 *   }
 */

const MAX_AGE_DAYS = 7;
const MAX_ARTICLES_PER_DIGEST = 15;
const MAX_SUMMARY_CHARS = 1200;

const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'ref',
  'ref_src',
  'source',
  'fbclid',
  'gclid',
  'mc_cid',
  'mc_eid',
  'yclid',
  '_hsenc',
  '_hsmi',
]);

/**
 * Normalize a URL so tracking parameters, fragments, or trailing slashes
 * do not defeat duplicate detection.
 */
function canonicalizeUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  try {
    const parsed = new URL(trimmed);
    parsed.protocol = parsed.protocol.toLowerCase();
    parsed.hostname = parsed.hostname.toLowerCase();
    parsed.hash = '';

    for (const key of [...parsed.searchParams.keys()]) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        parsed.searchParams.delete(key);
      }
    }

    // Sort remaining query parameters deterministically (keeps ?id=123 etc.)
    const sortedParams = [...parsed.searchParams.entries()].sort((a, b) =>
      a[0].localeCompare(b[0]) || a[1].localeCompare(b[1])
    );
    parsed.search = '';
    for (const [k, v] of sortedParams) {
      parsed.searchParams.append(k, v);
    }

    // Strip trailing slash on non-root paths
    if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
      parsed.pathname = parsed.pathname.slice(0, -1);
    }

    return parsed.toString();
  } catch {
    return trimmed;
  }
}

/**
 * Strip HTML tags/scripts/styles, decode common entities, and truncate cleanly.
 */
function cleanText(raw, maxChars = MAX_SUMMARY_CHARS) {
  if (!raw || typeof raw !== 'string') return '';

  let text = raw
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => {
      const cp = Number(code);
      return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const cp = parseInt(hex, 16);
      return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();

  if (text.length <= maxChars) return text;

  const sliced = text.slice(0, maxChars);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > maxChars * 0.7 ? sliced.slice(0, lastSpace) : sliced) + '...';
}

/**
 * Infer a clean human-readable source name from explicit source metadata or hostname.
 */
function extractSource(itemJson, canonicalUrl) {
  if (
    itemJson.source &&
    typeof itemJson.source === 'string' &&
    itemJson.source.trim().toLowerCase() !== 'unknown'
  ) {
    return itemJson.source.trim();
  }
  try {
    return new URL(canonicalUrl).hostname.replace(/^www\./, '');
  } catch {
    return 'Unknown';
  }
}

function safeReadNodeItems(nodeName) {
  try {
    return $(nodeName).all() || [];
  } catch {
    return [];
  }
}

// 1. Build O(1) lookup set of already-processed URLs from Google Sheets
const sheetItems = safeReadNodeItems('Get Processed URLs');
const seenUrls = new Set();

for (const item of sheetItems) {
  const row = item.json || {};
  const existing = canonicalizeUrl(row.canonical_url || row.original_url || row.url || '');
  if (existing) {
    seenUrls.add(existing);
  }
}

// 2. Read incoming RSS items and filter/clean/deduplicate
const rssItems = safeReadNodeItems('Fetch RSS Feeds');
const cutoffMs = Date.now() - MAX_AGE_DAYS * 24 * 60 * 60 * 1000;

let skippedDuplicate = 0;
let skippedOld = 0;
const candidates = [];

for (const item of rssItems) {
  const data = item.json || {};
  const originalUrl = (data.link || data.url || data.guid || '').trim();
  const canonicalUrl = canonicalizeUrl(originalUrl);

  if (!canonicalUrl || !canonicalUrl.startsWith('http')) {
    continue;
  }

  if (seenUrls.has(canonicalUrl)) {
    skippedDuplicate += 1;
    continue;
  }

  const rawDate = data.isoDate || data.pubDate || data.published || '';
  const parsedMs = rawDate ? Date.parse(rawDate) : NaN;
  if (!Number.isNaN(parsedMs) && parsedMs < cutoffMs) {
    skippedOld += 1;
    continue;
  }

  // Mark seen immediately to also deduplicate across multiple feeds in this same run
  seenUrls.add(canonicalUrl);

  const title = cleanText(data.title || 'Untitled Article', 240);
  const rawBody = data.contentSnippet || data['content:encodedSnippet'] || data.content || data.summary || data.description || '';
  const summary = cleanText(rawBody, MAX_SUMMARY_CHARS);

  candidates.push({
    canonical_url: canonicalUrl,
    original_url: originalUrl,
    title,
    source: extractSource(data, canonicalUrl),
    published_at: !Number.isNaN(parsedMs) ? new Date(parsedMs).toISOString() : new Date().toISOString(),
    summary,
  });
}

// 3. Sort newest-first and cap batch size for Gemini free-tier & 512 MB RAM safety
candidates.sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));

const articles = candidates.slice(0, MAX_ARTICLES_PER_DIGEST);
const capped = Math.max(0, candidates.length - articles.length);

return [
  {
    json: {
      hasNewArticles: articles.length > 0,
      count: articles.length,
      generatedAt: new Date().toISOString(),
      stats: {
        fetched: rssItems.length,
        skippedDuplicate,
        skippedOld,
        capped,
      },
      articles,
    },
  },
];

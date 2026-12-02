/**
 * Phase 3 (Part 2) — n8n Code Node: Parse & Validate Gemini Synthesis Response
 *
 * Mode in n8n Code Node: "Run Once for All Items"
 *
 * Expected upstream nodes:
 *   - Immediate input: "Gemini 3.5 Flash-Lite" (HTTP Request response)
 *   - Earlier node:    "Clean & Deduplicate" (original deduplicated articles & stats)
 *
 * Output:
 *   {
 *     generatedAt,
 *     stats,
 *     usageMetadata,
 *     digest: { digest_title, executive_tldr, themes, items },
 *     articles
 *   }
 */

const response = $input.first().json || {};

if (response.error) {
  throw new Error(`Gemini API Error (${response.error.code || 'unknown'}): ${response.error.message || JSON.stringify(response.error)}`);
}

const candidate = Array.isArray(response.candidates) ? response.candidates[0] : null;
const parts = candidate && candidate.content && Array.isArray(candidate.content.parts)
  ? candidate.content.parts
  : [];

// Exclude internal thought parts if present, concatenate final output text parts
const rawText = parts
  .filter((p) => !p.thought && typeof p.text === 'string')
  .map((p) => p.text)
  .join('')
  .trim();

if (!rawText) {
  const finishReason = candidate ? candidate.finishReason : 'NO_CANDIDATE';
  throw new Error(`Gemini returned empty output (finishReason=${finishReason}).`);
}

// Strip accidental markdown code fences if present
const cleanedJson = rawText
  .replace(/^```(?:json)?\s*/i, '')
  .replace(/\s*```$/i, '')
  .trim();

let digest;
try {
  digest = JSON.parse(cleanedJson);
} catch (err) {
  throw new Error(`Failed to parse Gemini JSON output: ${err.message}. Raw snippet: ${cleanedJson.slice(0, 300)}`);
}

// Retrieve original bundle for URL validation & Phase 4 Google Sheets logging
let bundle = {};
try {
  bundle = $('Clean & Deduplicate').first().json || {};
} catch {
  bundle = {};
}

const articles = Array.isArray(bundle.articles) ? bundle.articles : [];
const validUrls = new Set(articles.map((a) => a.canonical_url));

const normalizedItems = (Array.isArray(digest.items) ? digest.items : []).map((item, idx) => {
  const fallback = articles[idx] || {};
  const url = validUrls.has(item.url) ? item.url : (fallback.canonical_url || item.url || '');
  return {
    title: String(item.title || fallback.title || 'Untitled').trim(),
    url: String(url).trim(),
    source: String(item.source || fallback.source || 'Unknown').trim(),
    category: String(item.category || 'Engineering').trim(),
    key_takeaway: String(item.key_takeaway || '').trim(),
    technical_detail: String(item.technical_detail || '').trim(),
    why_it_matters: String(item.why_it_matters || '').trim(),
  };
});

return [
  {
    json: {
      generatedAt: bundle.generatedAt || new Date().toISOString(),
      stats: bundle.stats || {},
      usageMetadata: response.usageMetadata || {},
      digest: {
        digest_title: String(digest.digest_title || 'Daily Research & Technical Briefing').trim(),
        executive_tldr: String(digest.executive_tldr || '').trim(),
        themes: Array.isArray(digest.themes) ? digest.themes : [],
        items: normalizedItems,
      },
      articles,
    },
  },
];

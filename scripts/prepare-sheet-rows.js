/**
 * Phase 4 (Part 2) — n8n Code Node: Prepare Processed URL Rows for Google Sheets
 *
 * Mode in n8n Code Node: "Run Once for All Items"
 *
 * Runs AFTER "Send Email via Resend" succeeds so failed deliveries do not mark
 * articles as already sent.
 *
 * Reads original deduplicated batch from "Clean & Deduplicate" and outputs one
 * item per article matching the `processed_urls` sheet headers (A1:G1):
 *   canonical_url | original_url | title | source | published_at | processed_at | status
 */

const resendResult = $input.first().json || {};
const emailId = resendResult.id || 'unknown';

const bundle = $('Clean & Deduplicate').first().json || {};
const articles = Array.isArray(bundle.articles) ? bundle.articles : [];
const processedAt = new Date().toISOString();

return articles.map((article) => ({
  json: {
    canonical_url: article.canonical_url,
    original_url: article.original_url,
    title: article.title,
    source: article.source,
    published_at: article.published_at,
    processed_at: processedAt,
    status: `sent:${emailId}`,
  },
}));

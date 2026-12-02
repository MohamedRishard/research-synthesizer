/**
 * Phase 3 (Part 1) — n8n Code Node: Build Gemini 3.5 Flash-Lite Request Payload
 *
 * Mode in n8n Code Node: "Run Once for All Items"
 *
 * Expected upstream node:
 *   "Has New Articles?" (IF node -> True branch, passing Clean & Deduplicate bundle)
 *
 * Output:
 *   {
 *     generatedAt,
 *     count,
 *     stats,
 *     articles,
 *     geminiPayload: { ... }
 *   }
 */

const bundle = $input.first().json || {};
const articles = Array.isArray(bundle.articles) ? bundle.articles : [];

if (articles.length === 0) {
  throw new Error('Build Gemini Request received 0 articles.');
}

const formattedArticles = articles
  .map((a, idx) => {
    return [
      `[${idx + 1}] Title: ${a.title}`,
      `Source: ${a.source}`,
      `Published: ${a.published_at}`,
      `URL: ${a.canonical_url}`,
      `Excerpt: ${a.summary || '(No excerpt provided in feed)'}`,
    ].join('\n');
  })
  .join('\n\n---\n\n');

const systemPrompt = [
  'You are a Principal Software & AI Research Engineer writing a concise daily technical briefing.',
  'Analyze ONLY the provided articles. Do not invent facts, benchmarks, or URLs not present in the input.',
  'Group related developments into crisp themes, extract concrete engineering details (architecture, protocols, trade-offs, performance claims), and explain why practitioners should care.',
  'Preserve each article URL verbatim from the input.',
].join(' ');

const userPrompt = [
  `Synthesize these ${articles.length} technical/research items into a structured daily briefing.`,
  'Return strictly valid JSON matching the requested schema.',
  '',
  formattedArticles,
].join('\n');

const geminiPayload = {
  systemInstruction: {
    parts: [{ text: systemPrompt }],
  },
  contents: [
    {
      role: 'user',
      parts: [{ text: userPrompt }],
    },
  ],
  generationConfig: {
    temperature: 0.2,
    maxOutputTokens: 8192,
    thinkingConfig: {
      thinkingLevel: 'low',
    },
    responseMimeType: 'application/json',
    responseSchema: {
      type: 'OBJECT',
      properties: {
        digest_title: {
          type: 'STRING',
          description: 'Punchy, informative subject title for today briefing (max 80 chars).',
        },
        executive_tldr: {
          type: 'STRING',
          description: '2-4 sentence high-signal executive summary synthesizing key cross-article takeaways.',
        },
        themes: {
          type: 'ARRAY',
          description: '2-4 overarching technical themes spotted across the articles.',
          items: {
            type: 'OBJECT',
            properties: {
              theme_name: { type: 'STRING' },
              theme_summary: { type: 'STRING' },
            },
            required: ['theme_name', 'theme_summary'],
          },
        },
        items: {
          type: 'ARRAY',
          description: 'Structured synthesis for each relevant article.',
          items: {
            type: 'OBJECT',
            properties: {
              title: { type: 'STRING' },
              url: { type: 'STRING' },
              source: { type: 'STRING' },
              category: {
                type: 'STRING',
                enum: ['AI & ML', 'Systems & Infra', 'Security', 'DevTools & Web', 'Research', 'Engineering'],
              },
              key_takeaway: {
                type: 'STRING',
                description: '1-2 sentence core contribution or finding.',
              },
              technical_detail: {
                type: 'STRING',
                description: '1-2 sentences on architecture, method, or concrete technical nuance.',
              },
              why_it_matters: {
                type: 'STRING',
                description: '1 concise sentence on practical impact for engineers.',
              },
            },
            required: ['title', 'url', 'source', 'category', 'key_takeaway', 'technical_detail', 'why_it_matters'],
          },
        },
      },
      required: ['digest_title', 'executive_tldr', 'themes', 'items'],
    },
  },
};

return [
  {
    json: {
      generatedAt: bundle.generatedAt || new Date().toISOString(),
      count: articles.length,
      stats: bundle.stats || {},
      articles,
      geminiPayload,
    },
  },
];

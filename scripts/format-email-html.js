/**
 * Phase 4 (Part 1) — n8n Code Node: Format Structured Synthesis into Responsive HTML Email
 *
 * Mode in n8n Code Node: "Run Once for All Items"
 *
 * Expected upstream node:
 *   "Parse Gemini Synthesis"
 *
 * Output:
 *   {
 *     subject: string,
 *     html: string,
 *     text: string,
 *     generatedAt: string
 *   }
 */

const payload = $input.first().json || {};
const digest = payload.digest || {};
const stats = payload.stats || {};
const usage = payload.usageMetadata || {};
const generatedAt = payload.generatedAt || new Date().toISOString();

const digestTitle = String(digest.digest_title || 'Daily Research & Technical Briefing').trim();
const executiveTldr = String(digest.executive_tldr || '').trim();
const themes = Array.isArray(digest.themes) ? digest.themes : [];
const items = Array.isArray(digest.items) ? digest.items : [];

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(raw) {
  const str = String(raw || '').trim();
  if (/^https?:\/\//i.test(str)) {
    return escapeHtml(str);
  }
  return '#';
}

const CATEGORY_COLORS = {
  'AI & ML': { bg: '#ede9fe', fg: '#5b21b6' },
  'Systems & Infra': { bg: '#dbeafe', fg: '#1e40af' },
  Security: { bg: '#fee2e2', fg: '#991b1b' },
  'DevTools & Web': { bg: '#d1fae5', fg: '#065f46' },
  Research: { bg: '#fef3c7', fg: '#92400e' },
  Engineering: { bg: '#e2e8f0', fg: '#334155' },
};

function badgeStyle(category) {
  const palette = CATEGORY_COLORS[category] || CATEGORY_COLORS.Engineering;
  return `display:inline-block;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:0.3px;background-color:${palette.bg};color:${palette.fg};`;
}

const dateLabel = generatedAt.slice(0, 10);
const fetchedCount = Number(stats.fetched || items.length);

const themesHtml = themes.length
  ? `
    <tr>
      <td style="padding:0 28px 20px 28px;">
        <h2 style="margin:0 0 12px 0;font-size:15px;font-weight:700;color:#0f172a;text-transform:uppercase;letter-spacing:0.6px;">Key Themes</h2>
        ${themes
          .map(
            (t) => `
          <div style="margin-bottom:10px;padding:12px 14px;background-color:#f8fafc;border-left:3px solid #3b82f6;border-radius:4px;">
            <div style="font-size:14px;font-weight:700;color:#0f172a;margin-bottom:4px;">${escapeHtml(t.theme_name)}</div>
            <div style="font-size:13px;line-height:1.55;color:#334155;">${escapeHtml(t.theme_summary)}</div>
          </div>`
          )
          .join('')}
      </td>
    </tr>`
  : '';

const itemsHtml = items
  .map(
    (item) => `
    <div style="margin-bottom:16px;padding:18px;border:1px solid #e2e8f0;border-radius:8px;background-color:#ffffff;">
      <div style="margin-bottom:8px;">
        <span style="${badgeStyle(item.category)}">${escapeHtml(item.category)}</span>
        <span style="font-size:12px;color:#64748b;margin-left:8px;">${escapeHtml(item.source)}</span>
      </div>
      <h3 style="margin:0 0 10px 0;font-size:16px;line-height:1.4;font-weight:700;">
        <a href="${safeUrl(item.url)}" style="color:#0f172a;text-decoration:none;">${escapeHtml(item.title)}</a>
      </h3>
      <p style="margin:0 0 8px 0;font-size:14px;line-height:1.55;color:#1e293b;">
        <strong>Takeaway:</strong> ${escapeHtml(item.key_takeaway)}
      </p>
      <p style="margin:0 0 8px 0;font-size:13px;line-height:1.55;color:#475569;">
        <strong>Technical Detail:</strong> ${escapeHtml(item.technical_detail)}
      </p>
      <p style="margin:0 0 12px 0;font-size:13px;line-height:1.55;color:#334155;">
        <strong>Why It Matters:</strong> ${escapeHtml(item.why_it_matters)}
      </p>
      <a href="${safeUrl(item.url)}" style="font-size:13px;font-weight:600;color:#2563eb;text-decoration:none;">Read original &rarr;</a>
    </div>`
  )
  .join('');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(digestTitle)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background-color:#ffffff;border-radius:10px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background-color:#0f172a;padding:26px 28px;">
              <div style="font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#93c5fd;margin-bottom:6px;">
                Automated Research &amp; Technical Briefing &bull; ${escapeHtml(dateLabel)}
              </div>
              <h1 style="margin:0 0 10px 0;font-size:21px;line-height:1.3;font-weight:700;color:#ffffff;">
                ${escapeHtml(digestTitle)}
              </h1>
              <div style="font-size:12px;color:#cbd5e1;">
                ${items.length} highlights synthesized from ${fetchedCount} fetched items
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px 20px 28px;">
              <div style="padding:16px;background-color:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;">
                <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:#1d4ed8;margin-bottom:6px;">Executive TL;DR</div>
                <p style="margin:0;font-size:14px;line-height:1.6;color:#1e293b;">${escapeHtml(executiveTldr)}</p>
              </div>
            </td>
          </tr>
          ${themesHtml}
          <tr>
            <td style="padding:0 28px 16px 28px;">
              <h2 style="margin:0 0 14px 0;font-size:15px;font-weight:700;color:#0f172a;text-transform:uppercase;letter-spacing:0.6px;">Technical Deep-Dives</h2>
              ${itemsHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;line-height:1.5;">
              Generated via n8n + Gemini 3.5 Flash-Lite (${Number(usage.totalTokenCount || 0)} tokens) &bull; Deduplicated in Google Sheets &bull; Delivered by Resend
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

const text = [
  `${digestTitle} (${dateLabel})`,
  '='.repeat(60),
  '',
  'EXECUTIVE TL;DR',
  executiveTldr,
  '',
  ...(themes.length
    ? ['KEY THEMES', ...themes.map((t) => `- ${t.theme_name}: ${t.theme_summary}`), '']
    : []),
  'TECHNICAL DEEP-DIVES',
  ...items.flatMap((item, idx) => [
    '',
    `${idx + 1}. [${item.category}] ${item.title} (${item.source})`,
    `   Takeaway: ${item.key_takeaway}`,
    `   Detail: ${item.technical_detail}`,
    `   Why it matters: ${item.why_it_matters}`,
    `   Link: ${item.url}`,
  ]),
].join('\n');

return [
  {
    json: {
      subject: `[Tech Briefing] ${digestTitle}`.slice(0, 120),
      html,
      text,
      generatedAt,
    },
  },
];

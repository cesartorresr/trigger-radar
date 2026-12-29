// Briefing writers. Markdown is for reading; CSV and JSON are for the CRM,
// the spreadsheet, or the next script in the prospecting loop.

import { isoDate } from './text.mjs';

export function csvEscape(value) {
  const s = value == null ? '' : String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const CSV_COLUMNS = [
  'company', 'tier', 'date', 'trigger', 'score', 'regional', 'new',
  'do_not_contact', 'source', 'title', 'link', 'hook',
];

export function toCsv(rows) {
  const lines = [CSV_COLUMNS.join(',')];
  for (const r of rows) {
    lines.push([
      r.company, r.tier, isoDate(r.date), r.label, r.score,
      r.regional ? 'yes' : 'no', r.isNew ? 'yes' : 'no',
      r.doNotContact ? 'yes' : 'no', r.source, r.title, r.link, r.hook,
    ].map(csvEscape).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function toJson({ today, days, companies, found, fresh, silent, coverage }) {
  return `${JSON.stringify({
    generated: today,
    window_days: days,
    companies_watched: companies,
    coverage,
    triggers: found.length,
    new_since_last_sweep: fresh,
    silent_companies: silent,
    items: found.map((f) => ({
      company: f.company,
      tier: f.tier || '',
      date: isoDate(f.date),
      trigger: f.key,
      label: f.label,
      score: f.score,
      regional: Boolean(f.regional),
      new: Boolean(f.isNew),
      do_not_contact: Boolean(f.doNotContact),
      source: f.source,
      title: f.title,
      link: f.link,
      hook: f.hook,
      why: f.why,
    })),
  }, null, 2)}\n`;
}

export function toMarkdown({ today, days, companies, found, fresh, coverageName }) {
  let md = `# Trigger briefing · ${today}

> Dated facts about the companies you watch, pulled from trade press.
> A cold message without one of these is a template.
>
> Window: last ${days} days · ${companies} companies watched ·
> coverage: ${coverageName} ·
> **${found.length} triggers, ${fresh} new since the last sweep**
>
> Source: Google News RSS. Free, no key, no subscription.
> Each item includes a one-line hook you can put in the first seven words.
> CSV and JSON sit next to this file for the CRM or a spreadsheet.

`;

  if (!found.length) {
    md += 'Nothing reportable in the window.\n';
    return md + usageFooter();
  }

  const byCompany = new Map();
  for (const f of found) {
    if (!byCompany.has(f.company)) byCompany.set(f.company, []);
    byCompany.get(f.company).push(f);
  }

  const companiesRanked = [...byCompany.entries()].sort((a, b) => {
    const sa = Math.max(...a[1].map((x) => x.score));
    const sb = Math.max(...b[1].map((x) => x.score));
    return sb - sa;
  });

  for (const [company, items] of companiesRanked) {
    items.sort((a, b) => b.score - a.score);
    const flags = [
      items.some((f) => f.isNew) ? '**NEW**' : null,
      items.some((f) => f.regional) ? 'IN REGION' : null,
      items.some((f) => f.doNotContact) ? '⚠️ do not cold-contact' : null,
    ].filter(Boolean).join(' · ');
    md += `## ${company}${flags ? ` — ${flags}` : ''}\n\n`;
    for (const f of items) {
      md += `### ${f.label} · ${isoDate(f.date)}\n`;
      md += `*${[f.tier, f.source, `score ${f.score}`].filter(Boolean).join(' · ')}*\n\n`;
      md += `${f.title}\n\n`;
      md += `${f.link}\n\n`;
      md += `**Hook:** ${f.hook}\n\n`;
    }
  }

  return md + usageFooter();
}

function usageFooter() {
  return `---

## How to use one

Take **the dated fact** from the headline and put it in the first seven words of
the message. Not "I saw you're growing in the region" but *"on April 8 they made
you president for the Americas"*. The date is what makes it incontestable, and
it proves you did the work without saying you did the work.

An appointment is usable for **six to ten weeks**. After that they have an
agenda and they have picked their vendors.
`;
}

export function siblingPath(outPath, ext) {
  return outPath.replace(/\.[^.]+$/, '') + ext;
}

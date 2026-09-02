#!/usr/bin/env node
// trigger-radar — find the dated fact that makes a cold message worth answering.
//
// Reads Google News RSS in two languages for every company you watch, keeps
// only the items that carry a real trigger (an appointment, an expansion, a new
// distributor, an event on their calendar), and writes a ranked briefing.
//
// No API key. No subscription. No account.
//
//   node radar.mjs                        # last 90 days, ./targets.json
//   node radar.mjs --days 30              # weekly sweep
//   node radar.mjs --company "Acme"       # one company
//   node radar.mjs --targets my.json --out brief.md
//
// See README.md for why triggers beat templates.

import fs from 'node:fs';
import path from 'node:path';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';

// ── args ────────────────────────────────────────────────────────────────────

const argv = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};

const DAYS = Number(opt('--days', 90));
const ONLY = opt('--company', null);
const TARGETS = path.resolve(opt('--targets', 'targets.json'));
const OUT = path.resolve(opt('--out', 'triggers.md'));
const SEEN = path.resolve(opt('--seen', '.radar-seen.json'));

if (!fs.existsSync(TARGETS)) {
  console.error(`No targets file at ${TARGETS}\nCopy targets.example.json to targets.json and list the companies you watch.`);
  process.exit(1);
}

const config = JSON.parse(fs.readFileSync(TARGETS, 'utf8'));

// Two locales by default. Trade press in English covers roughly twice what the
// Spanish-language press does, and regional appointments surface in either one
// depending on where the announcement originated. One locale loses half.
const LOCALES = config.locales?.length ? config.locales : [
  { hl: 'es-419', gl: 'CO', ceid: 'CO:es-419' },
  { hl: 'en-US', gl: 'US', ceid: 'US:en' },
];

// Companies you never cold-contact: paying customers, or live conversations a
// cold touch would damage. Still reported, but flagged, because their news is
// context for the call even when it is not a trigger for a message.
const DO_NOT_CONTACT = config.doNotContact?.length
  ? new RegExp(`\\b(${config.doNotContact.join('|')})\\b`, 'i')
  : null;

// ── what counts as a trigger ────────────────────────────────────────────────
// Ordered by what actually opens a conversation. An appointment is the best
// hook there is: the person is weeks into the job, has to show results, and has
// not built their supplier relationships yet.

const TRIGGERS = [
  {
    key: 'appointment',
    weight: 100,
    label: 'Appointment',
    why: 'New in the role. Needs results fast and has no established vendors yet.',
    re: /\b(nombra|nombró|nombrado|nombrada|designa|designó|designad[oa]|nuev[oa] (director|gerente|vicepresident|president|jefe|responsable|country|head|equipo)|equipo directivo|refuerza su equipo|fortalece su equipo|amplía su equipo|se incorpora|incorporación de|asume como|asumió como|releva a|sustituye a|appoint(s|ed|ment)?|names?d?|joins? as|new (regional |country |managing |leadership )?(director|president|head|vp|vice president|manager|team)|leadership team|management team|promoted to|takes? over as|steps? into|strengthens? its|bolsters? its|expands? its (leadership|team))\b/i,
  },
  {
    key: 'expansion',
    weight: 80,
    label: 'Regional expansion',
    why: 'Start-up budget and zero local relationships.',
    re: /\b(abre (oficina|filial|sede)|nueva (oficina|filial|sede|región)|desembarca|aterriza en|expande|expansión|amplía su presencia|opens? (an? )?(office|subsidiary|hq)|expands? (into|to|in)|enters? the .{0,20}market|new region|regional (hub|headquarters))\b/i,
  },
  {
    key: 'channel',
    weight: 65,
    label: 'Channel or alliance',
    why: 'A new distributor means channel funds were just allocated.',
    re: /\b(distribuidor autorizado|nuevo distribuidor|firma con|alianza con|acuerdo con|partnership with|signs? (a )?(deal|agreement)|new distributor|authorized distributor|channel program|partner program)\b/i,
  },
  {
    key: 'event',
    weight: 55,
    label: 'Their own event',
    why: 'A forward hook: it is on THEIR calendar, not yours.',
    re: /\b(summit|roadshow|conferencia anual|user group|partner (summit|conference|day)|congreso)\b/i,
  },
  {
    key: 'capital',
    weight: 45,
    label: 'Capital or M&A',
    why: 'Fresh money and growth pressure. Ammunition for the call, not the first message.',
    re: /\b(adquiere|adquisición de|compra a|se fusiona|fusión con|ronda de (inversión|financiación)|acquir(es|ed)|acquisition of|merges? with|to acquire|funding round|series [a-e]\b|raises \$)\b/i,
  },
];

// "Rockwell named a Global Lighthouse by the World Economic Forum" also says
// "named". A real appointment names the ROLE somebody is stepping into.
const ROLE = /\b(director[ae]?|directiv[oa]s?|gerent[ae]|president[ae]?|vicepresident|vp\b|head of|chief|c[efot]o\b|jefe|jefa|responsable|country manager|manager|lead(er|ership)?|liderazgo|bdm\b|business development|equipo)\b/i;

// Your territory. Global news matters half as much as regional news: the person
// who runs your region is the one who can sign in your region.
const REGION = config.region
  ? new RegExp(config.region, 'i')
  : /\b(latin ?america|latinoam[eé]rica|latam|américa latina|caribe|caribbean|m[eé]xico|colombia|brasil|brazil|per[uú]|chile|argentina|panam[aá]|costa rica|ecuador|uruguay|guatemala|centroam[eé]rica|americas|miami)\b/i;

// Financial aggregators and headcount scrapers mention the brand constantly and
// never carry a usable fact.
const NOISE = /revelio ?labs|marketscreener|tradingview|simply ?wall|stocktitan|zacks|barchart|investing\.com|gurufocus|benzinga|nasdaq\.com|quiverquant|insider ?monkey|motley ?fool|seeking ?alpha|stock|shares?|earnings|dividend|analyst|q[1-4] 20|\bETF\b|market ?beat|tipranks|finbold/i;

// Short or ambiguous names (SITA, IDIS, Delta) need industry context, or every
// unrelated story that shares the word gets in.
const SECTOR = config.sector
  ? new RegExp(config.sector, 'i')
  : /\b(security|seguridad|surveillance|videovigilancia|access control|cctv|vms|integrator|integrador|channel|canal|distributor|distribuidor|technolog|tecnolog|network|red(es)?|infrastructure|infraestructura|data ?cent|airport|aeropuerto|port|puerto|power|energ|cabling|cableado)\b/i;

// ── helpers ─────────────────────────────────────────────────────────────────

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function unescapeXml(s = '') {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ').replace(/&#8211;/g, '–').replace(/&#8217;/g, '’')
    .replace(/&amp;/g, '&')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseItems(xml) {
  const out = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const b = m[1];
    const field = (tag) => {
      const x = b.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return x ? unescapeXml(x[1]) : '';
    };
    out.push({
      title: field('title'),
      link: (b.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1] || '').trim(),
      date: field('pubDate'),
      source: field('source') || field('dc:creator') || '',
      summary: field('description').slice(0, 400),
    });
  }
  return out;
}

// Google News does NOT answer 429 when you push it. It answers 200 with an
// empty feed, which is indistinguishable from "no news" unless you check. That
// silent failure is the single most important thing this file gets right: an
// empty feed is retried with growing backoff before it is believed.
async function fetchFeed(url, attempts = 4) {
  for (let i = 0; i < attempts; i++) {
    try {
      const r = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: 'application/rss+xml,application/xml,text/xml,*/*' },
        signal: AbortSignal.timeout(25_000),
      });
      if (r.ok) {
        const text = await r.text();
        if (/<item>/.test(text)) return text;
        if (i === attempts - 1) return text; // genuinely empty
        await sleep(3000 * (i + 1)); // being throttled
        continue;
      }
      if (r.status === 429) await sleep(5000 * (i + 1));
    } catch { /* retry */ }
    await sleep(1500);
  }
  return null;
}

function feedUrl(company, days, locale) {
  const p = new URLSearchParams({ q: `"${company}" when:${days}d`, ...locale });
  return `https://news.google.com/rss/search?${p}`;
}

function mentions(name, text) {
  const tokens = name.split(' ');
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = tokens.length > 1 && tokens[0].length >= 7
    ? new RegExp(`${esc(name)}|\\b${esc(tokens[0])}\\b`, 'i')
    : new RegExp(`\\b${esc(name)}\\b`, 'i');
  if (!pattern.test(text)) return false;
  if (name.replace(/\s/g, '').length <= 6 && !SECTOR.test(text)) return false;
  return true;
}

function classify(text) {
  let hits = TRIGGERS.filter((t) => t.re.test(text));
  if (hits.length && hits[0].key === 'appointment' && !ROLE.test(text)) {
    hits = hits.slice(1); // an award or a vendor designation, not a hire
  }
  if (!hits.length) return null;
  const top = hits[0];
  const regional = REGION.test(text);
  return {
    key: top.key,
    label: top.label,
    why: top.why,
    regional,
    score: top.weight + (regional ? 40 : 0) + (hits.length - 1) * 5,
  };
}

// ── sweep ───────────────────────────────────────────────────────────────────

const seen = fs.existsSync(SEEN) ? JSON.parse(fs.readFileSync(SEEN, 'utf8')) : {};

const companies = (config.companies || []).filter((c) =>
  !ONLY || c.name.toLowerCase().includes(ONLY.toLowerCase()));

if (!companies.length) {
  console.error(ONLY ? `No company matches "${ONLY}".` : 'No companies in the targets file.');
  process.exit(1);
}

console.log(`trigger-radar · ${companies.length} companies · last ${DAYS} days\n`);

const found = [];
let fresh = 0;
let silent = 0;

for (const [i, company] of companies.entries()) {
  process.stdout.write(`  ${String(i + 1).padStart(3)}/${companies.length}  ${company.name.padEnd(26)}`);

  const items = [];
  let failures = 0;
  for (const locale of LOCALES) {
    const xml = await fetchFeed(feedUrl(company.name, DAYS, locale));
    if (xml) items.push(...parseItems(xml)); else failures++;
    await sleep(1800); // be a good citizen
  }
  if (failures === LOCALES.length) { console.log('no response'); silent++; continue; }

  let kept = 0;
  const dedupe = new Set();

  for (const it of items) {
    const text = `${it.title} ${it.summary}`;
    if (!mentions(company.name, text)) continue;
    if (NOISE.test(`${it.source} ${it.title}`)) continue;

    const cls = classify(text);
    if (!cls) continue;

    // The same fact shows up in both locales and across several outlets.
    const fingerprint = it.title.toLowerCase().replace(/[^a-z0-9áéíóúñ ]/g, '').slice(0, 60);
    if (dedupe.has(fingerprint)) continue;
    dedupe.add(fingerprint);

    const id = it.link.slice(0, 180);
    const isNew = !seen[id];
    seen[id] = new Date().toISOString().slice(0, 10);
    if (isNew) fresh++;

    found.push({ ...it, company: company.name, tier: company.tier || '', ...cls, isNew });
    kept++;
  }

  console.log(`${kept} trigger${kept === 1 ? '' : 's'}`);
}

found.sort((a, b) => b.score - a.score);

// ── briefing ────────────────────────────────────────────────────────────────

const today = new Date().toISOString().slice(0, 10);
const day = (d) => { const x = new Date(d); return isNaN(x) ? d : x.toISOString().slice(0, 10); };

let md = `# Trigger briefing · ${today}

> Dated facts about the companies you watch, pulled from trade press.
> A cold message without one of these is a template.
>
> Window: last ${DAYS} days · ${companies.length} companies watched ·
> **${found.length} triggers, ${fresh} new since the last sweep**
>
> Source: Google News RSS. Free, no key, no subscription.
> Regenerate with \`node radar.mjs --days 30\`

`;

if (!found.length) {
  md += `Nothing reportable in the window.\n`;
} else {
  const byKey = {};
  for (const f of found) (byKey[f.key] ||= []).push(f);

  for (const t of TRIGGERS) {
    const batch = byKey[t.key];
    if (!batch?.length) continue;
    md += `## ${t.label} · ${batch.length}\n\n${t.why}\n\n`;
    for (const f of batch) {
      const flags = [
        f.isNew ? '**NEW**' : null,
        f.regional ? 'IN REGION' : null,
        DO_NOT_CONTACT?.test(f.company) ? '⚠️ do not cold-contact' : null,
      ].filter(Boolean).join(' · ');
      md += `### ${f.company}${flags ? ` — ${flags}` : ''}\n`;
      md += `*${[f.tier, day(f.date), f.source].filter(Boolean).join(' · ')}*\n\n`;
      md += `${f.title}\n\n${f.link}\n\n`;
    }
  }
}

md += `---

## How to use one

Take **the dated fact** from the headline and put it in the first seven words of
the message. Not "I saw you're growing in the region" but *"on April 8 they made
you president for the Americas"*. The date is what makes it incontestable, and
it proves you did the work without saying you did the work.

An appointment is usable for **six to ten weeks**. After that they have an
agenda and they have picked their vendors.
`;

fs.writeFileSync(SEEN, JSON.stringify(seen, null, 1));
fs.writeFileSync(OUT, md);

console.log(`\n${found.length} triggers · ${fresh} new`);
if (silent) console.log(`${silent} companies got no feed (rerun when cooler)`);
console.log(`\n→ ${path.relative(process.cwd(), OUT)}`);

const best = found.filter((f) => f.regional && !DO_NOT_CONTACT?.test(f.company)).slice(0, 5);
if (best.length) {
  console.log('\nMost usable (in region, contactable):');
  for (const f of best) console.log(`  ${f.label.padEnd(20)} ${f.company.padEnd(24)} ${f.title.slice(0, 70)}`);
}

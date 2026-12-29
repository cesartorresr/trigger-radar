#!/usr/bin/env node
// trigger-radar — find the dated fact that makes a cold message worth answering.
//
// Reads Google News RSS in Spanish, Portuguese, and English for every company
// you watch, keeps only the items that carry a real trigger (an appointment,
// an expansion, a signed distributor, a contract, funding), and writes a
// ranked briefing with a one-line hook per item.
//
// No API key. No subscription. No account.
//
//   node radar.mjs                        # last 90 days, LATAM coverage
//   node radar.mjs --days 30              # weekly sweep
//   node radar.mjs --company "Acme"       # one company
//   node radar.mjs --coverage compact     # Colombia + US only
//   node radar.mjs --targets my.json --out brief.md
//
// See README.md for why triggers beat templates.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseItems, fingerprint } from './lib/parse.mjs';
import { inWindow } from './lib/text.mjs';
import {
  classify, mentions, isNoise, compileRegion, compileSector, compileDoNotContact,
} from './lib/detect.mjs';
import { resolveCoverage, planQueries } from './lib/locales.mjs';
import { fetchFeed, sleep, localeRedirected } from './lib/fetch.mjs';
import { suggestHook } from './lib/hooks.mjs';
import { toMarkdown, toCsv, toJson, siblingPath } from './lib/export.mjs';

const HELP = `trigger-radar — dated trigger events from trade press, no API key.

Usage:
  node radar.mjs [options]

Options:
  --days N            Lookback window (default 90)
  --company NAME      Sweep one company from the targets file
  --targets FILE      Targets JSON (default ./targets.json)
  --out FILE          Markdown briefing (default ./triggers.md)
  --seen FILE         Seen-items store (default ./.radar-seen.json)
  --coverage NAME     compact | latam | full (default latam)
  --no-deep           Skip trigger-phrase and Panama queries
  --delay MS          Pause between feed requests (default 1800)
  --help              Show this help

Writes the markdown briefing plus CSV and JSON next to --out.
`;

export function parseArgs(argv) {
  const opt = (name, fallback) => {
    const i = argv.indexOf(name);
    return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback;
  };
  return {
    help: argv.includes('--help') || argv.includes('-h'),
    days: Number(opt('--days', 90)),
    company: opt('--company', null),
    targets: path.resolve(opt('--targets', 'targets.json')),
    out: path.resolve(opt('--out', 'triggers.md')),
    seen: path.resolve(opt('--seen', '.radar-seen.json')),
    coverage: opt('--coverage', 'latam'),
    deep: !argv.includes('--no-deep'),
    delay: Number(opt('--delay', 1800)),
  };
}

export async function run(argv = process.argv.slice(2), io = console) {
  const args = parseArgs(argv);
  if (args.help) {
    io.log(HELP);
    return { code: 0 };
  }

  if (!Number.isFinite(args.days) || args.days <= 0) {
    io.error('`--days` must be a positive number.');
    return { code: 1 };
  }

  if (!fs.existsSync(args.targets)) {
    io.error(`No targets file at ${args.targets}\nCopy targets.example.json to targets.json and list the companies you watch.`);
    return { code: 1 };
  }

  const config = JSON.parse(fs.readFileSync(args.targets, 'utf8'));
  const coverage = resolveCoverage(args.coverage || config.coverage, config.locales);
  const region = compileRegion(config.region);
  const sector = compileSector(config.sector);
  const doNotContact = compileDoNotContact(config.doNotContact);

  const companies = (config.companies || []).filter((c) =>
    !args.company || c.name.toLowerCase().includes(args.company.toLowerCase()));

  if (!companies.length) {
    io.error(args.company ? `No company matches "${args.company}".` : 'No companies in the targets file.');
    return { code: 1 };
  }

  const seen = fs.existsSync(args.seen) ? JSON.parse(fs.readFileSync(args.seen, 'utf8')) : {};
  const found = [];
  let fresh = 0;
  let silent = 0;
  const redirected = new Set();

  io.log(`trigger-radar · ${companies.length} companies · last ${args.days} days · ${coverage.name} coverage\n`);

  for (const [i, company] of companies.entries()) {
    const progress = `  ${String(i + 1).padStart(3)}/${companies.length}  ${company.name.padEnd(26)}`;
    if (typeof io.write === 'function') io.write(progress);
    else process.stdout.write(progress);

    const jobs = planQueries(company.name, args.days, coverage, { deep: args.deep });
    const items = [];
    let failures = 0;

    for (const job of jobs) {
      const feed = await fetchFeed(job.url);
      if (!feed) failures++;
      else {
        if (localeRedirected(job.locale, feed.finalUrl)) redirected.add(job.locale.gl);
        items.push(...parseItems(feed.xml).map((it) => ({ ...it, locale: job.locale.id, query: job.kind })));
      }
      await sleep(args.delay);
    }

    if (failures === jobs.length) {
      io.log('no response');
      silent++;
      continue;
    }

    let kept = 0;
    const dedupe = new Set();

    for (const it of items) {
      const text = `${it.title} ${it.summary}`;
      if (!inWindow(it.date, args.days)) continue;
      if (!mentions(company.name, text, sector)) continue;
      if (isNoise(it.source, it.title)) continue;

      const cls = classify(text, { region });
      if (!cls) continue;

      const fp = fingerprint(it.title);
      if (dedupe.has(fp)) continue;
      dedupe.add(fp);

      const id = it.link.slice(0, 180);
      const isNew = !seen[id];
      seen[id] = new Date().toISOString().slice(0, 10);
      if (isNew) fresh++;

      const row = {
        ...it,
        company: company.name,
        tier: company.tier || '',
        ...cls,
        isNew,
        doNotContact: Boolean(doNotContact?.test(company.name)),
      };
      row.hook = suggestHook(row);
      found.push(row);
      kept++;
    }

    io.log(`${kept} trigger${kept === 1 ? '' : 's'}`);
  }

  found.sort((a, b) => b.score - a.score);

  const today = new Date().toISOString().slice(0, 10);
  const csvPath = siblingPath(args.out, '.csv');
  const jsonPath = siblingPath(args.out, '.json');

  fs.writeFileSync(args.seen, JSON.stringify(seen, null, 1));
  fs.writeFileSync(args.out, toMarkdown({
    today,
    days: args.days,
    companies: companies.length,
    found,
    fresh,
    coverageName: coverage.name,
  }));
  fs.writeFileSync(csvPath, toCsv(found));
  fs.writeFileSync(jsonPath, toJson({
    today,
    days: args.days,
    companies: companies.length,
    found,
    fresh,
    silent,
    coverage: coverage.name,
  }));

  io.log(`\n${found.length} triggers · ${fresh} new`);
  if (silent) io.log(`${silent} companies got no feed (rerun when cooler)`);
  if (redirected.size) {
    io.log(`Google News redirected locale(s) ${[...redirected].join(', ')} — those editions are not available.`);
  }
  io.log(`\n→ ${path.relative(process.cwd(), args.out)}`);
  io.log(`→ ${path.relative(process.cwd(), csvPath)}`);
  io.log(`→ ${path.relative(process.cwd(), jsonPath)}`);

  const best = found.filter((f) => f.regional && !f.doNotContact).slice(0, 5);
  if (best.length) {
    io.log('\nMost usable (in region, contactable):');
    for (const f of best) {
      io.log(`  ${f.label.padEnd(20)} ${f.company.padEnd(24)} ${f.title.slice(0, 70)}`);
      io.log(`    ${f.hook}`);
    }
  }

  return { code: 0, found, fresh, silent, out: args.out, csvPath, jsonPath };
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) {
  const result = await run();
  process.exit(result.code);
}

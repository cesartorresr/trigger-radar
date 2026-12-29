import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { suggestHook } from '../lib/hooks.mjs';
import { toCsv, toJson, toMarkdown, csvEscape, siblingPath } from '../lib/export.mjs';
import { parseArgs } from '../radar.mjs';
import { inWindow } from '../lib/text.mjs';

const sample = {
  company: 'Cisco',
  tier: 'core',
  date: 'Thu, 17 Dec 2026 23:59:20 GMT',
  key: 'appointment',
  label: 'Appointment',
  why: 'New in the role.',
  score: 140,
  regional: true,
  isNew: true,
  doNotContact: false,
  source: 'Infochannel',
  title: 'Cisco nombra a Abel Diego Rodríguez como Director General en México',
  link: 'https://news.google.com/rss/articles/example-cisco-mx',
};

sample.hook = suggestHook(sample);

describe('hooks', () => {
  it('writes a Spanish one-line hook for a Spanish appointment', () => {
    assert.match(sample.hook, /Cisco/);
    assert.match(sample.hook, /2026-12-17/);
    assert.match(sample.hook, /equipo directivo|Director General/);
    assert.equal(sample.hook.includes('\n'), false);
  });

  it('writes a Portuguese hook for a Brazilian appointment', () => {
    const hook = suggestHook({
      ...sample,
      title: 'Axis Communications nomeia Luis Ceciliato como novo Gerente Nacional de Vendas no Brasil',
    });
    assert.match(hook, /^Em 2026-12-17, Cisco/);
  });

  it('writes an English hook when the headline is English', () => {
    const hook = suggestHook({
      ...sample,
      title: 'Cisco names Abel Diego as country manager in Mexico',
      key: 'appointment',
    });
    assert.match(hook, /^On 2026-12-17, Cisco/);
  });
});

describe('CSV and JSON export', () => {
  it('escapes commas and quotes', () => {
    assert.equal(csvEscape('a,b'), '"a,b"');
    assert.equal(csvEscape('say "hola"'), '"say ""hola"""');
  });

  it('exports company, date, source link, and hook', () => {
    const csv = toCsv([sample]);
    assert.match(csv, /^company,tier,date,trigger/);
    assert.match(csv, /Cisco/);
    assert.match(csv, /2026-12-17/);
    assert.match(csv, /example-cisco-mx/);
    assert.match(csv, /Hook:|El 2026-12-17/);
  });

  it('exports structured JSON for the same row', () => {
    const json = JSON.parse(toJson({
      today: '2026-12-29',
      days: 30,
      companies: 1,
      found: [sample],
      fresh: 1,
      silent: 0,
      coverage: 'latam',
    }));
    assert.equal(json.items[0].company, 'Cisco');
    assert.equal(json.items[0].date, '2026-12-17');
    assert.equal(json.items[0].hook, sample.hook);
    assert.equal(json.coverage, 'latam');
  });
});

describe('markdown briefing', () => {
  it('groups by company and includes the source link and hook', () => {
    const md = toMarkdown({
      today: '2026-12-29',
      days: 30,
      companies: 1,
      found: [sample],
      fresh: 1,
      coverageName: 'latam',
    });
    assert.match(md, /## Cisco/);
    assert.match(md, /Appointment · 2026-12-17/);
    assert.match(md, /example-cisco-mx/);
    assert.match(md, /\*\*Hook:\*\*/);
  });
});

describe('date window', () => {
  it('keeps items inside the lookback and drops stale Google News leftovers', () => {
    const now = new Date('2026-12-29T00:00:00Z');
    assert.equal(inWindow('Thu, 17 Dec 2026 23:59:20 GMT', 60, now), true);
    assert.equal(inWindow('Tue, 03 Sep 2024 12:00:00 GMT', 60, now), false);
    assert.equal(inWindow('not a date', 60, now), true);
  });
});

describe('CLI args', () => {
  it('defaults to LATAM coverage and 90 days', () => {
    const args = parseArgs([]);
    assert.equal(args.days, 90);
    assert.equal(args.coverage, 'latam');
    assert.equal(args.deep, true);
  });

  it('reads --company, --coverage, and --no-deep', () => {
    const args = parseArgs(['--company', 'Cisco', '--coverage', 'compact', '--no-deep', '--days', '14']);
    assert.equal(args.company, 'Cisco');
    assert.equal(args.coverage, 'compact');
    assert.equal(args.deep, false);
    assert.equal(args.days, 14);
  });

  it('derives CSV and JSON paths from the markdown output', () => {
    assert.equal(siblingPath('/tmp/brief.md', '.csv'), '/tmp/brief.csv');
  });
});

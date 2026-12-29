import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveCoverage, planQueries, triggerQuery, geoQuery, GEO_QUERIES, LOCALE,
} from '../lib/locales.mjs';

describe('LATAM coverage', () => {
  it('defaults to Colombia, Mexico, Chile, Peru, Brazil, and the US', () => {
    const coverage = resolveCoverage('latam');
    assert.deepEqual(coverage.locales.map((l) => l.id), ['CO', 'MX', 'CL', 'PE', 'BR', 'US']);
    assert.equal(coverage.locales.find((l) => l.id === 'BR').lang, 'pt');
    assert.equal(coverage.geo[0].id, 'PA');
  });

  it('keeps a compact Colombia + US plan', () => {
    const coverage = resolveCoverage('compact');
    assert.deepEqual(coverage.locales.map((l) => l.id), ['CO', 'US']);
    assert.equal(coverage.geo.length, 0);
  });

  it('honors custom locales from the targets file', () => {
    const coverage = resolveCoverage('latam', [
      { hl: 'es-419', gl: 'MX', ceid: 'MX:es-419' },
    ]);
    assert.equal(coverage.name, 'custom');
    assert.equal(coverage.locales[0].gl, 'MX');
    assert.equal(coverage.locales[0].lang, 'es');
  });
});

describe('query patterns', () => {
  it('builds Spanish trigger queries with the phrases sales teams actually see', () => {
    const q = triggerQuery('Cisco', 30, 'es');
    for (const term of ['nombra', 'designa', 'nuevo gerente', 'expande operaciones', 'firma alianza', 'abre oficina', 'adjudica contrato']) {
      assert.match(q, new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    }
    assert.match(q, /when:30d/);
  });

  it('builds Portuguese trigger queries for Brazil', () => {
    const q = triggerQuery('Intelbras', 14, 'pt');
    assert.match(q, /nomeia/);
    assert.match(q, /expande operações/);
    assert.match(q, /abre escritório/);
  });

  it('covers Panama with a geo query because Google News has no PA edition', () => {
    const q = geoQuery('Cisco', 90, GEO_QUERIES.PA);
    assert.match(q, /Panamá/);
    assert.equal(GEO_QUERIES.PA.locale.gl, 'CO');
  });

  it('plans broad, trigger, and Panama jobs for LATAM deep sweeps', () => {
    const coverage = resolveCoverage('latam');
    const jobs = planQueries('Axis Communications', 30, coverage, { deep: true });
    assert.ok(jobs.some((j) => j.kind === 'broad' && j.locale.id === 'MX'));
    assert.ok(jobs.some((j) => j.kind === 'trigger' && j.locale.lang === 'pt'));
    assert.ok(jobs.some((j) => j.kind === 'geo' && j.geo === 'PA'));
    assert.ok(jobs.every((j) => j.url.startsWith('https://news.google.com/rss/search?')));
  });

  it('skips trigger and geo jobs when deep is off', () => {
    const jobs = planQueries('Cisco', 30, resolveCoverage('latam'), { deep: false });
    assert.equal(jobs.every((j) => j.kind === 'broad'), true);
    assert.equal(jobs.length, 6);
  });
});

describe('known Google News editions', () => {
  it('uses working ceid values for Chile, Peru, Mexico, and Brazil', () => {
    assert.equal(LOCALE.CL.ceid, 'CL:es-419');
    assert.equal(LOCALE.PE.ceid, 'PE:es-419');
    assert.equal(LOCALE.MX.ceid, 'MX:es-419');
    assert.equal(LOCALE.BR.ceid, 'BR:pt-419');
  });
});

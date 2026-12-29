import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { unescapeXml, parseItems, fingerprint } from '../lib/parse.mjs';

const fixture = fs.readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/sample-rss.xml'),
  'utf8',
);

describe('unescapeXml', () => {
  it('decodes entities, CDATA, and strips tags', () => {
    assert.equal(unescapeXml('Cisco &amp; Axis'), 'Cisco & Axis');
    assert.equal(unescapeXml('<![CDATA[nombra a Ana]]>'), 'nombra a Ana');
    assert.equal(unescapeXml('&lt;b&gt;hola&lt;/b&gt;'), 'hola');
    assert.equal(unescapeXml('foo&nbsp;&nbsp;bar'), 'foo bar');
  });
});

describe('parseItems', () => {
  it('reads title, link, date, source, and summary from a Google News feed', () => {
    const items = parseItems(fixture);
    assert.equal(items.length, 3);
    assert.match(items[0].title, /Cisco nombra a Abel Diego/);
    assert.equal(items[0].source, 'Infochannel');
    assert.equal(items[0].link, 'https://news.google.com/rss/articles/example-cisco-mx');
    assert.match(items[0].date, /17 Dec 2026/);
    assert.match(items[0].summary, /Director General en México/);
  });

  it('unwraps CDATA titles', () => {
    const items = parseItems(fixture);
    assert.equal(items[1].title, 'Axis Communications nomeia nova diretora para o Brasil');
  });

  it('returns an empty list for blank or item-less XML', () => {
    assert.deepEqual(parseItems(''), []);
    assert.deepEqual(parseItems('<rss><channel></channel></rss>'), []);
  });
});

describe('fingerprint', () => {
  it('collapses punctuation so the same headline from two outlets dedupes', () => {
    const a = fingerprint('Cisco nombra a Abel Diego — Infochannel');
    const b = fingerprint('Cisco nombra a Abel Diego - Infochannel');
    assert.equal(a, b);
  });
});

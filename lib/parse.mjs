// Google News RSS → plain items. The parser is deliberately small: no XML
// library, no dependency, just the tags this tool actually reads.

export function unescapeXml(s = '') {
  return String(s)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ').replace(/&#8211;/g, '–').replace(/&#8217;/g, '’')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseItems(xml) {
  const out = [];
  if (!xml) return out;
  for (const m of String(xml).matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    const b = m[1];
    const field = (tag) => {
      const x = b.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return x ? unescapeXml(x[1]) : '';
    };
    const rawLink = (b.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1] || '').trim();
    out.push({
      title: field('title'),
      link: unescapeXml(rawLink),
      date: field('pubDate'),
      source: field('source') || field('dc:creator') || '',
      summary: field('description').slice(0, 400),
    });
  }
  return out;
}

export function fingerprint(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúñãõçü ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 72);
}

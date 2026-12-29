// Google News editions that actually return LATAM trade press.
//
// Panama (and Costa Rica) have no Google News edition: `gl=PA` 302s to the US
// Spanish feed. Panama coverage is a geo-biased query on the Colombia edition
// instead of a fake locale that silently becomes the United States.

export const LOCALE = {
  CO: { id: 'CO', hl: 'es-419', gl: 'CO', ceid: 'CO:es-419', lang: 'es', label: 'Colombia (Spanish)' },
  MX: { id: 'MX', hl: 'es-419', gl: 'MX', ceid: 'MX:es-419', lang: 'es', label: 'Mexico (Spanish)' },
  CL: { id: 'CL', hl: 'es-419', gl: 'CL', ceid: 'CL:es-419', lang: 'es', label: 'Chile (Spanish)' },
  PE: { id: 'PE', hl: 'es-419', gl: 'PE', ceid: 'PE:es-419', lang: 'es', label: 'Peru (Spanish)' },
  AR: { id: 'AR', hl: 'es-419', gl: 'AR', ceid: 'AR:es-419', lang: 'es', label: 'Argentina (Spanish)' },
  BR: { id: 'BR', hl: 'pt-BR', gl: 'BR', ceid: 'BR:pt-419', lang: 'pt', label: 'Brazil (Portuguese)' },
  US: { id: 'US', hl: 'en-US', gl: 'US', ceid: 'US:en', lang: 'en', label: 'United States (English)' },
  US_ES: { id: 'US_ES', hl: 'es-419', gl: 'US', ceid: 'US:es-419', lang: 'es', label: 'United States (Spanish)' },
};

export const COVERAGE = {
  compact: ['CO', 'US'],
  latam: ['CO', 'MX', 'CL', 'PE', 'BR', 'US'],
  full: ['CO', 'MX', 'CL', 'PE', 'AR', 'BR', 'US'],
};

// Trigger phrases used both as extra Google News queries and as documentation
// of what the classifier listens for. Keep these short: Google News query
// length is limited, and a 40-term OR is enough to surface buried items.
export const QUERY_TERMS = {
  es: [
    'nombra', 'nombró', 'designa', 'designó', '"nuevo gerente"', '"nueva gerente"',
    '"nuevo director"', '"nueva directora"', '"asume como"', '"expande operaciones"',
    'expansión', '"abre oficina"', '"abre sede"', '"firma alianza"', '"nuevo distribuidor"',
    '"adjudica contrato"', '"gana licitación"', '"ronda de inversión"',
  ],
  pt: [
    'nomeia', 'nomeou', 'designa', '"novo gerente"', '"novo diretor"', '"nova diretora"',
    '"assume como"', '"expande operações"', 'expansão', '"abre escritório"',
    '"firma parceria"', '"novo distribuidor"', '"vence licitação"', '"adjudica contrato"',
    '"rodada de investimento"',
  ],
  en: [
    'appoints', 'appointed', '"named as"', '"new director"', '"country manager"',
    'expands', '"opens office"', '"new distributor"', 'partnership', '"awarded contract"',
    '"funding round"',
  ],
};

export const GEO_QUERIES = {
  PA: {
    id: 'PA',
    lang: 'es',
    locale: LOCALE.CO,
    terms: ['Panamá', 'Panama'],
    label: 'Panama (query on Colombia edition)',
  },
};

export function resolveCoverage(name, configLocales) {
  if (configLocales?.length) {
    return {
      name: 'custom',
      locales: configLocales.map(normalizeLocale),
      geo: [],
    };
  }
  const key = COVERAGE[name] ? name : 'latam';
  return {
    name: key,
    locales: COVERAGE[key].map((id) => LOCALE[id]),
    geo: key === 'compact' ? [] : [GEO_QUERIES.PA],
  };
}

function normalizeLocale(raw) {
  if (raw.id && LOCALE[raw.id]) return { ...LOCALE[raw.id], ...raw };
  const lang = String(raw.hl || '').startsWith('pt') ? 'pt'
    : String(raw.hl || '').startsWith('en') ? 'en' : 'es';
  return {
    id: raw.gl || raw.ceid || 'custom',
    hl: raw.hl,
    gl: raw.gl,
    ceid: raw.ceid,
    lang,
    label: raw.label || `${raw.gl || '?'} (${raw.hl || '?'})`,
  };
}

export function triggerQuery(company, days, lang) {
  const terms = QUERY_TERMS[lang] || QUERY_TERMS.en;
  return `"${company}" (${terms.join(' OR ')}) when:${days}d`;
}

export function broadQuery(company, days) {
  return `"${company}" when:${days}d`;
}

export function geoQuery(company, days, geo) {
  const places = geo.terms.map((t) => (t.includes(' ') ? `"${t}"` : t)).join(' OR ');
  return `"${company}" (${places}) when:${days}d`;
}

export function feedUrl(query, locale) {
  const p = new URLSearchParams({
    q: query,
    hl: locale.hl,
    gl: locale.gl,
    ceid: locale.ceid,
  });
  return `https://news.google.com/rss/search?${p}`;
}

// One company, one coverage plan → the list of feeds to pull.
// Broad queries keep recall. Trigger queries pull appointment/expansion
// stories that a busy brand would otherwise bury under product news.
export function planQueries(company, days, coverage, { deep = true } = {}) {
  const jobs = [];
  for (const locale of coverage.locales) {
    jobs.push({
      kind: 'broad',
      locale,
      query: broadQuery(company, days),
      url: feedUrl(broadQuery(company, days), locale),
    });
    if (deep && locale.lang !== 'en') {
      const q = triggerQuery(company, days, locale.lang);
      jobs.push({
        kind: 'trigger',
        locale,
        query: q,
        url: feedUrl(q, locale),
      });
    }
  }
  if (deep && coverage.locales.some((l) => l.lang === 'en')) {
    const us = coverage.locales.find((l) => l.lang === 'en') || LOCALE.US;
    const q = triggerQuery(company, days, 'en');
    jobs.push({ kind: 'trigger', locale: us, query: q, url: feedUrl(q, us) });
  }
  if (deep) {
    for (const geo of coverage.geo || []) {
      const q = geoQuery(company, days, geo);
      jobs.push({
        kind: 'geo',
        locale: geo.locale,
        query: q,
        url: feedUrl(q, geo.locale),
        geo: geo.id,
      });
    }
  }
  return jobs;
}

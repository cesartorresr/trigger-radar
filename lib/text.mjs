// Unicode-aware word boundaries. JavaScript `\b` treats á, é, í, ó, ú, ñ as
// non-word characters, so `\bnombró\b` never matches "nombró" and `\bperú\b`
// never matches "Perú". Every trigger, region, and company pattern goes through
// this helper so Spanish and Portuguese headlines classify correctly.

export function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function compileBound(source, flags = 'iu') {
  return new RegExp(`(?<![\\p{L}\\p{N}_])(?:${source})(?![\\p{L}\\p{N}_])`, flags);
}

export function isoDate(d) {
  const x = d instanceof Date ? d : new Date(d);
  return Number.isNaN(x.getTime()) ? String(d || '') : x.toISOString().slice(0, 10);
}

export function looksSpanish(text) {
  return /[áéíóúñ¿¡]|(?<![\p{L}\p{N}_])(nombra|nombró|designa|designó|gerente|expande|expansión|alianza|oficina|adjudica|asume)(?![\p{L}\p{N}_])/iu.test(text);
}

export function looksPortuguese(text) {
  return /[ãõç]|(?<![\p{L}\p{N}_])(nomeia|nomeou|diretor|diretora|escritório|parceria|licitação|operações|adquire)(?![\p{L}\p{N}_])/iu.test(text);
}

export function inWindow(pubDate, days, now = new Date()) {
  const x = new Date(pubDate);
  if (Number.isNaN(x.getTime())) return true;
  const ageMs = now.getTime() - x.getTime();
  return ageMs <= (Number(days) + 1) * 24 * 60 * 60 * 1000 && ageMs >= -2 * 24 * 60 * 60 * 1000;
}

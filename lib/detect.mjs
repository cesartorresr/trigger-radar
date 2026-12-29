// What counts as a trigger, and the filters that keep the briefing usable.
// Ordered by what actually opens a conversation. An appointment is the best
// hook: the person is weeks into the job, has to show results, and has not
// built their supplier relationships yet.

import { compileBound, escapeRegExp } from './text.mjs';

export const TRIGGERS = [
  {
    key: 'appointment',
    weight: 100,
    label: 'Appointment',
    why: 'New in the role. Needs results fast and has no established vendors yet.',
    re: compileBound([
      'nombra(?:r|n|do|da|ron|miento)?',
      'nombró',
      'designa(?:r|n|do|da|ron|ción)?',
      'designó',
      'nuev[oa]s? (?:director(?:a|es)?|gerente(?:s)?|vicepresident[ea]|president[ea]|jefe|jefa|responsable|country manager|head|equipo)',
      'nuevo director general',
      'nueva directora general',
      'equipo directivo',
      'refuerza su equipo',
      'fortalece su equipo',
      'amplía su equipo',
      'se incorpora como',
      'incorporaci[oó]n de',
      'asume(?: como| la| el)',
      'asumió(?: como| la| el)',
      'asume la direcci[oó]n',
      'toma posesi[oó]n',
      'releva a',
      'sustituye a',
      'nomeia(?:r|m|do|da)?',
      'nomeou',
      'nomead[oa]',
      'designou',
      'nov[oa]s? (?:diretor(?:a|es)?|gerente(?:s)?)',
      'assume(?: como| a| o)',
      'appoint(?:s|ed|ment)?',
      'names',
      'named',
      'joins as',
      'new (?:regional |country |managing |leadership )?(?:director|president|head|vp|vice president|manager|team)',
      'leadership team',
      'management team',
      'promoted to',
      'takes? over as',
      'steps? into',
      'strengthens? its',
      'bolsters? its',
      'expands? its (?:leadership|team)',
    ].join('|')),
  },
  {
    key: 'expansion',
    weight: 80,
    label: 'Regional expansion',
    why: 'Start-up budget and zero local relationships.',
    re: compileBound([
      'abre (?:oficina|filial|sede|operaciones)',
      'nueva (?:oficina|filial|sede|regi[oó]n)',
      'desembarca',
      'aterriza en',
      'expande(?: operaciones| su presencia)?',
      'expansi[oó]n',
      'amplía su presencia',
      'inicia operaciones',
      'se instala en',
      'abre escrit[oó]rio',
      'nova (?:sede|filial|escrit[oó]rio)',
      'expande(?: opera[cç][oõ]es)?',
      'expans[aã]o',
      'amplia (?:sua )?presen[cç]a',
      'inicia opera[cç][oõ]es',
      'opens? (?:an? )?(?:office|subsidiary|hq)',
      'expands? (?:operations|presence|footprint)',
      'expands? (?:into|to|in) (?:latin|mexico|colombia|brazil|chile|peru|panama|the .{0,20}market)',
      'enters? the .{0,20}market',
      'new region',
      'regional (?:hub|headquarters)',
    ].join('|')),
  },
  {
    key: 'contract',
    weight: 70,
    label: 'Contract or tender',
    why: 'A signed contract or awarded tender means budget is moving now.',
    re: compileBound([
      'adjudica(?:n|do|ci[oó]n)?(?: (?:el |un )?contrato)?',
      'adjudicaci[oó]n',
      'gana(?:r|ron)? (?:la |el )?(?:licitaci[oó]n|contrato|concurso)',
      'contrato adjudicado',
      'se adjudica',
      'vence(?:u)? (?:a )?(?:licita[cç][aã]o|concorr[eê]ncia)',
      'contrato assinado',
      'award(?:s|ed)? (?:a |the )?(?:contract|tender)',
      'wins? (?:a |the )?(?:contract|tender)',
      'contract award',
    ].join('|')),
  },
  {
    key: 'channel',
    weight: 65,
    label: 'Channel or alliance',
    why: 'A new distributor means channel funds were just allocated.',
    re: compileBound([
      'distribuidor autorizado',
      'nuevo distribuidor',
      'nova distribuidora?',
      'novo distribuidor',
      'firma(?:n|ron)? (?:con|alianza|acuerdo|contrato)',
      'firma alianza',
      'alianza con',
      'acuerdo con',
      'firma parceria',
      'parceria com',
      'acordo com',
      'assina(?:m)? (?:acordo|parceria|contrato)',
      'partnership with',
      'signs? (?:a )?(?:deal|agreement|partnership)',
      'new distributor',
      'authorized distributor',
      'channel program',
      'partner program',
    ].join('|')),
  },
  {
    key: 'event',
    weight: 55,
    label: 'Their own event',
    why: 'A forward hook: it is on THEIR calendar, not yours.',
    re: compileBound([
      'summit',
      'roadshow',
      'conferencia anual',
      'user group',
      'partner (?:summit|conference|day)',
      'congreso',
      'partners summit',
    ].join('|')),
  },
  {
    key: 'capital',
    weight: 45,
    label: 'Capital or M&A',
    why: 'Fresh money and growth pressure. Ammunition for the call, not the first message.',
    re: compileBound([
      'adquiere',
      'adquisici[oó]n de',
      'compra a',
      'se fusiona',
      'fusi[oó]n con',
      'ronda de (?:inversi[oó]n|financiaci[oó]n)',
      'levanta capital',
      'adquire',
      'aquisi[cç][aã]o',
      'rodada de investimento',
      'capta(?:r|ção|cao)?',
      'acquir(?:es|ed)',
      'acquisition of',
      'merges? with',
      'to acquire',
      'funding round',
      'series [a-e]',
      'raises \\$',
    ].join('|')),
  },
];

// "Rockwell named a Global Lighthouse by the World Economic Forum" also says
// "named". A real appointment names the ROLE somebody is stepping into.
export const ROLE = compileBound([
  'director(?:a|es|as)?',
  'diretora?',
  'diretores',
  'directiv[oa]s?',
  'gerent[ae]s?',
  'president[ea]s?',
  'vicepresident[ea]?',
  'vp',
  'head of',
  'chief',
  'c[efot]o',
  'ciso',
  'jefe',
  'jefa',
  'responsable',
  'country manager',
  'manager',
  'lead(?:er|ership)?',
  'liderazgo',
  'lideran[cç]a',
  'bdm',
  'business development',
  'equipo',
  'ceo',
  'director general',
  'direcci[oó]n general',
  'diretor(?:a)? geral',
].join('|'));

export const DEFAULT_REGION = compileBound(
  'latin ?america|latinoam[eé]rica|latam|am[eé]rica latina|caribe|caribbean|m[eé]xico|colombia|brasil|brazil|per[uú]|chile|argentina|panam[aá]|costa rica|ecuador|uruguay|guatemala|centroam[eé]rica|americas|miami|s[aã]o paulo|bogot[aá]|lima|santiago',
);

export const DEFAULT_SECTOR = compileBound(
  'security|seguridad|segurança|surveillance|videovigilancia|videomonitoramento|access control|cctv|vms|integrator|integrador|channel|canal|distributor|distribuidor|technolog|tecnolog|network|red(?:es)?|rede(?:s)?|infrastructure|infraestructura|infraestrutura|data ?cent|airport|aeropuerto|aeroporto|port|puerto|porto|power|energ|cabling|cableado|cabeamento',
);

// Financial aggregators and headcount scrapers mention the brand constantly and
// never carry a usable fact.
export const NOISE = /revelio ?labs|marketscreener|tradingview|simply ?wall|stocktitan|zacks|barchart|investing\.com|gurufocus|benzinga|nasdaq\.com|quiverquant|insider ?monkey|motley ?fool|seeking ?alpha|stock|shares?|earnings|dividend|analyst|q[1-4] 20|\bETF\b|market ?beat|tipranks|finbold|yahoo finanz|yahoo finance|cotizaci[oó]n e historial|precio de las acciones/i;

export function compileRegion(pattern) {
  return pattern ? new RegExp(pattern, 'iu') : DEFAULT_REGION;
}

export function compileSector(pattern) {
  return pattern ? new RegExp(pattern, 'iu') : DEFAULT_SECTOR;
}

export function compileDoNotContact(names) {
  if (!names?.length) return null;
  return new RegExp(`\\b(${names.map(escapeRegExp).join('|')})\\b`, 'i');
}

export function mentions(name, text, sector = DEFAULT_SECTOR) {
  const tokens = String(name).split(/\s+/).filter(Boolean);
  const pattern = tokens.length > 1 && tokens[0].length >= 7
    ? new RegExp(`${escapeRegExp(name)}|(?<![\\p{L}\\p{N}_])${escapeRegExp(tokens[0])}(?![\\p{L}\\p{N}_])`, 'iu')
    : compileBound(escapeRegExp(name));
  if (!pattern.test(text)) return false;
  if (name.replace(/\s/g, '').length <= 6 && !sector.test(text)) return false;
  return true;
}

export function isNoise(source, title) {
  return NOISE.test(`${source || ''} ${title || ''}`);
}

export function classify(text, { region = DEFAULT_REGION } = {}) {
  let hits = TRIGGERS.filter((t) => t.re.test(text));
  if (hits.length && hits[0].key === 'appointment' && !ROLE.test(text)) {
    hits = hits.slice(1); // an award or a vendor designation, not a hire
  }
  if (!hits.length) return null;
  const top = hits[0];
  const regional = region.test(text);
  return {
    key: top.key,
    label: top.label,
    why: top.why,
    regional,
    score: top.weight + (regional ? 40 : 0) + (hits.length - 1) * 5,
    keys: hits.map((h) => h.key),
  };
}

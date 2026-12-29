// One-line outreach hooks. The tool still does not write the message: it hands
// you the dated fact in a form you can drop into the first seven words.

import { isoDate, looksPortuguese, looksSpanish } from './text.mjs';

const TEMPLATES = {
  en: {
    appointment: (d, c, title) =>
      `On ${d}, ${c} made a leadership change — "${trimTitle(title)}". Ask what the new mandate changes in the next quarter.`,
    expansion: (d, c, title) =>
      `On ${d}, ${c} expanded its footprint — "${trimTitle(title)}". Ask who owns the new region's vendor list.`,
    contract: (d, c, title) =>
      `On ${d}, ${c} picked up a contract — "${trimTitle(title)}". Ask how delivery is being staffed.`,
    channel: (d, c, title) =>
      `On ${d}, ${c} signed a channel move — "${trimTitle(title)}". Ask how the new partner will be enabled.`,
    event: (d, c, title) =>
      `${c} has "${trimTitle(title)}" on the calendar (${d}). Ask what they need in the room before that date.`,
    capital: (d, c, title) =>
      `On ${d}, ${c} announced a capital or M&A move — "${trimTitle(title)}". Use it as context, not as the first line.`,
  },
  es: {
    appointment: (d, c, title) =>
      `El ${d}, ${c} movió su equipo directivo — "${trimTitle(title)}". Pregunta qué cambia en su agenda este trimestre.`,
    expansion: (d, c, title) =>
      `El ${d}, ${c} expandió operaciones — "${trimTitle(title)}". Pregunta quién arma la lista de proveedores en esa plaza.`,
    contract: (d, c, title) =>
      `El ${d}, ${c} se adjudicó un contrato — "${trimTitle(title)}". Pregunta cómo van a ejecutar la entrega.`,
    channel: (d, c, title) =>
      `El ${d}, ${c} firmó una alianza o sumó un canal — "${trimTitle(title)}". Pregunta cómo van a habilitar a ese socio.`,
    event: (d, c, title) =>
      `${c} tiene "${trimTitle(title)}" en el calendario (${d}). Pregunta qué necesitan tener listo antes de esa fecha.`,
    capital: (d, c, title) =>
      `El ${d}, ${c} anunció capital o una compra — "${trimTitle(title)}". Úsalo como contexto, no como primera línea.`,
  },
  pt: {
    appointment: (d, c, title) =>
      `Em ${d}, ${c} mudou a liderança — "${trimTitle(title)}". Pergunte o que o novo mandato muda neste trimestre.`,
    expansion: (d, c, title) =>
      `Em ${d}, ${c} expandiu operações — "${trimTitle(title)}". Pergunte quem monta a lista de fornecedores nessa praça.`,
    contract: (d, c, title) =>
      `Em ${d}, ${c} venceu um contrato — "${trimTitle(title)}". Pergunte como a entrega vai ser executada.`,
    channel: (d, c, title) =>
      `Em ${d}, ${c} firmou uma parceria ou canal — "${trimTitle(title)}". Pergunte como o novo parceiro será habilitado.`,
    event: (d, c, title) =>
      `${c} tem "${trimTitle(title)}" no calendário (${d}). Pergunte o que precisa estar pronto antes dessa data.`,
    capital: (d, c, title) =>
      `Em ${d}, ${c} anunciou capital ou uma aquisição — "${trimTitle(title)}". Use como contexto, não como primeira linha.`,
  },
};

function trimTitle(title) {
  const t = String(title || '').replace(/\s+-\s+[^-]+$/, '').trim();
  return t.length > 110 ? `${t.slice(0, 107)}...` : t;
}

export function detectLang(text) {
  if (looksPortuguese(text)) return 'pt';
  if (looksSpanish(text)) return 'es';
  return 'en';
}

export function suggestHook(item) {
  const lang = detectLang(`${item.title || ''} ${item.summary || ''}`);
  const pack = TEMPLATES[lang] || TEMPLATES.en;
  const fn = pack[item.key] || pack.appointment;
  return fn(isoDate(item.date), item.company, item.title);
}

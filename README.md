# trigger-radar

**Find the dated fact that makes a cold message worth answering.**

Watches the companies you sell to, reads trade press in Spanish, Portuguese, and
English, and keeps only the news that carries a real opening: someone was just
appointed, a region just got a budget, a distributor was just signed, a contract
was just awarded, an event is on their calendar.

No API key. No subscription. No account. It reads Google News RSS.

```bash
node radar.mjs --days 30
```

```
trigger-radar · 6 companies · last 30 days · latam coverage

    1/6  Cisco                      4 triggers
    2/6  Axis Communications        1 trigger
  ...

5 triggers · 5 new

→ triggers.md
→ triggers.csv
→ triggers.json

Most usable (in region, contactable):
  Appointment          Cisco                    Cisco nombra a Abel Diego Rodríguez como Director General en México
    El 2026-12-17, Cisco movió su equipo directivo — "...". Pregunta qué cambia en su agenda este trimestre.
```

Each hit is written three ways:

- `triggers.md` — a briefing grouped by company, with the date, source link, and a one-line hook
- `triggers.csv` — the same rows for a spreadsheet or CRM import
- `triggers.json` — structured output for the next script in the loop

## Why triggers and not lists

A contact database tells you who exists. It does not tell you why today is
different from last Tuesday, and "why today" is the whole message.

The pattern this tool feeds looks like this, and it fits in 330 characters:

> *On [date] [company] named you president of [region], and [their event] lands
> in [city] [dates]. I'm [name], co-founder of [company]. We do [one line], not
> [the category they were about to file you under]. Open to 15 minutes?*

Five pieces:

1. **A dated fact about them, in the first seven words.** It does not claim
   research, it demonstrates it. The date is what makes it incontestable.
2. **A second fact that lives on their calendar, not yours.** A forward hook
   beats a backward one: the past flatters, the future is urgent.
3. **Identity in one line.** Name, role, company. Nothing else.
4. **A negation as the differentiator.** Killing the mental category they were
   about to file you under does more work than any adjective.
5. **One small ask.** Fifteen minutes. No proposal, no attachment, no price.

Piece one is the expensive one, and it is the one this tool produces at scale.
The briefing now includes a suggested first line so you can start from the fact
instead of from a blank page. Rewrite it in your own voice before you send it.

Things that read as filler and cost you the reply: opening with why you are
writing, an apology, company history, biographical flattery, and any sentence
about the message itself.

## Why an appointment is the best trigger there is

Someone six weeks into a regional role has a budget, a mandate to show results,
and no supplier relationships yet. Someone eighteen months in has all three
settled. The window is roughly **six to ten weeks**, and it closes quietly.

Scoring reflects that: appointments outrank expansions, expansions outrank
contracts and channel news, and anything in your declared region gets a large
bonus over the same news happening globally. The person who runs your region is
the one who can sign in your region.

## Install

Node 18 or newer. No dependencies.

```bash
git clone https://github.com/cesartorresr/trigger-radar && cd trigger-radar
```

Then copy the example config and put your own companies in it:

```bash
cp targets.example.json targets.json
```

```json
{
  "coverage": "latam",
  "region": "(?<![\\p{L}\\p{N}_])(?:latin ?america|latam|m[eé]xico|colombia|brasil|americas)(?![\\p{L}\\p{N}_])",
  "doNotContact": ["Acme Corp"],
  "companies": [
    { "name": "Example Networks", "tier": "core" },
    { "name": "Example Cabling",  "tier": "adjacent" }
  ]
}
```

| Field | What it does |
|---|---|
| `companies` | Who you watch. `tier` is a free-text label that shows up in the briefing. |
| `region` | Regex for your territory. News matching it scores far higher. Prefer Unicode lookarounds over `\b` if the pattern ends in an accented letter (`Perú`, `Panamá`). |
| `doNotContact` | Paying customers and live deals. Still reported, flagged, never treated as a cold opening. |
| `sector` | Regex of industry words. Short or ambiguous names need it or unrelated stories get in. |
| `coverage` | `compact` (Colombia + US), `latam` (default), or `full` (adds Argentina). |
| `locales` | Optional explicit Google News editions. Overrides `coverage`. |

Default LATAM coverage reads:

- Spanish: Colombia, Mexico, Chile, Peru
- Portuguese: Brazil
- English: United States
- Panama: a geo-biased query on the Colombia edition, because Google News has no Panama edition (`gl=PA` redirects to the US)

On top of the plain `"Company" when:Nd` search, each Spanish and Portuguese
edition also runs a trigger-phrase query (`nombra`, `designa`, `nuevo gerente`,
`expande operaciones`, `firma alianza`, `abre oficina`, `adjudica contrato`, and
the Portuguese equivalents). That is how a regional appointment surfaces when
the brand's product news would otherwise fill the feed.

## Usage

```bash
node radar.mjs                       # last 90 days, LATAM coverage
node radar.mjs --days 30             # weekly sweep
node radar.mjs --company "Cisco"     # one company
node radar.mjs --coverage compact    # Colombia Spanish + US English only
node radar.mjs --no-deep             # skip trigger-phrase and Panama queries
node radar.mjs --targets eu.json --out eu-brief.md
node radar.mjs --help
```

`--out brief.md` also writes `brief.csv` and `brief.json`.

Seen items are remembered in `.radar-seen.json`, so every sweep after the first
marks what is genuinely **NEW**. Delete that file to start over.

Run it weekly, not daily. Appointments are not announced hourly, and the window
is measured in weeks. A LATAM sweep waits between requests on purpose; several
sweeps back to back will get you throttled.

## The one thing this gets right

**Google News does not answer `429` when you push it. It answers `200` with an
empty feed.**

That is indistinguishable from "no news about this company" unless you check for
it, and it silently drops real findings from one sweep to the next. So an empty
feed is retried with growing backoff before it is believed, and companies that
stayed silent are counted and reported at the end rather than being quietly
written off.

If you build anything else on Google News RSS, take that part with you.

A second Google News quirk: `when:30d` is a hint, not a filter. Trigger-phrase
queries in particular still return appointments from several years ago. The
sweep drops anything whose `pubDate` falls outside `--days`.

## Precision, and how it is kept

Four filters do most of the work:

**An appointment needs a role.** "Named a Global Lighthouse by the World
Economic Forum" also says *named*. A real hire names the job somebody is
stepping into, so a match without a role word is demoted rather than reported.

**Spanish endings are matched with Unicode boundaries.** JavaScript `\b` treats
`ó` and `ú` as non-letters, so a naive `\bnombró\b` never matches "nombró" and
`\bperú\b` never matches "Perú". This tool uses `\p{L}` lookarounds instead.

**Financial aggregators are dropped.** Headcount scrapers and stock-commentary
sites mention every brand constantly and never carry a usable fact.

**Short names need industry context.** A four-letter brand matches unrelated
stories in any language. Anything six characters or shorter has to appear
alongside a sector word to count.

## What it deliberately does not do

**No contact data.** It will not find or verify an email address. Those are paid
services and there is no free equivalent worth trusting. This tool answers *why
now*, which is the part money cannot buy for you.

**No finished outreach.** It hands you the fact and a one-line hook. The message
is yours, and it should read like a person wrote it. In English the single
biggest tell of a machine is missing contractions: nobody writes "I am out of
your inbox" in a short note. Write "I'm".

**No sending.** Deliberately.

## Limits worth knowing

Coverage is whatever Google News indexes, which is good for trade press and thin
for companies that only announce on LinkedIn. Panama and Costa Rica have no
Google News edition; Panama is covered with a country query, Costa Rica is not
a dedicated edition. A full LATAM sweep of 40 companies takes longer than the
old two-locale sweep because it reads more editions and trigger queries. Use
`--coverage compact` or `--no-deep` when you want the shorter run.

## Tests

```bash
npm test
```

CI runs the same command on Node 18, 20, and 22.

## Español

**Encuentra el hecho fechado que hace que un mensaje en frío valga la pena.**

`trigger-radar` lee prensa comercial en Google News (español, portugués e
inglés) y se queda solo con nombramientos, expansiones, alianzas, contratos y
rondas. No pide API key ni crea cuenta.

```bash
cp targets.example.json targets.json
# edita las empresas que vigilas
node radar.mjs --days 30 --company "Cisco"
```

La cobertura por defecto (`latam`) consulta Colombia, México, Chile, Perú,
Brasil y Estados Unidos, más una búsqueda de Panamá sobre la edición de
Colombia. Cada resultado trae fecha, enlace y un gancho de una línea. También
exporta CSV y JSON junto al briefing en Markdown.

Un nombramiento sirve unas **seis a diez semanas**. Después de eso ya tienen
agenda y ya eligieron proveedores.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Release history lives in
[CHANGELOG.md](CHANGELOG.md).

## License

MIT. Do whatever you want with it.

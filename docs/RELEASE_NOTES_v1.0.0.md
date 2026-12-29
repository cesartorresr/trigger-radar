# trigger-radar v1.0.0

Draft release notes. Not tagged yet.

**Find the dated fact that makes a cold message worth answering.**

v1.0.0 is the first stable cut of trigger-radar: still no API key, still no
dependencies, still plain `node radar.mjs`. What changed is coverage, the
output a salesperson can actually use, and the tests that keep detection honest.

## Why this release

The first public version watched Colombia Spanish and US English, wrote a
markdown list, and stopped there. That missed a lot of the trade press that
moves deals in Mexico, Chile, Peru, Brazil, and Panama, and it left the
salesperson to turn a headline into a first line by hand.

## Highlights

- **LATAM editions.** Default sweep now reads Google News for Colombia, Mexico,
  Chile, Peru, Brazil, and the United States.
- **Panama, honestly.** Google News has no Panama edition. v1.0.0 runs a
  Panama query on the Colombia edition instead of pretending `gl=PA` works.
- **Spanish and Portuguese triggers.** Queries and classifiers now listen for
  `nombra`, `designa`, `nuevo gerente`, `expande operaciones`, `firma alianza`,
  `abre oficina`, `adjudica contrato`, and the Portuguese equivalents.
- **Outreach output.** Each company gets the dated trigger, the source link,
  and a one-line suggested hook. CSV and JSON land next to the markdown brief.
- **Tests and CI.** Parsing and detection are covered by `npm test`. GitHub
  Actions runs that suite on Node 18, 20, and 22.

## Upgrade

```bash
git pull
cp targets.example.json targets.json   # if you do not already have one
node radar.mjs --days 30
```

Existing `targets.json` files keep working. If you set `locales`, that list
still wins. If you do not, the default is now `latam` coverage. Use
`--coverage compact` for the old two-edition sweep.

`--out triggers.md` now also writes `triggers.csv` and `triggers.json`.

## Fixes worth knowing

JavaScript `\b` does not treat `ó` as a letter, so the old patterns missed
`nombró`, `designó`, `Perú`, and `Panamá`. Detection now uses Unicode
boundaries. `Hikvision se incorpora a DFactory` is no longer classified as a
hire.

## Still out of scope

No contact data, no finished emails, no sending, no paid news API.

## Thanks

Built for B2B sellers who would rather open with a dated fact than with a
template. Issues and headline misses are welcome; see CONTRIBUTING.md.

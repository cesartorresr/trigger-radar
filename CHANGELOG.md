# Changelog

All notable changes to this project are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.0.0] - 2026-12-29

First stable release. The original single-file sweep is now a small Node
program with LATAM coverage, outreach exports, tests, and CI.

### Added

- LATAM coverage by default: Spanish editions for Colombia, Mexico, Chile, and
  Peru; Portuguese for Brazil; English for the United States.
- Panama coverage through a geo query on the Colombia edition. Google News has
  no Panama edition (`gl=PA` redirects to the US).
- Trigger-phrase queries in Spanish, Portuguese, and English so appointments
  and expansions are not buried under product news.
- Portuguese and Spanish detection for `nombra`, `designa`, `nuevo gerente`,
  `expande operaciones`, `firma alianza`, `abre oficina`, `adjudica contrato`,
  `nomeia`, `abre escritório`, `firma parceria`, and related forms.
- A contract/tender trigger family.
- Per-company markdown briefing with date, source link, and a one-line hook.
- CSV and JSON export next to the markdown output.
- `--coverage`, `--no-deep`, `--delay`, and `--help`.
- Unit tests for parsing, detection, locales, hooks, and export.
- GitHub Actions CI on Node 18, 20, and 22.
- `CONTRIBUTING.md`, this changelog, and a Spanish section in the README.

### Fixed

- Spanish past tense and country names ending in accented letters (`nombró`,
  `designó`, `Perú`, `Panamá`) now match. JavaScript `\b` does not treat those
  letters as word characters.
- `se incorpora a` a campus or association is no longer treated as an
  appointment. Appointments now require `se incorpora como` or a role.
- The lookback window is enforced on `pubDate`. Google News `when:Nd` still
  returns years-old items, especially on trigger-phrase queries.
- Product or platform "expands into" headlines are no longer scored as
  regional expansions.

### Changed

- Default coverage is `latam` instead of Colombia Spanish + US English.
- The briefing is grouped by company so a salesperson can work one account at
  a time.

## [0.1.0] - 2026

Initial public tool: two-locale Google News sweep, markdown briefing, seen-item
memory, and the empty-feed retry that catches silent throttling.

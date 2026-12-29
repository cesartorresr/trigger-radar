# Contributing

Thanks for helping make trigger-radar more useful for people who write cold
messages for a living.

## Ground rules

- Keep the MIT license.
- Keep it runnable with plain `node` (18+). No API keys, no paid services, no
  secrets.
- Prefer zero dependencies. A dependency needs a reason that a few dozen lines
  of Node cannot cover.
- Do not add contact scraping, email finding, or sending. The tool answers
  *why now*.

## Setup

```bash
git clone https://github.com/cesartorresr/trigger-radar
cd trigger-radar
npm test
node radar.mjs --help
```

There is nothing to install. `npm test` uses Node's built-in test runner.

## What to work on

Useful patches usually land in one of these places:

| Area | Files |
|---|---|
| RSS parsing | `lib/parse.mjs` |
| Trigger detection, region, noise | `lib/detect.mjs`, `lib/text.mjs` |
| Locales and query patterns | `lib/locales.mjs` |
| Hooks and CSV/JSON/Markdown | `lib/hooks.mjs`, `lib/export.mjs` |
| CLI | `radar.mjs` |

If you add a trigger phrase, add a test headline that would have been missed
before. Spanish and Portuguese patterns must use the Unicode boundary helper in
`lib/text.mjs`; JavaScript `\b` does not treat `áéíóúñ` as letters.

## Pull requests

1. Open an issue first if the change is large or changes default coverage.
2. Keep the diff scoped. A new locale, a new trigger family, and a README
   rewrite are three pull requests, not one.
3. Run `npm test` and, if you touched the CLI, `node radar.mjs --help`.
4. Update `CHANGELOG.md` under Unreleased.
5. Describe the user-facing effect: which headlines now match, which export
   changed, which locale was added.

## Reporting a miss

If a real appointment or expansion did not show up, include:

- the company name as it appears in `targets.json`
- the headline and outlet
- the date
- the Google News edition you expected to see it in

That is enough to add a pattern or a query without guessing.

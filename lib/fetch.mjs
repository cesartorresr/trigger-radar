// Google News does NOT answer 429 when you push it. It answers 200 with an
// empty feed, which is indistinguishable from "no news" unless you check. An
// empty feed is retried with growing backoff before it is believed.

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function fetchFeed(url, attempts = 4) {
  for (let i = 0; i < attempts; i++) {
    try {
      const r = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: 'application/rss+xml,application/xml,text/xml,*/*' },
        redirect: 'follow',
        signal: AbortSignal.timeout(25_000),
      });
      if (r.ok) {
        const text = await r.text();
        if (/<item>/i.test(text)) return { xml: text, finalUrl: r.url };
        if (i === attempts - 1) return { xml: text, finalUrl: r.url };
        await sleep(3000 * (i + 1));
        continue;
      }
      if (r.status === 429) await sleep(5000 * (i + 1));
    } catch { /* retry */ }
    await sleep(1500);
  }
  return null;
}

export function localeRedirected(requested, finalUrl) {
  if (!finalUrl || !requested?.gl) return false;
  try {
    const got = new URL(finalUrl).searchParams.get('gl');
    return Boolean(got && got.toUpperCase() !== String(requested.gl).toUpperCase());
  } catch {
    return false;
  }
}

// Domain age lookup for the Email check tool.
//
// Receives ONE thing: a bare domain name (?d=example.com). Nothing else is accepted.
// Looks up the domain's registration date in its official registry using RDAP
// (the IANA bootstrap file says which registry serves each top-level domain).
// The registry sees Cloudflare's server, not the person using the tool.
// No logging, no storage beyond a 24 hour shared cache of the public answer.

const BOOTSTRAP = 'https://data.iana.org/rdap/dns.json';
const DOMAIN_RE = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;

function json(body, status = 200, maxAge = 0) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': maxAge ? `public, max-age=${maxAge}` : 'no-store',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer'
    }
  });
}

async function registryFor(domain) {
  const res = await fetch(BOOTSTRAP, { cf: { cacheTtl: 86400, cacheEverything: true }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('bootstrap ' + res.status);
  const boot = await res.json();
  const labels = domain.split('.');
  for (let i = 1; i < labels.length; i++) {
    const suffix = labels.slice(i).join('.');
    for (const [tlds, urls] of boot.services) {
      if (tlds.includes(suffix)) return { tld: suffix, base: urls.find(u => u.startsWith('https://')) || urls[0] };
    }
  }
  return null;
}

export async function onRequestGet({ request, waitUntil }) {
  const d = (new URL(request.url).searchParams.get('d') || '').trim().toLowerCase().replace(/\.$/, '');
  if (!DOMAIN_RE.test(d)) return json({ status: 'invalid' }, 400);

  // auDA does not publish .au creation dates, so never send .au domains to the registry.
  if (d.endsWith('.au')) return json({ status: 'not_published', domain: d, tld: 'au' }, 200, 86400);

  const cache = caches.default;
  const key = new Request('https://domain-age.cache/v1/' + d);
  const hit = await cache.match(key);
  if (hit) return hit;

  let out;
  try {
    const reg = await registryFor(d);
    if (!reg) out = { status: 'no_rdap', domain: d };
    else {
      const url = reg.base.replace(/\/?$/, '/') + 'domain/' + encodeURIComponent(d);
      const r = await fetch(url, { headers: { accept: 'application/rdap+json' }, cf: { cacheTtl: 86400 }, signal: AbortSignal.timeout(8000) });
      if (r.status === 404) out = { status: 'not_found', domain: d, tld: reg.tld };
      else if (!r.ok) out = { status: 'error', domain: d, tld: reg.tld, code: r.status };
      else {
        const j = await r.json();
        const ev = (j.events || []).find(e => e.eventAction === 'registration');
        out = ev && ev.eventDate
          ? { status: 'ok', domain: d, tld: reg.tld, registered: ev.eventDate }
          : { status: 'not_published', domain: d, tld: reg.tld };
      }
      out.registry = new URL(reg.base).hostname;
    }
  } catch (e) {
    out = { status: 'error', domain: d };
  }

  const ttl = out.status === 'ok' || out.status === 'not_published' || out.status === 'not_found' ? 86400 : 300;
  const res = json(out, 200, ttl);
  waitUntil(cache.put(key, res.clone()));
  return res;
}

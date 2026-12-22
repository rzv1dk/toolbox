// Sender domain check for the Email check tool (opt-in on the page).
//
// Receives ONE thing: a bare domain name (?d=example.com). Nothing else is accepted.
//  1. Age: asks the domain's official registry for its registration date using RDAP
//     (the IANA bootstrap file says which registry serves each top-level domain).
//     .au is never sent to the registry: auDA does not publish creation dates.
//  2. Reputation: asks Spamhaus (Domain Blocklist and Zero Reputation Domains) through
//     the Data Query Service, using Cloudflare's DNS-over-HTTPS resolver. Needs the
//     SPAMHAUS_DQS_KEY secret set on the Pages project; without it this part is skipped.
// Registries and Spamhaus see Cloudflare's server, not the person using the tool.
// No logging and no storage beyond a short shared cache of the public answers.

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

async function age(d) {
  if (d.endsWith('.au')) return { status: 'not_published', tld: 'au' };
  try {
    const reg = await registryFor(d);
    if (!reg) return { status: 'no_rdap' };
    const url = reg.base.replace(/\/?$/, '/') + 'domain/' + encodeURIComponent(d);
    const r = await fetch(url, { headers: { accept: 'application/rdap+json' }, cf: { cacheTtl: 86400 }, signal: AbortSignal.timeout(8000) });
    const registry = new URL(reg.base).hostname;
    if (r.status === 404) return { status: 'not_found', tld: reg.tld, registry };
    if (!r.ok) return { status: 'error', tld: reg.tld, registry, code: r.status };
    const j = await r.json();
    const ev = (j.events || []).find(e => e.eventAction === 'registration');
    return ev && ev.eventDate
      ? { status: 'ok', tld: reg.tld, registry, registered: ev.eventDate }
      : { status: 'not_published', tld: reg.tld, registry };
  } catch {
    return { status: 'error' };
  }
}

async function reputation(d, key) {
  if (!key || !/^[a-z0-9]{10,64}$/i.test(key)) return { status: 'not_configured' };
  const lookup = async zone => {
    const name = `${d}.${key}.${zone}.dq.spamhaus.net`;
    const r = await fetch('https://cloudflare-dns.com/dns-query?type=A&name=' + encodeURIComponent(name), {
      headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(6000)
    });
    if (!r.ok) throw new Error('doh ' + r.status);
    const j = await r.json();
    if (j.Status === 3) return [];                     // NXDOMAIN: not listed
    if (j.Status !== 0) throw new Error('dns ' + j.Status);
    return (j.Answer || []).filter(a => a.type === 1).map(a => a.data);
  };
  try {
    const [dbl, zrd] = await Promise.all([lookup('dbl'), lookup('zrd')]);
    const err = [...dbl, ...zrd].find(ip => ip.startsWith('127.255.255.'));
    if (err) return { status: 'error', code: err };
    return { status: 'ok', dbl, zrd };
  } catch {
    return { status: 'error' };
  }
}

export async function onRequestGet({ request, env, waitUntil }) {
  const d = (new URL(request.url).searchParams.get('d') || '').trim().toLowerCase().replace(/\.$/, '');
  if (!DOMAIN_RE.test(d)) return json({ status: 'invalid' }, 400);

  const cache = caches.default;
  const key = new Request('https://domain-check.cache/v1/' + d);
  const hit = await cache.match(key);
  if (hit) return hit;

  const [a, rep] = await Promise.all([age(d), reputation(d, env.SPAMHAUS_DQS_KEY)]);
  const out = { status: 'ok', domain: d, age: a, reputation: rep };

  // Reputation changes quickly: cache 1 hour when both parts answered, 5 minutes otherwise.
  const ttl = a.status !== 'error' && rep.status === 'ok' ? 3600 : 300;
  const res = json(out, 200, ttl);
  waitUntil(cache.put(key, res.clone()));
  return res;
}

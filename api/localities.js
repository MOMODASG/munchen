// Public read-only locality reference for the current site.
// The central registry is read server-side with the server key; no key is returned.
const SELECT_FIELDS = [
  'geoname_id',
  'country_code',
  'assigned_site_city',
  'country_rank',
  'city',
  'population',
  'latitude',
  'longitude',
  'distance_km',
].join(',');

function sendJson(response, status, body, cacheControl) {
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', cacheControl);
  response.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');
  return response.status(status).send(JSON.stringify(body));
}

function currentDomain(request) {
  const raw = String(request.headers.host || request.headers['x-forwarded-host'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, '')
    .replace(/^www\./, '');
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(raw)
    ? raw
    : '';
}

export default async function localities(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return sendJson(response, 405, { error: 'Method not allowed.' }, 'no-store');
  }

  const domain = currentDomain(request);
  if (!domain) return sendJson(response, 400, { error: 'Invalid site.' }, 'no-store');

  const url = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
  if (!url || !key) {
    console.error('Locality reference is not configured.');
    return sendJson(response, 503, { error: 'Local reference temporarily unavailable.' }, 'no-store');
  }

  try {
    const query = new URLSearchParams({
      assigned_domain: `eq.${domain}`,
      indexable_candidate: 'eq.true',
      select: SELECT_FIELDS,
      order: 'distance_km.asc,city.asc',
      limit: '1000',
    });
    const headers = { apikey: key, Accept: 'application/json' };
    // Legacy service-role JWT uses Bearer; new sb_secret_ keys use the apikey header only.
    if (!key.startsWith('sb_secret_')) headers.Authorization = `Bearer ${key}`;
    const upstream = await fetch(`${url}/rest/v1/locality_assignments?${query.toString()}`, {
      headers,
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok) {
      console.error(`Locality reference request failed (${upstream.status}).`);
      return sendJson(response, 503, { error: 'Local reference temporarily unavailable.' }, 'no-store');
    }
    const rows = await upstream.json();
    if (!Array.isArray(rows)) throw new Error('Unexpected locality response.');

    const localities = rows.map((row) => ({
      geoname_id: row.geoname_id,
      rank: row.country_rank,
      city: row.city,
      population: row.population,
      latitude: row.latitude,
      longitude: row.longitude,
      distance_km: row.distance_km,
    }));
    return sendJson(response, 200, {
      domain,
      country_code: rows[0]?.country_code || null,
      site_city: rows[0]?.assigned_site_city || null,
      total: localities.length,
      localities,
    }, 'public, max-age=300, stale-while-revalidate=3600');
  } catch (error) {
    console.error('Locality reference request failed.', error?.name || 'Error');
    return sendJson(response, 503, { error: 'Local reference temporarily unavailable.' }, 'no-store');
  }
}

import fs from 'node:fs/promises';
import path from 'node:path';

const escapeHtml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

// Builds one crawlable reference page per existing site from its own assigned localities.
// It intentionally does not create one thin page per locality.
export async function buildLocalDirectory(projectRoot, outputDirectory, tenant) {
  const data = JSON.parse(await fs.readFile(path.join(projectRoot, 'data', 'localities.json'), 'utf8'));
  if (data.domain !== tenant.domain) throw new Error('Locality dataset does not match this tenant domain.');
  const rows = (Array.isArray(data.localities) ? data.localities : [])
    .filter((row) => row.indexable_candidate === true)
    .sort((a, b) => a.distance_km - b.distance_km || a.city.localeCompare(b.city, 'en'));
  if (!rows.length) throw new Error('No indexable localities for ' + tenant.domain + '.');

  const origin = 'https://' + tenant.domain;
  const pageUrl = origin + '/localites/';
  const homeUrl = origin + '/' + (tenant.defaultLanguage === 'en' ? 'en' : tenant.defaultLanguage) + '/';
  const number = new Intl.NumberFormat('en-US');
  const farthest = Math.max(...rows.map((row) => row.distance_km));
  const bodyRows = rows.map((row) =>
    '<tr><th scope="row">' + escapeHtml(row.city) + '</th><td>' + number.format(row.population) +
    '</td><td>' + number.format(row.rank_in_country) + '</td><td>' + number.format(Math.round(row.distance_km)) + ' km</td></tr>'
  ).join('\n');
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: 'Locality reference from the ' + data.site_city + ' site',
    description: 'Geographic reference of ' + rows.length + ' localities assigned to the ' + data.site_city + ' site by same-country proximity.',
    url: pageUrl,
    isAccessibleForFree: true,
    spatialCoverage: { '@type': 'Place', name: data.site_city, address: { '@type': 'PostalAddress', addressCountry: data.country_code } },
    size: rows.length + ' localities',
    variableMeasured: ['Population', 'Country rank in source list', 'Approximate straight-line distance from ' + data.site_city],
  }).replaceAll('<', '\\u003c');
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#073d2b">
  <link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg">
  <title>Locality reference from ${escapeHtml(data.site_city)} | ${escapeHtml(data.site_city)} geographic guide</title>
  <meta name="description" content="Reference of ${rows.length} localities linked to the ${escapeHtml(data.site_city)} site by proximity within ${escapeHtml(data.country_code)}: population, national rank and approximate distance.">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="${pageUrl}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="Locality reference from ${escapeHtml(data.site_city)}">
  <meta property="og:description" content="${rows.length} localities in ${escapeHtml(data.country_code)}, with population and approximate distance from ${escapeHtml(data.site_city)}.">
  <meta property="og:url" content="${pageUrl}">
  <meta property="og:locale" content="en_US">
  <style>
    :root{color-scheme:dark;font-family:system-ui,-apple-system,Segoe UI,sans-serif}*{box-sizing:border-box}body{margin:0;background:#073d2b;color:#f0fdf4;line-height:1.6}header,main,footer{max-width:960px;margin:auto;padding:24px}a{color:#86efac}h1{font-size:clamp(2rem,6vw,3.5rem);line-height:1.1;margin:.4em 0}.lead{font-size:1.1rem;max-width:75ch}.facts{display:flex;flex-wrap:wrap;gap:12px;margin:24px 0}.facts span{background:#065f46;border:1px solid #34d399;border-radius:999px;padding:8px 14px}.table-wrap{overflow-x:auto;border:1px solid #27765d;border-radius:14px}table{width:100%;border-collapse:collapse;min-width:520px}th,td{padding:12px 14px;text-align:left;border-bottom:1px solid #1d5947}thead th{background:#0b4f3b;color:#bbf7d0}tbody th{font-weight:650}tbody tr:hover{background:#0c4b39}td:nth-child(2),td:nth-child(3),td:nth-child(4){font-variant-numeric:tabular-nums;white-space:nowrap}footer{font-size:.9rem;color:#bbf7d0;border-top:1px solid #27765d;margin-top:36px}@media(max-width:600px){header,main,footer{padding:18px}th,td{padding:10px 12px}}
  </style>
  <script type="application/ld+json">${jsonLd}</script>
</head>
<body>
  <header><a href="${homeUrl}">← ${escapeHtml(data.site_city)} home</a></header>
  <main>
    <h1>Locality reference from ${escapeHtml(data.site_city)}</h1>
    <p class="lead">This geographic reference lists ${rows.length} localities in ${escapeHtml(data.country_code)} assigned to the ${escapeHtml(data.site_city)} site because it is their nearest existing site in the same country. It is a reference, not a directory of establishments and not a claim of local presence or services.</p>
    <div class="facts"><span>${rows.length} localities</span><span>${escapeHtml(data.site_city)}, ${escapeHtml(data.country_code)}</span><span>Up to ${number.format(Math.round(farthest))} km away</span></div>
    <div class="table-wrap"><table>
      <caption>Localities assigned to the ${escapeHtml(data.site_city)} site, nearest first</caption>
      <thead><tr><th scope="col">Locality</th><th scope="col">Population</th><th scope="col">Rank in country</th><th scope="col">Distance from ${escapeHtml(data.site_city)}</th></tr></thead>
      <tbody>
${bodyRows}
      </tbody>
    </table></div>
  </main>
  <footer>
    <p>Sources: the 3,417-locality PDF compiled from GeoNames and the geographic assignment table of this site. Distances are approximate straight-line (Haversine) distances, not travel distances. This page contains no offer of products or services.</p>
  </footer>
</body>
</html>
`;
  const destination = path.join(outputDirectory, 'localites', 'index.html');
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.writeFile(destination, html, 'utf8');
  return rows.length;
}

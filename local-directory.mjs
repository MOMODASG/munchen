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
  const site = escapeHtml(data.site_city);
  const country = escapeHtml(data.country_code);
  const seoTitle = `Localities linked to ${data.site_city}: population and distance`;
  const seoSubtitle = `Geographic reference for ${rows.length} localities in ${data.country_code} assigned to the ${data.site_city} site by proximity within the same country.`;
  const seoHeading = `Localities linked to ${data.site_city}`;
  const seoDescription = `This geographic reference lists ${rows.length} localities in ${data.country_code} assigned to the ${data.site_city} site because it is their nearest existing site in the same country. It provides population, national rank and approximate straight-line distance. It is a reference, not a directory of establishments, and it makes no claim of local presence or services.`;
  const seoMetaDescription = `Localities linked to ${data.site_city}: ${rows.length} places in ${data.country_code}, with population, national rank and approximate distance. Geographic reference, not a business directory.`;
  const seoKeywords = `localities linked to ${data.site_city}, ${data.site_city} locality reference, ${data.country_code} localities, population, approximate distance, geographic sources`;
  const faqs = [
    ['Does this page list establishments or services?', 'No. It is a geographic reference built from locality names, population figures and distances. It lists no establishments, products or services.'],
    ['Are these travel distances or travel times?', 'Neither. Distances are approximate straight-line (great-circle, Haversine) distances from the reference point of ' + data.site_city + '. They do not account for roads, transport or travel time.'],
    ['How were localities assigned to this site?', 'Each locality was assigned to the nearest existing site in the same country using the coordinates in the source data. Only validated candidate localities are displayed in the coverage table.'],
    ['Where do the figures come from?', 'Locality names, country ranks and population figures come from the 3,417-locality PDF compiled from GeoNames. The assignment table was built in this project using same-country proximity.'],
  ];
  const bodyRows = rows.map((row) =>
    '<tr><th scope="row">' + escapeHtml(row.city) + '</th><td>' + number.format(row.population) +
    '</td><td>' + number.format(row.rank_in_country) + '</td><td>' + number.format(Math.round(row.distance_km)) + ' km</td></tr>'
  ).join('\n');
  const faqHtml = faqs.map(([question, answer]) => `<section><h3>${escapeHtml(question)}</h3><p>${escapeHtml(answer)}</p></section>`).join('\n      ');
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Dataset',
        name: seoHeading,
        description: seoDescription,
        url: pageUrl,
        isAccessibleForFree: true,
        spatialCoverage: { '@type': 'Place', name: data.site_city, address: { '@type': 'PostalAddress', addressCountry: data.country_code } },
        size: rows.length + ' localities',
        keywords: seoKeywords,
        variableMeasured: ['Population', 'Country rank in source list', 'Approximate straight-line distance from ' + data.site_city],
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map(([question, answer]) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } })),
      },
    ],
  }).replaceAll('<', '\\u003c');
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#073d2b">
  <link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg">
  <title>${escapeHtml(seoTitle)}</title>
  <meta name="description" content="${escapeHtml(seoMetaDescription)}">
  <meta name="keywords" content="${escapeHtml(seoKeywords)}">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="${pageUrl}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(seoTitle)}">
  <meta property="og:description" content="${escapeHtml(seoMetaDescription)}">
  <meta property="og:url" content="${pageUrl}">
  <meta property="og:locale" content="en_US">
  <style>
    :root{color-scheme:dark;font-family:system-ui,-apple-system,Segoe UI,sans-serif}*{box-sizing:border-box}body{margin:0;background:#073d2b;color:#f0fdf4;line-height:1.6}header,main,footer{max-width:960px;margin:auto;padding:24px}a{color:#86efac}h1{font-size:clamp(2rem,6vw,3.5rem);line-height:1.1;margin:.4em 0}h2{font-size:clamp(1.6rem,4vw,2.3rem);line-height:1.2;margin:2em 0 .5em}h3{font-size:1.1rem;margin:1.4em 0 .3em}.subtitle{font-size:1.2rem;color:#bbf7d0;max-width:76ch}.lead{font-size:1.05rem;max-width:78ch}.facts{display:flex;flex-wrap:wrap;gap:12px;margin:24px 0}.facts span{background:#065f46;border:1px solid #34d399;border-radius:999px;padding:8px 14px}.table-wrap{overflow-x:auto;border:1px solid #27765d;border-radius:14px}table{width:100%;border-collapse:collapse;min-width:520px}caption{text-align:left;padding:12px 14px;color:#bbf7d0}th,td{padding:12px 14px;text-align:left;border-bottom:1px solid #1d5947}thead th{background:#0b4f3b;color:#bbf7d0}tbody th{font-weight:650}tbody tr:hover{background:#0c4b39}td:nth-child(2),td:nth-child(3),td:nth-child(4){font-variant-numeric:tabular-nums;white-space:nowrap}footer{font-size:.9rem;color:#bbf7d0;border-top:1px solid #27765d;margin-top:36px}@media(max-width:600px){header,main,footer{padding:18px}th,td{padding:10px 12px}}
  </style>
  <script type="application/ld+json">${jsonLd}</script>
</head>
<body>
  <header><a href="${homeUrl}">← ${escapeHtml(data.site_city)} home</a></header>
  <main>
    <h1>${escapeHtml(seoHeading)}</h1>
    <p class="subtitle">${escapeHtml(seoSubtitle)}</p>
    <p class="lead">${escapeHtml(seoDescription)}</p>
    <div class="facts"><span>${rows.length} localities</span><span>${escapeHtml(data.site_city)}, ${escapeHtml(data.country_code)}</span><span>Up to ${number.format(Math.round(farthest))} km away</span></div>
    <h2>Geographic coverage</h2>
    <div class="table-wrap"><table>
      <caption>Localities assigned to the ${escapeHtml(data.site_city)} site, nearest first</caption>
      <thead><tr><th scope="col">Locality</th><th scope="col">Population</th><th scope="col">Rank in country</th><th scope="col">Distance from ${escapeHtml(data.site_city)}</th></tr></thead>
      <tbody>
${bodyRows}
      </tbody>
    </table></div>
    <h2>How distances are calculated</h2>
    <p>Each row shows an approximate straight-line distance from the reference point of ${site} to the locality's GeoNames coordinates. The calculation uses the Haversine great-circle formula. It is not a road distance, a travel time or a delivery estimate.</p>
    <h2>Sources and frequently asked questions</h2>
    <p>The figures are a geographic reference only. Candidate localities were assigned to the nearest existing site in the same country; validated duplicates and unvalidated subdivisions were not published as separate pages.</p>
      ${faqHtml}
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

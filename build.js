// Builds the static site into dist/. Run: node build.js
const fs = require('fs');
const path = require('path');

const SITE = 'https://screenrecc.com'; // change here if the domain is different
const ROOT = __dirname, SRC = path.join(ROOT, 'src'), DIST = path.join(ROOT, 'dist');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const strip = (s) => String(s).replace(/<[^>]+>/g, '');

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b); else fs.copyFileSync(a, b);
  }
}
function write(rel, data) { const f = path.join(DIST, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); }

// A small page that shares the look but has no recorder (licences, 404).
const plainPage = ({ title, description, canonical, body, noindex }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data:; font-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${canonical}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="screenrecc">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${SITE}/og.png">
<meta name="twitter:card" content="summary_large_image">`}
<meta name="theme-color" content="#0b0b0e">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/styles.css">
</head>
<body>
<header class="top"><div class="wrap top-in"><a class="brand" href="/" aria-label="screenrecc home"><span class="logo" aria-hidden="true"><i></i></span>screenrecc</a><nav><a href="/#tools">Recorders</a></nav></div></header>
<main class="wrap">
  <div class="content" style="margin-top:56px">
${body}
  </div>
</main>
<footer><div class="wrap foot-in"><span>screenrecc · free screen, camera and voice recorder that runs in your browser</span><span><a href="/licenses/">Licences</a></span></div></footer>
</body>
</html>
`;

module.exports = function build() {
  delete require.cache[require.resolve('./src/pages.js')];
  const pages = require('./src/pages.js');
  const tpl = fs.readFileSync(path.join(SRC, 'template.html'), 'utf8');
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  copyDir(path.join(ROOT, 'vendor'), path.join(DIST, 'vendor'));
  for (const f of ['app.js', 'styles.css', '_headers', 'favicon.svg', 'og.png']) {
    if (fs.existsSync(path.join(SRC, f))) fs.copyFileSync(path.join(SRC, f), path.join(DIST, f));
  }

  const url = (p) => SITE + '/' + (p.slug ? p.slug + '/' : '');
  for (const p of pages) {
    const tools = '<h2 id="tools">All recorders</h2>\n<ul class="tools">\n' + pages.map((q) =>
      `  <li><a href="/${q.slug ? q.slug + '/' : ''}"${q === p ? ' aria-current="page"' : ''}><b>${esc(q.short)}</b><span>${esc(q.blurb)}</span></a></li>`).join('\n') + '\n</ul>';
    const faqHtml = p.faq && p.faq.length ? '\n<h2 id="faq">Questions</h2>\n' + p.faq.map(([q, a]) => `<details class="faq"><summary>${q}</summary><p>${a}</p></details>`).join('\n') : '';
    const jsonld = [
      { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'screenrecc', url: url(p), applicationCategory: 'MultimediaApplication', operatingSystem: 'Any (web browser)', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, description: p.description },
      ...(p.faq && p.faq.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: strip(q), acceptedAnswer: { '@type': 'Answer', text: strip(a) } })) }] : []),
    ];
    const vars = {
      title: esc(p.title), description: esc(p.description), canonical: url(p), ogTitle: esc(p.ogTitle || p.title), site: SITE,
      jsonld: JSON.stringify(jsonld).replace(/</g, '\\u003c'), mode: p.mode, preset: esc(JSON.stringify(p.preset || {})),
      h1: esc(p.h1), lede: esc(p.lede), content: p.content + faqHtml + '\n' + tools,
    };
    const html = tpl.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));
    write((p.slug ? p.slug + '/' : '') + 'index.html', html);
  }

  // licences
  const lic = (f) => esc(fs.readFileSync(path.join(ROOT, 'licenses', f), 'utf8'));
  write('licenses/index.html', plainPage({
    title: 'Licences · screenrecc', description: 'Open-source software used by screenrecc, the free in-browser screen recorder, and the licences it is used under.',
    canonical: SITE + '/licenses/',
    body: `<h1>Licences</h1>
<p>screenrecc's own code is under the MIT licence. It is built on these open-source projects, used unmodified:</p>
<h2>Mediabunny</h2><p>Encodes and writes the MP4, WebM and M4A files. © Vanilagy, Mozilla Public License 2.0. Source: github.com/Vanilagy/mediabunny</p>
<pre style="white-space:pre-wrap;font-size:13px;color:var(--dim)">${lic('MPL-2.0-mediabunny.txt')}</pre>
<h2>Space Grotesk</h2><p>The typeface. © The Space Grotesk Project Authors, SIL Open Font License 1.1.</p>
<pre style="white-space:pre-wrap;font-size:13px;color:var(--dim)">${lic('OFL-1.1-space-grotesk.txt')}</pre>`,
  }));
  write('404.html', plainPage({
    title: 'Page not found · screenrecc', description: 'This page does not exist.', noindex: true,
    body: '<h1>Page not found</h1><p>That page doesn\'t exist. <a href="/">Go to the screen recorder</a>.</p>',
  }));

  const today = new Date().toISOString().slice(0, 10);
  write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    [...pages.map(url), SITE + '/licenses/'].map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join('\n') + '\n</urlset>\n');
  write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  console.log('Built ' + pages.length + ' pages into dist/');
};

if (require.main === module) module.exports();

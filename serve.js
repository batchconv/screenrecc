// Local dev server: builds the site, then serves dist/ at http://localhost:5174
// Binds to 127.0.0.1 only, so other devices on your network cannot reach it.
// Screen and camera capture need a secure context; browsers treat localhost as one.
const http = require('http');
const fs = require('fs');
const path = require('path');
require('./build.js')();

const root = path.resolve(__dirname, 'dist');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
};
// Same headers as src/_headers, so local testing matches production.
const headerLines = fs.readFileSync(path.join(__dirname, 'src', '_headers'), 'utf8').split('\n');
const siteHeaders = {};
for (const l of headerLines.slice(headerLines.indexOf('/*') + 1)) {
  if (!l.startsWith('  ')) break;
  const i = l.indexOf(':'); siteHeaders[l.slice(0, i).trim()] = l.slice(i + 1).trim();
}
const headers = (type) => ({ 'Content-Type': type, ...siteHeaders });

http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  let file = path.resolve(root, '.' + path.posix.normalize(p));
  if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
  try {
    if (fs.statSync(file).isDirectory()) {
      if (!p.endsWith('/')) { res.writeHead(301, { Location: p + '/' }); return res.end(); }
      file = path.join(file, 'index.html');
    }
  } catch { /* falls through to 404 below */ }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, headers(types['.html']));
      return res.end(fs.existsSync(path.join(root, '404.html')) ? fs.readFileSync(path.join(root, '404.html')) : 'Not found');
    }
    res.writeHead(200, headers(types[path.extname(file)] || 'application/octet-stream'));
    res.end(data);
  });
}).listen(5174, '127.0.0.1', () => console.log('Serving dist/ on http://localhost:5174'));

'use strict';
// Lightweight static preview server for local development.
// Reuses the site's real routing table (site-routing.js) so clean URLs
// like /contact, /cybersecurity-literacy-use-case, /blog/<slug> all resolve the
// same way they do in production, instead of guessing at path mappings.
const http = require('http');
const fs = require('fs');
const path = require('path');
const siteRouting = require('../site-routing');
const posts = require('../posts');
const contact = require('../contact');

const PORT = process.env.PORT || 7711;

const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(req.url.split('?')[0]);

  if (pathname === '/api/contact' && req.method === 'POST') return contact.handleContact(req, res);

  // Mirrors server.js's /api/posts handler via the shared ../posts module,
  // so the home page carousel can be previewed without the full app server.
  if (pathname === '/api/posts' && req.method === 'GET') {
    const blogDir = path.join(__dirname, '..', 'blog');
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify(posts.getBlogPosts(blogDir)));
    return;
  }

  const resolved = siteRouting.resolvePathname(pathname);

  if (siteRouting.isQuantumResource(pathname, resolved)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end('Quantum content requires admin login. Use npm start instead of the preview server.');
    return;
  }

  if (siteRouting.isBlogIndex(resolved)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end('The blog index requires admin login. Use npm start instead of the preview server.');
    return;
  }

  if (resolved.redirect) {
    res.writeHead(302, { Location: resolved.redirect });
    res.end();
    return;
  }

  if (resolved.renderHub) {
    const hubRenderer = require('../games/marketing-hub-renderer');
    const html = hubRenderer.renderHub(resolved.renderHub);
    res.writeHead(200, { 'Content-Type': resolved.contentType });
    res.end(html);
    return;
  }

  siteRouting.serveFile(resolved.filePath, resolved.contentType, res);
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log('Preview server (real site routing) listening on port ' + PORT);
  });
}

module.exports = server;

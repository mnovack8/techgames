'use strict';
const path = require('path');
const fs   = require('fs');
const hubRenderer = require('./games/marketing-hub-renderer');
const sharedHeader = require('./shared-header');
const sharedFooter = require('./shared-footer');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.svg':  'image/svg+xml',
  '.pdf':  'application/pdf',
  '.xml':  'application/xml; charset=utf-8',
  '.txt':  'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.jpeg': 'image/jpeg',
  '.ico':  'image/x-icon',
};

// ── URL aliases → canonical file path ────────────────────────────────────────
const PATH_ALIASES = {
  '/ai':      '/games/ai/index.html',
  '/ai.html': '/games/ai/index.html',

  '/ai/neural-network/fuzznet':            '/games/ai-neural-network/fuzznet.html',
  '/ai/neural-network/fuzznet.html':       '/games/ai-neural-network/fuzznet.html',
  '/ai/neural-network/fuzznet/lobby':      '/games/ai-neural-network/fuzznet.html',
  '/ai/neural-network/fuzznet/activegame': '/games/ai-neural-network/fuzznet.html',
  '/ai/neural-network/fuzznet/tutorial':   '/games/ai-neural-network/fuzznet.html',

  '/cybersecurity/byteclub':            '/games/cybersecurity/byteclub.html',
  '/cybersecurity/byteclub.html':       '/games/cybersecurity/byteclub.html',
  '/cybersecurity/byteclub/lobby':      '/games/cybersecurity/byteclub.html',
  '/cybersecurity/byteclub/activegame': '/games/cybersecurity/byteclub.html',
  '/cybersecurity/byteclub/tutorial':   '/games/cybersecurity/byteclub.html',

  '/quantumcomputing':      '/games/quantumcomputing.html',
  '/quantumcomputing.html': '/games/quantumcomputing.html',
  '/quantumcomputing/grovers':            '/games/grovers-quantum-search/grovers.html',
  '/quantumcomputing/grovers.html':       '/games/grovers-quantum-search/grovers.html',
  '/quantumcomputing/grovers/lobby':      '/games/grovers-quantum-search/grovers.html',
  '/quantumcomputing/grovers/activegame': '/games/grovers-quantum-search/grovers.html',
  '/quantumcomputing/grovers/tutorial':   '/games/grovers-quantum-search/grovers.html',

  '/grovers-quantum-search':            '/games/grovers-quantum-search/grovers.html',
  '/grovers-quantum-search.html':       '/games/grovers-quantum-search/grovers.html',
  '/grovers-quantum-search/lobby':      '/games/grovers-quantum-search/grovers.html',
  '/grovers-quantum-search/activegame': '/games/grovers-quantum-search/grovers.html',
  '/grovers-quantum-search/tutorial':   '/games/grovers-quantum-search/grovers.html',

  '/services':      '/singlepage/services.html',
  '/services.html': '/singlepage/services.html',
  '/services/build-security-events': '/services/security-culture-events.html',
  '/services/organization-threat-modeling': '/services/organization-threat-modeling.html',
  '/services/adopt-security-capability': '/services/adopt-security-capability.html',
  '/contact':        '/singlepage/contact.html',
  '/contact.html':   '/singlepage/contact.html',
  '/about':          '/singlepage/about.html',
  '/about.html':     '/singlepage/about.html',
  '/buy-now':        '/singlepage/buy-now.html',
  '/buy-now.html':   '/singlepage/buy-now.html',
  '/admin':          '/singlepage/admin.html',
  '/admin.html':     '/singlepage/admin.html',
  '/blog':           '/blog/index.html',
  '/blog/':          '/blog/index.html',
  '/blog.html':      '/blog/index.html',
  '/blog/be-the-bridge': '/blog/be-the-bridge-stem-thinker.html',

};

// ── Legacy-URL redirects (301) ───────────────────────────────────────────────
const REDIRECTS = {
  '/guides/security-culture-workshops.pdf': '/guides/ai-security-workshop.pdf',
  '/cybersecurity-literacy-use-case': '/services/build-security-events',
  '/cybersecurity-literacy-use-case.html': '/services/build-security-events',
  '/corporate-training': '/services/build-security-events',
  '/corporate-training.html': '/services/build-security-events',
  '/security-culture-events': '/services/build-security-events',
  '/security-culture-events.html': '/services/build-security-events',
  '/offerings/security-culture-events': '/services/build-security-events',
  '/offerings/security-culture-events.html': '/services/build-security-events',
  '/services/security-culture-events': '/services/build-security-events',
  '/services/security-culture-events.html': '/services/build-security-events',
  '/build-security-events': '/services/build-security-events',
  '/build-security-events.html': '/services/build-security-events',
  '/offerings/build-security-events': '/services/build-security-events',
  '/offerings/build-security-events.html': '/services/build-security-events',
  '/services/build-security-events.html': '/services/build-security-events',
  '/organization-threat-modeling': '/services/organization-threat-modeling',
  '/organization-threat-modeling.html': '/services/organization-threat-modeling',
  '/offerings/organization-threat-modeling': '/services/organization-threat-modeling',
  '/offerings/organization-threat-modeling.html': '/services/organization-threat-modeling',
  '/services/organization-threat-modeling.html': '/services/organization-threat-modeling',
  '/adopt-security-capability': '/services/adopt-security-capability',
  '/adopt-security-capability.html': '/services/adopt-security-capability',
  '/offerings/adopt-security-capability': '/services/adopt-security-capability',
  '/offerings/adopt-security-capability.html': '/services/adopt-security-capability',
  '/services/adopt-security-capability.html': '/services/adopt-security-capability',
  '/ai-literacy-use-case': '/blog/how-to-facilitate-an-ai-literacy-workshop.html',
  '/ai-literacy-use-case.html': '/blog/how-to-facilitate-an-ai-literacy-workshop.html',
  '/specialized-training': '/blog/how-to-facilitate-an-ai-literacy-workshop.html',
  '/specialized-training.html': '/blog/how-to-facilitate-an-ai-literacy-workshop.html',
  '/blog/be-the-bridge-stem-thinker': '/blog/be-the-bridge',
  '/blog/be-the-bridge-stem-thinker.html': '/blog/be-the-bridge',
  '/blog/stem-humanities-bridge': '/blog/people-process-tools-board-game-example',
  '/blog/stem-humanities-bridge.html': '/blog/people-process-tools-board-game-example',

  // Legacy AI paths → new nested structure under /ai
  '/ai/neural-network':           '/ai/neural-network/fuzznet',
  '/ai/neural-network.html':      '/ai/neural-network/fuzznet',
  '/ai-neural-network':           '/ai/neural-network/fuzznet',
  '/ai-neural-network.html':      '/ai/neural-network/fuzznet',
  '/ai-neural-network/fuzznet':   '/ai/neural-network/fuzznet',
  '/ai-neural-network/fuzznet.html': '/ai/neural-network/fuzznet',
  // Retired ClusterFlick URLs → AI overview
  '/ai/knn': '/ai',
  '/ai/knn.html': '/ai',
  '/ai/knn/clusterflick': '/ai',
  '/ai/knn/clusterflick.html': '/ai',
  '/ai/knn/clusterflick/lobby': '/ai',
  '/ai/knn/clusterflick/activegame': '/ai',
  '/ai/knn/clusterflick/tutorial': '/ai',
  '/ai-knn': '/ai',
  '/ai-knn.html': '/ai',
  '/ai-knn/clusterflick': '/ai',
  '/ai-knn/clusterflick.html': '/ai',
  '/knn': '/ai',
  '/knn.html': '/ai',
  // Legacy Qubit paths → Grover's Quantum Search (Qubit game retired)
  '/qubit-waitlist': '/quantumcomputing', '/qubit-waitlist.html': '/quantumcomputing',
  '/quantumcomputing/qubit': '/quantumcomputing/grovers', '/quantumcomputing/qubit.html': '/quantumcomputing/grovers',
  '/quantumcomputing/qubit/lobby': '/quantumcomputing/grovers/lobby',
  '/quantumcomputing/qubit/activegame': '/quantumcomputing/grovers/activegame',
  '/quantumcomputing/qubit/tutorial': '/quantumcomputing/grovers',
  '/cybersecurity': '/cybersecurity/byteclub', '/cybersecurity.html': '/cybersecurity/byteclub',
};

/**
 * Resolve a URL pathname to a file path.
 * Returns { filePath, contentType } or null if the caller should handle it as an API route.
 */
function resolvePathname(pathname) {
  if (REDIRECTS[pathname]) {
    return { redirect: REDIRECTS[pathname] };
  }

  // ── Marketing hub pages: auto-discovered from games/<key>/marketing.json files.
  //    Each JSON's "routes" array registers the URL(s) it serves.
  const hubRoutes = hubRenderer.getHubRoutes();
  if (hubRoutes.has(pathname)) {
    return { renderHub: hubRoutes.get(pathname), contentType: 'text/html; charset=utf-8' };
  }

  // ── URL → file path ───────────────────────────────────────────────────────

  if (PATH_ALIASES[pathname]) pathname = PATH_ALIASES[pathname];
  else if (pathname.startsWith('/blog/') && !path.extname(pathname)) pathname = pathname + '.html';
  else if (pathname === '/') pathname = '/index.html';

  const filePath = path.join(__dirname, pathname);
  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  return { filePath, contentType };
}

function isQuantumResource(pathname, resolved) {
  const isQuantumPath = value => /^\/(?:quantumcomputing(?:\/|\.html$|$)|grovers-quantum-search(?:\/|\.html$|$)|qubit-waitlist(?:\.html)?$|games\/quantumcomputing\.(?:html|css)$|games\/grovers-quantum-search(?:\/|$)|images\/grovers(?:\/|$))/.test(value);
  const file = resolved.filePath
    ? '/' + path.relative(__dirname, resolved.filePath).split(path.sep).join('/')
    : '';
  return isQuantumPath(pathname) || isQuantumPath(file);
}

function isBlogIndex(resolved) {
  return resolved.filePath === path.join(__dirname, 'blog', 'index.html');
}

/**
 * Serve a resolved file path, writing to res.
 *
 * @param {string} filePath     Absolute path to read.
 * @param {string} contentType  MIME type for the Content-Type header.
 * @param {*} res               Response object.
 * @param {object} [opts]
 * @param {(buf: Buffer) => (Buffer|string)} [opts.transform]
 *        Optional transform applied to the file contents before write
 *        (used to inject the create-game fragment into game HTML pages).
 *
 * Handles 404 with /404.html fallback and 500 on other errors.
 */
function serveFile(filePath, contentType, res, opts) {
  // Only serve files under __dirname (prevent path traversal)
  if (!filePath.startsWith(__dirname)) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') {
        fs.readFile(path.join(__dirname, '/singlepage/404.html'), (e2, d2) => {
          res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(e2 ? 'Not Found' : d2);
        });
      } else {
        res.writeHead(500); res.end('Server Error');
      }
      return;
    }
    let payload;
    try {
      payload = sharedHeader.inject(filePath, data);
      payload = sharedFooter.inject(filePath, payload);
      if (opts && typeof opts.transform === 'function') payload = opts.transform(payload);
    } catch (e) {
      console.error('[serveFile] transform error:', e);
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Server Error');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(payload);
  });
}

module.exports = {
  resolvePathname,
  isQuantumResource,
  isBlogIndex,
  serveFile,
  REDIRECTS,
  MIME_TYPES,
};

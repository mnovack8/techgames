'use strict';
/**
 * tests/routes.test.js
 * Validates that every public URL on the site returns the correct HTTP status,
 * no link leads to a 404, and redirects resolve to the right destination.
 */

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, stopServer, httpRequest } = require('./helpers');
const hubRenderer = require('../games/marketing-hub-renderer');

// ─────────────────────────────────────────────────────────────────────────────
// Shared server instance for this file
// ─────────────────────────────────────────────────────────────────────────────
let _server;

describe('Route Coverage', () => {
  before(async () => { _server = await startServer(); });
  after(async ()  => { await stopServer(_server); });

  const { port } = (() => {
    // port isn't available until before() runs, so we use a getter
    const ref = {};
    before(async () => { ref.port = _server.port; });
    return ref;
  })();

  // ── Helper ─────────────────────────────────────────────────────────────────
  async function get(path) {
    return httpRequest(_server.port, path);
  }

  // ── Core pages ─────────────────────────────────────────────────────────────
  describe('Core pages', () => {
    it('homepage navigation has one Contact Us link and no services link', async () => {
      const home = await get('/');
      const nav = home.body.match(/<nav>([\s\S]*?)<\/nav>/)[1];
      assert.equal((nav.match(/href="\/contact"/g) || []).length, 1);
      assert.match(nav, /<a href="\/contact" class="nav-cta-buy">Contact Us<\/a>/);
      assert.doesNotMatch(nav, /href="\/services"|Work With Us/);
      const contact = await get('/contact');
      assert.equal(contact.status, 200);
    });

    const pages = [
      ['/', 'Landing page'],
      ['/about', 'About'],
      ['/contact', 'Contact'],
      ['/buy-now', 'Buy Now'],
      ['/admin', 'Admin'],
      ['/blog', 'Blog index'],
    ];

    for (const [path, label] of pages) {
      it(`${label} (${path}) → 200`, async () => {
        const res = await get(path);
        assert.equal(res.status, 200, `Expected 200 for ${path}, got ${res.status}`);
        assert.ok(
          res.headers['content-type']?.startsWith('text/html'),
          `Expected text/html for ${path}, got ${res.headers['content-type']}`
        );
      });
    }
  });

  // ── Game hubs ─────────────────────────────────────────────────────────────
  describe('Game hub pages', () => {
    it('does not advertise the retired ClusterFlick game', async () => {
      for (const path of ['/ai', '/offerings/security-culture-events.html']) {
        const res = await get(path);
        assert.equal(res.status, 200);
        assert.doesNotMatch(res.body, /clusterflick|\/ai\/knn/i);
        assert.match(res.body, /FuzzNet Labs/);
      }
      for (const path of ['/games/ai-knn/clusterflick.html', '/games/ai-knn/clusterflick.css', '/images/clusterflick/clusterflick-cover.png']) {
        assert.equal((await get(path)).status, 404, `Expected retired asset ${path} to be unavailable`);
      }
    });
    // Static hubs (not template-driven)
    const staticHubs = [
      ['/ai',                       'AI hub'],
      ['/quantumcomputing',         'Quantum Computing'],
    ];

    // Template-driven hubs auto-discovered from games/<key>/marketing.json
    const templateRoutes = [...hubRenderer.getHubRoutes().keys()]
      .filter(p => !p.endsWith('.html'))                       // skip .html aliases
      .map(p => [p, `Marketing hub: ${hubRenderer.getHubRoutes().get(p)}`]);

    const hubs = [...staticHubs, ...templateRoutes];

    for (const [path, label] of hubs) {
      it(`${label} (${path}) → 200`, async () => {
        const res = await get(path);
        assert.equal(res.status, 200, `Expected 200 for ${path}`);
      });
    }
  });

  // ── Game play pages ────────────────────────────────────────────────────────
  describe('Game play pages', () => {
    const games = [
      ['/cybersecurity/byteclub',                   'ByteClub game'],
      ['/cybersecurity/byteclub/lobby',             'ByteClub lobby (state)'],
      ['/cybersecurity/byteclub/activegame',        'ByteClub active game (state)'],
      ['/cybersecurity/byteclub/tutorial',          'ByteClub tutorial (state)'],
      ['/ai/neural-network/fuzznet',                'FuzzNet game'],
      ['/ai/neural-network/fuzznet/lobby',          'FuzzNet lobby (state)'],
      ['/ai/neural-network/fuzznet/activegame',     'FuzzNet active game (state)'],
      ['/ai/neural-network/fuzznet/tutorial',       'FuzzNet tutorial (state)'],
      ['/quantumcomputing/grovers',                 "Grover's game"],
      ['/quantumcomputing/grovers/lobby',           "Grover's lobby (state)"],
      ['/quantumcomputing/grovers/activegame',      "Grover's active game (state)"],
      ['/grovers-quantum-search',                   "Grover's game (legacy alias)"],
    ];

    for (const [path, label] of games) {
      it(`${label} (${path}) → 200`, async () => {
        const res = await get(path);
        assert.equal(res.status, 200, `Expected 200 for ${path}`);
        assert.ok(
          res.headers['content-type']?.startsWith('text/html'),
          `Expected text/html for ${path}`
        );
      });
    }
  });

  describe('Retired use cases', () => {
    it('redirects old use-case URLs to relevant content', async () => {
      for (const [paths, destination] of [
        [['/cybersecurity-literacy-use-case', '/cybersecurity-literacy-use-case.html', '/corporate-training', '/corporate-training.html'], '/security-culture-events'],
        [['/ai-literacy-use-case', '/ai-literacy-use-case.html', '/specialized-training', '/specialized-training.html'], '/blog/how-to-facilitate-an-ai-literacy-workshop.html'],
      ]) {
        for (const path of paths) {
          const res = await get(path);
          assert.equal(res.status, 301, `Expected redirect for ${path}`);
          assert.equal(res.headers.location, destination);
        }
        assert.equal((await get(destination)).status, 200);
      }
    });

    it('does not show the use-case menu on site pages', async () => {
      for (const path of ['/', '/contact', '/blog', '/blog/cybersecurity-awareness-workshop.html', '/ai', '/cybersecurity/byteclub', '/quantumcomputing']) {
        const res = await get(path);
        assert.equal(res.status, 200);
        assert.doesNotMatch(res.body.match(/<nav>[\s\S]*?<\/nav>/)[0], /Use Cases|ai-literacy-use-case|cybersecurity-literacy-use-case/);
      }
    });
  });

  // ── Security partnership offerings ────────────────────────────────────────
  describe('Security partnership offerings', () => {
    const offerings = [
      ['/security-culture-events', 'Security Culture Events'],
      ['/organization-threat-modeling', 'Organization Threat Modeling'],
      ['/adopt-security-capability', 'Adopt Security Capability'],
    ];

    for (const [path, title] of offerings) {
      it(`${title} (${path}) → 200`, async () => {
        const res = await get(path);
        assert.equal(res.status, 200, `Expected 200 for ${path}, got ${res.status}`);
        assert.ok(res.headers['content-type']?.startsWith('text/html'));
        assert.ok(res.body.includes(title), `Expected ${title} content at ${path}`);
      });
    }

    it('homepage offering cards link to their landing pages', async () => {
      const res = await get('/');
      assert.equal(res.status, 200);
      const pagePaths = [
        '/offerings/security-culture-events.html',
        '/offerings/organization-threat-modeling.html',
        '/offerings/adopt-security-capability.html',
      ];
      for (const [index, [path, title]] of offerings.entries()) {
        assert.match(res.body, new RegExp(`<a class="solution-offering" href="${pagePaths[index]}">[\\s\\S]*?<h3>${title}</h3>`));
        const page = await get(pagePaths[index]);
        assert.equal(page.status, 200, `Expected card destination ${pagePaths[index]} to load`);
      }
    });

    it('preserves literacy content and links to the workshop guides', async () => {
      const culture = await get('/offerings/security-culture-events.html');
      assert.match(culture.body, /Make security a shared experience/);
      assert.match(culture.body, /Train facilitators within your organization/);
      assert.match(culture.body, /Playing attacker and defender/);
      assert.match(culture.body, /Security Champions Community Lead/);
      const resources = [
        ['/blog/cybersecurity-awareness-workshop.html', 'Cybersecurity Awareness Workshop'],
        ['/blog/ai-security-workshop.html', 'AI Security Workshop'],
        ['/blog/how-to-facilitate-an-ai-literacy-workshop.html', 'AI Literacy Workshop']
      ];
      for (const [path, title] of resources) {
        assert.ok(culture.body.includes(`href="${path}"`), `Missing resource link ${path}`);
        const page = await get(path);
        assert.equal(page.status, 200, `Expected ${path} to load`);
        assert.ok(page.body.includes(title), `Expected ${title} at ${path}`);
      }
      assert.match(culture.body, /href="\/contact">Plan a Team Experience/);
      assert.match(culture.body, /community-showcase/);
    });

    it('links to both games and purchasing options', async () => {
      const culture = await get('/offerings/security-culture-events.html');
      for (const [path, label] of [
        ['/cybersecurity/byteclub', 'Explore Byte Club'],
        ['/ai/neural-network/fuzznet', 'Explore FuzzNet Labs'],
        ['/buy-now', 'See purchasing options'],
      ]) {
        assert.ok(culture.body.includes(`href="${path}">${label}`), `Missing ${label} link`);
        assert.equal((await get(path)).status, 200, `Expected ${path} to load`);
      }
    });

    it('offers an assessment and keeps the culture-event experience on its own page', async () => {
      const home = await get('/');
      const culture = await get('/offerings/security-culture-events.html');
      const contact = await get('/contact');
      const script = await get('/getting-started.js');
      assert.match(home.body, /id="getting-started-form"/);
      for (const question of ['challenge', 'help', 'priority']) {
        assert.match(home.body, new RegExp(`name="${question}"`));
      }
      assert.match(home.body, /id="assessment-offering-link" hidden/);
      assert.match(home.body, /id="assessment-mixed-links" hidden/);
      const mixedLinks = home.body.match(/<div id="assessment-mixed-links" hidden>([\s\S]*?)<\/div>/)[1];
      assert.equal((mixedLinks.match(/<a /g) || []).length, 3);
      assert.doesNotMatch(mixedLinks, /href="\/contact"/);
      assert.match(home.body, /href="\/contact">Continue to Consultation/);
      assert.doesNotMatch(home.body, /Byte Club Demo/);
      assert.match(culture.body, /Byte Club Demo/);
      assert.match(culture.body, /community-showcase/);
      assert.match(contact.body, /techcolab-consultation/);
      assert.equal(script.status, 200);
      assert.ok(script.headers['content-type']?.includes('javascript'));
    });
  });

  // ── Blog articles ──────────────────────────────────────────────────────────
  describe('Blog articles', () => {
    const articles = [
      '/blog/ai-security-workshop',
      '/blog/culture-is-already-showing',
      '/blog/cybersecurity-awareness-workshop',
      '/blog/cybersecurity-mindset-critical-thinking',
      '/blog/how-to-facilitate-an-ai-literacy-workshop',
      '/blog/how-to-run-an-ai-literacy-workshop-online',
      '/blog/people-process-tools-board-game-example',
      '/blog/principles-of-ai-data-science',
      '/blog/quantum-computing-basics',
      '/blog/why-we-learn-better-through-play',
    ];

    for (const path of articles) {
      it(`${path} → 200`, async () => {
        const res = await get(path);
        assert.equal(res.status, 200, `Expected 200 for ${path}`);
        assert.ok(
          res.headers['content-type']?.startsWith('text/html'),
          `Expected text/html content-type`
        );
      });
    }
  });

  // ── 301 Redirects ──────────────────────────────────────────────────────────
  describe('Legacy URL redirects (301)', () => {
    const redirects = [
      // AI nested-path migration
      ['/ai/neural-network',              '/ai/neural-network/fuzznet'],
      ['/ai/neural-network.html',         '/ai/neural-network/fuzznet'],
      ['/ai-neural-network',              '/ai/neural-network/fuzznet'],
      ['/ai-neural-network.html',         '/ai/neural-network/fuzznet'],
      ['/ai-neural-network/fuzznet',      '/ai/neural-network/fuzznet'],
      ['/ai-neural-network/fuzznet.html', '/ai/neural-network/fuzznet'],
      ['/ai/knn',                         '/ai'],
      ['/ai/knn.html',                    '/ai'],
      ['/ai/knn/clusterflick',            '/ai'],
      ['/ai/knn/clusterflick.html',       '/ai'],
      ['/ai/knn/clusterflick/lobby',      '/ai'],
      ['/ai/knn/clusterflick/activegame', '/ai'],
      ['/ai/knn/clusterflick/tutorial',   '/ai'],
      ['/ai-knn',                         '/ai'],
      ['/ai-knn.html',                    '/ai'],
      ['/ai-knn/clusterflick',            '/ai'],
      ['/ai-knn/clusterflick.html',       '/ai'],
      // Short aliases
      ['/knn',                            '/ai'],
      ['/knn.html',                       '/ai'],
      ['/qubit-waitlist',                 '/quantumcomputing'],
      ['/qubit-waitlist.html',            '/quantumcomputing'],
      // Retired Qubit game → Grover's Quantum Search
      ['/quantumcomputing/qubit',            '/quantumcomputing/grovers'],
      ['/quantumcomputing/qubit.html',       '/quantumcomputing/grovers'],
      ['/quantumcomputing/qubit/lobby',      '/quantumcomputing/grovers/lobby'],
      ['/quantumcomputing/qubit/activegame', '/quantumcomputing/grovers/activegame'],
      ['/quantumcomputing/qubit/tutorial',   '/quantumcomputing/grovers'],
    ];

    for (const [from, to] of redirects) {
      it(`${from} → 301 → ${to}`, async () => {
        const res = await get(from);
        assert.equal(res.status, 301, `Expected 301 for ${from}`);
        assert.equal(
          res.headers.location, to,
          `Expected Location: ${to}, got ${res.headers.location}`
        );
      });
    }

    it('Redirect preserves query string (?room=ABCD)', async () => {
      const res = await get('/knn?room=ABCD');
      assert.equal(res.status, 301);
      assert.equal(res.headers.location, '/ai?room=ABCD');
    });
  });

  // ── 404 handling ───────────────────────────────────────────────────────────
  describe('404 handling', () => {
    it('Unknown path → 404 with HTML body', async () => {
      const res = await get('/this-page-does-not-exist-xyz');
      assert.equal(res.status, 404, `Expected 404 for unknown path`);
      assert.ok(
        res.headers['content-type']?.startsWith('text/html'),
        'Expected 404 response to be HTML'
      );
    });

    it('Unknown blog path → 404', async () => {
      const res = await get('/blog/not-a-real-article');
      assert.equal(res.status, 404);
    });

    it('Path traversal attempt → 403', async () => {
      const res = await get('/../../../etc/passwd');
      assert.ok([403, 404].includes(res.status), `Expected 403 or 404 for path traversal`);
    });
  });

  // ── MIME types ─────────────────────────────────────────────────────────────
  describe('Static asset MIME types', () => {
    it('lobby.js → application/javascript', async () => {
      const res = await get('/games/lobby.js');
      assert.equal(res.status, 200);
      assert.ok(
        res.headers['content-type']?.includes('javascript'),
        `Expected javascript, got ${res.headers['content-type']}`
      );
    });

    it('socket.js → application/javascript', async () => {
      const res = await get('/games/socket.js');
      assert.equal(res.status, 200);
      assert.ok(res.headers['content-type']?.includes('javascript'));
    });

    it('game-nav.css → text/css', async () => {
      const res = await get('/games/game-nav.css');
      assert.equal(res.status, 200);
      assert.ok(
        res.headers['content-type']?.includes('css'),
        `Expected css, got ${res.headers['content-type']}`
      );
    });

    it('security-culture-showcase.js → application/javascript', async () => {
      const res = await get('/security-culture-showcase.js');
      assert.equal(res.status, 200);
      assert.ok(res.headers['content-type']?.includes('javascript'));
    });

    it('offerings.css → text/css', async () => {
      const res = await get('/offerings.css');
      assert.equal(res.status, 200);
      assert.ok(res.headers['content-type']?.includes('css'));
    });

    it('sitemap.xml → application/xml', async () => {
      const res = await get('/sitemap.xml');
      assert.equal(res.status, 200);
      assert.ok(
        res.headers['content-type']?.includes('xml'),
        `Expected xml, got ${res.headers['content-type']}`
      );
    });

    it('robots.txt → text/plain', async () => {
      const res = await get('/robots.txt');
      assert.equal(res.status, 200);
      assert.ok(
        res.headers['content-type']?.includes('text/plain'),
        `Expected text/plain, got ${res.headers['content-type']}`
      );
    });

    it('Logo PNG → image/png', async () => {
      const res = await get('/images/logo.png');
      assert.equal(res.status, 200);
      assert.equal(res.headers['content-type'], 'image/png');
    });
  });

  // ── API endpoints ──────────────────────────────────────────────────────────
  describe('API endpoints', () => {
    it('POST /track → 204 (accepts valid event type)', async () => {
      const body = JSON.stringify({ type: 'tutorial_started' });
      const res = await httpRequest(_server.port, '/track', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
        body,
      });
      assert.equal(res.status, 204);
    });

    it('POST /track → 400 (rejects unknown event type)', async () => {
      const body = JSON.stringify({ type: 'not_a_real_event' });
      const res = await httpRequest(_server.port, '/track', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
        body,
      });
      assert.equal(res.status, 400);
    });

    it('GET /admin/session → 401 (no auth cookie)', async () => {
      const res = await get('/admin/session');
      assert.equal(res.status, 401, `Expected 401 for unauthenticated /admin/session`);
    });

    it('GET /admin/metrics → 401 (no auth cookie)', async () => {
      const res = await get('/admin/metrics');
      assert.equal(res.status, 401);
    });

    it('GET /admin/metrics/export → 401 (no auth cookie)', async () => {
      const res = await get('/admin/metrics/export');
      assert.equal(res.status, 401);
    });

    it('Wrong method on /track → 404 (not a static file route)', async () => {
      const res = await httpRequest(_server.port, '/track', { method: 'GET' });
      // GET /track has no handler, falls through to static file serving → 404
      assert.equal(res.status, 404);
    });
  });

  // ── URL aliases ────────────────────────────────────────────────────────────
  describe('URL aliases (.html extensions)', () => {
    const aliases = [
      ['/about.html',                       200],
      ['/contact.html',                     200],
      ['/buy-now.html',                     200],
      ['/cybersecurity.html',               301],
      ['/ai.html',                          200],
      ['/cybersecurity/byteclub.html',      200],
    ];

    for (const [path, status] of aliases) {
      it(`${path} → ${status}`, async () => {
        const res = await get(path);
        assert.equal(res.status, status);
      });
    }
  });
});

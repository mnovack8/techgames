'use strict';
/**
 * tests/routes.test.js
 * Validates that every public URL on the site returns the correct HTTP status,
 * no link leads to a 404, and redirects resolve to the right destination.
 */

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, stopServer, httpRequest, adminLogin } = require('./helpers');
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
    it('homepage navigation has a Services menu and one Start a Conversation link', async () => {
      const home = await get('/');
      const nav = home.body.match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/)[1];
      assert.equal((nav.match(/href="\/contact"/g) || []).length, 1);
      assert.match(nav, /<a href="\/contact" class="nav-cta-buy">Start a Conversation<\/a>/);
      assert.doesNotMatch(nav, /Michael/);
      assert.doesNotMatch(nav, /href="\/services"|Work with Michael/);
      assert.doesNotMatch(nav, /Products|href="\/buy-now"|href="\/cybersecurity"|href="\/ai(?:\?[^"]*)?"/);
      assert.match(nav, /<a href="\/" class="active" aria-current="page">Home<\/a>/);
      assert.doesNotMatch(nav, /<a\b[^>]*>\s*Blog\s*<\/a>/i);
      assert.doesNotMatch(nav, /href=["']\/blog(?:\/|\.html|\/index(?:\.html)?)?(?:[?#][^"']*)?["']/i);
      const menu = nav.match(/<div class="nav-dropdown-menu" id="home-services-menu">([\s\S]*?)<\/div>/)[1];
      for (const [slug, title] of [
        ['build-security-events', 'Build Security Culture'],
        ['organization-threat-modeling', 'Organization Threat Modeling'],
        ['adopt-security-capability', 'Adopt Security Capability'],
      ]) assert.ok(menu.includes(`href="/services/${slug}">${title}</a>`));
      const contact = await get('/contact');
      assert.equal(contact.status, 200);
    });

    it('renders the same shared header with the current page highlighted on both servers', async () => {
      const preview = require('../.devpreview/server');
      await new Promise((resolve, reject) => {
        preview.once('error', reject);
        preview.listen(0, '127.0.0.1', resolve);
      });
      try {
        const pages = [
          ['/', '/'],
          ['/index.html', '/'],
          ['/about', '/about'],
          ['/contact', '/contact'],
          ['/singlepage/contact.html', '/contact'],
          ['/services/build-security-events', '/services/build-security-events'],
          ['/services/organization-threat-modeling', '/services/organization-threat-modeling'],
          ['/services/adopt-security-capability', '/services/adopt-security-capability'],
        ];
        let expected;
        for (const port of [_server.port, preview.address().port]) {
          for (const [url, active] of pages) {
            const response = await httpRequest(port, url);
            assert.equal(response.status, 200, url);
            const header = response.body.match(/<header>[\s\S]*?<\/header>/)?.[0];
            assert.ok(header, `Missing header for ${url}`);
            assert.doesNotMatch(header, /\{\{|\bSHARED_HEADER\b/, url);
            assert.equal((header.match(/aria-current="page"/g) || []).length, 1, url);
            assert.match(header, new RegExp(`<a href="${active}"[^>]*aria-current="page"`), url);
            const service = active.startsWith('/services/');
            assert.equal(/class="nav-dropdown-trigger active"/.test(header), service, url);
            const normalized = header
              .replace(/ class="active" aria-current="page"/g, '')
              .replace(/class="nav-dropdown-trigger active"/g, 'class="nav-dropdown-trigger"')
              .replace(/class="nav-cta-buy active" aria-current="page"/g, 'class="nav-cta-buy"');
            if (expected === undefined) expected = normalized;
            assert.equal(normalized, expected, `Different header at ${url} on port ${port}`);
          }
        }
      } finally {
        await new Promise(resolve => preview.close(resolve));
      }
    });

    it('renders the same reusable footer on homepage, contact, and services on both servers', async () => {
      const preview = require('../.devpreview/server');
      await new Promise((resolve, reject) => {
        preview.once('error', reject);
        preview.listen(0, '127.0.0.1', resolve);
      });
      try {
        const pages = ['/', '/index.html', '/about', '/contact', '/singlepage/contact.html',
          '/services/build-security-events', '/services/organization-threat-modeling',
          '/services/adopt-security-capability'];
        const destinations = ['/', '/about', '/contact', '/services/build-security-events',
          '/services/organization-threat-modeling', '/services/adopt-security-capability'];
        let expected;
        for (const port of [_server.port, preview.address().port]) {
          for (const url of pages) {
            const response = await httpRequest(port, url);
            assert.equal(response.status, 200, url);
            assert.match(response.body, /href="\/shared-footer\.css"/, url);
            const footers = response.body.match(/<footer\b[\s\S]*?<\/footer>/g) || [];
            assert.equal(footers.length, 1, url);
            const footer = footers[0];
            assert.match(footer, /role="navigation" aria-label="Footer navigation"/, url);
            assert.doesNotMatch(footer, /\bhidden\b|SHARED_FOOTER|\{\{YEAR\}\}/, url);
            for (const destination of destinations) {
              assert.ok(footer.includes(`href="${destination}"`), `${url} missing ${destination}`);
            }
            if (expected === undefined) expected = footer;
            assert.equal(footer, expected, `Different footer at ${url} on port ${port}`);
          }
          const css = await httpRequest(port, '/shared-footer.css');
          assert.equal(css.status, 200);
          assert.match(css.headers['content-type'], /^text\/css/);
        }
      } finally {
        await new Promise(resolve => preview.close(resolve));
      }
    });

    const pages = [
      ['/', 'Landing page'],
      ['/about', 'About'],
      ['/contact', 'Contact'],
      ['/buy-now', 'Buy Now'],
      ['/admin', 'Admin'],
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
      for (const path of ['/ai', '/services/build-security-events']) {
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
    it('does not show workshop banners or tabletop footer links on Byte Club or FuzzNet Labs', async () => {
      for (const path of ['/cybersecurity/byteclub', '/ai/neural-network/fuzznet']) {
        const page = await get(path);
        assert.doesNotMatch(page.body, /Running a workshop\?|class="workshop-banner"/i, path);
        assert.doesNotMatch(page.body, /Want the board game\?|Grab the tabletop version/i, path);
        assert.match(page.body, /class="lobby-buy-btn"/, path);
        assert.match(page.body, /id="play-now-section"/, path);
        assert.match(page.body, /id="event-hub-section"/, path);
      }
    });

    it('serves the shared header and footer on Byte Club on both servers', async () => {
      const preview = require('../.devpreview/server');
      await new Promise((resolve, reject) => {
        preview.once('error', reject);
        preview.listen(0, '127.0.0.1', resolve);
      });
      try {
        for (const port of [_server.port, preview.address().port]) {
          const home = await httpRequest(port, '/');
          const byteclub = await httpRequest(port, '/cybersecurity/byteclub');
          const header = html => html.match(/<header>[\s\S]*?<\/header>/)?.[0]
            .replace(' class="active" aria-current="page"', '');
          const footer = html => html.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0];
          assert.ok(header(byteclub.body));
          assert.ok(footer(byteclub.body));
          assert.equal(header(byteclub.body), header(home.body));
          assert.equal(footer(byteclub.body), footer(home.body));
        }
      } finally {
        await new Promise(resolve => preview.close(resolve));
      }
    });

    it('themes the Byte Club landing lobby without changing the game controls', async () => {
      const page = await get('/cybersecurity/byteclub');
      assert.match(page.body, /href="\/games\/cybersecurity\/byteclub-lobby\.css"/);
      assert.match(page.body, /<h1>Byte Club<\/h1>/);
      assert.match(page.body, /Build a cybersecurity mindset together/);
      for (const id of ['lobby', 'play-now-section', 'lobby-create-card', 'lobby-join-card', 'event-hub-section', 'game']) {
        assert.match(page.body, new RegExp(`id="${id}"`));
      }
      assert.match(page.body, /href="\/cybersecurity\/byteclub\/tutorial"/);
      assert.equal((await get('/games/cybersecurity/byteclub-lobby.css')).status, 200);
      const fuzznet = await get('/ai/neural-network/fuzznet');
      assert.doesNotMatch(fuzznet.body, /byteclub-lobby\.css/);
    });

    const games = [
      ['/cybersecurity/byteclub',                   'ByteClub game'],
      ['/cybersecurity/byteclub/lobby',             'ByteClub lobby (state)'],
      ['/cybersecurity/byteclub/activegame',        'ByteClub active game (state)'],
      ['/cybersecurity/byteclub/tutorial',          'ByteClub tutorial (state)'],
      ['/ai/neural-network/fuzznet',                'FuzzNet game'],
      ['/ai/neural-network/fuzznet/lobby',          'FuzzNet lobby (state)'],
      ['/ai/neural-network/fuzznet/activegame',     'FuzzNet active game (state)'],
      ['/ai/neural-network/fuzznet/tutorial',       'FuzzNet tutorial (state)'],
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

  describe('Admin-only quantum content', () => {
    const pages = [
      '/quantumcomputing', '/quantumcomputing.html',
      '/quantumcomputing/grovers', '/quantumcomputing/grovers.html',
      '/quantumcomputing/grovers/lobby', '/quantumcomputing/grovers/activegame',
      '/quantumcomputing/grovers/tutorial', '/grovers-quantum-search',
      '/grovers-quantum-search.html', '/grovers-quantum-search/lobby',
      '/grovers-quantum-search/activegame', '/grovers-quantum-search/tutorial',
      '/qubit-waitlist', '/qubit-waitlist.html', '/quantumcomputing/qubit',
      '/quantumcomputing/qubit.html', '/quantumcomputing/qubit/lobby',
      '/quantumcomputing/qubit/activegame', '/quantumcomputing/qubit/tutorial',
    ];
    const assets = [
      '/games/quantumcomputing.html', '/games/quantumcomputing.css',
      '/games/grovers-quantum-search/grovers.html',
      '/games/grovers-quantum-search/grovers.css',
      '/games/grovers-quantum-search/creategame.json',
      '/images/grovers/grovers.svg',
    ];

    it('requires an admin session for every alias and direct file', async () => {
      for (const path of pages) {
        const res = await get(path);
        assert.equal(res.status, 302, path);
        assert.equal(res.headers.location, '/admin', path);
        assert.match(res.headers['cache-control'], /no-store/);
      }
      for (const path of assets) assert.equal((await get(path)).status, 401, path);
      for (const cookie of ['admin_session=x.y', 'admin_session=%', 'admin_session=invalid']) {
        assert.equal((await httpRequest(_server.port, '/quantumcomputing', { headers: { Cookie: cookie } })).status, 302);
      }
    });

    it('allows authenticated access and revokes it at signout', async () => {
      const cookie = await adminLogin(_server.port);
      const headers = { Cookie: cookie };
      for (const path of ['/quantumcomputing', '/quantumcomputing/grovers', '/quantumcomputing/grovers/tutorial', '/grovers-quantum-search', ...assets]) {
        const res = await httpRequest(_server.port, path, { headers });
        assert.equal(res.status, 200, path);
        assert.match(res.headers['cache-control'], /no-store/, path);
      }
      const migrated = await httpRequest(_server.port, '/admin/session', { headers });
      assert.equal(migrated.status, 200);
      assert.ok(migrated.headers['set-cookie'].some(value => value.includes('Path=/;')));
      const signout = await httpRequest(_server.port, '/admin/signout', { method: 'POST', headers });
      assert.equal(signout.status, 200);
      assert.equal((await httpRequest(_server.port, '/quantumcomputing', { headers })).status, 302);
    });
  });

  describe('Admin-only blog index', () => {
    const aliases = ['/blog', '/blog/', '/blog.html', '/blog/index', '/blog/index.html', '/blog//index.html'];
    const publicPaths = [
      '/blog/ai-security-workshop', '/blog/ai-security-workshop.html',
      '/blog/cybersecurity-awareness-workshop', '/blog/how-to-facilitate-an-ai-literacy-workshop',
      '/blog/blog-nav-tree.js', '/blog/ai-security-workshop.css', '/api/posts',
    ];

    it('requires an admin session for all index aliases', async () => {
      for (const path of aliases) {
        const res = await get(`${path}?source=test`);
        assert.equal(res.status, 302, path);
        assert.equal(res.headers.location, '/admin', path);
        assert.match(res.headers['cache-control'], /private, no-store/, path);
        assert.match(res.headers.vary, /Cookie/i, path);
        assert.match(res.headers['x-robots-tag'], /noindex/i, path);
      }
      for (const cookie of ['admin_session=x.y', 'admin_session=%', 'admin_session=invalid']) {
        assert.equal((await httpRequest(_server.port, '/blog', { headers: { Cookie: cookie } })).status, 302);
      }
    });

    it('allows authenticated access to every index alias and revokes it on signout', async () => {
      const cookie = await adminLogin(_server.port);
      const headers = { Cookie: cookie };
      for (const path of aliases) {
        const res = await httpRequest(_server.port, path, { headers });
        assert.equal(res.status, 200, path);
        assert.match(res.headers['content-type'], /^text\/html/, path);
        assert.match(res.headers['cache-control'], /no-store/, path);
      }
      await httpRequest(_server.port, '/admin/signout', { method: 'POST', headers });
      assert.equal((await httpRequest(_server.port, '/blog', { headers })).status, 302);
    });

    it('keeps individual workshop articles and their assets public', async () => {
      for (const path of publicPaths) assert.equal((await get(path)).status, 200, path);
    });

    it('blocks the index but serves public articles and assets in the preview', async () => {
      const preview = require('../.devpreview/server');
      await new Promise((resolve, reject) => {
        preview.once('error', reject);
        preview.listen(0, '127.0.0.1', resolve);
      });
      try {
        const port = preview.address().port;
        for (const path of aliases) {
          const res = await httpRequest(port, path, { headers: { Cookie: 'admin_session=invalid' } });
          assert.equal(res.status, 403, path);
          assert.match(res.headers['cache-control'], /no-store/, path);
        }
        for (const path of publicPaths) assert.equal((await httpRequest(port, path)).status, 200, path);
      } finally {
        await new Promise(resolve => preview.close(resolve));
      }
    });
  });

  describe('Retired use cases', () => {
    it('redirects old use-case URLs to relevant content', async () => {
      for (const [paths, destination] of [
        [['/cybersecurity-literacy-use-case', '/cybersecurity-literacy-use-case.html', '/corporate-training', '/corporate-training.html'], '/services/build-security-events'],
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
      for (const path of ['/', '/contact', '/blog/cybersecurity-awareness-workshop.html', '/ai', '/cybersecurity/byteclub']) {
        const res = await get(path);
        assert.equal(res.status, 200);
        assert.doesNotMatch(res.body.match(/<nav>[\s\S]*?<\/nav>/)[0], /Use Cases|ai-literacy-use-case|cybersecurity-literacy-use-case/);
      }
    });
  });

  // ── Security partnership offerings ────────────────────────────────────────
  describe('Security partnership offerings', () => {
    const offerings = [
      ['/services/build-security-events', 'Build Security Culture'],
      ['/services/organization-threat-modeling', 'Organization Threat Modeling'],
      ['/services/adopt-security-capability', 'Adopt Security Capability'],
    ];

    for (const [path, title] of offerings) {
      it(`${title} (${path}) → 200`, async () => {
        const res = await get(path);
        assert.equal(res.status, 200, `Expected 200 for ${path}, got ${res.status}`);
        assert.ok(res.headers['content-type']?.startsWith('text/html'));
        assert.ok(res.body.includes(title), `Expected ${title} content at ${path}`);
        assert.ok(res.body.includes(`<link rel="canonical" href="https://sectechconsulting.com${path}">`));
      });
    }

    it('redirects old service URLs to the new canonical paths', async () => {
      for (const [path] of offerings) {
        const slug = path.replace('/services/', '');
        for (const old of [`/${slug}`, `/${slug}.html`, `/offerings/${slug}`, `/offerings/${slug}.html`, `/services/${slug}.html`]) {
          const res = await get(`${old}?source=test`);
          assert.equal(res.status, 301, old);
          assert.equal(res.headers.location, `${path}?source=test`, old);
        }
      }
      for (const old of ['/security-culture-events', '/security-culture-events.html', '/offerings/security-culture-events', '/offerings/security-culture-events.html', '/services/security-culture-events', '/services/security-culture-events.html']) {
        const res = await get(`${old}?source=test`);
        assert.equal(res.status, 301, old);
        assert.equal(res.headers.location, '/services/build-security-events?source=test', old);
      }
    });

    it('homepage offering cards link to their landing pages', async () => {
      const res = await get('/');
      assert.equal(res.status, 200);
      for (const [path, title] of offerings) {
        assert.match(res.body, new RegExp(`<a class="solution-offering" href="${path}">[\\s\\S]*?<h3>${title}</h3>`));
        const page = await get(path);
        assert.equal(page.status, 200, `Expected card destination ${path} to load`);
      }
    });

    it('preserves shared experience content and links to the contact form', async () => {
      const culture = await get('/services/build-security-events');
      assert.match(culture.body, /Make security a shared experience/);
      assert.match(culture.body, /train-the-trainer sessions, preparing your team to host its own events/);
      assert.match(culture.body, /Byte Club builds a security mindset; FuzzNet Labs teaches AI foundations/);
      assert.doesNotMatch(culture.body, /<h2>Explore the (?:games|workshop guides)<\/h2>/);
      assert.match(culture.body, /href="\/contact">Plan a Team Experience/);
      assert.match(culture.body, /community-showcase/);
    });

    it('presents the culture service in the OTM page structure', async () => {
      const culture = await get('/services/build-security-events');
      assert.match(culture.body, /class="culture-hero-visual" aria-hidden="true"/);
      assert.match(culture.body, /Better together/);
      assert.doesNotMatch(culture.body, /class="otm-hero-visual"/);
      const sections = [
        'Security has a branding problem',
        'Security can be fun',
        'How it works',
        'What to expect',
        'Outcomes',
      ];
      const headings = [...culture.body.matchAll(/<h2>([^<]+)<\/h2>/g)].map(match => match[1]);
      assert.deepEqual(headings.slice(0, sections.length), sections);
      assert.match(culture.body, /Without some trust between the people in an organization, it is impossible to design the organization for trust/);
      assert.match(culture.body, /office of no/);
      assert.match(culture.body, /deliberate 180/);
      const howItWorks = culture.body.match(/<h2>How it works<\/h2>([\s\S]*?)<\/section>/)[1];
      assert.equal((howItWorks.match(/class="culture-step-visual"[^>]*aria-hidden="true"/g) || []).length, 3);
      assert.match(howItWorks, /<h3>3\. Continue the conversation<\/h3>[\s\S]*?<image href="\/images\/security-shield\.svg"/);
      assert.equal((await get('/images/security-shield.svg')).status, 200);
      const descriptionSection = culture.body.match(/<h2>Security can be fun<\/h2>([\s\S]*?)<\/section>/)[1];
      assert.match(descriptionSection, /approachable/);
      assert.match(descriptionSection, /class="community-showcase offering-showcase"/);
      assert.equal((culture.body.match(/class="community-showcase offering-showcase"/g) || []).length, 1);
      const expectations = culture.body.match(/<h2>What to expect<\/h2>([\s\S]*?)<\/section>/)[1];
      assert.deepEqual([...expectations.matchAll(/<h3>([^<]+)<\/h3>/g)].map(match => match[1]), ['1. Understand your goals', '2. Host facilitated events', '3. Train the trainer']);
      assert.match(expectations, /one full-day live event or multiple virtual events/);
      assert.doesNotMatch(expectations, /Byte Club Demo|FuzzNet Labs Demo/);
      const outcomes = culture.body.match(/<h2>Outcomes<\/h2>([\s\S]*?)<\/section>/)[1];
      assert.deepEqual([...outcomes.matchAll(/<h3>([^<]+)<\/h3>/g)].map(match => match[1]), ['Trust and rapport', 'Empowered security team']);
    });

    it('offers the OTM guide as a downloadable PDF', async () => {
      const page = await get('/services/organization-threat-modeling');
      assert.match(page.body, /data-guide-file="\/downloads\/otm-guide\.pdf"/);
      assert.match(page.body, />Get Organizational Threat Modeling Guide<\/button>/);
      assert.equal((await get('/guide-request.js')).status, 200);
      assert.equal((await get('/guide-request.css')).status, 200);
      const guide = await get('/downloads/otm-guide.pdf');
      assert.equal(guide.status, 200);
      assert.match(guide.headers['content-type'], /^application\/pdf/);
      assert.ok(guide.body.startsWith('%PDF-'));
    });

    it('offers game links and a downloadable workshop guide in the call to action', async () => {
      const culture = await get('/services/build-security-events');
      const cta = culture.body.match(/<section class="offering-cta">([\s\S]*?)<\/section>/)[1];
      assert.match(cta, /Plan a Team Experience[\s\S]*?Explore on your own[\s\S]*?Play Byte Club/);
      assert.match(cta, /AI Security Workshop facilitator guide/);
      const guide = await get('/guides/security-culture-workshops.html');
      assert.equal(guide.status, 200);
      assert.deepEqual([...guide.body.matchAll(/<h1>([^<]+)<\/h1>/g)].map(match => match[1]), ['AI Security Workshop']);
      for (const section of ['At a glance', 'Build and test a model', 'See the attack and the response', 'Turn discussion into action']) {
        assert.ok(guide.body.includes(section), `Missing ${section}`);
      }
      assert.doesNotMatch(guide.body, /Two hands-on workshops|Original online guide|Open the AI Literacy Workshop Guide/);
      assert.doesNotMatch(guide.body, /cybersecgames\.com/);
      const resources = guide.body.split('<h3>Resources and follow-up</h3>');
      assert.equal(resources.length, 2);
      assert.doesNotMatch(resources[0], /<a\s/);
      assert.deepEqual([...resources[1].matchAll(/href="([^"]+)"/g)].map(match => match[1]), [
        'https://sectechconsulting.com/ai/neural-network/fuzznet',
        'https://sectechconsulting.com/cybersecurity/byteclub',
        'https://sectechconsulting.com/services/build-security-events',
      ]);
      const schedule = guide.body.match(/<table class="agenda schedule">([\s\S]*?)<\/table>/)[1];
      const slots = [...schedule.matchAll(/<tr><td>(\d+)–(\d+) min<\/td><td>(\d+) min<\/td>/g)]
        .map(match => match.slice(1).map(Number));
      assert.deepEqual(slots, [[0, 10, 10], [10, 40, 30], [40, 60, 20], [60, 70, 10], [70, 100, 30], [100, 120, 20]]);
      for (const [start, end, duration] of slots) {
        assert.ok(guide.body.includes(`Duration: ${duration} min</span><span>Schedule: ${start}–${end} min elapsed`));
      }
      for (const [path, label] of [
        ['/cybersecurity/byteclub', 'Play Byte Club'],
        ['/ai/neural-network/fuzznet', 'Play FuzzNet Labs'],
      ]) {
        assert.ok(cta.includes(`href="${path}"`), `Missing ${label} link`);
        assert.ok(cta.includes(label), `Missing ${label} label`);
        const response = await get(path);
        assert.equal(response.status, 200, path);
        const oldGuide = await get('/guides/security-culture-workshops.pdf');
        assert.equal(oldGuide.status, 301);
        assert.equal(oldGuide.headers.location, '/guides/ai-security-workshop.pdf');
      }
      assert.match(cta, /data-guide-file="\/guides\/ai-security-workshop\.pdf"/);
      assert.match(cta, /data-guide-service="Build security culture"/);
      assert.match(cta, />Get AI Security Workshop Guide<\/button>/);
      const workshopPdf = await get('/guides/ai-security-workshop.pdf');
      assert.equal(workshopPdf.status, 200);
      assert.match(workshopPdf.headers['content-type'], /^application\/pdf/);
      assert.ok(workshopPdf.body.startsWith('%PDF-'));
    });

    it('offers an assessment and keeps the culture-event experience on its own page', async () => {
      const home = await get('/');
      const culture = await get('/services/build-security-events');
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
      assert.match(culture.body, /one full-day live event or multiple virtual events/);
      assert.match(culture.body, /community-showcase/);
      assert.match(contact.body, /techcolab-consultation/);
      assert.equal(script.status, 200);
      assert.ok(script.headers['content-type']?.includes('javascript'));
    });
  });

  // ── Blog articles ──────────────────────────────────────────────────────────
  describe('Blog articles', () => {
    it('removes the retired articles from routes, listings, and the posts API', async () => {
      const retired = [
        'taste-is-a-hypothesis', 'what-is-worth-sharing', 'principles-over-headlines',
        'constraints-are-the-medium', 'tech-ceiling-rises', 'deciding-under-uncertainty',
        'understand-the-past', 'compounding-return-on-human-skills',
        'your-first-industry-conference-talk', 'shape-of-a-developed-idea',
        'heart-of-a-teacher', 'confrontation-to-cooperation',
      ];
      const cookie = await adminLogin(_server.port);
      const index = await httpRequest(_server.port, '/blog', { headers: { Cookie: cookie } });
      const tree = await get('/blog/blog-nav-tree.js');
      const sitemap = await get('/sitemap.xml');
      const api = await get('/api/posts');
      assert.equal(index.status, 200);
      assert.equal(tree.status, 200);
      assert.equal(sitemap.status, 200);
      assert.equal(api.status, 200);
      const posts = JSON.parse(api.body);
      assert.ok(posts.length > 0, 'Remaining articles should still appear in the posts API');
      for (const slug of retired) {
        for (const suffix of ['', '.html', '.css']) {
          assert.equal((await get(`/blog/${slug}${suffix}`)).status, 404, `${slug}${suffix}`);
        }
        assert.ok(!index.body.includes(`/blog/${slug}`), `Blog listing includes ${slug}`);
        assert.ok(!tree.body.includes(`slug: '${slug}'`), `Blog sidebar includes ${slug}`);
        assert.ok(!sitemap.body.includes(`/blog/${slug}`), `Sitemap includes ${slug}`);
        assert.ok(!posts.some(post => post.url === `/blog/${slug}`), `Posts API includes ${slug}`);
      }
    });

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
    it('serves SecTech social and logo images as PNGs', async () => {
      for (const path of ['/images/sectech-social.png', '/images/security-shield.png']) {
        const res = await get(path);
        assert.equal(res.status, 200, path);
        assert.match(res.headers['content-type'], /image\/png/, path);
      }
    });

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

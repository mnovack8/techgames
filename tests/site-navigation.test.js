const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const sharedHeader = require('../shared-header');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function htmlFiles(dir) {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(file);
    return file.endsWith('.html') ? [file] : [];
  });
}

test('homepage and service pages use NovaSec branding and the existing tagline', () => {
  const files = [
    'index.html',
    'services/security-culture-events.html',
    'services/organization-threat-modeling.html',
    'services/adopt-security-capability.html'
  ];
  for (const file of files) {
    const source = read(file);
    assert.equal((source.match(/<!-- SHARED_HEADER -->/g) || []).length, 1, file);
    const html = sharedHeader.inject(path.join(root, file), source);
    assert.match(html, /<title>[^<]*NovaSec[^<]*<\/title>/, file);
    assert.match(html, /class="logo-text">Nova<span class="logo-text-accent">Sec<\/span>/, file);
    assert.match(html, /Trust By Design\.<br>Security Beside Tech\./, file);
    assert.match(html, /src="\/images\/security-shield\.svg" alt="NovaSec logo"/, file);
    assert.doesNotMatch(html, /Tech CoLab|Tech Co<span/, file);
    const structuredData = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(structuredData, file);
    assert.match(JSON.stringify(JSON.parse(structuredData[1])), /NovaSec/, file);
  }
});

test('homepage hero retains its message and links to the existing assessment', () => {
  const home = read('index.html');
  const hero = home.match(/<section class="hero">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(hero);
  assert.match(hero, /<h1>Design a Secure Technology<br>Operating Model<\/h1>/);
  assert.match(hero, /We help security leaders connect well-intentioned teams across organizational divides to balance protection and progress toward shared business goals\./);
  assert.match(hero, /href="#getting-started"/);
  assert.match(home, /<section[^>]*id="getting-started"/);
  assert.match(hero, /class="hero-visual" aria-hidden="true"/);
  const illustration = hero.match(/<svg class="hero-connections"[\s\S]*?<\/svg>/)?.[0];
  assert.ok(illustration);
  assert.equal((illustration.match(/<path\b/g) || []).length, 1);
  assert.doesNotMatch(illustration, /<circle\b/);
  for (const label of ['People', 'Process', 'Tools']) {
    const icon = label.toLowerCase();
    assert.match(hero, new RegExp(`<symbol id="icon-${icon}"`));
    assert.match(hero, new RegExp(`class="hero-node hero-node--${icon}"[^>]*>.*<use href="#icon-${icon}"/>.*${label}`));
  }
});

test('homepage transition retains the reality and path forward points', () => {
  const journey = read('index.html').match(/<section class="hero-journey">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(journey);
  assert.match(journey, /<h2 class="journey-side-label">The Reality<\/h2>/);
  assert.match(journey, /<h2 class="journey-side-label">The Path Forward<\/h2>/);
  for (const point of [
    'Security depends on people and teams across the organization',
    'Security can feel separate, brought in only to say no',
    'Bring security and technology teams into the same conversation',
    'Connect teams and processes to reduce technology lifecycle risk'
  ]) assert.ok(journey.includes(`<li>${point}</li>`), point);
  assert.match(journey, /class="journey-divider" aria-hidden="true"/);
  assert.doesNotMatch(journey, /data-reveal/);
});

test('homepage problem section retains its headline, explanation, and consequences', () => {
  const section = read('index.html').match(/<section class="story-section bg-problem">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(section);
  for (const text of [
    'Security and technology share a goal.',
    'Organizational structures can divide them.',
    'Security leaders reduce risk. Technology teams deliver what the business needs. Separate priorities, workflows, and structures can put these complementary roles at odds. Even well-intentioned teams may work from different assumptions or connect too late, making it harder to help the organization succeed safely.',
    'When security joins after plans are set, addressing risk can mean delays or rework.',
    'Separate priorities can turn good-faith collaboration into negotiation instead of shared problem-solving.'
  ]) assert.ok(section.includes(text), text);
  assert.match(section, /class="story-container problem-layout"/);
  assert.match(section, /<svg class="problem-visual"[^>]*aria-hidden="true"/);
  assert.match(section, /<rect x="49" y="45" width="30" height="30"/);
  assert.equal((section.match(/class="stakes-card"/g) || []).length, 2);
  assert.doesNotMatch(section, /data-reveal/);
});

test('homepage services retain their descriptions, links, and decorative icons', () => {
  const section = read('index.html').match(/<section class="story-section bg-cool">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(section);
  assert.match(section, /<svg class="solution-visual"[^>]*aria-hidden="true"/);
  assert.match(section, /<image href="\/images\/security-shield\.svg"/);
  assert.match(section, /Integrate Security into How Technology Works\./);
  assert.match(section, /NovaSec helps security leaders embed security and risk reduction into how the technology organization operates\./);
  for (const [path, dimension, description] of [
    ['/services/security-culture-events', 'People', 'Facilitated, game-based experiences build trust, rapport, and shared understanding between security and technology teams, creating openness to the process and tooling changes needed to reduce risk.'],
    ['/services/organization-threat-modeling', 'Process', 'Examine stakeholders, incentives, and organizational structures across the SDLC to uncover why risk goes unaddressed and where processes can change.'],
    ['/services/adopt-security-capability', 'Tools', 'Identify adoption risks, develop mitigations, build buy-in with technology partners, and establish a shared implementation plan.']
  ]) {
    const card = section.match(new RegExp(`<a class="solution-offering" href="${path}">([\\s\\S]*?)</a>`))?.[1];
    assert.ok(card, path);
    assert.match(card, /class="solution-offering-icon" aria-hidden="true"/);
    assert.match(card, new RegExp(`<use href="#icon-${dimension.toLowerCase()}"/>`));
    assert.ok(card.includes(`>${dimension}</span>`));
    assert.ok(card.includes(description));
  }
});

test('public HTML does not link to the restricted quantum hub or games', () => {
  const restrictedPages = new Set([
    'singlepage/admin.html',
    'games/quantumcomputing.html',
    'games/grovers-quantum-search/grovers.html'
  ]);
  const files = ['index.html', ...['blog', 'games', 'services', 'singlepage', 'use-cases'].flatMap(htmlFiles)];
  const quantumUrl = /(?:^|\/)(?:quantumcomputing|grovers-quantum-search|qubit-waitlist)(?:[/.?#]|$)/i;
  for (const file of files.filter(file => !restrictedPages.has(file))) {
    const anchors = read(file).matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi);
    for (const [, href] of anchors) {
      assert.doesNotMatch(href, quantumUrl, `${file} links to ${href}`);
    }
  }
});

test('other game and product links remain in public navigation and offerings', () => {
  const ai = read('games/ai/index.html');
  for (const url of ['/ai', '/cybersecurity', '/buy-now', '/contact']) {
    assert.ok(ai.includes(`href="${url}"`), `AI page is missing ${url}`);
  }
  const offering = read('services/security-culture-events.html');
  assert.match(offering, /href="\/ai\/neural-network\/fuzznet"/);
  assert.match(offering, /href="\/cybersecurity/);
});

test('public pages do not link to the blog index, while workshop links remain', () => {
  const files = ['index.html', ...['blog', 'games', 'services', 'singlepage', 'use-cases'].flatMap(htmlFiles)];
  const indexUrl = /^\/blog(?:\/|\.html|\/index(?:\.html)?)?(?:[?#].*)?$/i;
  for (const file of files.filter(file => !['singlepage/admin.html', 'blog/index.html'].includes(file))) {
    const anchors = read(file).matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi);
    for (const [, href] of anchors) {
      assert.doesNotMatch(href, indexUrl, `${file} links to ${href}`);
    }
  }
  const workshop = read('blog/ai-security-workshop.html');
  assert.match(workshop, /href="\/blog\/how-to-facilitate-an-ai-literacy-workshop"/);
  assert.match(workshop, /href="\/blog\/cybersecurity-awareness-workshop"/);
  assert.match(workshop, /<a href="\/" class="back-link">← Back to Home<\/a>/);
  assert.match(read('blog/blog-nav-tree.js'), /homeBtn\.href = '\/';/);
});

test('sitemap excludes restricted pages without removing public articles', () => {
  const sitemap = read('sitemap.xml');
  assert.doesNotMatch(sitemap, /<loc>[^<]*(?:quantum|grover|qubit)[^<]*<\/loc>/i);
  assert.match(sitemap, /<loc>https:\/\/cybersecgames\.com\/cybersecurity<\/loc>/);
  assert.doesNotMatch(sitemap, /<loc>https:\/\/cybersecgames\.com\/blog\/?<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/cybersecgames\.com\/blog\/ai-security-workshop<\/loc>/);
});

test('admin site pages render links to restricted content', () => {
  const admin = read('singlepage/admin.html');
  const source = admin.match(/function renderSitePages\(\) \{[\s\S]*?\n\}\n\nfunction exportCSV/)[0]
    .replace(/\nfunction exportCSV$/, '');
  const nodes = { 'page-content': {}, 'pages-section': {} };
  vm.runInNewContext(`${source}\nrenderSitePages();`, {
    document: { getElementById: id => nodes[id] }
  });
  assert.match(nodes['pages-section'].innerHTML, /href="\/quantumcomputing"/);
  assert.match(nodes['pages-section'].innerHTML, /href="\/quantumcomputing\/grovers"/);
  assert.match(nodes['pages-section'].innerHTML, /href="\/blog"/);
  assert.match(nodes['pages-section'].innerHTML, /Admin-only posts listing/);
});

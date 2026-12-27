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

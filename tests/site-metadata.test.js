'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const routing = require('../site-routing');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function pages(dir) {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true })
    .flatMap(entry => {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) return pages(file);
      return entry.name.endsWith('.html') && !entry.name.includes('.template.') ? [file] : [];
    });
}

test('site metadata uses current branding and existing social images', () => {
  const files = ['index.html', ...['blog', 'games', 'services', 'singlepage'].flatMap(pages)];
  for (const file of files) {
    const head = read(file).split('</head>')[0];
    assert.doesNotMatch(head, /tech\s*co\s*lab|https:\/\/sectechconsulting\.com\/images\/logo\.png/i, file);
    for (const [, json] of head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      assert.doesNotThrow(() => JSON.parse(json), file);
      assert.doesNotMatch(json, /"@type"\s*:\s*"Person",\s*"name"\s*:\s*"SecTech Consulting"/, file);
    }
    for (const [, url] of head.matchAll(/<meta (?:property="og:image"|name="twitter:image") content="([^"]+)"/g)) {
      const image = new URL(url);
      assert.equal(image.host, 'sectechconsulting.com', file);
      assert.ok(fs.existsSync(path.join(root, image.pathname)), `${file}: missing ${image.pathname}`);
    }
  }
});

test('consulting pages describe current offerings and use the branded preview', () => {
  const home = read('index.html');
  assert.match(home, /<meta name="description" content="[^"]*security[^"]*technology[^"]*"/i);
  assert.match(home, /<meta property="og:image" content="https:\/\/sectechconsulting\.com\/images\/sectech-social\.png">/);
  for (const file of ['services/security-culture-events.html', 'services/organization-threat-modeling.html', 'services/adopt-security-capability.html']) {
    const head = read(file).split('</head>')[0];
    assert.match(head, /<meta property="og:image" content="https:\/\/sectechconsulting\.com\/images\/sectech-social\.png">/, file);
    assert.match(head, /<meta name="twitter:image" content="https:\/\/sectechconsulting\.com\/images\/sectech-social\.png">/, file);
  }
  const image = fs.readFileSync(path.join(root, 'images/sectech-social.png'));
  assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(image.readUInt32BE(16), 1200);
  assert.equal(image.readUInt32BE(20), 630);
  assert.match(read('blog/index.html').split('</head>')[0], /<meta name="robots" content="noindex, nofollow">/);
});

test('sitemap contains only public canonical pages that exist', () => {
  const urls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert.equal(new Set(urls).size, urls.length);
  for (const url of urls) {
    const parsed = new URL(url);
    assert.equal(parsed.origin, 'https://sectechconsulting.com', url);
    const resolved = routing.resolvePathname(parsed.pathname);
    assert.ok(!resolved.redirect && resolved.filePath && fs.existsSync(resolved.filePath), url);
    assert.equal(routing.isQuantumResource(parsed.pathname, resolved), false, url);
    assert.equal(routing.isBlogIndex(resolved), false, url);
    const html = fs.readFileSync(resolved.filePath, 'utf8');
    assert.ok(html.includes(`<link rel="canonical" href="${url}">`), url);
    assert.doesNotMatch(html.split('</head>')[0], /<meta name="robots" content="noindex/i, url);
  }
});

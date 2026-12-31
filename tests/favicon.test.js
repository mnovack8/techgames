'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const root = path.join(__dirname, '..');
const icon = '<link rel="icon" type="image/svg+xml" href="/images/security-shield.svg">';
const appleIcon = '<link rel="apple-touch-icon" href="/images/security-shield.png">';

function htmlFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(file);
    return entry.name.endsWith('.html') ? [file] : [];
  });
}

function checkIcons(html, label) {
  const head = html.match(/<head>[\s\S]*?<\/head>/i)?.[0];
  assert.ok(head, `${label} has no head`);
  assert.equal((head.match(/rel="icon"/g) || []).length, 1, label);
  assert.equal((head.match(/rel="apple-touch-icon"/g) || []).length, 1, label);
  assert.ok(head.includes(icon), label);
  assert.ok(head.includes(appleIcon), label);
}

function request(port, url) {
  return new Promise((resolve, reject) => {
    http.get({ hostname: '127.0.0.1', port, path: url }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => resolve({
        status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks),
      }));
    }).on('error', reject);
  });
}

test('all website documents use the SecTech shield for their icons', () => {
  const header = fs.readFileSync(path.join(root, 'shared-header.html'), 'utf8');
  assert.match(header, /src="\/images\/security-shield\.svg" alt="SecTech Consulting logo"/);
  const files = [path.join(root, 'index.html'), ...['blog', 'games', 'guides', 'services', 'singlepage']
    .flatMap(dir => htmlFiles(path.join(root, dir)))];
  for (const file of files) {
    const html = fs.readFileSync(file, 'utf8');
    if (/<head>/i.test(html)) checkIcons(html, path.relative(root, file));
  }
});

test('favicon assets and representative pages are served by both servers', async () => {
  const originalInterval = global.setInterval;
  const originalStateDir = process.env.STATE_DIR;
  process.env.STATE_DIR = __dirname;
  global.setInterval = (...args) => {
    const timer = originalInterval(...args);
    timer.unref();
    return timer;
  };
  let production;
  try {
    production = require('../server');
  } finally {
    global.setInterval = originalInterval;
    if (originalStateDir === undefined) delete process.env.STATE_DIR;
    else process.env.STATE_DIR = originalStateDir;
  }
  const preview = require('../.devpreview/server');
  const servers = [production.server, preview];
  try {
    for (const server of servers) {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
      });
      const port = server.address().port;
      for (const [url, type] of [
        ['/favicon.ico', 'image/x-icon'],
        ['/images/security-shield.svg', 'image/svg+xml'],
        ['/images/security-shield.png', 'image/png'],
      ]) {
        const response = await request(port, url);
        assert.equal(response.status, 200, url);
        assert.equal(response.headers['content-type'], type, url);
        assert.deepEqual(response.body, fs.readFileSync(path.join(root, url.slice(1))), url);
      }
      for (const url of ['/', '/contact', '/services/build-security-events',
        '/ai/neural-network/fuzznet/lobby', '/blog/conways-law.html', '/admin',
        '/guides/otm-guide.html', '/not-a-real-page']) {
        const response = await request(port, url);
        assert.equal(response.status, url === '/not-a-real-page' ? 404 : 200, url);
        checkIcons(response.body.toString(), url);
      }
    }

    const ico = fs.readFileSync(path.join(root, 'favicon.ico'));
    assert.equal(ico.readUInt16LE(0), 0);
    assert.equal(ico.readUInt16LE(2), 1);
    assert.equal(ico.readUInt16LE(4), 1);
    assert.equal(ico[6], 32);
    assert.equal(ico[7], 32);
    assert.equal(ico.readUInt32LE(18), 22);
    assert.equal(ico.readUInt32LE(14), ico.length - 22);
    assert.deepEqual(ico.subarray(22, 30), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  } finally {
    production.wss.close();
    for (const server of servers) {
      if (server.listening) await new Promise(resolve => server.close(resolve));
    }
  }
});

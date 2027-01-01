'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function request(port, body, contentType = 'application/json') {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1', port, path: '/api/contact', method: 'POST',
      headers: { 'Content-Type': contentType },
    }, res => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { text += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(text) }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

test('both servers validate and forward contact submissions, and require Google confirmation', async () => {
  const originalFetch = global.fetch;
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
  const servers = [production.server, require('../.devpreview/server')];
  const valid = {
    name: ' Example Person ', email: ' person@example.test ', message: 'Hello & welcome',
    service: 'Organizational threat modeling',
  };
  try {
    for (const server of servers) {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
      });
      const port = server.address().port;
      let calls = 0;
      let expectedSource = 'Direct reach out';
      global.fetch = async (url, options) => {
        calls++;
        assert.equal(url, 'https://docs.google.com/forms/d/e/1FAIpQLSeHU1MYnAFXr4JGpwvrJPsLI77sfccpLahXhXU2rwDx0FgGFQ/formResponse');
        assert.equal(options.method, 'POST');
        assert.deepEqual(Object.fromEntries(new URLSearchParams(options.body)), {
          'entry.824286175': 'Example Person',
          'entry.795394669': 'person@example.test',
          'entry.1604829625': 'Hello & welcome',
          'entry.1622269588': 'Organizational threat modeling',
          'entry.1981419703': expectedSource,
        });
        return { ok: true, status: 200, text: async () => 'Your response has been recorded.' };
      };
      assert.equal((await request(port, JSON.stringify(valid))).status, 200);
      assert.equal(calls, 1);
      for (const invalid of [
        { ...valid, service: 'Other' }, { ...valid, name: ' ' },
        { ...valid, email: 'invalid' }, { ...valid, message: '' },
        { ...valid, message: 'x'.repeat(8001) }, { ...valid, source: 'Unknown' },
      ]) assert.equal((await request(port, JSON.stringify(invalid))).status, 400);
      assert.equal((await request(port, '{')).status, 400);
      assert.equal((await request(port, 'x'.repeat(41000))).status, 413);
      assert.equal((await request(port, JSON.stringify(valid), 'text/plain')).status, 415);
      assert.equal(calls, 1);

      expectedSource = 'Content download';
      assert.equal((await request(port, JSON.stringify({ ...valid, source: expectedSource }))).status, 200);
      assert.equal(calls, 2);

      global.fetch = async () => ({ ok: true, status: 200, text: async () => 'Please fill in the required questions.' });
      assert.equal((await request(port, JSON.stringify(valid))).status, 502);
      global.fetch = async () => ({ ok: false, status: 503, text: async () => '' });
      assert.equal((await request(port, JSON.stringify(valid))).status, 502);
      global.fetch = async () => { throw new Error('network failure'); };
      assert.equal((await request(port, JSON.stringify(valid))).status, 502);
    }
  } finally {
    global.fetch = originalFetch;
    production.wss.close();
    for (const server of servers) {
      if (server.listening) await new Promise(resolve => server.close(resolve));
    }
  }
});

test('contact page displays success only after a confirmed response', async () => {
  const html = fs.readFileSync(path.join(__dirname, '../singlepage/contact.html'), 'utf8');
  const script = html.match(/<script>\s*\/\/ Scroll reveal[\s\S]*?<\/script>/)[0]
    .replace(/^<script>/, '').replace(/<\/script>$/, '');
  const submitButton = {};
  const status = {};
  const thanks = { hidden: true };
  let submit;
  const form = {
    hidden: false,
    elements: Object.fromEntries(['name', 'email', 'message', 'service'].map(name => [name, { value: name }])),
    querySelector: () => submitButton,
    addEventListener: (event, handler) => { if (event === 'submit') submit = handler; },
  };
  const document = {
    querySelectorAll: () => [],
    getElementById: id => ({
      'contact-form': form, 'contact-form-status': status, 'contact-thanks': thanks,
      'contact-thanks-reset': { addEventListener() {} },
    })[id],
  };
  let succeed = false;
  const fetch = async (url, options) => {
    assert.equal(url, '/api/contact');
    assert.deepEqual(JSON.parse(options.body), { name: 'name', email: 'email', message: 'message', service: 'service' });
    return { ok: succeed };
  };
  vm.runInNewContext(script, { document, window: {}, sessionStorage: { getItem: () => null }, fetch, console });
  submit({ preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(form.hidden, false);
  assert.equal(thanks.hidden, true);
  assert.match(status.textContent, /could not confirm/i);
  assert.equal(submitButton.disabled, false);
  succeed = true;
  submit({ preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(form.hidden, true);
  assert.equal(thanks.hidden, false);
});

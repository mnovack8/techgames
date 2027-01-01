const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.join(__dirname, '..');
const assessmentScript = fs.readFileSync(path.join(root, 'getting-started.js'), 'utf8');
const contactHtml = fs.readFileSync(path.join(root, 'singlepage/contact.html'), 'utf8');
const contactScript = contactHtml.match(/<script>\s*\/\/ Scroll reveal[\s\S]*?<\/script>/)[0]
  .replace(/^<script>/, '').replace(/<\/script>$/, '');
const offerings = {
  people: ['Build Security Culture', '/services/build-security-events'],
  process: ['Organization Threat Modeling', '/services/organization-threat-modeling'],
  tools: ['Adopt Security Capability', '/services/adopt-security-capability']
};

function assessment() {
  const handlers = {};
  const groups = {};
  for (const name of ['challenge', 'help', 'priority']) {
    groups[name] = Object.keys(offerings).map(value => ({
      name, value, disabled: true, checked: false, parentElement: { hidden: false }
    }));
  }
  const result = {};
  const link = { hidden: true, removeAttribute(name) { delete this[name]; } };
  const mixedLinks = { hidden: true };
  const form = {
    querySelectorAll: () => [...groups.challenge, ...groups.help, ...groups.priority],
    querySelector(selector) {
      const match = selector.match(/^input\[name="(.+)"\]:checked$/);
      return match ? groups[match[1]].find(input => input.checked) || null : null;
    },
    addEventListener(event, handler) { handlers[event] = handler; }
  };
  const document = { getElementById: id => ({
    'getting-started-form': form,
    'assessment-result': result,
    'assessment-offering-link': link,
    'assessment-mixed-links': mixedLinks
  })[id] };
  vm.runInNewContext(assessmentScript, { document });
  function choose(name, value) {
    const target = groups[name].find(input => input.value === value);
    assert.equal(target.disabled, false);
    groups[name].forEach(input => { input.checked = input === target; });
    handlers.change({ target });
  }
  return { groups, result, link, mixedLinks, choose, handlers };
}

test('all 27 answer combinations produce the majority or mixed result', () => {
  for (const first of Object.keys(offerings)) {
    for (const second of Object.keys(offerings)) {
      for (const third of Object.keys(offerings)) {
        const state = assessment();
        state.choose('challenge', first);
        state.choose('help', second);
        assert.equal(state.link.hidden, true);
        assert.equal(state.mixedLinks.hidden, true);
        assert.equal(state.result.textContent, 'Complete step 1 to see your suggested starting point.');
        state.choose('priority', third);
        const majority = [first, second, third].find(value =>
          [first, second, third].filter(other => other === value).length >= 2
        );
        if (majority) {
          assert.match(state.result.textContent, new RegExp(offerings[majority][0]));
          assert.equal(state.link.href, offerings[majority][1]);
          assert.equal(state.link.hidden, false);
          assert.equal(state.mixedLinks.hidden, true);
        } else {
          assert.match(state.result.textContent, /mix of needs/);
          assert.doesNotMatch(state.result.textContent, /talk|consult/i);
          assert.equal(state.link.hidden, true);
          assert.equal(state.link.href, undefined);
          assert.equal(state.mixedLinks.hidden, false);
        }
      }
    }
  }
});

test('changing answers updates and clears the previous result', () => {
  const state = assessment();
  state.choose('challenge', 'people');
  state.choose('help', 'people');
  state.choose('priority', 'process');
  assert.equal(state.link.href, offerings.people[1]);
  state.choose('challenge', 'tools');
  assert.equal(state.link.hidden, true);
  assert.equal(state.link.href, undefined);
  assert.equal(state.mixedLinks.hidden, false);
  state.choose('help', 'tools');
  assert.equal(state.link.href, offerings.tools[1]);
  assert.equal(state.mixedLinks.hidden, true);
});

test('contact still handles earlier consultation handoffs', () => {
  const status = {};
  const message = { value: '' };
  const service = { value: '' };
  const form = {
    elements: { message, service },
    querySelector: () => ({}),
    addEventListener() {}
  };
  const document = {
    querySelectorAll: () => [],
    getElementById: id => ({
      'contact-form': form,
      'contact-form-status': status,
      'contact-thanks': {},
      'contact-thanks-reset': { addEventListener() {} }
    })[id]
  };
  for (const [offering, expectedService] of [
    ['Security Culture Events', 'Build security culture'],
    ['Build Security Culture', 'Build security culture'],
    ['Organization Threat Modeling', 'Organizational threat modeling'],
    ['Adopt Security Capability', 'Adopt Security Capability'],
  ]) {
    let stored = JSON.stringify({ offering, context: 'Our challenge' });
    const sessionStorage = { getItem() { return stored; }, removeItem() { stored = null; } };
    vm.runInNewContext(contactScript, { document, window: {}, sessionStorage, console });
    assert.ok(message.value.includes(offering === 'Security Culture Events' ? 'Build Security Culture' : offering));
    assert.match(message.value, /Our challenge/);
    assert.equal(service.value, expectedService);
    assert.equal(stored, null);
  }
});

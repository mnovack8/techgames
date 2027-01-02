const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const sharedHeader = require('../shared-header');
const sharedFooter = require('../shared-footer');
const initializeGuideRequests = require('../guide-request');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function htmlFiles(dir) {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(file);
    return file.endsWith('.html') ? [file] : [];
  });
}

test('mobile navigation stretches dropdowns instead of centering their menus', () => {
  const css = read('nav.css');
  assert.match(css, /@media \(max-width: 768px\), \(orientation: landscape\) and \(max-height: 500px\) \{[\s\S]*?\.nav-dropdown\s*\{[^}]*flex-direction:\s*column;[^}]*align-items:\s*stretch;/);
});

test('shared footer can be reused on HTML pages without affecting unrelated files', () => {
  const marker = '<!-- SHARED_FOOTER -->';
  const source = `<main>Content</main>${marker}`;
  const rendered = sharedFooter.inject(path.join(root, 'future-page.html'), source);
  assert.match(rendered, /<footer class="site-footer">/);
  assert.match(rendered, /role="navigation" aria-label="Footer navigation"/);
  assert.match(rendered, new RegExp(`© ${new Date().getFullYear()} SecTech Consulting`));
  assert.doesNotMatch(rendered, /SHARED_FOOTER|\{\{YEAR\}\}/);
  assert.throws(() => sharedFooter.inject(path.join(root, 'future-page.html'), marker + marker), /Expected one shared footer marker/);
  const unmodified = Buffer.from('unchanged');
  assert.equal(sharedFooter.inject(path.join(root, 'future-page.html'), unmodified), unmodified);
  assert.equal(sharedFooter.inject(path.join(root, 'asset.svg'), Buffer.from(marker)).toString(), marker);
  assert.match(read('shared-footer.css'), /\.site-footer\s*\{[^}]*text-align:\s*left\s*;/);
});

test('FuzzNet uses shared navigation and keeps its footer out of game screens', () => {
  const file = path.join(root, 'games/ai-neural-network/fuzznet.html');
  const source = read('games/ai-neural-network/fuzznet.html');
  let html = sharedHeader.inject(file, source);
  html = sharedFooter.inject(file, html);
  const header = html.match(/<header>[\s\S]*?<\/header>/)?.[0];
  const footer = html.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0];
  assert.ok(header);
  assert.ok(footer);
  assert.match(header, /href="\/services\/build-security-events"/);
  assert.match(header, /href="\/contact" class="nav-cta-buy"/);
  assert.doesNotMatch(header, /Products|Work With Us|aria-current="page"/);
  assert.match(footer, /aria-label="Footer navigation"/);
  assert.match(html, /href="\/shared-footer\.css"/);
  assert.doesNotMatch(html, /SHARED_HEADER|SHARED_FOOTER/);
  assert.equal((html.match(/id="btn-cancel-game"/g) || []).length, 1);
  assert.match(html, /id="top-bar"[\s\S]*?id="btn-cancel-game"/);

  const screenFunction = source.match(/function showScreen\(id\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(screenFunction);
  const footerElement = { hidden: false };
  const screens = ['lobby', 'waiting', 'game', 'gameover'].map(() => ({
    classList: { add() {}, remove() {} },
    scrollTop: 1
  }));
  const context = {
    document: {
      querySelectorAll: () => screens,
      getElementById: id => id === 'fuzznet-footer' ? footerElement : screens[['lobby', 'waiting', 'game', 'gameover'].indexOf(id)],
      body: { style: {} }
    },
    history: { replaceState() {} },
    FN_BASE_PATH: '/ai/neural-network/fuzznet',
    roomCode: ''
  };
  const showScreen = vm.runInNewContext(`(${screenFunction})`, context);
  for (const id of ['waiting', 'game', 'gameover', 'lobby']) {
    showScreen(id);
    assert.equal(footerElement.hidden, id !== 'lobby', id);
    assert.equal(context.document.body.style.overflow, id === 'game' ? 'hidden' : '', id);
  }
});

test('FuzzNet confines desktop gameplay to the viewport below the header', () => {
  const css = read('games/ai-neural-network/fuzznet.css');
  assert.match(css, /@media \(min-width: 901px\) and \(min-height: 501px\)/);
  assert.match(css, /html:has\(#game\.active\)\s*\{\s*height:\s*100%;\s*overflow:\s*hidden/);
  assert.match(css, /body:has\(#game\.active\) #game\.active\s*\{\s*flex:\s*1 1 0;\s*min-height:\s*0;\s*height:\s*auto/);
  assert.match(css, /body:has\(#game\.active\) #side-panel\s*\{\s*overflow-y:\s*auto/);
});

test('Byte Club uses shared navigation and keeps its footer out of game screens', () => {
  const file = path.join(root, 'games/cybersecurity/byteclub.html');
  const source = read('games/cybersecurity/byteclub.html');
  const html = sharedFooter.inject(file, sharedHeader.inject(file, source));
  const header = html.match(/<header>[\s\S]*?<\/header>/)?.[0];
  const footer = html.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0];
  assert.ok(header);
  assert.ok(footer);
  assert.match(header, /href="\/services\/build-security-events"/);
  assert.match(header, /href="\/contact" class="nav-cta-buy"/);
  assert.doesNotMatch(header, /Products|Work With Us|aria-current="page"/);
  assert.match(footer, /aria-label="Footer navigation"/);
  assert.match(html, /href="\/shared-footer\.css"/);
  assert.doesNotMatch(html, /SHARED_HEADER|SHARED_FOOTER/);
  assert.equal((html.match(/id="htp-btn"/g) || []).length, 1);
  assert.equal((html.match(/id="btn-cancel-game"/g) || []).length, 1);
  assert.match(html, /id="game"[\s\S]*?id="nav-game-btns"[\s\S]*?id="htp-btn"[\s\S]*?id="btn-cancel-game"/);

  const screenFunction = source.match(/function showScreen\(id\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(screenFunction);
  const footerElement = { hidden: false };
  const screens = ['lobby', 'waiting', 'game', 'gameover'].map(() => ({
    classList: { add() {}, remove() {} },
    scrollTop: 1
  }));
  const context = {
    document: {
      querySelectorAll: () => screens,
      getElementById: id => id === 'byteclub-footer' ? footerElement : screens[['lobby', 'waiting', 'game', 'gameover'].indexOf(id)],
      body: { classList: { remove() {} } }
    },
    history: { replaceState() {} },
    BC_BASE_PATH: '/cybersecurity/byteclub',
    roomCode: ''
  };
  const showScreen = vm.runInNewContext(`(${screenFunction})`, context);
  for (const id of ['waiting', 'game', 'gameover', 'lobby']) {
    showScreen(id);
    assert.equal(footerElement.hidden, id !== 'lobby', id);
  }
});

test('homepage and service pages use SecTech Consulting branding and the existing tagline', () => {
  const files = [
    'index.html',
    'singlepage/about.html',
    'services/security-culture-events.html',
    'services/organization-threat-modeling.html',
    'services/adopt-security-capability.html',
    'singlepage/buy-now.html'
  ];
  for (const file of files) {
    const source = read(file);
    assert.equal((source.match(/<!-- SHARED_HEADER -->/g) || []).length, 1, file);
    const html = sharedHeader.inject(path.join(root, file), source);
    assert.match(html, /<title>[^<]*SecTech Consulting[^<]*<\/title>/, file);
    assert.match(html, /class="logo-text">SecTech <span class="logo-text-accent">Consulting<\/span>/, file);
    assert.match(html, /Trust By Design\.<br>Security Beside Tech\./, file);
    assert.match(html, /src="\/images\/security-shield\.svg" alt="SecTech Consulting logo"/, file);
    assert.doesNotMatch(html, /Tech CoLab|Tech Co<span/, file);
    const structuredData = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(structuredData, file);
    assert.match(JSON.stringify(JSON.parse(structuredData[1])), /SecTech Consulting/, file);
  }
});

test('About page presents Michael Novack with shared navigation and a transparent LinkedIn headshot', () => {
  const file = 'singlepage/about.html';
  const source = read(file);
  const html = sharedFooter.inject(
    path.join(root, file),
    sharedHeader.inject(path.join(root, file), source)
  );
  assert.match(html, /<h1>About Michael Novack<\/h1>/);
  assert.match(html, /Founder of SecTech Consulting/);
  assert.match(html, /Through my solo consultancy, I bridge cybersecurity and technology organizations, reducing risk by harnessing technology teams' expertise and energy rather than imposing security on them\./);
  assert.match(html, /From Software Engineer → Security Architect → Educator/);
  assert.match(html, /Learning to Change the System/);
  assert.match(html, /Changing Relationships, Not Just Controls/);
  assert.match(html, /What Could Be More Approachable Than Cardboard\?/);
  assert.match(html, /Lasting Change Needs Both Systems and Relationships/);
  assert.match(html, /help organizations bring security and technology together/);
  assert.match(html, /I work directly with each client/);
  for (const [, heading] of source.matchAll(/<h[12]>([\s\S]*?)<\/h[12]>/g)) {
    assert.doesNotMatch(heading, /\.\s*$/);
    assert.doesNotMatch(heading, /\b(?:I|my|me|mine)\b/i);
  }
  assert.match(html, /src="\/images\/michael-novack\.png" alt="Michael Novack"/);
  assert.match(html, /https:\/\/www\.linkedin\.com\/in\/michael-novack\//);
  assert.match(html, /<a href="\/about" class="active" aria-current="page">About<\/a>/);
  assert.match(html, /<li><a href="\/about">About<\/a><\/li>/);

  const image = fs.readFileSync(path.join(root, 'images/michael-novack.png'));
  assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(image[25], 6, 'Headshot PNG should preserve transparency');
});

test('About page body and hero share the same content width', () => {
  const css = read('singlepage/about.css');
  const hero = css.match(/\.about-hero-inner\s*\{([^}]*)\}/)?.[1];
  const body = css.match(/\.about-reading-width\s*\{([^}]*)\}/)?.[1];
  assert.ok(hero);
  assert.ok(body);
  assert.match(hero, /max-width:\s*1080px/);
  assert.match(body, /max-width:\s*1080px/);
  assert.match(css, /\.about-portrait\s*\{[^}]*justify-self:\s*end/);
  assert.match(css, /\.about-section p\.about-callout--final:not\(\.about-section-label\)\s*\{[^}]*background:\s*#1d3120;[^}]*color:\s*#fff;/);
});

test('About page directs visitors to the existing partnership assessment', () => {
  const source = read('singlepage/about.html');
  const home = read('index.html');
  assert.match(source, /<a class="about-next-step-link" href="\/#getting-started">Start the assessment/);
  assert.match(source, /Ready to make security work better with technology\?/);
  assert.match(source, /Answer three questions to find your starting point/);
  assert.match(home, /<section[^>]*id="getting-started"/);
  assert.ok(source.indexOf('about-next-step') > source.indexOf('Where the stories meet'));
});

test('About page connects its systems thinking and relationship-building stories', () => {
  const source = read('singlepage/about.html');
  for (const id of ['systems-thinking', 'security-relationships']) {
    assert.match(source, new RegExp(`<details class="about-story" id="${id}">\\s*<summary>`));
  }
  assert.equal((source.match(/<details\b/g) || []).length, 2);
  const systems = source.indexOf('id="systems-thinking"');
  const mission = source.indexOf('<p class="about-section-label">My mission</p>');
  const background = source.indexOf('<p class="about-section-label">My Background</p>');
  const journey = source.indexOf('<h2>From Software Engineer → Security Architect → Educator</h2>');
  const approach = source.indexOf('<p class="about-section-label">My approach</p>');
  const relationships = source.indexOf('id="security-relationships"');
  const games = source.indexOf('What Could Be More Approachable Than Cardboard?');
  const convergence = source.indexOf('Where the stories meet');
  const missionStatement = source.indexOf("Security shouldn't be something we do to technology. It should be part of how we do technology.");
  assert.ok(mission > 0 && mission < missionStatement && missionStatement < background && background < journey && journey < approach && approach < systems);
  assert.ok(systems < relationships && relationships < games && games < convergence);
  assert.match(source, /security needed a rebrand/);
  assert.match(source, /Systems thinking helped me understand what shaped people's choices/);
  assert.match(source, /Community and games helped me change how working with security felt/);
  assert.match(source, /a system that makes the secure choice worthwhile and relationships that make people want to work together/);
  assert.doesNotMatch(source, /—/);
  for (const detail of ['Team Topologies', "Conway's Law", 'Debbie', 'approximately 800', 'Byte Club', 'FuzzNet Labs']) {
    assert.ok(source.includes(detail), detail);
  }
  assert.match(read('singlepage/about.css'), /\.about-story summary:focus-visible/);
});

test('site content and game metadata use the current company name', () => {
  const files = [
    'index.html', 'shared-header.html', 'shared-footer.html',
    ...['blog', 'games', 'services', 'singlepage', 'use-cases'].flatMap(htmlFiles),
    'blog/blog-nav-tree.js', 'security-culture-showcase.js',
    'games/ai-neural-network/marketing.json', 'games/cybersecurity/marketing.json'
  ];
  for (const file of files) {
    assert.doesNotMatch(read(file), /NovaSec|NovSec|Nova<span class="logo-text-accent">Sec/i, file);
  }
  for (const file of ['games/ai-neural-network/marketing.json', 'games/cybersecurity/marketing.json']) {
    const metadata = JSON.parse(read(file));
    assert.match(metadata.page_title, /SecTech Consulting/);
    assert.equal(JSON.parse(metadata.json_ld).publisher.name, 'SecTech Consulting');
    assert.match(metadata.footer_html, /SecTech Consulting/);
  }
});

test('homepage hero retains its message and links to the existing assessment', () => {
  const home = read('index.html');
  const hero = home.match(/<section class="hero">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(hero);
  assert.match(hero, /<h1>Design a Secure Technology<br>Operating Model<\/h1>/);
  assert.match(hero, /I work directly with security leaders to connect well-intentioned teams across organizational divides and balance protection with progress toward shared business goals\.<\/h2>/);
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
    'Security and technology share a goal',
    'Organizational structures can divide them',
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
  assert.match(section, /Integrate Security into How Technology Works<\/h2>/);
  assert.match(section, /I help security leaders embed security and risk reduction into how the technology organization operates\. My three offerings work across people, process, and tools/);
  for (const [path, dimension, description] of [
    ['/services/build-security-events', 'People', 'Change the experience of security from the office of no to a collaborative partner. Facilitated, game-based events help people build the trust needed to design an organization for trust.'],
    ['/services/organization-threat-modeling', 'Process', 'Examine stakeholders, incentives, and organizational structures across the SDLC to uncover why risk goes unaddressed and where processes can change.'],
    ['/services/adopt-security-capability', 'Tools', 'Build a change management plan that motivates technology partners and coach an internal owner to lead security capability adoption.']
  ]) {
    const card = section.match(new RegExp(`<a class="solution-offering" href="${path}">([\\s\\S]*?)</a>`))?.[1];
    assert.ok(card, path);
    assert.match(card, /class="solution-offering-icon" aria-hidden="true"/);
    assert.match(card, new RegExp(`<use href="#icon-${dimension.toLowerCase()}"/>`));
    assert.ok(card.includes(`>${dimension}</span>`));
    assert.ok(card.includes(description));
  }
});

test('security capability adoption page focuses on change management and internal ownership', () => {
  const page = read('services/adopt-security-capability.html');
  for (const heading of [
    'Adoption depends on how people work together',
    'Give technology a reason to adopt',
    'Three use cases',
    'What to expect',
    'Outcomes'
  ]) assert.ok(page.includes(`<h2>${heading}</h2>`), heading);
  assert.match(page, /focuses on the people and changes needed to move your chosen capability forward/);
  assert.doesNotMatch(page, /Rather than assess the entire organization/);
  assert.doesNotMatch(page, /organizational threat model/i);
  assert.match(page, /what security can change to give technology partners a reason to adopt/);
  assert.match(page, /coaches your internal owner through implementation and adoption/);
  assert.match(page, /class="capability-hero-visual" aria-hidden="true"/);
  assert.match(page, /From security goal to everyday practice/);
  assert.doesNotMatch(page, /class="otm-hero-visual"/);
  const useCases = page.match(/<h2>Three use cases<\/h2>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(useCases);
  assert.equal((useCases.match(/class="capability-illustration capability-illustration--challenge" aria-hidden="true"/g) || []).length, 3);
  assert.equal((useCases.match(/class="capability-illustration capability-illustration--solution" aria-hidden="true"/g) || []).length, 3);
  for (const label of ['One blocked build. Two incomplete answers.', 'One channel. Answers shared across teams.', 'Secrets scattered. Ownership lost.', 'PAM to cloud vault to application.', 'Agents deployed. Behavior unseen.', 'Monitor intent. Triage. Improve.']) {
    assert.ok(useCases.includes(label), label);
  }
  assert.equal((useCases.match(/<details>\s*<summary><h3>/g) || []).length, 3);
  assert.match(useCases, /<h3>Turn blocked builds into fixes<\/h3>/);
  assert.match(useCases, /fix security scan findings that block CI\/CD builds instead of defaulting to exceptions/);
  assert.match(useCases, /before accepting a meeting invite for scan issues/);
  assert.match(useCases, /Exception approval remained available when needed/);
  assert.match(useCases, /help in hours or, at worst, days instead of days or weeks/);
  const secretsUseCase = useCases.match(/<h3>Secure application secrets with existing infrastructure workflows<\/h3>([\s\S]*?)<\/article>/)?.[1];
  assert.ok(secretsUseCase);
  for (const label of ['The goal:', 'The challenge:', 'The change:', 'The value:']) {
    assert.ok(secretsUseCase.includes(`<strong>${label}</strong>`), label);
  }
  assert.match(secretsUseCase, /privileged access management \(PAM\)/i);
  assert.match(secretsUseCase, /could not be managed as infrastructure as code/);
  assert.match(secretsUseCase, /PAM solution pushed secrets into the cloud platform's built-in secrets vault/);
  assert.match(secretsUseCase, /Reduce the risk and blast radius of exposed application secrets/);
  assert.match(secretsUseCase, /infrastructure teams used their existing workflows/);
  assert.match(secretsUseCase, /reusing about 90% of the technology effort already established/);
  assert.doesNotMatch(secretsUseCase, /Coming soon/);
  const guardrailsUseCase = useCases.match(/<h3>AI Guardrails that help builders improve agents<\/h3>([\s\S]*?)<\/article>/)?.[1];
  assert.ok(guardrailsUseCase);
  for (const label of ['The goal:', 'The challenge:', 'The change:', 'The value:']) {
    assert.ok(guardrailsUseCase.includes(`<strong>${label}</strong>`), label);
  }
  assert.match(guardrailsUseCase, /Intent-based alignment/);
  assert.match(guardrailsUseCase, /feedback loop to debug and improve the agent/);
  const expectations = page.match(/<h2>What to expect<\/h2>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(expectations);
  assert.match(expectations, /security capability you want help adopting/);
  assert.match(expectations, /plan that gives technology partners meaningful reasons to adopt/);
  assert.match(expectations, /rather than relying on security mandates alone/);
  assert.match(expectations, /Coach your internal owner through implementation and adoption/);
  const outcomes = page.match(/<h2>Outcomes<\/h2>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(outcomes);
  assert.match(outcomes, /<h3>A change management plan for adoption<\/h3>/);
  assert.match(outcomes, /technology partners' needs, and gives them meaningful reasons to adopt/);
  assert.match(outcomes, /<h3>Ownership within your security organization<\/h3>/);
  assert.match(outcomes, /coached internal owner leads implementation and adoption/);
  assert.match(outcomes, /rather than being outsourced to an external provider/);
  const cta = page.match(/<section class="offering-cta">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(cta);
  assert.match(cta, /<a href="\/contact">Start a Conversation<\/a>/);
  assert.match(cta, /<button class="capability-guide-button" type="button" data-guide-request/);
  assert.match(cta, /data-guide-file="\/downloads\/security-adoption\.pdf"/);
  assert.match(cta, /data-guide-service="Adopt Security Capability"/);
  assert.match(cta, /data-guide-source="Content download"/);
  assert.match(cta, /data-guide-message="Please send me the Security Adoption Guide\."/);
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'downloads', 'security-adoption.pdf')));
  assert.match(page, /href="\/guide-request\.css"/);
  assert.match(page, /src="\/guide-request\.js"/);
  assert.doesNotMatch(page, /<dialog|security-guide-form/);
});

test('reusable guide request captures contact details and downloads only after confirmation', async () => {
  const trigger = attributes => ({
    attributes,
    handlers: {},
    getAttribute(name) { return this.attributes[name]; },
    addEventListener(event, handler) { this.handlers[event] = handler; }
  });
  const adoption = trigger({
    'data-guide-title': 'Get the Security Adoption Guide',
    'data-guide-file': '/downloads/security-adoption.pdf',
    'data-guide-service': 'Adopt Security Capability',
    'data-guide-source': 'Content download',
    'data-guide-message': 'Please send me the Security Adoption Guide.'
  });
  const otm = trigger({
    'data-guide-title': 'Get the Organizational Threat Modeling Guide',
    'data-guide-file': '/downloads/otm-guide.pdf',
    'data-guide-service': 'Organizational threat modeling',
    'data-guide-source': 'Content download',
    'data-guide-message': 'Please send me the Organizational Threat Modeling Guide.'
  });
  const culture = trigger({
    'data-guide-title': 'Get the AI Security Workshop Guide',
    'data-guide-file': '/guides/ai-security-workshop.pdf',
    'data-guide-service': 'Build security culture',
    'data-guide-source': 'Content download',
    'data-guide-message': 'Please send me the AI Security Workshop Guide.'
  });
  const dialog = {
    fields: {},
    opened: false,
    closed: false,
    innerHTML: '',
    setAttribute() {},
    showModal() { this.opened = true; },
    close() { this.closed = true; },
    querySelector(selector) { return this.fields[selector]; }
  };
  const submitButton = { disabled: false, textContent: 'Submit and Download Guide' };
  const title = {};
  const status = {};
  const closeButton = { addEventListener(event, handler) { this.handler = handler; } };
  const form = {
    elements: {
      name: { value: 'Jordan Example' },
      email: { value: 'jordan@example.test' }
    },
    handlers: {},
    querySelector() { return submitButton; },
    addEventListener(event, handler) { this.handlers[event] = handler; },
    reset() { this.wasReset = true; }
  };
  dialog.fields = {
    '.guide-request-close': closeButton,
    '#guide-request-title': title,
    form,
    '.guide-request-status': status
  };
  const downloads = [];
  const document = {
    querySelectorAll: () => [adoption, otm, culture],
    createElement(tag) {
      if (tag === 'dialog') return dialog;
      assert.equal(tag, 'a');
      return {
        click() { this.clicked = true; },
        remove() { this.removed = true; }
      };
    },
    body: {
      appendChild(element) {
        if (element !== dialog) downloads.push(element);
      }
    }
  };
  let responseOk = true;
  let requestBody;
  const fetch = async (url, options) => {
    assert.equal(url, '/api/contact');
    requestBody = JSON.parse(options.body);
    return { ok: responseOk };
  };
  initializeGuideRequests(document, fetch, { error() {} });

  adoption.handlers.click();
  assert.equal(dialog.opened, true);
  assert.equal(title.textContent, 'Get the Security Adoption Guide');
  closeButton.handler();
  assert.equal(dialog.closed, true);
  dialog.closed = false;
  form.handlers.submit({ preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(requestBody, {
    name: 'Jordan Example',
    email: 'jordan@example.test',
    message: 'Please send me the Security Adoption Guide.',
    service: 'Adopt Security Capability',
    source: 'Content download'
  });
  assert.equal(dialog.closed, true);
  assert.equal(downloads.length, 1);
  assert.equal(downloads[0].href, '/downloads/security-adoption.pdf');
  assert.equal(downloads[0].download, '');
  assert.equal(downloads[0].clicked, true);
  assert.equal(submitButton.disabled, false);
  assert.equal(submitButton.textContent, 'Submit and Download Guide');

  responseOk = false;
  dialog.closed = false;
  otm.handlers.click();
  assert.equal(title.textContent, 'Get the Organizational Threat Modeling Guide');
  form.handlers.submit({ preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(requestBody, {
    name: 'Jordan Example',
    email: 'jordan@example.test',
    message: 'Please send me the Organizational Threat Modeling Guide.',
    service: 'Organizational threat modeling',
    source: 'Content download'
  });
  assert.equal(dialog.closed, false);
  assert.equal(downloads.length, 1);
  assert.match(status.textContent, /could not confirm/i);
  assert.equal(submitButton.disabled, false);

  responseOk = true;
  culture.handlers.click();
  assert.equal(title.textContent, 'Get the AI Security Workshop Guide');
  form.handlers.submit({ preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(requestBody, {
    name: 'Jordan Example',
    email: 'jordan@example.test',
    message: 'Please send me the AI Security Workshop Guide.',
    service: 'Build security culture',
    source: 'Content download'
  });
  assert.equal(downloads.length, 2);
  assert.equal(downloads[1].href, '/guides/ai-security-workshop.pdf');
  assert.equal(downloads[1].clicked, true);
});

test('Build Security Culture workshop guide CTA uses the reusable request flow', () => {
  const page = read('services/security-culture-events.html');
  assert.match(page, /class="culture-cta-resources"[\s\S]*?data-guide-request/);
  assert.match(page, /data-guide-title="Get the AI Security Workshop Guide"/);
  assert.match(page, /data-guide-file="\/guides\/ai-security-workshop\.pdf"/);
  assert.match(page, /data-guide-service="Build security culture"/);
  assert.match(page, /data-guide-source="Content download"/);
  assert.match(page, /data-guide-message="Please send me the AI Security Workshop Guide\."/);
  assert.match(page, />Get AI Security Workshop Guide<\/button>/);
  assert.match(page, /href="\/guide-request\.css"/);
  assert.match(page, /src="\/guide-request\.js"/);
});

test('contact page uses service styling while retaining the contact form', () => {
  const page = read('singlepage/contact.html');
  assert.match(page, /<link rel="stylesheet" href="\/offerings\.css">/);
  assert.match(page, /<section class="offering-hero">/);
  assert.match(page, /<h1>Let's move security and technology forward together<\/h1>/);
  assert.match(page, /<form class="contact-form" id="contact-form" method="post" action="\/api\/contact">/);
  for (const field of ['name', 'email', 'message', 'service']) {
    assert.match(page, new RegExp(`name="${field}"[^>]*required`));
  }
  assert.match(page, /id="contact-form-status" role="status" aria-live="polite"/);
  assert.match(page, /id="contact-thanks" hidden/);
  assert.match(page, /https:\/\/www\.linkedin\.com\/in\/michael-novack\//);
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

test('organizational threat modeling page introduces the method and offers a guide', () => {
  const page = read('services/organization-threat-modeling.html');
  assert.match(page, /<h1>Reduce systemic risk in how your organization works<\/h1>/);
  const headings = [
    'Systems shape security outcomes',
    'What really is Organizational Threat Modeling?',
    'How it works',
    'What to expect',
    'Outcomes'
  ];
  const positions = headings.map(heading => page.indexOf(`<h2>${heading}</h2>`));
  assert.ok(positions.every(position => position >= 0));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  assert.match(page, /Technology delivery systems create predictable security outcomes, whether teams build web applications or AI agents\./);
  assert.match(page, /When speed outweighs security or risk ownership sits outside delivery teams/);
  assert.match(page, /Core principle of Organizational Threat Modeling:<\/strong> The greater the organizational separation between accountability for risk and the work that creates it, the greater the risk\./);
  assert.doesNotMatch(page, /OTM evaluates the current operating model/);
  assert.match(page, /OTM aligns incentives so teams reduce cyber risk and engage security expertise as they work\./);
  assert.match(page, /Every system is perfectly designed to get the results it gets\./);
  assert.match(page, /<cite>- Dr\. W\. Edwards Deming<\/cite>/);
  assert.match(page, /An organization may intend one outcome, while its systems are designed to produce another\./);
  assert.match(page, /Organizational Threat Modeling \(OTM\) applies threat modeling to the way your organization works\. It helps you identify and address systemic risks across people, processes, and tools so security and delivery can move forward together\./);
  assert.match(page, /quality control on a specific widget, or evaluate the factory that creates it to reduce errors\./);
  assert.match(page, /Threat modeling<\/strong> typically takes the first approach, evaluating a specific application\./);
  assert.match(page, /Organizational Threat Modeling zooms out to examine the system that creates applications: the people, processes, and tools that shape how they are built\./);
  assert.doesNotMatch(page, /Conway's Law/);
  assert.doesNotMatch(page, /Novack's Hypothesis/);
  const howItWorks = page.match(/<h2>How it works<\/h2>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(howItWorks);
  assert.match(howItWorks, /Four questions guide the process:/);
  assert.doesNotMatch(page, /Start with a business objective/);
  assert.match(howItWorks, /^\s*<p>Align delivery and risk reduction to lower risk and speed up delivery\. It does not need to be a trade-off\./);
  const steps = [...howItWorks.matchAll(/<article class="offering-outcome">([\s\S]*?)<\/article>/g)].map(match => match[1]);
  const questions = [
    'What are we working on?',
    'What can go wrong?',
    'What can we do about it?',
    'How do we know we are doing a good job?'
  ];
  assert.equal(steps.length, questions.length);
  for (const [index, question] of questions.entries()) {
    assert.ok(steps[index].includes(`<h3>${index + 1}. ${question}</h3>`));
  }
  assert.match(steps[0], /stakeholders within organizational boundaries and the processes, tools, and handoffs connecting them/);
  assert.match(steps[0], /responsibilities, accountability, consultation, information flow, and decision authority for delivery and risk reduction/);
  assert.match(steps[0], /RACI is an industry-standard way to map who is responsible, accountable, consulted, and informed; this approach adds D for decision authority to capture each stakeholder's specific judgment calls/);
  assert.match(steps[1], /SCOPE, a proposed organizational threat taxonomy/);
  assert.match(steps[1], /structural overhead, context loss, ownership, priorities, and expertise gaps/);
  assert.match(steps[2], /people, processes, and tools/);
  assert.match(steps[2], /new risks or trade-offs/);
  assert.match(steps[3], /baseline for delivery and risk reduction/);
  assert.match(steps[3], /measure again after changes/);
  assert.match(steps[0], /class="otm-abstract-map" role="img" aria-label="Illustrative stakeholder map:/);
  assert.equal((steps[0].match(/class="otm-abstract-boundary"/g) || []).length, 2);
  assert.match(steps[0], /Technology organization[\s\S]*Technology leadership[\s\S]*<b>A<\/b><b>D<\/b>[\s\S]*Technology team[\s\S]*<b>R<\/b><b class="otm-abstract-badge--risk">R<\/b>[\s\S]*Processes · tools · handoffs[\s\S]*Security organization[\s\S]*Security leadership[\s\S]*<b class="otm-abstract-badge--risk">A<\/b><b class="otm-abstract-badge--risk">D<\/b>[\s\S]*Security team[\s\S]*<b class="otm-abstract-badge--risk">R<\/b>/);
  assert.match(steps[0], /<b>Green:<\/b> Delivery[\s\S]*<b>Yellow:<\/b> Risk reduction/);
  assert.match(steps[0], /aria-label="Illustrative stakeholder map: technology leadership is accountable for delivery[\s\S]*technology team is responsible for delivery and risk reduction[\s\S]*security leadership is accountable for risk reduction/);
  assert.match(read('offerings.css'), /\.otm-abstract-badges \.otm-abstract-badge--risk\s*\{[^}]*background:\s*#fbefbf/);
  assert.doesNotMatch(steps[0], /Illustrative roles · actual assignments depend on the work/);
  assert.match(steps[1], /aria-label="SCOPE categories"[\s\S]*<b>S<\/b>[\s\S]*<b>C<\/b>[\s\S]*<b>O<\/b>[\s\S]*<b>P<\/b>[\s\S]*<b>E<\/b>/);
  const options = [...steps[2].matchAll(/<strong class="otm-option-title">Option (\d)<\/strong>/g)].map(match => match[1]);
  assert.deepEqual(options, ['1', '2', '3']);
  assert.match(steps[2], /role="group" aria-label="Illustrative alternative organizational arrangements"/);
  assert.equal((steps[2].match(/class="otm-option-diagram" viewBox="0 0 220 100" aria-hidden="true"/g) || []).length, 3);
  assert.equal((steps[2].match(/<rect /g) || []).length, 6);
  assert.doesNotMatch(steps[2], /Schematic arrangements · Green: delivery · Yellow: risk reduction/);
  assert.doesNotMatch(steps[2], /Leadership|Accountable for risk reduction|Risk reduction decision authority/);
  assert.match(steps[3], /class="otm-measure-visual" role="img" aria-label="Desired outcomes: delivery throughput increases and risk exposure decreases\."/);
  assert.match(steps[3], /Delivery throughput<\/span><b aria-hidden="true">↑<\/b>[\s\S]*Risk exposure<\/span><b aria-hidden="true">↓<\/b>/);
  assert.doesNotMatch(steps[3], /Illustrative outcomes · actual results vary/);
  assert.doesNotMatch(howItWorks, /<figure|otm-legend|Design.stage|penetration test|permit to build|application team/i);
  assert.match(page, /Delivery and risk reduction are linked capabilities\. OTM examines alignment across people, process, and tools:/);
  const levers = page.match(/<div class="otm-levers"[^>]*>([\s\S]*?)<div class="otm-levers-result">/)?.[1];
  assert.ok(levers);
  for (const role of ['People establish incentives', 'Processes align activities', 'Tools support the work']) {
    assert.ok(levers.includes(role), `Levers are missing ${role}`);
  }
  assert.equal((levers.match(/<article class="offering-outcome">/g) || []).length, 3);
  assert.match(page, /<div class="otm-levers-result">Together, they shape systemic risk\.<\/div>/);
  assert.match(page, /Map how accountability and action for technology delivery and risk reduction interact, including whether incentives support both outcomes\./);
  assert.match(page, /Automation can reinforce existing incentives, but cannot inherently change them/);
  assert.match(page, /improving delivery efficiency while keeping risk within acceptable thresholds/);
  const expectations = page.match(/<h2>What to expect<\/h2>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(expectations);
  const expectationCards = [...expectations.matchAll(/<article class="offering-outcome">([\s\S]*?)<\/article>/g)].map(match => match[1]);
  assert.equal(expectationCards.length, 3);
  assert.match(expectationCards[0], /1\. Organizational research/);
  assert.match(expectationCards[0], /interviews key stakeholders across security and technology/);
  assert.match(expectationCards[1], /2\. Two-day workshop/);
  assert.match(expectationCards[1], /review and expand the OTM diagrams together, build the skills to refine them over time, and develop shared understanding and buy-in/);
  assert.match(expectationCards[2], /3\. Document and brief outcomes/);
  assert.match(expectationCards[2], /Document the current and ideal states and brief the top three recommended mitigations identified by your stakeholders/);
  const outcomes = page.match(/<h2>Outcomes<\/h2>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(outcomes);
  const outcomeCards = [...outcomes.matchAll(/<article class="offering-outcome">([\s\S]*?)<\/article>/g)].map(match => match[1]);
  assert.equal(outcomeCards.length, 3);
  assert.match(outcomeCards[0], /Current state[\s\S]*cybersecurity risks created by your organization's current operating model/);
  assert.match(outcomeCards[1], /Ideal state[\s\S]*future operating model that aligns delivery and risk reduction/);
  assert.match(outcomeCards[2], /Top three mitigations[\s\S]*informed by feedback from stakeholders across the organization/);
  assert.match(page, /<button class="capability-guide-button" type="button" data-guide-request/);
  assert.match(page, /data-guide-title="Get the Organizational Threat Modeling Guide"/);
  assert.match(page, /data-guide-file="\/downloads\/otm-guide\.pdf"/);
  assert.match(page, /data-guide-service="Organizational threat modeling"/);
  assert.match(page, /data-guide-source="Content download"/);
  assert.match(page, /data-guide-message="Please send me the Organizational Threat Modeling Guide\."/);
  assert.match(page, />Get Organizational Threat Modeling Guide<\/button>/);
  assert.match(page, /href="\/guide-request\.css"/);
  assert.match(page, /src="\/guide-request\.js"/);
  assert.match(page, /Download a fillable workbook with guided questions and a Design-stage example/);
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'downloads', 'otm-guide.pdf')));
  assert.doesNotMatch(page, /Design-stage example \(coming soon\)/);
  assert.match(page, /class="otm-hero-visual" aria-hidden="true"/);
  assert.match(page, /aria-label="From security pushing alone to shared ownership"/);
  assert.match(page, /class="otm-principle-diagram" aria-hidden="true"/);
  assert.match(howItWorks, /class="offering-outcomes otm-timeline"/);
  assert.match(expectations, /class="offering-outcomes otm-journey"/);
  assert.match(outcomes, /class="offering-outcomes otm-outcome-flow"/);
  assert.equal((outcomes.match(/class="otm-outcome-icon"/g) || []).length, 3);
  assert.match(page, /<a href="\/contact">Start a Conversation<\/a>/);
});

test('OTM guide covers the Design-stage example and all four questions', () => {
  const guide = read('guides/otm-guide.html');
  assert.doesNotMatch(guide, /—|&mdash;|&#8212;|&#x2014;|class="ribbon"/i);
  for (const question of ['What are we working on?', 'What can go wrong?', 'What can we do about it?', 'How do we know we are']) {
    assert.ok(guide.includes(question), `Guide is missing ${question}`);
  }
  for (const detail of [
    'Structural overhead', 'Context loss', 'Ownership', 'Priorities', 'Expertise gaps',
    'Current operating model', 'Tech empowerment over', 'Security control over',
    'Engineering backlog', 'Risk backlog', 'Existing change inventory',
    'Issues or withholds the permit to build', '40% fewer', '60% fewer', '60% faster', '50% slower',
    'All figures are illustrative',
  ]) {
    assert.ok(guide.includes(detail), `Guide is missing ${detail}`);
  }
  assert.equal((guide.match(/<section class="page(?: tight| worksheet)?">/g) || []).length, 11);
  assert.equal((guide.match(/class="answer" data-field=/g) || []).length, 16);
  assert.match(guide, /<h2>Tech empowerment over security control<\/h2>/);
  const pages = [...guide.matchAll(/<section class="page(?: tight| worksheet)?">([\s\S]*?)<\/section>/g)].map(match => match[1]);
  assert.match(guide, /\.method\s*\{[^}]*background:\s*#f0f1f0;[^}]*border-left:\s*4px solid #89928c/);
  assert.match(guide, /\.method h3\s*\{[^}]*color:\s*#46504a/);
  assert.match(pages[0], /Design-stage example on pages 2–7[\s\S]*worksheet on pages 8–11/);
  assert.doesNotMatch(guide, /Fields contain no submitted data/);
  assert.match(pages[1], /Design stage · Current operating model/);
  assert.match(pages[3], /<h2>What can we do about it\?<\/h2>[\s\S]*?Methodology/);
  assert.match(pages[4], /Operating assumption\.[\s\S]*?<div class="model columns">/);
  assert.match(pages[4], /Updated threats · Option 01[\s\S]*?O · Ownership misalignment eliminated[\s\S]*?P · Priorities conflict eliminated[\s\S]*?C · Context loss[\s\S]*?E · Expertise gaps/);
  assert.match(pages[5], /<h2>Security control over tech empowerment<\/h2>/);
  assert.match(pages[5], /Operating assumption\.[\s\S]*?<div class="model columns">/);
  assert.match(pages[4], /class="threat eliminated"><strong>O · Ownership misalignment eliminated/);
  assert.match(pages[4], /class="threat eliminated"><strong>P · Priorities conflict eliminated/);
  assert.match(pages[4], /class="threat minor"><strong>C · Context loss · Minor threat/);
  assert.match(pages[2], /class="threat current"><strong>O · Ownership\.<\/strong>/);
  assert.match(pages[2], /class="threat current"><strong>P · Priorities\.<\/strong>/);
  assert.match(guide, /\.threat\.current\s*\{[^}]*background:\s*#fceeee;[^}]*border-color:\s*#c64b48/);
  assert.match(pages[4], /class="threat minor"><strong>E · Expertise gaps · Minor threat/);
  assert.match(guide, /\.threat\.eliminated\s*\{[^}]*background:\s*#f0f1f0/);
  assert.match(guide, /\.threat\.minor\s*\{[^}]*background:\s*#fbf7eb/);
  assert.match(pages[5], /Updated threats · Option 02[\s\S]*?O · Ownership misalignment reduced[\s\S]*?P · Priorities conflict mitigated[\s\S]*?S · Structural overhead · Significant new threat/);
  assert.match(pages[5], /class="threat new"><strong>S · Structural overhead · Significant new threat\.<\/strong>/);
  assert.match(guide, /\.threat\.new\s*\{[^}]*background:\s*#fceeee/);
  assert.match(pages[5], /class="threat mitigated"><strong>O · Ownership misalignment reduced/);
  assert.match(pages[5], /class="threat mitigated"><strong>P · Priorities conflict mitigated/);
  assert.match(guide, /\.threat\.mitigated\s*\{[^}]*background:\s*#fbf7eb/);
  assert.match(pages[6], /Illustrative|illustrative/);
  assert.match(pages[6], /findings requiring an architectural change to mitigate per comparable penetration test/);
  assert.match(pages[6], /average days from design review submission to code build start/);
  for (const [index, page] of pages.entries()) {
    assert.ok(page.includes(`${String(index + 1).padStart(2, '0')} / 11`));
    if (index >= 7) assert.match(page, /YOUR WORKSHEET/);
  }
  assert.match(guide, /class="gap-visual" role="img" aria-label="Delivery: the CTO is accountable/);
  assert.match(guide, /class="gap-org gap-org--technology"><span class="gap-org-title">Technology<\/span><span class="gap-head">CTO<\/span><span class="gap-head">Application team<\/span>/);
  assert.match(guide, /class="gap-org"><span class="gap-org-title">Security<\/span><span class="gap-head">CISO<\/span>/);
  assert.equal((guide.match(/<h3>1 · CTO<\/h3>/g) || []).length, 3);
  assert.equal((guide.match(/<h3>3 · CISO<\/h3>/g) || []).length, 3);
  assert.doesNotMatch(guide, /technology leadership|security leadership/i);
  assert.match(guide, /\.gap-org\s*\{[^}]*border:/);
  assert.doesNotMatch(guide, /Bottlenecks are one form of structural overhead/);
  assert.doesNotMatch(guide, /Not specified:<\/strong> the application team's decision/);
  const baseline = guide.split('Design stage · Current operating model')[1].split('<div class="model columns">');
  assert.match(baseline[0], /Technology conducts an internal architecture review separately from the security review/);
  assert.match(baseline[0], /Security cannot stop a project or prevent access to production resources/);
  const pdf = fs.readFileSync(path.join(__dirname, '..', 'downloads', 'otm-guide.pdf')).toString('latin1');
  assert.equal((pdf.match(/\/FT \/Tx/g) || []).length, 16);
  for (const field of ['q1_scope', 'q2_ownership_priorities', 'q3_options', 'q4_review']) {
    assert.ok(guide.includes(`data-field="${field}"`), `Guide is missing field ${field}`);
  }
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
  assert.match(sitemap, /<loc>https:\/\/sectechconsulting\.com\/cybersecurity\/byteclub<\/loc>/);
  assert.doesNotMatch(sitemap, /<loc>https:\/\/sectechconsulting\.com\/blog\/?<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/sectechconsulting\.com\/blog\/ai-security-workshop<\/loc>/);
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

test('company URLs use sectechconsulting.com; only partner store links use cybersecgames.com', () => {
  const files = ['index.html', 'robots.txt', 'sitemap.xml',
    ...['blog', 'games', 'guides', 'services', 'singlepage'].flatMap(htmlFiles),
    'games/ai-neural-network/marketing.json', 'games/cybersecurity/marketing.json'];
  for (const file of files) {
    // Allow the distribution partner's product links and homepage logo link.
    const content = read(file).replace(/https:\/\/cybersecgames\.com\/products\/|<a href="https:\/\/cybersecgames\.com" target="_blank"/g, '');
    assert.doesNotMatch(content, /cybersecgames\.com/i, file);
  }
});

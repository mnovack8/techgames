const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const sharedHeader = require('../shared-header');
const sharedFooter = require('../shared-footer');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function htmlFiles(dir) {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(file);
    return file.endsWith('.html') ? [file] : [];
  });
}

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
  assert.match(hero, /We help security leaders connect well-intentioned teams across organizational divides to balance protection and progress toward shared business goals<\/h2>/);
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
  assert.match(section, /SecTech Consulting helps security leaders embed security and risk reduction into how the technology organization operates\./);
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
  assert.match(cta, /<a href="\/contact">Talk with SecTech Consulting<\/a>/);
  assert.match(cta, /<a class="capability-guide-button" href="\/downloads\/security-adoption\.pdf" download>Get Security Adoption Guide<\/a>/);
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'downloads', 'security-adoption.pdf')));
  assert.doesNotMatch(cta, /<form|type="email"/);
});

test('contact page uses service styling while retaining the contact form', () => {
  const page = read('singlepage/contact.html');
  assert.match(page, /<link rel="stylesheet" href="\/offerings\.css">/);
  assert.match(page, /<section class="offering-hero">/);
  assert.match(page, /<h1>Let's move security and technology forward together\.<\/h1>/);
  assert.match(page, /<form class="contact-form" id="contact-form">/);
  for (const field of ['name', 'email', 'message']) {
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
  assert.match(page, /OTM evaluates the current operating model to identify systemic risks and define appropriate mitigations, with the goal of reducing risk to a tolerable level/);
  assert.match(page, /OTM aligns incentives so teams reduce cyber risk and engage security expertise as they work\./);
  assert.match(page, /What security outcomes follow when teams do exactly what the system rewards\?/);
  assert.match(page, /Organizational Threat Modeling \(OTM\) applies threat modeling to the way your organization works\. It helps you identify and address systemic risks across people, processes, and tools so security and delivery can move forward together\./);
  assert.match(page, /Threat modeling<\/strong> is a structured process for understanding a system, identifying what can go wrong, and deciding how to address the risks\./);
  assert.match(page, /Conway's Law<\/strong> observes that organizations design systems that reflect their communication structures\./);
  const threatDefinition = page.indexOf('<strong>Threat modeling</strong>');
  const conwayDefinition = page.indexOf("<strong>Conway's Law</strong>");
  const principle = page.indexOf('<strong>Core principle of Organizational Threat Modeling:</strong>');
  assert.ok(threatDefinition >= 0 && threatDefinition < conwayDefinition && conwayDefinition < principle);
  assert.match(page, /Threat Modeling \+ Conway's Law = Organizational Threat Modeling/);
  assert.doesNotMatch(page, /Novack's Hypothesis/);
  const howItWorks = page.match(/<h2>How it works<\/h2>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(howItWorks);
  assert.match(howItWorks, /Four questions guide the process, illustrated below with a simplified Design-stage example\./);
  assert.doesNotMatch(page, /Start with a business objective/);
  assert.match(howItWorks, /^\s*<p>Align delivery and risk reduction to lower risk and speed up delivery\. It does not need to be a trade-off\./);
  const questions = [
    'What are we working on?',
    'What can go wrong?',
    'What can we do about it?',
    'How do we know we are doing a good job?'
  ];
  const questionPositions = questions.map((question, index) => howItWorks.indexOf(`<h3>${index + 1}. ${question}</h3>`));
  assert.ok(questionPositions.every(position => position >= 0));
  assert.deepEqual(questionPositions, [...questionPositions].sort((a, b) => a - b));
  assert.match(howItWorks, /Identify a measurable, observable risk reduction outcome and establish a baseline\. Make the change identified in the threat model, then measure again to assess its effect\./);
  assert.match(howItWorks, /<table class="otm-legend">[\s\S]*?Green: tech delivery[\s\S]*?Yellow: risk reduction[\s\S]*?A: Accountable[\s\S]*?R: Responsible[\s\S]*?C: Consulted[\s\S]*?D: Decision authority[\s\S]*?<\/table>/);
  assert.match(howItWorks, /D: Decision authority<\/th><td>Makes the stated judgment call<\/td>[\s\S]*?otm-sketch-role--delivery"><b>D<\/b>[\s\S]*?otm-sketch-role--risk"><b>D<\/b>/);
  assert.match(howItWorks, /A decision marked with both green and yellow applies to delivery and risk reduction\./);
  assert.match(howItWorks, /otm-sketch-role--delivery/);
  assert.match(howItWorks, /otm-sketch-role--risk/);
  assert.match(howItWorks, /Security is accountable for risk reduction, but technology controls implementation\./);
  assert.match(howItWorks, /class="otm-raci-gap" role="img"/);
  const steps = [...howItWorks.matchAll(/<article class="offering-outcome">([\s\S]*?)<\/article>/g)].map(match => match[1]);
  assert.equal(steps.length, 4);
  const firstStepDescription = steps[0].split('<figure')[0];
  assert.match(firstStepDescription, /each stage of your technology lifecycle/);
  assert.match(firstStepDescription, /Whether building standard web applications or AI agents, use the lifecycle stages that make sense for your organization/);
  assert.match(firstStepDescription, /diagram stakeholders within their organizational boundaries/);
  assert.match(firstStepDescription, /processes, tools, and handoffs connecting them/);
  assert.match(firstStepDescription, /technology delivery and risk reduction/);
  assert.match(firstStepDescription, /responsible, accountable, consulted, and informed \(RACI\)/);
  assert.match(firstStepDescription, /decision authority \(D\)/);
  assert.match(firstStepDescription, /Multiple stakeholders can have decision authority; specify each person's judgment call/);
  assert.doesNotMatch(firstStepDescription, /example/i);
  assert.match(howItWorks, /How to read the example diagrams \(a subset of RACID roles\)/);
  for (const [index, caption] of ['Current operating model', 'Threat identified', 'Proposed mitigation', 'Measure the result'].entries()) {
    assert.match(steps[index], /<figure class="otm-sketch/);
    assert.ok(steps[index].includes(index === 2 ? 'Option 1: Tech Empowerment Over Security Control' : `Design stage · ${caption}`));
  }
  for (const step of [steps[0], steps[2]]) {
    assert.match(step, /<strong>Technology<\/strong>/);
    assert.match(step, /<strong>Security<\/strong>/);
    assert.match(step, /Process:/);
    assert.match(step, /Tool:/);
    assert.match(step, /<strong>2\. Application team<\/strong>/);
  }
  assert.match(steps[0], /<strong>Technology<\/strong>[\s\S]*?<span class="otm-sketch-internal-process">Internal process: architecture review <small>Stakeholder: 2<\/small><\/span>\s*<\/div>\s*<div class="otm-sketch-links">/);
  assert.doesNotMatch(steps[2], /Internal process: architecture review/);
  assert.match(steps[0], /Process: security review/);
  assert.doesNotMatch(steps[1], /otm-sketch-map/);
  assert.match(steps[2], /Process: shared design review/);
  assert.match(steps[1], />Security leadership</);
  assert.match(steps[1], /O · Ownership:/);
  assert.match(steps[2], /Option 2: Security Control Over Tech Empowerment/);
  assert.match(steps[2], /security should be willing to empower it to operate more freely/);
  assert.match(steps[2], /This reduces risk, but adds organizational friction\./);
  assert.match(steps[2], /<p class="otm-sketch-threat otm-sketch-threat--resolved"><strong>O · Ownership misalignment eliminated:/);
  assert.match(steps[2], /Items labeled <strong>Changed<\/strong> differ from the current operating model/);
  assert.match(steps[2], /Option 1:(?:(?!<\/figure>)[\s\S])*E · Expertise gaps:/);
  assert.match(steps[2], /Option 1:(?:(?!<\/figure>)[\s\S])*Process: advanced security training/);
  assert.match(steps[2], /O · Ownership misalignment reduced:/);
  assert.match(steps[1], /P · Priorities:<\/strong> Technology leadership is accountable for delivery, not risk reduction\. When the application team must choose between the two, its incentives favor delivery\./);
  assert.match(steps[2], /Option 1:(?:(?!<\/figure>)[\s\S])*P · Priorities conflict eliminated:/);
  assert.match(steps[2], /Option 2:(?:(?!<\/figure>)[\s\S])*Process: advanced security training(?:(?!<\/figure>)[\s\S])*P · Priorities conflict mitigated:/);
  assert.match(steps[2], /S · Structural overhead increased:<\/strong> Waiting for a security architect's permit can create a bottleneck/);
  assert.match(steps[2], /Security remains accountable for organization-wide security by providing guidance, tools, and support\./);
  assert.match(steps[3], /average days from project submission to code build start\. Lower is better\./);
  const mitigations = [...steps[2].matchAll(/<figure class="otm-sketch otm-sketch--improved">([\s\S]*?)<\/figure>/g)].map(match => match[1]);
  assert.equal(mitigations.length, 2);
  assert.ok(mitigations.every(option => /Not specified in this option: the application team's decision/.test(option)));
  assert.doesNotMatch(mitigations[1], /the security architect's role/);
  assert.match(mitigations[0], /Option 1: Tech Empowerment/);
  assert.match(mitigations[0], /the application team may consult a security architect, but a security review is not required/);
  assert.match(mitigations[0], /Process: optional shared design review/);
  assert.match(mitigations[0], /less friction from security, but requires technology to take greater accountability/);
  assert.match(mitigations[0], /<span class="otm-change"><svg[^>]*>[\s\S]*?<\/svg>Tool: existing change inventory \(security use\) <em class="otm-change-label">Changed<\/em><small>Stakeholders: 2 maintains; 4 uses<\/small><\/span>/);
  assert.match(mitigations[0], /C · Context loss:<\/strong> Security may have less visibility into what technology is building\. <strong>Mitigation:<\/strong> Security uses the existing high-level inventory of changes maintained by technology, which it did not previously use\./);
  assert.match(mitigations[1], /Option 2: Security Control/);
  assert.match(mitigations[1], /Process: shared design review and escalation/);
  assert.match(mitigations[1], /The CISO remains accountable for risk reduction/);
  assert.match(mitigations[1], /security architect decides whether to issue a permit to build; without it, the infrastructure team does not create resources for the application team/);
  assert.match(mitigations[1], /mitigation commitments and an escalation path/);
  const current = steps[0].match(/<figure class="otm-sketch">([\s\S]*?)<\/figure>/)?.[1];
  assert.ok(current);
  assert.match(current, /Security cannot stop a project or prevent access to production resources\. It can raise a risk, agree on a remediation date with technology, follow up, and escalate if needed\./);
  for (const diagram of [current, ...mitigations]) {
    for (const tool of ['engineering backlog', 'risk backlog']) {
      assert.match(diagram, new RegExp(`<span><svg[^>]*>[\\s\\S]*?<\\/svg>Tool: ${tool} <small>Stakeholders: 2, 4<\\/small><\\/span>`));
    }
    assert.doesNotMatch(diagram, /Tool: (?:findings backlog|shared risk backlog)/);
  }
  const stakeholder = (diagram, name) => {
    const groups = [...diagram.matchAll(/<div class="otm-stakeholder">\s*<strong>(\d)\. ([^<]+)<\/strong>([\s\S]*?)<\/div>/g)];
    const matches = groups.filter(group => group[2] === name);
    assert.equal(matches.length, 1, `${name} should appear once per diagram`);
    const expected = { 'Technology leadership': '1', CTO: '1', 'Application team': '2', 'Security leadership': '3', CISO: '3', 'Security architect': '4', 'Infrastructure team': '5' };
    assert.equal(matches[0][1], expected[name], `${name} has the correct stakeholder number`);
    return matches[0][3];
  };
  for (const [index, diagram] of [current, ...mitigations].entries()) {
    const tech = stakeholder(diagram, index === 2 ? 'CTO' : 'Technology leadership');
    const app = stakeholder(diagram, 'Application team');
    const security = stakeholder(diagram, index === 2 ? 'CISO' : 'Security leadership');
    assert.match(tech, /otm-sketch-role--delivery"><b>A<\/b> Delivery/);
    assert.match(tech, /otm-sketch-role--delivery"><b>D<\/b> Sets delivery priorities/);
    assert.match(app, /otm-sketch-role--delivery"><b>R<\/b> Delivery/);
    assert.match(app, /otm-sketch-role--risk(?: otm-change)?"><b>R<\/b> Risk reduction/);
    assert.match(security, /otm-sketch-role--risk(?: otm-change)?"><b>A<\/b>/);
    assert.match(security, /otm-sketch-role--risk(?: otm-change)?"><b>D<\/b>/);
  }
  assert.match(stakeholder(current, 'Application team'), /otm-sketch-role--delivery"><b aria-label="Decision authority: delivery">D<\/b><\/span><span class="otm-sketch-role otm-sketch-role--risk"><b aria-label="Decision authority: risk reduction">D<\/b><\/span> Chooses which findings to fix and when to fit the work alongside business deliverables/);
  assert.match(stakeholder(current, 'Security leadership'), /<b>D<\/b> Decides whether to approve risk exceptions/);
  assert.match(stakeholder(current, 'Security architect'), /<b>R<\/b> Conducts security review/);
  assert.match(stakeholder(mitigations[0], 'Technology leadership'), /otm-sketch-role--risk otm-change"><b>A<\/b> Application risk reduction/);
  assert.match(stakeholder(mitigations[0], 'Technology leadership'), /<b>D<\/b> Chooses application risk treatment within guardrails/);
  assert.match(stakeholder(mitigations[0], 'Security leadership'), /otm-sketch-role--risk otm-change"><b>A<\/b> Organization-wide risk reduction/);
  assert.match(stakeholder(mitigations[0], 'Security leadership'), /<b>D<\/b> Sets risk tolerance and minimum security requirements by application category/);
  assert.match(stakeholder(mitigations[0], 'Security architect'), /otm-sketch-role--risk otm-change"><b>C<\/b> Provides expertise when requested/);
  assert.doesNotMatch(stakeholder(mitigations[0], 'Security architect'), /<b>R<\/b>/);
  assert.match(stakeholder(mitigations[1], 'CISO'), /otm-sketch-role--risk"><b>D<\/b> Decides whether to approve risk exceptions/);
  assert.match(stakeholder(mitigations[1], 'CISO'), /otm-change"><b>D<\/b> Requires risk treatment <em class="otm-change-label">Changed<\/em>/);
  assert.match(stakeholder(mitigations[1], 'Security architect'), /otm-sketch-role--risk"><b>R<\/b> Conducts security review/);
  assert.match(stakeholder(mitigations[1], 'Security architect'), /<b>D<\/b> Issues or withholds the permit to build/);
  assert.match(stakeholder(mitigations[1], 'Infrastructure team'), /Creates application resources only after a permit is issued/);
  assert.doesNotMatch(stakeholder(mitigations[1], 'Infrastructure team'), /Process: permit to build/);
  assert.match(mitigations[1], /<strong>1\. CTO<\/strong>[\s\S]*?<\/div>\s*<div class="otm-team-group" role="group" aria-label="Application and infrastructure teams report to the CTO">[\s\S]*?<strong>2\. Application team<\/strong>[\s\S]*?<div class="otm-team-divider otm-change"><svg aria-hidden="true" viewBox="0 0 32 32" focusable="false">[\s\S]*?<\/svg>Process: permit to build[\s\S]*?Stakeholders: 2, 5<\/small><\/div>[\s\S]*?<strong>5\. Infrastructure team<\/strong>/);
  assert.match(mitigations[1], /<div class="otm-sketch-links">\s*<span class="otm-change"><svg[^>]*>[\s\S]*?<\/svg>Process: permit to build <em class="otm-change-label">Changed<\/em><small>Stakeholders: 5, 4<\/small>/);
  assert.match(current, /Process: security review <small>Stakeholders: 2, 4<\/small>/);
  assert.match(mitigations[0], /Process: optional shared design review <em class="otm-change-label">Changed<\/em><small>Stakeholders: 2, 4<\/small>/);
  assert.match(mitigations[1], /Process: shared design review and escalation <em class="otm-change-label">Changed<\/em><small>Stakeholders: 2, 4; 3 for escalation<\/small>/);
  for (const option of mitigations) {
    assert.match(option, /Process: advanced security training <em class="otm-change-label">Changed<\/em><small>Stakeholder: 2 \(learners\)<\/small>/);
  }
  assert.match(read('offerings.css'), /\.otm-team-divider\s*\{[^}]*border-top:\s*2px dotted/);
  assert.match(read('offerings.css'), /\.otm-team-divider small\s*\{[^}]*font-weight:\s*400/);
  for (const [index, option] of mitigations.entries()) {
    assert.equal((option.match(/class="otm-change-label">Changed<\/em>/g) || []).length, 8);
    assert.doesNotMatch(stakeholder(option, index === 0 ? 'Technology leadership' : 'CTO'), /otm-sketch-role--delivery otm-change/);
  }
  assert.match(steps[2], /The right mitigation depends on your organization\. More autonomy and less security friction require more accountability for risk reduction from technology, so stakeholders choose the balance\./);
  assert.match(steps[3], /Risk reduction \(illustrative\):/);
  const measured = [...steps[3].matchAll(/<div(?: class="otm-measure--(down|up)")?><strong>([^<]+)<\/strong><span class="otm-sketch-measurement-value">(\d+)<\/span>/g)].map(match => `${match[2]}=${match[3]}${match[1] ? ` ${match[1]}` : ''}`);
  assert.deepEqual(measured, ['Baseline=10', 'Option 1: Tech Empowerment=6 down', 'Option 2: Security Control=4 down', 'Baseline=20', 'Option 1: Tech Empowerment=8 down', 'Option 2: Security Control=30 up']);
  const threatBox = howItWorks.match(/<h3>2\. What can go wrong\?<\/h3>([\s\S]*?)<\/article>/)?.[1];
  assert.ok(threatBox);
  assert.match(threatBox, /SCOPE, a proposed threat taxonomy similar to STRIDE, to identify organizational threats/);
  assert.match(threatBox, /Are the costs of handoffs, approvals, or bottlenecks worth their benefits\?/);
  const categories = [...threatBox.matchAll(/<th scope="row"><strong class="otm-scope-initial">([A-Z])<\/strong>([^<]+)<\/th><td>/g)]
    .map(([, letter, rest]) => letter + rest);
  assert.deepEqual(categories, ['Structural overhead', 'Context loss', 'Ownership', 'Priorities', 'Expertise gaps']);
  assert.doesNotMatch(howItWorks, /BASICS|A · Authority misalignment|I · Incentive conflict|B · Bottlenecks|S · Skill gap/);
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
  assert.match(page, /<a class="capability-guide-button" href="\/downloads\/otm-guide\.pdf" download>Download the OTM Guide \(PDF\)<\/a>/);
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
  assert.match(page, /<a href="\/contact">Talk with SecTech Consulting<\/a>/);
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
  assert.match(sitemap, /<loc>https:\/\/sectechconsulting\.com\/cybersecurity<\/loc>/);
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

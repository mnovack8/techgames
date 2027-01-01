'use strict';

const fs = require('fs');
const path = require('path');

const marker = '<!-- SHARED_HEADER -->';
const pages = new Map([
  ['index.html', 'HOME'],
  ['singlepage/about.html', 'ABOUT'],
  ['singlepage/buy-now.html', 'BUY_NOW'],
  ['singlepage/contact.html', 'CONTACT'],
  ['services/security-culture-events.html', 'CULTURE'],
  ['services/organization-threat-modeling.html', 'THREAT'],
  ['services/adopt-security-capability.html', 'CAPABILITY'],
  ['games/ai-neural-network/fuzznet.html', 'FUZZNET'],
  ['games/cybersecurity/byteclub.html', 'BYTECLUB'],
]);

function inject(filePath, data) {
  const page = pages.get(path.relative(__dirname, filePath).split(path.sep).join('/'));
  if (!page) return data;

  const html = data.toString('utf8');
  if (html.split(marker).length !== 2) {
    throw new Error(`Expected one shared header marker in ${filePath}`);
  }
  const template = fs.readFileSync(path.join(__dirname, 'shared-header.html'), 'utf8');
  const servicePage = ['CULTURE', 'THREAT', 'CAPABILITY'].includes(page);
  const header = template.replace(/\{\{([A-Z_]+)\}\}/g, (_, key) => {
    if (key === 'SERVICES_ACTIVE') return servicePage ? ' active' : '';
    if (key === 'CONTACT_ACTIVE_CLASS') return page === 'CONTACT' ? ' active' : '';
    if (key === 'CONTACT_ACTIVE_CURRENT') return page === 'CONTACT' ? ' aria-current="page"' : '';
    if (key === `${page}_ACTIVE`) return ' class="active" aria-current="page"';
    return '';
  });
  return html.replace(marker, () => header.trimEnd());
}

module.exports = { inject };

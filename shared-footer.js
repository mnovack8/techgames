'use strict';

const fs = require('fs');
const path = require('path');

const marker = '<!-- SHARED_FOOTER -->';

function inject(filePath, data) {
  if (path.extname(filePath).toLowerCase() !== '.html') return data;
  const html = data.toString('utf8');
  if (!html.includes(marker)) return data;
  if (html.split(marker).length !== 2) {
    throw new Error(`Expected one shared footer marker in ${filePath}`);
  }
  const template = fs.readFileSync(path.join(__dirname, 'shared-footer.html'), 'utf8');
  const footer = template.replace('{{YEAR}}', String(new Date().getFullYear()));
  return html.replace(marker, () => footer.trimEnd());
}

module.exports = { inject };

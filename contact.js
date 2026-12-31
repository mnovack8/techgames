'use strict';

const FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSeHU1MYnAFXr4JGpwvrJPsLI77sfccpLahXhXU2rwDx0FgGFQ/formResponse';
const SERVICES = new Set([
  'Build security culture',
  'Organizational threat modeling',
  'Adopt Security Capability',
]);
const SOURCES = new Set(['Direct reach out', 'Content download']);
const MAX_BODY_BYTES = 40000;

function respond(res, status, message) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify({ message }));
}

function handleContact(req, res) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
    return respond(res, 415, 'Expected JSON.');
  }

  let bytes = 0;
  let body = '';
  let tooLarge = false;
  req.setEncoding('utf8');
  req.on('data', chunk => {
    bytes += Buffer.byteLength(chunk);
    if (bytes > MAX_BODY_BYTES) {
      tooLarge = true;
      body = '';
    } else if (!tooLarge) {
      body += chunk;
    }
  });
  req.on('error', err => {
    console.error('[contact] Request error:', err.message);
    if (!res.headersSent) respond(res, 400, 'Could not read the request.');
  });
  req.on('end', async () => {
    if (tooLarge) return respond(res, 413, 'Message is too large.');
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      return respond(res, 400, 'Invalid request.');
    }
    if (!data || typeof data !== 'object' ||
        typeof data.name !== 'string' || !data.name.trim() || data.name.length > 200 ||
        typeof data.email !== 'string' || data.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim()) ||
        typeof data.message !== 'string' || !data.message.trim() || data.message.length > 8000 ||
        !SERVICES.has(data.service) ||
        (data.source !== undefined && !SOURCES.has(data.source))) {
      return respond(res, 400, 'Please provide a name, valid email, message, and service.');
    }

    const form = new URLSearchParams({
      'entry.824286175': data.name.trim(),
      'entry.795394669': data.email.trim(),
      'entry.1604829625': data.message.trim(),
      'entry.1622269588': data.service,
      'entry.1981419703': data.source || 'Direct reach out',
    });
    try {
      const response = await fetch(FORM_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
        signal: AbortSignal.timeout(10000),
      });
      const result = await response.text();
      if (!response.ok || !result.includes('Your response has been recorded')) {
        console.error('[contact] Google Form did not confirm submission:', response.status);
        return respond(res, 502, 'We could not confirm your message was received. Please try again.');
      }
      return respond(res, 200, 'Message submitted.');
    } catch (err) {
      console.error('[contact] Google Form request failed:', err.message);
      return respond(res, 502, 'We could not confirm your message was received. Please try again.');
    }
  });
}

module.exports = { handleContact };

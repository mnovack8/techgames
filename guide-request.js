(function(root, initialize) {
  if (typeof module === 'object' && module.exports) {
    module.exports = initialize;
  } else {
    initialize(root.document, root.fetch.bind(root), root.console);
  }
})(typeof window === 'undefined' ? globalThis : window, function(document, fetch, console) {
  'use strict';

  var triggers = document.querySelectorAll('[data-guide-request]');
  if (!triggers.length) return;

  var dialog = document.createElement('dialog');
  dialog.className = 'guide-request-dialog';
  dialog.setAttribute('aria-labelledby', 'guide-request-title');
  dialog.setAttribute('aria-describedby', 'guide-request-description');
  dialog.innerHTML = [
    '<div class="guide-request-content">',
    '<button class="guide-request-close" type="button" aria-label="Close guide request">&times;</button>',
    '<h2 id="guide-request-title"></h2>',
    '<p id="guide-request-description">Enter your name and email. The guide will download after you submit your request.</p>',
    '<form>',
    '<div class="guide-request-field"><label for="guide-request-name">Name</label>',
    '<input id="guide-request-name" name="name" type="text" autocomplete="name" maxlength="200" required autofocus></div>',
    '<div class="guide-request-field"><label for="guide-request-email">Email</label>',
    '<input id="guide-request-email" name="email" type="email" autocomplete="email" maxlength="254" required></div>',
    '<label class="guide-request-consent"><input name="consent" type="checkbox" required>',
    '<span>I give SecTech Consulting permission to contact me about its services and offerings.</span></label>',
    '<button class="guide-request-submit" type="submit">Submit and Download Guide</button>',
    '<p class="guide-request-status" role="status" aria-live="polite"></p>',
    '</form></div>'
  ].join('');
  document.body.appendChild(dialog);

  var closeButton = dialog.querySelector('.guide-request-close');
  var title = dialog.querySelector('#guide-request-title');
  var form = dialog.querySelector('form');
  var status = dialog.querySelector('.guide-request-status');
  var submitButton = form.querySelector('[type="submit"]');
  var currentTrigger;

  closeButton.addEventListener('click', function() {
    dialog.close();
  });

  triggers.forEach(function(trigger) {
    trigger.addEventListener('click', function() {
      currentTrigger = trigger;
      title.textContent = trigger.getAttribute('data-guide-title');
      form.reset();
      status.textContent = '';
      status.className = 'guide-request-status';
      submitButton.disabled = false;
      submitButton.textContent = 'Submit and Download Guide';
      dialog.showModal();
    });
  });

  form.addEventListener('submit', function(event) {
    event.preventDefault();
    var body = {
      name: form.elements.name.value,
      email: form.elements.email.value,
      message: currentTrigger.getAttribute('data-guide-message'),
      service: currentTrigger.getAttribute('data-guide-service'),
      source: currentTrigger.getAttribute('data-guide-source')
    };

    submitButton.disabled = true;
    submitButton.textContent = 'Submitting…';
    status.textContent = '';
    status.className = 'guide-request-status';

    fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function(response) {
      if (!response.ok) throw new Error('Guide request failed');
      submitButton.disabled = false;
      submitButton.textContent = 'Submit and Download Guide';
      dialog.close();
      var download = document.createElement('a');
      download.href = currentTrigger.getAttribute('data-guide-file');
      download.download = '';
      download.hidden = true;
      document.body.appendChild(download);
      download.click();
      download.remove();
    }).catch(function(error) {
      console.error('Unable to submit the guide request:', error);
      submitButton.disabled = false;
      submitButton.textContent = 'Submit and Download Guide';
      status.textContent = 'We could not confirm your request was received. Please try again.';
      status.className = 'guide-request-status error';
    });
  });
});

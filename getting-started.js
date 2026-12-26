(function() {
  var form = document.getElementById('getting-started-form');
  if (!form) return;

  var offerings = {
    people: {
      name: 'Security Culture Events',
      description: 'Build trust and shared understanding between security and technology teams.',
      href: '/offerings/security-culture-events.html'
    },
    process: {
      name: 'Organization Threat Modeling',
      description: 'Explore why risk goes unaddressed and identify strategic next steps.',
      href: '/offerings/organization-threat-modeling.html'
    },
    tools: {
      name: 'Adopt Security Capability',
      description: 'Build buy-in and a shared path to a specific security goal.',
      href: '/offerings/adopt-security-capability.html'
    }
  };
  var result = document.getElementById('assessment-result');
  var link = document.getElementById('assessment-offering-link');
  var mixedLinks = document.getElementById('assessment-mixed-links');
  var questions = ['challenge', 'help', 'priority'];

  form.querySelectorAll('.assessment-options input').forEach(function(input) {
    input.disabled = false;
  });

  function answer(name) {
    var selected = form.querySelector('input[name="' + name + '"]:checked');
    return selected ? selected.value : null;
  }

  function update() {
    var answers = questions.map(answer);
    var complete = answers.every(function(value) { return value !== null; });
    var selected = complete && answers.find(function(value) {
      return answers.filter(function(other) { return other === value; }).length >= 2;
    });
    var offering = selected && offerings[selected];
    mixedLinks.hidden = true;
    if (offering) {
      result.textContent = 'Suggested starting point: ' + offering.name + '. ' + offering.description;
      link.textContent = 'Explore ' + offering.name + ' \u2192';
      link.href = offering.href;
      link.hidden = false;
    } else {
      result.textContent = complete
        ? 'Your answers point to a mix of needs. Explore all three offerings to see how they can help.'
        : 'Complete step 1 to see your suggested starting point.';
      link.hidden = true;
      link.removeAttribute('href');
      link.textContent = '';
      mixedLinks.hidden = !complete;
    }
  }

  form.addEventListener('change', function(event) {
    if (questions.indexOf(event.target.name) !== -1) update();
  });
  form.addEventListener('submit', function(event) { event.preventDefault(); });
})();

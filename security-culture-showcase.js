(function() {
  var COMMUNITY_IMAGES = [
    '/images/homepage/community-1.jpeg',
    '/images/homepage/community-2.jpeg',
    '/images/homepage/community-3.jpeg',
    '/images/homepage/community-4.jpeg',
    '/images/homepage/community-5.jpeg',
    '/images/homepage/community-6.jpeg',
    '/images/homepage/community-7.jpeg',
    '/images/homepage/community-8.jpeg',
    '/images/homepage/community-9.jpg',
    '/images/homepage/community-10.jpeg',
    '/images/homepage/community-11.jpeg',
    '/images/homepage/community-12.jpg',
    '/images/homepage/community-13.jpg',
    '/images/homepage/community-14.jpg',
    '/images/homepage/community-15.jpeg',
    '/images/homepage/community-16.jpeg',
    '/images/homepage/community-17.jpeg',
    '/images/homepage/community-18.jpg',
    '/images/homepage/community-19.jpg',
    '/images/homepage/community-20.jpg'
  ];

  var showcase = document.querySelector('.community-showcase');
  if (!showcase) return;
  var heroBox = showcase.querySelector('.community-hero');
  var heroLayers = Array.prototype.slice.call(showcase.querySelectorAll('.community-hero-layer'));
  var smallRow = showcase.querySelector('.community-small-row');
  var track = showcase.querySelector('.community-small-track');
  if (!heroBox || heroLayers.length < 2 || !smallRow || !track) return;

  var ROTATE_MS = 1500;
  var TRANSITION_MS = 600;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function slotCount() {
    return window.matchMedia('(max-width: 600px)').matches ? 2 : 3;
  }

  function isWide() {
    return window.matchMedia('(min-width: 601px)').matches;
  }

  function layoutVertical() {
    var heroHeight = heroBox.getBoundingClientRect().height;
    if (!heroHeight) return;
    smallRow.style.height = heroHeight + 'px';
    var slotHeight = heroHeight / currentSlots;
    track.style.height = (slotHeight * track.children.length) + 'px';
    track.style.transform = 'translateY(' + (-slotHeight) + 'px)';
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  var pool = shuffle(COMMUNITY_IMAGES);
  var poolPtr = 0;
  function nextImage() {
    var img = pool[poolPtr % pool.length];
    poolPtr++;
    return img;
  }

  var currentSlots = slotCount();
  var heroSrc = nextImage();
  var smallSrcs = [];
  for (var i = 0; i < currentSlots; i++) smallSrcs.push(nextImage());
  var incomingSrc = nextImage();
  var activeLayer = 0;

  function renderTrack() {
    track.style.transition = 'none';
    track.className = 'community-small-track slots-' + currentSlots;
    track.innerHTML = '';
    [incomingSrc].concat(smallSrcs).forEach(function(src) {
      var cell = document.createElement('div');
      cell.className = 'community-small';
      var card = document.createElement('div');
      card.className = 'community-small-card';
      var img = document.createElement('img');
      img.src = src;
      img.alt = 'Security and technology teams at a SecTech Consulting culture event';
      img.loading = 'lazy';
      card.appendChild(img);
      cell.appendChild(card);
      track.appendChild(cell);
    });
    if (isWide()) {
      track.style.width = '';
      layoutVertical();
    } else {
      smallRow.style.height = '';
      track.style.height = '';
      track.style.transform = '';
    }
    void track.offsetWidth;
    track.style.transition = '';
  }

  function cycle() {
    var newSlots = slotCount();
    if (newSlots !== currentSlots) {
      currentSlots = newSlots;
      while (smallSrcs.length < currentSlots) smallSrcs.push(nextImage());
      while (smallSrcs.length > currentSlots) smallSrcs.pop();
      renderTrack();
      return;
    }

    var promoted = smallSrcs[smallSrcs.length - 1];
    var newLayerIdx = 1 - activeLayer;
    var newLayer = heroLayers[newLayerIdx];
    var oldLayer = heroLayers[activeLayer];
    newLayer.src = promoted;
    void newLayer.offsetWidth;
    newLayer.classList.add('is-active');
    oldLayer.classList.remove('is-active');
    activeLayer = newLayerIdx;

    if (isWide()) {
      track.style.transform = 'translateY(0px)';
    } else {
      track.classList.add('is-shifting');
    }

    setTimeout(function() {
      smallSrcs = [incomingSrc].concat(smallSrcs.slice(0, smallSrcs.length - 1));
      incomingSrc = nextImage();
      renderTrack();
    }, TRANSITION_MS);
  }

  heroLayers[0].src = heroSrc;
  heroLayers[0].classList.add('is-active');
  renderTrack();
  if (!reduceMotion) setInterval(cycle, ROTATE_MS);

  var resizeTimer;
  window.addEventListener('resize', function() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function() {
      if (isWide()) {
        track.style.transition = 'none';
        layoutVertical();
        void track.offsetWidth;
        track.style.transition = '';
      }
    }, 150);
  });
})();

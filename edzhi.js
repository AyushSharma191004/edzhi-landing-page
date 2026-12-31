/* ==========================================================================
   EDZHI HOME – edzhome.js  (navbar scroll + hero video behaviour)
   Load after Bootstrap bundle:  <script src="js/edzhome.js" defer></script>
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- 1. Navbar: solid/blur state after 30px of scroll ---------- */
  var header = document.querySelector('[data-edzhome-header]');
  if (header) {
    var ticking = false;
    var update = function () {
      header.classList.toggle('edzhome-is-scrolled', window.scrollY > 30);
      ticking = false;
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
    }, { passive: true });
    update(); // correct state on load / refresh mid-page
  }

  /* ---------- 2. Mobile menu: close after a link is tapped ---------- */
  var menu = document.getElementById('edzhomeNav');
  if (menu && window.bootstrap) {
      menu.addEventListener('click', function (e) {
        var a = e.target.closest('a');
        if (a && !a.matches('[data-bs-toggle="dropdown"]') && menu.classList.contains('show')) {
          window.bootstrap.Collapse.getOrCreateInstance(menu).hide();
        }
      });
  }

  /* ---------- 3. Hero video (runs only when the <video> is uncommented) ---------- */
  var stage = document.querySelector('[data-edzhome-stage]');
  var video = stage && stage.querySelector('video');
  if (!video) { return; }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isFs = function () { return document.fullscreenElement || document.webkitFullscreenElement; };
  stage.classList.add('edzhome-has-video');

  // Graceful fallback if the URL is missing or fails to load
  var fail = function () {
    stage.classList.add('edzhome-is-fallback');
    stage.classList.remove('edzhome-has-video');
    video.pause();
  };
  video.addEventListener('error', fail, true); // capture = also catches <source> errors
  if (!video.getAttribute('src') && !(video.querySelector('source') || {}).src) { fail(); }

  // Reduced motion: no autoplay. Otherwise play only while visible (saves CPU/battery)
  if (reduce) { video.removeAttribute('autoplay'); video.pause(); }
  else if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (stage.classList.contains('edzhome-is-fallback')) { return; }
        if (en.isIntersecting) {
          var p = video.play();
          if (p && p.catch) { p.catch(function () {}); }
        } else { video.pause(); }
      });
    }, { threshold: 0.25 }).observe(video);
  }

  // Click anywhere on the frame (or the expand button) → full screen
  stage.addEventListener('click', function () {
    if (stage.classList.contains('edzhome-is-fallback') || isFs()) { return; }
    var req = video.requestFullscreen || video.webkitRequestFullscreen;
    if (req) { req.call(video); }
    else if (video.webkitEnterFullscreen) { video.webkitEnterFullscreen(); } // iOS Safari
  });

  // Full screen: show controls + sound. Exit: back to silent looping preview
  var onFsChange = function () {
    var on = isFs() === video;
    video.controls = on;
    video.muted = !on;
    if (!on && !reduce) { var p = video.play(); if (p && p.catch) { p.catch(function () {}); } }
  };
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);
})();

/* ==========================================================================
   EDZHI HOME – PRODUCT FEATURES (edzhome-features.js)
   Tab switching is 100% Bootstrap. This file only powers the Previous / Next
   arrows of the swipeable nav on small screens:
     • scroll the nav left / right
     • disable an arrow at the start / end
     • hide both arrows when every tab already fits
     • keep the selected tab centred
   Load after the Bootstrap bundle:  <script src="js/edzhome-features.js" defer></script>
   ========================================================================== */
(function () {
  'use strict';

  var wrap = document.querySelector('[data-edzhome-fnav]');
  if (!wrap) { return; }

  var nav = wrap.querySelector('.nav');
  var prev = wrap.querySelector('[data-dir="-1"]');
  var next = wrap.querySelector('[data-dir="1"]');
  var smooth = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

  function update() {
    var max = nav.scrollWidth - nav.clientWidth;
    prev.disabled = nav.scrollLeft <= 1;
    next.disabled = nav.scrollLeft >= max - 1;
    wrap.classList.toggle('edzhome-no-overflow', max <= 1);
  }

  [prev, next].forEach(function (btn) {
    btn.addEventListener('click', function () {
      nav.scrollBy({ left: Number(btn.getAttribute('data-dir')) * nav.clientWidth * 0.7, behavior: smooth });
    });
  });

  // When a tab is selected, centre it inside the scrollable nav (no page jump)
  nav.addEventListener('shown.bs.tab', function (e) {
    var t = e.target;
    nav.scrollTo({ left: t.offsetLeft - (nav.clientWidth - t.offsetWidth) / 2, behavior: smooth });
  });

  nav.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();

/* ==========================================================================
   EDZHI HOME – TESTIMONIAL CAROUSEL (edzhome-testimonials.js)
   • Continuous auto-scroll on a native scroll container (touch/trackpad swipe works)
   • Seamless loop: the card group is cloned twice, position wraps by one group width
   • Pauses on hover, focus, touch and wheel; resumes shortly after
   • Marks the card crossing the centre (.edzhome-is-center)
   Load after Bootstrap:  <script src="js/edzhome-testimonials.js" defer></script>
   ========================================================================== */
(function () {
  'use strict';

  var sc = document.querySelector('[data-edzhome-carousel]');
  if (!sc) { return; }

  var track = sc.querySelector('.edzhome-ttrack');
  var group = track.firstElementChild;
  var SPEED = 40;                                   // px per second (raise = faster)
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Two clones (hidden from assistive tech) → 3 identical groups
  for (var i = 0; i < 2; i++) {
    var clone = group.cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    track.appendChild(clone);
  }

  var w = 0, pos = 0, last = 0, paused = false, visible = true, timer = 0;

  function measure() { w = group.getBoundingClientRect().width; }
  function start() { measure(); pos = w; sc.scrollLeft = w; }          // begin in the middle copy

  // Keep the position inside the middle copy so the loop never shows an edge
  function wrap() {
    var sl = sc.scrollLeft;
    if (sl >= 2 * w) { sc.scrollLeft = sl - w; pos = sc.scrollLeft; }
    else if (sl <= 1) { sc.scrollLeft = sl + w; pos = sc.scrollLeft; }
  }

  function tick(t) {
    var dt = Math.min(t - (last || t), 50);
    last = t;
    if (!paused && visible && !reduce) {
      pos += SPEED * dt / 1000;
      if (pos >= 2 * w) { pos -= w; }
      sc.scrollLeft = pos;
    }
    window.requestAnimationFrame(tick);
  }

  function pause() { paused = true; window.clearTimeout(timer); }
  function resume(delay) {
    window.clearTimeout(timer);
    timer = window.setTimeout(function () { pos = sc.scrollLeft; paused = false; }, delay || 0);
  }

  sc.addEventListener('scroll', function () { if (paused) { pos = sc.scrollLeft; } wrap(); }, { passive: true });
  sc.addEventListener('mouseenter', pause);
  sc.addEventListener('mouseleave', function () { resume(0); });
  sc.addEventListener('focusin', pause);
  sc.addEventListener('focusout', function () { resume(0); });
  sc.addEventListener('touchstart', pause, { passive: true });
  sc.addEventListener('touchend', function () { resume(2000); }, { passive: true });
  sc.addEventListener('wheel', function () { pause(); resume(1500); }, { passive: true });
  window.addEventListener('resize', function () { var r = sc.scrollLeft / (w || 1); measure(); sc.scrollLeft = r * w; pos = sc.scrollLeft; });

  if ('IntersectionObserver' in window) {
    // Only animate while the carousel is on screen
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(sc);
    // Highlight the card crossing the centre line
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle('edzhome-is-center', e.isIntersecting); });
    }, { root: sc, rootMargin: '0px -49% 0px -49%' });
    Array.prototype.forEach.call(sc.querySelectorAll('.edzhome-tcard'), function (c) { io.observe(c); });
  }

  start();
  window.requestAnimationFrame(tick);
})();

/* ==========================================================================
   EDZHI – SCROLL REVEAL (append to edzhi.js, or load as its own file)
   One shared IntersectionObserver. Each element reveals once, then the helper
   classes are removed so the element goes back to its normal CSS (hover etc.).
   Add or remove selectors in SEL to change what animates.
   ========================================================================== */
// (function () {
//   'use strict';

//   if (!('IntersectionObserver' in window) ||
//       (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) { return; }

//   var SEL = [
//     /* hero (staggered on load) */
//     '.edzhome-hero__title', '.edzhome-hero__text', '.edzhome-hero .edzhome-btn--primary', '.edzhome-proof', '.edzhome-demo',
//     /* section headings */
//     '.edzhome-head', '.edzhome-eyebrow', '.edzhome-title', '.edzhome-trust__title',
//     /* rows, cards, lists */
//     '.edzhome-marquee', '.edzhome-steps > li', '.edzhome-funnel > li',
//     '.edzhome-section .row > [class*="col"]', '.edzhome-footer .row > [class*="col"]',
//     /* single blocks */
//     '.edzhome-int__cta', '.edzhome-benefits', '.edzhome-price__note', '.edzhome-cmp',
//     '.edzhome-tscroll', '.edzhome-rating', '.edzhome-footer__bar'
//   ].join(',');

//   var items = [], seen = new Map();

//   Array.prototype.forEach.call(document.querySelectorAll(SEL), function (el) {
//     // skip tab-pane content (Bootstrap already fades it) and anything inside an element that is revealed itself
//     if (el.closest('.tab-pane') || (el.parentElement && el.parentElement.closest('.edzhome-rv'))) { return; }
//     var p = el.parentElement, i = seen.get(p) || 0;
//     seen.set(p, i + 1);
//     el.style.setProperty('--edzhome-rv-d', (i % 4) * 90 + 'ms');    // left-to-right stagger
//     el.classList.add('edzhome-rv');
//     items.push(el);
//   });

//   var io = new IntersectionObserver(function (entries) {
//     entries.forEach(function (e) {
//       if (!e.isIntersecting) { return; }
//       var el = e.target;
//       io.unobserve(el);
//       el.classList.add('edzhome-in');
//       var d = parseInt(el.style.getPropertyValue('--edzhome-rv-d'), 10) || 0;
//       window.setTimeout(function () {                                   // hand the element back to its own CSS
//         el.classList.remove('edzhome-rv', 'edzhome-in');
//         el.style.removeProperty('--edzhome-rv-d');
//       }, 700 + d + 150);
//     });
//   }, { threshold: 0, rootMargin: '0px 0px -8% 0px' });

//   items.forEach(function (el) { io.observe(el); });
// })();

/* ==========================================================================
   EDZHI – SCROLL REVEAL  (REPLACES the old scroll-reveal block at the end of edzhi.js)
   One shared IntersectionObserver for every page (home, pricing, ...).
   Each element reveals once, then the helper classes are removed so it returns to its own CSS.
   To animate something new, add its selector to SEL. Selectors that do not exist on a page are ignored.
   CSS needed (already in your stylesheet): .edzhome-rv / .edzhome-in
   ========================================================================== */
(function () {
  'use strict';

  if (!('IntersectionObserver' in window) ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) { return; }

  var SEL = [
    /* ---------- HOME PAGE ---------- */
    /* hero (staggered on load) */
    '.edzhome-hero__title', '.edzhome-hero__text', '.edzhome-hero .edzhome-btn--primary', '.edzhome-proof', '.edzhome-demo',
    /* section headings */
    '.edzhome-head', '.edzhome-eyebrow', '.edzhome-title', '.edzhome-trust__title',
    /* rows, cards, lists */
    '.edzhome-marquee', '.edzhome-steps > li', '.edzhome-funnel > li',
    '.edzhome-section .row > [class*="col"]',
    /* single blocks */
    '.edzhome-int__cta', '.edzhome-benefits', '.edzhome-price__note', '.edzhome-cmp',
    '.edzhome-tscroll', '.edzhome-rating',

    /* ---------- PRICING PAGE (edz-price-) ---------- */
    /* hero */
    '.edz-price-hero__label', '.edz-price-hero__title', '.edz-price-hero__text', '.edz-price-hero__actions',
    '.edz-price-feats', '.edz-price-visual',
    /* sections */
    '.edz-price-head', '.edz-price-cta', '.edz-price-sec .row > [class*="col"]',

    /* ---------- LEAD GENERATION PAGE (edz-lead-) ---------- */
    /* hero: stacked one after another */
    '.edz-lead-hero .edz-lead-eyebrow', '.edz-lead-hero__title', '.edz-lead-hero__text', '.edz-lead-hero__actions',
    '.edz-lead-points', '.edz-lead-visual',
    /* section headers, card grids and two-column rows (cols reveal left to right) */
    '.edz-lead-head', '.edz-lead-challenge .row > [class*="col"]', '.edz-lead-cta',
    '.edz-lead-split .row > [class*="col"]', '.edz-lead-feat .row > [class*="col"]',
    '.edz-lead-flow .row > [class*="col"]', '.edz-lead-flow__diagram', '.edz-lead-flow__cta',
    '.edz-lead-manage__cta', '.edz-lead-end__box',

    /* ---------- FEATURES PAGE (edz-feature-) ---------- */
    '.edz-feature-intro .row > [class*="col"]', '.edz-feature-head', '.edz-feature-flow .row > [class*="col"]',
    '.edz-feature-coll__head', '.edz-feature-coll .row > [class*="col"]',
    '.edz-feature-hero__label', '.edz-feature-hero__title', '.edz-feature-hero__text', '.edz-feature-hero__checks',
    '.edz-feature-hero__btn', '.edz-feature-hero__visual',
    '.edz-feature-who__head', '.edz-feature-who .row > [class*="col"]', '.edz-feature-who__all',
    '.edz-feature-plan .row > [class*="col"]', '.edz-feature-trust__box',

    /* ---------- RESOURCES PAGE (edz-res-) ---------- */
    '.edz-res-hero__label', '.edz-res-hero__title', '.edz-res-hero__text', '.edz-res-hero__meta', '.edz-res-visual',
    '.edz-resource-blog-head', '.edz-resource-blog-post', '.edz-resource-blog-foot', '.edz-res-cta__box',

    /* ---------- RESOURCE ARTICLE PAGE (edz-resarticle-) ---------- */
    '.edz-resarticle-hero__top', '.edz-resarticle-hero__title', '.edz-resarticle-hero__lead', '.edz-resarticle-hero__meta', '.edz-resarticle-cover',
    /* ---------- SOLUTION PAGE (edz-solution-) ---------- */
    '.edz-solution-hero__label', '.edz-solution-hero__title', '.edz-solution-hero__text',
    '.edz-solution-hero__actions', '.edz-solution-hero__points', '.edz-solution-visual',
    '.edz-solution-answer .row.gy-5 > [class*="col"]',
    '.edz-solution-head', '.edz-solution-pain .row > [class*="col"]',
    '.edz-solution-journey .row > .col', '.edz-solution-frame--wide',
    '.edz-solution-features .row > .col', '.edz-solution-info',
    '.edz-solution-roles .row > [class*="col"]', '.edz-solution-day .row > [class*="col"]',
    '.edz-solution-proof .row > [class*="col"]',
    '.edz-solution-table', '.edz-solution-strip',
    '.edz-solution-setup .row.g-4 > [class*="col"]', '.edz-solution-quote .row > [class*="col"]',
    '.edz-solution-faq .row > [class*="col"]', '.edz-solution-explore .row > [class*="col"]', '.edz-solution-end__box',
    /* ---------- SHARED (footer is on every page) ---------- */
    '.edzhome-footer .row > [class*="col"]', '.edzhome-footer__bar'
  ].join(',');

  var items = [], seen = new Map();

  Array.prototype.forEach.call(document.querySelectorAll(SEL), function (el) {
    // skip tab-pane content (Bootstrap already fades it) and anything inside an element that is revealed itself
    if (el.closest('.tab-pane') || (el.parentElement && el.parentElement.closest('.edzhome-rv'))) { return; }
    var p = el.parentElement, i = seen.get(p) || 0;
    seen.set(p, i + 1);
    // grids / lists: left-to-right stagger that repeats per row; stacked blocks: one after another
    var grid = p && (p.classList.contains('row') || p.tagName === 'UL' || p.tagName === 'OL');
    el.style.setProperty('--edzhome-rv-d', (grid ? i % 4 : Math.min(i, 5)) * 90 + 'ms');
    el.classList.add('edzhome-rv');
    items.push(el);
  });

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) { return; }
      var el = e.target;
      io.unobserve(el);
      el.classList.add('edzhome-in');
      var d = parseInt(el.style.getPropertyValue('--edzhome-rv-d'), 10) || 0;
      window.setTimeout(function () {                                   // hand the element back to its own CSS
        el.classList.remove('edzhome-rv', 'edzhome-in');
        el.style.removeProperty('--edzhome-rv-d');
      }, 700 + d + 150);
    });
  }, { threshold: 0, rootMargin: '0px 0px -8% 0px' });

  items.forEach(function (el) { io.observe(el); });
})();



/* ==========================================================================
   Not need but if you want to add MEGA MENU HOVER functionality
   EDZHI HOME – MEGA MENU HOVER   (append to edzhome.js, after the navbar code)
   Desktop with a mouse (>= 992px, hover + fine pointer): open on hover, close when the
   pointer leaves both the Features link and the panel. It drives Bootstrap's own dropdown,
   so Esc, keyboard, click-outside, aria-expanded and the open styling stay in sync.
   Touch / small screens: nothing here runs – click-to-toggle stays as is.
   ========================================================================== */
// (function () {
//   'use strict';

//   var toggle = document.getElementById('edzhomeFeatMenuToggle');
//   if (!toggle || !window.bootstrap) { return; }

//   var item = toggle.closest('.dropdown');
//   var mq = window.matchMedia('(min-width: 992px) and (hover: hover) and (pointer: fine)');
//   var timer = 0;
//   var dropdown = function () { return window.bootstrap.Dropdown.getOrCreateInstance(toggle); };

//   function open() {
//     if (!mq.matches) { return; }
//     window.clearTimeout(timer);
//     dropdown().show();
//   }
//   function close() {
//     if (!mq.matches) { return; }
//     window.clearTimeout(timer);
//     timer = window.setTimeout(function () { dropdown().hide(); }, 140);   // grace period = no flicker
//   }

//   item.addEventListener('mouseenter', open);
//   item.addEventListener('mouseleave', close);

//   // A mouse click while it is hover-open must not toggle it shut.
//   // Keyboard Enter/Space (click with detail 0) still toggles through Bootstrap.
//   toggle.addEventListener('click', function (e) {
//     if (mq.matches && e.detail > 0) { e.preventDefault(); e.stopPropagation(); open(); }
//   }, true);
// })();



(function () {
  'use strict';

  var toggle = document.getElementById('edzhomeFeatMenuToggle');

  if (!toggle || !window.bootstrap) return;

  var item = toggle.closest('.dropdown');

  if (!item) return;

  var mq = window.matchMedia(
    '(min-width: 992px) and (hover: hover) and (pointer: fine)'
  );

  var timer = 0;

  var dropdown = function () {
    return window.bootstrap.Dropdown.getOrCreateInstance(toggle);
  };

  function open() {
    if (!mq.matches) return;

    window.clearTimeout(timer);
    dropdown().show();
  }

  function close() {
    if (!mq.matches) return;

    window.clearTimeout(timer);

    timer = window.setTimeout(function () {
      dropdown().hide();
    }, 140);
  }

  // Desktop hover functionality
  item.addEventListener('mouseenter', open);
  item.addEventListener('mouseleave', close);

  // Desktop click: navigate to feature.html
  toggle.addEventListener('click', function (e) {
    if (mq.matches) {
      e.preventDefault();
      e.stopPropagation();

      window.location.href = toggle.href;
    }
  }, true);

})();

/* ==========================================================================
   Tunchiii Graphics — interactions & motion system
   - Works without GSAP (core interactions only); motion is progressive.
   - prefers-reduced-motion: no intro, no scrub/pin/parallax, instant states.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* Motion tokens — keep in sync with CSS custom properties */
  var MOTION = {
    dur: { fast: 0.35, base: 0.8, slow: 1.2, xslow: 1.5 },
    ease: { out: 'expo.out', soft: 'power3.out', inOut: 'expo.inOut', none: 'none' },
    stagger: { words: 0.055, items: 0.09 },
    start: { reveal: 'top 88%', heading: 'top 86%' }
  };

  var THEME_COLORS = { paper: '#f7f6f1', ink: '#171717', lime: '#d9f06c' };

  /* ------------------------------------------------------------------ */
  /* Utilities                                                           */
  /* ------------------------------------------------------------------ */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function motionAllowed() { return !reduceMQ.matches; }

  /**
   * Wrap each word of an element in spans, preserving inline children (e.g. <em>).
   * mask=true → <span.w><span.w-i>word</span></span> (for rise-in reveals)
   * mask=false → <span.sw>word</span> (for opacity scrubbing)
   */
  function splitWords(el, mask) {
    if (el.dataset.splitDone) return $$(mask ? '.w-i' : '.sw', el);
    var out = [];
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var parts = child.textContent.split(/(\s+)/);
          var frag = document.createDocumentFragment();
          parts.forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            var inner = document.createElement('span');
            inner.textContent = part;
            if (mask) {
              var outer = document.createElement('span');
              outer.className = 'w';
              inner.className = 'w-i';
              outer.appendChild(inner);
              frag.appendChild(outer);
            } else {
              inner.className = 'sw';
              frag.appendChild(inner);
            }
            out.push(inner);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1 && !child.classList.contains('visually-hidden')) {
          walk(child);
        }
      });
    })(el);
    el.dataset.splitDone = '1';
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Core interactions (no GSAP required)                                */
  /* ------------------------------------------------------------------ */
  function initYear() {
    var y = $('[data-year]');
    if (y) y.textContent = String(new Date().getFullYear());
  }

  function initCopyEmail() {
    var btn = $('[data-copy]');
    if (!btn) return;
    var label = $('[data-copy-label]', btn);
    var status = $('[data-copy-status]');
    var original = label.textContent;
    var timer;
    function done(ok) {
      label.textContent = ok ? 'Email copied' : 'Press Ctrl/Cmd + C to copy';
      status.textContent = ok ? 'Email address copied to clipboard.' : 'Copy failed. The email address is adogaemmanuel85@gmail.com.';
      clearTimeout(timer);
      timer = setTimeout(function () { label.textContent = original; status.textContent = ''; }, 2400);
    }
    btn.addEventListener('click', function () {
      var text = btn.getAttribute('data-copy');
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(text)); });
      } else {
        done(fallbackCopy(text));
      }
    });
    function fallbackCopy(text) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
      } catch (e) { return false; }
    }
  }

  function initMenu() {
    var toggle = $('[data-menu-toggle]');
    var menu = $('[data-menu]');
    if (!toggle || !menu) return;
    var label = $('[data-menu-label]', toggle);
    var links = $$('[data-menu-link]', menu);
    var inertTargets = [$('main'), $('.site-footer')];
    var isOpen = false;

    function focusables() { return [toggle].concat(links); }

    function open() {
      isOpen = true;
      menu.hidden = false;
      root.classList.add('menu-open');
      root.style.overflow = 'hidden';
      toggle.setAttribute('aria-expanded', 'true');
      label.textContent = 'Close';
      inertTargets.forEach(function (n) { if (n) n.inert = true; });
      if (hasGSAP && motionAllowed()) {
        gsap.fromTo(menu, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.7, ease: MOTION.ease.inOut });
        gsap.fromTo($$('.mobile-menu-links a', menu), { yPercent: 60, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 0.8, ease: MOTION.ease.out, stagger: 0.06, delay: 0.2 });
        gsap.fromTo($$('.mobile-menu-meta li', menu), { opacity: 0 }, { opacity: 1, duration: 0.6, delay: 0.5, stagger: 0.05 });
      }
      links[0].focus({ preventScroll: true });
    }

    function close(returnFocus) {
      if (!isOpen) return;
      isOpen = false;
      if (hasGSAP) gsap.killTweensOf([menu].concat($$('.mobile-menu-links a, .mobile-menu-meta li', menu)));
      menu.hidden = true;
      menu.style.clipPath = '';
      root.classList.remove('menu-open');
      root.style.overflow = '';
      toggle.setAttribute('aria-expanded', 'false');
      label.textContent = 'Menu';
      inertTargets.forEach(function (n) { if (n) n.inert = false; });
      if (returnFocus) toggle.focus();
    }

    toggle.addEventListener('click', function () { isOpen ? close(true) : open(); });
    links.forEach(function (a) { a.addEventListener('click', function () { close(false); }); });
    document.addEventListener('keydown', function (e) {
      if (!isOpen) return;
      if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
      if (e.key === 'Tab') {
        var f = focusables();
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    window.matchMedia('(min-width: 1024px)').addEventListener('change', function (mq) { if (mq.matches) close(false); });
  }

  function setActiveNav(id) {
    $$('[data-nav]').forEach(function (a) {
      var on = a.getAttribute('data-nav') === id;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
  }

  function setTheme(theme) {
    if (root.getAttribute('data-page-theme') === theme) return;
    root.setAttribute('data-page-theme', theme);
    var meta = $('meta[name="theme-color"]');
    if (meta && THEME_COLORS[theme]) meta.setAttribute('content', THEME_COLORS[theme]);
  }

  /* Fallback when GSAP is unavailable: IntersectionObserver for nav state */
  function initNavObserverFallback() {
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) setActiveNav(en.target.id); });
    }, { rootMargin: '-50% 0px -50% 0px' });
    $$('#top, #work, #instagram, #posters, #about, #contact').forEach(function (s) { io.observe(s); });
  }

  /* Native horizontal scroller progress (used when not pinned) */
  function initIgNativeProgress() {
    var vp = $('[data-ig-viewport]');
    var bar = $('[data-ig-progress]');
    if (!vp || !bar) return;
    function update() {
      if (root.classList.contains('ig-pinned')) return;
      var max = vp.scrollWidth - vp.clientWidth;
      bar.style.transform = 'scaleX(' + (max > 0 ? vp.scrollLeft / max : 1) + ')';
    }
    vp.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ------------------------------------------------------------------ */
  /* Posters: filters, show-more, lightbox (no GSAP required)            */
  /* ------------------------------------------------------------------ */
  function initPosters() {
    var grid = $('[data-poster-grid]');
    if (!grid) return;
    var items = $$('[data-poster]', grid);
    var chips = $$('[data-filter]');
    var moreBtn = $('[data-poster-more]');
    var moreLabel = $('[data-poster-more-label]');
    var status = $('[data-poster-status]');
    var INITIAL = window.matchMedia('(max-width: 767px)').matches ? 8 : 12;
    var filter = 'all', expanded = false;

    function matches(li) { return filter === 'all' || li.getAttribute('data-cat') === filter; }
    function visibleItems() { return items.filter(function (li) { return !li.hidden; }); }

    function render(announce) {
      var pool = items.filter(matches);
      items.forEach(function (li) { li.hidden = true; });
      pool.forEach(function (li, i) { li.hidden = !expanded && i >= INITIAL; });
      var hiddenCount = pool.length - Math.min(pool.length, expanded ? pool.length : INITIAL);
      moreBtn.hidden = hiddenCount <= 0;
      moreLabel.textContent = 'Show ' + hiddenCount + ' more';
      if (announce) status.textContent = 'Showing ' + visibleItems().length + ' of ' + pool.length + ' posters.';
      if (hasGSAP && motionAllowed()) {
        gsap.fromTo(visibleItems(), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.6, ease: MOTION.ease.soft, stagger: 0.025, overwrite: true });
        ScrollTrigger.refresh();
      }
    }

    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        filter = c.getAttribute('data-filter');
        expanded = false;
        chips.forEach(function (o) { o.setAttribute('aria-pressed', String(o === c)); });
        render(true);
      });
    });
    moreBtn.addEventListener('click', function () {
      var firstNew = items.filter(matches)[INITIAL];
      expanded = true;
      render(true);
      if (firstNew) { var a = $('a', firstNew); if (a) a.focus({ preventScroll: true }); }
    });
    render(false);

    /* Lightbox */
    var dlg = $('[data-lightbox]');
    if (!dlg || typeof dlg.showModal !== 'function') return; /* links still open the full image */
    var img = $('[data-lb-img]', dlg), title = $('[data-lb-title]', dlg), cap = $('[data-lb-caption]', dlg);
    var cur = $('[data-lb-current]', dlg), tot = $('[data-lb-total]', dlg);
    var list = [], idx = 0, opener = null;

    function show(i) {
      idx = (i + list.length) % list.length;
      var a = list[idx];
      img.src = a.getAttribute('data-full');
      img.alt = $('img', a).alt;
      title.textContent = a.getAttribute('data-title');
      cap.textContent = a.getAttribute('data-caption');
      cur.textContent = idx + 1;
      tot.textContent = list.length;
      [idx + 1, idx - 1].forEach(function (n) { var p = list[(n + list.length) % list.length]; if (p) { var im = new Image(); im.src = p.getAttribute('data-full'); } });
      if (hasGSAP && motionAllowed()) gsap.fromTo(img, { opacity: 0, scale: 0.97 }, { opacity: 1, scale: 1, duration: 0.45, ease: MOTION.ease.soft });
    }

    grid.addEventListener('click', function (e) {
      var a = e.target.closest('.poster-link');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      list = items.filter(matches).map(function (li) { return $('a', li); });
      opener = a;
      dlg.showModal();
      root.style.overflow = 'hidden';
      show(list.indexOf(a));
      $('[data-lb-close]', dlg).focus();
    });
    $('[data-lb-close]', dlg).addEventListener('click', function () { dlg.close(); });
    $('[data-lb-next]', dlg).addEventListener('click', function () { show(idx + 1); });
    $('[data-lb-prev]', dlg).addEventListener('click', function () { show(idx - 1); });
    dlg.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); show(idx + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(idx - 1); }
    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.classList.contains('lightbox-figure')) dlg.close(); });
    dlg.addEventListener('close', function () {
      root.style.overflow = '';
      img.removeAttribute('src');
      /* reveal the poster if it was filtered/collapsed away meanwhile, then return focus */
      if (opener) opener.focus({ preventScroll: false });
    });
    var sx = null;
    dlg.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    dlg.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
      sx = null;
    }, { passive: true });
  }

  /* ------------------------------------------------------------------ */
  /* Review mode (?review) — optional explanation layer for stakeholders */
  /* ------------------------------------------------------------------ */
  var EXPLAIN = {
    hero: {
      why: 'States who Tunchiii is and what the studio offers within one screen, on top of the strongest work.',
      how: 'Full-bleed image/video slider with only the headline, one button and slim controls (progress, prev/pause/next; swipe on phones). Autoplay pauses on hover/focus and is off with reduced motion.',
      value: 'Faster comprehension and a direct route to the portfolio or an enquiry.',
      status: 'Content from the existing site · layout/motion is a UX recommendation inspired by the reference.'
    },
    work: {
      why: 'Projects are the main proof for a designer and the main reason visitors arrive.',
      how: 'Asymmetric editorial grid; each card is a single link to Behance; images reveal and drift subtly on scroll.',
      value: 'Varied scale gives each project presence instead of a uniform card grid.',
      status: 'All six projects and links preserved from the existing site.'
    },
    instagram: {
      why: 'Shows recency and range beyond case studies.',
      how: 'On large screens, the section pins and scrolls horizontally; on touch devices it is a native swipe row.',
      value: 'Eight posts fit in one viewport height without a repetitive grid.',
      status: 'All eight posts preserved · horizontal pin is a recommendation based on the reference brief.'
    },
    posters: {
      why: 'Posters and campaign visuals show range beyond identity work — a big part of the practice.',
      how: 'Masonry gallery with category filters, a 12-item start with "show more", and a full-screen viewer with arrows, swipe and keyboard.',
      value: 'All 51 pieces are reachable without overwhelming the page or slowing it down.',
      status: 'Images from the client’s Google Drive folder; categories and captions are prototype labels to confirm.'
    },
    about: {
      why: 'Builds trust by stating the practice and services clearly.',
      how: 'The statement brightens word by word as it is read; services are listed as numbered rows.',
      value: 'Turns a short paragraph into a memorable moment without inventing new claims.',
      status: 'Copy and services preserved verbatim.'
    },
    contact: {
      why: 'The conversion point: start a project conversation.',
      how: 'Three large contact rows (email, WhatsApp, Instagram) and a copy-email button with status feedback.',
      value: 'Large, unambiguous targets on every device; no form to maintain.',
      status: 'All original contact channels preserved; copy-email is a new convenience.'
    }
  };

  function initReviewMode() {
    var params;
    try { params = new URLSearchParams(window.location.search); } catch (e) { return; }
    if (!params.has('review')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'review-toggle';
    btn.setAttribute('aria-pressed', 'false');
    btn.textContent = 'Show UX explanations';
    document.body.appendChild(btn);
    btn.addEventListener('click', function () {
      var on = root.classList.toggle('review-on');
      btn.setAttribute('aria-pressed', String(on));
      btn.textContent = on ? 'Hide UX explanations' : 'Show UX explanations';
    });

    $$('[data-explain]').forEach(function (section, i) {
      var data = EXPLAIN[section.getAttribute('data-explain')];
      if (!data) return;
      var wrap = document.createElement('div');
      wrap.className = 'explain';
      var id = 'explain-' + i;
      wrap.innerHTML =
        '<button type="button" class="explain-btn" aria-expanded="false" aria-controls="' + id + '">i<span class="visually-hidden"> Why this section exists</span></button>' +
        '<dl class="explain-pop" id="' + id + '" hidden>' +
        '<dt>Why it exists</dt><dd>' + data.why + '</dd>' +
        '<dt>How it works</dt><dd>' + data.how + '</dd>' +
        '<dt>Value</dt><dd>' + data.value + '</dd>' +
        '<dt>Evidence / status</dt><dd>' + data.status + '</dd></dl>';
      section.appendChild(wrap);
      var b = $('.explain-btn', wrap), pop = $('.explain-pop', wrap), pinned = false;
      function show() { pop.hidden = false; b.setAttribute('aria-expanded', 'true'); }
      function hide() { if (pinned) return; pop.hidden = true; b.setAttribute('aria-expanded', 'false'); }
      b.addEventListener('mouseenter', show);
      b.addEventListener('focus', show);
      wrap.addEventListener('mouseleave', hide);
      b.addEventListener('blur', hide);
      b.addEventListener('click', function () { pinned = !pinned; pinned ? show() : (pop.hidden = true, b.setAttribute('aria-expanded', 'false')); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { pinned = false; hide(); } });
      document.addEventListener('click', function (e) { if (!wrap.contains(e.target)) { pinned = false; hide(); } });
    });
  }

  /* ------------------------------------------------------------------ */
  /* GSAP motion system                                                  */
  /* ------------------------------------------------------------------ */
  function initThemeAndNav() {
    root.classList.add('theme-motion');
    setTheme('paper');
    $$('main [data-theme]').forEach(function (section) {
      ScrollTrigger.create({
        trigger: section,
        start: 'top 50%',
        end: 'bottom 50%',
        onToggle: function (self) { if (self.isActive) setTheme(section.getAttribute('data-theme')); }
      });
    });
    ['top', 'work', 'instagram', 'posters', 'about', 'contact'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      ScrollTrigger.create({
        trigger: el, start: 'top 50%', end: 'bottom 50%',
        onToggle: function (self) { if (self.isActive) setActiveNav(id); }
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Hero slider (works without GSAP; GSAP adds transitions + autoplay)   */
  /* ------------------------------------------------------------------ */
  var slider = null;

  function initHeroSlider() {
    var region = $('[data-slider]');
    if (!region) return;
    var slides = $$('[data-slide]', region);
    var frame = $('[data-hero-frame]');
    var controls = $('[data-slider-controls]');
    var card = $('[data-hero-card]');
    var cardTitle = $('[data-card-title]');
    var cardCat = $('[data-card-cat]');
    var cardThumb = $('[data-card-thumb]');
    var status = $('[data-slide-status]');
    var cur = $('[data-slide-current]');
    var tot = $('[data-slide-total]');
    var progress = $('[data-slide-progress]');
    var toggle = $('[data-slide-toggle]');
    var toggleIcon = $('[data-toggle-icon]');
    var DURATION = 6.5;
    var index = 0, busy = false, userPaused = false, hoverPaused = false, timer = null, currentTl = null;
    var animated = hasGSAP && motionAllowed();

    function pad(n) { return (n < 10 ? '0' : '') + n; }
    /* Fill in what a hand-added slide may be missing (labels, first-slide state) */
    if (!slides.some(function (sl) { return sl.classList.contains('is-active'); }) && slides[0]) slides[0].classList.add('is-active');
    slides.forEach(function (sl, i) {
      sl.setAttribute('role', 'group');
      sl.setAttribute('aria-roledescription', 'slide');
      sl.setAttribute('aria-label', (i + 1) + ' of ' + slides.length);
      if (sl.classList.contains('is-active')) index = i;
    });
    if (slides.length < 2) { if (controls) controls.hidden = true; return; }
    controls.hidden = false;
    tot.textContent = pad(slides.length);
    progress.innerHTML = slides.map(function () { return '<span><i></i></span>'; }).join('');
    var segs = $$('span', progress);
    cur.textContent = pad(index + 1);
    setCard(slides[index]);

    slides.forEach(function (sl, i) {
      if (i !== index) { sl.setAttribute('aria-hidden', 'true'); }
    });

    function setCard(sl) {
      var href = sl.getAttribute('data-href');
      cardTitle.textContent = sl.getAttribute('data-title') || '';
      cardCat.textContent = sl.getAttribute('data-cat') || '';
      var media = $('img, video', sl);
      cardThumb.src = sl.getAttribute('data-thumb') || (media && (media.getAttribute('src') || media.getAttribute('poster'))) || '';
      if (href) {
        card.href = href;
        card.classList.remove('is-static');
        card.setAttribute('aria-label', 'Now showing: ' + sl.getAttribute('data-title') + ' — ' + sl.getAttribute('data-cat') + '. View project (opens in a new tab)');
      } else {
        card.removeAttribute('href');
        card.classList.add('is-static');
        card.removeAttribute('aria-label');
      }
    }

    /* Video slides play only while visible and motion is allowed */
    function syncVideos() {
      slides.forEach(function (sl, i) {
        var v = $('[data-slide-video]', sl);
        if (!v) return;
        if (i === index && motionAllowed()) {
          if (v.preload === 'none') v.preload = 'auto';
          var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
        } else { v.pause(); }
      });
    }

    function paintProgress() {
      segs.forEach(function (sg, i) {
        sg.classList.toggle('is-done', i < index);
        var bar = sg.firstChild;
        if (hasGSAP) gsap.killTweensOf(bar);
        bar.style.transform = i < index ? 'scaleX(1)' : 'scaleX(0)';
      });
    }

    function startTimer() {
      stopTimer();
      if (!animated || userPaused) return;
      var bar = segs[index].firstChild;
      timer = gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: DURATION, ease: 'none', onComplete: function () { go(index + 1, 1); } });
      if (hoverPaused) timer.pause();
    }
    function stopTimer() { if (timer) { timer.kill(); timer = null; } }

    function go(next, dir) {
      if (busy && currentTl) currentTl.progress(1); /* finish the running transition instantly */
      next = (next + slides.length) % slides.length;
      if (next === index) return;
      var from = slides[index], to = slides[next];
      index = next;
      cur.textContent = pad(index + 1);
      paintProgress();
      setCard(to);
      to.removeAttribute('aria-hidden');
      from.setAttribute('aria-hidden', 'true');
      if (userPaused || !animated) status.textContent = 'Slide ' + (index + 1) + ' of ' + slides.length + ': ' + to.getAttribute('data-title');

      syncVideos();
      if (!animated) {
        from.classList.remove('is-active');
        to.classList.add('is-active');
        return;
      }
      busy = true;
      stopTimer();
      var toImg = $('img, video', to), fromImg = $('img, video', from);
      gsap.set(to, { visibility: 'visible', zIndex: 2 });
      gsap.set(from, { zIndex: 1 });
      var tl = currentTl = gsap.timeline({
        onComplete: function () {
          from.classList.remove('is-active');
          to.classList.add('is-active');
          gsap.set([from, to], { clearProps: 'visibility,zIndex,clipPath' });
          gsap.set(fromImg, { clearProps: 'transform' });
          busy = false;
          startTimer();
        }
      });
      tl.fromTo(to, { clipPath: dir > 0 ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)' },
                    { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: MOTION.ease.inOut }, 0)
        .fromTo(toImg, { scale: 1.25, xPercent: dir > 0 ? 8 : -8 }, { scale: 1, xPercent: 0, duration: 1.6, ease: MOTION.ease.out }, 0)
        .to(fromImg, { scale: 1.08, xPercent: dir > 0 ? -6 : 6, duration: 1.1, ease: MOTION.ease.inOut }, 0)
        .fromTo(card, { opacity: 0.4 }, { opacity: 1, duration: 0.6, ease: MOTION.ease.soft }, 0.35)
        .fromTo([cardTitle, cardCat], { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.7, stagger: 0.06, ease: MOTION.ease.out }, 0.35);
    }

    function setPaused(p) {
      userPaused = p;
      toggle.setAttribute('aria-label', p ? 'Play slideshow' : 'Pause slideshow');
      toggleIcon.setAttribute('href', p ? '#i-play' : '#i-pause');
      region.setAttribute('aria-live', p ? 'polite' : 'off');
      if (p) stopTimer(); else startTimer();
    }

    $('[data-slide-next]').addEventListener('click', function () { go(index + 1, 1); });
    $('[data-slide-prev]').addEventListener('click', function () { go(index - 1, -1); });
    toggle.addEventListener('click', function () { setPaused(!userPaused); });

    /* Keyboard: arrows while focus is inside the hero frame */
    frame.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1, 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1, -1); }
    });
    /* Pause on hover / focus (autoplay only) */
    function hp(v) { hoverPaused = v; if (timer) v ? timer.pause() : timer.resume(); }
    frame.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hp(true); });
    frame.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hp(false); });
    frame.addEventListener('focusin', function () { hp(true); });
    frame.addEventListener('focusout', function (e) { if (!frame.contains(e.relatedTarget)) hp(false); });
    /* Swipe on touch */
    var sx = null, sy = null;
    frame.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    frame.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) go(index + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
      sx = sy = null;
    }, { passive: true });
    /* Don't run the timer while the hero is off-screen or the tab is hidden */
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { if (timer) en[0].isIntersecting && !hoverPaused ? timer.resume() : timer.pause(); }, { threshold: 0.2 }).observe(frame);
    }
    document.addEventListener('visibilitychange', function () { if (timer) document.hidden ? timer.pause() : (!hoverPaused && timer.resume()); });

    syncVideos();
    if (!animated) { setPaused(true); toggle.hidden = true; }
    else region.setAttribute('aria-live', 'off');
    slider = { start: startTimer };
  }

  function heroTimeline() {
    var tl = gsap.timeline({ defaults: { ease: MOTION.ease.out }, onComplete: function () { if (slider) slider.start(); } });
    var title = $('.hero-title');
    var parts = $$('[data-split="hero"]', title);
    var words = [];
    parts.forEach(function (p) { words = words.concat(splitWords(p, true)); });
    var frame = $('[data-hero-frame]');
    var r = getComputedStyle(frame).borderTopLeftRadius || '24px';
    root.classList.add('motion-ready');
    gsap.set(title, { opacity: 1 });
    tl.fromTo(frame, { clipPath: 'inset(4% 3% 4% 3% round 40px)' },
        { clipPath: 'inset(0% 0% 0% 0% round ' + r + ')', duration: MOTION.dur.xslow, ease: MOTION.ease.inOut, clearProps: 'clipPath' }, 0)
      .fromTo('.hero-slide.is-active img, .hero-slide.is-active video', { scale: 1.3 }, { scale: 1, duration: 2, ease: MOTION.ease.out }, 0)
      .fromTo(words, { yPercent: 115 }, { yPercent: 0, duration: MOTION.dur.slow, stagger: MOTION.stagger.words,
        onComplete: function () { title.classList.add('split-done'); } }, 0.45)
      .fromTo('.hero-eyebrow', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: MOTION.dur.base }, 0.55)
      .fromTo('.hero-sub', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: MOTION.dur.base }, 1.0)
      .fromTo('.hero-side', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: MOTION.dur.slow }, 1.15);
    return tl;
  }

  function initIntroAndHero() {
    var intro = $('.intro');
    if (!motionAllowed()) return;
    if (root.classList.contains('show-intro') && intro) {
      var counter = $('[data-intro-count]', intro);
      var bar = $('[data-intro-bar]', intro);
      var n = { v: 0 };
      try { sessionStorage.setItem('tg-intro', '1'); } catch (e) {}
      var master = gsap.timeline({
        onComplete: function () { root.classList.add('intro-done'); }
      });
      intro.style.animation = 'none';
      master
        .fromTo('.intro-icon .ic-body', { yPercent: 70, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.9, ease: MOTION.ease.out }, 0)
        .fromTo('.intro-icon .ic-top', { xPercent: 180, opacity: 0 }, { xPercent: 0, opacity: 1, duration: 0.8, ease: MOTION.ease.out }, 0.3)
        .fromTo('.intro-foot', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6, ease: MOTION.ease.soft }, 0.1)
        .to(n, { v: 100, duration: 1.35, ease: 'power2.inOut', onUpdate: function () { counter.textContent = Math.round(n.v); } }, 0.1)
        .fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: 1.35, ease: 'power2.inOut' }, 0.1)
        .to('.intro-icon', { scale: 0.85, opacity: 0, duration: 0.45, ease: 'power3.in' }, 1.5)
        .to('.intro-foot, .intro-bar', { opacity: 0, duration: 0.3 }, 1.5)
        .to('.intro-cols span', { yPercent: -100, duration: 0.9, ease: MOTION.ease.inOut, stagger: { each: 0.07, from: 'start' } }, 1.7)
        .add(heroTimeline(), 1.95);
      /* Let impatient visitors skip */
      function skip() { master.timeScale(4); intro.removeEventListener('pointerdown', skip); window.removeEventListener('keydown', skip); }
      intro.addEventListener('pointerdown', skip);
      window.addEventListener('keydown', skip, { once: true });
    } else {
      root.classList.add('intro-done');
      heroTimeline();
    }
  }

  function initScrollMotion() {
    var mm = gsap.matchMedia();

    /* Instagram pinned horizontal scroll — created first so later triggers account for pin spacing */
    var pinEl = $('[data-ig-pin]');
    var track = $('[data-ig-track]');
    var viewport = $('[data-ig-viewport]');
    var bar = $('[data-ig-progress]');
    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', function () {
      root.classList.add('ig-pinned');
      var distance = function () { return Math.max(0, track.scrollWidth - viewport.clientWidth); };
      var st;
      var tween = gsap.to(track, {
        x: function () { return -distance(); },
        ease: MOTION.ease.none,
        scrollTrigger: {
          trigger: pinEl,
          start: 'top top',
          end: function () { return '+=' + distance(); },
          pin: true,
          scrub: 0.8,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: function (self) { if (bar) bar.style.transform = 'scaleX(' + self.progress.toFixed(3) + ')'; }
        }
      });
      st = tween.scrollTrigger;
      /* Keyboard: bring a focused card into view by scrolling the page to the matching progress */
      function onFocus(e) {
        var li = e.target.closest('li');
        if (!li || !st) return;
        var d = distance();
        if (!d) return;
        var pad = parseFloat(getComputedStyle(track).paddingLeft) || 0;
        var p = Math.min(1, Math.max(0, (li.offsetLeft - pad) / d));
        var target = st.start + p * (st.end - st.start);
        window.scrollTo({ top: target, behavior: 'auto' });
        gsap.set(track, { x: -p * d });
      }
      viewport.addEventListener('focusin', onFocus);
      return function () {
        viewport.removeEventListener('focusin', onFocus);
        root.classList.remove('ig-pinned');
        gsap.set(track, { clearProps: 'x' });
      };
    });

    initThemeAndNav();

    mm.add('(prefers-reduced-motion: no-preference)', function () {
      /* Hero: image settles deeper and the headline lifts as you scroll away */
      gsap.to('[data-slider]', { yPercent: 10, ease: MOTION.ease.none,
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to('.hero-layout', { yPercent: -8, opacity: 0.35, ease: MOTION.ease.none,
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

      /* Rotating stamps tied to page scroll */
      $$('[data-spin]').forEach(function (svg) {
        gsap.to(svg, {
          rotation: 360, transformOrigin: '50% 50%', ease: MOTION.ease.none,
          scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 0.5 }
        });
      });

      /* Ticker moves with scroll only (no autoplay) */
      gsap.fromTo('[data-ticker]', { xPercent: 0 }, {
        xPercent: -32, ease: MOTION.ease.none,
        scrollTrigger: { trigger: '.ticker', start: 'top bottom', end: 'bottom top', scrub: 0.4 }
      });

      /* Section headings: masked word rise */
      $$('[data-split]:not([data-split="hero"])').forEach(function (h) {
        var w = splitWords(h, true);
        gsap.fromTo(w, { yPercent: 110 }, {
          yPercent: 0, duration: MOTION.dur.slow, ease: MOTION.ease.out, stagger: MOTION.stagger.words,
          onComplete: function () { h.classList.add('split-done'); },
          scrollTrigger: { trigger: h, start: MOTION.start.heading, once: true }
        });
      });

      /* Generic reveals */
      ScrollTrigger.batch('[data-reveal]', {
        start: MOTION.start.reveal, once: true,
        onEnter: function (els) {
          gsap.fromTo(els, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: MOTION.dur.base, ease: MOTION.ease.soft, stagger: 0.08, overwrite: true });
        }
      });

      /* Projects: clip reveal + image settle + gentle parallax */
      $$('[data-project]').forEach(function (card) {
        var media = $('[data-media]', card);
        var img = $('img', media);
        var meta = $('.project-meta', card);
        var r = getComputedStyle(media).borderTopLeftRadius || '16px';
        gsap.set(img, { scale: 1.14 });
        gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 86%', once: true } })
          .fromTo(media, { clipPath: 'inset(14% 8% 14% 8% round ' + r + ')' },
            { clipPath: 'inset(0% 0% 0% 0% round ' + r + ')', duration: MOTION.dur.xslow, ease: MOTION.ease.inOut, clearProps: 'clipPath' })
          .fromTo(img, { scale: 1.42 }, { scale: 1.14, duration: 1.8, ease: MOTION.ease.out }, 0)
          .fromTo(meta, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: MOTION.dur.base, ease: MOTION.ease.soft }, 0.45);
        gsap.fromTo(img, { yPercent: -5 }, {
          yPercent: 5, ease: MOTION.ease.none,
          scrollTrigger: { trigger: media, start: 'top bottom', end: 'bottom top', scrub: true }
        });
      });

      /* Instagram cards on small screens: staggered entrance */
      ScrollTrigger.batch('.ig-track > li', {
        start: 'top 92%', once: true,
        onEnter: function (els) {
          if (root.classList.contains('ig-pinned')) return;
          gsap.fromTo(els, { opacity: 0, x: 40 }, { opacity: 1, x: 0, duration: MOTION.dur.base, ease: MOTION.ease.soft, stagger: 0.07 });
        }
      });

      /* About statement: words brighten as you read */
      var statement = $('[data-scrub-words]');
      if (statement) {
        var sw = splitWords(statement, false);
        gsap.fromTo(sw, { opacity: 0.18 }, {
          opacity: 1, ease: MOTION.ease.none, stagger: 0.1,
          scrollTrigger: { trigger: statement, start: 'top 82%', end: 'bottom 50%', scrub: true }
        });
      }

      /* Services and contact rows */
      [['[data-service]', '.services'], ['[data-contact-row]', '.contact-list']].forEach(function (pair) {
        var items = $$(pair[0]);
        if (!items.length) return;
        gsap.fromTo(items, { opacity: 0, y: 32 }, {
          opacity: 1, y: 0, duration: MOTION.dur.base, ease: MOTION.ease.soft, stagger: MOTION.stagger.items,
          scrollTrigger: { trigger: pair[1], start: 'top 85%', once: true }
        });
      });

      /* Footer wordmark rises from its baseline */
      var mark = $('[data-footer-mark] svg');
      if (mark) {
        gsap.fromTo(mark, { yPercent: 100 }, {
          yPercent: 0, duration: MOTION.dur.xslow, ease: MOTION.ease.out,
          scrollTrigger: { trigger: '[data-footer-mark]', start: 'top 96%', once: true }
        });
      }
    });

    /* Pointer-only flourishes */
    if (finePointer) {
      mm.add('(prefers-reduced-motion: no-preference)', function () {
        var cursor = $('[data-cursor]');
        var xTo = gsap.quickTo(cursor, 'x', { duration: 0.45, ease: 'power3' });
        var yTo = gsap.quickTo(cursor, 'y', { duration: 0.45, ease: 'power3' });
        function move(e) { xTo(e.clientX); yTo(e.clientY); }
        window.addEventListener('pointermove', move, { passive: true });
        var cards = $$('[data-project]');
        function enter(e) { gsap.set(cursor, { x: e.clientX, y: e.clientY }); gsap.to(cursor, { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(1.6)' }); }
        function leave() { gsap.to(cursor, { scale: 0, opacity: 0, duration: 0.3, ease: 'power2.in' }); }
        cards.forEach(function (c) { c.addEventListener('pointerenter', enter); c.addEventListener('pointerleave', leave); });

        var mags = $$('[data-magnetic]');
        function magMove(e) {
          var el = e.currentTarget, r = el.getBoundingClientRect();
          gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * 0.22, y: (e.clientY - r.top - r.height / 2) * 0.32, duration: 0.4, ease: 'power3.out' });
        }
        function magLeave(e) { gsap.to(e.currentTarget, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.45)' }); }
        mags.forEach(function (m) { m.addEventListener('pointermove', magMove); m.addEventListener('pointerleave', magLeave); });

        return function () {
          window.removeEventListener('pointermove', move);
          cards.forEach(function (c) { c.removeEventListener('pointerenter', enter); c.removeEventListener('pointerleave', leave); });
          mags.forEach(function (m) { m.removeEventListener('pointermove', magMove); m.removeEventListener('pointerleave', magLeave); gsap.set(m, { clearProps: 'transform' }); });
        };
      });
    }

    /* Recalculate once fonts and images settle */
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
    window.addEventListener('load', function () { ScrollTrigger.refresh(); });
  }

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */
  initYear();
  initCopyEmail();
  initMenu();
  initIgNativeProgress();
  initReviewMode();
  initPosters();

  if (!hasGSAP) {
    initHeroSlider();
    /* Motion library missing: make sure nothing stays hidden */
    root.classList.remove('motion', 'show-intro');
    root.classList.add('intro-done');
    initNavObserverFallback();
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  try {
    initHeroSlider();
    initIntroAndHero();
    initScrollMotion();
  } catch (err) {
    /* Never leave content hidden because of an animation error */
    root.classList.remove('motion', 'show-intro');
    root.classList.add('intro-done');
    if (window.console) console.warn('[motion] disabled:', err);
  }

  /* If the user toggles reduced motion at runtime, reload state cleanly */
  reduceMQ.addEventListener('change', function () { window.location.reload(); });
})();

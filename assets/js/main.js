/* PATENT Lab · shared behavior. No dependencies. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches || root.classList.contains('motion-paused');

  /* ---------- Theme toggle (initial theme is set inline in <head> to avoid a flash) ---------- */
  document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
    var sync = function () {
      var dark = root.getAttribute('data-theme') === 'dark';
      btn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    };
    sync();
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) {}
      sync();
    });
  });

  /* ---------- Pause / play all animations (WCAG 2.2.2); the choice is remembered ---------- */
  document.querySelectorAll('[data-motion-toggle]').forEach(function (btn) {
    var sync = function () {
      var paused = root.classList.contains('motion-paused');
      btn.setAttribute('aria-pressed', String(paused));
      btn.setAttribute('aria-label', paused ? 'Play animations' : 'Pause animations');
      btn.setAttribute('title', paused ? 'Play animations' : 'Pause animations');
    };
    sync();
    btn.addEventListener('click', function () {
      var paused = !root.classList.contains('motion-paused');
      root.classList.toggle('motion-paused', paused);
      try { localStorage.setItem('motion', paused ? 'paused' : 'playing'); } catch (e) {}
      document.dispatchEvent(new CustomEvent('patent:motion', { detail: { paused: paused } }));
      sync();
    });
  });

  /* ---------- Tell screen-reader users when a link opens a new tab, including links rendered later ---------- */
  var markNewTab = function (scope) {
    (scope.querySelectorAll ? scope.querySelectorAll('a[target="_blank"]') : []).forEach(function (a) {
      if (a.querySelector('.sr-newtab')) return;
      var s = document.createElement('span'); s.className = 'sr-only sr-newtab'; s.textContent = ' (opens in a new tab)';
      a.appendChild(s);
    });
  };
  markNewTab(document);
  if ('MutationObserver' in window) {
    new MutationObserver(function (list) { list.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) { if (n.matches && n.matches('a[target="_blank"]')) markNewTab(n.parentNode); else markNewTab(n); } }); }); })
      .observe(document.body, { childList: true, subtree: true });
  }

  /* ---------- Nav: frosted once scrolled, mobile menu ---------- */
  var nav = document.querySelector('.nav');
  if (nav) {
    var onScrollNav = function () { nav.classList.toggle('is-scrolled', window.scrollY > 8); };
    onScrollNav();
    window.addEventListener('scroll', onScrollNav, { passive: true });

    var menuBtn = nav.querySelector('.nav__menu');
    if (menuBtn) {
      var setMenu = function (open) {
        nav.classList.toggle('menu-open', open);
        menuBtn.setAttribute('aria-expanded', String(open));
        menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      };
      menuBtn.addEventListener('click', function () { setMenu(!nav.classList.contains('menu-open')); });
      nav.querySelectorAll('.nav__links a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
      window.matchMedia('(min-width: 861px)').addEventListener('change', function (e) { if (e.matches) setMenu(false); });
    }
  }

  /* ---------- Reveals (CSS does the work natively; this is the fallback and starts line drawings) ---------- */
  var io = ('IntersectionObserver' in window && !reduceMotion) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px' }) : null;
  var observe = function (els) {
    els.forEach(function (el) { if (io) io.observe(el); else el.classList.add('is-in'); });
  };
  observe(document.querySelectorAll('.reveal'));
  /* Pages that render content from JSON register their new elements here */
  window.PATENT = { observe: observe };

  /* ---------- Live stats from the data files, so the numbers never go stale ----------
     Publications and citations both come from metrics.json, the same source as the Publications page. */
  var setNum = function (sel, n) { var el = document.querySelector(sel); if (el && typeof n === 'number') el.textContent = n.toLocaleString('en-US'); };
  var longDate = function (iso) {
    var d = new Date(iso + 'T12:00:00');
    return isNaN(d) ? iso : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  };
  if (window.fetch && document.querySelector('[data-count-pubs], [data-count-citations], [data-metrics-date]')) {
    fetch('assets/data/metrics.json').then(function (r) { return r.json(); }).then(function (d) {
      setNum('[data-count-pubs]', d.lab.publications);
      setNum('[data-count-citations]', d.lab.citations);
      document.querySelectorAll('[data-metrics-date]').forEach(function (el) { el.textContent = longDate(d.updated); });
    }).catch(function () {});
  }
  if (window.fetch && document.querySelector('[data-count-members]')) {
    fetch('assets/data/people.json').then(function (r) { return r.json(); }).then(function (d) {
      setNum('[data-count-members]', d.people.length);
    }).catch(function () {});
  }

  /* ---------- Horizontal rail buttons ---------- */
  document.querySelectorAll('[data-rail]').forEach(function (wrap) {
    var rail = wrap.querySelector('.rail');
    var prev = wrap.querySelector('[data-rail-prev]');
    var next = wrap.querySelector('[data-rail-next]');
    if (!rail || !prev || !next) return;
    var by = function () { var c = rail.querySelector('.card'); return c ? c.getBoundingClientRect().width + 18 : 400; };
    var update = function () {
      prev.disabled = rail.scrollLeft < 4;
      next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4;
    };
    prev.addEventListener('click', function () { rail.scrollBy({ left: -by(), behavior: reduceMotion ? 'auto' : 'smooth' }); });
    next.addEventListener('click', function () { rail.scrollBy({ left: by(), behavior: reduceMotion ? 'auto' : 'smooth' }); });
    rail.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  });

  /* ---------- Research sub-nav: highlight the section in view ---------- */
  var subLinks = document.querySelectorAll('.subnav a[href^="#"]');
  if (subLinks.length && 'IntersectionObserver' in window) {
    var map = {};
    subLinks.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        subLinks.forEach(function (a) { a.classList.remove('is-active'); });
        var a = map[en.target.id];
        if (a) {
          a.classList.add('is-active');
          /* scroll only the pill row sideways; scrollIntoView would also nudge the page */
          var row = a.closest('ul');
          if (row && row.scrollWidth > row.clientWidth) row.scrollTo({ left: a.offsetLeft - 24, behavior: 'smooth' });
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(map).forEach(function (id) { var s = document.getElementById(id); if (s) spy.observe(s); });
  }

  /* ---------- Footer year ---------- */
  document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();

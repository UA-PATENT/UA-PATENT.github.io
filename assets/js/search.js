/* PATENT Lab · site search. No dependencies, no build step.
   The first time a visitor opens search, it reads the site's pages and data files in the browser and searches them.
   New text on a page is searchable as soon as it is published. To add a page to search, add it to PAGES below. */
(function () {
  'use strict';
  var me = document.currentScript;
  var BASE = new URL('../../', me ? me.src : location.href);   /* site root, also from 404.html on any path */
  var PAGES = [
    ['index.html', 'Home'], ['research.html', 'Research'], ['people.html', 'People'], ['publications.html', 'Publications'],
    ['news.html', 'News'], ['funding.html', 'Funding'], ['about.html', 'About'], ['contact.html', 'Contact'],
    ['accessibility.html', 'Accessibility']
  ];
  var LIMIT = 30;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function url(path) { return new URL(path, BASE).href; }
  /* query words, lightly stemmed so "spiking" also finds "spike" and "papers" finds "paper" */
  function terms(q) {
    return norm(q).split(/[^a-z0-9]+/).filter(Boolean).map(function (w) {
      if (w.length > 5 && /ing$/.test(w)) return w.slice(0, -3);
      if (w.length > 3 && /[^sui]s$/.test(w)) return w.slice(0, -1);
      return w;
    });
  }
  /* position of w in text; words under 3 letters must start a word ("cv" should not match inside other words) */
  function find(text, w) {
    if (w.length > 2) return text.indexOf(w);
    var m = new RegExp('(^|[^a-z0-9])' + w).exec(text);
    return m ? m.index + m[1].length : -1;
  }

  /* ---------- Build the index ---------- */
  var SKIP = /^(SCRIPT|STYLE|NOSCRIPT|SVG|TEMPLATE|BUTTON|SELECT|IFRAME|FORM)$/;
  function pageSections(html, file, pageName) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var main = doc.querySelector('main');
    if (!main) return [];
    var out = [], cur = null, anchor = '', h2 = '';
    var push = function () {
      if (!cur) return;
      cur.text = cur.text.replace(/\s+/g, ' ').trim();
      if (cur.text || cur.heading) out.push(cur);
    };
    var start = function (title, id, heading) {
      push();
      cur = { type: 'Page', page: pageName + (heading === 3 && h2 ? ' · ' + h2 : ''), title: title, heading: heading, text: '', href: url(file + (id ? '#' + id : '')) };
    };
    start(pageName, '');
    (function walk(node) {
      for (var n = node.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3) { cur.text += n.nodeValue + ' '; continue; }
        if (n.nodeType !== 1 || SKIP.test(n.tagName.toUpperCase()) || n.getAttribute('aria-hidden') === 'true' || n.hasAttribute('hidden')) continue;
        if (/^H[1-3]$/.test(n.tagName)) {
          var section = n.closest('[id]:not(main)');
          if (n.id) anchor = n.id; else if (section && section !== main) anchor = section.id;
          if (n.tagName === 'H1') anchor = '';
          var title = n.textContent.replace(/\s+/g, ' ').trim();
          if (n.tagName === 'H2') h2 = title.replace(/\.$/, '');
          if (n.tagName === 'H1') h2 = '';
          start(title, anchor, n.tagName === 'H3' ? 3 : true);
          continue;
        }
        walk(n);
        if (/^(P|LI|DD|DT|DIV|H4)$/.test(n.tagName)) cur.text += ' ';
      }
    })(main);
    push();
    return out;
  }

  var index = null, loading = null;
  function load() {
    if (index) return Promise.resolve(index);
    if (loading) return loading;
    var get = function (p, kind) { return fetch(url(p)).then(function (r) { if (!r.ok) throw new Error(r.status); return r[kind](); }); };
    var pages = Promise.all(PAGES.map(function (p) {
      return get(p[0], 'text').then(function (h) { return pageSections(h, p[0], p[1]); }).catch(function () { return []; });
    }));
    var people = get('assets/data/people.json', 'json').then(function (d) {
      return d.people.map(function (p) {
        var campus = p.campus === 'msu' ? 'Mississippi State University (MSU)' : 'The University of Alabama (UA)';
        return { type: 'Person', title: p.name, text: [p.role, p.interests, campus].filter(Boolean).join(' · '),
                 href: url('people.html?campus=' + (p.campus || 'ua') + '#g-' + p.group) };
      });
    }).catch(function () { return []; });
    var pubs = get('assets/data/publications.json', 'json').then(function (d) {
      return d.publications.map(function (p) {
        return { type: 'Publication', title: p.title, text: [p.authors, p.venue, p.year].filter(Boolean).join(' · '),
                 href: url('publications.html?q=' + encodeURIComponent(p.title.replace(/[^\w\s-]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 6).join(' '))) };
      });
    }).catch(function () { return []; });
    var news = get('assets/data/news.json', 'json').then(function (d) {
      return (d.news || []).map(function (n) {
        return { type: 'News', title: n.headline, text: [n.date, n.source, n.people].filter(Boolean).join(' · '),
                 href: n.link ? url(n.link) : url('news.html') };
      });
    }).catch(function () { return []; });
    loading = Promise.all([pages, people, pubs, news]).then(function (r) {
      index = [].concat.apply([], r[0]).concat(r[1], r[2], r[3]);
      index.forEach(function (e) { e.nt = norm(e.title); e.nx = norm(e.text); });
      return index;
    });
    return loading;
  }

  /* ---------- Search ---------- */
  function search(q) {
    var words = terms(q);
    if (!words.length) return [];
    var hits = [];
    index.forEach(function (e) {
      var score = 0;
      for (var i = 0; i < words.length; i++) {
        var w = words[i], inT = find(e.nt, w), inX = find(e.nx, w);
        if (inT < 0 && inX < 0) return;                      /* every word must appear */
        if (inT > -1) score += 10 + (inT === 0 || /[^a-z0-9]/.test(e.nt[inT - 1]) ? 6 : 0);
        if (inX > -1) score += 2 + (/[^a-z0-9]/.test(e.nx[inX - 1] || ' ') ? 1 : 0);
      }
      if (e.nt === norm(q).trim()) score += 30;
      hits.push({ e: e, s: score });
    });
    hits.sort(function (a, b) { return b.s - a.s; });
    return hits.slice(0, LIMIT).map(function (h) { return h.e; });
  }

  /* Highlight the query words; positions are found in the normalized text, which has the same length here */
  function mark(text, words) {
    var n = norm(text), ranges = [];
    words.forEach(function (w) { var i = 0, e; while ((i = n.indexOf(w, i)) > -1) { e = i + w.length; while (e < n.length && /[a-z0-9]/.test(n[e])) e++; ranges.push([i, e]); i = e; } });
    if (!ranges.length || n.length !== text.length) return esc(text);
    ranges.sort(function (a, b) { return a[0] - b[0]; });
    var out = '', at = 0;
    ranges.forEach(function (r) { if (r[0] < at) return; out += esc(text.slice(at, r[0])) + '<mark>' + esc(text.slice(r[0], r[1])) + '</mark>'; at = r[1]; });
    return out + esc(text.slice(at));
  }
  function snippet(text, words) {
    var n = norm(text), first = -1;
    words.forEach(function (w) { var i = n.indexOf(w); if (i > -1 && (first < 0 || i < first)) first = i; });
    if (first < 0) return text.length > 160 ? text.slice(0, 157) + '…' : text;
    var from = Math.max(0, first - 60), to = Math.min(text.length, first + 110);
    return (from ? '…' : '') + text.slice(from, to).trim() + (to < text.length ? '…' : '');
  }

  /* ---------- Dialog ---------- */
  var dlg, input, list, status, active = -1, results = [];
  function build() {
    dlg = document.createElement('dialog');
    dlg.className = 'site-search';
    dlg.setAttribute('aria-labelledby', 'search-title');
    dlg.innerHTML =
      '<div class="site-search__panel">' +
        '<h2 id="search-title" class="sr-only">Search the PATENT Lab website</h2>' +
        '<div class="site-search__bar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
          '<input type="search" placeholder="Search people, papers, news, and pages" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="search-results" aria-autocomplete="list" aria-label="Search the website">' +
          '<button type="button" class="site-search__close" aria-label="Close search">Esc</button></div>' +
        '<p class="site-search__status" role="status" aria-live="polite"></p>' +
        '<ul class="site-search__results" id="search-results" role="listbox" aria-label="Search results"></ul>' +
        '<p class="site-search__hint" aria-hidden="true"><kbd>↑</kbd><kbd>↓</kbd> to move · <kbd>Enter</kbd> to open · <kbd>/</kbd> to search from any page</p>' +
      '</div>';
    document.body.appendChild(dlg);
    input = dlg.querySelector('input'); list = dlg.querySelector('ul'); status = dlg.querySelector('.site-search__status');
    dlg.querySelector('.site-search__close').addEventListener('click', close);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });   /* click on the backdrop */
    dlg.addEventListener('close', function () { var b = document.querySelector('[data-search-open]'); if (b) b.setAttribute('aria-expanded', 'false'); });
    var t;
    input.addEventListener('input', function () { clearTimeout(t); t = setTimeout(run, 80); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!results.length) return;
        setActive((active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
      } else if (e.key === 'Enter') {
        var a = list.querySelectorAll('a')[active < 0 ? 0 : active];
        if (a) { e.preventDefault(); go(a); }
      }
    });
  }
  function setActive(i) {
    var items = list.querySelectorAll('[role="option"]');
    items.forEach(function (el, j) { el.setAttribute('aria-selected', String(j === i)); });
    active = i;
    if (items[i]) { input.setAttribute('aria-activedescendant', items[i].id); items[i].scrollIntoView({ block: 'nearest' }); }
    else input.removeAttribute('aria-activedescendant');
  }
  function go(a) {
    var same = a.href.split('#')[0] === location.href.split('#')[0];
    close();
    if (same && a.hash) { location.hash = a.hash; var t = document.getElementById(a.hash.slice(1)); if (t) t.scrollIntoView({ block: 'start' }); }
    else location.href = a.href;
  }
  function run() {
    var q = input.value.trim();
    var words = terms(q);
    if (!q) { list.innerHTML = ''; status.textContent = ''; results = []; input.setAttribute('aria-expanded', 'false'); setActive(-1); return; }
    if (!index) { status.textContent = 'Loading…'; load().then(run); return; }
    results = search(q);
    status.textContent = results.length ? results.length + (results.length === LIMIT ? '+ results' : results.length === 1 ? ' result' : ' results') : 'No results for “' + q + '”. Try fewer or different words.';
    list.innerHTML = results.map(function (e, i) {
      var where = e.type === 'Page' ? e.page : e.type;
      return '<li role="option" id="sr-' + i + '" aria-selected="false"><a href="' + esc(e.href) + '" tabindex="-1">' +
        '<span class="site-search__type">' + esc(where) + '</span>' +
        '<span class="site-search__title">' + mark(e.title, words) + '</span>' +
        (e.text ? '<span class="site-search__snip">' + mark(snippet(e.text, words), words) + '</span>' : '') +
      '</a></li>';
    }).join('');
    list.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function (ev) { if (!ev.metaKey && !ev.ctrlKey && !ev.shiftKey) { ev.preventDefault(); go(a); } }); });
    input.setAttribute('aria-expanded', String(results.length > 0));
    setActive(results.length ? 0 : -1);
  }
  function open() {
    if (!dlg) build();
    if (dlg.open) { input.focus(); return; }
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    var b = document.querySelector('[data-search-open]'); if (b) b.setAttribute('aria-expanded', 'true');
    input.focus(); input.select();
    load();
  }
  function close() { if (dlg && dlg.open) { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); } var b = document.querySelector('[data-search-open]'); if (b) b.focus(); }

  document.querySelectorAll('[data-search-open]').forEach(function (b) { b.addEventListener('click', open); });
  document.addEventListener('keydown', function (e) {
    var typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || '')) || e.target.isContentEditable;
    if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); open(); }
    else if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); open(); }
  });
})();

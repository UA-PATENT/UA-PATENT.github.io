/* Renders assets/data/people.json into the People page.
   To add or update someone, edit people.json only. See README for the fields. */
(function () {
  'use strict';
  var mount = document.getElementById('people');
  if (!mount) return;

  var ICONS = {
    email: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>',
    scholar: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3 1 9.5l4 2.36v5.3C5 19.3 8.13 21 12 21s7-1.7 7-3.84v-5.3l2-1.18V17h2V9.5L12 3Zm0 2.32 7.06 4.18L12 13.68 4.94 9.5 12 5.32ZM7 13.04l5 2.96 5-2.96v4.07c-.31.62-2.17 1.89-5 1.89s-4.69-1.27-5-1.89v-4.07Z"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4v11H3v-11Zm6.5 0h3.83v1.5h.06c.53-.95 1.84-1.95 3.79-1.95 4.05 0 4.8 2.53 4.8 5.83v5.62h-4v-4.98c0-1.19-.02-2.72-1.75-2.72-1.75 0-2.02 1.3-2.02 2.63v5.07h-4v-11Z"/></svg>',
    github: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.89 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.56 9.56 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/></svg>',
    website: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>'
  };

  /* Blank portrait: a neutral head-and-shoulders silhouette that follows the theme colors */
  var BLANK = '<svg viewBox="0 0 200 220" fill="currentColor" aria-hidden="true" preserveAspectRatio="xMidYMax meet"><circle cx="100" cy="78" r="44"/><path d="M14 220c0-52 38-86 86-86s86 34 86 86z"/></svg>';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  function portrait(p, eager) {
    if (!p.photo) return '<div class="portrait portrait--blank">' + BLANK + '</div>';
    var b = esc(p.photo);
    return '<div class="portrait"><picture>' +
      '<source type="image/avif" srcset="' + b + '-480.avif 480w, ' + b + '-800.avif 800w" sizes="(max-width: 560px) 90vw, 300px">' +
      '<img src="' + b + '.jpg" alt="Portrait of ' + esc(p.name) + '" width="800" height="1000" decoding="async"' + (eager ? '' : ' loading="lazy"') + '>' +
      '</picture></div>';
  }

  function link(kind, href, name) {
    var labels = { email: 'Email ', scholar: 'Google Scholar profile of ', linkedin: 'LinkedIn profile of ', github: 'GitHub profile of ', website: 'Personal website of ' };
    var ext = kind === 'email' ? '' : ' target="_blank" rel="noopener"';
    var url = kind === 'email' ? 'mailto:' + href : href;
    return '<a class="icon-btn" href="' + esc(url) + '"' + ext + ' aria-label="' + labels[kind] + esc(name) + '" title="' + (kind === 'email' ? esc(href) : labels[kind].replace(/ of $/, '')) + '">' + ICONS[kind] + '</a>';
  }

  var metrics = {};
  var CAMPUS = {
    ua: { abbr: 'UA', name: 'The University of Alabama' },
    msu: { abbr: 'MSU', name: 'Mississippi State University' }
  };
  /* Students are listed by last name. The last name is everything after the first name ("Maryam Akhavan Aghdam" → "Akhavan Aghdam");
     set "lastName" in people.json when that rule is wrong, e.g. for a middle name. Faculty and staff keep the order in people.json. */
  var STUDENT_GROUPS = { phd: 1, ms: 1, ug: 1 };
  function lastName(p) {
    if (p.lastName) return p.lastName;
    var words = p.name.replace(/^(Dr|Prof)\.?\s+/i, '').trim().split(/\s+/);
    return words.length > 1 ? words.slice(1).join(' ') : words[0];
  }
  function byLastName(a, b) {
    return lastName(a).localeCompare(lastName(b), 'en', { sensitivity: 'base' }) || a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
  }

  function fmt(n) { return Number(n).toLocaleString('en-US'); }

  /* Affiliation on every card: a UA or MSU badge and the university's full name (campus defaults to UA) */
  function affiliation(p) {
    var key = CAMPUS[p.campus] ? p.campus : 'ua', c = CAMPUS[key];
    return '<p class="person__campus"><span class="campus-badge campus-badge--' + key + '" aria-hidden="true">' + c.abbr + '</span>' +
      '<span class="sr-only">Affiliation: </span>' + c.name + '</p>';
  }

  function card(p, i) {
    var links = ['email', 'scholar', 'linkedin', 'github', 'website']
      .filter(function (k) { return p[k]; })
      .map(function (k) { return link(k, p[k], p.name); }).join('');
    var sid = /user=([\w-]+)/.exec(p.scholar || '');
    var m = sid && metrics[sid[1]];
    var stats = m ? '<p class="person__stats" title="Google Scholar, all time"><span><b>' + fmt(m.citations) + '</b> citations</span><span><b>' + m.hIndex + '</b> h-index</span></p>' : '';
    return '<li class="person' + (p.rowStart ? ' person--row-start' : '') + ' reveal" style="--d:' + (i % 4) * 0.06 + 's">' +
      portrait(p, i < 4) +
      '<div class="person__body">' +
        affiliation(p) +
        '<h3 class="person__name">' + esc(p.name) + '</h3>' +
        '<p class="person__role">' + esc(p.role || '') + '</p>' +
        (p.interests ? '<p class="person__interests"><span class="sr-only">Research interests: </span>' + esc(p.interests) + '</p>' : '') +
        (p.office ? '<p class="person__office">' + esc(p.office) + '</p>' : '') +
        stats +
        (links ? '<div class="person__links">' + links + '</div>' : '') +
      '</div></li>';
  }

  /* Campus filter: people.html?campus=ua or ?campus=msu (linked from the Home campus cards) */
  var chips = Array.prototype.slice.call(document.querySelectorAll('[data-campus]'));
  var campus = new URLSearchParams(location.search).get('campus');
  if (!CAMPUS[campus]) campus = 'all';

  function render(data) {
    chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-campus') === campus)); });
    var shown = data.people.filter(function (p) { return campus === 'all' || (p.campus || 'ua') === campus; });
    var count = document.querySelector('[data-people-count]');
    if (count) count.textContent = shown.length + (campus === 'all' ? ' people across both campuses' : ' people at ' + (campus === 'ua' ? 'The University of Alabama' : 'Mississippi State University'));
    mount.innerHTML = data.groups.map(function (g) {
      var members = shown.filter(function (p) { return p.group === g.id; });
      if (STUDENT_GROUPS[g.id]) members.sort(byLastName);
      if (!members.length) return '';
      /* Faculty: the lab leads ("lead": true) share the first row, in people.json order; the rest of the faculty
         start on the next row, sorted by last name */
      if (g.id === 'faculty') {
        var leads = members.filter(function (p) { return p.lead; });
        var rest = members.filter(function (p) { return !p.lead; }).sort(byLastName);
        members = leads.concat(rest).map(function (p, k) {
          return Object.assign({}, p, { rowStart: leads.length > 0 && k === leads.length });
        });
      }
      return '<section class="people-group" aria-labelledby="g-' + g.id + '">' +
        '<div class="people-group__head reveal"><h2 id="g-' + g.id + '">' + esc(g.title) + '</h2><span>' + String(members.length).padStart(2, '0') + '</span></div>' +
        '<ul class="people' + (g.id === 'faculty' ? ' people--faculty' : '') + '">' + members.map(card).join('') + '</ul>' +
      '</section>';
    }).join('');
    mount.removeAttribute('aria-busy');
    if (window.PATENT && window.PATENT.observe) window.PATENT.observe(mount.querySelectorAll('.reveal'));
  }

  Promise.all([
    fetch('assets/data/people.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }),
    fetch('assets/data/metrics.json').then(function (r) { return r.json(); }).catch(function () { return { faculty: {} }; })
  ])
    .then(function (res) {
      var data = res[0];
      metrics = res[1].people || {};
      render(data);
      /* sections are rendered after load, so honor links like people.html#g-faculty now */
      if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView({ block: 'start' }); }
      chips.forEach(function (c) {
        c.addEventListener('click', function () {
          campus = c.getAttribute('data-campus');
          var qs = new URLSearchParams(location.search);
          if (campus === 'all') qs.delete('campus'); else qs.set('campus', campus);
          history.replaceState(null, '', location.pathname + (qs.toString() ? '?' + qs : '') + location.hash);
          render(data);
        });
      });
    })
    .catch(function () {
      mount.innerHTML = '<p class="empty">The team list could not be loaded. Please refresh the page, or email <a href="mailto:cs-patent@ua.edu">cs-patent@ua.edu</a>.</p>';
    });
})();

/* Cotidal site behaviour */
(function () {
  /* ---------- Mobile nav ---------- */
  var t = document.getElementById('navToggle'), l = document.getElementById('navLinks');
  if (t && l) t.addEventListener('click', function () {
    var open = l.getAttribute('data-open') === 'true';
    l.setAttribute('data-open', String(!open));
    t.setAttribute('aria-expanded', String(!open));
  });

  /* ---------- Slices graphic ----------
     One circle in four equal wedges, clockwise from the top: bookkeeping,
     financial control, finance leadership, board presence. Each wedge is
     named on the circle itself.
       - the WAVE in a wedge is what the business has today at that level
       - the DOTTED ARC is the planned end state for that level
       - the PLUG slots in between the two to close the gap. A gap can be
         plugged three ways: add to the employed team (nearest the wave),
         automate (navy), or Cotidal (blue, outermost)
       - the green RING is the one person who owns the result            */
  var NS = 'http://www.w3.org/2000/svg';
  var C = 180, R = 124, RING = 158, GAP = 4;
  var LABELS = ['BOOKKEEPING', 'FINANCIAL CONTROL', 'FINANCE LEADERSHIP', 'BOARD PRESENCE'];
  var NAMES = ['bookkeeping', 'financial control', 'finance leadership', 'board presence'];
  var LEVEL = [0, 0.25, 0.5, 0.75, 1];                       /* slider positions 0..4 */
  var HAVE_WORD = ['None', 'A little', 'Some', 'Most', 'All'];
  var END_WORD = ['Not needed', 'Light', 'Moderate', 'Substantial', 'Full'];
  var ROUTE_FILL = ['#0964E6', '#0F1850', '#9DAAD3'];        /* cotidal, automate, hire */
  var ROUTE_WORD = ['Cotidal', 'automation', 'a hire'];
  var EXAMPLES = [                    /* businesses the Home graphic moves between */
    { have: [0.9, 0.4, 0, 0], end: [1, 1, 0.75, 0.5], mix: [[0, 1, 0], [0.6, 0.4, 0], [1, 0, 0], [1, 0, 0]] },
    { have: [0.15, 0.85, 0.3, 0], end: [0.75, 1, 1, 0.75], mix: [[0.5, 0.5, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0]] },
    { have: [1, 1, 0.55, 0], end: [1, 1, 1, 1], mix: [[1, 0, 0], [1, 0, 0], [0.5, 0, 0.5], [1, 0, 0]] },
    { have: [0.1, 0, 0, 0], end: [1, 0.75, 0.5, 0.25], mix: [[0.3, 0.3, 0.4], [0.7, 0.3, 0], [1, 0, 0], [1, 0, 0]] }
  ];
  function copyMix(m) { return m.map(function (x) { return x.slice(); }); }
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var uid = 0;

  function mk(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function xy(r, deg) {
    var a = deg * Math.PI / 180;
    return (C + r * Math.cos(a)).toFixed(1) + ' ' + (C + r * Math.sin(a)).toFixed(1);
  }
  function ease(x) { return x * x * x * (x * (6 * x - 15) + 10); }   /* slow in, slow out */
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function list(a) { return a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0]; }

  /* Static mini version for the navy panels: four equal quarters, one lit. */
  function mini(el) {
    var hl = el.getAttribute('data-hl') || '', keys = ['bk', 'fc', 'fl', 'bp'];
    var out = '<svg viewBox="0 0 360 360" role="img" aria-label="The four slices, with this one highlighted">';
    out += '<circle cx="180" cy="180" r="' + RING + '" fill="none" stroke="' + (hl === 'owner' ? '#17E869' : 'rgba(255,255,255,0.30)') +
      '" stroke-width="' + (hl === 'owner' ? 6 : 3) + '"/>';
    keys.forEach(function (k, i) {
      var a0 = -90 + i * 90 + 1.4, a1 = a0 + 90 - 2.8, on = hl === k;
      out += '<path d="M' + xy(0, 0) + 'L' + xy(R, a0) + 'A' + R + ' ' + R + ' 0 0 1 ' + xy(R, a1) + 'Z" fill="' +
        (on ? '#2D7BF0' : 'rgba(255,255,255,0.10)') + '" stroke="' + (on ? '#FFFFFF' : 'rgba(255,255,255,0.30)') +
        '" stroke-width="' + (on ? 3 : 1.5) + '"/>';
    });
    el.innerHTML = out + '</svg>';
  }

  function Wave(el) {
    var self = this, id = 'cw' + (++uid);
    this.el = el;
    this.sliders = el.querySelectorAll('input[type="range"]');
    this.chips = el.querySelectorAll('.chip');
    this.views = el.querySelectorAll('.view button');
    this.phase = el.parentNode.querySelector('.phase');
    this.morph = el.hasAttribute('data-morph');
    this.cur = { have: EXAMPLES[0].have.slice(), end: EXAMPLES[0].end.slice(), mix: copyMix(EXAMPLES[0].mix) };
    this.target = { have: this.cur.have.slice(), end: this.cur.end.slice(), mix: copyMix(this.cur.mix) };
    this.p = this.morph && !calm ? 0 : 1;      /* how far the plugs are in: 0 today, 1 end state */
    this.pT = this.p;
    this.t = 0; this.last = 0; this.held = 0; this.ex = 0; this.visible = true;
    var svg = mk('svg', { viewBox: '0 0 360 360', role: 'img',
      'aria-label': 'Four equal wedges: bookkeeping, financial control, finance leadership and board presence. In each, a wave shows what is in place today, a dotted arc shows the planned end state, and a plug closes the gap between them.' });
    var defs = mk('defs', {}, svg);
    mk('circle', { cx: C, cy: C, r: RING, fill: 'none', stroke: '#17E869', 'stroke-width': 5 }, svg);
    this.bed = []; this.have = []; this.line = []; this.goal = []; this.plug = []; this.piece = [];
    var D = 1.7, apex = D / Math.sin(Math.PI / 4), i;
    for (i = 0; i < 4; i++) {
      var a0 = -90 + i * 90, mid = (a0 + 45) * Math.PI / 180, trim = Math.asin(D / R) * 180 / Math.PI;
      var tip = (C + apex * Math.cos(mid)).toFixed(1) + ' ' + (C + apex * Math.sin(mid)).toFixed(1);
      /* the empty wedge, so the whole pie is always visible */
      this.bed.push(mk('path', { fill: '#E7ECF6', d: 'M' + tip + 'L' + xy(R, a0 + trim) + 'A' + R + ' ' + R + ' 0 0 1 ' + xy(R, a0 + 90 - trim) + 'Z' }, svg));
    }
    for (i = 0; i < 4; i++) {
      this.have.push(mk('path', { fill: '#BFCBE6' }, svg));
      this.line.push(mk('path', { fill: 'none', stroke: '#FFFFFF', 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: 0.8 }, svg));
    }
    for (i = 0; i < 4; i++) {
      /* one group per wedge so its plug slides in as one piece; three bands inside */
      var grp = mk('g', {}, svg);
      this.plug.push(grp);
      this.piece.push([mk('path', { fill: ROUTE_FILL[0] }, grp), mk('path', { fill: ROUTE_FILL[1] }, grp), mk('path', { fill: ROUTE_FILL[2] }, grp)]);
    }
    for (i = 0; i < 4; i++) this.goal.push(mk('path', { fill: 'none', stroke: '#0F1850', 'stroke-width': 2, 'stroke-dasharray': '1 5', 'stroke-linecap': 'round' }, svg));
    for (i = 0; i < 4; i++) {
      /* the wedge's name, written round the band between the pie and the ring */
      var s0 = -90 + i * 90 + 4, s1 = s0 + 82, upper = i === 0 || i === 3, rt = upper ? 137 : 145;
      mk('path', { id: id + '-' + i, fill: 'none',
        d: upper ? 'M' + xy(rt, s0) + 'A' + rt + ' ' + rt + ' 0 0 1 ' + xy(rt, s1) : 'M' + xy(rt, s1) + 'A' + rt + ' ' + rt + ' 0 0 0 ' + xy(rt, s0) }, defs);
      var tx = mk('text', { fill: '#0F1850', 'font-size': 10.5, 'font-weight': 800, 'letter-spacing': 1.3, 'font-family': 'Manrope, Arial, sans-serif' }, svg);
      var tp = mk('textPath', { href: '#' + id + '-' + i, startOffset: '50%', 'text-anchor': 'middle' }, tx);
      tp.textContent = LABELS[i];
    }
    (el.querySelector('.plate') || el).appendChild(svg);

    if (this.sliders.length) {
      this.read(true);
      each(this.sliders, function (inp) { inp.addEventListener('input', function () { self.changed(); }); });
      each(this.chips, function (chip) {
        chip.addEventListener('click', function () {
          chip.setAttribute('aria-pressed', String(chip.getAttribute('aria-pressed') !== 'true'));
          self.changed();
        });
      });
      each(this.views, function (btn) {
        btn.addEventListener('click', function () { self.show(btn.getAttribute('data-view') === 'end'); });
      });
    }
    this.draw();
    if (calm) return;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { self.visible = en[0].isIntersecting; }, { threshold: 0 }).observe(el);
    }
    requestAnimationFrame(function tick(now) {
      var dt = Math.min(0.05, (now - (self.last || now)) / 1000); self.last = now;
      if (self.visible) self.step(dt);
      requestAnimationFrame(tick);
    });
  }
  /* Show today (plugs out) or the end state (plugs in). */
  Wave.prototype.show = function (end) {
    this.pT = end ? 1 : 0;
    each(this.views, function (b) { b.setAttribute('aria-pressed', String((b.getAttribute('data-view') === 'end') === end)); });
    if (this.phase) this.phase.setAttribute('data-phase', end ? 'end' : 'today');
    if (calm) { this.p = this.pT; this.draw(); }
  };
  Wave.prototype.changed = function () { this.read(false); this.show(true); if (calm) this.draw(); };
  Wave.prototype.read = function (jump) {
    var el = this.el, have = this.target.have, end = this.target.end, mix = this.target.mix, by = [[], [], []], open = 0;
    each(this.sliders, function (inp) {
      var i = +inp.getAttribute('data-i'), v = +inp.value, isHave = inp.getAttribute('data-f') === 'have';
      var word = inp.parentNode.querySelector('.val');
      if (isHave) have[i] = LEVEL[v]; else end[i] = LEVEL[v];
      if (word) word.textContent = (isHave ? HAVE_WORD : END_WORD)[v];
    });
    for (var i = 0; i < 4; i++) {
      var gap = end[i] > have[i], on = [0, 0, 0], count = 0, mine = el.querySelectorAll('.chip[data-i="' + i + '"]');
      each(mine, function (chip) {
        if (chip.getAttribute('aria-pressed') === 'true') { on['cah'.indexOf(chip.getAttribute('data-r'))] = 1; count++; }
      });
      if (!count && mine.length) { mine[0].setAttribute('aria-pressed', 'true'); on[0] = 1; count = 1; }   /* a gap is always plugged by something */
      if (!mine.length) { on = [1, 0, 0]; count = 1; }
      mix[i] = on.map(function (x) { return x / count; });
      var how = [];
      for (var r = 0; r < 3; r++) if (on[r]) { how.push(ROUTE_WORD[r]); if (gap) by[r].push(NAMES[i]); }
      var st = el.querySelector('[data-row="' + i + '"] .state');
      if (st) st.textContent = gap ? 'Gap plugged by ' + list(how) + '.' : end[i] <= 0 ? 'Not in the plan.' : 'Already where the plan needs it.';
      each(mine, function (chip) { chip.disabled = !gap; });
      if (gap) open++;
    }
    var sum = el.querySelector('.slices-sum');
    if (sum) {
      if (!open) sum.textContent = 'Nothing to plug. What you have today already matches the plan.';
      else {
        var parts = [];
        if (by[0].length) parts.push('Cotidal covers ' + list(by[0]));
        if (by[1].length) parts.push('automation takes on ' + list(by[1]));
        if (by[2].length) parts.push('you hire into ' + list(by[2]));
        sum.textContent = 'To get there: ' + parts.join('; ') + '. One person owns all of it.';
      }
    }
    if (jump || calm) { this.cur.have = have.slice(); this.cur.end = end.slice(); this.cur.mix = copyMix(mix); }
  };
  Wave.prototype.step = function (dt) {
    var k = Math.min(1, dt * 2.2), c = this.cur, g = this.target;
    for (var i = 0; i < 4; i++) {
      c.have[i] += (g.have[i] - c.have[i]) * k; c.end[i] += (g.end[i] - c.end[i]) * k;
      for (var r = 0; r < 3; r++) c.mix[i][r] += (g.mix[i][r] - c.mix[i][r]) * k;
    }
    this.p += (this.pT - this.p) * Math.min(1, dt * 2.6);
    this.t += dt * 0.55;
    if (this.morph) {
      /* today (plugs out) -> end state (plugs in) -> plugs out -> next business */
      this.held += dt;
      var want = this.held > 2 && this.held < 7.4 ? 1 : 0;
      if (want !== this.pT) this.show(want === 1);
      if (this.held > 8.4) {
        this.held = 0; this.ex = (this.ex + 1) % EXAMPLES.length;
        g.have = EXAMPLES[this.ex].have.slice(); g.end = EXAMPLES[this.ex].end.slice(); g.mix = copyMix(EXAMPLES[this.ex].mix);
      }
    }
    this.draw();
  };
  Wave.prototype.draw = function () {
    var have = this.cur.have, end = this.cur.end, mix = this.cur.mix, t = this.t, i, j, N = 36, D = 1.7;   /* D: half the gap between wedges */
    var pe = ease(Math.max(0, Math.min(1, this.p)));
    var apex = D / Math.sin(Math.PI / 4), rmin = apex + 0.6;          /* where a wedge's two straight sides meet */
    for (i = 0; i < 4; i++) {
      var a0 = -90 + i * 90, midDeg = a0 + 45, mid = midDeg * Math.PI / 180;
      var apexPt = (C + apex * Math.cos(mid)).toFixed(1) + ' ' + (C + apex * Math.sin(mid)).toFixed(1);
      /* a point at radius r, a share u of the way across the wedge, keeping a
         straight, even gap to the wedges either side */
      var at = function (r, u) {
        if (r <= rmin) return apexPt;
        var trim = Math.asin(Math.min(1, D / r)) * 180 / Math.PI;
        return xy(r, a0 + trim + (90 - 2 * trim) * u);
      };
      var h = Math.max(0, Math.min(1, have[i])), e = Math.max(0, Math.min(1, end[i]));
      /* today: this wedge's own wave, a simple rolling edge at the height of what is in place */
      var base = R * Math.sqrt(h), amp = R * 0.042 * Math.min(1, (1 - h) * 6) * Math.min(1, h * 10), wave = [];
      for (j = 0; j <= N; j++) wave.push(Math.min(R, base + amp * Math.sin(2 * Math.PI * 2.1 * (j / N) + t + i * 1.9)));
      var edge = [], contour = [];
      for (j = 0; j <= N; j++) { edge.push(at(wave[j], j / N)); contour.push(at(wave[j] * 0.7, j / N)); }
      var shown = base > rmin + 2;
      this.have[i].setAttribute('d', shown ? 'M' + apexPt + 'L' + edge.join('L') + 'Z' : '');
      this.line[i].setAttribute('d', shown && base * 0.7 > rmin + 6 ? 'M' + contour.join('L') : '');
      /* the planned end state: a dotted arc at its level */
      var re = R * Math.sqrt(e), arc = [];
      for (j = 0; j <= N; j++) arc.push(at(re, j / N));
      this.goal[i].setAttribute('d', re > rmin + 2 ? 'M' + arc.join('L') : '');
      /* the plug: from the wave up to the end state, split into bands (wave outwards: hire, automate, Cotidal) */
      var thick = 0, inner = [];
      for (j = 0; j <= N; j++) { var ri = Math.min(re, (shown ? wave[j] : 0) + GAP); inner.push(ri); thick = Math.max(thick, re - ri); }
      var order = [2, 1, 0], from = 0;
      for (var q = 0; q < 3; q++) {
        var r = order[q], share = mix[i][r], to = q === 2 ? 1 : from + share, d = '';
        if (thick >= 2.5 && to - from > 0.02) {
          var lo = [], hi = [];
          for (j = 0; j <= N; j++) {
            var span = re - inner[j], rl = inner[j] + span * from + (from > 0 ? 1.2 : 0), rh = inner[j] + span * to;
            if (rh < rl) rh = rl;
            hi.push(at(rh, j / N)); lo.unshift(at(rl, j / N));
          }
          d = 'M' + hi.join('L') + 'L' + lo.join('L') + 'Z';
        }
        this.piece[i][r].setAttribute('d', d);
        from = to;
      }
      /* plugs start outside the ring and slot in along the middle of their wedge */
      var off = (1 - pe) * 46;
      this.plug[i].setAttribute('transform', 'translate(' + (off * Math.cos(mid)).toFixed(1) + ' ' + (off * Math.sin(mid)).toFixed(1) + ')');
      this.plug[i].setAttribute('opacity', pe.toFixed(2));
    }
  };

  each(document.querySelectorAll('[data-slices]'), function (el) {
    if (el.getAttribute('data-theme') === 'navy') mini(el); else new Wave(el);
  });

  /* ---------- Contact form ----------
     Posts to FORM_ENDPOINT when set, and falls back to the visitor's email
     client if the request fails or the endpoint is blank. */
  var FORM_ENDPOINT = 'https://formspree.io/f/mzepralz';
  var TO = 'info@cotidal.co.uk';
  var f = document.getElementById('contactForm');
  if (!f) return;
  var sent = false;
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sent) return;
    if (!f.checkValidity()) { f.reportValidity(); return; }
    if (window.COTIDAL_DRAFT) { note('This is a draft, so the form is switched off. Nothing was sent.'); return; }
    var d = {
      first: f.first.value.trim(), last: f.last.value.trim(),
      email: f.email.value.trim(), message: f.message.value.trim(),
      updates_by_email: (f.updates && f.updates.checked) ? 'Yes, opted in' : 'No'
    };
    if (FORM_ENDPOINT) {
      fetch(FORM_ENDPOINT, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(d)
      }).then(function (r) {
        if (r.ok) { f.reset(); done(false); } else { mailto(d); }
      }).catch(function () { mailto(d); });
      return;
    }
    mailto(d);
  });
  function mailto(d) {
    var subject = 'Website enquiry from ' + d.first + ' ' + d.last;
    var body = d.message + '\n\n' + d.first + ' ' + d.last + '\n' + d.email + '\nUpdates by email: ' + d.updates_by_email;
    window.location.href = 'mailto:' + TO + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    done(true);
  }
  function done(viaEmailApp) {
    sent = true;
    note(viaEmailApp
      ? 'Thank you. Your message is ready to send from your email app. If nothing opened, email ' + TO + ' directly.'
      : 'Thank you. Your message has been received and I will come back to you shortly.');
  }
  function note(text) {
    var n = f.querySelector('.form-note');
    if (!n) { n = document.createElement('p'); n.className = 'form-note'; f.appendChild(n); }
    n.textContent = text;
  }
})();

/* Everything that moves outside the camera: running water, the clock, the pipe beside the service list.
   Water runs on its own, so it has a pause button. With reduced motion set, none of this starts and
   the page is complete without it. */
(function () {
  'use strict';
  var root = document.documentElement, KEY = 'motion-off';
  var calm = matchMedia('(prefers-reduced-motion: reduce)'), paused = false;
  try { paused = localStorage.getItem(KEY) === '1'; } catch (e) {}
  function all(s, el) { return [].slice.call((el || document).querySelectorAll(s)); }
  function clamp(n) { return Math.max(0, Math.min(1, n)); }

  /* Water. Places are in picture widths, so they stay on the pipe however the picture is cropped.
     A leak is [x, y, half width, where it lands]. A flow is a line of points the glint runs along. */
  var WATER = {
    d: { leaks: [[.327, .4575, .004, .497], [.3525, .4575, .0035, .517]], flows: [
      [[.112, .4505], [.328, .4505]], [[.209, .06], [.2085, .345], [.2145, .363], [.226, .3685], [.447, .369]],
      [[.487, .32], [.4868, .066], [.496, .0505], [.826, .0505]], [[.4825, .3, 1], [.4822, .05]], [[.49, .1975, 1], [.826, .1975]]] },
    p: { leaks: [[.632, 1.318, .012, 1.385]], flows: [[[0, 1.3035], [.58, 1.308]], [[.8, .885, 1], [.8, .43], [.795, .41], [.772, .413], [.765, .485]], [[.751, .72, 1], [.751, .63], [.74, .613], [.45, .608]]] },
    end: { leaks: [[.632, .297, .01, .375], [.71, .297, .009, .497]], flows: [[[0, .262], [.65, .264]]] }
  };
  function Water(canvas, view, data, shut) {
    var ctx = canvas.getContext('2d'), drops = [], spray = [], last = 0, raf = 0, seen = false, amount = 1, clock = 0;
    function size() {
      var r = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * r), h = Math.round(canvas.clientHeight * r);
      if (w !== canvas.width || h !== canvas.height) { canvas.width = w; canvas.height = h; }
    }
    function step(now) {
      raf = 0;
      if (!seen || paused || calm.matches || document.hidden) { last = 0; return; }
      raf = requestAnimationFrame(step);
      var dt = Math.min(.05, (now - (last || now)) / 1000), win = view(), set = data(); last = now; clock += dt;
      size();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!win) return;
      amount += ((shut && shut() ? 0 : 1) - amount) * Math.min(1, dt * 3);
      var k = canvas.width / win[2], X = function (x) { return (x - win[0]) * k; }, Y = function (y) { return (y - win[1]) * k; };
      ctx.lineCap = 'round';
      set.leaks.forEach(function (l) {
        if (X(l[0]) < -50 || X(l[0]) > canvas.width + 50 || Y(l[3]) < 0 || Y(l[1]) > canvas.height) return;
        if (Math.random() < dt * 26 * amount) drops.push({ x: l[0] + (Math.random() * 2 - 1) * l[2], y: l[1], v: .01 + Math.random() * .03, d: (Math.random() - .5) * .012, end: l[3] + (Math.random() - .5) * .012, r: .00045 + Math.random() * .0007 });
      });
      for (var i = drops.length; i--;) {
        var p = drops[i]; p.v += .32 * dt; p.y += p.v * dt; p.x += p.d * dt;
        if (p.y > p.end) {
          for (var n = 0; n < 3; n++) spray.push({ x: p.x, y: p.end, a: (Math.random() - .5) * .07, v: -.02 - Math.random() * .05, r: p.r * .55, t: 0 });
          drops.splice(i, 1); continue;
        }
        var len = Math.max(p.r * 2, p.v * .035), g = ctx.createLinearGradient(0, Y(p.y - len), 0, Y(p.y));
        g.addColorStop(0, 'rgba(190,220,240,0)'); g.addColorStop(1, 'rgba(226,241,250,.82)');
        ctx.strokeStyle = g; ctx.lineWidth = Math.max(1, p.r * k * 1.5);
        ctx.beginPath(); ctx.moveTo(X(p.x), Y(p.y - len)); ctx.lineTo(X(p.x), Y(p.y)); ctx.stroke();
      }
      for (i = spray.length; i--;) {
        var s = spray[i]; s.t += dt; s.v += .3 * dt; s.x += s.a * dt; s.y += s.v * dt;
        if (s.t > .38) { spray.splice(i, 1); continue; }
        ctx.fillStyle = 'rgba(220,236,247,' + (.6 * (1 - s.t / .38)) + ')';
        ctx.beginPath(); ctx.arc(X(s.x), Y(s.y), Math.max(.6, s.r * k), 0, 7); ctx.fill();
      }
      // Light sliding along the pipes, so you can see which way the water runs.
      set.flows.forEach(function (f, fi) {
        var sizes = [], sum = 0, j;
        for (j = 1; j < f.length; j++) { var q = Math.hypot(f[j][0] - f[j - 1][0], f[j][1] - f[j - 1][1]); sizes.push(q); sum += q; }
        function spot(d) { var m = 0; while (m < sizes.length - 1 && d > sizes[m]) d -= sizes[m++]; var u = clamp(d / sizes[m]); return [f[m][0] + (f[m + 1][0] - f[m][0]) * u, f[m][1] + (f[m + 1][1] - f[m][1]) * u]; }
        var run = sum + .12, gap = .17, count = Math.max(1, Math.round(run / gap));
        for (j = 0; j < count; j++) {
          var head = (clock * .06 + j * run / count + fi * .05) % run;
          for (var z = 0; z < 14; z++) {
            var at = head - z * .0032; if (at < 0 || at > sum) continue;
            var o = spot(at), edge = Math.min(1, at / .02, (sum - at) / .02), fade = Math.sin((z + 1) / 15 * Math.PI) * .2 * edge * amount;
            ctx.fillStyle = f[0][2] ? 'rgba(255,214,190,' + fade + ')' : 'rgba(205,236,255,' + fade + ')';
            ctx.beginPath(); ctx.arc(X(o[0]), Y(o[1]), .0019 * k, 0, 7); ctx.fill();
          }
        }
      });
    }
    function wake() { if (!raf && seen) { last = 0; raf = requestAnimationFrame(step); } }
    function clear() { drops = []; spray = []; ctx.clearRect(0, 0, canvas.width, canvas.height); }
    new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; wake(); }).observe(canvas);
    return { wake: wake, clear: clear };
  }

  var waters = [], buttons = [];
  function canvasIn(el, after) { var c = document.createElement('canvas'); c.className = 'water'; c.setAttribute('aria-hidden', 'true'); after ? after.after(c) : el.append(c); return c; }
  function label() {
    root.classList.toggle('is-still', paused);
    buttons.forEach(function (b) { b.textContent = paused ? 'Play motion' : 'Pause motion'; });
    waters.forEach(function (w) { paused || calm.matches ? w.clear() : w.wake(); });
    roll();
  }
  function pauseIn(el) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'still'; buttons.push(b); el.append(b);
    b.addEventListener('click', function () { paused = !paused; try { localStorage.setItem(KEY, paused ? '1' : '0'); } catch (e) {} label(); });
  }

  /* The opening film. The page paints with a still of its first frame, and the film is fetched once
     everything else has loaded. Phones get their own upright file. Never with data saver on. */
  var film = document.querySelector('.opening__video'), filmOn = false, filmNear = true, filmAsked = false;
  function roll() {
    if (!film || !filmOn) return;
    if (!filmNear || paused || calm.matches || document.hidden) { film.pause(); return; }
    if (!film.src) {
      if (filmAsked) return;
      filmAsked = true;
      var av1 = film.canPlayType('video/mp4; codecs="av01.0.08M.08"') === 'probably';
      var url = film.dataset.src + (matchMedia('(max-width: 767px)').matches ? '-phone.mp4' : av1 ? '.av1.mp4' : '.mp4');
      // Safari only plays a video it can read in pieces, and Cloudflare Pages sends whole files.
      // Handing it over from memory works everywhere. If that fails, try the plain address.
      fetch(url).then(function (r) { if (!r.ok) throw r; return r.blob(); })
        .then(function (b) { return URL.createObjectURL(b); }, function () { return url; })
        .then(function (s) { film.src = s; roll(); });
      return;
    }
    film.muted = true; var go = film.play(); if (go) go.catch(function () {});
  }
  if (film && !(navigator.connection && navigator.connection.saveData)) {
    film.addEventListener('playing', function () { film.classList.add('is-on'); });
    new IntersectionObserver(function (e) { filmNear = e[e.length - 1].isIntersecting; roll(); }).observe(film);
    var begin = function () { setTimeout(function () { filmOn = true; roll(); }, 900); };
    if (document.readyState === 'complete') begin(); else addEventListener('load', begin);
  }
  if (film) pauseIn(film.closest('.opening'));

  var tour = document.getElementById('tour');
  if (tour) {
    var stage = tour.querySelector('.house__stage');
    waters.push(Water(canvasIn(stage, stage.querySelector('canvas')), function () { return window.houseView; },
      function () { return WATER[matchMedia('(max-aspect-ratio: 1/1)').matches ? 'p' : 'd']; }));
    pauseIn(tour.querySelector('.stop--first'));
  }
  // The closing picture on every page. Reach for the phone number and the leak stops.
  all('.end').forEach(function (end) {
    var img = end.querySelector('.end__pic img'), off = false; if (!img) return;
    waters.push(Water(canvasIn(img.parentNode), function () {
      var w = img.clientWidth, h = img.clientHeight, a = 840 / 1200, k = Math.max(w, h / a), pos = getComputedStyle(img).objectPosition.split(' ').map(parseFloat);
      return w ? [(k - w) * pos[0] / 100 / k, (k * a - h) * pos[1] / 100 / k, w / k] : null;
    }, function () { return WATER.end; }, function () { return off; }));
    all('.acts a', end).forEach(function (a) {
      ['pointerenter', 'focus'].forEach(function (n) { a.addEventListener(n, function () { off = true; }); });
      ['pointerleave', 'blur'].forEach(function (n) { a.addEventListener(n, function () { off = false; }); });
    });
    pauseIn(end.querySelector('.end__pic'));
  });

  /* The service list: water runs down the pipe as you read, and the picture follows the row. */
  var PICS = { emergency: 'shutoff', water: 'heater', drain: 'kitchen', pipe: 'walls', leak: 'slab', bathroom: 'bath', kitchen: 'kitchen', sewer: 'sewer' };
  var lists = all('.svc').map(function (ul) {
    var rows = all('li', ul), pic = document.createElement('div'), now = '';
    pic.className = 'svc__pic'; pic.setAttribute('aria-hidden', 'true'); ul.parentNode.insertBefore(pic, ul);
    var box = document.createElement('div'); box.className = 'svc__box'; pic.before(box); box.append(pic, ul);
    function show(li) {
      var name = PICS[li.querySelector('a').getAttribute('href').replace('./', '').split('-')[0]];
      rows.forEach(function (r) { r.classList.toggle('is-now', r === li); });
      if (name === now || !name || getComputedStyle(pic).display === 'none') return;
      now = name;
      var im = new Image(); im.alt = ''; im.width = 1200; im.height = 840; im.src = './assets/img/house/' + name + '-1200.webp';
      im.decode().then(function () { if (now !== name) return; pic.append(im); setTimeout(function () { while (pic.children.length > 1 && pic.lastChild === im) pic.firstChild.remove(); }, 800); }, function () {});
    }
    var held = false;
    rows.forEach(function (li) {
      li.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { held = true; show(li); } });
      li.addEventListener('focusin', function () { held = true; show(li); });
    });
    ul.addEventListener('pointerleave', function () { held = false; });
    ul.addEventListener('focusout', function () { held = false; });
    return function (h) {
      var r = ul.getBoundingClientRect(); if (r.bottom < -200 || r.top > h + 200) return;
      var line = h * .62, fill = clamp((line - r.top) / r.height), best = rows[0];
      ul.style.setProperty('--fill', calm.matches ? 1 : fill);
      rows.forEach(function (li) { var t = li.getBoundingClientRect(); var on = t.top + t.height / 2 < line; li.classList.toggle('is-on', on || calm.matches); if (on) best = li; });
      if (!held) show(best);
    };
  });

  /* Two in the afternoon to two in the morning. The hands turn, the sky goes dark, the price does not. */
  var night = document.querySelector('.clock__pin'), hands = night && night.querySelector('.face'), read = night && night.querySelector('.clock__now');
  function turn(h) {
    if (!night || calm.matches) return;
    var r = night.getBoundingClientRect(), pin = r.height > h * 1.2, p = pin ? clamp(-r.top / (r.height - h)) : clamp((h * .8 - r.top) / (h * .95));
    if (r.bottom < -100 || r.top > h + 100) return;
    p = clamp((p - .04) / .9);
    var mins = Math.round(p * 720 / 5) * 5, H = Math.floor(mins / 60) + 14, m = mins % 60;
    night.style.setProperty('--p', p.toFixed(4)); hands.style.setProperty('--h', 60 + p * 360); hands.style.setProperty('--m', p * 4320);
    read.textContent = ((H - 1) % 12 + 1) + ':' + (m < 10 ? '0' : '') + m + (H < 24 ? ' p.m.' : ' a.m.');
  }

  /* A closer look: the picture leans in toward the mouse. */
  all('.look__pic').forEach(function (p) {
    p.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || calm.matches) return;
      var r = p.getBoundingClientRect(); p.classList.add('is-near');
      p.style.setProperty('--x', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%'); p.style.setProperty('--y', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    });
    p.addEventListener('pointerleave', function () { p.classList.remove('is-near'); });
  });

  /* One-time draws: bars, coupons. They are finished already if this never runs. */
  if (!calm.matches && window.IntersectionObserver) {
    var once = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.remove('is-waiting'); once.unobserve(e.target); } }); }, { rootMargin: '0px 0px -12% 0px' });
    all('.times li, .offers, .steps').forEach(function (el) { if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('is-waiting'); once.observe(el); } });
  }

  var heads = all('.head__img'), tick = 0;
  function scroll() {
    tick = 0; var h = innerHeight;
    lists.forEach(function (f) { f(h); }); turn(h);
    if (!calm.matches) heads.forEach(function (im) { if (scrollY < h) im.style.setProperty('--y', (scrollY / h).toFixed(4)); });
  }
  function ask() { if (!tick) tick = requestAnimationFrame(scroll); }
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);
  document.addEventListener('visibilitychange', label); calm.addEventListener('change', function () { label(); ask(); });
  label(); ask();
})();

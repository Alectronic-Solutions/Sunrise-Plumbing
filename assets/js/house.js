/* The scroll through the 3D house. The text is ordinary page content that scrolls over a pinned picture.
   This file only swaps the picture: it picks a rendered frame from how far down the page is.
   No script, data saver or a slow start: the first frame stays, and every word still works. */
(function () {
  'use strict';
  var house = document.getElementById('tour');
  if (!house || !house.querySelector('canvas').getContext) return;
  var stage = house.querySelector('.house__stage'), canvas = house.querySelector('canvas'), ctx = canvas.getContext('2d');
  var stops = [].slice.call(house.querySelectorAll('.stop'));
  var still = matchMedia('(prefers-reduced-motion: reduce)');
  var tall = matchMedia('(max-aspect-ratio: 1/1)');
  var STEP = 10, GAP = 2, LAST = STEP * (stops.length - 1), frames = {}, set = '', shown = -1, at = 0, raf = 0, marks = [], run = 0;

  function url(n) { return './assets/img/house/' + set + '/' + ('00' + n).slice(-3) + '.avif'; }
  function load(n, id) {
    if (frames[n]) return Promise.resolve();
    var im = new Image(); im.src = url(n);
    return im.decode().then(function () { if (id === run) { frames[n] = im; wake(); } }, function () {});
  }
  // The stops first, then the frames between them, a few at a time.
  function loadAll() {
    var id = ++run, list = [], n, lean = still.matches || (navigator.connection && navigator.connection.saveData);
    for (n = 0; n <= LAST; n += STEP) list.push(n);
    if (!lean) for (n = 0; n <= LAST; n += GAP) if (n % STEP) list.push(n);
    (function next() { if (id !== run || !list.length) return; Promise.all(list.splice(0, 4).map(function (k) { return load(k, id); })).then(next); })();
  }
  function near(n, dir) { for (var d = 0; d <= LAST; d++) { var k = n + d * dir; if (k < 0 || k > LAST) return -1; if (frames[k]) return k; } return -1; }
  function measure() {
    var dpr = Math.min(devicePixelRatio || 1, 2), w = stage.clientWidth, h = stage.clientHeight, top = scrollY;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    var bar = stage.getBoundingClientRect().top, head = parseFloat(getComputedStyle(stage).top) || 0;
    marks = stops.map(function (s, i) {
      var r = s.getBoundingClientRect(), y = r.top + top - head;
      return i === 0 ? y : i === stops.length - 1 ? y : tall.matches ? y + r.height - h : y + (r.height - h) / 2;
    });
    shown = -1; void bar;
    var want = tall.matches ? 'p' : 'd';
    if (want !== set) { set = want; frames = {}; if (document.readyState === 'complete') loadAll(); }
    wake();
  }
  function goal() {
    var y = scrollY, i = 0;
    while (i < marks.length - 2 && y > marks[i + 1]) i++;
    var t = Math.max(0, Math.min(1, (y - marks[i]) / (marks[i + 1] - marks[i])));
    if (still.matches) return (i + Math.round(t)) * STEP;
    t = Math.max(0, Math.min(1, (t - .2) / .6)); // hold still while a card is being read
    return Math.round((i + t) * STEP / GAP) * GAP; // always come to rest on a real frame, never between two
  }
  function paint(im, alpha) {
    var k = Math.max(canvas.width / im.naturalWidth, canvas.height / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, (canvas.width - w) / 2, (canvas.height - h) * (set === 'p' ? .38 : .5), w, h);
  }
  function draw() {
    raf = 0;
    var g = goal(), d = g - at;
    at = still.matches || Math.abs(d) < .02 ? g : at + d * .22;
    if (Math.abs(at - shown) > .01) {
      var a = near(Math.floor(at), -1), b = near(Math.ceil(at), 1);
      if (a < 0) a = b; if (b < 0) b = a;
      if (a >= 0) {
        paint(frames[a], 1);
        if (b > a) paint(frames[b], Math.max(0, Math.min(1, (at - a) / (b - a))));
        shown = frames[Math.round(at)] ? at : -1;
      }
      house.style.setProperty('--veil', at < 4 || at > LAST - 4 ? 1 : 0);
    }
    if (at !== g) wake();
  }
  function wake() { if (!raf) raf = requestAnimationFrame(draw); }
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', measure);
  still.addEventListener('change', function () { loadAll(); measure(); });
  measure();
  function start() { measure(); setTimeout(loadAll, 200); }
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
})();

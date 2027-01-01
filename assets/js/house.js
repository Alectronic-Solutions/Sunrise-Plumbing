/* The scroll through the house. The text is ordinary page content that scrolls over a pinned picture.
   The picture is one very large image. This file moves a window across it, like a camera, and lays a
   sharp close-up over the window when it comes to rest at a stop.
   No script, data saver or a slow start: the first picture stays, and every word still works. */
(function () {
  'use strict';
  var house = document.getElementById('tour');
  if (!house || !house.querySelector('canvas').getContext) return;
  var stage = house.querySelector('.house__stage'), canvas = house.querySelector('canvas'), ctx = canvas.getContext('2d');
  var stops = [].slice.call(house.querySelectorAll('.stop'));
  var still = matchMedia('(prefers-reduced-motion: reduce)'), tall = matchMedia('(max-aspect-ratio: 1/1)');
  // One row for each stop: left, top, width, height (in picture widths), then the point to keep in view.
  var VIEWS = {d:[[0,0,1,0.5647,0.5,0.4],[0.0611,0.0,0.4333,0.2708,0.62,0.45],[0.0389,0.1833,0.3556,0.2222,0.6,0.5],[0.4556,0.1667,0.4444,0.2778,0.65,0.5],[0.0333,0.2944,0.4278,0.2674,0.7,0.6],[0.4222,0.2133,0.5611,0.3507,0.7,0.7],[0,0,1,0.5647,0.5,0.4]],p:[[0,0,1,1.7708,0.5,0.35],[0.1458,0.125,0.7292,1.4583,0.6,0.3],[0.1042,0.6042,0.5208,1.0417,0.45,0.35],[0.4479,0.5625,0.5208,1.0417,0.5,0.35],[0.2292,1.0833,0.6875,1.375,0.6,0.25],[0.1979,1.2292,0.6875,1.375,0.55,0.3],[0,0,1,1.7708,0.5,0.35]]};
  var BASE = { d: 'photo-d.webp', p: 'base-p.avif', t: 'base-t.avif' };
  VIEWS.t = VIEWS.p; // tablets held upright: the same views, from larger pictures
  var set = '', base = null, close = [], shown = -1, at = 0, raf = 0, marks = [], run = 0;

  function load(name, id, done) {
    var im = new Image(); im.src = './assets/img/house/' + name;
    return im.decode().then(function () { if (id === run) { done(im); shown = -1; wake(); } }, function () {});
  }
  function loadAll() {
    var id = ++run, s = set, n = 0, lean = navigator.connection && navigator.connection.saveData;
    if (lean) return;
    load(BASE[s], id, function (im) { base = im; }).then(function next() {
      if (id !== run || ++n > stops.length - 2) return;
      var k = n;
      return load('stop-' + k + '-' + s + '.avif', id, function (im) { close[k] = im; }).then(next);
    });
  }
  function measure() {
    var dpr = Math.min(devicePixelRatio || 1, 2), w = stage.clientWidth, h = stage.clientHeight, top = scrollY;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    var head = parseFloat(getComputedStyle(stage).top) || 0;
    marks = stops.map(function (s, i) {
      var r = s.getBoundingClientRect(), y = r.top + top - head;
      return i === 0 ? y : i === stops.length - 1 ? y : tall.matches ? y + r.height - h : y + (r.height - h) / 2;
    });
    shown = -1;
    var want = !tall.matches ? 'd' : innerWidth < 600 ? 'p' : 't';
    if (want !== set) { set = want; base = null; close = []; if (document.readyState === 'complete') loadAll(); }
    wake();
  }
  function goal() {
    var y = scrollY, i = 0;
    while (i < marks.length - 2 && y > marks[i + 1]) i++;
    var t = Math.max(0, Math.min(1, (y - marks[i]) / (marks[i + 1] - marks[i])));
    if (still.matches) return i + Math.round(t);
    t = Math.max(0, Math.min(1, (t - .2) / .6)); // hold still while a card is being read
    return i + t * t * (3 - 2 * t);
  }
  // The part of a view that fits this screen's shape, kept around the view's own point.
  function fit(v) {
    var a = canvas.width / canvas.height, w = v[2], h = v[3];
    if (a > w / h) h = w / a; else w = h * a;
    return [v[0] + (v[2] - w) * v[4], v[1] + (v[3] - h) * v[5], w, h];
  }
  function put(im, v, win, alpha) {
    var k = canvas.width / win[2];
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, (v[0] - win[0]) * k, (v[1] - win[1]) * k, v[2] * k, v[2] * k * im.naturalHeight / im.naturalWidth);
  }
  function paint() {
    var views = VIEWS[set], i = Math.min(Math.floor(at), views.length - 2), t = at - i, a = fit(views[i]), b = fit(views[i + 1]);
    var w = a[2] * Math.pow(b[2] / a[2], t), u = Math.abs(b[2] - a[2]) < .001 ? t : (w - a[2]) / (b[2] - a[2]), h = w * a[3] / a[2];
    var win = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, w, h];
    window.houseView = win; // life.js draws water in the same window
    ctx.globalAlpha = 1; ctx.fillStyle = '#1a120d'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    put(base, [0, 0, 1], win, 1);
    [i, i + 1].forEach(function (n) { if (close[n]) put(close[n], views[n], win, Math.max(0, Math.min(1, 1.5 - 3 * Math.abs(at - n)))); });
  }
  function draw() {
    raf = 0;
    var g = goal(), d = g - at;
    at = still.matches || Math.abs(d) < .0015 ? g : at + d * .18;
    if (base && Math.abs(at - shown) > .0005) { paint(); shown = at; }
    house.style.setProperty('--veil', at < .4 || at > stops.length - 1.4 ? 1 : 0);
    if (at !== g) wake();
  }
  function wake() { if (!raf) raf = requestAnimationFrame(draw); }
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', measure);
  still.addEventListener('change', measure);
  measure();
  function start() { measure(); setTimeout(loadAll, 200); }
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
})();

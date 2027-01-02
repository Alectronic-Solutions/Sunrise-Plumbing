/* Menu and chat. The pages work without this file. */
(function () {
  'use strict';
  var btn = document.querySelector('.menu'), drawer = document.getElementById('menu');
  function setMenu(open) {
    drawer.hidden = !open; btn.setAttribute('aria-expanded', open); btn.textContent = open ? 'Close' : 'Menu';
    document.documentElement.style.overflow = open ? 'hidden' : '';
  }
  btn.addEventListener('click', function () { setMenu(drawer.hidden); });
  drawer.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !drawer.hidden) { setMenu(false); btn.focus(); } });
  drawer.parentNode.addEventListener('focusout', function (e) { if (!drawer.hidden && e.relatedTarget && !drawer.parentNode.contains(e.relatedTarget)) setMenu(false); });
  matchMedia('(min-width:1121px)').addEventListener('change', function (m) { if (m.matches) setMenu(false); });
  document.querySelectorAll('[data-print]').forEach(function (b) { b.addEventListener('click', function () { print(); }); });

  /* Chat. Answers come from one shared Cloudflare Worker, which holds the limits and reads this
     site's facts from chat-profile.json. Nothing is saved: closing the tab ends the conversation. */
  var URL_ = 'https://demo-chat-preview.alecit-b101.workers.dev/chat', SITE = 'sunrise-plumbing';
  var STARTERS = ['My water heater is leaking. What do I do?', 'What does it cost to clear a drain?', 'How fast can you get to Lockeford?'];
  var talk = [{ role: 'assistant', content: 'Tell me what you see, hear or smell. I can tell you what to shut off, what it usually costs and how soon someone could be there.' }];
  var box, log, input, title, send, waiting = false, footerShows = false, opener;
  var phone = function () { return matchMedia('(max-width:767px)').matches; };
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function linked(p, text) {
    text.split(/(\/[a-z][a-z0-9-]*(?:\.html)?\/?|\(\d{3}\) \d{3}-\d{4}|(?:https?:\/\/)?(?:www\.)?alectronicsolutions\.com\/?)/g).forEach(function (part, i) {
      var page = i % 2 && document.querySelector('.foot a[href="./' + part.replace(/^\/|\.html|\/$/g, '') + '.html"]'), a;
      if (!(i % 2) || !(page || part[0] === '(' || /alectronic/.test(part))) { p.append(part); return; }
      a = el('a', '', page ? page.textContent : part); a.href = page ? page.getAttribute('href') : part[0] === '(' ? 'tel:+1' + part.replace(/\D/g, '') : 'https://alectronicsolutions.com';
      p.append(a);
    });
  }
  function render() {
    log.textContent = '';
    talk.forEach(function (m) {
      var p = el('p', m.role === 'user' ? 'me' : m.role === 'error' ? 'err' : '');
      p.append(el('span', 'sr', m.role === 'user' ? 'You: ' : 'Assistant: ')); linked(p, m.content); log.append(p);
    });
    if (talk.length === 1) {
      var ul = el('ul', 'chat__try');
      STARTERS.forEach(function (q) { var li = el('li'), b = el('button', '', q); b.type = 'button'; b.onclick = function () { ask(q); (phone() ? title : input).focus(); }; li.append(b); ul.append(li); });
      log.append(ul);
    }
    if (waiting) log.append(el('p', '', 'Answering...'));
    log.scrollTop = log.scrollHeight;
  }
  function ask(text) {
    text = text.trim(); if (!text || waiting) return;
    talk.push({ role: 'user', content: text }); waiting = true; input.value = ''; render();
    fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ site: SITE, messages: talk.filter(function (m) { return m.role !== 'error'; }).slice(-8) }) })
      .then(function (r) { return r.json(); })
      .then(function (b) { return b.reply ? { role: 'assistant', content: b.reply } : { role: 'error', content: b.error || 'I could not answer just now. Please try again in a moment.' }; })
      .catch(function () { return { role: 'error', content: 'The chat could not connect. Check your connection, or call (209) 555-0160.' }; })
      .then(function (m) { talk.push(m); waiting = false; render(); });
  }
  function fit() { var v = visualViewport; if (v && box.open && phone()) { box.style.height = v.height + 'px'; box.style.top = v.offsetTop + 'px'; } }
  function build() {
    box = el('dialog', 'chat'); box.setAttribute('aria-labelledby', 'chat-title');
    box.innerHTML = '<div class="chat__top"><h2 id="chat-title" tabindex="-1">Ask about your plumbing</h2><button type="button">Close</button></div><p class="chat__note">An AI assistant for a made-up company. It can\'t send a plumber. If you smell gas, leave and call 911.</p><div class="chat__log" role="log" aria-label="Conversation" tabindex="0"></div><form><label class="sr" for="chat-input">Your question</label><input id="chat-input" maxlength="400" autocomplete="off" enterkeyhint="send" placeholder="Type your question"><button class="btn">Send</button></form>';
    document.body.append(box); log = box.querySelector('.chat__log'); input = box.querySelector('input'); title = box.querySelector('h2'); send = box.querySelector('form');
    send.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });
    box.querySelector('.chat__top button').onclick = function () { box.close(); };
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape') box.close(); });
    box.addEventListener('close', function () { launcher.hidden = footerShows; document.documentElement.style.overflow = ''; box.style.height = box.style.top = ''; requestAnimationFrame(function () { opener.focus(); }); });
    if (window.visualViewport) { visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); }
    render();
  }
  function open(e) {
    opener = e.currentTarget; if (!box) build(); if (box.open) return;
    if (phone()) { box.showModal(); title.focus(); document.documentElement.style.overflow = 'hidden'; fit(); }
    else { launcher.hidden = true; box.show(); input.focus(); }
  }
  var launcher = el('button', 'ask', 'Ask a question'); launcher.type = 'button'; launcher.setAttribute('aria-haspopup', 'dialog');
  document.querySelector('.foot').after(launcher);
  /* The same link sits in the footer. While that one is on screen, the tab at the bottom steps aside. */
  var slot = document.querySelector('[data-chat-slot]'), again = el('button', '', 'Ask a question'); again.type = 'button'; again.setAttribute('aria-haspopup', 'dialog'); again.setAttribute('data-chat', ''); slot.append(again);
  new IntersectionObserver(function (seen) { footerShows = seen[0].isIntersecting && document.activeElement !== launcher; launcher.hidden = footerShows || !!(box && box.open); }).observe(slot);
  [launcher].concat([].slice.call(document.querySelectorAll('[data-chat]'))).forEach(function (b) { b.addEventListener('click', open); });
})();

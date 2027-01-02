/* The thank-you window that opens once a form has passed its checks. Nothing is ever sent, and it says so. */
window.thankYou = (function () {
  'use strict';
  var box;
  function build() {
    box = document.createElement('dialog');
    box.className = 'thanks';
    box.setAttribute('aria-labelledby', 'thanks-title');
    box.setAttribute('aria-describedby', 'thanks-text');
    box.innerHTML = '<div class="thanks-in"><div class="thanks-top"><h2 id="thanks-title" tabindex="-1">Thank you</h2><button type="button" class="thanks-close">Close</button></div><div id="thanks-text"><p class="thanks-lead">If you like this demo, contact Alec.</p><p class="thanks-note">This is a sample site, so nothing you typed was sent or saved.</p></div><p class="thanks-acts"><a class="thanks-main" href="sms:+12099207285">Text Alec at (209) 920-7285</a><a href="mailto:hello@alectronicsolutions.com">Email hello@alectronicsolutions.com</a></p></div>';
    document.body.append(box);
    box.querySelector('button').addEventListener('click', function () { box.close(); });
    box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
  }
  /* The browser keeps the focus inside, closes on Escape and gives the focus back to the button after. */
  return function (form) {
    if (!box) build();
    form.reset();
    box.showModal();
    box.querySelector('h2').focus();
  };
})();

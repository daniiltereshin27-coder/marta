/* МАРТА — анимации (раздел 9 ТЗ). Без библиотек. */
(function () {
  'use strict';
  var M = window.MARTA, $ = M.$, $$ = M.$$;
  var MOTION = M.motion;                       /* нет prefers-reduced-motion */
  var mqDesk = window.matchMedia('(min-width: 1024px)');
  var hero = $('#top');

  /* ---------- 1. Один общий IntersectionObserver: появление (один раз, порог 0.2), пауза петель вне экрана,
     закреплённая панель ---------- */
  var inViewCb = new Map();
  function onView(el, fn) { if (!el) return; var a = inViewCb.get(el) || []; a.push(fn); inViewCb.set(el, a); }
  var revealEls = $$('.reveal');
  if (!('IntersectionObserver' in window) || !MOTION) {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  }
  function startObserver() {
    if (!('IntersectionObserver' in window)) {
      $$('[data-observe]').forEach(function (el) { el.classList.add('in-view'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var el = e.target;
        if (el.hasAttribute('data-observe')) {
          el.classList.toggle('in-view', e.isIntersecting);
          (inViewCb.get(el) || []).forEach(function (fn) { fn(e.isIntersecting); });
        }
        if (el.classList.contains('reveal') && !el.classList.contains('is-in') &&
            (e.intersectionRatio >= 0.2 || e.intersectionRect.height >= window.innerHeight * 0.2)) {
          el.classList.add('is-in');
          if (el.classList.contains('rating')) countRating();
        }
      });
    }, { threshold: [0, 0.2] });
    revealEls.concat($$('[data-observe]')).forEach(function (el) { io.observe(el); });
  }

  /* ---------- 2. Первый экран: «Отключение» (9.2) ----------
     Сценарий текста стартует, когда загрузилась картинка первого экрана (или максимум через 1,5 с).
     --off: -1.7s сдвигает тайминги CSS так, что заголовок начинается через 0,3 с после старта. */
  function play() {
    if (hero.classList.contains('is-play')) return;
    hero.style.setProperty('--off', '-1.7s');
    hero.classList.add('is-play');
  }
  if (!MOTION) {
    hero.classList.add('is-play'); /* reduced motion: сразу конечное состояние */
  } else {
    var heroImg = $('.hero__img');
    if (heroImg && heroImg.complete) play();
    else if (heroImg) {
      heroImg.addEventListener('load', play, { once: true });
      heroImg.addEventListener('error', play, { once: true });
    }
    setTimeout(play, 1500); /* картинка грузится долго — текст не ждёт */
  }

  /* затемнение фона при прокрутке — только ПК */
  if (MOTION) {
    var shade = $('.hero__shade'), tick = false;
    var upd = function () {
      tick = false;
      if (!mqDesk.matches) { shade.style.removeProperty('--dim'); return; }
      var k = Math.min(Math.max(window.scrollY / hero.offsetHeight, 0), 1);
      shade.style.setProperty('--dim', (0.4 * k).toFixed(3));
    };
    window.addEventListener('scroll', function () {
      if (!tick && window.scrollY < hero.offsetHeight * 1.2) { tick = true; requestAnimationFrame(upd); }
    }, { passive: true });
  }

  /* ---------- 3. Как работает: вкладки + автопереключение ---------- */
  var scheme = $('#howScheme'), tabs = $$('.tabs__btn'), panel = $('#how-panel');
  var modes = ['outage', 'day', 'night'], cur = 'outage', userTook = false, autoT = null;
  function setMode(m, focus) {
    cur = m;
    scheme.dataset.mode = m;
    tabs.forEach(function (t) {
      var on = t.dataset.mode === m;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      if (on) { panel.setAttribute('aria-labelledby', t.id); if (focus) t.focus(); }
    });
    $$('[data-mode-text]', panel).forEach(function (p) { p.hidden = p.dataset.modeText !== m; });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { userTook = true; stopAuto(); setMode(t.dataset.mode); });
    t.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault(); userTook = true; stopAuto();
      setMode(tabs[(i + d + tabs.length) % tabs.length].dataset.mode, true);
    });
  });
  function stopAuto() { clearInterval(autoT); autoT = null; }
  if (MOTION) {
    onView($('#how'), function (vis) {
      if (vis && !userTook && !autoT) {
        autoT = setInterval(function () { setMode(modes[(modes.indexOf(cur) + 1) % modes.length]); }, 4000);
      } else if (!vis) stopAuto();
    });
  }

  /* ---------- 9. Рейтинг 0,0 → 5,0 ---------- */
  function countRating() {
    var el = $('#ratingNum');
    if (!el || !MOTION) return;
    el.textContent = '0,0';
    var t0 = null;
    function step(t) {
      if (!t0) t0 = t;
      var k = Math.min((t - t0) / 1000, 1), v = 5 * (1 - Math.pow(1 - k, 3));
      el.textContent = v.toFixed(1).replace('.', ',');
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ---------- Закреплённая панель: после первого экрана, прячется у квиза и формы ---------- */
  var dock = $('#dock');
  if (dock) {
    var ds = { top: true, quiz: false, form: false };
    [['top', hero], ['quiz', $('#quiz')], ['form', $('#finalForm')]].forEach(function (x) {
      onView(x[1], function (vis) {
        ds[x[0]] = vis;
        dock.classList.toggle('is-shown', !ds.top && !ds.quiz && !ds.form);
      });
    });
  }

  startObserver();
})();

/* МАРТА — общая логика страницы. Все данные клиента — из data/config.json */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var MOTION = root.classList.contains('motion');

  var M = window.MARTA = window.MARTA || {};
  M.goals = [];
  M.motion = MOTION;

  /* ---------- утилиты ---------- */
  function get(obj, path) {
    return path.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, obj);
  }
  function plural(n, forms) {
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b > 1 && b < 5) return forms[1];
    if (b === 1) return forms[0];
    return forms[2];
  }
  function fmt(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function countTo(el, to, opts) {
    opts = opts || {};
    var pre = opts.pre || '', post = opts.post || '', dur = opts.dur || 800;
    var from = opts.from != null ? opts.from : (parseFloat(el.dataset.val) || 0);
    el.dataset.val = to;
    if (!MOTION || from === to) { el.textContent = pre + fmt(to) + post; return; }
    var t0 = null;
    function step(t) {
      if (!t0) t0 = t;
      var k = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - k, 3);
      el.textContent = pre + fmt(from + (to - from) * e) + post;
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function toast(text) {
    var t = $('#toast');
    t.textContent = text; t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.hidden = true; }, 3500);
  }
  M.get = get; M.plural = plural; M.fmt = fmt; M.countTo = countTo; M.toast = toast; M.$ = $; M.$$ = $$;

  /* ---------- цели Метрики ---------- */
  function goal(name, params) {
    M.goals.push(name);
    var id = M.cfg && get(M.cfg, 'site.metrikaId');
    if (id && typeof window.ym === 'function') window.ym(id, 'reachGoal', name, params || {});
  }
  M.goal = goal;

  function loadMetrika(id) {
    /* стандартный код счётчика, подгружается после загрузки страницы, чтобы не мешать LCP */
    (function (m, e, t, r, i, k, a) {
      m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
      m[i].l = 1 * new Date();
      k = e.createElement(t); a = e.getElementsByTagName(t)[0];
      k.async = 1; k.src = r; a.parentNode.insertBefore(k, a);
    })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym');
    window.ym(id, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: true });
  }

  /* ---------- UTM и город из адреса ---------- */
  var params = new URLSearchParams(location.search);
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  var utm = {};
  try { utm = JSON.parse(sessionStorage.getItem('marta_utm') || '{}'); } catch (e) { utm = {}; }
  UTM_KEYS.forEach(function (k) { if (params.get(k)) utm[k] = params.get(k); });
  try { sessionStorage.setItem('marta_utm', JSON.stringify(utm)); } catch (e) { /* приватный режим */ }
  M.utm = utm;

  function findCity(cities, key) {
    if (!key) return null;
    key = key.toLowerCase().trim();
    return cities.filter(function (c) { return c.id === key || c.name.toLowerCase() === key; })[0] || null;
  }
  M.deliveryText = function (c) {
    if (!c) return '';
    /* нет срока в конфигурации — строку о доставке не выводим совсем */
    if (!c.deliveryDays) return '';
    return 'доставка в ' + c.in + ' за ' + c.deliveryDays + ' ' + plural(c.deliveryDays, ['день', 'дня', 'дней']);
  };

  /* ---------- Мессенджеры и телефон ---------- */
  var DEFAULT_TEXT = 'Здравствуйте! Хочу подобрать станцию для дома';
  function msgHref(type, text) {
    var c = (M.cfg && M.cfg.contacts) || {};
    var t = encodeURIComponent(text || DEFAULT_TEXT);
    if (type === 'tg' && c.telegram) return 'https://t.me/' + String(c.telegram).replace(/^@/, '') + '?text=' + t;
    if (type === 'wa' && c.whatsapp) return 'https://wa.me/' + String(c.whatsapp).replace(/\D/g, '') + '?text=' + t;
    if (type === 'max' && c.max) return c.max;
    return '#contacts';
  }
  function refreshMsg(el) {
    var href = msgHref(el.dataset.msg, el.dataset.text);
    el.setAttribute('href', href);
    if (/^https?:/.test(href)) { el.target = '_blank'; el.rel = 'noopener'; }
    else { el.removeAttribute('target'); }
  }
  M.setMsgText = function (el, text) { el.dataset.text = text; refreshMsg(el); };
  M.msgHref = msgHref;

  function initLinks() {
    var c = M.cfg.contacts || {};
    $$('[data-msg]').forEach(refreshMsg);
    $$('[data-tel]').forEach(function (el) {
      if (c.phone) el.setAttribute('href', 'tel:' + String(c.phone).replace(/[^\d+]/g, ''));
    });
    $$('[data-phone-text]').forEach(function (el) { if (c.phoneDisplay || c.phone) el.textContent = c.phoneDisplay || c.phone; });
    if (c.avito) $$('[data-avito]').forEach(function (el) { el.href = c.avito; });

    document.addEventListener('click', function (e) {
      var a = e.target.closest('a');
      if (!a) return;
      if (a.dataset.goal) goal(a.dataset.goal);
      var type = a.dataset.msg;
      if (type) {
        goal({ tg: 'click_tg', wa: 'click_wa', max: 'click_max' }[type]);
        if (type === 'max') {
          /* MAX не принимает текст в ссылке — кладём его в буфер обмена */
          var text = a.dataset.text || DEFAULT_TEXT;
          if (navigator.clipboard && c.max) {
            navigator.clipboard.writeText(text).then(function () { toast('Текст сообщения скопирован — вставьте его в чат MAX'); }, function () {});
          }
        }
        if (a.getAttribute('href') === '#contacts' && !c[{ tg: 'telegram', wa: 'whatsapp', max: 'max' }[type]]) {
          toast('Контакты для связи — в блоке «Контакты»');
        }
      }
      if (a.hasAttribute('data-tel') || /^tel:/.test(a.getAttribute('href') || '')) goal('click_phone');
    });
  }

  /* ---------- Подстановка значений из конфигурации ---------- */
  function initText() {
    var cfg = M.cfg, s = cfg.site || {};
    $$('[data-cfg]').forEach(function (el) {
      var v = get(cfg, el.dataset.cfg);
      if (v != null && v !== '') el.textContent = v;
    });
    var mins = s.responseMinutes;
    $$('[data-response-note]').forEach(function (el) {
      el.textContent = mins ? 'Ответим в течение ' + mins + ' ' + plural(mins, ['минуты', 'минут', 'минут']) + ' в рабочее время.' : 'Ответим в рабочее время.';
    });
    $$('[data-response-note-call]').forEach(function (el) {
      el.textContent = mins ? 'Перезвоним в течение ' + mins + ' ' + plural(mins, ['минуты', 'минут', 'минут']) + ' в рабочее время.' : 'Перезвоним в рабочее время.';
    });
    var contract = $('[data-step-contract]');
    if (contract) contract.textContent = s.contractRemote ? 'Заключаем в офисе компании или дистанционно.' : 'Заключаем в офисе компании.';
    var deliv = $('[data-step-delivery]');
    if (deliv) {
      var days = cfg.cities.map(function (c) { return c.deliveryDays; }).filter(Boolean);
      var city = M.city;
      var t = 'Привезём в ваш город';
      if (city && city.deliveryDays) t = 'Привезём в ' + city.in + ' за ' + city.deliveryDays + ' ' + plural(city.deliveryDays, ['день', 'дня', 'дней']);
      else if (days.length) {
        var mn = Math.min.apply(null, days), mx = Math.max.apply(null, days);
        t += ' за ' + (mn === mx ? mn : mn + '–' + mx) + ' ' + plural(mx, ['день', 'дня', 'дней']);
      }
      t += s.warehouseAddress ? ' или заберёте сами: ' + s.warehouseAddress + '.' : ' или заберёте сами со склада.';
      deliv.textContent = t;
    }
    var w = $('[data-fact-warranty]');
    if (w && s.warranty) w.textContent = s.warranty + ', прописана в договоре.';
    var fw = $('[data-faq="warranty"]');
    if (fw && s.warranty) fw.textContent = 'На всё оборудование действует гарантия ' + s.warranty + ', она прописана в договоре. Обращайтесь напрямую к нам.';
    var fb = $('[data-faq="batteryLife"]');
    if (fb && s.batteryLife) fb.textContent = s.batteryLife;
    var fp = $('[data-faq="payment"]');
    if (fp && s.payment) fp.textContent = s.payment;

    /* JSON-LD: дополняем данными из конфигурации */
    try {
      var ldf = $('#ld-faq'), faq = JSON.parse(ldf.textContent);
      faq.mainEntity.forEach(function (q, i) {
        var p = $('#fa' + (i + 1) + ' p');
        if (p) q.acceptedAnswer.text = p.textContent.trim();
      });
      ldf.textContent = JSON.stringify(faq);
      var ldb = $('#ld-business'), lb = JSON.parse(ldb.textContent), c = cfg.contacts || {};
      if (c.phone) lb.telephone = c.phone;
      if (c.address) lb.address = { '@type': 'PostalAddress', streetAddress: c.address, addressCountry: 'RU' };
      if (c.hours) lb.openingHours = c.hours;
      if (c.mapCoords) lb.geo = { '@type': 'GeoCoordinates', latitude: c.mapCoords[0], longitude: c.mapCoords[1] };
      if (s.url) lb.url = s.url;
      ldb.textContent = JSON.stringify(lb);
    } catch (e) { /* разметка остаётся статичной */ }
  }

  /* ---------- Город ---------- */
  function initCity() {
    var cfg = M.cfg;
    M.city = findCity(cfg.cities, params.get('city') || utm.utm_term || params.get('utm_term'));
    var line = $('[data-city-line]');
    var dt = M.deliveryText(M.city);
    if (dt && line) {
      line.innerHTML = '';
      line.insertAdjacentHTML('beforeend', '<svg class="ic"><use href="#i-truck"/></svg>');
      line.appendChild(document.createTextNode(dt.charAt(0).toUpperCase() + dt.slice(1)));
      line.hidden = false;
    } else if (line) {
      document.documentElement.classList.remove('has-city');
    }
    $$('[data-city-select]').forEach(function (sel) {
      cfg.cities.forEach(function (c) { sel.add(new Option(c.name, c.name, false, M.city && M.city.id === c.id)); });
      sel.add(new Option('Другой', 'Другой'));
    });
  }

  /* ---------- Комплекты ---------- */
  /* автономия — та же формула, что в квизе: ёмкость × batteryUsable / средняя нагрузка */
  M.autonomy = function (batteryKwh, keys) {
    var cfg = M.cfg;
    var sumAvg = (keys || []).reduce(function (s, a) { return s + (cfg.appliances[a] ? cfg.appliances[a].avgW : 0); }, 0);
    return sumAvg ? Math.floor(batteryKwh * cfg.batteryUsable * 1000 / sumAvg) : null;
  };
  var GEN = { light_router: 'света', fridge: 'холодильника', gas_boiler: 'котла', well_pump: 'насоса', tv_pc: 'телевизора и компьютера',
    stove_kettle: 'плиты и чайника', ac: 'кондиционера', electric_heating: 'электроотопления', tools: 'инструмента' };
  function baseLabel(keys) {
    var w = keys.map(function (k) { return GEN[k]; });
    if (!w.length || w.some(function (x) { return !x; })) return 'выбранных приборов';
    return w.length === 1 ? w[0] : w.slice(0, -1).join(', ') + ' и ' + w[w.length - 1];
  }
  M.kitInfo = function (key) {
    var cfg = M.cfg, k = cfg.kits[key];
    var base = cfg.kitsAutonomyBase || k.appliances || [];
    var hours = M.autonomy(k.battery, base);
    var p = cfg.prices, price = k.price;
    if (price == null) {
      var pi = p.inverter[k.inverter], pb = p.battery[k.battery];
      if (pi != null && pb != null && (!k.panels || p.panel != null)) price = pi + pb + (k.panels || 0) * (p.panel || 0);
    }
    var comp = 'Инвертор Deye ' + k.inverter + ' кВт + аккумулятор Sunrich ' + k.battery + ' кВт·ч' + (k.panels ? ' + ' + k.panels + ' ' + plural(k.panels, ['панель', 'панели', 'панелей']) + ' 620 Вт' : '');
    return { name: k.name, hours: hours, price: price, comp: comp, base: baseLabel(base) };
  };
  function initKits() {
    $$('[data-kit]').forEach(function (card) {
      var info = M.kitInfo(card.dataset.kit);
      $('[data-kit-comp]', card).textContent = info.comp;
      $('[data-kit-hours]', card).textContent = info.hours ? '≈ ' + info.hours + ' ч для ' + info.base : 'Время работы рассчитаем';
      var pr = $('[data-kit-price]', card);
      if (info.price != null) { pr.textContent = 'от ' + fmt(info.price) + ' ₽'; pr.classList.remove('kit__price--req'); }
      else { pr.textContent = 'Цена — по запросу'; pr.classList.add('kit__price--req'); }
    });
    /* слайдер на телефоне: точки идут в порядке показа (средняя карточка первая по order) */
    slider($('#kitsTrack'), $$('#kitsDots span'));
  }

  /* общий слайдер со scroll-snap: подсвечивает точку карточки, ближайшей к центру */
  function slider(track, dots) {
    if (!track || !dots.length) return;
    function upd() {
      var cards = Array.prototype.slice.call(track.children).sort(function (a, b) { return a.offsetLeft - b.offsetLeft; });
      var best = 0, bestD = Infinity, mid = track.scrollLeft + track.clientWidth / 2;
      cards.forEach(function (c, i) {
        var d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
        if (d < bestD) { bestD = d; best = i; }
      });
      if (track.scrollLeft <= 1) best = 0;
      else if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 1) best = cards.length - 1;
      dots.forEach(function (d, i) { d.classList.toggle('is-on', i === best); });
    }
    function later() { cancelAnimationFrame(upd._r); upd._r = requestAnimationFrame(upd); }
    track.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', later);
    upd();
  }
  M.slider = slider;

  /* подсветка карточки комплекта на 2 с (ссылка из результата квиза) */
  M.highlightKit = function (key) {
    var card = $('.kit[data-kit="' + key + '"]'), track = $('#kitsTrack');
    if (!card) return;
    if (track && track.scrollWidth > track.clientWidth + 1) {
      track.scrollTo({ left: card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2, behavior: MOTION ? 'smooth' : 'auto' });
    }
    card.classList.remove('is-hl'); void card.offsetWidth; card.classList.add('is-hl');
    clearTimeout(card._hl);
    card._hl = setTimeout(function () { card.classList.remove('is-hl'); }, 2000);
  };

  /* ---------- Оборудование ---------- */
  var EQ = {
    inverter: { title: 'Гибридный инвертор Deye', unit: ' кВт', spec: function (v, e) { var p = get(e, 'inverter.phases.' + v); return p ? 'Фазность: ' + p : ''; } },
    battery: { title: 'Литиевый аккумулятор Sunrich', unit: ' кВт·ч', spec: function (v, e) { return get(e, 'battery.cells') || ''; } },
    panel: { title: 'Солнечная панель 620 Вт', unit: '', spec: function (v, e) { return get(e, 'panel.size') || ''; } }
  };
  function initEquipment() {
    var cfg = M.cfg;
    $$('[data-eq]').forEach(function (card) {
      var type = card.dataset.eq, def = EQ[type];
      var priceEl = $('[data-eq-price]', card), btn = $('[data-eq-btn]', card), spec = $('[data-eq-spec]', card), imgBox = $('.eq__img', card);
      function apply(v, animate) {
        var price = type === 'panel' ? cfg.prices.panel : cfg.prices[type][v];
        spec.textContent = def.spec(v, cfg.equipment || {});
        if (price != null) {
          priceEl.classList.remove('eq__price--req');
          countTo(priceEl, price, { post: ' ₽' + (type === 'panel' ? ' за шт.' : ''), from: animate ? undefined : price });
        } else { priceEl.textContent = 'Цена — по запросу'; priceEl.classList.add('eq__price--req'); }
        M.setMsgText(btn, 'Здравствуйте! Интересует ' + def.title + (v ? ', ' + v + def.unit : ''));
        if (animate && MOTION) {
          imgBox.classList.add('is-swap');
          requestAnimationFrame(function () { requestAnimationFrame(function () { imgBox.classList.remove('is-swap'); }); });
        }
      }
      var radios = $$('[role="radio"]', card);
      radios.forEach(function (r, i) {
        r.tabIndex = r.getAttribute('aria-checked') === 'true' ? 0 : -1;
        r.addEventListener('click', function () { select(i, true); });
        r.addEventListener('keydown', function (e) {
          var d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
          if (d) { e.preventDefault(); select((i + d + radios.length) % radios.length, true); radios[(i + d + radios.length) % radios.length].focus(); }
        });
      });
      function select(i, animate) {
        radios.forEach(function (r, j) { r.setAttribute('aria-checked', j === i); r.tabIndex = j === i ? 0 : -1; });
        apply(radios[i].dataset.v, animate);
      }
      if (radios.length) select(0, false); else apply('', false);
    });
    slider($('#eqTrack'), $$('#eqDots span'));
    slider($('#painTrack'), $$('#painDots span'));
    slider($('#vsTrack'), $$('#vsDots span'));
  }

  /* ---------- Регионы доставки ---------- */
  function daysText(list) {
    var d = list.map(function (c) { return c.deliveryDays; }).filter(Boolean);
    if (!d.length) return '';
    var mn = Math.min.apply(null, d), mx = Math.max.apply(null, d);
    return 'Доставка ' + (mn === mx ? mn : mn + '–' + mx) + ' ' + plural(mx, ['день', 'дня', 'дней']);
  }
  function initRegions() {
    var ul = $('#regions'), cfg = M.cfg;
    if (!ul || !cfg.regions) return;
    var byId = {};
    cfg.cities.forEach(function (c) { byId[c.id] = c; });
    cfg.regions.forEach(function (r, i) {
      var cities = r.cities.map(function (id) { return byId[id]; }).filter(Boolean);
      var days = daysText(cities);
      var li = document.createElement('li');
      li.className = 'card region';
      li.style.setProperty('--k', i);
      li.innerHTML = '<span class="region__dot" aria-hidden="true"></span>' +
        '<div class="region__body"><h4 class="region__name"></h4><p class="region__cities"></p>' +
        '<p class="region__days' + (days ? '' : ' region__days--req') + '"></p></div>';
      $('.region__name', li).textContent = r.name;
      $('.region__cities', li).textContent = cities.map(function (c) { return c.name; }).join(', ');
      $('.region__days', li).textContent = days || 'Срок уточняйте';
      ul.appendChild(li);
    });
  }

  /* ---------- Яндекс Карта: только при приближении или по клику ---------- */
  function initYmap() {
    var box = $('#ymap'), btn = $('#ymapBtn'), c = M.cfg.contacts || {};
    if (!box) return;
    if (!c.mapCoords) { box.hidden = true; return; }
    var loaded = false;
    function load() {
      if (loaded) return; loaded = true;
      var ll = c.mapCoords[1] + ',' + c.mapCoords[0];
      var f = document.createElement('iframe');
      f.src = 'https://yandex.ru/map-widget/v1/?ll=' + ll + '&z=16&pt=' + ll + ',pm2ywm';
      f.title = 'Офис «МАРТА» на карте'; f.loading = 'lazy'; f.allowFullscreen = true;
      box.appendChild(f); btn.remove();
    }
    btn.addEventListener('click', load);
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { load(); io.disconnect(); } }, { rootMargin: '200px' });
      io.observe(box);
    }
  }

  /* ---------- Формы ---------- */
  function phoneDigits(v) {
    var d = v.replace(/\D/g, '');
    if (d[0] === '8') d = '7' + d.slice(1);
    if (d && d[0] !== '7') d = '7' + d;
    return d.slice(0, 11);
  }
  function phoneFormat(d) {
    if (!d) return '';
    var s = '+7';
    if (d.length > 1) s += ' (' + d.slice(1, 4);
    if (d.length >= 4) s += ')';
    if (d.length > 4) s += ' ' + d.slice(4, 7);
    if (d.length > 7) s += '-' + d.slice(7, 9);
    if (d.length > 9) s += '-' + d.slice(9, 11);
    return s;
  }
  function initForms() {
    $$('[data-phone]').forEach(function (inp) {
      inp.addEventListener('focus', function () { if (!inp.value) inp.value = '+7 ('; });
      inp.addEventListener('blur', function () { if (phoneDigits(inp.value).length <= 1) inp.value = ''; });
      inp.addEventListener('input', function () {
        inp.value = phoneFormat(phoneDigits(inp.value));
        inp.closest('.field').classList.remove('is-error');
      });
    });

    $$('form[data-form]').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var err = $('.form__err', form), phone = $('[data-phone]', form), agree = form.elements.agree;
        err.hidden = true;
        if (form.elements.website && form.elements.website.value) return; /* бот */
        if (phoneDigits(phone.value).length !== 11) {
          phone.closest('.field').classList.add('is-error');
          err.textContent = 'Введите номер полностью: +7 (XXX) XXX-XX-XX';
          err.hidden = false; phone.focus(); return;
        }
        if (agree && !agree.checked) { err.textContent = 'Нужно согласие на обработку данных'; err.hidden = false; return; }

        var fd = new FormData(form);
        fd.delete('website');
        fd.append('form', form.dataset.form);
        fd.append('page', location.href.split('#')[0]);
        if (!fd.get('city') && M.city) fd.append('city', M.city.name);
        if (form.dataset.form === 'call' && M.quizCity && !fd.get('city')) fd.set('city', M.quizCity);
        Object.keys(utm).forEach(function (k) { fd.append(k, utm[k]); });

        var btn = $('button[type="submit"]', form), label = btn.textContent;
        btn.disabled = true; btn.textContent = 'Отправляем…';
        fetch('send.php', { method: 'POST', body: fd, headers: { 'Accept': 'application/json' } })
          .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j.ok) throw new Error(j.error || r.status); return j; }); })
          .then(function () {
            $('.form__fields', form).hidden = true;
            $('.form__done', form).hidden = false;
            goal(form.dataset.goal);
          })
          .catch(function () {
            err.textContent = 'Не получилось отправить. Позвоните нам или напишите в мессенджер — ответим быстро.';
            err.hidden = false;
          })
          .then(function () { btn.disabled = false; btn.textContent = label; });
      });
    });
  }

  /* ---------- Модальные окна ---------- */
  function initModals() {
    document.addEventListener('click', function (e) {
      var o = e.target.closest('[data-open]');
      if (o) { e.preventDefault(); M.openModal(o.dataset.open); }
      var c = e.target.closest('[data-close]');
      if (c) c.closest('dialog').close();
    });
    $$('dialog.modal').forEach(function (d) {
      d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
      d.addEventListener('close', function () {
        var form = $('form', d);
        if (!$('.form__done', form).hidden) {
          form.reset(); $('.form__fields', form).hidden = false; $('.form__done', form).hidden = true;
        }
      });
    });
  }
  M.openModal = function (id) {
    var d = document.getElementById(id);
    if (!d) return;
    if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
    var f = $('input:not([type=hidden]):not(.hp)', d);
    if (f && window.matchMedia('(pointer: fine)').matches) f.focus();
  };

  /* ---------- FAQ ---------- */
  function initFaq() {
    $$('.acc__q').forEach(function (b) {
      b.addEventListener('click', function () {
        var item = b.closest('.acc__item'), open = !item.classList.contains('is-open');
        item.classList.toggle('is-open', open);
        b.setAttribute('aria-expanded', open);
      });
    });
  }

  /* ---------- Шапка, меню, закреплённая панель ---------- */
  function initChrome() {
    var header = $('#header'), ticking = false;
    function onScroll() {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () { header.classList.toggle('is-solid', window.scrollY > 24); ticking = false; });
    }
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

    var burger = $('#burger'), nav = $('#nav');
    function setMenu(open) {
      nav.classList.toggle('is-open', open);
      burger.setAttribute('aria-expanded', open);
      burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
      header.classList.toggle('is-solid', open || window.scrollY > 24);
    }
    burger.addEventListener('click', function () { setMenu(!nav.classList.contains('is-open')); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
    window.matchMedia('(min-width: 1200px)').addEventListener('change', function () { setMenu(false); });
    /* закреплённая панель — в anim.js, на общем IntersectionObserver */
  }

  /* ---------- Старт ---------- */
  initChrome();
  initModals();
  initFaq();
  initForms();

  M.ready = fetch('data/config.json', { cache: 'no-cache' })
    .then(function (r) { return r.json(); })
    .then(function (cfg) {
      M.cfg = cfg;
      initCity();
      initText();
      initLinks();
      initKits();
      initEquipment();
      initRegions();
      initYmap();
      var id = get(cfg, 'site.metrikaId');
      if (id) {
        var start = function () { setTimeout(function () { loadMetrika(id); }, 1500); };
        if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
      }
      document.dispatchEvent(new CustomEvent('marta:config', { detail: cfg }));
      return cfg;
    })
    .catch(function (e) {
      console.error('config.json не загрузился', e);
      throw e;
    });
})();

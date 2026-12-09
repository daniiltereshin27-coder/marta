/* МАРТА — квиз-калькулятор (раздел 5 ТЗ). Все цифры — из data/config.json */
(function () {
  'use strict';
  var M = window.MARTA;
  var $ = M.$, $$ = M.$$;
  var stage = $('#quizStage'), nav = $('#quizNav'), back = $('#quizBack'), next = $('#quizNext');
  var countEl = $('#quizCount'), bar = $('#quizBar'), prog = $('#quizProgress'), box = $('#quizBox');
  var TOTAL = 5;

  var Q = [
    { key: 'purpose', title: 'Для чего станция?', type: 'single', wide: true, opts: [
      ['home', 'Частный дом', 'i-home'], ['dacha', 'Дача', 'i-dacha'], ['business', 'Бизнес (магазин, ферма, СТО)', 'i-store']] },
    { key: 'appliances', title: 'Что должно работать без света?', hint: 'Можно выбрать несколько', type: 'multi', opts: [
      ['light_router', 'Свет и роутер', 'i-bulb'], ['fridge', 'Холодильник', 'i-fridge'], ['gas_boiler', 'Газовый котёл', 'i-flame'],
      ['well_pump', 'Насос скважины', 'i-drop'], ['tv_pc', 'Телевизор и компьютер', 'i-tv'], ['stove_kettle', 'Электроплита и чайник', 'i-pot'],
      ['ac', 'Кондиционер', 'i-snow'], ['electric_heating', 'Электроотопление', 'i-heat'], ['tools', 'Инструмент и станки', 'i-tool']] },
    { key: 'hours', title: 'Сколько часов в сутки нет света?', type: 'single', opts: [
      ['upto4', 'До 4 часов', 'i-clock'], ['4to8', '4–8 часов', 'i-clock'], ['8to12', '8–12 часов', 'i-clock'],
      ['over12', 'Больше 12 часов', 'i-clock'], ['nogrid', 'Сети нет совсем', 'i-off']] },
    { key: 'panels', title: 'Куда можно поставить панели?', type: 'single', wide: true, opts: [
      ['roof', 'На крышу', 'i-home'], ['land', 'На участок', 'i-sprout'], ['none', 'Пока без панелей — только резерв', 'i-battery']] },
    { key: 'city', title: 'В каком вы городе?', type: 'single', opts: null }
  ];

  var st = { step: 0, a: { appliances: [] }, started: false };

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ic(id) { return '<svg class="ic" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function label(q, v) { var o = q.opts.filter(function (x) { return x[0] === v; })[0]; return o ? o[1] : v; }

  function answered(i) {
    var q = Q[i], v = st.a[q.key];
    return q.type === 'multi' ? v.length > 0 : !!v;
  }

  function setProgress(p, text) {
    bar.style.setProperty('--p', p);
    countEl.textContent = text;
    prog.setAttribute('aria-valuenow', Math.round(p * TOTAL));
  }

  function render(dir) {
    var q = Q[st.step];
    setProgress((st.step + 1) / TOTAL, 'Вопрос ' + (st.step + 1) + ' из ' + TOTAL);
    var html = '<div class="' + (M.motion ? 'q-enter' : '') + '" style="' + (dir < 0 ? '--dx:-24px' : '') + '">' +
      '<p class="q__title" id="qTitle" tabindex="-1">' + esc(q.title) + '</p>' +
      (q.hint ? '<p class="q__hint">' + esc(q.hint) + '</p>' : '<p class="q__hint">Выберите один вариант</p>') +
      '<div class="tiles' + (q.wide ? ' tiles--wide' : '') + '" role="group" aria-labelledby="qTitle">';
    q.opts.forEach(function (o) {
      var on = q.type === 'multi' ? st.a[q.key].indexOf(o[0]) > -1 : st.a[q.key] === o[0];
      html += '<button type="button" class="tile" data-v="' + esc(o[0]) + '" aria-pressed="' + on + '">' + ic(o[2]) +
        '<span>' + esc(o[1]) + '</span><span class="tile__check" aria-hidden="true">' + ic('i-check') + '</span></button>';
    });
    html += '</div></div>';
    stage.innerHTML = html;
    nav.hidden = false;
    back.hidden = st.step === 0;
    next.disabled = !answered(st.step);
    next.firstChild.textContent = st.step === TOTAL - 1 ? 'Показать результат ' : 'Далее ';
  }

  stage.addEventListener('click', function (e) {
    var t = e.target.closest('.tile');
    if (!t) return;
    var q = Q[st.step], v = t.dataset.v;
    if (!st.started) { st.started = true; M.goal('quiz_start'); }
    if (q.type === 'multi') {
      var arr = st.a[q.key], i = arr.indexOf(v);
      if (i > -1) arr.splice(i, 1); else arr.push(v);
      t.setAttribute('aria-pressed', i === -1);
    } else {
      st.a[q.key] = v;
      $$('.tile', stage).forEach(function (x) { x.setAttribute('aria-pressed', x === t); });
    }
    next.disabled = !answered(st.step);
  });

  function go(dir) {
    if (dir > 0 && !answered(st.step)) return;
    if (dir > 0 && st.step === TOTAL - 1) { showResult(); return; }
    st.step = Math.max(0, Math.min(TOTAL - 1, st.step + dir));
    if (dir > 0) M.goal('quiz_step_' + (st.step + 1));
    render(dir);
    var title = $('#qTitle');
    if (title) title.focus({ preventScroll: true });
    var top = box.getBoundingClientRect().top;
    if (top < 0) window.scrollTo({ top: window.scrollY + top - 90, behavior: M.motion ? 'smooth' : 'auto' });
  }
  next.addEventListener('click', function () { go(1); });
  back.addEventListener('click', function () { go(-1); });

  /* ---------- расчёт ---------- */
  function calc() {
    var cfg = M.cfg, sel = st.a.appliances;
    var sumPeak = 0, sumAvg = 0;
    sel.forEach(function (k) { var a = cfg.appliances[k]; if (a) { sumPeak += a.peakW; sumAvg += a.avgW; } });
    var peakKw = sumPeak * cfg.simultaneity / 1000;
    var inv = cfg.inverterSteps.filter(function (s) { return peakKw <= s.maxKw; })[0];
    if (!inv) return { consult: true, peakKw: peakKw };
    var hrs = cfg.outageHours[st.a.hours];
    var need = sumAvg * hrs / 1000 / cfg.batteryUsable;
    var bs = cfg.batterySteps, bat = bs.filter(function (s) { return need <= s.maxKwh; })[0];
    var capped = !bat;
    bat = bat || bs[bs.length - 1];
    var noPanels = st.a.panels === 'none';
    var panels = noPanels ? 0 : (cfg.panelsPerInverter[inv.size] || 0);
    var hours = M.autonomy(bat.size, sel);
    var p = cfg.prices, pi = p.inverter[inv.size], pb = p.battery[bat.size];
    var price = (pi != null && pb != null && (!panels || p.panel != null)) ? pi + pb + panels * (p.panel || 0) : null;
    var r = { inv: inv.size, bat: bat.size, panels: panels,
      hours: hours, need: hrs, capped: capped, price: price, peakKw: peakKw, sumAvg: sumAvg };
    /* готовый комплект: точное совпадение состава или ближайший.
       Нехватка мощности/ёмкости весит вдвое больше запаса, разное наличие панелей — штраф 12 */
    function gap(have, want) { return have < want ? (want - have) * 2 : have - want; }
    var best = null, bestD = Infinity;
    Object.keys(cfg.kits).forEach(function (key) {
      var k = cfg.kits[key];
      var d = gap(k.inverter, r.inv) + gap(k.battery, r.bat) + ((k.panels > 0) !== (r.panels > 0) ? 12 : 0) + Math.abs(k.panels - r.panels) / 100;
      if (d < bestD) { bestD = d; best = key; }
    });
    var kb = cfg.kits[best];
    r.kitKey = best;
    r.kitName = kb.name;
    r.exact = kb.inverter === r.inv && kb.battery === r.bat && kb.panels === r.panels;
    r.title = r.exact ? '«' + kb.name + '»' : (r.panels ? 'Солнечная станция ' : 'Резервное питание ') + r.inv + ' кВт';
    return r;
  }
  M.quizCalc = calc; /* для проверки веток */

  function cityObj() {
    var name = st.a.city;
    return M.cfg.cities.filter(function (c) { return c.name === name; })[0] || null;
  }

  function summary(r) {
    var parts = [
      'Назначение: ' + label(Q[0], st.a.purpose),
      'Приборы: ' + st.a.appliances.map(function (v) { return label(Q[1], v); }).join(', '),
      'Без света: ' + label(Q[2], st.a.hours),
      'Панели: ' + label(Q[3], st.a.panels),
      'Город: ' + st.a.city
    ];
    if (r.consult) parts.push('Результат: нужна консультация (пиковая нагрузка ≈ ' + r.peakKw.toFixed(1) + ' кВт)');
    else parts.push('Результат: ' + r.title + (r.exact ? '' : ' (ближайший готовый — «' + r.kitName + '»)') + ' — инвертор ' + r.inv + ' кВт, аккумулятор ' + r.bat + ' кВт·ч' +
      (r.panels ? ', панели ' + r.panels + ' шт.' : '') + ', ≈ ' + r.hours + ' ч, ' + (r.price != null ? 'от ' + M.fmt(r.price) + ' ₽' : 'цена по запросу'));
    return parts.join('; ');
  }

  function buttons(text) {
    return '<div class="res__btns">' +
      '<a class="btn btn--primary" data-msg="tg" data-text="' + esc(text) + '" href="#contacts">' + ic('i-tg') + 'Получить точный расчёт в Telegram</a>' +
      '<a class="btn btn--ghost" data-msg="wa" data-text="' + esc(text) + '" href="#contacts">' + ic('i-wa') + 'WhatsApp</a>' +
      '<a class="btn btn--ghost" data-msg="max" data-text="' + esc(text) + '" href="#contacts">' + ic('i-max') + 'MAX</a>' +
      '<button class="btn btn--link" type="button" data-open="modal-call">Заказать звонок ' + ic('i-arrow') + '</button>' +
      '</div><button class="res__restart" type="button" data-restart>Пройти подбор заново</button>';
  }

  function showResult() {
    var r = calc(), city = cityObj(), cityName = st.a.city === 'Другой' ? 'мой город не в списке' : st.a.city;
    M.quizCity = st.a.city;
    setProgress(1, 'Готово!');
    nav.hidden = true;
    var html;
    if (r.consult) {
      M.goal('quiz_consult');
      var ct = 'Здравствуйте! Квиз показал, что моей нагрузке нужна индивидуальная схема, ' + cityName + '. Хочу точный расчёт';
      html = '<div class="consult' + (M.motion ? ' q-enter' : '') + '">' + '<svg class="ic ic--accent ic--lg"><use href="#i-bolt"/></svg>' +
        '<p class="res__name" tabindex="-1" id="resTitle">Вашей нагрузке нужна индивидуальная схема</p>' +
        '<p>Выбранные приборы потребляют больше, чем потянет стандартный комплект. Расскажите подробнее — подберём решение или предложим, какие приборы оставить на резерве.</p>' +
        buttons(ct) + '</div>';
    } else {
      M.goal('quiz_result');
      var t = 'Здравствуйте! ' + (r.exact ? 'Квиз подобрал мне комплект ' + r.title : 'Результат квиза: ' + r.title + ', ближайший готовый комплект «' + r.kitName + '»') +
        ', ' + cityName + '. Хочу точный расчёт';
      var deliv = M.deliveryText(city);
      var hoursText = 'Выбранные приборы проработают без сети около ' + r.hours + ' ' + M.plural(r.hours, ['часа', 'часов', 'часов']);
      if (r.capped) hoursText += ' — это максимум для аккумулятора 16 кВт·ч; на всё время без света нужен второй источник или меньше приборов';
      html = '<div class="res' + (M.motion ? ' q-enter is-anim' : '') + '">' +
        '<div class="res__media"><img src="img/vs-station.webp" srcset="img/vs-station-600.webp 600w, img/vs-station-900.webp 900w, img/vs-station.webp 1200w" sizes="(min-width: 1024px) 520px, 100vw" width="1200" height="896" alt="Инвертор и аккумулятор на стене дома" loading="lazy" decoding="async"></div>' +
        '<div class="res__info">' +
        '<span class="res__tag">' + (r.exact ? 'Вам подойдёт готовый комплект' : 'Вам подойдёт') + '</span>' +
        '<p class="res__name" tabindex="-1" id="resTitle">' + esc(r.title) + '</p>' +
        '<p class="res__kit">' + (r.exact ? 'Состав совпадает с карточкой: ' : 'Ближайший готовый комплект: ') +
        '<a href="#kits" data-kit-link="' + esc(r.kitKey) + '">«' + esc(r.kitName) + '»</a></p>' +
        '<ul class="res__comp">' +
        '<li style="--k:0"><span class="ic-box">' + ic('i-bolt') + '</span>Инвертор Deye ' + r.inv + ' кВт</li>' +
        '<li style="--k:1"><span class="ic-box">' + ic('i-battery') + '</span>Аккумулятор Sunrich ' + r.bat + ' кВт·ч</li>' +
        (r.panels ? '<li style="--k:2"><span class="ic-box">' + ic('i-panel') + '</span>Панели 620 Вт — ' + r.panels + ' шт.</li>' : '') +
        '</ul>' +
        '<div class="res__hours"><p>' + ic('i-clock') + '<span>' + hoursText + '</span></p>' +
        '<div class="hbar" aria-hidden="true"><i style="--h:' + Math.min(r.hours / r.need, 1).toFixed(3) + '"></i></div></div>' +
        '<div class="res__price"><span class="res__sum' + (r.price == null ? ' res__sum--req' : '') + '" id="resSum">' + (r.price == null ? 'Цена — по запросу' : 'от 0 ₽') + '</span>' +
        (deliv ? '<span class="res__deliv">' + ic('i-truck') + esc(deliv) + '</span>' : '') + '</div>' +
        '<p class="res__note">Расчёт примерный. Точную цену и состав согласуем после короткой консультации.</p>' +
        buttons(t) + '</div></div>';
    }
    stage.innerHTML = html;
    $$('[data-msg]', stage).forEach(function (a) { M.setMsgText(a, a.dataset.text); });
    var q = document.querySelector('#modal-call [name="quiz"]');
    if (q) q.value = summary(r);
    if (!r.consult && r.price != null) M.countTo($('#resSum'), r.price, { pre: 'от ', post: ' ₽', from: 0, dur: 800 });
    var title = $('#resTitle');
    if (title) title.focus({ preventScroll: true });
    var top = box.getBoundingClientRect().top;
    if (top < 0) window.scrollTo({ top: window.scrollY + top - 90, behavior: M.motion ? 'smooth' : 'auto' });
  }

  stage.addEventListener('click', function (e) {
    var kl = e.target.closest('[data-kit-link]');
    if (kl) {
      /* якорь прокручивает к #kits, после прокрутки подсвечиваем карточку на 2 с */
      var key = kl.dataset.kitLink;
      setTimeout(function () { M.highlightKit(key); }, M.motion ? 450 : 0);
    }
    if (e.target.closest('[data-restart]')) {
      st.step = 0; st.a = { appliances: [], city: M.city ? M.city.name : undefined }; st.started = false;
      render(-1);
    }
  });

  M.ready.then(function (cfg) {
    Q[4].opts = cfg.cities.map(function (c) { return [c.name, c.name, 'i-pin']; }).concat([['Другой', 'Другой', 'i-pin']]);
    if (M.city) st.a.city = M.city.name;
    render(1);
  }, function () {
    stage.innerHTML = '<p class="q__title">Подбор временно недоступен</p><p class="q__hint">Напишите нам в мессенджер — подберём комплект вручную.</p>';
    nav.hidden = true;
  });
})();

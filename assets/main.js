(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Шапка: линия снизу после прокрутки
  var header = document.querySelector('[data-header]');
  var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 8); };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // Меню на телефоне
  var toggle = document.querySelector('[data-menu]');
  var nav = document.getElementById('nav');
  var setMenu = function (open) {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  };
  toggle.addEventListener('click', function () { setMenu(toggle.getAttribute('aria-expanded') !== 'true'); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setMenu(false); toggle.focus(); }
  });

  // Маркер: проводит линию, когда фраза входит в экран
  var marks = document.querySelectorAll('.mk:not(.zm .mk)');
  if (reduce || !('IntersectionObserver' in window)) {
    marks.forEach(function (m) { m.classList.add('is-on'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-on'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    marks.forEach(function (m) { io.observe(m); });
  }

  // AI Lab и Peer: цепочки шагов загораются, когда блок входит в экран
  var reveals = document.querySelectorAll('[data-reveal]');
  if (reduce || !('IntersectionObserver' in window)) {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var rio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); rio.unobserve(en.target); }
      });
    }, { threshold: 0.35 });
    reveals.forEach(function (el) { rio.observe(el); });
  }

  // Форма. Обязательные поля проверяет сам браузер (родные сообщения на языке пользователя).
  // Отправка: POST в веб-приложение Apps Script (data-endpoint формы) → коллектор → CRM. Данные не кладём в URL.
  // 12 случайных знаков [a-z0-9] — ключ заявки для Коры. Нет crypto — без ключа и без кнопки.
  function coraKey() {
    if (!window.crypto || !window.crypto.getRandomValues) return '';
    var abc = 'abcdefghijklmnopqrstuvwxyz0123456789', out = '', buf = new Uint8Array(48);
    window.crypto.getRandomValues(buf);
    for (var i = 0; i < buf.length && out.length < 12; i++) if (buf[i] < 252) out += abc.charAt(buf[i] % 36);
    return out.length === 12 ? out : '';
  }
  var form = document.querySelector('[data-form]');
  if (form) (function () { // на страницах-превью формы может не быть
  var topicInput = form.querySelector('input[name="topic"]');
  var topicChip = form.querySelector('[data-topic-chip]');
  var taskField = form.querySelector('[data-task-field]');
  var submitLabel = form.querySelector('button[type="submit"]').firstChild;
  function setTopic(topic) {
    topicInput.value = topic;
    topicChip.querySelector('[data-topic-text]').textContent = topic;
    topicChip.hidden = !topic;
    // GrowStorm: компания пишет задачу, кнопка меняет подпись (тексты прошли Qwen 10.12)
    var gs = topic === 'GrowStorm для компаний';
    taskField.hidden = !gs;
    taskField.querySelector('textarea').disabled = !gs;
    submitLabel.nodeValue = gs ? 'Обсудить задачу' : 'Вступить';
  }
  // Кнопки продуктов и GrowStorm передают в форму, о чём заявка
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href="#apply"]');
    if (a) setTopic(a.getAttribute('data-topic') || '');
  });
  // Крестик на чипе темы: заявка снова общая — «Вступить», без поля задачи (F29)
  topicChip.querySelector('[data-topic-clear]').addEventListener('click', function () {
    setTopic('');
    form.querySelector('input[name="name"]').focus();
  });
  // Обязательные поля — Имя, Telegram, Должность, Компания; LinkedIn по желанию.
  // С JS подсвечиваем сразу все пустые поля и пишем под каждым
  // «Заполните это поле» (без JS остаётся обычная проверка браузера).
  form.noValidate = true;
  function showError(input) {
    var field = input.closest('.field');
    var err = field.querySelector('.field-err');
    if (input.validity.valid) {
      field.classList.remove('is-error');
      input.removeAttribute('aria-invalid');
      if (err) err.remove();
      return;
    }
    if (!err) {
      err = document.createElement('small');
      err.className = 'field-err';
      err.id = 'err-' + input.name;
      field.appendChild(err);
      input.setAttribute('aria-describedby', err.id);
    }
    // Своё сообщение, если значение не по шаблону (LinkedIn: нужна ссылка на linkedin.com, F27)
    // Пустое поле — всегда по-русски: родной текст браузера идёт на языке телефона («Fill out this field»)
    err.textContent = input.validity.valueMissing ? 'Заполните это поле'
      : input.validity.patternMismatch && input.getAttribute('data-pattern-msg') || input.validationMessage;
    field.classList.add('is-error');
    input.setAttribute('aria-invalid', 'true');
  }
  form.querySelectorAll('.field input, .field textarea').forEach(function (input) {
    input.addEventListener('input', function () {
      if (input.closest('.field').classList.contains('is-error')) showError(input);
    });
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var inputs = [].slice.call(form.querySelectorAll('.field input, .field textarea:not(:disabled)'));
    inputs.forEach(function (input) { input.value = input.value.trim(); showError(input); });
    var first = inputs.filter(function (input) { return !input.validity.valid; })[0];
    if (first) { first.focus(); return; }
    var endpoint = form.getAttribute('data-endpoint');
    var status = form.querySelector('[data-form-status]');
    // Область статуса (role=status) всегда в DOM, без hidden: экранные читалки озвучивают новый текст в ней.
    // Сначала очищаем, текст ставим чуть позже — так повтор той же ошибки тоже прозвучит (F30)
    function say(markup) { status.innerHTML = ''; setTimeout(function () { status.innerHTML = markup; }, 60); }
    status.innerHTML = '';
    var btn = form.querySelector('button[type="submit"]');
    var data = new URLSearchParams(new FormData(form));
    var q = new URLSearchParams(location.search);
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) { if (q.get(k)) data.set(k, q.get(k)); });
    data.set('referer', document.referrer || '');
    // Кнопка «Узнать решение у Коры»: выключена, пока у формы нет data-cora-bridge="1" (включать вместе с VERA_SITE_BRIDGE)
    var key = form.getAttribute('data-cora-bridge') === '1' ? coraKey() : '';
    if (key) data.set('key', key);
    // Пока идёт запрос: кнопка недоступна, aria-busy, подпись «Отправляем…» (F9)
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    submitLabel.nodeValue = 'Отправляем…';
    // Простой POST (urlencoded, без своих заголовков): Apps Script после редиректа отдаёт ответ с CORS,
    // поэтому читаем JSON и показываем «Спасибо» только при {ok:true} — сбой сервера не маскируется под успех
    fetch(endpoint, { method: 'POST', body: data })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res || res.ok !== true) throw new Error('not ok');
        btn.removeAttribute('aria-busy');
        form.classList.add('is-sent');
        if (window.cgGoal) window.cgGoal('form_submit'); // цель Метрики, assets/metrika.js
        say('<b class="form-done">Спасибо, заявку получили!</b>' + (key
          ? 'Решение пришлёт Кора, AI-ассистент комьюнити: открой её в Telegram и нажми Start. Если не получится, решение пришлёт Никита, наш комьюнити-менеджер.'
            + '<a class="btn btn-ink btn-lg form-cora" href="https://t.me/cgrowthchatbot?start=site_' + key + '" target="_blank" rel="noopener">Узнать решение у Коры</a>'
          : 'Свяжемся в Telegram. Пока ждёте, загляните в <a href="https://t.me/cgrowthglobal" target="_blank" rel="noopener">канал комьюнити</a>.')); // текст Марины 10.12
      })
      .catch(function () {
        btn.disabled = false;
        btn.removeAttribute('aria-busy');
        // Подпись по текущему режиму, а не сохранённая: режим могли переключить, пока шёл запрос
        submitLabel.nodeValue = taskField.hidden ? 'Вступить' : 'Обсудить задачу';
        say('Не получилось отправить. Напиши <a href="https://t.me/cgrowthchatbot?start=site" target="_blank" rel="noopener">Коре</a> в Telegram.');
      });
  });
  })();
  // Карусель резидентов: стрелки, тач и колесо — родные, мышью можно тянуть
  document.querySelectorAll('[data-carousel]').forEach(function (box) {
    var track = box.querySelector('.residents');
    var prev = box.querySelector('[data-dir="-1"]');
    var next = box.querySelector('[data-dir="1"]');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    function step() {
      var card = track.querySelector('.badge');
      return card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 0) : track.clientWidth;
    }
    function update() {
      var max = track.scrollWidth - track.clientWidth - 2;
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft >= max;
    }
    [prev, next].forEach(function (btn) {
      btn.addEventListener('click', function () {
        track.scrollBy({ left: step() * Number(btn.getAttribute('data-dir')), behavior: reduce.matches ? 'auto' : 'smooth' });
      });
    });
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    var startX = 0, startLeft = 0, dragging = false;
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (e.target.closest('a')) return; // ссылка LinkedIn на карточке — не тянем карусель
      dragging = true; startX = e.clientX; startLeft = track.scrollLeft;
      track.setPointerCapture(e.pointerId);
      track.classList.add('is-dragging');
    });
    track.addEventListener('pointermove', function (e) {
      if (dragging) track.scrollLeft = startLeft - (e.clientX - startX);
    });
    function end() {
      if (!dragging) return;
      dragging = false;
      track.classList.remove('is-dragging');
      // докатываем до ближайшей карточки
      var i = Math.round(track.scrollLeft / step());
      track.scrollTo({ left: i * step(), behavior: reduce.matches ? 'auto' : 'smooth' });
    }
    track.addEventListener('pointerup', end);
    track.addEventListener('pointercancel', end);
    track.addEventListener('lostpointercapture', end);
  });
  // «Зачем»: карта городов. На десктопе состояние ведёт прокрутка (дуги рисует animation-timeline,
  // где он есть), на телефоне и без поддержки — IntersectionObserver. Без анимации — всё сразу.
  var zm = document.querySelector('[data-zm]');
  if (zm) {
    var zTrack = zm.querySelector('.zm-track');
    var zItems = [].slice.call(zm.querySelectorAll('[data-t]'));
    var zCards = [].slice.call(zm.querySelectorAll('.zm-card'));
    var zReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    var zDesk = window.matchMedia('(min-width: 861px)');
    var timeline = window.CSS && CSS.supports && CSS.supports('animation-timeline: view()');
    function setCard(card, on) {
      card.classList.toggle('is-on', on);
      var mk = card.querySelector('.mk');
      if (mk) mk.classList.toggle('is-on', on);
    }
    function allOn() {
      zItems.forEach(function (el) { el.classList.add('is-on'); });
      zCards.forEach(function (c) { setCard(c, true); });
    }
    function progress() {
      var r = zTrack.getBoundingClientRect();
      var span = r.height - window.innerHeight;
      var p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) * 100 : 100;
      var current = null;
      zItems.forEach(function (el) {
        var on = Number(el.getAttribute('data-t')) <= p;
        if (el.classList.contains('zm-card')) { setCard(el, on); if (on) current = el; }
        else el.classList.toggle('is-on', on);
      });
      zCards.forEach(function (c) { c.classList.toggle('is-current', c === current); });
    }
    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { ticking = false; progress(); });
    }
    if (zReduce.matches) {
      allOn();
    } else if (zDesk.matches) {
      if (timeline) zm.classList.add('zm-timeline');
      // слушаем прокрутку только пока секция на экране
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { window.addEventListener('scroll', onScroll, { passive: true }); progress(); }
          else window.removeEventListener('scroll', onScroll);
        });
      }).observe(zm);
      progress();
    } else {
      var mapItems = zItems.filter(function (el) { return !el.classList.contains('zm-card'); });
      new IntersectionObserver(function (entries, obs) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          obs.disconnect();
          mapItems.forEach(function (el) {
            setTimeout(function () { el.classList.add('is-on'); }, Number(el.getAttribute('data-t')) * 22);
          });
        });
      }, { threshold: 0.35 }).observe(zm.querySelector('.zm-map'));
      var cardIo = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { setCard(en.target, true); cardIo.unobserve(en.target); }
        });
      }, { threshold: 0.5 });
      zCards.forEach(function (c) { cardIo.observe(c); });
    }
    // смена режима на лету (поворот планшета, ресайз): просто показываем всё
    zDesk.addEventListener('change', allOn);
  }

  // Встречи: со следующего дня после даты у прошедшей нет никаких кнопок и подписей, обложка цветная (Марина 23.12)
  var now = new Date();
  var today = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
  [].forEach.call(document.querySelectorAll('.ev-list .ev'), function (ev) {
    var time = ev.querySelector('time[datetime]');
    if (!time || time.getAttribute('datetime') >= today) return;
    ev.classList.remove('is-past');
    [].forEach.call(ev.querySelectorAll('a, button, .ev-past'), function (el) { el.parentNode.removeChild(el); });
  });

  // Ленты (карусели, отзывы, встречи) в порядке Tab только когда их правда можно прокрутить:
  // на десктопе «Встречи декабря» помещаются целиком — фокус на них был бы пустой остановкой (F31)
  var scrollers = [].slice.call(document.querySelectorAll('.residents[tabindex], .ev-list[tabindex]'));
  function syncTabStops() {
    scrollers.forEach(function (el) {
      if (el.scrollWidth > el.clientWidth + 1) el.setAttribute('tabindex', '0');
      else if (document.activeElement !== el) el.removeAttribute('tabindex');
    });
  }
  syncTabStops();
  window.addEventListener('resize', syncTabStops);
  window.addEventListener('load', syncTabStops);
})();

/* Яндекс.Метрика 97309761. Счётчик грузится только на боевом домене (локальный просмотр не попадает
   в статистику). Вебвизор выключен. Цели «JavaScript-событие»: join_click, base_open_click, form_submit. */
(function () {
  'use strict';
  var ID = 97309761;
  window.cgGoal = function (name) { if (window.ym) window.ym(ID, 'reachGoal', name); };
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-goal]');
    if (el) window.cgGoal(el.getAttribute('data-goal'));
  }, true);

  if (location.hostname !== 'c-growth.community' && location.hostname !== 'www.c-growth.community') return;
  window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
  window.ym.l = Date.now();
  var tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://mc.yandex.ru/metrika/tag.js';
  document.head.appendChild(tag);
  window.ym(ID, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false });
})();

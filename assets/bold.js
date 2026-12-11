/* Превью «смелее» (bold-*.html): только поведение новых блоков. Основное — ../assets/main.js. */
(function () {
  'use strict';
  // Превью-форма никуда не отправляет
  document.querySelectorAll('[data-preview-form]').forEach(function (f) {
    f.addEventListener('submit', function (e) { e.preventDefault(); });
  });

  // «Колода», живой список: наведение или фокус на строку показывает её картинку на правом поле
  document.querySelectorAll('[data-peek]').forEach(function (box) {
    var img = box.querySelector('[data-peek-img]');
    var items = [].slice.call(box.querySelectorAll('[data-peek-item]'));
    function show(li) {
      if (li.classList.contains('is-on')) return;
      items.forEach(function (x) { x.classList.toggle('is-on', x === li); });
      img.classList.add('is-swap');
      setTimeout(function () {
        img.src = li.getAttribute('data-img');
        img.alt = li.getAttribute('data-alt') || '';
        img.classList.remove('is-swap');
      }, 140);
    }
    items.forEach(function (li) {
      li.addEventListener('mouseenter', function () { show(li); });
      li.addEventListener('focusin', function () { show(li); });
    });
  });

  // «Колода», FAQ: ответ на открытый вопрос — крупно на тёмном поле
  document.querySelectorAll('[data-faq]').forEach(function (box) {
    var q = box.querySelector('[data-faq-q]');
    var a = box.querySelector('[data-faq-a]');
    box.querySelectorAll('details').forEach(function (d) {
      d.addEventListener('toggle', function () {
        if (!d.open) return;
        a.classList.add('is-swap');
        setTimeout(function () {
          q.textContent = d.querySelector('summary').textContent;
          a.textContent = d.querySelector('p').textContent;
          a.classList.remove('is-swap');
        }, 160);
      });
    });
  });

  // «Колода», офлайн: длина хода ленты = её ширина минус видимая часть
  document.querySelectorAll('[data-film]').forEach(function (track) {
    var strip = track.querySelector('[data-film-strip]');
    function measure() {
      var shift = Math.max(0, strip.scrollWidth - strip.parentElement.clientWidth);
      strip.style.setProperty('--film-shift', shift + 'px');
    }
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
  });
  // GrowStorm «Схема»: по очереди ситуация слева → кольцо → результат справа (только на экране, без reduced motion)
  document.querySelectorAll('[data-flow]').forEach(function (sec) {
    var ins = [].slice.call(sec.querySelectorAll('.gsx-in li'));
    var outs = [].slice.call(sec.querySelectorAll('.gsx-out li'));
    var core = sec.querySelector('.gsx-core');
    if (!ins.length || !outs.length || !core) return;
    var still = window.matchMedia('(prefers-reduced-motion: reduce)');
    var i = 0, timers = [], loop = null;
    function clear() { timers.forEach(clearTimeout); timers = []; ins.concat(outs).forEach(function (x) { x.classList.remove('on'); }); core.classList.remove('in-on', 'out-on'); }
    function step() {
      clear();
      var a = ins[i % ins.length], b = outs[i % outs.length]; i++;
      a.classList.add('on');
      timers.push(setTimeout(function () { core.classList.add('in-on'); }, 350));
      timers.push(setTimeout(function () { core.classList.add('out-on'); b.classList.add('on'); }, 1000));
    }
    function start() { if (loop || still.matches) return; step(); loop = setInterval(step, 2600); sec.classList.add('is-live'); }
    function stop() { clearInterval(loop); loop = null; clear(); sec.classList.remove('is-live'); }
    new IntersectionObserver(function (es) { es[0].isIntersecting ? start() : stop(); }, { threshold: 0.4 }).observe(sec);
  });
})();

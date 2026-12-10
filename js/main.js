/* Pro Loco Fabbrico — piccole interazioni del sito */
(function () {
  // Intestazione: diventa bianca quando si scorre la pagina
  var header = document.querySelector('.site-header');
  function onScroll() {
    if (header) header.classList.toggle('scrolled', window.scrollY > 24);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Menu sul telefono
  var btn = document.querySelector('.menu-btn');
  var nav = document.getElementById('menu');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'Chiudi il menu' : 'Apri il menu');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) {
        nav.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        nav.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
        btn.focus();
      }
    });
  }

  // Elementi che compaiono mentre si scorre
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }

  // Archivio: filtri per categoria
  var filters = document.querySelectorAll('.filter');
  if (filters.length) {
    filters.forEach(function (f) {
      f.addEventListener('click', function () {
        var cat = f.getAttribute('data-cat');
        filters.forEach(function (o) { o.setAttribute('aria-pressed', o === f ? 'true' : 'false'); });
        document.querySelectorAll('.year').forEach(function (y) {
          var visible = 0;
          y.querySelectorAll('.post').forEach(function (p) {
            var show = cat === 'tutti' || p.getAttribute('data-cat') === cat;
            p.hidden = !show;
            p.style.display = show ? '' : 'none';
            if (show) { visible++; p.classList.add('in'); }
          });
          y.style.display = visible ? '' : 'none';
        });
      });
    });
  }

  // Conto alla rovescia per il prossimo evento
  var cd = document.querySelector('.countdown');
  if (cd) {
    var target = new Date(cd.getAttribute('data-target')).getTime();
    var units = {};
    cd.querySelectorAll('[data-unit]').forEach(function (b) { units[b.getAttribute('data-unit')] = b; });
    var tick = function () {
      var diff = target - Date.now();
      if (diff <= 0) { cd.classList.add('done'); clearInterval(timer); return; }
      var s = Math.floor(diff / 1000);
      units.d.textContent = Math.floor(s / 86400);
      units.h.textContent = String(Math.floor(s % 86400 / 3600)).padStart(2, '0');
      units.m.textContent = String(Math.floor(s % 3600 / 60)).padStart(2, '0');
      units.s.textContent = String(s % 60).padStart(2, '0');
    };
    var timer = setInterval(tick, 1000);
    tick();
  }

  // Area admin: giorni al prossimo evento
  document.querySelectorAll('[data-days]').forEach(function (el) {
    var d = Math.ceil((new Date(el.getAttribute('data-days')).getTime() - Date.now()) / 86400000);
    el.textContent = d > 0 ? d : '0';
  });

  // Modulo di tesseramento: non ancora collegato a un servizio che raccoglie le risposte.
  // Quando lo sarà (es. Google Form), togliere questo blocco.
  var form = document.querySelector('#tesseramento form');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var n = document.getElementById('avviso-modulo');
      if (n) { n.hidden = false; n.focus(); }
    });
  }
})();

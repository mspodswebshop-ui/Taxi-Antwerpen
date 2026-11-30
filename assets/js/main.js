(function(){
  var header=document.getElementById('site-header');
  function onScroll(){header.classList.toggle('scrolled',window.scrollY>10);}
  window.addEventListener('scroll',onScroll,{passive:true});onScroll();

  var toggle=document.getElementById('nav-toggle'),menu=document.getElementById('nav-mobile');
  function setMenu(open){menu.classList.toggle('open',open);toggle.setAttribute('aria-expanded',open);toggle.setAttribute('aria-label',open?'Menu sluiten':'Menu openen');}
  toggle.addEventListener('click',function(){setMenu(!menu.classList.contains('open'));});
  menu.querySelectorAll('a').forEach(function(a){a.addEventListener('click',function(){setMenu(false);});});
  window.addEventListener('resize',function(){if(window.innerWidth>860)setMenu(false);});

  var els=document.querySelectorAll('.section-head,.card,.usp,.fare,.fares-cta,.contact-box');
  if('IntersectionObserver' in window){
    els.forEach(function(el){el.classList.add('reveal');});
    var io=new IntersectionObserver(function(entries){entries.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}});},{threshold:.12});
    els.forEach(function(el){io.observe(el);});
  }
})();

/* ---------- Bezoekersteller + boekingsformulier ---------- */
(function(){
  var API = window.TA_API || '';
  if (!API) return;

  // teller (wekt ook de server, zodat boeken snel gaat)
  try {
    var today = new Date().toISOString().slice(0, 10), u = 0;
    try { if (localStorage.getItem('ta_v') !== today) { u = 1; localStorage.setItem('ta_v', today); } } catch (e) {}
    var payload = JSON.stringify({ p: location.pathname, u: u });
    if (navigator.sendBeacon) navigator.sendBeacon(API + '/api/public/hit', new Blob([payload], { type: 'text/plain' }));
    else fetch(API + '/api/public/hit', { method: 'POST', body: payload, keepalive: true, headers: { 'Content-Type': 'text/plain' } });
  } catch (e) {}

  var form = document.getElementById('book-form');
  if (!form) return;
  var msg = document.getElementById('bf-msg'), btn = form.querySelector('.bf-submit'), priceBox = document.getElementById('bf-price');
  var d = form.elements.ride_date, now = new Date();
  var iso = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  d.min = iso; if (!d.value) d.value = iso;

  function priceFor(v) {
    var opts = document.querySelectorAll('#bf-dest option');
    for (var i = 0; i < opts.length; i++) if (opts[i].value === v) return opts[i].getAttribute('data-price');
    return '';
  }
  form.elements.destination.addEventListener('input', function () {
    var p = priceFor(this.value);
    priceBox.hidden = !p; priceBox.textContent = p ? 'Vaste prijs: ' + p : '';
  });

  function waFallback(data) {
    var t = 'Hallo, ik wil graag een rit boeken:\n' + data.name + ' (' + data.phone + ')\n' + data.pickup + ' → ' + data.destination + '\n' + data.ride_date + ' om ' + data.ride_time + ', ' + data.passengers + ' pers.' + (data.notes ? '\n' + data.notes : '');
    return 'https://wa.me/' + form.getAttribute('data-wa') + '?text=' + encodeURIComponent(t);
  }
  function show(text, type, link) {
    msg.className = 'bf-msg ' + (type || ''); msg.textContent = text;
    if (link) { var a = document.createElement('a'); a.href = link; a.target = '_blank'; a.rel = 'noopener'; a.className = 'btn btn-primary btn-block'; a.style.marginTop = '12px'; a.textContent = 'Verstuur via WhatsApp'; msg.appendChild(document.createElement('br')); msg.appendChild(a); }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var data = {}; Array.prototype.forEach.call(form.elements, function (el) { if (el.name) data[el.name] = el.value.trim(); });
    data.price = priceFor(data.destination);
    var missing = [];
    if (data.name.length < 2) missing.push('naam');
    if (!/^[+\d][\d\s()./-]{6,}$/.test(data.phone)) missing.push('telefoonnummer');
    if (data.pickup.length < 3) missing.push('ophaaladres');
    if (data.destination.length < 2) missing.push('bestemming');
    if (!data.ride_date) missing.push('datum');
    if (!data.ride_time) missing.push('uur');
    if (missing.length) { show('Vul nog in: ' + missing.join(', ') + '.', 'err'); return; }

    btn.disabled = true; btn.textContent = 'Bezig met verzenden…';
    show('Een ogenblik, uw aanvraag wordt verzonden…', '');
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 75000);
    fetch(API + '/api/public/book', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(data), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'fout'); return j; }); })
      .then(function () {
        form.reset(); d.value = iso; priceBox.hidden = true;
        show(form.getAttribute('data-ok') || 'Bedankt! Uw aanvraag is goed ontvangen. Wij bevestigen uw rit zo snel mogelijk.', 'ok');
      })
      .catch(function (err) {
        var m = err && err.name !== 'AbortError' && err.message && err.message !== 'Failed to fetch' && err.message !== 'fout' ? err.message : 'Verzenden lukte niet.';
        show(m + ' U kunt uw rit ook meteen via WhatsApp doorsturen:', 'err', waFallback(data));
      })
      .then(function () { clearTimeout(timer); btn.disabled = false; btn.textContent = 'Boeking aanvragen'; });
  });
})();

/* ---------- Review-schuifbalk ---------- */
(function(){
  document.querySelectorAll('[data-slider]').forEach(function(sl){
    var track = sl.querySelector('.rv-track'), cards = track.children, dots = sl.querySelector('.rv-dots');
    var prev = sl.querySelector('[data-dir="-1"]'), next = sl.querySelector('[data-dir="1"]');
    function step(){ return cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : track.clientWidth; }
    function perView(){ return Math.max(1, Math.round(track.clientWidth / step())); }
    function pages(){ return Math.max(1, cards.length - perView() + 1); }
    function idx(){ return Math.round(track.scrollLeft / step()); }
    function go(i){ track.scrollTo({ left: Math.max(0, Math.min(i, pages() - 1)) * step(), behavior: 'smooth' }); }
    function build(){
      dots.innerHTML = '';
      for (var i = 0; i < pages(); i++) (function(i){ var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Ga naar review ' + (i + 1)); b.addEventListener('click', function(){ go(i); stop(); }); dots.appendChild(b); })(i);
      update();
    }
    function update(){
      var i = idx(), n = pages();
      Array.prototype.forEach.call(dots.children, function(d, k){ d.classList.toggle('on', k === Math.min(i, n - 1)); });
      prev.disabled = i <= 0; next.disabled = i >= n - 1;
      sl.querySelector('.rv-nav').style.display = n > 1 ? '' : 'none';
    }
    prev.addEventListener('click', function(){ go(idx() - 1); stop(); });
    next.addEventListener('click', function(){ go(idx() + 1); stop(); });
    var t; track.addEventListener('scroll', function(){ clearTimeout(t); t = setTimeout(update, 60); }, { passive: true });
    window.addEventListener('resize', build);
    // automatisch doorschuiven, stopt bij interactie
    var auto = setInterval(function(){ var i = idx(); go(i >= pages() - 1 ? 0 : i + 1); }, 5000);
    function stop(){ clearInterval(auto); }
    ['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach(function(ev){ track.addEventListener(ev, stop, { passive: true }); });
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) stop();
    build();
  });
})();

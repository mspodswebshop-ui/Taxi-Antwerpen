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

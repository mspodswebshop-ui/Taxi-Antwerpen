// Genereert index.html uit content.json. Gebruik: node render.js
'use strict';

const S = 'class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
const WA_PATH = 'M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2Zm0 18.13h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.22 8.22 0 0 1-1.26-4.36c0-4.54 3.7-8.23 8.24-8.23 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.82c0 4.54-3.7 8.23-8.23 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.8-.79.97-.14.16-.29.18-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.5.11-.11.25-.29.37-.43.13-.14.16-.25.25-.41.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.48c-.16 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.16 1.75 2.67 4.25 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.14-1.18-.06-.11-.22-.17-.47-.29Z';

const ICONS = {
  whatsapp: `<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${WA_PATH}"/></svg>`,
  city: `<svg ${S}><path d="M3 21h18"/><path d="M5 21V7l6-3 6 3v14"/><path d="M9 9h.01M13 9h.01M9 13h.01M13 13h.01M9 17h.01M13 17h.01"/></svg>`,
  plane: `<svg ${S}><path d="M10.5 13.5 4 15l-1-2 5-3-1.5-6L9 3l3 6 5-2.5a2 2 0 0 1 2 3.4L14 13l1 7-2 .5-3-7Z"/></svg>`,
  briefcase: `<svg ${S}><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12h18"/></svg>`,
  shield: `<svg ${S}><path d="M12 3 5 6v5c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>`,
  tag: `<svg ${S}><path d="M3.5 12.5 11 5a2 2 0 0 1 1.4-.6H19a1 1 0 0 1 1 1v6.6a2 2 0 0 1-.6 1.4l-7.5 7.5a2 2 0 0 1-2.8 0l-5.6-5.6a2 2 0 0 1 0-2.8Z"/><circle cx="15.5" cy="8.5" r="1.2"/></svg>`,
  clock: `<svg ${S}><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
  star: `<svg ${S}><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.7l5.9-.9L12 3.5Z"/></svg>`,
  phone: `<svg ${S}><path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 5 5L19 13l2 5v3a1 1 0 0 1-1 1A16 16 0 0 1 4 6a1 1 0 0 1 1-1Z"/></svg>`,
  arrow: `<svg ${S}><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
  check: `<svg ${S}><path d="m5 12 4.5 4.5L19 7"/></svg>`,
  google: `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.77.43 3.45 1.18 4.94l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.96 10.96 0 0 0 12 1 11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/></svg>`,
  menu: `<svg class="ic ic-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`,
  close: `<svg class="ic ic-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`
};
const ICON_NAMES = ['city', 'plane', 'briefcase', 'shield', 'tag', 'clock', 'star', 'phone', 'whatsapp', 'arrow', 'check'];

const esc = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const icon = (n) => ICONS[n] || ICONS.star;
const hex = (v, d) => (/^#[0-9a-fA-F]{3,8}$/.test(String(v || '').trim()) ? String(v).trim() : d);
const arr = (v) => (Array.isArray(v) ? v : []);
const digits = (v) => String(v || '').replace(/[^\d]/g, '');
const tel = (v) => String(v || '').replace(/[^\d+]/g, '');

function render(c) {
  const site = c.site || {}, th = c.theme || {}, ct = c.contact || {}, hero = c.hero || {}, seo = c.seo || {};
  const wa = `https://wa.me/${digits(ct.whatsapp_number)}?text=${encodeURIComponent(ct.whatsapp_message || '')}`;
  const waAttr = `href="${esc(wa)}" target="_blank" rel="noopener"`;
  const telHref = `tel:${esc(tel(ct.phone_number))}`;
  const title = seo.meta_title || site.name;
  const desc = seo.meta_description || site.description || '';
  const year = new Date().getFullYear();

  const logo = `<span class="logo">
    <span class="logo-badge" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none">
        <path d="M5 16v2.5a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V13l1.8-4.6A2 2 0 0 1 6.16 7h11.68a2 2 0 0 1 1.86 1.4L21.5 13v5.5a1 1 0 0 1-1 1H20a1 1 0 0 1-1-1V16Z" fill="currentColor"/>
        <path d="M9 4h6M12 4v3" stroke="#0a0c10" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="7" cy="16" r="1.3" fill="#0a0c10"/><circle cx="17" cy="16" r="1.3" fill="#0a0c10"/>
        <path d="M5 13h14" stroke="#0a0c10" stroke-width="1.4"/>
      </svg>
    </span>
    <span>${esc(site.wordmark_start)}<span class="logo-at">${esc(site.wordmark_mid)}</span>${esc(site.wordmark_end)}</span>
  </span>`;

  const bk = c.booking || {};
  const bookingOn = bk.enabled && /^https?:\/\//i.test(bk.api_url || '');
  const nav = `<a href="#home">Home</a>
      <a href="#diensten">Diensten</a>
      <a href="#tarieven">Tarieven</a>
      ${bookingOn ? '<a href="#boeken">Boeken</a>' : ''}
      <a href="#contact">Contact</a>`;

  const ld = {
    '@context': 'https://schema.org', '@type': 'TaxiService', name: site.name, description: desc,
    telephone: ct.phone_display, areaServed: site.service_area, slogan: site.tagline,
    url: seo.canonical || undefined,
    provider: { '@type': 'LocalBusiness', name: site.name, telephone: ct.phone_display, vatID: String(site.vat || '').replace(/^BTW\s*/i, '') || undefined },
    offers: arr(c.fares).map((f) => ({ '@type': 'Offer', name: `${f.destination} — ${f.airport}`, price: String(f.price || '').replace(/[^\d,.]/g, '').replace(',', '.'), priceCurrency: 'EUR' }))
  };

  const css = `:root {
      --bg: ${hex(th.bg, '#0a0c10')};
      --surface: ${hex(th.surface, '#14181f')};
      --surface-2: ${hex(th.surface_2, '#1a1f28')};
      --border: ${hex(th.border, '#232a35')};
      --accent: ${hex(th.accent, '#f7b500')};
      --accent-light: ${hex(th.accent_light, '#ffcb3d')};
      --accent-dark: ${hex(th.accent_dark, '#d99a00')};
      --text: ${hex(th.text, '#f6f8fb')};
      --muted: ${hex(th.muted, '#98a2b3')};
      --whatsapp: ${hex(th.whatsapp, '#25d366')};
    }`;

  return `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta name="keywords" content="${esc(seo.meta_keywords)}">
  <meta name="theme-color" content="${hex(th.bg, '#0a0c10')}">
${seo.canonical ? `  <link rel="canonical" href="${esc(seo.canonical)}">\n` : ''}
  <meta property="og:type" content="website">
  <meta property="og:locale" content="nl_BE">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
${seo.canonical ? `  <meta property="og:url" content="${esc(seo.canonical)}">\n` : ''}${seo.og_image ? `  <meta property="og:image" content="${esc(seo.og_image)}">\n  <meta property="og:image:width" content="1200">\n  <meta property="og:image:height" content="630">\n  <meta property="og:image:alt" content="${esc(title)}">\n  <meta name="twitter:image" content="${esc(seo.og_image)}">\n` : ''}  <meta name="twitter:card" content="${seo.og_image ? 'summary_large_image' : 'summary'}">

  <link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="assets/img/icon-180.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="assets/css/style.css">

  <style>
    ${css}
  </style>

  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<a class="skip-link" href="#diensten">Ga naar inhoud</a>

<!-- Header -->
<header class="header" id="site-header">
  <div class="container">
    <a href="#home" aria-label="${esc(site.name)} — naar boven">${logo}</a>
    <nav class="nav-desktop" aria-label="Hoofdnavigatie">
      ${nav}
    </nav>
    <a class="btn btn-primary header-cta" ${waAttr}>${icon('whatsapp')} ${esc(hero.primary_cta)}</a>
    <button class="nav-toggle" id="nav-toggle" aria-label="Menu openen" aria-expanded="false" aria-controls="nav-mobile">${ICONS.menu}${ICONS.close}</button>
  </div>
  <div class="nav-mobile" id="nav-mobile">
    <div class="container">
      ${nav}
      <a class="btn btn-primary" ${waAttr}>${icon('whatsapp')} ${esc(hero.primary_cta)}</a>
    </div>
  </div>
</header>

<main id="main">
  <!-- Hero -->
  <section class="hero" id="home">
    <div class="hero-glow" aria-hidden="true"></div>
    <div class="hero-grid-bg" aria-hidden="true"></div>
    <div class="container hero-inner">
      <div class="animate-rise">
        ${hero.badge ? `<span class="badge">${icon('shield')}${esc(hero.badge)}</span>` : ''}
        <h1 class="hero-title">${esc(hero.title_pre)} <span class="text-gradient">${esc(hero.title_highlight)}</span> ${esc(hero.title_post)}</h1>
        <p class="hero-intro">${esc(hero.intro)}</p>
        <div class="hero-actions">
          <a class="btn btn-primary" ${waAttr}>${icon('whatsapp')} ${esc(hero.primary_cta)}</a>
          <a class="btn btn-ghost" href="${telHref}">${icon('phone')} Bel ${esc(ct.phone_display)}</a>
        </div>
        <dl class="stats">
${arr(c.stats).map((s) => `          <div><dt>${esc(s.value)}</dt><dd>${esc(s.label)}</dd></div>`).join('\n')}
        </dl>
      </div>

      <div class="book-card animate-rise">
        <h2>${esc(hero.card_title)}</h2>
        <p class="muted">${esc(hero.card_intro)}</p>
        <ol class="steps">
${arr(hero.steps).map((s, i) => `          <li><span class="step-num">${i + 1}</span><span>${esc(s)}</span></li>`).join('\n')}
        </ol>
        <a class="btn btn-primary btn-block" ${waAttr}>${icon('whatsapp')} Start boeking via WhatsApp</a>
        ${bookingOn ? `<a class="link-quiet" href="#boeken">Liever online boeken? ${icon('arrow')}</a>` : `<a class="link-quiet" href="#tarieven">Bekijk eerst de tarieven ${icon('arrow')}</a>`}
      </div>
    </div>
  </section>

  <!-- Diensten -->
  <section class="section" id="diensten">
    <div class="container">
      <div class="section-head">
        <p class="eyebrow">${esc((c.services_meta || {}).eyebrow)}</p>
        <h2>${esc((c.services_meta || {}).heading)}</h2>
        <p class="section-intro">${esc((c.services_meta || {}).intro)}</p>
      </div>
      <div class="grid-3">
${arr(c.services).map((s) => `        <article class="card">
          <span class="card-icon">${icon(s.icon)}</span>
          <h3>${esc(s.title)}</h3>
          <p>${esc(s.description)}</p>
${arr(s.points).length ? `          <ul class="card-points">
${arr(s.points).map((p) => `            <li>${icon('check')}${esc(p)}</li>`).join('\n')}
          </ul>` : ''}
        </article>`).join('\n')}
      </div>
    </div>
  </section>

  <!-- Waarom -->
  <section class="section band" aria-labelledby="usp-heading">
    <div class="container">
      <div class="section-head">
        <p class="eyebrow">${esc((c.usps_meta || {}).eyebrow)}</p>
        <h2 id="usp-heading">${esc((c.usps_meta || {}).heading)}</h2>
      </div>
      <div class="grid-4">
${arr(c.usps).map((u) => `        <div class="usp">
          <span class="usp-icon">${icon(u.icon)}</span>
          <h3>${esc(u.title)}</h3>
          <p>${esc(u.description)}</p>
        </div>`).join('\n')}
      </div>
    </div>
  </section>


  <!-- Tarieven -->
  <section class="section" id="tarieven">
    <div class="container">
      <div class="section-head">
        <p class="eyebrow">${esc((c.fares_meta || {}).eyebrow)}</p>
        <h2>${esc((c.fares_meta || {}).heading)}</h2>
        <p class="section-intro">${esc((c.fares_meta || {}).intro)}</p>
      </div>
      <div class="fares">
${arr(c.fares).map((f) => `        <div class="fare${f.featured ? ' featured' : ''}">
          ${f.featured ? '<span class="fare-tag">Meest geboekt</span>' : ''}
          <span class="fare-icon">${icon('plane')}</span>
          <h3>${esc(f.destination)}</h3>
          <p class="airport">${esc(f.airport)}</p>
          <p class="price">${esc(f.price)}</p>
          <p class="price-note">${esc((c.fares_meta || {}).note)}</p>
        </div>`).join('\n')}
      </div>
      <div class="fares-cta">
        <p>${esc((c.fares_meta || {}).cta_text)}</p>
        <a class="btn btn-primary" ${waAttr}>${icon('whatsapp')} Vraag uw prijs op</a>
      </div>
    </div>
  </section>

${bookingOn ? `  <!-- Boeken -->
  <section class="section band" id="boeken">
    <div class="container">
      <div class="section-head">
        <p class="eyebrow">${esc(bk.eyebrow)}</p>
        <h2>${esc(bk.heading)}</h2>
        <p class="section-intro">${esc(bk.intro)}</p>
      </div>
      <form class="book-form" id="book-form" data-ok="${esc(bk.success)}" data-api="${esc(String(bk.api_url).replace(/\/$/, ''))}" data-wa="${esc(digits(ct.whatsapp_number))}" novalidate>
        <div class="bf-grid">
          <label class="bf-field"><span>Naam *</span><input name="name" autocomplete="name" required maxlength="120"></label>
          <label class="bf-field"><span>Telefoon *</span><input name="phone" type="tel" autocomplete="tel" required placeholder="+32 4.. .. .. .." maxlength="40"></label>
          <label class="bf-field bf-full"><span>E-mail (optioneel)</span><input name="email" type="email" autocomplete="email" maxlength="160"></label>
          <label class="bf-field bf-full"><span>Ophaaladres *</span><input name="pickup" required autocomplete="street-address" placeholder="Straat, nummer, gemeente" maxlength="250"></label>
          <label class="bf-field bf-full"><span>Bestemming *</span><input name="destination" required list="bf-dest" placeholder="Adres of luchthaven" maxlength="250">
            <datalist id="bf-dest">${arr(c.fares).map((f) => `<option value="${esc(f.destination)} — ${esc(f.airport)}" data-price="${esc(f.price)}"></option>`).join('')}</datalist></label>
          <label class="bf-field"><span>Datum *</span><input name="ride_date" type="date" required></label>
          <label class="bf-field"><span>Uur *</span><input name="ride_time" type="time" required></label>
          <label class="bf-field"><span>Passagiers</span><select name="passengers">${[1,2,3,4,5,6,7,8].map((n) => `<option>${n}</option>`).join('')}</select></label>
          <div class="bf-price" id="bf-price" hidden></div>
          <label class="bf-field bf-full"><span>Opmerking (optioneel)</span><textarea name="notes" rows="3" maxlength="1000" placeholder="Bv. vluchtnummer, bagage, kinderzitje"></textarea></label>
          <label class="bf-hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
        </div>
        <p class="bf-privacy">Uw gegevens worden enkel gebruikt om uw rit te regelen.</p>
        <button class="btn btn-primary btn-block bf-submit" type="submit">Boeking aanvragen</button>
        <p class="bf-msg" id="bf-msg" role="status" aria-live="polite"></p>
      </form>
    </div>
  </section>

` : ''}
  <!-- Contact -->
  <section class="section" id="contact">
    <div class="container">
      <div class="contact-box">
        <div class="contact-grid">
          <div>
            <p class="eyebrow">${esc((c.contact_section || {}).eyebrow)}</p>
            <h2>${esc((c.contact_section || {}).heading)}</h2>
            <p class="section-intro">${esc((c.contact_section || {}).intro)}</p>
            <div class="hero-actions">
              <a class="btn btn-primary" ${waAttr}>${icon('whatsapp')} ${esc(hero.primary_cta)}</a>
              <a class="btn btn-ghost" href="${telHref}">${icon('phone')} Bel direct</a>
            </div>
          </div>
          <div class="contact-cards">
            <a class="contact-row" ${waAttr}>
              <span class="ci">${icon('whatsapp')}</span>
              <span><span class="label">WhatsApp</span><br><span class="value">${esc(ct.whatsapp_display)}</span></span>
              <span class="arrow">${icon('arrow')}</span>
            </a>
            <a class="contact-row" href="${telHref}">
              <span class="ci">${icon('phone')}</span>
              <span><span class="label">Telefoon</span><br><span class="value">${esc(ct.phone_display)}</span></span>
              <span class="arrow">${icon('arrow')}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  </section>
${(() => {
  const r = c.reviews || {};
  const items = arr(r.items).filter((x) => x && x.text && x.name).slice(0, 20);
  if (!r.enabled || !(r.embed || r.google_link || r.rating || items.length)) return '';
  const link = /^https?:\/\//i.test(r.google_link || '') ? r.google_link : '';
  const score = parseFloat(String(r.rating || '').replace(',', '.'));
  const stars = isFinite(score) ? Math.max(0, Math.min(5, Math.round(score))) : 0;
  return `  <!-- Reviews -->
  <section class="section" id="reviews">
    <div class="container">
      <div class="section-head">
        <p class="eyebrow">${esc(r.eyebrow)}</p>
        <h2>${esc(r.heading)}</h2>
        ${r.intro ? `<p class="section-intro">${esc(r.intro)}</p>` : ''}
      </div>
      ${!r.rating && r.count ? `<div class="g-rating">
        <span class="g-logo">${ICONS.google}</span>
        <span class="g-score">${esc(r.count)}</span>
        <span class="g-count">reviews op Google</span>
      </div>` : ''}
      ${r.rating ? `<div class="g-rating">
        <span class="g-logo">${ICONS.google}</span>
        <span class="g-score">${esc(r.rating)}</span>
        <span class="g-stars" aria-label="${stars} van 5 sterren">${'★'.repeat(stars)}<span>${'★'.repeat(5 - stars)}</span></span>
        ${r.count ? `<span class="g-count">${esc(r.count)} reviews op Google</span>` : ''}
      </div>` : ''}
      ${items.length ? `<div class="rv-slider" data-slider>
        <div class="rv-track" tabindex="0" aria-label="Reviews van klanten">
${items.map((it) => { const n = Math.max(1, Math.min(5, Math.round(Number(String(it.rating || 5).replace(',', '.')) || 5))); return `          <figure class="rv-card">
            <div class="rv-top"><span class="rv-avatar" aria-hidden="true">${esc(String(it.name).trim().charAt(0).toUpperCase())}</span><span class="rv-who"><b>${esc(it.name)}</b>${it.date ? `<small>${esc(it.date)}</small>` : ''}</span><span class="rv-g">${ICONS.google}</span></div>
            <div class="rv-stars" aria-label="${n} van 5 sterren">${'★'.repeat(n)}<span>${'★'.repeat(5 - n)}</span></div>
            <blockquote>${esc(it.text)}</blockquote>
          </figure>`; }).join('\n')}
        </div>
        <div class="rv-nav">
          <button type="button" class="rv-btn" data-dir="-1" aria-label="Vorige review">‹</button>
          <div class="rv-dots" aria-hidden="true"></div>
          <button type="button" class="rv-btn" data-dir="1" aria-label="Volgende review">›</button>
        </div>
      </div>` : ''}
      ${r.embed ? `<div class="reviews-embed">${r.embed}</div>` : ''}
      ${link ? `<div class="reviews-cta"><a class="btn btn-ghost" href="${esc(link)}" target="_blank" rel="noopener">${ICONS.google} Bekijk of schrijf een review op Google</a></div>` : ''}
    </div>
  </section>
`;
})()}
</main>

<!-- Footer -->
<footer class="footer">
  <div class="container footer-inner">
    <div>
      ${logo}
      <p class="footer-tagline">${esc(site.tagline)}. Taxiservice en luchthaventransfers in ${esc(site.service_area)}.</p>
    </div>
    <nav aria-label="Footernavigatie">
      <h2>Navigatie</h2>
      <ul>
        <li><a href="#home">Home</a></li>
        <li><a href="#diensten">Diensten</a></li>
        <li><a href="#tarieven">Tarieven</a></li>
        <li><a href="#contact">Contact</a></li>
      </ul>
    </nav>
    <div>
      <h2>Contact</h2>
      <ul>
        <li><a ${waAttr}>WhatsApp: ${esc(ct.whatsapp_display)}</a></li>
        <li><a href="${telHref}">Tel: ${esc(ct.phone_display)}</a></li>
      </ul>
    </div>
  </div>
  <div class="container">
    <div class="footer-bottom">
      <p>&copy; ${year} ${esc(site.name)}. Alle rechten voorbehouden.</p>
      <p>${esc(site.vat)}</p>
    </div>
  </div>
<div class="weblity-credit" style="text-align:center;padding:12px 16px 4px;font-size:13px;line-height:1.4;opacity:.7">Made by <a href="https://weblity.onrender.com/" target="_blank" rel="noopener" style="color:inherit;font-weight:600;text-decoration:underline;text-underline-offset:2px">Digital Direct</a></div>
</footer>

<a class="fab" ${waAttr} aria-label="${esc(hero.primary_cta)}">
  ${icon('whatsapp')}<span class="fab-label">Boek nu</span>
</a>

${bookingOn || (c.booking || {}).api_url ? `<script>window.TA_API=${JSON.stringify(String((c.booking || {}).api_url || "").replace(/\/$/, "")).replace(/</g, "\\u003c")};</script>\n` : ""}<script src="assets/js/main.js" defer></script>
</body>
</html>
`;
}

module.exports = { render, ICON_NAMES };

if (require.main === module) {
  const fs = require('fs');
  const path = require('path');
  const c = JSON.parse(fs.readFileSync(path.join(__dirname, 'content.json'), 'utf8'));
  fs.writeFileSync(path.join(__dirname, 'index.html'), render(c));
  console.log('index.html gegenereerd');
}

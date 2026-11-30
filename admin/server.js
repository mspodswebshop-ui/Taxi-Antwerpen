// Taxi Antwerp beheer — Node 18+, geen dependencies.
// Omgevingsvariabelen:
//   ADMIN_USER      gebruikersnaam (standaard: admin)
//   ADMIN_PASS      wachtwoord (verplicht, min. 8 tekens)
//   GITHUB_TOKEN    fine-grained token met "Contents: Read and write" op de repo
//   GITHUB_REPO     bv. mspodswebshop-ui/Taxi-Antwerpen
//   GITHUB_BRANCH   standaard: main
//   SITE_URL        link "Bekijk site"
//   SESSION_SECRET  optioneel
//   DATABASE_URL    Neon Postgres (boekingen + bezoekersteller)
//   NTFY_TOPIC      pushmelding bij nieuwe boeking (app "ntfy", abonneer op dit topic)
//   RESEND_API_KEY + NOTIFY_EMAIL  optioneel: e-mail bij nieuwe boeking
//   ADMIN_URL       link in meldingen, bv. https://taxi-antwerpp-beheer.onrender.com
'use strict';

const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { render, ICON_NAMES } = require('../render.js');
const store = require('./store.js');

const PORT = process.env.PORT || 10000;
const USER = process.env.ADMIN_USER || 'admin';
const PASS = process.env.ADMIN_PASS || '';
const TOKEN = process.env.GITHUB_TOKEN || '';
const REPO = process.env.GITHUB_REPO || '';
const BRANCH = process.env.GITHUB_BRANCH || 'main';
const SITE_URL = process.env.SITE_URL || '/';
const SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update('ta|' + PASS + '|' + TOKEN).digest('hex');
const LOCAL_DIR = process.env.LOCAL_CONTENT_DIR || ''; // alleen voor lokaal testen, zonder GitHub
const SESSION_HOURS = 12;
const NTFY_TOPIC = process.env.NTFY_TOPIC || '';
const NTFY_SERVER = (process.env.NTFY_SERVER || 'https://ntfy.sh').replace(/\/$/, '');
const RESEND_KEY = process.env.RESEND_API_KEY || '';
const NOTIFY_EMAIL = process.env.NOTIFY_EMAIL || '';
const MAIL_FROM = process.env.MAIL_FROM || 'Taxi Antwerp <onboarding@resend.dev>';
const ADMIN_URL = process.env.ADMIN_URL || '';

const ADMIN_HTML = fs.readFileSync(path.join(__dirname, 'admin.html'), 'utf8');

// ---------- sessies ----------
function sign(v) { return crypto.createHmac('sha256', SECRET).update(v).digest('base64url'); }
function makeSession() {
  const exp = Date.now() + SESSION_HOURS * 3600e3;
  const v = `${USER}.${exp}`;
  return `${v}.${sign(v)}`;
}
function validSession(req) {
  const m = /(?:^|;\s*)ta_sess=([^;]+)/.exec(req.headers.cookie || '');
  if (!m) return false;
  const parts = m[1].split('.');
  if (parts.length !== 3) return false;
  const v = `${parts[0]}.${parts[1]}`;
  const a = Buffer.from(sign(v)), b = Buffer.from(parts[2]);
  return a.length === b.length && crypto.timingSafeEqual(a, b) && Number(parts[1]) > Date.now();
}
function safeEq(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

// eenvoudige rem op inlogpogingen
const attempts = new Map();
function tooMany(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter((t) => now - t < 15 * 60e3);
  attempts.set(ip, list);
  return list.length >= 10;
}
function noteFail(ip) { (attempts.get(ip) || attempts.set(ip, []).get(ip)).push(Date.now()); }

// ---------- GitHub ----------
async function gh(p, opts = {}) {
  const r = await fetch(`https://api.github.com/repos/${REPO}${p}`, {
    ...opts,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'taxi-antwerp-beheer',
      ...(opts.body ? { 'Content-Type': 'application/json' } : {})
    }
  });
  const txt = await r.text();
  const data = txt ? JSON.parse(txt) : {};
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${data.message || txt}`);
  return data;
}

async function loadContent() {
  if (LOCAL_DIR) return JSON.parse(fs.readFileSync(path.join(LOCAL_DIR, 'content.json'), 'utf8'));
  const f = await gh(`/contents/content.json?ref=${encodeURIComponent(BRANCH)}`);
  return JSON.parse(Buffer.from(f.content, 'base64').toString('utf8'));
}

async function saveContent(content) {
  const json = JSON.stringify(content, null, 2) + '\n';
  const html = render(content);
  if (LOCAL_DIR) {
    fs.writeFileSync(path.join(LOCAL_DIR, 'content.json'), json);
    fs.writeFileSync(path.join(LOCAL_DIR, 'index.html'), html);
    return 'local';
  }
  // Eén commit met content.json + index.html → één deploy
  const ref = await gh(`/git/ref/heads/${encodeURIComponent(BRANCH)}`);
  const head = await gh(`/git/commits/${ref.object.sha}`);
  const tree = await gh('/git/trees', {
    method: 'POST',
    body: JSON.stringify({
      base_tree: head.tree.sha,
      tree: [
        { path: 'content.json', mode: '100644', type: 'blob', content: json },
        { path: 'index.html', mode: '100644', type: 'blob', content: html }
      ]
    })
  });
  const commit = await gh('/git/commits', {
    method: 'POST',
    body: JSON.stringify({ message: 'Inhoud bijgewerkt via beheer', tree: tree.sha, parents: [ref.object.sha] })
  });
  await gh(`/git/refs/heads/${encodeURIComponent(BRANCH)}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha }) });
  return commit.sha;
}

// ---------- validatie ----------
const str = (v, max = 2000) => String(v == null ? '' : v).slice(0, max);
const hexOr = (v, d) => (/^#[0-9a-fA-F]{6}$/.test(String(v || '')) ? String(v) : d);
function obj(src, keys, max) { const o = {}; for (const k of keys) o[k] = str((src || {})[k], max); return o; }
function list(v, n = 30) { return (Array.isArray(v) ? v : []).slice(0, n); }

function clean(c) {
  c = c || {};
  const th = c.theme || {};
  return {
    site: obj(c.site, ['name', 'wordmark_start', 'wordmark_mid', 'wordmark_end', 'tagline', 'description', 'vat', 'service_area']),
    theme: {
      bg: hexOr(th.bg, '#0a0c10'), surface: hexOr(th.surface, '#14181f'), surface_2: hexOr(th.surface_2, '#1a1f28'),
      border: hexOr(th.border, '#232a35'), accent: hexOr(th.accent, '#f7b500'), accent_light: hexOr(th.accent_light, '#ffcb3d'),
      accent_dark: hexOr(th.accent_dark, '#d99a00'), text: hexOr(th.text, '#f6f8fb'), muted: hexOr(th.muted, '#98a2b3'),
      whatsapp: hexOr(th.whatsapp, '#25d366')
    },
    contact: obj(c.contact, ['phone_display', 'phone_number', 'whatsapp_display', 'whatsapp_number', 'whatsapp_message']),
    contact_section: obj(c.contact_section, ['eyebrow', 'heading', 'intro']),
    hero: {
      ...obj(c.hero, ['badge', 'title_pre', 'title_highlight', 'title_post', 'intro', 'primary_cta', 'card_title', 'card_intro']),
      steps: list((c.hero || {}).steps, 10).map((s) => str(s, 300)).filter(Boolean)
    },
    stats: list(c.stats, 8).map((s) => obj(s, ['value', 'label'], 100)),
    services_meta: obj(c.services_meta, ['eyebrow', 'heading', 'intro']),
    services: list(c.services, 12).map((s) => ({
      icon: ICON_NAMES.includes(s.icon) ? s.icon : 'star', title: str(s.title, 200), description: str(s.description),
      points: list(s.points, 10).map((p) => str(p, 200)).filter(Boolean)
    })),
    usps_meta: obj(c.usps_meta, ['eyebrow', 'heading']),
    usps: list(c.usps, 12).map((u) => ({ icon: ICON_NAMES.includes(u.icon) ? u.icon : 'star', title: str(u.title, 200), description: str(u.description) })),
    reviews: (() => {
      const r = c.reviews || {};
      const o = { enabled: !!r.enabled, ...obj(r, ['eyebrow', 'heading', 'intro', 'google_link', 'rating', 'count'], 500), embed: str(r.embed, 20000),
        items: list(r.items, 20).map((it) => ({ name: str(it.name, 80), rating: Math.max(1, Math.min(5, parseInt(it.rating, 10) || 5)), date: str(it.date, 40), text: str(it.text, 1500) })).filter((it) => it.name && it.text) };
      if (o.google_link && !/^https?:\/\//i.test(o.google_link)) o.google_link = '';
      return o;
    })(),
    booking: (() => {
      const b = c.booking || {};
      const o = { enabled: !!b.enabled, ...obj(b, ['eyebrow', 'heading', 'intro', 'success', 'confirm_template', 'api_url'], 1500) };
      if (o.api_url && !/^https?:\/\//i.test(o.api_url)) o.api_url = '';
      return o;
    })(),
    fares_meta: obj(c.fares_meta, ['eyebrow', 'heading', 'intro', 'note', 'cta_text']),
    fares: list(c.fares, 20).map((f) => ({ destination: str(f.destination, 120), airport: str(f.airport, 120), price: str(f.price, 40), featured: !!f.featured })),
    seo: (() => {
      const s = obj(c.seo, ['meta_title', 'meta_description', 'meta_keywords', 'canonical', 'og_image']);
      for (const k of ['canonical', 'og_image']) if (s[k] && !/^https?:\/\//i.test(s[k])) s[k] = '';
      return s;
    })()
  };
}


// ---------- meldingen ----------
function bookingText(b) {
  return [
    `👤 ${b.name}  📞 ${b.phone}`,
    `📍 ${b.pickup} → ${b.destination}`,
    `📅 ${b.ride_date || '-'} om ${b.ride_time || '-'}  👥 ${b.passengers || 1}`,
    b.price ? `💶 ${b.price}` : '',
    b.notes ? `📝 ${b.notes}` : ''
  ].filter(Boolean).join('\n');
}
async function notifyNewBooking(b) {
  const jobs = [];
  if (NTFY_TOPIC) {
    const headers = { Title: `Nieuwe boeking #${b.id}`, Priority: 'high', Tags: 'taxi' };
    if (ADMIN_URL) headers.Click = ADMIN_URL.replace(/\/?$/, '/') + '#boekingen';
    // ntfy headers moeten ASCII zijn
    headers.Title = headers.Title.normalize('NFKD').replace(/[^\x20-\x7e]/g, '');
    jobs.push(fetch(`${NTFY_SERVER}/${encodeURIComponent(NTFY_TOPIC)}`, { method: 'POST', headers, body: bookingText(b) }));
  }
  if (RESEND_KEY && NOTIFY_EMAIL) {
    jobs.push(fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: MAIL_FROM, to: NOTIFY_EMAIL.split(',').map((x) => x.trim()), subject: `Nieuwe taxiboeking #${b.id} — ${b.ride_date || ''} ${b.ride_time || ''}`, text: bookingText(b) + (ADMIN_URL ? `\n\nBevestigen: ${ADMIN_URL}#boekingen` : '') })
    }));
  }
  const res = await Promise.allSettled(jobs);
  res.forEach((r) => { if (r.status === 'rejected') console.error('Melding mislukt:', r.reason); });
}

// ---------- publieke boeking ----------
const bookLimits = new Map();
function bookLimited(ip) {
  const now = Date.now();
  const list = (bookLimits.get(ip) || []).filter((t) => now - t < 3600e3);
  bookLimits.set(ip, list);
  if (list.length >= 6) return true;
  list.push(now); return false;
}
function cleanBooking(b) {
  const t = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
  const out = {
    name: t(b.name, 120), phone: t(b.phone, 40), email: t(b.email, 160),
    pickup: t(b.pickup, 250), destination: t(b.destination, 250),
    ride_date: t(b.ride_date, 20), ride_time: t(b.ride_time, 10),
    passengers: Math.max(1, Math.min(16, parseInt(b.passengers, 10) || 1)),
    notes: String(b.notes == null ? '' : b.notes).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, 1000),
    price: t(b.price, 40)
  };
  const errs = [];
  if (out.name.length < 2) errs.push('naam');
  if (!/^[+\d][\d\s()./-]{6,}$/.test(out.phone)) errs.push('telefoonnummer');
  if (out.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email)) errs.push('e-mailadres');
  if (out.pickup.length < 3) errs.push('ophaaladres');
  if (out.destination.length < 2) errs.push('bestemming');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(out.ride_date)) errs.push('datum');
  if (!/^\d{2}:\d{2}$/.test(out.ride_time)) errs.push('uur');
  return { out, errs };
}
function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Max-Age', '86400');
}
const json = (res, code, obj, extra) => send(res, code, JSON.stringify(obj), 'application/json; charset=utf-8', extra);

// ---------- HTTP ----------
function send(res, code, body, type = 'text/html; charset=utf-8', extra = {}) {
  res.writeHead(code, {
    'Content-Type': type, 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Robots-Tag': 'noindex, nofollow', ...extra
  });
  res.end(body);
}
function readBody(req, limit = 512 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (d) => { size += d.length; if (size > limit) { reject(new Error('te groot')); req.destroy(); } else chunks.push(d); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}
function page(file) {
  const loggedIn = file === 'admin';
  const vals = {
    __SITE_URL__: JSON.stringify(SITE_URL).replace(/</g, '\\u003c'),
    __VIEW__: JSON.stringify(file),
    __ICONS__: JSON.stringify(ICON_NAMES),
    __CONFIG_OK__: JSON.stringify(!!(PASS.length >= 8 && ((TOKEN && REPO) || LOCAL_DIR))),
    __NOTIFY__: JSON.stringify({ ntfy: loggedIn && NTFY_TOPIC ? `${NTFY_SERVER}/${NTFY_TOPIC}` : '', email: !!(RESEND_KEY && NOTIFY_EMAIL), db: store.usingDb() }).replace(/</g, '\\u003c')
  };
  return ADMIN_HTML.replace(/__(SITE_URL|VIEW|ICONS|CONFIG_OK|NOTIFY)__/g, (m) => vals[m]);
}
const isSecure = (req) => (req.headers['x-forwarded-proto'] || '').includes('https');

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  try {
    if (url.pathname === '/healthz') return send(res, 200, 'ok', 'text/plain');

    // ----- publiek (vanaf de website) -----
    if (url.pathname.startsWith('/api/public/')) {
      cors(res);
      if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    }
    if (url.pathname === '/api/public/health') {
      try { return json(res, 200, { ok: true, ...(await store.health()) }); }
      catch (e) { return json(res, 200, { ok: false, db: 'fout', error: e.message.slice(0, 200) }); }
    }
    if (url.pathname === '/api/public/hit' && req.method === 'POST') {
      let b = {}; try { b = JSON.parse(await readBody(req, 2048) || '{}'); } catch {}
      if (!/bot|crawl|spider|preview|facebookexternalhit|whatsapp/i.test(req.headers['user-agent'] || '')) {
        store.hit(b.p, !!b.u).catch((e) => console.error('hit', e.message));
      }
      res.writeHead(204); return res.end();
    }
    if (url.pathname === '/api/public/book' && req.method === 'POST') {
      if (process.env.BOOKINGS_ENABLED !== '1') return json(res, 404, { error: 'Online boeken staat uit.' });
      let b; try { b = JSON.parse(await readBody(req, 16 * 1024) || '{}'); } catch { return json(res, 400, { error: 'Ongeldige aanvraag.' }); }
      if (b.website) return json(res, 200, { ok: true }); // honeypot
      if (bookLimited(ip)) return json(res, 429, { error: 'Te veel aanvragen. Bel of WhatsApp ons gerust.' });
      const { out, errs } = cleanBooking(b);
      if (errs.length) return json(res, 400, { error: 'Controleer: ' + errs.join(', ') + '.' });
      const saved = await store.addBooking(out);
      notifyNewBooking(saved).catch((e) => console.error(e));
      return json(res, 200, { ok: true, id: saved.id });
    }

    // ----- beheer: boekingen & statistieken -----
    if (url.pathname === '/api/bookings' && req.method === 'GET') {
      if (!validSession(req)) return json(res, 401, { error: 'Niet ingelogd.' });
      return json(res, 200, { bookings: await store.listBookings(), storage: store.usingDb() ? 'db' : 'file' });
    }
    const bm = /^\/api\/bookings\/(\d+)$/.exec(url.pathname);
    if (bm && req.method === 'POST') {
      if (!validSession(req)) return json(res, 401, { error: 'Niet ingelogd.' });
      if ((req.headers['content-type'] || '').indexOf('application/json') !== 0) return json(res, 400, {});
      const b = JSON.parse(await readBody(req, 8192) || '{}');
      const f = {};
      if (['nieuw', 'bevestigd', 'geweigerd', 'afgerond', 'geannuleerd'].includes(b.status)) f.status = b.status;
      if (typeof b.admin_note === 'string') f.admin_note = b.admin_note.slice(0, 1000);
      if (typeof b.price === 'string') f.price = b.price.slice(0, 40);
      const row = await store.updateBooking(Number(bm[1]), f);
      return row ? json(res, 200, { ok: true, booking: row }) : json(res, 404, { error: 'Niet gevonden.' });
    }
    if (url.pathname === '/api/stats' && req.method === 'GET') {
      if (!validSession(req)) return json(res, 401, { error: 'Niet ingelogd.' });
      return json(res, 200, await store.stats());
    }
    if (url.pathname === '/api/test-notify' && req.method === 'POST') {
      if (!validSession(req)) return json(res, 401, { error: 'Niet ingelogd.' });
      if (!NTFY_TOPIC && !(RESEND_KEY && NOTIFY_EMAIL)) return json(res, 400, { error: 'Geen melding ingesteld (NTFY_TOPIC).' });
      await notifyNewBooking({ id: 'TEST', name: 'Testklant', phone: '+32 400 00 00 00', pickup: 'Meir 1, Antwerpen', destination: 'Brussels Airport', ride_date: 'vandaag', ride_time: '12:00', passengers: 1 });
      return json(res, 200, { ok: true });
    }

    if (url.pathname === '/login' && req.method === 'POST') {
      if (tooMany(ip)) return send(res, 429, JSON.stringify({ error: 'Te veel pogingen. Probeer over 15 minuten opnieuw.' }), 'application/json');
      if ((req.headers['content-type'] || '').indexOf('application/json') !== 0) return send(res, 400, '{}', 'application/json');
      const b = JSON.parse(await readBody(req, 4096) || '{}');
      if (PASS.length < 8) return send(res, 500, JSON.stringify({ error: 'ADMIN_PASS is niet ingesteld op de server.' }), 'application/json');
      if (safeEq(b.user || '', USER) && safeEq(b.pass || '', PASS)) {
        attempts.delete(ip);
        const cookie = `ta_sess=${makeSession()}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_HOURS * 3600}${isSecure(req) ? '; Secure' : ''}`;
        return send(res, 200, '{"ok":true}', 'application/json', { 'Set-Cookie': cookie });
      }
      noteFail(ip);
      return send(res, 401, JSON.stringify({ error: 'Gebruikersnaam of wachtwoord klopt niet.' }), 'application/json');
    }

    if (url.pathname === '/logout') {
      return send(res, 302, '', 'text/plain', { 'Set-Cookie': 'ta_sess=; Path=/; Max-Age=0', Location: '/' });
    }

    if (url.pathname === '/' && req.method === 'GET') {
      return send(res, 200, page(validSession(req) ? 'admin' : 'login'));
    }

    if (url.pathname === '/api/content') {
      if (!validSession(req)) return send(res, 401, JSON.stringify({ error: 'Niet ingelogd.' }), 'application/json');
      if (req.method === 'GET') return send(res, 200, JSON.stringify(await loadContent()), 'application/json');
      if (req.method === 'POST') {
        if ((req.headers['content-type'] || '').indexOf('application/json') !== 0) return send(res, 400, '{}', 'application/json');
        const content = clean(JSON.parse(await readBody(req)));
        const sha = await saveContent(content);
        return send(res, 200, JSON.stringify({ ok: true, sha }), 'application/json');
      }
    }

    if (url.pathname === '/api/preview' && req.method === 'POST') {
      if (!validSession(req)) return send(res, 401, 'Niet ingelogd.', 'text/plain');
      const content = clean(JSON.parse(await readBody(req)));
      const base = /^https?:\/\//.test(SITE_URL) ? SITE_URL.replace(/\/?$/, '/') : '';
      return send(res, 200, render(content).replace('<head>', `<head>\n  <base href="${base}">`));
    }

    send(res, 404, 'Niet gevonden', 'text/plain');
  } catch (e) {
    console.error(e);
    send(res, 500, JSON.stringify({ error: 'Er ging iets mis: ' + e.message }), 'application/json');
  }
});

store.init().catch((e) => console.error('DB init:', e.message));
server.listen(PORT, () => console.log(`Beheer draait op poort ${PORT}`));

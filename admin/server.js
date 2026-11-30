// Taxi Antwerp beheer — Node 18+, geen dependencies.
// Omgevingsvariabelen:
//   ADMIN_USER      gebruikersnaam (standaard: admin)
//   ADMIN_PASS      wachtwoord (verplicht, min. 8 tekens)
//   GITHUB_TOKEN    fine-grained token met "Contents: Read and write" op de repo
//   GITHUB_REPO     bv. mspodswebshop-ui/Taxi-Antwerpen
//   GITHUB_BRANCH   standaard: main
//   SITE_URL        link "Bekijk site"
//   SESSION_SECRET  optioneel
'use strict';

const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { render, ICON_NAMES } = require('../render.js');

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
      const o = { enabled: !!r.enabled, ...obj(r, ['eyebrow', 'heading', 'intro', 'google_link', 'rating', 'count'], 500), embed: str(r.embed, 20000) };
      if (o.google_link && !/^https?:\/\//i.test(o.google_link)) o.google_link = '';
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
  const vals = {
    __SITE_URL__: JSON.stringify(SITE_URL).replace(/</g, '\\u003c'),
    __VIEW__: JSON.stringify(file),
    __ICONS__: JSON.stringify(ICON_NAMES),
    __CONFIG_OK__: JSON.stringify(!!(PASS.length >= 8 && ((TOKEN && REPO) || LOCAL_DIR)))
  };
  return ADMIN_HTML.replace(/__(SITE_URL|VIEW|ICONS|CONFIG_OK)__/g, (m) => vals[m]);
}
const isSecure = (req) => (req.headers['x-forwarded-proto'] || '').includes('https');

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  try {
    if (url.pathname === '/healthz') return send(res, 200, 'ok', 'text/plain');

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

server.listen(PORT, () => console.log(`Beheer draait op poort ${PORT}`));

// Opslag voor boekingen en bezoekersteller.
// Met DATABASE_URL (Neon Postgres) via Neon's SQL-over-HTTP, zonder dependencies.
// Zonder DATABASE_URL: JSON-bestand (alleen voor lokaal testen; niet blijvend op Render).
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const DB_URL = process.env.DATABASE_URL || '';
const FILE = path.join(process.env.DATA_DIR || os.tmpdir(), 'taxi-store.json');
const TZ = 'Europe/Brussels';

let endpoint = null;
async function sql(query, params = []) {
  const host = new URL(DB_URL).hostname;
  const candidates = endpoint ? [endpoint] : [`https://${host.replace(/^[^.]+\./, 'api.')}/sql`, `https://${host}/sql`];
  let lastErr;
  for (const ep of candidates) {
    try {
      const r = await fetch(ep, {
        method: 'POST',
        headers: { 'Neon-Connection-String': DB_URL, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, params })
      });
      const txt = await r.text();
      if (!r.ok) { lastErr = new Error(`DB ${r.status}: ${txt.slice(0, 200)}`); continue; }
      endpoint = ep;
      return JSON.parse(txt).rows || [];
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('DB niet bereikbaar');
}

// ---------- bestand (fallback) ----------
function readFile() { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return { seq: 0, bookings: [], visits: {} }; } }
function writeFile(d) { fs.writeFileSync(FILE, JSON.stringify(d)); }
function dayStr(d = new Date()) { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d); }

const usingDb = () => !!DB_URL;

async function init() {
  if (!usingDb()) return;
  await sql(`CREATE TABLE IF NOT EXISTS bookings (id SERIAL PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), status TEXT NOT NULL DEFAULT 'nieuw', name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT, pickup TEXT NOT NULL, destination TEXT NOT NULL, ride_date TEXT, ride_time TEXT, passengers INT, notes TEXT, price TEXT, admin_note TEXT, updated_at TIMESTAMPTZ)`);
  await sql(`CREATE TABLE IF NOT EXISTS visits (day DATE NOT NULL, path TEXT NOT NULL DEFAULT '/', views INT NOT NULL DEFAULT 0, uniques INT NOT NULL DEFAULT 0, PRIMARY KEY (day, path))`);
}

async function health() {
  if (!usingDb()) return { db: 'bestand (tijdelijk)' };
  await sql('SELECT 1');
  return { db: 'ok' };
}

const COLS = ['name', 'phone', 'email', 'pickup', 'destination', 'ride_date', 'ride_time', 'passengers', 'notes', 'price'];

async function addBooking(b) {
  if (usingDb()) {
    const rows = await sql(
      `INSERT INTO bookings (${COLS.join(',')}) VALUES (${COLS.map((_, i) => '$' + (i + 1)).join(',')}) RETURNING id, created_at`,
      COLS.map((k) => (b[k] === '' ? null : b[k]))
    );
    return { ...b, ...rows[0], status: 'nieuw' };
  }
  const d = readFile();
  const row = { id: ++d.seq, created_at: new Date().toISOString(), status: 'nieuw', ...b };
  d.bookings.unshift(row); writeFile(d);
  return row;
}

async function listBookings(limit = 300) {
  if (usingDb()) return sql('SELECT * FROM bookings ORDER BY created_at DESC LIMIT $1', [limit]);
  return readFile().bookings.slice(0, limit);
}

async function updateBooking(id, fields) {
  const allowed = ['status', 'admin_note', 'price'];
  const keys = allowed.filter((k) => fields[k] !== undefined);
  if (!keys.length) return null;
  if (usingDb()) {
    const set = keys.map((k, i) => `${k} = $${i + 2}`).join(', ');
    const rows = await sql(`UPDATE bookings SET ${set}, updated_at = now() WHERE id = $1 RETURNING *`, [id, ...keys.map((k) => fields[k])]);
    return rows[0] || null;
  }
  const d = readFile();
  const row = d.bookings.find((x) => x.id === id);
  if (!row) return null;
  keys.forEach((k) => { row[k] = fields[k]; });
  row.updated_at = new Date().toISOString(); writeFile(d);
  return row;
}

async function hit(p, unique) {
  p = String(p || '/').slice(0, 120);
  if (usingDb()) {
    await sql(
      `INSERT INTO visits (day, path, views, uniques) VALUES ((now() AT TIME ZONE '${TZ}')::date, $1, 1, $2)
       ON CONFLICT (day, path) DO UPDATE SET views = visits.views + 1, uniques = visits.uniques + EXCLUDED.uniques`,
      [p, unique ? 1 : 0]
    );
    return;
  }
  const d = readFile(); const k = dayStr();
  const v = d.visits[k] || (d.visits[k] = { views: 0, uniques: 0 });
  v.views++; if (unique) v.uniques++; writeFile(d);
}

async function stats() {
  let days, bookingCounts, todayBookings, totals;
  if (usingDb()) {
    days = await sql(
      `SELECT to_char(g.day, 'YYYY-MM-DD') AS day, COALESCE(SUM(v.views),0)::int AS views, COALESCE(SUM(v.uniques),0)::int AS uniques
       FROM generate_series((now() AT TIME ZONE '${TZ}')::date - 29, (now() AT TIME ZONE '${TZ}')::date, '1 day') AS g(day)
       LEFT JOIN visits v ON v.day = g.day GROUP BY g.day ORDER BY g.day`
    );
    totals = (await sql('SELECT COALESCE(SUM(views),0)::int AS views, COALESCE(SUM(uniques),0)::int AS uniques FROM visits'))[0];
    bookingCounts = await sql('SELECT status, COUNT(*)::int AS n FROM bookings GROUP BY status');
    todayBookings = (await sql(`SELECT COUNT(*)::int AS n FROM bookings WHERE (created_at AT TIME ZONE '${TZ}')::date = (now() AT TIME ZONE '${TZ}')::date`))[0].n;
  } else {
    const d = readFile();
    days = [];
    for (let i = 29; i >= 0; i--) {
      const k = dayStr(new Date(Date.now() - i * 864e5));
      const v = d.visits[k] || { views: 0, uniques: 0 };
      days.push({ day: k, views: v.views, uniques: v.uniques });
    }
    totals = Object.values(d.visits).reduce((a, v) => ({ views: a.views + v.views, uniques: a.uniques + v.uniques }), { views: 0, uniques: 0 });
    const m = {}; d.bookings.forEach((b) => { m[b.status] = (m[b.status] || 0) + 1; });
    bookingCounts = Object.entries(m).map(([status, n]) => ({ status, n }));
    todayBookings = d.bookings.filter((b) => dayStr(new Date(b.created_at)) === dayStr()).length;
  }
  const sum = (arr, k) => arr.reduce((a, x) => a + Number(x[k] || 0), 0);
  const by = Object.fromEntries(bookingCounts.map((r) => [r.status, Number(r.n)]));
  return {
    visitors: {
      today: days[days.length - 1] || { views: 0, uniques: 0 },
      week: { views: sum(days.slice(-7), 'views'), uniques: sum(days.slice(-7), 'uniques') },
      month: { views: sum(days, 'views'), uniques: sum(days, 'uniques') },
      total: totals,
      days
    },
    bookings: { today: todayBookings, byStatus: by, total: Object.values(by).reduce((a, b) => a + b, 0) }
  };
}

module.exports = { init, health, addBooking, listBookings, updateBooking, hit, stats, usingDb };

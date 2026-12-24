// Serves the merged feed to the Plant Pulse app. Needs FEED_TOKEN: this is the CEO's data.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const store = require('./store');
const { merge } = require('./merge');

const PORT = Number(process.env.PORT || 8787);
const TOKEN = process.env.FEED_TOKEN || '';
const BASE = process.env.BASE_DATA || path.join(__dirname, '..', 'ceo-app', 'data.json');
const ORIGIN = process.env.APP_ORIGIN || '*';

function authed(url, req) {
  if (!TOKEN) return false;
  const given = url.searchParams.get('token') || (req.headers.authorization || '').replace(/^Bearer /, '');
  const a = Buffer.from(given), b = Buffer.from(TOKEN);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function handler(req, res) {
  const url = new URL(req.url, 'http://x');
  res.setHeader('Access-Control-Allow-Origin', ORIGIN);
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Headers': 'authorization' }); return res.end(); }
  if (url.pathname !== '/data.json') { res.writeHead(404); return res.end(); }
  if (!authed(url, req)) { res.writeHead(401); return res.end('unauthorized'); }
  try {
    const base = JSON.parse(fs.readFileSync(BASE, 'utf8'));
    const body = JSON.stringify(merge(base, store.load()));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(body);
  } catch (e) {
    res.writeHead(500); res.end('feed error');
  }
}

function start() {
  if (!TOKEN) { console.error('Set FEED_TOKEN to a long random string first.'); process.exit(1); }
  http.createServer(handler).listen(PORT, () => console.log('feed on :' + PORT));
  if (process.env.WHATSAPP !== 'off') require('./bridge').start();
  setInterval(() => store.trim(), 3600 * 1000);
}

if (require.main === module) start();
module.exports = { handler };

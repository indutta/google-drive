// Append-only JSONL store, trimmed to the last 48 hours. No phone numbers are kept.
const fs = require('fs');
const path = require('path');

const FILE = process.env.FEED_STORE || path.join(__dirname, 'feed.jsonl');
const KEEP_MS = 48 * 3600 * 1000;

function load(now = Date.now()) {
  if (!fs.existsSync(FILE)) return [];
  return fs.readFileSync(FILE, 'utf8').split('\n').filter(Boolean)
    .map(l => { try { return JSON.parse(l); } catch { return null; } })
    .filter(it => it && now - it.ts < KEEP_MS);
}

function add(item) {
  fs.appendFileSync(FILE, JSON.stringify(item) + '\n', { mode: 0o600 });
}

function trim(now = Date.now()) {
  if (!fs.existsSync(FILE)) return;
  const keep = load(now);
  fs.writeFileSync(FILE, keep.map(i => JSON.stringify(i)).join('\n') + (keep.length ? '\n' : ''), { mode: 0o600 });
}

module.exports = { load, add, trim };

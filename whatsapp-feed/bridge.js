// READ-ONLY linked-device bridge (unofficial: uses WhatsApp Web's protocol via Baileys).
// It never sends anything. Use a dedicated spare number, never a personal one.
// Group members should be told that a bot reads the group.
const fs = require('fs');
const path = require('path');
const { classify } = require('./classify');
const store = require('./store');

const AUTH_DIR = process.env.WA_AUTH_DIR || path.join(__dirname, 'wa-auth');
const GROUPS = (process.env.WA_GROUPS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
const ROLES_FILE = path.join(__dirname, 'roles.json'); // { "Display name or number": "Melting engineer" }

function roles() {
  try { return JSON.parse(fs.readFileSync(ROLES_FILE, 'utf8')); } catch { return {}; }
}

async function start() {
  if (!GROUPS.length) { console.error('Set WA_GROUPS to the exact names of the groups to read, comma separated.'); process.exit(1); }
  const baileys = require('@whiskeysockets/baileys');
  const makeWASocket = baileys.default;
  const { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = baileys;
  const pino = require('pino');
  const qrcode = require('qrcode-terminal');

  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({ version, auth: state, logger: pino({ level: 'warn' }), syncFullHistory: false, markOnlineOnConnect: false });
  const groupNames = new Map(); // jid -> subject

  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (qr) qrcode.generate(qr, { small: true });
    if (connection === 'open') {
      const all = await sock.groupFetchAllParticipating();
      for (const [jid, g] of Object.entries(all)) groupNames.set(jid, g.subject);
      const hit = [...groupNames.values()].filter(n => GROUPS.includes(n.toLowerCase()));
      console.log('connected. reading groups:', hit.length ? hit.join(' | ') : 'NONE MATCHED, check WA_GROUPS');
    }
    if (connection === 'close') {
      const code = lastDisconnect && lastDisconnect.error && lastDisconnect.error.output && lastDisconnect.error.output.statusCode;
      if (code === DisconnectReason.loggedOut) { console.error('logged out: delete wa-auth and scan the QR again'); process.exit(1); }
      setTimeout(start, 5000);
    }
  });

  sock.ev.on('messages.upsert', ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const m of messages) {
      const jid = m.key.remoteJid || '';
      if (!jid.endsWith('@g.us') || m.key.fromMe) continue;
      const name = groupNames.get(jid);
      if (!name || !GROUPS.includes(name.toLowerCase())) continue;
      const text = (m.message && (m.message.conversation || (m.message.extendedTextMessage && m.message.extendedTextMessage.text) || (m.message.imageMessage && m.message.imageMessage.caption))) || '';
      const map = roles();
      const number = (m.key.participant || '').split('@')[0];
      const role = map[m.pushName] || map[number] || 'Staff';
      const item = classify({ text, ts: (Number(m.messageTimestamp) || Math.floor(Date.now() / 1000)) * 1000, group: name, role });
      if (item) store.add(item);
    }
  });
}

module.exports = { start };

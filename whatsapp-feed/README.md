# Plant Pulse WhatsApp feed

Reads chosen WhatsApp groups (read-only), keeps only operational lines, and serves them to the
Plant Pulse app merged with the PPC data in `../ceo-app/data.json`.

**This is an unofficial linked-device bridge** (Baileys, WhatsApp Web protocol). It breaks WhatsApp's
terms; the number can be banned. Use a dedicated SIM, never a personal number, and tell group members
that a bot reads the group. It never sends messages.

## Set up (on a small always-on server, e.g. a 1 GB VPS, Node 20+)
1. `npm install`
2. Add the spare number to the groups you want read (as a normal member).
3. Choose a long random token: `export FEED_TOKEN=$(openssl rand -hex 24)`
4. `export WA_GROUPS="Melting Shift,Maintenance Dept,Heat Treatment"` (exact group names)
5. `npm start` and scan the QR shown in the terminal with the spare phone (Linked devices).
6. Optional `roles.json` so items show who reported: `{"Ramesh": "Melting engineer", "9198xxxxxxx": "Maintenance"}`
7. Put it behind HTTPS (Caddy or nginx). In the app: Settings, Data source,
   `https://your-host/data.json?token=YOUR_TOKEN`

## What it keeps
- Only messages matching plant keywords (breakdown, furnace, HT, reject, scrap, ...). The rest is dropped unread.
- Phone numbers in text are replaced by `[number]`. Items are deleted after 48 h. `feed.jsonl` is mode 600.
- Sender names are stored only as the role you give in `roles.json`, else "Staff".

## Behaviour to know
- Status comes from keywords, not understanding: "breakdown" is serious, "done/repaired" is good. A good message
  never lowers a status, so a fixed breakdown still shows for up to 24 h.
- A message can be tagged to two areas (e.g. "pump breakdown near furnace" shows in Maintenance and Melting).
- Hindi/Bengali in Roman letters is not recognised unless you add its words to `classify.js`.
- Voice notes and images without captions are ignored.

`npm test` runs the classifier and merge tests. The WhatsApp connection itself is not covered by tests.

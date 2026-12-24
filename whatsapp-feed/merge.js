// Overlays WhatsApp items onto the PPC base data (ceo-app/data.json) in the app's own shape.
const RANK = { nodata: -1, good: 0, warning: 1, serious: 2, critical: 3 };
const worst = (a, b) => (RANK[b] > RANK[a] ? b : a);
const IST = 'Asia/Kolkata';

function when(ts, now) {
  const d = new Date(ts);
  const hm = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: IST });
  const day = x => new Date(x).toLocaleDateString('en-CA', { timeZone: IST });
  if (day(ts) === day(now)) return hm + ' · WhatsApp';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: IST }) + ' ' + hm + ' · WhatsApp';
}

function merge(base, items, now = Date.now()) {
  const out = JSON.parse(JSON.stringify(base));
  const recent = items.filter(i => now - i.ts < 24 * 3600 * 1000).sort((a, b) => b.ts - a.ts);
  for (const area of out.areas) {
    const mine = recent.filter(i => i.areas.includes(area.id)).slice(0, 5);
    if (!mine.length) continue;
    const wa = mine.map(i => ({ status: i.status, text: `${i.role}: ${i.text}`, time: when(i.ts, now) }));
    if (area.status === 'nodata') {
      area.status = mine.reduce((s, i) => worst(s, i.status), 'good');
      area.headline = { value: String(mine.length), unit: mine.length === 1 ? 'update in 24 h' : 'updates in 24 h', sub: 'from WhatsApp groups' };
      area.items = wa;
    } else {
      area.status = mine.reduce((s, i) => worst(s, i.status), area.status);
      area.items = [...wa, ...(area.items || [])];
    }
  }
  const n = recent.length;
  if (n) out.source = (out.source || '') + ` WhatsApp: ${n} operational message${n === 1 ? '' : 's'} in the last 24 h (read-only, filtered by keyword).`;
  return out;
}

module.exports = { merge };

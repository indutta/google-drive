// Turns one WhatsApp message into a Plant Pulse item, or null if it is not operational.
// Messages that match no keyword are dropped on purpose: chit-chat is never stored.

const AREAS = {
  heat: [/\bheat treatment\b/i, /\bHT\b/, /\bnormali[sz]ing\b/i, /\bquench/i, /\btempering\b/i, /\bannealing\b/i, /\bsoak/i, /\bhardening\b/i],
  quality: [/\breject/i, /\bcrack/i, /\bblow ?hole/i, /\bporosity\b/i, /\bshrinkage\b/i, /\bNCR\b/, /\binspection\b/i, /\bMPI\b/, /\bUT\b/, /\bhardness\b/i, /\bsand inclusion\b/i, /\bdimension/i],
  maintenance: [/\bbreak ?down\b/i, /\bnot working\b/i, /\bmotor\b/i, /\bpump\b/i, /\bbearing\b/i, /\bbelt\b/i, /\bgearbox\b/i, /\bcrane\b/i, /\bcompressor\b/i, /\bcooling water\b/i, /\bpanel\b/i, /\brepair/i, /\bshot ?blast/i, /\bleak/i, /\bPM\b/],
  melting: [/\bfurnace\b/i, /\bmelting\b/i, /\bheat no\b/i, /\bladle\b/i, /\binduction\b/i, /\blining\b/i, /\bcharg(e|ing)\b/i, /\btapp?ed\b/i, /\bMLT\b/],
  moulding: [/\bmou?ld/i, /\bmolding\b/i, /\bsand\b/i, /\bpouring\b/i, /\bpattern\b/i, /\bcore\b/i, /\bmixer\b/i, /\bshakeout\b/i],
  purchase: [/\bscrap\b/i, /\bpig iron\b/i, /\bferro/i, /\bFe ?(Mo|Si|Cr|Mn)\b/i, /\bPO\b/, /\bpurchase\b/i, /\bdelivery\b/i, /\btruck\b/i, /\bstock\b/i, /\bvendor\b/i, /\bmaterial received\b/i]
};

const SEVERITY = [
  ['critical', [/\bfire\b/i, /\baccident\b/i, /\binjur/i, /\bexplosion\b/i, /\bbreak ?out\b/i, /\bburst\b/i]],
  ['serious', [/\bbreak ?down\b/i, /\bnot working\b/i, /\bstopped\b/i, /\bshut ?down\b/i, /\bfailed\b/i, /\bleak/i, /\btripp?ed\b/i, /\bjam/i, /\bburnt\b/i, /\bshort circuit\b/i, /\bpower cut\b/i, /\bno power\b/i]],
  ['warning', [/\bdelay/i, /\blow\b/i, /\bshortage\b/i, /\bpending\b/i, /\breject/i, /\bcrack/i, /\blate\b/i, /\bnot available\b/i, /\bout of stock\b/i, /\bover ?shoot\b/i]],
  ['good', [/\bdone\b/i, /\bcompleted?\b/i, /\bresumed\b/i, /\brestarted\b/i, /\brepaired\b/i, /\bfixed\b/i, /\breceived\b/i, /\bstarted\b/i, /\btapp?ed\b/i]]
];

const PHONE = /(\+?\d[\d\s-]{8,}\d)/g;

function areasFor(text) {
  const scored = Object.entries(AREAS)
    .map(([id, res]) => [id, res.filter(r => r.test(text)).length])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  return scored.slice(0, 2).map(([id]) => id);
}

function severityFor(text) {
  for (const [level, res] of SEVERITY) if (res.some(r => r.test(text))) return level;
  return 'warning'; // operational but unclear: surface it as "watch", never as "on track"
}

// msg: { text, ts (ms), group, role }  ->  item or null
function classify(msg) {
  const raw = (msg.text || '').trim();
  if (raw.length < 6) return null;
  const areas = areasFor(raw);
  if (!areas.length) return null;
  const text = raw.replace(PHONE, '[number]').replace(/\s+/g, ' ').slice(0, 280);
  return { ts: msg.ts, group: msg.group, role: msg.role || 'Staff', areas, status: severityFor(raw), text };
}

module.exports = { classify, areasFor, severityFor };

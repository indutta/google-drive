const test = require('node:test');
const assert = require('node:assert');
const { classify } = require('../classify');
const { merge } = require('../merge');

const now = Date.parse('2026-12-10T10:00:00Z');
const base = { areas: [
  { id: 'heat', name: 'Heat Treatment', status: 'nodata', headline: { value: '–' }, kpis: [], items: [] },
  { id: 'maintenance', name: 'Maintenance', status: 'nodata', headline: { value: '–' }, kpis: [], items: [] },
  { id: 'quality', name: 'Quality', status: 'warning', headline: { value: '4.7' }, kpis: [], items: [{ status: 'warning', text: 'old', time: 'x' }] }
] };

test('drops chit-chat', () => {
  assert.strictEqual(classify({ text: 'Good morning sir', ts: now, group: 'g' }), null);
  assert.strictEqual(classify({ text: 'ok', ts: now, group: 'g' }), null);
});

test('breakdown is serious and goes to maintenance', () => {
  const it = classify({ text: 'Cooling water pump breakdown, standby running', ts: now, group: 'g', role: 'Maintenance' });
  assert.strictEqual(it.status, 'serious');
  assert.ok(it.areas.includes('maintenance'));
});

test('HT batch note goes to heat treatment', () => {
  const it = classify({ text: 'HT batch 117 soaking at 900', ts: now, group: 'g' });
  assert.ok(it.areas.includes('heat'));
});

test('phone numbers are removed', () => {
  const it = classify({ text: 'Pump not working call 9732772564 urgent', ts: now, group: 'g' });
  assert.ok(!/9732772564/.test(it.text));
});

test('merge fills nodata areas and escalates others', () => {
  const items = [
    classify({ text: 'Cooling water pump breakdown', ts: now - 3600e3, group: 'g', role: 'Maintenance' }),
    classify({ text: 'HT batch 117 completed', ts: now - 1800e3, group: 'g', role: 'HT operator' }),
    classify({ text: 'Casting crack found in 12 pieces, rejection', ts: now - 600e3, group: 'g', role: 'QC' })
  ];
  const out = merge(base, items, now);
  const by = id => out.areas.find(a => a.id === id);
  assert.strictEqual(by('maintenance').status, 'serious');
  assert.strictEqual(by('heat').status, 'good');
  assert.strictEqual(by('quality').items.length, 2);
  assert.match(by('quality').items[0].time, /WhatsApp/);
});

test('old items (over 24 h) are ignored', () => {
  const out = merge(base, [classify({ text: 'Pump breakdown', ts: now - 30 * 3600e3, group: 'g' })], now);
  assert.strictEqual(out.areas[1].status, 'nodata');
});

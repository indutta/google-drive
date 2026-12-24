(function () {
  /* older Samsung Internet / WebView: add replaceChildren */
  if (!Element.prototype.replaceChildren) Element.prototype.replaceChildren = function () { while (this.firstChild) this.removeChild(this.firstChild); for (var i = 0; i < arguments.length; i++) { var a = arguments[i]; this.appendChild(typeof a === 'string' ? document.createTextNode(a) : a); } };
})();
(function () {
  'use strict';
  var MONTHS = ['April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March'];
  var SHORT = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];
  var nf = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var KEY = 'datre-mis-calc-v1';

  /* ---------- input definition: factory PL feed, HO items, adjustments, statistics ---------- */
  var SECTIONS = [
    { id: 'sales', title: 'Sales and returns', hint: 'Rs. lakh. From the factory PL rows 7 to 10.', fields: [
      { k: 'sale_a', l: 'Actual despatch made (sale ex GST)', n: 'PL row 8a' },
      { k: 'sale_b', l: 'Ready to despatch adjustment', neg: 1, n: 'PL row 8b. Can be negative.' },
      { k: 'sret', l: 'Sales return for the month', n: 'PL row 10' },
      { k: 'rst_op', l: 'Returned goods stock, opening', auto: 'rst_cl', n: 'Fills from last month closing if left blank' },
      { k: 'rst_cl', l: 'Returned goods stock, closing', n: 'PL row 7. Change in stock is closing less opening' },
      { k: 'pat', l: 'Pattern income', n: 'Shown as other business income' },
      { k: 'stor', l: 'Storage facility service charges', n: 'Shown as storage facility income' } ] },
    { id: 'mat', title: 'Materials and stock', hint: 'Rs. lakh. PL rows 1 and 6.', fields: [
      { k: 'basic', l: 'Basic raw material' }, { k: 'cons', l: 'Consumables' }, { k: 'addl', l: 'Additional expense on purchase' },
      { k: 'wip_op', l: 'Work in progress, opening', auto: 'wip_cl', n: 'Fills from last month closing if left blank' },
      { k: 'wip_cl', l: 'Work in progress, closing', n: 'PL row 6' } ] },
    { id: 'job', title: 'Job work', hint: 'Rs. lakh. PL row 2.', fields: [
      { k: 'j1', l: 'Krishna Enterprise, MLT MLD etc' }, { k: 'jqc', l: 'Rahaman Enterprise QC' }, { k: 'j2', l: 'Krishna / Rahaman, FLT' },
      { k: 'j3', l: 'Sree Engineering' }, { k: 'j4', l: 'Tapas Samanta and outside-inside machining' }, { k: 'j5', l: 'Outside heat treatment' }, { k: 'jrad', l: 'Radiography charges' } ] },
    { id: 'pow', title: 'Power', hint: 'Rs. lakh. PL row 3.', fields: [
      { k: 'dem', l: 'Demand charges', n: 'Goes to fixed power cost' }, { k: 'powx', l: 'Power cost excluding demand charge', n: 'Goes to variable power cost' }, { k: 'dg', l: 'DG fuel' } ] },
    { id: 'oth', title: 'Repairs and other factory expenses', hint: 'Rs. lakh. PL rows 4 and 5.', fields: [
      { k: 'repair', l: 'Consumption for plant and machinery maintenance' },
      { k: 'o1', l: 'Machinery maintenance, service' }, { k: 'o2', l: 'Maintenance, building' }, { k: 'o3', l: 'Security expense' }, { k: 'o4', l: 'Manufacturing overhead' },
      { k: 'o5', l: 'Selling and distribution expense' }, { k: 'o6', l: 'Business promotion' }, { k: 'o7', l: 'Transport against sale' },
      { k: 'o8', l: 'Transport on sale return' }, { k: 'o9', l: 'Liquidity damages' } ] },
    { id: 'ho', title: 'HO ledger items', hint: 'Rs. lakh. Not in the factory feed.', fields: [
      { k: 'admin', l: 'Administrative expenses' }, { k: 'sal', l: 'Salary and wages' }, { k: 'defr', l: 'Deferred revenue expenses' },
      { k: 'nonop', l: 'Other non-operating expenses' }, { k: 'dep', l: 'Depreciation' }, { k: 'int', l: 'Interest' },
      { k: 'gst', l: 'GST rate on domestic sales (%)', n: 'Leave blank for 18%', pctf: 1 } ] },
    { id: 'adj', title: 'HO adjustments', hint: 'Rs. lakh. Plus increases the cost or income shown. Note the reason for each.', fields: [
      { k: 'amat', l: 'Material consumed adjustment', neg: 1 }, { k: 'astk', l: '(Increase)/decrease in stock adjustment', neg: 1 },
      { k: 'apow', l: 'Variable power adjustment', neg: 1 }, { k: 'aoth', l: 'Other factory expenses adjustment', neg: 1, n: 'Restatement of other overhead, for example reversing a prior month charge' }, { k: 'ajob', l: 'Job-work adjustment', neg: 1, n: 'For example QC job work not in the factory feed' },
      { k: 'carve', l: 'Selling expenses carved out of other factory expenses', n: 'Moves cost from other overhead to selling expenses. No PBT effect' },
      { k: 'patre', l: 'Pattern income shown under storage income', n: 'Moves income between the two lines. No PBT effect' } ] },
    { id: 'stat', title: 'Statistics', hint: 'MT for tonnage, Rs. lakh for collections.', fields: [
      { k: 'prod', l: 'Production (MT)' }, { k: 'desp', l: 'Despatch (MT)' }, { k: 'rej', l: 'In-house rejections (MT)' }, { k: 'coll', l: 'Collections including GST (Rs. lakh)' } ] }
  ];
  var ALLKEYS = []; SECTIONS.forEach(function (s) { s.fields.forEach(function (f) { ALLKEYS.push(f.k); }); });

  /* ---------- state ---------- */
  var state = { fy: '2026-27', month: 1, tab: 'in', theme: '', data: {}, ytd: false, dy: 'all', dp: 'fy', dm: 'net_sales', dc: '', cs: 'all', dv: 'out', ic: '', ii: '', im: 'k', ip: 'ytd', cb: 'ytd', iy: '', yb: 'm', gi: {}, gy: '2025-26', gk: 'all', iny: '', inm: '', inb: 'mom', fcy: '', fcl: 'tot', cxy: '', cxc: 'all', dfb: 'booked', dfn: 12, mxg: '' };
  var COST = window.MIS_COST || null;
  var HIST = window.MIS_HIST || { years: {}, contrib: [] };
  try { var sv = JSON.parse(localStorage.getItem(KEY) || 'null'); if (sv) for (var k in state) if (sv[k] !== undefined) state[k] = sv[k]; } catch (e) {}
  var hadSaved = false; try { hadSaved = !!localStorage.getItem(KEY); } catch (e) {}
  if (window.MIS_SEED && !hadSaved) { state.fy = window.MIS_SEED.fy; state.month = window.MIS_SEED.month; state.data = JSON.parse(JSON.stringify(window.MIS_SEED.data)); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function applyTheme() { if (state.theme) document.documentElement.setAttribute('data-theme', state.theme); else document.documentElement.removeAttribute('data-theme'); }
  applyTheme();
  function fyData() { return state.data[state.fy] || (state.data[state.fy] = {}); }
  function md(m) { return fyData()[m] || (fyData()[m] = {}); }
  function has(v) { return v !== undefined && v !== null && String(v).trim() !== '' && !isNaN(parseFloat(v)); }
  function num(v) { return has(v) ? parseFloat(v) : 0; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function fyHasEntries(fy) { var o = state.data[fy] || {}; return Object.keys(o).some(function (m) { return hasData(o[m]); }); }
  function histOnly(fy) { return !fyHasEntries(fy) && !!HIST.years[fy]; }
  function hasData(d) { return ALLKEYS.some(function (k) { return has(d[k]); }); }

  /* ---------- the MIS formulas (same as the Excel template) ---------- */
  function calc(m, fy) {
    var fk = fy || state.fy, d = (state.data[fk] || {})[m] || {}, prev = (state.data[fk] || {})[m - 1] || {};
    var g = function (k) { return num(d[k]); };
    var gst = has(d.gst) ? num(d.gst) : 18;
    var L = {};
    L.sex = g('sale_a') + g('sale_b');
    L.gst = r2(L.sex * gst / 100);
    L.sinc = L.sex + L.gst;
    L.ret = g('sret');
    L.net = L.sex - L.ret;
    L.oinc = g('pat') - g('patre');
    var rop = has(d.rst_op) ? num(d.rst_op) : has(prev.rst_cl) ? num(prev.rst_cl) : 0;
    L.srg = has(d.rst_cl) ? num(d.rst_cl) - rop : 0;
    L.sub = L.net + L.oinc + L.srg;
    L.matpl = g('basic') + g('cons') + g('addl');
    L.mat = L.matpl + g('amat');
    var wop = has(d.wip_op) ? num(d.wip_op) : has(prev.wip_cl) ? num(prev.wip_cl) : 0;
    L.wipchg = has(d.wip_cl) ? num(d.wip_cl) - wop : 0;
    L.stk = -L.wipchg + g('astk');
    L.powv = g('powx') + g('dg') + g('apow');
    L.job = g('j1') + g('jqc') + g('j2') + g('j3') + g('j4') + g('j5') + g('jrad') + g('ajob');
    L.nvc = L.mat + L.stk + L.powv + L.job;
    L.contr = L.sub - L.nvc;
    L.adm = g('admin');
    L.rep = g('repair');
    L.othtot = g('o1') + g('o2') + g('o3') + g('o4') + g('o5') + g('o6') + g('o7') + g('o8') + g('o9');
    L.omo = L.othtot - g('carve') + g('aoth');
    L.sal = g('sal');
    L.powf = g('dem');
    L.sell = g('carve');
    L.tfc = L.adm + L.rep + L.omo + L.sal + L.powf + L.sell;
    L.npo = L.contr - L.tfc;
    L.defr = g('defr');
    L.pad = L.npo - g('defr') - g('nonop');
    L.stor = g('stor') + g('patre');
    L.ebitda = L.pad + L.stor;
    L.pbt = L.ebitda - g('dep') - g('int');
    L.prod = g('prod'); L.desp = g('desp'); L.rej = g('rej'); L.coll = g('coll');
    L.real = g('desp') ? g('sale_a') / g('desp') : 0;
    return L;
  }
  var LINES = [
    ['sec', 'Turnover'], ['sinc', 'Sales domestic (incl GST)'], ['gst', 'Less GST'], ['sex', 'Sales domestic (ex GST)'], ['ret', 'Less: sales return'], ['net', 'Net sales', 1],
    ['oinc', 'Other business income'], ['srg', 'Stock of return goods'], ['sub', 'Net turnover for contribution', 1],
    ['sec', 'Variable costs'], ['mat', 'Material consumed'], ['stk', '(Increase)/decrease in stock'], ['powv', 'Power and fuel (variable)'], ['job', 'Job-work charges'], ['nvc', 'Total net variable costs', 1],
    ['contr', 'Contribution', 1],
    ['sec', 'Fixed costs'], ['adm', 'Administrative expenses'], ['rep', 'Repair and maintenance'], ['omo', 'Other manufacturing overhead'], ['sal', 'Salary and wages'], ['powf', 'Power and fuel (fixed)'], ['sell', 'Selling expenses'], ['tfc', 'Total fixed costs', 1],
    ['npo', 'Net profit from operations', 1], ['defr', 'Less: deferred revenue expenses'], ['pad', 'Profit after deferred revenue expenses', 1], ['stor', 'Storage facility income'], ['ebitda', 'EBITDA', 1], ['pbt', 'PBT', 1]
  ];
  var SUMKEYS = LINES.filter(function (l) { return l[0] !== 'sec'; }).map(function (l) { return l[0]; }).concat(['prod', 'desp', 'rej', 'coll', 'wipchg']);
  function lastMonth() { return state.month; }
  function ytd(upto) {
    var T = {}; SUMKEYS.forEach(function (k) { T[k] = 0; }); var n = 0;
    for (var m = 1; m <= upto; m++) { var d = (state.data[state.fy] || {})[m]; if (d && hasData(d)) { var L = calc(m); SUMKEYS.forEach(function (k) { T[k] += L[k]; }); n++; } }
    T._n = n; return T;
  }
  function fmt(v) { return nf.format(Math.abs(v) < 0.005 ? 0 : v); }
  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function toast(msg) { var t = h('div', 'toast', msg); document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200); }

  /* ---------- Enter view ---------- */
  var inputs = {};
  function buildInputs() {
    var v = $('#v-in'); v.replaceChildren(); inputs = {};
    SECTIONS.forEach(function (s, si) {
      var det = h('details', 'card'); if (si === 0) det.open = true;
      var sum = h('summary'); var left = h('div'); left.appendChild(h('h2', '', s.title)); left.appendChild(h('div', 'sub', s.hint)); sum.appendChild(left);
      var badge = h('span', 'badge'); badge.id = 'bd-' + s.id; sum.appendChild(badge);
      sum.insertAdjacentHTML('beforeend', '<svg class="chev" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>');
      det.appendChild(sum);
      var box = h('div', 'fields');
      s.fields.forEach(function (f) {
        var row = h('div', 'f'); var lab = h('label', 'l', f.l); var id = 'in-' + f.k; lab.htmlFor = id; row.appendChild(lab);
        var wrap = h('div', 'in');
        var inp = document.createElement('input'); inp.id = id; inp.type = 'text'; inp.inputMode = 'decimal'; inp.autocomplete = 'off'; inp.setAttribute('enterkeyhint', 'next'); inp.placeholder = '0.00';
        inp.addEventListener('input', function () {
          var val = inp.value.replace(/,/g, '').replace(/[^0-9.\-]/g, ''); if (val !== inp.value) inp.value = val;
          md(state.month)[f.k] = val; save(); refresh();
        });
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var all = Array.prototype.slice.call(document.querySelectorAll('#v-in input')); var i = all.indexOf(inp); if (all[i + 1]) { var nx = all[i + 1]; var d = nx.closest('details'); if (d) d.open = true; nx.focus(); } else inp.blur(); } });
        wrap.appendChild(inp);
        if (f.neg) { var sg = h('button', 'sign', '±'); sg.type = 'button'; sg.setAttribute('aria-label', 'Change sign of ' + f.l); sg.addEventListener('click', function () { var c = inp.value.trim(); if (!c) { inp.value = '-'; inp.focus(); } else inp.value = c.charAt(0) === '-' ? c.slice(1) : '-' + c; md(state.month)[f.k] = inp.value; save(); refresh(); }); wrap.appendChild(sg); }
        row.appendChild(wrap);
        if (f.n) row.appendChild(h('div', 'n', f.n));
        box.appendChild(row); inputs[f.k] = inp;
      });
      det.appendChild(box); v.appendChild(det);
    });
    loadInputs();
  }
  function loadInputs() {
    var d = md(state.month), prev = (state.data[state.fy] || {})[state.month - 1] || {};
    SECTIONS.forEach(function (s) { s.fields.forEach(function (f) {
      var inp = inputs[f.k]; inp.value = d[f.k] !== undefined ? d[f.k] : '';
      if (f.auto) { var pv = prev[f.auto]; inp.placeholder = has(pv) ? String(pv) : '0.00'; inp.classList.toggle('auto', !has(d[f.k]) && has(pv)); } else inp.placeholder = f.pctf ? '18' : '0.00';
    }); });
  }
  function updateBadges() {
    var d = md(state.month);
    SECTIONS.forEach(function (s) { var n = s.fields.filter(function (f) { return has(d[f.k]); }).length, b = $('#bd-' + s.id); if (!b) return; b.textContent = n + ' of ' + s.fields.length; b.classList.toggle('ok', n === s.fields.length); });
  }
  function updateLive() {
    var L = calc(state.month), live = $('#live'); live.replaceChildren();
    var box = h('div');
    [['Contribution', L.contr], ['Operating profit', L.npo], ['PBT', L.pbt]].forEach(function (x) {
      var c = h('div'); c.appendChild(h('span', '', x[0])); var b = h('b', x[1] < -0.005 ? 'neg' : '', fmt(x[1])); c.appendChild(b); box.appendChild(c);
    });
    live.appendChild(box);
    live.style.display = state.tab === 'in' ? 'flex' : 'none';
  }
  function refresh() { updateBadges(); updateLive(); }

  /* ---------- MIS view ---------- */
  function checks(m, L) {
    var d = md(m), prev = (state.data[state.fy] || {})[m - 1] || {}, out = [];
    if (!hasData(d)) return [['warn', 'No figures entered for ' + MONTHS[m - 1] + ' yet.']];
    if (has(d.sale_a) && !has(d.wip_cl)) out.push(['warn', 'Closing work in progress is blank, so no stock change is included.']);
    if (!has(d.admin) || !has(d.sal)) out.push(['warn', 'Administrative expenses or salary and wages are blank. They come from HO ledgers, not the factory feed.']);
    if (!has(d.desp) || !has(d.prod)) out.push(['warn', 'Production or despatch tonnage is blank.']);
    var dup = ['prod', 'desp', 'rej'].every(function (k) { return has(d[k]) && has(prev[k]) && num(d[k]) === num(prev[k]); });
    if (dup) out.push(['warn', 'Production, despatch and rejections are identical to last month. Check they were not copied forward.']);
    var adj = ['amat', 'astk', 'apow', 'ajob'].filter(function (k) { return Math.abs(num(d[k])) > 0.02; });
    if (adj.length) out.push(['warn', adj.length + ' HO adjustment' + (adj.length > 1 ? 's' : '') + ' entered. Make sure each has a documented reason.']);
    if (L.contr < 0) out.push(['warn', 'Contribution is negative this month.']);
    if (!out.length) out.push(['good', 'No issues found in the figures entered.']);
    return out;
  }
  function renderOut() {
    var v = $('#v-out'); v.replaceChildren(); var m = state.month, L = state.ytd ? ytd(m) : calc(m);
    var seg = h('div', 'card'); var sbx = h('div', 'pad'); sbx.style.paddingTop = '14px';
    var vl = h('label', 'dd', 'View'); var vs = document.createElement('select'); vs.id = 'mis-view'; vs.appendChild(new Option('This month only', 'm')); vs.appendChild(new Option('Year to date (Apr to this month)', 'y')); vs.value = state.ytd ? 'y' : 'm';
    vs.addEventListener('change', function () { state.ytd = vs.value === 'y'; save(); renderOut(); }); vl.appendChild(vs); sbx.appendChild(vl); seg.appendChild(sbx); v.appendChild(seg);
    var title = state.ytd ? 'Apr to ' + SHORT[m - 1] + ' ' + state.fy + (L._n ? ' (' + L._n + ' month' + (L._n > 1 ? 's' : '') + ' with figures)' : '') : MONTHS[m - 1] + ' ' + state.fy;
    var k = h('div', 'kpis');
    var kp = function (label, val, note, wide) { var c = h('div', 'kpi' + (wide ? ' wide' : '')); c.appendChild(h('div', 'l', label)); c.appendChild(h('div', 'v' + (val < -0.005 ? ' neg' : ''), fmt(val))); c.appendChild(h('div', 'n', note)); return c; };
    k.appendChild(kp('Net sales', L.net, title + ', Rs. lakh', true));
    k.appendChild(kp('Contribution', L.contr, L.net ? (L.contr / L.net * 100).toFixed(1) + '% of net sales' : 'Rs. lakh'));
    k.appendChild(kp('PBT', L.pbt, 'Rs. lakh'));
    v.appendChild(k);
    var card = h('div', 'card'); var hd = h('div', 'hd'); var hl = h('div'); hl.appendChild(h('h2', '', 'Profit and loss')); hl.appendChild(h('div', 'sub', title + ', Rs. lakh')); hd.appendChild(hl); hd.style.cursor = 'default'; card.appendChild(hd);
    var tw = h('div', 'tw'), t = h('table'), tb = h('tbody');
    LINES.forEach(function (ln) {
      var tr = h('tr', ln[0] === 'sec' ? 'sec' : ln[2] ? 'tot' : '');
      if (ln[0] === 'sec') { var td = h('td', '', ln[1]); td.colSpan = 2; tr.appendChild(td); }
      else { tr.appendChild(h('td', '', ln[1])); tr.appendChild(h('td', L[ln[0]] < -0.005 ? 'neg' : '', fmt(L[ln[0]]))); }
      tb.appendChild(tr);
    });
    t.appendChild(tb); tw.appendChild(t); card.appendChild(tw); v.appendChild(card);
    var st = h('div', 'card'); var sh = h('div', 'hd'); sh.appendChild(h('h2', '', 'Statistics')); sh.style.cursor = 'default'; st.appendChild(sh);
    var tw2 = h('div', 'tw'), t2 = h('table'), tb2 = h('tbody');
    [['Production (MT)', L.prod], ['Despatch (MT)', L.desp], ['In-house rejections (MT)', L.rej]].concat(state.ytd ? [] : [['Realisation per MT (Rs. lakh)', L.real]]).concat([['Collections incl GST', L.coll]]).forEach(function (r) { var tr = h('tr'); tr.appendChild(h('td', '', r[0])); tr.appendChild(h('td', '', fmt(r[1]))); tb2.appendChild(tr); });
    t2.appendChild(tb2); tw2.appendChild(t2); st.appendChild(tw2); v.appendChild(st);
    var ck = h('div', 'card'); var ch = h('div', 'hd'); ch.appendChild(h('h2', '', 'Checks for ' + MONTHS[m - 1])); ch.style.cursor = 'default'; ck.appendChild(ch);
    var cl = h('div', 'chk'); checks(m, calc(m)).forEach(function (c) { cl.appendChild(h('div', c[0], c[1])); }); ck.appendChild(cl); v.appendChild(ck);
  }

  /* ---------- Year view ---------- */
  function renderYr() {
    var v = $('#v-yr'); v.replaceChildren(); var ms = [];
    for (var m = 1; m <= 12; m++) { var d = (state.data[state.fy] || {})[m]; if (d && hasData(d)) ms.push(m); }
    if (!ms.length) { v.appendChild(h('div', 'card empty', 'No months entered yet for ' + state.fy + '. Enter figures on the first tab.')); return; }
    var rows = [['net', 'Net sales'], ['contr', 'Contribution'], ['tfc', 'Fixed costs'], ['npo', 'Operating profit'], ['stor', 'Storage income'], ['pbt', 'PBT']];
    var Ls = {}; ms.forEach(function (m) { Ls[m] = calc(m); }); var T = ytd(12);
    var card = h('div', 'card'); var hd = h('div', 'hd'); var hl = h('div'); hl.appendChild(h('h2', '', 'Year ' + state.fy)); hl.appendChild(h('div', 'sub', 'Rs. lakh, months with figures')); hd.appendChild(hl); hd.style.cursor = 'default'; card.appendChild(hd);
    var tw = h('div', 'tw'), t = h('table'), th = h('thead'), tr = h('tr'); tr.appendChild(h('th', '', 'Line')); ms.forEach(function (m) { tr.appendChild(h('th', '', SHORT[m - 1])); }); tr.appendChild(h('th', '', 'Total')); th.appendChild(tr); t.appendChild(th);
    var tb = h('tbody');
    rows.forEach(function (r) { var row = h('tr', r[0] === 'pbt' ? 'tot' : ''); row.appendChild(h('td', '', r[1])); ms.forEach(function (m) { row.appendChild(h('td', Ls[m][r[0]] < -0.005 ? 'neg' : '', fmt(Ls[m][r[0]]))); }); row.appendChild(h('td', T[r[0]] < -0.005 ? 'neg' : '', fmt(T[r[0]]))); tb.appendChild(row); });
    t.appendChild(tb); tw.appendChild(t); card.appendChild(tw); v.appendChild(card);
    var pc = card2('Fixed costs and contribution', 'Each month, the year total and the annual run-rate');
    pc._p.appendChild(sel2('yr-basis', 'Show against', [['m', '% of each month\'s net sales'], ['a', '% of the year\'s total net sales (months add up)'], ['r', 'Rs. lakh with annual run-rate']], state.yb, function (x) { state.yb = x; }, renderYr));
    var PR = [['net', 'Net sales', 1], ['nvc', 'Variable costs'], ['contr', 'Contribution', 1], ['adm', 'Administrative expenses'], ['rep', 'Repair and maintenance'], ['omo', 'Other manufacturing overhead'], ['sal', 'Salary and wages'], ['powf', 'Power and fuel (fixed)'], ['sell', 'Selling expenses'], ['tfc', 'Total fixed costs', 1], ['npo', 'Operating profit', 1], ['stor', 'Storage income'], ['pbt', 'PBT', 1]];
    var ptw = h('div', 'tw'), pt = h('table'), pth = h('thead'), ptr = h('tr'); ptr.appendChild(h('th', '', 'Line')); ms.forEach(function (m) { ptr.appendChild(h('th', '', SHORT[m - 1])); }); ptr.appendChild(h('th', '', state.yb === 'r' ? 'Total' : 'Year')); if (state.yb === 'r') ptr.appendChild(h('th', '', 'Annual*')); pth.appendChild(ptr); pt.appendChild(pth); var ptb = h('tbody');
    var fac = 12 / ms.length, fp1 = function (x, base) { return base ? (x / base * 100).toFixed(1) + '%' : 'n/a'; };
    PR.forEach(function (r) {
      var row = h('tr', r[2] ? 'tot' : ''); row.appendChild(h('td', '', r[1]));
      ms.forEach(function (m) { var x = Ls[m][r[0]], c; if (state.yb === 'r') { c = h('td', x < -0.005 ? 'neg' : '', fmt(x)); } else { var base = state.yb === 'a' ? T.net : Ls[m].net; c = h('td', x < -0.005 ? 'neg' : '', fp1(x, base)); } row.appendChild(c); });
      var tv = T[r[0]]; row.appendChild(h('td', tv < -0.005 ? 'neg' : '', state.yb === 'r' ? fmt(tv) : fp1(tv, T.net)));
      if (state.yb === 'r') row.appendChild(h('td', tv < -0.005 ? 'neg' : '', fmt(tv * fac)));
      ptb.appendChild(row);
    });
    pt.appendChild(ptb); ptw.appendChild(pt); pc._p.appendChild(ptw);
    pc._p.appendChild(h('p', 'note', state.yb === 'm' ? 'Each figure is a percentage of that month\'s own net sales. The Year column is the whole period against its total sales.' : state.yb === 'a' ? 'Each month\'s amount as a percentage of the total net sales for all ' + ms.length + ' months entered, so the months add up to the Year column.' : '* Annual run-rate: the ' + ms.length + ' months entered, scaled by 12/' + ms.length + '. It ignores seasonality.'));
    v.appendChild(pc);
    var bc = h('div', 'card'); var bh = h('div', 'hd'); bh.appendChild(h('h2', '', 'PBT by month')); bh.style.cursor = 'default'; bc.appendChild(bh);
    var pad = h('div', 'pad'); var w = Math.max(260, Math.min(600, window.innerWidth - 64)), hgt = 170, svgNS = 'http://www.w3.org/2000/svg';
    var vals = ms.map(function (m) { return Ls[m].pbt; }), lo = Math.min(0, Math.min.apply(null, vals)), hi = Math.max(0, Math.max.apply(null, vals)) || 1;
    var y = function (x) { return 10 + (hi - x) / (hi - lo || 1) * (hgt - 36); };
    var svg = document.createElementNS(svgNS, 'svg'); svg.setAttribute('viewBox', '0 0 ' + w + ' ' + hgt); svg.style.width = '100%'; svg.style.display = 'block';
    var band = (w - 8) / ms.length, bw = Math.min(40, band * 0.6);
    var z = document.createElementNS(svgNS, 'line'); z.setAttribute('x1', 4); z.setAttribute('x2', w - 4); z.setAttribute('y1', y(0)); z.setAttribute('y2', y(0)); z.style.stroke = 'var(--muted)'; svg.appendChild(z);
    ms.forEach(function (m, i) {
      var x = 4 + i * band + (band - bw) / 2, val = vals[i], rect = document.createElementNS(svgNS, 'rect');
      rect.setAttribute('x', x); rect.setAttribute('y', Math.min(y(val), y(0))); rect.setAttribute('width', bw); rect.setAttribute('height', Math.max(1.5, Math.abs(y(val) - y(0)))); rect.setAttribute('rx', 3); rect.style.fill = val < 0 ? 'var(--bad)' : 'var(--c1)'; svg.appendChild(rect);
      var tx = document.createElementNS(svgNS, 'text'); tx.setAttribute('x', x + bw / 2); tx.setAttribute('y', hgt - 6); tx.setAttribute('text-anchor', 'middle'); tx.setAttribute('font-size', '11'); tx.style.fill = 'var(--muted)'; tx.textContent = SHORT[m - 1]; svg.appendChild(tx);
      var vt = document.createElementNS(svgNS, 'text'); vt.setAttribute('x', x + bw / 2); vt.setAttribute('y', val < 0 ? y(val) + 12 : y(val) - 4); vt.setAttribute('text-anchor', 'middle'); vt.setAttribute('font-size', '10.5'); vt.style.fill = 'var(--fg)'; vt.textContent = (Math.round(val * 10) / 10).toFixed(1); svg.appendChild(vt);
    });
    pad.appendChild(svg); bc.appendChild(pad); v.appendChild(bc);
    var fc = h('div', 'card'); var fh = h('div', 'hd'); fh.style.cursor = 'default'; var fl = h('div'); fl.appendChild(h('h2', '', 'Full MIS by month')); fl.appendChild(h('div', 'sub', 'Every line, Rs. lakh')); fh.appendChild(fl); fc.appendChild(fh);
    var ftw = h('div', 'tw'), ft = h('table'), fth = h('thead'), ftr = h('tr'); ftr.appendChild(h('th', '', 'Particulars')); ms.forEach(function (m) { ftr.appendChild(h('th', '', SHORT[m - 1])); }); ftr.appendChild(h('th', '', 'Total')); fth.appendChild(ftr); ft.appendChild(fth); var ftb = h('tbody');
    LINES.forEach(function (ln) { var r = h('tr', ln[0] === 'sec' ? 'sec' : ln[2] ? 'tot' : ''); if (ln[0] === 'sec') { var td = h('td', '', ln[1]); td.colSpan = ms.length + 2; r.appendChild(td); } else { r.appendChild(h('td', '', ln[1])); ms.forEach(function (m) { r.appendChild(h('td', Ls[m][ln[0]] < -0.005 ? 'neg' : '', fmt(Ls[m][ln[0]]))); }); r.appendChild(h('td', T[ln[0]] < -0.005 ? 'neg' : '', fmt(T[ln[0]]))); } ftb.appendChild(r); });
    ft.appendChild(ftb); ftw.appendChild(ft); fc.appendChild(ftw); v.appendChild(fc);
    var ic = h('div', 'card'); var ih = h('div', 'hd'); ih.style.cursor = 'default'; var il = h('div'); il.appendChild(h('h2', '', 'Every figure entered')); il.appendChild(h('div', 'sub', 'Factory PL feed, HO items, adjustments and statistics')); ih.appendChild(il); ic.appendChild(ih);
    var itw = h('div', 'tw'), it = h('table'), ith = h('thead'), itr = h('tr'); itr.appendChild(h('th', '', 'Item')); ms.forEach(function (m) { itr.appendChild(h('th', '', SHORT[m - 1])); }); ith.appendChild(itr); it.appendChild(ith); var itb = h('tbody');
    SECTIONS.forEach(function (sc) { var sr = h('tr', 'sec'); var sd = h('td', '', sc.title); sd.colSpan = ms.length + 1; sr.appendChild(sd); itb.appendChild(sr);
      sc.fields.forEach(function (f) { if (!ms.some(function (m) { return has(((state.data[state.fy] || {})[m] || {})[f.k]); })) return; var r = h('tr'); r.appendChild(h('td', '', f.l)); ms.forEach(function (m) { var x = ((state.data[state.fy] || {})[m] || {})[f.k]; r.appendChild(h('td', has(x) && num(x) < 0 ? 'neg' : '', has(x) ? fmt(num(x)) : '–')); }); itb.appendChild(r); }); });
    it.appendChild(itb); itw.appendChild(it); ic.appendChild(itw); v.appendChild(ic);
  }

  /* ---------- More view ---------- */
  function summaryText(m, useYtd) {
    var L = useYtd ? ytd(m) : calc(m), t = 'Datre MIS ' + (useYtd ? 'Apr to ' + SHORT[m - 1] : MONTHS[m - 1]) + ' ' + state.fy + ' (Rs. lakh)\n';
    [['net', 'Net sales'], ['contr', 'Contribution'], ['tfc', 'Fixed costs'], ['npo', 'Operating profit'], ['stor', 'Storage income'], ['pbt', 'PBT']].forEach(function (r) { t += r[1] + ': ' + fmt(L[r[0]]) + '\n'; });
    t += 'Production ' + fmt(L.prod) + ' MT, despatch ' + fmt(L.desp) + ' MT'; return t;
  }
  function share(text, title) {
    if (navigator.share) navigator.share({ title: title, text: text }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('Copied to clipboard'); }, function () { toast('Could not copy'); });
    else toast('Sharing is not available');
  }
  function renderMore() {
    var v = $('#v-more'); v.replaceChildren();
    var c1 = h('div', 'card'); var hd = h('div', 'hd'); hd.style.cursor = 'default'; hd.appendChild(h('h2', '', 'Share')); c1.appendChild(hd);
    var b1 = h('div', 'btns');
    var mk = function (cls, text, fn) { var b = h('button', 'btn ' + cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
    b1.appendChild(mk('', 'Share ' + SHORT[state.month - 1] + ' summary', function () { share(summaryText(state.month, false), 'Datre MIS'); }));
    b1.appendChild(mk('alt', 'Share year to date summary', function () { share(summaryText(state.month, true), 'Datre MIS year to date'); }));
    c1.appendChild(b1); v.appendChild(c1);
    var c2 = h('div', 'card'); var h2 = h('div', 'hd'); h2.style.cursor = 'default'; h2.appendChild(h('h2', '', 'Backup')); c2.appendChild(h2);
    var b2 = h('div', 'btns');
    b2.appendChild(mk('alt', 'Save backup file', function () {
      try { var blob = new Blob([JSON.stringify(state.data)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'datre-mis-backup-' + state.fy + '.json'; document.body.appendChild(a); a.click(); a.remove(); toast('Backup saved'); } catch (e) { toast('Could not save'); }
    }));
    var fi = document.createElement('input'); fi.type = 'file'; fi.accept = 'application/json,.json'; fi.hidden = true; fi.id = 'imp';
    fi.addEventListener('change', function () { var f = fi.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () { try { var o = JSON.parse(rd.result); if (typeof o !== 'object' || !o) throw 0; state.data = o; save(); buildInputs(); buildFY(); render(); toast('Backup loaded'); } catch (e) { toast('That file is not a valid backup'); } }; rd.readAsText(f); });
    b2.appendChild(fi); b2.appendChild(mk('alt', 'Load backup file', function () { fi.click(); }));
    c2.appendChild(b2); c2.appendChild(h('p', 'note pad', 'Figures stay on this phone only. Save a backup before clearing browser data.')); v.appendChild(c2);
    if (window.MIS_SEED) {
      var c5 = h('div', 'card'); var h5 = h('div', 'hd'); h5.style.cursor = 'default'; h5.appendChild(h('h2', '', 'Available data')); c5.appendChild(h5);
      var b5 = h('div', 'btns'), a5 = h('div');
      b5.appendChild(mk('alt', 'Reload the supplied figures', function () {
        a5.replaceChildren(); var cf = h('div', 'confirm'); cf.appendChild(h('span', '', 'Replace everything on this phone with the supplied figures?'));
        cf.appendChild(mk('danger', 'Yes, replace', function () { state.fy = window.MIS_SEED.fy; state.data = JSON.parse(JSON.stringify(window.MIS_SEED.data)); state.month = window.MIS_SEED.month; ms.value = state.month; buildFY(); save(); loadInputs(); render(); toast('Supplied figures loaded'); }));
        cf.appendChild(mk('alt', 'Cancel', function () { a5.replaceChildren(); })); a5.appendChild(cf);
      }));
      b5.appendChild(a5); c5.appendChild(b5); v.appendChild(c5);
    }
    var c3 = h('div', 'card'); var h3 = h('div', 'hd'); h3.style.cursor = 'default'; h3.appendChild(h('h2', '', 'Clear figures')); c3.appendChild(h3);
    var b3 = h('div', 'btns'); var area = h('div');
    b3.appendChild(mk('danger', 'Clear ' + MONTHS[state.month - 1] + ' figures', function () {
      area.replaceChildren(); var cf = h('div', 'confirm'); cf.appendChild(h('span', '', 'Clear all figures for ' + MONTHS[state.month - 1] + '?'));
      cf.appendChild(mk('danger', 'Yes, clear', function () { delete fyData()[state.month]; save(); loadInputs(); refresh(); area.replaceChildren(); toast('Cleared'); }));
      cf.appendChild(mk('alt', 'Cancel', function () { area.replaceChildren(); })); area.appendChild(cf);
    }));
    b3.appendChild(area); c3.appendChild(b3); v.appendChild(c3);
    var c4 = h('div', 'card'); var h4 = h('div', 'hd'); h4.style.cursor = 'default'; h4.appendChild(h('h2', '', 'How it works')); c4.appendChild(h4);
    var p = h('div', 'pad');
    ['Enter the factory PL figures, HO ledger items and adjustments for a month. The MIS is worked out with the same formulas as the HO Accounts Excel template.',
      'Opening work in progress and returned goods stock fill from the previous month closing.',
      'Sales ex GST is the actual despatch value plus the ready-to-despatch adjustment. GST is the rate on that amount.',
      'Contribution is net turnover less material, stock change, variable power and job work. PBT is after fixed costs, storage income, depreciation and interest.'].forEach(function (t) { p.appendChild(h('p', 'note', t)); });
    c4.appendChild(p); v.appendChild(c4);
  }


  /* ---------- Data tab: key outputs and cost-sheet contribution, all years ---------- */
  var MEASURES = [['net_sales', 'Net sales (Rs. lakh)'], ['pbt', 'PBT (Rs. lakh)'], ['npo', 'Net profit from operations (Rs. lakh)'], ['storage', 'Storage facility income (Rs. lakh)'], ['production', 'Production (MT)'], ['despatch', 'Despatch (MT)'], ['rejection', 'In-house rejections (MT)'], ['collections', 'Collections incl GST (Rs. lakh)'], ['contribution', 'Contribution, ledger (Rs. lakh)']];
  var CURMAP = { net_sales: 'net', pbt: 'pbt', npo: 'npo', storage: 'stor', production: 'prod', despatch: 'desp', rejection: 'rej', collections: 'coll', contribution: 'contr' };
  var PERIODS = [['fy', 'Full year'], ['q1', 'Q1 (Apr to Jun)'], ['q2', 'Q2 (Jul to Sep)'], ['q3', 'Q3 (Oct to Dec)'], ['q4', 'Q4 (Jan to Mar)']].concat(MONTHS.map(function (n, i) { return ['m' + (i + 1), n]; }));
  var HIDX = { fy: 10, q1: 3, q2: 7, q3: 8, q4: 9, m1: 0, m2: 1, m3: 2, m4: 4, m5: 5, m6: 6 };
  function pMonths(p) { if (p === 'fy') return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]; if (p.charAt(0) === 'q') { var q = +p.slice(1); return [q * 3 - 2, q * 3 - 1, q * 3]; } return [+p.slice(1)]; }
  function mval(fy, meas, p) {
    if (fyHasEntries(fy)) { var tot = 0, n = 0; pMonths(p).forEach(function (m) { if (hasMonth(fy, m, meas)) { tot += calc(m, fy)[CURMAP[meas]]; n++; } }); return n ? tot : null; }
    var y = HIST.years[fy]; if (!y || !y[meas]) return null; var i = HIDX[p]; var v = i === undefined ? null : y[meas][i]; if (i === undefined) { var mm = /^m(\d+)$/.exec(p); if (mm && y.x && y.x[meas] && y.x[meas][mm[1]] !== undefined) v = y.x[meas][mm[1]]; } return v === undefined ? null : v;
  }
  var STATIN = { production: 'prod', despatch: 'desp', rejection: 'rej', collections: 'coll' };
  function hasMonth(fy, m, meas) { var d = (state.data[fy] || {})[m]; return !!(d && hasData(d) && (!meas || !STATIN[meas] || has(d[STATIN[meas]]))); }
  function partialFY(fy, p, meas) { return fyHasEntries(fy) && pMonths(p).some(function (m) { return !hasMonth(fy, m, meas); }); }
  function lfl(fy, prevFy, meas, p) {
    if (!partialFY(fy, p, meas)) return { prev: mval(prevFy, meas, p), label: prevFy };
    var cov = pMonths(p).filter(function (m) { return hasMonth(fy, m, meas); }), qs = [];
    var mt = 0, mok = cov.length > 0; cov.forEach(function (m) { var x = mval(prevFy, meas, 'm' + m); if (x === null) mok = false; else mt += x; });
    if (mok) return { prev: mt, label: prevFy + ' same months' };
    for (var q = 1; q <= 4; q++) { var qm = [q * 3 - 2, q * 3 - 1, q * 3]; if (qm.every(function (m) { return cov.indexOf(m) >= 0; })) qs.push(q); }
    var inQ = cov.every(function (m) { return qs.indexOf(Math.ceil(m / 3)) >= 0; });
    if (!qs.length || !inQ) return { prev: null, label: prevFy };
    var tot = 0; for (var i = 0; i < qs.length; i++) { var x = mval(prevFy, meas, 'q' + qs[i]); if (x === null) return { prev: null, label: prevFy }; tot += x; }
    return { prev: tot, label: prevFy + ' same quarters (Q' + qs[0] + (qs.length > 1 ? ' to Q' + qs[qs.length - 1] : '') + ')' };
  }
  var HCOLS = [['m1', 'Apr'], ['m2', 'May'], ['m3', 'Jun'], ['q1', 'Q1'], ['m4', 'Jul'], ['m5', 'Aug'], ['m6', 'Sep'], ['q2', 'Q2'], ['q3', 'Q3'], ['q4', 'Q4'], ['fy', 'Total']];
  function histTable(fy) {
    var c = card2('Month by month, ' + fy, fyHasEntries(fy) ? 'From the figures entered. Rs. lakh or MT' : 'Published MIS comparison. Rs. lakh or MT');
    var tw = h('div', 'tw'), t = h('table'), th = h('thead'), tr = h('tr'); tr.appendChild(h('th', '', 'Key output')); HCOLS.forEach(function (x) { tr.appendChild(h('th', '', x[1])); }); th.appendChild(tr); t.appendChild(th); var tb = h('tbody');
    MEASURES.forEach(function (m) { var row = h('tr'); row.appendChild(h('td', '', m[1].replace(/ \(.*\)$/, ''))); HCOLS.forEach(function (x) { var q = mval(fy, m[0], x[0]); row.appendChild(h('td', q !== null && q < -0.005 ? 'neg' : (x[0].charAt(0) !== 'm' ? 'sum' : ''), q === null ? 'n/a' : fmt(q))); }); tb.appendChild(row); });
    t.appendChild(tb); tw.appendChild(t); c._p.appendChild(tw); return c;
  }
  var CSLAB = { wt: 'Weight per casting (kg)', pn: 'Pouring (Nos)', t: 'Pouring (MT)', rn: 'In-house rejections (Nos)', dn: 'Destruct tests (Nos)', y: 'Effective yield %', mr: 'Melting raw material Rs/kg', rf: 'Melting refractories etc Rs/kg', ml: 'MLD material Rs/kg', ft: 'FTL material Rs/kg', cp: 'Component Rs/kg', ip: 'Inspection material Rs/kg', sp: 'Special material Rs/kg', pk: 'Packing and painting Rs/kg', tm: 'Total material Rs/kg', od: 'Other direct expenses Rs/kg', lb: 'Labour Rs/kg', pw: 'Power (variable) Rs/kg', tv: 'Total variable cost Rs/kg', sl: 'Effective sale price Rs/kg', ck: 'Contribution Rs/kg', k: 'Contribution Rs lakh', rl: 'Rejection loss Rs lakh', dl: 'Destruct test loss Rs lakh', l: 'Loss of contribution Rs lakh' };
  var csQ = '', csSort = 'k', csLim = 25;
  function renderCSList(box, rows, summ) {
    var q = csQ.trim().toLowerCase(), list = rows.filter(function (r) { return !q || (r.p + ' ' + r.c).toLowerCase().indexOf(q) >= 0; });
    var key = csSort;
    list = list.slice().sort(function (a, b) { var x = a[key], y2 = b[key]; if (key === 'p') return String(x).localeCompare(String(y2)); if (key === 'm') return (a.f + ('0' + a.m).slice(-2)).localeCompare(b.f + ('0' + b.m).slice(-2)); if (key === 'rk') { x = a.t ? a.k * 100 / a.t : 0; y2 = b.t ? b.k * 100 / b.t : 0; } return y2 - x; });
    var tk = 0, tt = 0; list.forEach(function (r) { tk += r.k; tt += r.t; });
    summ.textContent = list.length + ' rows, ' + fmt(tt) + ' MT, contribution ' + fmt(tk) + ' Rs. lakh';
    box.replaceChildren();
    list.slice(0, csLim).forEach(function (r) {
      var it = h('div', 'csr'); it.tabIndex = 0; it.setAttribute('role', 'button'); it.setAttribute('aria-expanded', 'false');
      var top = h('div', 'csr-top'); var l = h('div'); l.appendChild(h('div', 'csr-p', r.p)); l.appendChild(h('div', 'csr-s', r.c + ' · ' + r.f + ' · ' + MONTHS[r.m - 1])); top.appendChild(l);
      var rt = h('div', 'csr-v' + (r.k < 0 ? ' neg' : '')); rt.appendChild(h('b', '', fmt(r.k))); rt.appendChild(h('span', '', fmt(r.t) + ' MT' + (r.t ? ' · ' + fmt(r.k * 100 / r.t) + '/kg' : ''))); top.appendChild(rt); it.appendChild(top);
      var det = h('div', 'csr-d'); det.hidden = true; Object.keys(CSLAB).forEach(function (k) { if (r[k] === undefined) return; var d = h('div'); d.appendChild(h('span', '', CSLAB[k])); d.appendChild(h('b', '', fmt(r[k]))); det.appendChild(d); }); it.appendChild(det);
      var tg = function () { det.hidden = !det.hidden; it.setAttribute('aria-expanded', det.hidden ? 'false' : 'true'); };
      it.addEventListener('click', tg); it.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tg(); } });
      box.appendChild(it);
    });
    if (list.length > csLim) { var mb = h('button', 'btn alt', 'Show ' + Math.min(25, list.length - csLim) + ' more'); mb.type = 'button'; mb.style.marginTop = '.6rem'; mb.addEventListener('click', function () { csLim += 25; renderCSList(box, rows, summ); }); box.appendChild(mb); }
    if (!list.length) box.appendChild(h('div', 'empty', 'No cost-sheet rows match'));
  }
  function fyList() { return allFYs().filter(function (y) { return HIST.years[y] || fyHasEntries(y); }); }
  var YC = ['--y1', '--y2', '--y3', '--y4'];
  function ycol(i, n) { return 'var(' + YC[Math.max(0, 4 - n) + i] + ')'; }
  function sel2(id, label, opts, val, fn, redraw) { var l = h('label', 'dd', label), s2 = document.createElement('select'); s2.id = id; opts.forEach(function (o) { s2.appendChild(new Option(o[1], o[0])); }); s2.value = val; s2.addEventListener('change', function () { fn(s2.value); save(); (redraw || renderData)(); }); l.appendChild(s2); return l; }
  function readoutBox() { var r = h('div', 'readout', 'Tap a bar.'); return r; }
  function tapRead(box, title, rows) { box.replaceChildren(); box.appendChild(h('b', '', title)); rows.forEach(function (x) { var d = h('div', 'r'); var l = h('span'); if (x.c) { var i = h('i'); i.style.background = x.c; l.appendChild(i); } l.appendChild(document.createTextNode(x.n)); d.appendChild(l); d.appendChild(h('span', '', x.v)); box.appendChild(d); }); }
  function gbars(host, box, cats, series) {
    var NS = 'http://www.w3.org/2000/svg', w = Math.max(240, host.clientWidth || 320), hg = 210, svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 ' + w + ' ' + hg); svg.style.width = '100%'; svg.style.display = 'block'; host.appendChild(svg);
    var all = []; series.forEach(function (x) { x.v.forEach(function (q) { if (q !== null) all.push(q); }); });
    if (!all.length) { host.appendChild(h('div', 'empty', 'No figures for this selection')); svg.remove(); return; }
    var lo = Math.min(0, Math.min.apply(null, all)), hi = Math.max(0, Math.max.apply(null, all)) || 1, y = function (q) { return 10 + (hi - q) / (hi - lo || 1) * (hg - 36); };
    var ml = 56, band = (w - ml - 4) / cats.length, inner = band * 0.8, bw = inner / series.length - 1.5;
    var mk = function (tag, at, tx) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); if (tx !== undefined) e.textContent = tx; svg.appendChild(e); return e; };
    var z = mk('line', { x1: ml, x2: w - 4, y1: y(0), y2: y(0) }); z.style.stroke = 'var(--muted)';
    var top = mk('text', { x: ml - 5, y: y(hi) + 4, 'text-anchor': 'end', 'font-size': 10.5 }, Math.round(hi).toLocaleString('en-IN')); top.style.fill = 'var(--muted)';
    cats.forEach(function (c, ci) {
      var x0 = ml + ci * band + (band - inner) / 2;
      series.forEach(function (sr, si) { var q = sr.v[ci]; if (q === null) return; var r = mk('rect', { x: x0 + si * (bw + 1.5), y: Math.min(y(q), y(0)), width: Math.max(2, bw), height: Math.max(1.5, Math.abs(y(q) - y(0))), rx: 3 }); r.style.fill = sr.c; });
      var t = mk('text', { x: ml + ci * band + band / 2, y: hg - 8, 'text-anchor': 'middle', 'font-size': 10.5 }, c); t.style.fill = 'var(--muted)';
      var hit = mk('rect', { x: ml + ci * band, y: 0, width: band, height: hg - 18, fill: 'transparent' });
      hit.addEventListener('pointerdown', function () { tapRead(box, c, series.map(function (sr) { return { c: sr.c, n: sr.n, v: sr.v[ci] === null ? 'n/a' : fmt(sr.v[ci]) }; })); });
    });
  }
  function legendY(box, items) { var l = h('div', 'leg'); items.forEach(function (it) { var s3 = h('span'); var i = h('i'); i.style.background = it.c; s3.appendChild(i); s3.appendChild(document.createTextNode(it.n)); l.appendChild(s3); }); return l; }
  function card2(title, sub) { var c = h('section', 'card'); var hd = h('div', 'hd'); hd.style.cursor = 'default'; var l = h('div'); l.appendChild(h('h2', '', title)); if (sub) l.appendChild(h('div', 'sub', sub)); hd.appendChild(l); c.appendChild(hd); var p = h('div', 'pad'); c.appendChild(p); c._p = p; return c; }
  function pct1(a, b) { return b ? ((a - b) / Math.abs(b)) * 100 : null; }

  var PCOMP = [['ck', 'Contribution'], ['tm', 'Total material cost'], ['mr', 'Melting raw material'], ['rf', 'Melting refractories'], ['ml', 'Mould material'], ['ft', 'FTL material'], ['cp', 'Component'], ['ip', 'Inspection material'], ['sp', 'Special material'], ['pk', 'Packing and painting'], ['od', 'Other direct expenses'], ['lb', 'Labour'], ['pw', 'Power (variable)'], ['tv', 'Total variable cost']];
  var IMEAS = [['k', 'Contribution (Rs. lakh)'], ['t', 'Pouring (MT)'], ['ckg', 'Contribution (Rs per kg)'], ['l', 'Loss from rejections (Rs. lakh)'], ['sl', 'Sale price (Rs per kg)'], ['tv', 'Variable cost (Rs per kg)'], ['y', 'Yield (%)'], ['rn', 'Rejections (nos)']].concat(PCOMP.map(function (c) { return ['p:' + c[0], c[1] + ' (% of sale price)']; }));
  var itemsMore = false;
  function iAgg(rows, m) {
    if (!rows.length) return null;
    var s1 = 0, t = 0, w = 0, i;
    if (m.indexOf('p:') === 0) { var f = m.slice(2), a = 0, b = 0; for (i = 0; i < rows.length; i++) { var tt = rows[i].t || 0, x = rows[i][f]; if (x === null || x === undefined) continue; a += x * tt; b += (rows[i].sl || 0) * tt; } return b ? a / b * 100 : null; }
    if (m === 'k' || m === 't' || m === 'l' || m === 'rn') { for (i = 0; i < rows.length; i++) s1 += rows[i][m] || 0; return s1; }
    if (m === 'ckg') { var k = 0; for (i = 0; i < rows.length; i++) { k += rows[i].k || 0; t += rows[i].t || 0; } return t ? k * 100 / t : null; }
    for (i = 0; i < rows.length; i++) { var q = rows[i][m]; if (q === null || q === undefined) continue; var wt = rows[i].t || 0; s1 += q * wt; w += wt; }
    return w ? s1 / w : null;
  }
  function renderItems(v) {
    var rows = HIST.contrib; if (!rows.length) { v.appendChild(h('div', 'card empty', 'No cost-sheet data loaded.')); return; }
    var fyc = Array.from(new Set(rows.map(function (r) { return r.f; }))).sort(), last = fyc[fyc.length - 1], lastM = 0;
    rows.forEach(function (r) { if (r.f === last && r.m > lastM) lastM = r.m; });
    var totC = {}; rows.forEach(function (r) { totC[r.c] = (totC[r.c] || 0) + (r.k || 0); });
    var custs = Object.keys(totC).sort(function (a, b) { return totC[b] - totC[a]; });
    if (custs.indexOf(state.ic) < 0) { state.ic = custs[0]; state.ii = ''; }
    var mm = IMEAS.map(function (x) { return x[0]; }); if (mm.indexOf(state.im) < 0) state.im = 'k';
    var ytdN = MONTHS[lastM - 1] ? 'Apr to ' + MONTHS[lastM - 1] + ', every year' : 'Same months, every year';
    var POPT = [['ytd', ytdN]].concat(PERIODS);
    if (!POPT.some(function (p) { return p[0] === state.ip; })) state.ip = 'ytd';
    var months = state.ip === 'ytd' ? pMonths('fy').filter(function (m) { return m <= lastM; }) : pMonths(state.ip);
    var cr = rows.filter(function (r) { return r.c === state.ic && months.indexOf(r.m) >= 0; });
    var itemTot = {}; rows.forEach(function (r) { if (r.c === state.ic) itemTot[r.p] = (itemTot[r.p] || 0) + (r.k || 0); });
    var items = Object.keys(itemTot).sort(function (a, b) { return itemTot[b] - itemTot[a]; });
    if (state.ii && items.indexOf(state.ii) < 0) state.ii = '';
    var redraw = function () { itemsMore = false; renderData(); };
    var fc = h('section', 'card'), fp = h('div', 'pad'); fp.style.paddingTop = '14px'; fp.style.display = 'grid'; fp.style.gap = '.6rem';
    fp.appendChild(sel2('i-cust', 'Customer', custs.map(function (c) { return [c, c]; }), state.ic, function (x) { state.ic = x; state.ii = ''; }, redraw));
    var ig = {}; rows.forEach(function (r) { var o = ig[r.c] || (ig[r.c] = {}); o[r.p] = (o[r.p] || 0) + (r.k || 0); });
    var il = h('label', 'dd', 'Item, grouped by customer (' + items.length + ' for ' + state.ic + ')'), isel = document.createElement('select'); isel.id = 'i-item';
    isel.appendChild(new Option('All items of ' + state.ic, ''));
    custs.forEach(function (c) { var og = document.createElement('optgroup'); og.label = c; Object.keys(ig[c]).sort(function (x, y) { return ig[c][y] - ig[c][x]; }).forEach(function (p) { og.appendChild(new Option(p + '  (' + fmt(ig[c][p]) + ')', c + '||' + p)); }); isel.appendChild(og); });
    isel.value = state.ii ? state.ic + '||' + state.ii : '';
    isel.addEventListener('change', function () { var x = isel.value; if (!x) state.ii = ''; else { var i2 = x.indexOf('||'); state.ic = x.slice(0, i2); state.ii = x.slice(i2 + 2); } save(); redraw(); });
    il.appendChild(isel); fp.appendChild(il); fp.appendChild(h('p', 'note', 'Item list shows total contribution (Rs. lakh, all years) in brackets. Pick any item: its customer is selected too.'));
    fp.appendChild(sel2('i-meas', 'Show', IMEAS, state.im, function (x) { state.im = x; }, redraw));
    fp.appendChild(sel2('i-per', 'Period', POPT, state.ip, function (x) { state.ip = x; }, redraw));
    var rb = h('button', 'btn alt', 'Reset'); rb.type = 'button'; rb.addEventListener('click', function () { state.ic = custs[0]; state.ii = ''; state.im = 'k'; state.ip = 'ytd'; save(); redraw(); }); fp.appendChild(rb);
    fc.appendChild(fp); v.appendChild(fc);

    var mname = IMEAS.filter(function (x) { return x[0] === state.im; })[0][1], pname = POPT.filter(function (p) { return p[0] === state.ip; })[0][1];
    var part = months.some(function (m) { return m > lastM; });
    var sel = state.ii ? state.ic + ', ' + state.ii : state.ic + ', all items';
    var yv = function (y, item, meas) { return iAgg(cr.filter(function (r) { return r.f === y && (!item || r.p === item); }), meas || state.im); };
    var catl = fyc.map(function (y) { return y === last && part ? y + '*' : y; });

    var c1 = card2(mname + ' by year', sel + ', ' + pname); var hb = h('div', 'chart'), bx = readoutBox(); c1._p.appendChild(hb); c1._p.appendChild(bx); v.appendChild(c1);
    gbars(hb, bx, catl, [{ n: state.ii || state.ic, c: 'var(--c1)', v: fyc.map(function (y) { return yv(y, state.ii); }) }]);
    if (part) c1._p.appendChild(h('p', 'note', '* Part year: only the months entered so far.'));

    var c2 = card2('Items by year', state.ic + ', ' + mname + ', ' + pname + '. Tap a row to pick that item.');
    var tw = h('div', 'tw'), t = h('table'), th = h('thead'), tr = h('tr'); tr.appendChild(h('th', '', 'Item')); catl.forEach(function (y) { tr.appendChild(h('th', '', y)); }); th.appendChild(tr); t.appendChild(th);
    var tb = h('tbody'), act = items.filter(function (p) { return cr.some(function (r) { return r.p === p; }); }), lim = itemsMore ? act.length : 20;
    var trow = h('tr', 'tot'); trow.appendChild(h('td', '', 'All items')); fyc.forEach(function (y) { var q = yv(y, ''); trow.appendChild(h('td', q !== null && q < -0.005 ? 'neg' : '', q === null ? '-' : fmt(q))); }); tb.appendChild(trow);
    act.slice(0, lim).forEach(function (p) {
      var row = h('tr', p === state.ii ? 'tot' : ''); row.style.cursor = 'pointer'; row.appendChild(h('td', '', p));
      fyc.forEach(function (y) { var q = yv(y, p); row.appendChild(h('td', q !== null && q < -0.005 ? 'neg' : '', q === null ? '-' : fmt(q))); });
      row.addEventListener('click', function () { state.ii = p === state.ii ? '' : p; save(); itemsMore = false; renderData(); window.scrollTo(0, 0); });
      tb.appendChild(row);
    });
    t.appendChild(tb); tw.appendChild(t); c2._p.appendChild(tw);
    if (act.length > lim) { var mb = h('button', 'btn alt', 'Show all ' + act.length + ' items'); mb.type = 'button'; mb.addEventListener('click', function () { itemsMore = true; renderData(); }); c2._p.appendChild(mb); }
    if (!act.length) c2._p.appendChild(h('p', 'note', 'No items for this customer in the chosen period.'));
    v.appendChild(c2);

    var yrs = fyc.filter(function (y) { return cr.some(function (r) { return r.f === y; }); }); if (!yrs.length) yrs = fyc;
    if (yrs.indexOf(state.iy) < 0) state.iy = yrs[yrs.length - 1];
    var c4 = card2('Cost check points by item, % of sale price', state.ic + ', ' + pname + '. All items, one year at a time. Tap a row to pick that item.');
    c4._p.appendChild(sel2('i-yr', 'Year', yrs.map(function (y) { return [y, y]; }), state.iy, function (x) { state.iy = x; }, function () { renderData(); }));
    var tw4 = h('div', 'tw'), t4 = h('table'), th4 = h('thead'), tr4 = h('tr'); tr4.appendChild(h('th', '', 'Item')); PCOMP.forEach(function (c) { tr4.appendChild(h('th', '', c[1])); }); th4.appendChild(tr4); t4.appendChild(th4); var tb4 = h('tbody');
    var yrRows = cr.filter(function (r) { return r.f === state.iy; });
    var pr = function (label, rws, cls, p) { var row = h('tr', cls); row.appendChild(h('td', '', label)); PCOMP.forEach(function (c) { var q = iAgg(rws, 'p:' + c[0]); row.appendChild(h('td', q !== null && q < -0.005 && c[0] === 'ck' ? 'neg' : '', q === null ? '-' : q.toFixed(1))); }); if (p) { row.style.cursor = 'pointer'; row.addEventListener('click', function () { state.ii = p === state.ii ? '' : p; save(); itemsMore = false; renderData(); window.scrollTo(0, 0); }); } tb4.appendChild(row); };
    pr('All items', yrRows, 'tot');
    var act4 = items.filter(function (p) { return yrRows.some(function (r) { return r.p === p; }); });
    act4.slice(0, lim).forEach(function (p) { pr(p, yrRows.filter(function (r) { return r.p === p; }), p === state.ii ? 'tot' : '', p); });
    t4.appendChild(tb4); tw4.appendChild(t4); c4._p.appendChild(tw4);
    if (act4.length > lim) { var mb4 = h('button', 'btn alt', 'Show all ' + act4.length + ' items'); mb4.type = 'button'; mb4.addEventListener('click', function () { itemsMore = true; renderData(); }); c4._p.appendChild(mb4); }
    if (!act4.length) c4._p.appendChild(h('p', 'note', 'No items for this customer in ' + state.iy + ' for the chosen period.'));
    c4._p.appendChild(h('p', 'note', 'Each cost line is shown as a percentage of the effective sale price (weighted by tonnage). Contribution = sale price less total variable cost. The cost sheet has no job work, repair, admin or depreciation lines, so those check points cannot be split by item.'));
    v.appendChild(c4);

    if (state.ii) {
      var c3 = card2(state.ii, state.ic + ', all figures by year, ' + pname); var tw3 = h('div', 'tw'), t3 = h('table'), th3 = h('thead'), tr3 = h('tr'); tr3.appendChild(h('th', '', 'Figure')); catl.forEach(function (y) { tr3.appendChild(h('th', '', y)); }); th3.appendChild(tr3); t3.appendChild(th3); var tb3 = h('tbody');
      IMEAS.forEach(function (m) { var row = h('tr', m[0] === state.im ? 'tot' : ''); row.appendChild(h('td', '', m[1])); fyc.forEach(function (y) { var q = yv(y, state.ii, m[0]); row.appendChild(h('td', q !== null && q < -0.005 ? 'neg' : '', q === null ? '-' : fmt(q))); }); tb3.appendChild(row); });
      t3.appendChild(tb3); tw3.appendChild(t3); c3._p.appendChild(tw3); v.appendChild(c3);
    }
  }

  /* ---------- growth: nominal and real ---------- */
  var GYEARS = ['2020-21', '2021-22', '2022-23', '2023-24', '2024-25', '2025-26', '2026-27'];
  var INFL_DEF = { '2021-22': 13.0, '2022-23': 9.4, '2023-24': -0.7, '2024-25': 2.3, '2025-26': 0.3, '2026-27': 0 };
  function inflOf(y) { var x = state.gi && state.gi[y]; return x !== undefined && x !== '' && !isNaN(+x) ? +x : (INFL_DEF[y] || 0); }
  function priceIdx() { var P = {}, prev = 100; GYEARS.forEach(function (y, i) { P[y] = i === 0 ? 100 : prev * (1 + inflOf(y) / 100); prev = P[y]; }); return P; }
  function fyIdx(f) { var n = +f.slice(2); return GYEARS.indexOf((n - 1) + '-' + String(n).slice(2)); }
  function gSeries() {
    var fl = fyList().filter(fyHasEntries), cur = fl.length ? fl[fl.length - 1] : null, S = [], i;
    var pdf = function (id, label, arr, curv) { var o = { id: id, label: label, vol: false, v: {}, part: {} }; COST.fy.forEach(function (f, k) { var yi = fyIdx(f); if (yi >= 0 && arr[k] !== null && arr[k] !== undefined) o.v[GYEARS[yi]] = arr[k]; }); if (cur && curv !== null) { o.v[cur] = curv; o.part[cur] = true; } S.push(o); };
    var T = null, n = 0, fac = 1;
    if (cur) { T = {}; ['mat', 'stk', 'sal', 'powv', 'powf', 'job', 'rep', 'net', 'stor', 'pbt'].forEach(function (k) { T[k] = 0; }); for (var m = 1; m <= 12; m++) { if (hasMonth(cur, m)) { var L = calc(m, cur); for (var k in T) T[k] += L[k]; n++; } } fac = n ? 12 / n : 1; if (!n) T = null; }
    var A = function (x) { return T ? x * fac : null; };
    if (COST) {
      var rowAmt = function (k) { var r = COST.rows.filter(function (x) { return x.k === k; })[0]; return r && r.amt ? r.amt : null; };
      pdf('rev', 'Revenue (financial_data PDF)', COST.revenue, T ? A(T.net + T.stor) : null);
      [['rm', T ? A(T.mat + T.stk) : null], ['emp', T ? A(T.sal) : null], ['power', T ? A(T.powv + T.powf) : null], ['job', T ? A(T.job) : null], ['rmaint', T ? A(T.rep) : null], ['labour', T ? A(T.sal + T.job) : null], ['contrib', T ? A(T.net - (T.mat + T.stk) - (T.powv + T.powf)) : null], ['net', T ? A(T.pbt) : null]].forEach(function (p) { var r = COST.rows.filter(function (x) { return x.k === p[0]; })[0], a = rowAmt(p[0]); if (r && a) pdf(p[0], r.label + (p[0] === 'net' ? ' (net profit)' : ''), a, p[1]); });
    }
    MEASURES.forEach(function (ms) {
      var k = ms[0]; if (k === 'contribution') return; var vol = k === 'production' || k === 'despatch' || k === 'rejection';
      var o = { id: 'h:' + k, label: ms[1], vol: vol, v: {}, part: {} };
      Object.keys(HIST.years).forEach(function (y) { var yy = HIST.years[y]; if (yy && yy[k] && yy[k][10] !== null && yy[k][10] !== undefined) o.v[y] = yy[k][10]; });
      if (cur) { var c = 0, tot = 0; for (var m2 = 1; m2 <= 12; m2++) if (hasMonth(cur, m2, k)) { tot += calc(m2, cur)[CURMAP[k]]; c++; } if (c) { o.v[cur] = tot * 12 / c; o.part[cur] = true; } }
      if (Object.keys(o.v).length) S.push(o);
    });
    return { S: S, cur: cur, n: n };
  }
  function gcell(a, b) { if (a === null || a === undefined || b === null || b === undefined) return ['n/a', '']; if (b <= 0) return ['n/m', '']; var g = (a / b - 1) * 100; return [(g > 0 ? '+' : '') + g.toFixed(1) + '%', g < -0.05 ? 'neg' : '']; }
  function renderGrowth(v) {
    if (!COST && !HIST.years) { v.appendChild(h('div', 'card empty', 'No indicator data loaded.')); return; }
    var G = gSeries(), P = priceIdx(), S = G.S, base = '2020-21';
    var real = function (o, y) { var x = o.v[y]; return x === undefined ? null : (o.vol ? x : x / P[y] * 100); };
    var nom = function (o, y) { var x = o.v[y]; return x === undefined ? null : x; };
    var fc = h('section', 'card'), fp = h('div', 'pad'); fp.style.paddingTop = '14px'; fp.style.display = 'grid'; fp.style.gap = '.6rem';
    fp.appendChild(sel2('g-ind', 'Key indicator', [['all', 'All indicators']].concat(S.map(function (o) { return [o.id, o.label]; })), state.gk, function (x) { state.gk = x; }, function () { renderData(); }));
    var gy = GYEARS.slice(1); if (gy.indexOf(state.gy) < 0) state.gy = '2025-26';
    fp.appendChild(sel2('g-year', 'Year compared', gy.map(function (y) { return [y, y + (y === G.cur ? ' (annualised, ' + G.n + ' months)' : '')]; }), state.gy, function (x) { state.gy = x; }, function () { renderData(); }));
    fp.appendChild(h('p', 'note', 'Nominal growth is in current rupees. Real growth removes price inflation using the deflator below, so it is growth in volume terms. Base year is 2020-21. Volumes in MT are not deflated.'));
    fc.appendChild(fp); v.appendChild(fc);
    var y = state.gy, yi = GYEARS.indexOf(y), py = GYEARS[yi - 1];
    var c1 = card2('Growth, ' + y, 'Over ' + py + ' and over the base year ' + base);
    var tw = h('div', 'tw'), t = h('table'), th = h('thead'), tr = h('tr');
    ['Indicator', y + ' value', 'Nominal vs ' + py, 'Real vs ' + py, 'Nominal vs ' + base, 'Real vs ' + base].forEach(function (x) { tr.appendChild(h('th', '', x)); }); th.appendChild(tr); t.appendChild(th); var tb = h('tbody');
    S.filter(function (o) { return state.gk === 'all' || o.id === state.gk; }).forEach(function (o) {
      var row = h('tr'); if (state.gk === 'all') { row.style.cursor = 'pointer'; row.addEventListener('click', function () { state.gk = o.id; save(); renderData(); window.scrollTo(0, 0); }); }
      row.appendChild(h('td', '', o.label + (o.vol ? ' (volume)' : ''))); var cur = nom(o, y); row.appendChild(h('td', '', cur === null ? 'n/a' : fmt(cur) + (o.part[y] ? '*' : '')));
      [[nom(o, y), nom(o, py)], [real(o, y), real(o, py)], [nom(o, y), nom(o, base)], [real(o, y), real(o, base)]].forEach(function (pr) { var c = gcell(pr[0], pr[1]); row.appendChild(h('td', c[1], c[0])); });
      tb.appendChild(row);
    });
    t.appendChild(tb); tw.appendChild(t); c1._p.appendChild(tw);
    c1._p.appendChild(h('p', 'note', 'n/a: no figure for one of the years (the published key figures start in 2023-24; cost lines from the PDF start in 2020-21). n/m: not meaningful because the comparison year is zero or a loss.' + (y === G.cur ? ' * ' + y + ' is annualised from the ' + G.n + ' months entered (scaled by 12/' + G.n + ').' : '')));
    v.appendChild(c1);

    if (state.gk !== 'all') {
      var o = S.filter(function (x) { return x.id === state.gk; })[0];
      if (o) {
        var yrs = GYEARS.filter(function (z) { return o.v[z] !== undefined; });
        var c2 = card2(o.label, 'Year by year: nominal and real growth'); var tw2 = h('div', 'tw'), t2 = h('table'), th2 = h('thead'), tr2 = h('tr');
        ['Year', 'Value', o.vol ? 'Volume' : 'In ' + base + ' prices', 'Nominal YoY', 'Real YoY', 'Nominal vs ' + base, 'Real vs ' + base].forEach(function (x) { tr2.appendChild(h('th', '', x)); }); th2.appendChild(tr2); t2.appendChild(th2); var tb2 = h('tbody');
        yrs.forEach(function (z) { var zi = GYEARS.indexOf(z), pz = GYEARS[zi - 1], row = h('tr', z === y ? 'tot' : ''); row.appendChild(h('td', '', z + (o.part[z] ? '*' : ''))); row.appendChild(h('td', '', fmt(o.v[z]))); row.appendChild(h('td', '', fmt(real(o, z))));
          [[nom(o, z), pz ? nom(o, pz) : null], [real(o, z), pz ? real(o, pz) : null], [nom(o, z), nom(o, base)], [real(o, z), real(o, base)]].forEach(function (pr, k) { var c = (k >= 2 && z === base) ? ['base', ''] : gcell(pr[0], pr[1]); row.appendChild(h('td', c[1], c[0])); }); tb2.appendChild(row); });
        t2.appendChild(tb2); tw2.appendChild(t2); c2._p.appendChild(tw2);
        var gy2 = yrs.filter(function (z) { var zi = GYEARS.indexOf(z); return zi > 0 && o.v[GYEARS[zi - 1]] !== undefined; });
        if (gy2.length) {
          var pc = function (a, b) { return b === null || a === null || b <= 0 ? null : (a / b - 1) * 100; };
          var hb = h('div', 'chart'), bx = readoutBox(); c2._p.appendChild(legendY(null, [{ n: 'Nominal growth, % on previous year', c: 'var(--c1)' }, { n: 'Real growth', c: 'var(--c2)' }])); c2._p.appendChild(hb); c2._p.appendChild(bx);
          gbars(hb, bx, gy2.map(function (z) { return z.slice(2); }), [{ n: 'Nominal', c: 'var(--c1)', v: gy2.map(function (z) { var pz = GYEARS[GYEARS.indexOf(z) - 1]; return pc(nom(o, z), nom(o, pz)); }) }, { n: 'Real', c: 'var(--c2)', v: gy2.map(function (z) { var pz = GYEARS[GYEARS.indexOf(z) - 1]; return pc(real(o, z), real(o, pz)); }) }]);
        }
        v.appendChild(c2);
      }
    }

    var c3 = card2('Price deflator', 'Year-on-year inflation used to get real growth. Edit and tap away to update.');
    var tw3 = h('div', 'tw'), t3 = h('table'), th3 = h('thead'), tr3 = h('tr'); ['Year', 'Inflation % (edit)', 'Price index (2020-21 = 100)'].forEach(function (x) { tr3.appendChild(h('th', '', x)); }); th3.appendChild(tr3); t3.appendChild(th3); var tb3 = h('tbody');
    GYEARS.forEach(function (z) { var row = h('tr'); row.appendChild(h('td', '', z)); var td = h('td'); if (z === base) td.textContent = 'base'; else { var inp = document.createElement('input'); inp.type = 'text'; inp.inputMode = 'decimal'; inp.value = String(inflOf(z)); inp.style.width = '5.5rem'; inp.setAttribute('aria-label', 'Inflation percent ' + z); inp.addEventListener('change', function () { var x = inp.value.replace(/[^0-9.\-]/g, ''); if (!state.gi) state.gi = {}; if (x === '' || isNaN(+x)) delete state.gi[z]; else state.gi[z] = x; save(); renderData(); }); td.appendChild(inp); } row.appendChild(td); row.appendChild(h('td', '', P[z].toFixed(1))); tb3.appendChild(row); });
    t3.appendChild(tb3); tw3.appendChild(t3); c3._p.appendChild(tw3);
    c3._p.appendChild(h('p', 'note', 'Placeholders: these are approximate annual-average WPI (all commodities) changes, entered from memory and public monthly releases, and 2026-27 is set to 0. Please replace them with the figures you prefer (for example a metal-castings or steel price index). Changing them updates every real figure.'));
    var rb = h('button', 'btn alt', 'Reset to placeholders'); rb.type = 'button'; rb.addEventListener('click', function () { state.gi = {}; save(); renderData(); }); c3._p.appendChild(rb);
    v.appendChild(c3);
  }

  /* Fixed cost (FC %) statement: reads the optional private data file window.MIS_FC. FC % = line / turnover. */
  function renderFC(v) {
    var FC = window.MIS_FC;
    if (!FC) { v.appendChild(h('div', 'card empty', 'No fixed cost (FC %) statement loaded.')); return; }
    var YS = FC.years; if (YS.indexOf(state.fcy) < 0) state.fcy = YS[YS.length - 1];
    var y = state.fcy, yi = YS.indexOf(y), py = YS[yi - 1], TO = FC.turnover, nm = FC.months;
    var fp = h('section', 'card'), pad = h('div', 'pad'); pad.style.paddingTop = '14px'; pad.style.display = 'grid'; pad.style.gap = '.6rem';
    pad.appendChild(sel2('fc-y', 'Year', YS.map(function (z) { return [z, z + (nm[z] < 12 ? ' (' + FC.partial + ')' : '')]; }), y, function (x) { state.fcy = x; }));
    var fl = FC.lines.filter(function (l) { return l.k !== 'm' || true; });
    if (!fl.some(function (l) { return l.id === state.fcl; })) state.fcl = 'tot';
    pad.appendChild(sel2('fc-l', 'Cost line for the trend chart', fl.map(function (l) { return [l.id, l.n]; }), state.fcl, function (x) { state.fcl = x; }));
    pad.appendChild(h('p', 'note', 'FC % is each line as a percentage of turnover. Fixed expenses here are employee costs, repairs and maintenance, administration, selling and other manufacturing expenses, and the fixed demand charge on electricity. Job work and variable electricity sit in variable cost. Tap a row to chart it by year.'));
    fp.appendChild(pad); v.appendChild(fp);

    var pf = function (x, z) { return x === undefined || x === null ? null : x / TO[z] * 100; };
    var f2 = function (x) { return x === null || x === undefined ? '-' : fmt(x); };
    var c1 = card2('Fixed expenses, ' + y, 'Rs. lakh, ' + nm[y] + ' months (' + fmt(TO[y] / nm[y]) + ' turnover a month), turnover ' + fmt(TO[y]));
    var tw = h('div', 'tw'), t = h('table'), th = h('thead'), tr = h('tr');
    ['Line', 'Amount', 'FC %', py ? 'vs ' + py.slice(2) + ' (pts)' : ''].forEach(function (x) { tr.appendChild(h('th', '', x)); }); th.appendChild(tr); t.appendChild(th); var tb = h('tbody');
    FC.lines.forEach(function (l) {
      var a = l.v[yi]; var r = h('tr', l.k === 't' ? 'tot' : ''); r.style.cursor = 'pointer'; if (l.id === state.fcl) r.style.outline = '2px solid var(--c1)';
      var c0 = h('td', '', (l.k === 's' ? '   - ' : '') + l.n + (l.k === 'm' ? ' *' : '')); if (l.k === 's' || l.k === 'm') c0.style.opacity = '.75'; r.appendChild(c0);
      r.appendChild(h('td', '', f2(a)));
      var p = pf(a, y), pp = py ? pf(l.v[yi - 1], py) : null; r.appendChild(h('td', '', p === null ? '-' : fmt(p)));
      var d = p !== null && pp !== null ? p - pp : null; var td = h('td', d === null ? '' : (d > 0.005 ? 'neg' : d < -0.005 ? 'pos' : ''), d === null ? '-' : (d > 0 ? '+' : '') + fmt(d)); r.appendChild(td);
      r.addEventListener('click', function () { state.fcl = l.id; save(); renderData(); }); tb.appendChild(r);
    });
    t.appendChild(tb); tw.appendChild(t); c1._p.appendChild(tw); c1._p.appendChild(h('p', 'note', '* Memo: included in variable cost, not in fixed expenses. For fixed expenses, a rise in FC % points is shown in red because it is a cost increase.' + (nm[y] < 12 ? ' ' + y + ' is ' + nm[y] + ' months, so annual-style comparisons use turnover for the same months.' : ''))); v.appendChild(c1);

    var ln = fl.filter(function (l) { return l.id === state.fcl; })[0], c2 = card2('FC % by year: ' + ln.n, 'Line as a percentage of turnover');
    var hb = h('div', 'chart'), bx = readoutBox(); c2._p.appendChild(hb); c2._p.appendChild(bx);
    gbars(hb, bx, YS.map(function (z) { return z.slice(2); }), [{ n: 'FC %', c: 'var(--c1)', v: YS.map(function (z, i) { return pf(ln.v[i], z); }) }]);
    var tw2 = h('div', 'tw'), t2 = h('table'), th2 = h('thead'), tr2 = h('tr'); ['Year', 'Amount', 'FC %', 'Turnover'].forEach(function (x) { tr2.appendChild(h('th', '', x)); }); th2.appendChild(tr2); t2.appendChild(th2); var tb2 = h('tbody');
    YS.forEach(function (z, i) { var r = h('tr', z === y ? 'tot' : ''); r.appendChild(h('td', '', z + (nm[z] < 12 ? '*' : ''))); r.appendChild(h('td', '', f2(ln.v[i]))); r.appendChild(h('td', '', f2(pf(ln.v[i], z)))); r.appendChild(h('td', '', fmt(TO[z]))); tb2.appendChild(r); });
    t2.appendChild(tb2); tw2.appendChild(t2); c2._p.appendChild(tw2); v.appendChild(c2);

    var c3 = card2('Contribution, fixed expenses and net contribution', 'All years side by side, Rs. lakh');
    var tw3 = h('div', 'tw'), t3 = h('table'), th3 = h('thead'), tr3 = h('tr'); tr3.appendChild(h('th', '', 'Particulars')); YS.forEach(function (z) { tr3.appendChild(h('th', '', z.slice(2) + (nm[z] < 12 ? '*' : ''))); }); th3.appendChild(tr3); t3.appendChild(th3); var tb3 = h('tbody');
    var rowS = function (label, arr, cls, pcts) { var r = h('tr', cls || ''); r.appendChild(h('td', '', label)); YS.forEach(function (z, i) { r.appendChild(h('td', '', pcts ? (arr[i] === undefined ? '-' : fmt(arr[i] / TO[z] * 100) + '%') : f2(arr[i]))); }); tb3.appendChild(r); };
    rowS('Turnover', YS.map(function (z) { return TO[z]; })); rowS('Contribution (cost sheet)', FC.sum.cs); rowS('Other income adjustment', FC.sum.oi); rowS('Total contribution', FC.sum.con, 'tot');
    rowS('Fixed expenses', FC.sum.fx); rowS('Abnormal expenses', FC.sum.ab); rowS('Net contribution', FC.sum.net, 'tot');
    rowS('Contribution % of turnover', FC.sum.con, '', true); rowS('Fixed expenses FC %', FC.sum.fx, '', true); rowS('Net contribution % of turnover', FC.sum.net, 'tot', true);
    t3.appendChild(tb3); tw3.appendChild(t3); c3._p.appendChild(tw3);
    var hb3 = h('div', 'chart'), bx3 = readoutBox(); c3._p.appendChild(legendY(null, [{ n: 'Total contribution', c: 'var(--c1)' }, { n: 'Fixed expenses', c: 'var(--c2)' }, { n: 'Net contribution', c: 'var(--c3)' }])); c3._p.appendChild(hb3); c3._p.appendChild(bx3);
    gbars(hb3, bx3, YS.map(function (z) { return z.slice(2); }), [{ n: 'Total contribution', c: 'var(--c1)', v: FC.sum.con }, { n: 'Fixed expenses', c: 'var(--c2)', v: FC.sum.fx }, { n: 'Net contribution', c: 'var(--c3)', v: FC.sum.net }]);
    c3._p.appendChild(h('p', 'note', '* ' + y.slice(0, 0) + FC.partialNote)); v.appendChild(c3);

    var cu = FC.cust[y] || [];
    var c4 = card2('Customer contribution, ' + y, 'Rs. lakh, with share of the total and turnover');
    var tw4 = h('div', 'tw'), t4 = h('table'), th4 = h('thead'), tr4 = h('tr'); ['Customer', 'Contribution', '% of total'].forEach(function (x) { tr4.appendChild(h('th', '', x)); }); th4.appendChild(tr4); t4.appendChild(th4); var tb4 = h('tbody');
    cu.forEach(function (r0) { var r = h('tr'); r.appendChild(h('td', '', r0[0])); r.appendChild(h('td', '', f2(r0[1]))); r.appendChild(h('td', '', r0[2] === null ? '-' : fmt(r0[2]))); tb4.appendChild(r); });
    [['Total (cost sheet)', FC.sum.cs[yi], null, 'tot'], ['Other income adjustment', FC.sum.oi[yi], null, ''], ['Total contribution', FC.sum.con[yi], null, 'tot']].forEach(function (x) { var r = h('tr', x[3]); r.appendChild(h('td', '', x[0])); r.appendChild(h('td', '', f2(x[1]))); r.appendChild(h('td', '', '')); tb4.appendChild(r); });
    t4.appendChild(tb4); tw4.appendChild(t4); c4._p.appendChild(tw4); v.appendChild(c4);

    var c5 = card2('Customer share of contribution by year', '% of the cost-sheet total');
    var tw5 = h('div', 'tw'), t5 = h('table'), th5 = h('thead'), tr5 = h('tr'); tr5.appendChild(h('th', '', 'Customer')); YS.forEach(function (z) { tr5.appendChild(h('th', '', z.slice(2))); }); th5.appendChild(tr5); t5.appendChild(th5); var tb5 = h('tbody');
    FC.customers.forEach(function (cn) { var r = h('tr'); r.appendChild(h('td', '', cn)); YS.forEach(function (z) { var f = (FC.cust[z] || []).filter(function (q) { return q[0] === cn; })[0]; r.appendChild(h('td', '', f && f[2] !== null ? fmt(f[2]) : '-')); }); tb5.appendChild(r); });
    t5.appendChild(tb5); tw5.appendChild(t5); c5._p.appendChild(tw5); v.appendChild(c5);

    var c6 = card2('Other details, ' + y, 'Rs. lakh, and as a multiple of turnover');
    var tw6 = h('div', 'tw'), t6 = h('table'), th6 = h('thead'), tr6 = h('tr'); ['Item', 'Amount', 'x turnover'].forEach(function (x) { tr6.appendChild(h('th', '', x)); }); th6.appendChild(tr6); t6.appendChild(th6); var tb6 = h('tbody');
    FC.other.forEach(function (o) { var a = o.v[yi]; var r = h('tr'); r.appendChild(h('td', '', o.n)); r.appendChild(h('td', '', f2(a))); r.appendChild(h('td', '', a === undefined ? '-' : (a / TO[y]).toFixed(2))); tb6.appendChild(r); });
    var inv = FC.other.filter(function (o) { return o.id === 'invg'; })[0], col = FC.other.filter(function (o) { return o.id === 'coll'; })[0], mc = FC.other.filter(function (o) { return o.id === 'matc'; })[0], ms = FC.other.filter(function (o) { return o.id === 'mats'; })[0];
    if (inv && col) { var r = h('tr', 'tot'); r.appendChild(h('td', '', 'Collections as % of invoicing with GST')); r.appendChild(h('td', '', fmt(col.v[yi] / inv.v[yi] * 100) + '%')); r.appendChild(h('td', '')); tb6.appendChild(r); }
    if (mc && ms) { var r2 = h('tr', 'tot'); r2.appendChild(h('td', '', 'Materials consumed as % of sales')); r2.appendChild(h('td', '', fmt(mc.v[yi] / ms.v[yi] * 100) + '%')); r2.appendChild(h('td', '')); tb6.appendChild(r2); }
    t6.appendChild(tb6); tw6.appendChild(t6); c6._p.appendChild(tw6); v.appendChild(c6);

    if (FC.recon && y === FC.recon.year) {
      var T = ytd(12), n = 0; for (var m = 1; m <= 12; m++) if (hasMonth(state.fy, m)) n++;
      if (n && state.fy === FC.recon.year) {
        var c7 = card2('Check against the MIS in this app', 'Statement ' + FC.partial + ' compared with the monthly MIS entered, ' + n + ' months');
        var tw7 = h('div', 'tw'), t7 = h('table'), th7 = h('thead'), tr7 = h('tr'); ['Line', 'Statement', 'MIS', 'Difference'].forEach(function (x) { tr7.appendChild(h('th', '', x)); }); th7.appendChild(tr7); t7.appendChild(th7); var tb7 = h('tbody');
        var get = function (id) { var l = FC.lines.filter(function (q) { return q.id === id; })[0]; return l ? l.v[yi] : 0; };
        [['Employee costs vs salary and wages', get('emp'), T.sal], ['Repairs and maintenance', get('rep'), T.rep], ['Administration, selling, other mfg vs MIS admin + other mfg + selling', get('adm'), T.adm + T.omo + T.sell], ['Fixed demand charge vs fixed power', get('dem'), T.powf], ['Total fixed expenses', get('tot'), T.tfc], ['Total contribution vs MIS contribution', FC.sum.con[yi], T.contr], ['Net contribution vs PBT', FC.sum.net[yi], T.pbt]].forEach(function (x, i) { var r = h('tr', i === 4 || i === 6 ? 'tot' : ''); r.appendChild(h('td', '', x[0])); r.appendChild(h('td', '', fmt(x[1]))); r.appendChild(h('td', '', fmt(x[2]))); var d = x[1] - x[2]; r.appendChild(h('td', Math.abs(d) > 1 ? 'neg' : '', (d > 0 ? '+' : '') + fmt(d))); tb7.appendChild(r); });
        t7.appendChild(tb7); tw7.appendChild(t7); c7.appendChild(h('div')); c7._p.appendChild(tw7); c7._p.appendChild(h('p', 'note', 'The statement is struck on a cost-sheet basis and the MIS on a ledger basis, so line groupings and timing differ. Differences above 1 lakh are in red. PBT is after the deferred revenue expense.')); v.appendChild(c7);
      }
    }
  }

  /* Capex history and plan: reads the optional private data file window.MIS_CAPEX. Amounts in Rs. lakh. */
  function renderCapex(v, redraw) {
    redraw = redraw || renderData;
    var CX = window.MIS_CAPEX;
    if (!CX) { v.appendChild(h('div', 'card empty', 'No capex data loaded.')); return; }
    var YS = CX.years; if (YS.indexOf(state.cxy) < 0) state.cxy = YS[YS.length - 2] || YS[0];
    var y = state.cxy, yi = YS.indexOf(y), f2 = function (x) { return x === null || x === undefined ? '-' : fmt(x); };
    var fp = h('section', 'card'), pad = h('div', 'pad'); pad.style.paddingTop = '14px'; pad.style.display = 'grid'; pad.style.gap = '.6rem';
    pad.appendChild(sel2('cx-y', 'Year for the item list', YS.map(function (z) { return [z, z + (CX.partial[z] ? ' (' + CX.partial[z] + ')' : '')]; }), y, function (x) { state.cxy = x; }, redraw));
    var cls = []; CX.items[y].forEach(function (it) { if (cls.indexOf(it[0]) < 0) cls.push(it[0]); });
    if (state.cxc !== 'all' && cls.indexOf(state.cxc) < 0) state.cxc = 'all';
    pad.appendChild(sel2('cx-c', 'Asset class', [['all', 'All classes']].concat(cls.map(function (c) { return [c, c]; })), state.cxc, function (x) { state.cxc = x; }, redraw));
    pad.appendChild(h('p', 'note', 'Rs. lakh. Net additions are from the consolidated schedule and can include transfers and adjustments. The item list is from the detailed schedule for the year, so its total can differ from the net additions. Tap a class row to filter the item list.'));
    fp.appendChild(pad); v.appendChild(fp);

    var c1 = card2('Net additions by asset class', 'Fixed assets and capital work in progress');
    var tw = h('div', 'tw'), t = h('table'), th = h('thead'), tr = h('tr'); tr.appendChild(h('th', '', 'Class')); YS.forEach(function (z) { tr.appendChild(h('th', '', z.slice(2) + (CX.partial[z] ? '*' : ''))); }); th.appendChild(tr); t.appendChild(th); var tb = h('tbody');
    CX.classes.forEach(function (c) { var r = h('tr'); r.style.cursor = 'pointer'; r.appendChild(h('td', '', c.n)); YS.forEach(function (z, i) { r.appendChild(h('td', c.v[i] !== null && c.v[i] < 0 ? 'neg' : '', f2(c.v[i]))); }); r.addEventListener('click', function () { if (CX.items[y].some(function (it) { return it[0] === c.n; })) { state.cxc = c.n; save(); redraw(); } }); tb.appendChild(r); });
    var rt = h('tr', 'tot'); rt.appendChild(h('td', '', 'Total net additions')); YS.forEach(function (z, i) { rt.appendChild(h('td', '', f2(CX.total[i]))); }); tb.appendChild(rt);
    var rs = h('tr'); rs.appendChild(h('td', '', 'Capex % of net sales')); YS.forEach(function (z, i) { rs.appendChild(h('td', '', CX.sales[i] ? fmt(CX.total[i] / CX.sales[i] * 100) + '%' : '-')); }); tb.appendChild(rs);
    var rg = h('tr'); rg.appendChild(h('td', '', 'Change on previous year')); YS.forEach(function (z, i) { var p = i > 0 && !CX.partial[z] && CX.total[i - 1] > 0 ? (CX.total[i] / CX.total[i - 1] - 1) * 100 : null; rg.appendChild(h('td', '', p === null ? 'n/a' : (p > 0 ? '+' : '') + fmt(p) + '%')); }); tb.appendChild(rg);
    t.appendChild(tb); tw.appendChild(t); c1._p.appendChild(tw);
    var hb = h('div', 'chart'), bx = readoutBox(); c1._p.appendChild(hb); c1._p.appendChild(bx);
    gbars(hb, bx, YS.map(function (z) { return z.slice(2) + (CX.partial[z] ? '*' : ''); }), [{ n: 'Net additions', c: 'var(--c1)', v: CX.total }]);
    c1._p.appendChild(h('p', 'note', '* part year. Negative figures are adjustments netted in the year. ' + CX.salesNote)); v.appendChild(c1);

    var items = CX.items[y].filter(function (it) { return state.cxc === 'all' || it[0] === state.cxc; }).slice().sort(function (a, b) { return b[2] - a[2]; });
    var tot = items.reduce(function (s2, it) { return s2 + it[2]; }, 0);
    var c2 = card2('Items, ' + y + (state.cxc === 'all' ? '' : ': ' + state.cxc), items.length + ' items, total ' + fmt(tot) + '. ' + CX.basis[y]);
    var tw2 = h('div', 'tw'), t2 = h('table'), th2 = h('thead'), tr2 = h('tr'); ['Item', 'Class', 'Rs. lakh', '% of list'].forEach(function (x) { tr2.appendChild(h('th', '', x)); }); th2.appendChild(tr2); t2.appendChild(th2); var tb2 = h('tbody');
    items.forEach(function (it) { var r = h('tr'); r.appendChild(h('td', '', it[1])); r.appendChild(h('td', '', it[0])); r.appendChild(h('td', '', f2(it[2]))); r.appendChild(h('td', '', tot ? fmt(it[2] / tot * 100) + '%' : '-')); tb2.appendChild(r); });
    var rt2 = h('tr', 'tot'); rt2.appendChild(h('td', '', 'Total')); rt2.appendChild(h('td', '', '')); rt2.appendChild(h('td', '', f2(tot))); rt2.appendChild(h('td', '', '')); tb2.appendChild(rt2);
    t2.appendChild(tb2); tw2.appendChild(t2); c2._p.appendChild(tw2); v.appendChild(c2);

    var c3 = card2('Planned capex', 'Estimates in the schedule, Rs. lakh');
    var tw3 = h('div', 'tw'), t3 = h('table'), th3 = h('thead'), tr3 = h('tr'); ['Phase', 'Item', 'Rs. lakh'].forEach(function (x) { tr3.appendChild(h('th', '', x)); }); th3.appendChild(tr3); t3.appendChild(th3); var tb3 = h('tbody'), sums = {};
    CX.plan.forEach(function (p) { sums[p[0]] = (sums[p[0]] || 0) + p[2]; var r = h('tr'); r.appendChild(h('td', '', p[0])); r.appendChild(h('td', '', p[1])); r.appendChild(h('td', '', f2(p[2]))); tb3.appendChild(r); });
    var all = 0; Object.keys(sums).forEach(function (k) { all += sums[k]; var r = h('tr', 'tot'); r.appendChild(h('td', '', k + ' total')); r.appendChild(h('td', '', '')); r.appendChild(h('td', '', f2(sums[k]))); tb3.appendChild(r); });
    var ra = h('tr', 'tot'); ra.appendChild(h('td', '', 'All phases')); ra.appendChild(h('td', '', '')); ra.appendChild(h('td', '', f2(all))); tb3.appendChild(ra);
    t3.appendChild(tb3); tw3.appendChild(t3); c3._p.appendChild(tw3);
    var T = ytd(12), sc = CX.compare; if (sc && hasMonth(state.fy, 1)) { c3._p.appendChild(h('p', 'note', 'Against the MIS in this app (' + state.fy + ' year to date): the plan is ' + (all / (T.pbt || 1)).toFixed(1) + ' times profit before tax (' + fmt(T.pbt) + ') and ' + (all / (T.npo || 1)).toFixed(1) + ' times net profit from operations (' + fmt(T.npo) + '). The monthly MIS carries no depreciation or interest.')); }
    v.appendChild(c3);

    var c4 = card2('To reconcile with Accounts', ''); CX.notes.forEach(function (n) { c4._p.appendChild(h('p', 'note', n)); }); v.appendChild(c4);
  }

  function renderCapexTab() { var v = $('#v-cx'); v.replaceChildren(); renderCapex(v, renderCapexTab); }

  /* ---------- deferred revenue expenditure: booked vs spread, effect on profit ---------- */
  function fcNote(tot) {
    var FC = window.MIS_FC, base = 'Does this expense belong in employee cost? ';
    if (!FC || !FC.recon || !FC.lines) return base + 'Compare the fixed cost (FC %) statement with the MIS salary and wages to see if the gap equals this expense.';
    var yi = FC.years ? FC.years.indexOf(FC.recon.year) : -1; var l = FC.lines.filter(function (q) { return q.id === 'emp'; })[0];
    if (!l || yi < 0 || state.fy !== FC.recon.year) return base + 'Compare the fixed cost (FC %) statement with the MIS salary and wages to see if the gap equals this expense.';
    var T = ytd(12), gap = l.v[yi] - T.sal, same = Math.abs(gap - tot.defr) < 0.02;
    return 'The statement of fixed costs (FC %) shows employee costs of ' + fmt(l.v[yi]) + ', against MIS salary and wages of ' + fmt(T.sal) + ': a gap of ' + fmt(gap) + '. ' + (same ? 'That equals this deferred expense, so it is probably an employee cost such as a wage settlement or bonus. Please confirm.' : 'This deferred expense is ' + fmt(tot.defr) + ', so the gap is not fully explained by it.');
  }

  function renderDeferred(v) {
    var fy = state.fy, rows = [], tot = { net: 0, npo: 0, defr: 0, stor: 0, pbtA: 0, n: 0 };
    for (var m = 1; m <= 12; m++) {
      var d = (state.data[fy] || {})[m]; if (!d || !hasData(d)) continue;
      var L = calc(m, fy); rows.push({ m: m, net: L.net, npo: L.npo, defr: L.defr || 0, stor: L.stor, pbt: L.pbt });
      tot.net += L.net; tot.npo += L.npo; tot.defr += L.defr || 0; tot.stor += L.stor; tot.pbtA += L.pbt; tot.n++;
    }
    if (!rows.length) { v.appendChild(h('div', 'card empty', 'No months entered yet.')); return; }
    var n = tot.n, isSpread = state.dfb !== 'booked';
    var months = state.dfb === 'ytd' ? n : (state.dfn || 12);
    var per = tot.defr / (months || 1);
    /* option card */
    var oc = card2('Deferred expenditure option', 'How the deferred revenue expense is charged to profit'); var op = oc._p; op.style.display = 'grid'; op.style.gap = '.6rem';
    op.appendChild(sel2('df-b', 'Charge basis', [['booked', 'As booked in the MIS (charged in the month booked)'], ['ytd', 'Spread evenly over the ' + n + ' months entered'], ['n', 'Spread evenly over a number of months you choose']], state.dfb, function (x) { state.dfb = x; }));
    if (state.dfb === 'n') op.appendChild(sel2('df-n', 'Spread over', [[6, '6 months'], [12, '12 months (full year)'], [18, '18 months'], [24, '24 months'], [36, '36 months']].map(function (q) { return [String(q[0]), q[1]]; }), String(state.dfn), function (x) { state.dfn = +x; }));
    v.appendChild(oc);

    /* key figures */
    var k = h('div', 'kpis');
    function kp(label, val, note, wide, neg) { var c = h('div', 'kpi' + (wide ? ' wide' : '')); c.appendChild(h('div', 'l', label)); c.appendChild(h('div', 'v' + (neg ? ' neg' : ''), val)); if (note) c.appendChild(h('div', 'n', note)); k.appendChild(c); }
    var charged = isSpread ? per * Math.min(n, months) : tot.defr;
    var pbtBefore = tot.pbtA + tot.defr, pbtAfter = pbtBefore - charged;
    kp('Deferred expense booked', fmt(tot.defr), 'Apr to ' + SHORT[rows[rows.length - 1].m - 1] + ' ' + fy, false);
    kp('% of net sales', tot.net ? (tot.defr / tot.net * 100).toFixed(2) + '%' : 'n/a', 'of ' + fmt(tot.net), false);
    kp('% of operational profit', tot.npo > 0 ? (tot.defr / tot.npo * 100).toFixed(1) + '%' : 'n/m', 'of ' + fmt(tot.npo), false);
    kp('PBT before deferred expense', fmt(pbtBefore), '', false);
    kp('PBT charged on this basis', fmt(pbtAfter), isSpread ? 'charge of ' + fmt(charged) + ' over the months entered' : 'as booked', true, pbtAfter < 0);
    v.appendChild(k);

    /* month table */
    var tc = card2('Month by month', isSpread ? 'Charge shown on the basis chosen above' : 'As booked'); var tw = h('div', 'tw'), t = h('table'), th = h('thead'), tr = h('tr');
    ['Month', 'Net sales', 'Op. profit', 'Deferred (booked)', 'Cumulative', '% of sales', 'PBT before', 'PBT charged'].forEach(function (x) { tr.appendChild(h('th', '', x)); }); th.appendChild(tr); t.appendChild(th); var tb = h('tbody'), cum = 0, cumC = 0;
    rows.forEach(function (r, i) {
      cum += r.defr; var ch = isSpread ? per : r.defr; cumC += ch; var before = r.pbt + r.defr, row = h('tr');
      row.appendChild(h('td', '', SHORT[r.m - 1]));
      [r.net, r.npo, r.defr, cum].forEach(function (x) { row.appendChild(h('td', x < -0.005 ? 'neg' : '', fmt(x))); });
      row.appendChild(h('td', '', r.net ? (r.defr / r.net * 100).toFixed(2) + '%' : 'n/a'));
      row.appendChild(h('td', before < -0.005 ? 'neg' : '', fmt(before)));
      row.appendChild(h('td', before - ch < -0.005 ? 'neg' : '', fmt(before - ch)));
      tb.appendChild(row);
    });
    var trw = h('tr', 'tot'); trw.appendChild(h('td', '', 'Total')); [tot.net, tot.npo, tot.defr, tot.defr].forEach(function (x) { trw.appendChild(h('td', '', fmt(x))); });
    trw.appendChild(h('td', '', tot.net ? (tot.defr / tot.net * 100).toFixed(2) + '%' : 'n/a')); trw.appendChild(h('td', '', fmt(pbtBefore))); trw.appendChild(h('td', '', fmt(pbtAfter))); tb.appendChild(trw);
    t.appendChild(tb); tw.appendChild(t); tc._p.appendChild(tw); v.appendChild(tc);

    /* chart */
    var cc = card2('Deferred expense by month', 'Rs. lakh, as booked'); var hb = h('div', 'chart'), bx = readoutBox(); cc._p.appendChild(hb); cc._p.appendChild(bx); v.appendChild(cc);
    gbars(hb, bx, rows.map(function (r) { return SHORT[r.m - 1]; }), [{ n: 'Deferred expense', c: 'var(--c2)', v: rows.map(function (r) { return r.defr; }) }]);

    /* reconciliation and notes */
    var rc = card2('What to check with Accounts', ''); var rp = rc._p;
    var notes = [
      'Is it revenue or capital? Deferred revenue expense is cost already paid that is charged to profit over later months. Ask Accounts what it is, over how many months it will be written off, and from which month.',
      fcNote(tot),
      'The total income of the Income tab leaves this expense out. PBT after it is the figure the MIS reports.',
      'Spreading is a view for discussion only. It does not change the MIS, the Enter tab or any figure published by Accounts.'
    ];
    notes.forEach(function (x) { rp.appendChild(h('p', 'note', x)); });
    v.appendChild(rc);
  }

  /* ---------- maintenance spends: repairs and maintenance, month by month, this year and last ---------- */
  function renderMaint(v) {
    var fy = state.fy, py = (function () { var a = +fy.slice(0, 4) - 1; return a + '-' + String(a + 1).slice(2); })(), MT = window.MIS_MAINT || {};
    var cur = [], prv = [], cs = [], ps = [];
    for (var m = 1; m <= 12; m++) {
      var d = (state.data[fy] || {})[m], has = d && hasData(d); var L = has ? calc(m, fy) : null;
      cur.push(has ? L.rep : null); cs.push(has ? L.net : null);
      var pr = MT[py] && MT[py][m] !== undefined ? MT[py][m] : null; prv.push(pr);
      var pn = null; try { pn = mval(py, 'net_sales', 'm' + m); } catch (e) { pn = null; } ps.push(pn === undefined ? null : pn);
    }
    var n = 0, tc = 0, tp = 0, sc = 0, sp = 0;
    for (var i = 0; i < 12; i++) if (cur[i] !== null && prv[i] !== null) { n++; tc += cur[i]; tp += prv[i]; sc += cs[i] || 0; sp += ps[i] || 0; }
    var allC = cur.reduce(function (a, b) { return a + (b || 0); }, 0), allP = prv.reduce(function (a, b) { return a + (b || 0); }, 0);
    var k = h('div', 'kpis');
    function kp(l, val, note, wide) { var c = h('div', 'kpi' + (wide ? ' wide' : '')); c.appendChild(h('div', 'l', l)); c.appendChild(h('div', 'v', val)); if (note) c.appendChild(h('div', 'n', note)); k.appendChild(c); }
    kp('Repairs and maintenance, ' + fy, fmt(allC), 'months entered so far', false);
    kp('Same months, ' + py, n ? fmt(tp) : 'n/a', n ? n + ' months compared' : '', false);
    kp('Change like for like', n && tp ? ((tc / tp - 1) * 100 > 0 ? '+' : '') + ((tc / tp - 1) * 100).toFixed(1) + '%' : 'n/a', n ? fmt(tc) + ' against ' + fmt(tp) : '', false);
    kp('% of net sales', sc ? (tc / sc * 100).toFixed(2) + '% (' + py + ': ' + (sp ? (tp / sp * 100).toFixed(2) + '%' : 'n/a') + ')' : 'n/a', 'same months', false);
    v.appendChild(k);

    var c1 = card2('Month by month', 'Rs. lakh, material consumed on repairs and maintenance'); var tw = h('div', 'tw'), t = h('table'), th = h('thead'), tr = h('tr');
    ['Month', py, fy, 'Change', 'Cumul. ' + fy.slice(2), '% of sales'].forEach(function (x) { tr.appendChild(h('th', '', x)); }); th.appendChild(tr); t.appendChild(th); var tb = h('tbody'), cum = 0;
    for (var j = 0; j < 12; j++) {
      var row = h('tr'); row.appendChild(h('td', '', SHORT[j]));
      row.appendChild(h('td', '', prv[j] === null ? 'n/a' : fmt(prv[j]))); row.appendChild(h('td', '', cur[j] === null ? '-' : fmt(cur[j])));
      var ch = cur[j] !== null && prv[j] ? (cur[j] / prv[j] - 1) * 100 : null; row.appendChild(h('td', ch !== null && ch > 0 ? 'neg' : '', ch === null ? '-' : (ch > 0 ? '+' : '') + ch.toFixed(0) + '%'));
      if (cur[j] !== null) cum += cur[j]; row.appendChild(h('td', '', cur[j] === null ? '-' : fmt(cum)));
      row.appendChild(h('td', '', cur[j] !== null && cs[j] ? (cur[j] / cs[j] * 100).toFixed(2) + '%' : '-')); tb.appendChild(row);
    }
    var tot = h('tr', 'tot'); tot.appendChild(h('td', '', 'Total')); tot.appendChild(h('td', '', fmt(allP))); tot.appendChild(h('td', '', fmt(allC))); tot.appendChild(h('td', '', n && tp ? ((tc / tp - 1) * 100 > 0 ? '+' : '') + ((tc / tp - 1) * 100).toFixed(0) + '%' : '-')); tot.appendChild(h('td', '', fmt(allC))); tot.appendChild(h('td', '', '')); tb.appendChild(tot);
    t.appendChild(tb); tw.appendChild(t); c1._p.appendChild(tw);
    c1._p.appendChild(h('p', 'note', 'Red change means spending went up. The ' + py + ' total covers only the months published. ' + (MT.note || '')));
    v.appendChild(c1);

    var c2 = card2('Maintenance spends by month', 'Rs. lakh, ' + py + ' and ' + fy); var hb = h('div', 'chart'), bx = readoutBox(); c2._p.appendChild(hb); c2._p.appendChild(bx); v.appendChild(c2);
    gbars(hb, bx, SHORT.slice(), [{ n: py, c: 'var(--mute)', v: prv }, { n: fy, c: 'var(--c1)', v: cur }]);
    if (MT.exp) renderMaintExp(v, MT.exp);
  }

  /* factory related expenses (the detail behind other manufacturing overhead), by group and by line */
  function renderMaintExp(v, E) {
    var nm = E.months.length, grp = E.groups, sumOf = function (arr, i) { return arr.reduce(function (a, l) { return a + l.v[i]; }, 0); };
    var c1 = card2('Factory related expenses by group', 'Rs. lakh, April to ' + E.months[nm - 1] + '. This is the detail behind other manufacturing overhead.'); var tw = h('div', 'tw'), t = h('table'), th = h('thead'), tr = h('tr');
    ['Group'].concat(E.months).concat(['Total']).forEach(function (x) { tr.appendChild(h('th', '', x)); }); th.appendChild(tr); t.appendChild(th); var tb = h('tbody');
    grp.forEach(function (g) {
      var ls = E.lines.filter(function (l) { return l.g === g; }), row = h('tr', g === state.mxg ? 'tot' : ''), tot = 0; row.appendChild(h('td', '', g));
      for (var i = 0; i < nm; i++) { var x = sumOf(ls, i); tot += x; row.appendChild(h('td', x < -0.005 ? 'neg' : '', Math.abs(x) < 0.005 ? '-' : fmt(x))); }
      row.appendChild(h('td', '', fmt(tot))); row.style.cursor = 'pointer'; row.addEventListener('click', function () { state.mxg = g; save(); renderData(); }); tb.appendChild(row);
    });
    var rt = h('tr', 'tot'), all = 0; rt.appendChild(h('td', '', 'Total, as listed')); for (var i = 0; i < nm; i++) { var x = sumOf(E.lines, i); all += x; rt.appendChild(h('td', '', fmt(x))); } rt.appendChild(h('td', '', fmt(all))); tb.appendChild(rt);
    var rm = h('tr'), am = 0; rm.appendChild(h('td', '', 'Monthly MIS line')); for (var j = 0; j < nm; j++) { am += E.mis[j]; rm.appendChild(h('td', '', fmt(E.mis[j]))); } rm.appendChild(h('td', '', fmt(am))); tb.appendChild(rm);
    var rd = h('tr'), ad = 0; rd.appendChild(h('td', '', 'Difference')); for (var k = 0; k < nm; k++) { var d = sumOf(E.lines, k) - E.mis[k]; ad += d; rd.appendChild(h('td', Math.abs(d) > 0.015 ? 'neg' : '', Math.abs(d) < 0.015 ? '-' : fmt(d))); } rd.appendChild(h('td', Math.abs(ad) > 0.05 ? 'neg' : '', fmt(ad))); tb.appendChild(rd);
    t.appendChild(tb); tw.appendChild(t); c1._p.appendChild(tw);
    var gaps = E.months.filter(function (m, q) { return Math.abs(sumOf(E.lines, q) - E.mis[q]) > 0.015; });
    c1._p.appendChild(h('p', 'note', gaps.length ? 'The expense list and the monthly MIS differ in ' + gaps.join(', ') + ' (red). Ask Accounts what was left out of the MIS that month. Tap a group to see its lines below.' : 'The list agrees with the monthly MIS in every month. Tap a group to see its lines below.'));
    v.appendChild(c1);

    if (grp.indexOf(state.mxg) < 0) state.mxg = grp[0];
    var c2 = card2('Lines in one group', 'Rs. lakh, month by month'); var cp = c2._p; cp.style.display = 'grid'; cp.style.gap = '.6rem';
    cp.appendChild(sel2('mx-g', 'Group', grp.map(function (g) { return [g, g]; }), state.mxg, function (x) { state.mxg = x; }));
    var ls = E.lines.filter(function (l) { return l.g === state.mxg; }).slice().sort(function (a, b) { return b.v.reduce(function (p, q) { return p + q; }, 0) - a.v.reduce(function (p, q) { return p + q; }, 0); });
    var tw2 = h('div', 'tw'), t2 = h('table'), th2 = h('thead'), tr2 = h('tr'); ['Line'].concat(E.months).concat(['Total']).forEach(function (x) { tr2.appendChild(h('th', '', x)); }); th2.appendChild(tr2); t2.appendChild(th2); var tb2 = h('tbody');
    ls.forEach(function (l) { var r = h('tr'); r.appendChild(h('td', '', l.n)); var tt = 0; l.v.forEach(function (x) { tt += x; r.appendChild(h('td', x < -0.005 ? 'neg' : '', Math.abs(x) < 0.005 ? '-' : fmt(x))); }); r.appendChild(h('td', '', fmt(tt))); tb2.appendChild(r); });
    var r2 = h('tr', 'tot'); r2.appendChild(h('td', '', 'Group total')); var gt = 0; for (var q = 0; q < nm; q++) { var x2 = sumOf(ls, q); gt += x2; r2.appendChild(h('td', '', fmt(x2))); } r2.appendChild(h('td', '', fmt(gt))); tb2.appendChild(r2);
    t2.appendChild(tb2); tw2.appendChild(t2); cp.appendChild(tw2); v.appendChild(c2);
  }

  function renderData() {
    var v = $('#v-data'); v.replaceChildren();
    var vc = h('section', 'card'), vp = h('div', 'pad'); vp.style.paddingTop = '14px';
    vp.appendChild(sel2('d-view', 'View', [['out', 'Key outputs and cost sheet'], ['items', 'Customer items by year'], ['growth', 'Growth: nominal and real'], ['fc', 'Fixed cost (FC %) statement'], ['defr', 'Deferred expenditure'], ['maint', 'Maintenance spends']], state.dv, function (x) { state.dv = x; itemsMore = false; }));
    vc.appendChild(vp); v.appendChild(vc);
    if (state.dv === 'items') { renderItems(v); return; }
    if (state.dv === 'growth') { renderGrowth(v); return; }
    if (state.dv === 'fc') { renderFC(v); return; }
    if (state.dv === 'defr') { renderDeferred(v); return; }
    if (state.dv === 'maint') { renderMaint(v); return; }
    var fys = fyList();
    if (!fys.length) { v.appendChild(h('div', 'card empty', 'No figures yet. Enter a month on the first tab.')); return; }
    if (state.dy !== 'all' && fys.indexOf(state.dy) < 0) state.dy = 'all';
    var fcard = h('section', 'card'); var fp = h('div', 'pad'); fp.style.paddingTop = '14px'; fp.style.display = 'grid'; fp.style.gap = '.6rem';
    fp.appendChild(sel2('d-year', 'Year', [['all', 'All years']].concat(fys.map(function (y) { return [y, y]; })), state.dy, function (x) { state.dy = x; }));
    fp.appendChild(sel2('d-per', 'Period', PERIODS, state.dp, function (x) { state.dp = x; }));
    fp.appendChild(sel2('d-meas', 'Key output', MEASURES, state.dm, function (x) { state.dm = x; }));
    var custs = Array.from(new Set(HIST.contrib.map(function (r) { return r.c; }))).sort();
    if (custs.length) fp.appendChild(sel2('d-cust', 'Customer (cost-sheet contribution)', [['', 'All customers']].concat(custs.map(function (c) { return [c, c]; })), state.dc, function (x) { state.dc = x; }));
    var rb = h('button', 'btn alt', 'Reset filters'); rb.type = 'button'; rb.addEventListener('click', function () { state.dy = 'all'; state.dp = 'fy'; state.dm = 'net_sales'; state.dc = ''; save(); renderData(); }); fp.appendChild(rb);
    fcard.appendChild(fp); v.appendChild(fcard);

    var mname = MEASURES.filter(function (m) { return m[0] === state.dm; })[0][1], pname = PERIODS.filter(function (p) { return p[0] === state.dp; })[0][1];
    var focus = state.dy === 'all' ? fys[fys.length - 1] : state.dy, fi = fys.indexOf(focus), prevFy = fi > 0 ? fys[fi - 1] : null;
    var cur = mval(focus, state.dm, state.dp), pv = prevFy ? lfl(focus, prevFy, state.dm, state.dp) : { prev: null, label: '' }, prv = pv.prev;
    var k = h('div', 'kpis'); var kc = h('div', 'kpi wide'); kc.appendChild(h('div', 'l', mname + ', ' + pname + ', ' + focus + (partialFY(focus, state.dp, state.dm) ? ' (months entered so far)' : '')));
    kc.appendChild(h('div', 'v' + (cur !== null && cur < -0.005 ? ' neg' : ''), cur === null ? 'n/a' : fmt(cur)));
    var ch = cur !== null && prv !== null ? pct1(cur, prv) : null;
    kc.appendChild(h('div', 'n', ch === null ? (prevFy ? 'No figure for ' + prevFy : 'No earlier year') : (ch > 0 ? '+' : '') + ch.toFixed(1) + '% vs ' + pv.label + ' (' + fmt(prv) + ')')); k.appendChild(kc); v.appendChild(k);

    var shown = state.dy === 'all' ? fys : fys.filter(function (y) { return y === state.dy || y === prevFy; });
    var c1 = card2(mname + ' by year', pname); var hb = h('div', 'chart'); var bx = readoutBox(); c1._p.appendChild(hb); c1._p.appendChild(bx); v.appendChild(c1);
    gbars(hb, bx, shown.map(function (y) { return partialFY(y, state.dp, state.dm) ? y + '*' : y; }), [{ n: mname, c: 'var(--c1)', v: shown.map(function (y) { return mval(y, state.dm, state.dp); }) }]);

    if (shown.some(function (y) { return partialFY(y, state.dp, state.dm); })) c1._p.appendChild(h('p', 'note', '* Part year: only the months entered so far.'));
    var c2 = card2(mname + ' by quarter', 'Quarter totals for each year'); var yl = shown.map(function (y, i) { return { n: y, c: ycol(i, shown.length) }; }); c2._p.appendChild(legendY(null, yl));
    var hb2 = h('div', 'chart'), bx2 = readoutBox(); c2._p.appendChild(hb2); c2._p.appendChild(bx2); v.appendChild(c2);
    gbars(hb2, bx2, ['Q1', 'Q2', 'Q3', 'Q4'], shown.map(function (y, i) { return { n: y, c: ycol(i, shown.length), v: ['q1', 'q2', 'q3', 'q4'].map(function (q) { return mval(y, state.dm, q); }) }; }));

    var c3 = card2('All key outputs', pname + ', Rs. lakh or MT'); var tw = h('div', 'tw'), t = h('table'), th = h('thead'), tr = h('tr'); tr.appendChild(h('th', '', 'Key output')); shown.forEach(function (y) { tr.appendChild(h('th', '', y)); });
    if (state.dy !== 'all' && prevFy) tr.appendChild(h('th', '', 'Change')); th.appendChild(tr); t.appendChild(th); var tb = h('tbody');
    MEASURES.forEach(function (m) { var row = h('tr', m[0] === state.dm ? 'tot' : ''); row.appendChild(h('td', '', m[1].replace(/ \(.*\)$/, '')));
      shown.forEach(function (y) { var q = mval(y, m[0], state.dp); row.appendChild(h('td', q !== null && q < -0.005 ? 'neg' : '', q === null ? 'n/a' : fmt(q))); });
      if (state.dy !== 'all' && prevFy) { var a = mval(state.dy, m[0], state.dp), b2 = lfl(state.dy, prevFy, m[0], state.dp).prev, p = a !== null && b2 !== null ? pct1(a, b2) : null; row.appendChild(h('td', p !== null && p < 0 ? 'neg' : '', p === null ? 'n/a' : (p > 0 ? '+' : '') + p.toFixed(1) + '%')); }
      tb.appendChild(row); });
    t.appendChild(tb); tw.appendChild(t); c3._p.appendChild(tw); v.appendChild(c3);
    v.appendChild(histTable(focus));

    if (!HIST.contrib.length) return;
    var months = pMonths(state.dp), inP = function (r) { return months.indexOf(r.m) >= 0; };
    var base = HIST.contrib.filter(function (r) { return inP(r) && (state.dy === 'all' || r.f === state.dy); });
    var by = {}; base.forEach(function (r) { var o = by[r.c] || (by[r.c] = { c: r.c, k: 0, t: 0 }); o.k += r.k; o.t += r.t; });
    var rank = Object.keys(by).map(function (x) { return by[x]; }).sort(function (a, b) { return b.k - a.k; });
    var c4 = card2('Contribution by customer', 'Rs. lakh, cost sheet, ' + (state.dy === 'all' ? 'all years' : state.dy) + ', ' + pname + '. Tap a bar to pick a customer.');
    var NS = 'http://www.w3.org/2000/svg', rh = 36, w = Math.max(240, window.innerWidth - 64), hg = Math.max(70, rank.length * rh + 8), svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 ' + w + ' ' + hg); svg.style.width = '100%'; svg.style.display = 'block';
    var max = Math.max.apply(null, rank.map(function (r) { return Math.max(r.k, 0); }).concat([1])), ml = 118;
    rank.forEach(function (r, i) { var yy = 6 + i * rh, wd = Math.max(3, (w - ml - 50) * Math.max(r.k, 0) / max);
      var tx = document.createElementNS(NS, 'text'); tx.setAttribute('x', ml - 6); tx.setAttribute('y', yy + 16); tx.setAttribute('text-anchor', 'end'); tx.setAttribute('font-size', 11); tx.style.fill = 'var(--muted)'; tx.textContent = r.c.length > 17 ? r.c.slice(0, 16) + '…' : r.c; svg.appendChild(tx);
      var rc = document.createElementNS(NS, 'rect'); rc.setAttribute('x', ml); rc.setAttribute('y', yy); rc.setAttribute('width', wd); rc.setAttribute('height', 24); rc.setAttribute('rx', 4); rc.style.fill = !state.dc || state.dc === r.c ? 'var(--c1)' : 'var(--mute)'; svg.appendChild(rc);
      var vt = document.createElementNS(NS, 'text'); vt.setAttribute('x', ml + wd + 5); vt.setAttribute('y', yy + 16); vt.setAttribute('font-size', 11); vt.style.fill = 'var(--fg)'; vt.textContent = (Math.round(r.k * 10) / 10).toFixed(1); svg.appendChild(vt);
      var hit = document.createElementNS(NS, 'rect'); hit.setAttribute('x', 0); hit.setAttribute('y', yy - 4); hit.setAttribute('width', w); hit.setAttribute('height', rh); hit.setAttribute('fill', 'transparent'); hit.addEventListener('pointerdown', function () { state.dc = state.dc === r.c ? '' : r.c; save(); renderData(); }); svg.appendChild(hit); });
    if (rank.length) c4._p.appendChild(svg); else c4._p.appendChild(h('div', 'empty', 'No cost-sheet rows for this selection')); v.appendChild(c4);

    var fyc = Array.from(new Set(HIST.contrib.map(function (r) { return r.f; }))).sort();
    var c5 = card2('Contribution by year, ' + (state.dc || 'all customers'), 'Rs. lakh, cost sheet, ' + pname); var hb5 = h('div', 'chart'), bx5 = readoutBox(); c5._p.appendChild(hb5); c5._p.appendChild(bx5); v.appendChild(c5);
    gbars(hb5, bx5, fyc, [{ n: 'Contribution', c: 'var(--c1)', v: fyc.map(function (y) { var s4 = 0, n4 = 0; HIST.contrib.forEach(function (r) { if (r.f === y && inP(r) && (!state.dc || r.c === state.dc)) { s4 += r.k; n4++; } }); return n4 ? s4 : null; }) }, { n: 'Loss from rejections', c: 'var(--mute)', v: fyc.map(function (y) { var s4 = 0, n4 = 0; HIST.contrib.forEach(function (r) { if (r.f === y && inP(r) && (!state.dc || r.c === state.dc)) { s4 += r.l; n4++; } }); return n4 ? s4 : null; }) }]);

    var csRows = base.filter(function (r) { return !state.dc || r.c === state.dc; });
    var c6 = card2('Cost sheet, all rows', (state.dc || 'all customers') + ', ' + (state.dy === 'all' ? 'all years' : state.dy) + ', ' + pname + '. Tap a row for every column.');
    var cs1 = h('div', 'cs-tools'); var si = document.createElement('input'); si.type = 'search'; si.id = 'cs-search'; si.placeholder = 'Search product or customer'; si.value = csQ; si.setAttribute('aria-label', 'Search cost sheet');
    var ss = document.createElement('select'); ss.id = 'cs-sort'; ss.setAttribute('aria-label', 'Sort cost sheet'); [['k', 'Sort: contribution'], ['t', 'Sort: tonnage'], ['rk', 'Sort: Rs per kg'], ['l', 'Sort: loss from rejections'], ['m', 'Sort: date'], ['p', 'Sort: product name']].forEach(function (o) { ss.appendChild(new Option(o[1], o[0])); }); ss.value = csSort;
    cs1.appendChild(si); cs1.appendChild(ss); c6._p.appendChild(cs1); var csum = h('p', 'note'), cbox = h('div', 'cs-list'); c6._p.appendChild(csum); c6._p.appendChild(cbox);
    si.addEventListener('input', function () { csQ = si.value; csLim = 25; renderCSList(cbox, csRows, csum); }); ss.addEventListener('change', function () { csSort = ss.value; csLim = 25; renderCSList(cbox, csRows, csum); });
    renderCSList(cbox, csRows, csum); v.appendChild(c6);
  }


  /* ---------- Cost check points (six-year cost analysis vs this year's MIS) ---------- */
  function costNow() {
    var T = ytd(12); if (!T._n || !T.net) return null; var n = T.net, o = { n: T._n, sales: n };
    o.rm = [(T.mat + T.stk) / n * 100, T.mat / n * 100]; o.emp = [T.sal / n * 100]; o.power = [(T.powv + T.powf) / n * 100]; o.job = [T.job / n * 100];
    o.rmaint = [T.rep / n * 100]; o.othmfg = [T.omo / n * 100]; o.freight = [T.sell / n * 100]; o.admin = [T.adm / n * 100]; o.dep = null; o.other = null;
    o.prime = [o.rm[0] + o.emp[0] + o.power[0], o.rm[1] + o.emp[0] + o.power[0]]; o.labour = [o.emp[0] + o.job[0]];
    o.total = [(T.nvc + T.tfc + T.defr) / n * 100]; o.contrib = [100 - o.rm[0] - o.power[0], 100 - o.rm[1] - o.power[0]]; o.net = [T.pbt / n * 100];
    var f = state.cb === 'ann' ? 12 / T._n : 1; o.f = f; o.ann = state.cb === 'ann'; o.sales = n * f;
    var A = function (x) { return x * f; }, rmN = T.mat + T.stk, pw = T.powv + T.powf, pr = [rmN + T.sal + pw, T.mat + T.sal + pw];
    o.amt = { rm: [A(rmN), A(T.mat)], emp: [A(T.sal)], power: [A(pw)], job: [A(T.job)], rmaint: [A(T.rep)], othmfg: [A(T.omo)], freight: [A(T.sell)], admin: [A(T.adm)], prime: [A(pr[0]), A(pr[1])], labour: [A(T.sal + T.job)], total: [A(T.nvc + T.tfc + T.defr)], contrib: [A(n - rmN - pw), A(n - T.mat - pw)], net: [A(T.pbt)] };
    return o;
  }
  var COSTBASIS = { rm: 'MIS: material consumed, net of stock change and gross', emp: 'MIS: salary and wages', power: 'MIS: variable plus fixed power', job: 'MIS: job-work charges', rmaint: 'MIS: repair and maintenance', othmfg: 'MIS: other manufacturing overhead', freight: 'MIS: selling expenses', admin: 'MIS: administrative expenses', prime: 'MIS: material + salary + power, net of stock and gross', labour: 'MIS: salary and wages + job work', total: 'MIS: variable + fixed + deferred expenses, before depreciation and interest', contrib: 'Revenue less material and power, net of stock and gross', net: 'MIS PBT, before depreciation and interest' };
  function pill(txt, cls) { var p = h('span', 'pill ' + (cls || ''), txt); return p; }
  function statusFor(vals, b, lowerBetter) {
    if (!b || !vals || vals[0] === undefined) return null; var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    if (hi < b[0]) return ['Below range', 'good']; if (lo > b[1]) return ['Above range', 'bad']; if (lo >= b[0] && hi <= b[1]) return ['Within range', 'ok']; return [lo > b[1] ? 'Above range' : 'Straddles range', 'warn'];
  }
  function fx(v) { return v === null || v === undefined ? 'n/a' : (Math.round(v * 100) / 100).toFixed(2) + '%'; }
  function pbars(host, box, cats, vals, o) {
    var NS = 'http://www.w3.org/2000/svg', w = Math.max(240, host.clientWidth || 320), hg = 230, svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 ' + w + ' ' + hg); svg.style.width = '100%'; svg.style.display = 'block'; host.appendChild(svg);
    var all = vals.filter(function (v) { return v !== null && v !== undefined; }).concat(o.bench || [], o.avg !== null && o.avg !== undefined ? [o.avg] : [], [0]);
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all) * 1.12 || 1, ml = 36, mt = 14, y = function (v) { return mt + (hi - v) / (hi - lo || 1) * (hg - mt - 30); };
    var mk = function (tag, at, tx) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); if (tx !== undefined) e.textContent = tx; svg.appendChild(e); return e; };
    if (o.bench) { var b = mk('rect', { x: ml, y: y(o.bench[1]), width: w - ml - 4, height: Math.max(2, y(o.bench[0]) - y(o.bench[1])) }); b.style.fill = 'var(--good)'; b.style.opacity = 0.16; }
    var z = mk('line', { x1: ml, x2: w - 4, y1: y(0), y2: y(0) }); z.style.stroke = 'var(--muted)';
    if (o.avg !== null && o.avg !== undefined) { var av = mk('line', { x1: ml, x2: w - 4, y1: y(o.avg), y2: y(o.avg), 'stroke-dasharray': '4 3' }); av.style.stroke = 'var(--fg)'; av.style.opacity = 0.7; }
    var band = (w - ml - 4) / cats.length, bw = Math.min(34, band * 0.62);
    cats.forEach(function (c, i) {
      var v = vals[i], x = ml + i * band + (band - bw) / 2;
      if (v !== null && v !== undefined) { var r = mk('rect', { x: x, y: Math.min(y(v), y(0)), width: bw, height: Math.max(1.5, Math.abs(y(v) - y(0))), rx: 3 }); r.style.fill = o.col[i]; var t = mk('text', { x: x + bw / 2, y: (v < 0 ? y(v) + 11 : y(v) - 3), 'text-anchor': 'middle', 'font-size': 9.5 }, v.toFixed(1)); t.style.fill = 'var(--fg)'; }
      var l = mk('text', { x: ml + i * band + band / 2, y: hg - 10, 'text-anchor': 'middle', 'font-size': 9.5 }, c); l.style.fill = 'var(--muted)';
      var hit = mk('rect', { x: ml + i * band, y: 0, width: band, height: hg - 20, fill: 'transparent' }); hit.addEventListener('pointerdown', function () { o.tap(i, box); });
    });
  }
  function costCard(row, now) {
    var det = h('details', 'card cost-card'); det.id = 'cc-' + row.k; det.open = state.cs === row.k;
    var now_ = now && now[row.k] ? now[row.k] : null, st = statusFor(now_, row.bench), hist = row.pct, last = hist[hist.length - 1];
    var sum = h('summary'); var left = h('div'); left.appendChild(h('h2', '', row.label));
    var sub = fx(last) + ' in FY2026' + (now_ ? ' · ' + now_.map(function (v) { return v.toFixed(1) + '%'; }).join(' / ') + (now.ann ? ' annualised (Apr-' + lastMonthLabel() + ' x 12/' + now.n + ')' : ' Apr-' + (lastMonthLabel())) : '') ; left.appendChild(h('div', 'sub', sub)); sum.appendChild(left);
    if (st) sum.appendChild(pill(st[0], st[1])); else if (row.trend) sum.appendChild(pill('6-yr trend ' + row.trend, ''));
    sum.insertAdjacentHTML('beforeend', '<svg class="chev" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>'); det.appendChild(sum);
    var body = h('div', 'pad');
    var cats = COST.fy.map(function (f) { return f.replace('FY20', 'FY'); }), vals = hist.slice(), col = hist.map(function () { return 'var(--mute)'; });
    if (now_) { now_.forEach(function (v, i) { cats.push(now_.length > 1 ? (i === 0 ? 'Net' : 'Gross') : (now.ann ? 'Annual' : 'YTD')); vals.push(v); col.push(i === 0 ? 'var(--c1)' : 'var(--c2)'); }); }
    var box = h('div', 'readout', 'Tap a bar to see the figures.'), host = h('div', 'chart');
    var lg = h('div', 'leg'); [['Earlier years', 'var(--mute)']].concat(now_ ? (now_.length > 1 ? [['This year net of stock build', 'var(--c1)'], ['This year gross', 'var(--c2)']] : [[now.ann ? 'This year annualised' : 'This year to date', 'var(--c1)']]) : []).forEach(function (x) { var sp = h('span'); var i = h('i'); i.style.background = x[1]; sp.appendChild(i); sp.appendChild(document.createTextNode(x[0])); lg.appendChild(sp); });
    if (row.avg !== null && row.avg !== undefined) { var sa = h('span', '', '- - 6-year average'); lg.appendChild(sa); } if (row.bench) { var sb = h('span'); var ib = h('i'); ib.style.background = 'var(--good)'; ib.style.opacity = 0.35; sb.appendChild(ib); sb.appendChild(document.createTextNode('Industry range')); lg.appendChild(sb); }
    body.appendChild(lg); body.appendChild(host); body.appendChild(box);
    var tap = function (i, bx) {
      var isNow = i >= COST.fy.length, rows = [];
      if (!isNow) { var rv = COST.revenue[i]; rows.push({ n: '% of sales', v: fx(row.pct[i]) }); if (row.amt && row.amt[i] !== null) rows.push({ n: 'Amount (Rs lakh)' + (row.est && row.est.indexOf(i) >= 0 ? ' (estimate)' : ''), v: fmt(row.amt[i]) }); rows.push({ n: 'Revenue (Rs lakh)', v: fmt(rv) }); tapRead(bx, COST.fy[i], rows); }
      else { rows.push({ n: '% of net sales', v: fx(vals[i]) }); var am = now.amt && now.amt[row.k] ? now.amt[row.k][i - COST.fy.length] : null; if (am !== null && am !== undefined) rows.push({ n: now.ann ? 'Annualised amount (Rs lakh)' : 'Amount to date (Rs lakh)', v: fmt(am) }); rows.push({ n: now.ann ? 'Annualised net sales (Rs lakh)' : 'Net sales to date (Rs lakh)', v: fmt(now.sales) }); rows.push({ n: 'Months', v: 'Apr to ' + lastMonthLabel() + (now.ann ? ', scaled to 12' : '') }); rows.push({ n: 'Basis', v: COSTBASIS[row.k] || '' }); tapRead(bx, now.ann ? 'This year, annual run-rate' : 'This year to date', rows); }
    };
    body.appendChild(h('p', 'note', now_ ? (COSTBASIS[row.k] || '') : 'This year to date is not available for this line (the MIS has no depreciation or finance cost).'));
    var tw = h('div', 'tw'), t = h('table'), th = h('thead'), tr = h('tr'); ['Year', row.amt ? 'Rs lakh' : '', '% of sales', 'Revenue'].forEach(function (x) { tr.appendChild(h('th', '', x)); }); th.appendChild(tr); t.appendChild(th); var tb = h('tbody');
    COST.fy.forEach(function (f, i) { var r = h('tr'); r.appendChild(h('td', '', f)); r.appendChild(h('td', '', row.amt && row.amt[i] !== null ? fmt(row.amt[i]) + (row.est && row.est.indexOf(i) >= 0 ? '~' : '') : '–')); r.appendChild(h('td', row.pct[i] < 0 ? 'neg' : '', fx(row.pct[i]))); r.appendChild(h('td', '', fmt(COST.revenue[i]))); tb.appendChild(r); });
    if (now_) { var cr = h('tr', 'tot'), ca = now.amt && now.amt[row.k] ? now.amt[row.k] : null; cr.appendChild(h('td', '', now.ann ? 'This year, annual*' : 'This year to date')); cr.appendChild(h('td', '', ca ? fmt(ca[0]) : '–')); cr.appendChild(h('td', '', fx(now_[0]))); cr.appendChild(h('td', '', fmt(now.sales))); tb.appendChild(cr); }
    t.appendChild(tb); tw.appendChild(t); body.appendChild(tw);
    if (now_ && now.ann) body.appendChild(h('p', 'note', '* Annual run-rate: the ' + now.n + ' months entered, scaled by 12/' + now.n + '. Percentages of sales are unchanged by scaling; amounts and sales are what change. It ignores seasonality.'));
    var meta = h('p', 'note'); meta.textContent = '6-year average ' + (row.avg !== null && row.avg !== undefined ? fx(row.avg) : 'n/a') + (row.bench ? '. Industry range ' + row.bench[0] + '-' + row.bench[1] + '%. ' + (row.assess || '') : '.'); body.appendChild(meta);
    if (row.look) { var lk = h('div', 'chk'); lk.style.padding = '0'; lk.appendChild(h('div', 'good', 'What to check: ' + row.look)); body.appendChild(lk); }
    if (row.flags && row.flags.length) { var fl = h('div', 'chk'); fl.style.padding = '0'; row.flags.forEach(function (f) { fl.appendChild(h('div', 'warn', f)); }); body.appendChild(fl); }
    det.appendChild(body);
    det.addEventListener('toggle', function () { if (det.open && !host.firstChild) pbars(host, box, cats, vals, { bench: row.bench || null, avg: row.avg, col: col, tap: tap }); });
    if (det.open) setTimeout(function () { if (!host.firstChild) pbars(host, box, cats, vals, { bench: row.bench || null, avg: row.avg, col: col, tap: tap }); }, 0);
    return det;
  }
  function lastMonthLabel() { var last = 1; for (var m = 1; m <= 12; m++) if (hasMonth(state.fy, m)) last = m; return SHORT[last - 1]; }
  function renderCost() {
    var v = $('#v-cost'); v.replaceChildren(); if (!COST) { v.appendChild(h('div', 'card empty', 'Cost check points are not loaded.')); return; }
    var now = costNow();
    var sc = h('section', 'card'), sp = h('div', 'pad'); sp.style.paddingTop = '14px'; sp.style.display = 'grid'; sp.style.gap = '.5rem';
    sp.appendChild(h('div', 'sub', 'Related views in the Data tab'));
    [['fc', 'Fixed cost (FC %) statement', window.MIS_FC], ['defr', 'Deferred expenditure', true], ['maint', 'Maintenance spends', window.MIS_MAINT]].forEach(function (q) { if (!q[2]) return; var bt = h('button', 'btn alt', q[1]); bt.type = 'button'; bt.addEventListener('click', function () { state.dv = q[0]; state.tab = 'data'; save(); render(); window.scrollTo(0, 0); }); sp.appendChild(bt); });
    if (sp.children.length > 1) { sc.appendChild(sp); v.appendChild(sc); }
    var fc = h('section', 'card'); var fp = h('div', 'pad'); fp.style.paddingTop = '14px';
    var opts = [['all', 'All check points']].concat(COST.rows.map(function (r, i) { return [r.k, (i + 1) + '. ' + r.label]; }));
    fp.appendChild(sel2('cost-sel', 'Select a check point', opts, state.cs, function (x) { state.cs = x; }, renderCost)); 
    fp.appendChild(sel2('cost-basis', 'This year basis', [['ytd', 'Year to date (Apr to ' + lastMonthLabel() + ')'], ['ann', 'Annual (full-year run-rate)']], state.cb, function (x) { state.cb = x; }, renderCost));
    fp.appendChild(h('p', 'note', 'Tap a check point to roll it open: six years against the industry range, this year to date from the MIS, and the data flags. Tap a bar for the figures.'));
    fc.appendChild(fp); v.appendChild(fc);
    if (state.cs === 'all') {
      var ov = h('section', 'card'); var oh = h('div', 'hd'); oh.style.cursor = 'default'; var ol = h('div'); ol.appendChild(h('h2', '', 'All cost check points, % of sales')); ol.appendChild(h('div', 'sub', 'Tap a row to open it')); oh.appendChild(ol); ov.appendChild(oh);
      var tw = h('div', 'tw'), t = h('table'), th = h('thead'), tr = h('tr'); ['Check point'].concat(COST.fy.map(function (f) { return f.replace('FY20', 'FY'); })).concat(['6-yr avg', now && now.ann ? 'Annual*' : 'This year']).forEach(function (x) { tr.appendChild(h('th', '', x)); }); th.appendChild(tr); t.appendChild(th); var tb = h('tbody');
      COST.rows.forEach(function (r) { var row = h('tr'); row.style.cursor = 'pointer'; row.appendChild(h('td', '', r.label)); r.pct.forEach(function (p) { row.appendChild(h('td', p < 0 ? 'neg' : '', p.toFixed(1))); }); row.appendChild(h('td', '', r.avg !== null && r.avg !== undefined ? r.avg.toFixed(1) : '–')); var nw = now && now[r.k]; row.appendChild(h('td', '', nw ? nw.map(function (x) { return x.toFixed(1); }).join('/') : '–')); row.addEventListener('click', function () { state.cs = r.k; save(); renderCost(); window.scrollTo(0, 0); }); tb.appendChild(row); });
      t.appendChild(tb); tw.appendChild(t); ov.appendChild(tw); v.appendChild(ov);
    }
    COST.rows.forEach(function (r) { if (state.cs === 'all' || state.cs === r.k) v.appendChild(costCard(r, now)); });
    if (COST.checks && COST.checks.length) { var dc = card2('Cross-checks to resolve', 'Between the PDF, the MIS and the accounts'); var ul = h('ul', 'notes'); COST.checks.forEach(function (c) { ul.appendChild(h('li', '', c)); }); dc._p.appendChild(ul); v.appendChild(dc); }
    if (now) v.appendChild(h('p', 'note', (now.ann ? 'Annual run-rate: ' + now.n + ' months entered, scaled by 12/' + now.n + ', net sales ' + fmt(now.sales) + ' Rs lakh. ' : 'This year to date: ' + now.n + ' months entered, net sales ' + fmt(now.sales) + ' Rs lakh. ') + 'MIS cost lines are grouped as the PDF groups them, but the two sources are not identical, so read the comparison as indicative.'));
  }

  /* ---------- income dashboard: operational profit, rent income, total income ---------- */
  function incRows(fy) {
    var rows = [], cur = fyHasEntries(fy), g = function (m, meas) { var q = mval(fy, meas, 'm' + m); return q === undefined ? null : q; };
    for (var m = 1; m <= 12; m++) {
      var a = g(m, 'npo'), b = g(m, 'storage'), note = '';
      if (!cur && m === 9) { var y = HIST.years[fy], q3 = y ? [mval(fy, 'npo', 'q3'), mval(fy, 'storage', 'q3')] : [null, null], o = [g(7, 'npo'), g(8, 'npo')], r = [g(7, 'storage'), g(8, 'storage')]; if (q3[0] !== null && o[0] !== null && o[1] !== null) { a = q3[0] - o[0] - o[1]; b = q3[1] === null || r[0] === null || r[1] === null ? null : q3[1] - r[0] - r[1]; note = 'derived'; } }
      if (a === null && b === null) continue;
      var d = cur ? calc(m, fy).defr : 0;
      rows.push({ k: 'm' + m, m: m, label: SHORT[m - 1] + (note ? '^' : ''), npo: a, stor: b, defr: d || 0 });
    }
    if (!cur) { var qa = mval(fy, 'npo', 'q4'), qb = mval(fy, 'storage', 'q4'); if (qa !== null || qb !== null) rows.push({ k: 'q4', m: null, label: 'Jan-Mar', npo: qa, stor: qb, defr: 0 }); }
    return rows;
  }
  function tot(r) { return r.npo === null || r.stor === null ? (r.npo === null ? r.stor : r.npo) : r.npo + r.stor; }
  function pctc(a, b) { if (a === null || a === undefined || b === null || b === undefined) return ['n/a', '']; if (b <= 0) return ['n/m', '']; var g = (a / b - 1) * 100; return [(g > 0 ? '+' : '') + g.toFixed(1) + '%', g < -0.05 ? 'neg' : '']; }
  function renderInc() {
    var v = $('#v-inc'); v.replaceChildren();
    var yrs = Object.keys(HIST.years).filter(function (y) { return !fyHasEntries(y); }).sort(); fyList().forEach(function (y) { if (yrs.indexOf(y) < 0) yrs.push(y); }); yrs.sort();
    if (!yrs.length) { v.appendChild(h('div', 'card empty', 'No figures yet.')); return; }
    var curY = yrs.filter(fyHasEntries).pop() || null;
    if (yrs.indexOf(state.iny) < 0) state.iny = curY || yrs[yrs.length - 1];
    var fy = state.iny, yi = yrs.indexOf(fy), pfy = yi > 0 ? yrs[yi - 1] : null, rows = incRows(fy), prows = pfy ? incRows(pfy) : [];
    var byK = function (rs, k) { return rs.filter(function (r) { return r.k === k; })[0] || null; };
    var lastK = rows.length ? rows[rows.length - 1].k : null, isCur = fyHasEntries(fy);
    var mopts = [['all', isCur ? 'Year to date, all months entered' : 'Full year']].concat(rows.filter(function (r) { return r.m; }).map(function (r) { return [r.k, MONTHS[r.m - 1]]; }));
    if (!mopts.some(function (o) { return o[0] === state.inm; })) state.inm = isCur && lastK ? lastK : 'all';
    var fc = h('section', 'card'), fp = h('div', 'pad'); fp.style.paddingTop = '14px'; fp.style.display = 'grid'; fp.style.gap = '.6rem';
    fp.appendChild(sel2('inc-year', 'Year', yrs.map(function (y) { return [y, y + (fyHasEntries(y) ? ' (months entered)' : '')]; }), fy, function (x) { state.iny = x; state.inm = ''; }, renderInc));
    fp.appendChild(sel2('inc-month', 'Month', mopts, state.inm, function (x) { state.inm = x; }, renderInc));
    fp.appendChild(sel2('inc-basis', 'Trend against', [['mom', 'Previous month'], ['yoy', 'Same month last year']], state.inb, function (x) { state.inb = x; }, renderInc));
    fc.appendChild(fp); v.appendChild(fc);

    var ref = function (r) { if (!r) return null; if (state.inb === 'yoy') return byK(prows, r.k); if (!r.m || r.m === 1) return null; return byK(rows, 'm' + (r.m - 1)); };
    var refLabel = state.inb === 'yoy' ? 'same month ' + (pfy || 'last year') : 'previous month';
    var sumOf = function (rs, ks) { var a = 0, b = 0, ok = true; ks.forEach(function (k) { var r = byK(rs, k); if (!r || r.npo === null || r.stor === null) ok = false; else { a += r.npo; b += r.stor; } }); return ok ? { npo: a, stor: b } : null; };
    var sel = state.inm, cur, prv, scope, defr = 0;
    if (sel === 'all') { var ks = rows.filter(function (r) { return r.m; }).map(function (r) { return r.k; }); cur = sumOf(rows, ks); prv = pfy ? sumOf(prows, ks) : null; scope = isCur ? 'Apr to ' + SHORT[rows[rows.length - 1].m - 1] + ' ' + fy : 'Full year ' + fy; if (!isCur) { cur = { npo: mval(fy, 'npo', 'fy'), stor: mval(fy, 'storage', 'fy') }; prv = pfy && !fyHasEntries(pfy) ? { npo: mval(pfy, 'npo', 'fy'), stor: mval(pfy, 'storage', 'fy') } : null; } refLabel = pfy ? (isCur ? 'same months of ' + pfy : pfy) : 'previous year'; rows.forEach(function (r) { defr += r.defr || 0; }); }
    else { var r0 = byK(rows, sel), rf = ref(r0); cur = r0 ? { npo: r0.npo, stor: r0.stor } : null; prv = rf ? { npo: rf.npo, stor: rf.stor } : null; scope = MONTHS[r0.m - 1] + ' ' + fy; defr = r0 ? r0.defr || 0 : 0; }
    var kp = h('div', 'kpis');
    [['Operational profit', 'npo', 'c1'], ['Rent / storage income', 'stor', 'c2'], ['Total income', 'tot', 'good']].forEach(function (d) {
      var val = cur ? (d[1] === 'tot' ? (cur.npo === null || cur.stor === null ? null : cur.npo + cur.stor) : cur[d[1]]) : null, pv = prv ? (d[1] === 'tot' ? (prv.npo === null || prv.stor === null ? null : prv.npo + prv.stor) : prv[d[1]]) : null;
      var c = pctc(val, pv), kc = h('div', 'kpi' + (d[1] === 'tot' ? ' wide' : '')); kc.appendChild(h('div', 'l', d[0] + ', ' + scope));
      var vv = h('div', 'v' + (val !== null && val < -0.005 ? ' neg' : ''), val === null ? 'n/a' : fmt(val)); kc.appendChild(vv);
      var nn = c[0] === 'n/a' ? 'No ' + refLabel + ' figure' : c[0] + ' vs ' + refLabel + (pv !== null && val !== null ? ' (' + (val - pv >= 0 ? '+' : '') + fmt(val - pv) + ' Rs. lakh)' : ''); var ne = h('div', 'n', nn); if (c[1]) ne.style.color = 'var(--bad)'; kc.appendChild(ne); kp.appendChild(kc);
    });
    v.appendChild(kp);
    if (defr) v.appendChild(h('p', 'note', 'Deferred revenue expense of ' + fmt(defr) + ' Rs. lakh in this period is charged after operating profit. It is not in the figures above. PBT after it is ' + fmt((cur.npo || 0) + (cur.stor || 0) - defr) + '.'));

    var cc = card2('Month by month', fy + ', Rs. lakh. Tap a bar for the figures.');
    var mr = rows.filter(function (r) { return r.npo !== null || r.stor !== null; });
    cc._p.appendChild(legendY(null, [{ n: 'Operational profit', c: 'var(--c1)' }, { n: 'Rent / storage income', c: 'var(--c2)' }, { n: 'Total income', c: 'var(--good)' }]));
    var hb = h('div', 'chart'), bx = readoutBox(); cc._p.appendChild(hb); cc._p.appendChild(bx); v.appendChild(cc);
    gbars(hb, bx, mr.map(function (r) { return r.k === 'q4' ? 'Q4' : r.label.replace('^', ''); }), [{ n: 'Operational profit', c: 'var(--c1)', v: mr.map(function (r) { return r.npo; }) }, { n: 'Rent / storage', c: 'var(--c2)', v: mr.map(function (r) { return r.stor; }) }, { n: 'Total income', c: 'var(--good)', v: mr.map(function (r) { return tot(r); }) }]);

    var tc = card2('Monthly table', 'Trend against the ' + refLabel.replace('same months of ', 'same month of ') + ' (change in %)');
    var tw = h('div', 'tw'), t = h('table'), th = h('thead'), tr = h('tr'); var anyD = rows.some(function (r) { return r.defr; });
    ['Month', 'Op. profit', 'Trend', 'Rent / storage', 'Trend', 'Total income', 'Trend'].concat(anyD ? ['Deferred exp.', 'PBT'] : []).forEach(function (x) { tr.appendChild(h('th', '', x)); }); th.appendChild(tr); t.appendChild(th); var tb = h('tbody');
    var cellN = function (x, cls) { return h('td', cls || (x !== null && x < -0.005 ? 'neg' : ''), x === null || x === undefined ? 'n/a' : fmt(x)); };
    rows.forEach(function (r) {
      var rf = ref(r), row = h('tr', r.k === state.inm ? 'tot' : ''); row.appendChild(h('td', '', r.label)); var tt = tot(r), rt = rf ? tot(rf) : null;
      row.appendChild(cellN(r.npo)); var c1 = pctc(r.npo, rf ? rf.npo : null); row.appendChild(h('td', c1[1], c1[0]));
      row.appendChild(cellN(r.stor)); var c2 = pctc(r.stor, rf ? rf.stor : null); row.appendChild(h('td', c2[1], c2[0]));
      row.appendChild(cellN(tt)); var c3 = pctc(tt, rt); row.appendChild(h('td', c3[1], c3[0]));
      if (anyD) { row.appendChild(cellN(r.defr || 0)); row.appendChild(cellN(tt === null ? null : tt - (r.defr || 0))); }
      row.style.cursor = 'pointer'; row.addEventListener('click', function () { if (r.m) { state.inm = r.k; save(); renderInc(); window.scrollTo(0, 0); } });
      tb.appendChild(row);
    });
    t.className = 'tinc'; t.appendChild(tb); tw.appendChild(t); tc._p.appendChild(tw);
    var nt = 'Operational profit is the MIS "net profit from operations". Rent / storage income is the storage facility income. Total income is the two together. It equals the published PBT for 2024-25 and 2025-26. For 2023-24 the published PBT is lower than the two added together, and the published figures do not say why.';
    if (!isCur) nt += ' ^ December is the October-December quarter less October and November. The published monthly figures stop at November, so January to March is one quarter row. Tap a row to see that month above.';
    else nt += ' Tap a row to see that month above.';
    tc._p.appendChild(h('p', 'note', nt)); v.appendChild(tc);

    var yc = card2('Year by year', 'Full years, and the current year against the same months last year');
    var tw2 = h('div', 'tw'), t2 = h('table'), th2 = h('thead'), tr2 = h('tr'); ['Year', 'Op. profit', 'Trend', 'Rent / storage', 'Trend', 'Total income', 'Trend'].forEach(function (x) { tr2.appendChild(h('th', '', x)); }); th2.appendChild(tr2); t2.appendChild(th2); var tb2 = h('tbody');
    var yTot = function (y) { if (!fyHasEntries(y)) { var pa = mval(y, 'npo', 'fy'), pb = mval(y, 'storage', 'fy'); return pa === null || pb === null ? null : { npo: pa, stor: pb, keys: [], part: false }; } var rs = incRows(y), c = fyHasEntries(y), a = 0, b = 0, n = 0, keys = []; rs.forEach(function (r) { if (r.npo !== null && r.stor !== null) { a += r.npo; b += r.stor; n++; keys.push(r.k); } }); return n ? { npo: a, stor: b, keys: keys, part: c && n < 12 } : null; };
    yrs.forEach(function (y, i) {
      var T = yTot(y), P = i > 0 ? yTot(yrs[i - 1]) : null, cmp = null; if (T && P) { if (T.part) { var pr = incRows(yrs[i - 1]), a2 = 0, b2 = 0, ok = true; T.keys.forEach(function (k) { var r = byK(pr, k); if (!r || r.npo === null || r.stor === null) ok = false; else { a2 += r.npo; b2 += r.stor; } }); cmp = ok ? { npo: a2, stor: b2 } : null; } else cmp = P; }
      var row = h('tr', y === fy ? 'tot' : ''); row.appendChild(h('td', '', y + (T && T.part ? '*' : '')));
      if (!T) { for (var k = 0; k < 6; k++) row.appendChild(h('td', '', 'n/a')); tb2.appendChild(row); return; }
      var tt = T.npo + T.stor, ct = cmp ? cmp.npo + cmp.stor : null; row.appendChild(cellN(T.npo)); var d1 = pctc(T.npo, cmp ? cmp.npo : null); row.appendChild(h('td', d1[1], d1[0])); row.appendChild(cellN(T.stor)); var d2 = pctc(T.stor, cmp ? cmp.stor : null); row.appendChild(h('td', d2[1], d2[0])); row.appendChild(cellN(tt)); var d3 = pctc(tt, ct); row.appendChild(h('td', d3[1], d3[0])); tb2.appendChild(row);
    });
    t2.className = 'tinc'; t2.appendChild(tb2); tw2.appendChild(t2); yc._p.appendChild(tw2);
    yc._p.appendChild(h('p', 'note', '* Part year: April to ' + (curY ? SHORT[incRows(curY).filter(function (r) { return r.m; }).pop().m - 1] : '') + ', compared with the same months of the previous year. n/m means the earlier figure is zero or a loss, so a percentage is not meaningful. The earliest year (2023-24) has no earlier year to compare with in this app. Full-year figures for the published years exclude months not yet reported.'));
    v.appendChild(yc);
  }

  /* ---------- shell ---------- */
  var VIEWS = { in: null, out: renderOut, yr: renderYr, data: renderData, inc: renderInc, cost: renderCost, cx: renderCapexTab, more: renderMore };
  function render() {
    document.querySelectorAll('.view').forEach(function (e) { e.classList.toggle('on', e.id === 'v-' + state.tab); });
    document.querySelectorAll('nav.tabs button').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.tab === state.tab ? 'true' : 'false'); });
    var blocked = histOnly(state.fy) && (state.tab === 'in' || state.tab === 'out' || state.tab === 'yr');
    if (blocked) { var vv = $('#v-' + state.tab); vv.replaceChildren(); var nc = h('div', 'card'); var nh = h('div', 'hd'); nh.style.cursor = 'default'; nh.appendChild(h('h2', '', state.fy + ' key figures only')); nc.appendChild(nh);
      var np = h('div', 'pad'); np.appendChild(h('p', 'note', 'For ' + state.fy + ' only the published key figures and the cost-sheet contribution are available, not line-by-line inputs. The published figures are below; the Data tab has filters and the cost sheet.'));
      var nb = h('button', 'btn', 'Open Data tab'); nb.type = 'button'; nb.style.marginTop = '.6rem'; nb.addEventListener('click', function () { state.dy = state.fy; state.tab = 'data'; save(); render(); window.scrollTo(0, 0); }); np.appendChild(nb); nc.appendChild(np); vv.appendChild(nc); vv.appendChild(histTable(state.fy)); }
    else if (VIEWS[state.tab]) VIEWS[state.tab]();
    refresh();
  }
  var ms = $('#month'); MONTHS.forEach(function (n, i) { ms.appendChild(new Option(n, i + 1)); }); ms.value = state.month;
  function allFYs() { var set = {}; Object.keys(HIST.years).forEach(function (k) { set[k] = 1; }); Object.keys(state.data).forEach(function (k) { set[k] = 1; }); set['2026-27'] = 1; set['2027-28'] = 1; set[state.fy] = 1; return Object.keys(set).sort(); }
  function buildFY() { var f = $('#fy'); f.replaceChildren(); allFYs().forEach(function (y) { f.appendChild(new Option(y, y)); }); f.value = state.fy; }
  buildFY();
  ms.addEventListener('change', function () { state.month = +ms.value; save(); loadInputs(); render(); });
  $('#fy').addEventListener('change', function () { state.fy = $('#fy').value; save(); loadInputs(); render(); });
  document.querySelectorAll('nav.tabs button').forEach(function (b) { b.addEventListener('click', function () { state.tab = b.dataset.tab; save(); render(); window.scrollTo(0, 0); }); });
  $('#theme').addEventListener('click', function () {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark' || (!document.documentElement.getAttribute('data-theme') && matchMedia('(prefers-color-scheme: dark)').matches);
    state.theme = dark ? 'light' : 'dark'; applyTheme(); save();
  });
  if (!COST) { var cb = document.querySelector('nav.tabs button[data-tab=cost]'); if (cb) cb.hidden = true; }
  buildInputs(); render();
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) navigator.serviceWorker.register('sw.js').catch(function () {});
  window.__mis = { calc: calc, state: state, md: md };
})();

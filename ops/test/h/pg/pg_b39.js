// B39: Manpower supply + Subcontract quotes on the editor (the page + the REAL server in jsdom): node pg_b39.js <dir with .gs + Office.html>
process.env.GSDIR = process.argv[2];
const { ctx } = require('../h/run.js'), vm = require('vm'), fs = require('fs'), { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2] + '/Office.html', 'utf8');
const V = s => vm.runInContext(s, ctx);
V(`var PE = oMemEnv_(); OFFICE_ENV_ = PE; OFFICE_CFG_.kdfIters = 3; OFFICE_CFG_.maxPerMin = 1e9;
  var PD = pdfTestDb_(); upgradeQT(PD); PD.ensureColumn('Quotes', 'PDF'); try { upgradeO7(PD); } catch (e) {}
  PE.clock.db = PD; PE.clock.now = Date.now();
  PD.insert('Staff', [{ StaffID: 'STF-0001', Name: 'Jamal Uddin' }, { StaffID: 'STF-0002', Name: 'Md. Junaid' }]);
  nextIds(PD, 'Q', 4, new Date());
  [['RL-STD-20', 'Ringlock', 'Yes', 'No'], ['BD-ST-207', 'Board', 'Yes', 'Yes'], ['TC-TUBE-3', 'Tube & coupler', 'Yes', 'Yes'], ['SV-TRANS', 'Service', 'No', 'No'], ['SV-AREA-M2', 'Service', 'No', 'No'], ['SV-ERECT', 'Service', 'No', 'No']].forEach(function (x) {
    PD.update('Items', must(PD, 'Items', 'ItemCode', x[0]), { Category: x[1], ForHire: x[2], ForSale: x[3], SalePrice: x[0] === 'TC-TUBE-3' ? 1250 : '' }); });
  oQeScopeAdd_(PD); upgradeMP(PD);
  ['dir@p.com|D', 'sales@p.com|SC2', 'view@p.com|SC1', 'yard@p.com|YW2'].forEach(function (x) { var p = x.split('|'), a = p[1] === 'D' ? oDir_() : p[1] === 'SC2' ? { SC: 2 } : p[1] === 'SC1' ? { SC: 1 } : { YW: 2, PS: 1 };
    oSaveLogin_(PE, { email: p[0], name: p[0].split('@')[0] + ' user', depts: a, password: 'GoodPass1' }); });
  var PMADE = 0; QF5_STUB_ = { make: function (d, w, n) { var u = 'https://drive.google.com/file/d/PG' + (++PMADE) + 'abcdefghijklmnopqrstuv/view'; d.update('Quotes', must(d, 'Quotes', 'QuoteNo', n), { PDF: u }); return { url: u, file: 'x.pdf', placeholders: 0 }; }, drive: { name: function () { return ''; }, trash: function () {} } };`);
let calls = [], TT0 = '';
function makeDom() {
  const dom = new JSDOM(html.replace(/<script>/, '<script>window.__ok=1;'), { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://x.test/exec',
    beforeParse(w) {
      w.google = { script: { get run() { let ok = () => {}, fail = () => {};
        const p = new Proxy({}, { get(_, k) {
          if (k === 'withSuccessHandler') return f => { ok = f; return p; };
          if (k === 'withFailureHandler') return f => { fail = f; return p; };
          return (...args) => { calls.push(k); setTimeout(() => {
            try { ctx.__a = JSON.parse(JSON.stringify(args)); const r = V(k + '.apply(null, __a)'); ok(r === undefined ? null : JSON.parse(JSON.stringify(r))); }
            catch (e) { (global.ERRS = global.ERRS || []).push(k + ':' + e.message); fail(new w.Error(e.message)); } }, 1); };
        } }); return p; } } };
      w.open = () => null; w.CONFIRM2_AUTO = true; /* B21: the 2nd cancel box is tested in pg_b21 */ w.HTMLElement.prototype.scrollIntoView = function () {};
    } });
  return dom;
}
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) pass++; else { fail++; console.log('FAIL ' + n + (extra !== undefined ? ' :: ' + JSON.stringify(extra).slice(0, 300) : '')); } };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let dom = makeDom(), w = dom.window, d = w.document;
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const change = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); };
  const key = (el, k) => el.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true }));
  const focus = el => { el.focus(); el.dispatchEvent(new w.FocusEvent('focusin', { bubbles: true })); el.dispatchEvent(new w.FocusEvent('focus')); };
  const toast = () => $('#toast').textContent;
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]');
  const pickOp = txt => $$('#qepick .op').find(b => b.textContent.indexOf(txt) >= 0);
  const row = i => $('#qerows tr[data-r="' + i + '"]'), cell = (i, f) => row(i).querySelector('[data-f="' + f + '"]');
  const db = s => V(s);
  const sizes = no => db("PD.rows('QuoteLines').filter(function(l){return l.QuoteNo==='" + no + "'}).sort(function(a,b){return a.LineNo-b.LineNo}).map(function(l){return String(l.SizeText||'')}).join('|')");
  await login('sales@p.com');
  const pickTo = async (ty) => {
    if (!$('.qe-type')) { click($('#qeback')); await wait(30); click(tile('newquote')); await wait(60); }
    click($('.qe-type[data-t="' + ty + '"]')); await wait(10);
    focus($('#qecu')); type($('#qecu'), 'test'); await wait(10); click(pickOp('Test Client')); await wait(10);
    focus($('#qesi')); await wait(10); click(pickOp('Tower A')); await wait(10);
  };
  const rows = no => db("PD.rows('QuoteLines').filter(function(l){return l.QuoteNo==='" + no + "'}).sort(function(a,b){return a.LineNo-b.LineNo}).map(function(l){return [l.ItemCode,l.Unit,l.Billing,l.Qty,l.Rate].join(':')}).join('|')");
  await wait(30);
  click(tile('newquote')); await wait(60);
  ok('T1 the two new types are offered (set-up done), enabled, no set-up note', $('.qe-type[data-t="Manpower"]') && !$('.qe-type[data-t="Manpower"]').disabled && $('.qe-type[data-t="Subcontract"]') && !$('.qe-type[data-t="Subcontract"]').disabled && !/one-time set-up/.test($('#qe').textContent));
  await pickTo('Manpower');
  focus(cell(0, 'desc')); await wait(10);
  ok('T2 Manpower picker lists the worker types only (no hire items)', $$('#qepick .op').map(b => b.textContent).join('|').indexOf('Scaffolder') >= 0 && $$('#qepick .op').every(b => !/Ringlock/.test(b.textContent)), $$('#qepick .op').map(b => b.textContent));
  click(pickOp('Scaffolder')); await wait(10);
  ok('T3 Scaffolder: unit man-day, rate 1500 (150 × 10 hours), qty empty, size read-only', cell(0, 'unit').value === 'man-day' && cell(0, 'rate').value === '1500' && cell(0, 'qty').value === '' && cell(0, 'size').readOnly, [cell(0, 'unit').value, cell(0, 'rate').value]);
  const opts = [...cell(0, 'unit').options].map(o => o.value);
  ok('T4 units: man-day / man-hour / man-month first, no "/ month" rental units', opts.slice(0, 3).join() === 'man-day,man-hour,man-month' && !opts.some(o => / \/ (month|week|day)$/.test(o)), opts);
  click($('#qeaddr')); await wait(10);
  focus(cell(1, 'desc')); await wait(10); click(pickOp('Overtime')); await wait(10);
  ok('T5 Overtime: man-hour at 225 (150 × 1.5)', cell(1, 'unit').value === 'man-hour' && cell(1, 'rate').value === '225', [cell(1, 'unit').value, cell(1, 'rate').value]);
  type(cell(0, 'qty'), '20'); type(cell(0, 'rate'), '1400'); type(cell(1, 'qty'), '40');
  ok('T6 every rate stays editable (1400 typed)', cell(0, 'rate').value === '1400');
  click($('#qesave')); await wait(90);
  const no = db("PD.rows('Quotes').slice(-1)[0].QuoteNo");
  ok('T7 saved as Manpower: both lines One-off, typed rate kept', db("PD.rows('Quotes').slice(-1)[0].QuoteType") === 'Manpower' && rows(no) === 'MP-SCF:man-day:One-off:20:1400|MP-OT:man-hour:One-off:40:225', [toast(), rows(no)]);
  await wait(40);
  const vt = ($('#app') || d.body).textContent;
  ok('T8 the quote view shows the editable terms: hourly rate, paid hours, overtime, billing', /Hourly rate/.test(vt) && /Paid hours in a day/.test(vt) && /Overtime rate/.test(vt) && /Bills and payments/.test(vt), vt.slice(0, 200));
  for (let i = 0; i < 4 && !tile('newquote'); i++) { const b = $('#qback') || $('#qeback') || $('.back,[data-back],#back'); if (!b) break; click(b); await wait(40); }
  if (!tile('newquote')) console.log('STATE', ($('#app')||d.body).textContent.slice(0,150), [...$$('button,.tile,.tab')].slice(0,12).map(x=>x.id||x.className).join());
  await pickTo('Subcontract');
  focus(cell(0, 'desc')); await wait(10); click(pickOp('External scaffold')); await wait(10);
  ok('T9 Subcontract scope: unit m³, rate 150, measure (📐) offered in Size', cell(0, 'unit').value === 'm³' && cell(0, 'rate').value === '150' && /📐/.test(cell(0, 'size').placeholder), [cell(0, 'unit').value, cell(0, 'rate').value, cell(0, 'size').placeholder]);
  ok('T10 no kit / paste buttons on the new types', !$('#qekit') && !$('#qepaste'));
  w.qeDimDlg(0); await wait(20); const dm = $('#dmo');
  ok('T12 Subcontract measure dialog: priced per One-off, Month / Week / Day not offered', !!dm && dm.value === '' && [...dm.options].filter(o => o.disabled).length === 3, dm && [dm.value, [...dm.options].map(o => o.disabled)]);
  click($('#dno')); await wait(20);
  type(cell(0, 'qty'), '360'); click($('#qesave')); await wait(90);
  const no2 = db("PD.rows('Quotes').slice(-1)[0].QuoteNo");
  ok('T11 saved as Subcontract: 360 m³ at 150', db("PD.rows('Quotes').slice(-1)[0].QuoteType") === 'Subcontract' && rows(no2) === 'SC-EXT:m³:One-off:360:150', [toast(), rows(no2)]);
  console.log('page', pass + '/' + (pass + fail));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(2); });

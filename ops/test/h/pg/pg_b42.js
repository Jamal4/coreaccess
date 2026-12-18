// B42: feet units ft / sq ft / cu ft on the quote editor (the page + the REAL server in jsdom): node pg_b42.js <dir with .gs + Office.html>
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
  oQeScopeAdd_(PD);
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
  const pickU = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true })); };
  const need = async n => { while ($$('#qerows tr[data-r]').length < n) { click($('#qeaddr')); await wait(20); } };
  const units = () => $$('#qerows tr[data-r="0"] select[data-f="unit"] option').map(o => o.value);
  const lineUnits = no => db("PD.rows('QuoteLines').filter(function(l){return l.QuoteNo==='" + no + "'}).sort(function(a,b){return a.LineNo-b.LineNo}).map(function(l){return l.Unit+':'+l.Billing}).join('|')");
  await login('sales@p.com');
  click(tile('newquote')); await wait(60);
  click($('.qe-type[data-t="Sale"]')); await wait(10);
  focus($('#qecu')); type($('#qecu'), 'test'); await wait(10); click(pickOp('Test Client')); await wait(10);
  focus($('#qesi')); await wait(10); click(pickOp('Tower A')); await wait(10);
  focus(cell(0, 'desc')); await wait(10); click(pickOp('BD-ST-207')); await wait(10);
  const u0 = units(), im = u0.indexOf('m³');
  ok('F1 the unit list offers ft, sq ft and cu ft right after m³ (next to m, m², m³), the old units still there', im > 0 && u0.slice(im, im + 4).join() === 'm³,ft,sq ft,cu ft' && ['m', 'm²', 'set', 'nos', 'pc'].every(x => u0.indexOf(x) >= 0), u0);
  ok('F2 no "ft / day", "sq ft / week" or other variants on a Sale line', !u0.some(x => /ft \//.test(x)), u0.filter(x => /ft/.test(x)));
  type(cell(0, 'qty'), '10'); type(cell(0, 'rate'), '50'); pickU(cell(0, 'unit'), 'ft');
  await need(2); focus(cell(1, 'desc')); await wait(10); click(pickOp('BD-ST-207')); await wait(10); type(cell(1, 'qty'), '20'); type(cell(1, 'rate'), '8'); pickU(cell(1, 'unit'), 'sq ft');
  await need(3); focus(cell(2, 'desc')); await wait(10); click(pickOp('BD-ST-207')); await wait(10); type(cell(2, 'qty'), '3'); type(cell(2, 'rate'), '120'); pickU(cell(2, 'unit'), 'cu ft');
  ok('F3 the picked units sit in the three unit boxes', [0, 1, 2].map(i => cell(i, 'unit').value).join() === 'ft,sq ft,cu ft', [0, 1, 2].map(i => cell(i, 'unit').value));
  click($('#qesave')); await wait(100);
  const no = db("PD.rows('Quotes').slice(-1)[0].QuoteNo");
  ok('F4 saved: each new unit is stored as picked (one-off billing)', lineUnits(no) === 'ft:One-off|sq ft:One-off|cu ft:One-off', [toast(), lineUnits(no)]);
  await wait(40);
  const vt = ($('.ltab') || {}).textContent || '';
  ok('F5 the quote view shows ft, sq ft and cu ft', vt.indexOf('10ft50.00') >= 0 && vt.indexOf('20sq ft8.00') >= 0 && vt.indexOf('3cu ft120.00') >= 0, vt.slice(0, 300));
  click($('#qedit')); await wait(60);
  ok('F6 edit reopens with the same three units', [0, 1, 2].map(i => cell(i, 'unit').value).join() === 'ft,sq ft,cu ft', [0, 1, 2].map(i => cell(i, 'unit').value));
  pickU(cell(1, 'unit'), 'm²'); click($('#qesave')); await wait(100);
  ok('F7 changing one back to m² saves; the other two keep their feet units', lineUnits(no) === 'ft:One-off|m²:One-off|cu ft:One-off', [toast(), lineUnits(no)]);
  console.log('page', pass + '/' + (pass + fail));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(2); });

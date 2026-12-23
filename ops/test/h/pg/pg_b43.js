// B43: tube diameter / thickness dropdowns in Size (the page + the REAL server in jsdom): node pg_b43.js <dir with .gs + Office.html>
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
  PD.update('Items', must(PD, 'Items', 'ItemCode', 'TC-TUBE-3'), { Name: 'MS tube', Size: '3000 mm' });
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
  click(tile('newquote')); await wait(60);
  click($('.qe-type[data-t="Sale"]')); await wait(10);
  focus($('#qecu')); type($('#qecu'), 'test'); await wait(10); click(pickOp('Test Client')); await wait(10);
  focus($('#qesi')); await wait(10); click(pickOp('Tower A')); await wait(10);
  focus(cell(0, 'desc')); await wait(10); click(pickOp('MS tube')); await wait(10);
  const opts = f => [...cell(0, f).options].map(o => o.value).join();
  ok('T1 picked tube: plain name, Dia and Thk blank', cell(0, 'desc').value === 'MS tube' && cell(0, 'tod').value === '' && cell(0, 'tth').value === '', [cell(0, 'desc').value, cell(0, 'tod').value]);
  ok('T2 options', opts('tth') === ',2.65,2.9,3.2' && opts('tod') === ',42.4,48.3,60.3', [opts('tth'), opts('tod')]);
  change(cell(0, 'tth'), '3.2'); cell(0, 'tth').dispatchEvent(new w.Event('input', { bubbles: true })); await wait(10);
  ok('T3 thickness alone, then diameter', cell(0, 'tth').value === '3.2' && cell(0, 'tod').value === '', cell(0, 'tth').value);
  click(row(0).querySelector('[data-a="addod"]')); await wait(10);
  ok('T4 + opens a box for another diameter', cell(0, 'tod').tagName === 'INPUT');
  cell(0, 'tod').value = '76.1'; cell(0, 'tod').dispatchEvent(new w.Event('input', { bubbles: true }));
  ok('T5 typing does not redraw the box', cell(0, 'tod').tagName === 'INPUT' && cell(0, 'tod').value === '76.1');
  key(cell(0, 'tod'), 'Enter'); await wait(10);
  ok('T6 Enter adds it and selects it', cell(0, 'tod').tagName === 'SELECT' && cell(0, 'tod').value === '76.1', opts('tod'));
  click(row(0).querySelector('[data-a="addth"]')); await wait(10); change(cell(0, 'tth'), 'abc'); await wait(10);
  ok('T7 a bad value is refused, the old one stays', cell(0, 'tth').value === '3.2');
  ok('T8 kg is in the unit list', [...cell(0, 'unit').options].some(o => o.value === 'kg'));
  change(cell(0, 'unit'), 'kg'); cell(0, 'unit').dispatchEvent(new w.Event('input', { bubbles: true }));
  type(cell(0, 'qty'), '5'); type(cell(0, 'rate'), '100'); click($('#qesave')); await wait(80);
  const no = db("PD.rows('Quotes').slice(-1)[0].QuoteNo");
  ok('T9 saved', sizes(no) === 'Ø76.1 × 3.2 × 3000 mm', [toast(), sizes(no)]);
  await wait(40); click($('#qedit')); await wait(60);
  ok('T10 reopens with the same picks', cell(0, 'tod').value === '76.1' && cell(0, 'tth').value === '3.2' && cell(0, 'unit').value === 'kg');
  console.log('page-b43 ' + pass + '/' + (pass + fail)); process.exit(fail ? 1 : 0);
})();

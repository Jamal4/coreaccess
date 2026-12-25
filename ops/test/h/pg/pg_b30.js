// B30: shared size list (mm) in the item form, New size…, same-name items told apart by size. jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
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
  var PMADE = 0; QF5_STUB_ = { make: function (d, w, n) { return { url: 'https://drive.google.com/file/d/PG' + (++PMADE) + 'abcdefghijklmnopqrstuv/view', file: 'x.pdf', placeholders: 0 }; } };
  oCtUp_(PD); oB4Col_(PD, 'Quotes', 'ScaffType'); oB4Col_(PD, 'Quotes', 'Sector');
  PD.insert('Quotes', [{ QuoteNo: 'CAE/Q/2026/951', Rev: 0, QuoteType: 'Rental', CustID: 'CUST-0001', SiteID: 'SITE-0001', Subject: 'B9 hire', Status: 'Accepted', QuoteDate: new Date(), VATPct: 0.15, AdvancePct: 0, ScaffType: 'Ringlock scaffold', Sector: 'Power' },
    { QuoteNo: 'CAE/Q/2026/952', Rev: 0, QuoteType: 'Sale', CustID: 'CUST-0001', SiteID: 'SITE-0001', Subject: 'B9 sale', Status: 'Sent', QuoteDate: new Date(), VATPct: 0.15, AdvancePct: 0, ScaffType: 'Frame scaffold' }]);
  PD.insert('QuoteLines', [{ LineID: 'QL-951', QuoteNo: 'CAE/Q/2026/951', LineNo: 1, ItemCode: 'RL-STD-20', Description: 'Ringlock standard', Unit: 'pc', Qty: 10, Months: 1, Rate: 100, Billing: 'Monthly', Optional: 'No', Selected: 'Yes' },
    { LineID: 'QL-952', QuoteNo: 'CAE/Q/2026/952', LineNo: 1, ItemCode: 'TC-TUBE-3', Description: 'Tube 3 m', Unit: 'pc', Qty: 10, Rate: 1250, Billing: 'One-off', Optional: 'No', Selected: 'Yes' }]);
  PD.insert('Jobs', [{ JobNo: 'CAE/J/2026/951', QuoteNo: 'CAE/Q/2026/951', CustID: 'CUST-0001', SiteID: 'SITE-0001', JobType: 'Rental', Status: 'On hire', OrderKind: 'WO', ClientWONo: 'WO-951', ClientWODate: new Date(2026, 3, 1), ContractValue: 1000 }]);;
  PD.insert('Items', [{ ItemCode: 'RL-STD-30', Name: 'Ringlock standard 3.0 m', Category: 'Ringlock', Size: '3.0 m', Unit: 'pc', StockTracked: 'Yes', ForHire: 'Yes', ForSale: 'No', Status: 'Active' },
    { ItemCode: 'B30-LEG', Name: 'B30 legacy part', Category: 'Ringlock', Size: 'CT8', Unit: 'pc', StockTracked: 'Yes', ForHire: 'Yes', ForSale: 'No', Status: 'Active' }]);`);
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
  let dom = makeDom(), w = dom.window, d = w.document; const jsErr = []; w.addEventListener('error', e => jsErr.push(e.message));
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const pick = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); };
  const toast = () => $('#toast').textContent;
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]');
  const pic = el => !!(el && el.querySelector('img[src^="data:image/jpeg;base64,/9j/"]'));
  const card = c => $('#slist tr.go[data-k="' + c + '"]');
  const IT = (c, k) => V("String(must(PD,'Items','ItemCode','" + c + "')." + k + ")");
  const openEdit = async c => { click(card(c)); await wait(80); click($('#ie')); await wait(40); };
  const back = async () => { if ($('#dno')) click($('#dno')); await wait(20); if ($('#ib')) click($('#ib')); await wait(80); };
  await login('yard@p.com');
  click(tile('stock')); await wait(120);
  await openEdit('RL-STD-20');
  ok('B30P1 before the upgrade: Size is a text box (no list yet)', $('#xs') && $('#xs').tagName === 'INPUT' && !$('#xsn'), $('#xs') && $('#xs').tagName);
  await back(); V('oB30Up_(PE, PD)'); click($('#home') || d.body); w.home && w.home(); await wait(40); click(tile('stock')); await wait(120);
  await openEdit('RL-STD-20');
  const o2 = $$('#xs option').map(o => o.value);
  ok('B30P2 edit: Size (mm) dropdown = blank + the 20 sizes in order + New size…, the item\'s size picked', $('#xs').tagName === 'SELECT' && o2.length === 23 && o2[22] === '*' && o2[0] === '' && o2[1] === '500 mm' && o2[20] === '6000 mm' && o2[21] === '+' && $('#xs').value === '2000 mm' && $('#xsw').style.display === 'none', [o2.join(','), $('#xs').value]);
  pick($('#xs'), '+'); await wait(10);
  ok('B30P3 New size… shows the mm box', $('#xsw').style.display === '');
  type($('#xsn'), '0'); const n4 = calls.length; click($('#dyes')); await wait(40);
  ok('B30P4 a bad new size is stopped on the page (no call)', calls.length === n4 && /whole number of mm/.test($('#derr').textContent), $('#derr').textContent);
  type($('#xsn'), '2345'); click($('#dyes')); await wait(150);
  ok('B30P5 a new size is saved on the item and joins the list in order', IT('RL-STD-20', 'Size') === 'Ø48×2.345m' && V("oB30Ls_(PD).indexOf('2345 mm')") === 11, [IT('RL-STD-20', 'Size'), V("oB30Ls_(PD).join(',')")]);
  await back(); await openEdit('B30-LEG');
  ok('B30P6 an item with a size off the list keeps it as its own option (picked)', $('#xs').value === 'CT8' && $$('#xs option').some(o => o.value === 'CT8') && $$('#xs option').length === 25, [$('#xs').value, $$('#xs option').length]);
  type($('#xn'), 'B30 legacy part 2'); click($('#dyes')); await wait(150);
  ok('B30P7 saving another field keeps the old size', IT('B30-LEG', 'Size') === 'CT8' && IT('B30-LEG', 'Name') === 'B30 legacy part 2', [IT('B30-LEG', 'Size'), IT('B30-LEG', 'Name')]);
  await back(); await openEdit('RL-STD-20'); pick($('#xs'), '2500 mm'); click($('#dyes')); await wait(150);
  ok('B30P8 a listed size picked + saved', IT('RL-STD-20', 'Size') === 'Ø48×2.5m', IT('RL-STD-20', 'Size'));
  await back(); click($('#sn')); await wait(40);
  ok('B30P9 new item: the same dropdown with the new size in it', $('#xs') && $('#xs').tagName === 'SELECT' && $$('#xs option').some(o => o.value === '2345 mm'), $('#xs') && $$('#xs option').length);
  click($('#dno')); await wait(20);
  type($('#sq'), 'ringlock standard'); await wait(30);
  const rs = $$('#slist tr.go').map(r => r.getAttribute('data-k') + '=' + /3000 mm/.test(r.textContent));
  ok('B30P10 same generic name: rows told apart by size in the list', rs.length === 2 && IT('RL-STD-30', 'Name') === 'Ringlock standard' && rs.indexOf('RL-STD-30=true') >= 0, rs);
  ok('B30P11 no page errors', !jsErr.length && !(global.ERRS || []).length, [jsErr, global.ERRS]);
  console.log('page-b30 ' + pass + '/' + (pass + fail) + (fail ? ' FAILED' : ''));
  process.exitCode = fail ? 1 : 0; process.exit();
})();

// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 22: fill-ins suggested from the quote / settings (own colour), Fill all in one save, a new quote follows the customer's last one, a new PO the supplier's last one
process.env.GSDIR = process.argv[2];
const { ctx } = require('../h/run.js'), vm = require('vm'), fs = require('fs'), { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2] + '/Office.html', 'utf8');
const V = s => vm.runInContext(s, ctx);
V(`var PE = oMemEnv_(); OFFICE_ENV_ = PE; OFFICE_CFG_.kdfIters = 3; OFFICE_CFG_.maxPerMin = 1e9;
  var PD = pdfTestDb_(); upgradeQT(PD); PD.ensureColumn('Quotes', 'PDF'); try { upgradeO7(PD); } catch (e) {} upgradeIE(PD);
  PE.clock.db = PD; PE.clock.now = Date.now();
  [['acc@p.com', { AC: 2 }], ['psv@p.com', { PS: 1 }], ['yard@p.com', { YW: 2, PS: 1 }], ['sal@p.com', { SC: 2 }]].forEach(function (x) { oSaveLogin_(PE, { email: x[0], name: x[0].split('@')[0] + ' user', depts: x[1], password: 'GoodPass1' }); });
  oSaveLogin_(PE, { email: 'dir@p.com', name: 'Dir user', depts: oDir_(), password: 'GoodPass1' });
  var T0_ = oQDn_(oDayOf_(PE.now())), DY_ = function (k) { return oQDay_(T0_ + k); }, MON_ = DY_(0).slice(0, 7);
  OB22_AUTO_ON_ = false; PD.ensureColumn('Quotes', 'ScaffType'); PD.ensureColumn('QuoteLines', 'DimL'); PD.ensureColumn('QuoteLines', 'DimH');
  PD.insert('Quotes', { QuoteNo: 'CAE/Q/2026/4922', Rev: 0, QuoteType: 'Rental', CustID: 'CUST-0001', SiteID: 'SITE-0001', Status: 'Draft', QuoteDate: oDayCell_(DY_(-1)), VATPct: 0, AdvancePct: 0.3, ScaffType: 'Ringlock scaffold' });
  PD.insert('QuoteLines', { LineID: 'QL-B22-1', QuoteNo: 'CAE/Q/2026/4922', LineNo: 1, ItemCode: '', Description: 'Ringlock access scaffold', Unit: 'm²', Qty: 120, Rate: 90, Billing: 'Monthly', Months: 1, Optional: 'No', Selected: 'Yes', DimL: 20, DimH: 6 });
  PD.insert('Terms', { ClauseID: 'TC-0922', QuoteType: 'Rental', Section: '1', SectionTitle: 'Scope of Work', ClauseNo: '1.9', Title: 'System', Text: '[Ringlock / tube and coupler scaffolding / aluminium mobile towers], complete with ties, approx. [area] m².', SortOrder: 15, Active: 'Yes' });
  PD.insert('POs', { PONo: 'CAE/PO/2026/4922', SupID: 'SUP-2001', PODate: oDayCell_(DY_(-3)), Status: 'Sent', VATPct: 0.05, DeliverTo: 'LOC-YARD', Notes: 'Gate 2 only' });
  PD.insert('Items', [{ ItemCode: 'RM-2001', Name: 'Page pipe', Unit: 'm', WeightKg: 2, StockTracked: 'Yes', Status: 'Active' }, { ItemCode: 'MD-2001', Name: 'Page frame', Unit: 'pc', WeightKg: 10, StockTracked: 'Yes', Status: 'Active' }]);
  PD.insert('Quotes', { QuoteNo: 'CAE/Q/2026/4920', Rev: 0, QuoteType: 'Sale', CustID: 'CUST-0001', SiteID: 'SITE-0001', Status: 'Accepted', QuoteDate: oDayCell_(DY_(-5)), VATPct: 0 });
  PD.insert('Jobs', { JobNo: 'CAE/J/2026/4920', QuoteNo: 'CAE/Q/2026/4920', CustID: 'CUST-0001', SiteID: 'SITE-0001', JobType: 'Sale', Status: 'Mobilising' });
  PD.insert('Suppliers', { SupID: 'SUP-2001', Name: 'Page Steel Co', Status: 'Active' });
  PD.insert('Expenses', { ExpID: 'EXP-20901', ExpDate: oDayCell_(DY_(-1)), Category: 'Labour', JobNo: '', Payee: 'Welders', Amount: 600, Method: 'Cash' });
  var PMADE = 0; QF5_STUB_ = { make: function () { return { url: 'https://drive.google.com/file/d/PG' + (++PMADE) + 'abcdefghijklmnopqrstuv/view', file: 'x.pdf', placeholders: 0 }; } };
`);
let calls = [];
function makeDom() {
  const dom = new JSDOM(html.replace(/<script>/, '<script>window.__ok=1;'), { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://x.test/exec',
    beforeParse(w) {
      w.google = { script: { get run() { let ok = () => {}, fail = () => {};
        const p = new Proxy({}, { get(_, k) {
          if (k === 'withSuccessHandler') return f => { ok = f; return p; };
          if (k === 'withFailureHandler') return f => { fail = f; return p; };
          return (...args) => { calls.push(k); (global.ARGS = global.ARGS || {})[k] = args.slice(1); setTimeout(() => {
            try { ctx.__a = JSON.parse(JSON.stringify(args)); const r = V(k + '.apply(null, __a)'); ok(r === undefined ? null : JSON.parse(JSON.stringify(r))); }
            catch (e) { (global.ERRS = global.ERRS || []).push(k + ':' + e.message); fail(new w.Error(e.message)); } }, 1); };
        } }); return p; } } };
      w.open = () => null; w.HTMLElement.prototype.scrollIntoView = function () {};
    } });
  return dom;
}
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) pass++; else { fail++; console.log('FAIL ' + n + (extra !== undefined ? ' :: ' + JSON.stringify(extra).slice(0, 300) : '')); } };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  ctx.__active = 'staff.personal@gmail.com';
  let dom = makeDom(), w = dom.window, d = w.document;
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const key = (k) => d.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true }));
  const toast = () => $('#toast').textContent;
  const login = async em => { dom = makeDom(); w = dom.window; d = w.document; await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]');
  await login('dir@p.com');
  // P1: the quote view — fill-ins with a suggestion have their own colour; Fill all button
  w.viewQuote('CAE/Q/2026/4922'); await wait(250);
  const sg = $$('#qterms .tv.v-fill.v-sug'), red = $$('#qterms .tv.v-fill'), n0 = +($('#qterms .tag.fill') || { textContent: '0' }).textContent.split(' ')[0];
  ok('B22P1 fill-ins worked out from the quote are amber (own colour, "Suggested: …"), the rest red; a Fill all button; legend', sg.length >= 4 && red.length > sg.length && /Suggested: Ringlock scaffolding/.test(sg.map(b => b.title).join(' ')) && !!$('#tfall') && /suggestion ready/.test($('#qterms .legend').textContent), [sg.length, red.length]);
  // P2: one fill-in: the popup opens with the suggestion typed in
  const sys = sg.filter(b => /Ringlock \/ tube/.test(b.textContent))[0]; click(sys); await wait(30);
  ok('B22P2 clicking a fill-in opens its popup with the suggestion already typed (editable)', $('#fin') && $('#fin').value === 'Ringlock scaffolding' && /Suggested from the quote/.test($('#dlg').textContent));
  click($('#fcan')); await wait(20);
  // P3: Fill all — every fill-in in one form, suggestions typed in, Enter = next, one save
  click($('#tfall')); await wait(30);
  const ins = $$('#falist .fa-in'), filled = ins.filter(e => e.value);
  ok('B22P3 Fill all lists every fill-in still to fill (' + n0 + '), the worked-out ones typed in', ins.length === n0 && filled.length === sg.length && ins.some(e => e.value === 'Ringlock scaffolding on hire for Tower A') && ins.some(e => e.value === '120'), [ins.length, n0, filled.length]);
  const empty = ins.filter(e => !e.value);
  ok('B22P4 the first blank field has the focus; Enter goes to the next field', d.activeElement === empty[0] && (() => { const i = ins.indexOf(empty[0]); empty[0].dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return d.activeElement === ins[i + 1]; })());
  type(empty[0], 'x[y'); calls = []; click($('#fok')); await wait(30);
  ok('B22P5 [ ] in a value is refused before sending', calls.indexOf('officeQuoteTerm') < 0 && /Leave out \[ \]/.test($('#derr').textContent));
  type(empty[0], '4'); calls = []; click($('#fok')); await wait(300);
  const a = global.ARGS.officeQuoteTerm || [], op = a[2] || {};
  const n1 = +($('#qterms .tag.fill') || { textContent: '0' }).textContent.split(' ')[0];
  ok('B22P6 Save all = ONE officeQuoteTerm call {k:"fills"} (one entry per clause); the view comes back with ' + (filled.length + 1) + ' fewer to fill', calls.filter(c => c === 'officeQuoteTerm').length === 1 && op.k === 'fills' && op.fills.length >= 3 && new Set(op.fills.map(f => f.id)).size === op.fills.length && n1 === n0 - filled.length - 1 && /Filled in/.test(toast()), [n0, n1, op.fills && op.fills.length]);
  // P7: a new quote to a customer follows its last quote
  w.viewQuoteEdit('', 'CUST-0001'); await wait(250);
  const Q = w.eval('QE.q');
  ok('B22P7 a new quote for a customer takes advance / VAT / cash / scaffold type from its last quote (toast says which)', Q.cust === 'CUST-0001' && Q.adv === '30' && Q.sc === 'Ringlock scaffold' && /As on CAE\/Q\/2026\//.test(toast()), [Q.adv, Q.vat, Q.sc, toast()]);
  ok('B22P8 Subject + attention fall back to the scaffold type / customer contact when left blank', /^Ringlock scaffold on hire — /.test(w.eval("QE.q.type='Rental';QE.q.site='SITE-0001';qeSubj()")) && /attention:q\.attention\.trim\(\)\|\|\(\(qeCust\(\)\|\|\{\}\)\.contact/.test(html));
  // P9: a new PO to a supplier follows its last PO
  w.viewPo(); await wait(250); w.poEdit(null); await wait(30);
  const ps = $('#pes'); ps.value = 'SUP-2001'; ps.dispatchEvent(new w.Event('change', { bubbles: true })); await wait(20);
  ok('B22P9 a new PO: picking the supplier fills deliver to, VAT % and the note from its last PO', $('#pev').value === '5' && $('#pet').value === 'LOC-YARD' && $('#pen').value === 'Gate 2 only' && /As on CAE\/PO\/2026\/4922/.test(toast()), [$('#pev').value, $('#pen').value, toast()]);
  console.log('page-b22 ' + pass + '/' + (pass + fail));
  process.exit(fail ? 1 : 0);
})();

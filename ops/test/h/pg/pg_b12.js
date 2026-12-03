// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 12: AC › Invoices & receipts › Notes: credit note against an invoice, damage → debit note, note view (PDF / Print / Email / Cancel)
process.env.GSDIR = process.argv[2];
const { ctx } = require('../h/run.js'), vm = require('vm'), fs = require('fs'), { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2] + '/Office.html', 'utf8');
const V = s => vm.runInContext(s, ctx);
V(`var PE = oMemEnv_(); OFFICE_ENV_ = PE; OFFICE_CFG_.kdfIters = 3; OFFICE_CFG_.maxPerMin = 1e9;
  var PD = pdfTestDb_(); upgradeQT(PD); PD.ensureColumn('Quotes', 'PDF'); try { upgradeO7(PD); } catch (e) {}
  PE.clock.db = PD; PE.clock.now = Date.now();
  PD.insert('Staff', [{ StaffID: 'STF-0001', Name: 'Jamal Uddin' }]);
  ['acc@p.com|AC2', 'head@p.com|AC3', 'sc@p.com|SC2'].forEach(function (x) { var p = x.split('|'), a = p[1] === 'AC2' ? { AC: 2 } : p[1] === 'AC3' ? { AC: 3 } : { SC: 2 };
    oSaveLogin_(PE, { email: p[0], name: p[0].split('@')[0] + ' user', depts: a, password: 'GoodPass1' }); });
  var PMADE = 0; QF5_STUB_ = { make: function (d, w, n) { PDF_SPECS[w](d, n); return { url: 'https://drive.google.com/file/d/PG' + (++PMADE) + 'abcdefghijklmnopqrstuv/view', file: 'x.pdf', placeholders: 0 }; } };
  var T0_ = oQDn_(oDayOf_(PE.now())), DY_ = function (k) { return oDayCell_(oQDay_(T0_ + k)); };
  PD.insert('Customers', [{ CustID: 'CUST-0961', Name: 'Page Credit Ltd', Phone: '017', Email: 'pc@client.com', Status: 'Active' }]);
  PD.insert('Jobs', [{ JobNo: 'CAE/J/2026/961', CustID: 'CUST-0961', JobType: 'Sale', Status: 'Completed' }, { JobNo: 'CAE/J/2026/962', CustID: 'CUST-0961', JobType: 'Rental', Status: 'Off-hire' }]);
  PD.insert('Invoices', [{ InvNo: 'CAE/INV/2026/961', Kind: 'Sale', InvDate: DY_(-10), DueDate: DY_(-3), CustID: 'CUST-0961', JobNo: 'CAE/J/2026/961', VATPct: 0.15, Status: 'Sent' }]);
  PD.insert('InvoiceLines', [{ LineID: 'IL-0961', InvNo: 'CAE/INV/2026/961', Qty: 10, Rate: 200 }]);
  PD.update('Items', find(PD.rows('Items'), 'ItemCode', 'TC-TUBE-3'), { RepairRate: 100, ReplacementCost: 1000 });
  PD.ensureColumn('Damage', 'Chargeable');
  PD.insert('Damage', [{ DamageID: 'DMG-0961', ChallanNo: 'CAE/DC/2026/961', JobNo: 'CAE/J/2026/962', ItemCode: 'TC-TUBE-3', QtyDamaged: 2, QtyLost: 0, Status: 'Open', Chargeable: 'Yes' },
    { DamageID: 'DMG-0962', ChallanNo: 'CAE/DC/2026/961', JobNo: 'CAE/J/2026/962', ItemCode: 'TC-TUBE-3', QtyDamaged: 0, QtyLost: 1, Status: 'Open', Chargeable: '' }]);
`);
let calls = [];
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
  ctx.__active = 'staff.personal@gmail.com'; // a staff login: the web app runs as the owner, the person at the keyboard is someone else (live: no active user)
  let dom = makeDom(), w = dom.window, d = w.document;
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const toast = () => $('#toast').textContent;
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]');
  const called = [...new Set([...html.matchAll(/(?:call\(|tbCall\('\w+',)'(office\w+)'/g)].map(m => m[1]))], api = V('OFFICE_WEB_API_');
  ok('B12P0 every server call the page makes is on the web list (credit / debit note calls included)', called.every(f => api.indexOf(f) >= 0) && ['officeCnMake', 'officeDnMake', 'officeNoteCancel'].every(f => called.indexOf(f) >= 0) && /arPdf\('officeNotePdf'/.test(html) && api.indexOf('officeNotePdf') >= 0, called.filter(f => api.indexOf(f) < 0));
  await login('acc@p.com'); click(tile('invoices')); await wait(150);
  const chip = t => $$('#artb .chip').find(c => c.textContent === t);
  click(chip('Notes')); await wait(20);
  ok('B12P1 Notes tab: damage waiting box (J/962, 2 rows, Tk 1,200.00), Credit note + Damage → debit note buttons, no notes yet', /CAE\/J\/2026\/962/.test($('#arl').textContent) && /2 rows/.test($('#arl').textContent) && /1,200\.00/.test($('#arl').textContent) && !!$('#arnc') && !!$('#arnd') && /No notes match/.test($('#arl').textContent), $('#arl').textContent.slice(0, 200));
  click(chip('Invoices')); await wait(10); click($$('#arl tr.go[data-k]').find(c => /961/.test(c.textContent))); await wait(150);
  ok('B12P2 invoice view (Sent, owes 2,300.00): Credit note button', !!$('#aicn'), $('#arv') && $('#arv').textContent.slice(0, 200));
  click($('#aicn')); await wait(20);
  ok('B12P3 credit note screen: the invoice picked, owes 2,300.00', $('#aci').value === 'CAE/INV/2026/961' && /owes Tk 2,300\.00/.test($('#acinf').textContent), $('#acinf') && $('#acinf').textContent);
  type($('#aca'), '2400'); $('#acr').value = 'Short delivery'; click($('#acsv')); await wait(20);
  ok('B12P4 more than owed refused on the page (no call)', /At most what is owed/.test($('#acm').textContent) && calls.indexOf('officeCnMake') < 0, $('#acm').textContent);
  type($('#aca'), '575'); await wait(5);
  ok('B12P5 VAT split shown: 500.00 before VAT + VAT 75.00', /500\.00 before VAT/.test($('#acvat').textContent) && /75\.00/.test($('#acvat').textContent), $('#acvat').textContent);
  click($('#acsv')); await wait(300);
  ok('B12P6 made: note view = Credit note, total credited 575.00, PDF · Print · Email, no Cancel for AC Staff', /CAE\/CN\/2026\/\d{3}/.test($('#arv').textContent) && /Credit note/.test($('#arv').textContent) && /575\.00/.test($('#arv').textContent) && !!$('#anp') && !!$('#anpr') && !!$('#anem') && !$('#anc') && /made/.test(toast()), [$('#arv') && $('#arv').textContent.slice(0, 300), toast(), global.ERRS]);
  click($('#ani')); await wait(200);
  ok('B12P7 invoice view: Credited (575.00), still owed 1,725.00, credit note listed, no Cancel invoice', /Credited/.test($('#arv').textContent) && /1,725\.00/.test($('#arv').textContent) && $$('#arv tr[data-n]').length === 1 && !$('#aic'), $('#arv').textContent.slice(0, 400));
  w.viewAr('nt'); await wait(150); click($('#arnd')); await wait(20); $('#adj').value = 'CAE/J/2026/962'; $('#adj').dispatchEvent(new w.Event('change')); await wait(5);
  const sels = $$('.adch');
  ok('B12P8 debit note screen: 2 rows, Yes kept / Rental row undecided defaults to Yes, total 1,200.00', sels.length === 2 && sels[0].value === 'Yes' && sels[1].value === 'Yes' && /1,200\.00/.test($('#adt').textContent), [sels.map(x => x.value), $('#adt').textContent]);
  sels[1].value = 'No'; sels[1].dispatchEvent(new w.Event('change')); await wait(5);
  ok('B12P9 waive the lost row: total 200.00', /200\.00/.test($('#adt').textContent) && !/1,200/.test($('#adt').textContent), $('#adt').textContent);
  click($('#adsv')); await wait(300);
  ok('B12P10 made: Debit note, payable 230.00 (200 + VAT), still owed 230.00, Record receipt', /CAE\/DN\/2026\/\d{3}/.test($('#arv').textContent) && /Debit note/.test($('#arv').textContent) && /230\.00/.test($('#arv').textContent) && !!$('#anr'), [$('#arv') && $('#arv').textContent.slice(0, 300), global.ERRS]);
  click($('#anp')); await wait(150);
  ok('B12P11 note PDF made', calls.indexOf('officeNotePdf') >= 0, toast());
  dom = makeDom(); w = dom.window; d = w.document; await login('head@p.com'); click(tile('invoices')); await wait(150);
  click($$('#artb .chip').find(c => c.textContent === 'Notes')); await wait(10);
  ok('B12P12 Notes tab lists both notes; damage box gone (rows charged / waived)', $$('#arl tr.go[data-k]').length === 2 && !/not charged yet/.test($('#arl').textContent), $('#arl').textContent.slice(0, 300));
  click($$('#arl tr.go[data-k]').find(c => /CN/.test(c.textContent))); await wait(20); click($('#anc')); await wait(10);
  $('#anwhy').value = 'Made by mistake'; click($('#dyes')); await wait(300);
  ok('B12P13 head cancels the credit note: Cancelled, reason shown, no PDF button', /Cancelled/.test($('#arv').textContent) && /Made by mistake/.test($('#arv').textContent) && !$('#anp'), [$('#arv') && $('#arv').textContent.slice(0, 300), global.ERRS]);
  dom = makeDom(); w = dom.window; d = w.document; await login('sc@p.com');
  ok('B12P14 Sales login: no Invoices & receipts tile', !tile('invoices'));
  console.log('page-b12', pass + '/' + (pass + fail), (global.ERRS || []).filter(e => !/NOACCESS|STALE|BADINPUT/.test(e)).join(' ; '));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(2); });

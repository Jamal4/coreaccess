// B32: Correct invoice / receipt / credit-debit note, Release / re-allocate, Refund (asked twice, reason, overpaid, routes in the messages). jsdom page wired to the REAL server (all .gs in a vm): node pg.js <dir with .gs + Office.html>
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
  V(`oB32Up_(PD);
    var JI = invoiceFromQuote(PD, 'CAE/J/2026/951', { date: new Date(2026, 10, 10) }); var INV1 = JI.no || JI;
    var R1 = recordPayment(PD, { Direction: 'In', PayDate: new Date(2026, 10, 11), PartyType: 'Customer', PartyID: 'CUST-0001', Method: 'Cash', Amount: 900 }, { allocations: [{ type: 'INV', no: INV1, amount: 600 }] });
    oSaveLogin_(PE, { email: 'ac1@p.com', name: 'ac1 user', depts: { AC: 1 }, password: 'GoodPass1' });`);
  const INV1 = V('INV1'), R1 = V('R1'), I = k => V("String(find(PD.rows('Invoices'),'InvNo','" + INV1 + "')." + k + "||'')"), PY = k => V("String(find(PD.rows('Payments'),'PayID','" + R1 + "')." + k + "||'')");
  let dom = makeDom(), w = dom.window, d = w.document; const jsErr = []; w.addEventListener('error', e => jsErr.push(e.message));
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]'), toast = () => $('#toast').textContent, used = n => calls.filter(c => c === n).length;
  await login('ac1@p.com'); click(tile('invoices')); await wait(150);
  click($('#arl tr.go[data-k="' + INV1 + '"]')); await wait(150);
  ok('B32P1 an AC level 1 login sees the invoice but Correct invoice is not a live button', $('#arv h2') && $('#arv h2').textContent === INV1 && !(($('#aicor') && !$('#aicor').disabled)), [!!$('#aicor'), $('#aicor') && $('#aicor').disabled]);
  dom.window.close(); dom = makeDom(); w = dom.window; d = w.document; w.addEventListener('error', e => jsErr.push(e.message));
  await login('dir@p.com'); click(tile('invoices')); await wait(150); click($('#arl tr.go[data-k="' + INV1 + '"]')); await wait(150);
  ok('B32P2 a Director sees Correct invoice; the lock note names the routes (Correct invoice / correct, release or cancel the receipt)', !!$('#aicor') && !$('#aicor').disabled && /Correct invoice/.test($('#arv .lockn') ? $('#arv .lockn').textContent : ''), [!!$('#aicor'), $('#arv .lockn') && $('#arv .lockn').textContent]);
  click($('#aicor')); await wait(40);
  ok('B32P3 the dialog shows the invoice lines as editable rows (description, unit, qty, months, rate)', $$('#icl tr').length === 1 && $('#icl .ldr').value === '100' && $('#icl .ldq').value === '10', [$$('#icl tr').length, $('#icl .ldr') && $('#icl .ldr').value]);
  const c0 = used('officeInvCorrect');
  type($('#icl .ldr'), '40'); click($('#dyes')); await wait(20);
  ok('B32P4 no reason: stopped on the page, no 2nd step, no call', /reason/i.test($('#derr').textContent) && $('#cf2').style.display === 'none' && used('officeInvCorrect') === c0, $('#derr').textContent);
  type($('#cwhy'), 'rate agreed at 40'); click($('#icadd')); await wait(5); click($('#dyes')); await wait(20);
  ok('B32P5 an empty new line is refused on the page (description first), still no call', /Line 2/.test($('#derr').textContent) && used('officeInvCorrect') === c0, $('#derr').textContent);
  click($$('#icl .ldx')[1]); await wait(5); type($('#cwhy'), 'rate agreed at 40'); click($('#dyes')); await wait(20);
  ok('B32P6 step 2 asks again: Lines Tk 1,000 -> Tk 600, the Total, the overpaid line, the reason; still no call', /are you sure/i.test($('#cf2').textContent) && /Lines/.test($('#cf2').textContent) && /400/.test($('#cf2').textContent) && /Total/.test($('#cf2').textContent) && used('officeInvCorrect') === c0, $('#cf2').textContent.slice(0, 300));
  click($('#dno')); await wait(10);
  ok('B32P7 Back returns to the form with the values kept', $('#cf1').style.display !== 'none' && $('#icl .ldr').value === '40' && used('officeInvCorrect') === c0);
  click($('#dyes')); await wait(10); click($('#dyes')); await wait(300);
  ok('B32P8 confirmed: one call, rate 40 on the line, Rev 1, flag only if sent, view shows the revision', used('officeInvCorrect') === c0 + 1 && V("sum(PD.rows('InvoiceLines').filter(function(l){return l.InvNo==='" + INV1 + "';}), lineAmt)") === 400 && I('Rev') === '1' && /revision 1/.test($('#arv').textContent) && /corrected/i.test(toast()), [I('Rev'), toast(), $('#arv').textContent.slice(0, 160)]);
  // receipt: correct, release, refund, cancel refund
  click($('#arvb')); await wait(120); click($('#artb .chip[data-k="rc"]')); await wait(60); click($('#arl tr.go[data-k="' + R1 + '"]')); await wait(150);
  ok('B32P9 receipt view: Correct receipt, Release / re-allocate (money applied) and Refund (money on account) are offered to a Director', !!$('#arcor') && !!$('#arrel') && !!$('#arref'), [!!$('#arcor'), !!$('#arrel'), !!$('#arref')]);
  click($('#arrel')); await wait(40);
  const pre = $('.rla') ? $('.rla').value : null;
  ok('B32P10 Release dialog: the invoice is overpaid, so the move is prefilled with the overpaid amount', pre === '140', pre);
  const r0 = used('officeRcRelease'); type($('#cwhy'), 'overpaid, to be refunded'); click($('#dyes')); await wait(20);
  ok('B32P11 Release step 2 names the move (to on account); no call yet', /are you sure/i.test($('#cf2').textContent) && /on account/i.test($('#cf2').textContent) && used('officeRcRelease') === r0, $('#cf2').textContent.slice(0, 220));
  click($('#dyes')); await wait(300);
  ok('B32P12 released: one call, the invoice is no longer overpaid, the money is on account', used('officeRcRelease') === r0 + 1 && V("docInfo(PD,'INV','" + INV1 + "').balance") === 0 && V("payAvailable(PD, find(PD.rows('Payments'),'PayID','" + R1 + "'))") === 440, [V("docInfo(PD,'INV','" + INV1 + "').balance"), V("payAvailable(PD, find(PD.rows('Payments'),'PayID','" + R1 + "'))")]);
  click($('#arref')); await wait(40);
  ok('B32P13 Refund dialog: amount prefilled with the money on account', $('#rfa').value === '440', $('#rfa') && $('#rfa').value);
  const f0 = used('officeRcRefund'); type($('#rfa'), '200'); type($('#cwhy'), 'customer asked for 200 back'); click($('#dyes')); await wait(20);
  ok('B32P14 Refund step 2 shows the refund and what stays on account; no call yet', /are you sure/i.test($('#cf2').textContent) && /200/.test($('#cf2').textContent) && /240/.test($('#cf2').textContent) && used('officeRcRefund') === f0, $('#cf2').textContent.slice(0, 240));
  click($('#dyes')); await wait(300);
  ok('B32P15 refunded: one call, an RF record, 240 left on account, the receipt lists the refund with a Cancel button', used('officeRcRefund') === f0 + 1 && V("PD.rows('Refunds').length") === 1 && V("payAvailable(PD, find(PD.rows('Payments'),'PayID','" + R1 + "'))") === 240 && !!$('.rfx') && /Refunded to the customer/.test($('#arv').textContent), [V("PD.rows('Refunds').length"), toast()]);
  click($('.rfx')); await wait(40); type($('#rfwhy'), 'recorded twice'); const x0 = used('officeRfCancel'); click($('#dyes')); await wait(300);
  ok('B32P16 refund cancelled (asked twice): 440 on account again', used('officeRfCancel') === x0 + 1 && V("payAvailable(PD, find(PD.rows('Payments'),'PayID','" + R1 + "'))") === 440, toast());
  click($('#arcor')); await wait(40); type($('#rca'), '100'); type($('#cwhy'), 'typed wrong'); click($('#dyes')); await wait(20); click($('#dyes')); await wait(300);
  ok('B32P17 amount below what is applied: the server refuses and the dialog names the route (Release first); nothing saved', /Release/.test($('#derr') ? $('#derr').textContent : '') && PY('Amount') === '900', [$('#derr') && $('#derr').textContent, PY('Amount')]);
  click($('#dno')); await wait(10); type($('#rca'), '900'); type($('#rcb'), 'BRAC'); click($('#dyes')); await wait(20); click($('#dyes')); await wait(300);
  ok('B32P18 bank corrected: one call, Rev 1, view back on the receipt', PY('Bank') === 'BRAC' && PY('Rev') === '1' && $('#arv h2') && $('#arv h2').textContent === R1, [PY('Bank'), PY('Rev')]);
  // credit note
  V("var CN1 = nextId(PD, 'CN', new Date(2026, 10, 12)); PD.insert('Notes', { NoteNo: CN1, Kind: 'CN', NoteDate: new Date(2026, 10, 12), InvNo: '" + INV1 + "', JobNo: 'CAE/J/2026/951', CustID: 'CUST-0001', Reason: 'rate', Amount: 100, VATPct: 0.15, Status: 'Sent', MadeBy: 'x' });");
  const CN1 = V('CN1'); w.viewAr('nt'); await wait(250); click($('#arl tr.go[data-k="' + CN1 + '"]')); await wait(150);
  ok('B32P19 credit note view offers Correct credit note', !!$('#ancor'), !!$('#ancor'));
  click($('#ancor')); await wait(40); type($('#nct'), '57.5'); type($('#cwhy'), 'half the credit'); const n0 = used('officeNoteCorrect'); click($('#dyes')); await wait(20);
  ok('B32P20 note step 2 shows total 115 -> 57.5; no call yet', /are you sure/i.test($('#cf2').textContent) && /115/.test($('#cf2').textContent) && /57\.5/.test($('#cf2').textContent) && used('officeNoteCorrect') === n0, $('#cf2').textContent.slice(0, 200));
  click($('#dyes')); await wait(300);
  ok('B32P21 note corrected: one call, total 57.5, flagged corrected after sending (it was Sent)', used('officeNoteCorrect') === n0 + 1 && V("noteTotal_(find(PD.rows('Notes'),'NoteNo','" + CN1 + "'))") === 57.5 && /corrected after sending/i.test($('#arv').textContent), [toast(), $('#arv').textContent.slice(0, 160)]);
  // messages name the route
  const em = c => w.arErr(c).replace(/<[^>]+>/g, '');
  ok('B32P22 blocked-cancel messages name the correction route', /Correct invoice/.test(em('INVPAID|100')) && /Correct credit note/.test(em('INVCN|50')) && /Correct invoice/.test(em('INVLATER|X')) && /Correct debit note/.test(em('NOTEPAID|5')) && /Release/.test(em('RCALLOC|5')) && /Release/.test(em('NOFREE|5')) && /Release/.test(em('PARTYRCT|MR')), [em('INVPAID|100')]);
  ok('B32P23 no page errors', !jsErr.length && !(global.ERRS || []).filter(e => !/RCALLOC/.test(e)).length, [jsErr, global.ERRS]);
  console.log('page-b32 ' + pass + '/' + (pass + fail) + (fail ? ' FAILED' : ''));
  process.exitCode = fail ? 1 : 0; process.exit();
})();

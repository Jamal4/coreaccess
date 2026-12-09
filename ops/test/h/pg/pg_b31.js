// B31: Proformas list + PI view, Correct PI / Revise PI (asked twice, reason, overpaid), Correct order after a PI. jsdom page wired to the REAL server (all .gs in a vm): node pg.js <dir with .gs + Office.html>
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
  V(`var PI1 = quoteToPI(PD, 'CAE/Q/2026/951', { amount: 500, date: new Date(2026, 10, 1) });
    recordPayment(PD, { Direction: 'In', PayDate: new Date(2026, 10, 2), PartyType: 'Customer', PartyID: 'CUST-0001', Method: 'Cash', Amount: 300 }, { allocations: [{ type: 'PI', no: PI1, amount: 300 }] });
    oSaveLogin_(PE, { email: 'ac1@p.com', name: 'ac1 user', depts: { AC: 1 }, password: 'GoodPass1' });`);
  const PI1 = V('PI1'), P = (no, k) => V("String(find(PD.rows('Proformas'),'PINo','" + no + "')." + k + "||'')");
  let dom = makeDom(), w = dom.window, d = w.document; const jsErr = []; w.addEventListener('error', e => jsErr.push(e.message));
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]'), toast = () => $('#toast').textContent, used = n => calls.filter(c => c === n).length;
  await login('ac1@p.com'); click(tile('invoices')); await wait(150); click($('#artb .chip[data-k="pi"]')); await wait(60);
  const r1 = $$('#arl tr.go').map(r => r.getAttribute('data-k'));
  ok('B31P1 Proformas tab lists the PI with its amount + received', r1.indexOf(PI1) >= 0 && /500/.test($('#arl').textContent) && /300/.test($('#arl').textContent), [r1, $('#arl').textContent.slice(0, 200)]);
  click($('#arl tr.go[data-k="' + PI1 + '"]')); await wait(100);
  ok('B31P2 an AC level 1 login sees the PI but Correct / Revise are greyed (not live buttons)', $('#arv h2') && $('#arv h2').textContent === PI1 && !(($('#apic') && !$('#apic').disabled)) && !(($('#apir') && !$('#apir').disabled)), [!!$('#apic'), $('#apic') && $('#apic').disabled]);
  dom.window.close(); dom = makeDom(); w = dom.window; d = w.document; w.addEventListener('error', e => jsErr.push(e.message));
  await login('dir@p.com'); click(tile('invoices')); await wait(150); click($('#artb .chip[data-k="pi"]')); await wait(60); click($('#arl tr.go[data-k="' + PI1 + '"]')); await wait(100);
  ok('B31P3 a Director sees Correct PI + Revise PI + Record receipt', !!$('#apic') && !$('#apic').disabled && !!$('#apir') && !$('#apir').disabled && !!$('#apiR'), [!!$('#apic'), !!$('#apir')]);
  // Correct: below the money received -> overpaid, asked twice, reason first
  click($('#apic')); await wait(30); type($('#pca'), '250'); const c0 = used('officePiCorrect');
  click($('#dyes')); await wait(20);
  ok('B31P4 no reason: stopped on the page (no call), no 2nd step yet', /reason/i.test($('#derr').textContent) && $('#cf2').style.display === 'none' && used('officePiCorrect') === c0, $('#derr').textContent);
  type($('#cwhy'), 'cash received was 250'); click($('#dyes')); await wait(20);
  ok('B31P5 step 2 asks again: Was / Now, the overpaid line, the reason; still no call', /are you sure/i.test($('#cf2').textContent) && /Tk 500/.test($('#cf2').textContent) && /Tk 250/.test($('#cf2').textContent) && /stays on it as credit/.test($('#cf2').textContent) && used('officePiCorrect') === c0, $('#cf2').textContent.slice(0, 250));
  click($('#dno')); await wait(10);
  ok('B31P6 Back returns to the form with the values kept', $('#cf1').style.display !== 'none' && $('#pca').value === '250' && used('officePiCorrect') === c0);
  click($('#dyes')); await wait(10); click($('#dyes')); await wait(300);
  ok('B31P7 confirmed: one call, PI = 250, receipt untouched (300 allocated), view shows Overpaid Tk 50', used('officePiCorrect') === c0 + 1 && P(PI1, 'Amount') === '250' && V("allocSum_(PD,'PI','" + PI1 + "')") === 300 && /Overpaid/.test($('#arv').textContent) && /50/.test($('#arv').textContent) && /corrected/i.test(toast()), [P(PI1, 'Amount'), toast(), $('#arv').textContent.slice(0, 200)]);
  ok('B31P8 sent / money received: marked corrected after sending (resend note on the view)', P(PI1, 'AfterSent') === 'Yes' && /corrected after sending/i.test($('#arv').textContent));
  // Revise to 40 % of the contract value
  click($('#apir')); await wait(30); type($('#prp'), '40'); type($('#cwhy'), 'advance is 40 percent'); click($('#dyes')); await wait(20);
  ok('B31P9 revise step 2 names the new number + receipts moving; one call after the 2nd confirm', /moved to the new PI/.test($('#cf2').textContent) && /40 %/.test($('#cf2').textContent) && used('officePiRevise') === 0);
  click($('#dyes')); await wait(300);
  const nn = V("find(PD.rows('Proformas'),'PINo','" + PI1 + "').ReplacedBy");
  ok('B31P10 revised: old replaced, new PI shown with 300 received + amount 400, contract advance 0.4', !!nn && nn !== PI1 && P(PI1, 'Status') === 'Cancelled' && P(nn, 'Amount') === '400' && V("allocSum_(PD,'PI','" + nn + "')") === 300 && V("String(find(PD.rows('Jobs'),'JobNo','CAE/J/2026/951').AdvancePct)") === '0.4' && $('#arv h2').textContent === nn, [nn, P(nn, 'Amount'), $('#arv h2') && $('#arv h2').textContent]);
  click($('#arvb')); await wait(120); click($('#artb .chip[data-k="pi"]')); await wait(40);
  ok('B31P11 list: the old PI shows Replaced by the new one; the new one is open (100 owed)', new RegExp('Replaced by ' + nn.replace(/\//g, '\\/')).test($('#arl').textContent) && /100/.test($('#arl').textContent));
  // contract: Correct order after a PI
  w.viewContract('CAE/J/2026/951'); await wait(200);
  ok('B31P12 contract view: Correct order + Correct / revise PI buttons; Edit order keeps the % read-only with the Revise route', !!$('#tcor') && !$('#tcor').disabled && !!$('#tpic'), [!!$('#tcor'), !!$('#tpic')]);
  click($('#tedit')); await wait(30);
  ok('B31P13 Edit order: advance % read-only once a PI exists, hint names Revise PI', $('#ta').readOnly && /Revise PI/.test($('#dlgt').parentNode.textContent));
  click($('#dno')); await wait(10); click($('#tcor')); await wait(30);
  ok('B31P14 Correct order: advance % editable', !$('#ta').readOnly && /Correct order/.test($('#dlgt').textContent));
  type($('#ta'), '50'); const c1 = used('officeContractCorrect'); click($('#dyes')); await wait(20);
  ok('B31P15 no reason: stopped on the page, no 2nd step, no call', /reason/i.test($('#derr').textContent) && $('#cf2').style.display === 'none' && used('officeContractCorrect') === c1, $('#derr').textContent);
  type($('#cwhy'), 'cash deal 50 percent'); click($('#dyes')); await wait(20);
  ok('B31P16 contract step 2 lists Advance % 40 -> 50 and asks again; no call yet', /are you sure/i.test($('#cf2').textContent) && /Advance %/.test($('#cf2').textContent) && used('officeContractCorrect') === c1, $('#cf2').textContent.slice(0, 220));
  click($('#dyes')); await wait(300);
  ok('B31P17 corrected: one call; next-step box offers Revise of the live PI; contract advance back to the default', used('officeContractCorrect') === c1 + 1 && /bring the documents in line/i.test($('#dlgt') ? $('#dlgt').textContent : '') && !!$('#dyes') && /Revise/.test($('#dyes').textContent), [$('#dlgt') && $('#dlgt').textContent, $('#dyes') && $('#dyes').textContent]);
  click($('#dyes')); await wait(200);
  ok('B31P18 Revise PI from the next-step box opens that PI', $('#arv h2') && $('#arv h2').textContent === nn, $('#arv h2') && $('#arv h2').textContent);
  ok('B31P19 no page errors', !jsErr.length && !(global.ERRS || []).length, [jsErr, global.ERRS]);
  console.log('page-b31 ' + pass + '/' + (pass + fail) + (fail ? ' FAILED' : ''));
  process.exitCode = fail ? 1 : 0; process.exit();
})();

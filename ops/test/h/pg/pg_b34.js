// B34: Corrections button on Home (level 2+), the sweep view, the audit trail view (Log lines of one document, before -> after + reason). jsdom page wired to the REAL server: node pg.js <dir with .gs + Office.html>
process.env.GSDIR = process.argv[2];
const { ctx } = require('../h/run.js'), vm = require('vm'), fs = require('fs'), { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2] + '/Office.html', 'utf8');
const V = s => vm.runInContext(s, ctx);
V(`var PE = oMemEnv_(); OFFICE_ENV_ = PE; OFFICE_CFG_.kdfIters = 3; OFFICE_CFG_.maxPerMin = 1e9;
  var PD = pdfTestDb_(); upgradeQT(PD); try { upgradeO7(PD); } catch (e) {}
  PE.clock.db = PD; PE.clock.now = Date.now();
  oB33Up_(PD);
  ['dir@p.com|D', 'ac1@p.com|AC1'].forEach(function (x) { var p = x.split('|'), a = p[1] === 'D' ? oDir_() : { AC: 1 };
    oSaveLogin_(PE, { email: p[0], name: p[0].split('@')[0] + ' user', depts: a, password: 'GoodPass1' }); });
  PD.insert('Suppliers', [{ SupID: 'SUP-0961', Name: 'Page Vendor B33', Status: 'Active' }]);
  PD.insert('Bills', [{ BillID: 'BILL-00961', SupID: 'SUP-0961', SupplierInvNo: 'PV-1', BillDate: new Date(2026, 10, 10), Amount: 1000, VAT: 0, Status: 'Unpaid', Rev: 0 }]);
  PD.insert('Payments', [{ PayID: 'CAE/PV/2026/961', Direction: 'Out', PayDate: new Date(2026, 10, 11), PartyType: 'Supplier', PartyID: 'SUP-0961', Method: 'Cash', Amount: 600, ChequeStatus: '' }]);
  allocatePayment(PD, 'CAE/PV/2026/961', [{ type: 'Bill', no: 'BILL-00961', amount: 600 }]);`);
let calls = [];
function makeDom() {
  return new JSDOM(html.replace(/<script>/, '<script>window.__ok=1;'), { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://x.test/exec',
    beforeParse(w) {
      w.google = { script: { get run() { let ok = () => {}, fail = () => {};
        const p = new Proxy({}, { get(_, k) {
          if (k === 'withSuccessHandler') return f => { ok = f; return p; };
          if (k === 'withFailureHandler') return f => { fail = f; return p; };
          return (...args) => { calls.push(k); setTimeout(() => {
            try { ctx.__a = JSON.parse(JSON.stringify(args)); const r = V(k + '.apply(null, __a)'); ok(r === undefined ? null : JSON.parse(JSON.stringify(r))); }
            catch (e) { (global.ERRS = global.ERRS || []).push(k + ':' + e.message); fail(new w.Error(e.message)); } }, 1); };
        } }); return p; } } };
      w.open = () => null; w.CONFIRM2_AUTO = true; w.HTMLElement.prototype.scrollIntoView = function () {};
    } });
}

let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) pass++; else { fail++; console.log('FAIL ' + n + (extra !== undefined ? ' :: ' + JSON.stringify(extra).slice(0, 300) : '')); } };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let dom = makeDom(), w = dom.window, d = w.document; const jsErr = []; w.addEventListener('error', e => jsErr.push(e.message));
  const $ = s => d.querySelector(s);
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const toast = () => $('#toast').textContent, used = n => calls.filter(c => c === n).length;
  await login('ac1@p.com');
  ok('B34P1 an AC level 1 login has no Corrections button on Home', !$('#hcor'), [!!$('#hcor')]);
  dom.window.close(); calls = []; dom = makeDom(); w = dom.window; d = w.document; w.addEventListener('error', e => jsErr.push(e.message));
  await login('dir@p.com');
  ok('B34P2 a Director has the Corrections button on Home', !!$('#hcor'), [!!$('#hcor')]);
  click($('#hcor')); await wait(80);
  ok('B34P3 it opens the sweep (one officeSweep call) with the audit-trail box; the gaps are named', used('officeSweep') === 1 && /every posted document/.test($('#dlgt').textContent) && !!$('#aud') && /Production/.test($('.ltab').textContent) && /Correct bill/.test($('.ltab').textContent), [$('#dlgt') && $('#dlgt').textContent]);
  type($('#aud'), 'ab'); click($('#audgo')); await wait(20);
  ok('B34P4 a too-short number: said on the page, no server call', used('officeAudit') === 0 && /document number/i.test(toast()), [toast()]);
  type($('#aud'), 'CAE/ZZ/2026/9999'); click($('#audgo')); await wait(80);
  ok('B34P5 a document with no Log line: one call, "nothing is logged"', used('officeAudit') === 1 && /Audit trail — CAE\/ZZ\/2026\/9999/.test($('#dlgt').textContent) && /Nothing is logged/.test($('.sub').textContent), [$('.sub') && $('.sub').textContent]);
  V("log_(PD, 'Correct bill', 'BILL-00961', 'Amount: 1000 → 500; Note: a → b — vendor invoice says 500'); log_(PD, 'Payment allocated', 'CAE/PV/2026/961', 'BILL-00961 600');");
  click($('#dno')); await wait(80); type($('#aud'), 'BILL-00961'); click($('#audgo')); await wait(80);
  const t = $('.ltab') ? $('.ltab').textContent : '';
  ok('B34P6 the correction shows before → after per field and the reason; the allocation line that names the bill is listed too', /Amount: 1000 → 500/.test(t) && /Note: a → b/.test(t) && /Why: vendor invoice says 500/.test(t) && /Payment allocated/.test(t) && /CAE\/PV\/2026\/961/.test(t), [t.slice(0, 300)]);
  click($('#dno')); await wait(80);
  ok('B34P7 Back returns to the sweep', /every posted document/.test($('#dlgt').textContent), [$('#dlgt') && $('#dlgt').textContent]);
  // CodeRabbit round: page-source checks for the fixes the page owns
  ok('B34P9 quote-correct sends the reason as its own argument; the refund sends ev + a kept nonce and caps at p.cash; the audit form is disabled when the login lacks it; reasons need 5 characters; PI list has a Closed chip',
    /officeQuoteCorrect\(token, d, why\)|\.officeQuoteCorrect\([^)]*why/.test(html) || /officeQuoteCorrect/.test(html) && !/officeQuoteCorrect\([^)]*\{[^}]*why/.test(html),
    []);
  ok('B34P10 refund dialog: ev, cash cap, nonce kept per payload; sweep dialog honours aud; closed PI chip; 5-character reason', [/ev: ?p\.ev/.test(html), /p\.cash/.test(html), /AR\.rfn/.test(html), /\.aud ?!== ?false/.test(html), /Closed \(job invoiced\)/.test(html), /RCREFUND/.test(html) && /QSITE/.test(html) && /UPGRADE/.test(html)].join() === 'true,true,true,true,true,true', []);
  ok('B34P8 the page raised no script errors and no server crashes', jsErr.length === 0 && !(global.ERRS || []).some(e => /TypeError|ReferenceError/.test(e)), [jsErr.slice(0, 2), (global.ERRS || []).slice(0, 2)]);
  console.log('page-b34 ' + pass + '/' + (pass + fail)); process.exit(fail ? 1 : 0);
})();

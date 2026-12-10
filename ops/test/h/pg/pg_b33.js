// B33: Correct vendor bill / supplier payment on the page (asked twice, reason, overpaid), buttons for PO / stock-in / quote / expense are wired. jsdom page wired to the REAL server: node pg.js <dir with .gs + Office.html>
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
  const B = k => V("String(find(PD.rows('Bills'),'BillID','BILL-00961')." + k + "||'')"), P = k => V("String(find(PD.rows('Payments'),'PayID','CAE/PV/2026/961')." + k + "||'')");
  let dom = makeDom(), w = dom.window, d = w.document; const jsErr = []; w.addEventListener('error', e => jsErr.push(e.message));
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const toast = () => $('#toast').textContent, used = n => calls.filter(c => c === n).length;
  // the buttons are wired in the page source (every view the sweep names)
  const src = html;
  ok('B33P0 every Correct button is wired: quote, PO, bill, payment, expense, stock-in', ['qcor', 'pvco', 'abco', 'apco', 'excr', 'wsgc'].every(i => (src.indexOf("id=\"" + i + "\"") > 0 || src.indexOf("btn('" + i + "'") > 0) && src.indexOf("getElementById('" + i + "')") > 0), 0);
  ok('B33P0b the six dialogs call the six server functions', ['officeQuoteCorrect', 'officePoCorrect', 'officeBillCorrect', 'officeExpCorrect', 'officeStockInCorrect', 'officePvCorrect'].every(f => src.indexOf("call('" + f + "'") > 0), 0);
  ok('B33P0c every new error code has a message in the page', ['QPARTY', 'QNOTLOCKED', 'POSTATE', 'POGOT', 'POBILLSUP', 'BILLSUP', 'EXPSTATE', 'PVALLOC', 'PVDIRECT', 'USED'].every(c => src.indexOf("case '" + c + "'") > 0), 0);
  await login('ac1@p.com'); w.viewAc('bills'); await wait(200); w.acBillView('BILL-00961'); await wait(80);
  ok('B33P1 an AC level 1 login: Correct bill is not a live button', !($('#abco') && !$('#abco').disabled), [!!$('#abco')]);
  dom.window.close(); calls = []; dom = makeDom(); w = dom.window; d = w.document; w.addEventListener('error', e => jsErr.push(e.message));
  await login('dir@p.com'); w.viewAc('bills'); await wait(200); w.acBillView('BILL-00961'); await wait(80);
  ok('B33P2 a Director sees Correct bill on a bill that has money paid on it (locked for Edit / Cancel)', !!$('#abco') && !$('#abco').disabled, [!!$('#abco')]);
  click($('#abco')); await wait(40);
  ok('B33P3 the dialog opens with the amount, VAT, invoice no., dates, a paid-on-it note', $('#bca') && $('#bca').value === '1000' && /600/.test($('.note') ? $('.note').textContent : ''), [$('#bca') && $('#bca').value]);
  const c0 = used('officeBillCorrect');
  type($('#bca'), '500'); click($('#dyes')); await wait(20);
  ok('B33P4 no reason: stopped on the page, no 2nd step, no call', /reason/i.test($('#derr').textContent) && $('#cf2').style.display === 'none' && used('officeBillCorrect') === c0, $('#derr').textContent);
  type($('#cwhy'), 'vendor invoice says 500'); click($('#dyes')); await wait(20);
  ok('B33P5 step 2 asks again: Amount 1,000 -> 500, the overpaid line (Tk 100), the reason; still no call', /are you sure/i.test($('#cf2').textContent) && /Amount/.test($('#cf2').textContent) && /Overpaid/.test($('#cf2').textContent) && /100/.test($('#cf2').textContent) && used('officeBillCorrect') === c0, $('#cf2').textContent.slice(0, 300));
  click($('#dno')); await wait(10);
  ok('B33P6 Back returns to the form with the values kept', $('#cf1').style.display !== 'none' && $('#bca').value === '500' && used('officeBillCorrect') === c0);
  click($('#dyes')); await wait(10); click($('#dyes')); await wait(300);
  ok('B33P7 confirmed: one call, amount 500, Rev 1, Paid + overpaid 100 (not blocked), the toast says overpaid', used('officeBillCorrect') === c0 + 1 && B('Amount') === '500' && B('Rev') === '1' && B('Status') === 'Paid' && /Overpaid by Tk 100/.test(toast()), [B('Amount'), B('Rev'), B('Status'), toast()]);
  w.acPayView('CAE/PV/2026/961'); await wait(60);
  ok('B33P8 payment view: Correct payment offered to a Director', !!$('#apco') && !$('#apco').disabled, [!!$('#apco')]);
  click($('#apco')); await wait(40); type($('#pca'), '300'); type($('#cwhy'), 'paid less'); const p0 = used('officePvCorrect'); click($('#dyes')); await wait(20); click($('#dyes')); await wait(300);
  ok('B33P9 amount below what is set against bills: refused on the page with the sum, nothing changed', used('officePvCorrect') === p0 + 1 && P('Amount') === '600' && /600/.test($('#derr') ? $('#derr').textContent : ''), [P('Amount'), $('#derr') && $('#derr').textContent, V("JSON.stringify(['PayID','PayDate','PartyID','Method','RefNo','Bank','Amount','ChequeStatus','Notes','Rev'].map(function(k){var v=find(PD.rows('Payments'),'PayID','CAE/PV/2026/961')[k];return v instanceof Date?'D'+v.getTime():v===undefined?'U':v;}))")]);
  click($('#dno')); await wait(10); type($('#pca'), '600'); type($('#pcn'), 'noted'); click($('#dyes')); await wait(20); click($('#dyes')); await wait(300);
  ok('B33P10 a note-only correction goes through: Rev 1, note kept', P('Notes') === 'noted' && P('Rev') === '1' && /corrected/i.test(toast()), [P('Notes'), P('Rev'), toast()]);
  ok('B33P11 the page raised no script errors and no server crashes', jsErr.length === 0 && !(global.ERRS || []).some(e => /TypeError|ReferenceError/.test(e)), [jsErr.slice(0, 2), (global.ERRS || []).slice(0, 2)]);
  console.log('page-b33 ' + pass + '/' + (pass + fail)); process.exit(fail ? 1 : 0);
})();

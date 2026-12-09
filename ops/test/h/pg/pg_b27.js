// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 27: guidance in the app — greyed buttons with the reason (rules from the server), step strip, next step after a save, empty lists, hints off per login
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
  oCtUp_(PD); oB4Col_(PD, 'Quotes', 'ScaffType');
  PD.insert('Quotes', [{ QuoteNo: 'CAE/Q/2026/951', Rev: 0, QuoteType: 'Rental', CustID: 'CUST-0001', SiteID: 'SITE-0001', Subject: 'B9 hire', Status: 'Accepted', QuoteDate: new Date(), VATPct: 0.15, AdvancePct: 0, ScaffType: 'Ringlock scaffold' },
    { QuoteNo: 'CAE/Q/2026/952', Rev: 0, QuoteType: 'Sale', CustID: 'CUST-0001', SiteID: 'SITE-0001', Subject: 'B9 sale', Status: 'Sent', QuoteDate: new Date(), VATPct: 0.15, AdvancePct: 0, ScaffType: 'Frame scaffold' }]);
  PD.insert('QuoteLines', [{ LineID: 'QL-951', QuoteNo: 'CAE/Q/2026/951', LineNo: 1, ItemCode: 'RL-STD-20', Description: 'Ringlock standard', Unit: 'pc', Qty: 10, Months: 1, Rate: 100, Billing: 'Monthly', Optional: 'No', Selected: 'Yes' },
    { LineID: 'QL-952', QuoteNo: 'CAE/Q/2026/952', LineNo: 1, ItemCode: 'TC-TUBE-3', Description: 'Tube 3 m', Unit: 'pc', Qty: 10, Rate: 1250, Billing: 'One-off', Optional: 'No', Selected: 'Yes' }]);
  PD.insert('Jobs', [{ JobNo: 'CAE/J/2026/951', QuoteNo: 'CAE/Q/2026/951', CustID: 'CUST-0001', SiteID: 'SITE-0001', JobType: 'Rental', Status: 'On hire', OrderKind: 'WO', ClientWONo: 'WO-951', ClientWODate: new Date(2026, 3, 1), ContractValue: 1000 }]);`);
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
  let $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(80); };
  const tile = k => $('.tile[data-k="' + k + '"]');
  const reasons = () => $$('[aria-disabled="true"]').every(b => b.getAttribute('data-why') && b.title === b.getAttribute('data-why') && !b.id);
  const openQ = async n => { w.viewQuote(n); await wait(150); };
  // 1 the rules from the server; hints on
  await login('view@p.com');
  ok('B27P1 sign-in brings the rules table + hints on; the ? button at the top shows it', Object.keys(w.GD.r).length >= 20 && w.GD.on === true && $('#gdhint') && $('#gdhint').getAttribute('aria-pressed') === 'true', Object.keys(w.GD.r).length);
  await openQ('CAE/Q/2026/952');
  const off = $$('.qacts [aria-disabled="true"]').map(b => b.textContent.trim());
  ok('B27P2 view login (SC 1) on a Sent quote: Edit / Email / Cancel / Make contract shown greyed, each with why + what to do (needs Sales & Contracts level 2)', ['Edit quote', 'Email to client', 'Cancel quote', 'Make contract'].every(t => off.indexOf(t) >= 0) && reasons() &&
    $$('.qacts [aria-disabled="true"]').every(b => /Sales & Contracts level 2 \(Staff\) — Ask a Director/.test(b.title)) && !$('#qedit') && !$('#qmail') && !$('#qcx') && !$('#qct'), off);
  const g = $$('.qacts [aria-disabled="true"]')[0]; click(g); await wait(20);
  ok('B27P3 a tap on a greyed button: its reason right under it, nothing opened; the next tap elsewhere closes it', $('#gdpop') && /level 2/.test($('#gdpop').textContent) && !$('#qesave') && !$('#dlg'), $('#gdpop') && $('#gdpop').textContent);
  click($('.qhead h2')); await wait(10); ok('B27P3b the reason closes on the next tap', !$('#gdpop'));
  ok('B27P4 the error box speaks the same rules (server code -> words)', /posted delivery/.test(w.errText('NEEDPOST')) && /Delivery orders › open the challan › Post/.test(w.errText('NEEDPOST')) && /^Could not finish/.test(w.errText('ZZZ')), w.errText('NEEDPOST'));
  const ta = w.tbAct(() => {}, [['A', '#x', 'doc', w.gq(true, 'NOPDF', false, 'NOPDF')], ['B', '#y', 'doc', w.gq(false, null)], ['C', '#z', 'doc', true]]);
  ok('B27P5 row menus: an action the login / record can\'t use stays in the menu greyed with its reason; a not-applicable one stays out', ta.length === 2 && /no PDF yet/.test(ta[0][3]) && ta[1][3] === '', ta.map(x => x[3]));
  // 2 Director: state reasons, step strip, next step, empty list
  dom.window.close(); dom = makeDom(); w = dom.window; d = w.document; w.addEventListener('error', e => jsErr.push(e.message)); $ = s => d.querySelector(s); $$ = s => [...d.querySelectorAll(s)];
  await login('dir@p.com');
  await openQ('CAE/Q/2026/951');
  const cx = $$('.qacts [aria-disabled="true"]').filter(b => /Cancel quote/.test(b.textContent))[0];
  ok('B27P6 a quote with a contract: Cancel quote greyed — already has a contract (its no.), open the contract', cx && /already has a contract \(CAE\/J\/2026\/951\) — Open the contract/.test(cx.title) && reasons(), cx && cx.title);
  await openQ('CAE/Q/2026/952'); click($('#qedit')); await wait(200);
  const st = $('.gdstrip');
  ok('B27P7 quote editor: step strip — Step 1 of 6 · Quote, what to do, next (PDF / Email / Make contract), the order of work', st && /Step 1 of 6 · Quote/.test(st.textContent) && /Next: PDF and Email to client/.test(st.textContent) && /Quote › Contract \(PO \/ WO\) › Delivery challan › Post › Invoice › Receipt/.test(st.textContent), st && st.textContent);
  type($('#qesu'), 'B27 sale of tubes'); click($('#qesave')); await wait(400);
  ok('B27P8 after the save: the next step under the screen', $('#gdnext') && /Quote saved → next: PDF and Email to client/.test($('#gdnext').textContent) && $('#gdnext').parentNode === $('main.main'), $('#gdnext') && $('#gdnext').textContent);
  w.viewContracts(); await wait(150); click($('#tadd')); await wait(120);
  const st2 = $('#dlg .gdstrip');
  ok('B27P9 New contract dialog: Step 2 of 6 · Contract (PO / WO), under its title', st2 && /Step 2 of 6 · Contract \(PO \/ WO\)/.test(st2.textContent) && st2.previousElementSibling && st2.previousElementSibling.id === 'dlgt', st2 && st2.textContent);
  click($('#dno')); await wait(30);
  w.viewPo(); await wait(200);
  const how = $('.gdhow');
  ok('B27P10 empty list: says how to make the first record (POs: New PO)', how && /New PO/.test(how.textContent), $('.empty') && $('.empty').textContent);
  // 3 hints off for this login (the strip's ×), kept on the server
  await openQ('CAE/Q/2026/952'); click($('#qedit')); await wait(200);
  click($('.gdstrip [data-gdoff]')); await wait(60);
  ok('B27P11 × on a strip: hints off for this login (saved on the server), strips gone, ? shows off', !$('.gdstrip') && w.GD.on === false && V("!!PE.get('GD:dir@p.com')") && $('#gdhint').getAttribute('aria-pressed') === 'false', [w.GD.on, $('#toast').textContent]);
  const gn = $('#gdnext'); if (gn) gn.remove(); type($('#qesu'), 'B27 sale of tubes 2'); click($('#qesave')); await wait(400); w.viewPo(); await wait(200);
  ok('B27P12 hints off: no next-step bar, no empty-list how-to; greyed buttons keep their reasons', calls.filter(k => k === 'officeQuoteSave').length === 2 && !$('#gdnext') && !$('.gdhow'), [calls.filter(k => k === 'officeQuoteSave').length, !!$('#gdnext'), !!$('.gdhow')]);
  dom.window.close(); dom = makeDom(); w = dom.window; d = w.document; w.addEventListener('error', e => jsErr.push(e.message)); $ = s => d.querySelector(s); $$ = s => [...d.querySelectorAll(s)];
  await login('dir@p.com');
  const off2 = w.GD.on === false && $('#gdhint').getAttribute('aria-pressed') === 'false';
  click($('#gdhint')); await wait(60);
  ok('B27P13 the setting follows the login (a new sign-in: still off); ? turns them on again (server too)', off2 && w.GD.on === true && V("!PE.get('GD:dir@p.com')") && /Hints on/.test($('#toast').textContent), [off2, w.GD.on]);
  ok('B27P14 another login is not touched', V("!PE.get('GD:view@p.com')") === true);
  // 4 part 2: contract view, stock toolbar, the new rule words
  dom.window.close(); dom = makeDom(); w = dom.window; d = w.document; w.addEventListener('error', e => jsErr.push(e.message)); $ = s => d.querySelector(s); $$ = s => [...d.querySelectorAll(s)];
  await login('view@p.com'); w.viewContract('CAE/J/2026/951'); await wait(200);
  const ct = $$('.qacts [aria-disabled="true"]').map(b => b.textContent.trim());
  ok('B27P16 contract view, view login: Edit order + Cancel contract greyed (Sales & Contracts level 2; B31: Correct order needs Accounts level 3), no handler ids', ['Edit order', 'Cancel contract'].every(t => ct.indexOf(t) >= 0) && !$('#tedit') && !$('#tcx') && $$('.qacts [aria-disabled="true"]').every(b => /Sales & Contracts level 2|Accounts level 3/.test(b.title)), ct);
  dom.window.close(); dom = makeDom(); w = dom.window; d = w.document; w.addEventListener('error', e => jsErr.push(e.message)); $ = s => d.querySelector(s); $$ = s => [...d.querySelectorAll(s)];
  await login('yard@p.com'); w.viewStock(); await wait(250);
  const so = $$('[aria-disabled="true"]').map(b => b.textContent.trim() + '=' + b.title);
  ok('B27P17 stock, Yard staff: Locations + Opening stock greyed (Yard & Workshop level 3), New item usable', so.length === 2 && so.every(t => /^(Locations|Opening stock)=.*Yard & Workshop level 3 \(Head\)/.test(t)) && !!$('#sn') && reasons(), so);
  ok('B27P18 the new rule words (part 2): challan part-posted, stock short, money against a record, PO not sent, no prices', /did not finish — Press Post/.test(w.errText('CHPART')) && /usable stock at Y1/.test(w.gdTxt(['NEEDSTOCK', 'Y1'])) && w.gdTxt(['HASPAY', 'bill', 'cancel its payment']) === 'Money is already set against this bill — First: cancel its payment' && /Mark sent if you sent it another way/.test(w.gdTxt('NEEDSENT')) && /Enter prices/.test(w.gdTxt('NOPRICES')), w.gdTxt(['HASPAY', 'bill', 'x']));
  ok('B27P15 no page errors', !jsErr.length && !(global.ERRS || []).length, [jsErr, global.ERRS]);
  console.log('page-b27 ' + pass + '/' + (pass + fail) + (fail ? ' FAILED' : ''));
  process.exitCode = fail ? 1 : 0; process.exit();
})();

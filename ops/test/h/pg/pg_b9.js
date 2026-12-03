// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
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
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const pick = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); };
  const toast = () => $('#toast').textContent;
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]');
  const pic = el => !!(el && el.querySelector('img[src^="data:image/jpeg;base64,/9j/"]'));
  const Q = n => V("String(find(PD.rows('Quotes'),'QuoteNo','" + n + "').ScaffType) + '|' + find(PD.rows('Quotes'),'QuoteNo','" + n + "').Rev + '|' + find(PD.rows('Quotes'),'QuoteNo','" + n + "').Status");
  await login('dir@p.com');
  click(tile('quotes')); await wait(120);
  const qc = $$('tr.go').filter(c => /952/.test(c.getAttribute('data-k') || ''))[0];
  ok('B9P1 B27: quote list row has no scaffold type (only inside the quote)', qc && !pic(qc) && !qc.querySelector('.sct') && !/scaffold/i.test(qc.textContent) && !/Scaffold type/.test($$('#qtb thead th').map(e => e.textContent).join('|')), qc && qc.textContent);
  click(qc); await wait(120);
  ok('B9P2 quote view: type pill with picture', pic($('.pill.sct')) && /Frame scaffold/.test($('.pill.sct').textContent));
  click($('#qedit')); await wait(120);
  ok('B9P3 quote editor: Scaffold type list (4 + not set), picked one shown with picture', $('#qesc') && $('#qesc').value === 'Frame scaffold' && $$('#qesc option').length === 5 && pic($('#qescp')), $('#qesc') && $('#qesc').value);
  pick($('#qesc'), 'Aluminium scaffold'); await wait(10);
  const pchg = /Aluminium/.test($('#qescp img').getAttribute('title'));
  click($('#qesave')); await wait(200);
  const q1 = Q('CAE/Q/2026/952'); V("PD.update('Quotes', find(PD.rows('Quotes'),'QuoteNo','CAE/Q/2026/952'), { Status: 'Sent' })"); // the first web save fills the test row's missing fields (= a revision); then Sent again
  click($('#qedit')); await wait(150); pick($('#qesc'), 'Ringlock scaffold'); click($('#qesave')); await wait(200);
  const q2 = Q('CAE/Q/2026/952'); pick && click($('#qedit')); await wait(150); pick($('#qesc'), 'Aluminium scaffold'); click($('#qesave')); await wait(200);
  ok('B9P4 type changed + saved on the quote; on a Sent quote the type alone makes no revision', pchg && q1.split('|')[0] === 'Aluminium scaffold' && q2 === 'Ringlock scaffold|' + q1.split('|')[1] + '|Sent' && Q('CAE/Q/2026/952') === q2.replace('Ringlock', 'Aluminium'), [q1, q2, Q('CAE/Q/2026/952')]);
  w.viewContracts(); await wait(150);
  const cc = $$('tr.go').filter(c => c.getAttribute('data-k') === 'CAE/J/2026/951')[0];
  ok('B9P5 B27: contracts list row has no scaffold type', cc && !pic(cc) && !/scaffold/i.test(cc.textContent), cc && cc.textContent);
  click(cc); await wait(150);
  ok('B9P6 B27: contract view has no scaffold type pill', !$('.pill.sct') && !pic($('#main') || d.body));
  click($('#tedit')); await wait(40);
  ok('B9P7 B27: edit order has no Scaffold type box', !$('#tsct') && !!$('#dyes'));
  click($('#dyes')); await wait(200);
  ok('B9P8 B27: saving the order leaves the quote\'s type as it is', Q('CAE/Q/2026/951').split('|')[0] === 'Ringlock scaffold', [Q('CAE/Q/2026/951'), toast()]);
  V("PD.update('Quotes', find(PD.rows('Quotes'),'QuoteNo','CAE/Q/2026/951'), { ScaffType: 'Tubular scaffold' })");
  w.viewTrack(); await wait(150);
  const th = $$('#rlist thead th').map(e => e.textContent), tr = $$('#rlist tbody tr.go').filter(r => /951/.test(r.textContent))[0];
  ok('B9P9 B27: track record has no Scaffold type column; the row shows no type', th.indexOf('Scaffold type') < 0 && tr && !pic(tr) && !/Tubular scaffold/.test(tr.textContent), th);
  click(tr); await wait(40);
  ok('B9P10 B27: track record dialog has no type box', !$('#rsc') && !!$('#dno'));
  click($('#dno')); await wait(20);
  click(tile('dos') || null); if (!$('[data-n="Delivery"]')) { w.viewHome && w.viewHome(); await wait(60); click(tile('dos')); } await wait(150);
  click($('[data-n="Delivery"]')); await wait(60);
  const oj = $('#cej option[value="CAE/J/2026/951"]'), oq = (w.CH.d.quotes.filter(q => q.no === 'CAE/Q/2026/952')[0] || {}).sc; // 952 = a Sale quote (offered on New sale)
  ok('B9P11 B27: challan picker options name no scaffold type', oj && !/scaffold/i.test(oj.textContent) && $$('#cej option').every(o => !/ scaffold/i.test(o.textContent)), [oj && oj.textContent, oq]);
  pick($('#cej'), 'CAE/J/2026/951'); await wait(10);
  ok('B9P12 B27: no scaffold type under the picker', !$('#cejsc') && !pic($('#cej') && $('#cej').closest('form, .card, div')));
  ok('B9P13 no page errors', !jsErr.length && !(global.ERRS || []).length, [jsErr, global.ERRS]);
  console.log('page-b9 ' + pass + '/' + (pass + fail) + (fail ? ' FAILED' : ''));
  process.exitCode = fail ? 1 : 0; process.exit();
})();

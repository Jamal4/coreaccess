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
V(`['ac2@p.com|AC2', 'ac1@p.com|AC1', 'ach@p.com|AC3'].forEach(function (x) { var p = x.split('|'), a = p[1] === 'AC2' ? { AC: 2 } : p[1] === 'AC1' ? { AC: 1 } : { AC: 3 };
    oSaveLogin_(PE, { email: p[0], name: p[0].split('@')[0] + ' user', depts: a, password: 'GoodPass1' }); });
  var PMR = 0; QF5_STUB_ = { make: function (d, w, n, o) { return { url: 'https://drive.google.com/file/d/AR' + (++PMR) + 'abcdefghijklmnopqrstuv/view', file: 'x.pdf', placeholders: 0 }; }, drive: { name: function () { return ''; }, trash: function () {} } };
  PD.insert('Customers', { CustID: 'CUST-0981', Name: '<img src=x onerror=window.__x=1>', PaymentDays: 7, Status: 'Active' });
  PD.insert('Sites', { SiteID: 'SITE-0981', CustID: 'CUST-0981', Project: 'Page site', Address: 'x' }); ensureSiteLoc(PD, must(PD, 'Sites', 'SiteID', 'SITE-0981'));
  var X = { CustID: 'CUST-0981', SiteID: 'SITE-0981', QuoteDate: new Date() };
  testQuote_(PD, 'CAE/Q/2026/981', 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 10, 1, 90]], X);
  testQuote_(PD, 'CAE/Q/2026/982', 'Project', [['SV-ERECT', 'Erection lump sum', 'm²', 100, '', 100, 'Milestone']], X);
  var JR = quoteToJob(PD, 'CAE/Q/2026/981'), JM = quoteToJob(PD, 'CAE/Q/2026/982');
  postOpeningStock(PD, [{ ItemCode: 'RL-STD-20', Qty: Math.max(0, -stockAt(PD, 'RL-STD-20', LOC.YARD)) + 40 }], new Date(Date.now() - 90 * 864e5));
  var dd = new Date(Date.now() - 10 * 864e5); postChallan(PD, createChallan(PD, { jobNo: JR, date: dd, lines: [{ itemCode: 'RL-STD-20', qty: 10 }] }));`);
const JR = V(`find(PD.rows('Jobs'), 'QuoteNo', 'CAE/Q/2026/981').JobNo`), JM = V(`find(PD.rows('Jobs'), 'QuoteNo', 'CAE/Q/2026/982').JobNo`);
(async () => {
  let dom, w, d, jsErr = [];
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const pick = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); };
  const toast = () => $('#toast').textContent;
  const login = async em => { dom = makeDom(); w = dom.window; d = w.document; w.addEventListener('error', e => jsErr.push(e.message)); await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]');
  const DB = s => V(s), rcl = () => V(`['ac2@p.com','ach@p.com'].forEach(function (e) { PE.cdel('OQEW:' + e); })`);
  // AR1 tiles: AC view sees both ready, no buttons; others none
  await login('yard@p.com'); ok('AR1a yard: no invoice / receipt tiles', !tile('invoices') && !tile('payments'));
  await login('ac1@p.com'); ok('AR1b B2: one tile Invoices & receipts, ready (no Customer receipts tile)', tile('invoices') && !tile('invoices').querySelector('.soon') && /Invoices & receipts/.test(tile('invoices').textContent) && !tile('payments'));
  click(tile('invoices')); await wait(150); click($('#artb .chip[data-k="rc"]')); await wait(60);
  ok('AR1c view login: receipts tab, no buttons', !!$('#arl') && !$('#arni') && !$('#arnr') && $('#artb .chip.on').getAttribute('data-k') === 'rc');
  ok('AR1d customer name is text, not HTML', DB(`1`) && w.__x === undefined);
  // AR2 make a hire invoice
  await login('ac2@p.com'); click(tile('invoices')); await wait(150);
  ok('AR2a buttons + jobs ready to bill', !!$('#arni') && !!$('#arnr') && /Jobs ready to bill/.test($('#arsum').textContent), $('#arsum').textContent);
  click($('#arni')); await wait(20);
  type($('#aijf'), JR.slice(-3)); pick($('#aij'), JR); await wait(5);
  ok('AR2b job picked: hire offered, date label', $('#aik') && $('#aik').value === 'hire' && /Bill up to/.test($('#aid').parentNode.textContent), $('#aik') && $('#aik').innerHTML);
  type($('#aid'), '2099-01-01'); click($('#aisv')); await wait(20); ok('AR2c future date refused on the page', /today or earlier/.test($('#aim').textContent));
  type($('#aid'), DB(`oDayOf_(PE.now())`)); rcl(); click($('#aisv')); await wait(250);
  const INV = DB(`PD.rows('Invoices').filter(function (i) { return i.JobNo === '${JR}'; }).map(function (i) { return i.InvNo + '|' + i.Kind + '|' + i.Status + '|' + i.MadeBy; }).join()`);
  ok('AR2d hire invoice made (Draft, by)', /^CAE\/INV\/\d{4}\/\d{3}\|Hire\|Draft\|ac2 user$/.test(INV), INV);
  const ino = INV.split('|')[0];
  ok('AR2e invoice view opened with its lines', /made as Draft/.test(toast()) && /Ringlock standard/.test($('#arv').textContent) && /1,035\.00/.test($('#arv').textContent), toast());
  V(`PD.update('Invoices', find(PD.rows('Invoices'), 'InvNo', '${ino}'), { Mushak63No: 'M63-X' })`); click($('#arvb')); await wait(150); click($('.qcard[data-c="' + ino + '"]')); await wait(150);
  ok('AR2f CR F12: invoice view drawn from the server read, not the cached list', /M63-X/.test($('#arv').textContent), $('#arv').textContent.slice(0, 200));
  // AR3 mark sent with a Mushak-6.3 no.
  click($('#ais')); await wait(10); type($('#dm63'), 'M63-9'); rcl(); click($('#dyes')); await wait(250);
  ok('AR3a sent + 6.3 no.', DB(`find(PD.rows('Invoices'), 'InvNo', '${ino}').Status + '|' + find(PD.rows('Invoices'), 'InvNo', '${ino}').Mushak63No`) === 'Sent|M63-9' && /M63-9/.test($('#arv').textContent));
  // AR3b Batch 1: Print + Email on the invoice; no address on file -> told; typed -> sent
  V(`var PSENT = []; QF3_STUB_ = { mail: { aliases: function () { return []; }, me: function () { return 'ops@t'; }, user: function () { return ''; }, name: function () { return 'x.pdf'; }, blob: function () { return {}; }, send: function (to, s) { PSENT.push(to + '~' + s); } } };`);
  ok('AR3b print + email buttons', !!$('#aipr') && !!$('#aiem')); click($('#aiem')); await wait(10); rcl(); click($('#dyes')); await wait(300);
  ok('AR3c no email on file: told in the dialog', /No email address on file/.test($('#derr').textContent), $('#derr').textContent);
  global.ERRS = (global.ERRS || []).filter(e => !/NOEMAIL/.test(e)); type($('#dmto'), 'boss@client.com'); rcl(); click($('#dyes')); await wait(300);
  ok('AR3d emailed', DB(`PSENT.join()`) === 'boss@client.com~Invoice ' + ino + ' — Core Access Engineering Ltd.' && /emailed to boss@client\.com/.test(toast()), [DB(`PSENT.join()`), toast()]);
  // AR4 receipt from the invoice: ticked, amount follows; cheque needs its no.; VDS without 6.6 can't cover
  click($('#air')); await wait(30);
  const ck = $('.arck[data-k="INV|' + ino + '"]');
  ok('AR4a invoice ticked, amount = its balance', ck && ck.checked && $('#ara2').value === '1035', $('#ara2').value);
  const c66 = on => { $('#ar66').checked = on; $('#ar66').dispatchEvent(new w.Event('change', { bubbles: true })); }, tick = on => { ck.checked = on; ck.dispatchEvent(new w.Event('change', { bubbles: true })); };
  type($('#arv'), '135'); c66(true); const a1 = $('#ara2').value; tick(false); const a2 = $('#ara2').value; tick(true); c66(false); type($('#arv'), '');
  ok('AR4a2 CR F7: auto amount = ticked - VDS with 6.6; cleared when nothing ticked', [a1, a2, $('#ara2').value].join() === '900,,1035', [a1, a2, $('#ara2').value]);
  pick($('#arme'), 'Cheque'); click($('#arsv')); await wait(20); ok('AR4b cheque needs its no.', /cheque no/.test($('#arm').textContent));
  type($('#arr2'), 'CHQ-55'); type($('#ara2'), '900'); type($('#arv'), '135'); click($('#arsv')); await wait(20);
  ok('AR4c VDS counts only with 6.6', /Mushak-6.6/.test($('#arm').textContent), $('#arm').textContent);
  click($('#ar66')); pick($('#ar66'), 'on'); $('#ar66').checked = true; $('#ar66').dispatchEvent(new w.Event('change', { bubbles: true })); rcl(); click($('#arsv')); await wait(300);
  const MR = DB(`PD.rows('Payments').filter(function (p) { return p.Direction === 'In' && p.PartyID === 'CUST-0981'; }).map(function (p) { return p.PayID + '|' + p.Method + '|' + p.Amount + '|' + p.VDSDeducted + '|' + p.Mushak66Received + '|' + p.ChequeStatus; }).join()`);
  ok('AR4d receipt saved', /^CAE\/MR\/\d{4}\/\d{3}\|Cheque\|900\|135\|Yes\|Pending$/.test(MR), MR);
  const mr = MR.split('|')[0];
  ok('AR4e invoice paid', DB(`find(PD.rows('Invoices'), 'InvNo', '${ino}').Status`) === 'Paid' && /saved/.test(toast()), toast());
  // AR5 receipt view: cheque cleared; money receipt PDF
  ok('AR5a cleared + PDF buttons, no head buttons', !!$('#arcl') && !!$('#arp') && !$('#ardh') && !$('#arx'));
  rcl(); click($('#arcl')); await wait(250); ok('AR5b cleared', DB(`find(PD.rows('Payments'), 'PayID', '${mr}').ChequeStatus`) === 'Cleared' && /Cheque cleared/.test(toast()), toast());
  click($('#arp')); await wait(150); ok('AR5c PDF made + linked', /^https:\/\/drive/.test(DB(`String(find(PD.rows('Payments'), 'PayID', '${mr}').PDF)`)) && /Preview|pop-ups/.test(toast()), toast());
  { // B5: PDF = download -> the tab opened in the click is closed once the download is with Chrome (it stayed blank), the page says where the file went; Print = the PDF itself, tab kept
    const pop = () => { const t = { href: '', shut: false, close() { t.shut = true; } }; Object.defineProperty(t, 'location', { value: { set href(v) { t.href = v; }, get href() { return t.href; } } }); return t; };
    let P = pop(); w.open = () => P; click($('#arp')); await wait(120);
    ok('B5a receipt PDF: opens the Drive copy, nothing downloaded', /^https:\/\/(docs|drive)\.google\.com\//.test(P.href) && !/export=download/.test(P.href) && !P.shut && /Drive/.test(toast()), [P.href, P.shut, toast()]);
    P = pop(); click($('#arppr')); await wait(150);
    ok('B5b receipt Print opens the PDF, tab kept', /\/file\/d\/.+\/view/.test(P.href) && !P.shut, [P.href, P.shut]);
    w.open = () => null; w.CONFIRM2_AUTO = true; /* B21: the 2nd cancel box is tested in pg_b21 */ }
  // AR6 receipt on account, then applied later
  V(`PD.insert('Proformas', { PINo: 'CAE/PI/2026/981', QuoteNo: 'CAE/Q/2026/982', PIDate: new Date(), CustID: 'CUST-0981', Amount: 500, Status: 'Sent' })`);
  click($('#arvb')); await wait(150); click($('#arb')); await wait(20); click(tile('invoices')); await wait(150); click($('#artb .chip[data-k="rc"]')); await wait(60); click($('#arnr')); await wait(20); pick($('#arcu'), 'CUST-0981'); await wait(5);
  ok('AR6a open PI listed, not ticked', !!$('.arck[data-k="PI|CAE/PI/2026/981"]') && !$('.arck[data-k="PI|CAE/PI/2026/981"]').checked);
  type($('#ara2'), '800'); ok('AR6b nothing ticked: on account', /stays on account/.test($('#artot').textContent));
  rcl(); click($('#arsv')); await wait(300); const mr2 = DB(`PD.rows('Payments').filter(function (p) { return p.Direction === 'In' && p.Amount === 800; })[0].PayID`);
  ok('AR6c receipt view: apply button', !!$('#ara') && /800\.00 not applied/.test($('#arv').textContent));
  click($('#ara')); await wait(10); ok('AR6d dialog: PI ticked with 500', $('.apk[data-k="PI|CAE/PI/2026/981"]').checked && $('.apa[data-k="PI|CAE/PI/2026/981"]').value === '500');
  rcl(); click($('#dyes')); await wait(300);
  ok('AR6e PI paid, 300 still on account', DB(`find(PD.rows('Proformas'), 'PINo', 'CAE/PI/2026/981').Status`) === 'Paid' && /300\.00 not applied/.test($('#arv').textContent), $('#arv').textContent.slice(0, 300));
  // AR7 stage invoice: tick stage 1
  click($('#arvb')); await wait(150); click($('#arni')); await wait(20); pick($('#aij'), JM); await wait(5);
  ok('AR7a stages offered', $('#aik').value === 'stage' && $$('.aick').length === 3);
  click($('#aisv')); await wait(10); ok('AR7b none ticked refused', /at least one stage/.test($('#aim').textContent));
  $('.aick[data-n="1"]').checked = true; rcl(); click($('#aisv')); await wait(300);
  const SI = DB(`PD.rows('Invoices').filter(function (i) { return i.JobNo === '${JM}'; }).map(function (i) { return i.InvNo + '|' + i.Kind + '|' + num(i.AdvanceAdjusted); }).join()`);
  ok('AR7c stage invoice, advance set off', /\|Milestone\|500$/.test(SI), SI);
  // AR8 head cancels the stage invoice (reason needed); stage back to reached
  await login('ach@p.com'); click(tile('invoices')); await wait(150); click($('.qcard[data-c="' + SI.split('|')[0] + '"]')); await wait(150);
  click($('#aic')); await wait(10); click($('#dyes')); await wait(10); ok('AR8a reason needed', /reason/.test($('#derr').textContent));
  $('#arwhy').value = 'wrong stage'; rcl(); click($('#dyes')); await wait(300);
  ok('AR8b cancelled, stage reached', DB(`find(PD.rows('Invoices'), 'InvNo', '${SI.split('|')[0]}').Status + '|' + milestoneRows(PD, 'CAE/Q/2026/982')[0].Status`) === 'Cancelled|Reached' && !$('#aic'));
  // AR9 customer view: open documents + receipts; head sees cancel on a receipt
  click($('#arvb')); await wait(150); click($('#artb .chip[data-k="cus"]')); await wait(10); click($('.qcard[data-c="CUST-0981"]')); await wait(20);
  ok('AR9a customer view', /Open documents/.test($('#arv').textContent) && $$('tr[data-r]').length === 2 && w.__x === undefined);
  click($('tr[data-r="' + mr2 + '"]')); await wait(20); ok('AR9b head: cancel receipt', !!$('#arx'));
  ok('AR no JS errors', !jsErr.length && !(global.ERRS || []).length, [jsErr, global.ERRS]);
  console.log('page-ar ' + pass + '/' + (pass + fail));
  process.exitCode = fail ? 1 : 0; // CR AC2 F1
})().catch(e => { console.log('CRASH', e.stack); process.exitCode = 2; });

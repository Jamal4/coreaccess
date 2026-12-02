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
  var PMADE = 0, PAMT = [], PCOLS = [], PSKIP = []; QF5_STUB_ = { make: function (d, w, n) { PAMT.push(w + ':' + OTR_OPT_.amounts + ':' + OTR_OPT_.partners); PCOLS.push(String(OTR_OPT_.cols)); PSKIP.push(Object.keys(OTR_OPT_.skip || {}).join() + '|' + OTR_OPT_.partners); specTrack_(d); return { url: 'https://drive.google.com/file/d/PG' + (++PMADE) + 'abcdefghijklmnopqrstuv/view', file: 'x.pdf', placeholders: 0 }; } };
  oCtUp_(PD); PD.insert('Jobs', [{ JobNo: 'CAE/J/2026/701', CustID: 'CUST-0001', JobType: 'Rental', Status: 'On hire', OrderKind: 'WO', ClientWONo: 'WO-7', ClientWODate: new Date(2026, 3, 1), ContractValue: 90000 }]);`);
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
  let dom = makeDom(), w = dom.window, d = w.document;
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const toast = () => $('#toast').textContent;
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]');
  await login('sales@p.com');
  ok('TRP1 Track record tile ready', tile('track') && !tile('track').querySelector('.soon'));
  click(tile('track')); await wait(80);
  ok('TRP2 list: the contract shows by itself, count line, PDF + partner buttons', /CAE\/J\/2026\/701/.test($('#rlist').textContent) && /1 of ours · 0 partner/.test($('#rcnt').textContent) && !!$('#rpdf') && !!$('#radd'), $('#rcnt').textContent);
  click($('#radd')); await wait(40);
  type($('#rc'), 'PG Land Authority'); type($('#rj'), 'PG Marina'); type($('#ry0'), '2021'); type($('#ry1'), '2019'); click($('#dyes')); await wait(60);
  ok('TRP3 end before start refused in the form', /before the start/.test($('#derr').textContent) && V("PD.hasTab('TrackRecord')") === false);
  type($('#ry1'), '2023'); type($('#ra'), '1,500,000'); $('#rcu').value = 'SGD'; click($('#dyes')); await wait(120);
  ok('TRP4 partner project saved + listed', /Saved/.test(toast()) && /PG Marina/.test($('#rlist').textContent) && /SGD/.test($('#rlist').textContent) && V("String(find(PD.rows('TrackRecord'),'Project','PG Marina').Amount)") === '1500000', toast());
  const ci = $$('#rlist tr.go').findIndex(b => /701/.test(b.textContent)); click($$('#rlist tr.go')[ci]); await wait(40);
  ok('TRP5 own row dialog: auto values as grey placeholders, Auto status', $('#rc').value === '' && $('#rc').placeholder !== '' && $('#rst').value === '' && !$('#rdel'));
  type($('#rs'), 'Facade scaffold 3,000 m²'); click($('#rh')); click($('#dyes')); await wait(120);
  ok('TRP6 override + hide saved; hidden chip shows it', V("find(PD.rows('TrackRecord'),'JobNo','CAE/J/2026/701').Hide") === 'Yes' && /1 hidden/.test($('#rcnt').textContent), $('#rcnt').textContent);
  click($('#rpdf')); await wait(40);
  ok('TRP7 PDF dialog: partner box + column ticks incl. Amount (money login)', !!$('#rpp') && !!$('#rpc input[data-k="amount"]') && $('#rpc input[data-k="amount"]').checked && /1 project/.test($('#dlg').textContent));
  click($('#dyes')); await wait(120);
  ok('TRP8 PDF made with amounts + partners', V("PAMT.join(',')") === 'Track:true:true' && !$('#dlg'), V("PAMT.join(',')"));
  { // B6: track record PDF = download, the extra tab closes itself
    const pop = () => { const t = { href: '', shut: false, close() { t.shut = true; } }; Object.defineProperty(t, 'location', { value: { set href(v) { t.href = v; }, get href() { return t.href; } } }); return t; };
    const P = pop(); w.open = () => P; click($('#rpdf')); await wait(40); click($('#dyes')); await wait(150);
    ok('B6e track record PDF: opens the Drive copy, nothing downloaded', /^https:\/\/(docs|drive)\.google\.com\//.test(P.href) && !/export=download/.test(P.href) && !P.shut && /Drive/.test(toast()), [P.href, P.shut, toast()]);
    w.open = () => null; w.CONFIRM2_AUTO = true; /* B21: the 2nd cancel box is tested in pg_b21 */ V('PAMT.length = 1'); }
  { // B7: table, columns ticked by the user (kept), the PDF prints the ticked ones; status moves on by itself
    const th = () => $$('#rlist thead th').map(e => e.textContent).join('|');
    ok('B7a table with all columns (money login), no cards', th() === 'In PDF|Job / partner|Client|Project / site|Scaffold type|Sector|Scope|Period|Status|Amount|Actions' && !$('#rlist .qcard') && $$('#rlist tbody tr.go').length === 1, th());
    click($('#rlist [data-tb="cols"]')); await wait(10); const sec = $('#dlg input[data-c="sector"]'); sec.checked = false; click($('#dyes')); await wait(10); // B26: the table's Columns
    ok('B7b untick Sector: column gone, choice kept in the browser', !/Sector/.test(th()) && !/sector/.test(w.localStorage.getItem('cae.trcols')) && /scope/.test(w.localStorage.getItem('cae.trcols')), [th(), w.localStorage.getItem('cae.trcols')]);
    click($('#rpdf')); await wait(40);
    ok('B7c PDF dialog ticks follow the table', !$('#rpc input[data-k="sector"]').checked && $('#rpc input[data-k="client"]').checked);
    $$('#rpc input').forEach(e => { e.checked = false; }); click($('#dyes')); await wait(40);
    ok('B7d no column ticked: stopped in the dialog', /at least one column/.test($('#derr').textContent) && V('PAMT.length') === 1);
    $$('#rpc input').forEach(e => { e.checked = e.getAttribute('data-k') !== 'sector'; }); click($('#dyes')); await wait(150);
    ok('B7e PDF made with the ticked columns', V('PCOLS[PCOLS.length - 1]') === 'ref,client,project,type,scope,period,status,amount' && V("PAMT[PAMT.length - 1]") === 'Track:true:true', V('PCOLS.join(" / ")'));
    const g = V("JSON.stringify((OTR_OPT_ = { amounts: false, partners: true, cols: ['client', 'status'] }, specTrack_(PD)).blocks.filter(function (b) { return b.t === 'grid'; }).map(function (b) { return b.cols.map(function (c) { return c.h + ':' + c.w; }).join(','); })) + (OTR_OPT_ = null, '')");
    ok('B7f PDF grid = No. + ticked columns, full width, sized to the text', /^\["No\.:26,Client:(\d+),Status:(\d+)"\]$/.test(g) && (function (m) { return +m[1] + +m[2] === 456 && +m[2] >= 55 && +m[1] > +m[2]; })(g.match(/Client:(\d+),Status:(\d+)/)), g);
    const st = V("[oTrStNow_('Ongoing', '', 2018, 2020, 2026), oTrStNow_('Upcoming', '', 2020, null, 2026), oTrStNow_('Upcoming', '', 2030, null, 2026), oTrStNow_('', '', 2024, 2030, 2026), oTrStNow_('', '', 2018, 2021, 2026), oTrStNow_('Ongoing', 'Completed', null, null, 2026), oTrStNow_('Completed', '', 2027, 2028, 2026), oTrStNow_('', 'Ongoing', null, null, 2026)].join()");
    ok('B7g status by itself: past end -> Completed, start reached -> Ongoing, future -> Upcoming, finished job -> Completed, typed Completed kept', st === 'Completed,Ongoing,Upcoming,Ongoing,Completed,Completed,Completed,Ongoing', st);
    ok('B7h0 new partner project saved with Auto status (by the years)', V("String(find(PD.rows('TrackRecord'), 'Project', 'PG Marina').Status)") === '' && V("find(oTrList_(PD, false, true), 'project', 'PG Marina').status") === 'Completed');
    V("PD.update('TrackRecord', find(PD.rows('TrackRecord'), 'Project', 'PG Marina'), { Status: 'Ongoing' })");
    ok('B7h partner row typed Ongoing, ended 2023 -> listed Completed', V("find(oTrList_(PD, false, true), 'project', 'PG Marina').status") === 'Completed'); }
  click($('.chip[data-f="hidden"]')); await wait(20); click($$('#rlist tr.go')[0]); await wait(40); click($('#rdel')); await wait(120);
  ok('TRP9 back to auto', /automatic values/.test(toast()) && /0 hidden|· 0 completed|1 of ours/.test($('#rcnt').textContent) && !/hidden$/.test($('#rcnt').textContent), [toast(), $('#rcnt').textContent]);
  { // B7 (user 16:02): our table + partner table; row ticks = in the PDF (kept); partner section on / off; our years = delivery / return only
    click($('.chip[data-f="all"]')); await wait(20);
    ok('B7i two tables: our projects + strategic partner (with its PDF switch)', $$('#rlist tr.tbg').length === 2 && /Our projects · 1/.test($('#rlist').textContent) && /Strategic partner/.test($('#rlist').textContent) && !!$('#rpin') && $('#rpin').checked, $('#rlist').textContent.slice(0, 200));
    const pm = $$('#rlist tbody tr').find(r => /PG Marina/.test(r.textContent)), cb = pm.querySelector('.trin'); cb.checked = false; cb.dispatchEvent(new w.Event('change', { bubbles: true })); await wait(10);
    const k = V("'P:' + find(PD.rows('TrackRecord'), 'Project', 'PG Marina').TRID");
    ok('B7j untick a row: greyed, no edit dialog, kept in the browser', $$('#rlist tbody tr').find(r => /PG Marina/.test(r.textContent)).classList.contains('opt') && !$('#dlg') && w.localStorage.getItem('cae.trskip').indexOf(k) >= 0, w.localStorage.getItem('cae.trskip'));
    click($('#rpdf')); await wait(40);
    ok('B7k PDF dialog counts only ticked rows', /^1 project /.test($('#dlg .sub').textContent), $('#dlg .sub').textContent);
    click($('#dyes')); await wait(150);
    ok('B7l PDF call leaves the unticked row out', V('PSKIP[PSKIP.length - 1]') === k + '|false' && V("specTrack_(PD).blocks.length") > 0, V('PSKIP.join(" / ")'));
    const own = V("(function () { OTR_OPT_ = { skip: { '" + k + "': true }, partners: true, cols: ['ref', 'client'] }; var g = specTrack_(PD).blocks.filter(function (b) { return b.t === 'grid'; }); OTR_OPT_ = null; return g.length + ':' + JSON.stringify(g[0].rows); })()");
    ok('B7m PDF render: unticked partner row not printed', /^1:/.test(own) && !/PG Marina|Land Authority/.test(own), own);
    const p2 = $$('#rlist tbody tr').find(r => /PG Marina/.test(r.textContent)).querySelector('.trin'); p2.checked = true; p2.dispatchEvent(new w.Event('change', { bubbles: true })); await wait(10);
    $('#rpin').checked = false; $('#rpin').dispatchEvent(new w.Event('change', { bubbles: true })); await wait(10);
    ok('B7n partner section off: its rows greyed, kept', $$('#rlist tbody tr').find(r => /PG Marina/.test(r.textContent)).classList.contains('opt') && w.localStorage.getItem('cae.trpar') === '0');
    click($('#rpdf')); await wait(40); ok('B7o PDF dialog: partner box follows the switch', !!$('#rpp') && !$('#rpp').checked); click($('#dno')); await wait(10);
    const j = V("JSON.stringify(find(oTrList_(PD, false, true), 'job', 'CAE/J/2026/701'))");
    ok('B7p our years come from posted delivery / return challans only', /"from":(\d{4}|null)/.test(j) && V("(function () { var n = 0; PD.rows('Challans').forEach(function (c) { if (c.JobNo === 'CAE/J/2026/701' && c.Status === 'Posted') n++; }); var x = find(oTrList_(PD, false, true), 'job', 'CAE/J/2026/701'); return n ? x.from != null : x.from === null && x.status === 'Upcoming'; })()") === true, j); }
  dom = makeDom(); w = dom.window; d = w.document;
  await login('view@p.com'); click(tile('track')); await wait(100);
  ok('TRP10 SC View: list + PDF, no add / edit', !!$('#rpdf') && !$('#radd') && (click($$('#rlist tbody tr.go')[0]), !$('#dlg')));
  dom = makeDom(); w = dom.window; d = w.document; await login('yard@p.com');
  ok('TRP11 Yard: no track tile', !tile('track'));
  console.log('page-tr', pass + '/' + (pass + fail), (global.ERRS || []).filter(e => !/NOACCESS|STALE|BADINPUT/.test(e)).join(' ; '));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(2); });

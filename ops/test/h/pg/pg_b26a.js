// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 26a: one shared table for every list (Sales / Projects / Yard / Workshop): sort, group, columns, search + paging on the server, row menu, Print / PDF / Export in Drive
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
  PD.insert('Items', [{ ItemCode: 'RM-2001', Name: 'Page pipe', Unit: 'm', WeightKg: 2, StockTracked: 'Yes', Status: 'Active' }, { ItemCode: 'MD-2001', Name: 'Page frame', Unit: 'pc', WeightKg: 10, StockTracked: 'Yes', Status: 'Active' }]);
  PD.insert('Quotes', { QuoteNo: 'CAE/Q/2026/4920', Rev: 0, QuoteType: 'Sale', CustID: 'CUST-0001', SiteID: 'SITE-0001', Status: 'Accepted', QuoteDate: oDayCell_(DY_(-5)), VATPct: 0 });
  PD.insert('Jobs', { JobNo: 'CAE/J/2026/4920', QuoteNo: 'CAE/Q/2026/4920', CustID: 'CUST-0001', SiteID: 'SITE-0001', JobType: 'Sale', Status: 'Mobilising' });
  PD.insert('Suppliers', { SupID: 'SUP-2001', Name: 'Page Steel Co', Status: 'Active' });
  PD.insert('Expenses', { ExpID: 'EXP-20901', ExpDate: oDayCell_(DY_(-1)), Category: 'Labour', JobNo: '', Payee: 'Welders', Amount: 600, Method: 'Cash' });
  PD.insert('Staff', [{ StaffID: 'STF-904', Name: 'Page MD', Role: 'Managing Director' }, { StaffID: 'STF-905', Name: 'Page Chair', Role: 'Chairman' }, { StaffID: 'STF-906', Name: 'Page Sales', Role: 'Sales Engineer' }]);
  OSG_DRV_ = { info: function (id) { return /^PGSIG/.test(id) ? { size: 900, mime: 'image/png', name: id } : null; }, b64: function () { return null; }, blob: function () { return null; }, add: function () { return 'PGSIG-NEW-0000001'; }, bin: function () { return true; }, decodes: function () { return true; } };
  PE.put('OSG:STF-904', { f: 'PGSIG-FILE-000001', by: 'seed', at: 1 });
  var B26GOT = []; B26_DRV_ = { pdf: function (d, path, name, html) { B26GOT.push(['pdf', path.join('>'), name, html]); return 'https://drive.google.com/file/d/B26PG/view'; }, sheet: function (d, path, name, aoa, fmt) { B26GOT.push(['sheet', path.join('>'), name, aoa, fmt]); return 'https://docs.google.com/spreadsheets/d/B26PGS/edit'; } };
  for (var qi = 0; qi < 62; qi++) PD.insert('Quotes', { QuoteNo: 'CAE/Q/2026/' + (5000 + qi), Rev: 0, QuoteType: qi % 3 ? 'Rental' : 'Sale', CustID: 'CUST-0001', SiteID: 'SITE-0001', Status: qi % 4 ? 'Draft' : 'Sent', QuoteDate: oDayCell_(DY_(-qi)), VATPct: 0, Subject: 'pg b26 ' + qi });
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
            try { ctx.__a = JSON.parse(JSON.stringify(args)); const r = V(k + '.apply(null, __a)'); (global.RES = global.RES || []).push([k, r === undefined ? null : JSON.parse(JSON.stringify(r))]); ok(r === undefined ? null : JSON.parse(JSON.stringify(r))); }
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
  const login = async em => { dom = makeDom(); w = dom.window; d = w.document; await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const th = () => $$('#qtb thead th').map(e => e.textContent).join('|'), rows = sel => $$(sel + ' tbody tr.go');
  const inner = () => (global.ARGS.officeB24 || [])[1] || [];
  await login('dir@p.com');
  calls = []; global.ARGS = {}; w.viewQuotes(); await wait(250);
  ok('B26P1 quotes = one table (no cards): columns, the latest 50 of 67, Load more; list read through officeB24 › officeTblPage › officeQuoteList (n 50)', !!$('#qtb table.tb') && !$('#qlist .qcard') && /^Quote\|Date\|Customer\|Project\|Type\|Scaffold type\|Status\|Total \(Tk\)\|Job\|Actions$/.test(th()) && rows('#qtb').length === 50 && /Load more/.test($('#qtb .tbfoot').textContent) && /67 quotes/.test($('#qtb .tbn').textContent) &&
    calls.indexOf('officeQuoteList') < 0 && inner()[0] === 'officeQuoteList' && inner()[2].n === 50, [th(), rows('#qtb').length, $('#qtb .tbn').textContent, inner()]);
  const cnt = $('#qcnt').textContent;
  ok('B26P2 the count line counts the whole list (server), not the 50 shown', /^67 quotes · 46 draft · 20 sent · 1 accepted/.test(cnt), cnt);
  click($('#qtb .tbfoot [data-tb="more"]')); await wait(250);
  ok('B26P3 Load more: 67 shown, no more button', rows('#qtb').length === 67 && !$('#qtb .tbfoot button') && inner()[2].n === 100, [rows('#qtb').length, inner()[2]]);
  // sort
  const cust = () => $$('#qtb thead th').find(e => e.getAttribute('data-c') === 'no');
  click(cust().querySelector('.tbh')); await wait(20);
  const nos = () => rows('#qtb').map(r => r.getAttribute('data-k'));
  ok('B26P4 sort by a header (number, ascending), shown in the header, kept for the screen', cust().getAttribute('aria-sort') === 'ascending' && nos()[0] < nos()[1] && JSON.parse(w.localStorage.getItem('cae.tb.qt')).s === 'no', [nos().slice(0, 2), w.localStorage.getItem('cae.tb.qt')]);
  click(cust().querySelector('.tbh')); await wait(20);
  ok('B26P5 again = descending; a 3rd click = back to the server order', cust().getAttribute('aria-sort') === 'descending' && nos()[0] > nos()[1] && (click(cust().querySelector('.tbh')), cust().getAttribute('aria-sort') === 'none'), nos().slice(0, 2));
  // group by (server counts) — a select = the shared picker; change it like a pick does
  const sel = $('#qtb select[data-tb="grp"]'); sel.value = 'status'; sel.dispatchEvent(new w.Event('change', { bubbles: true })); await wait(250);
  const gh = $$('#qtb tr.tbg').map(e => e.textContent);
  ok('B26P6 group by status: asked from the server (g = status), one header per status with its count + total', inner()[2].g === 'status' && gh.length === 3 && gh.some(t => /^Draft · 46/.test(t)) && gh.some(t => /^Sent · 20 · Total \(Tk\)/.test(t)), [gh, inner()[2]]);
  // columns
  click($('#qtb [data-tb="cols"]')); await wait(20);
  $('#dlg input[data-c="project"]').checked = false; click($('#dyes')); await wait(20);
  ok('B26P7 Columns: Project hidden, kept for this screen', !/Project/.test(th()) && JSON.parse(w.localStorage.getItem('cae.tb.qt')).h.project === true, th());
  // search on the server
  type($('#qq'), '2026/002'); await wait(500);
  ok('B26P8 search goes to the server (q), the count follows', inner()[2].q === '2026/002' && rows('#qtb').length === 1 && /^1 quote/.test($('#qtb .tbn').textContent), [inner()[2], rows('#qtb').length]);
  // row menu
  click($('#qtb tr.go .tbdot')); await wait(20);
  const mi = $$('#tbpop button').map(b => b.textContent);
  ok('B26P9 row menu: Open first, then the record actions (PDF, Print …)', mi[0] === 'Open' && mi.indexOf('PDF') > 0 && mi.indexOf('Print') > 0, mi);
  click($$('#tbpop button')[0]); await wait(250);
  ok('B26P10 Open = the quote screen', !$('#tbpop') && !!$('#qv') && /CAE\/Q\/2026\/002/.test($('#qv').textContent));
  // PDF + export (Drive, opened from Drive)
  w.viewQuotes(); await wait(300); let opened = []; w.open = () => { const o = { location: {}, close() {} }; opened.push(o); return o; };
  calls = []; click($('#qtb [data-tb="pdf"]')); await wait(400);
  const g0 = V('JSON.stringify(B26GOT)'), G = JSON.parse(g0);
  ok('B26P11 PDF: the whole list (all 67 fetched first), columns as shown, group lines, saved in Drive › PDF › Lists, opened from Drive', G.length === 1 && G[0][0] === 'pdf' && G[0][1] === 'PDF>Lists>2026' && (G[0][3].match(/<tr>/g) || []).length >= 68 && /<tr class="g">/.test(G[0][3]) && !/Project/.test(G[0][3].split('<tbody>')[0]) &&
    opened.length === 1 && /drive\.google\.com\/file\/d\/B26PG/.test(opened[0].location.href || ''), [G.length && G[0][1], opened.length && opened[0].location.href]);
  click($('#qtb [data-tb="x"]')); await wait(20); click($('#dxl')); await wait(300);
  const G2 = JSON.parse(V('JSON.stringify(B26GOT)'));
  ok('B26P12 Export: Excel / Google Sheet asked; Excel = .xlsx in Drive › Exports › Lists (opened from Drive, nothing downloaded)', G2.length === 2 && G2[1][0] === 'sheet' && G2[1][4] === 'xlsx' && G2[1][1] === 'Exports>Lists>2026' && G2[1][3][0][0] === 'Quote' && /spreadsheets\/d\/B26PGS/.test(opened[1].location.href || ''), [G2.length, G2[1] && G2[1][4]]);
  // only the touched rows are redrawn
  const keepRows = rows('#qtb'), k0 = keepRows[0].getAttribute('data-k');
  V("PD.update('Quotes', find(PD.rows('Quotes'), 'QuoteNo', '" + k0 + "'), { Rev: 1 }); b24Mark_('Quotes');"); w.quotesLoad(); await wait(300);
  const now = rows('#qtb');
  ok('B26P13 after a change only the changed row is redrawn (the others are the same elements; the whole list stays loaded after the PDF)', now.length === keepRows.length && now[0] !== keepRows[0] && now.slice(1).every((r, i) => r === keepRows[i + 1]) && /Rev 1/.test(now[0].textContent), [now.length, keepRows.length]);
  // every B26a screen is a table
  const scr = { viewCusts: '#clist', viewContracts: '#tlist', viewJobs: '#jbl', viewTrack: '#rlist', viewStock: '#slist', viewWs: '#wsl' }, bad = [];
  for (const f of Object.keys(scr)) { w[f](); await wait(300); if (!$(scr[f] + ' table.tb') || $(scr[f] + ' .qcard')) bad.push(f); }
  w.viewCh('dos'); await wait(300); if (!$('#chl table.tb')) bad.push('viewCh');
  ok('B26P14 customers, contracts, challans, jobs, track record, stock, workshop: each one table, no cards', bad.length === 0, bad);
  w.viewJobs(); await wait(300);
  ok('B26P15 jobs: paged on the server (officeTblPage › officeJobList, Open filter left out on the server)', inner()[0] === 'officeJobList' && JSON.stringify(inner()[2].x) === '{"st":["Closed","Cancelled"]}', inner());
  w.viewCusts(); await wait(300); click($('#clist tr.go')); await wait(250);
  ok('B26P16 a row click opens the record (customer)', !!$('#cv') && /CUST-0001/.test($('#cv').textContent));
  ok('B26P17 phone: rows fold into cards (CSS)', /@media \(max-width:640px\)\{[^}]*\.tb thead\{display:none\}/.test(html.replace(/\n\s*/g, '')));
  await login('sal@p.com'); w.viewQuotes(); await wait(300);
  ok('B26P18 a sales login (SC 2) gets the same table (its own rights: money shown when the list sends it)', !!$('#qtb table.tb') && rows('#qtb').length === 50);
  const ERR = global.ERRS || [];
  ok('B26P19 no server errors', ERR.length === 0, ERR);
  console.log('page-b26a ' + pass + '/' + (pass + fail));
  process.exit(fail ? 1 : 0);
})();

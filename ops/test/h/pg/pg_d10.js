// D10: quote Sector (editor datalist, contract view, track record). jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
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
  const Q = n => V("String(find(PD.rows('Quotes'),'QuoteNo','" + n + "').Sector) + '|' + find(PD.rows('Quotes'),'QuoteNo','" + n + "').Rev + '|' + find(PD.rows('Quotes'),'QuoteNo','" + n + "').Status");
  await login('dir@p.com');
  click(tile('quotes')); await wait(120);
  const qc = $$('tr.go').filter(c => /952/.test(c.getAttribute('data-k') || ''))[0]; click(qc); await wait(120);
  click($('#qedit')); await wait(120);
  const opts = $$('#qeseclist option').map(o => o.value);
  ok('D10P1 editor: Sector box with the 7-sector searchable list; a quote without one opens blank (D10b: its stored value, not the default)', $('#qesec') && $('#qesec').getAttribute('list') === 'qeseclist' && opts.join('/') === 'Construction/Industrial/Petrochemical/Power/Commercial/Infrastructure/Other' && $('#qesec').value === '', [opts, $('#qesec') && $('#qesec').value]);
  const ed0 = $('#qesec'); click($('#qesave')); await wait(200); const qb = Q('CAE/Q/2026/952').split('|')[0];
  const saved = !d.body.contains(ed0) && !!$('#qedit'); /* the save ran: the editor closed, the quote view is back */ if (saved) { click($('#qedit')); await wait(150); }
  const ed1 = $('#qesec');
  ok('D10P8 (D10b) edit + save of a quote with a blank sector keeps it blank; reopened editor = blank', saved && qb !== 'Construction' && ed1 && ed1 !== ed0 && ed1.value === '', [saved, qb, ed1 && ed1.value]);
  type($('#qesec'), 'Mining'); click($('#qesave')); await wait(150);
  ok('D10P2 a sector not in the list is not saved (check message)', /sector/i.test(($('#qemsg') || d.body).textContent) && Q('CAE/Q/2026/952').split('|')[0] !== 'Mining', Q('CAE/Q/2026/952'));
  type($('#qesec'), 'petrochemical'); click($('#qesave')); await wait(200);
  const q1 = Q('CAE/Q/2026/952'); V("PD.update('Quotes', find(PD.rows('Quotes'),'QuoteNo','CAE/Q/2026/952'), { Status: 'Sent' })");
  click($('#qedit')); await wait(150);
  const shown = $('#qesec').value; type($('#qesec'), 'Industrial'); click($('#qesave')); await wait(200);
  const q2 = Q('CAE/Q/2026/952');
  ok('D10P3 typed spelling saved as the list one; reopened shows it; a sector change alone on a Sent quote = no revision', q1.split('|')[0] === 'Petrochemical' && shown === 'Petrochemical' && q2 === 'Industrial|' + q1.split('|')[1] + '|Sent', [q1, shown, q2]);
  w.viewContracts(); await wait(150);
  click($$('tr.go').filter(c => c.getAttribute('data-k') === 'CAE/J/2026/951')[0]); await wait(150);
  ok('D10P4 contract view: Sector from its quote', /Sector\s*Power/.test(($('#tv') || d.body).textContent), ($('#tv') || d.body).textContent.slice(0, 400));
  w.viewTrack(); await wait(150);
  const tr = $$('#rlist tbody tr.go').filter(r => /951/.test(r.textContent))[0];
  ok('D10P5 track record row shows the sector (no more —)', tr && /Power/.test(tr.textContent), tr && tr.textContent);
  click(tr); await wait(40);
  ok('D10P6 track record dialog: Sector blank = auto, the quote sector greyed', $('#rse') && $('#rse').value === '' && $('#rse').placeholder === 'Power', $('#rse') && [$('#rse').value, $('#rse').placeholder]);
  click($('#dno')); await wait(20);
  w.viewQuoteEdit(''); await wait(150); click($('[data-t="Sale"]')); await wait(120);
  ok('D10P9 (D10b) a new quote defaults to Construction', $('#qesec') && $('#qesec').value === 'Construction', $('#qesec') ? $('#qesec').value : d.body.textContent.replace(/\s+/g, ' ').slice(0, 300));
  ok('D10P7 no page errors', !jsErr.length && !(global.ERRS || []).length, [jsErr, global.ERRS]);
  console.log('page-d10 ' + pass + '/' + (pass + fail) + (fail ? ' FAILED' : ''));
  process.exitCode = fail ? 1 : 0; process.exit();
})();

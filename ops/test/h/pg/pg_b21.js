// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 21: every cancel / undo / write-off / delete asks twice; Email boxes open with the standard text; Settings › Email texts; quote photo tiles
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
            try { ctx.__a = JSON.parse(JSON.stringify(args)); const r = V(k + '.apply(null, __a)'); ok(r === undefined ? null : JSON.parse(JSON.stringify(r))); }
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
  const key = (k) => d.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true }));
  const toast = () => $('#toast').textContent;
  const login = async em => { dom = makeDom(); w = dom.window; d = w.document; await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]');
  // P0: structural — every server call whose name says cancel / undo / close / delete / remove / dishonour / reject is gated in call() itself
  const called = [...new Set([...html.matchAll(/'(office\w+)'/g)].map(m => m[1]))], api = V('OFFICE_WEB_API_');
  const risky = called.filter(f => /Cancel|Undo|Undispose|JobClose|Del$|Remove|WriteOff/.test(f));
  await login('dir@p.com');
  const C2 = w.eval('C2'), miss = risky.filter(f => !(f in C2));
  ok('B21P0 every cancel / undo / close / delete call on the page asks twice (in call() itself: ' + risky.length + ' calls + dishonour / reject); officeEmailText on the web list', risky.length >= 20 && !miss.length && 'officeRcCheque' in C2 && 'officeExpClaim' in C2 && api.indexOf('officeEmailText') >= 0, miss);
  ok('B21P0b dishonour / reject only when it is one (Cleared / Approve go straight)', w.c2Verb('officeRcCheque', ['t', 'MR', 'Dishonoured']) === 'mark as dishonoured' && w.c2Verb('officeRcCheque', ['t', 'MR', 'Cleared']) === '' && w.c2Verb('officeExpClaim', ['t', 'C', { ok: false }]) === 'reject' && w.c2Verb('officeExpClaim', ['t', 'C', { ok: true }]) === '' && w.c2Verb('officeQuoteSave', []) === '');
  // P1: quote cancel — reason box, then the second box; No = nothing sent, the first box back as it was
  w.viewQuote('CAE/Q/2026/002'); await wait(200);
  click($('#qcx')); await wait(30); type($('#qcr'), 'client went elsewhere'); calls = []; click($('#dyes')); await wait(40);
  const b2 = $('#dlg2'), t2 = b2 ? b2.textContent : '';
  ok('B21P1 Cancel quote: after the reason the second box asks "Really cancel CAE/Q/2026/002? This can\'t be undone", nothing sent yet', !!b2 && /Really cancel CAE\/Q\/2026\/002\?/.test(t2) && /can't be undone/.test(t2) && /Yes, cancel CAE\/Q\/2026\/002/.test(t2) && calls.indexOf('officeQuoteCancel') < 0, t2);
  click($('#c2no')); await wait(30);
  ok('B21P2 "No, go back": second box gone, the reason box still open with its button ready, nothing sent, quote still Sent', !$('#dlg2') && !!$('#dlg') && !$('#dyes').disabled && $('#qcr').value === 'client went elsewhere' && calls.indexOf('officeQuoteCancel') < 0 && V("find(PD.rows('Quotes'), 'QuoteNo', 'CAE/Q/2026/002').Status") === 'Sent' && /Nothing changed/.test(toast()));
  click($('#dyes')); await wait(30); key('Escape'); await wait(30);
  ok('B21P3 Escape on the second box = No (the first box stays)', !$('#dlg2') && !!$('#dlg') && calls.indexOf('officeQuoteCancel') < 0);
  click($('#dyes')); await wait(30); click($('#c2yes')); await wait(250);
  ok('B21P4 Yes on the second box: cancelled (one server call)', calls.filter(c => c === 'officeQuoteCancel').length === 1 && V("find(PD.rows('Quotes'), 'QuoteNo', 'CAE/Q/2026/002').Status") === 'Cancelled' && /cancelled/.test(toast()), toast());
  // P5: Email box opens with the standard text (real server), changed text is what is sent
  w.openDlg('<h3 id="dlgt">x</h3><div id="derr"></div><textarea id="tx"></textarea><button id="bx">Send</button>'); const bx = $('#bx'); w.emFill('tx', 'Quote', 'CAE/Q/2026/001', bx);
  const ld = $('#tx').readOnly && bx.disabled; await wait(80);
  ok('B21P5 the Email box opens with the standard text for this document (quote 001, Rental, VAT on top), editable once loaded', ld && /^Dear .+,\n\nPlease find attached our quotation CAE\/Q\/2026\/001/.test($('#tx').value) && /hire of the scaffolding/.test($('#tx').value) && /plus VAT 15%/.test($('#tx').value) && !$('#tx').readOnly && !bx.disabled, $('#tx').value.slice(0, 300));
  w.closeDlg(); w.docMailDlg('PO', 'CAE/PO/2026/999'); await wait(80);
  const ph = $('#dmno').placeholder; type($('#dmno'), '   '); calls = []; click($('#dyes')); await wait(30); const e0 = ($('#derr') || {}).textContent || '';
  type($('#dmno'), 'Dear Sir,\n\nOur own words.\n\nBest regards,'); click($('#dyes')); await wait(80);
  ok('B21P6 no standard text (unknown document) = an empty box to type in; a blank message is refused on the page; what is typed is sent as body', ph === 'Type the message' && /Type the message/.test(e0) && calls.indexOf('officeDocEmail') >= 0 && global.ARGS.officeDocEmail[2].body === 'Dear Sir,\n\nOur own words.\n\nBest regards,' && !('note' in global.ARGS.officeDocEmail[2]), [ph, e0]);
  w.closeDlg();
  // P7: Settings › Email texts (Director)
  w.viewHome(); await wait(60); click(tile('settings')); await wait(150); click($('#set .chip[data-t="mail"]')); await wait(30);
  const tas = $$('#sel textarea');
  ok('B21P7 HR › Settings › Email texts: 19 boxes, each with its standard text', tas.length === 19 && /^Dear \{\{Contact\}\},/.test($('#sf_EmailInvoice').value) && /\{\{Scope\}\}/.test($('#sf_EmailQuote').value) && /Email texts/.test($('#set').textContent), tas.length);
  type($('#sf_EmailPO'), 'Dear {{Contact}},\n\nPO {{No}} attached.\n\nBest regards,'); click($('#ses')); await wait(200);
  ok('B21P8 a changed text is saved (1 change) and used at once', /Saved: 1 change/.test(toast()) && /^Dear Sir \/ Madam,\n\nPO CAE\/PO/.test(V("try { oB21Fill_(oB21Get_(PD, 'EmailPO'), { Contact: 'Sir / Madam', No: 'CAE/PO/2026/001' }); } catch (e) { e.message; }")), toast());
  // P9: quote photo tile CSS (white, padding, thin border)
  ok('B21P9 quote line photos sit on a white tile with padding + thin border', /img\.qth\{box-sizing:border-box;width:44px;height:44px;padding:4px;[^}]*background:#fff;border:1px solid #c9ced2/.test(html));
  console.log('page-b21 ' + pass + '/' + (pass + fail));
  process.exit(fail ? 1 : 0);
})();

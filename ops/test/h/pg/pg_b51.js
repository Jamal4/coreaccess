// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 13: AC › Supplier bills & payments: outgoing cheque / pay order cleared, edit / deactivate a vendor
// B51: default address / contact, picked per quote; issued documents keep theirs; the one-time upgrade
process.env.GSDIR = process.argv[2];
const { ctx } = require('../h/run.js'), vm = require('vm'), fs = require('fs'), { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2] + '/Office.html', 'utf8');
const V = s => vm.runInContext(s, ctx);
V(`var PE = oMemEnv_(); OFFICE_ENV_ = PE; OFFICE_CFG_.kdfIters = 3; OFFICE_CFG_.maxPerMin = 1e9;
  var PD = pdfTestDb_(); upgradeQT(PD); PD.ensureColumn('Quotes', 'PDF'); try { upgradeO7(PD); } catch (e) {}
  PE.clock.db = PD; PE.clock.now = Date.now();
  oSaveLogin_(PE, { email: 'dir@p.com', name: 'dir user', depts: oDir_(), password: 'GoodPass1' });
  PD.insert('Suppliers', [{ SupID: 'SUP-0971', Name: 'Page Steel Ltd', Phone: '0171', Address: 'Tongi', ContactPerson: 'Rahim', Status: 'Active' }]);
`);
let calls = [];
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
  ctx.__active = 'staff.personal@gmail.com'; // a staff login: the web app runs as the owner, the person at the keyboard is someone else (live: no active user)
  let dom = makeDom(), w = dom.window, d = w.document;
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const toast = () => $('#toast').textContent;
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const db = s => JSON.parse(V('JSON.stringify(' + s + ')'));
  const card = (g, i) => d.querySelector('#b50 [data-b50="' + g + '"][data-i="' + i + '"]');
  const set = (g, i, o) => Object.keys(o).forEach(k => { const f = card(g, i).querySelector('[data-k="' + k + '"]'); if (f.type === 'checkbox' || f.type === 'radio') f.checked = o[k]; else f.value = o[k]; });
  const cu = () => db("PD.rows('Customers').filter(function(c){return c.Name==='Fifty Builders'})[0]");
  V("['Quotes','QuoteLines'].forEach(function(t){uiDelRows_(PD,t,PD.rows(t).slice())})");
  await login('dir@p.com');
  const tok = V("officeLogin('dir@p.com','GoodPass1',false).token"); ctx.__t = tok;
  const srv = (f, o) => { ctx.__o = JSON.parse(JSON.stringify(o === undefined ? null : o)); return JSON.parse(V('JSON.stringify(' + f + ')')); };
  const sel = (id, v) => { const e = $('#' + id); e.value = v; e.dispatchEvent(new w.Event('change', { bubbles: true })); };
  const def = (g, i) => { const e = $('#b50 [data-def="' + g + '"]'); e.value = String(i); e.dispatchEvent(new w.Event('change', { bubbles: true })); };
  // 1 the list editor
  w.custDlg(null); $('#fn').value = 'Fifty One Ltd';
  ok('P1 one entry: no default dropdown', !$('#b50 [data-def]'));
  set('a', 0, { area: 'Banani', district: 'Dhaka' }); set('c', 0, { name: 'Karim', mobile: '01755000001', email: 'k@one.test' });
  click($('#b50 [data-add="c"]')); set('c', 1, { name: 'Sumi', mobile: '01855000002', email: 's@one.test' });
  click($('#b50 [data-add="a"]')); set('a', 1, { area: 'Uttara', district: 'Dhaka' });
  click($('#b50 [data-add="c"]'));
  click($('#dyes')); await wait(200);
  let c = db("PD.rows('Customers').filter(function(c){return c.Name==='Fifty One Ltd'})[0]");
  ok('P2 the newly added address and contact are the default; an empty card changes nothing', c.Address === 'Uttara, Dhaka' && c.ContactPerson === 'Sumi', c);
  const cid = c.CustID;
  w.custDlg(srv("officeCustGet(__t, '" + cid + "')")); await wait(20);
  ok('P3 the default is picked from a dropdown', $$('#b50 [data-def]').length === 2);
  def('c', $$('#b50 [data-def="c"] option').findIndex(o => /Karim/.test(o.textContent)) >= 0 ? +$$('#b50 [data-def="c"] option').filter(o => /Karim/.test(o.textContent))[0].value : 0);
  click($('#dyes')); await wait(200);
  c = db("find(PD.rows('Customers'),'CustID','" + cid + "')");
  ok('P4 a default chosen by hand stays', c.ContactPerson === 'Karim' && c.Address === 'Uttara, Dhaka', c);
  w.custDlg(srv("officeCustGet(__t, '" + cid + "')")); await wait(20);
  click($('#b50 [data-add="c"]')); click($('#b50 [data-add="c"]')); click($('#dyes')); await wait(200);
  c = db("find(PD.rows('Customers'),'CustID','" + cid + "')");
  ok('P4b two empty added cards leave the default where it was', c.ContactPerson === 'Karim', c);
  // 2 quote: dropdowns, stored with the quote
  const site = srv("officeSiteAdd(__t, __o)", { cust: cid, project: 'Tower', address: 'Tongi' });
  const F = srv("officeQuoteForm(__t, '')"), fc = F.customers.filter(x => x.id === cid)[0];
  ok('P5 the form offers the addresses and contacts in use, default first', fc.addrs[0] === 'Uttara, Dhaka' && fc.addrs.length === 2 && /^Karim/.test(fc.cons[0].v), fc);
  const Q = (o) => Object.assign({ type: 'Sale', cust: cid, site: site.id, date: F.today, valid: F.today.slice(0, 4) + '-12-31', prep: '', adv: 50, subject: 'S', lines: [{ desc: 'Plank', unit: F.units[0], qty: 2, rate: 10 }] }, o);
  const valid = new Date(Date.parse(F.today) + 30 * 864e5).toISOString().slice(0, 10);
  const q1 = srv("officeQuoteSave(__t, __o)", Q({ valid, attention: 'Sumi', billAddr: 'Banani, Dhaka' }));
  const party = no => JSON.parse(db("find(PD.rows('Quotes'),'QuoteNo','" + no + "').Party"));
  ok('P6 the chosen contact and address are stored on the quote', party(q1.no).a === 'Banani, Dhaka' && party(q1.no).p === '01855000002' && party(q1.no).e === 's@one.test', party(q1.no));
  const pdfTxt = no => V("JSON.stringify(specQuote(PD,'" + no + "').blocks)");
  ok('P7 the quote PDF prints them', /Banani, Dhaka/.test(pdfTxt(q1.no)) && /01855000002/.test(pdfTxt(q1.no)) && !/Uttara/.test(pdfTxt(q1.no)));
  let bad = ''; try { srv("officeQuoteSave(__t, __o)", Q({ valid, attention: 'Karim', billAddr: 'Somewhere else' })); } catch (e) { bad = e.message; }
  ok('P8 an address that is not on the record is refused', /BADINPUT\|address/.test(bad), bad);
  // 3 the record changes: the issued quote keeps its own
  let g = srv("officeCustGet(__t, '" + cid + "')");
  g.lists.contacts.forEach(x => { if (x.name === 'Sumi') x.left = true; }); g.lists.addresses.forEach(x => { x.main = false; if (x.area === 'Banani') x.old = true; });
  g.lists.addresses.push({ area: 'Mirpur', district: 'Dhaka', country: 'Bangladesh', main: true });
  srv("officeCustomerSave(__t, __o)", { id: cid, ev: g.ev, name: g.name, bin: '', paymentDays: '', status: 'Active', designation: '', addresses: g.lists.addresses, contacts: g.lists.contacts });
  ok('P9 the quote still prints what it was issued with', /Banani, Dhaka/.test(pdfTxt(q1.no)) && /01855000002/.test(pdfTxt(q1.no)));
  const fc2 = srv("officeQuoteForm(__t, '')").customers.filter(x => x.id === cid)[0];
  ok('P10 the next quote shows the change: the old address and the left contact are not offered', fc2.addrs[0] === 'Mirpur, Dhaka' && fc2.addrs.indexOf('Banani, Dhaka') < 0 && !fc2.cons.some(x => /Sumi/.test(x.v)), fc2);
  bad = ''; try { srv("officeQuoteSave(__t, __o)", Q({ valid, attention: 'Sumi', billAddr: 'Mirpur, Dhaka' })); } catch (e) { bad = e.message; }
  ok('P11 a left contact cannot go on a new quote', /BADINPUT\|contact/.test(bad), bad);
  const ed = srv("officeQuoteForm(__t, '" + q1.no + "')").quote;
  ok('P12 opening the old quote keeps its address and contact', ed.billAddr === 'Banani, Dhaka' && ed.attention === 'Sumi', ed);
  const same = srv("officeQuoteSave(__t, __o)", Q({ valid, no: q1.no, ev: ed.ev, attention: ed.attention, billAddr: ed.billAddr }));
  ok('P13 saving it unchanged changes nothing', same.changed === false, same);
  const mv = srv("officeQuoteSave(__t, __o)", Q({ valid, no: q1.no, ev: same.ev, attention: ed.attention, billAddr: 'Mirpur, Dhaka' }));
  ok('P14 picking another address alone is saved', mv.changed === true && party(q1.no).a === 'Mirpur, Dhaka' && party(q1.no).p === '01855000002', party(q1.no));
  // 4 the upgrade: documents from before keep what they print today, whatever the record becomes
  V("PD.insert('Quotes',[{QuoteNo:'CAE/Q/2026/090',Rev:0,QuoteType:'Sale',CustID:'" + cid + "',SiteID:'" + site.id + "',Attention:'Procurement',QuoteDate:new Date(),Status:'Sent',AdvancePct:0.5,VATPct:0.15}]); PD.insert('QuoteLines',[{LineID:'QL-90',QuoteNo:'CAE/Q/2026/090',LineNo:1,Description:'x',Unit:'pc',Qty:1,Rate:5,Billing:'One-off',Selected:'Yes',Optional:'No'}])");
  V('oPtUp_(PD)'); const again = JSON.parse(V('JSON.stringify(oPtUp_(PD))'));
  ok('P15 the upgrade stamps old documents once', party('CAE/Q/2026/090').a === 'Mirpur, Dhaka' && again.length === 0, again);
  V("PD.update('Customers', find(PD.rows('Customers'),'CustID','" + cid + "'), {Address:'Moved, Dhaka'})");
  ok('P16 after the record is rewritten the old quote prints as before', /Mirpur, Dhaka/.test(pdfTxt('CAE/Q/2026/090')) && !/Moved/.test(pdfTxt('CAE/Q/2026/090')));
  // 5 the quote editor on the page
  dom = makeDom(); w = dom.window; d = w.document; await login('dir@p.com');
  w.viewQuoteEdit(q1.no); await wait(300);
  const ad = $('#qead2'), at = $('#qeat');
  ok('P17 contact and address are dropdowns showing what the quote has', ad && at && ad.tagName === 'SELECT' && at.tagName === 'SELECT' && ad.value === 'Mirpur, Dhaka' && at.value === 'Sumi' && /as on this quote/.test(at.textContent), [ad && ad.value, at && at.value]);
  w.viewQuoteEdit(''); await wait(300); w.QE.q.type = 'Sale'; w.QE.q.cust = cid; w.qePartyNew(); w.qeDraw();
  ok('P18 a new quote is preset to the defaults', $('#qead2').value === 'Moved, Dhaka' && $('#qeat').value === 'Karim', [$('#qead2') && $('#qead2').value, $('#qeat') && $('#qeat').value]);
  w.QE.d.customers.forEach(c => { if (c.id === cid) c.cons = []; }); w.QE.q.attention = 'Typed name'; w.qeDraw();
  ok('P19 with no contacts the Attention text stays editable', $('#qeat').tagName === 'INPUT' && $('#qeat').value === 'Typed name', [$('#qeat').tagName, $('#qeat').value]);
  console.log('page-b51 ' + pass + '/' + (pass + fail)); if (global.ERRS) console.log(global.ERRS.slice(0, 5)); process.exit(fail ? 1 : 0);
})();
